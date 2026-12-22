import { Injectable, Logger, Optional } from '@nestjs/common';
import { GroqFallbackService } from './groq-fallback.service';
import {
  sanitizeTriviaNarrationForTts,
  TriviaShortsDayType,
} from '../../modules/youtube-shorts/domain/constants/lotto-trivia.constants';
import {
  HACTTO_OUTRO_NARRATION,
  HACTTO_OUTRO_SUBTITLE,
} from '../../modules/youtube-shorts/infrastructure/services/google-tts.service';
import { QuantAnalysisMetadata } from '../../modules/lottery-analysis/domain/types/ai-post-metadata.types';

export class GeminiRetryExhaustedError extends Error {
  constructor(
    public readonly model: string,
    public readonly attempts: number,
    public readonly lastError: string,
  ) {
    super(
      `Gemini API failed after ${attempts} attempts on ${model}: ${lastError}`,
    );
    this.name = 'GeminiRetryExhaustedError';
  }
}

export interface AnalyzedGameInfo {
  label: string;
  numbers: number[];
  matchWithPrevious: number;
  sourceType: 'ALGORITHM' | 'HISTORICAL_PATTERN' | 'HYBRID';
  sourceName: string;
  description: string;
  tier?: 'PREMIUM' | 'STANDARD';
}

export interface WeatherSimilarityBriefingInfo {
  todayDate: string;
  todayWeather: string;
  matchedEpisode: number;
  matchedDate: string;
  matchedWeather: string;
  similarityPercent: number;
  matchedWinningNumbers: number[];
  matchedBonusNumber: number;
  overlappingNumbers: number[];
  youtubeShortsUrl?: string | null;
}

export interface LottoBriefingContext {
  round: number;
  targetRound?: number;
  winningNumbers: number[];
  bonusNumber: number;
  oddEvenRatio: string;
  sumRange: number;
  recentHotNumbers?: number[];
  recentColdNumbers?: number[];
  analyzedGames?: AnalyzedGameInfo[];
  bestPickGame: {
    label: string;
    numbers: number[];
    sourceName: string;
    reason: string;
    sum?: number;
    oddEvenRatio?: string;
    lowHighRatio?: string;
    ac?: number;
  };
  weatherSimilarity?: WeatherSimilarityBriefingInfo;
}

export interface ShortsGeneratedScene {
  id: string;
  type: 'INTRO' | 'BODY' | 'OUTRO';
  narration: string;
  subtitle: string;
  minDurationMs?: number;
  postSpeechHoldMs?: number;
  visualData?: Record<string, any>;
}

export interface ShortsScriptGenerationResult {
  title: string;
  description: string;
  tags: string[];
  scenes: ShortsGeneratedScene[];
}

export interface TuesdayTriviaShortsContext {
  episode: number;
  dayType?: TriviaShortsDayType;
  triviaCycle?: number;
  trivia: {
    id: string;
    category?: string;
    categoryLabel: string;
    difficulty: string;
    question: string;
    options: string[];
    answer: string;
    funFactTitle: string;
    explanation: string;
  };
}

export interface FridayRecommendShortsContext {
  episode: number;
  prevRound: number;
  prevWinningNumbers: number[];
  prevBonusNumber: number;
  recentHotNumbers: number[];
  recentColdNumbers: number[];
  recommendedGames: AnalyzedGameInfo[];
  bestPickGame: {
    label: string;
    numbers: number[];
    sourceName: string;
    reason: string;
    tier?: 'PREMIUM' | 'STANDARD';
  };
}

export interface ShortsGameMatchComparison {
  label: string;
  sourceName: string;
  numbers: number[];
  matchedNumbers: number[];
  bonusMatched: boolean;
  nearMissNumbers: number[];
  matchCount: number;
  rankLabel: string;
}

export interface SundayReviewShortsContext {
  episode: number;
  winningNumbers: number[];
  bonusNumber: number;
  oddEvenRatio: string;
  highLowRatio: string;
  sumTotal: number;
  acValue: number;
  carryOverNumbers: number[];
  consecutivePairs: string[];
  gameComparisons: ShortsGameMatchComparison[];
}

export interface SaturdayWeatherMatchItem {
  rank: number;
  episode: number;
  drawDate: string;
  similarityPercent: number;
  weather: {
    minTemp: number;
    maxTemp: number;
    avgHumidity: number;
    conditionLabel: string;
    skyCode: 'CLEAR' | 'PARTLY_CLOUDY' | 'OVERCAST';
  };
  winningNumbers: number[];
  bonusNumber: number;
}

export interface SaturdayWeatherShortsContext {
  episode: number;
  todayDate: string;
  todayWeather: {
    minTemp: number;
    maxTemp: number;
    avgHumidity: number;
    conditionLabel: string;
    skyCode: 'CLEAR' | 'PARTLY_CLOUDY' | 'OVERCAST';
  };
  matchedEpisode: number;
  matchedDate: string;
  matchedWeather: {
    minTemp: number;
    maxTemp: number;
    avgHumidity: number;
    conditionLabel: string;
  };
  similarityPercent: number;
  matchedWinningNumbers: number[];
  matchedBonusNumber: number;
  fridayOnePick: {
    label: string;
    sourceName: string;
    numbers: number[];
    tier?: 'PREMIUM' | 'STANDARD';
  };
  overlappingNumbers: number[];
  topMatches?: SaturdayWeatherMatchItem[];
  topThreeCommonNumbers?: Array<{ number: number; count: number }>;
}

export const SHORTS_LEGAL_DISCLAIMER =
  '[법적 고지 및 면책 조항] 본 영상과 채널에서 제공하는 모든 로또 번호 추천 및 통계 분석은 과거 공공 데이터를 바탕으로 한 단순 참고·엔터테인먼트용 콘텐츠이며, 실제 동행복권 추첨 및 당첨 결과와는 전혀 관계가 없습니다. 로또 추첨은 매 회차 완전한 독립 확률 시행으로 당첨을 보장하지 않으며, 구매 및 선택에 따른 어떠한 금전적·법적 책임도 지지 않습니다.';

export const SHORTS_RETENTION_HOOK_RULES = `[시청 유지율(Retention) 절대 규칙 v2 — 0.0초 즉발 훅 · 댓글 유도 · 루프 엔딩]
- 0.0초 첫 문장: "안녕하세요", "핵또입니다", "제 N회 ~을 공개합니다", "오늘은 ~을 알아보겠습니다" 같은 인사·서론·정보 나열형 시작은 절대 금지합니다.
- 0.0초 훅은 반드시 22자 이내의 [반전 / 경고 / 손실회피] 중 하나의 심리 트리거 + 구체적 충격 수치(%, 회차, Z-Score) 또는 도발적 질문으로 시작해 1초 안에 스와이프를 멈추게 하세요.
- 각 BODY 씬 나레이션은 최대 2문장(45자 이내)으로 속도감 있게 작성하고, 군더더기 수식어를 제거하세요.
- 마지막 BODY 씬에는 시청자가 1초 만에 답할 수 있는 댓글 유도 질문(예: "이번 주 깨질까요, 이어질까요? O/X 댓글로 남겨주세요!")을 필수 포함하세요.
- 마지막 문장은 아웃트로 이후 0.0초 첫 훅과 자연스럽게 의미·호흡이 이어지는 루프형(Loop) 전환을 의식해 작성하세요.
- [정책·통계 안전 가드레일] 로또 추첨은 매 회차 완전 독립시행입니다. "당첨 확정", "무조건 나온다", "1등 보장", "필수 구매" 같은 사행성·과장 표현은 절대 금지하고, 객관적 통계 수치(이론 확률·역대 관측 비율·경과 회차)로만 표현하세요.`;

const PROHIBITED_SHORTS_CLAIMS: ReadonlyArray<[RegExp, string]> = [
  [/당첨\s*확정/g, '통계적 주목 구간'],
  [
    /무조건\s*(?:나온다|당첨|터진다|적중)/g,
    '역대 분포상 관측 빈도가 높았던 흐름',
  ],
  [/1등\s*보장/g, '데이터 기반 참고 지표'],
  [/당첨\s*보장/g, '통계 참고 지표'],
  [/필수\s*구매/g, '참고 확인'],
  [/꼭\s*사세요/g, '참고해 보세요'],
  [/인생\s*역전/g, '통계 흐름 점검'],
];

/**
 * Gemini 출력에서 유튜브 사행성·과장 정책 위반 표현을 코드 레벨에서 후처리 차단
 */
export function sanitizeShortsRetentionCopy(text: string): string {
  let sanitized = String(text || '').trim();
  for (const [pattern, replacement] of PROHIBITED_SHORTS_CLAIMS) {
    sanitized = sanitized.replace(pattern, replacement);
  }
  return sanitized;
}

export const SHORTS_TITLE_HASHTAGS = '#Shorts #로또 #Hactto';

export const SHORTS_SERIES_LABELS = {
  TRIVIA: '핵또 데일리 퀴즈',
  MON_EVENING_TREND: '핵또 주간 시그널',
  TUE_EVENING_BACKTEST: '핵또 역대 백테스트',
  WED_EVENING_FACTCHECK: '핵또 속설 팩트체크',
  WED_EVENING_ANOMALY: '핵또 이상 감지 리포트',
  THU_EVENING_SIGNAL: '핵또 AI 알고리즘',
  FRI_RECOMMEND: '핵또 AI 추천',
  FRI_PREMIUM_ANALYSIS: '핵또 PREMIUM 해부',
  SAT_WEATHER: '핵또 날씨 로또',
  SAT_USER_WINNERS: '핵또 이용자 당첨',
  SUN_REVIEW: '핵또 당첨 분석',
  SUN_WINNING_PREMIUM: '핵또 1등 역해부',
} as const;

/**
 * 어절(공백) 경계를 보존하며 최대 길이 이내로 자연스럽게 압축
 */
function trimAtWordBoundary(text: string, maxLength: number): string {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (normalized.length <= maxLength) {
    return normalized;
  }
  const sliced = normalized.slice(0, maxLength);
  const lastSpace = sliced.lastIndexOf(' ');
  const candidate =
    lastSpace >= Math.floor(maxLength * 0.6)
      ? sliced.slice(0, lastSpace)
      : sliced;
  return candidate.replace(/[,·\-:|]+$/, '').trim();
}

/**
 * 퀴즈 정답 스포일러 여부 검사 (정답 원문 및 괄호 안 영문/핵심 키워드 포함 여부 확인)
 */
export function containsTriviaAnswerSpoiler(
  title: string,
  answer: string,
): boolean {
  const normalizedTitle = String(title || '').toLowerCase();
  const rawAnswer = String(answer || '').trim();
  if (!normalizedTitle || !rawAnswer) return false;

  const tokens = new Set<string>();
  const stripped = rawAnswer.replace(/\([^()]*\)/g, '').trim();
  if (stripped.length >= 2) tokens.add(stripped.toLowerCase());
  if (rawAnswer.length >= 2) tokens.add(rawAnswer.toLowerCase());

  const parenMatches = rawAnswer.matchAll(/\(([^()]+)\)/g);
  for (const m of parenMatches) {
    const inner = m[1].trim();
    if (inner.length >= 2) tokens.add(inner.toLowerCase());
  }

  for (const token of tokens) {
    if (normalizedTitle.includes(token)) {
      return true;
    }
  }
  return false;
}

/**
 * 긴 시험형 퀴즈 문장 대신 30자 이내의 완결된 호기심 유발 훅을 생성하는 Fallback 빌더
 * - 괄호/장황한 수식어/제조사·힌트 스포일러를 제거하고 문장이 중간에 잘리지 않도록 보장
 */
