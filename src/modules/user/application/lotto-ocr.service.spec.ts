import { BadRequestException } from '@nestjs/common';
import * as fs from 'fs';
import { LottoOcrService } from './lotto-ocr.service';
import { prisma } from '../../../libs/prisma';

jest.mock('../../../libs/prisma', () => ({
  prisma: {
    winningNumber: {
      findUnique: jest.fn(),
    },
  },
}));

const mockJsQr = jest.fn();
jest.mock('jsqr', () => ({
  __esModule: true,
  default: (...args: any[]) => mockJsQr(...args),
}));

jest.mock('sharp', () => {
  const mockSharpInstance: any = {
    rotate: jest.fn().mockReturnThis(),
    resize: jest.fn().mockReturnThis(),
    ensureAlpha: jest.fn().mockReturnThis(),
    raw: jest.fn().mockReturnThis(),
    metadata: jest.fn().mockResolvedValue({ width: 800, height: 1200 }),
    extract: jest.fn().mockReturnThis(),
    blur: jest.fn().mockReturnThis(),
    composite: jest.fn().mockReturnThis(),
    jpeg: jest.fn().mockReturnThis(),
    png: jest.fn().mockReturnThis(),
    toBuffer: jest.fn().mockImplementation((opts?: any) => {
      if (opts?.resolveWithObject) {
        return Promise.resolve({
          data: Buffer.alloc(16),
          info: { width: 2, height: 2 },
        });
      }
      return Promise.resolve(Buffer.from('mock-image'));
    }),
  };
  return jest.fn(() => mockSharpInstance);
});

