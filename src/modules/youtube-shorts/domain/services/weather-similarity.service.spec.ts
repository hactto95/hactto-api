import {
  WeatherFeatureVector,
  classifyWeatherCondition,
  computeTopThreeCommonNumbers,
  computeWeatherSimilarity,
  drawDateToEpisode,
  episodeToDrawDate,
  getWeatherConditionKoreanLabel,
  mapCloudCoverToSkyCode,
  mapForecastSkyNumberToSkyCode,
  pickBestSimilarEpisode,
  pickTopSimilarEpisodes,
} from './weather-similarity.service';

describe('weather-similarity.service', () => {
  describe('episodeToDrawDate & drawDateToEpisode', () => {
    it('maps episode numbers to Saturday draw dates using UTC math', () => {
      expect(episodeToDrawDate(1)).toBe('2002-12-07');
      expect(episodeToDrawDate(2)).toBe('2002-12-14');
      expect(episodeToDrawDate(5)).toBe('2003-01-04');
      expect(episodeToDrawDate(1000)).toBe('2022-01-29');
    });

    it('throws for invalid episode numbers', () => {
      expect(() => episodeToDrawDate(0)).toThrow();
      expect(() => episodeToDrawDate(-5)).toThrow();
      expect(() => episodeToDrawDate(1.5)).toThrow();
    });

    it('maps valid Saturday draw dates back to episode numbers and rejects non-draw dates', () => {
      expect(drawDateToEpisode('2002-12-07')).toBe(1);
      expect(drawDateToEpisode('2002-12-14')).toBe(2);
      expect(drawDateToEpisode('2022-01-29')).toBe(1000);
      expect(drawDateToEpisode('2002-12-08')).toBeNull(); // Sunday
      expect(drawDateToEpisode('2002-11-30')).toBeNull(); // Before episode 1
      expect(drawDateToEpisode('invalid-date')).toBeNull();
      expect(drawDateToEpisode('2024-02-30')).toBeNull(); // Invalid calendar date
    });
  });

  describe('sky code & condition classification', () => {
    it('maps ASOS average cloud cover (0~10) to WeatherSkyCode', () => {
      expect(mapCloudCoverToSkyCode(0)).toBe('CLEAR');
      expect(mapCloudCoverToSkyCode(3.0)).toBe('CLEAR');
      expect(mapCloudCoverToSkyCode(5.0)).toBe('CLEAR');
      expect(mapCloudCoverToSkyCode(6.0)).toBe('PARTLY_CLOUDY');
      expect(mapCloudCoverToSkyCode(7.2)).toBe('PARTLY_CLOUDY');
      expect(mapCloudCoverToSkyCode(8.9)).toBe('PARTLY_CLOUDY');
      expect(mapCloudCoverToSkyCode(9.0)).toBe('OVERCAST');
      expect(mapCloudCoverToSkyCode(9.5)).toBe('OVERCAST');
      expect(mapCloudCoverToSkyCode(10)).toBe('OVERCAST');
      expect(mapCloudCoverToSkyCode(null)).toBe('PARTLY_CLOUDY');
      expect(mapCloudCoverToSkyCode(undefined)).toBe('PARTLY_CLOUDY');
    });

    it('maps KMA forecast SKY number (1/3/4) to WeatherSkyCode', () => {
      expect(mapForecastSkyNumberToSkyCode(1)).toBe('CLEAR');
      expect(mapForecastSkyNumberToSkyCode(3)).toBe('PARTLY_CLOUDY');
      expect(mapForecastSkyNumberToSkyCode(4)).toBe('OVERCAST');
    });

    it('classifies weather condition from precipitation, skyCode, phenomena, and ptyCode', () => {
      expect(
        classifyWeatherCondition({
          precipitation: 0,
          skyCode: 'CLEAR',
        }),
      ).toBe('CLEAR');

      expect(
        classifyWeatherCondition({
          precipitation: 0,
          skyCode: 'OVERCAST',
        }),
      ).toBe('CLOUDY');

      expect(
        classifyWeatherCondition({
          precipitation: 12.5,
          skyCode: 'OVERCAST',
        }),
      ).toBe('RAIN');

      expect(
        classifyWeatherCondition({
          precipitation: 3.2,
          skyCode: 'OVERCAST',
          phenomena: '{눈}0210-0530.',
        }),
      ).toBe('SNOW');

      expect(
        classifyWeatherCondition({
          precipitation: 0,
          skyCode: 'CLEAR',
          ptyCode: 1,
        }),
      ).toBe('RAIN');

      expect(
        classifyWeatherCondition({
          precipitation: 0,
          skyCode: 'OVERCAST',
          ptyCode: 3,
        }),
      ).toBe('SNOW');
    });

    it('returns Korean labels for weather conditions', () => {
      expect(getWeatherConditionKoreanLabel('CLEAR')).toBe('맑음');
      expect(getWeatherConditionKoreanLabel('CLOUDY')).toBe('흐림');
      expect(getWeatherConditionKoreanLabel('RAIN')).toBe('비');
      expect(getWeatherConditionKoreanLabel('SNOW')).toBe('눈');
    });
  });

  describe('computeWeatherSimilarity', () => {
    const rainySpringDay: WeatherFeatureVector = {
      avgTemp: 15,
      minTemp: 11,
      maxTemp: 18,
      precipitation: 12,
      avgHumidity: 80,
      avgWindSpeed: 3.0,
      skyCode: 'OVERCAST',
      condition: 'RAIN',
    };

    it('returns 100.0 for identical weather feature vectors', () => {
      expect(
        computeWeatherSimilarity(rainySpringDay, { ...rainySpringDay }),
      ).toBe(100.0);
    });

    it('scores a matching rainy 18C day significantly higher than a dry -5C snow day', () => {
      const similarRainyDay: WeatherFeatureVector = {
        avgTemp: 16,
        minTemp: 12,
        maxTemp: 19,
        precipitation: 10,
        avgHumidity: 78,
        avgWindSpeed: 2.8,
        skyCode: 'OVERCAST',
        condition: 'RAIN',
      };

      const coldSnowDay: WeatherFeatureVector = {
        avgTemp: -5,
        minTemp: -10,
        maxTemp: -1,
        precipitation: 0,
        avgHumidity: 35,
        avgWindSpeed: 6.5,
        skyCode: 'CLEAR',
        condition: 'SNOW',
      };

      const simHigh = computeWeatherSimilarity(rainySpringDay, similarRainyDay);
      const simLow = computeWeatherSimilarity(rainySpringDay, coldSnowDay);

      expect(simHigh).toBeGreaterThan(95);
      expect(simLow).toBeLessThan(65);
      expect(simHigh - simLow).toBeGreaterThan(30);
    });
  });

  describe('pickBestSimilarEpisode', () => {
    const target: WeatherFeatureVector = {
      avgTemp: 20,
      minTemp: 15,
      maxTemp: 25,
      precipitation: 0,
      avgHumidity: 55,
      avgWindSpeed: 2.0,
      skyCode: 'CLEAR',
      condition: 'CLEAR',
    };

    const candidates: Array<WeatherFeatureVector & { episode: number }> = [
      { ...target, episode: 500 }, // Rank 1 (100.0)
      { ...target, maxTemp: 26, episode: 400 }, // Rank 2
      { ...target, maxTemp: 27, episode: 300 }, // Rank 3
      { ...target, maxTemp: 28, episode: 200 }, // Rank 4
    ];

    it('returns null when candidates array is empty', () => {
      expect(pickBestSimilarEpisode(target, [])).toBeNull();
    });

    it('skips recently shown episodes within TOP 3 cooldown and picks highest unshown', () => {
      const result = pickBestSimilarEpisode(target, candidates, [500]);
      expect(result).not.toBeNull();
      expect(result?.matched.episode).toBe(400);
      expect(result?.rank).toBe(2);

      const result2 = pickBestSimilarEpisode(target, candidates, [500, 400]);
      expect(result2?.matched.episode).toBe(300);
      expect(result2?.rank).toBe(3);
    });

    it('falls back to rank 1 when all TOP 3 candidates were recently shown', () => {
      const result = pickBestSimilarEpisode(
        target,
        candidates,
        [500, 400, 300],
      );
      expect(result).not.toBeNull();
      expect(result?.matched.episode).toBe(500);
      expect(result?.rank).toBe(1);
      expect(result?.similarityPercent).toBe(100);
    });
  });

  describe('pickTopSimilarEpisodes & computeTopThreeCommonNumbers', () => {
    const target: WeatherFeatureVector = {
      avgTemp: 20,
      minTemp: 15,
      maxTemp: 25,
      precipitation: 0,
      avgHumidity: 55,
      avgWindSpeed: 2.0,
      skyCode: 'CLEAR',
      condition: 'CLEAR',
    };

    const candidates: Array<WeatherFeatureVector & { episode: number }> = [
      { ...target, episode: 500 }, // 100.0%
      { ...target, maxTemp: 26, episode: 400 },
      { ...target, maxTemp: 27, episode: 300 },
      { ...target, maxTemp: 28, episode: 200 },
      { ...target, maxTemp: 29, episode: 100 },
    ];

    it('pre-filters 8-week cooldown episodes and guarantees strict monotonic TOP 3 order (Rank 1 >= Rank 2 >= Rank 3)', () => {
      const top3 = pickTopSimilarEpisodes(target, candidates, [500], 3);
      expect(top3).toHaveLength(3);
      expect(top3.map((x) => x.matched.episode)).toEqual([400, 300, 200]);
      expect(top3.map((x) => x.rank)).toEqual([1, 2, 3]);
      expect(top3[0].similarityPercent).toBeGreaterThanOrEqual(
        top3[1].similarityPercent,
      );
      expect(top3[1].similarityPercent).toBeGreaterThanOrEqual(
        top3[2].similarityPercent,
      );
    });

    it('pads from remaining pool and preserves monotonic order when unshown candidates < 3', () => {
      const top3 = pickTopSimilarEpisodes(
        target,
        candidates.slice(0, 3),
        [500, 400],
        3,
      );
      expect(top3).toHaveLength(3);
      expect(top3[0].similarityPercent).toBeGreaterThanOrEqual(
        top3[1].similarityPercent,
      );
      expect(top3[1].similarityPercent).toBeGreaterThanOrEqual(
        top3[2].similarityPercent,
      );
    });

    it('computes numbers appearing in 2 or more TOP 3 episodes sorted by count desc then number asc', () => {
      const common = computeTopThreeCommonNumbers([
        [3, 7, 14, 21, 35, 42],
        [7, 14, 19, 25, 35, 44],
        [1, 7, 19, 28, 33, 42],
      ]);
      expect(common).toEqual([
        { number: 7, count: 3 },
        { number: 14, count: 2 },
        { number: 19, count: 2 },
        { number: 35, count: 2 },
        { number: 42, count: 2 },
      ]);
    });
  });
});