export function buildTriviaCuriosityFallbackHook(params: {
  question: string;
  categoryLabel: string;
  answer: string;
}): string {
  const cleaned = String(params.question || '')
    .replace(/\([^()]*\)/g, '')
    .replace(/（[^（）]*）/g, '')
    .replace(/로또\s*6\s*\/\s*45/g, '로또')
    .replace(/^(?:대한민국|한국|우리나라|동행복권)\s+/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  // 이미 32자 이내의 간결한 질문이고 정답 스포일러가 없으면 그대로 사용
  if (
    cleaned.length >= 8 &&
    cleaned.length <= 32 &&
    !containsTriviaAnswerSpoiler(cleaned, params.answer)
  ) {
    return cleaned.endsWith('?') ? cleaned : `${cleaned}?`;
  }

  // 장문 퀴즈인 경우 마지막 핵심 명사구("... 추첨기 모델 이름은 무엇일까요?" 등)를 추출해 짧은 호기심 질문으로 재구성
  const coreMatch = cleaned.match(
    /((?:[가-힣A-Za-z0-9·]+\s+){1,2}[가-힣A-Za-z0-9·]+(?:은|는|이|가)?\s*(?:무엇|몇|누구|어디|언제|어느)[^?]*\??)$/,
  );
  if (coreMatch) {
    const core = coreMatch[1]
      .replace(/\s*(?:무엇일까요|무엇인가요|무엇일까|무엇)\??$/g, '')
      .replace(/[은는이가]$/, '')
      .trim();
    if (core.length >= 4 && core.length <= 20) {
      const prefix = core.includes('로또') ? '' : '로또 ';
      const candidate = `${prefix}${core}, 알고 계셨나요?`;
      if (!containsTriviaAnswerSpoiler(candidate, params.answer)) {
        return candidate;
      }
    }
  }

  return `99%가 모르는 ${params.categoryLabel} 비밀, 맞출 수 있을까?`;
}

/**
 * 전 요일 숏츠 제목 표준 포맷터
 * - 출력 형식: "{호기심 유발 훅} | {시리즈명} #Shorts #로또 #Hactto" (YouTube 100자 이내 보장)
 * - LLM이 이미 꼬리표(| 핵또 ...)나 해시태그(#Shorts, #로또, #Hactto)를 붙였더라도 중복 제거 후 1회만 부착
 */
export function formatCuriosityShortsTitle(
  rawTitle: string,
  seriesLabel: string,
  fallbackHook = '오늘의 로또 시크릿, 알고 계셨나요?',
): string {
  let hook = String(rawTitle || '')
    .replace(/[\r\n]+/g, ' ')
    .replace(/#(?:shorts|로또|hactto|핵또)\b/gi, '')
    .replace(/\s*\|\s*핵또[^|]*$/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!hook) {
    hook = fallbackHook;
  }

  const suffix = ` | ${seriesLabel} ${SHORTS_TITLE_HASHTAGS}`;
  const maxHookLen = Math.max(15, 98 - suffix.length);
  const safeHook = trimAtWordBoundary(hook, maxHookLen);
  return `${safeHook}${suffix}`;
}

@Injectable()
export class GeminiService {
  private readonly logger = new Logger(GeminiService.name);
  private readonly apiKey = process.env.GEMINI_API_KEY;
  private readonly primaryModel =
    process.env.GEMINI_MODEL || 'gemini-4-hydrogen';
  private readonly retryDelaysMs =
    process.env.NODE_ENV === 'test' ? [0, 0] : [3000, 7000];

  constructor(
    @Optional()
    private readonly groqFallbackService?: GroqFallbackService,
  ) {}

  private sleep(ms: number): Promise<void> {
    if (ms <= 0) return Promise.resolve();
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  private isRetryableStatus(status: number): boolean {
    return (
      status === 429 ||
      status === 500 ||
      status === 502 ||
      status === 503 ||
      status === 504
    );
  }

  buildLottoBriefingPrompt(ctx: LottoBriefingContext): string {
    const targetRound = ctx.targetRound || ctx.round + 1;
    const hotListStr =
      ctx.recentHotNumbers && ctx.recentHotNumbers.length > 0
        ? ctx.recentHotNumbers.join(', ')
        : '집계 중';
    const coldListStr =
      ctx.recentColdNumbers && ctx.recentColdNumbers.length > 0
        ? ctx.recentColdNumbers.join(', ')
        : '집계 중';

    const onePickStatsParts: string[] = [];
    if (ctx.bestPickGame.sum !== undefined) {
      onePickStatsParts.push(`총합 ${ctx.bestPickGame.sum}`);
    }
    if (ctx.bestPickGame.oddEvenRatio) {
      onePickStatsParts.push(`홀짝 ${ctx.bestPickGame.oddEvenRatio}`);
    }
    if (ctx.bestPickGame.lowHighRatio) {
      onePickStatsParts.push(`고저 ${ctx.bestPickGame.lowHighRatio}`);
    }
    if (ctx.bestPickGame.ac !== undefined) {
      onePickStatsParts.push(`AC ${ctx.bestPickGame.ac}`);
    }
    const onePickStatsLine =
      onePickStatsParts.length > 0
        ? `\n  - 원픽 정량 지표: ${onePickStatsParts.join(' / ')}`
        : '';

    const weather = ctx.weatherSimilarity;
    const weatherDataSection = weather
      ? `
[토요일 서울 날씨 유사도 1위 데이터]
- 오늘 날씨 (${weather.todayDate}): ${weather.todayWeather}
- 날씨 유사도 1위 과거 회차: 제 ${weather.matchedEpisode}회 (${weather.matchedDate}, 유사도 ${weather.similarityPercent}%)
- 당시 날씨: ${weather.matchedWeather}
- 날씨 유사도 1위 회차 당첨번호: [ ${weather.matchedWinningNumbers.join(', ')} ] + 보너스 [ ${weather.matchedBonusNumber} ]
- 금요일 AI ONE-PICK과 겹치는 번호: ${
          weather.overlappingNumbers.length > 0
            ? `[ ${weather.overlappingNumbers.join(', ')} ] (${weather.overlappingNumbers.length}개 일치)`
            : '일치 번호 0개 (겹치는 번호 없음)'
        }
- 토요일 날씨 유튜브 숏츠 링크: ${weather.youtubeShortsUrl || '업로드 예정'}`
      : '';

    const weatherPromptRule = weather
      ? weather.overlappingNumbers.length === 0
        ? `- [중립 팩트 규칙 - 필수] 금요일 AI ONE-PICK과 날씨 유사도 1위 회차의 겹치는 번호가 0개입니다. 이를 억지로 긍정적 신호("독립 분산이라 유리하다" 등)로 포장하지 말고, "일치 번호 0개(참고용)"로 담백하게 사실만 서술하세요. 날씨 유사도는 통계적 인과관계가 아닌 기상 패턴 기반 관전 지표임을 명확히 밝혀주세요.`
        : `- [중립 팩트 규칙 - 필수] 겹치는 번호(${weather.overlappingNumbers.join(', ')})를 소개하되, 통계적 인과관계나 당첨 보장 시그널로 과장하지 말고 "기상 패턴 기반 관전 지표"로 담백하게 연관관계를 설명하세요.`
      : '';

    const weatherSectionGuide = weather
      ? `
4. [2부] 토요일 서울 날씨 유사도 1위(제 ${weather.matchedEpisode}회, ${weather.similarityPercent}%) 연관관계 & 숏츠 안내:
   - 오늘 서울 날씨(${weather.todayWeather})와 가장 유사했던 과거 제 ${weather.matchedEpisode}회(${weather.matchedDate})의 당첨번호 [ ${weather.matchedWinningNumbers.join(', ')} ]와 금요일 AI ONE-PICK 조합 간의 비교 분석을 작성해 주세요.
   ${weatherPromptRule}
   ${
     weather.youtubeShortsUrl
       ? `- 본문 내에 토요일 날씨 유튜브 숏츠 링크(${weather.youtubeShortsUrl})를 자연스럽게 포함해 독자들이 영상도 함께 볼 수 있도록 안내해 주세요.`
       : '- 토요일 날씨 숏츠 영상은 핵또 공식 유튜브 채널에서 확인 가능하다고 안내해 주세요.'
   }`
      : `
4. [2부] 최근 5회차 흐름과 AI ONE-PICK 연결성 분석:
   - 최근 5회차 HOT/COLD 흐름과 금요일 AI ONE-PICK의 조합 균형을 분석해 주세요.`;

    return `
당신은 네이버/티스토리 로또·통계 분야의 인기 파워블로거이자 핵또(Hactto)의 공식 크리에이터인 [핵또 AI 분석관]입니다!
독자들과 친근하게 대화하듯 흡입력 있고 재미있으면서도, 알찬 데이터 분석과 실전 노하우를 가득 담은 [제 ${targetRound}회 추첨 대비 AI ONE-PICK & 날씨 유사도 노하우 칼럼]을 작성해 주세요.

[직전 회차 및 최근 흐름 데이터]
- 직전 추첨 회차: 제 ${ctx.round}회 (이번 주 목표 회차: 제 ${targetRound}회)
- 직전 당첨 번호: [ ${ctx.winningNumbers.join(', ')} ] + 보너스 볼 [ ${ctx.bonusNumber} ]
- 직전 홀짝 비율: ${ctx.oddEvenRatio} (당첨 번호 총합: ${ctx.sumRange})
- 최근 5회차 다출현 HOT 볼: [ ${hotListStr} ]
- 최근 5회차 장기 미출현 COLD 볼: [ ${coldListStr} ]

[금요일 숏츠 AI ONE-PICK 추천 조합 (5게임 전체 목록은 제외하고 원픽 1조합만 집중 분석)]
- AI ONE-PICK 조합 (${ctx.bestPickGame.label}): [ ${ctx.bestPickGame.numbers.join(', ')} ]
  - 알고리즘 출처: ${ctx.bestPickGame.sourceName}
  - 선정 사유: ${ctx.bestPickGame.reason}${onePickStatsLine}
${weatherDataSection}

[블로그 포스팅 작성 가이드라인 - 필독]
- 절대적 필수 조건:
  1. 글이 중간에 잘리거나 끊기지 않도록 분량을 적절히 조절하여, 도입부부터 1부, 2부, 3부, 마무리 및 면책 조항까지 반드시 완전한 문장으로 끝까지 완성해 주세요.
  2. 우리 게시판은 일반 텍스트 게시판이므로 **, ##, ###, ---, > [!NOTE], *기울임* 같은 마크다운 서식 기호는 절대 사용하지 마세요.
  3. 제목과 본문 전체에서 기본 이모지(유니코드 이모지)는 절대 사용하지 마세요. 소제목과 강조는 대괄호([ ]), 줄바꿈, 숫자(1., 2.), 하이픈(-)만으로 가독성 높게 표현해 주세요.
  4. 5개 추천 게임 전체 목록(게임 A~E)은 작성하지 말고, 오직 금요일 숏츠의 AI ONE-PICK 1조합과 토요일 날씨 유사도 1위 분석에만 집중해 주세요.

[본문 필수 구성 요소]
1. 헤드라인 (Title):
   - 글의 가장 첫 번째 줄에 "제목: "으로 시작하여, 공백 포함 20~34자 이내의 간략하고 호기심을 자극하는 훅(Hook) 제목 1문장을 작성해 주세요.
   - 필수 조건: 목표 회차(${targetRound}회) 또는 핵심 실측 단서(AI 원픽, 날씨 유사도 등) 1개 이상을 자연스럽게 포함하되, 딱딱한 보고서 말머리("[${targetRound}회 노하우] ~ 심층 분석과 ~ 비교!")와 허위·과장·반복 클리셰("충격", "대박", "무조건 당첨", "의외의 반전?" 남발)는 금지합니다.
   - 좋은 예:
     - 제목: ${targetRound}회 AI 원픽, 날씨 데이터가 가리킨 숫자는?
     - 제목: ${targetRound}회 추첨 전, AI가 콕 집은 단 하나의 조합
     - 제목: ${targetRound}회 핫볼 흐름 속 AI 원픽이 선택한 균형은?

2. 도입부 (Intro):
   - "안녕하세요, 로또를 데이터로 재미있게 푸는 핵또 AI 분석관입니다!"로 활기차게 시작.
   - 이번 주 제 ${targetRound}회 추첨을 앞두고 금요일 AI 원픽과 토요일 날씨 유사도 데이터를 함께 짚어보는 취지 소개.

3. [1부] 금요일 숏츠 AI ONE-PICK 심층 분석:
   - AI ONE-PICK 조합 [ ${ctx.bestPickGame.numbers.join(', ')} ]의 알고리즘 배경(${ctx.bestPickGame.sourceName})과 총합·홀짝·고저·AC·번호대 분포 균형을 상세히 풀어주세요.
   - 직전 제 ${ctx.round}회 결과 및 최근 5회차 HOT/COLD 볼 흐름과 어떻게 맞물리는지 설명해 주세요.
${weatherSectionGuide}

5. [3부] 핵또(Hactto) 200% 활용 노하우:
   - 독자들이 핵또 사이트 기능을 직접 활용해 전략을 세울 수 있도록 실전 팁 안내:
     - [번호 생성기]: AI ONE-PICK을 기준으로 개인의 고정수/제외수를 조합해 맞춤 조합 생성
     - [통계 차트 / 볼 분석]: 최근 회차 미출현 번호와 자리별 출현 통계를 직접 비교해보기
     - [노하우 게시판]: 독자분들만의 가설이나 느낌 좋은 번호를 댓글로 공유하고 의견 나누기

6. 마무리 및 면책 조항:
   - 독자 댓글 소통 유도 ("여러분이 보시기에 이번 주 제 ${targetRound}회에서 가장 눈길이 가는 번호는 무엇인가요?")
   - 하단 면책 조항 필수 포함:
     [면책 조항] 본 칼럼은 과거 공공 통계 데이터와 알고리즘에 기반한 순수 엔터테인먼트/분석 콘텐츠입니다. 로또 추첨은 완전한 독립 확률 시행이며 당첨을 보장하지 않습니다. 건전한 복권 문화를 응원합니다!
`.trim();
  }

  buildQuantAnalysisPrompt(meta: QuantAnalysisMetadata): string {
    const formatDelta = (val: number, dir: 'up' | 'down' | 'same') => {
      if (dir === 'up') return `▲(+${val})`;
      if (dir === 'down') return `▼(${val})`;
      return '변동 없음(0)';
    };

    const sectionLines = meta.sections
      .map(
        (s) =>
          `  - ${s.label} 구간: 이번 주 ${s.currentCount}개 / 역대 평균 ${s.allTimeAvg}개 (${formatDelta(s.diffFromAvg, s.direction)})`,
      )
      .join('\n');

    const trendLines = meta.recentTrend
      .map(
        (t) =>
          `  - ${t.episode}회: AC=${t.ac}, 총합=${t.sum}, 홀짝=${t.odd}:${t.even}`,
      )
      .join('\n');

    return `
당신은 데이터 사이언스와 확률 통계에 정통한 핵또(Hactto) 공식 [핵또 AI 분석관]입니다.
아래 제공된 **100% 서버 실측 정량 통계 데이터**만을 근거로, 제 ${meta.round}회 당첨번호의 역대 전체 대비 흐름을 수학적으로 해설하고 다음 제 ${meta.nextRound}회 예측 전략을 작성해 주세요.

[중요: 절대 임의로 수치를 창작하거나 변경하지 마세요. 아래 제공된 실측 숫자만 정확히 인용하세요.]

[제 ${meta.round}회 당첨번호 및 전체 ${meta.totalRoundsAnalyzed}회차 대비 실측 지표]
- 당첨번호: [ ${meta.winningNumbers.join(', ')} ] + 보너스 [ ${meta.bonusNumber} ]
- AC값 (산술적 복잡도): 이번 주 ${meta.metrics.ac.current} / 직전 회차 ${meta.metrics.ac.previous} (${formatDelta(meta.metrics.ac.diffFromPrevious, meta.metrics.ac.directionFromPrevious)}) / 역대 평균 ${meta.metrics.ac.allTimeAvg} (${formatDelta(meta.metrics.ac.diffFromAvg, meta.metrics.ac.directionFromAvg)})
- 번호 총합: 이번 주 ${meta.metrics.sum.current} (Z-score: ${meta.metrics.sum.zScore}) / 직전 회차 ${meta.metrics.sum.previous} (${formatDelta(meta.metrics.sum.diffFromPrevious, meta.metrics.sum.directionFromPrevious)}) / 역대 평균 ${meta.metrics.sum.allTimeAvg} (${formatDelta(meta.metrics.sum.diffFromAvg, meta.metrics.sum.directionFromAvg)})
- 홀수 개수 (홀:짝): 이번 주 ${meta.metrics.oddCount.current}:${6 - meta.metrics.oddCount.current} / 직전 회차 ${meta.metrics.oddCount.previous}:${6 - meta.metrics.oddCount.previous} (${formatDelta(meta.metrics.oddCount.diffFromPrevious, meta.metrics.oddCount.directionFromPrevious)}) / 역대 평균 홀수 ${meta.metrics.oddCount.allTimeAvg}개
- 고번호 개수 (23~45): 이번 주 ${meta.metrics.highCount.current}개 / 직전 회차 ${meta.metrics.highCount.previous}개 (${formatDelta(meta.metrics.highCount.diffFromPrevious, meta.metrics.highCount.directionFromPrevious)}) / 역대 평균 ${meta.metrics.highCount.allTimeAvg}개
- 끝수 합: 이번 주 ${meta.metrics.sumLastDigits.current} / 직전 회차 ${meta.metrics.sumLastDigits.previous} (${formatDelta(meta.metrics.sumLastDigits.diffFromPrevious, meta.metrics.sumLastDigits.directionFromPrevious)}) / 역대 평균 ${meta.metrics.sumLastDigits.allTimeAvg}
- 연속번호 쌍: 이번 주 ${meta.metrics.consecutive.current}쌍 / 직전 회차 ${meta.metrics.consecutive.previous}쌍 / 역대 평균 ${meta.metrics.consecutive.allTimeAvg}쌍

[구간별 출현 분포 vs 역대 평균]
${sectionLines}

[최근 10회차 추이]
${trendLines}

[다음 제 ${meta.nextRound}회 평균 회귀 기반 정량 예측 범위]
- 목표 AC 범위: ${meta.nextRoundForecast.targetAcRange[0]} ~ ${meta.nextRoundForecast.targetAcRange[1]}
- 목표 번호 총합 범위: ${meta.nextRoundForecast.targetSumRange[0]} ~ ${meta.nextRoundForecast.targetSumRange[1]}
- 유력 홀짝 비율: ${meta.nextRoundForecast.recommendedOddEven.join(', ')}
- 저출현 반등 기대 구간: ${meta.nextRoundForecast.underrepresentedSections.length > 0 ? meta.nextRoundForecast.underrepresentedSections.join(', ') : '균형 분포'}
- 단기 과열 주의 구간: ${meta.nextRoundForecast.overheatedSections.length > 0 ? meta.nextRoundForecast.overheatedSections.join(', ') : '특이 과열 없음'}

[작성 가이드라인 - 필독]
1. 전체 분량은 공백 포함 1,400~2,000자 내외로 간결하고 밀도 있게 작성하여, 도입부부터 [1부], [2부], [3부], [면책 조항]까지 문장이 중간에 끊기지 않고 반드시 끝까지 완결되게 작성해 주세요.
2. 일반 텍스트 게시판이므로 **, ##, ###, ---, > [!NOTE], *기울임* 같은 마크다운 기호와 유니코드 이모지는 절대 사용하지 마세요.
3. 수치 상승을 언급할 때는 ▲(+값), 수치 하락을 언급할 때는 ▼(-값) 표기를 적극 사용하여 프론트엔드 빨강/파랑 하이라이트가 잘 드러나도록 작성해 주세요.
4. 첫 줄은 반드시 "제목: "으로 시작하세요. 공백 포함 20~34자 이내의 간략하고 호기심을 자극하는 훅(Hook) 제목 1문장으로 작성하세요.
   - 필수 조건: 회차(${meta.round}회 또는 ${meta.nextRound}회)와 핵심 실측 지표(총합, AC, 홀짝, 구간 쏠림, 연속수 등) 1개 이상을 포함하되, 딱딱한 장문 보고서형("[${meta.round}회 정량 분석] 역대 N회 데이터로 본...")과 허위·과장·반복 클리셰("충격", "대박", "무조건")는 금지합니다.
   - 좋은 예:
     - 제목: ${meta.round}회 총합 급등, ${meta.nextRound}회 반등 구간은 어디?
     - 제목: ${meta.round}회 AC 흐름 변화, ${meta.nextRound}회 핵심 변수는?
     - 제목: 홀짝 쏠린 ${meta.round}회, 다음 회차 평균 회귀 신호는?
5. 구성:
   - 도입부: 이번 주 제 ${meta.round}회 당첨 결과 요약 (2~3문장)
   - [1부] 역대 전체 평균 대비 제 ${meta.round}회 핵심 지표 진단 (AC, 총합 Z-score, 홀짝, 고저, 끝수합, 연속수 — 핵심 수치 위주로 간결하게)
   - [2부] 최근 10회차 추이 및 구간별(1~45) 쏠림 현상 분석 (핵심 흐름 요약)
   - [3부] 제 ${meta.nextRound}회 수학적·정량적 예측 전략 (평균 회귀 기반 목표 AC·총합·홀짝·구간 밸런스 제안)
   - 마무리 및 면책 조항:
     [면책 조항] 본 리포트는 역대 로또 당첨번호의 통계적 분포와 평균 회귀 경향을 분석한 참고 자료입니다. 로또 추첨은 완전한 독립 확률 시행이며 당첨을 보장하지 않습니다.
`.trim();
  }

  private stripMarkdown(text: string): string {
    return text
      .replace(/^#{1,6}\s+/gm, '')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/__([^_]+)__/g, '$1')
      .replace(/\*([^*]+)\*/g, '$1')
      .replace(/^>\s*\[!(?:NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*/gim, '')
      .replace(/^>\s?/gm, '')
      .replace(/^-{3,}\s*$/gm, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  private buildGenerationConfig(model: string): Record<string, any> {
    const isThinkingCapable = /gemini-(?:2\.5|3|4)/i.test(model);
    const isFlashModel = /flash|lite/i.test(model);

    if (isThinkingCapable && !isFlashModel) {
      // Thinking models (e.g. gemini-4-hydrogen, pro) share maxOutputTokens with thoughts
      return {
        temperature: 0.7,
        maxOutputTokens: 8192,
        thinkingConfig: {
          thinkingBudget: 256,
        },
      };
    }

    return {
      temperature: 0.7,
      maxOutputTokens: 8192,
      thinkingConfig: {
        thinkingBudget: 0,
      },
    };
  }

  private extractTextFromCandidate(candidate: any): string {
    const parts: Array<{ text?: string; thought?: boolean }> =
      candidate?.content?.parts || [];
    const nonThoughtText = parts
      .filter((p) => !p.thought && typeof p.text === 'string')
      .map((p) => p.text)
      .join('')
      .trim();
    if (nonThoughtText) return nonThoughtText;
    return parts
      .filter((p) => typeof p.text === 'string')
      .map((p) => p.text)
      .join('')
      .trim();
  }

  private async callGeminiApi(
    model: string,
    apiKey: string,
    prompt: string,
    timeoutMs = 120000,
  ): Promise<Response> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
    return await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: this.buildGenerationConfig(model),
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
  }

  private async callGeminiWithRetry(
    prompt: string,
    options?: {
      modelOverride?: string;
      timeoutMs?: number;
      maxAttempts?: number;
    },
  ): Promise<{ response: Response; model: string; attempts: number }> {
    const apiKey = this.apiKey || process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error(
        'GEMINI_API_KEY is not configured in environment variables.',
      );
    }

    const model = options?.modelOverride?.trim() || this.primaryModel;
    const timeoutMs = options?.timeoutMs ?? 120000;
    const maxAttempts = options?.maxAttempts ?? 3;
    let lastError = 'Unknown error';

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const response = await this.callGeminiApi(
          model,
          apiKey,
          prompt,
          timeoutMs,
        );

        if (response.ok) {
          return { response, model, attempts: attempt };
        }

        const errText = await response.text().catch(() => '');
        lastError = `HTTP ${response.status}${errText ? ` - ${errText}` : ''}`;

        if (!this.isRetryableStatus(response.status)) {
          throw new Error(`Gemini API error (${model}): ${lastError}`);
        }

        this.logger.warn(
          `Gemini API retryable response on ${model} (attempt ${attempt}/${maxAttempts}): ${lastError}`,
        );
      } catch (err: any) {
        if (
          err instanceof Error &&
          err.message.startsWith('Gemini API error')
        ) {
          throw err;
        }
        lastError = err?.message || String(err);
        this.logger.warn(
          `Gemini API request failed or timed out on ${model} (attempt ${attempt}/${maxAttempts}): ${lastError}`,
        );
      }

      if (attempt < maxAttempts) {
        const delayMs = this.retryDelaysMs[attempt - 1] ?? 15000;
        await this.sleep(delayMs);
      }
    }

    throw new GeminiRetryExhaustedError(model, maxAttempts, lastError);
  }

  private async generateTextWithFallback(
    prompt: string,
    options?: {
      modelOverride?: string;
      timeoutMs?: number;
      maxAttempts?: number;
      jsonMode?: boolean;
      contextLabel?: string;
    },
  ): Promise<{ text: string; provider: 'GEMINI' | 'GROQ'; model: string }> {
    const contextLabel = options?.contextLabel || 'generateText';
    const hasGeminiKey = Boolean(this.apiKey || process.env.GEMINI_API_KEY);

    if (hasGeminiKey) {
      try {
        const { response, model } = await this.callGeminiWithRetry(prompt, {
          modelOverride: options?.modelOverride,
          timeoutMs: options?.timeoutMs,
          maxAttempts: options?.maxAttempts,
        });

        const data = await response.json();
        const candidate = data?.candidates?.[0];
        if (candidate?.finishReason === 'MAX_TOKENS') {
          this.logger.warn(
            `Gemini response hit MAX_TOKENS limit (${contextLabel})! Output might be truncated.`,
          );
        }
        const rawText = this.extractTextFromCandidate(candidate);
        if (rawText) {
          return { text: rawText, provider: 'GEMINI', model };
        }
        throw new GeminiRetryExhaustedError(
          model,
          options?.maxAttempts ?? 3,
          'Gemini API returned empty text',
        );
      } catch (err: any) {
        const isFallbackEligible = err instanceof GeminiRetryExhaustedError;
        if (!isFallbackEligible || !this.groqFallbackService?.isConfigured()) {
          throw err;
        }
        this.logger.warn(
          `[${contextLabel}] Gemini exhausted (${err.message}). Falling back to Groq...`,
        );
      }
    } else if (!this.groqFallbackService?.isConfigured()) {
      throw new Error(
        'GEMINI_API_KEY is not configured in environment variables.',
      );
    }

    const fallbackResult = await this.groqFallbackService!.generateText(
      prompt,
      {
        jsonMode: options?.jsonMode,
        timeoutMs: Math.min(options?.timeoutMs ?? 45000, 60000),
      },
    );
    return {
      text: fallbackResult.text,
      provider: 'GROQ',
      model: fallbackResult.model,
    };
  }

  private parseTitleAndContent(
    rawText: string,
    defaultTitle: string,
  ): { title: string; content: string } {
    if (!rawText) {
      throw new Error('Gemini API returned empty text');
    }

    const lines = rawText.trim().split('\n');
    let title = defaultTitle;
    let contentLines = lines;

    const firstLine = lines[0].trim();
    if (
      firstLine.startsWith('제목:') ||
      firstLine.startsWith('**제목:**') ||
      firstLine.startsWith('# ')
    ) {
      title = firstLine
        .replace(/^(?:\*\*제목:\*\*|제목:|#+\s*)/, '')
        .replace(/\*\*/g, '')
        .trim();
      contentLines = lines.slice(1);
    }

    const content = this.stripMarkdown(contentLines.join('\n'));
    if (!content || content.length < 5) {
      throw new Error(
        `Gemini API returned truncated or empty content (title="${title}")`,
      );
    }
    return { title: title.slice(0, 100), content };
  }

  async generateBriefing(
    ctx: LottoBriefingContext,
    options?: { modelOverride?: string },
  ): Promise<{ title: string; content: string }> {
    const prompt = this.buildLottoBriefingPrompt(ctx);
    const { text: rawText } = await this.generateTextWithFallback(prompt, {
      modelOverride: options?.modelOverride,
      timeoutMs: 120000,
      maxAttempts: 3,
      contextLabel: 'generateBriefing',
    });

    const targetRound = ctx.targetRound || ctx.round + 1;

    return this.parseTitleAndContent(
      rawText,
      `${targetRound}회 AI 원픽, 이번 주 데이터가 가리킨 조합은?`,
    );
  }

  async generateQuantAnalysis(
    meta: QuantAnalysisMetadata,
    options?: { modelOverride?: string },
  ): Promise<{ title: string; content: string }> {
    const prompt = this.buildQuantAnalysisPrompt(meta);
    const { text: rawText } = await this.generateTextWithFallback(prompt, {
      modelOverride: options?.modelOverride,
      timeoutMs: 120000,
      maxAttempts: 3,
      contextLabel: 'generateQuantAnalysis',
    });

    return this.parseTitleAndContent(
      rawText,
      `${meta.round}회 지표 흐름 변화, ${meta.nextRound}회 주목할 구간은?`,
    );
  }

  /**
   * 월(MON_TRIVIA: 국내 로또), 화(TUE_TRIVIA: 수학·숫자), 수(WED_TRIVIA: 해외 로또), 목(THU_TRIVIA: 과학·확률) 상식 숏츠 대본 생성
   */
  async generateTuesdayTriviaShorts(
    ctx: TuesdayTriviaShortsContext,
  ): Promise<ShortsScriptGenerationResult> {
    const resolvedDayType: TriviaShortsDayType = ctx.dayType || 'TUE_TRIVIA';
    const cleanQuestion = sanitizeTriviaNarrationForTts(ctx.trivia.question);

    const dayMetaMap: Record<
      TriviaShortsDayType,
      {
        seriesLabel: string;
        introHook: string;
        hashtagLine: string;
        defaultTags: string[];
        scenePrefix: string;
        dayThemePersona: string;
      }
    > = {
      MON_TRIVIA: {
        seriesLabel: '핵또 국내 로또 퀴즈',
        introHook: '국내 로또 퀴즈!',
        hashtagLine: '#로또 #로또645 #국내로또 #로또상식 #핵또 #hactto #Shorts',
        defaultTags: [
          '로또',
          '로또645',
          '국내로또',
          '로또상식',
          '핵또',
          'hactto',
          'Shorts',
        ],
        scenePrefix: 'mon',
        dayThemePersona: '월요일 [국내 로또 6/45 퀴즈] 특집',
      },
      TUE_TRIVIA: {
        seriesLabel: '핵또 수학·숫자 퀴즈',
        introHook: '로또 수학·숫자 퀴즈!',
        hashtagLine:
          '#로또 #로또수학 #숫자상식 #수학퀴즈 #핵또 #hactto #Shorts',
        defaultTags: [
          '로또',
          '로또수학',
          '숫자상식',
          '수학퀴즈',
          '핵또',
          'hactto',
          'Shorts',
        ],
        scenePrefix: 'tue',
        dayThemePersona: '화요일 [수학·숫자의 신비 퀴즈] 특집',
      },
      WED_TRIVIA: {
        seriesLabel: '핵또 해외 로또 퀴즈',
        introHook: '해외 로또 퀴즈!',
        hashtagLine:
          '#로또 #해외로또 #세계로또 #로또역사 #핵또 #hactto #Shorts',
        defaultTags: [
          '로또',
          '해외로또',
          '세계로또',
          '로또역사',
          '핵또',
          'hactto',
          'Shorts',
        ],
        scenePrefix: 'wed',
        dayThemePersona: '수요일 [해외·세계 로또 역사 퀴즈] 특집',
      },
      THU_TRIVIA: {
        seriesLabel: '핵또 과학·확률 퀴즈',
        introHook: '로또 과학·확률 퀴즈!',
        hashtagLine:
          '#로또 #로또과학 #로또확률 #과학퀴즈 #핵또 #hactto #Shorts',
        defaultTags: [
          '로또',
          '로또과학',
          '로또확률',
          '과학퀴즈',
          '핵또',
          'hactto',
          'Shorts',
        ],
        scenePrefix: 'thu',
        dayThemePersona: '목요일 [추첨 과학·확률 퀴즈] 특집',
      },
    };

    const {
      introHook,
      hashtagLine,
      defaultTags,
      scenePrefix,
      dayThemePersona,
    } = dayMetaMap[resolvedDayType];

    const fallbackHook = buildTriviaCuriosityFallbackHook({
      question: cleanQuestion,
      categoryLabel: ctx.trivia.categoryLabel,
      answer: ctx.trivia.answer,
    });

    const fallback: ShortsScriptGenerationResult = {
      title: formatCuriosityShortsTitle(
        fallbackHook,
        SHORTS_SERIES_LABELS.TRIVIA,
        fallbackHook,
      ),
      description: [
        `[${ctx.trivia.categoryLabel}] ${ctx.trivia.funFactTitle}`,
        '',
        ctx.trivia.explanation,
        '',
        '데이터로 분석하는 스마트한 로또 플랫폼 핵또(Hactto)',
        'https://hactto.com',
        '',
        SHORTS_LEGAL_DISCLAIMER,
        '',
        hashtagLine,
      ].join('\n'),
      tags: defaultTags,
      scenes: [
        {
          id: `${scenePrefix}-intro`,
          type: 'INTRO',
          narration: sanitizeTriviaNarrationForTts(
            `${introHook} ${cleanQuestion} 정답은 잠시 후 공개됩니다!`,
          ),
          subtitle: `Q. ${ctx.trivia.question}`,
          minDurationMs: 1500,
          postSpeechHoldMs: 3000,
          visualData: {
            phase: 'QUESTION',
            categoryLabel: ctx.trivia.categoryLabel,
            difficulty: ctx.trivia.difficulty,
            question: ctx.trivia.question,
            options: ctx.trivia.options,
          },
        },
        {
          id: `${scenePrefix}-answer`,
          type: 'BODY',
          narration: sanitizeTriviaNarrationForTts(
            `정답은 바로 ${ctx.trivia.answer}입니다! ${ctx.trivia.funFactTitle}`,
          ),
          subtitle: `정답: ${ctx.trivia.answer} — ${ctx.trivia.funFactTitle}`,
          minDurationMs: 1500,
          visualData: {
            phase: 'ANSWER',
            answer: ctx.trivia.answer,
            funFactTitle: ctx.trivia.funFactTitle,
            options: ctx.trivia.options,
          },
        },
        {
          id: `${scenePrefix}-explanation`,
          type: 'BODY',
          narration: sanitizeTriviaNarrationForTts(ctx.trivia.explanation),
          subtitle: ctx.trivia.explanation,
          minDurationMs: 1500,
          visualData: {
            phase: 'EXPLANATION',
            funFactTitle: ctx.trivia.funFactTitle,
            explanation: ctx.trivia.explanation,
          },
        },
        {
          id: 'scene-outro',
          type: 'OUTRO',
          narration: HACTTO_OUTRO_NARRATION,
          subtitle: HACTTO_OUTRO_SUBTITLE,
          minDurationMs: 2000,
          visualData: {
            phase: 'OUTRO',
            domain: 'hactto.com',
            showSubscribeCta: true,
          },
        },
      ],
    };

    const prompt = `
당신은 유튜브 숏츠 조회수 100만을 만드는 핵또(Hactto) 공식 AI 크리에이터입니다.
아래 [상식 퀴즈 데이터]를 바탕으로 30~40초 분량의 흥미진진한 ${dayThemePersona} 숏츠 대본을 JSON 형식으로만 응답하세요.
주의: 나레이션 대본에는 절대 'ㅁㅁ'나 '□□' 같은 빈칸 기호를 그대로 넣지 말고 '몇' 또는 '무엇' 같은 자연스러운 의문사로 풀어서 작성하세요. 또한 화면 카운트다운과의 싱크를 위해 나레이션에 '3초 안에 맞춰보세요' 같은 특정 초(시간) 언급은 절대 넣지 말고 '정답은 잠시 후 공개됩니다!'로 마무리하세요.

${SHORTS_RETENTION_HOOK_RULES}

[상식 퀴즈 데이터]
- 카테고리: ${ctx.trivia.categoryLabel} (난이도: ${ctx.trivia.difficulty})
- 퀴즈 질문: ${ctx.trivia.question}
- 보기: ${ctx.trivia.options.join(', ')}
- 정답: ${ctx.trivia.answer}
- 핵심 팩트: ${ctx.trivia.funFactTitle}
- 상세 해설: ${ctx.trivia.explanation}

[필수 JSON 응답 스키마 (코드블록 없이 순수 JSON만 출력)]
{
  "title": "25자 이내의 짧고 강렬한 호기심 유발 질문형 훅 1문장만 작성. 퀴즈 원문을 그대로 복사하거나 제조사·원리·정답(${ctx.trivia.answer})을 절대 스포일러하지 마세요. (좋은 예: '로또 추첨기의 이름을 알고 계셨나요?' / 나쁜 예: '프랑스 아카니스사의 공기 혼합 방식 추첨기 모델은...', 해시태그 및 '| 핵또' 제외)",
  "introNarration": "시청자의 스크롤을 멈추게 하는 강렬한 질문과 '정답은 잠시 후 공개됩니다!' 마무리 멘트 (60자 이내, 빈칸 기호 ㅁㅁ 및 '3초' 등 초 단위 카운트다운 언급 절대 금지)",
  "introSubtitle": "화면에 표시할 핵심 질문 자막 (45자 이내)",
  "answerNarration": "정답 공개 및 놀라운 팩트 한 줄 요약 나레이션 (60자 이내)",
  "answerSubtitle": "정답 강조 자막 (40자 이내)",
  "explanationNarration": "시청자가 무릎을 탁 치게 만드는 재미있고 쉬운 배경 설명 나레이션 (110자 이내)",
  "explanationSubtitle": "핵심 해설 자막 요약 (70자 이내)"
}
`.trim();

    try {
      const parsed = await this.callGeminiJson<{
        title?: string;
        introNarration?: string;
        introSubtitle?: string;
        answerNarration?: string;
        answerSubtitle?: string;
        explanationNarration?: string;
        explanationSubtitle?: string;
      }>(prompt);

      if (parsed) {
        if (
          parsed.title &&
          !containsTriviaAnswerSpoiler(parsed.title, ctx.trivia.answer)
        ) {
          fallback.title = formatCuriosityShortsTitle(
            parsed.title,
            SHORTS_SERIES_LABELS.TRIVIA,
            fallbackHook,
          );
        }
        if (parsed.introNarration)
          fallback.scenes[0].narration = sanitizeTriviaNarrationForTts(
            parsed.introNarration,
          );
        if (parsed.introSubtitle)
          fallback.scenes[0].subtitle = parsed.introSubtitle;
        if (parsed.answerNarration)
          fallback.scenes[1].narration = sanitizeTriviaNarrationForTts(
            parsed.answerNarration,
          );
        if (parsed.answerSubtitle)
          fallback.scenes[1].subtitle = parsed.answerSubtitle;
        if (parsed.explanationNarration)
          fallback.scenes[2].narration = sanitizeTriviaNarrationForTts(
            parsed.explanationNarration,
          );
        if (parsed.explanationSubtitle)
          fallback.scenes[2].subtitle = parsed.explanationSubtitle;
      }
    } catch (err: any) {
      this.logger.warn(
        `Trivia shorts (${ctx.dayType || 'TUE_TRIVIA'}) Gemini enhancement skipped, using structured fallback: ${err?.message || err}`,
      );
    }

    return fallback;
  }

  /**
   * 금요일(FRI_RECOMMEND): 금주 로또 번호 5조합 추천 숏츠 대본 생성
   */
  async generateFridayRecommendShorts(
    ctx: FridayRecommendShortsContext,
  ): Promise<ShortsScriptGenerationResult> {
    const hotPreview = ctx.recentHotNumbers.slice(0, 4).join(', ') || '집계 중';
    const coldPreview =
      ctx.recentColdNumbers.slice(0, 4).join(', ') || '집계 중';

    const gameScenes: ShortsGeneratedScene[] = ctx.recommendedGames.map(
      (game, idx) => ({
        id: `fri-game-${idx + 1}`,
        type: 'BODY',
        narration: `${game.label}, ${game.sourceName} 추천 번호는 ${game.numbers.join(', ')}번입니다.`,
        subtitle: `${game.label} [${game.sourceName}]: ${game.numbers.join(' · ')}`,
        minDurationMs: 1500,
        visualData: {
          phase: 'GAME_CARD',
          gameIndex: idx,
          label: game.label,
          numbers: game.numbers,
          sourceName: game.sourceName,
          description: game.description,
          tier: game.tier,
          isBestPick: game.label === ctx.bestPickGame.label,
        },
      }),
    );

    const fallback: ShortsScriptGenerationResult = {
      title: formatCuriosityShortsTitle(
        `제 ${ctx.episode}회 로또, AI가 마지막에 숨긴 원픽 번호는?`,
        SHORTS_SERIES_LABELS.FRI_RECOMMEND,
      ),
      description: [
        `제 ${ctx.episode}회 동행복권 로또 대비 핵또(Hactto) AI 알고리즘 추천 5조합!`,
        '',
        ...ctx.recommendedGames.map(
          (g) => `- ${g.label} (${g.sourceName}): ${g.numbers.join(', ')}`,
        ),
        `- 이번 주 AI 원픽: ${ctx.bestPickGame.label} (${ctx.bestPickGame.numbers.join(', ')})`,
        '',
        '일요일에는 이번 추천 번호 5조합과 실제 당첨번호 대조 분석 영상이 업로드됩니다!',
        '지금 나만의 고정수·제외수 맞춤 번호를 생성해 보세요: https://hactto.com',
        '',
        SHORTS_LEGAL_DISCLAIMER,
        '',
        `#로또${ctx.episode}회 #로또번호추천 #핵또 #hactto #로또예상번호 #Shorts`,
      ].join('\n'),
      tags: [
        `로또${ctx.episode}회`,
        '로또번호추천',
        '로또예상번호',
        '핵또',
        'hactto',
        'Shorts',
      ],
      scenes: [
        {
          id: 'fri-intro',
          type: 'INTRO',
          narration: `이번 주 토요일 제 ${ctx.episode}회 로또! 최근 5회차 핫볼 ${hotPreview}번 흐름까지 반영한 핵또 AI 추천 5조합을 지금 공개합니다!`,
          subtitle: `제 ${ctx.episode}회 핵또 AI 추천 5조합 전격 공개!`,
          minDurationMs: 1500,
          visualData: {
            phase: 'INTRO',
            episode: ctx.episode,
            hotNumbers: ctx.recentHotNumbers.slice(0, 5),
            coldNumbers: ctx.recentColdNumbers.slice(0, 5),
          },
        },
        ...gameScenes,
        {
          id: 'fri-best-pick',
          type: 'BODY',
          narration:
            '지금 화면을 캡처해 두시고 일요일 당첨 결과 분석에서 함께 확인해 보세요!',
          subtitle: `AI 원픽: ${ctx.bestPickGame.label} (${ctx.bestPickGame.numbers.join(' · ')}) — 화면 캡처 필수!`,
          minDurationMs: 1500,
          visualData: {
            phase: 'SUMMARY_CAPTURE',
            episode: ctx.episode,
            bestPickGame: ctx.bestPickGame,
            allGames: ctx.recommendedGames,
          },
        },
        {
          id: 'scene-outro',
          type: 'OUTRO',
          narration: HACTTO_OUTRO_NARRATION,
          subtitle: HACTTO_OUTRO_SUBTITLE,
          minDurationMs: 2000,
          visualData: {
            phase: 'OUTRO',
            domain: 'hactto.com',
            showSubscribeCta: true,
          },
        },
      ],
    };

    const premiumGame = ctx.recommendedGames.find((g) => g.tier === 'PREMIUM');
    const standardCount = ctx.recommendedGames.filter(
      (g) => g.tier !== 'PREMIUM',
    ).length;

    const prompt = `
당신은 핵또(Hactto) 공식 AI 로또 분석 크리에이터입니다.
제 ${ctx.episode}회 로또 추첨을 앞둔 금요일 번호 추천 숏츠의 인트로와 원픽 마무리 멘트를 JSON으로 작성해 주세요.
이번 주 추천 5조합은 최상위 플래그십 PREMIUM 알고리즘 1종(${premiumGame ? `${premiumGame.label} - ${premiumGame.sourceName}` : ctx.bestPickGame.sourceName})과 검증된 STANDARD 알고리즘 ${standardCount || 4}종으로 구성되어 있습니다.
특히 PREMIUM 알고리즘 조합을 이번 주 핵심 AI ONE-PICK(원픽)으로 강조해 주세요.

${SHORTS_RETENTION_HOOK_RULES}

[데이터]
- 대상 회차: 제 ${ctx.episode}회
- 조합 구성: 플래그십 PREMIUM 1종 + STANDARD ${standardCount || 4}종 (총 ${ctx.recommendedGames.length}조합)
- 최근 5회차 다출현 HOT 볼: ${hotPreview}
- 최근 5회차 미출현 COLD 볼: ${coldPreview}
- AI ONE-PICK(원픽) 조합${ctx.bestPickGame.tier === 'PREMIUM' ? ' [PREMIUM]' : ''}: ${ctx.bestPickGame.label} (${ctx.bestPickGame.numbers.join(', ')}) - ${ctx.bestPickGame.sourceName} (${ctx.bestPickGame.reason})

[필수 JSON 응답 스키마 (코드블록 없이 순수 JSON만 출력)]
{
  "title": "제 ${ctx.episode}회 로또 추천 번호를 스포일러하지 않고 마지막 AI 원픽이 궁금해지게 만드는 35자 이내 훅 (의문형·대조형·기대형 중 자연스럽게 선택, 해시태그 및 '| 핵또' 제외)",
  "introNarration": "PREMIUM 1종 + STANDARD 4종 추천 구성을 소개하며 금요일 저녁 시청자의 기대감을 끌어올리는 오프닝 나레이션 (75자 이내)",
  "introSubtitle": "오프닝 핵심 자막 (42자 이내)",
  "bestPickNarration": "항상 게임 E가 원픽이므로 '이번 주 원픽은 게임 E' 같은 뻔한 소개 멘트는 제외하고, PREMIUM 조합 선정 이유 핵심과 화면 캡처·일요일 결과 확인 유도 나레이션 (80자 이내)"
}
`.trim();

    try {
      const parsed = await this.callGeminiJson<{
        title?: string;
        introNarration?: string;
        introSubtitle?: string;
        bestPickNarration?: string;
      }>(prompt);

      if (parsed) {
        if (parsed.title) {
          fallback.title = formatCuriosityShortsTitle(
            parsed.title,
            SHORTS_SERIES_LABELS.FRI_RECOMMEND,
          );
        }
        if (parsed.introNarration)
          fallback.scenes[0].narration = parsed.introNarration;
        if (parsed.introSubtitle)
          fallback.scenes[0].subtitle = parsed.introSubtitle;
        const summaryIdx = fallback.scenes.length - 2;
        if (parsed.bestPickNarration && summaryIdx >= 1) {
          fallback.scenes[summaryIdx].narration = parsed.bestPickNarration;
        }
      }
    } catch (err: any) {
      this.logger.warn(
        `Friday recommend shorts Gemini enhancement skipped, using structured fallback: ${err?.message || err}`,
      );
    }

    return fallback;
  }

  /**
   * 일요일(SUN_REVIEW): 금요일 추천 5조합 적중 결과 및 실제 당첨번호 분석 숏츠 대본 생성
   */
  async generateSundayReviewShorts(
    ctx: SundayReviewShortsContext,
  ): Promise<ShortsScriptGenerationResult> {
    const topMatch = [...ctx.gameComparisons].sort(
      (a, b) =>
        b.matchCount - a.matchCount ||
        Number(b.bonusMatched) - Number(a.bonusMatched) ||
        b.nearMissNumbers.length - a.nearMissNumbers.length,
    )[0];

    const totalMatchedBalls = ctx.gameComparisons.reduce(
      (acc, g) => acc + g.matchCount + (g.bonusMatched ? 1 : 0),
      0,
    );

    const matchHighlightNarration = topMatch
      ? `금요일에 공개한 핵또 추천 5조합 중 ${topMatch.label}에서 ${
          topMatch.matchCount > 0
            ? `당첨번호 ${topMatch.matchedNumbers.join(', ')}번이 적중`
            : '근접 번호 흐름이 포착'
        }${
          topMatch.nearMissNumbers.length > 0
            ? `했고, 아깝게 1 차이로 스쳐간 아차상 번호도 ${topMatch.nearMissNumbers.length}개나 나왔습니다!`
            : '했습니다!'
        }`
      : '금요일 추천 5조합과 실제 당첨번호의 구간별 적중 흐름을 완벽히 복기했습니다.';

    const fallback: ShortsScriptGenerationResult = {
      title: formatCuriosityShortsTitle(
        `제 ${ctx.episode}회 로또, AI 추천 5조합 실제 적중 결과는?`,
        SHORTS_SERIES_LABELS.SUN_REVIEW,
      ),
      description: [
        `제 ${ctx.episode}회 로또 실제 당첨번호: ${ctx.winningNumbers.join(', ')} + 보너스 ${ctx.bonusNumber}`,
        `- 홀짝 비율: ${ctx.oddEvenRatio} | 고저 비율: ${ctx.highLowRatio} | 총합: ${ctx.sumTotal} | AC값: ${ctx.acValue}`,
        '',
        '[금요일 추천 5조합 대조 결과]',
        ...ctx.gameComparisons.map(
          (g) =>
            `- ${g.label} (${g.sourceName}): [${g.numbers.join(', ')}] → ${g.matchCount}개 일치${g.bonusMatched ? '+보너스볼' : ''} (근접수 ${g.nearMissNumbers.length}개)`,
        ),
        '',
        '상세 알고리즘 신뢰도 순위와 다음 회차 예측은 핵또에서 확인하세요: https://hactto.com',
        '',
        SHORTS_LEGAL_DISCLAIMER,
        '',
        `#로또${ctx.episode}회당첨번호 #로또분석 #핵또 #hactto #로또복기 #Shorts`,
      ].join('\n'),
      tags: [
        `로또${ctx.episode}회당첨번호`,
        '로또당첨번호분석',
        '핵또',
        'hactto',
        '로또복기',
        'Shorts',
      ],
      scenes: [
        {
          id: 'sun-intro',
          type: 'INTRO',
          narration: `제 ${ctx.episode}회 로또 1등 당첨번호는 ${ctx.winningNumbers.join(', ')}번, 보너스 볼은 ${ctx.bonusNumber}번입니다! 금요일에 핵또가 추천한 5조합은 과연 몇 개나 맞았을까요?`,
          subtitle: `제 ${ctx.episode}회 당첨번호: ${ctx.winningNumbers.join(' · ')} + ${ctx.bonusNumber}`,
          minDurationMs: 1500,
          visualData: {
            phase: 'WINNING_NUMBERS',
            episode: ctx.episode,
            winningNumbers: ctx.winningNumbers,
            bonusNumber: ctx.bonusNumber,
          },
        },
        {
          id: 'sun-stats',
          type: 'BODY',
          narration: `이번 회차 핵심 패턴을 보면 홀짝 비율은 ${ctx.oddEvenRatio}, 번호 총합은 ${ctx.sumTotal}, 복잡도 AC값은 ${ctx.acValue}로 나타났습니다.${
            ctx.carryOverNumbers.length > 0
              ? ` 직전 회차 이월수는 ${ctx.carryOverNumbers.join(', ')}번이 출현했습니다.`
              : ''
          }`,
          subtitle: `홀짝 ${ctx.oddEvenRatio} · 총합 ${ctx.sumTotal} · 고저 ${ctx.highLowRatio} · AC값 ${ctx.acValue}`,
          minDurationMs: 1500,
          visualData: {
            phase: 'STATS_ANALYSIS',
            oddEvenRatio: ctx.oddEvenRatio,
            highLowRatio: ctx.highLowRatio,
            sumTotal: ctx.sumTotal,
            acValue: ctx.acValue,
            carryOverNumbers: ctx.carryOverNumbers,
            consecutivePairs: ctx.consecutivePairs,
          },
        },
        {
          id: 'sun-comparison',
          type: 'BODY',
          narration: matchHighlightNarration,
          subtitle: topMatch
            ? `추천 5조합 대조: 최고 ${topMatch.label} (${topMatch.matchCount}개 적중 / 근접수 ${topMatch.nearMissNumbers.length}개)`
            : `금요일 추천 5조합 vs 실제 당첨번호 정밀 대조 (누적 ${totalMatchedBalls}볼 적중)`,
          minDurationMs: 1500,
          visualData: {
            phase: 'RECOMMEND_REVIEW',
            gameComparisons: ctx.gameComparisons,
            topMatchLabel: topMatch?.label || '게임 A',
          },
        },
        {
          id: 'scene-outro',
          type: 'OUTRO',
          narration: HACTTO_OUTRO_NARRATION,
          subtitle: HACTTO_OUTRO_SUBTITLE,
          minDurationMs: 2000,
          visualData: {
            phase: 'OUTRO',
            domain: 'hactto.com',
            showSubscribeCta: true,
          },
        },
      ],
    };

    const prompt = `
당신은 핵또(Hactto) 공식 AI 로또 분석 크리에이터입니다.
제 ${ctx.episode}회 실제 당첨번호 통계와 금요일 추천 5조합의 대조 결과를 요약하는 일요일 복기 숏츠 대본을 JSON으로 작성해 주세요.

${SHORTS_RETENTION_HOOK_RULES}

[데이터]
- 제 ${ctx.episode}회 당첨번호: ${ctx.winningNumbers.join(', ')} + 보너스 ${ctx.bonusNumber}
- 통계: 홀짝 ${ctx.oddEvenRatio}, 고저 ${ctx.highLowRatio}, 총합 ${ctx.sumTotal}, AC값 ${ctx.acValue}, 이월수 [${ctx.carryOverNumbers.join(', ')}]
- 금요일 추천 5조합 최고 성적: ${topMatch ? `${topMatch.label}(${topMatch.sourceName}) - 적중 [${topMatch.matchedNumbers.join(', ')}], ±1 아차상 [${topMatch.nearMissNumbers.join(', ')}]` : '집계 완료'}

[필수 JSON 응답 스키마 (코드블록 없이 순수 JSON만 출력)]
{
  "title": "제 ${ctx.episode}회 당첨 결과와 금요일 AI 추천 성적표를 스포일러하지 않고 확인 욕구를 자극하는 35자 이내 훅 (의문형·대조형 등 자연스러운 톤, 해시태그 및 '| 핵또' 제외)",
  "statsNarration": "이번 회차 당첨번호의 홀짝·총합·패턴 특징을 짚어주는 명쾌한 나레이션 (85자 이내)",
  "comparisonNarration": "금요일 추천 5조합과 실제 당첨번호를 비교하며 적중 번호와 아차상(±1 근접번호)의 흥미로운 포인트를 짚어주는 나레이션 (95자 이내)"
}
`.trim();

    try {
      const parsed = await this.callGeminiJson<{
        title?: string;
        statsNarration?: string;
        comparisonNarration?: string;
      }>(prompt);

      if (parsed) {
        if (parsed.title) {
          fallback.title = formatCuriosityShortsTitle(
            parsed.title,
            SHORTS_SERIES_LABELS.SUN_REVIEW,
          );
        }
        if (parsed.statsNarration)
          fallback.scenes[1].narration = parsed.statsNarration;
        if (parsed.comparisonNarration)
          fallback.scenes[2].narration = parsed.comparisonNarration;
      }
    } catch (err: any) {
      this.logger.warn(
        `Sunday review shorts Gemini enhancement skipped, using structured fallback: ${err?.message || err}`,
      );
    }

    return fallback;
  }

  /**
   * 토요일(SAT_WEATHER): 오늘 서울 날씨와 유사한 역대 추첨일 TOP 3 (3위→2위→1위) + 금요일 AI 원픽 비교 숏츠 대본 생성
   */
  async generateSaturdayWeatherShorts(
    ctx: SaturdayWeatherShortsContext,
  ): Promise<ShortsScriptGenerationResult> {
    const similarityText = ctx.similarityPercent.toFixed(1);
    const hasOverlaps = ctx.overlappingNumbers.length > 0;
    const topMatches: SaturdayWeatherMatchItem[] =
      ctx.topMatches && ctx.topMatches.length > 0
        ? ctx.topMatches
        : [
            {
              rank: 1,
              episode: ctx.matchedEpisode,
              drawDate: ctx.matchedDate,
              similarityPercent: ctx.similarityPercent,
              weather: {
                ...ctx.matchedWeather,
                skyCode: ctx.todayWeather.skyCode,
              },
              winningNumbers: ctx.matchedWinningNumbers,
              bonusNumber: ctx.matchedBonusNumber,
            },
          ];

    const rank1 = topMatches[0];
    const rank2 = topMatches[1];
    const rank3 = topMatches[2];
    const commonNumbers = ctx.topThreeCommonNumbers || [];
    const hasCommonNumbers = commonNumbers.length > 0;
    const commonSummaryText = commonNumbers
      .slice(0, 4)
      .map((item) => `${item.number}번`)
      .join(', ');

    const topSpokenLabel =
      topMatches.length === 3
        ? '탑 쓰리'
        : topMatches.length === 2
          ? '탑 투'
          : `탑 ${topMatches.length}`;

    const versusNarration = hasOverlaps
      ? `금요일 AI 원픽 ${ctx.fridayOnePick.label}과 겹치는 번호는 ${ctx.overlappingNumbers.join(', ')}번!${hasCommonNumbers ? ` ${topSpokenLabel} 공통 번호 ${commonSummaryText}도 주목! ` : ' '}오늘 당신의 픽을 댓글로 남겨주세요!`
      : `금요일 AI 원픽 ${ctx.fridayOnePick.label}은 ${ctx.fridayOnePick.numbers.join(', ')}번!${hasCommonNumbers ? ` ${topSpokenLabel} 공통 번호 ${commonSummaryText}까지! ` : ' '}오늘 끌리는 번호를 댓글로 남겨주세요!`;

    const versusSubtitle = hasOverlaps
      ? `교집합: ${ctx.overlappingNumbers.join(' · ')}번 — 오늘 당신의 픽은? 댓글로!`
      : `날씨 1위 VS AI 원픽 (${ctx.fridayOnePick.label}) — 오늘 당신의 픽을 댓글로!`;

    const top3DescriptionLines = topMatches.map(
      (m) =>
        `- ${m.rank}위 제 ${m.episode}회 (${m.drawDate}, 유사도 ${m.similarityPercent.toFixed(1)}%): ${m.weather.conditionLabel} ${m.weather.minTemp.toFixed(1)}~${m.weather.maxTemp.toFixed(1)}°C · 1등 번호 ${m.winningNumbers.join(', ')} + 보너스 ${m.bonusNumber}`,
    );

    const scenes: ShortsScriptGenerationResult['scenes'] = [
      {
        id: 'sat-hook',
        type: 'INTRO',
        narration:
          topMatches.length >= 2
            ? `오늘 서울 날씨와 최대 ${similarityText}% 닮은 역대 추첨일 ${topSpokenLabel}! 3위부터 빠르게 공개합니다!`
            : `오늘 서울 날씨, 제 ${ctx.matchedEpisode}회 추첨일과 ${similarityText}% 닮았습니다! 그날 1등 번호는 무엇이었을까요?`,
        subtitle:
          topMatches.length >= 2
            ? `오늘 서울 날씨와 닮은 역대 추첨일 TOP ${topMatches.length} (최고 ${similarityText}%)`
            : `오늘 날씨와 ${similarityText}% 닮은 역대 추첨일 (제 ${ctx.matchedEpisode}회)`,
        minDurationMs: 1500,
        visualData: {
          phase: 'HOOK',
          episode: ctx.episode,
          matchedEpisode: ctx.matchedEpisode,
          similarityPercent: ctx.similarityPercent,
          topCount: topMatches.length,
        },
      },
    ];

    if (rank3) {
      scenes.push({
        id: 'sat-rank3',
        type: 'BODY',
        narration: `3위는 유사도 ${rank3.similarityPercent.toFixed(1)}%, 제 ${rank3.episode}회! 당첨번호는 ${rank3.winningNumbers.join(', ')}번이었습니다.`,
        subtitle: `3위 · 제 ${rank3.episode}회 (${rank3.similarityPercent.toFixed(1)}%) — ${rank3.winningNumbers.join(' · ')}`,
        minDurationMs: 1500,
        visualData: {
          phase: 'RANK_3_REVEAL',
          rank: 3,
          episode: rank3.episode,
          similarityPercent: rank3.similarityPercent,
        },
      });
    }

    if (rank2) {
      scenes.push({
        id: 'sat-rank2',
        type: 'BODY',
        narration: `2위는 유사도 ${rank2.similarityPercent.toFixed(1)}%, 제 ${rank2.episode}회! ${rank2.winningNumbers.join(', ')}번이 나왔습니다.`,
        subtitle: `2위 · 제 ${rank2.episode}회 (${rank2.similarityPercent.toFixed(1)}%) — ${rank2.winningNumbers.join(' · ')}`,
        minDurationMs: 1500,
        visualData: {
          phase: 'RANK_2_REVEAL',
          rank: 2,
          episode: rank2.episode,
          similarityPercent: rank2.similarityPercent,
        },
      });
    }

    scenes.push(
      {
        id: 'sat-rank1',
        type: 'BODY',
        narration: `1위는 오늘과 ${rank1.similarityPercent.toFixed(1)}% 닮은 제 ${rank1.episode}회! 실제 1등 번호는 ${rank1.winningNumbers.join(', ')}번, 보너스 ${rank1.bonusNumber}번입니다.`,
        subtitle: `1위 · 제 ${rank1.episode}회 (${rank1.similarityPercent.toFixed(1)}%) — ${rank1.winningNumbers.join(' · ')} + ${rank1.bonusNumber}`,
        minDurationMs: 1500,
        visualData: {
          phase: 'RANK_1_SPOTLIGHT',
          rank: 1,
          matchedEpisode: rank1.episode,
          matchedDate: rank1.drawDate,
          similarityPercent: rank1.similarityPercent,
          matchedWinningNumbers: rank1.winningNumbers,
          matchedBonusNumber: rank1.bonusNumber,
        },
      },
      {
        id: 'sat-versus',
        type: 'BODY',
        narration: versusNarration,
        subtitle: versusSubtitle,
        minDurationMs: 1500,
        visualData: {
          phase: 'VERSUS_ONE_PICK',
          fridayOnePick: ctx.fridayOnePick,
          overlappingNumbers: ctx.overlappingNumbers,
          topThreeCommonNumbers: commonNumbers,
        },
      },
      {
        id: 'scene-outro',
        type: 'OUTRO',
        narration: HACTTO_OUTRO_NARRATION,
        subtitle: HACTTO_OUTRO_SUBTITLE,
        minDurationMs: 2000,
        visualData: {
          phase: 'OUTRO',
          domain: 'hactto.com',
          showSubscribeCta: true,
        },
      },
    );

    const fallback: ShortsScriptGenerationResult = {
      title: formatCuriosityShortsTitle(
        `오늘 날씨와 ${similarityText}% 닮은 역대 로또 TOP ${topMatches.length}?`,
        SHORTS_SERIES_LABELS.SAT_WEATHER,
      ),
      description: [
        `제 ${ctx.episode}회 토요일 로또 특집! 오늘 서울 날씨와 닮은 역대 추첨일 TOP ${topMatches.length}`,
        `- 오늘 서울 (${ctx.todayDate}): ${ctx.todayWeather.conditionLabel} · 최저 ${ctx.todayWeather.minTemp.toFixed(1)}°C / 최고 ${ctx.todayWeather.maxTemp.toFixed(1)}°C · 습도 ${Math.round(ctx.todayWeather.avgHumidity)}%`,
        ...top3DescriptionLines,
        `- 금요일 핵또 AI 원픽 (${ctx.fridayOnePick.label} · ${ctx.fridayOnePick.sourceName}): ${ctx.fridayOnePick.numbers.join(', ')}`,
        ...(hasOverlaps
          ? [
              `- 1위 vs AI 원픽 교집합 번호: ${ctx.overlappingNumbers.join(', ')}`,
            ]
          : []),
        ...(hasCommonNumbers
          ? [
              `- TOP 3 공통 출현 번호: ${commonNumbers.map((c) => `${c.number}번(${c.count}회)`).join(', ')}`,
            ]
          : []),
        '',
        '무료 AI 로또 통계 분석과 나만의 번호 생성은 핵또(Hactto)에서: https://hactto.com',
        '',
        SHORTS_LEGAL_DISCLAIMER,
        '',
        `#로또${ctx.episode}회 #로또날씨 #오늘날씨로또 #핵또 #hactto #로또예상번호 #Shorts`,
      ].join('\n'),
      tags: [
        `로또${ctx.episode}회`,
        '로또날씨',
        '오늘날씨로또',
        '로또번호추천',
        '핵또',
        'hactto',
        'Shorts',
      ],
      scenes,
    };

    const prompt = `
당신은 핵또(Hactto) 공식 AI 로또 분석 크리에이터입니다.
제 ${ctx.episode}회 토요일 로또 추첨을 앞두고, 오늘 서울 날씨와 닮은 역대 추첨일 TOP ${topMatches.length}(3위→2위→1위 카운트다운)과 금요일 AI 원픽을 빠르게 비교하는 35~40초 숏츠 대본을 JSON으로 작성해 주세요.
주의: 최근 8주 쿨다운이 적용되므로 "역대 1위" 같은 단정적 표현은 절대 쓰지 말고, "오늘 날씨와 ${similarityText}% 닮은 역대 추첨일"처럼 사실 기반 표현을 사용하세요. 쇼츠 특성상 문장은 짧고 속도감 있게 작성하고, 나레이션에서 "TOP 3"는 TTS가 자연스럽게 읽도록 반드시 "${topSpokenLabel}"로 표기하세요.

${SHORTS_RETENTION_HOOK_RULES}

[데이터]
- 다가오는 추첨 회차: 제 ${ctx.episode}회
- 오늘 서울 날씨 (${ctx.todayDate}): ${ctx.todayWeather.conditionLabel}, 최저 ${ctx.todayWeather.minTemp.toFixed(1)}°C / 최고 ${ctx.todayWeather.maxTemp.toFixed(1)}°C, 습도 ${Math.round(ctx.todayWeather.avgHumidity)}%
${top3DescriptionLines.join('\n')}
- 금요일 AI ONE-PICK: ${ctx.fridayOnePick.label} (${ctx.fridayOnePick.sourceName}) -> ${ctx.fridayOnePick.numbers.join(', ')}
- 1위 vs AI 원픽 교집합 번호: ${hasOverlaps ? ctx.overlappingNumbers.join(', ') : '없음'}
- TOP 3 공통 출현 번호: ${hasCommonNumbers ? commonNumbers.map((c) => `${c.number}번(${c.count}회)`).join(', ') : '없음'}

[필수 JSON 응답 스키마 (코드블록 없이 순수 JSON만 출력)]
{
  "title": "오늘 날씨와 ${similarityText}% 닮은 역대 추첨일 TOP ${topMatches.length}이 궁금해지게 만드는 35자 이내 훅 ('역대 1위' 금지, 당첨번호 스포일러 금지, 해시태그 및 '| 핵또' 제외)",
  "hookNarration": "인사말 없이 0~2초 안에 시선을 사로잡는 TOP ${topMatches.length} 카운트다운 훅 나레이션 (48자 이내)",
  "hookSubtitle": "오늘 서울 날씨와 닮은 역대 추첨일 TOP ${topMatches.length} 핵심 자막 (40자 이내)",
  "rank3Narration": "${rank3 ? `3위 제 ${rank3.episode}회(유사도 ${rank3.similarityPercent.toFixed(1)}%)와 당첨번호를 빠르게 짚는 나레이션 (48자 이내)` : '생략 (빈 문자열)'}",
  "rank2Narration": "${rank2 ? `2위 제 ${rank2.episode}회(유사도 ${rank2.similarityPercent.toFixed(1)}%)와 당첨번호를 속도감 있게 짚는 나레이션 (48자 이내)` : '생략 (빈 문자열)'}",
  "rank1Narration": "1위 제 ${rank1.episode}회(유사도 ${similarityText}%)의 날씨 매칭과 실제 1등 번호 + 보너스 볼을 또박또박 공개하는 나레이션 (82자 이내)",
  "versusNarration": "1위 당첨번호 vs 금요일 AI 원픽 교집합 및 TOP 3 공통 번호를 짚고 댓글 참여를 유도하는 나레이션 (85자 이내)"
}
`.trim();

    try {
      const parsed = await this.callGeminiJson<{
        title?: string;
        hookNarration?: string;
        hookSubtitle?: string;
        rank3Narration?: string;
        rank2Narration?: string;
        rank1Narration?: string;
        versusNarration?: string;
      }>(prompt);

      if (parsed) {
        if (parsed.title) {
          fallback.title = formatCuriosityShortsTitle(
            parsed.title,
            SHORTS_SERIES_LABELS.SAT_WEATHER,
          );
        }
        const byId = new Map(fallback.scenes.map((s) => [s.id, s]));
        if (parsed.hookNarration && byId.has('sat-hook')) {
          byId.get('sat-hook')!.narration = parsed.hookNarration;
        }
        if (parsed.hookSubtitle && byId.has('sat-hook')) {
          byId.get('sat-hook')!.subtitle = parsed.hookSubtitle;
        }
        if (parsed.rank3Narration && byId.has('sat-rank3')) {
          byId.get('sat-rank3')!.narration = parsed.rank3Narration;
        }
        if (parsed.rank2Narration && byId.has('sat-rank2')) {
          byId.get('sat-rank2')!.narration = parsed.rank2Narration;
        }
        if (parsed.rank1Narration && byId.has('sat-rank1')) {
          byId.get('sat-rank1')!.narration = parsed.rank1Narration;
        }
        if (parsed.versusNarration && byId.has('sat-versus')) {
          byId.get('sat-versus')!.narration = parsed.versusNarration;
        }
      }
    } catch (err: any) {
      this.logger.warn(
        `Saturday weather shorts Gemini enhancement skipped, using structured fallback: ${err?.message || err}`,
      );
    }

    return fallback;
  }

  /**
   * 월(MON_EVENING_TREND) · 수(WED_EVENING_FACTCHECK / WED_EVENING_ANOMALY): 퇴근길 데이터 시그널 / 속설 팩트체크 / 정량 이상 감지 숏츠 대본 생성
   */
  async generateEveningDataShorts(ctx: {
    episode: number;
    variant: 'TREND' | 'FACTCHECK' | 'ANOMALY';
    trend?: {
      latestEpisode: number;
      hotTop5: Array<{ number: number; count: number }>;
      coldTop5: Array<{ number: number; droughtRounds: number }>;
      decadeSummary?: Array<{ label: string; count: number; percent: number }>;
      highlightNote: string;
    };
    factcheck?: {
      mythTitle: string;
      question: string;
      verdict: 'O' | 'X' | 'CONDITIONAL';
      verdictLabel: string;
      actualPercent: number;
      matchedCount: number;
      totalEpisodes: number;
      evidenceSummary: string;
    };
    anomaly?: {
      targetEpisode: number;
      latestEpisode: number;
      totalEpisodes: number;
      anomalyCount: number;
      baseRatePercent: number;
      latestSummary: {
        episode: number;
        numbers: number[];
        severity: 'NORMAL' | 'CAUTION' | 'EXTREME';
        isAnomaly: boolean;
        compositeZ: number;
        anomalyScore: number;
        tags: Array<{ code: string; label: string; detail: string }>;
      };
      cycleStats: {
        currentGap: number;
        averageGap: number | null;
        medianGap: number | null;
        lastAnomalyEpisode: number | null;
      };
      thisWeekProbability: {
        theoreticalAnomalyPercent: number;
        theoreticalNormalPercent: number;
        markovState: 'ANOMALY' | 'NORMAL';
        markovRatePercent: number;
        markovCiLowerPercent: number;
        markovCiUpperPercent: number;
        markovSampleLabel: string;
        currentHazardBinLabel: string;
        hazardRatePercent: number;
        hazardCiLowerPercent: number;
        hazardCiUpperPercent: number;
        hazardSampleLabel: string;
      };
      topWatchedTags: Array<{
        code: string;
        label: string;
        criteria: string;
        theoreticalRate: number;
        actualRate: number;
        currentGap: number;
        averageCycle: number | null;
        overdueRatio: number;
      }>;
      highlightSummary: string;
    };
  }): Promise<ShortsScriptGenerationResult> {
    if (ctx.variant === 'TREND' && ctx.trend) {
      const topHot = ctx.trend.hotTop5
        .slice(0, 3)
        .map((x) => `${x.number}번`)
        .join(', ');
      const topCold = ctx.trend.coldTop5[0];
      const topDecade = [...(ctx.trend.decadeSummary || [])].sort(
        (a, b) => b.percent - a.percent,
      )[0];
      const decadeNarrationFallback = topDecade
        ? `최근 5회 구간별 쏠림을 보면 ${topDecade.label} 구간이 ${topDecade.percent}%로 가장 강했습니다. ${ctx.trend.highlightNote}.`
        : `${ctx.trend.highlightNote}. 이번 주 번호 선택 전 꼭 참고해 보세요!`;
      const fallback: ShortsScriptGenerationResult = {
        title: formatCuriosityShortsTitle(
          `제 ${ctx.episode}회 대비, 지금 가장 오래 안 나온 번호는?`,
          SHORTS_SERIES_LABELS.MON_EVENING_TREND,
        ),
        description: [
          `제 ${ctx.episode}회 로또 대비 주간 번호 시그널 (최근 10회차 기준)`,
          `- HOT TOP 5: ${ctx.trend.hotTop5.map((x) => `${x.number}번(${x.count}회)`).join(', ')}`,
          `- 최장기 미출현 COLD TOP 5: ${ctx.trend.coldTop5.map((x) => `${x.number}번(${x.droughtRounds}회 연속)`).join(', ')}`,
          `- 핵심 요약: ${ctx.trend.highlightNote}`,
          '',
          '전체 회차 통계와 무료 AI 추천번호는 핵또에서 확인하세요: https://hactto.com',
          '',
          SHORTS_LEGAL_DISCLAIMER,
          '',
          `#로또${ctx.episode}회 #로또통계 #장기미출현번호 #핵또 #hactto #Shorts`,
        ].join('\n'),
        tags: [
          `로또${ctx.episode}회`,
          '로또통계',
          '장기미출현번호',
          '핵또',
          'hactto',
          'Shorts',
        ],
        scenes: [
          {
            id: 'ev-trend-hook',
            type: 'INTRO',
            narration: `${topCold?.droughtRounds ?? 0}주째 전멸한 이 번호, 아직도 모르고 찍으세요?`,
            subtitle: `${topCold?.droughtRounds ?? 0}주 연속 미출현! ${ctx.episode}회 시그널`,
            minDurationMs: 1500,
            visualData: { phase: 'TREND_HOOK' },
          },
          {
            id: 'ev-trend-hot',
            type: 'BODY',
            narration: `먼저 최근 10회차 최다 출현 열번호는 ${topHot} 순으로 강세를 보이고 있습니다.`,
            subtitle: `최근 10회 HOT TOP 5: ${ctx.trend.hotTop5.map((x) => `${x.number}`).join(' · ')}`,
            minDurationMs: 1800,
            visualData: { phase: 'TREND_HOT' },
          },
          {
            id: 'ev-trend-cold',
            type: 'BODY',
            narration: `반면 최장기 미출현 1위는 ${topCold?.number ?? ''}번으로 무려 ${topCold?.droughtRounds ?? 0}회 연속 나오지 않고 있습니다!`,
            subtitle: `최장 미출현 ${topCold?.number ?? '-'}번 (${topCold?.droughtRounds ?? 0}회 연속 미출현)`,
            minDurationMs: 2000,
            visualData: { phase: 'TREND_COLD' },
          },
          {
            id: 'ev-trend-decade',
            type: 'BODY',
            narration: decadeNarrationFallback,
            subtitle: topDecade
              ? `구간별 쏠림 1위: ${topDecade.label} (${topDecade.percent}%)`
              : ctx.trend.highlightNote,
            minDurationMs: 1800,
            visualData: { phase: 'TREND_DECADE' },
          },
          {
            id: 'scene-outro',
            type: 'OUTRO',
            narration: HACTTO_OUTRO_NARRATION,
            subtitle: HACTTO_OUTRO_SUBTITLE,
            minDurationMs: 2000,
            visualData: {
              phase: 'OUTRO',
              domain: 'hactto.com',
              showSubscribeCta: true,
            },
          },
        ],
      };

      const prompt = `
당신은 핵또(Hactto) 공식 AI 로또 분석 크리에이터입니다.
제 ${ctx.episode}회 월요일 18시 주간 번호 시그널(HOT/COLD/구간별 쏠림) 숏츠 대본을 JSON으로 작성해 주세요.
${SHORTS_RETENTION_HOOK_RULES}
[실데이터]
- HOT TOP 5: ${ctx.trend.hotTop5.map((x) => `${x.number}번(${x.count}회)`).join(', ')}
- COLD TOP 5: ${ctx.trend.coldTop5.map((x) => `${x.number}번(${x.droughtRounds}회 연속 미출현)`).join(', ')}
- 구간별 쏠림: ${(ctx.trend.decadeSummary || []).map((x) => `${x.label}(${x.percent}%)`).join(', ') || '집계 중'}
- 요약: ${ctx.trend.highlightNote}
[JSON 스키마 (순수 JSON만)]
{"title":"35자 이내 반전·손실회피 호기심 훅","hookNarration":"28자 이내 0.0초 충격 수치/질문 훅","hotNarration":"55자 이내","coldNarration":"55자 이내","decadeNarration":"65자 이내 (마지막에 1초 답변형 댓글 질문 + 0초 훅과 이어지는 루프 문장 포함)"}
`.trim();
      try {
        const parsed = await this.callGeminiJson<{
          title?: string;
          hookNarration?: string;
          hotNarration?: string;
          coldNarration?: string;
          decadeNarration?: string;
        }>(prompt);
        if (parsed?.title) {
          fallback.title = formatCuriosityShortsTitle(
            sanitizeShortsRetentionCopy(parsed.title),
            SHORTS_SERIES_LABELS.MON_EVENING_TREND,
          );
        }
        if (parsed?.hookNarration)
          fallback.scenes[0].narration = sanitizeShortsRetentionCopy(
            parsed.hookNarration,
          );
        if (parsed?.hotNarration)
          fallback.scenes[1].narration = sanitizeShortsRetentionCopy(
            parsed.hotNarration,
          );
        if (parsed?.coldNarration)
          fallback.scenes[2].narration = sanitizeShortsRetentionCopy(
            parsed.coldNarration,
          );
        if (parsed?.decadeNarration)
          fallback.scenes[3].narration = sanitizeShortsRetentionCopy(
            parsed.decadeNarration,
          );
        if (parsed?.decadeNarration)
          fallback.scenes[3].narration = parsed.decadeNarration;
      } catch (err: any) {
        this.logger.warn(
          `MON_EVENING_TREND Gemini skipped: ${err?.message || err}`,
        );
      }
      return fallback;
    }

    if (ctx.variant === 'ANOMALY' && ctx.anomaly) {
      const an = ctx.anomaly;
      const prob = an.thisWeekProbability;
      const topTag = an.topWatchedTags[0];
      const latestSeverityKo =
        an.latestSummary.severity === 'EXTREME'
          ? '극단 이상'
          : an.latestSummary.severity === 'CAUTION'
            ? '주의 구간'
            : '정상 구간';
      const latestTagLabels =
        an.latestSummary.tags
          .map((t) => `${t.label}(${t.detail})`)
          .join(', ') || '특이 태그 없음';

      const fallback: ShortsScriptGenerationResult = {
        title: formatCuriosityShortsTitle(
          `제 ${an.targetEpisode}회 이상 상태 발생 확률 ${prob.theoreticalAnomalyPercent}%, 지금 경과 ${an.cycleStats.currentGap}주째!`,
          SHORTS_SERIES_LABELS.WED_EVENING_ANOMALY,
        ),
        description: [
          `제 ${an.targetEpisode}회 대비 로또 정량 이상 감지 리포트 (역대 ${an.totalEpisodes}회차 전수 분석)`,
          `- 직전 ${an.latestSummary.episode}회 이상 점수: ${an.latestSummary.anomalyScore}점 / Z-Score ${an.latestSummary.compositeZ} (${latestSeverityKo})`,
          `- 마지막 이상 회차 이후 경과: ${an.cycleStats.currentGap}회 (역대 평균 주기 ${an.cycleStats.averageGap ?? '-'}회)`,
          `- 독립시행 기준 이상 발생률: ${prob.theoreticalAnomalyPercent}% (정상 구간 확률 ${prob.theoreticalNormalPercent}%)`,
          `- 현재 구간(${prob.currentHazardBinLabel}) 역대 관측률: ${prob.hazardRatePercent}% (95% CI ${prob.hazardCiLowerPercent}~${prob.hazardCiUpperPercent}%, 표본 ${prob.hazardSampleLabel})`,
          `- 마코프 전이(${prob.markovState === 'ANOMALY' ? '이상→이상' : '정상→이상'}) 관측률: ${prob.markovRatePercent}% (${prob.markovSampleLabel})`,
          '',
          '실시간 이상 감지 대시보드와 무료 AI 분석은 핵또에서 확인하세요: https://hactto.com/anomaly',
          '',
          SHORTS_LEGAL_DISCLAIMER,
          '',
          `#로또${an.targetEpisode}회 #로또이상감지 #로또통계 #핵또 #hactto #Shorts`,
        ].join('\n'),
        tags: [
          `로또${an.targetEpisode}회`,
          '로또이상감지',
          '로또통계',
          '로또확률',
          '핵또',
          'hactto',
          'Shorts',
        ],
        scenes: [
          {
            id: 'ev-anom-hook',
            type: 'INTRO',
            narration: `이상 회차 안 나온 지 ${an.cycleStats.currentGap}주째! 이번 주 이상 발생 확률은 몇 퍼센트일까요?`,
            subtitle: `이상 경과 ${an.cycleStats.currentGap}주 · 금주 이상 확률 ${prob.theoreticalAnomalyPercent}%`,
            minDurationMs: 1500,
            visualData: { phase: 'ANOMALY_HOOK' },
          },
          {
            id: 'ev-anom-latest',
            type: 'BODY',
            narration: `직전 ${an.latestSummary.episode}회는 이상 점수 ${an.latestSummary.anomalyScore}점, Z스코어 ${an.latestSummary.compositeZ}로 ${latestSeverityKo}이었습니다.`,
            subtitle: `${an.latestSummary.episode}회 이상 점수 ${an.latestSummary.anomalyScore}점 · Z=${an.latestSummary.compositeZ}`,
            minDurationMs: 1800,
            visualData: { phase: 'ANOMALY_LATEST' },
          },
          {
            id: 'ev-anom-prob',
            type: 'BODY',
            narration: `독립시행 기준 금주 이상 확률은 ${prob.theoreticalAnomalyPercent}%, 현재 ${prob.currentHazardBinLabel} 경과 구간 관측률은 ${prob.hazardRatePercent}%입니다.`,
            subtitle: `이론 ${prob.theoreticalAnomalyPercent}% vs 현재 구간 관측 ${prob.hazardRatePercent}%`,
            minDurationMs: 2000,
            visualData: { phase: 'ANOMALY_PROBABILITY' },
          },
          {
            id: 'ev-anom-watch',
            type: 'BODY',
            narration: `${topTag ? `${topTag.label} 패턴은 ${topTag.currentGap}주째 침묵 중입니다. ` : ''}이번 주 이상 패턴 터질까요? 댓글로 O, X 남겨주세요!`,
            subtitle: `금주 이상 상태 터질까? 댓글로 O / X 투표!`,
            minDurationMs: 1800,
            visualData: { phase: 'ANOMALY_WATCH' },
          },
          {
            id: 'scene-outro',
            type: 'OUTRO',
            narration: HACTTO_OUTRO_NARRATION,
            subtitle: HACTTO_OUTRO_SUBTITLE,
            minDurationMs: 2000,
            visualData: {
              phase: 'OUTRO',
              domain: 'hactto.com',
              showSubscribeCta: true,
            },
          },
        ],
      };

      const prompt = `
당신은 핵또(Hactto) 공식 AI 퀀트 로또 데이터 분석가입니다.
제 ${an.targetEpisode}회 수요일 18시 '정량 이상 감지 리포트' 숏츠 대본을 JSON으로 작성해 주세요.
${SHORTS_RETENTION_HOOK_RULES}
[실데이터 — 절대 왜곡·과장 금지]
- 대상 회차: 제 ${an.targetEpisode}회 (역대 ${an.totalEpisodes}회차 기준, 이상 회차 ${an.anomalyCount}회)
- 직전 ${an.latestSummary.episode}회: 이상 점수 ${an.latestSummary.anomalyScore}점 / Z-Score ${an.latestSummary.compositeZ} / 등급 ${latestSeverityKo} / 태그: ${latestTagLabels}
- 마지막 이상 회차 이후 경과: ${an.cycleStats.currentGap}회 (평균 주기 ${an.cycleStats.averageGap ?? '-'}회)
- 독립시행 기준 금주 이상 발생률: ${prob.theoreticalAnomalyPercent}% (정상 구간 확률 ${prob.theoreticalNormalPercent}%)
- 현재 경과 구간(${prob.currentHazardBinLabel}) 역대 관측률(Hazard): ${prob.hazardRatePercent}% (표본 ${prob.hazardSampleLabel})
- 마코프 전이(${prob.markovState === 'ANOMALY' ? '이상→이상' : '정상→이상'}) 관측률: ${prob.markovRatePercent}% (표본 ${prob.markovSampleLabel})
- 최장 미발생 이상 태그 TOP 3: ${an.topWatchedTags.map((t) => `${t.label}(${t.currentGap}주 경과/평균 ${t.averageCycle ?? '-'}주)`).join(', ')}
[JSON 스키마 (순수 JSON만)]
{
  "title": "35자 이내 충격 수치 + 반전/경고 호기심 제목 (당첨 보장 표현 금지)",
  "hookNarration": "28자 이내 0.0초 즉발 충격 수치·질문 훅",
  "latestNarration": "55자 이내 직전 회차 Z-Score·이상 점수 진단",
  "probabilityNarration": "65자 이내 독립시행 기준 확률 vs 현재 경과 구간 관측률(Hazard/Markov) 비교",
  "watchNarration": "65자 이내 주목 이상 태그 1줄 + 1초 답변형 댓글 유도 질문(O/X 등) + 0초 훅과 자연스럽게 이어지는 루프 마무리"
}
`.trim();

      try {
        const parsed = await this.callGeminiJson<{
          title?: string;
          hookNarration?: string;
          latestNarration?: string;
          probabilityNarration?: string;
          watchNarration?: string;
        }>(prompt);
        if (parsed?.title) {
          fallback.title = formatCuriosityShortsTitle(
            sanitizeShortsRetentionCopy(parsed.title),
            SHORTS_SERIES_LABELS.WED_EVENING_ANOMALY,
          );
        }
        if (parsed?.hookNarration) {
          fallback.scenes[0].narration = sanitizeShortsRetentionCopy(
            parsed.hookNarration,
          );
        }
        if (parsed?.latestNarration) {
          fallback.scenes[1].narration = sanitizeShortsRetentionCopy(
            parsed.latestNarration,
          );
        }
        if (parsed?.probabilityNarration) {
          fallback.scenes[2].narration = sanitizeShortsRetentionCopy(
            parsed.probabilityNarration,
          );
        }
        if (parsed?.watchNarration) {
          fallback.scenes[3].narration = sanitizeShortsRetentionCopy(
            parsed.watchNarration,
          );
        }
      } catch (err: any) {
        this.logger.warn(
          `WED_EVENING_ANOMALY Gemini skipped: ${err?.message || err}`,
        );
      }
      return fallback;
    }

    const fc = ctx.factcheck!;
    const fallback: ShortsScriptGenerationResult = {
      title: formatCuriosityShortsTitle(
        fc.mythTitle,
        SHORTS_SERIES_LABELS.WED_EVENING_FACTCHECK,
      ),
      description: [
        `로또 속설 O/X 팩트체크: ${fc.mythTitle}`,
        `- 실제 DB 검증 결과: ${fc.verdictLabel} (${fc.evidenceSummary})`,
        '',
        '역대 전체 로또 통계 분석은 핵또에서 무료로 확인하세요: https://hactto.com',
        '',
        SHORTS_LEGAL_DISCLAIMER,
        '',
        `#로또속설 #로또팩트체크 #로또통계 #핵또 #hactto #Shorts`,
      ].join('\n'),
      tags: [
        '로또속설',
        '로또팩트체크',
        '로또통계',
        '핵또',
        'hactto',
        'Shorts',
      ],
      scenes: [
        {
          id: 'ev-fc-question',
          type: 'INTRO',
          narration: `${fc.question} 역대 전체 추첨 데이터로 지금 바로 팩트체크해 봤습니다!`,
          subtitle: fc.mythTitle,
          minDurationMs: 1800,
          visualData: { phase: 'FACTCHECK_QUESTION' },
        },
        {
          id: 'ev-fc-verdict',
          type: 'BODY',
          narration: `정답은 ${fc.verdictLabel}! ${fc.evidenceSummary}로 확인됐습니다.`,
          subtitle: `${fc.verdictLabel} · 실제 비율 ${fc.actualPercent}%`,
          minDurationMs: 2000,
          visualData: { phase: 'FACTCHECK_VERDICT' },
        },
        {
          id: 'ev-fc-takeaway',
          type: 'BODY',
          narration: `감이나 소문 대신 실제 누적 통계로 번호를 점검해 보세요! 내 번호 무료 정밀 분석은 핵또에서 바로 확인할 수 있습니다.`,
          subtitle: `감 대신 실데이터로! hactto.com 무료 분석`,
          minDurationMs: 1600,
          visualData: { phase: 'FACTCHECK_TAKEAWAY' },
        },
        {
          id: 'scene-outro',
          type: 'OUTRO',
          narration: HACTTO_OUTRO_NARRATION,
          subtitle: HACTTO_OUTRO_SUBTITLE,
          minDurationMs: 2000,
          visualData: {
            phase: 'OUTRO',
            domain: 'hactto.com',
            showSubscribeCta: true,
          },
        },
      ],
    };

    const prompt = `
당신은 핵또(Hactto) 공식 AI 로또 팩트체커입니다.
수요일 18시 로또 속설 O/X 팩트체크 숏츠 대본을 JSON으로 작성해 주세요. 제목에 정답(O/X, %)을 스포일러하지 마세요.
${SHORTS_RETENTION_HOOK_RULES}
[실데이터]
- 속설: ${fc.mythTitle}
- 판정: ${fc.verdictLabel} (${fc.evidenceSummary})
[JSON 스키마 (순수 JSON만)]
{"title":"스포일러 없는 35자 이내 의문형 훅","verdictNarration":"85자 이내 판정 및 수치 설명"}
`.trim();
    try {
      const parsed = await this.callGeminiJson<{
        title?: string;
        verdictNarration?: string;
      }>(prompt);
      if (parsed?.title) {
        fallback.title = formatCuriosityShortsTitle(
          parsed.title,
          SHORTS_SERIES_LABELS.WED_EVENING_FACTCHECK,
        );
      }
      if (parsed?.verdictNarration) {
        fallback.scenes[1].narration = parsed.verdictNarration;
      }
    } catch (err: any) {
      this.logger.warn(
        `WED_EVENING_FACTCHECK Gemini skipped: ${err?.message || err}`,
      );
    }
    return fallback;
  }

  /**
   * 화(TUE_EVENING_BACKTEST) · 목(THU_EVENING_SIGNAL): 극한 조합 역대 백테스트 / AI 알고리즘 MVP 예고 숏츠 대본 생성
   */
  async generateEveningSimSignalShorts(ctx: {
    episode: number;
    variant: 'BACKTEST' | 'AI_SIGNAL';
    backtest?: {
      title: string;
      hookQuestion: string;
      numbers: number[];
      totalEpisodesTested: number;
      win1: number;
      win2: number;
      win3: number;
      win4: number;
      win5: number;
      totalWins: number;
      bestRankLabel: string;
      winRatePercent: number;
      summaryLine: string;
    };
    aiSignal?: {
      prevEpisode: number;
      targetEpisode: number;
      mvpAlgorithmName: string;
      mvpTier: 'PREMIUM' | 'STANDARD';
      mvpNumbers: number[];
      matchedNumbers: number[];
      bonusMatched: boolean;
      matchCount: number;
      nextPatternTeaser: string;
    };
  }): Promise<ShortsScriptGenerationResult> {
    if (ctx.variant === 'BACKTEST' && ctx.backtest) {
      const bt = ctx.backtest;
      const fallback: ShortsScriptGenerationResult = {
        title: formatCuriosityShortsTitle(
          bt.hookQuestion,
          SHORTS_SERIES_LABELS.TUE_EVENING_BACKTEST,
        ),
        description: [
          `역대 전 회차 백테스트: ${bt.title}`,
          `- 실험 조합: [${bt.numbers.join(', ')}]`,
          `- ${bt.summaryLine}`,
          `- 세부 내역: 1등 ${bt.win1}회 | 2등 ${bt.win2}회 | 3등 ${bt.win3}회 | 4등 ${bt.win4}회 | 5등 ${bt.win5}회`,
          '',
          '내 번호도 역대 전 회차에 무료로 대입해 보세요: https://hactto.com',
          '',
          SHORTS_LEGAL_DISCLAIMER,
          '',
          '#로또백테스트 #로또시뮬레이션 #로또분석 #핵또 #hactto #Shorts',
        ].join('\n'),
        tags: [
          '로또백테스트',
          '로또시뮬레이션',
          '로또분석',
          '핵또',
          'hactto',
          'Shorts',
        ],
        scenes: [
          {
            id: 'ev-bt-hook',
            type: 'INTRO',
            narration: `${bt.hookQuestion} 역대 ${bt.totalEpisodesTested}회 전체 당첨번호에 직접 대입해 봤습니다!`,
            subtitle: bt.title,
            minDurationMs: 1800,
            visualData: { phase: 'BACKTEST_HOOK' },
          },
          {
            id: 'ev-bt-result',
            type: 'BODY',
            narration: `결과는 총 ${bt.totalWins}회 당첨! 최고 등수는 ${bt.bestRankLabel}, 전체 당첨률은 ${bt.winRatePercent}%로 집계됐습니다.`,
            subtitle: `총 ${bt.totalWins}회 당첨 · 최고 ${bt.bestRankLabel} (${bt.winRatePercent}%)`,
            minDurationMs: 2000,
            visualData: { phase: 'BACKTEST_RESULT' },
          },
          {
            id: 'ev-bt-cta',
            type: 'BODY',
            narration: `여러분의 행운 번호는 역대 몇 번이나 당첨됐을까요? 핵또에서 무료로 바로 확인해 보세요!`,
            subtitle: `내 번호 역대 당첨 횟수 무료 조회 · hactto.com`,
            minDurationMs: 1600,
            visualData: { phase: 'BACKTEST_CTA' },
          },
          {
            id: 'scene-outro',
            type: 'OUTRO',
            narration: HACTTO_OUTRO_NARRATION,
            subtitle: HACTTO_OUTRO_SUBTITLE,
            minDurationMs: 2000,
            visualData: {
              phase: 'OUTRO',
              domain: 'hactto.com',
              showSubscribeCta: true,
            },
          },
        ],
      };
      return fallback;
    }

    const sig = ctx.aiSignal!;
    const fallback: ShortsScriptGenerationResult = {
      title: formatCuriosityShortsTitle(
        `제 ${sig.prevEpisode}회 최고 적중 AI 알고리즘은? 내일 아침 7시 예고!`,
        SHORTS_SERIES_LABELS.THU_EVENING_SIGNAL,
      ),
      description: [
        `제 ${sig.prevEpisode}회 AI 알고리즘 MVP: ${sig.mvpAlgorithmName} (${sig.matchCount}개 적중${sig.bonusMatched ? '+보너스' : ''})`,
        `- 예측 번호: [${sig.mvpNumbers.join(', ')}]`,
        `- ${sig.nextPatternTeaser}`,
        '',
        `내일 금요일 아침 7시, 제 ${sig.targetEpisode}회 AI 5게임 추천번호(PREMIUM 포함)가 공개됩니다!`,
        'https://hactto.com',
        '',
        SHORTS_LEGAL_DISCLAIMER,
        '',
        `#로또${sig.targetEpisode}회 #로또AI #알고리즘추천 #핵또 #hactto #Shorts`,
      ].join('\n'),
      tags: [
        `로또${sig.targetEpisode}회`,
        '로또AI',
        '알고리즘추천',
        '핵또',
        'hactto',
        'Shorts',
      ],
      scenes: [
        {
          id: 'ev-sig-mvp',
          type: 'INTRO',
          narration: `직전 제 ${sig.prevEpisode}회 로또에서 가장 날카로웠던 AI 알고리즘은 바로 ${sig.mvpAlgorithmName}입니다!`,
          subtitle: `제 ${sig.prevEpisode}회 AI MVP: ${sig.mvpAlgorithmName}`,
          minDurationMs: 1800,
          visualData: { phase: 'SIGNAL_MVP' },
        },
        {
          id: 'ev-sig-pattern',
          type: 'BODY',
          narration: `${sig.matchedNumbers.length > 0 ? `${sig.matchedNumbers.join(', ')}번 적중 흐름을 포착했습니다. ` : ''}${sig.nextPatternTeaser}`,
          subtitle: `제 ${sig.targetEpisode}회 핵심 시그널 & 금요일 예고`,
          minDurationMs: 2000,
          visualData: { phase: 'SIGNAL_TEASER' },
        },
        {
          id: 'ev-sig-fri',
          type: 'BODY',
          narration: `내일 아침 7시에는 AI 5게임 추천번호가, 저녁 6시에는 게임 E 프리미엄 심층 분석이 공개됩니다. 구독과 알림 설정해 두세요!`,
          subtitle: `내일 07:00 AI 5게임 · 18:00 게임 E PREMIUM 분석`,
          minDurationMs: 1800,
          visualData: { phase: 'SIGNAL_FRIDAY_PREVIEW' },
        },
        {
          id: 'scene-outro',
          type: 'OUTRO',
          narration: HACTTO_OUTRO_NARRATION,
          subtitle: HACTTO_OUTRO_SUBTITLE,
          minDurationMs: 2000,
          visualData: {
            phase: 'OUTRO',
            domain: 'hactto.com',
            showSubscribeCta: true,
          },
        },
      ],
    };
    return fallback;
  }

  /**
   * 금요일 18:00 (FRI_PREMIUM_ANALYSIS): 게임 E PREMIUM 심층 분석 숏츠 대본 생성 (07:00 영상 링크 연동)
   */
  async generateFridayPremiumShorts(ctx: {
    episode: number;
    morningShortsUrl: string | null;
    gameLabel: string;
    algorithmName: string;
    numbers: number[];
    stats: {
      sum: number;
      oddCount: number;
      evenCount: number;
      acValue: number;
    };
    geometry: {
      shapeType: string;
      shapeSummary: string;
      patternScore: number;
      coverageRatio: number;
    };
    cooccurrence: {
      connectivityScore: number;
      graphDensity: number;
    };
    historicalSim: {
      totalEpisodesTested: number;
      totalWins: number;
      bestRankLabel: string;
    };
  }): Promise<ShortsScriptGenerationResult> {
    const morningBlock = ctx.morningShortsUrl
      ? `📌 오늘 아침 7시 공개된 5게임 전체 추천번호 보기:\n${ctx.morningShortsUrl}\n\n`
      : '';

    const fallback: ShortsScriptGenerationResult = {
      title: formatCuriosityShortsTitle(
        `아침 7시 공개된 게임 E, PREMIUM으로 해부해 봤더니?`,
        SHORTS_SERIES_LABELS.FRI_PREMIUM_ANALYSIS,
      ),
      description: [
        `${morningBlock}제 ${ctx.episode}회 금요일 07시 추천번호 [${ctx.gameLabel} · ${ctx.algorithmName}] PREMIUM 심층 분석!`,
        `- 분석 조합: [${ctx.numbers.join(', ')}]`,
        `- 7×7 용지 기하학: ${ctx.geometry.shapeType} (패턴 점수 ${ctx.geometry.patternScore}점 · 분산도 ${ctx.geometry.coverageRatio}%)`,
        `- 핵심 통계: 총합 ${ctx.stats.sum} · 홀짝 ${ctx.stats.oddCount}:${ctx.stats.evenCount} · AC값 ${ctx.stats.acValue}`,
        `- 동반출현 연결도: ${ctx.cooccurrence.connectivityScore}점 (그래프 밀도 ${ctx.cooccurrence.graphDensity}%)`,
        `- 역대 ${ctx.historicalSim.totalEpisodesTested}회 시뮬레이션: 총 ${ctx.historicalSim.totalWins}회 당첨 (최고 ${ctx.historicalSim.bestRankLabel})`,
        '',
        '나머지 4게임(A~D)은 오늘 아침 7시 영상에서 확인하세요!',
        '내 번호 PREMIUM 용지 분석 체험하기: https://hactto.com',
        '',
        SHORTS_LEGAL_DISCLAIMER,
        '',
        `#로또${ctx.episode}회 #로또프리미엄분석 #로또추천번호 #핵또 #hactto #Shorts`,
      ].join('\n'),
      tags: [
        `로또${ctx.episode}회`,
        '로또프리미엄분석',
        '로또추천번호',
        '핵또',
        'hactto',
        'Shorts',
      ],
      scenes: [
        {
          id: 'fri-prem-hook',
          type: 'INTRO',
          narration: `오늘 아침 7시 공개된 제 ${ctx.episode}회 AI 원픽 ${ctx.gameLabel}! 지금 핵또 프리미엄 엔진으로 낱낱이 해부합니다.`,
          subtitle: `아침 7시 AI ONE-PICK ${ctx.gameLabel} PREMIUM 해부`,
          minDurationMs: 1800,
          visualData: { phase: 'PREMIUM_HOOK' },
        },
        {
          id: 'fri-prem-geo',
          type: 'BODY',
          narration: `7바이7 로또 용지에 마킹해 보면 ${ctx.geometry.shapeType} 패턴으로, 기하학 점수는 ${ctx.geometry.patternScore}점, 용지 분산도는 ${ctx.geometry.coverageRatio}%입니다.`,
          subtitle: `7×7 용지 기하학: ${ctx.geometry.shapeType} (${ctx.geometry.patternScore}점)`,
          minDurationMs: 2200,
          visualData: { phase: 'PREMIUM_GEOMETRY' },
        },
        {
          id: 'fri-prem-stats',
          type: 'BODY',
          narration: `총합 ${ctx.stats.sum}, 홀짝 ${ctx.stats.oddCount}대 ${ctx.stats.evenCount}, AC값 ${ctx.stats.acValue}에 동반 출현 연결도는 ${ctx.cooccurrence.connectivityScore}점을 기록했습니다.`,
          subtitle: `총합 ${ctx.stats.sum} · 홀짝 ${ctx.stats.oddCount}:${ctx.stats.evenCount} · 연결도 ${ctx.cooccurrence.connectivityScore}점`,
          minDurationMs: 2000,
          visualData: { phase: 'PREMIUM_STATS' },
        },
        {
          id: 'fri-prem-sim',
          type: 'BODY',
          narration: `역대 ${ctx.historicalSim.totalEpisodesTested}회 대입 결과 총 ${ctx.historicalSim.totalWins}회 당첨 이력! 나머지 게임 A부터 D는 오늘 아침 7시 영상에서 확인하세요.`,
          subtitle: `역대 ${ctx.historicalSim.totalWins}회 당첨 · A~D는 아침 7시 영상 참고!`,
          minDurationMs: 2000,
          visualData: { phase: 'PREMIUM_SIM_CTA' },
        },
        {
          id: 'scene-outro',
          type: 'OUTRO',
          narration: HACTTO_OUTRO_NARRATION,
          subtitle: HACTTO_OUTRO_SUBTITLE,
          minDurationMs: 2000,
          visualData: {
            phase: 'OUTRO',
            domain: 'hactto.com',
            showSubscribeCta: true,
          },
        },
      ],
    };

    const prompt = `
당신은 핵또(Hactto) 공식 AI PREMIUM 분석 크리에이터입니다.
금요일 저녁 6시 '아침 7시 추천번호 게임 E PREMIUM 심층 분석' 숏츠의 훅 제목과 기하학/통계 나레이션을 JSON으로 다듬어 주세요.
${SHORTS_RETENTION_HOOK_RULES}
[실데이터]
- 제 ${ctx.episode}회 ${ctx.gameLabel} (${ctx.algorithmName}): [${ctx.numbers.join(', ')}]
- 기하학: ${ctx.geometry.shapeType}, ${ctx.geometry.patternScore}점, 분산도 ${ctx.geometry.coverageRatio}%
- 통계: 총합 ${ctx.stats.sum}, 홀짝 ${ctx.stats.oddCount}:${ctx.stats.evenCount}, AC ${ctx.stats.acValue}, 동반출현 ${ctx.cooccurrence.connectivityScore}점
- 역대 시뮬레이션: ${ctx.historicalSim.totalEpisodesTested}회 중 ${ctx.historicalSim.totalWins}회 당첨 (최고 ${ctx.historicalSim.bestRankLabel})
[JSON 스키마 (순수 JSON만)]
{"title":"35자 이내 호기심 훅","geoNarration":"85자 이내","statsNarration":"85자 이내"}
`.trim();
    try {
      const parsed = await this.callGeminiJson<{
        title?: string;
        geoNarration?: string;
        statsNarration?: string;
      }>(prompt);
      if (parsed?.title) {
        fallback.title = formatCuriosityShortsTitle(
          parsed.title,
          SHORTS_SERIES_LABELS.FRI_PREMIUM_ANALYSIS,
        );
      }
      if (parsed?.geoNarration)
        fallback.scenes[1].narration = parsed.geoNarration;
      if (parsed?.statsNarration)
        fallback.scenes[2].narration = parsed.statsNarration;
    } catch (err: any) {
      this.logger.warn(
        `FRI_PREMIUM_ANALYSIS Gemini skipped: ${err?.message || err}`,
      );
    }

    return fallback;
  }

  /**
   * 토요일 22:00 — 실제 사이트 이용자 생성 번호 당첨 리스트 / 아차상 리포트 숏츠 대본 생성
   */
  async generateSaturdayUserWinnersShorts(ctx: {
    episode: number;
    mode: 'WINNERS' | 'NEAR_MISS';
    winningNumbers: number[];
    bonusNumber: number;
    totalGeneratedGames: number;
    totalWinners: number;
    bestRank: 1 | 2 | 3 | 4 | 5 | null;
    rankCounts: {
      rank1: number;
      rank2: number;
      rank3: number;
      rank4: number;
      rank5: number;
    };
    nearMissCount: number;
    drawProfile: {
      sum: number;
      oddCount: number;
      evenCount: number;
      consecutivePairs: number;
      carryOverCount: number;
      missingDecades: string[];
    };
    featuredEntries: Array<{
      displayName: string;
      createdAtLabel: string;
      rank: 1 | 2 | 3 | 4 | 5 | null;
      rankLabel: string;
      matchedCount: number;
      shortLabel: string;
      numbers: number[];
    }>;
  }): Promise<ShortsScriptGenerationResult> {
    const isWinners = ctx.mode === 'WINNERS';
    const winStr = ctx.winningNumbers.join(', ');
    const missingText =
      ctx.drawProfile.missingDecades.length > 0
        ? `${ctx.drawProfile.missingDecades.join(', ')} 전멸`
        : '전 구간 고른 분포';

    const topEntry = ctx.featuredEntries[0];
    const fallbackTitle = isWinners
      ? formatCuriosityShortsTitle(
          `제 ${ctx.episode}회 핵또 이용자 중 ${ctx.bestRank}등 포함 총 ${ctx.totalWinners}건 당첨!`,
          SHORTS_SERIES_LABELS.SAT_USER_WINNERS,
        )
      : formatCuriosityShortsTitle(
          `제 ${ctx.episode}회 핵또 이용자 결과 집계! 아차상 ${ctx.nearMissCount}건과 회차 패턴`,
          SHORTS_SERIES_LABELS.SAT_USER_WINNERS,
        );

    const hookNarration = isWinners
      ? `방금 추첨된 제 ${ctx.episode}회 로또! 핵또 이용자 조합 ${ctx.totalGeneratedGames}게임 중 ${ctx.totalWinners}건이 당첨됐습니다.`
      : `방금 추첨된 제 ${ctx.episode}회 로또! 이번 주 핵또 이용자 ${ctx.totalGeneratedGames}게임 집계와 회차 패턴을 공개합니다.`;

    const boardNarration = isWinners
      ? `1등 번호 ${winStr}번, 보너스 ${ctx.bonusNumber}번 기준, 최고 ${ctx.bestRank}등을 포함해 총 ${ctx.totalWinners}건의 당첨 조합이 나왔습니다.`
      : `이번 회차는 총합 ${ctx.drawProfile.sum}, 홀짝 ${ctx.drawProfile.oddCount}대 ${ctx.drawProfile.evenCount}, ${missingText} 흐름 속에 2개 적중 아차상이 ${ctx.nearMissCount}건 기록됐습니다.`;

    const listNarration = isWinners
      ? topEntry
        ? `최고 성적은 ${topEntry.shortLabel}으로 생성된 ${topEntry.rankLabel} 조합! 화면에서 마스킹 닉네임과 생성 시각을 확인해 보세요.`
        : `화면에서 이번 주 당첨 조합과 생성 시각을 바로 확인해 보세요.`
      : ctx.featuredEntries.length > 0
        ? `한 끗 차이로 빗나간 아차상 대표 조합들을 화면에서 확인해 보세요. 다음 주에는 당첨 리스트에 도전해 보세요.`
        : `이번 회차 구간 분포와 이월수 ${ctx.drawProfile.carryOverCount}개 흐름을 참고해 다음 주 번호를 준비해 보세요.`;

    const fallback: ShortsScriptGenerationResult = {
      title: fallbackTitle,
      description: [
        `제 ${ctx.episode}회 토요일 추첨 직후! 핵또(Hactto) 실제 이용자 생성 번호 집계 리포트`,
        `- 실제 1등 번호: [${winStr}] + 보너스 ${ctx.bonusNumber}`,
        `- 총 이용자 생성 게임: ${ctx.totalGeneratedGames}게임`,
        ...(isWinners
          ? [
              `- 총 당첨 건수: ${ctx.totalWinners}건 (최고 ${ctx.bestRank}등)`,
              ...ctx.featuredEntries.map(
                (e) =>
                  `  · ${e.rankLabel} | ${e.displayName} (${e.createdAtLabel}) | ${e.shortLabel} | [${e.numbers.join(', ')}]`,
              ),
            ]
          : [
              `- 1~5등 당첨: 0건 · 아차상(2개 적중): ${ctx.nearMissCount}건`,
              `- 회차 통계: 총합 ${ctx.drawProfile.sum} · 홀짝 ${ctx.drawProfile.oddCount}:${ctx.drawProfile.evenCount} · 이월 ${ctx.drawProfile.carryOverCount}개 · ${missingText}`,
            ]),
        '',
        '다음 주 당첨 리스트의 주인공에 도전하세요: https://hactto.com',
        '',
        SHORTS_LEGAL_DISCLAIMER,
        '',
        `#로또${ctx.episode}회 #로또당첨결과 #핵또 #hactto #로또번호분석 #Shorts`,
      ].join('\n'),
      tags: [
        `로또${ctx.episode}회`,
        '로또당첨결과',
        '로또당첨번호',
        '핵또',
        'hactto',
        'Shorts',
      ],
      scenes: [
        {
          id: 'sat-win-hook',
          type: 'INTRO',
          narration: hookNarration,
          subtitle: isWinners
            ? `제 ${ctx.episode}회 이용자 ${ctx.totalGeneratedGames}게임 중 ${ctx.totalWinners}건 당첨!`
            : `제 ${ctx.episode}회 이용자 ${ctx.totalGeneratedGames}게임 집계 리포트`,
          minDurationMs: 1800,
          visualData: { phase: 'WINNERS_HOOK' },
        },
        {
          id: 'sat-win-board',
          type: 'BODY',
          narration: boardNarration,
          subtitle: isWinners
            ? `최고 ${ctx.bestRank}등 · 총 ${ctx.totalWinners}건 당첨 집계`
            : `아차상 ${ctx.nearMissCount}건 · 총합 ${ctx.drawProfile.sum} · ${missingText}`,
          minDurationMs: 2200,
          visualData: { phase: 'WINNERS_SCOREBOARD' },
        },
        {
          id: 'sat-win-list',
          type: 'BODY',
          narration: listNarration,
          subtitle: isWinners
            ? `당첨 조합 TOP ${ctx.featuredEntries.length} 공개 (생성 시각 검증)`
            : ctx.featuredEntries.length > 0
              ? `2개 적중 아차상 대표 조합 공개`
              : `제 ${ctx.episode}회 구간별 출현 분포 요약`,
          minDurationMs: 2400,
          visualData: { phase: 'WINNERS_LIST' },
        },
        {
          id: 'scene-outro',
          type: 'OUTRO',
          narration: HACTTO_OUTRO_NARRATION,
          subtitle: HACTTO_OUTRO_SUBTITLE,
          minDurationMs: 2000,
          visualData: {
            phase: 'OUTRO',
            domain: 'hactto.com',
            showSubscribeCta: true,
          },
        },
      ],
    };

    const toneRule = isWinners
      ? '당첨자 축하와 실제 추첨 전 생성된 데이터라는 신뢰감을 강조하되, 마스킹 닉네임 자체를 TTS로 어색하게 읽지 말고 등수·건수 중심으로 자연스럽게 말하세요.'
      : '당첨 0건(NEAR_MISS) 상황입니다. "역대급 난이도", "최악의 회차" 같은 과장·핑계 표현은 절대 금지하고, 객관적이고 중립적인 회차 통계(총합·홀짝·전멸구간·아차상 건수) 톤을 유지하세요.';

    const prompt = `
당신은 핵또(Hactto) 공식 로또 데이터 리포터입니다.
토요일 22:00 '실제 이용자 생성 번호 당첨 리포트' 숏츠의 제목과 훅/스코어보드 나레이션을 JSON으로 다듬어 주세요.
${SHORTS_RETENTION_HOOK_RULES}
[톤 가드레일]
${toneRule}
[실데이터 — 숫자 임의 변경 절대 금지]
- 회차: 제 ${ctx.episode}회 (${isWinners ? '당첨자 발생' : '당첨 0건 / 아차상 리포트'})
- 당첨번호: [${winStr}] + 보너스 ${ctx.bonusNumber}
- 총 생성 게임: ${ctx.totalGeneratedGames}게임, 총 당첨: ${ctx.totalWinners}건, 최고 등수: ${ctx.bestRank ?? '없음'}, 아차상(2적중): ${ctx.nearMissCount}건
- 회차 프로파일: 총합 ${ctx.drawProfile.sum}, 홀짝 ${ctx.drawProfile.oddCount}:${ctx.drawProfile.evenCount}, 연속수 ${ctx.drawProfile.consecutivePairs}쌍, 이월 ${ctx.drawProfile.carryOverCount}개, ${missingText}
[JSON 스키마 (순수 JSON만)]
{"title":"35자 이내 호기심 훅","hookNarration":"70자 이내","boardNarration":"85자 이내"}
`.trim();

    try {
      const parsed = await this.callGeminiJson<{
        title?: string;
        hookNarration?: string;
        boardNarration?: string;
      }>(prompt);
      if (parsed?.title) {
        fallback.title = formatCuriosityShortsTitle(
          parsed.title,
          SHORTS_SERIES_LABELS.SAT_USER_WINNERS,
        );
      }
      if (parsed?.hookNarration) {
        fallback.scenes[0].narration = parsed.hookNarration;
      }
      if (parsed?.boardNarration) {
        fallback.scenes[1].narration = parsed.boardNarration;
      }
    } catch (err: any) {
      this.logger.warn(
        `SAT_USER_WINNERS Gemini skipped: ${err?.message || err}`,
      );
    }

    return fallback;
  }

  /**
   * 일요일 20:00 — 방금 추첨된 제 N회 1등 당첨번호 PREMIUM 역해부 (역대 1등 분포 프로파일링)
   */
  async generateSundayWinningPremiumShorts(ctx: {
    episode: number;
    numbers: number[];
    bonusNumber: number;
    profileClassification: string;
    stats: {
      sum: number;
      oddCount: number;
      evenCount: number;
      acValue: number;
    };
    geometry: {
      shapeType: string;
      shapeSummary: string;
      patternScore: number;
      coverageRatio: number;
      centroid?: { row: number; col: number };
    };
    cooccurrence: {
      connectivityScore: number;
      graphDensity: number;
    };
    historicalSim: {
      totalEpisodesTested: number;
      totalWins: number;
      bestRankLabel: string;
    };
  }): Promise<ShortsScriptGenerationResult> {
    const centroidText = ctx.geometry.centroid
      ? `무게중심 ${(ctx.geometry.centroid.row + 1).toFixed(1)}행 ${(ctx.geometry.centroid.col + 1).toFixed(1)}열`
      : '';

    const fallback: ShortsScriptGenerationResult = {
      title: formatCuriosityShortsTitle(
        `제 ${ctx.episode}회 1등 번호, PREMIUM으로 역해부하니 '${ctx.profileClassification}'?`,
        SHORTS_SERIES_LABELS.SUN_WINNING_PREMIUM,
      ),
      description: [
        `제 ${ctx.episode}회 실제 1등 당첨번호 [${ctx.numbers.join(', ')}] + 보너스 ${ctx.bonusNumber} 핵또 PREMIUM 역해부!`,
        `- 역대 1등 분포 프로파일: ${ctx.profileClassification}`,
        `- 7×7 용지 기하학: ${ctx.geometry.shapeType} (패턴 지표 ${ctx.geometry.patternScore} · 분산도 ${ctx.geometry.coverageRatio}%${centroidText ? ` · ${centroidText}` : ''})`,
        `- 핵심 통계: 총합 ${ctx.stats.sum} · 홀짝 ${ctx.stats.oddCount}:${ctx.stats.evenCount} · AC값 ${ctx.stats.acValue}`,
        `- 동반출현 연결도: ${ctx.cooccurrence.connectivityScore}점 (그래프 밀도 ${ctx.cooccurrence.graphDensity}%)`,
        `- 직전 ${ctx.historicalSim.totalEpisodesTested}회 대조: 과거 유사 당첨 ${ctx.historicalSim.totalWins}회 (최고 ${ctx.historicalSim.bestRankLabel})`,
        '',
        '다음 주 내 번호도 똑같은 PREMIUM 7×7 엔진으로 분석해 보세요: https://hactto.com',
        '',
        SHORTS_LEGAL_DISCLAIMER,
        '',
        `#로또${ctx.episode}회 #로또1등분석 #로또용지패턴 #핵또 #hactto #Shorts`,
      ].join('\n'),
      tags: [
        `로또${ctx.episode}회`,
        '로또1등분석',
        '로또용지패턴',
        '핵또',
        'hactto',
        'Shorts',
      ],
      scenes: [
        {
          id: 'sun-prem-hook',
          type: 'INTRO',
          narration: `어제 나온 제 ${ctx.episode}회 실제 1등 번호! 종합 통계 분포는 ${ctx.profileClassification.replace(/형$/, '')}, 7바이7 용지 패턴은 ${ctx.geometry.shapeType}이었습니다.`,
          subtitle: `제 ${ctx.episode}회 1등 역해부 · 통계 분포: ${ctx.profileClassification.replace(/형$/, '')}`,
          minDurationMs: 1800,
          visualData: { phase: 'PREMIUM_HOOK' },
        },
        {
          id: 'sun-prem-geo',
          type: 'BODY',
          narration: `7바이7 용지에 선으로 연결해 보면 ${ctx.geometry.shapeType} 구조로, 용지 분산도는 ${ctx.geometry.coverageRatio}%입니다.`,
          subtitle: `7×7 용지 기하학: ${ctx.geometry.shapeType} (분산 ${ctx.geometry.coverageRatio}%)`,
          minDurationMs: 2200,
          visualData: { phase: 'PREMIUM_GEOMETRY' },
        },
        {
          id: 'sun-prem-stats',
          type: 'BODY',
          narration: `총합 ${ctx.stats.sum}, 홀짝 ${ctx.stats.oddCount}대 ${ctx.stats.evenCount}, AC값 ${ctx.stats.acValue}에 동반 출현 연결도는 ${ctx.cooccurrence.connectivityScore}점을 보였습니다.`,
          subtitle: `총합 ${ctx.stats.sum} · 홀짝 ${ctx.stats.oddCount}:${ctx.stats.evenCount} · 연결도 ${ctx.cooccurrence.connectivityScore}점`,
          minDurationMs: 2000,
          visualData: { phase: 'PREMIUM_STATS' },
        },
        {
          id: 'sun-prem-sim',
          type: 'BODY',
          narration: `직전 ${ctx.historicalSim.totalEpisodesTested}회 대조 결과 과거 유사 당첨은 ${ctx.historicalSim.totalWins}회! 다음 주 내 번호도 핵또에서 미리 해부해 보세요.`,
          subtitle: `역대 프로파일: ${ctx.profileClassification} · 유사 당첨 ${ctx.historicalSim.totalWins}회`,
          minDurationMs: 2000,
          visualData: { phase: 'PREMIUM_SIM_CTA' },
        },
        {
          id: 'scene-outro',
          type: 'OUTRO',
          narration: HACTTO_OUTRO_NARRATION,
          subtitle: HACTTO_OUTRO_SUBTITLE,
          minDurationMs: 2000,
          visualData: {
            phase: 'OUTRO',
            domain: 'hactto.com',
            showSubscribeCta: true,
          },
        },
      ],
    };

    const prompt = `
당신은 핵또(Hactto) 공식 AI PREMIUM 데이터 분석 크리에이터입니다.
일요일 20:00 '실제 1등 번호 PREMIUM 역해부' 숏츠의 제목과 기하학/통계 나레이션을 JSON으로 다듬어 주세요.
${SHORTS_RETENTION_HOOK_RULES}
[핵심 서사 가드레일]
- 일요일 저녁 영상이므로 "방금 나온" 대신 "어제 나온 제 ${ctx.episode}회"처럼 시제를 자연스럽게 표현하세요.
- 실제 1등 번호를 "합격/불합격", "좋은 번호/나쁜 번호"처럼 점수 평가하지 마세요.
- 대신 역대 1등 분포 중 이번 번호가 '${ctx.profileClassification}'(정석 균형형 vs 부분 편중형 vs 희귀 이례형) 중 어디에 속하는지 객관적으로 프로파일링하는 톤으로 작성하세요.
[실데이터 — 숫자 임의 변경 절대 금지]
- 제 ${ctx.episode}회 실제 1등 번호: [${ctx.numbers.join(', ')}] + 보너스 ${ctx.bonusNumber}
- 프로파일 분류: ${ctx.profileClassification}
- 7×7 기하학: ${ctx.geometry.shapeType}, 패턴 지표 ${ctx.geometry.patternScore}, 분산도 ${ctx.geometry.coverageRatio}%
- 통계: 총합 ${ctx.stats.sum}, 홀짝 ${ctx.stats.oddCount}:${ctx.stats.evenCount}, AC ${ctx.stats.acValue}, 동반출현 ${ctx.cooccurrence.connectivityScore}점
- 직전 ${ctx.historicalSim.totalEpisodesTested}회 유사 당첨: ${ctx.historicalSim.totalWins}회 (최고 ${ctx.historicalSim.bestRankLabel})
[JSON 스키마 (순수 JSON만)]
{"title":"35자 이내 호기심 훅","geoNarration":"85자 이내","statsNarration":"85자 이내"}
`.trim();

    try {
      const parsed = await this.callGeminiJson<{
        title?: string;
        geoNarration?: string;
        statsNarration?: string;
      }>(prompt);
      if (parsed?.title) {
        fallback.title = formatCuriosityShortsTitle(
          parsed.title,
          SHORTS_SERIES_LABELS.SUN_WINNING_PREMIUM,
        );
      }
      if (parsed?.geoNarration) {
        fallback.scenes[1].narration = parsed.geoNarration;
      }
      if (parsed?.statsNarration) {
        fallback.scenes[2].narration = parsed.statsNarration;
      }
    } catch (err: any) {
      this.logger.warn(
        `SUN_WINNING_PREMIUM Gemini skipped: ${err?.message || err}`,
      );
    }

    return fallback;
  }

  private async callGeminiJson<T>(prompt: string): Promise<T | null> {
    const hasAnyProvider = Boolean(
      this.apiKey ||
      process.env.GEMINI_API_KEY ||
      this.groqFallbackService?.isConfigured(),
    );
    if (!hasAnyProvider) return null;

    try {
      const { text: rawText } = await this.generateTextWithFallback(prompt, {
        timeoutMs: 15000,
        maxAttempts: 3,
        jsonMode: true,
        contextLabel: 'callGeminiJson',
      });
      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) return null;
      return JSON.parse(jsonMatch[0]) as T;
    } catch {
      return null;
    }
  }
}
