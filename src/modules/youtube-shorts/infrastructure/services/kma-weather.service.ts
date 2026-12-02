import { Injectable, Logger } from '@nestjs/common';
import { prisma } from '../../../../libs/prisma';
import {
  WeatherConditionType,
  WeatherSkyCode,
} from '../../../../generated/prisma/client';
import {
  WeatherFeatureVector,
  classifyWeatherCondition,
  episodeToDrawDate,
  mapCloudCoverToSkyCode,
  mapForecastSkyNumberToSkyCode,
} from '../../domain/services/weather-similarity.service';

export const KMA_ASOS_DAILY_URL =
  'https://apis.data.go.kr/1360000/AsosDalyInfoService/getWthrDataList';
export const KMA_VILAGE_FCST_URL =
  'https://apis.data.go.kr/1360000/VilageFcstInfoService_2.0/getVilageFcst';
export const KMA_ULTRA_SRT_NCST_URL =
  'https://apis.data.go.kr/1360000/VilageFcstInfoService_2.0/getUltraSrtNcst';

export interface NormalizedDailyWeather extends WeatherFeatureVector {
  drawDate: string; // YYYY-MM-DD
  stationId: string;
  avgCloudCover: number | null;
  phenomena: string | null;
}

export interface TodaySaturdayWeather extends WeatherFeatureVector {
  dateYmd: string; // YYYYMMDD
  drawDate: string; // YYYY-MM-DD
  nx: number;
  ny: number;
  realtimePtyCode: number;
  realtimeRain1h: number;
}

interface KmaApiEnvelope<TItem> {
  response?: {
    header?: {
      resultCode?: string;
      resultMsg?: string;
    };
    body?: {
      items?:
        | {
            item?: TItem[] | TItem;
          }
        | string;
      totalCount?: number;
    };
  };
}

interface KmaAsosRawItem {
  stnId?: string;
  tm?: string;
  avgTa?: string | number;
  minTa?: string | number;
  maxTa?: string | number;
  sumRn?: string | number;
  avgRhm?: string | number;
  avgWs?: string | number;
  avgTca?: string | number;
  iscs?: string;
}

interface KmaVilageFcstItem {
  baseDate?: string;
  baseTime?: string;
  category?: string;
  fcstDate?: string;
  fcstTime?: string;
  fcstValue?: string | number;
}

interface KmaUltraSrtNcstItem {
  baseDate?: string;
  baseTime?: string;
  category?: string;
  obsrValue?: string | number;
}

/**
 * Build a KMA Open API URL cleanly without double-encoding `serviceKey`.
 * If `rawServiceKey` already contains `%`, it is used as-is; otherwise it is URI-encoded.
 */
export function buildKmaUrl(
  baseUrl: string,
  rawServiceKey: string,
  params: Record<string, string | number>,
): string {
  const trimmedKey = rawServiceKey.trim();
  const encodedKey = trimmedKey.includes('%')
    ? trimmedKey
    : encodeURIComponent(trimmedKey);

  const searchParams = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    searchParams.set(key, String(value));
  }

  return `${baseUrl}?serviceKey=${encodedKey}&${searchParams.toString()}`;
}

/**
 * Parse KMA precipitation text / number into millimeters (float).
 * Examples:
 * - '강수없음' -> 0
 * - '1mm 미만' -> 0.5
 * - '6.2mm' -> 6.2
 * - '30.0~50.0mm' -> 40
 * - '50.0mm 이상' -> 55
 */
export function parseKmaPrecipitationText(
  raw: string | number | null | undefined,
): number {
  if (raw === null || raw === undefined) {
    return 0;
  }

  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? Math.max(0, raw) : 0;
  }

  const text = raw.trim();
  if (!text || text === '-' || text === '강수없음' || text === '적설없음') {
    return 0;
  }

  if (text.includes('미만')) {
    return 0.5;
  }

  const rangeMatch = /(\d+(?:\.\d+)?)\s*~\s*(\d+(?:\.\d+)?)/.exec(text);
  if (rangeMatch) {
    const low = parseFloat(rangeMatch[1]);
    const high = parseFloat(rangeMatch[2]);
    if (Number.isFinite(low) && Number.isFinite(high)) {
      return Math.round(((low + high) / 2) * 10) / 10;
    }
  }

  const gteMatch = /(\d+(?:\.\d+)?)\s*mm\s*이상/.exec(text);
  if (gteMatch) {
    const base = parseFloat(gteMatch[1]);
    if (Number.isFinite(base)) {
      return base + 5;
    }
  }

  const numMatch = /(\d+(?:\.\d+)?)/.exec(text);
  if (numMatch) {
    const val = parseFloat(numMatch[1]);
    return Number.isFinite(val) ? Math.max(0, val) : 0;
  }

  return 0;
}

