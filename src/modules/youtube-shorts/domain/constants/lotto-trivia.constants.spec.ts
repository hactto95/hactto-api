import {
  LOTTO_TRIVIA_QUESTIONS,
  shuffleTriviaOptionsBalanced,
} from './lotto-trivia.constants';

describe('shuffleTriviaOptionsBalanced', () => {
  it('distributes answer indices evenly across all 820 trivia questions without losing options', () => {
    const counts: Record<number, number> = { 0: 0, 1: 0, 2: 0, 3: 0 };

    for (const q of LOTTO_TRIVIA_QUESTIONS) {
      const shuffled = shuffleTriviaOptionsBalanced(q, 1);
      expect(shuffled.options).toHaveLength(q.options.length);
      expect([...shuffled.options].sort()).toEqual([...q.options].sort());

      const answerIdx = shuffled.options.indexOf(shuffled.answer);
      expect(answerIdx).toBeGreaterThanOrEqual(0);
      counts[answerIdx] = (counts[answerIdx] || 0) + 1;
    }

    // 820 / 4 = 205 each (within ±2 tolerance)
    expect(counts[0]).toBeGreaterThanOrEqual(203);
    expect(counts[0]).toBeLessThanOrEqual(207);
    expect(counts[1]).toBeGreaterThanOrEqual(203);
    expect(counts[1]).toBeLessThanOrEqual(207);
    expect(counts[2]).toBeGreaterThanOrEqual(203);
    expect(counts[2]).toBeLessThanOrEqual(207);
    expect(counts[3]).toBeGreaterThanOrEqual(203);
    expect(counts[3]).toBeLessThanOrEqual(207);
  });

  it('preserves O/X ordering for binary O/X questions', () => {
    const oxQuestion = {
      id: 'ox-001',
      type: 'MULTIPLE_CHOICE' as const,
      category: 'KOREA_LOTTO' as const,
      categoryLabel: '국내 로또',
      difficulty: '쉬움' as const,
      question: '테스트 O/X',
      options: ['O', 'X'],
      answer: 'O',
      funFactTitle: '테스트',
      explanation: '테스트',
    };
    const result = shuffleTriviaOptionsBalanced(oxQuestion, 1);
    expect(result.options).toEqual(['O', 'X']);
  });
});
