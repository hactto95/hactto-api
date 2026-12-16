import { NumberMentionAggregatorService } from './number-mention-aggregator.service';

describe('NumberMentionAggregatorService', () => {
  let service: NumberMentionAggregatorService;

  beforeEach(() => {
    service = new NumberMentionAggregatorService();
  });

  it('counts at most 1 vote per unique user even if the same user spams #7 50 times', () => {
    const spamMessages = Array.from({ length: 50 }, () => ({
      userId: 'user-spam',
      content: '이번주 #7 #7 #7 꼭 나옵니다 #7',
      messageType: 'TEXT',
    }));

    const result = service.aggregateTopNumbers(spamMessages, 5);

    expect(result).toEqual([{ number: 7, uniqueUsers: 1 }]);
  });

  it('combines #hashtag mentions and LOTTO_SHARE metadata accurately across multiple users', () => {
    const messages = [
      {
        userId: 'u1',
        content: '저는 #7 이랑 #12 좋아보여요',
        messageType: 'TEXT',
      },
      {
        userId: 'u1',
        content: '내 조합 공유합니다',
        messageType: 'LOTTO_SHARE',
        metadata: { numbers: [7, 12, 23, 31, 40, 45] },
      },
      {
        userId: 'u2',
        content: '#7 강력 추천',
        messageType: 'TEXT',
      },
      {
        userId: 'u3',
        content: '공유',
        messageType: 'LOTTO_SHARE',
        metadata: { numbers: [7, 12, 19, 28, 33, 45] },
      },
      {
        userId: null,
        content: 'AI 요약 #7 #12 #45',
        messageType: 'AI_DAILY_SUMMARY',
      },
    ];

    const result = service.aggregateTopNumbers(messages, 5);

    expect(result).toEqual([
      { number: 7, uniqueUsers: 3 },
      { number: 12, uniqueUsers: 2 },
      { number: 45, uniqueUsers: 2 },
      { number: 19, uniqueUsers: 1 },
      { number: 23, uniqueUsers: 1 },
    ]);
  });

  it('ignores out-of-range numbers like #0, #46, #100 and embedded hashes like foo#7', () => {
    const messages = [
      {
        userId: 'u1',
        content: '#0 #46 #99 #456 foo#7 #1 #45',
        messageType: 'TEXT',
      },
      {
        userId: 'u2',
        content: 'lotto share with invalid values',
        messageType: 'LOTTO_SHARE',
        metadata: { numbers: [0, -1, 46, 1.5, '7', 1] },
      },
    ];

    const result = service.aggregateTopNumbers(messages, 5);

    expect(result).toEqual([
      { number: 1, uniqueUsers: 2 },
      { number: 45, uniqueUsers: 1 },
    ]);
  });

  it('sorts top 5 deterministically by uniqueUsers desc then number asc', () => {
    const messages = [
      { userId: 'u1', content: '#30 #20 #10 #5 #3 #1', messageType: 'TEXT' },
      { userId: 'u2', content: '#20 #5 #10', messageType: 'TEXT' },
      { userId: 'u3', content: '#20', messageType: 'TEXT' },
    ];

    const result = service.aggregateTopNumbers(messages, 5);

    expect(result).toEqual([
      { number: 20, uniqueUsers: 3 },
      { number: 5, uniqueUsers: 2 },
      { number: 10, uniqueUsers: 2 },
      { number: 1, uniqueUsers: 1 },
      { number: 3, uniqueUsers: 1 },
    ]);
  });
});
