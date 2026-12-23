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

export interface WinningLineInfo {
  numbers: number[];
  rank: number;
  matchedNumbers: number[];
  bonusMatched: boolean;
}

interface NormalizedBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

@Injectable()
export class LottoOcrService {
  private textractClient: TextractClient;

  static getPrivateOriginalPath(filename: string): string {
    return path.join(
      __dirname,
      '..',
      '..',
      '..',
      '..',
      'private-originals',
      path.basename(filename),
    );
  }

  static parseQrGamesFromIdentifier(
    lottoIdentifier?: string | null,
  ): { episode: number; games: number[][] } | null {
    if (!lottoIdentifier || lottoIdentifier.startsWith('online:')) {
      return null;
    }
    const urlMatch = lottoIdentifier.match(/v=(\d+)(.*)/);
    if (!urlMatch) return null;

    const episode = parseInt(urlMatch[1], 10);
    if (!Number.isFinite(episode) || episode <= 0) return null;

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

    if (games.length === 0) return null;
    return { episode, games };
  }

  static computeWinningLines(
    games: number[][],
    winningNumbers: number[],
    bonusNumber: number,
  ): WinningLineInfo[] {
    const winningSet = new Set(winningNumbers);
    const results: WinningLineInfo[] = [];

    for (const game of games) {
      const matchedNumbers = game.filter((n) => winningSet.has(n));
      const bonusMatched = game.includes(bonusNumber);
      const matchCount = matchedNumbers.length;

      let rank = 6;
      if (matchCount === 6) rank = 1;
      else if (matchCount === 5 && bonusMatched) rank = 2;
      else if (matchCount === 5) rank = 3;
      else if (matchCount === 4) rank = 4;
      else if (matchCount === 3) rank = 5;

      if (rank <= 5) {
        results.push({
          numbers: [...game].sort((a, b) => a - b),
          rank,
          matchedNumbers: [...matchedNumbers].sort((a, b) => a - b),
          bonusMatched,
        });
      }
    }

    return results.sort((a, b) => a.rank - b.rank);
  }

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
   * Donghaeng Lottery ticket parser for /analyze, /history, /ledger.
   * 1) Fast in-memory QR scan (physical ticket)
   * 2) Automatic AWS Textract OCR fallback (online purchase receipt without QR)
   * Extracts episode and up to 5 games (each 6 sorted unique numbers in 1..45).
   */
  async scanTicketBuffer(rawBuffer: Buffer): Promise<{
    episode: number | null;
    games: number[][];
    verificationType: 'QR' | 'ONLINE_OCR';
  }> {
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

    if (decodedData) {
      if (
        !decodedData.includes('lotto') &&
        !decodedData.includes('dhlottery')
      ) {
        throw new BadRequestException(
          '동행복권 로또 6/45 QR 코드가 아닙니다. 용지 우측 상단의 QR 코드나 온라인 구매내역 이미지를 올려주세요.',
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
        verificationType: 'QR',
      };
    }

    // Fallback: Online purchase receipt OCR via AWS Textract (no QR code)
    return this.scanOnlineReceiptViaTextract(rotatedBuffer);
  }

  private async scanOnlineReceiptViaTextract(rotatedBuffer: Buffer): Promise<{
    episode: number | null;
    games: number[][];
    verificationType: 'ONLINE_OCR';
  }> {
    let response: any;
    try {
      const textractBytes = await sharp(rotatedBuffer)
        .jpeg({ quality: 92 })
        .toBuffer();
      response = await this.textractClient.send(
        new DetectDocumentTextCommand({
          Document: { Bytes: textractBytes },
        }),
      );
    } catch (e) {
      console.error('[LottoOcrService] Online receipt Textract failed:', e);
      throw new BadRequestException(
        '로또 용지의 QR 코드 또는 온라인 구매내역 번호를 인식하지 못했습니다. 선명한 사진이나 온라인 구매내역 캡처 이미지를 올려주세요.',
      );
    }

    const blocks =
      response?.Blocks?.filter((block: any) => block.BlockType === 'LINE') ||
      [];

    // 1. Extract episode
    let episode: number | null = null;
    for (const b of blocks.slice(0, 20)) {
      const line = String(b.Text || '');
      const episodeMatch = line.match(/제\s*(\d+)\s*회?/);
      if (episodeMatch) {
        const parsed = parseInt(episodeMatch[1], 10);
        if (parsed >= 1 && parsed < 5000) {
          episode = parsed;
          break;
        }
      }
    }
    if (!episode) {
      for (const b of blocks.slice(0, 20)) {
        const line = String(b.Text || '');
        if (/[제회지히xXiI]/.test(line)) {
          const nums = line.match(/\d{3,4}/g);
          if (nums) {
            for (const numStr of nums) {
              const num = parseInt(numStr, 10);
              if (num >= 1 && num < 5000 && num !== 1000) {
                episode = num;
                break;
              }
            }
          }
        }
        if (episode) break;
      }
    }

    // 2. Extract games from WORD rows + LINE regex
    const rawGames: number[][] = [];
    const wordCandidates = this.extractWordRowCandidates(
      response?.Blocks || [],
    );
    for (const wc of wordCandidates) {
      rawGames.push(wc.nums);
    }

    for (const b of blocks) {
      const line = String(b.Text || '');
      const numbersMatch = line.match(
        /([A-E])\s*(수\s*동|자\s*동|반\s*자\s*동)?\s*(\d{1,2})\s*(\d{1,2})\s*(\d{1,2})\s*(\d{1,2})\s*(\d{1,2})\s*(\d{1,2})/,
      );
      if (numbersMatch) {
        const parsed = [
          parseInt(numbersMatch[3], 10),
          parseInt(numbersMatch[4], 10),
          parseInt(numbersMatch[5], 10),
          parseInt(numbersMatch[6], 10),
          parseInt(numbersMatch[7], 10),
          parseInt(numbersMatch[8], 10),
        ];
        if (
          parsed.every((n) => n >= 1 && n <= 45) &&
          new Set(parsed).size === 6
        ) {
          rawGames.push(parsed);
        }
        continue;
      }

      const cleanedLine = line
        .replace(/^\s*[A-E]\s*(?:수\s*동|자\s*동|반\s*자\s*동)?\s*/i, '')
        .replace(/[oO]/g, '0')
        .replace(/[ilI]/g, '1')
        .replace(/[sS]/g, '5')
        .replace(/[zZ]/g, '2')
        .replace(/[bB]/g, '8');
      const numsMatch = cleanedLine.match(/\b([0-4]?\d)\b/g);
      if (numsMatch && numsMatch.length >= 6) {
        const parsed = numsMatch.slice(-6).map((n) => parseInt(n, 10));
        if (
          parsed.every((n) => n >= 1 && n <= 45) &&
          new Set(parsed).size === 6
        ) {
          rawGames.push(parsed);
        }
      }
    }

    // Deduplicate while preserving top-to-bottom order (max 5 games)
    const seen = new Set<string>();
    const games: number[][] = [];
    for (const g of rawGames) {
      const sorted = [...g].sort((a, b) => a - b);
      const key = sorted.join('-');
      if (seen.has(key)) continue;
      seen.add(key);
      games.push(sorted);
      if (games.length >= 5) break;
    }

    if (games.length === 0) {
      throw new BadRequestException(
        '로또 번호를 인식하지 못했습니다. 종이 용지는 QR 코드가 선명하게 보이도록 촬영하고, 온라인 구매용지는 회차와 6개 번호가 모두 보이도록 캡처해 주세요.',
      );
    }

    return {
      episode,
      games,
      verificationType: 'ONLINE_OCR',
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

      // 정적 서빙 경로 외부(private-originals/)에 원본 격리 보관 (게시글 삭제 시 동기 삭제)
      try {
        const privatePath = LottoOcrService.getPrivateOriginalPath(filename);
        await fs.promises.mkdir(path.dirname(privatePath), { recursive: true });
        await fs.promises.writeFile(privatePath, buffer);
      } catch (archiveErr) {
        console.warn(
          '[LottoOcrService] Failed to archive private original:',
          (archiveErr as Error)?.message || archiveErr,
        );
      }
    } catch (e) {
      console.error(e);
      throw new BadRequestException('이미지를 로컬에서 가져올 수 없습니다.');
    }

    let qrEpisode: number | undefined;
    let qrNumbers: number[][] = [];
    let qrUrl: string | undefined;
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
    );
  }

  private extractWordRowCandidates(allBlocks: any[]): {
    nums: number[];
    box: NormalizedBox;
  }[] {
    const wordBlocks = allBlocks
      .filter(
        (b: any) =>
          b?.BlockType === 'WORD' &&
          typeof b.Text === 'string' &&
          b.Geometry?.BoundingBox,
      )
      .map((b: any) => {
        const box = b.Geometry.BoundingBox;
        return {
          text: String(b.Text).trim(),
          left: Number(box.Left),
          top: Number(box.Top),
          width: Number(box.Width),
          height: Number(box.Height),
          centerY: Number(box.Top) + Number(box.Height) / 2,
        };
      })
      .filter(
        (w) =>
          Number.isFinite(w.left) &&
          Number.isFinite(w.top) &&
          Number.isFinite(w.width) &&
          Number.isFinite(w.height) &&
          w.width > 0 &&
          w.height > 0,
      );

    if (wordBlocks.length < 6) return [];

    const heights = wordBlocks.map((w) => w.height).sort((a, b) => a - b);
    const medianH = heights[Math.floor(heights.length / 2)] || 0.015;
    const rowTolerance = Math.max(0.012, medianH * 0.85);

    const sortedByY = [...wordBlocks].sort((a, b) => a.centerY - b.centerY);
    const rows: (typeof wordBlocks)[] = [];

    for (const w of sortedByY) {
      let placed = false;
      for (const row of rows) {
        const rowAvgY =
          row.reduce((sum, item) => sum + item.centerY, 0) / row.length;
        if (Math.abs(w.centerY - rowAvgY) <= rowTolerance) {
          row.push(w);
          placed = true;
          break;
        }
      }
      if (!placed) {
        rows.push([w]);
      }
    }

    const candidates: { nums: number[]; box: NormalizedBox }[] = [];

    for (const row of rows) {
      row.sort((a, b) => a.left - b.left);
      const numberWords: { num: number; word: (typeof wordBlocks)[0] }[] = [];

      for (const w of row) {
        // Skip single-letter game row labels (A~E) so 'B' is never misread as '8'
        if (/^[A-E]$/i.test(w.text)) {
          continue;
        }
        const cleaned = w.text
          .replace(/[oO]/g, '0')
          .replace(/[ilI]/g, '1')
          .replace(/[sS]/g, '5')
          .replace(/[zZ]/g, '2')
          .replace(/[bB]/g, '8');

        // Single 1-2 digit token (typical WORD block on lottery ticket)
        if (/^\d{1,2}$/.test(cleaned)) {
          const n = parseInt(cleaned, 10);
          if (n >= 1 && n <= 45) {
            numberWords.push({ num: n, word: w });
          }
          continue;
        }

        // Occasionally Textract merges 2+ adjacent numbers into one WORD token
        const subTokens = cleaned.match(/\b([0-4]?\d)\b/g);
        if (subTokens && subTokens.length >= 2 && subTokens.length <= 6) {
          const parsed = subTokens.map((t) => parseInt(t, 10));
          if (parsed.every((n) => n >= 1 && n <= 45)) {
            for (const n of parsed) {
              numberWords.push({ num: n, word: w });
            }
          }
        }
      }

      if (numberWords.length >= 6) {
        // Generate sliding windows of 6 so leading prefix digits don't skew matching
        for (let i = 0; i <= numberWords.length - 6; i++) {
          const slice = numberWords.slice(i, i + 6);
          const nums = slice.map((item) => item.num);
          if (new Set(nums).size !== 6) continue;

          const minLeft = Math.min(...slice.map((item) => item.word.left));
          const minTop = Math.min(...slice.map((item) => item.word.top));
          const maxRight = Math.max(
            ...slice.map((item) => item.word.left + item.word.width),
          );
          const maxBottom = Math.max(
            ...slice.map((item) => item.word.top + item.word.height),
          );

          candidates.push({
            nums,
            box: {
              left: minLeft,
              top: minTop,
              width: Math.max(0, maxRight - minLeft),
              height: Math.max(0, maxBottom - minTop),
            },
          });
        }
      }
    }

    return candidates;
  }

  private toNormalizedBox(block: any): NormalizedBox | null {
    const box = block?.Geometry?.BoundingBox;
    if (!box) return null;
    return {
      left: Number(box.Left),
      top: Number(box.Top),
      width: Number(box.Width),
      height: Number(box.Height),
    };
  }

  private async parseTextractAndBlur(
    response: any,
    buffer: Buffer,
    filePath: string,
    qrEpisode?: number,
    qrNumbers?: number[][],
    qrUrl?: string,
    verificationType: 'QR' | 'ONLINE_OCR' = 'QR',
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

    // 2. 번호 라인 찾기 (LINE 블록 + WORD Y좌표 행 병합)
    const parsedBlocks: { nums: number[]; box: NormalizedBox | null }[] = [];

    // Extract all potential number rows from Textract LINE blocks
    const textractRows: {
      nums: number[];
      box: NormalizedBox | null;
      source: 'WORD' | 'LINE';
    }[] = [];

    const wordRowCandidates = this.extractWordRowCandidates(
      response.Blocks || [],
    );
    for (const wc of wordRowCandidates) {
      textractRows.push({ nums: wc.nums, box: wc.box, source: 'WORD' });
    }

    for (const b of blocks) {
      const line = b.Text || '';

      // try original regex
      const numbersMatch = line.match(
        /([A-E])\s*(수\s*동|자\s*동|반\s*자\s*동)?\s*(\d{1,2})\s*(\d{1,2})\s*(\d{1,2})\s*(\d{1,2})\s*(\d{1,2})\s*(\d{1,2})/,
      );
      if (numbersMatch) {
        textractRows.push({
          nums: [
            parseInt(numbersMatch[3], 10),
            parseInt(numbersMatch[4], 10),
            parseInt(numbersMatch[5], 10),
            parseInt(numbersMatch[6], 10),
            parseInt(numbersMatch[7], 10),
            parseInt(numbersMatch[8], 10),
          ],
          box: this.toNormalizedBox(b),
          source: 'LINE',
        });
        continue;
      }

      // try fallback regex
      const cleanedLine = line
        .replace(/^\s*[A-E]\s*(?:수\s*동|자\s*동|반\s*자\s*동)?\s*/i, '')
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
          textractRows.push({
            nums: parsed,
            box: this.toNormalizedBox(b),
            source: 'LINE',
          });
        }
      }
    }

    if (qrNumbers && qrNumbers.length > 0) {
      // QR 코드 데이터가 있으면 QR 데이터를 최우선으로 사용!
      for (const qrNumSet of qrNumbers) {
        // 매칭되는 Textract 행 찾기 (최소 4개 이상 일치해야 화이트리스트 블러 해제)
        let bestMatchBox: NormalizedBox | null = null;
        let maxMatches = 0;
        let bestSource: 'WORD' | 'LINE' | null = null;

        for (const tr of textractRows) {
          if (!tr.box) continue;
          let matches = 0;
          for (const n of qrNumSet) {
            if (tr.nums.includes(n)) matches++;
          }
          // Prefer higher match count; break ties in favor of tighter WORD-union box
          if (
            matches >= 4 &&
            (matches > maxMatches ||
              (matches === maxMatches &&
                tr.source === 'WORD' &&
                bestSource !== 'WORD'))
          ) {
            maxMatches = matches;
            bestMatchBox = tr.box;
            bestSource = tr.source;
          }
        }

        // 매칭되는 블록이 없더라도 (OCR 실패) box=null로 추가하여 당첨 판정은 정확히 수행 (Fail-Closed 유지)
        parsedBlocks.push({
          nums: qrNumSet,
          box: bestMatchBox,
        });
      }
    } else {
      // QR 코드 데이터가 없으면 Textract 결과 그대로 사용 (온라인 구매 내역 OCR 폴백)
      // WORD 행 후보와 LINE 행 후보 중복 제거 (번호 조합 기준)
      const seenKey = new Set<string>();
      for (const tr of textractRows) {
        const key = [...tr.nums].sort((a, b) => a - b).join('-');
        if (seenKey.has(key)) continue;
        seenKey.add(key);
        parsedBlocks.push({ nums: tr.nums, box: tr.box });
      }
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

    if (
      !winningInfo ||
      winningInfo.isDrawn === false ||
      winningInfo.lt1WnNo <= 0
    ) {
      throw new BadRequestException(
        `제 ${episode}회는 아직 추첨이 진행되지 않은 회차입니다. 토요일 추첨 발표 후 다시 인증해 주세요.`,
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
    const winningBoxes: NormalizedBox[] = [];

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

      if (currentRank <= 5 && pb.box) {
        winningBoxes.push(pb.box);
      }
      if (currentRank < bestRank) bestRank = currentRank;
    }

    // 4. Fail-Closed Blur 처리 (전체 블러 기본, 검증된 회차·당첨 번호 행만 화이트리스트 해제)
    try {
      const metadata = await sharp(buffer).metadata();
      const imgW = metadata.width!;
      const imgH = metadata.height!;

      const snippets: OverlayOptions[] = [];

      const extractSnippet = async (box: NormalizedBox | null) => {
        if (!box) return;
        const left = Math.max(0, box.left - 0.015);
        const top = Math.max(0, box.top - 0.01);
        const width = Math.min(1 - left, box.width + 0.03);
        const height = Math.min(1 - top, box.height + 0.02);

        const px = Math.floor(left * imgW);
        const py = Math.floor(top * imgH);
        const pw = Math.max(1, Math.floor(width * imgW));
        const ph = Math.max(1, Math.floor(height * imgH));

        try {
          const snippetBuffer = await sharp(buffer)
            .extract({ left: px, top: py, width: pw, height: ph })
            .toBuffer();
          snippets.push({ input: snippetBuffer, left: px, top: py });
        } catch {
          // Ignore if out of bounds
        }
      };

      await extractSnippet(this.toNormalizedBox(epBlock));
      for (const wb of winningBoxes) {
        await extractSnippet(wb);
      }

      // 100% Fail-Closed: 미탐지 시에도 전체 블러를 유지하여 QR·바코드·TR번호·판매점명 유출 차단
      const blurredBuffer = await sharp(buffer).blur(30).toBuffer();
      const finalPipeline =
        snippets.length > 0
          ? sharp(blurredBuffer).composite(snippets)
          : sharp(blurredBuffer);
      const finalBuffer = await finalPipeline.png().toBuffer();
      await fs.promises.writeFile(filePath, finalBuffer);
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
