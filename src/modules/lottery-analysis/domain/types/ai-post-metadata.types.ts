export const AI_POST_TYPES = {
  WEEKLY_KNOWHOW: 'WEEKLY_KNOWHOW',
  QUANT_ANALYSIS: 'QUANT_ANALYSIS',
} as const;

export type AiPostType = (typeof AI_POST_TYPES)[keyof typeof AI_POST_TYPES];

export type DeltaDirection = 'up' | 'down' | 'same';

export interface WeeklyKnowhowMetadata {
  schemaVersion: 1;
  type: typeof AI_POST_TYPES.WEEKLY_KNOWHOW;
  targetRound: number;
  onePick: {
    numbers: number[];
    algorithmName: string;
    sum: number;
    oddEvenRatio: string;
    lowHighRatio: string;
    ac: number;
  };
  weatherSimilarity?: {
    satShortsJobId: string;
    youtubeVideoId: string | null;
    youtubeShortsUrl: string | null;
    todayDate: string;
    todayWeather: string;
    matchedEpisode: number;
    matchedDate: string;
    matchedWeather: string;
    similarityPercent: number;
    matchedWinningNumbers: number[];
    matchedBonusNumber: number;
    overlappingNumbers: number[];
  };
}

export interface MetricDelta {
  current: number;
  previous: number;
  allTimeAvg: number;
  diffFromPrevious: number;
  diffFromAvg: number;
  directionFromPrevious: DeltaDirection;
  directionFromAvg: DeltaDirection;
}

export interface QuantSectionDelta {
  label: string;
  currentCount: number;
  allTimeAvg: number;
  diffFromAvg: number;
  direction: DeltaDirection;
}

export interface QuantTrendPoint {
  episode: number;
  ac: number;
  sum: number;
  odd: number;
  even: number;
}

export interface QuantAnalysisMetadata {
  schemaVersion: 1;
  type: typeof AI_POST_TYPES.QUANT_ANALYSIS;
  round: number;
  nextRound: number;
  totalRoundsAnalyzed: number;
  winningNumbers: number[];
  bonusNumber: number;
  metrics: {
    ac: MetricDelta;
    sum: MetricDelta & { zScore: number };
    oddCount: MetricDelta;
    highCount: MetricDelta;
    sumLastDigits: MetricDelta;
    consecutive: MetricDelta;
  };
  sections: QuantSectionDelta[];
  recentTrend: QuantTrendPoint[];
  nextRoundForecast: {
    targetAcRange: [number, number];
    targetSumRange: [number, number];
    recommendedOddEven: string[];
    underrepresentedSections: string[];
    overheatedSections: string[];
  };
}

export type AiPostMetadata = WeeklyKnowhowMetadata | QuantAnalysisMetadata;

export function buildYoutubeShortsUrl(
  youtubeVideoId?: string | null,
): string | null {
  if (!youtubeVideoId || !youtubeVideoId.trim()) return null;
  return `https://www.youtube.com/shorts/${youtubeVideoId.trim()}`;
}

export function formatWeatherSummary(raw: unknown): string {
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    return trimmed === '[object Object]' ? '' : trimmed;
  }
  if (!raw || typeof raw !== 'object') return '';

  const obj = raw as {
    conditionLabel?: unknown;
    minTemp?: unknown;
    maxTemp?: unknown;
    avgHumidity?: unknown;
  };
  const parts: string[] = [];
  if (typeof obj.conditionLabel === 'string' && obj.conditionLabel.trim()) {
    parts.push(obj.conditionLabel.trim());
  }
  const hasMin = typeof obj.minTemp === 'number' && Number.isFinite(obj.minTemp);
  const hasMax = typeof obj.maxTemp === 'number' && Number.isFinite(obj.maxTemp);
  if (hasMin && hasMax) {
    parts.push(
      `최저 ${(obj.minTemp as number).toFixed(1)}°C / 최고 ${(obj.maxTemp as number).toFixed(1)}°C`,
    );
  } else if (hasMin) {
    parts.push(`최저 ${(obj.minTemp as number).toFixed(1)}°C`);
  } else if (hasMax) {
    parts.push(`최고 ${(obj.maxTemp as number).toFixed(1)}°C`);
  }
  if (
    typeof obj.avgHumidity === 'number' &&
    Number.isFinite(obj.avgHumidity)
  ) {
    parts.push(`습도 ${Math.round(obj.avgHumidity)}%`);
  }
  return parts.join(' · ');
}
