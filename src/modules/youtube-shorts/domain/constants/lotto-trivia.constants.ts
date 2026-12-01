import { KOREA_LOTTO_QUESTIONS } from './quiz-themes/koreaLottoQuestions';
import { WORLD_HISTORY_QUESTIONS } from './quiz-themes/worldHistoryQuestions';
import { SCIENCE_MATH_QUESTIONS } from './quiz-themes/scienceMathQuestions';
import { NUMBER_LORE_QUESTIONS } from './quiz-themes/numberLoreQuestions';

export type QuizQuestionType = 'MULTIPLE_CHOICE' | 'FILL_BLANK';
export type QuizCategory =
  'KOREA_LOTTO' | 'WORLD_HISTORY' | 'SCIENCE_MATH' | 'NUMBER_LORE';

export interface QuizQuestion {
  id: string;
  type: QuizQuestionType;
  category: QuizCategory;
  categoryLabel: string;
  difficulty: '쉬움' | '보통' | '매니아';
  question: string;
  options: string[];
  answer: string;
  acceptedAnswers?: string[];
  funFactTitle: string;
  explanation: string;
}

export type TriviaShortsDayType =
  'MON_TRIVIA' | 'TUE_TRIVIA' | 'WED_TRIVIA' | 'THU_TRIVIA';

export const TRIVIA_SHORTS_DAY_TYPES: readonly TriviaShortsDayType[] = [
  'MON_TRIVIA',
  'TUE_TRIVIA',
  'WED_TRIVIA',
  'THU_TRIVIA',
];

export function isTriviaShortsDayType(
  dayType: string,
): dayType is TriviaShortsDayType {
  return (TRIVIA_SHORTS_DAY_TYPES as readonly string[]).includes(dayType);
}

export interface TriviaJobHistoryRecord {
  triviaId: string | null;
  triviaCycle?: number | null;
}

export interface PickedShortsTriviaResult {
  trivia: QuizQuestion;
  triviaCycle: number;
  selectedCategory: QuizCategory;
}

/**
 * 4대 테마 각 205문항 (총 820문항) 통합 상식 풀
 */
export const LOTTO_TRIVIA_QUESTIONS: QuizQuestion[] = [
  ...KOREA_LOTTO_QUESTIONS,
  ...WORLD_HISTORY_QUESTIONS,
  ...SCIENCE_MATH_QUESTIONS,
  ...NUMBER_LORE_QUESTIONS,
];

export const THEME_QUESTION_POOLS: Record<QuizCategory, QuizQuestion[]> = {
  KOREA_LOTTO: KOREA_LOTTO_QUESTIONS,
  WORLD_HISTORY: WORLD_HISTORY_QUESTIONS,
  SCIENCE_MATH: SCIENCE_MATH_QUESTIONS,
  NUMBER_LORE: NUMBER_LORE_QUESTIONS,
};

/**
 * 가드레일 1: 월(국내 로또), 화(수학·숫자), 수(해외·세계 로또), 목(과학·확률) 1:1 완전 배타적 테마 파티션 (각 205문항, 총 820문항)
 */
export const DAY_TYPE_THEME_PARTITIONS: Record<
  TriviaShortsDayType,
  readonly QuizCategory[]
> = {
  MON_TRIVIA: ['KOREA_LOTTO'],
  TUE_TRIVIA: ['NUMBER_LORE'],
  WED_TRIVIA: ['WORLD_HISTORY'],
  THU_TRIVIA: ['SCIENCE_MATH'],
};

const QUESTION_BY_ID_MAP = new Map<string, QuizQuestion>(
  LOTTO_TRIVIA_QUESTIONS.map((q) => [q.id, q]),
);

/**
 * 기존 64문항 시절 DB에 기록된 구 triviaId(kr-01, hi-01, sc-01, ma-01 등)를
 * 820문항 표준 ID(kr-001, wh-001, sm-001 등)로 정규화하여 1번째 순회 내 중복 출제를 방지
 */
