import { BadRequestException, ConflictException } from '@nestjs/common';
import { YoutubeShortsController } from './youtube-shorts.controller';
import { SHORTS_TTS_VOICE_PRESETS } from '../domain/constants/tts-voices.constants';
import { prisma } from '../../../libs/prisma';
import { ShortsJobStatus } from '../../../generated/prisma/client';

jest.mock('../../../libs/prisma', () => ({
  prisma: {
    youtubeShortsJob: {
      findUnique: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
  },
}));

describe('YoutubeShortsController (Voice Presets & TOCTOU Re-synthesis)', () => {
  let controller: YoutubeShortsController;
  const mockCommandBus = { execute: jest.fn() } as any;
  const mockDispatcher = { dispatchRenderWorkflow: jest.fn() } as any;
  const mockGoogleTtsService = {
    synthesizeScenes: jest.fn(),
    synthesizeSingleScene: jest.fn(),
  } as any;

  const baseManifest = {
    version: 1,
    dayType: 'MON_TRIVIA',
    episode: 1200,
    fps: 30,
    width: 1080,
    height: 1920,
    totalFrames: 300,
    title: '테스트 쇼츠',
    ttsVoice: 'ko-KR-Chirp3-HD-Puck',
    scenes: [
      {
        id: 'scene-weekly-intro',
        type: 'INTRO',
        narration: '',
        subtitle: '핵또 주간 로또 숏츠',
        durationMs: 2000,
        durationInFrames: 60,
        startFrame: 0,
        audioBase64: '',
      },
      {
        id: 'mon-intro',
        type: 'BODY',
        narration: '퀴즈입니다.',
        subtitle: '퀴즈',
        durationMs: 4000,
        durationInFrames: 120,
        startFrame: 60,
        audioBase64: 'old-audio',
      },
    ],
  };

  beforeEach(() => {
    jest.clearAllMocks();
    controller = new YoutubeShortsController(
      mockCommandBus,
      mockDispatcher,
      mockGoogleTtsService,
    );
  });

  it('returns available TTS voice presets from listTtsVoices', () => {
    const res = controller.listTtsVoices();
    expect(res.success).toBe(true);
    expect(res.data).toEqual(SHORTS_TTS_VOICE_PRESETS);
  });

  it('rejects unknown ttsVoice with BadRequestException', async () => {
    (prisma.youtubeShortsJob.findUnique as jest.Mock).mockResolvedValue({
      id: 'job-1',
      status: ShortsJobStatus.READY_FOR_REVIEW,
      title: '테스트',
      description: '설명',
      tags: '[]',
      manifestJson: JSON.stringify(baseManifest),
      totalFrames: 300,
    });

    await expect(
      controller.updateShortsJob('job-1', { ttsVoice: 'unknown-voice-999' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects voice change when job is not READY_FOR_REVIEW (ConflictException)', async () => {
    (prisma.youtubeShortsJob.findUnique as jest.Mock).mockResolvedValue({
      id: 'job-1',
      status: ShortsJobStatus.RENDERING,
      title: '테스트',
      description: '설명',
      tags: '[]',
      manifestJson: JSON.stringify(baseManifest),
      totalFrames: 300,
    });

    await expect(
      controller.updateShortsJob('job-1', {
        ttsVoice: 'ko-KR-Chirp3-HD-Fenrir',
      }),
    ).rejects.toThrow(ConflictException);
    expect(mockGoogleTtsService.synthesizeScenes).not.toHaveBeenCalled();
  });

  it('throws ConflictException when TOCTOU updateMany returns count 0 after synthesis', async () => {
    (prisma.youtubeShortsJob.findUnique as jest.Mock).mockResolvedValue({
      id: 'job-1',
      status: ShortsJobStatus.READY_FOR_REVIEW,
      title: '테스트',
      description: '설명',
      tags: '[]',
      manifestJson: JSON.stringify(baseManifest),
      totalFrames: 300,
    });
    mockGoogleTtsService.synthesizeScenes.mockResolvedValue({
      scenes: baseManifest.scenes,
      totalFrames: 330,
      totalDurationMs: 11000,
      ttsVoice: 'ko-KR-Chirp3-HD-Fenrir',
    });
    (prisma.youtubeShortsJob.updateMany as jest.Mock).mockResolvedValue({
      count: 0,
    });

    await expect(
      controller.updateShortsJob('job-1', {
        ttsVoice: 'ko-KR-Chirp3-HD-Fenrir',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('re-synthesizes all scenes and atomically updates manifest when ttsVoice changes', async () => {
    const initialJob = {
      id: 'job-1',
      status: ShortsJobStatus.READY_FOR_REVIEW,
      title: '테스트',
      description: '설명',
      tags: '[]',
      manifestJson: JSON.stringify(baseManifest),
      totalFrames: 300,
    };
    const updatedJob = {
      ...initialJob,
      totalFrames: 330,
    };

    (prisma.youtubeShortsJob.findUnique as jest.Mock)
      .mockResolvedValueOnce(initialJob)
      .mockResolvedValueOnce(updatedJob);
    mockGoogleTtsService.synthesizeScenes.mockResolvedValue({
      scenes: baseManifest.scenes.map((s) => ({
        ...s,
        audioBase64: s.narration ? 'new-fenrir-audio' : '',
      })),
      totalFrames: 330,
      totalDurationMs: 11000,
      ttsVoice: 'ko-KR-Chirp3-HD-Fenrir',
    });
    (prisma.youtubeShortsJob.updateMany as jest.Mock).mockResolvedValue({
      count: 1,
    });

    const result = await controller.updateShortsJob('job-1', {
      ttsVoice: 'ko-KR-Chirp3-HD-Fenrir',
    });

    expect(mockGoogleTtsService.synthesizeScenes).toHaveBeenCalledWith(
      expect.any(Array),
      { voiceName: 'ko-KR-Chirp3-HD-Fenrir' },
    );
    expect(prisma.youtubeShortsJob.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'job-1', status: ShortsJobStatus.READY_FOR_REVIEW },
      }),
    );
    expect(result.data.manifest.ttsVoice).toBe('ko-KR-Chirp3-HD-Fenrir');
    expect(result.data.manifest.totalFrames).toBe(330);
  });
});
