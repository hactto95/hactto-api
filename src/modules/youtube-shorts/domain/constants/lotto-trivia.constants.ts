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

export type TriviaShortsDayType = 'TUE_TRIVIA' | 'THU_TRIVIA';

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
 * 가드레일 1: 화요일(한국로또 / 세계·역사로또)과 목요일(추첨 과학·확률 / 숫자의 신비)의 완전 배타적 테마 파티션
 */
export const DAY_TYPE_THEME_PARTITIONS: Record<
  TriviaShortsDayType,
  readonly [QuizCategory, QuizCategory]
> = {
  TUE_TRIVIA: ['KOREA_LOTTO', 'WORLD_HISTORY'],
  THU_TRIVIA: ['SCIENCE_MATH', 'NUMBER_LORE'],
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
 * 가드레일 1 & 다회차 순회(triviaCycle) 교차 출제 알고리즘:
 * 1) 화요일(KOREA_LOTTO ↔ WORLD_HISTORY), 목요일(SCIENCE_MATH ↔ NUMBER_LORE) 2개 테마를 매주 번갈아 선택
 * 2) 현재 순회(maxCycle)에서 해당 요일의 410문항이 모두 출제되면 자동으로 triviaCycle = maxCycle + 1 (2번째·N번째 순회)로 승급하여 다시 처음부터 순회
 */
export function pickNextShortsTriviaByDay(params: {
  dayType: TriviaShortsDayType;
  history: TriviaJobHistoryRecord[];
  episode?: number;
}): PickedShortsTriviaResult {
  const [themeA, themeB] =
    DAY_TYPE_THEME_PARTITIONS[params.dayType] ||
    DAY_TYPE_THEME_PARTITIONS.TUE_TRIVIA;

  const poolA = THEME_QUESTION_POOLS[themeA];
  const poolB = THEME_QUESTION_POOLS[themeB];
  const combinedDayPool = [...poolA, ...poolB];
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

  // 해당 요일의 410문항이 현재 순회에서 모두 소진되었으면 다음 순회(maxCycle + 1)로 자동 승급
  const targetCycle = remainingInMaxCycle.length > 0 ? maxCycle : maxCycle + 1;
  const activeUsedSet =
    remainingInMaxCycle.length > 0 ? usedInMaxCycle : new Set<string>();

  // 직전 출제 문항의 테마를 확인하여 이번 주에는 반대 테마를 우선 선택 (Alternating Theme Rotation)
  const lastRecord =
    validHistory.length > 0 ? validHistory[validHistory.length - 1] : null;
  const lastQuestion = lastRecord
    ? QUESTION_BY_ID_MAP.get(lastRecord.normalizedId)
    : undefined;

  let preferredCategory: QuizCategory;
  if (lastQuestion?.category === themeA) {
    preferredCategory = themeB;
  } else if (lastQuestion?.category === themeB) {
    preferredCategory = themeA;
  } else {
    // 첫 출제 시에는 회차 홀짝(또는 기본 첫 테마)으로 시작
    preferredCategory =
      typeof params.episode === 'number' && params.episode % 2 === 0
        ? themeB
        : themeA;
  }

  const fallbackCategory: QuizCategory =
    preferredCategory === themeA ? themeB : themeA;

  const preferredPool = THEME_QUESTION_POOLS[preferredCategory];
  const fallbackPool = THEME_QUESTION_POOLS[fallbackCategory];

  const pickedFromPreferred = preferredPool.find(
    (q) => !activeUsedSet.has(q.id),
  );
  if (pickedFromPreferred) {
    return {
      trivia: pickedFromPreferred,
      triviaCycle: targetCycle,
      selectedCategory: preferredCategory,
    };
  }

  const pickedFromFallback = fallbackPool.find((q) => !activeUsedSet.has(q.id));
  if (pickedFromFallback) {
    return {
      trivia: pickedFromFallback,
      triviaCycle: targetCycle,
      selectedCategory: fallbackCategory,
    };
  }

  // 안전 폴백
  return {
    trivia: preferredPool[0],
    triviaCycle: targetCycle,
    selectedCategory: preferredCategory,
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