export function normalizeLegacyTriviaId(rawId?: string | null): string | null {
  if (!rawId) return null;
  const trimmed = rawId.trim();
  if (!trimmed) return null;

  if (QUESTION_BY_ID_MAP.has(trimmed)) {
    return trimmed;
  }

  const match = /^([a-z]{2})-(\d{1,2})$/i.exec(trimmed);
  if (!match) return trimmed;

  const prefix = match[1].toLowerCase();
  const num = parseInt(match[2], 10);
  if (isNaN(num) || num <= 0) return trimmed;

  const pad3 = (n: number) => String(n).padStart(3, '0');

  if (prefix === 'kr') {
    return `kr-${pad3(num)}`;
  }
  if (prefix === 'hi' || prefix === 'wh') {
    return `wh-${pad3(num)}`;
  }
  if (prefix === 'sc') {
    return `sm-${pad3(num)}`;
  }
  if (prefix === 'ma') {
    return `sm-${pad3(16 + num)}`;
  }

  return trimmed;
}

/**
 * 가드레일 1 & 다회차 순회(triviaCycle) 출제 알고리즘:
 * 1) 요일별 테마 파티션(1개 또는 다중 카테고리)의 문항 풀을 구성하여 배타적 출제
 * 2) 현재 순회(maxCycle)에서 해당 요일의 문항이 모두 출제되면 자동으로 triviaCycle = maxCycle + 1 (2번째·N번째 순회)로 승급하여 다시 처음부터 순회
 */
export function pickNextShortsTriviaByDay(params: {
  dayType: TriviaShortsDayType;
  history: TriviaJobHistoryRecord[];
  episode?: number;
}): PickedShortsTriviaResult {
  const categories =
    DAY_TYPE_THEME_PARTITIONS[params.dayType] ||
    DAY_TYPE_THEME_PARTITIONS.TUE_TRIVIA;

  const combinedDayPool = categories.flatMap(
    (cat) => THEME_QUESTION_POOLS[cat],
  );
  const dayPoolIdSet = new Set(combinedDayPool.map((q) => q.id));

  const validHistory = (params.history || [])
    .map((h) => ({
      normalizedId: normalizeLegacyTriviaId(h.triviaId),
      cycle:
        typeof h.triviaCycle === 'number' && h.triviaCycle >= 1
          ? Math.floor(h.triviaCycle)
          : 1,
    }))
    .filter(
      (h): h is { normalizedId: string; cycle: number } =>
        Boolean(h.normalizedId) && dayPoolIdSet.has(h.normalizedId!),
    );

  const maxCycle =
    validHistory.length > 0 ? Math.max(...validHistory.map((h) => h.cycle)) : 1;

  const usedInMaxCycle = new Set<string>(
    validHistory.filter((h) => h.cycle === maxCycle).map((h) => h.normalizedId),
  );

  const remainingInMaxCycle = combinedDayPool.filter(
    (q) => !usedInMaxCycle.has(q.id),
  );

  // 해당 요일의 문항 풀이 현재 순회에서 모두 소진되었으면 다음 순회(maxCycle + 1)로 자동 승급
  const targetCycle = remainingInMaxCycle.length > 0 ? maxCycle : maxCycle + 1;
  const activeUsedSet =
    remainingInMaxCycle.length > 0 ? usedInMaxCycle : new Set<string>();

  if (categories.length === 1) {
    const selectedCategory = categories[0];
    const pool = THEME_QUESTION_POOLS[selectedCategory];
    const picked = pool.find((q) => !activeUsedSet.has(q.id)) || pool[0];
    return {
      trivia: picked,
      triviaCycle: targetCycle,
      selectedCategory,
    };
  }

  // 다중 카테고리 파티션인 경우 직전 출제 테마 다음 카테고리부터 순환 탐색
  const lastRecord =
    validHistory.length > 0 ? validHistory[validHistory.length - 1] : null;
  const lastQuestion = lastRecord
    ? QUESTION_BY_ID_MAP.get(lastRecord.normalizedId)
    : undefined;
  const lastIdx = lastQuestion ? categories.indexOf(lastQuestion.category) : -1;

  const startIdx =
    lastIdx >= 0
      ? (lastIdx + 1) % categories.length
      : typeof params.episode === 'number'
        ? Math.abs(params.episode) % categories.length
        : 0;

  for (let offset = 0; offset < categories.length; offset++) {
    const category = categories[(startIdx + offset) % categories.length];
    const picked = THEME_QUESTION_POOLS[category].find(
      (q) => !activeUsedSet.has(q.id),
    );
    if (picked) {
      return {
        trivia: picked,
        triviaCycle: targetCycle,
        selectedCategory: category,
      };
    }
  }

  // 안전 폴백
  const fallbackCategory = categories[startIdx] || categories[0];
  return {
    trivia: THEME_QUESTION_POOLS[fallbackCategory][0],
    triviaCycle: targetCycle,
    selectedCategory: fallbackCategory,
  };
}

