import {
  GoogleTtsService,
  HACTTO_OUTRO_FRAMES,
  HACTTO_OUTRO_NARRATION,
} from './google-tts.service';

describe('GoogleTtsService', () => {
  let service: GoogleTtsService;
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.GOOGLE_TTS_API_KEY;
    delete process.env.GEMINI_API_KEY;
    service = new GoogleTtsService();
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('appends the 5-second (150 frames) hactto.com promo outro when missing and computes deterministic scene frame offsets', async () => {
    const result = await service.synthesizeScenes([
      {
        id: 'tue-intro',
        type: 'INTRO',
        narration:
          '로또 1회차 1등 당첨자는 과연 몇 명이었을까요? 정답은 잠시 후 공개됩니다!',
        subtitle: '로또 1회차 1등 당첨자는 몇 명?',
        visualData: { phase: 'QUESTION' },
      },
      {
        id: 'scene-2',
        type: 'BODY',
        narration:
          '정답은 놀랍게도 0명이었습니다! 당시 판매량이 적어 당첨금이 2회차로 이월되었습니다.',
        subtitle: '정답은 0명! 당첨금 2회차 이월',
      },
    ]);

    expect(result.scenes).toHaveLength(3);
    expect(result.scenes[0].startFrame).toBe(0);
    // tue-intro must include at least speechDurationFrames + 90 frames (3 seconds countdown hold)
    expect(result.scenes[0].postSpeechHoldMs).toBe(3000);
    expect(result.scenes[0].durationInFrames).toBeGreaterThanOrEqual(
      result.scenes[0].speechDurationFrames + 90,
    );
    expect(result.scenes[1].startFrame).toBe(result.scenes[0].durationInFrames);

    const outro = result.scenes[2];
    expect(outro.type).toBe('OUTRO');
    expect(outro.narration).toBe(HACTTO_OUTRO_NARRATION);
    expect(outro.durationInFrames).toBeGreaterThanOrEqual(HACTTO_OUTRO_FRAMES);
    expect(result.totalFrames).toBe(
      result.scenes[0].durationInFrames +
        result.scenes[1].durationInFrames +
        outro.durationInFrames,
    );
  });

  it('estimates MP3 duration accurately from base64 audio payload', () => {
    const fakeMp3Base64 = Buffer.alloc(16000, 1).toString('base64');
    const ms = service.estimateMp3DurationMsFromBase64(
      fakeMp3Base64,
      '데이터로 분석하는 스마트한 로또, 지금 검색창에 hactto.com 을 입력하세요!',
    );
    expect(ms).toBeGreaterThanOrEqual(3000);
    expect(ms).toBeLessThanOrEqual(7000);
  });
});
