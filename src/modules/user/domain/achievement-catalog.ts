export type AchievementCategory = 'WEEKLY' | 'EXPLORE' | 'RECAP' | 'MINIGAME';
export type AchievementTier = 'BRONZE' | 'SILVER' | 'GOLD' | 'PLATINUM';
export type AchievementCurrentTier = 'LOCKED' | AchievementTier;

export const TIER_SEQUENCE: AchievementTier[] = [
  'BRONZE',
  'SILVER',
  'GOLD',
  'PLATINUM',
];

export interface AchievementDefinition {
  key: string;
  title: string;
  description: string;
  unitLabel: string;
  category: AchievementCategory;
  tiers: Record<AchievementTier, number>;
  ctaPath: string;
  ctaLabel: string;
}

export const CORE_ACHIEVEMENTS: AchievementDefinition[] = [
  {
    key: 'PORTFOLIO_COLLECTOR',
    title: '주간 조합 컬렉터',
    description: '이번 주 내 조합 포트폴리오에 누적 조합 게임을 등록하세요.',
    unitLabel: '게임',
    category: 'WEEKLY',
    tiers: { BRONZE: 3, SILVER: 15, GOLD: 50, PLATINUM: 150 },
    ctaPath: '/ledger',
    ctaLabel: '가계부에 담기',
  },
  {
    key: 'WEEKLY_ROUTINE',
    title: '주간 루틴 마스터',
    description: '서로 다른 회차에 걸쳐 꾸준히 조합을 기록하세요.',
    unitLabel: '회차',
    category: 'WEEKLY',
    tiers: { BRONZE: 2, SILVER: 5, GOLD: 12, PLATINUM: 26 },
    ctaPath: '/ledger',
    ctaLabel: '이번 주 기록하기',
  },
  {
    key: 'BALANCED_DESIGNER',
    title: '황금 밸런스 설계자',
    description: '주간 포트폴리오 균형 점수 80점 이상을 달성하세요.',
    unitLabel: '회',
    category: 'WEEKLY',
    tiers: { BRONZE: 1, SILVER: 5, GOLD: 15, PLATINUM: 30 },
    ctaPath: '/ledger',
    ctaLabel: '균형 점수 점검',
  },
  {
    key: 'PURCHASE_PLANNER',
    title: '실전 구매 플래너',
    description: '가계부에서 실제 구매 완료 체크를 누적 기록하세요.',
    unitLabel: '게임',
    category: 'WEEKLY',
    tiers: { BRONZE: 5, SILVER: 20, GOLD: 50, PLATINUM: 100 },
    ctaPath: '/ledger',
    ctaLabel: '구매 체크하기',
  },
  {
    key: 'BACKTEST_BIG_WIN',
    title: '타임머신 잭팟 헌터',
    description:
      '역대 회차 백테스트에서 누적 가상 당첨금 10만원 이상 조합을 발굴하세요.',
    unitLabel: '회',
    category: 'EXPLORE',
    tiers: { BRONZE: 1, SILVER: 5, GOLD: 15, PLATINUM: 50 },
    ctaPath: '/backtest',
    ctaLabel: '백테스트 도전',
  },
  {
    key: 'BACKTEST_HIGH_RANK',
    title: '역대 상위 등수 발굴가',
    description:
      '역대 회차 백테스트에서 3등 이상 당첨 이력이 있는 조합을 찾아내세요.',
    unitLabel: '회',
    category: 'EXPLORE',
    tiers: { BRONZE: 1, SILVER: 3, GOLD: 10, PLATINUM: 25 },
    ctaPath: '/backtest',
    ctaLabel: '상위 조합 찾기',
  },
  {
    key: 'REAL_WIN_RECAP',
    title: '실전 당첨 복기왕',
    description: '토요일 자동 채점 복기에서 5등 이상 실제 당첨을 기록하세요.',
    unitLabel: '회',
    category: 'RECAP',
    tiers: { BRONZE: 1, SILVER: 5, GOLD: 15, PLATINUM: 30 },
    ctaPath: '/ledger?tab=recap',
    ctaLabel: '복기 장부 보기',
  },
  {
    key: 'NEAR_MISS_COLLECTOR',
    title: '아차상 컬렉터',
    description:
      '자동 채점 복기에서 당첨번호와 ±1 차이 번호를 2개 이상 기록하세요.',
    unitLabel: '회',
    category: 'RECAP',
    tiers: { BRONZE: 1, SILVER: 5, GOLD: 15, PLATINUM: 40 },
    ctaPath: '/ledger?tab=recap',
    ctaLabel: '아차상 확인하기',
  },
  {
    key: 'MINIGAME_DAILY_ONE',
    title: '일일 미니게임 도전자',
    description: '하루 최소 1개 이상의 로또 미니게임을 클리어하세요.',
    unitLabel: '일',
    category: 'MINIGAME',
    tiers: { BRONZE: 1, SILVER: 7, GOLD: 21, PLATINUM: 60 },
    ctaPath: '/minigame',
    ctaLabel: '미니게임 도전',
  },
  {
    key: 'MINIGAME_ALL_CLEAR',
    title: '데일리 4종 그랜드슬램',
    description:
      '하루 안에 4개 미니게임(퀴즈·메모리·추리·캐처)을 모두 클리어하세요.',
    unitLabel: '일',
    category: 'MINIGAME',
    tiers: { BRONZE: 1, SILVER: 5, GOLD: 15, PLATINUM: 40 },
    ctaPath: '/minigame',
    ctaLabel: '4종 올클리어 도전',
  },
];

export const ACHIEVEMENT_MAP = new Map<string, AchievementDefinition>(
  CORE_ACHIEVEMENTS.map((item) => [item.key, item]),
);

export function resolveAchievementStage(
  def: AchievementDefinition,
  progress: number,
): {
  currentTier: AchievementCurrentTier;
  nextTier: AchievementTier | null;
  nextTarget: number;
  isMaxTier: boolean;
} {
  let currentTier: AchievementCurrentTier = 'LOCKED';
  for (const tier of TIER_SEQUENCE) {
    if (progress >= def.tiers[tier]) {
      currentTier = tier;
    }
  }

  if (currentTier === 'PLATINUM') {
    return {
      currentTier,
      nextTier: null,
      nextTarget: def.tiers.PLATINUM,
      isMaxTier: true,
    };
  }

  const nextIdx =
    currentTier === 'LOCKED' ? 0 : TIER_SEQUENCE.indexOf(currentTier) + 1;
  const nextTier = TIER_SEQUENCE[nextIdx];
  return {
    currentTier,
    nextTier,
    nextTarget: def.tiers[nextTier],
    isMaxTier: false,
  };
}

export function encodeEquippedBadge(
  key: string,
  tier: AchievementTier,
): string {
  return `${key}:${tier}`;
}

export function parseEquippedBadge(raw: string | null | undefined): {
  key: string;
  tier: AchievementTier;
} | null {
  if (!raw) return null;
  const [key, maybeTier] = raw.split(':');
  if (!ACHIEVEMENT_MAP.has(key)) return null;
  const tier: AchievementTier =
    maybeTier === 'BRONZE' ||
    maybeTier === 'SILVER' ||
    maybeTier === 'GOLD' ||
    maybeTier === 'PLATINUM'
      ? maybeTier
      : 'BRONZE';
  return { key, tier };
}
