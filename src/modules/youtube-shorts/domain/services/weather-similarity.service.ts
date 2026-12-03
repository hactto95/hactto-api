export type WeatherSkyCodeValue = 'CLEAR' | 'PARTLY_CLOUDY' | 'OVERCAST';
export type WeatherConditionValue = 'CLEAR' | 'CLOUDY' | 'RAIN' | 'SNOW';

export interface WeatherFeatureVector {
  avgTemp: number;
  minTemp: number;
  maxTemp: number;
  precipitation: number;
  avgHumidity: number;
  avgWindSpeed: number;
  skyCode: WeatherSkyCodeValue;
  condition: WeatherConditionValue;
}

const EPISODE_1_UTC_MS = Date.UTC(2002, 11, 7); // 2002-12-07 (Saturday)
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

const SNOW_PHENOMENA_REGEX = /눈|진눈깨비|싸락눈|소낙눈|적설/;

/**
 * Convert a Lotto 6/45 episode number (1-indexed) to its Saturday draw date (YYYY-MM-DD)
 * using UTC calendar arithmetic to avoid DST or timezone drift.
 */
export function episodeToDrawDate(episode: number): string {
  if (!Number.isInteger(episode) || episode < 1) {
    throw new Error(`Invalid episode number: ${episode}`);
  }
  const date = new Date(EPISODE_1_UTC_MS + (episode - 1) * WEEK_MS);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Convert a Saturday draw date (YYYY-MM-DD) back to its Lotto 6/45 episode number.
 * Returns null if the date is invalid, before Episode 1, or not a Saturday draw date.
 */
export function drawDateToEpisode(drawDate: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(drawDate.trim());
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utcMs = Date.UTC(year, month - 1, day);
  const check = new Date(utcMs);

  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() + 1 !== month ||
    check.getUTCDate() !== day
  ) {
    return null;
  }

  const diffMs = utcMs - EPISODE_1_UTC_MS;
  if (diffMs < 0 || diffMs % WEEK_MS !== 0) {
    return null;
  }

  return diffMs / WEEK_MS + 1;
}

/**
 * Map ASOS daily average cloud cover (0~10 scale) to normalized WeatherSkyCode.
 * 0~5 -> CLEAR, 6~8 -> PARTLY_CLOUDY, 9~10 -> OVERCAST.
 */
export function mapCloudCoverToSkyCode(
  avgCloudCover: number | null | undefined,
): WeatherSkyCodeValue {
  if (
    avgCloudCover === null ||
    avgCloudCover === undefined ||
    Number.isNaN(avgCloudCover)
  ) {
    return 'PARTLY_CLOUDY';
  }
  if (avgCloudCover < 6) {
    return 'CLEAR';
  }
  if (avgCloudCover < 9) {
    return 'PARTLY_CLOUDY';
  }
  return 'OVERCAST';
}

/**
 * Map KMA short-term forecast SKY integer code (1=맑음, 3=구름많음, 4=흐림)
 * to normalized WeatherSkyCode.
 */
export function mapForecastSkyNumberToSkyCode(
  sky: number,
): WeatherSkyCodeValue {
  if (sky <= 1 || sky === 2) {
    return 'CLEAR';
  }
  if (sky === 3) {
    return 'PARTLY_CLOUDY';
  }
  return 'OVERCAST';
}

/**
 * Classify normalized weather condition (CLEAR / CLOUDY / RAIN / SNOW)
 * from precipitation, skyCode, ASOS phenomena text, and/or KMA PTY code.
 */
export function classifyWeatherCondition(params: {
  precipitation: number;
  skyCode: WeatherSkyCodeValue;
  phenomena?: string | null;
  ptyCode?: number;
}): WeatherConditionValue {
  const { precipitation, skyCode, phenomena, ptyCode } = params;

  if (ptyCode !== undefined && ptyCode > 0) {
    // KMA PTY: 1=비, 2=비/눈, 3=눈, 4=소나기, 5=빗방울, 6=빗방울눈날림, 7=눈날림
    if (ptyCode === 3 || ptyCode === 7) {
      return 'SNOW';
    }
    return 'RAIN';
  }

  const hasSnowPhenomena =
    typeof phenomena === 'string' && SNOW_PHENOMENA_REGEX.test(phenomena);

  if (precipitation > 0) {
    return hasSnowPhenomena ? 'SNOW' : 'RAIN';
  }

  if (skyCode === 'CLEAR') {
    return 'CLEAR';
  }

  return 'CLOUDY';
}