describe('LottoOcrService (QR-First + Online-OCR Fallback)', () => {
  let service: LottoOcrService;
  let mockTextractSend: jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new LottoOcrService();
    mockTextractSend = jest.fn();
    (service as any).textractClient = { send: mockTextractSend };

    jest
      .spyOn(fs.promises, 'readFile')
      .mockResolvedValue(Buffer.from('fake-file'));
    jest.spyOn(fs.promises, 'mkdir').mockResolvedValue(undefined);
    jest.spyOn(fs.promises, 'writeFile').mockResolvedValue(undefined);

    (prisma.winningNumber.findUnique as jest.Mock).mockResolvedValue({
      episode: 1150,
      lt1WnNo: 1,
      lt2WnNo: 2,
      lt3WnNo: 3,
      lt4WnNo: 4,
      lt5WnNo: 5,
      lt6WnNo: 6,
      ltBnsWnNo: 7,
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('returns verificationType QR and qrUrl when valid Donghaeng QR is decoded', async () => {
    const qrUrl = 'http://m.dhlottery.co.kr/?v=1150m010203101112';
    mockJsQr.mockReturnValue({ data: qrUrl });
    mockTextractSend.mockResolvedValue({
      Blocks: [
        { BlockType: 'LINE', Text: '제 1150 회' },
        { BlockType: 'LINE', Text: 'A 자동 01 02 03 10 11 12' },
      ],
    });

    const result = await service.analyzeLottoImage(
      'https://hactto.com/hactto/v1/attachments/ticket-qr.jpg',
    );

    expect(result).toEqual({
      episode: 1150,
      rank: 5,
      lottoIdentifier: qrUrl,
      verificationType: 'QR',
    });
  });

  it('falls back to ONLINE_OCR with normalized SHA-256 identifier when QR is absent on online receipt', async () => {
    mockJsQr.mockReturnValue(null);
    mockTextractSend.mockResolvedValue({
      Blocks: [
        { BlockType: 'LINE', Text: '동행복권 로또 6/45 제 1150 회' },
        { BlockType: 'LINE', Text: '발행번호 12345-67890-12345-67890' },
        { BlockType: 'LINE', Text: 'A 자동 01 02 03 04 20 30' },
      ],
    });

    const result = await service.analyzeLottoImage(
      'https://hactto.com/hactto/v1/attachments/online-receipt.png',
    );

    expect(result.episode).toBe(1150);
    expect(result.rank).toBe(4);
    expect(result.verificationType).toBe('ONLINE_OCR');
    expect(result.lottoIdentifier).toMatch(/^online:1150:[a-f0-9]{64}$/);
  });

  it('throws BadRequestException with capture guidance when neither QR nor valid numbers are recognized', async () => {
    mockJsQr.mockReturnValue(null);
    mockTextractSend.mockResolvedValue({
      Blocks: [{ BlockType: 'LINE', Text: '제 1150 회' }],
    });

    await expect(
      service.analyzeLottoImage(
        'https://hactto.com/hactto/v1/attachments/blurry.png',
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('merges split Textract WORD blocks on the same visual row to unblur winning numbers', async () => {
    const sharpMock = jest.requireMock('sharp');
    const mockInstance = sharpMock();
    const qrUrl = 'http://m.dhlottery.co.kr/?v=1150m010203101112m202122232425';
    mockJsQr.mockReturnValue({ data: qrUrl });
    mockTextractSend.mockResolvedValue({
      Blocks: [
        {
          BlockType: 'LINE',
          Text: '제 1150 회',
          Geometry: {
            BoundingBox: { Left: 0.2, Top: 0.1, Width: 0.3, Height: 0.04 },
          },
        },
        // Split WORD tokens for winning row A (slightly tilted Y)
        ...[
          { t: '01', l: 0.2, top: 0.4 },
          { t: '02', l: 0.3, top: 0.402 },
          { t: '03', l: 0.4, top: 0.404 },
          { t: '10', l: 0.5, top: 0.405 },
          { t: '11', l: 0.6, top: 0.406 },
          { t: '12', l: 0.7, top: 0.408 },
        ].map((w) => ({
          BlockType: 'WORD',
          Text: w.t,
          Geometry: {
            BoundingBox: { Left: w.l, Top: w.top, Width: 0.05, Height: 0.025 },
          },
        })),
      ],
    });

    const result = await service.analyzeLottoImage(
      'https://hactto.com/hactto/v1/attachments/split-words.jpg',
    );

    expect(result.rank).toBe(5);
    // Both episode snippet and winning WORD-merged row snippet should be composited
    expect(mockInstance.blur).toHaveBeenCalledWith(30);
    expect(mockInstance.composite).toHaveBeenCalledTimes(1);
    const compositedOverlays = mockInstance.composite.mock.calls[0][0];
    expect(compositedOverlays).toHaveLength(2);
  });

  it('enforces Fail-Closed full blur when Textract returns no blocks on QR-verified ticket', async () => {
    const sharpMock = jest.requireMock('sharp');
    const mockInstance = sharpMock();
    const qrUrl = 'http://m.dhlottery.co.kr/?v=1150m010203101112';
    mockJsQr.mockReturnValue({ data: qrUrl });
    mockTextractSend.mockRejectedValue(new Error('Textract down'));

    const result = await service.analyzeLottoImage(
      'https://hactto.com/hactto/v1/attachments/qr-only.jpg',
    );

    expect(result.episode).toBe(1150);
    expect(result.rank).toBe(5);
    expect(mockInstance.blur).toHaveBeenCalledWith(30);
    expect(mockInstance.composite).not.toHaveBeenCalled();
  });

  it('parses QR identifier and computes only winning lines (including 2nd-place bonus)', () => {
    const qrUrl =
      'http://m.dhlottery.co.kr/?v=1150m010203040507m101112131415m010203202122';
    const parsed = LottoOcrService.parseQrGamesFromIdentifier(qrUrl);
    expect(parsed).toEqual({
      episode: 1150,
      games: [
        [1, 2, 3, 4, 5, 7],
        [10, 11, 12, 13, 14, 15],
        [1, 2, 3, 20, 21, 22],
      ],
    });

    const winningLines = LottoOcrService.computeWinningLines(
      parsed!.games,
      [1, 2, 3, 4, 5, 6],
      7,
    );
    expect(winningLines).toEqual([
      {
        numbers: [1, 2, 3, 4, 5, 7],
        rank: 2,
        matchedNumbers: [1, 2, 3, 4, 5],
        bonusMatched: true,
      },
      {
        numbers: [1, 2, 3, 20, 21, 22],
        rank: 5,
        matchedNumbers: [1, 2, 3],
        bonusMatched: false,
      },
    ]);
  });
});
