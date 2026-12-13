import {
  GoogleTtsService,
  HACTTO_OUTRO_FRAMES,
  HACTTO_OUTRO_NARRATION,
  HACTTO_OUTRO_SUBTITLE,
  HACTTO_WEEKLY_INTRO_DURATION_MS,
  HACTTO_WEEKLY_INTRO_FRAMES,
  HACTTO_WEEKLY_INTRO_ID,
  SCENE_GAP_BUFFER_MS,
  normalizeTtsPronunciation,
} from './google-tts.service';

/**
 * Helper to synthesize a valid MPEG-2 Layer III (24kHz, 32kbps, 576 samples/frame = 24ms/frame)
 * MP3 buffer with an optional ID3v2 header.
 */
function buildSyntheticMpeg2Mp3Buffer(
  frameCount: number,
  includeId3v2Header = true,
): Buffer {
  // MPEG-2 (10), Layer III (01), no CRC (1) => 0xFF 0xF3
  // Bitrate index 4 (32kbps), sample rate index 1 (24kHz), padding 0, private 0 => 0x44
  // Channel mode mono => 0xC0
  // Frame size = floor((576 / 8) * 32000 / 24000) + 0 = 96 bytes
  const frameSize = 96;
  const framesBuf = Buffer.alloc(frameCount * frameSize, 0);
  for (let i = 0; i < frameCount; i++) {
    const offset = i * frameSize;
    framesBuf[offset] = 0xff;
    framesBuf[offset + 1] = 0xf3;
    framesBuf[offset + 2] = 0x44;
    framesBuf[offset + 3] = 0xc0;
  }

  if (!includeId3v2Header) {
    return framesBuf;
  }

  // 10-byte ID3v2.3 header with 16 bytes of dummy tag payload (synchsafe size = 16)
  const id3PayloadSize = 16;
  const id3Header = Buffer.alloc(10 + id3PayloadSize, 0);
  id3Header.write('ID3', 0, 'ascii');
  id3Header[3] = 3; // version 2.3
  id3Header[4] = 0;
  id3Header[5] = 0; // flags
  id3Header[6] = 0;
  id3Header[7] = 0;
  id3Header[8] = 0;
  id3Header[9] = id3PayloadSize;

  return Buffer.concat([id3Header, framesBuf]);
}

