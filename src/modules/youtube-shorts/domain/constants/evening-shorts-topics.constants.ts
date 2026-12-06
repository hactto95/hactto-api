export interface BacktestTopicItem {
  topicKey: string;
  title: string;
  hookQuestion: string;
  numbers: number[] | 'DYNAMIC_TOP_FREQ' | 'DYNAMIC_COLDEST_6';
  summaryHint: string;
}

export type FactcheckEvaluatorId =
  | 'CARRYOVER_WEEKLY'
  | 'CONSECUTIVE_PAIR_RATE'
  | 'SUM_GOLDEN_120_150'
  | 'ODD_EVEN_3_3_MOST_COMMON'
  | 'BONUS_NEXT_ROUND_CARRYOVER'
  | 'ALL_BIRTHDAY_1_31_RATE'
  | 'HIGH_LOW_3_3_RATE'
  | 'AC_VALUE_7_OR_HIGHER'
  | 'SAME_LAST_DIGIT_PAIR'
  | 'DECADE_40S_APPEARANCE'
  | 'ALL_ODD_OR_ALL_EVEN_RARE'
  | 'PRIME_COUNT_2_TO_3';

export interface FactcheckTopicItem {
  topicKey: string;
  mythTitle: string;
  question: string;
  evaluatorId: FactcheckEvaluatorId;
}

export const BACKTEST_TOPIC_POOL: readonly BacktestTopicItem[] = [
  {
    topicKey: 'bt-1-2-3-4-5-6',
    title: '1·2·3·4·5·6 연속 번호로 역대 전 회차 구매했다면?',
    hookQuestion: '1, 2, 3, 4, 5, 6으로 20년 내내 샀다면 몇 번 당첨됐을까?',
    numbers: [1, 2, 3, 4, 5, 6],
    summaryHint: '연속 초저번호 조합의 실제 역대 적중 결과',
  },
  {
    topicKey: 'bt-top-frequent-6',
    title: '역대 최다 출현 번호 TOP 6만 모아 샀다면?',
    hookQuestion: '역대 가장 많이 나온 6개 번호로 전 회차를 샀다면?',
    numbers: 'DYNAMIC_TOP_FREQ',
    summaryHint: '누적 최다 출현 6번호 조합의 역대 백테스트',
  },
  {
    topicKey: 'bt-all-odd-golden',
    title: '올(ALL) 홀수 조합으로 역대 전 회차 샀다면?',
    hookQuestion: '6개 전부 홀수만 찍으면 진짜 불리할까?',
    numbers: [3, 11, 19, 27, 35, 43],
    summaryHint: '올홀수 균등 분산 조합의 역대 성적',
  },
  {
    topicKey: 'bt-all-even-golden',
    title: '올(ALL) 짝수 조합으로 역대 전 회차 샀다면?',
    hookQuestion: '6개 전부 짝수 조합은 역대 몇 등까지 나왔을까?',
    numbers: [4, 12, 20, 28, 36, 44],
    summaryHint: '올짝수 균등 분산 조합의 역대 성적',
  },
  {
    topicKey: 'bt-birthday-1-31',
    title: '생일 번호(1~31) 안에서만 골라 샀다면?',
    hookQuestion: '가족 생일 번호(1~31)로만 찍으면 당첨 횟수는?',
    numbers: [3, 7, 12, 18, 24, 31],
    summaryHint: '31 이하 생일 구간 한정 조합 백테스트',
  },
  {
    topicKey: 'bt-same-last-digit-7',
    title: '끝수 7 몰빵(7·17·27·37) 포함 조합의 결과는?',
    hookQuestion: '행운의 숫자 7 끝수를 4개나 넣으면 역대 성적은?',
    numbers: [7, 14, 17, 27, 37, 42],
    summaryHint: '7 끝수 집중 조합의 역대 당첨 검증',
  },
  {
    topicKey: 'bt-all-primes',
    title: '6개 모두 소수(Prime)로만 구성했다면?',
    hookQuestion: '수학의 소수 6개로만 로또를 샀다면 몇 번 맞았을까?',
    numbers: [2, 7, 13, 19, 31, 43],
    summaryHint: '순수 소수 조합의 역대 시뮬레이션',
  },
  {
    topicKey: 'bt-golden-balance-138',
    title: '총합 138 · 홀짝 3:3 황금 밸런스 조합 백테스트',
    hookQuestion: '통계상 가장 완벽한 황금 비율 조합은 역대 몇 번 당첨?',
    numbers: [6, 14, 21, 27, 33, 37],
    summaryHint: '역대 평균 총합 138·홀짝 3:3 표준 조합',
  },
  {
    topicKey: 'bt-high-numbers-30s-40s',
    title: '30번대·40번대 고번호 몰빵 조합 백테스트',
    hookQuestion: '고번호(30~45)만 6개 찍으면 역대 몇 번 당첨될까?',
    numbers: [31, 34, 37, 40, 42, 45],
    summaryHint: '고번호 집중 극한 조합 백테스트',
  },
  {
    topicKey: 'bt-coldest-6',
    title: '현재 최장기 미출현 콜드볼 TOP 6 조합 백테스트',
    hookQuestion: '지금 가장 오래 안 나온 6개 번호, 과거엔 얼마나 맞았을까?',
    numbers: 'DYNAMIC_COLDEST_6',
    summaryHint: '현재 장기 미출현 6번호의 역대 당첨 이력',
  },
  {
    topicKey: 'bt-multiples-of-7',
    title: '7의 배수(7·14·21·28·35·42)로만 샀다면?',
    hookQuestion: '7의 배수 6개로 역대 전 회차를 샀다면 결과는?',
    numbers: [7, 14, 21, 28, 35, 42],
    summaryHint: '7의 배수 등차 조합의 역대 성적',
  },
  {
    topicKey: 'bt-diagonal-slip',
    title: '로또 용지 대각선 일직선(1·9·17·25·33·41) 조합은?',
    hookQuestion: '로또 용지에 대각선 한 줄로 마킹하면 역대 몇 번 당첨?',
    numbers: [1, 9, 17, 25, 33, 41],
    summaryHint: '7×7 용지 대각선 패턴의 역대 백테스트',
  },
] as const;