/**
 * Return concise Korean display label for a normalized WeatherCondition.
 */
export function getWeatherConditionKoreanLabel(
  condition: WeatherConditionValue,
): string {
  switch (condition) {
    case 'CLEAR':
      return '맑음';
    case 'CLOUDY':
      return '흐림';
    case 'RAIN':
      return '비';
    case 'SNOW':
      return '눈';
  }
}

function normalizedContinuousSimilarity(
  a: number,
  b: number,
  range: number,
): number {
  const distance = Math.min(1, Math.abs(a - b) / range);
  return 1 - distance;
}

function conditionSimilarity(
  a: WeatherConditionValue,
  b: WeatherConditionValue,
): number {
  if (a === b) {
    return 1.0;
  }
  if ((a === 'CLEAR' && b === 'CLOUDY') || (a === 'CLOUDY' && b === 'CLEAR')) {
    return 0.5;
  }
  if ((a === 'RAIN' && b === 'SNOW') || (a === 'SNOW' && b === 'RAIN')) {
    return 0.4;
  }
  return 0.0;
}

function skyOrdinal(skyCode: WeatherSkyCodeValue): number {
  switch (skyCode) {
    case 'CLEAR':
      return 0;
    case 'PARTLY_CLOUDY':
      return 1;
    case 'OVERCAST':
      return 2;
  }
}

function precipitationBucket(precipitation: number): number {
  if (precipitation <= 0) {
    return 0;
  }
  if (precipitation < 5) {
    return 1;
  }
  if (precipitation < 20) {
    return 2;
  }
  return 3;
}

/**
 * Compute Gower-based weighted hybrid weather similarity (0.0 ~ 100.0, 1 decimal place).
 *
 * Weights:
 * - maxTemp (range 45°C): 0.25
 * - minTemp (range 45°C): 0.20
 * - avgHumidity (range 100%): 0.15
 * - avgWindSpeed (range 15 m/s): 0.10
 * - condition (CLEAR/CLOUDY/RAIN/SNOW with partial credit): 0.20
 * - skyCode + precipitation bucket: 0.10
 */
export function computeWeatherSimilarity(
  target: WeatherFeatureVector,
  candidate: WeatherFeatureVector,
): number {
  const maxTempSim = normalizedContinuousSimilarity(
    target.maxTemp,
    candidate.maxTemp,
    45,
  );
  const minTempSim = normalizedContinuousSimilarity(
    target.minTemp,
    candidate.minTemp,
    45,
  );
  const humiditySim = normalizedContinuousSimilarity(
    target.avgHumidity,
    candidate.avgHumidity,
    100,
  );
  const windSim = normalizedContinuousSimilarity(
    target.avgWindSpeed,
    candidate.avgWindSpeed,
    15,
  );
  const condSim = conditionSimilarity(target.condition, candidate.condition);

  const skySim =
    1 -
    Math.abs(skyOrdinal(target.skyCode) - skyOrdinal(candidate.skyCode)) / 2;
  const precipSim =
    1 -
    Math.abs(
      precipitationBucket(target.precipitation) -
        precipitationBucket(candidate.precipitation),
    ) /
      3;
  const skyAndPrecipSim = (skySim + precipSim) / 2;

  const weightedScore =
    maxTempSim * 0.25 +
    minTempSim * 0.2 +
    humiditySim * 0.15 +
    windSim * 0.1 +
    condSim * 0.2 +
    skyAndPrecipSim * 0.1;

  const clamped = Math.max(0, Math.min(1, weightedScore));
  return Math.round(clamped * 1000) / 10;
}

/**
 * Rank candidates by weather similarity and select the highest-scoring unshown candidate
 * within the TOP 3 (cooldown deduplication). Falls back to rank 1 if all TOP 3 were
 * recently shown.
 */
export function pickBestSimilarEpisode<
  T extends WeatherFeatureVector & { episode: number },