function parseOptionalNumber(
  raw: string | number | null | undefined,
): number | null {
  if (raw === null || raw === undefined) {
    return null;
  }
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : null;
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  const parsed = parseFloat(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function average(values: number[], fallback: number): number {
  if (values.length === 0) {
    return fallback;
  }
  const sum = values.reduce((acc, v) => acc + v, 0);
  return sum / values.length;
}

function modeNumber(values: number[], fallback: number): number {
  if (values.length === 0) {
    return fallback;
  }
  const counts = new Map<number, number>();
  let bestVal = values[0];
  let bestCount = 0;
  for (const val of values) {
    const next = (counts.get(val) ?? 0) + 1;
    counts.set(val, next);
    if (next > bestCount) {
      bestCount = next;
      bestVal = val;
    }
  }
  return bestVal;
}

function normalizeYmd(dateStr: string): string {
  return dateStr.replace(/-/g, '').trim();
}

function formatYmdToIso(ymd: string): string {
  const clean = normalizeYmd(ymd);
  return `${clean.slice(0, 4)}-${clean.slice(4, 6)}-${clean.slice(6, 8)}`;
}

@Injectable()
export class KmaWeatherService {
  private readonly logger = new Logger(KmaWeatherService.name);

  private getServiceKey(): string {
    const key = process.env.PUBLIC_DATA_PORTAL_KEY;
    if (!key || !key.trim()) {
      throw new Error(
        'PUBLIC_DATA_PORTAL_KEY environment variable is not configured.',
      );
    }
    return key.trim();
  }

  private async sleep(ms: number): Promise<void> {
    if (ms <= 0) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, ms));
  }

  private async fetchKmaItems<TItem>(
    url: string,
    maxRetries = 3,
  ): Promise<TItem[]> {
    const baseDelayMs = process.env.NODE_ENV === 'test' ? 5 : 500;
    let lastError: unknown;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const response = await fetch(url, {
          method: 'GET',
          headers: { Accept: 'application/json' },
          signal: AbortSignal.timeout(15000),
        });

        if (!response.ok) {
          const errText = await response.text().catch(() => '');
          throw new Error(`HTTP ${response.status}: ${errText}`);
        }

        const payload = (await response.json()) as KmaApiEnvelope<TItem>;
        const resultCode = payload.response?.header?.resultCode;
        const resultMsg = payload.response?.header?.resultMsg;

        if (resultCode === '03') {
          return [];
        }

        if (resultCode && resultCode !== '00') {
          throw new Error(`KMA API error (${resultCode}): ${resultMsg ?? ''}`);
        }

        const itemsNode = payload.response?.body?.items;
        if (!itemsNode || typeof itemsNode === 'string') {
          return [];
        }

        const rawItems = itemsNode.item;
        if (!rawItems) {
          return [];
        }

        return Array.isArray(rawItems) ? rawItems : [rawItems];
      } catch (error) {
        lastError = error;
        this.logger.warn(
          `KMA API request attempt ${attempt}/${maxRetries} failed: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
        if (attempt < maxRetries) {
          await this.sleep(baseDelayMs * attempt);
        }
      }
    }

    throw new Error(
      `KMA API request failed after ${maxRetries} attempts: ${
        lastError instanceof Error ? lastError.message : String(lastError)
      }`,
    );
  }

  /**
   * Fetch daily ASOS weather observations from KMA `AsosDalyInfoService/getWthrDataList`.
   * Retries up to 3 times on transient failures.
   */
  async fetchAsosDailyRange(
    startDt: string,
    endDt: string,
    stnId = '108',
  ): Promise<NormalizedDailyWeather[]> {
    const serviceKey = this.getServiceKey();
    const url = buildKmaUrl(KMA_ASOS_DAILY_URL, serviceKey, {
      pageNo: 1,
      numOfRows: 366,
      dataType: 'JSON',
      dataCd: 'ASOS',
      dateCd: 'DAY',
      startDt: normalizeYmd(startDt),
      endDt: normalizeYmd(endDt),
      stnIds: stnId,
    });

    const rawItems = await this.fetchKmaItems<KmaAsosRawItem>(url, 3);
    const results: NormalizedDailyWeather[] = [];

    for (const item of rawItems) {
      const drawDate = item.tm?.trim();
      if (!drawDate) {
        continue;
      }

      const rawAvg = parseOptionalNumber(item.avgTa);
      const rawMin = parseOptionalNumber(item.minTa);
      const rawMax = parseOptionalNumber(item.maxTa);

      if (rawAvg === null && rawMin === null && rawMax === null) {
        continue;
      }

      const minTemp = rawMin ?? rawAvg ?? rawMax ?? 0;
      const maxTemp = rawMax ?? rawAvg ?? rawMin ?? 0;
      const avgTemp = rawAvg ?? round1((minTemp + maxTemp) / 2);

      const precipitation = Math.max(0, parseOptionalNumber(item.sumRn) ?? 0);
      const avgHumidity = parseOptionalNumber(item.avgRhm) ?? 50;
      const avgWindSpeed = Math.max(0, parseOptionalNumber(item.avgWs) ?? 0);
      const avgCloudCover = parseOptionalNumber(item.avgTca);
      const phenomena = item.iscs?.trim() ? item.iscs.trim() : null;

      const skyCode = mapCloudCoverToSkyCode(avgCloudCover);
      const condition = classifyWeatherCondition({
        precipitation,
        skyCode,
        phenomena,
      });

      results.push({
        drawDate,
        stationId: item.stnId?.trim() || stnId,
        avgTemp,
        minTemp,
        maxTemp,
        precipitation,
        avgHumidity,
        avgWindSpeed,
        avgCloudCover,
        skyCode,
        condition,
        phenomena,
      });
    }

    return results;
  }

  /**
   * Fetch finalized ASOS daily weather for a specific Lotto episode's Saturday draw date
   * and upsert it into `prisma.episodeWeather`.
   */
  async syncEpisodeWeather(episode: number, stnId = '108') {
    const drawDate = episodeToDrawDate(episode);
    const ymd = normalizeYmd(drawDate);
    const records = await this.fetchAsosDailyRange(ymd, ymd, stnId);
    const record = records.find((r) => r.drawDate === drawDate) ?? records[0];

    if (!record) {
      throw new Error(
        `No ASOS daily weather record found for episode ${episode} (${drawDate}, station ${stnId}).`,
      );
    }

    return prisma.episodeWeather.upsert({
      where: { episode },
      create: {
        episode,
        drawDate: record.drawDate,
        stationId: record.stationId,
        avgTemp: record.avgTemp,
        minTemp: record.minTemp,
        maxTemp: record.maxTemp,
        precipitation: record.precipitation,
        avgHumidity: record.avgHumidity,
        avgWindSpeed: record.avgWindSpeed,
        avgCloudCover: record.avgCloudCover,
        skyCode: record.skyCode as WeatherSkyCode,
        condition: record.condition as WeatherConditionType,
        phenomena: record.phenomena,
      },
      update: {
        drawDate: record.drawDate,
        stationId: record.stationId,
        avgTemp: record.avgTemp,
        minTemp: record.minTemp,
        maxTemp: record.maxTemp,
        precipitation: record.precipitation,
        avgHumidity: record.avgHumidity,
        avgWindSpeed: record.avgWindSpeed,
        avgCloudCover: record.avgCloudCover,
        skyCode: record.skyCode as WeatherSkyCode,
        condition: record.condition as WeatherConditionType,
        phenomena: record.phenomena,
      },
    });
  }

  /**
   * Fetch Saturday's weather by combining KMA short-term forecast (`getVilageFcst`)
   * with ultra-short-term real-time observation (`getUltraSrtNcst`) for sudden rain/snow overrides.
   */
  async fetchTodaySaturdayWeather(
    dateYmd: string,
    nx = 60,
    ny = 127,
  ): Promise<TodaySaturdayWeather> {
    const serviceKey = this.getServiceKey();
    const cleanYmd = normalizeYmd(dateYmd);
    const drawDate = formatYmdToIso(cleanYmd);

    const fcstUrl = buildKmaUrl(KMA_VILAGE_FCST_URL, serviceKey, {
      pageNo: 1,
      numOfRows: 1000,
      dataType: 'JSON',
      base_date: cleanYmd,
      base_time: '0200',
      nx,
      ny,
    });

    let fcstItems = await this.fetchKmaItems<KmaVilageFcstItem>(fcstUrl, 3);
    if (fcstItems.length === 0) {
      const fallbackUrl = buildKmaUrl(KMA_VILAGE_FCST_URL, serviceKey, {
        pageNo: 1,
        numOfRows: 1000,
        dataType: 'JSON',
        base_date: cleanYmd,
        base_time: '0500',
        nx,
        ny,
      });
      fcstItems = await this.fetchKmaItems<KmaVilageFcstItem>(fallbackUrl, 3);
    }

    const todayFcst = fcstItems.filter((item) => item.fcstDate === cleanYmd);
    if (todayFcst.length === 0) {
      throw new Error(
        `No KMA short-term forecast items found for date ${cleanYmd} (nx=${nx}, ny=${ny}).`,
      );
    }

    const isDaytime = (fcstTime?: string) =>
      Boolean(fcstTime && fcstTime >= '0900' && fcstTime <= '1800');

    let tmn: number | null = null;
    let tmx: number | null = null;
    const allTemps: number[] = [];
    const daytimeTemps: number[] = [];
    const allHumidity: number[] = [];
    const daytimeHumidity: number[] = [];
    const allWind: number[] = [];
    const daytimeWind: number[] = [];
    const allSky: number[] = [];
    const daytimeSky: number[] = [];
    const forecastPtyCodes: number[] = [];
    let forecastPrecipSum = 0;

    for (const item of todayFcst) {
      const cat = item.category?.trim();
      const val = item.fcstValue;
      const daytime = isDaytime(item.fcstTime);

      if (cat === 'TMN') {
        const parsed = parseOptionalNumber(val);
        if (parsed !== null) tmn = parsed;
      } else if (cat === 'TMX') {
        const parsed = parseOptionalNumber(val);
        if (parsed !== null) tmx = parsed;
      } else if (cat === 'TMP') {
        const parsed = parseOptionalNumber(val);
        if (parsed !== null) {
          allTemps.push(parsed);
          if (daytime) daytimeTemps.push(parsed);
        }
      } else if (cat === 'REH') {
        const parsed = parseOptionalNumber(val);
        if (parsed !== null) {
          allHumidity.push(parsed);
          if (daytime) daytimeHumidity.push(parsed);
        }
      } else if (cat === 'WSD') {
        const parsed = parseOptionalNumber(val);
        if (parsed !== null) {
          allWind.push(parsed);
          if (daytime) daytimeWind.push(parsed);
        }
      } else if (cat === 'SKY') {
        const parsed = parseOptionalNumber(val);
        if (parsed !== null) {
          allSky.push(parsed);
          if (daytime) daytimeSky.push(parsed);
        }
      } else if (cat === 'PCP') {
        forecastPrecipSum += parseKmaPrecipitationText(val);
      } else if (cat === 'PTY') {
        const parsed = parseOptionalNumber(val);
        if (parsed !== null && parsed > 0) {
          forecastPtyCodes.push(parsed);
        }
      }
    }

    const minTemp = tmn ?? (allTemps.length > 0 ? Math.min(...allTemps) : 0);
    const maxTemp =
      tmx ?? (allTemps.length > 0 ? Math.max(...allTemps) : minTemp);
    const avgTemp = round1(
      average(
        daytimeTemps.length > 0 ? daytimeTemps : allTemps,
        (minTemp + maxTemp) / 2,
      ),
    );
    const avgHumidity = round1(
      average(daytimeHumidity.length > 0 ? daytimeHumidity : allHumidity, 50),
    );
    const avgWindSpeed = round1(
      average(daytimeWind.length > 0 ? daytimeWind : allWind, 0),
    );
    const dominantSky = modeNumber(
      daytimeSky.length > 0 ? daytimeSky : allSky,
      1,
    );
    const skyCode = mapForecastSkyNumberToSkyCode(dominantSky);

    // Fetch ultra-short-term real-time observation (09:00 KST) for sudden rain/snow override
    let realtimePtyCode = 0;
    let realtimeRain1h = 0;
    try {
      const ncstUrl = buildKmaUrl(KMA_ULTRA_SRT_NCST_URL, serviceKey, {
        pageNo: 1,
        numOfRows: 100,
        dataType: 'JSON',
        base_date: cleanYmd,
        base_time: '0900',
        nx,
        ny,
      });
      const ncstItems = await this.fetchKmaItems<KmaUltraSrtNcstItem>(
        ncstUrl,
        3,
      );
      for (const item of ncstItems) {
        if (item.category === 'PTY') {
          realtimePtyCode = parseOptionalNumber(item.obsrValue) ?? 0;
        } else if (item.category === 'RN1') {
          realtimeRain1h = parseKmaPrecipitationText(item.obsrValue);
        }
      }
    } catch (error) {
      this.logger.warn(
        `Ultra-short-term real-time weather fetch failed for ${cleanYmd}, continuing with forecast only: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }

    const precipitation = round1(Math.max(forecastPrecipSum, realtimeRain1h));
    const effectivePtyCode =
      realtimePtyCode > 0
        ? realtimePtyCode
        : forecastPtyCodes.length > 0
          ? modeNumber(forecastPtyCodes, 0)
          : undefined;

    const condition = classifyWeatherCondition({
      precipitation,
      skyCode,
      ptyCode: effectivePtyCode,
    });

    return {
      dateYmd: cleanYmd,
      drawDate,
      nx,
      ny,
      avgTemp,
      minTemp: round1(minTemp),
      maxTemp: round1(maxTemp),
      precipitation,
      avgHumidity,
      avgWindSpeed,
      skyCode,
      condition,
      realtimePtyCode,
      realtimeRain1h: round1(realtimeRain1h),
    };
  }
}
