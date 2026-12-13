import { BadRequestException, ConflictException } from '@nestjs/common';
import { YoutubeShortsController } from './youtube-shorts.controller';
import {
  DEFAULT_FALLBACK_TTS_VOICE,
  SHORTS_TTS_VOICE_PRESETS,
} from '../domain/constants/tts-voices.constants';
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
  const mockDispatcher = {
    dispatchRenderWorkflow: jest.fn(),
    dispatchThumbnailReplace: jest.fn(),
  } as any;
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

  it('persists and clears manifest.thumbnail override via updateShortsJob', async () => {
    const uploadedJob = {
      id: 'job-thumb-1',
      status: ShortsJobStatus.UPLOADED,
      title: '1등 당첨번호 숨겨진 비밀 #Shorts',
      description: '설명',
      tags: '[]',
      manifestJson: JSON.stringify(baseManifest),
      totalFrames: 300,
    };

    (prisma.youtubeShortsJob.findUnique as jest.Mock).mockResolvedValue(
      uploadedJob,
    );
    (prisma.youtubeShortsJob.update as jest.Mock).mockImplementation(
      ({ data }) => Promise.resolve({ ...uploadedJob, ...data }),
    );

    const saved = await controller.updateShortsJob('job-thumb-1', {
      thumbnail: {
        headline: '1등 번호의\n숨겨진 패턴',
        highlightKeyword: '숨겨진 패턴',
        highlights: [
          { keyword: '1등 번호', color: 'cyan' },
          { keyword: '숨겨진 패턴', color: 'coral' },
        ],
        topBadge: '충격 분석',
      },
    });

    expect(saved.data.manifest.thumbnail).toEqual({
      headline: '1등 번호의\n숨겨진 패턴',
      highlightKeyword: '숨겨진 패턴',
      highlights: [
        { keyword: '1등 번호', color: 'cyan' },
        { keyword: '숨겨진 패턴', color: 'coral' },
      ],
      topBadge: '충격 분석',
    });

    const cleared = await controller.updateShortsJob('job-thumb-1', {
      thumbnail: null,
    });
    expect(cleared.data.manifest.thumbnail).toBeUndefined();
  });

  it('gets and updates YouTube Shorts runtime settings (weeklyIntroEnabled)', async () => {
    const initial = await controller.getShortsSettings();
    expect(initial.success).toBe(true);
    expect(initial.data.weeklyIntroEnabled).toBe(false);

    const updated = await controller.updateShortsSettings({
      weeklyIntroEnabled: true,
    });
    expect(updated.success).toBe(true);
    expect(updated.data.weeklyIntroEnabled).toBe(true);
  });

  it('delegates thumbnail replace request to dispatcherService.dispatchThumbnailReplace', async () => {
    mockDispatcher.dispatchThumbnailReplace.mockResolvedValue({
      dispatched: true,
      jobId: 'job-thumb-2',
      youtubeVideoId: 'vid-123',
      message: 'started',
    });

    const res = await controller.replaceShortsThumbnail('job-thumb-2');
    expect(mockDispatcher.dispatchThumbnailReplace).toHaveBeenCalledWith(
      'job-thumb-2',
    );
    expect(res.success).toBe(true);
    expect(res.data.youtubeVideoId).toBe('vid-123');
  });

  it('updates manifest.thumbnailSync without altering job.status on thumbnail-complete failure', async () => {
    process.env.SHORTS_WEBHOOK_SECRET = 'test-secret';
    const uploadedJob = {
      id: 'job-thumb-3',
      status: ShortsJobStatus.UPLOADED,
      youtubeVideoId: 'vid-999',
      title: '테스트',
      description: '설명',
      tags: '[]',
      manifestJson: JSON.stringify(baseManifest),
      totalFrames: 300,
    };
    (prisma.youtubeShortsJob.findUnique as jest.Mock).mockResolvedValue(
      uploadedJob,
    );
    (prisma.youtubeShortsJob.update as jest.Mock).mockResolvedValue(
      uploadedJob,
    );

    const res = await controller.completeWorkerThumbnail(
      'job-thumb-3',
      'test-secret',
      {
        success: false,
        githubRunId: 'run-42',
        status: 'FAILED',
        reason: 'thumbnails.set HTTP 403 quotaExceeded',
      },
    );

    expect(res.success).toBe(true);
    expect(res.data?.status).toBe(ShortsJobStatus.UPLOADED);
    expect(res.data?.thumbnailSync?.status).toBe('FAILED');
    expect(res.data?.thumbnailSync?.error).toContain('quotaExceeded');

    // Verify prisma.update ONLY wrote manifestJson (never status or errorMessage)
    const updateCall = (prisma.youtubeShortsJob.update as jest.Mock).mock
      .calls[0][0];
    expect(Object.keys(updateCall.data)).toEqual(['manifestJson']);
  });

  it('allows title/thumbnail update on UPLOADED legacy job without ttsVoice and keeps scenes/totalFrames/trivia immutable', async () => {
    const legacyManifest = {
      ...baseManifest,
      ttsVoice: undefined,
      trivia: { question: '원본 퀴즈 질문' },
      scenes: [
        {
          ...baseManifest.scenes[0],
          durationInFrames: 20, // legacy frame below minAllowedFrames
        },
        baseManifest.scenes[1],
      ],
      totalFrames: 140,
    };
    const uploadedLegacyJob = {
      id: 'job-legacy-uploaded',
      status: ShortsJobStatus.UPLOADED,
      youtubeVideoId: 'vid-legacy',
      title: '기존 제목',
      description: '기존 설명',
      tags: '[]',
      manifestJson: JSON.stringify(legacyManifest),
      totalFrames: 140,
    };

    (prisma.youtubeShortsJob.findUnique as jest.Mock).mockResolvedValue(
      uploadedLegacyJob,
    );
    (prisma.youtubeShortsJob.update as jest.Mock).mockImplementation(
      ({ data }) => Promise.resolve({ ...uploadedLegacyJob, ...data }),
    );

    const saved = await controller.updateShortsJob('job-legacy-uploaded', {
      title: '새 숏츠 제목 #Shorts',
      description: '새 설명',
      ttsVoice: DEFAULT_FALLBACK_TTS_VOICE,
      regenerateTts: false,
      trivia: { question: '변조 시도 질문' },
      thumbnail: { headline: '새 썸네일' },
      scenes: [
        {
          id: 'scene-weekly-intro',
          subtitle: '변조 시도 자막',
          durationInFrames: 999,
        },
      ],
    });

    expect(mockGoogleTtsService.synthesizeScenes).not.toHaveBeenCalled();
    expect(mockGoogleTtsService.synthesizeSingleScene).not.toHaveBeenCalled();
    expect(saved.data.title).toBe('새 숏츠 제목 #Shorts');
    expect(saved.data.manifest.thumbnail).toEqual({ headline: '새 썸네일' });
    // Scenes, totalFrames, and trivia must remain untouched for UPLOADED jobs
    expect(saved.data.manifest.scenes[0].subtitle).toBe('핵또 주간 로또 숏츠');
    expect(saved.data.manifest.scenes[0].durationInFrames).toBe(20);
    expect(saved.data.manifest.totalFrames).toBe(140);
    expect(saved.data.manifest.trivia).toEqual({ question: '원본 퀴즈 질문' });
  });

  it('does not trigger accidental full-scene TTS re-synthesis on READY_FOR_REVIEW legacy job when default ttsVoice is sent', async () => {
    const legacyManifest = {
      ...baseManifest,
      ttsVoice: undefined,
    };
    const reviewLegacyJob = {
      id: 'job-legacy-review',
      status: ShortsJobStatus.READY_FOR_REVIEW,
      title: '기존 제목',
      description: '기존 설명',
      tags: '[]',
      manifestJson: JSON.stringify(legacyManifest),
      totalFrames: 300,
    };

    (prisma.youtubeShortsJob.findUnique as jest.Mock).mockResolvedValue(
      reviewLegacyJob,
    );
    (prisma.youtubeShortsJob.update as jest.Mock).mockImplementation(
      ({ data }) => Promise.resolve({ ...reviewLegacyJob, ...data }),
    );

    const saved = await controller.updateShortsJob('job-legacy-review', {
      title: '수정된 제목 #Shorts',
      ttsVoice: DEFAULT_FALLBACK_TTS_VOICE,
      regenerateTts: false,
    });

    expect(mockGoogleTtsService.synthesizeScenes).not.toHaveBeenCalled();
    expect(prisma.youtubeShortsJob.updateMany).not.toHaveBeenCalled();
    expect(prisma.youtubeShortsJob.update).toHaveBeenCalledTimes(1);
    expect(saved.data.title).toBe('수정된 제목 #Shorts');
  });

  it('still rejects UPLOADED job with ConflictException when regenerateTts is true or voice actually changes', async () => {
    const legacyManifest = {
      ...baseManifest,
      ttsVoice: undefined,
    };
    (prisma.youtubeShortsJob.findUnique as jest.Mock).mockResolvedValue({
      id: 'job-legacy-uploaded-2',
      status: ShortsJobStatus.UPLOADED,
      title: '기존 제목',
      description: '기존 설명',
      tags: '[]',
      manifestJson: JSON.stringify(legacyManifest),
      totalFrames: 300,
    });

    await expect(
      controller.updateShortsJob('job-legacy-uploaded-2', {
        ttsVoice: 'ko-KR-Chirp3-HD-Puck',
      }),
    ).rejects.toThrow(ConflictException);

    await expect(
      controller.updateShortsJob('job-legacy-uploaded-2', {
        regenerateTts: true,
      }),
    ).rejects.toThrow(ConflictException);
    expect(mockGoogleTtsService.synthesizeScenes).not.toHaveBeenCalled();
  });
});
