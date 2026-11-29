import type { QuizQuestion } from '../lotto-trivia.constants';

/**
 * 테마 2: 추첨 과학, 물리 법칙 & 로또 수리·확률·통계 (SCIENCE_MATH) - 205문항
 * - 서브도메인:
 *   1) 추첨기 공학·유체역학
 *   2) 로또 볼 물리·보안 과학
 *   3) 로또 조합론과 등수별 확률
 *   4) 확률론과 통계 법칙
 *   5) 번호 패턴과 수리 통계학
 *   6) 난수 알고리즘과 시뮬레이션 과학
 */
export const SCIENCE_MATH_QUESTIONS: QuizQuestion[] = [
  // =========================================================================
  // 0. 기존 SCIENCE_RULE & MATH_FUN 보존 문항 (sm-001 ~ sm-040)
  // =========================================================================
  {
    id: 'sm-001',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '추첨기 공학·유체역학',
    difficulty: '보통',
    question:
      '대한민국 로또 6/45 추첨 방송에서 사용하고 있는 프랑스 아카니스(Akanis)사의 공기 혼합 방식 추첨기 모델 이름은 [ㅁㅁㅁ]이다.',
    options: ['비너스', '아폴로', '할로겐', '매그넘'],
    answer: '비너스',
    acceptedAnswers: ['비너스', 'Venus', 'venus', '비너스추첨기'],
    funFactTitle: '강력한 공기 제트로 공을 섞는 프랑스제 비너스(Venus) 추첨기!',
    explanation:
      '초기에는 독일제 할로겐 추첨기를 사용하다가 제262회차부터는 프랑스 아카니스 테크놀로지사의 비너스(Venus) 추첨기 3대(본 추첨용 1대, 예비용 2대)를 사용하고 있습니다.',
  },
  {
    id: 'sm-002',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 볼 물리·보안 과학',
    difficulty: '보통',
    question:
      '로또 6/45 추첨에 사용되는 공 1개의 지름은 45mm이며, 무게는 탁구공(2.7g)보다 조금 더 무거운 약 ㅁg이다.',
    options: ['2', '4', '10', '25'],
    answer: '4',
    acceptedAnswers: ['4', '4g', '4그램'],
    funFactTitle: '지름 45mm, 무게 4g, 허용 오차는 불과 ±0.05g 이내!',
    explanation:
      '추첨의 공정성을 위해 모든 공은 지름 45mm, 무게 4g의 발포 폴리우레탄 재질로 제작되며, 매주 방송 전 경찰관과 참관인 입회하에 전자저울로 무게와 크기를 정밀 측정합니다.',
  },
  {
    id: 'sm-003',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 볼 물리·보안 과학',
    difficulty: '보통',
    question:
      '로또 추첨 볼은 부딪혀도 깨지지 않고 탄성과 무게가 균일해야 합니다. 로또 추첨 볼의 주된 소재는 무엇일까요?',
    options: [
      '발포 폴리우레탄 (고밀도 스펀지 수지)',
      '강화 유리',
      '천연 나무',
      '알루미늄 합금',
    ],
    answer: '발포 폴리우레탄 (고밀도 스펀지 수지)',
    funFactTitle: '속이 빈 플라스틱이 아니라 속이 꽉 찬 발포 폴리우레탄!',
    explanation:
      '과거 할로겐 추첨기는 속이 빈 고무공을 썼으나, 비너스 추첨기는 속이 꽉 찬 발포 폴리우레탄 공을 사용해 장시간 부딪혀도 찌그러지거나 무게 중심이 변하지 않습니다.',
  },
  {
    id: 'sm-004',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 볼 물리·보안 과학',
    difficulty: '매니아',
    question:
      '로또 추첨 볼 정중앙 내부에는 외부에서 보이지 않지만 위·변조 방지와 번호 자동 인식을 위해 초소형 전자칩인 [ㅁㅁㅁㅁ] 태그가 내장되어 있다.',
    options: ['RFID', 'GPS', 'WIFI', 'LED'],
    answer: 'RFID',
    acceptedAnswers: ['RFID', 'rfid'],
    funFactTitle: '공 한가운데 숨겨진 RFID 무선 인식 칩!',
    explanation:
      '공을 만들 때 정중앙에 극소형 RFID 칩을 넣어 성형합니다. 추첨 전 전용 리더기로 1번부터 45번까지 고유 암호 코드를 대조해 외부인이 공을 바꿔치기하는 것을 원천 봉쇄합니다.',
  },
  {
    id: 'sm-005',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 볼 물리·보안 과학',
    difficulty: '보통',
    question:
      '생방송 추첨 직전, 경찰관과 방청객이 직접 추첨에 사용할 볼 세트를 고르기 위해 준비되어 있는 로또 볼 가방은 총 ㅁ세트이다.',
    options: ['1', '3', '5', '10'],
    answer: '5',
    acceptedAnswers: ['5', '5세트', '다섯'],
    funFactTitle:
      '봉인된 5개의 볼 세트 가방 중 현장에서 무작위로 추첨용/예비용 선택!',
    explanation:
      '매주 추첨 방송 전 엄격히 봉인·검수된 5세트의 볼 가방 중 방청객이 현장에서 직접 1세트를 추첨용으로, 1세트를 예비용으로 무작위 선정합니다.',
  },
  {
    id: 'sm-006',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 볼 물리·보안 과학',
    difficulty: '쉬움',
    question:
      '대한민국 로또 6/45에서 1번부터 10번까지의 공은 어떤 색상으로 칠해져 있을까요?',
    options: [
      '노란색 (Yellow)',
      '파란색 (Blue)',
      '빨간색 (Red)',
      '초록색 (Green)',
    ],
    answer: '노란색 (Yellow)',
    funFactTitle: '1~10번은 행운의 노란색 볼!',
    explanation:
      '한국 로또 볼 색상은 1~10번 노란색, 11~20번 파란색, 21~30번 빨간색, 31~40번 회색(검정), 41~45번 초록색의 5개 구간으로 나뉩니다.',
  },
  {
    id: 'sm-007',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 볼 물리·보안 과학',
    difficulty: '쉬움',
    question:
      '대한민국 로또 6/45에서 11번부터 20번까지의 공은 어떤 색상일까요?',
    options: [
      '파란색 (Blue)',
      '노란색 (Yellow)',
      '빨간색 (Red)',
      '회색 (Gray)',
    ],
    answer: '파란색 (Blue)',
    funFactTitle: '11~20번 구간은 시원한 파란색 볼!',
    explanation:
      '시청자가 TV 화면에서 공이 나오는 순간 번호 대역을 직관적으로 알아볼 수 있도록 10단위마다 서로 다른 보색 계열 색상을 배정했습니다.',
  },
  {
    id: 'sm-008',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 볼 물리·보안 과학',
    difficulty: '쉬움',
    question:
      '대한민국 로또 6/45에서 다른 색상 구간은 모두 10개씩의 번호를 가지지만, 유일하게 5개의 번호(41~45번)만 속해 있는 볼의 색상은?',
    options: [
      '초록색 (Green)',
      '보라색 (Purple)',
      '주황색 (Orange)',
      '노란색 (Yellow)',
    ],
    answer: '초록색 (Green)',
    funFactTitle: '41~45번 단 5개만 존재하는 희귀한 초록색 볼!',
    explanation:
      '41번부터 45번까지는 단 5개뿐인 초록색 구간입니다. 따라서 한 회차에서 초록색 공이 3개 이상 동시에 나오는 경우는 확률적으로 매우 드뭅니다.',
  },
  {
    id: 'sm-009',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 볼 물리·보안 과학',
    difficulty: '보통',
    question:
      '로또 공이 회전할 때 6번과 9번을 헷갈리지 않도록 숫자 아래에 밑줄이 그어져 있습니다. 그런데 공 한 개에는 같은 숫자가 총 몇 군데에 인쇄되어 있을까요?',
    options: ['2군데', '6군데', '12군데', '24군데'],
    answer: '12군데',
    funFactTitle: '카메라가 어느 각도에서 찍어도 숫자가 보이도록 12면에 인쇄!',
    explanation:
      '공이 트레이에 멈췄을 때 어느 방향을 향하든 방송 카메라와 참관인이 즉시 숫자를 읽을 수 있도록 구면의 12군데에 숫자가 정밀 인쇄되어 있습니다.',
  },
  {
    id: 'sm-010',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 볼 물리·보안 과학',
    difficulty: '보통',
    question:
      '로또 영수증(감열지)을 지갑 속에 오래 두거나 다리미·라이터 열을 가하면 글씨가 까맣게 변합니다. 그 이유는 무엇일까요?',
    options: [
      '잉크로 인쇄하는 것이 아니라 열에 반응하는 화학 코팅 용지(감열지)이기 때문',
      '위조 방지용 자외선 잉크가 녹기 때문',
      '종이 속에 자석 가루가 들어 있기 때문',
      '공기 중의 산소와 반응하기 때문',
    ],
    answer:
      '잉크로 인쇄하는 것이 아니라 열에 반응하는 화학 코팅 용지(감열지)이기 때문',
    funFactTitle: '로또 단말기에는 잉크가 없다! 열로 글씨를 새기는 감열지!',
    explanation:
      '빠른 인쇄와 고장 방지를 위해 열에 반응하는 감열지를 사용합니다. 따라서 당첨 티켓을 코팅기(열 코팅)에 넣으면 영수증 전체가 새까맣게 타버리니 절대 주의해야 합니다!',
  },
  {
    id: 'sm-011',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '추첨기 공학·유체역학',
    difficulty: '매니아',
    question:
      '비너스 추첨기 상단의 추출구에서 송풍구 공기가 빠르게 흐르면서 압력이 낮아져 공이 위로 빨려 올라가는 유체역학 원리는 무엇일까요?',
    options: [
      '베르누이 정리 및 벤투리 효과 (Venturi Effect)',
      '아르키메데스의 부력 원리',
      '도플러 효과',
      '파스칼의 원리',
    ],
    answer: '베르누이 정리 및 벤투리 효과 (Venturi Effect)',
    funFactTitle: 'Hactto 3D 추첨기에도 구현된 벤투리(Venturi) 공기역학 원리!',
    explanation:
      '유체의 속력이 빨라지면 압력이 낮아진다는 베르누이 정리(벤투리 효과)에 의해 추출관 입구의 기압 차가 발생하면서 4g짜리 로또 볼이 추출 트랩으로 포획됩니다.',
  },
  {
    id: 'sm-012',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 볼 물리·보안 과학',
    difficulty: '쉬움',
    question:
      '로또 판매점에 비치된 OMR 마킹 용지(슬립) 1장에는 A부터 E까지 최대 ㅁ게임을 동시에 마킹할 수 있다.',
    options: ['3', '5', '6', '10'],
    answer: '5',
    acceptedAnswers: ['5', '5게임', '다섯'],
    funFactTitle: 'A, B, C, D, E 총 5게임(5,000원)이 한 장의 슬립!',
    explanation:
      '로또 슬립지 한 장은 A~E의 5개 게임 구역으로 구성되어 있으며, 수동·자동·반자동(일부만 마킹 후 자동 선택)을 자유롭게 섞어서 구매할 수 있습니다.',
  },
  {
    id: 'sm-013',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '난수 알고리즘과 시뮬레이션 과학',
    difficulty: '쉬움',
    question:
      '내가 마킹한 번호 중 일부(예: 2~3개)만 직접 고르고, 나머지 번호는 단말기 컴퓨터가 무작위로 채워주도록 구매하는 방식을 무엇이라고 할까요?',
    options: ['반자동', '수동', '완전자동', '이월선택'],
    answer: '반자동',
    funFactTitle: '내가 좋아하는 고정수 + 컴퓨터의 행운을 합치는 반자동!',
    explanation:
      '6개 미만의 번호를 마킹한 뒤 [자동선택] 칸에 함께 마킹하면, 내가 고른 번호는 고정하고 부족한 개수만 단말기가 난수로 채워주는 반자동 방식으로 발권됩니다.',
  },
  {
    id: 'sm-014',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '추첨기 공학·유체역학',
    difficulty: '매니아',
    question:
      '한국 로또 초기(제1회~제261회)에 사용되었던 독일제 투명 아크릴 구형 추첨기로, 두 개의 회전 날개가 공을 물리적으로 섞어주던 추첨기 이름은?',
    options: [
      '할로겐 (Halogen)',
      '비너스 (Venus)',
      '토네이도 (Tornado)',
      '쥬피터 (Jupiter)',
    ],
    answer: '할로겐 (Halogen)',
    funFactTitle: '초기 로또의 상징이었던 독일 핀란(WinTV)사의 할로겐 추첨기!',
    explanation:
      '1기 로또 시절에는 회전 막대가 공을 섞고 아래쪽으로 공이 떨어지는 할로겐 추첨기를 사용했으며, 2기(제262회)부터 공기 혼합식 비너스 추첨기로 교체되었습니다.',
  },
  {
    id: 'sm-015',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 볼 물리·보안 과학',
    difficulty: '쉬움',
    question:
      '로또 용지 우측 상단에 인쇄된 정사각형 모양의 격자 바코드로, 스마트폰 카메라로 비추면 즉시 당첨 여부를 확인할 수 있는 코드는?',
    options: ['QR 코드', 'RFID 태그', '모스 부호', '홀로그램 스티커'],
    answer: 'QR 코드',
    funFactTitle: '회차, 구매 번호, 고유 검증 번호가 담긴 QR 코드!',
    explanation:
      '용지 상단의 QR 코드에는 회차와 구매 조합 정보가 담겨 있어 일일이 번호를 대조하지 않아도 1초 만에 당첨 등수를 확인할 수 있습니다.',
  },
  {
    id: 'sm-016',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 볼 물리·보안 과학',
    difficulty: '매니아',
    question:
      '1980년 미국 펜실베이니아 복권 추첨 조작 사건(The Triple Six Fix)에서 범인들이 특정 숫자(4와 6)만 위로 떠오르게 하기 위해 다른 모든 공에 몰래 주입한 물질은?',
    options: ['흰색 라텍스 페인트 (주사기로 주입)', '수은', '철가루', '설탕물'],
    answer: '흰색 라텍스 페인트 (주사기로 주입)',
    funFactTitle: '주사기로 흰 페인트를 넣어 공을 무겁게 만든 희대의 사건!',
    explanation:
      '방송 진행자 닉 페리 일당이 4번과 6번을 제외한 공에 흰색 페인트를 주입해 무겁게 만들어 6-6-6이 뽑히게 조작했다가 발각되었습니다. 이 사건 이후 전 세계 모든 복권 추첨에서 방송 직전 전자저울 정밀 계량이 의무화되었습니다.',
  },
  {
    id: 'sm-017',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 조합론과 등수별 확률',
    difficulty: '보통',
    question:
      '45개의 숫자 중 순서와 상관없이 6개의 숫자를 고르는 로또 6/45의 전체 조합 경우의 수는 총 [ㅁ,145,060]가지이다.',
    options: ['4', '6', '8', '10'],
    answer: '8',
    acceptedAnswers: ['8', '8,145,060', '8145060'],
    funFactTitle: '45C6 = 8,145,060가지! 약 814만 분의 1의 확률!',
    explanation:
      '(45 × 44 × 43 × 42 × 41 × 40) ÷ (6 × 5 × 4 × 3 × 2 × 1) = 8,145,060가지입니다. 모든 조합을 1,000원씩 다 사려면 81억 4,506만 원이 필요합니다.',
  },
  {
    id: 'sm-018',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 조합론과 등수별 확률',
    difficulty: '쉬움',
    question:
      '로또 6/45에서 2등에 당첨되기 위한 정확한 번호 일치 조건은 무엇일까요?',
    options: [
      '1등 당첨번호 6개 중 5개 일치 + 보너스 볼 1개 일치',
      '1등 당첨번호 6개 중 5개만 일치',
      '1등 당첨번호 6개 중 4개 일치 + 보너스 볼 1개 일치',
      '보너스 볼을 포함해 아무거나 6개 일치',
    ],
    answer: '1등 당첨번호 6개 중 5개 일치 + 보너스 볼 1개 일치',
    funFactTitle: '보너스 볼은 오직 2등과 3등을 가리기 위해서만 존재한다!',
    explanation:
      '본 번호 5개를 맞혔을 때 나머지 1개가 보너스 볼과 일치하면 2등(확률 1/1,357,510), 일치하지 않으면 3등(확률 1/35,724)이 됩니다. 4등이나 5등 판정에는 보너스 볼이 적용되지 않습니다.',
  },
  {
    id: 'sm-019',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 조합론과 등수별 확률',
    difficulty: '쉬움',
    question:
      '로또 6/45에서 고정 당첨금 5,000원을 받는 5등에 당첨되려면 본 번호 6개 중 ㅁ개가 일치해야 한다.',
    options: ['2', '3', '4', '5'],
    answer: '3',
    acceptedAnswers: ['3', '3개', '세개'],
    funFactTitle: '본 번호 3개 일치 시 5등(5,000원), 확률은 약 45분의 1!',
    explanation:
      '본 번호 3개가 일치하면 5등(5,000원, 확률 1/45), 4개가 일치하면 4등(50,000원, 확률 1/733)의 고정 당첨금을 받습니다.',
  },
  {
    id: 'sm-020',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '번호 패턴과 수리 통계학',
    difficulty: '보통',
    question:
      '1부터 45까지의 모든 자연수를 전부 더하면 총합은 ㅁㅁㅁㅁ이 된다.',
    options: ['990', '1035', '1080', '1125'],
    answer: '1035',
    acceptedAnswers: ['1035', '1,035'],
    funFactTitle: '가우스의 덧셈 공식: 45 × 46 ÷ 2 = 1,035!',
    explanation:
      '1부터 45까지의 합은 1,035이며, 공 1개의 평균값은 23입니다. 따라서 공 6개를 뽑았을 때 이론적인 평균 총합은 23 × 6 = 138이 됩니다!',
  },
  {
    id: 'sm-021',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '번호 패턴과 수리 통계학',
    difficulty: '보통',
    question:
      '로또 번호 6개의 합계(총합)가 가질 수 있는 이론상 최솟값(1+2+3+4+5+6)은 21이고, 최댓값(40+41+42+43+44+45)은 ㅁㅁㅁ이다.',
    options: ['240', '255', '265', '270'],
    answer: '255',
    acceptedAnswers: ['255'],
    funFactTitle: '최소 합계 21과 최대 합계 255의 정중앙이 바로 평균 합계 138!',
    explanation:
      '(21 + 255) ÷ 2 = 138입니다. 실제 역대 로또 당첨번호에서도 총합이 100~175 사이에 분포하는 경우가 전체의 약 70% 이상을 차지합니다.',
  },
  {
    id: 'sm-022',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '번호 패턴과 수리 통계학',
    difficulty: '보통',
    question:
      '1부터 45까지의 숫자 중 홀수는 23개, 짝수는 ㅁㅁ개로 홀수가 짝수보다 1개 더 많다.',
    options: ['21', '22', '23', '24'],
    answer: '22',
    acceptedAnswers: ['22', '22개'],
    funFactTitle:
      '홀수 23개 vs 짝수 22개! 그래서 홀짝 3:3과 4:2가 가장 흔하다!',
    explanation:
      '1로 시작해 45(홀수)로 끝나기 때문에 홀수가 23개, 짝수가 22개입니다. 이 때문에 6개를 뽑을 때 홀수 3개:짝수 3개 조합이 약 33%로 가장 높은 비중을 차지합니다.',
  },
  {
    id: 'sm-023',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '번호 패턴과 수리 통계학',
    difficulty: '보통',
    question:
      'Hactto의 당첨통계 차트에서도 다루는 [AC값(Arithmetic Complexity, 산술적 복잡도)]이 10으로 만점이 나왔다는 것은 어떤 의미일까요?',
    options: [
      '6개 번호 사이의 모든 두 수의 차이값(총 15쌍)이 단 하나도 겹치지 않고 모두 다르다',
      '6개 번호가 모두 연속된 숫자(예: 1, 2, 3, 4, 5, 6)이다',
      '6개 번호가 모두 소수(Prime Number)이다',
      '6개 번호의 합계가 정확히 100이다',
    ],
    answer:
      '6개 번호 사이의 모든 두 수의 차이값(총 15쌍)이 단 하나도 겹치지 않고 모두 다르다',
    funFactTitle: '번호 간격이 얼마나 불규칙하게 퍼져 있는지를 나타내는 AC값!',
    explanation:
      '6개 번호에서 두 수의 차이는 최대 15가지가 나오며, AC값 = (서로 다른 차이값의 개수) - 5로 계산됩니다. 등차수열(1,2,3,4,5,6)이면 AC값은 0이고, 간격이 모두 다르면 최고점인 10이 됩니다.',
  },
  {
    id: 'sm-024',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '번호 패턴과 수리 통계학',
    difficulty: '매니아',
    question:
      '1부터 45까지의 자연수 중 1과 자기 자신만으로 나누어떨어지는 [소수(Prime Number)]는 총 ㅁㅁ개이다.',
    options: ['11', '12', '14', '16'],
    answer: '14',
    acceptedAnswers: ['14', '14개'],
    funFactTitle:
      '2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43 총 14개의 소수!',
    explanation:
      '참고로 숫자 1은 소수도 합성수도 아닌 단위수입니다. 45개 중 소수가 14개(약 31%)이므로 한 회차 당첨번호 6개에는 평균적으로 1~3개의 소수가 포함됩니다.',
  },
  {
    id: 'sm-025',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 조합론과 등수별 확률',
    difficulty: '보통',
    question:
      '수학적 확률로 볼 때, [1, 2, 3, 4, 5, 6]이 1등으로 뽑힐 확률과 [3, 14, 22, 29, 38, 44]가 1등으로 뽑힐 확률을 비교하면 어떨까요?',
    options: [
      '두 조합이 뽑힐 확률은 8,145,060분의 1로 정확히 똑같다',
      '[3, 14, 22, 29, 38, 44]가 뽑힐 확률이 100배 이상 높다',
      '[1, 2, 3, 4, 5, 6]은 기계 구조상 절대 뽑힐 수 없다',
      '짝수가 많은 쪽이 확률이 더 높다',
    ],
    answer: '두 조합이 뽑힐 확률은 8,145,060분의 1로 정확히 똑같다',
    funFactTitle:
      '확률은 똑같지만, 만약 1-2-3-4-5-6이 나오면 당첨자가 너무 많아진다!',
    explanation:
      '개별 조합이 뽑힐 확률은 모두 1/8,145,060로 동일합니다. 다만 매주 [1, 2, 3, 4, 5, 6]을 수동으로 마킹하는 사람이 전국에 약 1만 명에 달해 실제로 당첨되면 1등 당첨금이 몇십만 원으로 줄어듭니다!',
  },
  {
    id: 'sm-026',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '확률론과 통계 법칙',
    difficulty: '보통',
    question:
      '"지난 15주 동안 7번 볼이 한 번도 안 나왔으니 이번 주에는 7번이 나올 확률이 훨씬 높아졌어!"라고 믿는 심리적 오류를 통계학에서 무엇이라고 부를까요?',
    options: [
      '도박사의 오류 (Gambler’s Fallacy)',
      '생존자 편향 (Survivorship Bias)',
      '나비 효과 (Butterfly Effect)',
      '플라시보 효과 (Placebo Effect)',
    ],
    answer: '도박사의 오류 (Gambler’s Fallacy)',
    funFactTitle: '로또 공에는 기억력이 없다! 매 회차는 독립 시행!',
    explanation:
      '독립 시행에서 과거의 결과가 미래의 단일 시행 확률에 영향을 준다고 착각하는 것을 도박사의 오류라고 합니다. 다만 장기 시행 횟수가 늘어날수록 전체 출현 비율이 이론적 확률에 수렴하는 것은 [큰 수의 법칙]입니다.',
  },
  {
    id: 'sm-027',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '번호 패턴과 수리 통계학',
    difficulty: '쉬움',
    question:
      '로또 분석에서 최근 5~10회차 동안 자주 출현한 번호를 [핫 넘버(온수)]라고 부릅니다. 반대로 오랫동안 출현하지 않은 장기 미출현 번호를 무엇이라고 부를까요?',
    options: [
      '콜드 넘버 (냉수 / Cold Number)',
      '다크 넘버 (Dark Number)',
      '고스트 넘버 (Ghost Number)',
      '제로 넘버 (Zero Number)',
    ],
    answer: '콜드 넘버 (냉수 / Cold Number)',
    funFactTitle: '뜨거운 핫 넘버(온수) vs 차가운 콜드 넘버(냉수)!',
    explanation:
      'Hactto의 번호 온도 분석에서도 최근 출현 빈도에 따라 번호의 온도를 시각화해 핫 넘버와 콜드 넘버의 조화로운 배합을 돕고 있습니다.',
  },
  {
    id: 'sm-028',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '번호 패턴과 수리 통계학',
    difficulty: '쉬움',
    question:
      '1부터 45까지의 로또 번호를 절반(22.5) 기준으로 나눌 때, 1~22번을 [저(Low) 구간], 23~45번을 [ㅁ 구간]이라고 부른다.',
    options: ['고', '상', '대', '중'],
    answer: '고',
    acceptedAnswers: ['고', '고구간', 'High', 'high'],
    funFactTitle: '홀짝 비율만큼 중요한 고저(High-Low) 밸런스!',
    explanation:
      '생일(1~31일) 위주로 번호를 고르는 사람들은 저(Low) 구간 번호만 편식하는 경향이 있어, 고(High) 구간(23~45번) 번호가 많이 섞일수록 1등 당첨 시 독식 확률이 높아집니다.',
  },
  {
    id: 'sm-029',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '번호 패턴과 수리 통계학',
    difficulty: '보통',
    question:
      '당첨번호 6개 중에서 14와 15처럼 바로 이웃한 숫자가 나란히 등장하는 번호 쌍을 로또 분석 용어로 [ㅁㅁ수]라고 부른다.',
    options: ['연속', '동끝', '이월', '대칭'],
    answer: '연속',
    acceptedAnswers: ['연속', '연속수', '연번'],
    funFactTitle:
      '사람들은 연속수를 피하지만, 실제 당첨번호의 절반 이상에는 연속수가 포함된다!',
    explanation:
      '놀랍게도 45개 중 6개를 무작위로 뽑을 때 연속된 두 수가 최소 한 쌍 이상 포함될 수학적 확률은 약 52.4%로, 연속수가 아예 없는 경우(47.6%)보다 오히려 더 높습니다!',
  },
  {
    id: 'sm-030',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '번호 패턴과 수리 통계학',
    difficulty: '보통',
    question:
      '당첨번호 중 3, 13, 23처럼 일의 자리(끝자리) 숫자가 같은 번호들을 로또 분석 용어로 [ㅁㅁ수]라고 부른다.',
    options: ['동끝', '이월', '소수', '이웃'],
    answer: '동끝',
    acceptedAnswers: ['동끝', '동끝수', '끝수'],
    funFactTitle: '끝자리가 같은 동끝수(Same Last Digit)의 높은 출현율!',
    explanation:
      '비둘기집의 원리와 확률 분포에 의해 6개의 공을 뽑을 때 일의 자리가 같은 동끝수가 1쌍 이상 등장할 확률은 약 84.8%에 달합니다.',
  },
  {
    id: 'sm-031',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '번호 패턴과 수리 통계학',
    difficulty: '보통',
    question:
      '바로 직전 회차에 나왔던 1등 당첨번호 중 일부가 이번 회차에 또다시 연속해서 출현하는 번호를 [ㅁㅁ수]라고 한다.',
    options: ['이월', '복귀', '쌍둥이', '반전'],
    answer: '이월',
    acceptedAnswers: ['이월', '이월수'],
    funFactTitle: '지난주에 나온 번호가 이번 주에 또 나올 확률은 무려 약 60%!',
    explanation:
      '지난주 당첨번호 6개 중 최소 1개 이상이 이번 주 당첨번호 6개에 다시 포함(이월수)될 수학적 확률은 약 59.8%로, 10번 중 6번꼴로 이월수가 등장합니다.',
  },
  {
    id: 'sm-032',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '번호 패턴과 수리 통계학',
    difficulty: '보통',
    question:
      '1부터 45까지의 숫자 중 3의 배수(3, 6, 9 ... 45)는 총 ㅁㅁ개이다.',
    options: ['12', '13', '15', '18'],
    answer: '15',
    acceptedAnswers: ['15', '15개'],
    funFactTitle: '45 ÷ 3 = 15! 전체 로또 번호의 정확히 3분의 1이 3의 배수!',
    explanation:
      '45개 중 정확히 3분의 1인 15개가 3의 배수이므로, 6개의 당첨번호를 뽑을 때 평균적으로 2개의 3의 배수가 포함됩니다.',
  },
  {
    id: 'sm-033',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '번호 패턴과 수리 통계학',
    difficulty: '보통',
    question:
      '로또 마킹 용지(슬립) 한 칸(1~45)은 가로 7칸 × 세로 7칸 격자 형태를 띠고 있습니다. 가로 첫 번째 줄에서 가장 오른쪽 끝에 위치한 숫자는 무엇일까요?',
    options: ['7번', '5번', '6번', '10번'],
    answer: '7번',
    funFactTitle: '한국 로또 용지는 달력처럼 가로 7열 구조로 배치되어 있다!',
    explanation:
      '달력과 똑같이 가로 7칸(1~7, 8~14, 15~21, 22~28, 29~35, 36~42, 43~45) 배열로 되어 있어 세로줄이나 대각선 패턴으로 마킹하는 유저들도 많습니다.',
  },
  {
    id: 'sm-034',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '번호 패턴과 수리 통계학',
    difficulty: '매니아',
    question:
      '로또 슬립지(1~45)에서 번호 1과 합쳐서 항상 46이 되는 정반대 위치의 숫자를 [대칭수]라고 한다. 예를 들어 1의 대칭수는 45이고, 10의 대칭수는 ㅁㅁ이다.',
    options: ['34', '35', '36', '37'],
    answer: '36',
    acceptedAnswers: ['36', '36번'],
    funFactTitle: '합이 46이 되는 짝꿍 숫자, 대칭수(Symmetric Number)!',
    explanation:
      '46 - N 공식으로 구하는 대칭수에서 10의 대칭수는 46 - 10 = 36이며, 정중앙 숫자인 23의 대칭수는 자기 자신인 23입니다.',
  },
  {
    id: 'sm-035',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 조합론과 등수별 확률',
    difficulty: '보통',
    question:
      '만약 매주 로또를 5,000원(5게임)씩 빠짐없이 산다면, 산술적으로 8,145,060가지 조합을 모두 한 번씩 채우는 데 약 몇 년이 걸릴까요?',
    options: ['약 313년', '약 3,130년', '약 31,327년', '약 31만 년'],
    answer: '약 31,327년',
    funFactTitle:
      '구석기 시대부터 매주 5천 원씩 사야 모든 조합을 한 번씩 산다!',
    explanation:
      '1년(52주)에 260게임을 사므로 8,145,060 ÷ 260 = 약 31,327년이 걸립니다. 그래서 로또는 부담 없는 소액으로 일주일의 즐거움과 희망을 사는 여가로 즐기는 것이 가장 현명합니다.',
  },
  {
    id: 'sm-036',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 조합론과 등수별 확률',
    difficulty: '보통',
    question:
      '로또 6/45에서 1등부터 5등까지 어느 등수에라도 당첨(최소 5,000원 이상)될 전체 합산 당첨 확률은 약 1 / ㅁㅁ 수준이다.',
    options: ['12', '44', '100', '365'],
    answer: '44',
    acceptedAnswers: ['44', '43', '45'],
    funFactTitle:
      '5,000원(5게임)어치를 사면 그중 1게임이 당첨될 확률은 약 11%!',
    explanation:
      '5등 확률(약 1/45)에 1~4등 확률을 모두 더하면 전체 당첨 확률은 약 1/43.7(약 2.29%)이 됩니다.',
  },
  {
    id: 'sm-037',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '확률론과 통계 법칙',
    difficulty: '보통',
    question:
      '생방송 추첨 전 리허설(모의 추첨)에서 뽑힌 번호가 만약 그날 실제 본 추첨에서도 똑같이 나오면 어떻게 처리될까요?',
    options: [
      '독립 시행이므로 본 추첨 결과 그대로 100% 유효한 공식 당첨번호로 인정된다',
      '즉시 무효 처리하고 재추첨한다',
      '리허설 번호와 본 추첨 번호를 섞어서 발표한다',
      '다음 주 회차로 연기한다',
    ],
    answer:
      '독립 시행이므로 본 추첨 결과 그대로 100% 유효한 공식 당첨번호로 인정된다',
    funFactTitle: '기계 점검용 모의 추첨과 본 추첨은 완전히 독립된 추첨!',
    explanation:
      '방송 전 기기 정상 작동 여부를 확인하기 위해 참관인 입회하에 모의 추첨을 진행하지만, 본 추첨은 완전히 새롭게 공을 섞어 진행되므로 어떤 번호가 나오든 본 추첨 결과가 공식 당첨번호가 됩니다.',
  },
  {
    id: 'sm-038',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 볼 물리·보안 과학',
    difficulty: '쉬움',
    question:
      '대한민국 로또 6/45에서 21번부터 30번까지의 공은 어떤 색상일까요?',
    options: [
      '빨간색 (Red)',
      '노란색 (Yellow)',
      '파란색 (Blue)',
      '초록색 (Green)',
    ],
    answer: '빨간색 (Red)',
    funFactTitle: '정중앙 대역인 21~30번은 강렬한 빨간색 볼!',
    explanation:
      '1~10 노랑, 11~20 파랑, 21~30 빨강, 31~40 회색, 41~45 초록 순서로 색상이 지정되어 있습니다.',
  },
  {
    id: 'sm-039',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 볼 물리·보안 과학',
    difficulty: '쉬움',
    question:
      '대한민국 로또 6/45에서 31번부터 40번까지의 공은 어떤 색상 계열일까요?',
    options: [
      '회색/검정 (Gray/Black)',
      '노란색 (Yellow)',
      '주황색 (Orange)',
      '보라색 (Purple)',
    ],
    answer: '회색/검정 (Gray/Black)',
    funFactTitle: '31~40번 구간은 차분한 회색(진회색/검정) 볼!',
    explanation:
      '31번부터 40번까지는 회색(화면 및 그래픽에서는 진회색/퍼플그레이 계열)으로 구분되어 있습니다.',
  },
  {
    id: 'sm-040',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 조합론과 등수별 확률',
    difficulty: '매니아',
    question:
      '당첨번호 6개가 모두 같은 색상 구간(예: 1~10번 노란색 공에서만 6개 전부)에서 뽑힐 경우의 수는 1~10구간, 11~20구간, 21~30구간, 31~40구간을 모두 합쳐도 총 ㅁㅁㅁ가지뿐이다.',
    options: ['210', '420', '840', '1260'],
    answer: '840',
    acceptedAnswers: ['840', '840가지'],
    funFactTitle:
      '10C6 = 210가지 × 4개 구간 = 840가지! 전체의 0.01%에 불과한 단색 올인!',
    explanation:
      '10개 번호 중 6개를 뽑는 경우의 수는 210가지이며, 41~45번(초록색)은 공이 5개뿐이라 6개가 나올 수 없습니다. 따라서 6개 모두 같은 색상이 나올 확률은 840 / 8,145,060(약 0.01%)으로 극히 희박합니다.',
  },

  // =========================================================================
  // 1. 추첨기 공학·유체역학 심화 (sm-041 ~ sm-068)
  // =========================================================================
  {
    id: 'sm-041',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '추첨기 공학·유체역학',
    difficulty: '보통',
    question:
      '전 세계 복권 추첨기는 크게 두 가지 메커니즘으로 나뉩니다. 프랑스 비너스 추첨기처럼 하단 송풍기로 공을 띄워 섞는 방식을 무엇이라고 부를까요?',
    options: [
      '에어 믹스 (Air-mix) 방식',
      '그래비티 픽 (Gravity-pick) 방식',
      '마그네틱 플로트 (Magnetic-float) 방식',
      '워터 제트 (Water-jet) 방식',
    ],
    answer: '에어 믹스 (Air-mix) 방식',
    funFactTitle:
      '바람의 난류로 섞는 에어 믹스 vs 회전 날개로 섞는 그래비티 픽!',
    explanation:
      '에어 믹스(Air-mix) 방식은 물리적 회전축 없이 순수 공기 제트의 난류로만 공을 섞어 마모를 줄이고 역동적인 화면을 보여주며, 그래비티 픽(Gravity-pick)은 회전 패들로 섞은 뒤 중력으로 하단 밸브를 통해 배출합니다.',
  },
  {
    id: 'sm-042',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '추첨기 공학·유체역학',
    difficulty: '보통',
    question:
      '과거 한국 로또 1기(할로겐 추첨기)나 미국 파워볼 일부에서 사용하는 [그래비티 픽(Gravity-pick)] 추첨기의 특징으로 올바른 것은?',
    options: [
      '챔버 내부의 회전 날개(Paddle)가 공을 섞고 하단 출구로 중력에 의해 공이 떨어진다',
      '강력한 바람으로 공을 천장까지 쏘아 올린다',
      '자석의 척력을 이용해 공을 공중 부양시킨다',
      '진공 상태에서 공을 회전시킨다',
    ],
    answer:
      '챔버 내부의 회전 날개(Paddle)가 공을 섞고 하단 출구로 중력에 의해 공이 떨어진다',
    funFactTitle: '단단한 고무공과 회전 패들을 사용하는 중력 낙하식 추첨기!',
    explanation:
      '그래비티 픽 방식은 공기 부양을 쓰지 않기 때문에 약 60~80g의 비교적 무거운 단단한 고무 볼을 사용하며, 서로 반대 방향으로 도는 회전 날개가 카오스 혼합을 만들어냅니다.',
  },
  {
    id: 'sm-043',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '추첨기 공학·유체역학',
    difficulty: '보통',
    question:
      '로또 추첨 방송 스튜디오에는 생방송 중 기계 고장이라는 만일의 사태에 대비해 본 추첨기 1대 외에 예비 추첨기 ㅁ대를 항상 함께 배치해 총 3대를 점검한다.',
    options: ['1', '2', '3', '4'],
    answer: '2',
    acceptedAnswers: ['2', '2대', '두대'],
    funFactTitle: '본 추첨기 1대 + 예비 추첨기 2대 = 총 3대의 비너스 대기!',
    explanation:
      '생방송 중 단 1초의 중단도 없도록 매주 3대의 비너스 추첨기를 모두 테스트하며, 본 추첨용 1대와 예비용 2대를 지정해 스튜디오에 배치합니다.',
  },
  {
    id: 'sm-044',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '추첨기 공학·유체역학',
    difficulty: '보통',
    question:
      '비너스 추첨기의 투명한 원형 혼합 챔버(구체)는 고속으로 부딪히는 공들의 충격을 견디고 내부가 360도 투명하게 보여야 합니다. 이 투명 구체의 특수 소재는?',
    options: [
      '정전기 방지 코팅 처리된 고강도 폴리카보네이트/아크릴 수지',
      '일반 창문용 소다석회 유리',
      '투명 실리콘 고무막',
      '얇은 셀로판 필름',
    ],
    answer: '정전기 방지 코팅 처리된 고강도 폴리카보네이트/아크릴 수지',
    funFactTitle: '절대 깨지지 않고 사각지대가 없는 일체형 투명 아크릴 구체!',
    explanation:
      '시청자와 참관인이 추첨기 내부의 모든 공을 사각지대 없이 볼 수 있도록 고투명 아크릴·폴리카보네이트로 제작되며, 마찰 정전기를 막는 특수 코팅이 입혀져 있습니다.',
  },
  {
    id: 'sm-045',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '추첨기 공학·유체역학',
    difficulty: '보통',
    question:
      '추첨기 내부에서 45개의 폴리우레탄 공이 투명 벽면과 수백 번 마찰할 때 공이 벽에 달라붙는 현상을 막기 위해 반드시 적용되는 물리·화학적 처리는?',
    options: [
      '대전 방지(정전기 방지) 코팅 및 스튜디오 항온·항습 제어',
      '공 표면에 식용유 바르기',
      '추첨기 내부에 수증기 분사하기',
      '공 내부에 납 구슬 넣기',
    ],
    answer: '대전 방지(정전기 방지) 코팅 및 스튜디오 항온·항습 제어',
    funFactTitle: '4g짜리 가벼운 공의 최대 적은 정전기(Static Electricity)!',
    explanation:
      '공이 4g으로 매우 가볍기 때문에 정전기가 발생하면 쿨롱 힘(전기력)에 의해 챔버 벽에 달라붙거나 공끼리 뭉칠 수 있습니다. 이를 막기 위해 정전기 방지 용액 세척과 습도 관리를 철저히 수행합니다.',
  },
  {
    id: 'sm-046',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '추첨기 공학·유체역학',
    difficulty: '매니아',
    question:
      '공기 혼합식 추첨기에서 바람에 의해 떠오른 공이 공중에 떠 있을 때, 공을 아래로 당기는 [중력]과 위로 밀어 올리는 공기의 [ㅁㅁ]이 평형을 이룬다.',
    options: ['항력', '자력', '핵력', '장력'],
    answer: '항력',
    acceptedAnswers: ['항력', '공기저항력', '유체항력'],
    funFactTitle: '중력(mg)과 공기 역학적 항력(Drag)의 절묘한 밸런스!',
    explanation:
      '아래에서 불어오는 공기 제트가 구형 볼 표면에 미치는 유체 항력(Drag Force)이 공의 무게(중력 약 0.039N)를 넘어서면 공이 상단 추출구까지 솟구쳐 오르게 됩니다.',
  },
  {
    id: 'sm-047',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '추첨기 공학·유체역학',
    difficulty: '매니아',
    question:
      '유체역학에서 추첨기 내부의 공기가 매끄럽게 흐르는 층류(Laminar Flow)가 아니라 불규칙한 소용돌이를 치는 [난류(Turbulent Flow)]여야 하는 이유는?',
    options: [
      '초기 위치의 영향을 완전히 지우고 45개 공을 예측 불가능한 카오스 상태로 섞기 위해',
      '소음을 줄여 방송 진행자의 목소리를 잘 들리게 하기 위해',
      '공의 색상이 더 선명하게 보이도록 하기 위해',
      '전력 소모량을 최소화하기 위해',
    ],
    answer:
      '초기 위치의 영향을 완전히 지우고 45개 공을 예측 불가능한 카오스 상태로 섞기 위해',
    funFactTitle: '높은 레이놀즈 수(Reynolds Number)가 만드는 완벽한 무작위성!',
    explanation:
      '바람이 일정한 층류로만 흐르면 특정 궤도에 갇히는 공이 생길 수 있습니다. 강한 난류 소용돌이(Vortex)가 형성되어야 몇 초 만에 초기 투입 순서의 상관관계가 0으로 수렴합니다.',
  },
  {
    id: 'sm-048',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '추첨기 공학·유체역학',
    difficulty: '매니아',
    question:
      '유체역학에서 유체의 흐름이 잔잔한 층류인지 불규칙한 난류인지를 판별하는 무차원 수를 영국의 물리학자 이름을 따서 [ㅁㅁㅁㅁ 수]라고 한다.',
    options: ['레이놀즈', '마하', '아보가드로', '플랑크'],
    answer: '레이놀즈',
    acceptedAnswers: ['레이놀즈', '레이놀즈수', 'Reynolds'],
    funFactTitle: '난류 혼합의 핵심 지표, 레이놀즈 수(Re)!',
    explanation:
      '관성력과 점성력의 비를 나타내는 레이놀즈 수(Re)가 임계값을 훌쩍 넘도록 송풍 속도를 설계하여 추첨기 챔버 전체에서 활발한 난류 혼합이 일어나게 합니다.',
  },
  {
    id: 'sm-049',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '추첨기 공학·유체역학',
    difficulty: '보통',
    question:
      '추첨기 투입 전 로또 볼은 1번부터 45번까지 순서대로 투명 관에 정렬되어 있습니다. 투입 순서가 당첨 결과에 영향을 주지 않도록 하는 핵심 장치는?',
    options: [
      '공 투입 즉시 초고속 난류 송풍으로 수초간 완전 혼합한 뒤에야 추출 밸브를 여는 시간 지연 설계',
      '공을 넣기 전에 미리 손으로 흔들어서 넣는 절차',
      '짝수 공만 먼저 넣고 홀수 공을 나중에 넣는 분리 투입',
      '무거운 공을 아래에 배치하는 정렬 방식',
    ],
    answer:
      '공 투입 즉시 초고속 난류 송풍으로 수초간 완전 혼합한 뒤에야 추출 밸브를 여는 시간 지연 설계',
    funFactTitle:
      '투입 후 충분한 혼합 시간(Mixing Time)이 보장되어야 첫 공 추출!',
    explanation:
      '45개의 공이 챔버에 쏟아지는 순간 강력한 바람이 수백 번의 다중 충돌을 일으키며, 충분히 섞인 뒤에야 상단 추출 트랩 밸브가 열려 첫 번째 공을 포획합니다.',
  },
  {
    id: 'sm-050',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '추첨기 공학·유체역학',
    difficulty: '보통',
    question:
      '비너스 추첨기 상단에서 공이 뽑힐 때 동시에 2개의 공이 한꺼번에 빠져나오지 않도록 막아주는 기계적 구조는?',
    options: [
      '공 1개의 지름(45mm)만 딱 맞게 통과·안착하는 단일 포획 트랩(Trap)과 개폐 셔터',
      '방송 진행자가 손으로 두 번째 공을 막는 구조',
      '두 번째 공을 레이저로 쏘아 떨어뜨리는 장치',
      '공끼리 서로 밀어내는 자석 코일',
    ],
    answer:
      '공 1개의 지름(45mm)만 딱 맞게 통과·안착하는 단일 포획 트랩(Trap)과 개폐 셔터',
    funFactTitle: '45mm 볼 딱 1개만 자리 잡는 정밀 컵 트랩 메커니즘!',
    explanation:
      '추출구 상단 트랩은 지름 45mm 공 단 1개만 안착할 수 있는 구형 포켓 구조로 되어 있어, 공 하나가 자리를 잡는 즉시 유로가 막혀 다른 공은 물리적으로 들어올 수 없습니다.',
  },
  {
    id: 'sm-051',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '추첨기 공학·유체역학',
    difficulty: '쉬움',
    question:
      '로또 6/45 추첨기에서는 1등 당첨번호 6개를 먼저 뽑은 뒤, 2등 판정을 위한 [ㅁㅁㅁ 볼] 1개를 추가로 뽑아 한 회차에 총 7개의 공을 추출한다.',
    options: ['보너스', '조커', '스페셜', '히든'],
    answer: '보너스',
    acceptedAnswers: ['보너스', '보너스볼', '보너스번호'],
    funFactTitle: '본 번호 6개 + 보너스 볼 1개 = 한 회차 총 7개 추출!',
    explanation:
      '추첨기 안에 넣은 45개의 공 중 본 번호 6개가 먼저 추출되고, 남은 39개의 공 중에서 7번째로 추출되는 공이 보너스 번호가 됩니다.',
  },
  {
    id: 'sm-052',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '추첨기 공학·유체역학',
    difficulty: '보통',
    question:
      '본 번호 6개가 모두 추출되고 난 직후, 보너스 볼 1개를 뽑는 순간 추첨기 챔버 안에 남아 있는 공의 개수는 총 ㅁㅁ개이다.',
    options: ['38', '39', '40', '44'],
    answer: '39',
    acceptedAnswers: ['39', '39개'],
    funFactTitle: '45 - 6 = 39! 보너스 볼은 남은 39개 중 1개가 뽑힌다!',
    explanation:
      '비복원 추출(뽑은 공을 다시 넣지 않음) 방식이므로 첫 번째 공은 1/45, 여섯 번째 공은 1/40, 마지막 보너스 볼은 남은 39개 중 1/39의 확률로 추출됩니다.',
  },
  {
    id: 'sm-053',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '추첨기 공학·유체역학',
    difficulty: '매니아',
    question:
      '고속으로 회전하며 날아가는 구형 물체(공)가 주변 공기의 압력 차로 인해 휘어지는 공기역학적 현상을 물리학에서 무엇이라고 할까요?',
    options: [
      '마그누스 효과 (Magnus Effect)',
      '코리올리 효과 (Coriolis Effect)',
      '광전 효과 (Photoelectric Effect)',
      '제벡 효과 (Seebeck Effect)',
    ],
    answer: '마그누스 효과 (Magnus Effect)',
    funFactTitle: '야구 변화구와 로또 볼의 역동적 궤적을 만드는 마그누스 효과!',
    explanation:
      '추첨기 안에서 공이 스핀을 먹으며 상승할 때 회전 방향과 공기 흐름이 겹치는 쪽의 압력이 낮아져 공이 곡선을 그리며 불규칙하게 휘어지는 마그누스 효과가 발생합니다.',
  },
  {
    id: 'sm-054',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '추첨기 공학·유체역학',
    difficulty: '매니아',
    question:
      '추첨기 안에서 45개의 공이 1초에 수십 번씩 서로 부딪힐 때, 아주 미세한 초기 각도 차이가 몇 번의 충돌 만에 완전히 다른 궤적을 만드는 현상을 설명하는 이론은?',
    options: [
      '카오스 이론 (Chaos Theory / 초기 조건에 대한 민감한 의존성)',
      '상대성 이론 (Theory of Relativity)',
      '초끈 이론 (Superstring Theory)',
      '정상 상태 우주론 (Steady State Theory)',
    ],
    answer: '카오스 이론 (Chaos Theory / 초기 조건에 대한 민감한 의존성)',
    funFactTitle: '볼록한 구면끼리의 충돌은 오차를 기하급수적으로 증폭시킨다!',
    explanation:
      '구면과 구면이 부딪힐 때는 입사각의 0.001도 오차가 반사각에서 수 배로 증폭(시나이 당구대 효과)되어, 단 5~6번만 연쇄 충돌해도 슈퍼컴퓨터로도 궤적 예측이 불가능한 카오스 상태가 됩니다.',
  },
  {
    id: 'sm-055',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '추첨기 공학·유체역학',
    difficulty: '보통',
    question:
      '추첨기가 설치된 방송 스튜디오 바닥의 수평(Level)을 정밀 수평계로 맞추는 공학적 이유는 무엇일까요?',
    options: [
      '추첨기가 한쪽으로 기울어지면 중력과 공기 흐름이 편향되어 특정 방향의 공이 유리해지는 것을 막기 위해',
      '카메라 삼각대가 넘어지지 않게 하기 위해',
      '방청객 의자가 흔들리지 않게 하기 위해',
      '조명 반사각을 맞추기 위해',
    ],
    answer:
      '추첨기가 한쪽으로 기울어지면 중력과 공기 흐름이 편향되어 특정 방향의 공이 유리해지는 것을 막기 위해',
    funFactTitle: '완벽한 대칭 공기 제트를 위한 정밀 수평 조절!',
    explanation:
      '에어 믹스 추첨기는 수직 대칭의 공기 기둥을 형성해야 하므로, 본체 하단의 수평 조절 나사와 수평계를 이용해 추첨 전 완벽한 수평 상태를 검증합니다.',
  },
  {
    id: 'sm-056',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '추첨기 공학·유체역학',
    difficulty: '보통',
    question:
      '추첨이 끝난 뒤 뽑힌 7개의 공이 또르르 굴러 내려와 나란히 멈추는 투명 레일(표시부)이 완만한 경사를 이루고 있는 이유는?',
    options: [
      '별도의 모터 없이 공의 위치 에너지(중력)만으로 자연스럽고 투명하게 정렬되도록 하기 위해',
      '공에 묻은 먼지를 털어내기 위해',
      '공의 무게를 다시 재기 위해',
      '공을 가열하기 위해',
    ],
    answer:
      '별도의 모터 없이 공의 위치 에너지(중력)만으로 자연스럽고 투명하게 정렬되도록 하기 위해',
    funFactTitle: '투명 아크릴 레일을 따라 중력으로 굴러 내려오는 당첨 볼!',
    explanation:
      '상단 트랩에서 해방된 공은 기계 장치의 개입 없이 투명한 경사 레일을 따라 중력으로 굴러 내려가며, 이 전 과정이 카메라로 생중계되어 바꿔치기 의혹을 원천 차단합니다.',
  },
  {
    id: 'sm-057',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '추첨기 공학·유체역학',
    difficulty: '매니아',
    question:
      '비너스 추첨기 하단 송풍 모터가 공기를 빨아들이는 흡입구에 미세 먼지 필터가 장착되어 있는 이유는?',
    options: [
      '외부 먼지나 이물질이 챔버 안으로 들어가 공 표면에 달라붙어 무게(4g±0.05g)를 변화시키는 것을 방지하기 위해',
      '스튜디오 공기 청정기를 대신하기 위해',
      '향기를 내뿜기 위해',
      '공의 색깔이 바래는 것을 막기 위해',
    ],
    answer:
      '외부 먼지나 이물질이 챔버 안으로 들어가 공 표면에 달라붙어 무게(4g±0.05g)를 변화시키는 것을 방지하기 위해',
    funFactTitle: '0.05g의 오차도 허용하지 않는 청정 공기 흡입 시스템!',
    explanation:
      '초속 수 미터의 강한 바람을 불어넣을 때 먼지나 습기가 유입되면 공 표면의 마찰 계수와 질량에 미세한 영향을 줄 수 있어 흡입 공기를 필터링합니다.',
  },
  {
    id: 'sm-058',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '추첨기 공학·유체역학',
    difficulty: '보통',
    question:
      '추첨기처럼 한 번 뽑힌 공이 다시 혼합 챔버로 들어가지 않고 제외되는 확률 추출 모델을 통계학에서 [ㅁㅁㅁ 추출(Sampling without Replacement)]이라고 한다.',
    options: ['비복원', '복원', '무한', '다단계'],
    answer: '비복원',
    acceptedAnswers: ['비복원', '비복원추출'],
    funFactTitle:
      '한 번 나온 숫자는 그 회차에 절대 두 번 나올 수 없는 비복원 추출!',
    explanation:
      '주사위처럼 매번 같은 조건으로 던지는 것은 복원 추출이지만, 로또는 뽑힌 공이 밖으로 배출되어 같은 숫자가 중복될 수 없는 비복원 추출의 대표 사례입니다.',
  },
  {
    id: 'sm-059',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '추첨기 공학·유체역학',
    difficulty: '매니아',
    question:
      '공이 추첨기 바닥에서 바람을 맞고 수직으로 상승하기 시작할 때, 속도가 빨라질수록 공기 저항이 커져 결국 일정한 최고 속도에 도달하는 물리 현상은?',
    options: [
      '종단 속도 (Terminal Velocity)',
      '탈출 속도 (Escape Velocity)',
      '광속 불변 (Constant Speed of Light)',
      '공진 주파수 (Resonance Frequency)',
    ],
    answer: '종단 속도 (Terminal Velocity)',
    funFactTitle: '가벼운 4g 로또 볼이 챔버를 깨뜨리지 않는 이유, 종단 속도!',
    explanation:
      '4g의 가벼운 구형 볼은 부피 대비 단면적이 커서 공기 저항을 크게 받으므로, 일정 속도에 이르면 가속도가 0이 되는 종단 속도에 도달해 아크릴 벽면을 손상시키지 않습니다.',
  },
  {
    id: 'sm-060',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '추첨기 공학·유체역학',
    difficulty: '보통',
    question:
      '추첨 방송에서 초청된 [황금손] 게스트가 추첨 시작 버튼을 누르면 기계에서는 어떤 동작이 일어날까요?',
    options: [
      '상단 거치대의 스토퍼가 열려 45개의 공이 동시에 혼합 챔버로 낙하하고 하단 송풍 터빈이 가동된다',
      '컴퓨터가 미리 당첨 번호를 화면에 출력한다',
      '45개의 공 중 무거운 공만 걸러낸다',
      '조명이 꺼지고 암전 상태에서 추첨한다',
    ],
    answer:
      '상단 거치대의 스토퍼가 열려 45개의 공이 동시에 혼합 챔버로 낙하하고 하단 송풍 터빈이 가동된다',
    funFactTitle:
      '버튼 클릭 한 번으로 시작되는 45개 볼의 자유낙하와 에어 믹싱!',
    explanation:
      '황금손이 버튼을 누르는 시점의 미세한 타이밍 차이조차 공기 난류의 초기 위상을 완전히 바꾸기 때문에 인위적인 조작이 불가능합니다.',
  },
  {
    id: 'sm-061',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '추첨기 공학·유체역학',
    difficulty: '매니아',
    question:
      '두 개의 로또 볼이 공중에서 정면으로 부딪혔다가 튕겨 나갈 때, 충돌 전후의 상대 속도 비율을 나타내는 물리량은 무엇일까요?',
    options: [
      '반발 계수 (Coefficient of Restitution)',
      '굴절률 (Refractive Index)',
      '유전율 (Permittivity)',
      '열전도율 (Thermal Conductivity)',
    ],
    answer: '반발 계수 (Coefficient of Restitution)',
    funFactTitle: '고탄성 발포 폴리우레탄 볼의 높은 반발 계수!',
    explanation:
      '로또 볼은 반발 계수가 일정하고 높은 탄성체여서 충돌 시 운동 에너지가 열로 쉽게 사라지지 않고 활발하게 튕겨 다니며 섞입니다.',
  },
  {
    id: 'sm-062',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '추첨기 공학·유체역학',
    difficulty: '보통',
    question:
      '프랑스 아카니스(Akanis Technologies)사가 제작한 비너스 추첨기는 한국뿐만 아니라 어느 곳에서도 표준 추첨기로 널리 쓰이고 있을까요?',
    options: [
      '유럽 다수 국가 및 세계복권협회(WLA) 회원국의 공식 로또 추첨',
      '카지노 슬롯머신 내부에만',
      '학교 체육 시간 제비뽑기용으로만',
      '우주 정거장 실험용으로만',
    ],
    answer: '유럽 다수 국가 및 세계복권협회(WLA) 회원국의 공식 로또 추첨',
    funFactTitle:
      '전 세계 50개국 이상의 공식 복권 기관이 채택한 글로벌 표준 추첨기!',
    explanation:
      '아카니스 테크놀로지의 비너스·이클립스 등 에어 믹스 추첨기는 투명성과 무작위성을 국제적으로 공인받아 프랑스 FDJ를 비롯한 전 세계 복권 기관에서 사용됩니다.',
  },
  {
    id: 'sm-063',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '추첨기 공학·유체역학',
    difficulty: '보통',
    question:
      '비너스 추첨기가 보관되어 있는 방송국 전용 보관실은 외부인의 출입을 막기 위해 경찰관과 관계자 입회하에 특수 [ㅁㅁ] 스티커와 잠금장치로 잠겨 있다.',
    options: ['봉인', '광고', '형광', '자석'],
    answer: '봉인',
    acceptedAnswers: ['봉인', '봉인스티커'],
    funFactTitle: '추첨 종료 후 다음 주 토요일까지 이중 잠금과 보안 봉인!',
    explanation:
      '매주 추첨이 끝나면 추첨기와 볼 가방은 고유 일련번호가 적힌 보안 봉인(Tamper-evident Seal)으로 밀봉되어 다음 주 방송 준비 전까지 누구도 손댈 수 없습니다.',
  },
  {
    id: 'sm-064',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '추첨기 공학·유체역학',
    difficulty: '매니아',
    question:
      '유체역학의 [벤투리 효과(Venturi Effect)]에 따르면, 유체가 흐르는 관의 단면적이 좁아지는 목(Throat) 구간에서 유체의 속력과 압력은 어떻게 변할까요?',
    options: [
      '유체의 속력은 빨라지고 압력은 낮아진다',
      '유체의 속력은 느려지고 압력은 높아진다',
      '속력과 압력이 모두 0이 된다',
      '속력은 일정하고 온도만 100도 올라간다',
    ],
    answer: '유체의 속력은 빨라지고 압력은 낮아진다',
    funFactTitle:
      '좁은 추출구 목에서 유속은 UP, 기압은 DOWN! 공이 쏙 빨려 들어간다!',
    explanation:
      '연속 방정식에 의해 좁은 추출구에서 공기 속력이 급증하고, 베르누이 정리에 의해 정압이 낮아지면서 주변 공이 추출구 쪽으로 흡입되는 힘을 받습니다.',
  },
  {
    id: 'sm-065',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '추첨기 공학·유체역학',
    difficulty: '보통',
    question:
      '생방송 도중 만약 본 추첨기에서 기계적 결함이 발생해 공이 더 이상 나오지 않는 비상 상황이 벌어진다면 규정에 따라 어떻게 진행될까요?',
    options: [
      '이미 뽑힌 공은 유효한 것으로 인정하고, 나머지 번호만 현장의 예비 추첨기를 사용해 이어서 추첨한다',
      '그 주 로또를 전면 취소하고 전액 환불한다',
      '진행자가 눈을 감고 손으로 직접 공을 꺼낸다',
      '지난주 당첨번호를 그대로 다시 쓴다',
    ],
    answer:
      '이미 뽑힌 공은 유효한 것으로 인정하고, 나머지 번호만 현장의 예비 추첨기를 사용해 이어서 추첨한다',
    funFactTitle: '비상시 매뉴얼까지 철저하게 마련된 복권 추첨 방송 규정!',
    explanation:
      '추첨 관리 규정에 따르면 이미 정상 추출된 번호는 그대로 효력을 유지하며, 참관인 확인 하에 옆에 대기 중인 예비 추첨기에 남은 공들을 넣어 부족한 개수만 추가 추첨합니다.',
  },
  {
    id: 'sm-066',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '추첨기 공학·유체역학',
    difficulty: '보통',
    question:
      '비너스 추첨기에서 본 번호 1개가 추출된 뒤 다음 번호가 추출될 때까지 걸리는 시간 간격은 보통 약 ㅁ초 내외의 일정한 주기로 설정되어 있다.',
    options: ['3', '30', '60', '180'],
    answer: '3',
    acceptedAnswers: ['3', '4', '5', '3초', '4초', '5초'],
    funFactTitle: '몇 초 간격으로 경쾌하게 뽑혀 나오는 7개의 행운 볼!',
    explanation:
      '첫 공이 추출되기 전 충분히 혼합한 뒤, 약 3~5초 간격으로 추출 트랩이 작동해 약 30~40초 내에 7개의 공 추출이 모두 완료됩니다.',
  },
  {
    id: 'sm-067',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '추첨기 공학·유체역학',
    difficulty: '매니아',
    question:
      '구형 로또 볼이 공기 흐름 속에 놓였을 때 공 뒤쪽에 번갈아 가며 소용돌이가 생겨 공이 좌우로 진동하며 떠오르는 유체역학 현상은?',
    options: [
      '카르만 와류 (Kármán Vortex Street)',
      '초전도 현상 (Superconductivity)',
      '체렌코프 복사 (Cherenkov Radiation)',
      '줄-톰슨 효과 (Joule-Thomson Effect)',
    ],
    answer: '카르만 와류 (Kármán Vortex Street)',
    funFactTitle: '공 뒤쪽의 교차 소용돌이가 만드는 예측 불가 지그재그 진동!',
    explanation:
      '구체 뒤편에서 박리되는 유체가 교대로 소용돌이(카르만 와류)를 형성해 공에 횡방향의 불규칙한 진동력을 가함으로써 궤적의 무작위성을 한층 더 높입니다.',
  },
  {
    id: 'sm-068',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '추첨기 공학·유체역학',
    difficulty: '보통',
    question:
      '추첨기 챔버 내부에 바람을 불어넣는 노즐이 단 하나가 아니라 여러 각도로 분산 설계되어 있는 이유는?',
    options: [
      '챔버 바닥 구석에 공이 멈춰 있는 사각지대(Dead Zone)가 생기지 않도록 하기 위해',
      '공에 적힌 숫자를 바람으로 지우기 위해',
      '공을 정확히 번호 순서대로 줄 세우기 위해',
      '바람 소리로 음악을 연주하기 위해',
    ],
    answer:
      '챔버 바닥 구석에 공이 멈춰 있는 사각지대(Dead Zone)가 생기지 않도록 하기 위해',
    funFactTitle: '단 하나의 공도 바닥에 쉬지 못하게 만드는 다방향 제트 노즐!',
    explanation:
      '챔버 하단부에 유체 사각지대(Dead Zone)가 있으면 특정 공이 덜 섞일 수 있으므로, 바닥에 내려온 공을 즉시 중앙 상승 기류로 밀어 올리는 순환 구조로 설계되어 있습니다.',
  },

  // =========================================================================
  // 2. 로또 볼 물리·보안 과학 심화 (sm-069 ~ sm-098)
  // =========================================================================
  {
    id: 'sm-069',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 볼 물리·보안 과학',
    difficulty: '매니아',
    question:
      '대한민국 로또 추첨 볼의 표준 무게는 4.0g이며, 공정한 추첨을 위해 허용되는 무게 오차 범위는 플러스마이너스 [0.0ㅁ]g 이내(3.95g ~ 4.05g)로 극도로 엄격하다.',
    options: ['5', '1', '9', '8'],
    answer: '5',
    acceptedAnswers: ['5', '0.05', '0.05g'],
    funFactTitle: '쌀알 두세 톨 무게(0.05g) 차이만 나도 불합격 처리!',
    explanation:
      '공의 표준 질량 4.0g에서 ±0.05g(약 1.25%)을 벗어나는 공은 공기 부양 속도에 미세한 차이를 줄 수 있어 검수 단계에서 즉시 교체됩니다.',
  },
  {
    id: 'sm-070',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 볼 물리·보안 과학',
    difficulty: '보통',
    question:
      '대한민국 로또에 사용되는 추첨 볼의 표준 지름은 전체 공의 총개수와 숫자가 똑같은 ㅁㅁmm로 제작된다.',
    options: ['30', '40', '45', '55'],
    answer: '45',
    acceptedAnswers: ['45', '45mm'],
    funFactTitle: '로또 6/45의 공 지름도 정확히 45mm(4.5cm)!',
    explanation:
      '공 45개의 각각의 지름도 45mm(허용 오차 ±0.5mm 이내)로 제작되며, 방송 전 원형 링 게이지(통과 테스트기)에 공을 통과시켜 크기 이상 여부를 확인합니다.',
  },
  {
    id: 'sm-071',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 볼 물리·보안 과학',
    difficulty: '보통',
    question:
      '추첨 방송 전 검수 과정에서 로또 볼의 크기(지름 45mm)가 규격에 맞는지 확인할 때 사용하는 측정 도구는 무엇일까요?',
    options: [
      '상한·하한 지름 구멍이 뚫려 있는 정밀 원형 링 게이지(Ring Gauge)',
      '초등학교 문구용 플라스틱 30cm 자',
      '줄자',
      '눈대중 어림짐작',
    ],
    answer: '상한·하한 지름 구멍이 뚫려 있는 정밀 원형 링 게이지(Ring Gauge)',
    funFactTitle:
      '큰 구멍은 통과하고 작은 구멍엔 걸려야 합격하는 Go/No-Go 게이지!',
    explanation:
      '기계공학의 한계 게이지(Go/No-Go Gauge) 원리를 이용해 최대 허용 지름 링은 통과하고 최소 허용 지름 링에는 걸리는지 전수 검사하여 구형도를 검증합니다.',
  },
  {
    id: 'sm-072',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 볼 물리·보안 과학',
    difficulty: '보통',
    question:
      '로또 볼에 숫자를 표시할 때 일반 스티커를 붙이지 않고 특수 염료로 표면에 직접 침투 인쇄하는 과학적 이유는?',
    options: [
      '글자 자릿수(한 자리 vs 두 자리)에 따라 잉크나 스티커 무게 차이가 발생해 무게 중심이 쏠리는 것을 막기 위해',
      '스티커 가격이 너무 비싸기 때문',
      '카메라 플래시에 스티커가 타버리기 때문',
      '물에 띄워야 하기 때문',
    ],
    answer:
      '글자 자릿수(한 자리 vs 두 자리)에 따라 잉크나 스티커 무게 차이가 발생해 무게 중심이 쏠리는 것을 막기 위해',
    funFactTitle:
      '1번 공과 45번 공의 인쇄 잉크 질량 차이까지 통제하는 정밀 공학!',
    explanation:
      '만약 두꺼운 페인트나 스티커로 숫자를 붙이면 두 자리 숫자(10~45)가 한 자리 숫자(1~9)보다 무거워질 수 있습니다. 따라서 표면 내부로 스며드는 초박막 인쇄 공법을 사용합니다.',
  },
  {
    id: 'sm-073',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 볼 물리·보안 과학',
    difficulty: '쉬움',
    question:
      '로또 추첨 볼에서 뒤집어 놓으면 서로 똑같이 보여 구별이 불가능한 두 숫자 [6]과 [9]를 구별하기 위해 적용된 시각 디자인 장치는?',
    options: [
      '숫자 바로 아래쪽에 검은색 밑줄(Underline)을 그어 위아래 방향을 표시한다',
      '6번은 네모 모양으로 만들고 9번은 세모 모양으로 만든다',
      '9번 공에만 반짝이는 전구를 단다',
      '6번은 한글로 [육]이라고 적어 놓는다',
    ],
    answer:
      '숫자 바로 아래쪽에 검은색 밑줄(Underline)을 그어 위아래 방향을 표시한다',
    funFactTitle: '당구공과 로또 볼의 공통점: 6과 9 아래의 명확한 밑줄!',
    explanation:
      '구면 위에서 180도 회전 대칭인 6과 9의 혼동을 막기 위해 숫자 하단에 굵은 밑줄을 인쇄해 놓았습니다.',
  },
  {
    id: 'sm-074',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 볼 물리·보안 과학',
    difficulty: '매니아',
    question:
      '로또 볼 중심부에 내장된 초소형 RFID(Radio-Frequency Identification) 태그가 별도의 배터리 없이도 영구적으로 작동하는 원리는?',
    options: [
      '외부 리더기가 쏘는 전자기파(전파)로부터 유도 전류를 얻어 고유 식별 신호를 반사하는 수동형(Passive) 방식이기 때문',
      '공이 부딪힐 때마다 핵융합 에너지를 만들기 때문',
      '태양광 패널이 공 내부에 들어 있기 때문',
      '매주 공을 반으로 갈라 건전지를 교체하기 때문',
    ],
    answer:
      '외부 리더기가 쏘는 전자기파(전파)로부터 유도 전류를 얻어 고유 식별 신호를 반사하는 수동형(Passive) 방식이기 때문',
    funFactTitle:
      '패러데이 전자기 유도 법칙으로 작동하는 무배터리 수동형 RFID!',
    explanation:
      '수동형(Passive) RFID 칩은 배터리가 없어 무게가 0.01g 미만으로 극도로 가볍고 반영구적이며, 리더기 안테나의 전자기장 안에 들어왔을 때만 깨어나 암호화 ID를 전송합니다.',
  },
  {
    id: 'sm-075',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 볼 물리·보안 과학',
    difficulty: '매니아',
    question:
      'RFID 칩을 공의 표면 근처가 아니라 반드시 구의 기하학적 정중앙(무게 중심)에 위치시켜 성형하는 물리학적 이유는?',
    options: [
      '칩이 한쪽으로 치우치면 회전 관성 모멘트가 비대칭이 되어 공이 오뚝이처럼 특정 방향으로만 도는 편향을 막기 위해',
      '전파가 더 멀리 나가게 하기 위해',
      '칩이 추위를 타지 않게 보온하기 위해',
      '색깔이 비치지 않게 하기 위해',
    ],
    answer:
      '칩이 한쪽으로 치우치면 회전 관성 모멘트가 비대칭이 되어 공이 오뚝이처럼 특정 방향으로만 도는 편향을 막기 위해',
    funFactTitle:
      '질량 중심(Center of Mass)과 기하 중심을 완벽히 일치시키는 설계!',
    explanation:
      '구의 질량 중심이 기하학적 중심에서 벗어나면 공중 회전 시 궤적이 흔들리거나 특정 면만 위로 향하게 됩니다. 이를 방지하기 위해 정중앙에 칩을 고정하고 발포 성형합니다.',
  },
  {
    id: 'sm-076',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 볼 물리·보안 과학',
    difficulty: '보통',
    question:
      '방송 스튜디오의 보안 검수관이 로또 볼을 맨손으로 만지지 않고 반드시 흰색 면장갑(또는 정전기 방지 장갑)을 끼고 취급하는 과학적 이유는?',
    options: [
      '손바닥의 유분(기름기)과 땀이 공 표면에 묻어 무게가 늘어나거나 마찰력이 변하는 것을 막기 위해',
      '공이 너무 뜨거워 화상을 입을 수 있기 때문',
      '공에 독성 물질이 발라져 있기 때문',
      '손가락 지문이 카메라에 찍히면 안 되기 때문',
    ],
    answer:
      '손바닥의 유분(기름기)과 땀이 공 표면에 묻어 무게가 늘어나거나 마찰력이 변하는 것을 막기 위해',
    funFactTitle: '손의 지문 기름기조차 허용하지 않는 초정밀 질량 관리!',
    explanation:
      '전자저울의 정밀도가 0.01g 단위이기 때문에 손의 땀이나 피지가 묻으면 질량 오차와 표면 점착력을 유발할 수 있어 반드시 전용 장갑을 착용하고 다룹니다.',
  },
  {
    id: 'sm-077',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 볼 물리·보안 과학',
    difficulty: '매니아',
    question:
      '로또 티켓을 인쇄하는 감열지(Thermal Paper) 표면에는 무색 염료인 류코(Leuco) 염료와 현색제가 발라져 있어, 프린터 헤드가 약 ㅁㅁ~100℃의 열을 가한 부분만 화학 반응을 일으켜 검게 변한다.',
    options: ['70', '10', '500', '1000'],
    answer: '70',
    acceptedAnswers: ['70', '80', '60', '70도'],
    funFactTitle: '열이 닿는 순간 무색 염료가 검은색으로 변하는 열화학 반응!',
    explanation:
      '감열 프린터의 미세 발열 소자(Thermal Head)가 순간적으로 70~100℃의 열을 가하면 코팅층의 현색제가 녹아 류코 염료와 결합하면서 검은색 글자와 QR 코드를 형성합니다.',
  },
  {
    id: 'sm-078',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 볼 물리·보안 과학',
    difficulty: '보통',
    question:
      '로또 당첨 티켓의 글씨가 지워지지 않도록 1년 동안 안전하게 보관하는 과학적으로 가장 올바른 방법은?',
    options: [
      '직사광선과 열기, 습기, 플라스틱 가소제(PVC 지갑)를 피해 어둡고 서늘한 종이 봉투에 보관한다',
      '문구점 코팅기로 뜨겁게 열 코팅을 해 둔다',
      '투명 스카치테이프를 글씨 위에 빈틈없이 붙여 둔다',
      '자동차 대시보드 위 햇볕이 잘 드는 곳에 올려 둔다',
    ],
    answer:
      '직사광선과 열기, 습기, 플라스틱 가소제(PVC 지갑)를 피해 어둡고 서늘한 종이 봉투에 보관한다',
    funFactTitle:
      '열 코팅은 전체가 까매지고, 스카치테이프 접착제는 글씨를 지운다!',
    explanation:
      '감열지는 열에 의해 전체가 검게 변하며, 반대로 일반 투명 테이프의 유기 용제나 비닐 지갑의 가소제 성분과 닿으면 화학 반응이 역전되어 글씨가 하얗게 사라져 버립니다!',
  },
  {
    id: 'sm-079',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 볼 물리·보안 과학',
    difficulty: '보통',
    question:
      '로또 판매점 단말기가 슬립지에 수성 사인펜으로 칠해진 마킹 위치를 빛의 반사율 차이로 읽어내는 광학 판독 약어 기술을 [ㅁㅁㅁ]이라고 한다.',
    options: ['OMR', 'MRI', 'GPS', 'USB'],
    answer: 'OMR',
    acceptedAnswers: ['OMR', 'omr'],
    funFactTitle: '학교 시험 답안지와 똑같은 원리의 OMR 광학 마크 판독기!',
    explanation:
      'OMR 센서는 슬립지에 빛을 쏘아 흰 종이 부분은 빛을 강하게 반사하고, 검거나 붉은 펜으로 칠해진 마킹 부분은 빛을 흡수(반사율 감소)하는 원리로 번호를 0.1초 만에 인식합니다.',
  },
  {
    id: 'sm-080',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 볼 물리·보안 과학',
    difficulty: '매니아',
    question:
      '로또 슬립지의 격자 선과 안내 글자가 주로 붉은색(주황빛 적색) 계열 잉크로 인쇄되어 있는 광학적 이유는?',
    options: [
      '단말기 OMR 센서가 적색광(Red LED)을 쏘기 때문에 붉은 인쇄선은 흰 종이처럼 빛을 반사해 무시하고 검은 마킹만 정확히 읽도록 하기 위해',
      '붉은색이 행운과 재물을 상징하기 때문',
      '붉은색 잉크가 세상에서 가장 저렴하기 때문',
      '밤에 야광으로 빛나게 하기 위해',
    ],
    answer:
      '단말기 OMR 센서가 적색광(Red LED)을 쏘기 때문에 붉은 인쇄선은 흰 종이처럼 빛을 반사해 무시하고 검은 마킹만 정확히 읽도록 하기 위해',
    funFactTitle:
      '적색광 센서 앞에서는 투명 인간이 되는 드롭아웃 컬러(Dropout Color)의 과학!',
    explanation:
      '적색 광원을 쏘면 붉은색 안내선은 적색 빛을 그대로 반사해 센서 눈에 보이지 않는 드롭아웃(Dropout) 효과가 일어나며, 빛을 흡수하는 검은색 펜 마킹 자국만 선명하게 검출됩니다.',
  },
  {
    id: 'sm-081',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 볼 물리·보안 과학',
    difficulty: '매니아',
    question:
      '로또 영수증 우측 상단의 QR 코드는 귀퉁이가 조금 구겨지거나 일부가 오염되어도 스마트폰이 당첨 정보를 정상적으로 읽어냅니다. 여기에 적용된 수학적 오류 정정 부호는?',
    options: [
      '리드-솔로몬 부호 (Reed-Solomon Error Correction Code)',
      '모스 부호 (Morse Code)',
      '점자 부호 (Braille Code)',
      '시저 암호 (Caesar Cipher)',
    ],
    answer: '리드-솔로몬 부호 (Reed-Solomon Error Correction Code)',
    funFactTitle:
      '우주 탐사선 보이저호와 QR 코드에 쓰이는 리드-솔로몬 오류 정정 수학!',
    explanation:
      'QR 코드는 유한체(갈루아 체) 다항식 기반의 리드-솔로몬 오류 정정 알고리즘을 내장하고 있어, 코드 면적의 약 7~30%가 손상되어도 원본 데이터를 완벽히 복원해 냅니다.',
  },
  {
    id: 'sm-082',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 볼 물리·보안 과학',
    difficulty: '보통',
    question:
      'QR 코드의 네 모서리 중 세 곳(좌상, 우상, 좌하)에 큰 정사각형 눈 모양 패턴(Finder Pattern)이 배치되어 있는 컴퓨터 비전 공학적 이유는?',
    options: [
      '스마트폰 카메라가 영수증을 거꾸로 찍거나 비스듬히 찍어도 360도 어느 방향에서나 코드의 위치와 회전 각도를 즉시 계산하기 위해',
      '단순히 디자인이 예뻐 보이게 하기 위해',
      '프린터 열을 식히기 위해',
      '종이가 찢어지지 않게 잡아주기 위해',
    ],
    answer:
      '스마트폰 카메라가 영수증을 거꾸로 찍거나 비스듬히 찍어도 360도 어느 방향에서나 코드의 위치와 회전 각도를 즉시 계산하기 위해',
    funFactTitle: '1:1:3:1:1 흑백 비율로 360도 방향을 잡아내는 파인더 패턴!',
    explanation:
      '세 모서리의 파인더 패턴은 어떤 각도로 가로질러 스캔해도 흑:백:흑:백:흑의 두께 비율이 1:1:3:1:1이 되도록 설계되어 있어 카메라가 즉시 방향과 기울기를 보정합니다.',
  },
  {
    id: 'sm-083',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 볼 물리·보안 과학',
    difficulty: '보통',
    question:
      '로또 영수증 하단에는 QR 코드가 훼손되었을 때도 진위와 당첨 여부를 조회할 수 있도록 약 30자리 이상의 고유 일련번호와 막대 모양의 1차원 [ㅁㅁㅁ]가 함께 인쇄되어 있다.',
    options: ['바코드', '홀로그램', '지문', '스탬프'],
    answer: '바코드',
    acceptedAnswers: ['바코드', 'Barcode', 'barcode'],
    funFactTitle: 'QR 코드 + 1차원 바코드 + 고유 검증 번호의 3중 백업 체계!',
    explanation:
      '감열지 일부가 손상되어 QR 코드가 읽히지 않더라도 하단의 1차원 바코드나 고유 숫자인 TR 번호를 단말기에 입력해 중앙 서버 데이터와 대조할 수 있습니다.',
  },
  {
    id: 'sm-084',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 볼 물리·보안 과학',
    difficulty: '매니아',
    question:
      '전국 수천 개 판매점에서 매주 수천만 장의 로또가 발권될 때, 토요일 오후 8시 마감 직후 중앙 서버의 판매 데이터를 조작할 수 없도록 보장하는 보안 절차는?',
    options: [
      '오후 8시 정각 네트워크 마감 후 전체 판매 데이터베이스의 암호화 해시/검증값을 생성해 독립 감사 시스템과 대조·봉인한 뒤 추첨 방송을 시작한다',
      '추첨이 끝난 뒤 일요일에 판매 데이터를 모은다',
      '판매점 주인들이 전화로 판매량을 불러준다',
      '종이 장부에 연필로 적어 보관한다',
    ],
    answer:
      '오후 8시 정각 네트워크 마감 후 전체 판매 데이터베이스의 암호화 해시/검증값을 생성해 독립 감사 시스템과 대조·봉인한 뒤 추첨 방송을 시작한다',
    funFactTitle:
      '8시 마감부터 8시 35분 추첨 사이의 35분은 전국 데이터 무결성 봉인 시간!',
    explanation:
      '왜 8시에 마감하고 8시 35분에 추첨할까요? 전국 단말기 통신을 차단하고 중앙 서버와 백업 서버, 감사 시스템의 발권 데이터를 읽기 전용으로 암호화 봉인하는 보안 검증 시간이기 때문입니다.',
  },
  {
    id: 'sm-085',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 볼 물리·보안 과학',
    difficulty: '보통',
    question:
      '로또 영수증 용지 뒷면이나 앞면 배경에 복권 로고 워터마크와 특수 형광 은선이 들어가 있는 이유는?',
    options: [
      '일반 영수증 용지에 가짜 당첨 번호를 인쇄하는 위조지폐식 복권 위·변조 범죄를 물리적으로 차단하기 위해',
      '종이 무게를 무겁게 만들기 위해',
      '재활용 쓰레기 분류를 쉽게 하기 위해',
      '접착력을 높이기 위해',
    ],
    answer:
      '일반 영수증 용지에 가짜 당첨 번호를 인쇄하는 위조지폐식 복권 위·변조 범죄를 물리적으로 차단하기 위해',
    funFactTitle: '지폐 수준의 위조 방지 기술이 적용된 공식 로또 전용 감열지!',
    explanation:
      '로또 용지는 일반 포스기 감열지가 아니라 특수 보안 패턴이 인쇄된 전용 용지이며, 중앙 서버의 암호화 일련번호와 일치해야만 당첨금이 지급됩니다.',
  },
  {
    id: 'sm-086',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 볼 물리·보안 과학',
    difficulty: '보통',
    question:
      '로또 볼을 제작하는 발포 폴리우레탄(Polyurethane Foam)이 온도나 습도 변화에 강한 고분자 소재로서 가지는 물리적 장점은?',
    options: [
      '내부에 미세한 독립 기포 구조가 균일하게 분포해 충격 흡수력과 탄성 복원력이 뛰어나며 수분 흡수가 거의 없다',
      '물에 넣으면 녹아서 사라진다',
      '자석에 강하게 달라붙는다',
      '온도가 1도만 올라가도 크기가 2배로 팽창한다',
    ],
    answer:
      '내부에 미세한 독립 기포 구조가 균일하게 분포해 충격 흡수력과 탄성 복원력이 뛰어나며 수분 흡수가 거의 없다',
    funFactTitle:
      '수천 번 충돌해도 찌그러지지 않는 고밀도 미세 기포 폴리우레탄!',
    explanation:
      '독립 기포(Closed-cell) 발포 폴리우레탄은 외부 습기를 빨아들이지 않아 장마철에도 질량(4g)이 변하지 않고 일정한 탄성을 유지합니다.',
  },
  {
    id: 'sm-087',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 볼 물리·보안 과학',
    difficulty: '쉬움',
    question:
      '대한민국 로또 6/45의 볼 색상은 1~10 노랑, 11~20 파랑, 21~30 빨강, 31~40 회색, 41~45 초록으로 총 ㅁ가지 색상이 사용된다.',
    options: ['3', '4', '5', '6'],
    answer: '5',
    acceptedAnswers: ['5', '5가지', '다섯', '5색'],
    funFactTitle: '번호 대역을 한눈에 알려주는 5색 컬러 코딩 시스템!',
    explanation:
      '총 5가지 색상을 10단위 대역별로 배정해 공이 레일을 굴러 내려오는 순간 숫자보다 색상으로 먼저 번호 대역을 인지할 수 있도록 시각 공학적으로 설계되었습니다.',
  },
  {
    id: 'sm-088',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 볼 물리·보안 과학',
    difficulty: '보통',
    question:
      '로또 볼의 5가지 색상(노랑, 파랑, 빨강, 회색, 초록) 위에 숫자를 인쇄할 때, 어떤 색상의 공에서든 숫자가 가장 또렷하게 읽히도록 적용한 시각 디자인 원리는?',
    options: [
      '공 바탕색과 명도 대비(Contrast)가 가장 큰 흰색 원형 바탕 또는 외곽선 안에 굵은 고딕체 숫자를 배치한다',
      '바탕색과 똑같은 색깔의 글씨로 숫자를 적는다',
      '투명한 잉크로 숫자를 적는다',
      '글씨 크기를 1mm 이하로 아주 작게 적는다',
    ],
    answer:
      '공 바탕색과 명도 대비(Contrast)가 가장 큰 흰색 원형 바탕 또는 외곽선 안에 굵은 고딕체 숫자를 배치한다',
    funFactTitle:
      '고속 회전 중에도 카메라에 선명히 잡히는 고대비(High Contrast) 타이포그래피!',
    explanation:
      '어두운 파랑·빨강·회색·초록 볼에서도 숫자가 명확히 식별되도록 명도 대비를 극대화하고, 획의 굵기가 일정한 산세리프(고딕) 서체를 사용합니다.',
  },
  {
    id: 'sm-089',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 볼 물리·보안 과학',
    difficulty: '매니아',
    question:
      '구면 기하학에서 로또 볼 표면에 숫자 12개를 서로 겹치지 않고 모든 방향에서 가장 균등한 간격으로 배치할 때 기준이 되는 정다면체 대칭 구조는?',
    options: [
      '12개의 면(또는 정이십면체의 12개 꼭짓점)을 가진 정십이면체(Dodecahedron) 대칭 배열',
      '4개의 면을 가진 정사면체 배열',
      '6개의 면을 가진 주사위(정육면체) 배열',
      '한쪽 면에만 12개를 몰아서 적는 배열',
    ],
    answer:
      '12개의 면(또는 정이십면체의 12개 꼭짓점)을 가진 정십이면체(Dodecahedron) 대칭 배열',
    funFactTitle: '플라톤의 정다면체 기하학이 숨어 있는 로또 볼의 12면 인쇄!',
    explanation:
      '구면 위에 12개의 점을 가장 균일한 거리로 배치하는 해법은 정십이면체의 각 면 중심(정이십면체의 12개 꼭짓점) 위치에 숫자를 찍는 것입니다. 덕분에 공이 어떻게 멈춰도 정면에서 숫자가 보입니다.',
  },
  {
    id: 'sm-090',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 볼 물리·보안 과학',
    difficulty: '매니아',
    question:
      '지름 45mm(반지름 2.25cm), 질량 4g인 로또 추첨 볼의 평균 밀도는 약 0.084 g/cm³로, 물의 밀도(1 g/cm³)보다 훨씬 낮아 물에 넣으면 [ㅁㅁ]한다.',
    options: ['부유', '침강', '용해', '폭발'],
    answer: '부유',
    acceptedAnswers: ['부유', '뜬다', '부상'],
    funFactTitle: '물보다 10배 이상 가벼운 초저밀도 발포 폴리우레탄 볼!',
    explanation:
      '반지름 2.25cm인 구의 부피는 (4/3)πr³ ≈ 47.7cm³이고 질량이 4g이므로 밀도는 약 0.084g/cm³입니다. 물(1.0g/cm³)보다 훨씬 가벼워 물에 넣으면 둥둥 뜹니다.',
  },
  {
    id: 'sm-091',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 볼 물리·보안 과학',
    difficulty: '매니아',
    question:
      '지름 45mm(4.5cm)인 완전한 구형 로또 볼 1개의 부피를 구의 부피 공식((4/3)πr³)으로 계산하면 약 ㅁㅁ.7 cm³이다.',
    options: ['47', '15', '95', '120'],
    answer: '47',
    acceptedAnswers: ['47', '47.7', '48'],
    funFactTitle: '반지름 2.25cm인 구의 부피는 약 47.7 세제곱센티미터!',
    explanation:
      'r = 2.25cm일 때 r³ ≈ 11.39이고, 여기에 (4/3) × 3.14159를 곱하면 약 47.71cm³가 됩니다.',
  },
  {
    id: 'sm-092',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 볼 물리·보안 과학',
    difficulty: '보통',
    question:
      '로또 추첨에 사용되는 볼 세트는 영구히 쓰지 않고 일정 기간이나 사용 횟수가 지나면 새 볼 세트로 교체합니다. 그 과학적 이유는?',
    options: [
      '반복된 고속 충돌과 공기 마찰로 미세한 표면 마모나 탄성 저하가 발생하는 것을 예방하기 위해',
      '공에 유통기한이 지나면 곰팡이가 피기 때문',
      '매년 유행하는 색상으로 바꾸기 위해',
      '공의 숫자가 저절로 다른 숫자로 바뀌기 때문',
    ],
    answer:
      '반복된 고속 충돌과 공기 마찰로 미세한 표면 마모나 탄성 저하가 발생하는 것을 예방하기 위해',
    funFactTitle:
      '모든 공의 물리적 컨디션을 100% 동일하게 유지하기 위한 주기적 교체!',
    explanation:
      '아무리 내구성이 뛰어난 폴리우레탄이라도 수백 회 추첨을 거치면 미세한 마모가 생길 수 있어 정기적인 정밀 검수와 볼 세트 교체를 실시합니다.',
  },
  {
    id: 'sm-093',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 볼 물리·보안 과학',
    difficulty: '보통',
    question:
      '생방송 추첨 전 볼 무게를 측정하는 정밀 전자저울 위에 투명한 바람막이 케이스(Draft Shield)가 씌워져 있는 이유는?',
    options: [
      '스튜디오 에어컨 바람이나 사람의 숨결로 인해 0.01g 단위의 정밀 저울 눈금이 흔들리는 것을 차단하기 위해',
      '공이 저울 밖으로 도망가는 것을 막기 위해',
      '저울을 돋보기처럼 크게 보이게 하기 위해',
      '공의 온도를 높이기 위해',
    ],
    answer:
      '스튜디오 에어컨 바람이나 사람의 숨결로 인해 0.01g 단위의 정밀 저울 눈금이 흔들리는 것을 차단하기 위해',
    funFactTitle: '숨결 하나에도 반응하는 0.01g 분석용 전자저울의 방풍 챔버!',
    explanation:
      '소수점 둘째 자리(0.01g) 이하를 측정하는 정밀 전자저울은 실내의 미세한 기류에도 압력을 받아 값이 흔들리므로 반드시 투명 방풍 커버 안에서 계량합니다.',
  },
  {
    id: 'sm-094',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 볼 물리·보안 과학',
    difficulty: '매니아',
    question:
      '온라인(동행복권 홈페이지)으로 구매한 전자 로또 티켓이 종이 실물 없이도 위·변조가 불가능한 컴퓨터 공학적 이유는?',
    options: [
      '구매 즉시 중앙 데이터베이스에 타임스탬프와 고유 전자 서명(트랜잭션 ID)이 기록되고 마감 후 해시 봉인되기 때문',
      '직원이 화면을 사진으로 찍어 인화해 두기 때문',
      '구매자의 컴퓨터 바탕화면에만 저장되기 때문',
      '비밀번호가 없기 때문',
    ],
    answer:
      '구매 즉시 중앙 데이터베이스에 타임스탬프와 고유 전자 서명(트랜잭션 ID)이 기록되고 마감 후 해시 봉인되기 때문',
    funFactTitle:
      '실물 분실 위험도 없고 위조도 불가능한 전자 복권 원장 시스템!',
    explanation:
      '인터넷 구매 로또는 중앙 원장 시스템에 암호화된 트랜잭션으로 기록되어 종이 티켓처럼 세탁기에 넣어 훼손되거나 분실할 염려가 전혀 없습니다.',
  },
  {
    id: 'sm-095',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 볼 물리·보안 과학',
    difficulty: '보통',
    question:
      '1세트당 45개씩 들어 있는 로또 추첨 볼 가방 5세트에는 모두 합쳐 총 ㅁㅁㅁ개의 정밀 검수된 로또 볼이 보관되어 있다.',
    options: ['180', '225', '270', '315'],
    answer: '225',
    acceptedAnswers: ['225', '225개'],
    funFactTitle: '45개 × 5세트 = 225개의 엄격 관리되는 공식 추첨 볼!',
    explanation:
      '5개의 볼 세트 가방 각각에 1번부터 45번까지의 공이 들어 있으므로 스튜디오 보관함에는 총 45 × 5 = 225개의 공이 동일한 환경에서 관리됩니다.',
  },
  {
    id: 'sm-096',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 볼 물리·보안 과학',
    difficulty: '보통',
    question:
      '한 회차 추첨에 투입되는 45개의 로또 볼(1개당 4g)의 전체 무게를 모두 합치면 총 ㅁㅁㅁg으로, 스마트폰 1대 무게와 비슷하다.',
    options: ['90', '135', '180', '450'],
    answer: '180',
    acceptedAnswers: ['180', '180g', '180그램'],
    funFactTitle: '45개 공을 전부 합쳐도 스마트폰 한 대 무게인 180g!',
    explanation:
      '공 1개가 4g이므로 45개 전체의 질량 합은 4g × 45 = 180g에 불과합니다. 이 가벼운 총질량 덕분에 하단 송풍기 하나만으로도 45개 전체를 공중에 띄울 수 있습니다.',
  },
  {
    id: 'sm-097',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 볼 물리·보안 과학',
    difficulty: '보통',
    question:
      '로또 슬립지에 마킹할 때 컴퓨터용 흑색 수성 사인펜이나 동봉된 전용 펜 대신 연필이나 옅은 형광펜을 쓰면 단말기 인식이 실패할 수 있는 이유는?',
    options: [
      '연필 흑연의 광택 반사나 형광펜의 높은 빛 투과율 때문에 OMR 센서가 마킹되지 않은 흰 종이로 오인할 수 있기 때문',
      '연필심이 종이를 뚫어버리기 때문',
      '단말기가 색깔을 기분 나빠하기 때문',
      '형광펜이 종이를 무겁게 만들기 때문',
    ],
    answer:
      '연필 흑연의 광택 반사나 형광펜의 높은 빛 투과율 때문에 OMR 센서가 마킹되지 않은 흰 종이로 오인할 수 있기 때문',
    funFactTitle:
      '빛을 확실히 흡수하는 무광 흑색/청색 수성 사인펜이 OMR 인식률 최고!',
    explanation:
      'OMR 센서는 빛의 흡수(반사율 저하)를 감지하므로, 빛을 반사하는 흑연(연필)이나 적색광을 반사하는 붉은색·형광색 펜으로 마킹하면 인식 오류가 날 수 있습니다.',
  },
  {
    id: 'sm-098',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 볼 물리·보안 과학',
    difficulty: '매니아',
    question:
      '공에 내장된 RFID 태그를 추첨 전 전용 리더기로 스캔할 때 화면에 표시되는 검증 정보는 무엇일까요?',
    options: [
      '공 겉면에 적힌 번호(1~45)와 칩 내부에 암호화되어 저장된 고유 식별 번호가 100% 일치하는지 여부',
      '그 공이 오늘 당첨될 확률 퍼센트',
      '공 내부의 현재 기압',
      '공이 지금까지 몇 번 당첨되었는지 누적 횟수',
    ],
    answer:
      '공 겉면에 적힌 번호(1~45)와 칩 내부에 암호화되어 저장된 고유 식별 번호가 100% 일치하는지 여부',
    funFactTitle: '겉 번호와 속 칩의 암호 코드를 1:1 매칭하는 RFID 검수!',
    explanation:
      '외부에서 똑같은 모양으로 만든 가짜 공을 몰래 섞어 넣더라도 암호화된 RFID 고유 시리얼과 일치하지 않으면 즉시 경보가 울려 위조 볼 투입이 불가능합니다.',
  },

  // =========================================================================
  // 3. 로또 조합론과 등수별 확률 심화 (sm-099 ~ sm-133)
  // =========================================================================
  {
    id: 'sm-099',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 조합론과 등수별 확률',
    difficulty: '보통',
    question:
      '로또 6/45에서 공이 뽑히는 순서는 당첨 등수와 아무 상관이 없습니다. 이처럼 순서를 고려하지 않고 n개 중 r개를 뽑는 경우의 수를 수학에서 무엇이라고 할까요?',
    options: [
      '조합 (Combination, nCr)',
      '순열 (Permutation, nPr)',
      '미분 (Differentiation)',
      '적분 (Integration)',
    ],
    answer: '조합 (Combination, nCr)',
    funFactTitle:
      '뽑히는 순서가 중요하면 순열(nPr), 순서 상관없이 모으면 조합(nCr)!',
    explanation:
      '로또는 1, 2, 3, 4, 5, 6 순서로 뽑히든 6, 5, 4, 3, 2, 1 순서로 뽑히든 똑같은 1등이므로 순열을 6!(720)으로 나눈 조합(45C6)으로 확률을 계산합니다.',
  },
  {
    id: 'sm-100',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 조합론과 등수별 확률',
    difficulty: '매니아',
    question:
      '만약 로또 6/45가 뽑히는 공의 순서까지 정확히 맞혀야 1등이 되는 [순열(45P6)] 게임이었다면, 지금보다 당첨 경우의 수가 6!(6팩토리얼)배인 ㅁㅁㅁ배나 더 어려워졌을 것이다.',
    options: ['720', '120', '36', '3600'],
    answer: '720',
    acceptedAnswers: ['720', '720배'],
    funFactTitle: '6! = 6 × 5 × 4 × 3 × 2 × 1 = 720가지 순서!',
    explanation:
      '6개의 번호를 일렬로 나열하는 방법의 수는 6! = 720가지입니다. 순서까지 맞혀야 한다면 1등 확률은 8,145,060 × 720 = 약 58억 6,444만 분의 1이 됩니다!',
  },
  {
    id: 'sm-101',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 조합론과 등수별 확률',
    difficulty: '보통',
    question:
      '전체 8,145,060가지 로또 조합 중에서 특정 회차에 2등(당첨번호 5개 일치 + 보너스 볼 1개 일치)에 해당하는 조합은 딱 ㅁ가지뿐이다.',
    options: ['1', '6', '45', '234'],
    answer: '6',
    acceptedAnswers: ['6', '6가지', '여섯'],
    funFactTitle: '1등은 1가지, 2등은 6가지(6C5 × 1C1)!',
    explanation:
      '당첨번호 6개 중 5개를 고르는 방법(6C5 = 6가지)에 보너스 번호 1개를 고르는 방법(1C1 = 1가지)을 곱하면 2등 조합은 총 6가지입니다.',
  },
  {
    id: 'sm-102',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 조합론과 등수별 확률',
    difficulty: '보통',
    question:
      '로또 1등 당첨 확률(1/8,145,060)과 비교했을 때, 2등 당첨 확률(6/8,145,060 = 1/1,357,510)은 정확히 몇 배 더 높을까요?',
    options: ['6배', '2배', '10배', '45배'],
    answer: '6배',
    funFactTitle: '2등은 1등보다 정확히 6배 잘 나오고, 약 135만 분의 1의 확률!',
    explanation:
      '1등 조합은 단 1개, 2등 조합은 6개이므로 2등에 당첨될 확률은 1등의 정확히 6배인 1/1,357,510입니다.',
  },
  {
    id: 'sm-103',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 조합론과 등수별 확률',
    difficulty: '매니아',
    question:
      '전체 8,145,060가지 조합 중에서 3등(본 번호 5개 일치 + 나머지 1개는 보너스 볼도 아닌 38개 중 하나)에 해당하는 조합의 개수는 총 ㅁㅁㅁ가지이다.',
    options: ['234', '228', '240', '360'],
    answer: '228',
    acceptedAnswers: ['228', '228가지', '234', '234가지'],
    funFactTitle:
      '보너스 볼 제외 시 6C5 × 38C1 = 228가지 (2등 포함 5개 일치는 234가지)!',
    explanation:
      '본 번호 6개 중 5개를 고르고(6가지), 본 번호도 보너스 볼도 아닌 나머지 38개 번호 중 1개를 고르는 경우의 수는 6 × 38 = 228가지(약 1/35,724)입니다. (보너스 볼을 포함한 5개 일치 전체는 6 × 39 = 234가지)',
  },
  {
    id: 'sm-104',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 조합론과 등수별 확률',
    difficulty: '보통',
    question:
      '로또 6/45에서 3등(본 번호 5개 일치, 보너스 볼 불일치)에 당첨될 수학적 확률은 약 얼마일까요?',
    options: [
      '약 1 / 35,724 (228 / 8,145,060)',
      '약 1 / 1,357,510',
      '약 1 / 733',
      '약 1 / 45',
    ],
    answer: '약 1 / 35,724 (228 / 8,145,060)',
    funFactTitle: '약 3만 5,724게임 중 1게임꼴로 탄생하는 3등!',
    explanation:
      '8,145,060 ÷ 228 = 35,723.947...로, 3등 당첨 확률은 약 35,724분의 1입니다.',
  },
  {
    id: 'sm-105',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 조합론과 등수별 확률',
    difficulty: '매니아',
    question:
      '전체 8,145,060가지 조합 중에서 4등(본 번호 4개 일치 + 나머지 2개 불일치, 6C4 × 39C2)에 해당하는 경우의 수는 총 [11,1ㅁㅁ]가지이다.',
    options: ['15', '00', '45', '99'],
    answer: '15',
    acceptedAnswers: ['15', '11115', '11,115'],
    funFactTitle: '6C4(15) × 39C2(741) = 11,115가지의 4등 조합!',
    explanation:
      '당첨번호 6개 중 4개를 맞히고(6C4 = 15), 나머지 39개 중 2개를 뽑는(39C2 = 741) 경우의 수는 15 × 741 = 11,115가지로, 확률은 약 1/733입니다.',
  },
  {
    id: 'sm-106',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 조합론과 등수별 확률',
    difficulty: '보통',
    question:
      '고정 당첨금 50,000원을 받는 로또 4등(본 번호 4개 일치)의 당첨 확률은 약 1 / ㅁㅁㅁ이다.',
    options: ['73', '733', '7330', '73300'],
    answer: '733',
    acceptedAnswers: ['733'],
    funFactTitle: '약 733게임 중 1번 찾아오는 5만 원의 행운, 4등!',
    explanation:
      '8,145,060 ÷ 11,115 ≈ 732.798이므로, 4등 당첨 확률은 약 733분의 1입니다.',
  },
  {
    id: 'sm-107',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 조합론과 등수별 확률',
    difficulty: '매니아',
    question:
      '전체 8,145,060가지 조합 중에서 5등(본 번호 3개 일치, 6C3 × 39C3)에 해당하는 조합의 개수는 총 [182,ㅁ80]가지이다.',
    options: ['7', '1', '5', '9'],
    answer: '7',
    acceptedAnswers: ['7', '182780', '182,780'],
    funFactTitle: '6C3(20) × 39C3(9,139) = 182,780가지의 5등 조합!',
    explanation:
      '당첨번호 6개 중 3개를 고르는 20가지와 나머지 39개 중 3개를 고르는 9,139가지를 곱하면 182,780가지가 되며, 확률은 약 1/44.56(약 1/45)입니다.',
  },
  {
    id: 'sm-108',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 조합론과 등수별 확률',
    difficulty: '매니아',
    question:
      '내가 산 로또 1게임에서 당첨번호 6개 중 단 1개도 맞히지 못할(0개 일치, 완전 무당첨) 수학적 확률은 약 몇 %일까요?',
    options: [
      '약 40.0% (39C6 / 45C6 = 3,262,623 / 8,145,060)',
      '약 99.9%',
      '약 5.0%',
      '약 10.0%',
    ],
    answer: '약 40.0% (39C6 / 45C6 = 3,262,623 / 8,145,060)',
    funFactTitle:
      '번호를 1개 이상 맞힐 확률이 약 60%, 1개도 못 맞힐 확률이 약 40%!',
    explanation:
      '당첨번호 6개를 제외한 39개 중에서만 6개를 모두 고를 확률은 39C6 / 45C6 = 3,262,623 / 8,145,060 ≈ 40.06%입니다. 즉 로또 1줄을 사면 60% 확률로 최소 1개 이상의 숫자는 맞힙니다!',
  },
  {
    id: 'sm-109',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 조합론과 등수별 확률',
    difficulty: '보통',
    question:
      '로또 1게임을 샀을 때 본 번호 6개 중 정확히 몇 개가 일치할 확률이 수학적으로 가장 높을까요?',
    options: [
      '1개 일치 (약 42.4%)',
      '0개 일치 (약 40.1%)',
      '2개 일치 (약 15.2%)',
      '3개 일치 (약 2.2%)',
    ],
    answer: '1개 일치 (약 42.4%)',
    funFactTitle: '0개 일치(40.1%)보다 1개 일치(42.4%)가 확률이 더 높다!',
    explanation:
      '6C1 × 39C5 = 6 × 575,757 = 3,454,542가지로 전체의 약 42.41%를 차지합니다. 즉 로또 한 줄을 사면 번호 1개를 맞히는 경우가 가장 흔합니다.',
  },
  {
    id: 'sm-110',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 조합론과 등수별 확률',
    difficulty: '매니아',
    question:
      '본 번호 2개는 맞혔지만 아쉽게도 5등(3개 일치)에 딱 1개 모자라 낙첨되는 경우(6C2 × 39C4)는 전체의 약 ㅁㅁ.2%로, 7게임 중 1번꼴로 겪게 된다.',
    options: ['15', '35', '55', '75'],
    answer: '15',
    acceptedAnswers: ['15', '15.2', '15%'],
    funFactTitle: '6C2(15) × 39C4(82,251) = 1,233,765가지 (약 15.15%)!',
    explanation:
      '5,000원(5게임)어치를 사면 평균적으로 그중 1게임 정도는 2개가 일치해 "아깝게 하나 차이로 5등을 놓쳤다"는 느낌을 받게 됩니다.',
  },
  {
    id: 'sm-111',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 조합론과 등수별 확률',
    difficulty: '매니아',
    question:
      '전체 8,145,060가지 조합 중 1등~5등 당첨 조합(총 194,130가지)을 뺀 나머지 무당첨(낙첨) 조합의 총개수는 [7,950,9ㅁ4]가지이다.',
    options: ['2', '3', '5', '8'],
    answer: '2',
    acceptedAnswers: ['2', '7950924', '7,950,924'],
    funFactTitle:
      '당첨 조합 194,130가지 vs 낙첨 조합 7,950,924가지 (실제 3등 228가지 기준 7,950,930가지)!',
    explanation:
      '1등(1) + 2등(6) + 3등(228 또는 5개 일치 전체 234) + 4등(11,115) + 5등(182,780)을 제외한 약 795만 가지(전체의 약 97.71%)가 0~2개 일치 낙첨 조합입니다.',
  },
  {
    id: 'sm-112',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 조합론과 등수별 확률',
    difficulty: '보통',
    question:
      '로또 6/45에서 본 번호 4개를 맞히고, 추가로 보너스 볼 1개까지 맞혔다면(4개 + 보너스 볼 일치) 최종 몇 등에 해당할까요?',
    options: [
      '보너스 볼은 2등 판정에만 쓰이므로 그대로 4등(50,000원)이다',
      '3등으로 한 단계 승격된다',
      '특별상 50만 원을 받는다',
      '2등과 3등의 중간 당첨금을 받는다',
    ],
    answer: '보너스 볼은 2등 판정에만 쓰이므로 그대로 4등(50,000원)이다',
    funFactTitle:
      '보너스 볼은 본 번호 5개 일치자 중에서 2등을 가려낼 때만 작동!',
    explanation:
      '많은 분들이 본 번호 4개 + 보너스 볼 1개를 맞히면 3등이 되는 줄 오해하지만, 규정상 보너스 볼은 오직 본 번호 5개 일치 시 2등과 3등을 구분할 때만 적용됩니다.',
  },
  {
    id: 'sm-113',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 조합론과 등수별 확률',
    difficulty: '쉬움',
    question:
      '로또 6/45에서 본 번호 2개와 보너스 볼 1개를 맞혀 총 3개의 숫자가 추첨 화면에 나왔다면 당첨 결과는 어떻게 될까요?',
    options: [
      '낙첨(꽝)이다 — 5등은 반드시 본 번호 6개 중에서 3개가 일치해야 한다',
      '5등(5,000원)에 당첨된다',
      '보너스상 1,000원을 받는다',
      '다음 주 무료 쿠폰을 받는다',
    ],
    answer:
      '낙첨(꽝)이다 — 5등은 반드시 본 번호 6개 중에서 3개가 일치해야 한다',
    funFactTitle: '2개 + 보너스 볼 1개는 아쉽게도 5등이 아닌 낙첨!',
    explanation:
      '5등의 당첨 기준은 보너스 볼을 제외한 [본 번호 6개 중 3개 일치]이므로, 본 번호 2개 + 보너스 볼 1개는 등수에 들지 못합니다.',
  },
  {
    id: 'sm-114',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 조합론과 등수별 확률',
    difficulty: '보통',
    question:
      '마음에 드는 후보 번호 7개를 골라 그중 6개를 뽑는 모든 조합(7C6)을 한꺼번에 구매하려면 총 ㅁ게임을 마킹하면 된다.',
    options: ['6', '7', '14', '21'],
    answer: '7',
    acceptedAnswers: ['7', '7게임', '일곱'],
    funFactTitle: '7C6 = 7C1 = 7가지! 7개 번호 풀 마킹은 딱 7게임!',
    explanation:
      ' 조합의 대칭 성질(nCr = nC(n-r))에 의해 7개 중 6개를 고르는 경우의 수는 제외할 1개를 고르는 경우의 수(7C1 = 7가지)와 정확히 같습니다.',
  },
  {
    id: 'sm-115',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 조합론과 등수별 확률',
    difficulty: '매니아',
    question:
      '후보 번호 8개를 골라 그 안에서 가능한 모든 6개 번호 조합(8C6 = 8C2)을 빠짐없이 구매하려면 총 ㅁㅁ게임이 필요하다.',
    options: ['16', '28', '36', '56'],
    answer: '28',
    acceptedAnswers: ['28', '28게임'],
    funFactTitle: '8C6 = 8C2 = (8 × 7) ÷ 2 = 28가지 조합!',
    explanation:
      '8개 번호로 풀 조합을 구성하면 28게임이 되며, 만약 내가 고른 8개 번호 안에 1등 번호 6개가 모두 들어 있다면1등 1게임 + 3등 12게임 + 4등 15게임에 동시 당첨됩니다!',
  },
  {
    id: 'sm-116',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 조합론과 등수별 확률',
    difficulty: '매니아',
    question:
      '절대 빠지지 않을 것 같은 확신의 [고정수] 1개를 미리 정해 두고 나머지 44개 번호 중 5개를 고른다면, 가능한 전체 조합의 수는 44C5 = [1,086,00ㅁ]가지로 줄어든다.',
    options: ['8', '0', '5', '9'],
    answer: '8',
    acceptedAnswers: ['8', '1086008', '1,086,008'],
    funFactTitle:
      '고정수 1개가 실제로 맞다면 1등 확률은 7.5배 상승(약 108만 분의 1)!',
    explanation:
      '45C6(8,145,060)에서 고정수 1개를 맞혔다는 조건부 상황에서는 나머지 44개 중 5개만 맞히면 되므로 경우의 수가 44C5 = 1,086,008가지(전체의 6/45 = 13.3%)가 됩니다.',
  },
  {
    id: 'sm-117',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 조합론과 등수별 확률',
    difficulty: '매니아',
    question:
      'Hactto의 필터 기능처럼 이번 주에 나오지 않을 것 같은 [제외수] 5개를 골라 제외하고 나머지 40개 번호 중에서만 6개를 조합(40C6)했을 때, 만약 제외수 5개가 실제로 하나도 당첨번호에 나오지 않았다면 1등 당첨 확률은 어떻게 될까요?',
    options: [
      '경우의 수가 40C6(3,838,380가지)으로 줄어들어 1등 확률이 약 2.12배 높아진다',
      '확률은 8,145,060분의 1로 전혀 변하지 않는다',
      '확률이 100배 낮아진다',
      '무조건 1등에 당첨된다',
    ],
    answer:
      '경우의 수가 40C6(3,838,380가지)으로 줄어들어 1등 확률이 약 2.12배 높아진다',
    funFactTitle:
      '제외수 5개만 정확히 피해도 전체 조합의 절반 이상(53%)이 소거된다!',
    explanation:
      '40C6 = 3,838,380가지이므로 8,145,060가지 대비 절반 이하로 압축됩니다. 물론 제외한 5개 중 당첨번호가 1개라도 나오면 1등 확률은 0이 되므로 신중한 통계 분석이 필요합니다.',
  },
  {
    id: 'sm-118',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 조합론과 등수별 확률',
    difficulty: '보통',
    question:
      '서로 다른 번호 조합으로 로또 5게임(5,000원)을 구매했을 때 1등에 당첨될 확률은 얼마일까요?',
    options: [
      '5 / 8,145,060 (약 1 / 1,629,012)',
      '1 / 8,145,060',
      '5 × 5 / 8,145,060',
      '1 / 45',
    ],
    answer: '5 / 8,145,060 (약 1 / 1,629,012)',
    funFactTitle:
      '한 회차에 서로 다른 5줄을 사면 확률은 정직하게 5배(약 163만 분의 1)!',
    explanation:
      '한 회차에서 1등 조합은 오직 하나뿐이므로 서로 다른 조합 5개를 사면 배반사건의 덧셈 정리에 의해 당첨 확률이 정확히 5/8,145,060가 됩니다.',
  },
  {
    id: 'sm-119',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 조합론과 등수별 확률',
    difficulty: '보통',
    question:
      '같은 회차에 똑같은 번호 조합으로 5게임(5,000원)을 중복 구매하면 당첨 확률과 당첨금은 어떻게 될까요?',
    options: [
      '1등 당첨 확률은 1게임 산 것과 똑같지만(1/8,145,060), 만약 1등에 당첨되면 전체 1등 당첨금에서 내 몫(지분)이 커진다',
      '1등 당첨 확률이 5배로 높아진다',
      '중복 구매한 티켓은 무효 처리된다',
      '당첨금을 1게임치만 지급한다',
    ],
    answer:
      '1등 당첨 확률은 1게임 산 것과 똑같지만(1/8,145,060), 만약 1등에 당첨되면 전체 1등 당첨금에서 내 몫(지분)이 커진다',
    funFactTitle:
      '확률은 그대로지만 당첨 시 지분(N분의 5)이 늘어나는 중복 마킹!',
    explanation:
      '같은 번호 5줄을 사면 경우의 수는 1가지뿐이라 확률은 늘지 않습니다. 다만 다른 1등 당첨자가 1명 더 있을 때 원래는 1/2씩 나누지만, 내가 5줄을 샀다면 총 6명 중 5명 몫(5/6)을 내가 가져가게 됩니다.',
  },
  {
    id: 'sm-120',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 조합론과 등수별 확률',
    difficulty: '보통',
    question:
      '동전을 연속으로 던질 때 앞면이 23번 연속으로 나올 확률(1 / 2²³ = 1 / 8,388,608)과 로또 6/45 1등 당첨 확률(1 / 8,145,060)을 비교하면 어느 쪽이 더 일어날 확률이 높을까요?',
    options: [
      '로또 1등에 당첨될 확률이 동전 23번 연속 앞면 확률보다 약간 더 높다',
      '동전 23번 연속 앞면이 나올 확률이 100배 더 높다',
      '동전은 10번 이상 연속 앞면이 절대 나올 수 없다',
      '두 확률 모두 50%이다',
    ],
    answer:
      '로또 1등에 당첨될 확률이 동전 23번 연속 앞면 확률보다 약간 더 높다',
    funFactTitle:
      '동전 23번 연속 앞면(약 839만 분의 1)과 맞먹는 로또 1등(약 815만 분의 1)!',
    explanation:
      '2²³ = 8,388,608이므로, 동전을 던져 23번 연속 앞면이 나오는 기적보다 로또 1등(1/8,145,060) 확률이 근소하게 더 높습니다!',
  },
  {
    id: 'sm-121',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 조합론과 등수별 확률',
    difficulty: '보통',
    question:
      '만약 로또가 45개 중 6개를 뽑는(6/45) 대신 독일이나 영국 초기처럼 49개 중 6개를 뽑는 [로또 6/49] 방식이었다면 1등 당첨 경우의 수(49C6)는 약 얼마일까요?',
    options: [
      '13,983,816가지 (약 1,398만 분의 1)',
      '8,145,060가지',
      '1,000,000가지',
      '100,000,000가지',
    ],
    answer: '13,983,816가지 (약 1,398만 분의 1)',
    funFactTitle:
      '공이 45개에서 49개로 딱 4개만 늘어도 1등 확률은 1.7배 어려워진다!',
    explanation:
      '49C6 = 13,983,816으로, 공이 4개만 추가되어도 조합의 수는 814만 가지에서 1,398만 가지로 급증합니다.',
  },
  {
    id: 'sm-122',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 조합론과 등수별 확률',
    difficulty: '매니아',
    question:
      '미국의 대표 복권인 파워볼(Powerball)은 흰 공 69개 중 5개를 뽑고(69C5), 빨간 파워볼 26개 중 1개를 뽑습니다(26C1). 파워볼 1등 당첨 확률은 약 얼마일까요?',
    options: [
      '약 2억 9,220만 분의 1 (한국 로또보다 약 36배 어려움)',
      '약 814만 분의 1 (한국 로또와 동일)',
      '약 100만 분의 1',
      '약 1만 분의 1',
    ],
    answer: '약 2억 9,220만 분의 1 (한국 로또보다 약 36배 어려움)',
    funFactTitle:
      '2억 9,220만 분의 1! 그래서 수십 회 이월되며 조 단위 당첨금이 터진다!',
    explanation:
      '69C5(11,238,513) × 26 = 292,201,338가지입니다. 한국 로또보다 당첨이 약 36배 어려운 대신 이월이 반복되어 수천억~조 단위의 잭팟이 만들어집니다.',
  },
  {
    id: 'sm-123',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 조합론과 등수별 확률',
    difficulty: '보통',
    question:
      '특정 번호 1개(예: 행운의 7번)가 이번 주 본 번호 6개 안에 포함되어 뽑힐 수학적 확률(약 13.3%)은 6 / 45, 즉 기약분수로 약분하면 2 / ㅁㅁ이다.',
    options: ['15', '10', '20', '45'],
    answer: '15',
    acceptedAnswers: ['15', '15분의2'],
    funFactTitle:
      '내가 좋아하는 숫자 1개가 당첨번호 6개에 들어갈 확률은 15분의 2(13.3%)!',
    explanation:
      '45개의 공 중 6개가 본 번호로 뽑히므로 임의의 특정 번호 1개가 본 번호에 포함될 확률은 44C5 / 45C6 = 6/45 = 2/15(약 13.33%)입니다.',
  },
  {
    id: 'sm-124',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 조합론과 등수별 확률',
    difficulty: '보통',
    question:
      '보너스 볼까지 포함한 총 7개의 추첨 공 안에 내가 고른 특정 숫자 1개가 등장할 확률은 ㅁ / 45 (약 15.6%)이다.',
    options: ['7', '6', '1', '10'],
    answer: '7',
    acceptedAnswers: ['7', '7/45'],
    funFactTitle:
      '45개 중 7개가 나오므로 개별 번호는 평균 6.4회차마다 한 번씩 등장!',
    explanation:
      '본 번호 6개와 보너스 볼 1개를 합쳐 매 회차 7개의 공이 뽑히므로 특정 번호가 방송 화면에 나올 확률은 7/45(약 15.56%)입니다.',
  },
  {
    id: 'sm-125',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 조합론과 등수별 확률',
    difficulty: '매니아',
    question:
      '내가 가장 좋아하는 숫자 2개(예: 7번과 14번)가 한 회차의 본 번호 6개 안에 동시에 나란히 당첨번호로 뽑힐 확률((6/45) × (5/44))은 얼마일까요?',
    options: [
      '1 / 66 (약 1.52%)',
      '1 / 10 (10%)',
      '1 / 1,000 (0.1%)',
      '1 / 2 (50%)',
    ],
    answer: '1 / 66 (약 1.52%)',
    funFactTitle:
      '특정 두 숫자가 한 회차에 동반 출현할 확률은 66분의 1(약 1.5%)!',
    explanation:
      '43C4 / 45C6 = (6 × 5) / (45 × 44) = 30 / 1,980 = 1 / 66입니다. 즉 특정 두 번호(궁합수)는 평균적으로 66주(약 1년 3개월)에 한 번꼴로 함께 출현합니다.',
  },
  {
    id: 'sm-126',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 조합론과 등수별 확률',
    difficulty: '매니아',
    question:
      '조합론에서 45개 중 6개를 뽑는 경우의 수(45C6)는 45개 중 몇 개를 남겨둘지 고르는 경우의 수와 정확히 같을까요?',
    options: [
      '39개를 고르는 경우의 수 (45C39)',
      '6개를 나열하는 순열 (45P6)',
      '45를 6으로 나눈 몫',
      '6의 45제곱',
    ],
    answer: '39개를 고르는 경우의 수 (45C39)',
    funFactTitle:
      '당첨될 6개를 뽑는 것은 탈락할 39개를 고르는 것과 수학적으로 동일하다!',
    explanation:
      '조합의 항등식 nCr = nC(n-r)에 의해 45C6 = 45C39 = 8,145,060입니다.',
  },
  {
    id: 'sm-127',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 조합론과 등수별 확률',
    difficulty: '보통',
    question:
      '한 회차에서 전국적으로 로또가 정확히 8,145,060게임(약 81억 4,500만 원어치)이 모두 자동으로 판매되었다면, 그 회차의 1등 당첨자 수는 무조건 1명일까요?',
    options: [
      '아니다 — 무작위 독립 추출이므로 어떤 번호는 여러 번 팔리고 어떤 번호는 한 번도 안 팔려 0명일 수도, 2명 이상일 수도 있다',
      '그렇다 — 8,145,060게임이 팔리면 무조건 모든 조합이 1장씩 팔려 정확히 1명이 나온다',
      '무조건 10명이 나온다',
      '자동 구매에서는 1등이 나올 수 없다',
    ],
    answer:
      '아니다 — 무작위 독립 추출이므로 어떤 번호는 여러 번 팔리고 어떤 번호는 한 번도 안 팔려 0명일 수도, 2명 이상일 수도 있다',
    funFactTitle:
      '푸아송 분포(Poisson Distribution): 평균이 1명일 때 0명일 확률은 약 36.8%!',
    explanation:
      '각 자동 발권은 독립적으로 난수를 생성하므로 814만 장이 팔려도 약 36.8%(1/e)의 조합은 단 한 장도 팔리지 않으며, 실제 한 회차에는 약 1억 게임 이상이 판매되어 평균 10~15명 내외의 1등이 나옵니다.',
  },
  {
    id: 'sm-128',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 조합론과 등수별 확률',
    difficulty: '보통',
    question:
      '어떤 회차의 총 로또 판매 금액이 1,000억 원(총 1억 게임 판매)이라면, 산술적인 1등 당첨자 수의 기댓값(평균)은 100,000,000 ÷ 8,145,060 ≈ 약 ㅁㅁ명이다.',
    options: ['12', '2', '50', '100'],
    answer: '12',
    acceptedAnswers: ['12', '12명', '12.3'],
    funFactTitle:
      '1억 게임 판매 시 1등 당첨자 수의 수학적 기댓값은 약 12.28명!',
    explanation:
      '총 판매 게임 수(N)에 1등 확률(p = 1/8,145,060)을 곱한 값(Np)이 기대 당첨자 수입니다. 1억 게임이 팔릴 때 평균 약 12명의 1등이 배출됩니다.',
  },
  {
    id: 'sm-129',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 조합론과 등수별 확률',
    difficulty: '매니아',
    question:
      '41~45번 구간(초록색 볼)에는 공이 딱 5개뿐입니다. 한 회차의 본 번호 6개 안에 초록색 공 5개가 전부 다 포함(41, 42, 43, 44, 45 + 나머지 1~40번 중 1개)될 경우의 수는 총 몇 가지일까요?',
    options: ['40가지', '1가지', '5가지', '8,145,060가지'],
    answer: '40가지',
    funFactTitle: '5C5(1) × 40C1(40) = 단 40가지뿐인 초록색 5개 몰아치기!',
    explanation:
      '초록색 공 5개를 모두 뽑는 방법 1가지에 나머지 1~40번 중 1개를 고르는 방법 40가지를 곱해 전체 814만 가지 중 단 40가지만 존재합니다.',
  },
  {
    id: 'sm-130',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 조합론과 등수별 확률',
    difficulty: '보통',
    question:
      '로또 6/45에서 5등 당첨 확률(약 1/45)은 4등 당첨 확률(약 1/733)보다 약 몇 배 더 높을까요?',
    options: ['약 16.4배', '약 2배', '약 100배', '약 1,000배'],
    answer: '약 16.4배',
    funFactTitle: '5등 16번 당첨될 때 4등 1번 당첨되는 비율!',
    explanation:
      '5등 경우의 수(182,780) ÷ 4등 경우의 수(11,115) = 16.444...로, 5등이 4등보다 약 16.4배 자주 당첨됩니다.',
  },
  {
    id: 'sm-131',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 조합론과 등수별 확률',
    difficulty: '보통',
    question:
      '로또 6/45에서 4등 당첨 확률(약 1/733)은 3등 당첨 확률(약 1/35,724)보다 약 몇 배 더 높을까요?',
    options: ['약 48.8배', '약 5배', '약 10배', '약 500배'],
    answer: '약 48.8배',
    funFactTitle:
      '4등(5만 원)에서 3등(약 150만 원)으로 넘어가는 확률 장벽은 약 49배!',
    explanation:
      '4등 경우의 수(11,115) ÷ 3등 경우의 수(228) ≈ 48.75배입니다. 당첨금이 약 30배 커지는 만큼 확률도 약 49배 어려워집니다.',
  },
  {
    id: 'sm-132',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 조합론과 등수별 확률',
    difficulty: '보통',
    question:
      '로또 6/45에서 3등 당첨 확률(228가지)은 2등 당첨 확률(6가지)보다 정확히 몇 배 더 높을까요?',
    options: ['38배', '6배', '10배', '100배'],
    answer: '38배',
    funFactTitle:
      '나머지 1개 번호가 보너스 볼(1개)이냐 아니냐(38개)가 가르는 38배의 차이!',
    explanation:
      '본 번호 5개를 맞힌 상태에서 마지막 1개 번호가 보너스 볼 1개와 일치하면 2등(6가지), 나머지 38개 번호 중 하나이면 3등(6×38=228가지)이므로 정확히 38배 차이가 납니다.',
  },
  {
    id: 'sm-133',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '로또 조합론과 등수별 확률',
    difficulty: '매니아',
    question:
      '최소 몇 장의 로또 조합을 사야 어떤 당첨번호가 나오든 무조건 5등(3개 일치) 이상이 최소 1장 당첨된다고 100% 수학적으로 보장할 수 있는지 연구하는 조합론의 난제를 무엇이라고 할까요?',
    options: [
      '복권 커버링 문제 (Lottery Covering Design Problem / 휠링 시스템)',
      '페르마의 마지막 정리 (Fermat’s Last Theorem)',
      '골드바흐의 추측 (Goldbach’s Conjecture)',
      '리만 가설 (Riemann Hypothesis)',
    ],
    answer: '복권 커버링 문제 (Lottery Covering Design Problem / 휠링 시스템)',
    funFactTitle:
      '조합론 수학자들의 연구 주제인 로또 최소 커버링 디자인(Wheeling System)!',
    explanation:
      '부분집합들이 전체 조합 공간을 최소한의 티켓으로 덮도록 설계하는 조합론 분야를 커버링 디자인(Covering Design) 또는 로또 휠링 시스템(Wheeling System)이라고 합니다.',
  },

  // =========================================================================
  // 4. 확률론과 통계 법칙 심화 (sm-134 ~ sm-163)
  // =========================================================================
  {
    id: 'sm-134',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '확률론과 통계 법칙',
    difficulty: '보통',
    question:
      '추첨 횟수가 10번일 때는 번호별 출현 횟수 차이가 커 보이지만, 추첨 횟수가 1,000번, 10,000번으로 한없이 늘어날수록 각 번호의 출현 비율이 이론적 확률(1/45)에 가까워지는 수학 법칙을 [ㅁ 수의 법칙(Law of Large Numbers)]이라고 한다.',
    options: ['큰', '작은', '소', '역'],
    answer: '큰',
    acceptedAnswers: ['큰', '큰수', '큰수의법칙', '대수'],
    funFactTitle:
      '야코프 베르누이가 증명한 확률론의 기둥, 큰 수의 법칙(대수의 법칙)!',
    explanation:
      '시행 횟수(N)가 커질수록 표본 평균과 상대 도수가 수학적 모평균·모확률에 수렴한다는 법칙으로, 회차가 누적될수록 1~45번 볼의 출현 비율 편차(%)는 점점 줄어듭니다.',
  },
  {
    id: 'sm-135',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '확률론과 통계 법칙',
    difficulty: '매니아',
    question:
      '[큰 수의 법칙]에 대한 흔한 오해 중 하나로, "추첨 횟수가 많아지면 가장 많이 나온 번호와 가장 적게 나온 번호의 [출현 횟수 차이(절댓값)]도 0으로 줄어들 것이다"라는 생각은 수학적으로 맞을까요?',
    options: [
      '틀리다 — 비율(%)의 차이는 0에 가까워지지만, 절대 횟수(개수)의 차이는 시행이 늘어날수록 오히려 벌어질 수 있다',
      '맞다 — 1,000회가 되면 모든 번호가 정확히 똑같은 횟수로 맞춰진다',
      '추첨기가 알아서 적게 나온 공을 더 자주 뽑아준다',
      '홀수만 횟수가 같아진다',
    ],
    answer:
      '틀리다 — 비율(%)의 차이는 0에 가까워지지만, 절대 횟수(개수)의 차이는 시행이 늘어날수록 오히려 벌어질 수 있다',
    funFactTitle:
      '비율(%)은 수렴하지만 절대 개수 차이는 √N에 비례해 커지는 확률의 역설!',
    explanation:
      '큰 수의 법칙은 상대 비율(출현횟수/전체시행)이 수렴한다는 뜻이지, 부족한 횟수를 메워주는 보상 법칙이 아닙니다. 표준편차는 √N에 비례하므로 절대 횟수 격차는 자연스럽게 존재합니다.',
  },
  {
    id: 'sm-136',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '확률론과 통계 법칙',
    difficulty: '보통',
    question:
      '로또 당첨번호 6개의 합계(총합) 분포 그래프를 그려 보면, 최솟값(21)과 최댓값(255) 양 끝은 극히 드물고 평균인 138 근처가 볼록하게 솟은 좌우 대칭의 종(Bell) 모양 곡선을 그립니다. 이 현상을 설명하는 통계학의 핵심 정리는?',
    options: [
      '중심극한정리 (Central Limit Theorem)와 정규분포',
      '피타고라스의 정리',
      '케플러의 행성 운동 법칙',
      '멘델의 유전 법칙',
    ],
    answer: '중심극한정리 (Central Limit Theorem)와 정규분포',
    funFactTitle:
      '1~45 각 공의 확률은 평평(균등분포)하지만, 6개 합의 분포는 아름다운 종 모양!',
    explanation:
      '개별 공 1개는 균등분포를 따르지만, 6개를 뽑아 더한 합계(표본합)는 중심극한정리에 의해 평균 138을 중심으로 하는 정규분포(가우스 종 모양 곡선)와 매우 유사한 형태를 띱니다.',
  },
  {
    id: 'sm-137',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '확률론과 통계 법칙',
    difficulty: '보통',
    question:
      '[도박사의 오류]와는 정반대로, "최근 3주 연속으로 27번 공이 나왔으니 지금 27번이 기세를 탔어! 이번 주에도 또 나올 거야!"라고 믿는 인지 편향을 심리학·행동경제학에서 무엇이라고 할까요?',
    options: [
      '뜨거운 손 오류 (Hot-hand Fallacy)',
      '차가운 발 효과 (Cold-feet Effect)',
      '스톡홀름 증후군 (Stockholm Syndrome)',
      '더닝-크루거 효과 (Dunning-Kruger Effect)',
    ],
    answer: '뜨거운 손 오류 (Hot-hand Fallacy)',
    funFactTitle:
      '농구 선수의 연속 득점 착시에서 유래한 뜨거운 손 오류(Hot-hand Fallacy)!',
    explanation:
      '무작위 독립 시행에서 우연히 발생한 연속 출현(Streak)을 보고 "흐름이나 기세가 붙었다"고 믿는 심리를 뜨거운 손 오류라고 합니다.',
  },
  {
    id: 'sm-138',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '확률론과 통계 법칙',
    difficulty: '보통',
    question:
      '제1회차 추첨과 제1000회차 추첨처럼, 이전 시행의 결과가 다음 시행의 확률에 아무런 영향을 미치지 않는 사건들을 확률론에서 무엇이라고 부를까요?',
    options: [
      '독립 시행 (Independent Trials)',
      '종속 사건 (Dependent Events)',
      '필연 사건 (Certain Events)',
      '공사건 (Empty Events)',
    ],
    answer: '독립 시행 (Independent Trials)',
    funFactTitle: '과거를 기억하지 않는 무기억성(Memorylessness), 독립 시행!',
    explanation:
      '매주 추첨기는 모든 공을 초기화하여 새로 섞으므로 지난주에 어떤 번호가 나왔든 이번 주 각 조합의 당첨 확률은 완벽하게 독립입니다.',
  },
  {
    id: 'sm-139',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '확률론과 통계 법칙',
    difficulty: '보통',
    question:
      '이월금이 없는 일반 회차에서 1,000원짜리 로또 1게임을 샀을 때, 총 판매액의 50%가 당첨금으로 배분되므로 세전 수학적 [ㅁㅁ값]은 500원이다.',
    options: ['기댓', '절댓', '최댓', '극소'],
    answer: '기댓',
    acceptedAnswers: ['기댓', '기대', '기댓값', '기대값'],
    funFactTitle:
      '1,000원 티켓의 순수 금전적 기댓값은 500원 + 공익기금 기부 420원!',
    explanation:
      '각 등수의 (당첨금 × 당첨확률)을 모두 더한 수학적 기댓값은 환급률인 500원입니다. 나머지 약 420원은 우리 사회의 소외계층을 돕는 복권기금으로 쓰입니다.',
  },
  {
    id: 'sm-140',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '확률론과 통계 법칙',
    difficulty: '매니아',
    question:
      '로또 1·2·3등처럼 정해진 총 당첨금 풀(Pool)을 그 회차의 당첨자 수(N)로 똑같이 나누어 가지는 배분 방식을 경제학·확률 게임 이론에서 무엇이라고 부를까요?',
    options: [
      '파리 뮤추얼 (Pari-mutuel) 방식',
      '고정 배당 (Fixed-odds) 방식',
      '피라미드 (Pyramid) 방식',
      '경매 (Auction) 방식',
    ],
    answer: '파리 뮤추얼 (Pari-mutuel) 방식',
    funFactTitle:
      '프랑스어로 "상호 내기"를 뜻하는 파리 뮤추얼(Pari-mutuel) 배분!',
    explanation:
      '4·5등은 당첨자 수와 무관하게 5만 원·5천 원을 주는 고정 배당(Fixed-odds)이고, 1·2·3등은 남은 당첨금 풀을 당첨자끼리 N분의 1로 나누는 파리 뮤추얼 방식입니다.',
  },
  {
    id: 'sm-141',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '확률론과 통계 법칙',
    difficulty: '보통',
    question:
      '파리 뮤추얼 방식으로 배분되는 로또 1등에서 "내가 받을 1인당 기대 당첨금"을 높이기 위한 가장 합리적인 수학적 전략은 무엇일까요?',
    options: [
      '당첨 확률은 모든 조합이 같으므로, 다른 사람들이 수동으로 잘 고르지 않는 비인기 조합(또는 자동)을 선택해 공동 당첨자 수를 줄인다',
      '1, 2, 3, 4, 5, 6처럼 가장 유명한 번호를 고른다',
      '용지에 한 줄로 예쁘게 일직선이 되는 번호를 고른다',
      '모두 생일 날짜(1~12월, 1~31일) 안에 있는 번호만 고른다',
    ],
    answer:
      '당첨 확률은 모든 조합이 같으므로, 다른 사람들이 수동으로 잘 고르지 않는 비인기 조합(또는 자동)을 선택해 공동 당첨자 수를 줄인다',
    funFactTitle:
      '당첨 확률(p)은 바꿀 수 없지만, 당첨 시 분모(당첨자 수 N)는 줄일 수 있다!',
    explanation:
      '어떤 번호도 뽑힐 확률은 1/814만으로 같지만, 사람들이 몰리는 생일 숫자(1~31), 세로 일직선, 연속 번호를 피하면 당첨되었을 때 당첨금을 수십 명과 쪼개지 않고 독식할 기댓값이 크게 올라갑니다.',
  },
  {
    id: 'sm-142',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '확률론과 통계 법칙',
    difficulty: '보통',
    question:
      '"비둘기집이 5개인데 비둘기가 6마리라면, 적어도 하나의 비둘기집에는 반드시 2마리 이상의 비둘기가 들어간다"는 이산수학의 기본 원리는?',
    options: [
      '비둘기집의 원리 (Pigeonhole Principle / 디리클레의 방)',
      '포함-배제의 원리',
      '아르키메데스의 원리',
      '불확정성 원리',
    ],
    answer: '비둘기집의 원리 (Pigeonhole Principle / 디리클레의 방)',
    funFactTitle: '로또의 색상 구간 중복을 완벽히 증명하는 비둘기집의 원리!',
    explanation:
      '로또 볼의 색상 구간은 총 5개(노랑·파랑·빨강·회색·초록)뿐인데 당첨번호는 6개를 뽑으므로, 비둘기집의 원리에 의해 어떤 회차든 반드시 최소 1개 색상 구간에서는 2개 이상의 공이 나올 수밖에 없습니다!',
  },
  {
    id: 'sm-143',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '확률론과 통계 법칙',
    difficulty: '매니아',
    question:
      '한 교실에 사람이 23명만 모여도 생일이 같은 사람이 최소 한 쌍 이상 존재할 확률이 50%를 넘는다는 유명한 확률론의 역설은 무엇일까요?',
    options: [
      '생일 역설 (Birthday Paradox)',
      '제논의 역설 (Zeno’s Paradox)',
      '쌍둥이 역설 (Twin Paradox)',
      '할아버지 역설 (Grandfather Paradox)',
    ],
    answer: '생일 역설 (Birthday Paradox)',
    funFactTitle:
      '로또에서 동끝수(84.8%)와 역대 동일 당첨번호 재출현을 설명하는 생일 역설!',
    explanation:
      '특정 한 사람과 생일이 같을 확률은 낮지만, 집단 내 "아무나 두 명"의 쌍(nC2)이 겹칠 확률은 인원이 조금만 늘어도 급격히 치솟습니다. 로또에서 일의 자리가 같은 동끝수가 84.8%나 나오는 것도 같은 원리입니다.',
  },
  {
    id: 'sm-144',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '확률론과 통계 법칙',
    difficulty: '매니아',
    question:
      '[생일 역설]의 수학 공식에 따르면, 전체 경우의 수가 8,145,060가지인 로또 6/45에서 역대 과거에 나왔던 1등 당첨번호 6개 조합이 미래의 어느 회차에 토씨 하나 안 틀리고 또 나올 확률이 50%를 넘으려면 총 몇 회차 정도 추첨이 누적되어야 할까요?',
    options: [
      '약 3,360회차 (약 √(2 × ln2 × 8,145,060) ≈ 3,360회, 약 65년)',
      '8,145,060회차가 전부 지나야만 가능',
      '딱 100회차',
      '약 1억 회차',
    ],
    answer: '약 3,360회차 (약 √(2 × ln2 × 8,145,060) ≈ 3,360회, 약 65년)',
    funFactTitle:
      '814만 회가 아니라 불과 3,360회차만 쌓여도 역대 중복 당첨번호 출현 확률이 50%!',
    explanation:
      '생일 역설에 의해 전체 경우의 수 N의 제곱근 수준(약 1.1774 × √N ≈ 3,360회)만 추첨이 쌓여도 과거 회차끼리 1등 번호 6개가 완전히 일치하는 쌍이 나올 확률이 50%를 넘어섭니다.',
  },
  {
    id: 'sm-145',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '확률론과 통계 법칙',
    difficulty: '보통',
    question:
      '언론에서 복권 당첨자들의 파산 사례만 크게 보도하다 보니 마치 복권 당첨자 대부분이 불행해지는 것처럼 왜곡되어 보이는 통계적 착시를 무엇이라고 할까요?',
    options: [
      '표본 선택 편향 및 가용성 휴리스틱 (Selection Bias / Availability Heuristic)',
      '중심극한정리',
      '베르누이 정리',
      '열역학 제2법칙',
    ],
    answer:
      '표본 선택 편향 및 가용성 휴리스틱 (Selection Bias / Availability Heuristic)',
    funFactTitle:
      '조용히 집 사고 저축하며 잘 사는 대다수 당첨자는 뉴스에 나오지 않는다!',
    explanation:
      '실제 경제학 연구와 복권위원회 통계에 따르면 대다수의 로또 1등 당첨자는 대출 상환, 주택 마련, 저축 등으로 안정적인 삶을 유지하지만, 극소수의 자극적인 실패담만 기사화되면서 선택 편향이 발생합니다.',
  },
  {
    id: 'sm-146',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '확률론과 통계 법칙',
    difficulty: '보통',
    question:
      '주변에서 "내가 어젯밤 돼지꿈을 꾸고 로또에 당첨됐다"는 사람들의 무용담만 들리다 보니 돼지꿈을 꾸면 당첨 확률이 매우 높은 것처럼 착각하게 되는 통계적 오류는?',
    options: [
      '생존자 편향 (Survivorship Bias) — 돼지꿈을 꾸고도 낙첨된 수십만 명은 말을 하지 않기 때문',
      '도플러 효과',
      '나비 효과',
      '기저율 정합성',
    ],
    answer:
      '생존자 편향 (Survivorship Bias) — 돼지꿈을 꾸고도 낙첨된 수십만 명은 말을 하지 않기 때문',
    funFactTitle: '돼지꿈을 꾸고 꽝이 된 99.9%의 침묵하는 분모를 잊지 마세요!',
    explanation:
      '성공한 사례(당첨자)만 표면에 드러나고 실패한 막대한 모집단(낙첨자)은 보이지 않아 확률을 과대평가하는 현상을 생존자 편향이라고 합니다.',
  },
  {
    id: 'sm-147',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '확률론과 통계 법칙',
    difficulty: '보통',
    question:
      '"서울 노원구의 A 명당 판매점에서는 1등이 무려 50번이나 나왔으니, 그 가게 단말기에서 자동으로 뽑으면 당첨 확률이 더 높다!"는 주장에 대한 통계학적으로 가장 정확한 설명은?',
    options: [
      '1등이 많이 나온 것은 그 판매점의 티켓 판매량(모수)이 전국 평균보다 수십 배 많기 때문이며, 개별 티켓 1장의 당첨 확률은 전국 어느 판매점이나 1/8,145,060로 똑같다',
      '그 판매점 단말기에는 1등 전용 슈퍼칩이 들어 있다',
      '명당 판매점 티켓은 공이 추첨기에서 알아서 피해 갈 수 없다',
      '시골 판매점 티켓은 확률이 절반으로 줄어든다',
    ],
    answer:
      '1등이 많이 나온 것은 그 판매점의 티켓 판매량(모수)이 전국 평균보다 수십 배 많기 때문이며, 개별 티켓 1장의 당첨 확률은 전국 어느 판매점이나 1/8,145,060로 똑같다',
    funFactTitle:
      '명당이니까 많이 팔리고, 많이 팔리니까 또 1등이 나오는 기저율(Base Rate)의 마법!',
    explanation:
      '일반 판매점이 매주 5,000게임을 팔 때 대형 명당 판매점이 50만 게임을 판다면 당첨자도 100배 많이 나오는 것이 당연합니다. 다만 내가 산 1장의 확률은 어디서 사든 동일합니다.',
  },
  {
    id: 'sm-148',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '확률론과 통계 법칙',
    difficulty: '매니아',
    question:
      '3개의 문 중 1개 뒤에 자동차가 있고, 내가 문 하나를 고른 뒤 진행자가 염소가 있는 다른 문을 열어주었을 때 "선택을 바꾸면 당첨 확률이 1/3에서 2/3로 2배 높아진다"는 유명한 조건부 확률 문제는?',
    options: [
      '몬티 홀 문제 (Monty Hall Problem)',
      '슈뢰딩거의 고양이 (Schrödinger’s Cat)',
      '죄수의 딜레마 (Prisoner’s Dilemma)',
      '트로이 목마 문제',
    ],
    answer: '몬티 홀 문제 (Monty Hall Problem)',
    funFactTitle:
      '인간의 직관을 배신하는 조건부 확률의 대명사, 몬티 홀 딜레마!',
    explanation:
      '새로운 정보(진행자가 오답 문을 제거함)가 주어졌을 때 사후 확률이 어떻게 변하는지를 보여주는 베이즈 조건부 확률의 대표적 사례입니다.',
  },
  {
    id: 'sm-149',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '확률론과 통계 법칙',
    difficulty: '매니아',
    question:
      '사전 확률과 새로운 관측 증거를 결합해 사후 조건부 확률(P(A|B))을 추론하는 통계학의 핵심 정리를 18세기 영국 목사 겸 수학자의 이름을 따서 [ㅁㅁㅁ 정리]라고 한다.',
    options: ['베이즈', '가우스', '오일러', '뉴턴'],
    answer: '베이즈',
    acceptedAnswers: ['베이즈', '베이즈정리', 'Bayes'],
    funFactTitle: '현대 인공지능과 통계적 추론의 심장, 베이즈 정리!',
    explanation:
      '베이즈 정리는 어떤 사건이 일어났다는 조건 하에 원인의 확률을 역추적하는 공식으로, 스팸 메일 필터부터 통계적 패턴 분석까지 폭넓게 활용됩니다.',
  },
  {
    id: 'sm-150',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '확률론과 통계 법칙',
    difficulty: '보통',
    question:
      '생방송 추첨 중 내가 산 번호 [3, 11, 19, 27, 35, 42] 중에서 처음 뽑힌 공 5개가 모두 내 번호와 일치했습니다! 이제 마지막 6번째 공 1개만 남았을 때, 내가 1등에 당첨될 조건부 확률은 얼마일까요?',
    options: [
      '1 / 40 (2.5% — 추첨기에 남은 40개의 공 중 내 마지막 번호 1개가 뽑힐 확률)',
      '여전히 1 / 8,145,060',
      '50% (되거나 안 되거나 반반)',
      '100%',
    ],
    answer:
      '1 / 40 (2.5% — 추첨기에 남은 40개의 공 중 내 마지막 번호 1개가 뽑힐 확률)',
    funFactTitle:
      '처음 5개가 이미 맞았다는 조건이 주어지면 1등 확률은 단숨에 40분의 1(2.5%)!',
    explanation:
      '추첨 시작 전 사전 확률은 1/814만이지만, 이미 5개의 공이 내 번호로 뽑힌 시점에서는 챔버 안에 남은 40개 공 중 내 마지막 숫자 1개만 나오면 되므로 조건부 확률은 1/40(2.5%)이 됩니다.',
  },
  {
    id: 'sm-151',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '확률론과 통계 법칙',
    difficulty: '보통',
    question:
      '이번 주 추첨에서 첫 번째 공으로 45번이 나왔다면, 바로 다음 두 번째 공으로 1번이 나올 조건부 확률은 얼마일까요?',
    options: [
      '1 / 44 (첫 공 45번이 빠져나간 뒤 남은 44개의 공 중 1번이 뽑힐 확률)',
      '1 / 45',
      '1 / 8,145,060',
      '0 (45번 다음에는 1번이 나올 수 없다)',
    ],
    answer:
      '1 / 44 (첫 공 45번이 빠져나간 뒤 남은 44개의 공 중 1번이 뽑힐 확률)',
    funFactTitle:
      '비복원 추출에서 공이 하나씩 뽑힐 때마다 분모는 45 → 44 → 43으로 줄어든다!',
    explanation:
      '첫 공으로 45번이 이미 밖으로 배출되었으므로 챔버 안에는 1번을 포함해 44개의 공이 남아 있고, 그중 1번이 두 번째로 뽑힐 확률은 1/44입니다.',
  },
  {
    id: 'sm-152',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '확률론과 통계 법칙',
    difficulty: '보통',
    question:
      '"로또에 당첨될 확률은 되거나 안 되거나 둘 중 하나니까 50%야!"라는 농담이 수학적으로 틀린 이유를 설명하는 확률 공리는?',
    options: [
      '두 사건(당첨 vs 낙첨)의 근원사건 개수(가중치)가 1 : 8,145,059로 동등하지 않기 때문',
      '확률은 원래 100%를 넘을 수 없기 때문',
      '2등부터 5등까지 있어서 6등분해야 하기 때문',
      '홀수와 짝수 개수가 다르기 때문',
    ],
    answer:
      '두 사건(당첨 vs 낙첨)의 근원사건 개수(가중치)가 1 : 8,145,059로 동등하지 않기 때문',
    funFactTitle:
      '결과가 2가지라고 확률이 1/2이 되려면 두 결과의 근원사건 수가 같아야 한다!',
    explanation:
      '라플라스의 수학적 확률 정의(P = 사건 경우의 수 / 전체 표본공간 크기)는 모든 근원사건이 일어날 가능성이 동등할 때 성립합니다.',
  },
  {
    id: 'sm-153',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '확률론과 통계 법칙',
    difficulty: '매니아',
    question:
      '특정 회차에서 지난 5주 동안 연속으로 많이 나왔던 인기 번호가 다음 회차에는 평소 수준(평균)으로 출현 빈도가 돌아오는 통계적 현상을 무엇이라고 할까요?',
    options: [
      '평균으로의 회귀 (Regression toward the Mean)',
      '나비 효과 (Butterfly Effect)',
      '후광 효과 (Halo Effect)',
      '피그말리온 효과 (Pygmalion Effect)',
    ],
    answer: '평균으로의 회귀 (Regression toward the Mean)',
    funFactTitle: '프랜시스 골턴이 발견한 통계 법칙, 평균으로의 회귀!',
    explanation:
      '극단적인 수치(단기 급등이나 단기 침체)가 관측된 직후에는 특별한 외부 힘이 작용하지 않아도 확률 분포의 중심(평균) 근처로 돌아올 가능성이 높다는 통계적 성질입니다.',
  },
  {
    id: 'sm-154',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '확률론과 통계 법칙',
    difficulty: '매니아',
    question:
      '단위 시간이나 단위 회차 안에서 발생 확률이 매우 희박한 사건(예: 한 회차의 1등 당첨자 수 k명)이 몇 번 일어날지를 모델링하는 이산 확률 분포를 프랑스 수학자의 이름을 따서 [ㅁㅁㅁ 분포]라고 한다.',
    options: ['푸아송', '피보나치', '유클리드', '아르키메데스'],
    answer: '푸아송',
    acceptedAnswers: ['푸아송', '푸아송분포', '포아송', 'Poisson'],
    funFactTitle: '매주 1등 당첨자가 몇 명 나올지 정확히 예측하는 푸아송 분포!',
    explanation:
      '시행 횟수 n(판매 게임 수)이 엄청나게 크고 성공 확률 p(1/814만)가 아주 작을 때 이항분포 B(n, p)는 평균 λ = np인 푸아송 분포로 근사됩니다.',
  },
  {
    id: 'sm-155',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '확률론과 통계 법칙',
    difficulty: '매니아',
    question:
      '특정 번호(예: 10번 볼, 매주 출현 확률 p = 6/45)가 오늘 당첨된 뒤, 앞으로 몇 주(몇 회차) 만에 다시 당첨번호로 등장할지 그 [대기 회차 간격]이 따르는 확률 분포는?',
    options: [
      '기하 분포 (Geometric Distribution)',
      '삼각 분포 (Triangular Distribution)',
      '코시 분포 (Cauchy Distribution)',
      '스튜던트 t 분포',
    ],
    answer: '기하 분포 (Geometric Distribution)',
    funFactTitle:
      '첫 성공까지의 시행 횟수를 나타내는 기하 분포(Geometric Distribution)!',
    explanation:
      '독립적인 베르누이 시행에서 성공 확률이 p(6/45)일 때 첫 출현까지 걸리는 회차 수는 기하 분포를 따르며, 평균 재출현 간격(기댓값 1/p)은 45/6 = 7.5회차입니다.',
  },
  {
    id: 'sm-156',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '확률론과 통계 법칙',
    difficulty: '보통',
    question:
      '각 번호가 본 번호(6개)로 뽑힐 확률은 매회 6/45이므로, 특정 번호 1개가 본 번호로 출현하는 이론적 평균 주기는 45 ÷ 6 = [ㅁ.5]회차마다 1번꼴이다.',
    options: ['7', '3', '12', '20'],
    answer: '7',
    acceptedAnswers: ['7', '7.5'],
    funFactTitle:
      '모든 번호는 평균 7.5주(약 두 달)에 한 번씩 본 번호로 얼굴을 비춘다!',
    explanation:
      '기하 분포의 기댓값 E(X) = 1/p = 45/6 = 7.5회차입니다. 보너스 볼까지 포함한 7개 기준으로는 45/7 ≈ 6.43회차마다 한 번씩 출현합니다.',
  },
  {
    id: 'sm-157',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '확률론과 통계 법칙',
    difficulty: '매니아',
    question:
      '전체 45개 공 중에서 당첨번호 6개 그룹과 비당첨번호 39개 그룹이 있을 때, 내가 고른 6개 중 k개가 일치할 확률을 계산하는(비복원 추출) 정확한 확률 분포의 이름은?',
    options: [
      '초기하 분포 (Hypergeometric Distribution)',
      '정규 분포 (Normal Distribution)',
      '지수 분포 (Exponential Distribution)',
      '와이불 분포 (Weibull Distribution)',
    ],
    answer: '초기하 분포 (Hypergeometric Distribution)',
    funFactTitle: '로또 등수별 당첨 확률 공식의 정식 수학 명칭은 초기하 분포!',
    explanation:
      '유한한 모집단(N=45)에서 성공 원소(K=6)가 정해져 있을 때 비복원 추출(n=6)로 k개를 맞힐 확률 P(X=k) = (6Ck × 39C(6-k)) / 45C6를 초기하 분포라고 합니다.',
  },
  {
    id: 'sm-158',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '확률론과 통계 법칙',
    difficulty: '보통',
    question:
      '내가 직접 정성껏 고른 수동 번호와 컴퓨터가 뽑아준 자동 번호 중 실제 당첨 확률을 더 높다고 느끼게 만드는 심리학 현상은?',
    options: [
      '통제 착각 (Illusion of Control)',
      '학습된 무기력 (Learned Helplessness)',
      '방관자 효과 (Bystander Effect)',
      '깨진 유리창 이론 (Broken Windows Theory)',
    ],
    answer: '통제 착각 (Illusion of Control)',
    funFactTitle: '하버드 심리학자 엘렌 랭어가 복권 실험으로 증명한 통제 착각!',
    explanation:
      '심리학자 엘렌 랭어(Ellen Langer)의 유명한 복권 실험에 따르면, 자신이 직접 번호를 고른 참가자들은 무작위로 받은 참가자들보다 자신의 티켓 가치를 4배 이상 높게 평가했습니다.',
  },
  {
    id: 'sm-159',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '확률론과 통계 법칙',
    difficulty: '보통',
    question:
      '노벨 경제학상 수상자 대니얼 카너먼의 [전망 이론(Prospect Theory)]에서, 사람들이 0.00001%의 아주 작은 당첨 확률도 심리적으로는 실제보다 훨씬 크게 체감하여 복권을 구매하는 현상을 무엇이라고 할까요?',
    options: [
      '낮은 확률의 과대 가중 (Overweighting of Small Probabilities)',
      '한계 효용 체감의 법칙',
      '수요와 공급의 법칙',
      '그레셤의 법칙',
    ],
    answer: '낮은 확률의 과대 가중 (Overweighting of Small Probabilities)',
    funFactTitle:
      '0%에서 0.00001%가 되는 순간 인간에게는 무한한 희망의 가능성 효과(Possibility Effect)가 생긴다!',
    explanation:
      '전망 이론에 따르면 인간은 확률이 0(불가능)에서 아주 작은 양수(가능성 있음)로 바뀌는 구간에 엄청난 심리적 가중치를 부여하며, 이를 가능성 효과라고 부릅니다.',
  },
  {
    id: 'sm-160',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '확률론과 통계 법칙',
    difficulty: '매니아',
    question:
      '로또 1등 당첨금이 2회 연속 이월되어 평소의 3배 이상으로 불어났을 때, 티켓 1장의 수학적 기댓값(Expected Value)이 평소보다 높아지는데도 무제한 이월 시조차 기대수익이 1,000원을 무한히 넘기 어려운 이유는?',
    options: [
      '이월되어 당첨금이 커질수록 전국적인 구매 열기로 판매량이 폭증해 공동 당첨자(N분의 1)가 함께 늘어날 확률도 커지기 때문',
      '이월되면 공의 개수가 45개에서 90개로 늘어나기 때문',
      '이월된 회차에는 2등 당첨금을 주지 않기 때문',
      '세금이 99%로 오르기 때문',
    ],
    answer:
      '이월되어 당첨금이 커질수록 전국적인 구매 열기로 판매량이 폭증해 공동 당첨자(N분의 1)가 함께 늘어날 확률도 커지기 때문',
    funFactTitle:
      '상금 풀이 커지면 참가자도 몰려 기대 독식 확률이 희석되는 게임 이론!',
    explanation:
      '이월금이 커지면 총 당첨금 풀은 늘어나지만 판매량(N)도 급증하여 2명 이상이 당첨금을 나눠 가질 확률(푸아송 분포의 다중 당첨 확률)이 함께 상승합니다.',
  },
  {
    id: 'sm-161',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '확률론과 통계 법칙',
    difficulty: '보통',
    question:
      '서로 다른 회차(예: 이번 주 토요일과 다음 주 토요일)에 각각 1게임씩 구매해 2주 연속으로 1등에 당첨될 확률은 (1 / 8,145,060)의 [ㅁㅁ]으로, 약 66조 분의 1에 달한다.',
    options: ['제곱', '두배', '절반', '세제곱'],
    answer: '제곱',
    acceptedAnswers: ['제곱', '2제곱'],
    funFactTitle:
      '(1/8,145,060)² = 1 / 66,342,002,403,600 (약 66조 3,420억 분의 1)!',
    explanation:
      '독립 사건 A와 B가 동시에(연속으로) 일어날 확률은 P(A) × P(B)인 곱셈 정리를 따르므로 814만 분의 1의 제곱인 약 66조 분의 1이 됩니다.',
  },
  {
    id: 'sm-162',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '확률론과 통계 법칙',
    difficulty: '보통',
    question:
      '1년(52주) 동안 매주 빠짐없이 로또를 1게임(1,000원)씩 구매했을 때, 1년 중 5등(확률 약 1/45)에 최소 한 번 이상 당첨될 확률(1 - (44/45)⁵²)은 약 얼마일까요?',
    options: [
      '약 69% (10명 중 7명은 1년에 한 번 이상 5등 당첨)',
      '약 1%',
      '100% (무조건 당첨)',
      '약 10%',
    ],
    answer: '약 69% (10명 중 7명은 1년에 한 번 이상 5등 당첨)',
    funFactTitle:
      '여사건의 확률: 52주 연속 5등도 안 될 확률은 약 31%, 1번 이상 당첨될 확률은 69%!',
    explanation:
      '"최소 1번 이상 당첨될 확률"은 1에서 "52번 모두 떨어질 확률((44/45)⁵² ≈ 0.3108)"을 빼서 구하며, 약 68.9%가 나옵니다.',
  },
  {
    id: 'sm-163',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '확률론과 통계 법칙',
    difficulty: '매니아',
    question:
      '어떤 사건이 일어날 확률이 1/N일 때, 그 사건을 정확히 N번 시행하면 최소 1번 이상 성공할 확률(1 - (1 - 1/N)ⁿ)은 N이 커질수록 어떤 수학 상수 값에 수렴할까요?',
    options: [
      '1 - 1/e ≈ 약 63.21% (자연상수 e를 이용한 극한값)',
      '정확히 100%',
      '정확히 50.00%',
      '0%',
    ],
    answer: '1 - 1/e ≈ 약 63.21% (자연상수 e를 이용한 극한값)',
    funFactTitle:
      '8,145,060번을 시도해도 1등에 최소 한 번 당첨될 확률은 100%가 아니라 63.2%!',
    explanation:
      '미적분학의 자연상수 정의 lim(1 - 1/N)ⁿ = 1/e ≈ 0.3679에 의해, 1/N 확률의 독립 시행을 N번 반복했을 때 1번 이상 당첨될 확률은 약 63.21%에 수렴합니다!',
  },

  // =========================================================================
  // 5. 번호 패턴과 수리 통계학 심화 (sm-164 ~ sm-190)
  // =========================================================================
  {
    id: 'sm-164',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '번호 패턴과 수리 통계학',
    difficulty: '보통',
    question:
      '1부터 45까지의 로또 공 중 1개를 무작위로 뽑았을 때 그 숫자의 수학적 평균(기댓값)은 (1 + 45) ÷ 2 = ㅁㅁ이고, 따라서 6개 공의 평균 총합은 138이다.',
    options: ['23', '20', '22', '25'],
    answer: '23',
    acceptedAnswers: ['23', '23번'],
    funFactTitle:
      '1부터 45의 정중앙(중앙값이자 평균값)은 23, 6개 평균 합은 138!',
    explanation:
      '1~45의 정중앙 숫자는 23이므로 공 1개의 기댓값은 23이며, 기댓값의 선형성에 의해 비복원 추출에서도 6개 공 합계의 기댓값은 23 × 6 = 138입니다.',
  },
  {
    id: 'sm-165',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '번호 패턴과 수리 통계학',
    difficulty: '매니아',
    question:
      '전체 8,145,060가지 조합 중에서 6개 번호의 합계가 정확히 평균값인 [138]이 되는 조합의 개수는 다른 어떤 합계보다 가장 많습니다. 합계가 138인 조합은 총 몇 가지일까요?',
    options: [
      '108,096가지 (전체 합계 중 최빈값, 약 1.33%)',
      '단 1가지',
      '1,000가지',
      '4,000,000가지',
    ],
    answer: '108,096가지 (전체 합계 중 최빈값, 약 1.33%)',
    funFactTitle: '합계 21은 단 1가지, 정중앙인 합계 138은 무려 108,096가지!',
    explanation:
      '합계가 21(1,2,3,4,5,6)이나 255(40,41,42,43,44,45)인 조합은 각 1가지뿐이지만, 정중앙인 138을 만드는 조합은 무려 108,096가지로 가장 두터운 분포를 이룹니다.',
  },
  {
    id: 'sm-166',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '번호 패턴과 수리 통계학',
    difficulty: '보통',
    question:
      '로또 수리 통계학에서 당첨번호 6개의 합계(총합)가 가장 많이 출현하여 전체 조합의 약 70% 이상이 밀집해 있는 이른바 [골든 총합 구간]은 어디일까요?',
    options: [
      '총합 100 ~ 175 구간 (평균 138을 중심으로 한 표준편차 밀집 대역)',
      '총합 21 ~ 50 구간',
      '총합 220 ~ 255 구간',
      '총합 300 ~ 400 구간',
    ],
    answer: '총합 100 ~ 175 구간 (평균 138을 중심으로 한 표준편차 밀집 대역)',
    funFactTitle: 'Hactto 알고리즘 필터의 핵심 지표, 총합 100~175 골든 구간!',
    explanation:
      '전체 814만 가지 조합 중 6개 번호의 합계가 100 이상 175 이하에 들어오는 조합이 약 74%를 차지하므로 실제 당첨번호도 대부분 이 구간에서 배출됩니다.',
  },
  {
    id: 'sm-167',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '번호 패턴과 수리 통계학',
    difficulty: '매니아',
    question:
      '6개 로또 번호 사이의 산술적 복잡도를 나타내는 [AC값(Arithmetic Complexity)] 공식에서, 6개 번호 중 서로 다른 두 수를 뽑아 차이를 계산하는 쌍(Pair)의 총개수는 6C2 = ㅁㅁ쌍이다.',
    options: ['15', '6', '10', '30'],
    answer: '15',
    acceptedAnswers: ['15', '15쌍', '15개'],
    funFactTitle: '6C2 = (6 × 5) ÷ 2 = 15쌍의 번호 간격 차이!',
    explanation:
      '6개의 번호에서 두 수의 차이(절댓값)를 구하면 총 15개의 차이값이 나오며, 이 중 중복을 제거한 고유한 차이값의 개수 D에서 (6 - 1 = 5)를 뺀 값(D - 5)이 바로 AC값입니다.',
  },
  {
    id: 'sm-168',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '번호 패턴과 수리 통계학',
    difficulty: '매니아',
    question:
      '[2, 4, 6, 8, 10, 12]나 [5, 12, 19, 26, 33, 40]처럼 6개의 번호가 일정한 간격으로 늘어선 등차수열 조합의 AC값(산술적 복잡도)을 계산하면 항상 최솟값인 ㅁ이 된다.',
    options: ['0', '5', '10', '15'],
    answer: '0',
    acceptedAnswers: ['0', '영'],
    funFactTitle:
      '규칙적인 등차수열은 고유 차이값이 딱 5개뿐이라 AC값 = 5 - 5 = 0!',
    explanation:
      '공차가 d인 등차수열 6개에서는 두 수의 차이가 d, 2d, 3d, 4d, 5d로 딱 5가지만 나오므로 AC값 공식(D - 5)에 대입하면 5 - 5 = 0이 됩니다.',
  },
  {
    id: 'sm-169',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '번호 패턴과 수리 통계학',
    difficulty: '매니아',
    question:
      '전체 8,145,060가지 로또 조합 중에서 산술적 복잡도 [AC값이 7 이상(7, 8, 9, 10)]인 불규칙 간격 조합이 차지하는 비중은 약 몇 %일까요?',
    options: [
      '약 80% 이상 (무작위 조합의 대다수는 간격이 불규칙해 AC값이 7~10이다)',
      '약 1% 미만',
      '약 10%',
      '0%',
    ],
    answer:
      '약 80% 이상 (무작위 조합의 대다수는 간격이 불규칙해 AC값이 7~10이다)',
    funFactTitle:
      '사람이 규칙적으로 찍으면 AC값이 낮고, 진짜 무작위 추첨은 80% 이상이 AC값 7~10!',
    explanation:
      '전체 조합에서 AC값이 7~10인 조합이 약 83%를 차지하기 때문에, 실제 로또 1등 당첨번호 역시 10번 중 8번 이상은 AC값 7 이상에서 등장합니다.',
  },
  {
    id: 'sm-170',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '번호 패턴과 수리 통계학',
    difficulty: '보통',
    question:
      '로또 6/45에서 당첨번호 6개의 홀수:짝수 비율 중 수학적으로 경우의 수가 가장 많은(약 33.3%, 2,713,200가지) 황금 홀짝 비율은 무엇일까요?',
    options: [
      '홀수 3개 : 짝수 3개 (23C3 × 22C3)',
      '홀수 6개 : 짝수 0개',
      '홀수 0개 : 짝수 6개',
      '홀수 1개 : 짝수 5개',
    ],
    answer: '홀수 3개 : 짝수 3개 (23C3 × 22C3)',
    funFactTitle:
      '홀짝 3:3(33.3%), 4:2(25.3%), 2:4(23.1%) 세 가지가 전체의 81.7%!',
    explanation:
      '홀수 23개 중 3개(1,771가지) × 짝수 22개 중 3개(1,540가지) = 2,727,340가지(약 33.48%)로, 홀짝 3:3이 가장 흔하며 홀수(23개)가 짝수(22개)보다 1개 많아 4:2가 2:4보다 약간 더 많습니다.',
  },
  {
    id: 'sm-171',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '번호 패턴과 수리 통계학',
    difficulty: '매니아',
    question:
      '당첨번호 6개가 [모두 홀수(6:0)]일 확률과 [모두 짝수(0:6)]일 확률을 비교하면 어느 쪽이 더 높을까요?',
    options: [
      '홀수가 23개, 짝수가 22개이므로 모두 홀수(23C6 = 100,947가지)가 모두 짝수(22C6 = 74,613가지)보다 약 1.35배 더 높다',
      '모두 짝수가 나올 확률이 2배 더 높다',
      '두 확률은 1가지 차이도 없이 정확히 똑같다',
      '모두 홀수는 수학적으로 나올 수 없다',
    ],
    answer:
      '홀수가 23개, 짝수가 22개이므로 모두 홀수(23C6 = 100,947가지)가 모두 짝수(22C6 = 74,613가지)보다 약 1.35배 더 높다',
    funFactTitle:
      '홀수 1개 차이(23 vs 22)가 올홀수 vs 올짝수에서는 1.35배의 확률 격차를 만든다!',
    explanation:
      '23C6 = 100,947가지(약 1.24%), 22C6 = 74,613가지(약 0.92%)로, 6개 모두 홀수가 나오는 경우가 6개 모두 짝수보다 약 1.35배 더 많습니다.',
  },
  {
    id: 'sm-172',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '번호 패턴과 수리 통계학',
    difficulty: '매니아',
    question:
      '45개 중 6개를 뽑을 때 이웃한 연속수(예: 14, 15)가 단 한 쌍도 포함되지 않을 경우의 수를 구하는 조합론 공식은 무엇일까요?',
    options: [
      '40C6 = 3,838,380가지 (약 47.1% — 따라서 연속수가 1쌍 이상 포함될 확률이 약 52.9%로 더 높다)',
      '45C6 = 8,145,060가지',
      '6! = 720가지',
      '0가지',
    ],
    answer:
      '40C6 = 3,838,380가지 (약 47.1% — 따라서 연속수가 1쌍 이상 포함될 확률이 약 52.9%로 더 높다)',
    funFactTitle:
      '조합론의 걸작 공식: n개 중 이웃하지 않는 k개를 뽑는 경우의 수는 (n - k + 1)Ck!',
    explanation:
      '45개 중 서로 이웃하지 않게 6개를 고르는 경우의 수는 (45 - 6 + 1)C6 = 40C6 = 3,838,380가지(47.13%)입니다. 즉 나머지 4,306,680가지(52.87%)에는 무조건 연속수가 들어 있습니다!',
  },
  {
    id: 'sm-173',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '번호 패턴과 수리 통계학',
    difficulty: '매니아',
    question:
      '직전 회차 당첨번호 6개 중 이번 회차에 다시 나오는 [이월수]가 단 1개도 없을 확률(39C6 / 45C6)이 약 40.1%이므로, 반대로 이월수가 1개 이상 등장할 수학적 확률은 얼마일까요?',
    options: [
      '약 59.9% (5회차 중 3회차꼴로 지난주 번호가 최소 1개 이상 다시 나온다)',
      '약 1.0%',
      '약 10.0%',
      '약 99.9%',
    ],
    answer:
      '약 59.9% (5회차 중 3회차꼴로 지난주 번호가 최소 1개 이상 다시 나온다)',
    funFactTitle:
      '"지난주에 나온 번호는 이번 주에 빼야지!"라고 생각하면 전체의 60%를 버리는 셈!',
    explanation:
      '지난주 번호 6개를 전부 피해서 나머지 39개에서만 6개가 다 뽑힐 확률은 40.06%뿐이고, 지난주 번호 중 1개(42.4%) 또는 2개(15.2%)가 다시 포함될 확률의 합이 약 59.94%에 달합니다.',
  },
  {
    id: 'sm-174',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '번호 패턴과 수리 통계학',
    difficulty: '보통',
    question:
      '당첨번호 6개의 각 일의 자리 숫자만 더한 값을 로또 통계 용어로 [ㅁㅁ합]이라고 부르며, 평균적으로 20~35 사이에 가장 많이 분포한다.',
    options: ['끝수', '소수', '배수', '역수'],
    answer: '끝수',
    acceptedAnswers: ['끝수', '끝수합'],
    funFactTitle:
      '예를 들어 [3, 14, 21, 28, 35, 42]의 끝수합은 3+4+1+8+5+2 = 23!',
    explanation:
      '각 번호를 10으로 나눈 나머지(일의 자리 숫자 0~9) 6개를 모두 더한 끝수합은 이론적 평균이 약 27 전후이며, 번호들의 끝자리 균형을 평가하는 지표로 활용됩니다.',
  },
  {
    id: 'sm-175',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '번호 패턴과 수리 통계학',
    difficulty: '보통',
    question:
      '1부터 45까지의 로또 번호 중 1(단위수)과 소수 14개를 제외한 나머지 [합성수(Composite Number)]의 총개수는 ㅁㅁ개이다.',
    options: ['30', '25', '28', '35'],
    answer: '30',
    acceptedAnswers: ['30', '30개'],
    funFactTitle: '45개 = 단위수(1개) + 소수(14개) + 합성수(30개)!',
    explanation:
      '1은 소수도 합성수도 아니며, 소수(2,3,5,7,11,13,17,19,23,29,31,37,41,43)가 14개이므로 약수가 3개 이상인 합성수는 정확히 30개(전체의 2/3)입니다.',
  },
  {
    id: 'sm-176',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '번호 패턴과 수리 통계학',
    difficulty: '보통',
    question:
      '1부터 45까지의 로또 번호 중에서 자연수의 제곱이 되는 [완전제곱수(1, 4, 9, 16, 25, 36)]는 총 ㅁ개이다.',
    options: ['6', '5', '7', '9'],
    answer: '6',
    acceptedAnswers: ['6', '6개', '여섯'],
    funFactTitle: '1², 2², 3², 4², 5², 6²까지 딱 6개의 완전제곱수!',
    explanation:
      '7² = 49는 45를 넘어가므로 로또 6/45 안에는 1, 4, 9, 16, 25, 36 총 6개의 완전제곱수가 존재합니다.',
  },
  {
    id: 'sm-177',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '번호 패턴과 수리 통계학',
    difficulty: '매니아',
    question:
      '앞의 두 수를 더해 다음 수를 만드는 [피보나치 수열(1, 2, 3, 5, 8, 13, 21, 34)]에 해당하는 숫자는 1부터 45까지의 로또 번호 안에 총 ㅁ개가 존재한다.',
    options: ['8', '6', '10', '12'],
    answer: '8',
    acceptedAnswers: ['8', '8개'],
    funFactTitle: '1, 2, 3, 5, 8, 13, 21, 34 총 8개의 황금비 피보나치 번호!',
    explanation:
      '34 다음의 피보나치 수는 21 + 34 = 55로 45를 초과하므로, 로또 번호 안에는 총 8개의 서로 다른 피보나치 수가 들어 있습니다.',
  },
  {
    id: 'sm-178',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '번호 패턴과 수리 통계학',
    difficulty: '보통',
    question:
      '로또 번호 중 11, 22, 33, 44처럼 십의 자리와 일의 자리 숫자가 똑같은 4개의 번호를 분석 용어로 무엇이라고 부를까요?',
    options: [
      '쌍수 (Double Digit Number)',
      '소수 (Prime Number)',
      '이월수 (Carryover Number)',
      '이웃수 (Neighbor Number)',
    ],
    answer: '쌍수 (Double Digit Number)',
    funFactTitle: '11의 배수인 11, 22, 33, 44 네 형제를 부르는 이름, 쌍수!',
    explanation:
      '11, 22, 33, 44 총 4개의 쌍수는 전체 45개 중 약 8.9%를 차지해 한 회차 당첨번호에 0~1개 정도 포함되는 경우가 가장 흔합니다.',
  },
  {
    id: 'sm-179',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '번호 패턴과 수리 통계학',
    difficulty: '보통',
    question:
      '직전 회차 당첨번호의 바로 양옆 번호(±1 차이 번호, 예: 지난주에 10번이 나왔다면 9번과 11번)를 로또 통계 분석에서 무엇이라고 부를까요?',
    options: [
      '이웃수 (인접수 / Neighbor Number)',
      '대칭수 (Symmetric Number)',
      '소수 (Prime Number)',
      '완전수 (Perfect Number)',
    ],
    answer: '이웃수 (인접수 / Neighbor Number)',
    funFactTitle: '지난주 당첨번호 6개의 양옆에 위치한 최대 12개의 이웃수!',
    explanation:
      '지난주 당첨번호 6개의 양옆(±1) 번호들은 보통 10~12개에 달하기 때문에, 이번 주 당첨번호 6개 중 최소 1~2개가 이웃수에서 출현할 확률은 수학적으로 매우 높습니다.',
  },
  {
    id: 'sm-180',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '번호 패턴과 수리 통계학',
    difficulty: '매니아',
    question:
      '자기 자신을 제외한 양의 약수를 모두 더했을 때 자기 자신이 되는 신비로운 수인 [완전수(Perfect Number)]는 1부터 45 사이에 딱 2개, 즉 6과 ㅁㅁ뿐이다.',
    options: ['28', '12', '24', '36'],
    answer: '28',
    acceptedAnswers: ['28', '28번'],
    funFactTitle: '6(1+2+3)과 28(1+2+4+7+14)! 로또 번호 속 단 두 개의 완전수!',
    explanation:
      '세 번째 완전수는 496이므로 1~45 범위 안에는 첫 번째 완전수 6과 두 번째 완전수 28 단 두 개만 존재합니다.',
  },
  {
    id: 'sm-181',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '번호 패턴과 수리 통계학',
    difficulty: '보통',
    question:
      '가로 7칸 × 세로 7칸 배열인 로또 슬립지에서 4개의 꼭짓점 근처(좌상단 1·2·8·9, 우상단 6·7·13·14, 좌하단 29·30·36·37, 우하단 34·35·41·42)에 위치한 번호들을 분석 용어로 [ㅁㅁㅁ수]라고 부른다.',
    options: ['모서리', '한가운데', '대각선', '계단'],
    answer: '모서리',
    acceptedAnswers: ['모서리', '모서리수'],
    funFactTitle: '슬립지 네 귀퉁이의 16개 번호를 가리키는 모서리수 패턴!',
    explanation:
      '로또 슬립지 기하학 분석에서 네 귀퉁이 2×2 블록 총 16개 번호를 모서리수라고 하며, 45개 중 16개(약 35.6%)이므로 한 회차에 평균 2개 내외가 포함됩니다.',
  },
  {
    id: 'sm-182',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '번호 패턴과 수리 통계학',
    difficulty: '보통',
    question:
      '로또 슬립지는 가로 7칸씩 배열되어 있어 가장 아래쪽인 7번째 가로줄에는 43, 44, 45 단 ㅁ개의 숫자만 배치되어 있고 나머지 4칸은 비어 있다.',
    options: ['3', '1', '5', '7'],
    answer: '3',
    acceptedAnswers: ['3', '3개', '세개'],
    funFactTitle: '7 × 6 = 42, 그리고 마지막 7행의 43·44·45 세 숫자!',
    explanation:
      '1행(1~7)부터 6행(36~42)까지는 각 7개씩 총 42개의 번호가 차 있고, 마지막 7행에는 43, 44, 45번 3개만 자리 잡고 있습니다.',
  },
  {
    id: 'sm-183',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '번호 패턴과 수리 통계학',
    difficulty: '보통',
    question:
      '로또 슬립지에서 첫 번째 세로줄(1열: 1, 8, 15, 22, 29, 36, 43)에 속한 7개 숫자들이 공통으로 가지는 수학적(합동식) 성질은?',
    options: [
      '모두 7로 나누었을 때 나머지가 1인 수들(공차가 7인 등차수열)이다',
      '모두 소수(Prime Number)이다',
      '모두 짝수이다',
      '모두 3의 배수이다',
    ],
    answer: '모두 7로 나누었을 때 나머지가 1인 수들(공차가 7인 등차수열)이다',
    funFactTitle: '슬립지의 세로줄 7개는 사실 모듈러 연산(mod 7)의 잉여류!',
    explanation:
      '가로가 7칸이므로 같은 세로열에 있는 숫자들은 모두 7로 나눈 나머지(mod 7)가 같은 합동 관계이며, 위아래로 7씩 커지는 등차수열을 이룹니다.',
  },
  {
    id: 'sm-184',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '번호 패턴과 수리 통계학',
    difficulty: '매니아',
    question:
      '당첨번호 6개를 오름차순으로 정렬했을 때 가장 큰 수(6번째 공)에서 가장 작은 수(1번째 공)를 뺀 값을 통계학에서는 [범위(Range)]라고 합니다. 로또 분석에서는 이를 무엇이라고 부를까요?',
    options: ['고저차 (최대·최소 편차 / Span)', 'AC값', '끝수합', '동끝수'],
    answer: '고저차 (최대·최소 편차 / Span)',
    funFactTitle: '고저차(최댓값 - 최솟값)의 이론적 평균은 약 32~33!',
    explanation:
      '6개 번호의 최소 고저차는 5(예: 1~6번 연속수일 때 6-1=5), 최대 고저차는 44(1번과 45번이 함께 나올 때 45-1=44)이며, 평균 고저차는 약 32.6입니다.',
  },
  {
    id: 'sm-185',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '번호 패턴과 수리 통계학',
    difficulty: '매니아',
    question:
      '1부터 45에서 무작위로 6개의 번호를 뽑아 작은 순서부터 X₁ < X₂ < X₃ < X₄ < X₅ < X₆으로 줄 세웠을 때, 가장 작은 첫 번째 번호(X₁)의 이론적 평균값(기댓값)은 (45 + 1) ÷ (6 + 1) ≈ 약 [ㅁ.6]이다.',
    options: ['6', '1', '15', '23'],
    answer: '6',
    acceptedAnswers: ['6', '6.6', '6.57'],
    funFactTitle: '순서통계량(Order Statistics)의 아름다운 공식: k × 46 / 7!',
    explanation:
      '6개의 번호는 1~45 구간을 평균적으로 7등분하는 위치에 놓입니다. 따라서 k번째 작은 공의 기댓값은 k × (45+1)/(6+1) = k × (46/7)로, 첫 번째 공은 평균 6.57번, 여섯 번째 공은 평균 39.43번입니다!',
  },
  {
    id: 'sm-186',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '번호 패턴과 수리 통계학',
    difficulty: '보통',
    question:
      '1부터 45까지의 숫자 중 일의 자리가 [1, 2, 3, 4, 5]로 끝나는 번호는 각각 5개씩 있지만, 일의 자리가 [6, 7, 8, 9, 0]으로 끝나는 번호는 40번대에서 끊겨 각각 ㅁ개씩만 존재한다.',
    options: ['4', '3', '5', '6'],
    answer: '4',
    acceptedAnswers: ['4', '4개'],
    funFactTitle: '끝수 1~5는 각 5개씩(총 25개), 끝수 6~0은 각 4개씩(총 20개)!',
    explanation:
      '로또가 45번에서 끝나기 때문에 끝수 1(1,11,21,31,41)~끝수 5(5,15,25,35,45)는 5개씩이고, 끝수 6(6,16,26,36)~끝수 0(10,20,30,40)은 4개씩만 존재합니다.',
  },
  {
    id: 'sm-187',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '번호 패턴과 수리 통계학',
    difficulty: '보통',
    question:
      '당첨번호 6개의 표준편차(Standard Deviation)가 매우 작게 나왔다는 것은 번호들의 분포가 어떤 모양이라는 뜻일까요?',
    options: [
      '6개의 번호가 평균 주변이나 특정 번호 대역에 좁게 옹기종기 몰려 있다',
      '1번부터 45번까지 양 끝단으로 넓게 퍼져 있다',
      '6개 번호가 모두 홀수이다',
      '보너스 볼이 가장 큰 숫자이다',
    ],
    answer:
      '6개의 번호가 평균 주변이나 특정 번호 대역에 좁게 옹기종기 몰려 있다',
    funFactTitle: '번호들의 퍼짐 정도(산포도)를 재는 자, 분산과 표준편차!',
    explanation:
      '표준편차는 각 번호가 그 조합의 평균에서 얼마나 떨어져 있는지를 나타내므로, 번호들이 한 구간에 몰려 있으면 표준편차가 작고 골고루 퍼져 있으면 적정 수준(약 11~15)을 보입니다.',
  },
  {
    id: 'sm-188',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '번호 패턴과 수리 통계학',
    difficulty: '보통',
    question:
      '1~45번을 5개의 색상 구간(1~10, 11~20, 21~30, 31~40, 41~45)으로 나눌 때, 한 회차의 당첨번호 6개에서 단 1개의 공도 배출하지 못하는 [멸구간(미출현 구간)]이 최소 1개 이상 발생하는 것은 당연할까요?',
    options: [
      '전체의 약 80% 이상 회차에서 1~2개의 색상 구간은 아예 출현하지 않는(멸구간) 것이 수학적으로 훨씬 자연스럽다',
      '5개 색상이 매주 무조건 골고루 다 나와야 정상이다',
      '멸구간은 10년에 한 번만 나온다',
      '초록색 구간은 무조건 매주 나온다',
    ],
    answer:
      '전체의 약 80% 이상 회차에서 1~2개의 색상 구간은 아예 출현하지 않는(멸구간) 것이 수학적으로 훨씬 자연스럽다',
    funFactTitle:
      '5개 색상이 한 회차에 전부 다 등장(2-1-1-1-1 분포)할 확률은 약 15%뿐!',
    explanation:
      '6개의 공이 5개 색상 구간에 모두 1개 이상씩 들어갈 확률((10×10×10×10×5×나머지)/45C6)은 약 15%에 불과하며, 약 85%의 회차에서는 3~4가지 색상의 공만 등장합니다.',
  },
  {
    id: 'sm-189',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '번호 패턴과 수리 통계학',
    difficulty: '보통',
    question:
      '로또 번호의 고저(High-Low) 분석에서 저구간(1~22번)은 총 22개이고, 나머지 높은 번호 구간은 총 ㅁㅁ개로 저구간보다 번호가 1개 더 많다.',
    options: ['23', '21', '22', '24'],
    answer: '23',
    acceptedAnswers: ['23', '23개'],
    funFactTitle: '저구간(1~22) 22개 + 고구간(23~45) 23개 = 45개!',
    explanation:
      '45가 홀수이므로 정중앙인 23번을 고구간(23~45)에 포함하면 저구간 22개, 고구간 23개로 나뉘며, 고저 비율 3:3과 2:4(저:고)가 가장 높은 확률 비중을 차지합니다.',
  },
  {
    id: 'sm-190',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '번호 패턴과 수리 통계학',
    difficulty: '보통',
    question:
      '1부터 45까지의 로또 번호 중 5의 배수(5, 10, 15, 20, 25, 30, 35, 40, 45)는 총 ㅁ개이다.',
    options: ['9', '5', '8', '10'],
    answer: '9',
    acceptedAnswers: ['9', '9개', '아홉'],
    funFactTitle: '45 ÷ 5 = 9! 전체 번호의 정확히 5분의 1이 5의 배수!',
    explanation:
      '45개 중 9개(20%)가 5의 배수이므로, 6개의 당첨번호를 뽑을 때 5의 배수는 평균적으로 6 × 0.2 = 1.2개 정도 포함됩니다.',
  },

  // =========================================================================
  // 6. 난수 알고리즘과 시뮬레이션 과학 심화 (sm-191 ~ sm-205)
  // =========================================================================
  {
    id: 'sm-191',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '난수 알고리즘과 시뮬레이션 과학',
    difficulty: '보통',
    question:
      '컴퓨터 과학에서 난수(Random Number)는 크게 두 종류로 나뉩니다. 수학 공식과 초기 시드(Seed)로 계산하는 [의사 난수(PRNG)]와 달리, 자연계의 열잡음·광자·대기 난류 등 물리적 현상에서 추출하는 난수를 무엇이라고 할까요?',
    options: [
      '진성 난수 (TRNG, True Random Number Generator)',
      '가짜 난수 (Fake Random Number)',
      '고정 상수 (Fixed Constant)',
      '순차 배열 (Sequential Array)',
    ],
    answer: '진성 난수 (TRNG, True Random Number Generator)',
    funFactTitle:
      '비너스 추첨기의 공기 난류는 자연계가 만드는 아날로그 진성 난수(TRNG)!',
    explanation:
      '알고리즘으로 계산하는 의사 난수(PRNG)는 초기 시드를 알면 결과를 재현할 수 있지만, 물리적 열잡음이나 유체 난류에서 얻는 진성 난수(TRNG)는 원천적으로 예측과 재현이 불가능합니다.',
  },
  {
    id: 'sm-192',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '난수 알고리즘과 시뮬레이션 과학',
    difficulty: '보통',
    question:
      '컴퓨터의 의사 난수 생성기(PRNG)에 난수 수열의 시작점을 결정하기 위해 넣어주는 초기 입력값(예: 마이크로초 단위의 현재 시각, 하드웨어 엔트로피)을 [ㅁㅁ]라고 부른다.',
    options: ['시드', '루트', '노드', '리프'],
    answer: '시드',
    acceptedAnswers: ['시드', 'Seed', 'seed', '시드값'],
    funFactTitle: '씨앗(Seed)이 바뀌면 완전히 새로운 난수 나무가 자라난다!',
    explanation:
      '의사 난수 알고리즘은 동일한 시드(Seed)를 넣으면 동일한 수열을 출력하므로, 보안 시스템에서는 예측 불가능한 하드웨어 물리 엔트로피를 시드로 주입합니다.',
  },
  {
    id: 'sm-193',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '난수 알고리즘과 시뮬레이션 과학',
    difficulty: '매니아',
    question:
      '현대 프로그래밍 언어와 과학 시뮬레이션에서 가장 널리 쓰이는 의사 난수 생성 알고리즘 중 하나로, 주기가 2¹⁹⁹³⁷ - 1이라는 천문학적인 길이를 가진 알고리즘의 이름은?',
    options: [
      '메르센 트위스터 (Mersenne Twister, MT19937)',
      '버블 정렬 (Bubble Sort)',
      '다익스트라 알고리즘 (Dijkstra’s Algorithm)',
      '이진 탐색 (Binary Search)',
    ],
    answer: '메르센 트위스터 (Mersenne Twister, MT19937)',
    funFactTitle: '메르센 소수 2¹⁹⁹³⁷ - 1의 주기를 가진 전설적인 난수 생성기!',
    explanation:
      '1997년 마츠모토 마코토와 니시무라 타쿠지가 개발한 메르센 트위스터는 623차원까지 균등 분포가 보장되고 주기가 우주 나이보다 길어 통계 시뮬레이션의 표준으로 자리 잡았습니다.',
  },
  {
    id: 'sm-194',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '난수 알고리즘과 시뮬레이션 과학',
    difficulty: '매니아',
    question:
      '1부터 45까지의 배열에서 중복 없이 6개의 숫자를 수학적으로 완벽히 균등한 확률(편향 0%)로 무작위 섞어서 뽑아내는 컴퓨터 과학의 표준 셔플 알고리즘은?',
    options: [
      '피셔-예이츠 셔플 (Fisher-Yates Shuffle / Knuth Shuffle)',
      '하노이의 탑 알고리즘',
      '유클리드 호제법',
      '에라토스테네스의 체',
    ],
    answer: '피셔-예이츠 셔플 (Fisher-Yates Shuffle / Knuth Shuffle)',
    funFactTitle:
      'Hactto의 퀴즈 덱과 로또 시뮬레이터에도 탑재된 피셔-예이츠 비복원 셔플!',
    explanation:
      '피셔-예이츠 셔플은 배열 끝에서부터 남은 원소 중 하나를 무작위로 골라 자리를 맞바꾸는 방식으로, 시간 복잡도 O(N) 만에 모든 순열이 정확히 1/N!의 동일 확률로 나오도록 보장합니다.',
  },
  {
    id: 'sm-195',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '난수 알고리즘과 시뮬레이션 과학',
    difficulty: '보통',
    question:
      '컴퓨터로 수만~수억 번의 가상 무작위 로또 추첨을 반복 실행하여 복잡한 확률 분포나 통계적 기댓값을 실험적으로 근사해 내는 수치해석 기법을 유명한 카지노 도시 이름을 따서 무엇이라고 할까요?',
    options: [
      '몬테카를로 시뮬레이션 (Monte Carlo Simulation)',
      '라스베이거스 정렬',
      '마카오 변환',
      '맨해튼 거리법',
    ],
    answer: '몬테카를로 시뮬레이션 (Monte Carlo Simulation)',
    funFactTitle:
      '수학자 폰 노이만과 울람이 고안한 확률 실험법, 몬테카를로 시뮬레이션!',
    explanation:
      '수식으로 직접 적분하거나 계산하기 복잡한 문제에 난수를 수만 번 대입해 확률적으로 해를 구하는 방법으로, Hactto의 알고리즘 검증과 확률 시뮬레이션에도 널리 쓰입니다.',
  },
  {
    id: 'sm-196',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '난수 알고리즘과 시뮬레이션 과학',
    difficulty: '매니아',
    question:
      '1,000회 이상의 역대 로또 추첨 결과에서 1번부터 45번까지 각 공의 실제 출현 횟수가 "공정한 무작위 추첨에서 기대되는 이론적 횟수"와 통계적으로 유의미한 차이가 있는지(조작이나 편향이 없는지) 검증할 때 사용하는 대표적 통계 검정법은?',
    options: [
      '카이제곱 적합도 검정 (Chi-square Goodness-of-Fit Test, χ²)',
      '리히터 지진계 측정',
      'pH 산성도 측정',
      '탄소 연대 측정법',
    ],
    answer: '카이제곱 적합도 검정 (Chi-square Goodness-of-Fit Test, χ²)',
    funFactTitle:
      '실제 관측 도수(O)와 이론적 기대 도수(E)를 비교하는 카이제곱(χ²) 검정!',
    explanation:
      '카이제곱 통계량 χ² = Σ((관측횟수 - 기대횟수)² / 기대횟수)를 자유도 44인 카이제곱 분포와 비교하면, 한국 로또의 번호별 출현 횟수 차이는 순수한 확률적 우연 범위 내에 있음이 증명됩니다.',
  },
  {
    id: 'sm-197',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '난수 알고리즘과 시뮬레이션 과학',
    difficulty: '매니아',
    question:
      '45개의 로또 볼이 모두 동일한 확률로 나오는지 카이제곱(χ²) 적합도 검정을 수행할 때, 전체 공의 개수 45에서 1을 뺀 값인 통계적 [ㅁㅁㅁ]는 44가 된다.',
    options: ['자유도', '해상도', '가속도', '전도도'],
    answer: '자유도',
    acceptedAnswers: ['자유도', 'df'],
    funFactTitle:
      '카테고리 수 k = 45일 때 카이제곱 검정의 자유도(df)는 k - 1 = 44!',
    explanation:
      '44개 번호의 출현 횟수가 정해지면 전체 총합에서 마지막 45번째 번호의 횟수는 자동으로 결정되므로 통계적 자유도(Degrees of Freedom)는 45 - 1 = 44입니다.',
  },
  {
    id: 'sm-198',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '난수 알고리즘과 시뮬레이션 과학',
    difficulty: '매니아',
    question:
      '클로드 섀넌의 [정보 이론(Information Theory)]에서 확률 분포의 불확실성과 무작위성의 크기를 측정하는 척도를 열역학 용어를 빌려 무엇이라고 부를까요?',
    options: [
      '엔트로피 (Entropy, 정보 엔트로피)',
      '엔탈피 (Enthalpy)',
      '임피던스 (Impedance)',
      '인덕턴스 (Inductance)',
    ],
    answer: '엔트로피 (Entropy, 정보 엔트로피)',
    funFactTitle:
      '모든 조합의 확률이 1/8,145,060로 완벽히 균등할 때 정보 엔트로피는 최댓값!',
    explanation:
      '정보 엔트로피 H = -Σ p log₂(p)는 모든 사건의 발생 확률이 똑같을 때(균등분포) 최대가 됩니다. 로또 6/45 한 게임의 결과는 log₂(8,145,060) ≈ 약 22.96비트의 정보 엔트로피를 가집니다.',
  },
  {
    id: 'sm-199',
    type: 'FILL_BLANK',
    category: 'SCIENCE_MATH',
    categoryLabel: '난수 알고리즘과 시뮬레이션 과학',
    difficulty: '매니아',
    question:
      '8,145,060가지 로또 조합 중 당첨번호 1가지를 이진수(0과 1)로만 표현하거나 스무고개(예/아니오 질문)로 맞히려면 최소 ⌈log₂(8,145,060)⌉ = ㅁㅁ비트의 정보(질문)가 필요하다.',
    options: ['23', '6', '10', '45'],
    answer: '23',
    acceptedAnswers: ['23', '23비트', '23번'],
    funFactTitle:
      '2²² = 4,194,304 < 8,145,060 < 2²³ = 8,388,608! 딱 23번의 스무고개!',
    explanation:
      '2²³ = 8,388,608이므로 이진 탐색(예/아니오 질문)을 사용하면 814만 가지 로또 조합 중 어떤 당첨번호든 최대 23번의 질문 안에 100% 찾아낼 수 있습니다.',
  },
  {
    id: 'sm-200',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '난수 알고리즘과 시뮬레이션 과학',
    difficulty: '보통',
    question:
      'Hactto의 3D 로또 추첨기 시뮬레이터처럼 컴퓨터 그래픽스 환경에서 45개의 공이 중력, 바람, 벽면 충돌, 공끼리의 탄성 충돌을 실시간으로 계산해 움직이게 하는 소프트웨어를 무엇이라고 할까요?',
    options: [
      '강체 물리 엔진 (Rigid-body Physics Engine)',
      '워드 프로세서 (Word Processor)',
      '관계형 데이터베이스 (RDBMS)',
      '컴파일러 (Compiler)',
    ],
    answer: '강체 물리 엔진 (Rigid-body Physics Engine)',
    funFactTitle:
      '뉴턴 역학과 운동량 보존 법칙을 초당 60회 이상 적분하는 3D 물리 엔진!',
    explanation:
      '3D 물리 엔진은 각 공을 형태가 변하지 않는 강체(Rigid Body) 구체로 모델링하여 매 프레임마다 중력, 공기 제트 외력, 구-구 충돌 반발력을 벡터 연산으로 시뮬레이션합니다.',
  },
  {
    id: 'sm-201',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '난수 알고리즘과 시뮬레이션 과학',
    difficulty: '매니아',
    question:
      '3D 물리 시뮬레이션에서 두 개의 구형 로또 볼(반지름 r = 22.5mm)이 서로 충돌했는지를 컴퓨터가 매 순간 가장 빠르게 판정하는 기하학적 조건식은?',
    options: [
      '두 구의 중심 좌표 사이의 거리 d가 두 반지름의 합(2r = 45mm)보다 작거나 같은지(d ≤ 2r) 비교한다',
      '두 공의 번호를 더해서 45가 넘는지 확인한다',
      '두 공의 색상이 같은지 비교한다',
      '두 공의 온도를 측정한다',
    ],
    answer:
      '두 구의 중심 좌표 사이의 거리 d가 두 반지름의 합(2r = 45mm)보다 작거나 같은지(d ≤ 2r) 비교한다',
    funFactTitle:
      '구와 구의 충돌 판정(Bounding Sphere)은 3D 물리 엔진에서 가장 빠른 연산!',
    explanation:
      '3차원 공간에서 두 중심점 사이의 거리 제곱(Δx² + Δy² + Δz²)이 지름의 제곱(45²) 이하인지만 확인하면 제곱근 연산조차 없이 초고속으로 충돌을 감지할 수 있습니다.',
  },
  {
    id: 'sm-202',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '난수 알고리즘과 시뮬레이션 과학',
    difficulty: '매니아',
    question:
      '웹 브라우저 환경(Hactto 등)에서 단순한 `Math.random()`보다 보안성과 무작위성 품질이 훨씬 뛰어난 암호학적 안전 난수를 생성하기 위해 사용하는 표준 Web API는?',
    options: [
      'crypto.getRandomValues() (Web Crypto API)',
      'document.getElementById()',
      'console.log()',
      'window.alert()',
    ],
    answer: 'crypto.getRandomValues() (Web Crypto API)',
    funFactTitle: '운영체제 커널의 하드웨어 엔트로피 풀을 사용하는 CSPRNG!',
    explanation:
      'Web Crypto API의 `crypto.getRandomValues()`는 운영체제가 수집한 하드웨어 노이즈 기반의 암호학적 안전 의사 난수(CSPRNG)를 제공하여 예측 불가능한 고품질 난수를 생성합니다.',
  },
  {
    id: 'sm-203',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '난수 알고리즘과 시뮬레이션 과학',
    difficulty: '보통',
    question:
      '컴퓨터로 1부터 45 사이의 난수를 뽑을 때, 큰 난수를 45로 나눈 나머지(`rand % 45 + 1`)를 그대로 쓰면 앞쪽 번호가 아주 미세하게 더 자주 뽑히는 현상을 무엇이라고 할까요?',
    options: [
      '모듈로 편향 (Modulo Bias)',
      '오버플로우 (Overflow)',
      '데드락 (Deadlock)',
      '메모리 누수 (Memory Leak)',
    ],
    answer: '모듈로 편향 (Modulo Bias)',
    funFactTitle:
      '난수 최대 범위가 45의 배수가 아닐 때 생기는 모듈로 편향과 기각 샘플링!',
    explanation:
      '예를 들어 0~99 난수를 45로 나눈 나머지를 구하면 0~44가 각 2번씩 나오고 0~9(나머지)는 90~99 때문에 3번씩 나와 편향이 생깁니다. 이를 막기 위해 90 이상의 값은 버리고 다시 뽑는 기각 샘플링(Rejection Sampling)을 사용합니다.',
  },
  {
    id: 'sm-204',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '난수 알고리즘과 시뮬레이션 과학',
    difficulty: '보통',
    question:
      '인공지능(AI)이나 머신러닝 모델에 역대 1,000회차 이상의 로또 당첨번호를 모두 학습시키면 다음 주 1등 당첨번호 6개를 100% 정확하게 예측할 수 있을까요?',
    options: [
      '불가능하다 — 공정한 추첨기는 매 회차가 물리적 독립 시행(백색 잡음)이므로 과거 데이터에 미래 당첨번호를 결정하는 인과적 패턴이 존재하지 않기 때문',
      '가능하다 — 딥러닝은 미래의 공기 분자 움직임까지 완벽히 예언한다',
      '짝수 회차만 100% 맞힐 수 있다',
      '컴퓨터 가격이 1억 원 이상이면 무조건 맞힌다',
    ],
    answer:
      '불가능하다 — 공정한 추첨기는 매 회차가 물리적 독립 시행(백색 잡음)이므로 과거 데이터에 미래 당첨번호를 결정하는 인과적 패턴이 존재하지 않기 때문',
    funFactTitle:
      'AI와 통계 알고리즘의 진정한 역할은 "예언"이 아니라 균형 잡힌 조합 필터링과 재미!',
    explanation:
      '진성 난수(독립 시행)는 과거 데이터와 미래 결과 사이의 상호정보량(Mutual Information)이 0이므로 어떤 AI도 미래 번호를 예언할 수는 없으며, 통계 분석은 인기 몰림 번호를 피하고 다양한 조합 조건을 시뮬레이션하는 도구로 활용됩니다.',
  },
  {
    id: 'sm-205',
    type: 'MULTIPLE_CHOICE',
    category: 'SCIENCE_MATH',
    categoryLabel: '난수 알고리즘과 시뮬레이션 과학',
    difficulty: '보통',
    question:
      'Hactto의 번호 생성 연구소에서 제공하는 다양한 통계 필터(홀짝 밸런스, 총합 구간, AC값, 연속수 제어 등)를 활용할 때 수학적으로 얻게 되는 가장 실질적인 이점은 무엇일까요?',
    options: [
      '사람들이 수동으로 흔히 몰리는 극단적·규칙적 패턴(1-2-3-4-5-6, 단색 올인 등)을 걸러내어 당첨 시 공동 당첨자를 줄이고 나만의 조합을 체계적으로 설계하는 즐거움을 준다',
      '추첨기 안의 공을 원격으로 조종해 준다',
      '1등 당첨 확률을 50%로 만들어 준다',
      '당첨금 세금을 면제해 준다',
    ],
    answer:
      '사람들이 수동으로 흔히 몰리는 극단적·규칙적 패턴(1-2-3-4-5-6, 단색 올인 등)을 걸러내어 당첨 시 공동 당첨자를 줄이고 나만의 조합을 체계적으로 설계하는 즐거움을 준다',
    funFactTitle:
      '확률 법칙과 수리 통계를 이해하면 로또가 훨씬 더 지적인 여가가 된다!',
    explanation:
      '개별 조합의 추출 확률은 1/814만으로 평등하지만, 수리 통계학적 필터를 통해 극단적인 몰림 번호를 피하고 정규분포 중심 대역의 균형 잡힌 조합을 탐구하면 로또를 한층 더 스마트하고 건전하게 즐길 수 있습니다.',
  },
];