describe('GoogleTtsService', () => {
  let service: GoogleTtsService;
  const originalEnv = process.env;
  const originalFetch = global.fetch;

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.GOOGLE_TTS_API_KEY;
    delete process.env.GEMINI_API_KEY;
    service = new GoogleTtsService();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  describe('normalizeTtsPronunciation', () => {
    it('normalizes hactto.com with Korean particles (을/은/이) and case/www variants to 핵또', () => {
      expect(
        normalizeTtsPronunciation('지금 검색창에 hactto.com 을 입력하세요!'),
      ).toBe('지금 검색창에 핵또를 입력하세요!');
      expect(normalizeTtsPronunciation('hactto.com은 스마트합니다')).toBe(
        '핵또는 스마트합니다',
      );
      expect(normalizeTtsPronunciation('www.HACTTO.com이 최고')).toBe(
        '핵또가 최고',
      );
      expect(normalizeTtsPronunciation('Hactto에서 확인')).toBe(
        '핵또에서 확인',
      );
      expect(
        normalizeTtsPronunciation('https://www.hactto.com 을 방문하세요.'),
      ).toBe('핵또를 방문하세요.');
    });

    it('normalizes TOP 3 / 탑 3 variants to natural Korean pronunciation (탑 쓰리)', () => {
      expect(
        normalizeTtsPronunciation('역대 추첨일 TOP 3! Top3와 탑 3 모두 공개!'),
      ).toBe('역대 추첨일 탑 쓰리! 탑 쓰리와 탑 쓰리 모두 공개!');
      expect(normalizeTtsPronunciation('TOP 2, TOP 5, TOP 10 확인')).toBe(
        '탑 투, 탑 파이브, 탑 텐 확인',
      );
    });

    it('normalizes 로또 6/45 and 6/45 to 로또 and strips parenthetical annotations for natural TTS', () => {
      expect(
        normalizeTtsPronunciation('동행복권 로또 6/45 추첨 방송입니다.'),
      ).toBe('동행복권 로또 추첨 방송입니다.');
      expect(
        normalizeTtsPronunciation('로또 6/45는 매주 토요일에 추첨합니다.'),
      ).toBe('로또는 매주 토요일에 추첨합니다.');
      expect(
        normalizeTtsPronunciation('6/45 로또(lotto)와 비너스(Venus) 추첨기!'),
      ).toBe('로또와 비너스 추첨기!');
      expect(
        normalizeTtsPronunciation('핵또(Hactto)는 스마트합니다 (참고용).'),
      ).toBe('핵또는 스마트합니다.');
    });

    it('strips East Asian book/quotation brackets (『』「」《》〈〉【】〔〕) while preserving inner text', () => {
      expect(
        normalizeTtsPronunciation(
          '유클리드의 『원론』과 《달 속의 여인》, 〈알리바바와 40인의 도적〉 이야기!',
        ),
      ).toBe('유클리드의 원론과 달 속의 여인, 알리바바와 40인의 도적 이야기!');
      expect(
        normalizeTtsPronunciation(
          '피보나치는 『산반서(Liber Abaci)』에서 「숫자 0」과 【이진법】을 〔소개〕했습니다.',
        ),
      ).toBe('피보나치는 산반서에서 숫자 0과 이진법을 소개했습니다.');
    });
  });

  describe('parseMp3DurationMs', () => {
    it('parses exact duration from synthetic MPEG-2 Layer III (24kHz, 32kbps) buffer with ID3v2 header', () => {
      // 100 frames * 24ms/frame = 2400ms
      const mp3Buffer = buildSyntheticMpeg2Mp3Buffer(100, true);
      const durationMs = service.parseMp3DurationMs(mp3Buffer);
      expect(durationMs).toBeGreaterThanOrEqual(2370);
      expect(durationMs).toBeLessThanOrEqual(2430);
      expect(durationMs).toBe(2400);
    });

    it('returns 0 when buffer contains no valid MP3 frames', () => {
      expect(service.parseMp3DurationMs(Buffer.alloc(0))).toBe(0);
      expect(service.parseMp3DurationMs(Buffer.from('not-an-mp3-buffer'))).toBe(
        0,
      );
    });
  });

  it('prepends the 1.2s silent weekly intro and appends the 2.0s promo outro with deterministic frame offsets', async () => {
    const result = await service.synthesizeScenes(
      [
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
      ],
      { includeWeeklyIntro: true },
    );

    expect(result.scenes).toHaveLength(4);

    // 0: 1.2s silent weekly schedule intro (36 frames @ 30fps)
    const weeklyIntro = result.scenes[0];
    expect(weeklyIntro.id).toBe(HACTTO_WEEKLY_INTRO_ID);
    expect(weeklyIntro.visualData?.phase).toBe('WEEKLY_INTRO');
    expect(weeklyIntro.startFrame).toBe(0);
    expect(weeklyIntro.audioBase64).toBe('');
    expect(weeklyIntro.speechDurationMs).toBe(0);
    expect(weeklyIntro.durationInFrames).toBe(HACTTO_WEEKLY_INTRO_FRAMES);
    expect(weeklyIntro.durationMs).toBe(HACTTO_WEEKLY_INTRO_DURATION_MS);

    // 1: tue-intro shifted by weeklyIntro frames, preserving 3s countdown hold
    expect(result.scenes[1].startFrame).toBe(HACTTO_WEEKLY_INTRO_FRAMES);
    expect(result.scenes[1].postSpeechHoldMs).toBe(3000);
    expect(result.scenes[1].durationInFrames).toBeGreaterThanOrEqual(
      result.scenes[1].speechDurationFrames + 90,
    );
    expect(result.scenes[2].startFrame).toBe(
      weeklyIntro.durationInFrames + result.scenes[1].durationInFrames,
    );

    const outro = result.scenes[3];
    expect(outro.type).toBe('OUTRO');
    expect(outro.narration).toBe(HACTTO_OUTRO_NARRATION);
    expect(outro.narration).toContain('구독');
    expect(outro.narration).toContain('매일');
    expect(outro.narration).not.toContain('hactto.com');
    expect(outro.subtitle).toBe(HACTTO_OUTRO_SUBTITLE);
    expect(outro.subtitle).toContain('매일');
    expect(outro.subtitle).toContain('hactto.com');
    expect(outro.visualData?.showSubscribeCta).toBe(true);
    expect(outro.minDurationMs).toBe(2000);
    expect(HACTTO_OUTRO_FRAMES).toBe(60);
    expect(outro.durationInFrames).toBeGreaterThanOrEqual(HACTTO_OUTRO_FRAMES);
    expect(result.totalFrames).toBe(
      weeklyIntro.durationInFrames +
        result.scenes[1].durationInFrames +
        result.scenes[2].durationInFrames +
        outro.durationInFrames,
    );
  });

  it('skips weekly intro by default (0.0s hook start) when neither env nor runtime toggle enables it', async () => {
    delete process.env.ENABLE_SHORTS_WEEKLY_INTRO;
    const result = await service.synthesizeScenes([
      {
        id: 'body-1',
        type: 'BODY',
        narration: '본문 테스트입니다.',
        subtitle: '본문 테스트',
      },
    ]);

    expect(result.scenes).toHaveLength(2);
    expect(result.scenes[0].id).toBe('body-1');
    expect(result.scenes[0].startFrame).toBe(0);
    expect(result.scenes[1].type).toBe('OUTRO');
  });

  it('does not invoke Google TTS API for silent visual-only scenes', async () => {
    const fetchMock = jest.fn();
    global.fetch = fetchMock;

    const scene = await service.synthesizeSingleScene(
      {
        id: HACTTO_WEEKLY_INTRO_ID,
        type: 'INTRO',
        narration: '',
        subtitle: '핵또 주간 로또 숏츠',
        minDurationMs: HACTTO_WEEKLY_INTRO_DURATION_MS,
        visualData: { phase: 'WEEKLY_INTRO' },
      },
      'ko-KR-Neural2-C',
      'test-api-key',
    );

    expect(fetchMock).not.toHaveBeenCalled();
    expect(scene.audioBase64).toBe('');
    expect(scene.durationInFrames).toBe(60);
    expect(scene.durationMs).toBe(2000);
  });

  describe('synthesizeSingleScene with parsed MP3 audio', () => {
    const mp3Base64_2400ms = buildSyntheticMpeg2Mp3Buffer(100, true).toString(
      'base64',
    );

    it('applies exact 0.5s (500ms) breathing buffer on normal BODY scenes without excess padding', async () => {
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ audioContent: mp3Base64_2400ms }),
      } as unknown as Response);

      const scene = await service.synthesizeSingleScene(
        {
          id: 'body-1',
          type: 'BODY',
          narration: '짧은 본문 나레이션입니다.',
          subtitle: '짧은 본문 자막',
        },
        'ko-KR-Neural2-C',
        'test-api-key',
      );

      expect(SCENE_GAP_BUFFER_MS).toBe(500);
      expect(scene.speechDurationMs).toBe(2400);
      expect(scene.postSpeechHoldMs).toBe(0);
      // 2400ms speech + 500ms gap = 2900ms => 87 frames @ 30fps
      expect(scene.durationInFrames).toBe(87);
      expect(scene.durationMs).toBe(2900);
    });

    it('preserves 3000ms countdown hold + 500ms buffer on QUESTION scenes (tue-intro / trivia-intro)', async () => {
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ audioContent: mp3Base64_2400ms }),
      } as unknown as Response);

      const scene = await service.synthesizeSingleScene(
        {
          id: 'trivia-intro',
          type: 'INTRO',
          narration: '로또 퀴즈입니다!',
          subtitle: '로또 퀴즈!',
        },
        'ko-KR-Neural2-C',
        'test-api-key',
      );

      expect(scene.speechDurationMs).toBe(2400);
      expect(scene.postSpeechHoldMs).toBe(3000);
      // 2400ms speech + 500ms gap + 3000ms hold = 5900ms => 177 frames @ 30fps
      expect(scene.durationInFrames).toBe(177);
      expect(scene.durationMs).toBe(5900);
    });

    it('sends normalized pronunciation to Google Cloud TTS and enforces 2.0s (60 frames) minimum on OUTRO', async () => {
      const mp3Base64_1200ms = buildSyntheticMpeg2Mp3Buffer(50, true).toString(
        'base64',
      );
      const fetchMock = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ audioContent: mp3Base64_1200ms }),
      } as unknown as Response);
      global.fetch = fetchMock;

      const scene = await service.synthesizeSingleScene(
        {
          id: 'scene-outro',
          type: 'OUTRO',
          narration: '지금 hactto.com 을 검색하세요!',
          subtitle: HACTTO_OUTRO_SUBTITLE,
        },
        'ko-KR-Neural2-C',
        'test-api-key',
      );

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const requestBody = JSON.parse(fetchMock.mock.calls[0][1].body as string);
      expect(requestBody.input.text).toBe('지금 핵또를 검색하세요!');
      expect(scene.durationInFrames).toBe(60);
      expect(scene.durationMs).toBe(2000);
    });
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

  describe('Chirp 3 HD & Job-level fallback', () => {
    it('omits audioConfig.pitch for Chirp3-HD voices and includes pitch for Neural2 voices', async () => {
      process.env.GOOGLE_TTS_API_KEY = 'test-key';
      const fakeMp3Base64 = buildSyntheticMpeg2Mp3Buffer(50, true).toString(
        'base64',
      );
      const capturedBodies: any[] = [];

      global.fetch = jest.fn().mockImplementation(async (_url, init) => {
        capturedBodies.push(JSON.parse(init.body as string));
        return {
          ok: true,
          json: async () => ({ audioContent: fakeMp3Base64 }),
        } as unknown as Response;
      });

      await service.synthesizeSingleScene(
        {
          id: 's1',
          type: 'BODY',
          narration: '핵또 테스트입니다.',
          subtitle: '테스트',
        },
        'ko-KR-Chirp3-HD-Puck',
        'test-key',
      );
      await service.synthesizeSingleScene(
        {
          id: 's2',
          type: 'BODY',
          narration: '핵또 테스트입니다.',
          subtitle: '테스트',
        },
        'ko-KR-Neural2-C',
        'test-key',
      );

      expect(capturedBodies[0].voice.name).toBe('ko-KR-Chirp3-HD-Puck');
      expect(capturedBodies[0].audioConfig).not.toHaveProperty('pitch');
      expect(capturedBodies[1].voice.name).toBe('ko-KR-Neural2-C');
      expect(capturedBodies[1].audioConfig.pitch).toBe(0.0);
    });

    it('falls back at Job level to ko-KR-Neural2-C when any Chirp3-HD scene fails (no Chimera Voice)', async () => {
      process.env.GOOGLE_TTS_API_KEY = 'test-key';
      const fakeMp3Base64 = buildSyntheticMpeg2Mp3Buffer(50, true).toString(
        'base64',
      );
      const requestedVoices: string[] = [];
      let chirpCallCount = 0;

      global.fetch = jest.fn().mockImplementation(async (_url, init) => {
        const body = JSON.parse(init.body as string);
        requestedVoices.push(body.voice.name);
        if (body.voice.name.includes('Chirp3-HD')) {
          chirpCallCount += 1;
          if (chirpCallCount === 2) {
            return {
              ok: false,
              status: 503,
              text: async () => 'Service Unavailable',
            } as unknown as Response;
          }
        }
        return {
          ok: true,
          json: async () => ({ audioContent: fakeMp3Base64 }),
        } as unknown as Response;
      });

      const result = await service.synthesizeScenes(
        [
          {
            id: 's1',
            type: 'INTRO',
            narration: '첫 번째 씬입니다.',
            subtitle: '씬1',
          },
          {
            id: 's2',
            type: 'BODY',
            narration: '두 번째 씬입니다.',
            subtitle: '씬2',
          },
        ],
        { voiceName: 'ko-KR-Chirp3-HD-Puck' },
      );

      expect(result.ttsVoice).toBe('ko-KR-Neural2-C');
      const neuralCalls = requestedVoices.filter(
        (v) => v === 'ko-KR-Neural2-C',
      );
      expect(neuralCalls).toHaveLength(3);
    });
  });
});
