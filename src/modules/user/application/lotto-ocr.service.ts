import { Injectable, BadRequestException } from '@nestjs/common';
import {
  TextractClient,
  DetectDocumentTextCommand,
} from '@aws-sdk/client-textract';
import * as fs from 'fs';
import * as path from 'path';
import { createHash } from 'crypto';
import sharp, { OverlayOptions } from 'sharp';
import jsQR from 'jsqr';
import { prisma } from '../../../libs/prisma';

@Injectable()
export class LottoOcrService {
  private textractClient: TextractClient;
  constructor() {
    const config = {
      region: process.env.AWS_REGION || 'ap-northeast-2',
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
      },
    };
    this.textractClient = new TextractClient(config);
  }

  /**
   * Fast, in-memory Donghaeng Lottery QR code parser for /analyze & /history.
   * Extracts episode and up to 5 games (each 6 sorted unique numbers in 1..45).
   */
  async scanTicketBuffer(
    rawBuffer: Buffer,
  ): Promise<{ episode: number | null; games: number[][] }> {
    if (!rawBuffer || rawBuffer.length === 0) {
      throw new BadRequestException('업로드된 이미지가 비어 있습니다.');
    }

    let rotatedBuffer: Buffer;
    try {
      rotatedBuffer = await sharp(rawBuffer).rotate().toBuffer();
    } catch {
      throw new BadRequestException(
        '지원하지 않는 이미지 형식입니다. JPG, PNG, WebP 이미지를 올려주세요.',
      );
    }

    let decodedData: string | null = null;
    const targetWidths = [800, 1200, 500];

    for (const width of targetWidths) {
      try {
        const { data, info } = await sharp(rotatedBuffer)
          .resize({ width, withoutEnlargement: true })
          .ensureAlpha()
          .raw()
          .toBuffer({ resolveWithObject: true });

        const decoded = jsQR(
          new Uint8ClampedArray(data),
          info.width,
          info.height,
        );
        if (decoded?.data) {
          decodedData = decoded.data;
          break;
        }
      } catch {
        // Try next width
      }
    }

    if (!decodedData) {
      throw new BadRequestException(
        '로또 용지의 QR 코드를 인식하지 못했습니다. QR 코드가 선명하게 보이도록 밝은 곳에서 정면으로 촬영하거나 직접 번호를 입력해 주세요.',
      );
    }

    if (!decodedData.includes('lotto') && !decodedData.includes('dhlottery')) {
      throw new BadRequestException(
        '동행복권 로또 6/45 QR 코드가 아닙니다. 용지 우측 상단의 QR 코드를 촬영해 주세요.',
      );
    }

    const urlMatch = decodedData.match(/v=(\d+)(.*)/);
    if (!urlMatch) {
      throw new BadRequestException(
        'QR 코드에서 로또 번호 형식을 읽을 수 없습니다.',
      );
    }

    const episode = parseInt(urlMatch[1], 10);
    const numbersStr = urlMatch[2];
    const rows = numbersStr.match(/[mq](\d{12})/g) || [];

    const games: number[][] = [];
    for (const row of rows.slice(0, 5)) {
      const digits = row.slice(1);
      const nums = [
        parseInt(digits.slice(0, 2), 10),
        parseInt(digits.slice(2, 4), 10),
        parseInt(digits.slice(4, 6), 10),
        parseInt(digits.slice(6, 8), 10),
        parseInt(digits.slice(8, 10), 10),
        parseInt(digits.slice(10, 12), 10),
      ];
      const uniqueValid = Array.from(
        new Set(nums.filter((n) => Number.isInteger(n) && n >= 1 && n <= 45)),
      ).sort((a, b) => a - b);

      if (uniqueValid.length === 6) {
        games.push(uniqueValid);
      }
    }

    if (games.length === 0) {
      throw new BadRequestException(
        'QR 코드에서 유효한 6개 로또 번호 조합을 찾지 못했습니다.',
      );
    }

    return {
      episode: Number.isFinite(episode) ? episode : null,
      games,
    };
  }

  async analyzeLottoImage(imageUrl: string): Promise<{
    episode: number;
    rank: number;
    lottoIdentifier?: string;
    verificationType: 'QR' | 'ONLINE_OCR';
  }> {
    // 1. Read from local filesystem
    let buffer: Buffer;
    let filePath = '';
    try {
      const url = new URL(imageUrl);
      const filename = path.basename(url.pathname);
      filePath = path.join(
        __dirname,
        '..',
        '..',
        '..',
        '..',
        'attachments',
        filename,
      );
      const rawBuffer = await fs.promises.readFile(filePath);
      // EXIF 방향 정보에 맞게 이미지를 회전시킨 후 EXIF를 제거한 순수 버퍼로 변환 (회전 버그 방지)
      buffer = await sharp(rawBuffer).rotate().toBuffer();
    } catch (e) {
      console.error(e);
      throw new BadRequestException('이미지를 로컬에서 가져올 수 없습니다.');
    }

    let qrEpisode: number | undefined;
    let qrNumbers: number[][] = [];
    let qrUrl: string | undefined;
    let qrBox:
      { left: number; top: number; width: number; height: number } | undefined;
    let verificationType: 'QR' | 'ONLINE_OCR' = 'ONLINE_OCR';
    try {
      // 다양한 해상도에서 QR 인식 시도 (작은 이미지 확대 시 흐려짐 방지)
      const targetWidths = [800, 1200, 500];
      let decoded: ReturnType<typeof jsQR> = null;
      let decodedInfo: { width: number; height: number } | null = null;

      for (const width of targetWidths) {
        try {
          const { data, info } = await sharp(buffer)
            .resize({ width, withoutEnlargement: true })
            .ensureAlpha()
            .raw()
            .toBuffer({ resolveWithObject: true });
          const candidate = jsQR(
            new Uint8ClampedArray(data),
            info.width,
            info.height,
          );
          if (candidate?.data) {
            decoded = candidate;
            decodedInfo = { width: info.width, height: info.height };
            break;
          }
        } catch {
          // Try next width
        }
      }

      if (decoded && decodedInfo) {
        if (
          !decoded.data.includes('lotto') &&
          !decoded.data.includes('dhlottery')
        ) {
          throw new BadRequestException(
            '유효한 로또 QR 코드가 아닙니다. 위조된 이미지일 수 있습니다.',
          );
        }

        verificationType = 'QR';
        qrUrl = decoded.data;

        if (decoded.location) {
          const xs = [
            decoded.location.topLeftCorner.x,
            decoded.location.topRightCorner.x,
            decoded.location.bottomLeftCorner.x,
            decoded.location.bottomRightCorner.x,
          ];
          const ys = [
            decoded.location.topLeftCorner.y,
            decoded.location.topRightCorner.y,
            decoded.location.bottomLeftCorner.y,
            decoded.location.bottomRightCorner.y,
          ];
          const minX = Math.max(0, Math.min(...xs) / decodedInfo.width);
          const minY = Math.max(0, Math.min(...ys) / decodedInfo.height);
          const maxX = Math.min(1, Math.max(...xs) / decodedInfo.width);
          const maxY = Math.min(1, Math.max(...ys) / decodedInfo.height);
          qrBox = {
            left: minX,
            top: minY,
            width: Math.max(0, maxX - minX),
            height: Math.max(0, maxY - minY),
          };
        }

        // Extract episode and numbers from QR URL (e.g. v=0747m011821252728m... or v=1126q...)
        const urlMatch = decoded.data.match(/v=(\d+)(.*)/);
        if (urlMatch) {
          qrEpisode = parseInt(urlMatch[1], 10);
          const numbersStr = urlMatch[2];
          // matches m010203040506 or q010203040506
          const rows = numbersStr.match(/[mq](\d{12})/g);
          if (rows) {
            qrNumbers = rows.map((row) => {
              const digits = row.slice(1);
              return [
                parseInt(digits.slice(0, 2), 10),
                parseInt(digits.slice(2, 4), 10),
                parseInt(digits.slice(4, 6), 10),
                parseInt(digits.slice(6, 8), 10),
                parseInt(digits.slice(8, 10), 10),
                parseInt(digits.slice(10, 12), 10),
              ];
            });
          }
        }
      }
    } catch (e) {
      console.error(e);
      if (e instanceof BadRequestException) {
        throw e;
      }
      throw new BadRequestException('이미지(QR) 처리 중 오류가 발생했습니다.');
    }

    // 3. Textract (QR로 이미 회차·번호가 확정된 경우 Textract 실패 시에도 QR 검증으로 정상 진행)
    let response: any = { Blocks: [] };
    try {
      // Textract는 JPEG/PNG만 지원하므로 WebP 등 포맷 호환을 위해 JPEG로 정규화
      const textractBytes = await sharp(buffer)
        .jpeg({ quality: 92 })
        .toBuffer();
      response = await this.textractClient.send(
        new DetectDocumentTextCommand({
          Document: { Bytes: textractBytes },
        }),
      );
    } catch (e) {
      if (qrEpisode && qrNumbers.length > 0) {
        console.warn(
          '[LottoOcrService] Textract unavailable, proceeding with QR-verified data:',
          (e as Error)?.message || e,
        );
      } else {
        console.error(e);
        throw new BadRequestException(
          '이미지 분석에 실패했습니다. 올바른 로또 이미지인지 확인해주세요.',
        );
      }
    }

    return this.parseTextractAndBlur(
      response,
      buffer,
      filePath,
      qrEpisode,
      qrNumbers,
      qrUrl,
      verificationType,
      qrBox,
    );
  }

  private async parseTextractAndBlur(
    response: any,
    buffer: Buffer,
    filePath: string,
    qrEpisode?: number,
    qrNumbers?: number[][],
    qrUrl?: string,
    verificationType: 'QR' | 'ONLINE_OCR' = 'QR',
    qrBox?: { left: number; top: number; width: number; height: number },
  ): Promise<{
    episode: number;
    rank: number;
    lottoIdentifier?: string;
    verificationType: 'QR' | 'ONLINE_OCR';
  }> {
    const blocks =
      response.Blocks?.filter((block: any) => block.BlockType === 'LINE') || [];

    // 1. 회차 찾기
    let episode = qrEpisode || 0;
    let epBlock = null;

    // QR로 회차를 안다면, 해당 회차가 포함된 블록을 우선 찾음
    if (qrEpisode) {
      for (const b of blocks.slice(0, 20)) {
        if (b.Text?.includes(qrEpisode.toString())) {
          epBlock = b;
          break;
        }
      }
    }

    if (!epBlock) {
      for (const b of blocks.slice(0, 20)) {
        const line = b.Text || '';
        const episodeMatch = line.match(/제\s*(\d+)\s*회?/);
        if (episodeMatch) {
          episode = parseInt(episodeMatch[1], 10);
          epBlock = b;
          break;
        }
      }
    }

    // 폴백 1: "제"나 "회"가 오인식되었지만 비슷한 문자가 있는 경우
    if (!epBlock) {
      for (const b of blocks.slice(0, 20)) {
        const line = b.Text || '';
        if (/[제회지히xXiI]/.test(line)) {
          const nums = line.match(/\d{3,4}/g);
          if (nums) {
            for (const numStr of nums) {
              const num = parseInt(numStr, 10);
              if (num >= 1 && num < 3000 && num !== 1000) {
                episode = num;
                epBlock = b;
                break;
              }
            }
          }
        }
        if (epBlock) break;
      }
    }

    // 폴백 2: 짧은 줄에 회차로 추정되는 숫자가 있는 경우
    if (!epBlock) {
      for (const b of blocks.slice(0, 20)) {
        const line = b.Text || '';
        if (
          line.length <= 25 &&
          !line.toLowerCase().includes('lotto') &&
          !line.includes('-') &&
          !line.includes(':')
        ) {
          const nums = line.match(/\d+/g);
          if (nums && nums.length <= 2) {
            for (const numStr of nums) {
              const num = parseInt(numStr, 10);
              if (num >= 1 && num < 3000 && num !== 1000) {
                episode = num;
                epBlock = b;
                break;
              }
            }
          }
        }
        if (epBlock) break;
      }
    }

    if (!episode) {
      throw new BadRequestException('로또 회차를 인식할 수 없습니다.');
    }

    // 2. 번호 라인 찾기
    const parsedBlocks: { nums: number[]; block: any }[] = [];

    // Extract all potential number blocks from Textract
    const textractBlocks: { nums: number[]; block: any }[] = [];
    for (const b of blocks) {
      const line = b.Text || '';

      // try original regex
      const numbersMatch = line.match(
        /([A-E])\s*(수\s*동|자\s*동|반\s*자\s*동)?\s*(\d{1,2})\s*(\d{1,2})\s*(\d{1,2})\s*(\d{1,2})\s*(\d{1,2})\s*(\d{1,2})/,
      );
      if (numbersMatch) {
        textractBlocks.push({
          nums: [
            parseInt(numbersMatch[3], 10),
            parseInt(numbersMatch[4], 10),
            parseInt(numbersMatch[5], 10),
            parseInt(numbersMatch[6], 10),
            parseInt(numbersMatch[7], 10),
            parseInt(numbersMatch[8], 10),
          ],
          block: b,
        });
        continue;
      }

      // try fallback regex
      let cleanedLine = line
        .replace(/[oO]/g, '0')
        .replace(/[ilI]/g, '1')
        .replace(/[sS]/g, '5')
        .replace(/[zZ]/g, '2')
        .replace(/[bB]/g, '8');
      const numsMatch = cleanedLine.match(/\b([0-4]?\d)\b/g);
      if (numsMatch && numsMatch.length >= 6) {
        // get the last 6 numbers
        const parsed = numsMatch.slice(-6).map((n) => parseInt(n, 10));
        if (parsed.every((n) => n >= 1 && n <= 45)) {
          textractBlocks.push({ nums: parsed, block: b });
        }
      }
    }

    if (qrNumbers && qrNumbers.length > 0) {
      // QR 코드 데이터가 있으면 QR 데이터를 최우선으로 사용!
      for (const qrNumSet of qrNumbers) {
        // 매칭되는 Textract block 찾기 (블러 처리를 위해)
        // 숫자가 가장 많이 일치하는 블록을 찾는다.
        let bestMatchBlock = null;
        let maxMatches = -1;

        for (const tb of textractBlocks) {
          let matches = 0;
          for (const n of qrNumSet) {
            if (tb.nums.includes(n)) matches++;
          }
          if (matches > maxMatches) {
            maxMatches = matches;
            bestMatchBlock = tb.block;
          }
        }

        // 매칭되는 블록이 없더라도 (OCR 실패) 빈 블록으로 추가하여 당첨 결과라도 맞게 나오게 함.
        // 블러는 못하더라도 당첨 확인은 정확함!
        parsedBlocks.push({
          nums: qrNumSet,
          block: bestMatchBlock,
        });
      }
    } else {
      // QR 코드 데이터가 없으면 Textract 결과 그대로 사용 (온라인 구매 내역 OCR 폴백)
      parsedBlocks.push(...textractBlocks);
    }

    if (parsedBlocks.length === 0) {
      throw new BadRequestException(
        '로또 번호를 인식할 수 없습니다. 종이 복권은 QR코드가 선명하게 보이도록 정면 촬영하고, 온라인 구매 내역은 라이트모드에서 회차와 6개 번호가 모두 보이게 전체 화면을 캡처해 주세요.',
      );
    }

    // 3. 당첨 번호 조회 및 등수 판독
    const winningInfo = await prisma.winningNumber.findUnique({
      where: { episode },
    });

    if (!winningInfo) {
      throw new BadRequestException(
        `DB에 ${episode}회 당첨 정보가 없어 판독할 수 없습니다.`,
      );
    }

    const winningNumbers = [
      winningInfo.lt1WnNo,
      winningInfo.lt2WnNo,
      winningInfo.lt3WnNo,
      winningInfo.lt4WnNo,
      winningInfo.lt5WnNo,
      winningInfo.lt6WnNo,
    ];
    const bonusNumber = winningInfo.ltBnsWnNo;

    let bestRank = 6;
    const winningBlocks: any[] = [];

    for (const pb of parsedBlocks) {
      let matchCount = 0;
      let bonusMatch = false;

      for (const num of pb.nums) {
        if (winningNumbers.includes(num)) matchCount++;
        else if (num === bonusNumber) bonusMatch = true;
      }

      let currentRank = 6;
      if (matchCount === 6) currentRank = 1;
      else if (matchCount === 5 && bonusMatch) currentRank = 2;
      else if (matchCount === 5) currentRank = 3;
      else if (matchCount === 4) currentRank = 4;
      else if (matchCount === 3) currentRank = 5;

      if (currentRank <= 5) {
        winningBlocks.push(pb.block);
      }
      if (currentRank < bestRank) bestRank = currentRank;
    }

    // 4. Blur 처리 및 S3 업로드
    try {
      const metadata = await sharp(buffer).metadata();
      const imgW = metadata.width!;
      const imgH = metadata.height!;

      const snippets: OverlayOptions[] = [];

      const extractSnippet = async (block: any) => {
        if (!block || !block.Geometry?.BoundingBox) return;
        const box = block.Geometry.BoundingBox;
        let left = Math.max(0, box.Left - 0.01);
        let top = Math.max(0, box.Top - 0.01);
        let width = Math.min(1 - left, box.Width + 0.02);
        let height = Math.min(1 - top, box.Height + 0.02);

        let px = Math.floor(left * imgW);
        let py = Math.floor(top * imgH);
        let pw = Math.floor(width * imgW);
        let ph = Math.floor(height * imgH);

        try {
          const snippetBuffer = await sharp(buffer)
            .extract({ left: px, top: py, width: pw, height: ph })
            .toBuffer();
          snippets.push({ input: snippetBuffer, left: px, top: py });
        } catch {
          // Ignore if out of bounds
        }
      };

      // 당첨된 경우만 원본 남김 (Textract 블록이 없는 QR 단독 폴백 시에는 QR 영역만 블러 처리)
      await extractSnippet(epBlock);
      for (const wb of winningBlocks) {
        await extractSnippet(wb);
      }

      if (snippets.length > 0) {
        // 배경을 블러 처리하고 회차·당첨 번호 영역만 선명하게 합성
        const blurredBuffer = await sharp(buffer).blur(30).toBuffer();
        const finalBuffer = await sharp(blurredBuffer)
          .composite(snippets)
          .png()
          .toBuffer();
        await fs.promises.writeFile(filePath, finalBuffer);
      } else if (qrBox && qrBox.width > 0 && qrBox.height > 0) {
        // Textract 없이 QR로만 검증된 경우: QR 코드 영역만 부분 블러해 개인식별 정보 보호
        const pad = 0.02;
        const px = Math.max(0, Math.floor((qrBox.left - pad) * imgW));
        const py = Math.max(0, Math.floor((qrBox.top - pad) * imgH));
        const pw = Math.min(
          imgW - px,
          Math.max(1, Math.ceil((qrBox.width + pad * 2) * imgW)),
        );
        const ph = Math.min(
          imgH - py,
          Math.max(1, Math.ceil((qrBox.height + pad * 2) * imgH)),
        );
        const blurredQr = await sharp(buffer)
          .extract({ left: px, top: py, width: pw, height: ph })
          .blur(20)
          .toBuffer();
        const finalBuffer = await sharp(buffer)
          .composite([{ input: blurredQr, left: px, top: py }])
          .png()
          .toBuffer();
        await fs.promises.writeFile(filePath, finalBuffer);
      }
    } catch (e) {
      console.error('Blur failed:', e);
      // 블러 처리에 실패해도 분석 결과 자체는 반환함
    }

    let resolvedIdentifier = qrUrl;
    if (verificationType === 'ONLINE_OCR') {
      const allLines = blocks.map((b: any) => String(b.Text || '')).join('\n');
      const issueMatch = allLines.match(
        /(?:발행번호|거래번호|주문번호|TR\s*NO)[^\dA-Za-z-]*([0-9A-Za-z-]{10,32})/i,
      );
      const normalizedRows = parsedBlocks
        .map((pb) => [...pb.nums].sort((a, b) => a - b).join('-'))
        .sort()
        .join('|');
      const fingerprintSource = issueMatch
        ? `${episode}:${issueMatch[1]}:${normalizedRows}`
        : `${episode}:${normalizedRows}`;
      const hash = createHash('sha256').update(fingerprintSource).digest('hex');
      resolvedIdentifier = `online:${episode}:${hash}`;
    }

    return {
      episode,
      rank: bestRank,
      lottoIdentifier: resolvedIdentifier,
      verificationType,
    };
  }
}