/**
 * 하위 호환용 단일 배열 기반 픽커
 */
export function pickNextShortsTrivia(usedTriviaIds: string[]): QuizQuestion {
  const result = pickNextShortsTriviaByDay({
    dayType: 'TUE_TRIVIA',
    history: (usedTriviaIds || []).map((id) => ({
      triviaId: id,
      triviaCycle: 1,
    })),
  });
  return result.trivia;
}

/**
 * 가드레일 4: TTS 합성 직전 나레이션 문자열에 남아 있을 수 있는 빈칸 기호(ㅁㅁ, □□, ___, [빈칸])를
 * 자연스러운 한국어 의문사로 치환하여 TTS "미음 미음" / "네모 네모" 발음 사고를 원천 차단하고,
 * LLM이 관성적으로 생성할 수 있는 "3초 안에 맞춰보세요!" 등 초 단위 카운트다운 멘트를
 * 시간 중립적인 "정답은 잠시 후 공개됩니다!"로 치환(중복 축약 및 질문 본문 보존 포함)
 */
const COUNTDOWN_CTA_REGEX =
  /(?:^|(?<=[.!?]\s+)|(?<=,\s+))(?:(?:자|그럼|과연)[,\s]*)?(?:(?:여러분(?:에게|도)?|시간은|제한\s*시간(?:은)?)[,\s]*)?(?:지금(?:부터)?\s*)?(?:딱\s*)?(?:[1-9]\d*|삼|세)\s*초\s*(?:안에|동안|내에|만에|드리겠습니다|드릴게요)?[,\s]*(?:지금\s*)?(?:바로\s*)?(?:정답을\s*)?(?:맞춰|맞혀|생각해|골라)\s*보세요[!?.~]*/gu;

const DUPLICATE_REVEAL_CTA_REGEX =
  /(?:정답은\s*잠시\s*후(?:에)?\s*공개됩니다[!?.~]*\s*){2,}/gu;

export function sanitizeTriviaNarrationForTts(narration: string): string {
  return String(narration || '')
    .replace(/\[빈칸\]/g, '무엇')
    .replace(
      /(?:ㅁ+|□+|_+)(\s*(?:년|월|일|시|분|초|명|개|번|회|등|세|원|달러|유로|배|권|편|행|절기|시간|쌍|도|비트|가지|세트|게임|%|g|mm|cm|km))/g,
      '몇 $1',
    )
    .replace(/ㅁ+|□+|_+/g, '무엇')
    .replace(COUNTDOWN_CTA_REGEX, '정답은 잠시 후 공개됩니다!')
    .replace(DUPLICATE_REVEAL_CTA_REGEX, '정답은 잠시 후 공개됩니다!')
    .replace(/\s{2,}/g, ' ')
    .trim();
}
