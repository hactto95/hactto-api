import {
  BACKTEST_TOPIC_POOL,
  FACTCHECK_TOPIC_POOL,
} from '../constants/evening-shorts-topics.constants';
import {
  EveningShortsDataService,
  HistoricalDrawRow,
  pickNextTopicByKey,
} from './evening-shorts-data.service';

describe('EveningShortsDataService', () => {
  const service = new EveningShortsDataService();

  const sampleDraws: HistoricalDrawRow[] = [
    { episode: 1201, numbers: [1, 2, 3, 4, 5, 6], bonus: 7 },
    { episode: 1202, numbers: [6, 12, 18, 24, 30, 36], bonus: 42 },
    { episode: 1203, numbers: [7, 14, 21, 28, 35, 42], bonus: 1 },
    { episode: 1204, numbers: [3, 11, 19, 27, 35, 43], bonus: 14 },
    { episode: 1205, numbers: [7, 14, 20, 27, 35, 44], bonus: 9 },
  ];

  it('computes HOT TOP 5, COLD TOP 5 drought counts, and decade summary without store data', () => {
    const trend = service.computeWeeklyTrendData(sampleDraws);

    expect(trend.latestEpisode).toBe(1205);
    expect(trend.hotTop5).toHaveLength(5);
    expect(trend.hotTop5[0]).toEqual({ number: 35, count: 3 });
    expect(trend.coldTop5).toHaveLength(5);
    // Number 8 never appeared across all 5 draws -> droughtRounds = 5
    expect(trend.coldTop5[0].droughtRounds).toBe(5);
    expect(trend.decadeSummary).toHaveLength(5);
    expect(JSON.stringify(trend)).not.toContain('shopName');
  });

  it('rotates topicKey pools without repeats and resets cycle cleanly after exhaustion', () => {
    const miniPool = [
      { topicKey: 't-1' },
      { topicKey: 't-2' },
      { topicKey: 't-3' },
    ];
    expect(pickNextTopicByKey(miniPool, [])).toEqual({
      topic: { topicKey: 't-1' },
      cycle: 1,
    });
    expect(pickNextTopicByKey(miniPool, ['t-1', 't-2'])).toEqual({
      topic: { topicKey: 't-3' },
      cycle: 1,
    });
    expect(pickNextTopicByKey(miniPool, ['t-1', 't-2', 't-3'])).toEqual({
      topic: { topicKey: 't-1' },
      cycle: 2,
    });
  });

  it('runs historical extreme backtest accurately for static and dynamic pools', () => {
    const seqTopic = BACKTEST_TOPIC_POOL.find(
      (t) => t.topicKey === 'bt-1-2-3-4-5-6',
    )!;
    const res = service.runExtremeBacktest(seqTopic, sampleDraws);
    expect(res.totalEpisodesTested).toBe(5);
    expect(res.win1).toBe(1);
    expect(res.bestRankLabel).toBe('1등');
    expect(res.totalWins).toBe(1);

    const topFreqTopic = BACKTEST_TOPIC_POOL.find(
      (t) => t.topicKey === 'bt-top-frequent-6',
    )!;
    const dynRes = service.runExtremeBacktest(topFreqTopic, sampleDraws);
    expect(dynRes.numbers).toHaveLength(6);
  });

  it('computes real DB percentages and verdicts for factcheck topics', () => {
    const carryoverTopic = FACTCHECK_TOPIC_POOL.find(
      (t) => t.topicKey === 'fc-carryover-weekly',
    )!;
    const res = service.computeFactcheckResult(carryoverTopic, sampleDraws);
    expect(res.totalEpisodes).toBe(4);
    expect(res.matchedCount).toBe(3); // 1201->1202(6), 1202->1203(none), 1203->1204(35), 1204->1205(27,35)
    expect(res.actualPercent).toBe(75);
    expect(res.verdict).toBe('O');
  });

  it('selects highest-matching algorithm MVP and handles empty candidates safely', () => {
    const mvp = service.selectAlgorithmMvp({
      prevEpisode: 1205,
      targetEpisode: 1206,
      prevWinningNumbers: [7, 14, 20, 27, 35, 44],
      prevBonusNumber: 9,
      candidates: [
        {
          algorithmType: 'SUM_BALANCE',
          algorithmName: '총합 밸런스',
          tier: 'STANDARD',
          numbers: [1, 2, 7, 14, 30, 40],
        },
        {
          algorithmType: 'MCMC_PREMIUM',
          algorithmName: 'MCMC 프리미엄',
          tier: 'PREMIUM',
          numbers: [7, 14, 20, 29, 31, 41],
        },
      ],
    });
    expect(mvp.mvpAlgorithmName).toBe('MCMC 프리미엄');
    expect(mvp.matchCount).toBe(3);
    expect(mvp.isFallback).toBe(false);

    const fallback = service.selectAlgorithmMvp({
      prevEpisode: 1205,
      targetEpisode: 1206,
      prevWinningNumbers: [7, 14, 20, 27, 35, 44],
      prevBonusNumber: 9,
      candidates: [],
    });
    expect(fallback.isFallback).toBe(true);
  });

  it('computes quantitative weekly anomaly report with Z-score, Markov, Hazard, and top watched tags', () => {
    const anomaly = service.computeWeeklyAnomalyData(sampleDraws, 1206);

    expect(anomaly.targetEpisode).toBe(1206);
    expect(anomaly.latestEpisode).toBe(1205);
    expect(anomaly.totalEpisodes).toBe(5);
    // 1201 ([1,2,3,4,5,6]) is an extreme anomaly (LOW_SUM, DECADE_CLUSTER, EXTREME_HIGH_LOW, LOW_AC, CONSECUTIVE_CLUSTER)
    expect(anomaly.anomalyCount).toBeGreaterThanOrEqual(1);
    expect(anomaly.baseRatePercent).toBeGreaterThan(0);
    expect(
      anomaly.thisWeekProbability.theoreticalAnomalyPercent +
        anomaly.thisWeekProbability.theoreticalNormalPercent,
    ).toBeCloseTo(100, 1);
    expect(anomaly.cycleStats.lastAnomalyEpisode).not.toBeNull();
    expect(anomaly.topWatchedTags).toHaveLength(3);
    expect(anomaly.thisWeekProbability.markovSampleLabel).toMatch(
      /^\d+\/\d+회$/,
    );
    expect(anomaly.thisWeekProbability.hazardSampleLabel).toMatch(
      /^\d+\/\d+회$/,
    );
  });
});
