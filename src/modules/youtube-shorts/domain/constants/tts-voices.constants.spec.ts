import {
  DEFAULT_FALLBACK_TTS_VOICE,
  SHORTS_TTS_VOICE_PRESETS,
  getDefaultTtsVoiceForDayType,
  isChirp3HdVoice,
  isValidShortsTtsVoice,
} from './tts-voices.constants';

describe('tts-voices.constants', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.GOOGLE_TTS_VOICE_NAME;
    delete process.env.GOOGLE_TTS_FORCE_VOICE_NAME;
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('detects Chirp 3 HD voice names accurately', () => {
    expect(isChirp3HdVoice('ko-KR-Chirp3-HD-Puck')).toBe(true);
    expect(isChirp3HdVoice('ko-KR-Chirp3-HD-Aoede')).toBe(true);
    expect(isChirp3HdVoice('ko-KR-Neural2-C')).toBe(false);
    expect(isChirp3HdVoice('')).toBe(false);
  });

  it('assigns fitting Chirp 3 HD voices per day group even when legacy GOOGLE_TTS_VOICE_NAME is set', () => {
    process.env.GOOGLE_TTS_VOICE_NAME = 'ko-KR-Neural2-C';
    expect(getDefaultTtsVoiceForDayType('MON_TRIVIA')).toBe(
      'ko-KR-Chirp3-HD-Puck',
    );
    expect(getDefaultTtsVoiceForDayType('TUE_TRIVIA')).toBe(
      'ko-KR-Chirp3-HD-Zephyr',
    );
    expect(getDefaultTtsVoiceForDayType('FRI_RECOMMEND')).toBe(
      'ko-KR-Chirp3-HD-Fenrir',
    );
    expect(getDefaultTtsVoiceForDayType('SAT_WEATHER')).toBe(
      'ko-KR-Chirp3-HD-Aoede',
    );
    expect(getDefaultTtsVoiceForDayType('SUN_REVIEW')).toBe(
      'ko-KR-Chirp3-HD-Charon',
    );
    expect(getDefaultTtsVoiceForDayType('MON_EVENING_TREND')).toBe(
      'ko-KR-Chirp3-HD-Kore',
    );
    expect(getDefaultTtsVoiceForDayType('TUE_EVENING_BACKTEST')).toBe(
      'ko-KR-Chirp3-HD-Charon',
    );
    expect(getDefaultTtsVoiceForDayType('WED_EVENING_FACTCHECK')).toBe(
      'ko-KR-Chirp3-HD-Kore',
    );
    expect(getDefaultTtsVoiceForDayType('THU_EVENING_SIGNAL')).toBe(
      'ko-KR-Chirp3-HD-Fenrir',
    );
    expect(getDefaultTtsVoiceForDayType('FRI_PREMIUM_ANALYSIS')).toBe(
      'ko-KR-Chirp3-HD-Fenrir',
    );
    expect(getDefaultTtsVoiceForDayType('SAT_USER_WINNERS')).toBe(
      'ko-KR-Chirp3-HD-Kore',
    );
    expect(getDefaultTtsVoiceForDayType('SUN_WINNING_PREMIUM')).toBe(
      'ko-KR-Chirp3-HD-Fenrir',
    );
    expect(getDefaultTtsVoiceForDayType()).toBe('ko-KR-Neural2-C');
  });

  it('honors GOOGLE_TTS_FORCE_VOICE_NAME emergency override when set', () => {
    process.env.GOOGLE_TTS_FORCE_VOICE_NAME = 'ko-KR-Neural2-A';
    expect(getDefaultTtsVoiceForDayType('MON_TRIVIA')).toBe('ko-KR-Neural2-A');
  });

  it('validates known voice IDs and rejects unknown strings', () => {
    expect(SHORTS_TTS_VOICE_PRESETS.length).toBeGreaterThanOrEqual(6);
    expect(isValidShortsTtsVoice('ko-KR-Chirp3-HD-Puck')).toBe(true);
    expect(isValidShortsTtsVoice(DEFAULT_FALLBACK_TTS_VOICE)).toBe(true);
    expect(isValidShortsTtsVoice('invalid-voice-xyz')).toBe(false);
  });
});
