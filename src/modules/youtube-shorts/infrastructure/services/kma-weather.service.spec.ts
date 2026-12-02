import {
  KmaWeatherService,
  buildKmaUrl,
  parseKmaPrecipitationText,
} from './kma-weather.service';

jest.mock('../../../../libs/prisma', () => ({
  prisma: {
    episodeWeather: {
      upsert: jest.fn(),
    },
  },
}));

import { prisma } from '../../../../libs/prisma';

describe('KmaWeatherService', () => {
  let service: KmaWeatherService;
  const originalEnv = process.env;
  const originalFetch = global.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env = {
      ...originalEnv,
      NODE_ENV: 'test',
      PUBLIC_DATA_PORTAL_KEY: 'raw+test/key==',
    };
    service = new KmaWeatherService();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  describe('buildKmaUrl', () => {
    it('encodes raw serviceKey and avoids double-encoding already-encoded keys', () => {
      const urlFromRaw = buildKmaUrl(
        'https://apis.data.go.kr/1360000/AsosDalyInfoService/getWthrDataList',
        'abc+def/ghi==',
        { dataType: 'JSON', stnIds: '108' },
      );
      expect(urlFromRaw).toContain('serviceKey=abc%2Bdef%2Fghi%3D%3D');
      expect(urlFromRaw).toContain('dataType=JSON');
      expect(urlFromRaw).toContain('stnIds=108');

      const urlFromEncoded = buildKmaUrl(
        'https://apis.data.go.kr/1360000/AsosDalyInfoService/getWthrDataList',
        'abc%2Bdef%2Fghi%3D%3D',
        { dataType: 'JSON' },
      );
      expect(urlFromEncoded).toContain('serviceKey=abc%2Bdef%2Fghi%3D%3D');
      expect(urlFromEncoded).not.toContain('%252B');
    });
  });

  describe('parseKmaPrecipitationText', () => {
    it('parses all KMA precipitation text formats accurately', () => {
      expect(parseKmaPrecipitationText('강수없음')).toBe(0);
      expect(parseKmaPrecipitationText('')).toBe(0);
      expect(parseKmaPrecipitationText(null)).toBe(0);
      expect(parseKmaPrecipitationText(undefined)).toBe(0);
      expect(parseKmaPrecipitationText('1mm 미만')).toBe(0.5);
      expect(parseKmaPrecipitationText('1.0mm 미만')).toBe(0.5);
      expect(parseKmaPrecipitationText('6.2mm')).toBe(6.2);
      expect(parseKmaPrecipitationText('30.0~50.0mm')).toBe(40);
      expect(parseKmaPrecipitationText('50.0mm 이상')).toBe(55);
      expect(parseKmaPrecipitationText(12.3)).toBe(12.3);
    });
  });

  describe('fetchAsosDailyRange', () => {
    it('parses AsosDalyInfoService JSON items and handles empty sumRn/avgTca safely', async () => {
      const mockFetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          response: {
            header: { resultCode: '00', resultMsg: 'NORMAL_SERVICE' },
            body: {
              items: {
                item: [
                  {
                    stnId: '108',
                    tm: '2024-03-02',
                    avgTa: '1.2',
                    minTa: '-3.5',
                    maxTa: '5.8',
                    sumRn: '',
                    avgRhm: '54.0',
                    avgWs: '2.4',
                    avgTca: '',
                    iscs: '',
                  },
                  {
                    stnId: '108',
                    tm: '2024-03-09',
                    avgTa: '8.4',
                    minTa: '3.1',
                    maxTa: '14.2',
                    sumRn: '12.5',
                    avgRhm: '82.0',
                    avgWs: '3.1',
                    avgTca: '9.2',
                    iscs: '{비}0800-1500.',
                  },
                ],
              },
            },
          },
        }),
      });
      global.fetch = mockFetch as unknown as typeof fetch;

      const records = await service.fetchAsosDailyRange(
        '20240301',
        '20240310',
        '108',
      );

      expect(mockFetch).toHaveBeenCalledTimes(1);
      const calledUrl = mockFetch.mock.calls[0][0] as string;
      expect(calledUrl).toContain(
        'https://apis.data.go.kr/1360000/AsosDalyInfoService/getWthrDataList',
      );
      expect(calledUrl).toContain('dataType=JSON');
      expect(calledUrl).toContain('dataCd=ASOS');
      expect(calledUrl).toContain('dateCd=DAY');
      expect(calledUrl).toContain('stnIds=108');

      expect(records).toHaveLength(2);
      expect(records[0]).toEqual({
        drawDate: '2024-03-02',
        stationId: '108',
        avgTemp: 1.2,
        minTemp: -3.5,
        maxTemp: 5.8,
        precipitation: 0,
        avgHumidity: 54.0,
        avgWindSpeed: 2.4,
        avgCloudCover: null,
        skyCode: 'PARTLY_CLOUDY',
        condition: 'CLOUDY',
        phenomena: null,
      });

      expect(records[1]).toEqual({
        drawDate: '2024-03-09',
        stationId: '108',
        avgTemp: 8.4,
        minTemp: 3.1,
        maxTemp: 14.2,
        precipitation: 12.5,
        avgHumidity: 82.0,
        avgWindSpeed: 3.1,
        avgCloudCover: 9.2,
        skyCode: 'OVERCAST',
        condition: 'RAIN',
        phenomena: '{비}0800-1500.',
      });
    });

    it('retries up to 3 times on transient HTTP/network failures before throwing', async () => {
      const mockFetch = jest
        .fn()
        .mockRejectedValueOnce(new Error('ETIMEDOUT'))
        .mockResolvedValueOnce({
          ok: false,
          status: 503,
          text: async () => 'Service Unavailable',
        })
        .mockRejectedValueOnce(new Error('ECONNRESET'));

      global.fetch = mockFetch as unknown as typeof fetch;

      await expect(
        service.fetchAsosDailyRange('20240301', '20240310'),
      ).rejects.toThrow(/KMA API request failed after 3 attempts/);
      expect(mockFetch).toHaveBeenCalledTimes(3);
    });
  });

  describe('syncEpisodeWeather', () => {
    it('fetches episode drawDate from ASOS and upserts into prisma.episodeWeather', async () => {
      const mockFetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          response: {
            header: { resultCode: '00', resultMsg: 'NORMAL_SERVICE' },
            body: {
              items: {
                item: [
                  {
                    stnId: '108',
                    tm: '2002-12-07',
                    avgTa: '2.5',
                    minTa: '-1.0',
                    maxTa: '6.0',
                    sumRn: '0',
                    avgRhm: '60',
                    avgWs: '1.8',
                    avgTca: '2.0',
                    iscs: '',
                  },
                ],
              },
            },
          },
        }),
      });
      global.fetch = mockFetch as unknown as typeof fetch;

      (prisma.episodeWeather.upsert as jest.Mock).mockResolvedValue({
        episode: 1,
        drawDate: '2002-12-07',
      });

      const saved = await service.syncEpisodeWeather(1);
      expect(saved).toEqual({ episode: 1, drawDate: '2002-12-07' });
      expect(prisma.episodeWeather.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { episode: 1 },
          create: expect.objectContaining({
            episode: 1,
            drawDate: '2002-12-07',
            stationId: '108',
            skyCode: 'CLEAR',
            condition: 'CLEAR',
          }),
        }),
      );
    });
  });

  describe('fetchTodaySaturdayWeather', () => {
    it('combines getVilageFcst with getUltraSrtNcst and overrides condition when realtime PTY > 0', async () => {
      const mockFetch = jest.fn().mockImplementation(async (url: string) => {
        if (url.includes('/getVilageFcst')) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              response: {
                header: { resultCode: '00', resultMsg: 'NORMAL_SERVICE' },
                body: {
                  items: {
                    item: [
                      {
                        fcstDate: '20260404',
                        fcstTime: '0600',
                        category: 'TMN',
                        fcstValue: '10.0',
                      },
                      {
                        fcstDate: '20260404',
                        fcstTime: '1500',
                        category: 'TMX',
                        fcstValue: '20.0',
                      },
                      {
                        fcstDate: '20260404',
                        fcstTime: '0900',
                        category: 'TMP',
                        fcstValue: '14',
                      },
                      {
                        fcstDate: '20260404',
                        fcstTime: '1200',
                        category: 'TMP',
                        fcstValue: '18',
                      },
                      {
                        fcstDate: '20260404',
                        fcstTime: '1500',
                        category: 'TMP',
                        fcstValue: '20',
                      },
                      {
                        fcstDate: '20260404',
                        fcstTime: '0900',
                        category: 'REH',
                        fcstValue: '60',
                      },
                      {
                        fcstDate: '20260404',
                        fcstTime: '1200',
                        category: 'REH',
                        fcstValue: '50',
                      },
                      {
                        fcstDate: '20260404',
                        fcstTime: '0900',
                        category: 'WSD',
                        fcstValue: '2.0',
                      },
                      {
                        fcstDate: '20260404',
                        fcstTime: '1200',
                        category: 'WSD',
                        fcstValue: '3.0',
                      },
                      {
                        fcstDate: '20260404',
                        fcstTime: '0900',
                        category: 'SKY',
                        fcstValue: '3',
                      },
                      {
                        fcstDate: '20260404',
                        fcstTime: '1200',
                        category: 'SKY',
                        fcstValue: '3',
                      },
                      {
                        fcstDate: '20260404',
                        fcstTime: '1500',
                        category: 'SKY',
                        fcstValue: '1',
                      },
                      {
                        fcstDate: '20260404',
                        fcstTime: '1200',
                        category: 'PCP',
                        fcstValue: '강수없음',
                      },
                    ],
                  },
                },
              },
            }),
          };
        }

        if (url.includes('/getUltraSrtNcst')) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              response: {
                header: { resultCode: '00', resultMsg: 'NORMAL_SERVICE' },
                body: {
                  items: {
                    item: [
                      { category: 'PTY', obsrValue: '1' }, // Sudden rain!
                      { category: 'RN1', obsrValue: '3.5' },
                    ],
                  },
                },
              },
            }),
          };
        }

        throw new Error(`Unexpected URL: ${url}`);
      });

      global.fetch = mockFetch as unknown as typeof fetch;

      const weather = await service.fetchTodaySaturdayWeather('20260404');

      expect(mockFetch).toHaveBeenCalledTimes(2);
      const urls = mockFetch.mock.calls.map((c) => c[0] as string);
      expect(
        urls.some((u) =>
          u.includes(
            'https://apis.data.go.kr/1360000/VilageFcstInfoService_2.0/getVilageFcst',
          ),
        ),
      ).toBe(true);
      expect(
        urls.some((u) =>
          u.includes(
            'https://apis.data.go.kr/1360000/VilageFcstInfoService_2.0/getUltraSrtNcst',
          ),
        ),
      ).toBe(true);

      expect(weather.drawDate).toBe('2026-04-04');
      expect(weather.minTemp).toBe(10);
      expect(weather.maxTemp).toBe(20);
      expect(weather.avgTemp).toBe(17.3);
      expect(weather.avgHumidity).toBe(55);
      expect(weather.avgWindSpeed).toBe(2.5);
      expect(weather.skyCode).toBe('PARTLY_CLOUDY');
      expect(weather.condition).toBe('RAIN'); // Overridden by realtime PTY=1
      expect(weather.precipitation).toBe(3.5);
      expect(weather.realtimePtyCode).toBe(1);
      expect(weather.realtimeRain1h).toBe(3.5);
    });
  });
});