>(
  target: WeatherFeatureVector,
  candidates: T[],
  recentShownEpisodes: number[] = [],
): { matched: T; similarityPercent: number; rank: number } | null {
  if (candidates.length === 0) {
    return null;
  }

  const ranked = candidates
    .map((candidate) => ({
      candidate,
      similarityPercent: computeWeatherSimilarity(target, candidate),
    }))
    .sort((a, b) => {
      if (b.similarityPercent !== a.similarityPercent) {
        return b.similarityPercent - a.similarityPercent;
      }
      return b.candidate.episode - a.candidate.episode;
    });

  const recentSet = new Set(recentShownEpisodes);
  const topThree = ranked.slice(0, 3);

  for (let i = 0; i < topThree.length; i++) {
    if (!recentSet.has(topThree[i].candidate.episode)) {
      return {
        matched: topThree[i].candidate,
        similarityPercent: topThree[i].similarityPercent,
        rank: i + 1,
      };
    }
  }

  return {
    matched: ranked[0].candidate,
    similarityPercent: ranked[0].similarityPercent,
    rank: 1,
  };
}

export interface RankedSimilarEpisode<T> {
  matched: T;
  similarityPercent: number;
  rank: number;
}

/**
 * Rank candidates by weather similarity and select TOP N (default 3) episodes.
 *
 * Pre-filters out recently shown Rank-1 episodes (8-week cooldown) BEFORE taking TOP N,
 * guaranteeing strict monotonic similarity order (Rank 1 >= Rank 2 >= Rank 3) with no
 * rank inversion. If fewer than `count` unshown candidates exist, pads from the remaining
 * ranked pool and re-sorts descending by similarity.
 */
export function pickTopSimilarEpisodes<
  T extends WeatherFeatureVector & { episode: number },
>(
  target: WeatherFeatureVector,
  candidates: T[],
  recentShownEpisodes: number[] = [],
  count = 3,
): RankedSimilarEpisode<T>[] {
  if (candidates.length === 0 || count <= 0) {
    return [];
  }

  const ranked = candidates
    .map((candidate) => ({
      candidate,
      similarityPercent: computeWeatherSimilarity(target, candidate),
    }))
    .sort((a, b) => {
      if (b.similarityPercent !== a.similarityPercent) {
        return b.similarityPercent - a.similarityPercent;
      }
      return b.candidate.episode - a.candidate.episode;
    });

  const recentSet = new Set(recentShownEpisodes);
  const eligible = ranked.filter(
    (item) => !recentSet.has(item.candidate.episode),
  );

  const selected = eligible.slice(0, count);

  if (selected.length < count) {
    const selectedEpisodes = new Set(selected.map((s) => s.candidate.episode));
    for (const item of ranked) {
      if (selected.length >= count) {
        break;
      }
      if (!selectedEpisodes.has(item.candidate.episode)) {
        selected.push(item);
        selectedEpisodes.add(item.candidate.episode);
      }
    }

    selected.sort((a, b) => {
      if (b.similarityPercent !== a.similarityPercent) {
        return b.similarityPercent - a.similarityPercent;
      }
      return b.candidate.episode - a.candidate.episode;
    });
  }

  return selected.map((item, idx) => ({
    matched: item.candidate,
    similarityPercent: item.similarityPercent,
    rank: idx + 1,
  }));
}

/**
 * Compute numbers that appear in 2 or more episodes among the TOP 3 weather-matched
 * winning number sets (main 6 balls). Sorted by frequency descending, then number ascending.
 */
export function computeTopThreeCommonNumbers(
  winningNumberSets: number[][],
): Array<{ number: number; count: number }> {
  const freq = new Map<number, number>();
  for (const set of winningNumberSets) {
    const uniqueInEpisode = new Set(set);
    for (const num of uniqueInEpisode) {
      freq.set(num, (freq.get(num) || 0) + 1);
    }
  }

  return Array.from(freq.entries())
    .filter(([, count]) => count >= 2)
    .map(([number, count]) => ({ number, count }))
    .sort((a, b) => {
      if (b.count !== a.count) {
        return b.count - a.count;
      }
      return a.number - b.number;
    });
}
