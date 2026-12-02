import 'dotenv/config';
import { prisma } from '../src/libs/prisma';
import {
  WeatherConditionType,
  WeatherSkyCode,
} from '../src/generated/prisma/client';
import {
  KmaWeatherService,
  NormalizedDailyWeather,
} from '../src/modules/youtube-shorts/infrastructure/services/kma-weather.service';
import { episodeToDrawDate } from '../src/modules/youtube-shorts/domain/services/weather-similarity.service';

const STATION_ID = '108'; // Seoul ASOS station
const UPSERT_BATCH_SIZE = 20;

function getYesterdayKstYmd(): string {
  const nowKstMs = Date.now() + 9 * 60 * 60 * 1000;
  const yesterdayKst = new Date(nowKstMs - 24 * 60 * 60 * 1000);
  const year = yesterdayKst.getUTCFullYear();
  const month = String(yesterdayKst.getUTCMonth() + 1).padStart(2, '0');
  const day = String(yesterdayKst.getUTCDate()).padStart(2, '0');
  return `${year}${month}${day}`;
}

async function upsertBatch(
  entries: Array<{ episode: number; record: NormalizedDailyWeather }>,
): Promise<void> {
  for (let i = 0; i < entries.length; i += UPSERT_BATCH_SIZE) {
    const chunk = entries.slice(i, i + UPSERT_BATCH_SIZE);
    await prisma.$transaction(
      chunk.map(({ episode, record }) =>
        prisma.episodeWeather.upsert({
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
        }),
      ),
    );
  }
}

async function main() {
  const kmaWeatherService = new KmaWeatherService();
  const yesterdayKstYmd = getYesterdayKstYmd();

  const missingEpisodes = await prisma.winningNumber.findMany({
    where: {
      isDrawn: true,
      episodeWeather: null,
    },
    select: { episode: true },
    orderBy: { episode: 'asc' },
  });

  if (missingEpisodes.length === 0) {
    console.log(
      '[backfill-episode-weather] All drawn episodes already have EpisodeWeather records.',
    );
    return;
  }

  console.log(
    `[backfill-episode-weather] Found ${missingEpisodes.length} drawn episodes missing EpisodeWeather.`,
  );

  // Group missing episodes by calendar year of their Saturday draw date
  const episodesByYear = new Map<number, Map<string, number>>();
  for (const { episode } of missingEpisodes) {
    const drawDate = episodeToDrawDate(episode);
    const year = Number(drawDate.slice(0, 4));
    let yearMap = episodesByYear.get(year);
    if (!yearMap) {
      yearMap = new Map<string, number>();
      episodesByYear.set(year, yearMap);
    }
    yearMap.set(drawDate, episode);
  }

  const sortedYears = Array.from(episodesByYear.keys()).sort((a, b) => a - b);
  let totalSaved = 0;
  let totalMissing = 0;

  for (const year of sortedYears) {
    const dateToEpisode = episodesByYear.get(year)!;
    const startDt = year === 2002 ? '20021207' : `${year}0101`;
    const rawEndDt = `${year}1231`;
    const endDt = rawEndDt > yesterdayKstYmd ? yesterdayKstYmd : rawEndDt;

    if (startDt > endDt) {
      console.log(
        `[backfill-episode-weather] Year ${year}: skipped (startDt ${startDt} > yesterday KST ${endDt}).`,
      );
      totalMissing += dateToEpisode.size;
      continue;
    }

    console.log(
      `[backfill-episode-weather] Fetching ASOS ${startDt}~${endDt} for ${dateToEpisode.size} episode(s)...`,
    );

    const dailyRecords = await kmaWeatherService.fetchAsosDailyRange(
      startDt,
      endDt,
      STATION_ID,
    );

    const toUpsert: Array<{ episode: number; record: NormalizedDailyWeather }> =
      [];
    for (const record of dailyRecords) {
      const episode = dateToEpisode.get(record.drawDate);
      if (episode !== undefined) {
        toUpsert.push({ episode, record });
      }
    }

    if (toUpsert.length > 0) {
      await upsertBatch(toUpsert);
    }

    const unmatchedCount = dateToEpisode.size - toUpsert.length;
    totalSaved += toUpsert.length;
    totalMissing += unmatchedCount;

    console.log(
      `[backfill-episode-weather] Year ${year}: saved=${toUpsert.length}, missing=${unmatchedCount}`,
    );
  }

  console.log(
    `[backfill-episode-weather] Completed. totalSaved=${totalSaved}, totalMissing=${totalMissing}`,
  );
}

main()
  .catch((error) => {
    console.error('[backfill-episode-weather] Fatal error:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
