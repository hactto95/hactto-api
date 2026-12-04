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
});
