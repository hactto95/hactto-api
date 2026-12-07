import { SlackNotifierService } from './slack-notifier.service';

describe('SlackNotifierService', () => {
  let service: SlackNotifierService;
  const originalFetch = global.fetch;
  const originalWebhook = process.env.SLACK_WEBHOOK_URL;
  const originalAppUrl = process.env.APP_URL;

  beforeEach(() => {
    service = new SlackNotifierService();
    process.env.SLACK_WEBHOOK_URL = 'https://hooks.slack.com/services/test';
    process.env.APP_URL = 'https://hactto.com';
    (global as any).fetch = jest.fn().mockResolvedValue({ ok: true });
  });

  afterEach(() => {
    global.fetch = originalFetch;
    if (originalWebhook === undefined) delete process.env.SLACK_WEBHOOK_URL;
    else process.env.SLACK_WEBHOOK_URL = originalWebhook;
    if (originalAppUrl === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = originalAppUrl;
  });

  it('builds /system admin deep links with optional tab', () => {
    expect(service.buildAdminUrl()).toBe('https://hactto.com/system');
    expect(service.buildAdminUrl('AI_POSTS')).toBe(
      'https://hactto.com/system?tab=AI_POSTS',
    );
  });

  it('includes /system?tab=AI_POSTS retry link in notifyAiPostFailed', async () => {
    await service.notifyAiPostFailed(1200, 'Timeout after 3 attempts', {
      postType: 'WEEKLY_KNOWHOW',
      model: 'gemini-3.8-flash',
      attempts: 3,
    });

    const body = JSON.parse((global.fetch as jest.Mock).mock.calls[0][1].body);
    const actionsBlock = body.blocks.find((b: any) => b.type === 'actions');
    expect(actionsBlock).toBeDefined();
    expect(actionsBlock.elements[0].url).toBe(
      'https://hactto.com/system?tab=AI_POSTS',
    );
  });

  it('includes post link and /system?tab=AI_POSTS link in notifyAiPostPublished', async () => {
    await service.notifyAiPostPublished({
      round: 1200,
      title: '테스트 리포트',
      postId: 99,
      postType: 'QUANT_ANALYSIS',
    });

    const body = JSON.parse((global.fetch as jest.Mock).mock.calls[0][1].body);
    const actionsBlock = body.blocks.find((b: any) => b.type === 'actions');
    const urls = actionsBlock.elements.map((e: any) => e.url);
    expect(urls).toContain('https://hactto.com/dashboard/board?postId=99');
    expect(urls).toContain('https://hactto.com/system?tab=AI_POSTS');
  });

  it('includes /system link in notifyAdminLogin and /system?tab=users in notifyUserSignup', async () => {
    await service.notifyAdminLogin({ ip: '1.2.3.4', userId: 'admin' });
    const loginBody = JSON.parse(
      (global.fetch as jest.Mock).mock.calls[0][1].body,
    );
    expect(
      loginBody.blocks.find((b: any) => b.type === 'actions').elements[0].url,
    ).toBe('https://hactto.com/system');

    await service.notifyUserSignup({
      id: 'u1',
      email: 'a@b.com',
      nickname: 'tester',
    });
    const signupBody = JSON.parse(
      (global.fetch as jest.Mock).mock.calls[1][1].body,
    );
    expect(
      signupBody.blocks.find((b: any) => b.type === 'actions').elements[0].url,
    ).toBe('https://hactto.com/system?tab=users');
  });

  it('builds /system?tab=YOUTUBE_SHORTS&jobId=... mobile deep links', () => {
    expect(service.buildAdminUrl('YOUTUBE_SHORTS', { jobId: 'job-123' })).toBe(
      'https://hactto.com/system?tab=YOUTUBE_SHORTS&jobId=job-123',
    );
  });

  it('sends Slack review notification with mobile deep link on notifyShortsJobCreated', async () => {
    const ok = await service.notifyShortsJobCreated({
      jobId: 'job-abc',
      episode: 1205,
      dayType: 'MON_EVENING_TREND',
      title: '이번 주 장기 미출현 TOP 5',
      scheduledUploadAt: '2026-12-07T09:00:00.000Z',
    });

    expect(ok).toBe(true);
    const body = JSON.parse((global.fetch as jest.Mock).mock.calls[0][1].body);
    const actionsBlock = body.blocks.find((b: any) => b.type === 'actions');
    expect(actionsBlock.elements[0].url).toBe(
      'https://hactto.com/system?tab=YOUTUBE_SHORTS&jobId=job-abc',
    );
  });

  it('sends Slack upload success with YouTube Shorts URL, admin deep link, and 07:00 related video note for FRI_PREMIUM_ANALYSIS', async () => {
    const ok = await service.notifyShortsUploadResult({
      jobId: 'job-fri-pm',
      episode: 1205,
      dayType: 'FRI_PREMIUM_ANALYSIS',
      title: '게임 E PREMIUM 심층 해부',
      success: true,
      youtubeVideoId: 'vid-pm-999',
      linkedMorningVideoId: 'vid-am-007',
    });

    expect(ok).toBe(true);
    const body = JSON.parse((global.fetch as jest.Mock).mock.calls[0][1].body);
    const sectionText = body.blocks[0].text.text;
    expect(sectionText).toContain('https://youtube.com/shorts/vid-am-007');
    const urls = body.blocks[1].elements.map((e: any) => e.url);
    expect(urls).toContain('https://youtube.com/shorts/vid-pm-999');
    expect(urls).toContain(
      'https://hactto.com/system?tab=YOUTUBE_SHORTS&jobId=job-fri-pm',
    );
  });

  it('sends Slack failure alert on upload or generation failure', async () => {
    await service.notifyShortsUploadResult({
      jobId: 'job-fail',
      episode: 1205,
      dayType: 'TUE_EVENING_BACKTEST',
      title: '백테스트 실패',
      success: false,
      githubRunId: 'run-42',
      errorMessage: 'FFmpeg error',
    });

    const uploadFailBody = JSON.parse(
      (global.fetch as jest.Mock).mock.calls[0][1].body,
    );
    expect(uploadFailBody.text).toContain('업로드 실패');
    expect(
      uploadFailBody.blocks.find((b: any) => b.type === 'actions').elements[0]
        .url,
    ).toBe('https://hactto.com/system?tab=YOUTUBE_SHORTS&jobId=job-fail');

    await service.notifyShortsGenerationFailed({
      episode: 1205,
      dayType: 'FRI_PREMIUM_ANALYSIS',
      errorMessage: 'FRI_RECOMMEND missing',
    });
    const genFailBody = JSON.parse(
      (global.fetch as jest.Mock).mock.calls[1][1].body,
    );
    expect(genFailBody.text).toContain('생성 실패');
    expect(
      genFailBody.blocks.find((b: any) => b.type === 'actions').elements[0].url,
    ).toBe('https://hactto.com/system?tab=YOUTUBE_SHORTS');
  });

  it('sends Slack delay alert when Saturday winning number draw is delayed', async () => {
    const okPrimary = await service.notifyWinningNumberDrawDelayed({
      expectedEpisode: 1206,
      lastDrawnEpisode: 1205,
      attempts: 15,
      phase: 'PRIMARY',
    });
    expect(okPrimary).toBe(true);
    const primaryBody = JSON.parse(
      (global.fetch as jest.Mock).mock.calls[0][1].body,
    );
    expect(primaryBody.text).toContain('1206');
    expect(primaryBody.text).toContain('갱신 지연');
    expect(
      primaryBody.blocks.find((b: any) => b.type === 'actions').elements[0].url,
    ).toBe('https://hactto.com/system?tab=SYSTEM');

    const okLate = await service.notifyWinningNumberDrawDelayed({
      expectedEpisode: 1206,
      lastDrawnEpisode: 1205,
      attempts: 10,
      phase: 'LATE_RETRY',
    });
    expect(okLate).toBe(true);
    const lateBody = JSON.parse(
      (global.fetch as jest.Mock).mock.calls[1][1].body,
    );
    expect(lateBody.text).toContain('최종 경보');
  });
});