export const FACTCHECK_TOPIC_POOL: readonly FactcheckTopicItem[] = [
  {
    topicKey: 'fc-carryover-weekly',
    mythTitle: '직전 회차 번호(이월수)는 매주 최소 1개 나온다?',
    question: '지난주 당첨번호 중 1개 이상이 이번 주에 또 나올 확률은?',
    evaluatorId: 'CARRYOVER_WEEKLY',
  },
  {
    topicKey: 'fc-consecutive-often',
    mythTitle: '연속번호(예: 14·15)는 절반 이상 회차에서 나온다?',
    question: '연속번호가 포함되는 회차는 진짜 절반이 넘을까?',
    evaluatorId: 'CONSECUTIVE_PAIR_RATE',
  },
  {
    topicKey: 'fc-sum-120-150',
    mythTitle: '1등 번호 총합은 120~150 구간이 절반 이상이다?',
    question: '황금 총합 구간(120~150)에서 1등이 진짜 절반 넘게 나올까?',
    evaluatorId: 'SUM_GOLDEN_120_150',
  },
  {
    topicKey: 'fc-odd-even-3-3',
    mythTitle: '홀짝 비율 3:3이 역대 가장 많이 나온다?',
    question: '홀수 3개 · 짝수 3개 조합이 진짜 1위 비율일까?',
    evaluatorId: 'ODD_EVEN_3_3_MOST_COMMON',
  },
  {
    topicKey: 'fc-bonus-carryover',
    mythTitle: '지난주 보너스볼은 다음 주에 잘 나온다?',
    question: '보너스볼이 바로 다음 회차 당첨번호로 나올 확률은?',
    evaluatorId: 'BONUS_NEXT_ROUND_CARRYOVER',
  },
  {
    topicKey: 'fc-birthday-only-1-31',
    mythTitle: '1~31 생일 번호만으로 1등이 나온 적은 거의 없다?',
    question: '6개 전부 31 이하(생일 구간)로만 1등이 나온 비율은?',
    evaluatorId: 'ALL_BIRTHDAY_1_31_RATE',
  },
  {
    topicKey: 'fc-high-low-3-3',
    mythTitle: '저번호(1~22)·고번호(23~45) 3:3이 제일 많다?',
    question: '저고 비율 3:3은 역대 전체 회차 중 몇 %일까?',
    evaluatorId: 'HIGH_LOW_3_3_RATE',
  },
  {
    topicKey: 'fc-ac-value-7-plus',
    mythTitle: '1등 조합의 AC값은 대부분 7 이상이다?',
    question: '복잡도 지수 AC값 7 이상이 역대 1등의 대부분일까?',
    evaluatorId: 'AC_VALUE_7_OR_HIGHER',
  },
  {
    topicKey: 'fc-same-last-digit',
    mythTitle: '같은 끝수(동끝수)가 1쌍 이상 나오는 게 정상이다?',
    question: '1등 번호에 같은 끝수가 2개 이상 겹치는 비율은?',
    evaluatorId: 'SAME_LAST_DIGIT_PAIR',
  },
  {
    topicKey: 'fc-40s-appearance',
    mythTitle: '40번대 번호는 절반 이상 회차에서 최소 1개 나온다?',
    question: '40~45번 구간 번호가 1개 이상 출현하는 회차 비율은?',
    evaluatorId: 'DECADE_40S_APPEARANCE',
  },
  {
    topicKey: 'fc-all-odd-or-even',
    mythTitle: '올홀수·올짝수 1등은 역대 5%도 안 된다?',
    question: '6개 전부 홀수 또는 짝수로 1등이 나온 비율은 몇 %일까?',
    evaluatorId: 'ALL_ODD_OR_ALL_EVEN_RARE',
  },
  {
    topicKey: 'fc-prime-2-to-3',
    mythTitle: '소수(2·3·5·7...)는 매회 2~3개 포함되는 경우가 절반 이상?',
    question: '1등 번호 중 소수가 2~3개 들어가는 비율은 진짜 절반 이상일까?',
    evaluatorId: 'PRIME_COUNT_2_TO_3',
  },
] as const;
