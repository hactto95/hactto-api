export interface ShortsTtsVoicePreset {
  id: string;
  label: string;
  gender: 'MALE' | 'FEMALE';
  tone: string;
  engine: 'CHIRP3_HD' | 'NEURAL2';
  recommendedDays: string[];
}

export const DEFAULT_FALLBACK_TTS_VOICE = 'ko-KR-Neural2-C';

export const SHORTS_TTS_VOICE_PRESETS: readonly ShortsTtsVoicePreset[] = [
  {
    id: 'ko-KR-Chirp3-HD-Puck',
    label: '퍽 (유쾌·발랄 남성)',
    gender: 'MALE',
    tone: '에너지 넘치는 퀴즈 진행자 톤',
    engine: 'CHIRP3_HD',
    recommendedDays: ['MON_TRIVIA', 'WED_TRIVIA'],
  },
  {
    id: 'ko-KR-Chirp3-HD-Zephyr',
    label: '제퍼 (통통 튀는 여성)',
    gender: 'FEMALE',
    tone: '경쾌하고 호기심 자극하는 퀴즈 톤',
    engine: 'CHIRP3_HD',
    recommendedDays: ['TUE_TRIVIA', 'THU_TRIVIA'],
  },
  {
    id: 'ko-KR-Chirp3-HD-Fenrir',
    label: '펜리르 (텐션업 남성)',
    gender: 'MALE',
    tone: '강렬하고 임팩트 있는 번호 추천 톤',
    engine: 'CHIRP3_HD',
    recommendedDays: [
      'FRI_RECOMMEND',
      'THU_EVENING_SIGNAL',
      'FRI_PREMIUM_ANALYSIS',
      'SUN_WINNING_PREMIUM',
    ],
  },
  {
    id: 'ko-KR-Chirp3-HD-Aoede',
    label: '아오이데 (상큼·친근 여성)',
    gender: 'FEMALE',
    tone: '밝고 부드러운 날씨 캐스터 톤',
    engine: 'CHIRP3_HD',
    recommendedDays: ['SAT_WEATHER'],
  },
  {
    id: 'ko-KR-Chirp3-HD-Charon',
    label: '카론 (신뢰·차분 남성)',
    gender: 'MALE',
    tone: '안정감 있는 주간 리포트/리뷰 톤',
    engine: 'CHIRP3_HD',
    recommendedDays: ['SUN_REVIEW', 'TUE_EVENING_BACKTEST'],
  },
  {
    id: 'ko-KR-Chirp3-HD-Kore',
    label: '코레 (또렷·명랑 여성)',
    gender: 'FEMALE',
    tone: '명확한 전달력의 아나운서 톤',
    engine: 'CHIRP3_HD',
    recommendedDays: [
      'MON_EVENING_TREND',
      'WED_EVENING_FACTCHECK',
      'WED_EVENING_ANOMALY',
      'SAT_USER_WINNERS',
    ],
  },
  {
    id: 'ko-KR-Neural2-C',
    label: 'Neural2-C (기본 안정 남성)',
    gender: 'MALE',
    tone: '기존 기본 음성 (폴백용)',
    engine: 'NEURAL2',
    recommendedDays: [],
  },
  {
    id: 'ko-KR-Neural2-A',
    label: 'Neural2-A (기본 차분 여성)',
    gender: 'FEMALE',
    tone: '부드러운 기본 여성 음성',
    engine: 'NEURAL2',
    recommendedDays: [],
  },
] as const;

const DAY_TYPE_DEFAULT_VOICE_MAP: Record<string, string> = {
  MON_TRIVIA: 'ko-KR-Chirp3-HD-Puck',
  MON_EVENING_TREND: 'ko-KR-Chirp3-HD-Kore',
  TUE_TRIVIA: 'ko-KR-Chirp3-HD-Zephyr',
  TUE_EVENING_BACKTEST: 'ko-KR-Chirp3-HD-Charon',
  WED_TRIVIA: 'ko-KR-Chirp3-HD-Puck',
  WED_EVENING_FACTCHECK: 'ko-KR-Chirp3-HD-Kore',
  WED_EVENING_ANOMALY: 'ko-KR-Chirp3-HD-Kore',
  THU_TRIVIA: 'ko-KR-Chirp3-HD-Zephyr',
  THU_EVENING_SIGNAL: 'ko-KR-Chirp3-HD-Fenrir',
  FRI_RECOMMEND: 'ko-KR-Chirp3-HD-Fenrir',
  FRI_PREMIUM_ANALYSIS: 'ko-KR-Chirp3-HD-Fenrir',
  SAT_WEATHER: 'ko-KR-Chirp3-HD-Aoede',
  SAT_USER_WINNERS: 'ko-KR-Chirp3-HD-Kore',
  SUN_REVIEW: 'ko-KR-Chirp3-HD-Charon',
  SUN_WINNING_PREMIUM: 'ko-KR-Chirp3-HD-Fenrir',
};

export function isChirp3HdVoice(voiceName: string): boolean {
  return String(voiceName || '').includes('Chirp3-HD');
}

export function isValidShortsTtsVoice(voiceName: string): boolean {
  return SHORTS_TTS_VOICE_PRESETS.some((preset) => preset.id === voiceName);
}

export function getDefaultTtsVoiceForDayType(dayType?: string): string {
  const forceVoice = process.env.GOOGLE_TTS_FORCE_VOICE_NAME?.trim();
  if (forceVoice) {
    return forceVoice;
  }
  if (dayType && DAY_TYPE_DEFAULT_VOICE_MAP[dayType]) {
    return DAY_TYPE_DEFAULT_VOICE_MAP[dayType];
  }
  return (
    process.env.GOOGLE_TTS_VOICE_NAME?.trim() || DEFAULT_FALLBACK_TTS_VOICE
  );
}
