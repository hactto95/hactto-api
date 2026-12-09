import { WeatherPatternService } from './weather-pattern.service';
import { prisma } from '../../../../libs/prisma';

jest.mock('../../../../libs/prisma', () => ({
  prisma: {
    episodeWeather: {
      findMany: jest.fn(),
    },
  },
}));

describe('WeatherPatternService', () => {
  let service: WeatherPatternService;
  let redisClientMock: { get: jest.Mock; set: jest.Mock; del: jest.Mock };

  beforeEach(() => {
    jest.clearAllMocks();
    redisClientMock = {
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue('OK'),
      del: jest.fn().mockResolvedValue(1),
    };
    service = new WeatherPatternService({
      getClient: () => redisClientMock,
    } as never);
  });

  it('aggregates weather conditions and seasons accurately and caches in Redis', async () => {
    (prisma.episodeWeather.findMany as jest.Mock).mockResolvedValue([
      {
        episode: 1150,
        drawDate: '2024-12-14',
        condition: 'SNOW',
        avgTemp: -2.1,
        precipitation: 3.4,
        winningNumber: {
          lt1WnNo: 3,
          lt2WnNo: 11,
          lt3WnNo: 19,
          lt4WnNo: 27,
          lt5WnNo: 33,
          lt6WnNo: 42,
        },
      },
      {
        episode: 1149,
        drawDate: '2024-07-13',
        condition: 'RAIN',
        avgTemp: 26.5,
        precipitation: 18.2,
        winningNumber: {
          lt1WnNo: 3,
          lt2WnNo: 12,
          lt3WnNo: 21,
          lt4WnNo: 28,
          lt5WnNo: 35,
          lt6WnNo: 44,
        },
      },
    ]);

    const res = await service.getWeatherPatterns();

    expect(res.totalWeatherEpisodes).toBe(2);
    expect(res.latestWeather?.episode).toBe(1150);
    expect(res.byCondition.ALL.topNumbers[0]).toEqual({
      ball: 3,
      count: 2,
      rate: 100,
    });
    expect(res.byCondition.SNOW.sampleCount).toBe(1);
    expect(res.byCondition.RAIN.sampleCount).toBe(1);
    expect(res.bySeason.WINTER.sampleCount).toBe(1);
    expect(res.bySeason.SUMMER.sampleCount).toBe(1);
    expect(redisClientMock.set).toHaveBeenCalledTimes(1);
  });
});
