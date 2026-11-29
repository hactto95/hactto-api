import type { QuizQuestion } from '../lotto-trivia.constants';

/**
 * 숫자 0~45의 탄생과 신비한 수의 세계 (NUMBER_LORE) — 205문항
 * - 숫자 0의 탄생과 기원
 * - 고대 문명과 기수법의 역사
 * - 신비한 수의 세계
 * - 황금비·수열·초월수의 비밀
 * - 수학 천재들과 거대 수의 일화
 * - 동서양 숫자 문화와 1~45 상징
 */
export const NUMBER_LORE_QUESTIONS: QuizQuestion[] = [
  {
    id: 'nl-001',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '숫자 0의 탄생과 기원',
    difficulty: '쉬움',
    question:
      '고대 인도에서 숫자 0을 뜻하며 불교의 "공(空, 비어 있음)" 사상과도 맞닿아 있는 산스크리트어 단어는 ㅁㅁ이다.',
    options: ['순야', '마야', '베다', '카르마'],
    answer: '순야',
    acceptedAnswers: ['순야', '슈냐', 'Sunya', 'Śūnya'],
    funFactTitle: '비어 있음(空)에서 탄생한 위대한 숫자 0!',
    explanation:
      '고대 인도인들은 아무것도 없는 상태를 단순한 결핍이 아니라 철학적인 "비어 있음(순야, Śūnya)"으로 이해했고, 이것이 독립된 숫자 0의 탄생으로 이어졌습니다.',
  },
  {
    id: 'nl-002',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '숫자 0의 탄생과 기원',
    difficulty: '보통',
    question:
      '서기 628년 저서 『브라마스푸타시단타』에서 숫자 0을 빈자리 기호가 아닌 독립된 "수"로 정의하고 0의 사칙연산 규칙을 최초로 정립한 고대 인도의 수학자는?',
    options: ['브라마굽타', '아리아바타', '바스카라', '라마누잔'],
    answer: '브라마굽타',
    funFactTitle: '0에 덧셈과 뺄셈의 생명을 불어넣은 브라마굽타!',
    explanation:
      '7세기 인도 천문학자이자 수학자인 브라마굽타는 "어떤 수에 0을 더하거나 빼도 그 수 그대로이며, 어떤 수에 0을 곱하면 0이 된다"는 대수학적 규칙을 세계 최초로 명문화했습니다.',
  },
  {
    id: 'nl-003',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '숫자 0의 탄생과 기원',
    difficulty: '보통',
    question:
      '인도의 숫자 0 개념이 이슬람 세계로 전해지면서 "비어 있음"을 뜻하는 아랍어 ㅁㅁㅁ로 번역되었고, 이는 오늘날 영어 Zero와 Cipher의 공통 어원이 되었다.',
    options: ['시프르', '알제브라', '알고리즘', '아바쿠스'],
    answer: '시프르',
    acceptedAnswers: ['시프르', 'Sifr', 'sifr'],
    funFactTitle: '제로(Zero)와 암호(Cipher)는 쌍둥이 형제 단어!',
    explanation:
      '아랍어 시프르(Sifr)가 유럽으로 건너가면서 하나는 숫자 0을 뜻하는 제로(Zero)가 되었고, 다른 하나는 중세 유럽인들이 낯선 아랍 숫자를 비밀 코드처럼 여긴 데서 유래해 암호(Cipher)가 되었습니다.',
  },
  {
    id: 'nl-004',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '숫자 0의 탄생과 기원',
    difficulty: '쉬움',
    question:
      '영어에서 숫자 0을 뜻하는 "Zero"와 같은 아랍어 어원(Sifr)에서 갈라져 나온 단어로, 오늘날 "암호"를 뜻하는 영단어는?',
    options: ['Cipher', 'Code', 'Enigma', 'Matrix'],
    answer: 'Cipher',
    funFactTitle: '신비로운 숫자 0이 "암호(Cipher)"가 된 사연!',
    explanation:
      '중세 유럽 상인들이 아랍에서 들어온 숫자 0과 위치 기수법을 비밀리에 사용하자, 일반 대중은 이 낯선 기호 체계를 비밀 암호로 여겨 시프르(Sifr)에서 파생된 사이퍼(Cipher)라고 불렀습니다.',
  },
  {
    id: 'nl-005',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '숫자 0의 탄생과 기원',
    difficulty: '보통',
    question:
      '1202년 저서 『산반서(Liber Abaci)』를 통해 아랍어 "시프르(Sifr)"를 라틴어 "제피룸(Zephirum)"으로 번역하며 인도-아라비아 숫자와 0을 유럽에 널리 알린 이탈리아 수학자는?',
    options: [
      '레오나르도 피보나치',
      '갈릴레오 갈릴레이',
      '지롤라모 카르다노',
      '루카 파치올리',
    ],
    answer: '레오나르도 피보나치',
    funFactTitle: '피보나치가 유럽에 선물한 제피룸(Zephirum)!',
    explanation:
      '북아프리카에서 상인 아버지를 따라 아랍 수학을 배운 피보나치는 『산반서』에서 9개의 인도 숫자와 0(제피룸)만 있으면 세상 모든 수를 쓸 수 있다고 소개해 유럽 상업 혁명을 이끌었습니다.',
  },
  {
    id: 'nl-006',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '숫자 0의 탄생과 기원',
    difficulty: '매니아',
    question:
      '1881년 현재의 파키스탄 페샤와르 인근에서 발견된 고대 인도 자작나무 껍질 수학 문서로, 굵은 검은 점(•) 형태로 쓰인 가장 오래된 0의 흔적이 담긴 유물은 ㅁㅁㅁㅁ 필사본이다.',
    options: ['바크샬리', '린드', '모스크바', '데드씨'],
    answer: '바크샬리',
    acceptedAnswers: ['바크샬리', '바크샬리 필사본', 'Bakhshali'],
    funFactTitle: '자작나무 껍질 위에 찍힌 검은 점 하나, 0의 조상!',
    explanation:
      '옥스퍼드대 보들리 도서관이 소장한 바크샬리(Bakhshali) 필사본은 방사성 탄소 연대 측정 결과 3~4세기경의 조각까지 포함된 것으로 밝혀져, 굵은 점이 0으로 진화하는 과정을 보여줍니다.',
  },
  {
    id: 'nl-007',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '숫자 0의 탄생과 기원',
    difficulty: '매니아',
    question:
      '서기 876년 건립되어 오늘날과 똑같은 동그라미 모양의 "0"이 비석에 명확히 새겨진 현존 최고(最古)의 사원 비문이 있는 인도 도시는?',
    options: [
      '과리오르(Gwalior)',
      '델리(Delhi)',
      '뭄바이(Mumbai)',
      '콜카타(Kolkata)',
    ],
    answer: '과리오르(Gwalior)',
    funFactTitle: '화단 길이 270큐빗, 하루 바치는 꽃 50송이에 새겨진 최초의 0!',
    explanation:
      '인도 중부 과리오르 요새의 차투르부자(Chaturbhuj) 사원 벽면 비문에는 사원에 바치는 땅의 크기 "270"과 매일 바칠 꽃다발 수 "50"에 작고 완벽한 원형의 0이 선명하게 조각되어 있습니다.',
  },
  {
    id: 'nl-008',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '숫자 0의 탄생과 기원',
    difficulty: '쉬움',
    question:
      '수학에서 어떤 수 a(a ≠ 0)를 0으로 나누는 연산(a ÷ 0)이 정의되지 않는(불가능한) 근본적인 이유는?',
    options: [
      '0에 어떤 수를 곱해도 0이 되어 원래 수 a를 만들 수 없기 때문에',
      '계산기 화면에 표시할 자릿수가 부족하기 때문에',
      '음수가 나오면 고대인들이 읽을 수 없었기 때문에',
      '나눗셈은 항상 짝수로만 나누어야 하기 때문에',
    ],
    answer: '0에 어떤 수를 곱해도 0이 되어 원래 수 a를 만들 수 없기 때문에',
    funFactTitle: '5 ÷ 0 = x 라면, x × 0 = 5 여야 하는데 그런 수는 없다!',
    explanation:
      '나눗셈은 곱셈의 역연산입니다. 5 ÷ 0 = x라고 가정하면 x × 0 = 5가 성립해야 하지만, 어떤 수에 0을 곱해도 결과는 0이므로 등식이 성립하는 해가 존재하지 않습니다.',
  },
  {
    id: 'nl-009',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '숫자 0의 탄생과 기원',
    difficulty: '보통',
    question:
      '그렇다면 0을 0으로 나누는 연산(0 ÷ 0)이 수학에서 하나의 값으로 정의되지 않는("부정, Indeterminate"이라 부르는) 이유는?',
    options: [
      'x × 0 = 0을 만족하는 수 x가 무수히 많아 하나로 정할 수 없기 때문에',
      'x × 0 = 0을 만족하는 수 x가 세상에 하나도 없기 때문에',
      '0은 짝수도 홀수도 아니기 때문에',
      '소수점 아래 자릿수가 100자리에서 끊기기 때문에',
    ],
    answer:
      'x × 0 = 0을 만족하는 수 x가 무수히 많아 하나로 정할 수 없기 때문에',
    funFactTitle: '해가 없는 "불능"과 해가 너무 많은 "부정"의 차이!',
    explanation:
      '0 ÷ 0 = x를 곱셈으로 바꾸면 x × 0 = 0입니다. 이때 x에 1을 넣어도, 100을 넣어도, -3.14를 넣어도 모두 성립하므로 답이 하나로 결정되지 않아 "부정(정할 수 없음)"이라 부릅니다.',
  },
  {
    id: 'nl-010',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '숫자 0의 탄생과 기원',
    difficulty: '보통',
    question:
      '우리가 쓰는 기원전(BC)과 기원후(AD) 서기 연도 체계에서는 서기 0년이라는 해가 존재하지 않고 기원전 마지막 해의 바로 다음 해가 곧바로 서기 ㅁ년이다.',
    options: ['1', '0', '2', '10'],
    answer: '1',
    acceptedAnswers: ['1', '1년'],
    funFactTitle: '달력에 "서기 0년"이 존재하지 않는 이유!',
    explanation:
      '6세기 로마의 수도사 디오니시우스 엑시구스가 서기 연도를 처음 창안할 당시 유럽에는 아직 숫자 0의 개념이 없었고 로마 숫자(I, II, III...)만 썼기 때문에 1년부터 시작하게 되었습니다.',
  },
  {
    id: 'nl-011',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '숫자 0의 탄생과 기원',
    difficulty: '보통',
    question:
      '서기 연도에 0년이 없기 때문에 발생하는 현상으로, 21세기가 공식적으로 시작한 정확한 날짜는 언제일까요?',
    options: [
      '2001년 1월 1일',
      '2000년 1월 1일',
      '1999년 12월 31일',
      '2002년 1월 1일',
    ],
    answer: '2001년 1월 1일',
    funFactTitle: '21세기의 진짜 첫날은 2000년이 아니라 2001년!',
    explanation:
      '서기 1년부터 100년까지가 1세기(100년간)이므로, 20세기는 1901년부터 2000년 12월 31일까지이고 21세기는 2001년 1월 1일에 시작되었습니다.',
  },
  {
    id: 'nl-012',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '숫자 0의 탄생과 기원',
    difficulty: '보통',
    question:
      '1299년 이탈리아 피렌체 시 정부가 상인들에게 0을 포함한 아라비아 숫자 사용을 법으로 금지했던 가장 실용적인 이유는?',
    options: [
      '숫자 끝에 0을 덧붙이거나 0을 6·9로 고쳐 장부 금액을 위조하기 쉬웠기 때문에',
      '종이와 잉크가 너무 많이 소모되었기 때문에',
      '덧셈과 곱셈 속도가 로마 숫자보다 느렸기 때문에',
      '피보나치가 피렌체와 경쟁 도시인 피사 출신이었기 때문에',
    ],
    answer:
      '숫자 끝에 0을 덧붙이거나 0을 6·9로 고쳐 장부 금액을 위조하기 쉬웠기 때문에',
    funFactTitle: '동그라미 하나만 그리면 빚이 10배로 불어난다?!',
    explanation:
      '당시 수기로 장부를 적을 때 아라비아 숫자는 뒤에 0 하나만 슬쩍 그려 넣어도 금액이 10배가 되고, 0에 꼬리를 달면 6이나 9로 쉽게 변조할 수 있어 피렌체 은행가 길드가 공식 장부에 로마 숫자를 쓰도록 강제했습니다.',
  },
  {
    id: 'nl-013',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '숫자 0의 탄생과 기원',
    difficulty: '보통',
    question:
      '피보나치가 소개한 라틴어 "제피룸(Zephirum)"은 이탈리아어 "제피로(Zefiro)"를 거쳐, 해상 무역의 중심지였던 ㅁㅁㅁㅁ 방언에서 오늘날의 "제로(Zero)"로 줄어들었다.',
    options: ['베네치아', '밀라노', '나폴리', '시칠리아'],
    answer: '베네치아',
    acceptedAnswers: ['베네치아', '베니스', 'Venice', 'Venezia'],
    funFactTitle: '베네치아 상인들이 부르던 방언이 전 세계 표준어 "Zero"로!',
    explanation:
      '지중해 무역과 복식부기의 중심지였던 베네치아 상인들이 빠르게 회계 계산을 하면서 "제피로(Zefiro)"를 짧게 줄여 "제로(Zero)"라고 부른 것이 유럽 전역으로 퍼져나갔습니다.',
  },
  {
    id: 'nl-014',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '숫자 0의 탄생과 기원',
    difficulty: '보통',
    question:
      '9세기 바그다드 "지혜의 집"에서 활동하며 인도 숫자와 0의 계산법을 저술해 유럽에 전파했고, 그의 이름에서 "알고리즘(Algorithm)"이라는 단어가 유래한 페르시아 수학자는?',
    options: ['알콰리즈미', '오마르 하이얌', '알하젠', '이븐 시나'],
    answer: '알콰리즈미',
    funFactTitle: '알고리즘(Algorithm)과 대수학(Algebra)의 아버지!',
    explanation:
      '알콰리즈미(Al-Khwarizmi)가 쓴 『인도 숫자를 이용한 계산에 관하여』가 라틴어로 번역되면서 그의 이름 라틴어 표기인 "알고리트미(Algoritmi)"가 인도-아라비아 숫자 계산법, 나아가 "알고리즘"을 뜻하게 되었습니다.',
  },
  {
    id: 'nl-015',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '숫자 0의 탄생과 기원',
    difficulty: '보통',
    question:
      '고대 그리스 철학자 아리스토텔레스 학파와 중세 서양 스콜라 철학이 오랫동안 "0"과 "무한"의 개념을 받아들이기 꺼렸던 철학적 배경은?',
    options: [
      '"자연은 진공(비어 있음)을 싫어한다"며 완전한 무(無)의 존재를 부정했기 때문에',
      '그리스 알파벳에 동그란 모양의 글자가 이미 있었기 때문에',
      '피타고라스가 짝수를 모두 악마의 수로 규정했기 때문에',
      '기하학에서 원을 그리는 것이 신성모독으로 여겨졌기 때문에',
    ],
    answer:
      '"자연은 진공(비어 있음)을 싫어한다"며 완전한 무(無)의 존재를 부정했기 때문에',
    funFactTitle: '"자연은 진공을 혐오한다(Horror Vacui)"와 숫자 0의 충돌!',
    explanation:
      '아리스토텔레스 자연철학에서는 우주에 완전히 비어 있는 공간(진공, Void)은 존재할 수 없다고 보았기에, 서구 세계는 "비어 있음"을 수로 인정하는 인도식 0을 수용하는 데 천 년 가까운 시간이 걸렸습니다.',
  },
  {
    id: 'nl-016',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '숫자 0의 탄생과 기원',
    difficulty: '쉬움',
    question:
      '0이 아닌 임의의 실수 a에 대하여, a의 0제곱(a⁰)의 값은 항상 ㅁ이다.',
    options: ['1', '0', 'a', '-1'],
    answer: '1',
    acceptedAnswers: ['1'],
    funFactTitle: '왜 어떤 수의 0제곱은 0이 아니라 1일까?',
    explanation:
      '지수법칙에서 aⁿ ÷ aⁿ = aⁿ⁻ⁿ = a⁰인데, 자기 자신을 자기 자신으로 나눈 값(aⁿ ÷ aⁿ)은 항상 1이므로 0이 아닌 모든 수의 0제곱은 1로 정의됩니다.',
  },
  {
    id: 'nl-017',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '숫자 0의 탄생과 기원',
    difficulty: '보통',
    question:
      '순열과 조합을 계산할 때 꼭 필요한 정의로, 0 팩토리얼(0!)의 값은 ㅁ로 정의된다.',
    options: ['1', '0', '무한대', '-1'],
    answer: '1',
    acceptedAnswers: ['1'],
    funFactTitle: '아무것도 나열하지 않는 방법의 수는 딱 1가지(0! = 1)!',
    explanation:
      'n개 중에서 n개를 모두 뽑는 조합 공식 ₙCₙ = n! ÷ (n! × 0!) = 1이 성립하려면 0! = 1이어야 하며, "아무것도 선택하지 않는 경우의 수"가 1가지라는 조합론적 의미도 갖습니다.',
  },
  {
    id: 'nl-018',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '숫자 0의 탄생과 기원',
    difficulty: '쉬움',
    question: '숫자 0은 수학적으로 홀수일까요, 짝수일까요?',
    options: [
      '2로 나누었을 때 나머지가 0이므로 완벽한 "짝수"이다',
      '크기가 없으므로 홀수도 짝수도 아니다',
      '1보다 작으므로 홀수에 해당한다',
      '양수일 때만 짝수이고 0은 예외이다',
    ],
    answer: '2로 나누었을 때 나머지가 0이므로 완벽한 "짝수"이다',
    funFactTitle: '0은 논란의 여지 없는 100% 짝수!',
    explanation:
      '짝수의 수학적 정의는 "정수 k에 대하여 2k 형태로 나타낼 수 있는 정수"입니다. 0 = 2 × 0이며, 수직선에서도 홀수(-1)와 홀수(1) 사이에 위치하므로 완벽한 짝수입니다.',
  },
  {
    id: 'nl-019',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '숫자 0의 탄생과 기원',
    difficulty: '보통',
    question:
      '브라마굽타가 628년 『브라마스푸타시단타』에서 0과 음수의 개념을 설명하기 위해 사용한 실생활의 비유는 무엇이었을까요?',
    options: [
      '양수는 "재산(자산)", 음수는 "빚(부채)"으로 비유했다',
      '양수는 "낮의 길이", 음수는 "밤의 길이"로 비유했다',
      '양수는 "산의 높이", 음수는 "바다의 깊이"로 비유했다',
      '양수는 "전진 걸음", 음수는 "후진 걸음"으로 비유했다',
    ],
    answer: '양수는 "재산(자산)", 음수는 "빚(부채)"으로 비유했다',
    funFactTitle: '"빚에서 0을 빼면 여전히 빚이다!" 직관적인 재산·부채 비유!',
    explanation:
      '브라마굽타는 양수를 재산(Fortunes), 음수를 빚(Debts)이라 부르며 "빚에서 빚을 더하면 빚이 늘어나고, 재산과 같은 크기의 빚을 합치면 0이 된다"고 명쾌하게 설명했습니다.',
  },
  {
    id: 'nl-020',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '숫자 0의 탄생과 기원',
    difficulty: '매니아',
    question:
      '천하의 브라마굽타도 단 한 가지, 0에 관한 연산 중 오늘날의 수학과 다르게 잘못 정의한 부분이 있었습니다. 무엇이었을까요?',
    options: [
      '0 ÷ 0 = 0 이라고 정의한 것',
      '0 + 0 = 1 이라고 정의한 것',
      '0 × 0 = 무한대라고 정의한 것',
      '음수에 0을 곱하면 음수가 된다고 한 것',
    ],
    answer: '0 ÷ 0 = 0 이라고 정의한 것',
    funFactTitle: '천재 수학자들도 1,000년 넘게 고민한 0으로 나누기의 함정!',
    explanation:
      '브라마굽타는 0의 덧셈·뺄셈·곱셈은 완벽하게 정립했지만, 나눗셈에서는 "0을 0으로 나누면 0이다"라고 적었습니다. 이후 12세기 인도 수학자 바스카라 2세는 어떤 수를 0으로 나누면 무한(Infinite quantity)이 된다는 개념으로 발전시켰습니다.',
  },
  {
    id: 'nl-021',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '숫자 0의 탄생과 기원',
    difficulty: '보통',
    question:
      '컴퓨터 프로그래밍에서 많은 언어(C, Java, JavaScript, Python 등)가 배열의 첫 번째 원소 인덱스(Index)를 1이 아니라 ㅁ부터 시작하는 것은 메모리 시작 주소로부터 떨어진 거리(Offset)를 뜻하기 때문이다.',
    options: ['0', '1', '-1', '2'],
    answer: '0',
    acceptedAnswers: ['0'],
    funFactTitle: '개발자들이 숫자를 0, 1, 2, 3으로 세는 이유!',
    explanation:
      '배열의 시작 주소를 기준으로 첫 번째 원소는 시작점으로부터 떨어진 거리(Offset)가 0칸이기 때문에 0번 인덱스를 사용합니다. 네덜란드 컴퓨터 과학자 에츠허르 데이크스트라도 0 기반 인덱싱의 수학적 우아함을 강조했습니다.',
  },
  {
    id: 'nl-022',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '숫자 0의 탄생과 기원',
    difficulty: '보통',
    question:
      '기원전 300년경 고대 바빌로니아 점토판에서도 숫자 사이의 "빈자리"를 나타내는 기호(쐐기 2개)가 쓰였지만, 인도식 0과 달리 완벽한 숫자 0으로 인정받지 못한 한계는?',
    options: [
      '숫자 중간의 빈자리에만 쓰이고, 숫자 맨 끝자리(예: 6과 60의 구별)나 단독 숫자로는 쓰이지 못했기 때문에',
      '짝수 자리에만 쓸 수 있고 홀수 자리에는 쓸 수 없었기 때문에',
      '왕실 천문학자만 읽을 수 있는 비밀 문자였기 때문에',
      '덧셈에서만 쓰이고 뺄셈에서는 사라졌기 때문에',
    ],
    answer:
      '숫자 중간의 빈자리에만 쓰이고, 숫자 맨 끝자리(예: 6과 60의 구별)나 단독 숫자로는 쓰이지 못했기 때문에',
    funFactTitle: '자리 표시자(Placeholder)로서의 0과 진짜 수(Number)로서의 0!',
    explanation:
      '바빌로니아의 빈자리 기호는 102처럼 숫자 가운데가 비었을 때만 띄어쓰기 표시처럼 썼을 뿐, 숫자 끝에 붙이거나 "답은 0이다"처럼 독립된 값으로 계산하지는 못했습니다.',
  },
  {
    id: 'nl-023',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '숫자 0의 탄생과 기원',
    difficulty: '쉬움',
    question:
      '덧셈에서 어떤 수 a에 더해도 그 수 자신이 나오게 하는(a + 0 = a) 숫자 0을 수학 용어로 덧셈에 대한 ㅁㅁㅁ이라고 부른다.',
    options: ['항등원', '역원', '소인수', '절댓값'],
    answer: '항등원',
    acceptedAnswers: ['항등원'],
    funFactTitle: '덧셈의 항등원은 0, 곱셈의 항등원은 1!',
    explanation:
      '연산 후에도 원래의 값과 항상 같게(恒等) 만들어 주는 원소를 항등원(Identity element)이라 부릅니다. 덧셈의 항등원은 0이고, 곱셈의 항등원은 1입니다.',
  },
  {
    id: 'nl-024',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '숫자 0의 탄생과 기원',
    difficulty: '보통',
    question:
      '17세기 프랑스의 수학자이자 철학자인 르네 데카르트가 창안한 좌표평면(데카르트 좌표계)에서 가로축(x축)과 세로축(y축)이 만나는 기준점 (0, 0)을 무엇이라 부를까요?',
    options: [
      '원점(Origin)',
      '초점(Focus)',
      '무게중심(Centroid)',
      '극점(Extremum)',
    ],
    answer: '원점(Origin)',
    funFactTitle: '천장 위를 기어다니는 파리를 보고 발견한 (0, 0) 원점!',
    explanation:
      '침대에 누워 천장의 파리 위치를 어떻게 숫자로 나타낼까 고민하던 데카르트는 (0, 0) 원점을 기준으로 삼는 직교좌표계를 발명해 기하학과 대수학을 하나로 통합했습니다.',
  },
  {
    id: 'nl-025',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '숫자 0의 탄생과 기원',
    difficulty: '보통',
    question:
      '열역학에서 원자와 분자의 열운동이 사실상 완전히 멈추는 이론적 최저 온도(-273.15°C, 0K)를 "절대 ㅁ도"라고 부른다.',
    options: ['영', '백', '빙', '극'],
    answer: '영',
    acceptedAnswers: ['영', '0', '영도'],
    funFactTitle: '우주에서 가장 차가운 바닥, 절대영도(0 켈빈)!',
    explanation:
      '물의 어는점을 0°C로 정한 섭씨온도와 달리, 영국의 물리학자 켈빈 경은 열에너지가 최소가 되는 자연계의 진짜 물리적 바닥(-273.15°C)을 0K(절대영도)으로 정의했습니다.',
  },
  {
    id: 'nl-026',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '숫자 0의 탄생과 기원',
    difficulty: '쉬움',
    question:
      '이차방정식 (x - 3)(x - 7) = 0을 풀 때 "x = 3 또는 x = 7"이라고 즉시 답을 구할 수 있는 것은 숫자 0의 어떤 특별한 성질 때문일까요?',
    options: [
      '두 수의 곱이 0이면(A × B = 0), 두 수 중 적어도 하나는 반드시 0이어야 한다는 성질',
      '0은 어떤 수로 나누어도 나머지가 1이라는 성질',
      '0은 소수(Prime number) 중 가장 작은 수라는 성질',
      '0을 제곱하면 음수가 된다는 성질',
    ],
    answer:
      '두 수의 곱이 0이면(A × B = 0), 두 수 중 적어도 하나는 반드시 0이어야 한다는 성질',
    funFactTitle:
      '방정식 풀이의 마법 열쇠, 영인자(Zero Product Property) 법칙!',
    explanation:
      '만약 우변이 0이 아니라 (x-3)(x-7) = 12라면 두 인수의 조합이 무수히 많지만, 곱해서 0이 되는 경우는 둘 중 하나가 0일 때뿐이므로 고차 방정식을 인수분해로 쉽게 풀 수 있습니다.',
  },
  {
    id: 'nl-027',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '숫자 0의 탄생과 기원',
    difficulty: '보통',
    question:
      '지구본에서 동경(East)과 서경(West)을 나누는 기준선인 경도 0도 선을 "본초 ㅁㅁ선"이라고 하며, 영국 런던의 그리니치 천문대를 지난다.',
    options: ['자오', '적도', '회귀', '날짜변경'],
    answer: '자오',
    acceptedAnswers: ['자오', '자오선'],
    funFactTitle: '지구의 시간과 경도가 시작되는 0도 기준선!',
    explanation:
      '위도 0도인 적도는 지구 자전축에 의해 자연적으로 정해지지만, 경도 0도인 본초 자오선은 1884년 국제 자오선 회의에서 영국 그리니치 천문대를 지나는 선으로 합의해 정해졌습니다.',
  },
  {
    id: 'nl-028',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '숫자 0의 탄생과 기원',
    difficulty: '매니아',
    question:
      '983년 이슬람 학자들조차 아라비아 숫자를 채택하기 전, 서유럽 기독교인 최초로 스페인 유학 중 아라비아 숫자를 배워 주판에 도입했으나 당시에는 숫자 "0" 없이 1~9까지만 가져왔던 인물은?(훗날 교황 실베스테르 2세)',
    options: [
      '오리야크의 제르베르',
      '토마스 아퀴나스',
      '아우구스티누스',
      '로저 베이컨',
    ],
    answer: '오리야크의 제르베르',
    funFactTitle: '서기 1000년의 과학자 교황 실베스테르 2세와 아라비아 숫자!',
    explanation:
      '프랑스 학자 제르베르(교황 실베스테르 2세)는 스페인에서 아라비아 숫자 1~9를 배워 계산용 주판 말(Apices)에 새겼는데, 주판의 빈칸 자체가 0의 역할을 했기 때문에 정작 기호 0은 빼고 들여왔습니다.',
  },
  {
    id: 'nl-029',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '숫자 0의 탄생과 기원',
    difficulty: '보통',
    question:
      '경제학이나 게임 이론에서 한쪽이 이득(+A)을 보면 다른 쪽이 반드시 그만큼 손실(-A)을 보아 전체 합이 항상 "0"이 되는 경쟁 상황을 무엇이라 부를까요?',
    options: [
      '제로섬 게임(Zero-sum game)',
      '치킨 게임(Chicken game)',
      '죄수의 딜레마',
      '내시 균형',
    ],
    answer: '제로섬 게임(Zero-sum game)',
    funFactTitle: '승자의 이득과 패자의 손실을 더하면 정확히 0!',
    explanation:
      '포커나 바둑, 스포츠 경기처럼 참가자들의 점수 합계가 변하지 않고 이득과 손실의 총합이 0이 되는 구조를 제로섬 게임이라 하며, 반대로 모두가 이득을 보는 구조는 포지티브섬(Win-Win)이라 합니다.',
  },
  {
    id: 'nl-030',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '숫자 0의 탄생과 기원',
    difficulty: '보통',
    question:
      '인도에서 숫자 0과 함께 삼각함수의 사인(Sine) 표를 만든 5~6세기 천문학자 ㅁㅁㅁㅁㅁ는 자릿값을 나타내는 체계를 고안해 1975년 인도 최초의 인공위성 이름으로 기념되었다.',
    options: ['아리아바타', '브라마굽타', '바스카라', '마드하바'],
    answer: '아리아바타',
    acceptedAnswers: ['아리아바타', 'Aryabhata'],
    funFactTitle: '인도 최초의 인공위성 이름이 된 고대 수학자 아리아바타!',
    explanation:
      '서기 499년 『아리아바티야』를 저술한 아리아바타는 "자리에서 자리로 옮길 때마다 10배씩 커진다"는 10진 위치 기수법의 원리를 확립하고 원주율을 3.1416으로 정확히 계산했습니다.',
  },
  {
    id: 'nl-031',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '숫자 0의 탄생과 기원',
    difficulty: '쉬움',
    question:
      '한국어와 한자 문화권에서 숫자 0을 읽을 때 쓰는 두 가지 한자음은 "영(零)"과 무엇일까요?',
    options: ['공(空)', '무(無)', '허(虛)', '백(白)'],
    answer: '공(空)',
    funFactTitle: '전화번호를 읽을 때 "공일공(010)"이라 읽는 이유!',
    explanation:
      '한자 零(영)은 본래 조용히 내리는 가랑비나 자투리를 뜻했고, 空(공)은 산스크리트어 순야(Śūnya, 비어 있음)를 불교 경전에서 한자로 직역한 글자로, 전화번호나 군사 통신에서 숫자를 명확히 발음할 때 "공"으로 널리 읽습니다.',
  },
  {
    id: 'nl-032',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '숫자 0의 탄생과 기원',
    difficulty: '보통',
    question:
      '로켓을 발사할 때 "10, 9, 8, ..., 3, 2, 1, 0(발사!)"처럼 거꾸로 숫자를 세어 0을 정확한 출발 시점으로 삼는 "카운트다운(Countdown)" 연출은 어디서 처음 유래했을까요?',
    options: [
      '1929년 독일 프리츠 랑 감독의 SF 무성영화 《달 속의 여인》에서 극적 긴장감을 위해 고안한 연출',
      '고대 로마 전차 경주에서 출발 신호를 보내던 전통',
      '제1차 세계대전 당시 영국 해군 함포 사격 신호',
      '라이트 형제가 첫 동력 비행을 할 때 외친 구호',
    ],
    answer:
      '1929년 독일 프리츠 랑 감독의 SF 무성영화 《달 속의 여인》에서 극적 긴장감을 위해 고안한 연출',
    funFactTitle: 'NASA의 로켓 카운트다운은 SF 영화 감독의 아이디어였다!',
    explanation:
      '프리츠 랑 감독은 영화 관객이 언제 로켓이 발사되는지 한눈에 알면서 손에 땀을 쥐게 하려고 숫자를 거꾸로 세어 "0(Zero)"에서 발사하는 장면을 만들었고, 실제 로켓 과학자들이 이 방식이 매우 실용적이라며 채택했습니다.',
  },
  {
    id: 'nl-033',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '숫자 0의 탄생과 기원',
    difficulty: '보통',
    question:
      '컴퓨터 폰트나 공학 문서에서 숫자 "0"과 알파벳 대문자 "O"가 헷갈리는 것을 막기 위해 숫자 0의 한가운데에 대각선(/)이나 점을 찍어 구분하는 표기법을 "슬래시 ㅁ"이라고 한다.',
    options: ['제로', '오', '코드', '폰트'],
    answer: '제로',
    acceptedAnswers: ['제로', '0', 'Zero', '슬래시 제로'],
    funFactTitle: '숫자 0과 알파벳 O를 구별하는 개발자의 지혜, 슬래시 제로(Ø)!',
    explanation:
      '초기 텔레타이프와 컴퓨터 터미널에서는 숫자 0과 알파벳 O의 모양이 거의 같아 치명적인 입력 오류가 발생했기 때문에, 숫자 0 안에 빗금이나 점을 넣는 코딩 전용 폰트 전통이 생겼습니다.',
  },
  {
    id: 'nl-034',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '숫자 0의 탄생과 기원',
    difficulty: '보통',
    question:
      '미적분학의 탄생에서도 0은 결정적인 역할을 했습니다. 뉴턴과 라이프니츠가 미분을 고안할 때, 완전한 0은 아니지만 0에 한없이 가까워지는 극한의 양을 무엇이라 불렀을까요?',
    options: [
      '무한소(Infinitesimal)',
      '초월수(Transcendental)',
      '무리수(Irrational)',
      '복소수(Complex)',
    ],
    answer: '무한소(Infinitesimal)',
    funFactTitle: '0인 듯 0 아닌 0 같은 너, 미적분을 탄생시킨 무한소!',
    explanation:
      '순간 속도를 구하려면 시간 변화량(Δ t)을 0으로 보내야 하는데 그냥 0으로 나누면 계산이 불가능합니다. 그래서 "0은 아니면서 0에 한없이 다가가는 극한" 개념이 등장해 현대 과학과 공학의 토대가 되었습니다.',
  },
  {
    id: 'nl-035',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '숫자 0의 탄생과 기원',
    difficulty: '보통',
    question:
      '현대 수학의 집합론에서 원소가 단 하나도 없는 "공집합(∅)"을 이용해 자연수 체계를 엄밀하게 정의할 때, 숫자 0은 무엇으로 정의될까요?',
    options: [
      '원소가 하나도 없는 공집합(∅) 그 자체',
      '원소가 1개인 집합',
      '모든 자연수를 모아 놓은 무한집합',
      '음수 전체의 집합',
    ],
    answer: '원소가 하나도 없는 공집합(∅) 그 자체',
    funFactTitle:
      '아무것도 없는 빈 상자(∅)로부터 모든 숫자를 만들어내는 현대 수학!',
    explanation:
      '폰 노이만 자연수 구성법에 따르면 0 = ∅(빈 상자), 1 = {0}(빈 상자를 담은 상자), 2 = {0, 1}처럼 오직 공집합(∅) 하나만 가지고 세상의 모든 자연수를 창조해 냅니다.',
  },
  {
    id: 'nl-036',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '고대 문명과 기수법의 역사',
    difficulty: '쉬움',
    question:
      '오늘날 우리가 1시간을 60분, 1분을 60초로 나누고 원의 중심각을 360도로 쓰는 것은 고대 강 유역의 ㅁㅁㅁㅁㅁ 문명이 사용한 60진법에서 유래했다.',
    options: ['바빌로니아', '이집트', '잉카', '바이킹'],
    answer: '바빌로니아',
    acceptedAnswers: ['바빌로니아', '수메르', '메소포타미아'],
    funFactTitle: '4,000년 전 바빌로니아인이 지금 우리의 시계를 만들었다!',
    explanation:
      '수메르와 바빌로니아 문명은 약수가 12개(1, 2, 3, 4, 5, 6, 10, 12, 15, 20, 30, 60)나 되어 2등분·3등분·4등분·5등분·6등분이 모두 딱 떨어지는 60진법을 사용해 시간과 각도 측정의 기틀을 마련했습니다.',
  },
  {
    id: 'nl-037',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '고대 문명과 기수법의 역사',
    difficulty: '보통',
    question:
      '고대 수메르와 바빌로니아인들이 손가락만으로 12와 60까지 쉽게 셀 수 있었던 독창적인 손가락 셈법은 무엇이었을까요?',
    options: [
      '한 손의 엄지손가락으로 나머지 네 손가락의 세 마디(4×3=12)를 짚고, 반대편 손가락 다섯 개로 12의 배수(12×5=60)를 세는 방식',
      '양손과 양발의 손발가락 20개를 세 번 반복해 60을 세는 방식',
      '손가락 관절을 꺾는 소리 횟수로 숫자를 기록하는 방식',
      '세 사람이 손을 맞잡아 손가락 30개를 두 번 세는 방식',
    ],
    answer:
      '한 손의 엄지손가락으로 나머지 네 손가락의 세 마디(4×3=12)를 짚고, 반대편 손가락 다섯 개로 12의 배수(12×5=60)를 세는 방식',
    funFactTitle: '내 손안에 숨어 있는 12진법·60진법 계산기!',
    explanation:
      '엄지를 제외한 네 손가락에는 각각 3개의 마디가 있어 한 손만으로 12까지 셀 수 있고, 다른 손의 다섯 손가락을 하나씩 접으면 12 × 5 = 60까지 한 사람 손으로 거뜬히 계산할 수 있습니다.',
  },
  {
    id: 'nl-038',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '고대 문명과 기수법의 역사',
    difficulty: '보통',
    question:
      '중앙아메리카의 고대 마야 문명은 손가락과 발가락을 합친 20진법을 사용했으며, 인도와는 완전히 독립적으로 ㅁㅁ껍데기 모양의 숫자 "0" 기호를 발명해 정교한 달력을 만들었다.',
    options: ['조개', '거북', '달팽이', '코코넛'],
    answer: '조개',
    acceptedAnswers: ['조개', '조개껍데기'],
    funFactTitle:
      '점(1), 막대기(5), 그리고 조개껍데기(0)로 우주를 계산한 마야인!',
    explanation:
      '마야 문명은 점(• = 1), 가로 막대(— = 5), 그리고 조개껍데기 모양(0) 단 세 가지 기호만으로 20진 위치 기수법을 완성해 수백만 단위의 천문 주기를 오차 없이 계산했습니다.',
  },
  {
    id: 'nl-039',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '고대 문명과 기수법의 역사',
    difficulty: '보통',
    question:
      '고대 이집트인들이 빵이나 토지를 똑같이 나눌 때 사용한 독특한 분수 표기법으로, 분자가 항상 "1"인 분수(1/2, 1/3, 1/4 등)들의 합으로만 모든 분수를 나타낸 것을 무엇이라 할까요?',
    options: [
      '단위분수(이집트 분수, Egyptian fraction)',
      '연분수(Continued fraction)',
      '가분수(Improper fraction)',
      '번분수(Complex fraction)',
    ],
    answer: '단위분수(이집트 분수, Egyptian fraction)',
    funFactTitle:
      '빵 3개를 5명에게 나눌 때 3/5 대신 1/2 + 1/10로 나눈 이집트의 지혜!',
    explanation:
      '린드 파피루스에 따르면 고대 이집트인은 빵 3개를 5명에게 나눌 때 모두가 똑같은 모양의 조각을 받도록 먼저 반 조각(1/2)씩 나누고 남은 조각을 다시 10등분(1/10)하여 공평함을 눈으로 확인시켰습니다.',
  },
  {
    id: 'nl-040',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '고대 문명과 기수법의 역사',
    difficulty: '보통',
    question:
      '고대 이집트 신화에서 세트와 싸우다 여섯 조각으로 찢어졌다가 토트가 되찾아 맞춘 "호루스의 눈(우제트)" 각 부위는 1/2, 1/4, 1/8, 1/16, 1/32, 1/64 분수를 뜻합니다. 이 여섯 분수를 모두 더하면 얼마가 될까요?',
    options: [
      '63/64 (부족한 1/64은 지혜의 신 토트가 마법으로 채워 넣었다고 믿음)',
      '정확히 1',
      '127/128',
      '7/8',
    ],
    answer:
      '63/64 (부족한 1/64은 지혜의 신 토트가 마법으로 채워 넣었다고 믿음)',
    funFactTitle: '호루스의 눈에 숨겨진 등비급수와 사라진 1/64의 신화!',
    explanation:
      '여섯 조각의 분수를 모두 더하면 63/64이 되어 1에서 1/64만큼 모자라는데, 이집트인들은 이 부족한 1/64을 지혜의 신 토트가 보이지 않는 마법으로 채워 완전하게 만든다고 믿었습니다.',
  },
  {
    id: 'nl-041',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '고대 문명과 기수법의 역사',
    difficulty: '쉬움',
    question:
      '로마 숫자 표기법에서 I(1), V(5), X(10), L(50) 다음에 오는 로마 숫자로, 영어 Century(100년)의 어원이기도 한 "100"을 뜻하는 알파벳은 ㅁ이다.',
    options: ['C', 'D', 'M', 'K'],
    answer: 'C',
    acceptedAnswers: ['C', 'c'],
    funFactTitle: 'C는 라틴어 Centum(100), M은 라틴어 Mille(1,000)!',
    explanation:
      '로마 숫자에서 C는 100을 뜻하는 라틴어 켄툼(Centum)의 첫 글자이고, M은 1,000을 뜻하는 라틴어 밀레(Mille)의 첫 글자에서 유래했습니다. 500을 뜻하는 D는 옛날 1,000 기호(ⅭⅠⅮ)의 오른쪽 절반에서 나왔습니다.',
  },
  {
    id: 'nl-042',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '고대 문명과 기수법의 역사',
    difficulty: '보통',
    question:
      '로마 숫자에서 4를 "IIII" 대신 "IV"로, 9를 "VIIII" 대신 "IX"로 적는 원리는 무엇일까요?',
    options: [
      '큰 숫자 왼쪽에 작은 숫자를 쓰면 큰 수에서 작은 수를 빼서 계산하는 감산 표기법(Subtractive notation)',
      '작은 수와 큰 수를 서로 곱해서 계산하는 승산 표기법',
      '짝수 자리와 홀수 자리를 번갈아 바꾸는 암호 표기법',
      '5진법과 20진법을 혼합한 마야식 표기법',
    ],
    answer:
      '큰 숫자 왼쪽에 작은 숫자를 쓰면 큰 수에서 작은 수를 빼서 계산하는 감산 표기법(Subtractive notation)',
    funFactTitle: 'V(5) 왼쪽에 I(1)을 쓰면 5-1=4(IV), 오른쪽에 쓰면 5+1=6(VI)!',
    explanation:
      '같은 기호를 네 번 연속(IIII) 쓰면 읽기 불편하기 때문에, 큰 수 왼쪽에 작은 수를 배치해 뺄셈으로 읽는 감산 표기법(IV=4, IX=9, XL=40, XC=90, CD=400, CM=900)이 정착되었습니다.',
  },
  {
    id: 'nl-043',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '고대 문명과 기수법의 역사',
    difficulty: '보통',
    question:
      '서양의 많은 시계 문자판에서는 로마 숫자로 4시를 나타낼 때 표준 표기인 "IV" 대신 굳이 "IIII"로 표기하는 전통이 있습니다. 그 이유로 가장 널리 알려진 설명은?',
    options: [
      '반대편 8시 자리의 무거운 글자 "VIII"와 시각적·조형적 좌우 대칭 균형을 맞추고 고대 로마 최고신 유피테르(IVPPITER)의 약자를 피하기 위해',
      '시계공들이 로마 숫자 뺄셈 규칙을 전혀 몰랐기 때문에',
      '4시에는 시침과 분침이 겹쳐서 글자가 가려지기 때문에',
      'IV로 쓰면 6시(VI)와 구분이 전혀 되지 않기 때문에',
    ],
    answer:
      '반대편 8시 자리의 무거운 글자 "VIII"와 시각적·조형적 좌우 대칭 균형을 맞추고 고대 로마 최고신 유피테르(IVPPITER)의 약자를 피하기 위해',
    funFactTitle: '시계판 위의 숨은 미학, "Watchmaker\'s Four(IIII)"!',
    explanation:
      'IIII를 쓰면 시계판이 I만으로 이루어진 네 시간(I, II, III, IIII), V가 들어간 네 시간(V, VI, VII, VIII), X가 들어간 네 시간(IX, X, XI, XII)으로 정확히 4개씩 3등분 대칭을 이루어 조형미가 완벽해집니다.',
  },
  {
    id: 'nl-044',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '고대 문명과 기수법의 역사',
    difficulty: '쉬움',
    question:
      '연필이나 달걀 등을 12개 단위로 묶어 세는 12진법의 흔적인 단위를 "1다스(Dozen)"라고 한다면, 12다스(12 × 12 = 144개)를 묶어 부르는 단위는 "1ㅁㅁㅁ"라고 한다.',
    options: ['그로스', '파운드', '갤런', '쿼터'],
    answer: '그로스',
    acceptedAnswers: ['그로스', 'Gross', 'gross'],
    funFactTitle:
      '12개가 모이면 1다스(Dozen), 12다스(144개)가 모이면 1그로스(Gross)!',
    explanation:
      '상업 거래에서 12는 2, 3, 4, 6으로 나누어떨어져 포장·분배에 매우 유리했기 때문에 12개=1다스(Dozen), 144개(12²)=1그로스(Gross), 1,728개(12³)=1그레이트 그로스로 세는 12진법 전통이 이어졌습니다.',
  },
  {
    id: 'nl-045',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '고대 문명과 기수법의 역사',
    difficulty: '보통',
    question:
      '영어에서 11과 12는 왜 13(Thirteen)~19(Nineteen)처럼 "-teen"이 붙지 않고 "Eleven"과 "Twelve"라는 독자적인 이름을 가지고 있을까요?',
    options: [
      '고대 게르만어에서 10을 세고 난 뒤 "하나 남음(Ain-lif ➔ Eleven)", "둘 남음(Twa-lif ➔ Twelve)"이라는 뜻과 12진법 문화가 결합되었기 때문에',
      '로마 황제 11대와 12대의 이름을 따서 지었기 때문에',
      '중세 수도사들이 필사 과정에서 철자를 빠뜨렸기 때문에',
      '프랑스어에서 숫자 11과 12만 그대로 수입했기 때문에',
    ],
    answer:
      '고대 게르만어에서 10을 세고 난 뒤 "하나 남음(Ain-lif ➔ Eleven)", "둘 남음(Twa-lif ➔ Twelve)"이라는 뜻과 12진법 문화가 결합되었기 때문에',
    funFactTitle: 'Eleven은 "10을 접고 하나가 남았다(One left)"는 뜻!',
    explanation:
      '고대 게르만어에서 열 손가락을 다 꼽은 뒤 "하나가 남음(ain-lif)", "둘이 남음(twa-lif)"이라 부른 데서 Eleven과 Twelve가 탄생했으며, 일상 거래가 12(1다스) 단위로 이루어져 고유 단어로 굳어졌습니다.',
  },
  {
    id: 'nl-046',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '고대 문명과 기수법의 역사',
    difficulty: '보통',
    question:
      '프랑스어에서는 숫자 80을 말할 때 독창적인 고대 켈트족의 20진법 흔적이 남아 있습니다. 프랑스어 "Quatre-vingts(80)"를 직역하면 무슨 뜻일까요?',
    options: [
      '4개의 20 (4 × 20)',
      '8개의 10 (8 × 10)',
      '100에서 20을 뺀 수 (100 - 20)',
      '2개의 40 (2 × 40)',
    ],
    answer: '4개의 20 (4 × 20)',
    funFactTitle:
      '프랑스어에서 80은 "4곱하기 20", 90은 "4곱하기 20 더하기 10"!',
    explanation:
      '고대 골(Gaul) 지방의 켈트족이 손가락과 발가락을 합쳐 20단위로 세던 풍습이 프랑스어에 남아, 80을 "Quatre-vingts(4개의 20)", 90을 "Quatre-vingt-dix(4개의 20과 10)"라고 부릅니다.',
  },
  {
    id: 'nl-047',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '고대 문명과 기수법의 역사',
    difficulty: '보통',
    question:
      '17세기 독일의 수학자 고트프리트 빌헬름 라이프니츠는 오직 0과 1만으로 모든 수를 나타내는 ㅁㅁㅁ을 정립했으며, 중국 『주역(周易)』의 64괘 음(--)과 양(―)에서 자신의 수 체계와 같은 원리를 발견하고 감탄했다.',
    options: ['이진법', '팔진법', '십진법', '육십진법'],
    answer: '이진법',
    acceptedAnswers: ['이진법', '2진법', 'Binary'],
    funFactTitle:
      '현대 컴퓨터의 0과 1 이진법과 동양 『주역』 64괘의 경이로운 만남!',
    explanation:
      '라이프니츠는 1을 신(존재), 0을 무(비존재)로 보아 0과 1의 이진법을 창안했는데, 중국 선교사 부베가 보내준 『주역』 64괘 그림의 끊어진 효(-- = 0)와 이어진 효(― = 1)가 0부터 63까지의 이진수와 정확히 일치함을 보고 경탄했습니다.',
  },
  {
    id: 'nl-048',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '고대 문명과 기수법의 역사',
    difficulty: '보통',
    question:
      '한자 문화권에서 계약서, 수표, 어음 등의 금액을 적을 때 간단한 "一, 二, 三, 十" 대신 획수가 복잡한 "壹(일), 貳(이), 參(삼), 拾(십)"이라는 갖은자(대자, 大字)를 쓰는 이유는?',
    options: [
      '획을 한두 개 덧붙여 一(1)을 二(2)·三(3)이나 十(10)으로 고치는 장부 금액 위조·변조를 원천 차단하기 위해',
      '황제에게 바치는 문서에 품격을 높이기 위해',
      '붓글씨 연습을 동시에 하기 위해',
      '인쇄 활자의 크기를 똑같이 맞추기 위해',
    ],
    answer:
      '획을 한두 개 덧붙여 一(1)을 二(2)·三(3)이나 十(10)으로 고치는 장부 금액 위조·변조를 원천 차단하기 위해',
    funFactTitle:
      '일(一)에 세로획 하나만 그으면 열(十) 배로 둔갑하는 위조를 막아라!',
    explanation:
      '일반 한자 숫자인 一, 二, 三은 획 하나만 그어도 十(10), 千(1000) 등으로 쉽게 위조될 수 있어, 중국 당나라 측천무후와 명나라 주원장 시대에 공문서와 금전 장부에는 반드시 복잡한 갖은자(壹·貳·參·肆·伍·陸·柒·捌·玖·拾)를 쓰도록 법제화했습니다.',
  },
  {
    id: 'nl-049',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '고대 문명과 기수법의 역사',
    difficulty: '보통',
    question:
      '고대 잉카 제국은 문자가 없었음에도 광대한 제국의 인구, 세금, 곡물 재고를 10진법 위치 기수법으로 완벽하게 기록했습니다. 그들이 사용한 독특한 기록 도구는 무엇이었을까요?',
    options: [
      '여러 색깔의 실에 매듭의 종류와 위치로 숫자의 자릿수를 나타낸 "키푸(Quipu, 결승문자)"',
      '금판 위에 옥돌을 박아 넣은 계산판',
      '선인장 가시를 꽂아 만든 주판',
      '라마 뼈에 홈을 파서 기록한 막대',
    ],
    answer:
      '여러 색깔의 실에 매듭의 종류와 위치로 숫자의 자릿수를 나타낸 "키푸(Quipu, 결승문자)"',
    funFactTitle:
      '실과 매듭만으로 10진법 데이터베이스를 구축한 잉카의 키푸(Quipu)!',
    explanation:
      '잉카의 키푸는 줄의 위쪽부터 천의 자리, 백의 자리, 십의 자리, 일의 자리로 매듭을 묶었으며, 매듭이 아예 없는 빈 공간으로 숫자 "0"을 표현한 정교한 10진 위치 기수법 도구였습니다.',
  },
  {
    id: 'nl-050',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '고대 문명과 기수법의 역사',
    difficulty: '보통',
    question:
      '전통 동양 수학(산학)에서 주판이 널리 보급되기 전까지 대나무나 상아로 만든 가느다란 막대기를 가로와 세로로 번갈아 놓아 10진 위치 기수법과 연립방정식, 음수까지 계산했던 도구는 ㅁㅁ이다.',
    options: ['산목', '죽간', '목간', '패철'],
    answer: '산목',
    acceptedAnswers: ['산목', '산가지', '산대'],
    funFactTitle:
      '빨간 막대는 양수(+), 검은 막대는 음수(-)! 동양의 슈퍼컴퓨터 산가지!',
    explanation:
      '동양의 산목(산가지) 계산법은 일의 자리는 세로, 십의 자리는 가로, 백의 자리는 세로로 놓아 자릿수가 헷갈리지 않게 했고, 서양보다 천 년 이상 앞서 빨간 산가지(양수)와 검은 산가지(음수)로 행렬과 고차방정식을 풀었습니다.',
  },
  {
    id: 'nl-051',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '고대 문명과 기수법의 역사',
    difficulty: '쉬움',
    question:
      '오늘날 전 세계가 공통으로 쓰는 숫자 "0, 1, 2, 3, 4, 5, 6, 7, 8, 9"를 역사적 기원과 전파 경로를 모두 존중하여 부르는 가장 정확한 명칭은?',
    options: [
      '인도-아라비아 숫자(Hindu-Arabic numerals)',
      '로마-그리스 숫자',
      '바빌로니아-페르시아 숫자',
      '이집트-페니키아 숫자',
    ],
    answer: '인도-아라비아 숫자(Hindu-Arabic numerals)',
    funFactTitle:
      '인도에서 태어나 아랍을 거쳐 유럽과 세계로 퍼진 인류 최고의 발명품!',
    explanation:
      '이 숫자 체계와 0을 처음 발명한 곳은 고대 인도이고, 이를 받아들여 발전시킨 뒤 유럽에 전해 준 사람들이 아랍 학자들이었기 때문에 학술적으로는 "인도-아라비아 숫자"라고 부릅니다.',
  },
  {
    id: 'nl-052',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '고대 문명과 기수법의 역사',
    difficulty: '보통',
    question:
      '영어에서 계산을 뜻하는 "Calculate"와 미적분학을 뜻하는 "Calculus"는 모두 고대 로마인들이 주판(Abacus) 홈에 올려놓고 셈을 할 때 쓰던 라틴어 단어에서 유래했는데, 이 단어의 원래 뜻은 "작은 ㅁㅁㅁ"이다.',
    options: ['조약돌', '나뭇잎', '조개', '깃털'],
    answer: '조약돌',
    acceptedAnswers: ['조약돌', '돌', '돌멩이', '자갈'],
    funFactTitle: '조약돌(Calculus)을 굴리던 셈법이 미적분학(Calculus)이 되다!',
    explanation:
      '라틴어 칼쿨루스(Calculus)는 본래 석회암 조각이나 작은 조약돌을 뜻했습니다. 로마인들이 셈판 위에 조약돌을 놓아 계산하던 데서 유래해 오늘날 계산(Calculate)과 미적분학(Calculus), 심지어 의학의 결석(몸속 돌)까지 같은 단어를 씁니다.',
  },
  {
    id: 'nl-053',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '고대 문명과 기수법의 역사',
    difficulty: '쉬움',
    question:
      '영어에서 숫자 한 자릿수(0~9)나 디지털(Digital)의 어원이 된 단어 "Digit"의 원래 라틴어(Digitus) 뜻은 무엇일까요?',
    options: ['손가락(또는 발가락)', '주사위', '눈동자', '모래알'],
    answer: '손가락(또는 발가락)',
    funFactTitle:
      '열 손가락(Digit)으로 숫자를 세던 인류가 디지털(Digital) 문명을 열다!',
    explanation:
      '라틴어 디기투스(Digitus)는 손가락을 뜻합니다. 인류가 열 손가락을 꼽으며 0~9의 숫자를 세었기 때문에 숫자 한 자리를 Digit이라 부르게 되었고, 숫자로 정보를 처리하는 기술이 Digital이 되었습니다.',
  },
  {
    id: 'nl-054',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '고대 문명과 기수법의 역사',
    difficulty: '보통',
    question:
      '인류가 발견한 가장 오래된 수학 유물 중 하나로, 약 2만 년 전 아프리카 콩고의 나일강 발원지 근처에서 발견되었으며 소수(11, 13, 17, 19)와 셈 눈금이 새겨진 비비 원숭이 종아리뼈 유물의 이름은?',
    options: [
      '이샹고 뼈(Ishango bone)',
      '레봄보 뼈(Lebombo bone)',
      '로제타석(Rosetta Stone)',
      '함무라비 법전',
    ],
    answer: '이샹고 뼈(Ishango bone)',
    funFactTitle:
      '2만 년 전 구석기 인류가 동물 뼈에 새긴 소수(11, 13, 17, 19)!',
    explanation:
      '벨기에 자연사 박물관에 보관된 이샹고 뼈(기원전 약 20,000년)에는 세 줄의 눈금이 새겨져 있는데, 한 줄에는 10과 20 사이의 소수인 11, 13, 17, 19개의 눈금이 순서대로 새겨져 있어 인류 최초의 수학 기록으로 꼽힙니다.',
  },
  {
    id: 'nl-055',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '고대 문명과 기수법의 역사',
    difficulty: '보통',
    question:
      '컴퓨터 공학에서 2진수 4자리(1바이트의 절반)를 한 글자로 압축해 읽기 쉽게 표현하기 위해 숫자 0~9와 알파벳 A~F를 함께 사용하는 기수법은 ㅁㅁ진법이다.',
    options: ['16', '8', '12', '32'],
    answer: '16',
    acceptedAnswers: ['16', '십육', '16진법', '십육진법'],
    funFactTitle: '웹 디자인 색상 코드 #FF5733에 쓰이는 16진법의 마법!',
    explanation:
      '16진법에서는 10부터 15까지를 알파벳 A, B, C, D, E, F로 표기합니다. 2⁴ = 16이므로 길고 복잡한 2진수 8자리(1바이트, 0~255)를 00부터 FF까지 딱 두 글자로 깔끔하게 나타낼 수 있습니다.',
  },
  {
    id: 'nl-056',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '고대 문명과 기수법의 역사',
    difficulty: '보통',
    question:
      '숫자 5를 셀 때 한국·중국·일본에서는 한자 "바를 정(正)" 자를 한 획씩 그어 5단위로 묶어 셉니다. 반면 영미권과 유럽에서 5를 셀 때 주로 사용하는 표기법(Tally marks)은?',
    options: [
      '세로줄 4개를 긋고 다섯 번째에 대각선(빗금)을 가로질러 묶는 방식',
      '동그라미 안에 점을 4개 찍는 방식',
      '삼각형을 그리고 꼭짓점에 점을 두 개 찍는 방식',
      '로마 숫자 V를 거꾸로 그리는 방식',
    ],
    answer: '세로줄 4개를 긋고 다섯 번째에 대각선(빗금)을 가로질러 묶는 방식',
    funFactTitle: '동양의 "바를 정(正)" 자 vs 서양의 "울타리 대각선 묶기"!',
    explanation:
      '투표 개표나 점수 계산처럼 하나씩 늘어나는 수를 셀 때 동양은 5획짜리 한자 正을 쓰고, 서양은 네 개의 세로선 위에 다섯 번째 선을 사선으로 그어 한 묶음(5)으로 닫는 탈리 마크(Tally marks)를 사용합니다.',
  },
  {
    id: 'nl-057',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '고대 문명과 기수법의 역사',
    difficulty: '매니아',
    question:
      '1585년 유럽 최초로 소수점(Decimal fractions, 0.1, 0.01 등) 표기 체계를 체계적으로 제안한 저서 『소수에 관하여(De Thiende)』를 펴내 미터법과 십진 화폐 도입의 길을 연 플랑드르(벨기에) 수학자는?',
    options: ['시몬 스테빈', '존 네이피어', '프랑수아 비에트', '블레즈 파스칼'],
    answer: '시몬 스테빈',
    funFactTitle: '복잡한 분수를 0.1, 0.01 십진 소수로 통일한 시몬 스테빈!',
    explanation:
      '시몬 스테빈 이전까지 유럽은 분수를 통분하느라 엄청난 시간을 쏟았으나, 스테빈이 자연수의 10진 위치 기수법을 1보다 작은 소수 영역까지 확장하면서 과학 계산의 속도가 비약적으로 빨라졌습니다.',
  },
  {
    id: 'nl-058',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '고대 문명과 기수법의 역사',
    difficulty: '보통',
    question:
      '고대 그리스와 히브리 문자 체계에서는 별도의 숫자 기호를 만들지 않고 알파벳 글자마다 숫자 값(α=1, β=2, γ=3 ...)을 부여해 썼는데, 이처럼 이름이나 단어의 글자 숫자 값을 더해 숨은 의미를 해석하는 수비학 전통을 ㅁㅁㅁㅁㅁ라고 한다.',
    options: ['게마트리아', '아바쿠스', '알마게스트', '오르가논'],
    answer: '게마트리아',
    acceptedAnswers: ['게마트리아', 'Gematria'],
    funFactTitle:
      '알파벳이 곧 숫자였던 고대 세계의 문자 숫자 암호, 게마트리아!',
    explanation:
      '고대 그리스(이소프세피)와 히브리(게마트리아)에서는 모든 글자가 동시에 숫자였기 때문에, 특정 단어나 인물의 이름을 숫자로 합산해 두 단어의 연관성을 찾는 문화가 매우 발달했습니다.',
  },
  {
    id: 'nl-059',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '고대 문명과 기수법의 역사',
    difficulty: '쉬움',
    question:
      '똑같은 숫자 "3"이라도 "300"에 쓰이면 300을, "30"에 쓰이면 30을, "3"에 쓰이면 3을 뜻하는 것처럼 숫자가 놓인 자리에 따라 값이 달라지는 기수법 원리를 무엇이라 할까요?',
    options: [
      '위치 기수법(Positional notation)',
      '명수법(Numeration)',
      '가법 기수법(Additive notation)',
      '로그 표기법(Logarithmic notation)',
    ],
    answer: '위치 기수법(Positional notation)',
    funFactTitle:
      '단 10개의 기호(0~9)로 우주의 모든 수를 적는 위치 기수법의 기적!',
    explanation:
      '로마 숫자처럼 백(C), 천(M), 만마다 새로운 기호를 계속 만들어야 하는 명수법과 달리, 위치 기수법은 숫자 0으로 빈자리를 채우고 자릿값만 부여해 단 10개의 기호로 무한히 큰 수까지 표현합니다.',
  },
  {
    id: 'nl-060',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '고대 문명과 기수법의 역사',
    difficulty: '쉬움',
    question:
      '등식(방정식)에서 양변의 값이 서로 같음을 나타내는 기호 "ㅁ"는 1557년 웨일스의 수학자 로버트 레코드가 "길이가 똑같은 두 평행선보다 더 같은 것은 없다"며 처음 발명했다.',
    options: ['=', '+', '×', '÷'],
    answer: '=',
    acceptedAnswers: ['=', '등호'],
    funFactTitle:
      '"세상에서 평행한 두 선분보다 더 똑같은 것은 없다!" 등호(=)의 탄생!',
    explanation:
      '1557년 전까지 수학자들은 "같다"는 말을 매번 라틴어 "aequales"로 길게 풀어 썼는데, 로버트 레코드가 『지혜의 숫돌』에서 반복해서 글자를 쓰는 수고를 덜기 위해 길이가 같은 두 평행선(=)을 처음 도입했습니다.',
  },
  {
    id: 'nl-061',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '고대 문명과 기수법의 역사',
    difficulty: '보통',
    question:
      '우리가 매일 쓰는 덧셈 기호(+)와 뺄셈 기호(-)는 15세기 독일의 상업 창고에서 어떤 실용적인 표시로 처음 쓰이기 시작했을까요?',
    options: [
      '와인이나 화물 상자의 기준 무게보다 "초과(과잉, +)"되었거나 "부족(모자람, -)"한 것을 표시하던 창고 기호',
      '군대에서 병사의 진격(+)과 후퇴(-)를 지시하던 깃발 모양',
      '음악 악보에서 소리를 높이고(+) 낮추던(-) 기호',
      '천문학에서 별이 뜨고(+) 지는(-) 것을 기록하던 기호',
    ],
    answer:
      '와인이나 화물 상자의 기준 무게보다 "초과(과잉, +)"되었거나 "부족(모자람, -)"한 것을 표시하던 창고 기호',
    funFactTitle: '상인들의 화물 상자 무게 체크 표시에서 탄생한 +와 -!',
    explanation:
      '1489년 독일 수학자 요하네스 비트만이 상업 산술 책에서 상인들이 화물 무게의 과부족을 표시하던 +와 - 기호를 인쇄물에 처음 소개했고, 이후 라틴어 "그리고(et)"의 흘림체와 결합해 덧셈·뺄셈 기호로 자리 잡았습니다.',
  },
  {
    id: 'nl-062',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '고대 문명과 기수법의 역사',
    difficulty: '보통',
    question:
      '한국어에서 숫자를 읽을 때 "일, 이, 삼, 사..."(한자어 수사)와 "하나, 둘, 셋, 넷..."(고유어 수사) 두 체계가 공존합니다. 시계로 시각을 말할 때 "2시 30분"은 이 두 체계를 어떻게 조합해서 읽을까요?',
    options: [
      '"시(時)"는 고유어 수사로("두" 시), "분(分)"과 "초(秒)"는 한자어 수사로("삼십" 분) 읽는다',
      '시와 분 모두 고유어 수사로("두 시 서른 분") 읽는다',
      '시와 분 모두 한자어 수사로("이 시 삼십 분") 읽는다',
      '"시"는 한자어 수사로("이" 시), "분"은 고유어 수사로("서른" 분) 읽는다',
    ],
    answer:
      '"시(時)"는 고유어 수사로("두" 시), "분(分)"과 "초(秒)"는 한자어 수사로("삼십" 분) 읽는다',
    funFactTitle:
      '한국인만 자연스럽게 구분하는 "두 시(고유어) 삼십 분(한자어)"의 비밀!',
    explanation:
      '한국어를 배우는 외국인들이 가장 신기해하는 규칙 중 하나로, 1~12까지의 작은 숫자인 "시(時)"는 고유어(한 시~열두 시)로 읽고, 60까지 커지는 "분(分)"과 "초(秒)"는 한자어(일 분~오십구 분)로 나누어 읽습니다.',
  },
  {
    id: 'nl-063',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '고대 문명과 기수법의 역사',
    difficulty: '보통',
    question:
      '고유어 수사에서 10은 "열", 20은 "스물", 30은 "서른", 40은 "마흔", 50은 "쉰", 60은 "예순", 70은 "일흔", 80은 "여든", 90은 "아흔"이라고 한다. 그렇다면 100을 뜻하는 순우리말 고유어 수사는 ㅁ이다.',
    options: ['온', '즈믄', '골', '잘'],
    answer: '온',
    acceptedAnswers: ['온'],
    funFactTitle:
      '100은 "온", 1,000은 "즈믄", 10,000은 "골"! 아름다운 순우리말 숫자!',
    explanation:
      '"온 세상", "온 국민"이라고 할 때의 "온"이 본래 숫자 100(전부, 완전함)을 뜻하는 순우리말 수사였으며, 1,000을 뜻하는 옛말은 "즈믄"(예: 즈믄 해)이었습니다.',
  },
  {
    id: 'nl-064',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '고대 문명과 기수법의 역사',
    difficulty: '보통',
    question:
      '큰 숫자를 적을 때 서양(영어권)에서는 세 자리마다 쉼표(1,000 / 1,000,000)를 찍지만, 한국·중국·일본의 전통 숫자 단위는 몇 자리마다 새로운 단위 이름(만·억·조·경)이 바뀔까요?',
    options: [
      '네 자리(10,000 = 10⁴)마다 새로운 단위로 바뀐다',
      '세 자리(1,000 = 10³)마다 새로운 단위로 바뀐다',
      '다섯 자리(100,000 = 10⁵)마다 새로운 단위로 바뀐다',
      '여섯 자리(1,000,000 = 10⁶)마다 새로운 단위로 바뀐다',
    ],
    answer: '네 자리(10,000 = 10⁴)마다 새로운 단위로 바뀐다',
    funFactTitle:
      '서양의 3자리 끊어 읽기(Thousand·Million) vs 동양의 4자리 끊어 읽기(만·억·조)!',
    explanation:
      '서양은 천(10³, Thousand), 백만(10⁶, Million), 십억(10⁹, Billion)처럼 세 자리(10³)마다 단위가 바뀌지만, 동양은 만(10⁴), 억(10⁸), 조(10¹²), 경(10¹⁶)처럼 네 자리(만 배, 10⁴)마다 단위가 올라갑니다.',
  },
  {
    id: 'nl-065',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '고대 문명과 기수법의 역사',
    difficulty: '보통',
    question:
      '무한대를 나타내는 옆으로 누운 8자 모양의 수학 기호 "∞(렘니스케이트)"는 1655년 영국의 수학자 존 ㅁㅁㅁ가 저서 『원뿔곡선에 관하여』에서 처음 도입했다.',
    options: ['월리스', '벤', '네이피어', '부울'],
    answer: '월리스',
    acceptedAnswers: ['월리스', '존 월리스', 'Wallis'],
    funFactTitle: '로마 숫자 1,000(CIƆ, ↀ)에서 유래한 무한대 기호 ∞!',
    explanation:
      '영국 수학자 존 월리스는 끝없이 이어지는 닫힌 곡선이자 고대 로마에서 1,000 또는 "아주 많은 수"를 뜻하던 옛 로마 숫자 기호(ↀ, CIƆ)에서 착안해 오늘날의 무한대 기호(∞)를 만들었습니다.',
  },
  {
    id: 'nl-066',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '고대 문명과 기수법의 역사',
    difficulty: '매니아',
    question:
      '고대 마야 문명의 20진법에는 딱 한 자릿수에서만 규칙을 깨는 예외가 있었습니다. 첫째 자리는 1, 둘째 자리는 20(20¹)인데, 셋째 자리는 400(20²)이 아니라 "360(20 × 18)"으로 계산한 이유는 무엇이었을까요?',
    options: [
      '1년(태양력 약 365일)의 날짜 계산과 마야 달력(1툰 = 360일) 주기에 정확히 맞추기 위해서',
      '마야인들이 19와 20을 불운한 숫자로 여겨 피했기 때문에',
      '옥수수 한 자루에 들어가는 알갱이 수가 360개였기 때문에',
      '피라미드 계단 수가 360개로 정해져 있었기 때문에',
    ],
    answer:
      '1년(태양력 약 365일)의 날짜 계산과 마야 달력(1툰 = 360일) 주기에 정확히 맞추기 위해서',
    funFactTitle:
      '천문학과 달력을 위해 20진법의 세 번째 자리를 360으로 맞춘 마야의 천재성!',
    explanation:
      '마야의 장기력(Long Count) 달력에서는 하루(1킨) 20개가 모이면 한 달(1위날=20일)이 되고, 이 한 달이 20번이 아니라 18번 모여야 1년(1툰=360일)이 되도록 설계해 천문 주기와 기수법을 하나로 융합했습니다.',
  },
  {
    id: 'nl-067',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '고대 문명과 기수법의 역사',
    difficulty: '보통',
    question:
      '주판(Abacus)에서 가로막대(보) 위쪽에 있는 구슬 1개(윗알)는 숫자 ㅁ를 나타내고, 아래쪽에 있는 구슬 1개(아랫알)는 숫자 1을 나타낸다.',
    options: ['5', '10', '2', '4'],
    answer: '5',
    acceptedAnswers: ['5', '오'],
    funFactTitle: '5진법과 10진법이 결합된 하이브리드 계산기, 주판(5-10진법)!',
    explanation:
      '주판은 아랫알로 1~4를 세고 5가 되면 윗알 1개로 바꾸며, 다시 10이 되면 왼쪽 자리로 올리는 "5-10진법(Bi-quinary)" 원리를 사용하여 손가락 움직임을 최소화하고 암산(주산) 속도를 극대화했습니다.',
  },
  {
    id: 'nl-068',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '고대 문명과 기수법의 역사',
    difficulty: '보통',
    question:
      '1614년 스코틀랜드의 수학자 존 네이피어가 천문학자들의 엄청난 큰 수 곱셈·나눗셈을 간단한 덧셈·뺄셈으로 바꿔주기 위해 20년간 연구 끝에 발명해 "천문학자의 수명을 두 배로 늘렸다"는 찬사를 받은 수학 도구는?',
    options: ['로그(Logarithm)', '행렬(Matrix)', '집합(Set)', '벡터(Vector)'],
    answer: '로그(Logarithm)',
    funFactTitle:
      'log(A × B) = log A + log B! 곱셈을 덧셈으로 바꾼 마법, 로그!',
    explanation:
      '천문학자 라플라스는 "네이피어의 로그 발명은 몇 달 걸릴 천문 계산을 며칠로 줄여 천문학자의 수명을 두 배로 연장했다"고 극찬했으며, 케플러가 행성 운동 법칙을 완성하는 데도 결정적 기여를 했습니다.',
  },
  {
    id: 'nl-069',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '고대 문명과 기수법의 역사',
    difficulty: '보통',
    question:
      '고대 바빌로니아의 수학 점토판 "플림프턴 322(Plimpton 322, 기원전 약 1800년)"에 쐐기문자로 빼곡히 기록되어 있어, 피타고라스보다 무려 1,000년 이상 앞서 바빌로니아인들이 이 원리를 알고 있었음을 증명한 수의 쌍들은?',
    options: [
      'a² + b² = c²을 만족하는 직각삼각형의 세 변 자연수 쌍(피타고라스 세 쌍)',
      '1부터 1,000까지의 모든 소수 목록',
      '원주율 파이(π)의 소수점 아래 100자리',
      '피보나치 수열의 첫 50개 항',
    ],
    answer:
      'a² + b² = c²을 만족하는 직각삼각형의 세 변 자연수 쌍(피타고라스 세 쌍)',
    funFactTitle:
      '피타고라스가 태어나기 1,200년 전에 이미 (119, 120, 169) 직각삼각형을 계산한 점토판!',
    explanation:
      '미국 컬럼비아 대학교가 소장한 플림프턴 322 점토판에는 (3, 4, 5)뿐만 아니라 (12709)² + (13500)² = (18541)² 같은 거대한 피타고라스 세 쌍 15줄이 60진법 쐐기문자로 정확히 적혀 있습니다.',
  },
  {
    id: 'nl-070',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '고대 문명과 기수법의 역사',
    difficulty: '보통',
    question:
      '나눗셈 기호 "÷(오벨루스, Obelus)"는 1659년 스위스 수학자 요한 란이 처음 나눗셈 기호로 사용했는데, 가로선 위아래의 두 점은 무엇의 자리를 직관적으로 나타낸 것일까요? 바로 ㅁㅁ의 분자와 분모 자리이다.',
    options: ['분수', '소수', '지수', '로그'],
    answer: '분수',
    acceptedAnswers: ['분수'],
    funFactTitle: '나눗셈 기호 ÷ 는 분수(●/●)의 숫자를 점으로 바꾼 모양!',
    explanation:
      '나눗셈 기호 ÷ 의 가로선은 분수의 가운데 선이고, 위아래의 점 두 개는 각각 분자와 분모에 들어갈 숫자의 빈자리를 형상화한 것입니다.',
  },
  {
    id: 'nl-071',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '신비한 수의 세계',
    difficulty: '쉬움',
    question:
      '자기 자신을 제외한 양의 약수들을 모두 더했을 때 다시 자기 자신이 되는 자연수를 "완전수(Perfect Number)"라고 한다. 가장 작은 첫 번째 완전수는 1 + 2 + 3 =  ㅁ이다.',
    options: ['6', '4', '8', '12'],
    answer: '6',
    acceptedAnswers: ['6', '육'],
    funFactTitle: '신도 6일 만에 세상을 창조했다! 가장 작은 완전수 6!',
    explanation:
      '6의 진약수(자신을 제외한 약수)는 1, 2, 3인데 1 + 2 + 3 = 6이고 1 × 2 × 3 = 6까지 성립합니다. 고대 그리스와 중세 학자들은 6의 완전성 때문에 신이 6일 동안 천지를 창조했다고 해석했습니다.',
  },
  {
    id: 'nl-072',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '신비한 수의 세계',
    difficulty: '보통',
    question:
      '첫 번째 완전수 6(1+2+3)의 다음으로 작은 두 번째 완전수는 로또 번호 범위(1~45) 안에도 있는 두 자리 자연수 ㅁㅁ이다.',
    options: ['28', '18', '24', '36'],
    answer: '28',
    acceptedAnswers: ['28', '이십팔'],
    funFactTitle: '달의 공전 주기와도 닮은 두 번째 완전수 28!',
    explanation:
      '28의 진약수인 1, 2, 4, 7, 14를 모두 더하면 정확히 28이 됩니다. 완전수는 매우 희귀해서 1부터 10,000 사이에 오직 6, 28, 496, 8128 단 네 개만 존재합니다.',
  },
  {
    id: 'nl-073',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '신비한 수의 세계',
    difficulty: '매니아',
    question:
      '현재까지 인류가 발견한 모든 짝수 완전수(6, 28, 496, 8128 ...)가 공통으로 가지고 있는 신비로운 수학적 특징이 아닌 것은?',
    options: [
      '모든 짝수 완전수는 3으로 나누어떨어진다',
      '일의 자리 숫자가 항상 6 아니면 8로 끝난다',
      '1부터 연속된 자연수를 차례로 더한 삼각수(1+2+…+n)이다',
      '2진법으로 나타내면 앞부분은 모두 1이고 뒷부분은 모두 0인 규칙적인 형태(예: 6=110₂, 28=11100₂)이다',
    ],
    answer: '모든 짝수 완전수는 3으로 나누어떨어진다',
    funFactTitle: '완전수 28, 496, 8128은 모두 삼각수이면서 6 또는 8로 끝난다!',
    explanation:
      '첫 번째 완전수 6만 3의 배수일 뿐, 28 이후의 모든 짝수 완전수는 3으로 나누어떨어지지 않으며(9로 나눈 나머지가 항상 1), 모두 연속된 자연수의 합(삼각수)이라는 놀라운 규칙을 갖고 있습니다.',
  },
  {
    id: 'nl-074',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '신비한 수의 세계',
    difficulty: '보통',
    question:
      '피타고라스 학파가 "우정의 상징"으로 여긴 두 수의 쌍으로, 220의 진약수 합이 284가 되고 284의 진약수 합이 다시 220이 되는 것처럼 서로가 서로의 진약수 합이 되는 두 수를 무엇이라 부를까요?',
    options: [
      '친화수(우애수, Amicable numbers)',
      '부부수(혼약수, Betrothed numbers)',
      '쌍둥이 소수(Twin primes)',
      '초완전수(Superperfect numbers)',
    ],
    answer: '친화수(우애수, Amicable numbers)',
    funFactTitle:
      '"친구란 무엇인가? 220과 284처럼 또 하나의 나다!" — 피타고라스',
    explanation:
      '220의 진약수(1+2+4+5+10+11+20+22+44+55+110)를 모두 더하면 284가 되고, 284의 진약수(1+2+4+71+142)를 모두 더하면 220이 됩니다. 소설 『박사가 사랑한 수식』에서도 주인공들을 이어주는 상징으로 등장합니다.',
  },
  {
    id: 'nl-075',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '신비한 수의 세계',
    difficulty: '매니아',
    question:
      '친화수가 모든 진약수의 합으로 이어진 관계라면, 1과 자기 자신을 제외한 약수들의 합이 서로 상대방 수가 되는 쌍(가장 작은 쌍은 48과 75)을 무엇이라 부를까요?',
    options: [
      '부부수(혼약수·약혼수, Betrothed numbers)',
      '사촌 소수(Cousin primes)',
      '행복수(Happy numbers)',
      '초월수(Transcendental numbers)',
    ],
    answer: '부부수(혼약수·약혼수, Betrothed numbers)',
    funFactTitle:
      '짝수(48)와 홀수(75)가 1을 빼고 만나 맺어지는 부부수(혼약수)!',
    explanation:
      '48의 약수 중 1과 48을 뺀 합(2+3+4+6+8+12+16+24)은 75이고, 75의 약수 중 1과 75를 뺀 합(3+5+15+25)은 48입니다. 알려진 모든 부부수 쌍은 하나가 짝수, 하나가 홀수(음양·남녀)여서 "부부수" 또는 "약혼수"라 불립니다.',
  },
  {
    id: 'nl-076',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '신비한 수의 세계',
    difficulty: '보통',
    question:
      '1949년 인도 수학자 D. R. 카프레카가 발견한 신비의 상수로, 네 자리 숫자가 모두 같지 않은 임의의 네 자리 수를 골라 "가장 큰 배열 - 가장 작은 배열"을 반복하면 최대 7번 만에 반드시 도달해 빠져나올 수 없는 숫자 블랙홀은 ㅁㅁㅁㅁ이다.',
    options: ['6174', '1729', '4950', '8128'],
    answer: '6174',
    acceptedAnswers: ['6174'],
    funFactTitle:
      '어떤 네 자리 숫자도 최대 7번이면 빨려 들어가는 블랙홀, 6174!',
    explanation:
      '예를 들어 2024로 시작해도 4220 - 0224 = 3996 → 9963 - 3699 = 6264 → 6642 - 2466 = 4176 → 7641 - 1467 = 6174가 되며, 6174 자체도 7641 - 1467 = 6174로 영원히 자기 자신을 반복합니다.',
  },
  {
    id: 'nl-077',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '신비한 수의 세계',
    difficulty: '매니아',
    question:
      '네 자리 수의 카프레카 상수가 6174라면, 세 자리 숫자가 모두 같지 않은 임의의 세 자리 수에서 "가장 큰 배열 - 가장 작은 배열"을 반복할 때 반드시 수렴하는 세 자리 카프레카 상수는 ㅁㅁㅁ이다.',
    options: ['495', '396', '594', '693'],
    answer: '495',
    acceptedAnswers: ['495'],
    funFactTitle: '세 자리 숫자들의 종착역 495 (954 - 459 = 495)!',
    explanation:
      '세 자리 수에서는 어떤 수를 골라도 최대 6번 이내에 495에 도달하며, 495를 큰 순서로 배열한 954에서 작은 순서로 배열한 459를 빼면 다시 495가 되어 멈추게 됩니다.',
  },
  {
    id: 'nl-078',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '신비한 수의 세계',
    difficulty: '보통',
    question:
      '역시 인도 수학자 카프레카가 이름 붙인 수로, 18(1+8=9, 18 ÷ 9 = 2)이나 21(2+1=3, 21 ÷ 3 = 7)처럼 "각 자릿수의 합으로 자기 자신이 나누어떨어지는 자연수"를 산스크리트어로 "큰 기쁨"이라는 뜻에서 무엇이라 부를까요?',
    options: [
      '하샤드 수(Harshad number)',
      '카탈란 수(Catalan number)',
      '페르마 수(Fermat number)',
      '스미스 수(Smith number)',
    ],
    answer: '하샤드 수(Harshad number)',
    funFactTitle: '산스크리트어로 "기쁨을 주는 수", 하샤드 수(Harshad Number)!',
    explanation:
      '하샤드(Harshad)는 산스크리트어 harṣa(기쁨) + da(주다)에서 유래했습니다. 10, 12, 18, 20, 21, 24, 27, 30, 36, 40, 42, 45 등 자릿수 합으로 깔끔하게 나누어떨어지는 기분 좋은 수들입니다.',
  },
  {
    id: 'nl-079',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '신비한 수의 세계',
    difficulty: '쉬움',
    question:
      '11, 22, 33, 44, 121, 1331처럼 앞에서부터 읽으나 뒤에서부터 거꾸로 읽으나 똑같은 수를 "ㅁㅁ수"라고 한다.',
    options: ['대칭', '순환', '반사', '초월'],
    answer: '대칭',
    acceptedAnswers: ['대칭', '대칭수', '회문', '회문수'],
    funFactTitle: '"기러기·토마토·스위스"의 숫자 버전, 대칭수(회문수)!',
    explanation:
      '1부터 45까지의 로또 번호 중에서는 한 자리 수(1~9)와 두 자리가 같은 11, 22, 33, 44가 대칭수입니다. 11² = 121, 11³ = 1331, 11⁴ = 14641처럼 11의 거듭제곱도 아름다운 대칭수를 만듭니다.',
  },
  {
    id: 'nl-080',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '신비한 수의 세계',
    difficulty: '보통',
    question:
      '세 자리 자연수 중 각 자릿수의 세제곱을 더하면 자기 자신이 되는(1³ + 5³ + 3³ = 1 + 125 + 27) 대표적인 자아도취수(나르시시즘 수·암스트롱 수)이자, 신약성경 요한복음에서 베드로가 잡은 물고기 수로도 유명한 수는 ㅁㅁㅁ이다.',
    options: ['153', '144', '256', '365'],
    answer: '153',
    acceptedAnswers: ['153'],
    funFactTitle: '1³ + 5³ + 3³ = 153, 그리고 1+2+3+…+17 = 153!',
    explanation:
      '153은 세 자리 수이므로 각 자릿수를 3제곱해 더하면 1+125+27=153으로 자기 자신과 사랑에 빠진 "자아도취수(Narcissistic number)"일 뿐 아니라, 1부터 17까지 더한 삼각수이자 1!+2!+3!+4!+5! = 153이기도 한 보석 같은 수입니다.',
  },
  {
    id: 'nl-081',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '신비한 수의 세계',
    difficulty: '보통',
    question:
      '17세기 프랑스 수도사 마랭 메르센이 연구한 소수로, 소수 p에 대하여 "2ᵖ - 1" 형태로 나타내어지는 소수(예: 3, 7, 31, 127 ...)를 무엇이라 부를까요?',
    options: [
      '메르센 소수(Mersenne prime)',
      '페르마 소수(Fermat prime)',
      '오일러 소수(Euler prime)',
      '리만 소수(Riemann prime)',
    ],
    answer: '메르센 소수(Mersenne prime)',
    funFactTitle: '인류가 발견한 가장 거대한 소수들은 모두 메르센 소수!',
    explanation:
      '2²-1=3, 2³-1=7, 2⁵-1=31, 2⁷-1=127처럼 2ᵖ-1 꼴의 소수를 메르센 소수라 합니다. 오늘날 전 세계 컴퓨터를 연결해 역대 가장 큰 소수를 찾는 GIMPS 프로젝트도 바로 이 메르센 소수를 탐색합니다.',
  },
  {
    id: 'nl-082',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '신비한 수의 세계',
    difficulty: '보통',
    question:
      '(3, 5), (5, 7), (11, 13), (17, 19), (29, 31), (41, 43)처럼 두 소수의 차가 정확히 "2"인 소수의 쌍을 무엇이라 부를까요?',
    options: [
      '쌍둥이 소수(Twin primes)',
      '사촌 소수(Cousin primes)',
      '섹시 소수(Sexy primes)',
      '소피 제르맹 소수(Sophie Germain primes)',
    ],
    answer: '쌍둥이 소수(Twin primes)',
    funFactTitle: '홀수 하나를 사이에 두고 나란히 걷는 쌍둥이 소수!',
    explanation:
      '2를 제외한 모든 소수는 홀수이므로 두 홀수 소수가 가장 가깝게 붙어 있을 때의 차이는 2입니다. "쌍둥이 소수가 무한히 많은가?"라는 쌍둥이 소수 추측은 아직도 완전히 증명되지 않은 세계적 수학 난제입니다.',
  },
  {
    id: 'nl-083',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '신비한 수의 세계',
    difficulty: '매니아',
    question:
      '(5, 11), (7, 13), (11, 17), (13, 19)처럼 두 소수의 차가 "6"인 소수 쌍을 수학에서 특별히 "섹시 소수(Sexy primes)"라고 부릅니다. 조금 엉뚱해 보이는 이 공식 학술 명칭의 진짜 어원은 무엇일까요?',
    options: [
      '라틴어로 숫자 6을 "섹스(Sex)"라고 부르는 데서 유래한 말이다',
      '1990년대 수학 잡지 표지 모델이 선정한 소수여서 붙은 이름이다',
      '그래프로 그렸을 때 곡선이 가장 매끄러워서 붙은 이름이다',
      '발견한 수학자의 성(Sexmith)에서 따온 이름이다',
    ],
    answer: '라틴어로 숫자 6을 "섹스(Sex)"라고 부르는 데서 유래한 말이다',
    funFactTitle: '라틴어 숫자 6(Sex)에서 유래한 정식 수학 용어, 섹시 소수!',
    explanation:
      '영어의 육각형(Sextant), 6중주(Sextet)처럼 라틴어에서 숫자 6은 "sex"입니다. 차가 2이면 쌍둥이(Twin), 차가 4이면 사촌(Cousin), 차가 6이면 라틴어 6에서 따와 섹시 소수(Sexy primes)라고 부릅니다.',
  },
  {
    id: 'nl-084',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '신비한 수의 세계',
    difficulty: '보통',
    question:
      '19세기 초 여성이라는 이유로 대학 입학이 금지되자 남성 가명(르블랑)으로 가우스와 서신을 주고받으며 페르마의 마지막 정리를 연구했고, 소수 p에 대해 "2p + 1도 소수가 되는 소수"(예: 2, 3, 5, 11, 23, 29, 41)에 이름이 붙은 프랑스 수학자는?',
    options: [
      '소피 제르맹',
      '에미 뇌터',
      '소피야 코발렙스카야',
      '마리아 아녜시',
    ],
    answer: '소피 제르맹',
    funFactTitle: '가우스도 감탄한 편견을 넘어선 천재, 소피 제르맹 소수!',
    explanation:
      'p=11일 때 2 × 11 + 1 = 23도 소수이고, p=23일 때 2 × 23 + 1 = 47도 소수입니다. 소피 제르맹은 이러한 소수들에 대해 페르마의 마지막 정리가 성립함을 증명해 현대 암호학에도 큰 족적을 남겼습니다.',
  },
  {
    id: 'nl-085',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '신비한 수의 세계',
    difficulty: '보통',
    question:
      '1742년 프로이센의 수학자가 오일러에게 보낸 편지에서 제안한 난제로, "2보다 큰 모든 짝수는 두 개의 소수(Prime number)의 합으로 나타낼 수 있다"(예: 4=2+2, 6=3+3, 8=3+5)는 미해결 추측은 ㅁㅁㅁㅁ의 추측이다.',
    options: ['골드바흐', '페르마', '푸앵카레', '리만'],
    answer: '골드바흐',
    acceptedAnswers: ['골드바흐', '골드바흐의 추측', 'Goldbach'],
    funFactTitle:
      '초등학생도 이해할 수 있지만 280년 넘게 아무도 증명 못 한 골드바흐의 추측!',
    explanation:
      '크리스티안 골드바흐가 제기한 이 추측은 슈퍼컴퓨터로 4 × 10¹⁸(400경)까지의 모든 짝수에서 성립함이 확인되었지만, 모든 짝수에 대한 완벽한 수학적 증명은 아직도 완성되지 않았습니다.',
  },
  {
    id: 'nl-086',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '신비한 수의 세계',
    difficulty: '보통',
    question:
      '"어떤 자연수 n으로 시작하든 짝수이면 2로 나누고, 홀수이면 3을 곱한 뒤 1을 더하는(3n+1) 과정을 반복하면 언젠가 반드시 1에 도달한다"는 유명한 미해결 난제로, 숫자가 구름 속 우박처럼 오르내리다 떨어진다 하여 "우박수(Hailstone number)"라고도 불리는 추측은?',
    options: [
      '콜라츠 추측(Collatz conjecture)',
      '케플러 추측(Kepler conjecture)',
      '모찌즈키 추측',
      '베이유 추측',
    ],
    answer: '콜라츠 추측(Collatz conjecture)',
    funFactTitle:
      '27로 시작하면 무려 9,232까지 치솟았다가 111번 만에 1로 떨어지는 우박수!',
    explanation:
      '1937년 로타어 콜라츠가 제기한 이 문제는 규칙이 너무나 단순하지만, 천재 수학자 폴 에어디시가 "현대 수학은 아직 이런 문제를 풀 준비가 되어 있지 않다"고 말했을 정도로 신비로운 난제입니다.',
  },
  {
    id: 'nl-087',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '신비한 수의 세계',
    difficulty: '쉬움',
    question:
      '모든 소수(Prime number) 중에서 유일한 짝수이면서 가장 작은 소수는 ㅁ이다.',
    options: ['2', '1', '3', '0'],
    answer: '2',
    acceptedAnswers: ['2', '이'],
    funFactTitle: '세상의 모든 짝수 중 단 하나뿐인 소수, 2!',
    explanation:
      '1은 약수가 1개뿐이므로 소수도 합성수도 아닌 단위수이며, 2는 약수가 1과 2 두 개인 가장 작은 소수입니다. 2보다 큰 모든 짝수는 2를 약수로 가지므로 합성수가 됩니다.',
  },
  {
    id: 'nl-088',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '신비한 수의 세계',
    difficulty: '보통',
    question:
      '대한민국 로또 6/45의 전체 번호(1부터 45까지) 중, 1과 자기 자신만을 약수로 가지는 소수(Prime number)는 총 ㅁㅁ개이다.',
    options: ['14', '12', '15', '16'],
    answer: '14',
    acceptedAnswers: ['14', '14개', '십사'],
    funFactTitle:
      '1~45 속 14개의 소수: 2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43!',
    explanation:
      '1부터 45까지의 자연수 중 소수는 2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43으로 정확히 14개(약 31.1%)가 분포해 있습니다.',
  },
  {
    id: 'nl-089',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '신비한 수의 세계',
    difficulty: '보통',
    question:
      '자신을 제외한 약수들의 합이 자신보다 큰 수를 "과잉수(Abundant number)"라고 합니다(예: 12의 진약수 합은 1+2+3+4+6=16 > 12). 모든 자연수 중 가장 작은 "홀수 과잉수"는 몇일까요?',
    options: [
      '945 (짝수 과잉수는 12부터 흔하지만 홀수 과잉수는 945가 되어서야 처음 등장함)',
      '15',
      '45',
      '105',
    ],
    answer:
      '945 (짝수 과잉수는 12부터 흔하지만 홀수 과잉수는 945가 되어서야 처음 등장함)',
    funFactTitle:
      '짝수 과잉수는 12가 첫 번째인데, 홀수 과잉수는 무려 945가 첫 번째!',
    explanation:
      '홀수는 2의 배수 약수들이 전혀 없기 때문에 약수들의 합이 커지기 매우 어렵습니다. 3³ × 5 × 7 = 945가 되어서야 진약수들의 합이 975가 되어 최초로 자기 자신을 넘어섭니다.',
  },
  {
    id: 'nl-090',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '신비한 수의 세계',
    difficulty: '보통',
    question:
      '반대로, 과잉수이면서 그 진약수들 중 몇 개를 어떻게 골라 더해도 자기 자신을 만들 수 없는 수를 "괴짜수(Weird number)"라고 합니다. 가장 작은 괴짜수는 무엇일까요?',
    options: ['70', '12', '28', '100'],
    answer: '70',
    funFactTitle:
      '약수들의 합은 넘치는데 정작 조합해서 자신을 만들 수 없는 괴짜수 70!',
    explanation:
      '70의 진약수는 1, 2, 5, 7, 10, 14, 35로 모두 더하면 74 > 70(과잉수)이지만, 이 약수들 중 어떤 부분집합을 골라 더해도 합이 정확히 70이 되게 만들 수는 없어 "괴짜수(Weird number)"라고 부릅니다.',
  },
  {
    id: 'nl-091',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '신비한 수의 세계',
    difficulty: '보통',
    question:
      '어떤 자연수의 각 자릿수를 제곱해서 더하는 과정을 반복했을 때 최종적으로 1에 도달하는 수를 기분 좋은 감정에 빗대어 "ㅁㅁ수"라고 한다. (예: 7 → 7²=49 → 4²+9²=97 → 9²+7²=130 → 1²+3²+0²=10 → 1²+0²=1)',
    options: ['행복', '행운', '완전', '초월'],
    answer: '행복',
    acceptedAnswers: ['행복', '행복수', 'Happy'],
    funFactTitle:
      '1에 도달하면 행복수(Happy Number), 무한 루프에 빠지면 슬픈 수(Sad Number)!',
    explanation:
      '1, 7, 10, 13, 19, 23, 28, 31, 32, 44 등은 자릿수 제곱합을 반복하면 1이 되는 "행복수"이고, 그렇지 않은 수는 4 → 16 → 37 → 58 → 89 → 145 → 42 → 20 → 4의 무한 순환에 갇히는 "슬픈 수(불행수)"가 됩니다.',
  },
  {
    id: 'nl-092',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '신비한 수의 세계',
    difficulty: '보통',
    question:
      '142857에 1부터 6까지를 곱하면 "142857, 285714, 428571, 571428, 714285, 857142"처럼 똑같은 여섯 숫자가 자리만 빙글빙글 돌며 반복되는 다이아몬드 같은 순환수가 된다. 그렇다면 142857 × 7을 계산하면 결과는 ㅁㅁㅁㅁㅁㅁ이다.',
    options: ['999999', '142857', '777777', '888888'],
    answer: '999999',
    acceptedAnswers: ['999999'],
    funFactTitle:
      '베르나르 베르베르 소설에도 등장한 마법의 회전목마 수 142857!',
    explanation:
      '분수 1/7 = 0.142857142857…의 순환마디에서 나온 142857은 1~6을 곱하면 숫자 배열만 회전하고, 7을 곱하는 순간 놀랍게도 999999로 변신하는 대표적인 순환수(Cyclic number)입니다.',
  },
  {
    id: 'nl-093',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '신비한 수의 세계',
    difficulty: '보통',
    question:
      '5² = 25, 6² = 36, 25² = 625, 76² = 5776처럼 "제곱을 해도 끝자리 숫자가 항상 자기 자신과 똑같이 끝나는 수"를 수학에서 무엇이라 부를까요?',
    options: [
      '자기동형수(Automorphic number)',
      '친화수(Amicable number)',
      '불가촉수(Untouchable number)',
      '초월수(Transcendental number)',
    ],
    answer: '자기동형수(Automorphic number)',
    funFactTitle:
      '376² = 141376, 625² = 390625! 제곱해도 꼬리에 자기가 남는 수!',
    explanation:
      '10진법에서 한 자리 자기동형수는 1, 5, 6뿐이며, 두 자리에서는 25(25²=625)와 76(76²=5776), 세 자리에서는 376과 625가 제곱의 끝자리에 자기 자신의 모습을 그대로 유지합니다.',
  },
  {
    id: 'nl-094',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '신비한 수의 세계',
    difficulty: '매니아',
    question:
      '1982년 미국 리하이 대학교의 알버트 베일란스키 교수가 발견한 수로, 매형(처남)인 스미스 씨의 전화번호 "4937775"에서 각 자릿수의 합(4+9+3+7+7+7+5=42)과 소인수분해한 소인수들의 자릿수 합(3 × 5 × 5 × 65837 → 3+5+5+6+5+8+3+7=42)이 같다는 것을 발견해 이름 붙인 수는?',
    options: [
      '스미스 수(Smith number)',
      '존슨 수(Johnson number)',
      '브라운 수(Brown number)',
      '밀러 수(Miller number)',
    ],
    answer: '스미스 수(Smith number)',
    funFactTitle:
      '매형의 전화번호 493-7775에서 발견된 정식 수학 논문 용어, 스미스 수!',
    explanation:
      '가장 작은 스미스 수는 4(4 = 2 × 2, 2+2=4)와 22(22 = 2 × 11 → 2+2 = 2+1+1 = 4), 27(27 = 3 × 3 × 3 → 2+7 = 3+3+3 = 9)이며, 전화번호 일화가 실제 학술지 논문 제목으로 실려 화제가 되었습니다.',
  },
  {
    id: 'nl-095',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '신비한 수의 세계',
    difficulty: '보통',
    question:
      '1! + 4! + 5! = 1 + 24 + 120 =  ㅁㅁㅁ처럼 각 자릿수의 팩토리얼(계승)을 모두 더했을 때 자기 자신이 되는 희귀한 자연수를 "팩토리온(Factorion)"이라 하며, 10진법에서는 오직 1, 2, ㅁㅁㅁ, 40585 네 개만 존재한다.',
    options: ['145', '125', '135', '155'],
    answer: '145',
    acceptedAnswers: ['145'],
    funFactTitle:
      '우주에 단 4개(1, 2, 145, 40585)뿐인 자릿수 팩토리얼 합, 팩토리온!',
    explanation:
      '10진법에서 자릿수의 팩토리얼 합이 자기 자신과 같아지는 수는 1! = 1, 2! = 2, 1!+4!+5! = 145, 그리고 4!+0!+5!+8!+5! = 40585 단 네 개뿐임이 수학적으로 증명되어 있습니다.',
  },
  {
    id: 'nl-096',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '신비한 수의 세계',
    difficulty: '보통',
    question:
      '1부터 10까지의 모든 자연수(1, 2, 3, 4, 5, 6, 7, 8, 9, 10)로 나누었을 때 단 하나도 나머지가 남지 않고 모두 나누어떨어지는 가장 작은 자연수(최소공배수)는 무엇일까요?',
    options: ['2520', '1260', '3600', '5040'],
    answer: '2520',
    funFactTitle: '1부터 10까지 모든 수로 나누어떨어지는 최소공배수 2520!',
    explanation:
      '2³ × 3² × 5 × 7 = 2520은 1부터 10까지의 모든 자연수를 약수로 가지는 가장 작은 수입니다. 고대 이집트 피라미드와 동양 역법에서도 360 × 7 = 2520으로 신성하게 다루어졌습니다.',
  },
  {
    id: 'nl-097',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '신비한 수의 세계',
    difficulty: '매니아',
    question:
      '그리스 철학자 플라톤이 저서 『법률』에서 이상 국가의 시민 가구 수로 제안한 숫자로, 1 × 2 × 3 × 4 × 5 × 6 × 7 = 7!이면서 동시에 총 60개의 약수를 가져 1부터 10까지의 모든 수와 12로도 나누어떨어지는 고도의 합성수는?',
    options: ['5040', '2520', '1440', '7200'],
    answer: '5040',
    funFactTitle:
      '플라톤이 이상 국가의 시민 수로 5,040명을 고집한 수학적 이유!',
    explanation:
      '플라톤은 시민을 세금 부과, 군대 편성, 토지 분배 등으로 나눌 때 어떤 수(1~10, 12 등 59가지 방식)로도 공평하게 나누어떨어지도록 약수가 무려 60개나 되는 고도합성수 5040(7!)을 이상 국가의 인구수로 설계했습니다.',
  },
  {
    id: 'nl-098',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '신비한 수의 세계',
    difficulty: '보통',
    question:
      '가로, 세로, 대각선에 놓인 숫자들을 더했을 때 합이 모두 같아지도록 정사각형 격자에 숫자를 배열한 것을 "마방진(Magic square)"이라 한다. 1부터 9까지의 숫자를 넣은 3×3 마방진에서 가로·세로·대각선 세 수의 합은 항상 ㅁㅁ이다.',
    options: ['15', '12', '18', '21'],
    answer: '15',
    acceptedAnswers: ['15', '십오'],
    funFactTitle:
      '한가운데에는 항상 5가 들어가고 어느 줄을 더해도 합이 15인 3×3 마방진!',
    explanation:
      '1부터 9까지의 총합은 45이고 이를 세 줄이 똑같이 나누어 가지므로 한 줄의 합은 45 ÷ 3 = 15가 됩니다. 고대 중국 하나라 우왕 때 낙수에서 거북의 등에 새겨져 나왔다는 "낙서(洛書)" 전설의 수 배열이기도 합니다.',
  },
  {
    id: 'nl-099',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '신비한 수의 세계',
    difficulty: '보통',
    question:
      '독일 르네상스 화가 알브레히트 뒤러의 1514년 동판화 《멜랑콜리아 I》 오른쪽 벽에는 유명한 4×4 마방진이 그려져 있습니다. 1부터 16까지 배열된 이 마방진의 가로·세로·대각선·네 귀퉁이 합은 모두 몇일까요?',
    options: [
      '34 (게다가 맨 아랫줄 가운데 두 칸에는 작품 제작 연도인 15와 14가 나란히 들어감)',
      '30',
      '36',
      '40',
    ],
    answer:
      '34 (게다가 맨 아랫줄 가운데 두 칸에는 작품 제작 연도인 15와 14가 나란히 들어감)',
    funFactTitle:
      '화가 뒤러가 판화 속 4×4 마방진 맨 아랫줄에 숨겨 놓은 제작 연도 1514!',
    explanation:
      '1부터 16까지의 합은 136이므로 네 줄로 나누면 한 줄의 합은 34가 됩니다. 뒤러의 마방진은 가로·세로·대각선뿐 아니라 2×2 네 사분면과 중앙 네 칸의 합도 모두 34가 되는 대칭 마방진입니다.',
  },
  {
    id: 'nl-100',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '신비한 수의 세계',
    difficulty: '보통',
    question:
      '어떤 수를 3으로 나누면 2가 남고, 5로 나누면 3이 남고, 7로 나누면 2가 남을 때 가장 작은 자연수는 ㅁㅁ이다. 고대 중국 수학서 『손자산경』에 실려 오늘날 암호학의 핵심 정리인 "중국인의 나머지 정리"의 시초가 된 문제이다.',
    options: ['23', '17', '38', '53'],
    answer: '23',
    acceptedAnswers: ['23', '이십삼'],
    funFactTitle:
      '병사를 3줄·5줄·7줄로 세워 남은 인원만으로 전체 병사 수를 맞히는 손자산경의 마법!',
    explanation:
      '23을 3으로 나누면 3 × 7 + 2(나머지 2), 5로 나누면 5 × 4 + 3(나머지 3), 7로 나누면 7 × 3 + 2(나머지 2)가 됩니다. 여기에 3 × 5 × 7 = 105의 배수를 더한 수들(23, 128, 233...)이 모두 해가 됩니다.',
  },
  {
    id: 'nl-101',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '신비한 수의 세계',
    difficulty: '보통',
    question:
      '어떤 큰 자연수가 "9의 배수"인지 아닌지 직접 나눗셈을 하지 않고도 1초 만에 판별할 수 있는 유명한 배수 판정법은 무엇일까요?',
    options: [
      '그 수의 각 자릿수 숫자를 모두 더한 합이 9의 배수이면 원래 수도 9의 배수이다',
      '맨 끝자리 숫자가 9로 끝날 때만 9의 배수이다',
      '짝수 번째 자리의 합에서 홀수 번째 자리의 합을 뺀 값이 0일 때만 9의 배수이다',
      '마지막 두 자리 숫자가 3으로 나누어떨어지면 9의 배수이다',
    ],
    answer:
      '그 수의 각 자릿수 숫자를 모두 더한 합이 9의 배수이면 원래 수도 9의 배수이다',
    funFactTitle:
      '10을 9로 나누면 나머지가 1, 100을 9로 나누어도 나머지가 1이기 때문!',
    explanation:
      '10ⁿ을 9로 나눈 나머지는 항상 1이므로, 어떤 수를 9로 나눈 나머지는 그 수의 각 자릿수를 모두 더한 값을 9로 나눈 나머지와 항상 같습니다(3의 배수 판정법도 동일한 원리입니다).',
  },
  {
    id: 'nl-102',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '신비한 수의 세계',
    difficulty: '보통',
    question:
      '모든 자연수 중에서 "그 어떤 자연수의 진약수(자신을 제외한 약수)들의 합으로도 절대 만들어질 수 없는 수"를 폴 에어디시가 "불가촉수(Untouchable number)"라고 이름 붙였습니다. 2와 함께 가장 작은 두 개의 불가촉수에 속하는 수는?',
    options: ['5', '3', '4', '6'],
    answer: '5',
    funFactTitle: '세상 어떤 수의 진약수를 더해도 절대 2와 5는 만들 수 없다!',
    explanation:
      '진약수 합이 1이 되는 수는 모든 소수(2, 3, 5...), 3이 되는 수는 4(1+2), 4가 되는 수는 9(1+3), 6이 되는 수는 6(1+2+3)이지만, 진약수의 합이 2나 5가 되는 자연수는 우주에 단 하나도 존재하지 않습니다.',
  },
  {
    id: 'nl-103',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '신비한 수의 세계',
    difficulty: '쉬움',
    question:
      '11 × 11 = 121, 111 × 111 = 12321, 1111 × 1111 = 1234321처럼 숫자 1만 연속으로 나열된 단위 반복수(Repunit)를 제곱하면 가운데 숫자가 올라갔다가 내려오는 아름다운 피라미드 대칭수가 된다. 그렇다면 11111 × 11111의 한가운데 가장 큰 숫자는 ㅁ이다.',
    options: ['5', '4', '6', '9'],
    answer: '5',
    acceptedAnswers: ['5', '오'],
    funFactTitle: '11111 × 11111 = 123454321! 숫자가 만든 완벽한 피라미드!',
    explanation:
      '1이 5개 연속된 11111을 제곱하면 1부터 5까지 차례로 올라갔다가 다시 1까지 내려오는 "123454321"이 됩니다. 1이 9개인 111,111,111을 제곱하면 "12345678987654321"이 완성됩니다.',
  },
  {
    id: 'nl-104',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '신비한 수의 세계',
    difficulty: '매니아',
    question:
      '13을 뒤집으면 31인데, 13도 소수이고 뒤집은 31도 소수입니다(17과 71, 37과 73도 마찬가지). 이처럼 "뒤집었을 때 자기 자신과 다른 새로운 소수가 되는 소수"를 부르는 재치 있는 영어 수학 용어는?',
    options: [
      '이머프(Emirp — 영어 Prime을 거꾸로 뒤집어 쓴 철자)',
      '리버스 프라임(Reverse prime)',
      '미러 넘버(Mirror number)',
      '플립 프라임(Flip prime)',
    ],
    answer: '이머프(Emirp — 영어 Prime을 거꾸로 뒤집어 쓴 철자)',
    funFactTitle:
      '소수(Prime)의 알파벳을 거꾸로 뒤집어 이름 붙인 이머프(Emirp)!',
    explanation:
      '소수를 뜻하는 영어 단어 "Prime"을 거꾸로 철자한 "Emirp(이머프)"는 13↔31, 17↔71, 37↔73, 79↔97처럼 자릿수를 거꾸로 배열해도 여전히 다른 소수가 되는 수들을 부르는 정식 명칭입니다.',
  },
  {
    id: 'nl-105',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '신비한 수의 세계',
    difficulty: '보통',
    question:
      '이 두 자리 소수는 21번째 소수인데, 거꾸로 뒤집은 37은 12번째(21을 뒤집은 수) 소수이고, 각 자릿수의 곱도 21이 성립하며 2진법으로 쓴 1001001₂도 완벽한 대칭수이다. 미국 시트콤 《빅뱅 이론》의 주인공 셸든 쿠퍼가 "소수 중의 척 노리스(최고의 숫자)"라고 극찬하여 실제 수학 논문까지 발표된 이 수는 ㅁㅁ이다.',
    options: ['73', '42', '37', '97'],
    answer: '73',
    acceptedAnswers: ['73', '칠십삼'],
    funFactTitle: '수학자 포머랜스와 스파이서가 진짜로 증명한 "셸든 소수 73"!',
    explanation:
      '《빅뱅 이론》 73화에서 셸든이 73의 대칭적 성질을 찬양한 뒤, 2019년 수학자 칼 포머랜스와 크리스 스파이서는 이러한 조건(거울 소수·자릿수 곱 성질)을 동시에 만족하는 소수가 우주에 오직 "73" 단 하나뿐임을 수학적으로 증명해 냈습니다.',
  },
  {
    id: 'nl-106',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '황금비·수열·초월수의 비밀',
    difficulty: '쉬움',
    question:
      '앞의 두 수를 더하면 바로 다음 수가 되는 수열 "1, 1, 2, 3, 5, 8, 13, 21, ㅁㅁ, 55..."를 이탈리아 수학자 레오나르도 피보나치의 이름을 따서 "피보나치 수열"이라 부른다. 빈칸에 들어갈 로또 번호 범위 내의 수는 ㅁㅁ이다.',
    options: ['34', '29', '32', '36'],
    answer: '34',
    acceptedAnswers: ['34', '삼십사'],
    funFactTitle:
      '13 + 21 = 34! 로또 6/45 안에는 피보나치 수가 1, 2, 3, 5, 8, 13, 21, 34까지 들어 있다!',
    explanation:
      '피보나치 수열은 첫째 항과 둘째 항이 1이고 그 뒤의 모든 항은 바로 앞 두 항의 합(Fₙ = Fₙ₋₁ + Fₙ₋₂)인 수열로, 13과 21을 더한 아홉 번째 항은 34입니다.',
  },
  {
    id: 'nl-107',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '황금비·수열·초월수의 비밀',
    difficulty: '보통',
    question:
      '피보나치가 1202년 저서 『산반서(Liber Abaci)』에서 피보나치 수열을 처음 소개할 때 예로 들었던 유명한 사고실험 문제는 무엇이었을까요?',
    options: [
      '갓 태어난 암수 한 쌍의 토끼가 두 달 뒤부터 매달 새로운 암수 한 쌍을 낳을 때 1년 뒤 토끼는 총 몇 쌍이 되는가?',
      '체스판 64칸에 밀알을 두 배씩 올려놓으면 총 몇 톨이 되는가?',
      '우물 바닥에 빠진 개구리가 낮에 3m 올라가고 밤에 2m 미끄러지면 며칠 만에 나오는가?',
      '달팽이가 해바라기 줄기를 나선형으로 타고 올라갈 때 몇 바퀴를 도는가?',
    ],
    answer:
      '갓 태어난 암수 한 쌍의 토끼가 두 달 뒤부터 매달 새로운 암수 한 쌍을 낳을 때 1년 뒤 토끼는 총 몇 쌍이 되는가?',
    funFactTitle:
      '죽지 않는 토끼 한 쌍이 매달 새끼를 낳는 문제에서 탄생한 피보나치 수열!',
    explanation:
      '피보나치의 토끼 번식 문제에서 매달 토끼 쌍의 수는 1쌍, 1쌍, 2쌍, 3쌍, 5쌍, 8쌍, 13쌍, 21쌍, 34쌍, 55쌍, 89쌍, 144쌍으로 늘어나며 자연계의 성장 법칙을 보여주었습니다.',
  },
  {
    id: 'nl-108',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '황금비·수열·초월수의 비밀',
    difficulty: '보통',
    question:
      '해바라기 씨앗의 시계 방향·반시계 방향 나선 개수(21개와 34개, 또는 34개와 55개), 솔방울 비늘 나선(8개와 13개), 데이지 꽃잎 수 등이 유독 피보나치 수열을 따르는 식물학적 이유는?',
    options: [
      '줄기에서 잎과 씨앗이 황금각(약 137.5도)씩 회전하며 나야 서로 겹치지 않고 햇빛을 가장 많이 받고 빈틈없이 촘촘히 채울 수 있기 때문에',
      '벌과 나비가 홀수보다 피보나치 수를 가진 꽃만 찾아다니기 때문에',
      '지구 자전 속도와 달의 인력이 피보나치 수에 비례하기 때문에',
      '식물의 염색체 개수가 모두 피보나치 수로 이루어져 있기 때문에',
    ],
    answer:
      '줄기에서 잎과 씨앗이 황금각(약 137.5도)씩 회전하며 나야 서로 겹치지 않고 햇빛을 가장 많이 받고 빈틈없이 촘촘히 채울 수 있기 때문에',
    funFactTitle:
      '360도를 황금비로 나눈 "황금각 137.5도", 식물의 최고 효율 생존 전략!',
    explanation:
      '원 한 바퀴(360도)를 황금비로 나눈 황금각(약 137.5도)마다 새 잎이나 씨앗이 돋아나면 위아래 잎이 절대 일직선으로 겹치지 않아 햇빛과 빗물을 최대한 골고루 받고 씨앗을 가장 촘촘하게 배열할 수 있습니다.',
  },
  {
    id: 'nl-109',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '황금비·수열·초월수의 비밀',
    difficulty: '쉬움',
    question:
      '피보나치 수열에서 뒤의 항을 앞의 항으로 나눈 비율(21/13, 34/21, 55/34 …)은 항이 커질수록 약 "1 : ㅁ.618"(정확히는 (1+√5)/2)이라는 황금비(φ, 파이)에 한없이 가까워진다.',
    options: ['1', '2', '3', '0'],
    answer: '1',
    acceptedAnswers: ['1', '1.618'],
    funFactTitle:
      '피보나치 수의 비율이 수렴하는 가장 아름다운 조화의 수, 황금비 1.618!',
    explanation:
      '선분을 긴 부분(a)과 짧은 부분(b)으로 나눌 때 "전체 : 긴 부분 = 긴 부분 : 짧은 부분((a+b):a = a:b)"을 만족하는 비율이 바로 황금비 φ = (1+√5)/2 ≈ 1.6180339…입니다.',
  },
  {
    id: 'nl-110',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '황금비·수열·초월수의 비밀',
    difficulty: '보통',
    question:
      '황금비 φ ≈ 1.618이 가진 놀라운 대수적 성질로, φ를 제곱(φ²)하거나 역수(1/φ)를 구하면 소수점 아래 숫자 배열이 어떻게 될까요?',
    options: [
      '제곱하면 정확히 1만 커진 2.618…(φ + 1)이 되고, 역수를 구하면 정확히 1만 작아진 0.618…(φ - 1)이 되어 소수점 아래 숫자가 완전히 똑같다',
      '제곱하면 유리수 2가 되고, 역수를 구하면 0.5가 된다',
      '제곱하면 원주율 파이(3.1415)가 된다',
      '소수점 아래 숫자가 거꾸로 뒤집힌다',
    ],
    answer:
      '제곱하면 정확히 1만 커진 2.618…(φ + 1)이 되고, 역수를 구하면 정확히 1만 작아진 0.618…(φ - 1)이 되어 소수점 아래 숫자가 완전히 똑같다',
    funFactTitle:
      '1.618² = 2.618, 1 ÷ 1.618 = 0.618! 소수점 아래가 불변하는 유일한 양수!',
    explanation:
      '황금비 φ는 방정식 φ² - φ - 1 = 0의 양근이므로 φ² = φ + 1 ≈ 2.6180339…이고, 양변을 φ로 나누면 1/φ = φ - 1 ≈ 0.6180339…이 되어 소수 부분이 마법처럼 그대로 유지됩니다.',
  },
  {
    id: 'nl-111',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '황금비·수열·초월수의 비밀',
    difficulty: '쉬움',
    question:
      '우리가 지갑에 넣고 다니는 국제 표준 규격(ISO/IEC 7810 ID-1) 신용카드와 체크카드, 주민등록증의 가로(85.60mm)와 세로(53.98mm) 비율은 어떤 수학적 비율에 가깝게 설계되었을까요?',
    options: [
      '황금비 (약 1.586 : 1로 황금직사각형 1.618 : 1에 근접)',
      '정사각형 비율 (1 : 1)',
      '원주율 비율 (3.14 : 1)',
      '와이드 모니터 비율 (21 : 9)',
    ],
    answer: '황금비 (약 1.586 : 1로 황금직사각형 1.618 : 1에 근접)',
    funFactTitle: '내 지갑 속 신용카드와 명함 속에 숨어 있는 황금직사각형!',
    explanation:
      '신용카드(85.60mm × 53.98mm)는 사람이 손에 쥐었을 때 가장 안정적이고 시각적으로 균형 잡힌 황금직사각형 비율(약 1 : 1.6)을 바탕으로 국제 표준이 제정되었습니다.',
  },
  {
    id: 'nl-112',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '황금비·수열·초월수의 비밀',
    difficulty: '보통',
    question:
      '반면 우리가 매일 쓰는 A4, A3, B4, B5 같은 국제 표준 복사용지(ISO 216)는 반으로 접어 잘라도 가로:세로 비율이 원래 종이와 완벽히 똑같이 유지됩니다. 이 복사용지의 가로:세로 비율("백은비", Silver ratio)은 얼마일까요?',
    options: [
      '1 : √2 (약 1 : 1.414)',
      '1 : √3 (약 1 : 1.732)',
      '1 : 1.618 (황금비)',
      '1 : 2 (정확히 두 배)',
    ],
    answer: '1 : √2 (약 1 : 1.414)',
    funFactTitle:
      '아무리 반으로 접어도 비율이 변하지 않는 1 : √2 A4 용지의 과학!',
    explanation:
      '긴 변이 √2, 짧은 변이 1인 직사각형을 반으로 접으면 긴 변이 1, 짧은 변이 √2/2 = 1/√2가 되어 여전히 1 : √2 비율이 유지되므로, 문서 확대·축소 복사 시 여백 손실이 전혀 없습니다.',
  },
  {
    id: 'nl-113',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '황금비·수열·초월수의 비밀',
    difficulty: '보통',
    question:
      '피보나치 수열과 똑같이 "앞의 두 항을 더해 다음 항을 만드는 규칙"을 따르지만, 시작하는 두 수를 (1, 1) 대신 (2, 1)로 하여 "2, 1, 3, 5, 8, 13, 21, 34, 55..."가 아니라 "2, 1, 3, 4, 7, 11, 18, ㅁㅁ, 47..."로 이어지는 형제 수열을 19세기 프랑스 수학자 에두아르 뤼카의 이름을 따서 "뤼카 수열(Lucas sequence)"이라 한다.',
    options: ['29', '25', '27', '31'],
    answer: '29',
    acceptedAnswers: ['29', '이십구'],
    funFactTitle:
      '피보나치 수열의 단짝 형제, 2, 1, 3, 4, 7, 11, 18, 29, 47 뤼카 수열!',
    explanation:
      '뤼카 수열은 2와 1에서 출발해 2+1=3, 1+3=4, 3+4=7, 4+7=11, 7+11=18, 11+18=29로 이어지며, 피보나치 수열과 마찬가지로 인접한 두 항의 비율은 황금비(1.618…)로 수렴합니다.',
  },
  {
    id: 'nl-114',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '황금비·수열·초월수의 비밀',
    difficulty: '쉬움',
    question:
      '볼링 핀이나 당구공을 정삼각형 모양으로 배열할 때 필요한 공의 개수인 "1, 3, 6, 10, 15, 21, 28, 36, ㅁㅁ..."를 "삼각수(Triangular number)"라고 한다. 로또의 가장 큰 마지막 번호이자 아홉 번째 삼각수(1+2+3+4+5+6+7+8+9)는 ㅁㅁ이다.',
    options: ['45', '40', '42', '48'],
    answer: '45',
    acceptedAnswers: ['45', '사십오'],
    funFactTitle:
      '로또 번호의 끝판왕 45는 1부터 9까지 모두 더한 아홉 번째 삼각수!',
    explanation:
      'n번째 삼각수는 1부터 n까지의 자연수를 모두 더한 n(n+1)/2입니다. 로또 1~45 번호 안에는 1, 3, 6, 10, 15, 21, 28, 36, 45까지 총 9개의 삼각수가 완벽하게 들어 있습니다.',
  },
  {
    id: 'nl-115',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '황금비·수열·초월수의 비밀',
    difficulty: '보통',
    question:
      '이웃한 두 삼각수(1, 3, 6, 10, 15, 21, 28, 36, 45...)를 서로 더하면(1+3=4, 3+6=9, 6+10=16, 10+15=25...) 언제나 예외 없이 어떤 수가 만들어질까요?',
    options: [
      '완전제곱수(사각수: 4, 9, 16, 25, 36, 49...)',
      '소수(Prime number)',
      '피보나치 수',
      '2의 거듭제곱수',
    ],
    answer: '완전제곱수(사각수: 4, 9, 16, 25, 36, 49...)',
    funFactTitle:
      '정삼각형 두 개를 맞붙이면 언제나 완벽한 정사각형(제곱수)이 된다!',
    explanation:
      '바둑돌을 삼각형으로 배열한 두 이웃 삼각수(Tₙ₋₁과 Tₙ)를 대각선으로 합치면 정확히 한 변이 n인 정사각형 격자(n²)가 만들어집니다((n-1)n/2 + n(n+1)/2 = n²).',
  },
  {
    id: 'nl-116',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '황금비·수열·초월수의 비밀',
    difficulty: '보통',
    question:
      '1부터 연속된 홀수(1, 3, 5, 7, 9...)만 차례대로 더하면 놀라운 규칙이 나타난다. 1+3=4, 1+3+5=9, 1+3+5+7=16처럼 첫 n개의 홀수를 모두 더한 합은 항상 n의 ㅁㅁ수가 된다.',
    options: ['제곱', '세제곱', '두배', '절반'],
    answer: '제곱',
    acceptedAnswers: ['제곱', '제곱수', '사각수'],
    funFactTitle: '홀수를 n개 더하면 계산할 필요도 없이 무조건 n²!',
    explanation:
      '정사각형 바둑판에 ㄱ자 모양으로 한 겹씩 홀수(1, 3, 5, 7, 9...) 개의 돌을 둘러 나가면 매번 1², 2², 3², 4², 5² 정사각형이 완성되는 기하학적 원리입니다.',
  },
  {
    id: 'nl-117',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '황금비·수열·초월수의 비밀',
    difficulty: '매니아',
    question:
      '그렇다면 세제곱수들의 합인 "1³ + 2³ + 3³ + … + n³"을 계산한 결과는 놀랍게도 무엇과 정확히 일치할까요?(니코마코스의 정리)',
    options: [
      '1부터 n까지 그냥 더한 삼각수를 통째로 제곱한 값 ((1 + 2 + 3 + … + n)²)',
      '1부터 n까지의 짝수만 더한 값',
      'n번째 피보나치 수의 세제곱',
      '2ⁿ - 1',
    ],
    answer:
      '1부터 n까지 그냥 더한 삼각수를 통째로 제곱한 값 ((1 + 2 + 3 + … + n)²)',
    funFactTitle:
      '1³ + 2³ + 3³ = 1 + 8 + 27 = 36 = (1 + 2 + 3)²! 세제곱 합의 마법!',
    explanation:
      '예를 들어 1³+2³+3³+4³ = 1+8+27+64 = 100인데, 이는 (1+2+3+4)² = 10² = 100과 정확히 같습니다. 삼각수의 제곱이 곧 세제곱수의 합이 되는 수학의 가장 아름다운 항등식 중 하나입니다.',
  },
  {
    id: 'nl-118',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '황금비·수열·초월수의 비밀',
    difficulty: '보통',
    question:
      '맨 꼭대기에 1을 쓰고 아래로 내려갈수록 양옆 위 두 수의 합을 적어 내려가는 삼각형 배열을 프랑스 수학자 블레즈 ㅁㅁㅁ의 이름을 따서 "ㅁㅁㅁ의 삼각형"이라고 부른다.',
    options: ['파스칼', '페르마', '데카르트', '오일러'],
    answer: '파스칼',
    acceptedAnswers: ['파스칼', '파스칼의 삼각형', 'Pascal'],
    funFactTitle:
      '조합(ₙCᵣ), 2의 거듭제곱, 삼각수, 피보나치 수열이 모두 숨어 있는 파스칼의 삼각형!',
    explanation:
      '파스칼의 삼각형(동양에서는 송나라 양휘의 삼각형)은 각 가로줄을 더하면 2ⁿ이 되고, 대각선으로 읽으면 자연수·삼각수·사면체수가 나오며, 완만한 대각선으로 더하면 피보나치 수열까지 튀어나오는 보물창고입니다.',
  },
  {
    id: 'nl-119',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '황금비·수열·초월수의 비밀',
    difficulty: '보통',
    question:
      '파스칼의 삼각형에서 "n번째 가로줄(0번째 줄을 1로 할 때)"에 적힌 숫자들을 왼쪽부터 오른쪽까지 전부 더하면 항상 어떤 값이 나올까요?',
    options: [
      '2ⁿ (1, 2, 4, 8, 16, 32, 64...)',
      'n! (1, 2, 6, 24, 120...)',
      'n² (1, 4, 9, 16, 25...)',
      '3ⁿ (1, 3, 9, 27, 81...)',
    ],
    answer: '2ⁿ (1, 2, 4, 8, 16, 32, 64...)',
    funFactTitle:
      '1+4+6+4+1 = 16(2⁴)! 파스칼 삼각형 가로줄 합은 무조건 2의 거듭제곱!',
    explanation:
      '윗줄의 각 숫자가 아랫줄의 왼쪽과 오른쪽 두 칸에 한 번씩 총 두 번 더해지므로, 한 줄 내려갈 때마다 가로줄 전체 합은 정확히 2배(2ⁿ)씩 커집니다.',
  },
  {
    id: 'nl-120',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '황금비·수열·초월수의 비밀',
    difficulty: '매니아',
    question:
      '파스칼의 삼각형에서 "홀수"인 칸만 검은색으로 칠하고 "짝수"인 칸은 흰색으로 비워 두면, 삼각형 안에 작은 역삼각형 구멍들이 무한히 반복되는 유명한 자기유사성 도형(프랙탈)이 나타납니다. 이 프랙탈 도형의 이름은?',
    options: [
      '시에르핀스키 삼각형(Sierpiński triangle)',
      '코흐의 눈송이(Koch snowflake)',
      '만델브로 집합(Mandelbrot set)',
      '멩거 스폰지(Menger sponge)',
    ],
    answer: '시에르핀스키 삼각형(Sierpiński triangle)',
    funFactTitle:
      '홀수만 색칠했을 뿐인데 파스칼의 삼각형에서 프랙탈 예술이 피어난다!',
    explanation:
      '파스칼의 삼각형에서 홀수와 짝수의 배치 규칙을 따라 홀수 칸만 색칠해 나가면 폴란드 수학자 바츠와프 시에르핀스키가 고안한 프랙탈 도형인 "시에르핀스키 삼각형"과 완벽히 일치하게 됩니다.',
  },
  {
    id: 'nl-121',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '황금비·수열·초월수의 비밀',
    difficulty: '보통',
    question:
      '볼록다각형을 대각선으로 겹치지 않게 삼각형들로 나누는 방법의 수나, 올바른 괄호 쌍을 배치하는 경우의 수에서 공통으로 등장하는 수열 "1, 1, 2, 5, 14, ㅁㅁ, 132..."를 벨기에 수학자의 이름을 따서 "카탈란 수(Catalan number)"라고 한다. 다섯 번째 카탈란 수는 ㅁㅁ이다.',
    options: ['42', '35', '40', '48'],
    answer: '42',
    acceptedAnswers: ['42', '사십이'],
    funFactTitle:
      '코딩 테스트와 조합론의 단골 주인공, 카탈란 수(1, 1, 2, 5, 14, 42)!',
    explanation:
      '일반항이 Cₙ = (₂ₙCₙ) ÷ (n+1)인 카탈란 수는 n=0부터 차례로 1, 1, 2, 5, 14, 42, 132...로 이어지며, 이진 트리의 개수나 격자 경로 문제 등 수많은 조합 문제의 해답으로 등장합니다.',
  },
  {
    id: 'nl-122',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '황금비·수열·초월수의 비밀',
    difficulty: '쉬움',
    question:
      '원의 둘레를 지름으로 나눈 비율인 원주율 파이(π ≈ 3.141592…)를 기념하기 위해 전 세계 수학자들이 파이를 먹으며 축제를 여는 "파이 데이(Pi Day)"이자 천재 물리학자 아인슈타인의 생일은 매년 ㅁ월 14일이다.',
    options: ['3', '1', '5', '7'],
    answer: '3',
    acceptedAnswers: ['3', '3월', '삼'],
    funFactTitle:
      '3월 14일 1시 59분 26초에 파이를 먹는 수학자들의 축제, 파이 데이!',
    explanation:
      '원주율의 근삿값 3.14에서 착안해 매년 3월 14일을 파이 데이(국제 수학의 날)로 기념하며, 공교롭게도 이날은 알베르트 아인슈타인의 생일(1879년 3월 14일)이자 스티븐 호킹의 기일(2018년 3월 14일)입니다.',
  },
  {
    id: 'nl-123',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '황금비·수열·초월수의 비밀',
    difficulty: '보통',
    question:
      '기원전 3세기 고대 그리스의 아르키메데스가 원주율(π)의 값을 소수점 둘째 자리(3.14)까지 정확하게 구하기 위해 사용한 기하학적 방법은 무엇이었을까요?',
    options: [
      '원의 안쪽과 바깥쪽에 접하는 정다각형을 정6각형부터 정96각형까지 잘게 쪼개어 둘레의 범위를 양쪽에서 좁혀 들어가는 방법',
      '원 모양의 청동 판 무게를 저울로 달아 계산하는 방법',
      '모래사장에 원을 그리고 바퀴를 굴려 실의 길이를 재는 방법',
      '주사위를 수만 번 던져 원 안에 들어가는 확률을 세는 방법',
    ],
    answer:
      '원의 안쪽과 바깥쪽에 접하는 정다각형을 정6각형부터 정96각형까지 잘게 쪼개어 둘레의 범위를 양쪽에서 좁혀 들어가는 방법',
    funFactTitle:
      '정96각형의 둘레를 손으로 계산해 3.1408 < π < 3.1428을 밝혀낸 아르키메데스!',
    explanation:
      '아르키메데스는 원의 둘레가 내접 정96각형의 둘레보다 크고 외접 정96각형의 둘레보다 작다는 실진법(구분구적법의 시초)을 이용해 223/71 < π < 22/7임을 증명했습니다.',
  },
  {
    id: 'nl-124',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '황금비·수열·초월수의 비밀',
    difficulty: '매니아',
    question:
      '서기 5세기 중국 남북조 시대의 수학자 조충지(祖沖之)는 원에 내접하는 정24,576각형까지 계산하여 원주율을 소수점 아래 7자리까지 정확히 구했는데, 그가 발견한 분수 근삿값(밀률)으로 서양보다 1,000년 이상 앞섰던 분수는?',
    options: [
      '355/113 (약 3.1415929로 소수점 아래 여섯째 자리까지 실제 파이와 일치!)',
      '22/7 (약 3.1428)',
      '314/100 (3.14)',
      '10/3 (약 3.333)',
    ],
    answer:
      '355/113 (약 3.1415929로 소수점 아래 여섯째 자리까지 실제 파이와 일치!)',
    funFactTitle:
      '113355를 반으로 쪼개 분모·분자에 놓으면 기억하기도 쉬운 조충지의 밀률 355/113!',
    explanation:
      '홀수 1, 3, 5를 두 번씩 적은 "113355"에서 앞의 113을 분모에, 뒤의 355를 분자에 놓은 355/113 ≈ 3.14159292…는 실제 원주율(3.14159265…)과 오차가 천만분의 3도 안 되는 경이로운 분수입니다.',
  },
  {
    id: 'nl-125',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '황금비·수열·초월수의 비밀',
    difficulty: '보통',
    question:
      '원주율 π와 자연상수 e는 분수로 나타낼 수 없는 무리수일 뿐만 아니라, 유리수 계수를 가지는 그 어떤 다항방정식(aₙ xⁿ + … + a₀ = 0)의 해도 될 수 없는 수입니다. 이러한 수를 무엇이라 부를까요?',
    options: [
      '초월수(Transcendental number)',
      '대수적 수(Algebraic number)',
      '유리수(Rational number)',
      '정수(Integer)',
    ],
    answer: '초월수(Transcendental number)',
    funFactTitle: '대수방정식의 한계를 초월한 수, 초월수(π, e)!',
    explanation:
      '√2는 무리수이지만 x² - 2 = 0이라는 대수방정식의 해가 되므로 "대수적 수"입니다. 반면 π와 e는 그 어떤 유한 차수 다항방정식의 근도 될 수 없어 대수학을 초월했다는 뜻의 "초월수"라 부릅니다.',
  },
  {
    id: 'nl-126',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '황금비·수열·초월수의 비밀',
    difficulty: '보통',
    question:
      '1882년 독일 수학자 린데만이 "원주율 π는 초월수이다"라는 사실을 증명함으로써, 고대 그리스 시대부터 2,000년 넘게 수많은 수학자들이 도전했던 작도 난제 하나가 "절대 불가능함"이 최종 확정되었습니다. 어떤 문제였을까요?',
    options: [
      '원적 문제 — 눈금 없는 자와 컴퍼스만을 유한 번 사용해 주어진 원과 넓이가 똑같은 정사각형을 작도하는 문제',
      '직각삼각형의 빗변을 이등분하는 문제',
      '정오각형과 정십칠각형을 작도하는 문제',
      '선분을 황금비로 나누는 문제',
    ],
    answer:
      '원적 문제 — 눈금 없는 자와 컴퍼스만을 유한 번 사용해 주어진 원과 넓이가 똑같은 정사각형을 작도하는 문제',
    funFactTitle:
      '2,000년 난제 "원을 정사각형으로 만들기(Squaring the circle)"에 종지부를 찍은 π의 초월성!',
    explanation:
      '반지름이 1인 원의 넓이는 π이므로 넓이가 같은 정사각형의 한 변은 √π가 되어야 합니다. 그러나 자와 컴퍼스로는 사칙연산과 제곱근(대수적 수)만 작도할 수 있고 초월수인 √π는 절대 작도할 수 없음이 증명되었습니다.',
  },
  {
    id: 'nl-127',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '황금비·수열·초월수의 비밀',
    difficulty: '보통',
    question:
      '은행이 1년에 100% 이자를 줄 때, 1년에 한 번 주면 2배가 되지만 1년을 무한히 잘게 쪼개어 연속 복리로 이자를 계산(lim(1 + 1/n)ⁿ)하면 원금의 약 2.71828배로 수렴한다. 야코프 베르누이가 복리 계산에서 처음 발견한 이 상수를 자연로그의 밑 또는 "자연상수 ㅁ"라고 부른다.',
    options: ['e', 'i', 'π', 'φ'],
    answer: 'e',
    acceptedAnswers: ['e', 'E', '자연상수 e'],
    funFactTitle:
      '은행 복리 이자 계산에서 태어난 미적분학의 주인공, 자연상수 e ≈ 2.71828!',
    explanation:
      '1683년 야코프 베르누이가 복리 이자의 주기를 무한히 쪼개면 돈이 무한대로 불어나는 것이 아니라 2.718281828…이라는 일정한 극한값에 멈춘다는 것을 발견했고, 이후 레온하르트 오일러가 기호 e로 정립했습니다.',
  },
  {
    id: 'nl-128',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '황금비·수열·초월수의 비밀',
    difficulty: '보통',
    question:
      '자연상수 e를 밑으로 하는 지수함수 f(x) = eˣ가 미적분학에서 가장 사랑받는 독보적인 함수인 이유는?',
    options: [
      '아무리 미분하거나 적분해도(적분상수 제외) 자기 자신(eˣ)의 모양이 전혀 변하지 않는 유일한 함수(상수배 제외)이기 때문에',
      '그래프가 항상 직선으로만 그려지기 때문에',
      'x에 어떤 자연수를 넣어도 항상 정수가 나오기 때문에',
      '주기가 2π인 삼각함수와 그래프가 완전히 겹치기 때문에',
    ],
    answer:
      '아무리 미분하거나 적분해도(적분상수 제외) 자기 자신(eˣ)의 모양이 전혀 변하지 않는 유일한 함수(상수배 제외)이기 때문에',
    funFactTitle: '미분해도 eˣ, 또 미분해도 eˣ! 미분 연산의 불사조!',
    explanation:
      '함수 y = eˣ 위의 임의의 점에서의 접선의 기울기(도함수)는 그 점의 함숫값 eˣ와 정확히 일치합니다. 이 성질 덕분에 세포 분열, 방사성 동위원소 반감기, 열 냉각 등 자연계의 모든 변화 방정식에 e가 등장합니다.',
  },
  {
    id: 'nl-129',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '황금비·수열·초월수의 비밀',
    difficulty: '쉬움',
    question:
      '실수는 제곱하면 항상 0 이상이 되지만, 제곱하여 "-1"이 되는(i² = -1) 상상의 단위 수 i = √-1를 데카르트가 붙인 이름(Imaginary number)에서 유래해 "ㅁ수"라고 부른다.',
    options: ['허', '실', '소', '정'],
    answer: '허',
    acceptedAnswers: ['허', '허수'],
    funFactTitle:
      '"상상의 수(허수, i)"라 불렸지만 오늘날 양자역학과 전기공학의 필수 기둥!',
    explanation:
      '데카르트는 x² = -1의 해가 현실에 존재하지 않는 상상의 수라며 "Imaginary number(허수)"라고 불렀지만, 가우스와 오일러가 복소평면을 정립한 뒤 오늘날 교류 회로, 신호 처리, 양자역학 파동방정식에 없어서는 안 될 핵심 수가 되었습니다.',
  },
  {
    id: 'nl-130',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '황금비·수열·초월수의 비밀',
    difficulty: '보통',
    question:
      '물리학자 리처드 파인만이 "수학에서 가장 놀라운 보석"이라 극찬한 공식으로, 서로 전혀 다른 영역에서 탄생한 다섯 개의 기본 상수(e, i, π, 1, 0)가 단 하나의 간결한 등식으로 묶이는 "세상에서 가장 아름다운 수식"은?',
    options: [
      '오일러 항등식: eⁱπ + 1 = 0',
      '피타고라스 정리: a² + b² = c²',
      '근의 공식: x = (-b ± √(b²-4ac)) ÷ 2a',
      '등차수열 합 공식: Sₙ = n(a+l) ÷ 2',
    ],
    answer: '오일러 항등식: eⁱπ + 1 = 0',
    funFactTitle:
      '미적분의 e, 기하학의 π, 대수학의 i, 곱셈의 1, 덧셈의 0이 한자리에!',
    explanation:
      '오일러 공식 eⁱθ = cos θ + i·sin θ에 θ = π를 대입하면 eⁱπ + 1 = 0이 됩니다. 해석학(e), 기하학(π), 복소대수학(i), 산술의 항등원(1, 0)과 덧셈·곱셈·거듭제곱·등호가 한 줄에 어우러진 인류 지성의 걸작입니다.',
  },
  {
    id: 'nl-131',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '황금비·수열·초월수의 비밀',
    difficulty: '보통',
    question:
      '오일러의 다면체 정리에서 정육면체, 정사면체, 정십이면체, 축구공 모양 등 구멍이 뚫리지 않은 모든 볼록 다면체에 대해 "꼭짓점의 수(V) - 모서리의 수(E) + 면의 수(F)"를 계산하면 항상 얼마가 나올까요?',
    options: ['2', '0', '1', '4'],
    answer: '2',
    funFactTitle:
      'V - E + F = 2! 어떤 볼록 다면체도 절대 벗어나지 못하는 불변의 수 2!',
    explanation:
      '예를 들어 정육면체는 꼭짓점 8개 - 모서리 12개 + 면 6개 = 2이고, 정사면체도 꼭짓점 4개 - 모서리 6개 + 면 4개 = 2입니다. 이 불변량 2(오일러 지표)는 현대 위상수학(Topology)을 탄생시킨 출발점이 되었습니다.',
  },
  {
    id: 'nl-132',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '황금비·수열·초월수의 비밀',
    difficulty: '보통',
    question:
      '고대 그리스의 플라톤이 우주 만물을 구성하는 원소와 대응시킨 "정다면체(모든 면이 합동인 정다각형이고 각 꼭짓점에 모이는 면의 수가 같은 입체도형)"는 3차원 공간에 오직 ㅁ종류만 존재한다.',
    options: ['5', '4', '6', '8'],
    answer: '5',
    acceptedAnswers: ['5', '5종류', '5개', '오'],
    funFactTitle: '정다각형은 무한히 많지만, 3차원 정다면체는 우주에 딱 5개뿐!',
    explanation:
      '입체의 한 꼭짓점에 모이는 정다각형 내각들의 합이 360도보다 작아야 입체로 접힐 수 있기 때문에, 정삼각형으로 만드는 3종(정사면체·정팔면체·정이십면체), 정사각형 1종(정육면체), 정오각형 1종(정십이면체) 외에는 절대 존재할 수 없습니다.',
  },
  {
    id: 'nl-133',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '황금비·수열·초월수의 비밀',
    difficulty: '보통',
    question:
      '피타고라스 학파는 "우주의 모든 수는 정수의 비(분수, 유리수)로 나타낼 수 있다"고 굳게 믿었습니다. 그러나 한 변의 길이가 1인 정사각형의 대각선 길이가 분수로 나타낼 수 없는 무리수임을 발견하고 큰 충격에 빠져 비밀에 부쳤는데, 인류가 최초로 발견한 이 무리수는?',
    options: ['√2 (약 1.41421356...)', 'π (원주율)', 'e (자연상수)', 'ln 2'],
    answer: '√2 (약 1.41421356...)',
    funFactTitle: '피타고라스 학파를 충격에 빠뜨린 정사각형 대각선의 비밀, √2!',
    explanation:
      '피타고라스 학파의 히파소스는 피타고라스 정리(1² + 1² = c²)에서 나온 대각선 길이 √2가 그 어떤 두 정수의 비(q/p)로도 나타낼 수 없는 무리수임을 귀류법으로 증명해 실수의 새로운 지평을 열었습니다.',
  },
  {
    id: 'nl-134',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '황금비·수열·초월수의 비밀',
    difficulty: '보통',
    question:
      '소설가 베르나르 베르베르의 대표작에 등장해 전 세계적으로 유명해진 수열로, "1 ➔ 11 ➔ 12 ➔ 1121 ➔ 122111 ➔ 112213"처럼 앞 줄에 적힌 숫자와 그 개수를 소리 내어 읽으며 다음 항을 만드는 수열을 존 콘웨이가 분석한 "보고 말하기 수열" 또는 소설 제목을 딴 "ㅁㅁ 수열"이라 부른다.',
    options: ['개미', '나비', '꿀벌', '거미'],
    answer: '개미',
    acceptedAnswers: ['개미', '개미 수열', '개미수열'],
    funFactTitle:
      '복잡한 계산이 아니라 "보이는 대로 읽기(1이 한 개 ➔ 11)"가 정답이었던 개미 수열!',
    explanation:
      '수학 공식을 쓰려 하면 절대 풀리지 않고 어린아이처럼 "1이 1개(11) ➔ 1이 2개(12) ➔ 1이 1개, 2가 1개(1121)"로 읽어야 풀리는 이 수열은 수학자 존 콘웨이가 자릿수 증가 비율(콘웨이 상수 λ ≈ 1.30357)까지 증명한 진짜 수학 수열입니다.',
  },
  {
    id: 'nl-135',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '황금비·수열·초월수의 비밀',
    difficulty: '보통',
    question:
      '고대 그리스의 수학자 제논이 제기한 유명한 역설 중 "아킬레우스와 거북이의 경주"에서, 발 빠른 아킬레우스가 앞서 출발한 거북이를 영원히 따라잡을 수 없다고 주장한 논리를 단번에 해결해 준 현대 수학의 개념은?',
    options: [
      '무한히 많은 양수(1/2 + 1/4 + 1/8 + …)를 더하더라도 그 합(무한등비급수)은 무한대가 아니라 유한한 값(1)으로 수렴한다는 극한 개념',
      '거북이의 속도가 시간의 제곱에 반비례해 음수가 된다는 개념',
      '공간은 정수 단위로만 나눌 수 있고 소수점으로는 나눌 수 없다는 개념',
      '두 물체의 거리는 허수로 측정해야 한다는 개념',
    ],
    answer:
      '무한히 많은 양수(1/2 + 1/4 + 1/8 + …)를 더하더라도 그 합(무한등비급수)은 무한대가 아니라 유한한 값(1)으로 수렴한다는 극한 개념',
    funFactTitle:
      '무한 번 더해도 걸리는 총시간은 딱 1초! 제논의 역설을 깬 무한급수의 수렴!',
    explanation:
      '제논은 이동 구간을 무한 개의 단계로 쪼개면 걸리는 시간도 무한할 것이라 생각했지만, 1/2 + 1/4 + 1/8 + 1/16 + … = 1처럼 무한히 쪼개진 시간의 총합이 유한한 시간에 수렴하므로 아킬레우스는 거북이를 가볍게 추월합니다.',
  },
  {
    id: 'nl-136',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '황금비·수열·초월수의 비밀',
    difficulty: '보통',
    question:
      '끝없이 반복되는 순환소수 "0.99999… (0.999…)"와 정수 "1"의 크기를 비교하면, 수학적으로 두 수는 오차 없이 완전히 ㅁㅁ.',
    options: ['같다', '다르다', '1이 더 크다', '비교할 수 없다'],
    answer: '같다',
    acceptedAnswers: ['같다', '동일하다', '일치한다', '='],
    funFactTitle:
      '0.999…는 1보다 아주 조금 작은 수가 아니라 1과 100% 똑같은 수!',
    explanation:
      '1/3 = 0.333…의 양변에 3을 곱하면 1 = 0.999…가 되며, 무한등비급수의 합 공식(0.9 ÷ (1 - 0.1) = 0.9 ÷ 0.9 = 1)으로도 두 수는 한 치의 틈도 없는 완전히 동일한 실수(1의 또 다른 십진 표기)입니다.',
  },
  {
    id: 'nl-137',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '황금비·수열·초월수의 비밀',
    difficulty: '매니아',
    question:
      '1735년 28세의 레온하르트 오일러가 단숨에 해결해 당대 수학계를 깜짝 놀라게 한 "바젤 문제(Basel problem)"로, 자연수의 제곱의 역수를 무한히 더한 값(1 + 1/2² + 1/3² + 1/4² + …)에는 뜻밖에도 원과 아무 상관이 없어 보이는 이 상수가 등장합니다. 정확한 합은 무엇일까요?',
    options: [
      'π²/6 (원주율 파이의 제곱을 6으로 나눈 값!)',
      '2e (자연상수의 2배)',
      '√2',
      '정확히 2',
    ],
    answer: 'π²/6 (원주율 파이의 제곱을 6으로 나눈 값!)',
    funFactTitle:
      '자연수 제곱의 역수를 끝없이 더했더니 원주율 π²/6이 튀어나오다!',
    explanation:
      '요한 베르누이를 비롯한 당대 최고의 수학자들이 수십 년간 풀지 못한 1 + 1/2² + 1/3² + …의 합을 오일러가 사인 함수(sin x)의 테일러 급수 인수분해를 이용해 π²/6 ≈ 1.644934임을 밝혀내며 세계적 명성을 얻었습니다.',
  },
  {
    id: 'nl-138',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '황금비·수열·초월수의 비밀',
    difficulty: '보통',
    question:
      '영국의 해안선이나 눈송이(코흐 곡선), 고사리 잎처럼 일부분을 확대해도 전체의 복잡한 모양이 똑같이 되풀이되어, 길이나 차원을 1차원(선)·2차원(면) 같은 정수가 아닌 "1.26차원" 같은 소수(분수) 차원으로 측정하는 기하학 구조를 브누아 만델브로가 무엇이라 이름 붙였을까요?',
    options: [
      '프랙탈(Fractal)',
      '모자이크(Mosaic)',
      '포물선(Parabola)',
      '사이클로이드(Cycloid)',
    ],
    answer: '프랙탈(Fractal)',
    funFactTitle:
      '1차원 선과 2차원 면 사이의 "1.26차원" 세계, 프랙탈(Fractal)!',
    explanation:
      '라틴어 프락투스(Fractus, 부서진·쪼개진)에서 유래한 프랙탈은 작은 구조가 전체 구조와 닮은 자기유사성(Self-similarity)을 가지며, 해안선·번개·혈관·브로콜리 등 자연의 복잡한 형태를 수학으로 설명합니다.',
  },
  {
    id: 'nl-139',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '황금비·수열·초월수의 비밀',
    difficulty: '보통',
    question:
      '신문, 인구 통계, 세무 회계 장부 등에 등장하는 자연스러운 수치 데이터들의 "맨 첫째 자리 숫자(1~9)" 분포를 조사하면 1부터 9가 각각 11.1%씩 고르게 나오는 것이 아니라, 숫자 "ㅁ"로 시작하는 수가 전체의 약 30.1%로 가장 많이 나온다는 통계 법칙을 "벤포드의 법칙(Benford\'s law)"이라 한다.',
    options: ['1', '5', '7', '9'],
    answer: '1',
    acceptedAnswers: ['1', '일'],
    funFactTitle:
      '회계 장부 조작과 선거 부정까지 잡아내는 첫째 자리 숫자 "1(30.1%)"의 법칙!',
    explanation:
      '숫자가 100에서 200으로 두 배가 되려면 1로 시작하는 구간을 한참 지나야 하지만, 800에서 900은 금방 지나가기 때문에 로그 스케일(P(d) = log₁₀(1 + 1/d))에 따라 첫 숫자가 1일 확률이 30.1%, 2일 확률이 17.6%, 9일 확률은 4.6%에 불과합니다.',
  },
  {
    id: 'nl-140',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '수학 천재들과 거대 수의 일화',
    difficulty: '쉬움',
    question:
      '"수학의 왕" 카를 프리드리히 가우스가 9살 초등학생 시절, 선생님이 1부터 100까지의 자연수를 모두 더하라는 문제를 내자 1+100=101, 2+99=101 …이 총 50쌍 있다는 것을 발견하고 몇 초 만에 정답 ㅁㅁㅁㅁ을 적어 내어 선생님을 깜짝 놀라게 했다.',
    options: ['5050', '4950', '5000', '5150'],
    answer: '5050',
    acceptedAnswers: ['5050', '5,050'],
    funFactTitle:
      '9살 소년 가우스가 발견한 등차수열 합의 공식, 101 × 50 = 5050!',
    explanation:
      '처음 수(1)와 끝 수(100)를 더한 101이 총 50쌍 있으므로 101 × 50 = 5050임을 단숨에 알아낸 이 일화는 오늘날 고등학교 등차수열의 합 공식 Sₙ = n(a+l) ÷ 2의 가장 유명한 원형입니다.',
  },
  {
    id: 'nl-141',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '수학 천재들과 거대 수의 일화',
    difficulty: '보통',
    question:
      '영국 수학자 G. H. 하디 교수가 병원에 입원한 인도 천재 수학자 스리니바사 라마누잔을 병문안 와서 "오늘 타고 온 택시 번호가 ㅁㅁㅁㅁ였는데 참 따분한 숫자더군"이라 하자, 라마누잔은 즉시 "아닙니다! 그 수는 두 양의 세제곱수의 합으로 나타낼 수 있는 두 가지 방법을 가진 가장 작은 수(1³ + 12³ = 9³ + 10³)입니다!"라고 답했다.',
    options: ['1729', '1024', '2520', '6174'],
    answer: '1729',
    acceptedAnswers: ['1729'],
    funFactTitle:
      '모든 자연수가 라마누잔의 개인적인 친구였던 전설의 "택시 수(Taxicab number) 1729"!',
    explanation:
      '1³ + 12³ = 1 + 1728 = 1729이고 동시에 9³ + 10³ = 729 + 1000 = 1729입니다. 이 일화 이후 수학계에서는 서로 다른 n가지 방법으로 두 세제곱수의 합이 되는 가장 작은 수를 "택시 수 Ta(n)" 또는 "하디-라마누잔 수"라고 부릅니다.',
  },
  {
    id: 'nl-142',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '수학 천재들과 거대 수의 일화',
    difficulty: '쉬움',
    question:
      '고대 그리스의 수학자이자 알렉산드리아 도서관장이었던 에라토스테네스가 고안한 소수(Prime number) 판별법으로, 2를 남기고 2의 배수를 모두 지우고, 3을 남기고 3의 배수를 모두 지우는 식으로 합성수를 걸러내어 소수만 남기는 방법의 이름은?',
    options: [
      '에라토스테네스의 체(Sieve of Eratosthenes)',
      '유클리드의 호제법',
      '아폴로니우스의 원',
      '디오판토스의 방정식',
    ],
    answer: '에라토스테네스의 체(Sieve of Eratosthenes)',
    funFactTitle:
      '가루를 체(Sieve)로 쳐서 굵은 합성수를 걸러내고 순수한 소수만 남긴다!',
    explanation:
      '예를 들어 1부터 100까지의 소수를 찾을 때 √100 = 10 이하의 소수인 2, 3, 5, 7의 배수들만 차례로 지워 내면 마치 체로 걸러낸 것처럼 25개의 소수만 깔끔하게 남게 됩니다.',
  },
  {
    id: 'nl-143',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '수학 천재들과 거대 수의 일화',
    difficulty: '보통',
    question:
      '에라토스테네스는 소수 체뿐만 아니라 기원전 240년경 이집트 알렉산드리아와 시에네(아스완) 두 도시 사이의 거리와 하짓날 정오 해시계 그림자 각도 차이(7.2도 = 원 360도의 1/50)만을 이용해 무엇을 놀라울 정도로 정확하게 계산해 냈을까요?',
    options: [
      '지구의 전체 둘레 길이 (약 40,000km에 매우 근접하게 계산!)',
      '지구에서 태양까지의 거리',
      '달의 무게와 부피',
      '이집트 피라미드의 총 돌 개수',
    ],
    answer: '지구의 전체 둘레 길이 (약 40,000km에 매우 근접하게 계산!)',
    funFactTitle:
      '막대기 하나와 7.2도 각도만으로 2,200년 전에 지구 둘레를 잰 에라토스테네스!',
    explanation:
      '하짓날 시에네에서는 우물 바닥까지 햇빛이 수직으로 비치는데 알렉산드리아에서는 막대 그림자 각도가 7.2도(360°/50) 기울어진다는 사실을 이용해 두 도시 거리에 50을 곱하여 지구 둘레를 구했습니다.',
  },
  {
    id: 'nl-144',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '수학 천재들과 거대 수의 일화',
    difficulty: '보통',
    question:
      '기원전 3세기 고대 그리스의 아르키메데스가 시라쿠사의 왕 히에론 2세에게 바친 논문 『모래알을 세는 사람(The Sand Reckoner)』을 집필한 목적은 무엇이었을까요?',
    options: [
      '"세상의 모래알 수는 무한해서 셀 수 없다"는 통념을 깨고, 우주 전체를 모래알로 가득 채워도 자신이 고안한 큰 수 표기법(10⁶³개 이하)으로 충분히 셀 수 있음을 증명하기 위해',
      '시칠리아 해변의 모래를 팔아 얻을 수 있는 세금을 계산하기 위해',
      '모래시계를 가장 정확하게 만드는 모래 크기를 찾기 위해',
      '바닷물의 부력과 모래의 무게 비율을 구하기 위해',
    ],
    answer:
      '"세상의 모래알 수는 무한해서 셀 수 없다"는 통념을 깨고, 우주 전체를 모래알로 가득 채워도 자신이 고안한 큰 수 표기법(10⁶³개 이하)으로 충분히 셀 수 있음을 증명하기 위해',
    funFactTitle:
      '그리스 숫자 1만(Myriad)의 한계를 넘어 우주를 가득 채운 모래알(10⁶³개)을 세어 보인 아르키메데스!',
    explanation:
      '당시 그리스 숫자는 만(Myriad, 10⁴)이 가장 큰 단위였으나, 아르키메데스는 만의 만 배(10⁸)를 새로운 단위로 삼아 거듭제곱 체계를 확장함으로써 우주 전체를 모래로 채워도 10⁶³개 미만임을 수학적으로 계산해 냈습니다.',
  },
  {
    id: 'nl-145',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '수학 천재들과 거대 수의 일화',
    difficulty: '보통',
    question:
      '20세기 독일의 대수학자 다비드 힐베르트가 "무한집합(가산 무한)"의 기묘한 성질을 쉽게 설명하기 위해 제안한 사고실험인 "힐베르트의 무한 호텔"에서, 무한 개의 객실(1호, 2호, 3호...)이 모두 만실일 때 새로운 손님 1명이 찾아오면 어떻게 빈방을 만들어 줄 수 있을까요?',
    options: [
      '모든 n호실 투숙객에게 바로 옆방인 (n+1)호실로 한 칸씩 옮겨 달라고 안내하면 1호실이 비게 된다 (∞ + 1 = ∞)',
      '마지막 끝 번호 방에 있는 손님을 내보내야만 들어갈 수 있다',
      '홀수 방 손님과 짝수 방 손님의 방을 서로 맞바꾸면 빈방이 생긴다',
      '무한 호텔이라도 만실이면 절대 새 손님을 받을 수 없다',
    ],
    answer:
      '모든 n호실 투숙객에게 바로 옆방인 (n+1)호실로 한 칸씩 옮겨 달라고 안내하면 1호실이 비게 된다 (∞ + 1 = ∞)',
    funFactTitle:
      '만실인데도 무한 명의 새 손님까지 더 받을 수 있는 힐베르트의 무한 호텔!',
    explanation:
      '유한한 호텔에서는 만실이면 새 손님을 받을 수 없지만, 객실이 무한 개이면 n → n+1로 옮겨 1명을 받거나, 심지어 무한 명의 새 손님이 와도 기존 손님을 모두 n → 2n(짝수 방)으로 옮기면 무한 개의 홀수 방이 통째로 비게 됩니다.',
  },
  {
    id: 'nl-146',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '수학 천재들과 거대 수의 일화',
    difficulty: '보통',
    question:
      '1 뒤에 0이 100개 붙은 거대한 수(10¹⁰⁰)를 가리키는 수학 용어로, 1920년 미국 수학자 에드워드 카스너가 9살 조카 밀턴 시로타에게 이름을 지어 달라고 해서 탄생했으며 훗날 세계적인 검색엔진 기업 "Google(구글)"의 어원이 된 단어는 ㅁㅁ이다.',
    options: ['구골', '구글', '센틸리온', '아승기'],
    answer: '구골',
    acceptedAnswers: ['구골', 'Googol', 'googol'],
    funFactTitle:
      '9살 꼬마가 지은 10¹⁰⁰ "구골(Googol)"과 도메인 오타에서 탄생한 "구글(Google)"!',
    explanation:
      '스탠퍼드 대학원생이던 래리 페이지와 세르게이 브린은 방대한 인터넷 정보를 모두 색인하겠다는 뜻으로 검색엔진 이름을 "Googol(구골)"로 지으려 했으나, 동료가 도메인 검색 창에 철자를 실수로 "Google.com"이라 입력한 것이 마음에 들어 그대로 회사 이름이 되었습니다.',
  },
  {
    id: 'nl-147',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '수학 천재들과 거대 수의 일화',
    difficulty: '보통',
    question:
      '구골(10¹⁰⁰)이 1 뒤에 0이 100개 붙은 수라면, 1 뒤에 0이 "구골 개(10¹⁰⁰개)" 붙은 수인 10의 구골제곱(10의 10¹⁰⁰제곱)을 가리키는 이름은 무엇일까요?(구글 본사 캠퍼스의 별명이기도 함)',
    options: [
      '구골플렉스(Googolplex)',
      '구골맥스(Googolmax)',
      '메가구골(Megagoogol)',
      '하이퍼구골(Hypergoogol)',
    ],
    answer: '구골플렉스(Googolplex)',
    funFactTitle:
      '우주 전체의 원자 수(10⁸⁰개)에 0을 하나씩 적어도 절대 다 적을 수 없는 수, 구골플렉스!',
    explanation:
      '관측 가능한 우주 전체에 있는 원자 수가 약 10⁸⁰개에 불과하기 때문에, 우주 모든 원자에 0을 하나씩 인쇄해도 구골(10¹⁰⁰) 개의 0을 가진 구골플렉스를 일반 십진수로 다 적는 것은 물리적으로 불가능합니다.',
  },
  {
    id: 'nl-148',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '수학 천재들과 거대 수의 일화',
    difficulty: '매니아',
    question:
      '구골플렉스보다도 비교할 수 없을 만큼 거대하여 "수학적 증명에서 실제로 의미 있게 사용된 가장 큰 유한한 수"로 기네스북에 등재되었던 수로, 램지 이론(초입방체 그래프 채색 문제)의 상한값으로 제시된 수는?',
    options: [
      "그레이엄 수(Graham's number)",
      "아보가드로 수(Avogadro's number)",
      '에딩턴 수(Eddington number)',
      '섀넌 수(Shannon number)',
    ],
    answer: "그레이엄 수(Graham's number)",
    funFactTitle:
      '일반 거듭제곱으로도 표기할 수 없어 커누스 윗화살표(↑↑↑↑) 64단계로 정의하는 그레이엄 수!',
    explanation:
      '1977년 수학자 로널드 그레이엄이 발표한 그레이엄 수(G₆₄)는 너무나 거대해서 그 자릿수를 머릿속에 전부 기억하려고 하면 뇌의 정보 밀도가 한계를 넘어 블랙홀로 붕괴할 것이라는 농담 반 진담 반의 물리학 계산이 유명합니다.',
  },
  {
    id: 'nl-149',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '수학 천재들과 거대 수의 일화',
    difficulty: '쉬움',
    question:
      '동양의 큰 수 단위(만진법, 10⁴배씩 증가)는 일 ➔ 십 ➔ 백 ➔ 천 ➔ 만(10⁴) ➔ 억(10⁸) ➔ 조(10¹²) 순서로 커진다. 그렇다면 "조(兆)" 바로 다음에 오는 10¹⁶(1만 조)의 단위는 ㅁ이다.',
    options: ['경', '해', '자', '양'],
    answer: '경',
    acceptedAnswers: ['경', '京'],
    funFactTitle:
      '만·억·조·경·해·자·양·구·간·정·재·극! 4자리마다 올라가는 동양의 큰 수 단위!',
    explanation:
      '1조(10¹²)의 1만 배는 1경(京, 10¹⁶)이고, 1경의 1만 배는 1해(垓, 10²⁰)입니다. 슈퍼컴퓨터의 연산 속도(페타플롭스·엑사플롭스)나 천문학적 거리를 나타낼 때 실제로 경과 해 단위가 쓰입니다.',
  },
  {
    id: 'nl-150',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '수학 천재들과 거대 수의 일화',
    difficulty: '보통',
    question:
      '동양의 큰 수 단위 중 불교 경전(화엄경 등)에서 유래한 초거대 수 단위인 "항하사(恒河沙, 10⁵²)"는 본래 무엇의 개수에 비유하여 만들어진 이름일까요?',
    options: [
      '인도 갠지스강(항하, 恒河)에 있는 모든 모래알(沙)의 수',
      '밤하늘 은하수에 떠 있는 모든 별의 수',
      '히말라야산맥에 내리는 눈송이의 수',
      '태평양 바다의 물방울 수',
    ],
    answer: '인도 갠지스강(항하, 恒河)에 있는 모든 모래알(沙)의 수',
    funFactTitle:
      '"갠지스강(항하)의 모래알(사)만큼이나 많은 수", 항하사(10⁵²)!',
    explanation:
      '항하(恒河)는 인도 갠지스강의 한자 음역어이고 사(沙)는 모래를 뜻합니다. 부처님의 설법에서 헤아릴 수 없이 많은 수를 "갠지스강의 모래알 수(항하사)"에 비유한 것이 동양 산학서 『산학계몽』을 거쳐 10⁵²의 정식 수 단위가 되었습니다.',
  },
  {
    id: 'nl-151',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '수학 천재들과 거대 수의 일화',
    difficulty: '보통',
    question:
      '우리가 일상에서 "도저히 이해할 수 없거나 미스터리한 일"을 뜻할 때 쓰는 네 글자 한자어 "ㅁㅁㅁㅁ"는 본래 동양의 큰 수 단위에서 나유타(10⁶⁰)의 만 배인 "10⁶⁴"을 가리키는 실제 숫자 단위이며, 그 다음 마지막 단위가 "무량대수(10⁶⁸)"이다.',
    options: ['불가사의', '아승기', '항하사', '일취월장'],
    answer: '불가사의',
    acceptedAnswers: ['불가사의', '不可思議'],
    funFactTitle:
      '"불가사의(不可思議)"는 미스터리가 아니라 10⁶⁴을 뜻하는 진짜 숫자 단위!',
    explanation:
      '"마음으로 생각할 수도 없고 말로 의논할 수도 없다"는 뜻의 불가사의(不可思議)는 항하사(10⁵²) ➔ 아승기(10⁵⁶) ➔ 나유타(10⁶⁰) 다음에 오는 10⁶⁴의 수 단위이며, 그 위가 10⁶⁸인 무량대수(無量大數)입니다.',
  },
  {
    id: 'nl-152',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '수학 천재들과 거대 수의 일화',
    difficulty: '보통',
    question:
      '반대로 1보다 작은 소수점 아래의 동양 전통 단위에서 야구 타율 등에 쓰이는 "할(0.1) ➔ 푼(0.01) ➔ 리(0.001) ➔ 모(0.0001)"가 계속 작아지다 보면 불교에서 유래한 아주 짧은 순간의 단위가 나옵니다. 다음 중 10⁻¹⁶과 10⁻¹⁸을 뜻하는 실제 소수 단위로 짝지어진 것은?',
    options: [
      '순식(瞬息, 눈 깜짝하고 숨 한번 쉴 사이)과 찰나(刹那, 지극히 짧은 순간)',
      '촌각(寸刻)과 경각(頃刻)',
      '일각(一刻)과 반시(半時)',
      '미미(微微)와 소소(小小)',
    ],
    answer:
      '순식(瞬息, 눈 깜짝하고 숨 한번 쉴 사이)과 찰나(刹那, 지극히 짧은 순간)',
    funFactTitle:
      '"순식간"과 "찰나"도 모두 10⁻¹⁶과 10⁻¹⁸을 뜻하는 진짜 수학 소수 단위!',
    explanation:
      '동양의 작은 수 단위는 분(할)·리(푼)·모·사·홀·미·섬·사·진·애·묘·막·모호·준순·수유·순식(10⁻¹⁶우리가 쓰는 "순식간")·탄지(10⁻¹⁷, 손가락 한번 튕길 사이)·찰나(10⁻¹⁸)·육덕·허공·청정(10⁻²¹)으로 이어집니다.',
  },
  {
    id: 'nl-153',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '수학 천재들과 거대 수의 일화',
    difficulty: '보통',
    question:
      '고대 인도의 세타(Sissa)가 발명한 체스(차투랑가)에 감탄한 왕이 소원을 말하라고 하자, "체스판 첫째 칸에 밀알 1톨, 둘째 칸에 2톨, 셋째 칸에 4톨처럼 64번째 칸까지 앞 칸의 두 배씩 밀알을 주십시오"라고 청했습니다. 이 밀알의 총개수(1 + 2 + 2² + … + 2⁶³)는 얼마일까요?',
    options: [
      '2⁶⁴ - 1 (약 1,844경 6,744조 톨로 전 세계 밀 생산량의 수천 년 치에 해당!)',
      '64 × 2 = 128톨',
      '64 × 64 = 4,096톨',
      '약 100만 톨',
    ],
    answer:
      '2⁶⁴ - 1 (약 1,844경 6,744조 톨로 전 세계 밀 생산량의 수천 년 치에 해당!)',
    funFactTitle:
      '처음엔 1톨, 2톨, 4톨이지만 64칸이 되면 1,844경 톨로 폭발하는 기하급수의 위력!',
    explanation:
      '등비수열의 합 공식에 의해 1 + 2 + 4 + … + 2⁶³ = 2⁶⁴ - 1 = 18,446,744,073,709,551,615톨이 됩니다. 이는 무게로만 수천억 톤에 달해 "기하급수적 증가(Exponential growth)"의 무서움을 보여주는 대표적 일화입니다.',
  },
  {
    id: 'nl-154',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '수학 천재들과 거대 수의 일화',
    difficulty: '보통',
    question:
      '17세기 프랑스의 법률가이자 아마추어 수학자가 디오판토스의 『산술(Arithmetica)』 책 여백에 "n이 3 이상의 정수일 때 xⁿ + yⁿ = zⁿ을 만족하는 양의 정수 x, y, z는 존재하지 않는다. 나는 경이로운 증명법을 발견했으나 여백이 좁아 적지 않는다"고 남긴 뒤 무려 350년 넘게 풀리지 않다가 1994년 앤드루 와일스가 증명한 난제는 "ㅁㅁㅁ의 마지막 정리"이다.',
    options: ['페르마', '가우스', '푸앵카레', '오일러'],
    answer: '페르마',
    acceptedAnswers: ['페르마', '페르마의 마지막 정리', 'Fermat'],
    funFactTitle:
      '"나는 경이로운 증명을 발견했으나 책 여백이 부족해 적지 않는다!" 358년 세기의 난제!',
    explanation:
      '1637년경 페르마가 남긴 이 짧은 메모 하나 때문에 350년 동안 당대 최고의 수학자들이 매달렸고, 그 과정에서 현대 대수기하학과 정수론이 눈부시게 발전한 끝에 1994년 영국 수학자 앤드루 와일스가 타원곡선과 모듈러성 정리를 통해 최종 증명했습니다.',
  },
  {
    id: 'nl-155',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '수학 천재들과 거대 수의 일화',
    difficulty: '보통',
    question:
      '고대 그리스 수학자 디오판토스의 묘비에는 그의 일생이 분수 수수께끼로 적혀 있습니다. "일생의 1/6은 소년이었고, 1/12 뒤에 수염이 자랐으며, 1/7 뒤에 결혼해 5년 뒤 아들을 얻었으나, 아들은 아버지 생애의 정확히 절반(1/2)만 살고 세상을 떠났고, 디오판토스는 슬픔 속에 4년을 더 살다 눈을 감았다." 디오판토스는 몇 세까지 살았을까요?',
    options: ['84세', '72세', '60세', '96세'],
    answer: '84세',
    funFactTitle:
      '묘비명마저 일차방정식 문제로 남긴 대수학의 아버지 디오판토스(84세)!',
    explanation:
      '일생을 x세라 하면 x/6 + x/12 + x/7 + 5 + x/2 + 4 = x입니다. 분모 6, 12, 7, 2의 최소공배수가 바로 84이므로 계산해 보면 x = 84세(결혼 33세, 아들 출생 38세, 아들 사망 80세)가 깔끔하게 나옵니다.',
  },
  {
    id: 'nl-156',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '수학 천재들과 거대 수의 일화',
    difficulty: '보통',
    question:
      '19세의 가우스가 1796년 눈금 없는 자와 컴퍼스만으로 작도할 수 있음을 증명해 고대 그리스 이후 2,000년 만에 정다각형 작도 역사를 새로 썼고, 스스로 너무나 자랑스러워해 자신의 묘비에까지 새겨 달라고 유언한 정다각형은?',
    options: [
      '정17각형(정십칠각형, Heptadecagon)',
      '정7각형(정칠각형)',
      '정9각형(정구각형)',
      '정11각형(정십일각형)',
    ],
    answer: '정17각형(정십칠각형, Heptadecagon)',
    funFactTitle:
      '가우스가 평생 철학자 대신 수학자의 길을 걷게 만든 19살의 기적, 정17각형 작도!',
    explanation:
      '고대 그리스 이후 자와 컴퍼스로 작도 가능한 홀수 정다각형은 정3각형과 정5각형뿐이라 여겨졌으나, 19세의 가우스는 페르마 소수(2의 2ⁿ제곱 + 1, 즉 3, 5, 17, 257, 65537)각형이 작도 가능함을 증명해 수학사의 전설이 되었습니다.',
  },
  {
    id: 'nl-157',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '수학 천재들과 거대 수의 일화',
    difficulty: '보통',
    question:
      '18세기 스위스의 대수학자 레온하르트 오일러가 동프로이센 쾨니히스베르크 시의 프레겔강에 놓인 "7개의 ㅁㅁ"를 한 번씩만 모두 건너서 제자리로 돌아올 수 있는가라는 시민들의 퍼즐을 홀수점·짝수점 개념으로 불가능함을 증명하면서 오늘날의 "그래프 이론(한붓그리기)"과 "위상수학"이 탄생했다.',
    options: ['다리', '성문', '풍차', '시계탑'],
    answer: '다리',
    acceptedAnswers: ['다리', '교량', '7개의 다리'],
    funFactTitle:
      '"쾨니히스베르크의 7개의 다리" 산책 퍼즐에서 탄생한 현대 네트워크·그래프 이론!',
    explanation:
      '오일러는 땅의 넓이나 다리 길이는 중요하지 않고 점(정점)에 연결된 선(간선)의 개수만 중요하다는 사실을 깨달았습니다. 연결된 선이 홀수 개인 점(홀수점)이 0개이거나 2개일 때만 한붓그리기가 가능한데, 쾨니히스베르크는 4개 지점이 모두 홀수점(3, 3, 3, 5)이어서 불가능함을 증명했습니다.',
  },
  {
    id: 'nl-158',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '수학 천재들과 거대 수의 일화',
    difficulty: '보통',
    question:
      '지도 위의 어떤 복잡한 나라나 행정구역들을 색칠할 때, 서로 맞닿은 이웃 지역끼리만 다른 색으로 구분한다면 최소 몇 가지 색깔만 있으면 세상 모든 평면 지도를 완벽하게 색칠할 수 있을까요?(1976년 컴퓨터를 동원해 최초로 증명된 정리)',
    options: [
      '4가지 색 (4색 정리, Four color theorem)',
      '3가지 색',
      '5가지 색',
      '7가지 색',
    ],
    answer: '4가지 색 (4색 정리, Four color theorem)',
    funFactTitle:
      '세상에서 가장 복잡한 세계지도도 단 4가지 색연필이면 구분 완료!',
    explanation:
      '1852년 프랜시스 구드리가 영국 주(County) 지도를 칠하다 발견한 "4색 문제"는 120년 넘게 풀리지 않다가, 1976년 아펠과 하켄이 지도의 모든 경우를 1,936가지 기본 형태로 줄인 뒤 슈퍼컴퓨터로 1,200시간 동안 검증해 증명한 최초의 컴퓨터 보조 증명 정리입니다.',
  },
  {
    id: 'nl-159',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '수학 천재들과 거대 수의 일화',
    difficulty: '보통',
    question:
      '확률론의 유명한 "생일 역설(Birthday Paradox)"에 따르면, 1년은 365일이지만 한 교실에 모인 사람 중에서 "생일(월·일)이 똑같은 사람이 적어도 한 쌍 이상 있을 확률"이 50%(절반)를 넘어서는 데 필요한 최소 인원은 놀랍게도 몇 명뿐일까요?',
    options: [
      '단 23명 (23명이 모이면 같은 생일이 있을 확률이 50.7%, 70명이 모이면 99.9%!)',
      '183명 (365일의 절반)',
      '100명',
      '365명',
    ],
    answer:
      '단 23명 (23명이 모이면 같은 생일이 있을 확률이 50.7%, 70명이 모이면 99.9%!)',
    funFactTitle:
      '교실에 23명만 모여도 생일이 겹치는 친구가 있을 확률이 50.7%!',
    explanation:
      '"나와 생일이 같은 사람"을 찾는 것이 아니라 23명이 서로 만드는 모든 짝꿍 조합(₂₃C₂ = 253쌍) 중에서 단 한 쌍이라도 겹칠 확률을 구하는 것이므로, 직관과 달리 단 23명만 모여도 확률이 50%를 돌파합니다.',
  },
  {
    id: 'nl-160',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '수학 천재들과 거대 수의 일화',
    difficulty: '보통',
    question:
      '"집이 n개 있는데 새가 (n+1)마리 이상 들어간다면, 적어도 하나의 집에는 반드시 2마리 이상의 새가 들어 있다"는 당연해 보이지만 정수론과 조합론 증명의 강력한 무기가 되는 원리를 독일 수학자 디리클레가 정립한 "ㅁㅁㅁ집의 원리"라고 부른다.',
    options: ['비둘기', '제비', '참새', '독수리'],
    answer: '비둘기',
    acceptedAnswers: ['비둘기', '비둘기집', '비둘기집의 원리'],
    funFactTitle:
      '"서울 시민 중 머리카락 개수가 똑같은 사람이 반드시 존재한다"를 증명하는 비둘기집의 원리!',
    explanation:
      '사람의 머리카락 수는 많아야 약 15만~20만 가닥(비둘기집)인데 서울 인구는 900만 명(비둘기)이 넘으므로, 비둘기집의 원리에 의해 머리카락 개수가 한 가닥도 틀리지 않고 정확히 똑같은 서울 시민이 최소 수만 명씩 존재함이 100% 증명됩니다.',
  },
  {
    id: 'nl-161',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '수학 천재들과 거대 수의 일화',
    difficulty: '보통',
    question:
      '미국 TV 게임쇼 진행자 몬티 홀에서 유래한 "몬티 홀 문제"에서, 3개의 문 중 1개 뒤에 자동차가 있고 2개 뒤에 염소가 있을 때 참가자가 문 하나를 고른 뒤 진행자가 남은 두 문 중 염소가 있는 문 하나를 열어 보여 주었습니다. 이때 선택을 다른 닫힌 문으로 바꾸는 것이 유리할까요?',
    options: [
      '선택을 바꾸면 자동차에 당첨될 확률이 1/3에서 2/3로 정확히 2배 높아지므로 무조건 바꾸는 것이 유리하다',
      '남은 문이 2개이므로 바꾸나 안 바꾸나 확률은 50:50(1/2)으로 똑같다',
      '처음 고른 문을 유지하는 것이 당첨 확률이 더 높다',
      '진행자가 열어 준 문을 선택해야 당첨된다',
    ],
    answer:
      '선택을 바꾸면 자동차에 당첨될 확률이 1/3에서 2/3로 정확히 2배 높아지므로 무조건 바꾸는 것이 유리하다',
    funFactTitle:
      '수학 박사들도 틀렸던 직관의 함정, 바꾸면 승률이 1/3 → 2/3로 두 배!',
    explanation:
      '처음에 자동차를 골랐을 확률은 1/3이고 염소를 골랐을 확률은 2/3입니다. 진행자가 나머지 문 중 염소 문을 제거해 주므로, 처음에 염소를 골랐던 2/3의 경우는 문을 바꾸기만 하면 100% 자동차를 타게 되어 바꿀 때의 당첨 확률이 2/3가 됩니다.',
  },
  {
    id: 'nl-162',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '수학 천재들과 거대 수의 일화',
    difficulty: '보통',
    question:
      '20세기 헝가리의 전설적인 방랑 수학자(1913~1996)는 평생 집도 없이 여행 가방 하나만 들고 전 세계 수학자들과 1,500편이 넘는 공동 논문을 썼다. 수학계에서는 그 본인을 0으로, 그와 직접 공동 논문을 쓴 사람을 1로, 1인 사람과 공동 논문을 쓴 사람을 2로 매기는 협력 거리를 그의 이름을 따서 "ㅁㅁㅁㅁ 수"라고 부른다.',
    options: ['에어디시', '힐베르트', '괴델', '튜링'],
    answer: '에어디시',
    acceptedAnswers: ['에어디시', '에르되시', 'Erdos', 'Erdős'],
    funFactTitle:
      '할리우드 배우에게 "케빈 베이컨 지수"가 있다면 수학자에게는 "에어디시 수"가 있다!',
    explanation:
      '500명 이상의 수학자와 직접 공저 논문을 남긴 폴 에어디시와의 공동 연구 연결 고리 단계를 나타내는 "에어디시 수(Erdős number)"는 알베르트 아인슈타인이 2, 빌 게이츠가 4일 정도로 전 세계 과학자들의 자랑스러운 명예 지표로 통합니다.',
  },
  {
    id: 'nl-163',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '수학 천재들과 거대 수의 일화',
    difficulty: '보통',
    question:
      '2000년 미국 클레이 수학연구소(CMI)가 21세기에 해결해야 할 가장 중요한 수학 난제들을 선정하여 문제당 100만 달러(총 700만 달러)의 상금을 내건 "밀레니엄 문제(Millennium Prize Problems)"는 총 몇 문제였을까요?(현재 푸앵카레 추측 1문제만 해결됨)',
    options: [
      '7문제 (리만 가설, P-NP 문제, 푸앵카레 추측, 나비에-스토크스 방정식 등)',
      '10문제',
      '23문제',
      '5문제',
    ],
    answer:
      '7문제 (리만 가설, P-NP 문제, 푸앵카레 추측, 나비에-스토크스 방정식 등)',
    funFactTitle:
      '문제당 100만 달러 상금이 걸린 21세기 수학계의 7대 보스, 밀레니엄 7대 난제!',
    explanation:
      '1900년 다비드 힐베르트가 20세기 수학을 위해 23가지 문제를 제시한 지 100년 뒤인 2000년, 클레이 수학연구소는 7대 밀레니엄 난제를 발표했습니다. 그중 푸앵카레 추측만 러시아 수학자 그리고리 페렐만이 해결(상금과 필즈상 모두 거절)했고 나머지 6개는 여전히 미해결입니다.',
  },
  {
    id: 'nl-164',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '수학 천재들과 거대 수의 일화',
    difficulty: '보통',
    question:
      '노벨상에는 수학 분야가 없는 대신, 4년마다 열리는 세계수학자대회(ICM)에서 만 40세 이하의 가장 뛰어난 업적을 남긴 젊은 수학자(최대 4명)에게 수여하여 "수학계의 노벨상"이라 불리는 최고 권위의 상은 캐나다 수학자의 이름을 딴 "ㅁㅁ상"이다.(2022년 한국계 허준이 교수가 수상)',
    options: ['필즈', '아벨', '울프', '튜링'],
    answer: '필즈',
    acceptedAnswers: ['필즈', '필즈상', 'Fields'],
    funFactTitle:
      '메달 앞면에 아르키메데스의 초상이 새겨진 수학계 최고의 영예, 필즈상!',
    explanation:
      '캐나다 수학자 존 찰스 필즈의 유언으로 1936년 제정된 필즈상은 이미 이룬 업적에 대한 포상뿐 아니라 미래의 더 큰 연구를 격려하기 위해 "만 40세 이하"라는 엄격한 나이 제한을 두고 있으며, 평생의 업적을 기리는 "아벨상"과 함께 수학계 양대 최고 권위 상으로 꼽힙니다.',
  },
  {
    id: 'nl-165',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '수학 천재들과 거대 수의 일화',
    difficulty: '보통',
    question:
      '필즈상 메달의 앞면에는 고대 그리스의 수학자 아르키메데스의 옆모습과 함께 라틴어 문구 "Transire suum pectus mundoque potiri"가 새겨져 있습니다. 이 문구의 뜻은 무엇일까요?',
    options: [
      '"자신의 한계를 뛰어넘어 세상을 붙잡아라(정복하라)"',
      '"기하학을 모르는 자는 이 문으로 들어오지 말라"',
      '"신은 언제나 기하학적으로 사고한다"',
      '"수는 만물의 근원이다"',
    ],
    answer: '"자신의 한계를 뛰어넘어 세상을 붙잡아라(정복하라)"',
    funFactTitle:
      '메달에 수상자 이름 대신 아르키메데스와 격언만 크게 새긴 필즈상의 품격!',
    explanation:
      '필즈는 특정 국가나 개인의 명예보다 순수한 학문적 성취가 돋보이도록 메달 앞면에 아르키메데스와 로마 시인 마닐리우스의 시구 "자신의 한계를 넘어 세상을 파악하라"를 새기고, 수상자의 이름은 메달의 얇은 옆면 테두리에만 작게 새기도록 유언했습니다.',
  },
  {
    id: 'nl-166',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '수학 천재들과 거대 수의 일화',
    difficulty: '보통',
    question:
      '고대 그리스 아테네에 철학 학교 "아카데메이아(Academy)"를 세운 플라톤은 수학을 모든 학문과 철학의 기초로 여겨 학교 정문 현판에 유명한 문구를 새겨 넣었습니다. 어떤 문구였을까요?',
    options: [
      '"기하학을 모르는 자는 이곳에 들어오지 말라"',
      '"모든 길은 로마로 통한다"',
      '"지렛대만 있으면 지구도 들어 올릴 수 있다"',
      '"나는 생각한다, 고로 존재한다"',
    ],
    answer: '"기하학을 모르는 자는 이곳에 들어오지 말라"',
    funFactTitle:
      '플라톤 아카데메이아의 입학 자격 제1조: "기하학(수학)을 아는 자!"',
    explanation:
      '플라톤은 변화무쌍한 감각 세계 너머의 영원불변하는 진리(이데아)를 깨닫기 위해서는 수와 기하학적 추론 훈련이 필수적이라고 믿어 아카데메이아 입구에 이 문구를 걸어 두었습니다.',
  },
  {
    id: 'nl-167',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '수학 천재들과 거대 수의 일화',
    difficulty: '보통',
    question:
      '기원전 300년경 알렉산드리아의 수학자 유클리드(에우클레이데스)가 당대까지의 기하학과 정수론을 23개의 정의, 5개의 공준, 5개의 공리로부터 논리적으로 증명해 총 13권으로 집대성한 책으로, 성경 다음으로 인류 역사상 가장 많이 인쇄·번역된 수학 고전은 『기하학 ㅁㅁ』이다.',
    options: ['원론', '산술', '구장산술', '프린키피아'],
    answer: '원론',
    acceptedAnswers: ['원론', '기하학 원론', '유클리드 원론'],
    funFactTitle:
      '"기하학에는 왕도가 없습니다!" 이집트 왕에게 일침을 날린 유클리드의 『원론』!',
    explanation:
      '이집트의 프톨레마이오스 1세 왕이 『원론』을 공부하다 너무 어렵다며 기하학을 쉽게 배우는 지름길이 없느냐고 묻자, 유클리드는 "폐하, 기하학에는 왕도(Royal road, 임금님 전용 지름길)가 없습니다"라는 불멸의 명언을 남겼습니다.',
  },
  {
    id: 'nl-168',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '수학 천재들과 거대 수의 일화',
    difficulty: '보통',
    question:
      '유클리드는 『원론』 제9권에서 "소수(Prime number)의 개수는 유한하지 않고 무한히 많다"는 사실을 인류 역사상 가장 우아한 방법(귀류법)으로 증명했습니다. 그 핵심 아이디어는 무엇이었을까요?',
    options: [
      '소수가 유한 개(p₁, p₂, …, pₙ)뿐이라고 가정한 뒤, 이들을 모두 곱하고 1을 더한 수(N = p₁ p₂ … pₙ + 1)를 만들면 기존 어떤 소수로도 나누어떨어지지 않아 새로운 소수가 반드시 존재함을 보이는 방법',
      '가장 큰 짝수에 2를 계속 더하면 소수가 나온다는 방법',
      '원의 둘레를 정다각형으로 쪼개어 소수를 찾는 방법',
      '피타고라스 삼각형의 빗변 길이가 항상 소수임을 보이는 방법',
    ],
    answer:
      '소수가 유한 개(p₁, p₂, …, pₙ)뿐이라고 가정한 뒤, 이들을 모두 곱하고 1을 더한 수(N = p₁ p₂ … pₙ + 1)를 만들면 기존 어떤 소수로도 나누어떨어지지 않아 새로운 소수가 반드시 존재함을 보이는 방법',
    funFactTitle:
      '단 세 줄의 논리로 "소수는 영원히 끝나지 않는다"를 증명한 유클리드의 천재성!',
    explanation:
      '세상의 모든 소수를 다 모았다고 가정하고 그 소수들을 전부 곱한 뒤 1을 더한 수(N)를 생각하면, N을 기존 소수들로 나눌 때마다 나머지가 항상 1이 남으므로 N 자체가 새 소수이거나 목록에 없는 새 소인수를 가져야만 한다는 완벽한 귀류법 증명입니다.',
  },
  {
    id: 'nl-169',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '수학 천재들과 거대 수의 일화',
    difficulty: '보통',
    question:
      '밀레니엄 7대 난제 중에서도 가장 유명한 최고의 난제로, 소수(Prime number)들이 불규칙해 보이는 분포 속에 숨겨진 음악적 조화와 규칙을 담고 있는 "제타 함수(ζ(s))의 비자명 영점들의 실수부는 모두 1/2이다"라는 1859년의 추측은 독일 수학자의 이름을 따서 "ㅁㅁ 가설"이라 불린다.',
    options: ['리만', '푸리에', '라플라스', '코시'],
    answer: '리만',
    acceptedAnswers: ['리만', '리만 가설', 'Riemann'],
    funFactTitle:
      '힐베르트가 "500년 뒤 잠에서 깨어나면 가장 먼저 리만 가설이 풀렸는지 묻겠다"고 한 세기의 난제!',
    explanation:
      '가우스의 제자인 베른하르트 리만이 1859년 단 8쪽짜리 논문에서 제기한 리만 가설은 불규칙해 보이는 소수의 분포와 복소해석학, 나아가 양자역학 원자핵 에너지 준위의 분포까지 연결하는 수학계 최고봉의 미해결 문제입니다.',
  },
  {
    id: 'nl-170',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '수학 천재들과 거대 수의 일화',
    difficulty: '보통',
    question:
      '제2차 세계대전 당시 독일군의 난공불락 암호 기계 "에니그마(Enigma)"를 해독해 전쟁을 2년 이상 단축하고 1,400만 명의 생명을 구했으며,0과 1의 테이프로 작동하는 가상의 계산 기계 논리를 창안해 "현대 컴퓨터 과학의 아버지"라 불리는 영국 수학자는?',
    options: ['앨런 튜링', '존 폰 노이만', '클로드 섀넌', '찰스 배비지'],
    answer: '앨런 튜링',
    funFactTitle:
      '수학과 암호 해독으로 세계를 구하고 컴퓨터와 인공지능(튜링 테스트)을 탄생시킨 앨런 튜링!',
    explanation:
      '앨런 튜링은 1936년 논문에서 모든 알고리즘 계산을 수행할 수 있는 추상적 수학 모델인 "튜링 기계(Turing Machine)"를 제시해 현대 컴퓨터의 이론적 설계도를 그렸고, 블레칠리 파크에서 기계식 컴퓨터 봄베(Bombe)를 만들어 에니그마 암호를 격파했습니다.',
  },
  {
    id: 'nl-171',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '수학 천재들과 거대 수의 일화',
    difficulty: '보통',
    question:
      '제2차 세계대전 당시 미군의 폭격기 중 무사히 기지로 귀환한 비행기들을 조사해 보니 "날개와 동체"에 총탄 구멍이 집중되어 있었고 "엔진과 조종석"에는 총탄 자국이 거의 없었습니다. 군 장성들이 총탄을 많이 맞은 날개에 철판을 덧대려 할 때, 통계학자 아브라함 발트(Abraham Wald)는 어디에 장갑을 보강해야 한다고 조언해 수많은 조종사를 살렸을까요?',
    options: [
      '총탄 자국이 전혀 없는 "엔진과 조종석" (그곳에 맞은 비행기는 아예 추락해 돌아오지 못했기 때문 — 생존자 편향!)',
      '총탄 자국이 가장 많은 날개 끝부분',
      '꼬리 날개에만 두 배로 철판을 붙인다',
      '철판을 아예 다 떼어내고 속도를 높인다',
    ],
    answer:
      '총탄 자국이 전혀 없는 "엔진과 조종석" (그곳에 맞은 비행기는 아예 추락해 돌아오지 못했기 때문 — 생존자 편향!)',
    funFactTitle:
      '눈에 보이는 숫자 대신 "보이지 않는 결측 데이터"를 읽은 통계학의 전설, 생존자 편향!',
    explanation:
      '날개에 수십 발을 맞고도 살아 돌아왔다는 것은 날개는 맞아도 비행기가 버틴다는 뜻이고, 엔진에 맞은 비행기는 바다에 추락해 표본에서 사라졌기 때문에 안 보이는 것임을 꿰뚫어 본 아브라함 발트의 일화는 통계학의 "생존자 편향(Survivorship bias)"을 보여주는 최고의 사례입니다.',
  },
  {
    id: 'nl-172',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '수학 천재들과 거대 수의 일화',
    difficulty: '보통',
    question:
      '크림 전쟁 당시 영국의 간호사 플로렌스 나이팅게일은 단순한 간호사를 넘어 왕립통계학회 최초의 여성 회원으로 선출된 뛰어난 통계학자였다. 그녀가 전사자보다 열악한 병원 위생 때문에 병사하는 군인이 압도적으로 많다는 사실을 영국 여왕과 의회에 한눈에 설득하기 위해 발명한 원형 방사형 통계 그래프는 "ㅁㅁ 도표(Rose diagram / Coxcomb chart)"이다.',
    options: ['장미', '해바라기', '백합', '클로버'],
    answer: '장미',
    acceptedAnswers: ['장미', '장미 도표', '나이팅게일 장미 도표', '맨드라미'],
    funFactTitle:
      '숫자와 데이터 시각화(장미 도표)로 수십만 생명을 살린 통계학의 선구자 나이팅게일!',
    explanation:
      '나이팅게일은 1년 12달을 원형 부채꼴로 나누고 사망 원인을 면적과 색상으로 표시한 "장미 도표(Rose Diagram)"를 창안해, 전투 사망자(검은색)보다 예방 가능한 전염병 사망자(파란색)가 훨씬 많음을 시각적으로 증명하여 근대 의료 위생 개혁을 이끌어냈습니다.',
  },
  {
    id: 'nl-173',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '동서양 숫자 문화와 1~45 상징',
    difficulty: '쉬움',
    question:
      '동서양을 막론하고 숫자 "7(Lucky Seven)"이 행운과 신성함의 상징으로 자리 잡고 일주일이 7일이 된 가장 오래된 천문학적·역사적 배경은 무엇일까요?',
    options: [
      '고대인들이 맨눈으로 밤하늘에서 별자리 사이를 움직이는 천체 7개(태양·달·화성·수성·목성·금성·토성)를 관측해 칠요(七曜)와 천지창조 7일 주기를 만들었기 때문에',
      '인간의 손가락이 본래 7개였다가 5개로 줄어들었기 때문에',
      '로마 제국의 초대 황제 7명이 모두 같은 날에 태어났기 때문에',
      '주사위 한 면에 찍을 수 있는 최대 점의 개수가 7개였기 때문에',
    ],
    answer:
      '고대인들이 맨눈으로 밤하늘에서 별자리 사이를 움직이는 천체 7개(태양·달·화성·수성·목성·금성·토성)를 관측해 칠요(七曜)와 천지창조 7일 주기를 만들었기 때문에',
    funFactTitle:
      '밤하늘의 7대 천체(일·월·화·수·목·금·토)와 북두칠성이 만든 행운의 숫자 7!',
    explanation:
      '고대 바빌로니아와 동양 천문학에서는 맨눈으로 보이는 움직이는 일곱 천체(일·월·화·수·목·금·토, 칠정·칠요)와 달의 위상 변화 주기(약 28일 ÷ 4 = 7일), 북두칠성을 신성시하여 7이 완전함과 행운의 상징이 되었습니다.',
  },
  {
    id: 'nl-174',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '동서양 숫자 문화와 1~45 상징',
    difficulty: '쉬움',
    question:
      '마주 보는 두 면의 눈금을 더하면 항상 ㅁ이 되도록 설계된 것이 오늘날 전 세계 정육면체 주사위(1-6, 2-5, 3-4)의 공통 표준 규칙이다.',
    options: ['7', '6', '8', '10'],
    answer: '7',
    acceptedAnswers: ['7', '칠'],
    funFactTitle:
      '주사위의 윗면이 1이면 바닥은 무조건 6, 윗면이 3이면 바닥은 무조건 4!',
    explanation:
      '1부터 6까지의 합은 21이므로 마주 보는 세 쌍의 합을 똑같이 맞추면 21 ÷ 3 = 7이 됩니다. 또한 두 개의 주사위를 동시에 던졌을 때 가장 나올 확률이 높은 합계(6/36 = 1/6)도 바로 7이어서 서양에서 "Lucky 7"이 더욱 사랑받게 되었습니다.',
  },
  {
    id: 'nl-175',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '동서양 숫자 문화와 1~45 상징',
    difficulty: '쉬움',
    question:
      '한국 전통 문화에서 단군신화의 환인·환웅·단군(삼신)과 풍백·우사·운사, "삼세판", 아기가 태어나면 21일(3 × 7) 동안 금줄을 치는 "삼칠일" 등 가장 완전하고 길한 양(陽)의 숫자로 사랑받은 두 숫자의 조합은?',
    options: ['3과 7', '4와 8', '2와 6', '5와 9'],
    answer: '3과 7',
    funFactTitle:
      '천·지·인 삼재(3)와 북두칠성(7)이 만나면 최고의 길수 "삼칠일(21)"!',
    explanation:
      '우리 민족은 하늘(1)과 땅(2)이 합쳐져 만물을 낳는 첫 완성수인 3과 행운의 수 7을 최고의 길수로 여겼으며, 3이 일곱 번 모인 21일(삼칠일)이나 음력 3월 3일(삼짇날), 7월 7일(칠석)을 뜻깊은 날로 기념했습니다.',
  },
  {
    id: 'nl-176',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '동서양 숫자 문화와 1~45 상징',
    difficulty: '쉬움',
    question:
      '중국과 중화권에서 전화번호, 자동차 번호판, 심지어 2008 베이징 올림픽 개막식 시각(2008년 8월 8일 저녁 8시 8분)까지 숫자 "8(八)"을 최고의 행운 숫자로 열광하는 이유는?',
    options: [
      '숫자 8(八, bā)의 중국어 발음이 "재물을 모으고 크게 번창한다"는 뜻의 "발(發, fā — 發財)"과 비슷하기 때문에',
      '중국 역대 황제가 총 8명이었기 때문에',
      '만리장성의 높이가 8미터이기 때문에',
      '한자 八을 뒤집으면 하늘 천(天) 자가 되기 때문에',
    ],
    answer:
      '숫자 8(八, bā)의 중국어 발음이 "재물을 모으고 크게 번창한다"는 뜻의 "발(發, fā — 發財)"과 비슷하기 때문에',
    funFactTitle:
      '중국에서 8888 번호판이 수억 원에 낙찰되는 이유, 발재(發財, 부자 되세요)!',
    explanation:
      '중국어로 8(八, bā)은 돈을 벌고 번창한다는 뜻의 발재(發財, fācái)의 "발(發, fā)"과 발음이 매우 비슷하여 부와 성공을 부르는 최고의 길수로 여겨집니다.',
  },
  {
    id: 'nl-177',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '동서양 숫자 문화와 1~45 상징',
    difficulty: '보통',
    question:
      '중국 자금성의 방이 9,999칸 반으로 설계되고 황제문(성문)의 문짝마다 황금 징이 가로×세로 같은 개수씩 박혀 있는 이유는, 한 자리 양수(홀수) 중 가장 큰 극양(極陽)의 수인 "ㅁ"가 중국어로 "영원하다·오래간다"는 뜻의 한자 "구(久, jiǔ)"와 발음이 같아 황제의 영원한 통치를 상징했기 때문이다.',
    options: ['9', '7', '5', '3'],
    answer: '9',
    acceptedAnswers: ['9', '구'],
    funFactTitle:
      '부는 8(發), 황제와 영원은 9(久)! 자금성 성문에 박힌 9×9 = 81개의 황금 징!',
    explanation:
      '동양 역학에서 홀수는 하늘(양, 陽)이고 짝수는 땅(음, 陰)인데, 한 자리 양수(1, 3, 5, 7, 9) 중 가장 큰 9는 천자(황제)만의 숫자로 여겨졌으며 발음 또한 영원함(久, jiǔ)과 같아 최고 권위의 상징이었습니다.',
  },
  {
    id: 'nl-178',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '동서양 숫자 문화와 1~45 상징',
    difficulty: '쉬움',
    question:
      '서양에서 엘리베이터의 13층이나 비행기의 13열 좌석을 건너뛸 정도로 숫자 "13"을 불길하게 여기는 "13 공포증(Triskaidekaphobia)"의 기원으로 가장 널리 꼽히는 두 가지 전설은?',
    options: [
      '예수의 최후의 만찬에 참석한 13번째 인물이 배신자 유다였다는 성경 기록과, 북유럽 신화에서 12명의 신이 모인 잔치에 13번째 불청객으로 악신 로키가 난입해 빛의 신 발드르를 죽게 했다는 신화',
      '고대 그리스 올림픽에서 13번째 경기 종목의 선수가 항상 패배했다는 전설',
      '로마 시대에 13세에 세금을 처음 걷기 시작했다는 법령',
      '영국에서 하루를 13시간으로 바꾸려다 시계가 멈췄다는 사건',
    ],
    answer:
      '예수의 최후의 만찬에 참석한 13번째 인물이 배신자 유다였다는 성경 기록과, 북유럽 신화에서 12명의 신이 모인 잔치에 13번째 불청객으로 악신 로키가 난입해 빛의 신 발드르를 죽게 했다는 신화',
    funFactTitle:
      '완벽한 조화의 수 12(12달·12신·12사도)를 깨뜨리는 13번째 불청객!',
    explanation:
      '서양 문화에서 12는 1년 12달, 황도 12궁, 올림포스 12신 등 완벽하게 닫힌 조화의 수였기 때문에, 여기에 1이 더해진 13은 조화를 깨는 수로 여겨졌으며 최후의 만찬(13명)과 금요일이 결합해 "13일의 금요일" 미신이 생겨났습니다.',
  },
  {
    id: 'nl-179',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '동서양 숫자 문화와 1~45 상징',
    difficulty: '매니아',
    question:
      '반면 이탈리아에서는 13이 오히려 행운의 숫자("Fare tredici" = 대박을 터뜨리다)로 통하고, 대신 호텔이나 비행기(알이탈리아 항공 등)에서 숫자 "17"을 불운의 숫자로 여겨 피합니다. 이탈리아인들이 유독 숫자 17을 꺼리는 로마 숫자상의 이유는?',
    options: [
      '17을 로마 숫자로 쓴 "XVII"의 글자 순서를 바꾸면(애너그램) 라틴어로 "나는 살았었다(즉, 지금 나는 죽었다)"라는 뜻의 묘비명 단어 "VIXI"가 되기 때문에',
      '베수비오 화산이 17일에 폭발했기 때문에',
      '로마 제국이 17대 황제 때 멸망했기 때문에',
      '이탈리아어로 17의 발음이 "가난"과 같기 때문에',
    ],
    answer:
      '17을 로마 숫자로 쓴 "XVII"의 글자 순서를 바꾸면(애너그램) 라틴어로 "나는 살았었다(즉, 지금 나는 죽었다)"라는 뜻의 묘비명 단어 "VIXI"가 되기 때문에',
    funFactTitle:
      '17(XVII)을 재배열하면 로마 묘비명 "VIXI(내 삶은 끝났다)"가 된다?!',
    explanation:
      '고대 로마인들의 무덤 묘비에는 "VIXI(빅시, 나는 살았었다 = 이제 세상을 떠났다)"라는 라틴어가 흔히 새겨졌는데, 이것이 로마 숫자 17(XVII)의 철자를 섞어 놓은 것과 똑같아 이탈리아에서는 13일이 아닌 "17일의 금요일"을 불길하게 여깁니다.',
  },
  {
    id: 'nl-180',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '동서양 숫자 문화와 1~45 상징',
    difficulty: '보통',
    question:
      '영어에서 전염병 예방을 위한 "격리·검역"을 뜻하는 단어 "Quarantine(쿼런틴)"은 14세기 흑사병이 유행할 때 베네치아 공화국이 항구에 들어오는 선박을 바다 위에서 ㅁㅁ일 동안 머물게 한 역사에서 탄생한 숫자이다.',
    options: ['40', '14', '20', '30'],
    answer: '40',
    acceptedAnswers: ['40', '사십', '40일'],
    funFactTitle:
      '검역·격리(Quarantine)의 어원은 베네치아 항구의 "40일(Quaranta giorni)" 대기령!',
    explanation:
      '1377년 베네치아와 라구사(두브로브니크)는 흑사병 유입을 막기 위해 처음엔 30일(트렌티노) 격리를 시행했다가, 성경 속 노아의 홍수 40일과 광야 40일 등 정화와 시험의 기간인 "40일(Quarantino)"로 늘렸고 이것이 오늘날 영어 Quarantine이 되었습니다.',
  },
  {
    id: 'nl-181',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '동서양 숫자 문화와 1~45 상징',
    difficulty: '쉬움',
    question:
      '영국 작가 더글러스 애덤스의 SF 고전 『은하수를 여행하는 히치하이커를 위한 안내서』에서 슈퍼컴퓨터 "깊은 생각(Deep Thought)"이 750만 년 동안 계산한 끝에 내놓은 "삶과 우주, 그리고 모든 것에 대한 궁극적인 질문의 해답"으로 전 세계 과학자·개발자들의 밈(Meme)이 된 로또 번호 범위 내의 두 자리 숫자는 ㅁㅁ이다.',
    options: ['42', '24', '37', '45'],
    answer: '42',
    acceptedAnswers: ['42', '사십이'],
    funFactTitle:
      '구글 검색창에 "the answer to life the universe and everything"을 치면 계산기가 띄워 주는 숫자, 42!',
    explanation:
      '더글러스 애덤스가 "듣기에 가장 평범하면서도 통통 튀고 재미있는 두 자리 숫자"라며 고른 42는 이후 구글, CERN(유럽입자물리연구소), 파이썬 프로그래밍 예제, 코딩 교육기관 "42(에꼴 42)" 등의 상징 숫자가 되었습니다.',
  },
  {
    id: 'nl-182',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '동서양 숫자 문화와 1~45 상징',
    difficulty: '보통',
    question:
      '한국의 역사에서 1919년 3·1 운동 당시 독립선언서에 서명한 민족대표의 인원수이자, 불교에서 제석천이 머무는 도리천의 하늘 수로서 매년 제야의 종을 치는 횟수의 유래가 된 로또 번호 안의 숫자는?',
    options: ['33', '28', '36', '45'],
    answer: '33',
    funFactTitle: '제야의 종소리 33번과 3·1 운동 민족대표 33인에 담긴 숫자 33!',
    explanation:
      '조선시대에는 도성 문을 여는 파루(오전 4시)에 제석천이 이끄는 도리천의 33천(天)에 나라의 평안을 기원하며 보신각 종을 33번 쳤고, 밤에 문을 닫는 인정(오후 10시)에는 북방 28수 별자리에 기원하며 28번을 쳤습니다.',
  },
  {
    id: 'nl-183',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '동서양 숫자 문화와 1~45 상징',
    difficulty: '쉬움',
    question:
      '위급한 상황에서 달아나는 것이 상책임을 이르는 병법 용어 "ㅁㅁ계 줄행랑(주위상책, 走爲上策)"은 중국 남북조 시대의 병법서에서 6×6 = ㅁㅁ가지 전술 중 마지막 전술이 "도망치는 것"인 데서 유래했다.',
    options: ['36', '24', '32', '40'],
    answer: '36',
    acceptedAnswers: ['36', '삼십육', '36계'],
    funFactTitle: '승전계·적전계·공전계·혼전계·병전계·패전계 6장 × 6계 = 36계!',
    explanation:
      '중국 제나라 왕경칙의 고사와 병법서 『삼십육계(三十六計)』는 음(6)의 제곱인 36가지 계책을 6개 장으로 나누어 정리했는데, 그중 가장 마지막 제36번째 계책이 "형세가 불리할 때는 물러나는 것이 최선"이라는 주위상책(走爲上策)입니다.',
  },
  {
    id: 'nl-184',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '동서양 숫자 문화와 1~45 상징',
    difficulty: '쉬움',
    question:
      '태양의 황도 위 위치(15도 간격)에 따라 1년의 계절 변화를 입춘·우수·경칩·춘분·청명·곡우 등으로 세분한 동아시아의 역법 체계는 총 ㅁㅁ절기이며, 하루는 ㅁㅁ시간으로 나뉜다.',
    options: ['24', '12', '28', '30'],
    answer: '24',
    acceptedAnswers: ['24', '이십사', '24절기'],
    funFactTitle: '원 360도를 15도씩 나누면 정확히 24절기(360 ÷ 15 = 24)!',
    explanation:
      '지구가 태양 주위를 한 바퀴(360도) 공전하는 황도를 15도 간격으로 등분하면 360 ÷ 15 = 24가 되어, 한 달에 두 개씩 1년 12달 동안 총 24절기가 계절을 정확히 알려 줍니다.',
  },
  {
    id: 'nl-185',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '동서양 숫자 문화와 1~45 상징',
    difficulty: '보통',
    question:
      '세종대왕이 1443년(창제) 훈민정음을 처음 반포했을 당시, 초성 17자와 중성 11자를 합친 훈민정음의 원래 글자 수는 로또 번호 안의 두 번째 완전수이자 동양 천문학의 기본 별자리(28수) 수와도 같은 몇 글자였을까요?(현재는 4글자가 줄어 24자)',
    options: ['28자', '24자', '32자', '36자'],
    answer: '28자',
    funFactTitle:
      '훈민정음 창제 당시의 28글자와 밤하늘의 28수(二十八宿) 별자리!',
    explanation:
      '훈민정음 창제 당시에는 자음 17자(ㆍ, ㅿ, ㆁ, ㆆ 포함)와 모음 11자를 합쳐 총 28글자였으며, 오늘날 현대 한글에서는 옛글자 4자(ㆍ, ㅿ, ㆁ, ㆆ)가 쓰이지 않게 되어 24자가 되었습니다.',
  },
  {
    id: 'nl-186',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '동서양 숫자 문화와 1~45 상징',
    difficulty: '쉬움',
    question:
      '1년의 달(月) 수, 하루의 오전·오후 시간 구분, 동양의 띠(자·축·인·묘...), 그리스 신화의 올림포스 주신, 예수의 제자 수, 피아노 한 옥타브의 반음 개수에 공통으로 들어가는 인류 문명 최고의 분할 수는 ㅁㅁ이다.',
    options: ['12', '10', '15', '20'],
    answer: '12',
    acceptedAnswers: ['12', '십이'],
    funFactTitle:
      '목성의 공전 주기 약 12년과 1년 보름달 12번이 만든 문명의 기준수 12!',
    explanation:
      '달이 차고 기우는 삭망월(약 29.5일)이 1년(365일) 동안 약 12번 반복되고 목성이 하늘을 한 바퀴 도는 주기도 약 12년이었기 때문에, 동서양 모든 고대 문명은 12를 우주 질서의 기본 단위로 삼았습니다.',
  },
  {
    id: 'nl-187',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '동서양 숫자 문화와 1~45 상징',
    difficulty: '보통',
    question:
      '인간의 영구치(치아) 개수는 사랑니 4개를 모두 포함할 때 총 몇 개이며, 이는 체스판 위에 놓이는 양편의 체스 기물 총개수(흰색 16개 + 검은색 16개)나 전통 축구공(깎은 정이십면체)의 오각형·육각형 가죽 조각 총개수와도 정확히 같은데 이 숫자는?',
    options: ['32', '28', '30', '36'],
    answer: '32',
    funFactTitle:
      '사랑니 포함 치아 32개, 체스 말 32개, 축구공 조각(오각형 12+육각형 20) 32개!',
    explanation:
      '2⁵ = 32는 체스 기물 총수(양측 16개씩 32개), 성인 치아 총수(사랑니 4개 포함 32개), 정통 텔스타 축구공의 다면체 면 개수(검은 정오각형 12개 + 흰 정육각형 20개 = 32면), 나침반의 32방위에 공통으로 등장하는 수입니다.',
  },
  {
    id: 'nl-188',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '동서양 숫자 문화와 1~45 상징',
    difficulty: '보통',
    question:
      '이슬람 문화권 설화집 『천일야화(아라비안나이트)』의 〈알리바바와 ㅁㅁ인의 도적〉이나 알리바바가 사는 중동 문화에서 숫자 ㅁㅁ은 단순히 딱 ㅁㅁ명을 뜻하기보다 "셀 수 없이 아주 많은 수"를 뜻하는 관용적 상징 수로 널리 쓰였다.',
    options: ['40', '30', '50', '12'],
    answer: '40',
    acceptedAnswers: ['40', '사십'],
    funFactTitle:
      '중동 설화에서 〈알리바바와 40인의 도적〉의 40은 "엄청나게 많은 무리"라는 뜻!',
    explanation:
      '고대 셈족과 중동 문화권에서 40은 실제 개수뿐 아니라 "충분히 많음, 한 세대, 무수히 많음"을 뜻하는 대명사로 쓰였습니다. 터키어에서 지네를 "40발 벌레(Kırkayak)"라고 부르는 것도 같은 전통입니다.',
  },
  {
    id: 'nl-189',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '동서양 숫자 문화와 1~45 상징',
    difficulty: '보통',
    question:
      '영어 숙어 "Baker\'s dozen(빵집 주인의 1다스)"은 원래의 1다스(12개)가 아니라 몇 개를 뜻하며, 왜 이런 표현이 생겨났을까요?',
    options: [
      '13개 — 13세기 영국에서 빵의 중량이 기준에 미달하면 빵집 주인을 엄벌에 처하는 법이 생기자, 처벌을 피하려고 12개를 팔 때 덤으로 1개를 더 얹어 13개를 준 데서 유래',
      '11개 — 빵집 주인이 시식용으로 1개를 먹고 11개만 포장한 데서 유래',
      '14개 — 주말에 빵을 2개 더 구워 준 데서 유래',
      '15개 — 손가락 다섯 개씩 세 번 센 데서 유래',
    ],
    answer:
      '13개 — 13세기 영국에서 빵의 중량이 기준에 미달하면 빵집 주인을 엄벌에 처하는 법이 생기자, 처벌을 피하려고 12개를 팔 때 덤으로 1개를 더 얹어 13개를 준 데서 유래',
    funFactTitle:
      '불운의 숫자 13이 빵집에서는 훈훈한 덤이 된 "Baker\'s Dozen(13개)"!',
    explanation:
      '1266년 영국 헨리 3세가 빵과 맥주의 가격·중량 규제법을 제정해 빵 무게가 모자라면 벌금이나 태형을 가하자, 제빵사들이 혹시 모를 무게 부족을 예방하려고 1다스(12개) 주문에 빵 1개를 덤으로 더 넣어 13개를 주던 전통에서 유래했습니다.',
  },
  {
    id: 'nl-190',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '동서양 숫자 문화와 1~45 상징',
    difficulty: '보통',
    question:
      '지구 자전축이 공전 궤도면의 수직선(법선)으로부터 기울어져 있어 지구에 봄·여름·가을·겨울 사계절이 생기는 자전축 기울기 각도는 약 ㅁㅁ.5도이며, 동시에 인간 체세포의 염색체 쌍 개수도 ㅁㅁ쌍이다.',
    options: ['23', '19', '27', '31'],
    answer: '23',
    acceptedAnswers: ['23', '이십삼', '23.5'],
    funFactTitle:
      '지구의 사계절을 만드는 23.5도 기울기와 인간 생명의 설계도 23쌍의 염색체!',
    explanation:
      '숫자 23은 지구 자전축 기울기(약 23.44도), 인간의 염색체 쌍(부모에게서 각각 23개씩 물려받아 23쌍 46개), 앞서 살펴본 생일 역설에서 같은 생일이 나올 확률이 50%를 넘는 인원(23명)에 공통으로 등장하는 신비로운 소수입니다.',
  },
  {
    id: 'nl-191',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '동서양 숫자 문화와 1~45 상징',
    difficulty: '보통',
    question:
      '달력에서 19년마다 양력 날짜와 음력 날짜(달의 위상)가 거의 정확히 같은 날로 다시 만나는 주기(예: 만 19세 생일에는 태어난 날과 음력 생일이 겹침)를 고대 그리스 천문학자의 이름을 따서 "메톤 주기(Metonic cycle)"라 합니다. 이는 태양년 19년 동안 음력 윤달을 정확히 몇 번 넣기 때문일까요?',
    options: [
      '19년 동안 7번의 윤달을 넣으면 태양력 19년(약 6,939.6일)과 음력 235개월(약 6,939.7일)의 길이가 불과 2시간 차이로 완벽히 일치하기 때문',
      '19년마다 지구가 태양과 가장 가까워지기 때문',
      '19가 1과 9의 합이 10이 되는 유일한 두 자리 소수이기 때문',
      '달의 자전 속도가 19년마다 두 배로 빨라지기 때문',
    ],
    answer:
      '19년 동안 7번의 윤달을 넣으면 태양력 19년(약 6,939.6일)과 음력 235개월(약 6,939.7일)의 길이가 불과 2시간 차이로 완벽히 일치하기 때문',
    funFactTitle:
      '만 19세, 38세, 57세 생일날 양력 생일과 음력 생일이 똑같이 만나는 19년 주기의 마법!',
    explanation:
      '동양에서는 이를 "장법(章法, 19년 7윤법)"이라 불렀고 그리스에서는 메톤 주기라 불렀습니다. 또한 바둑판이 가로 19줄 × 세로 19줄(총 361점)로 만들어진 것도 이 역법의 기본 수 19에서 유래했습니다.',
  },
  {
    id: 'nl-192',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '동서양 숫자 문화와 1~45 상징',
    difficulty: '쉬움',
    question:
      '동양 철학에서 우주 만물을 구성하고 순환시키는 다섯 가지 기본 원소인 "오행(五行: 목·화·토·금·수)", 인간의 다섯 감각(오감), 음악의 5음계(궁·상·각·치·우), 올림픽 오륜기의 5대륙에 공통으로 담긴 조화의 숫자는 ㅁ이다.',
    options: ['5', '4', '6', '8'],
    answer: '5',
    acceptedAnswers: ['5', '오'],
    funFactTitle:
      '동양의 오행(목·화·토·금·수)·오방색과 서양 피타고라스의 펜타그램(오각별)이 만난 숫자 5!',
    explanation:
      '동양에서는 5를 동·서·남·북·중앙을 아우르는 오행과 오상(인·의·예·지·신)의 중심수로 보았고, 서양 피타고라스 학파에서는 첫 홀수(3, 남성)와 첫 짝수(2, 여성)가 결합한 2+3=5를 결혼과 생명의 수이자 황금비를 품은 오각별(Pentagram)의 수로 숭배했습니다.',
  },
  {
    id: 'nl-193',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '동서양 숫자 문화와 1~45 상징',
    difficulty: '보통',
    question:
      '한자 문화권(한국·중국·일본)에서 병원이나 엘리베이터에 4층을 "F층"으로 표기할 만큼 숫자 4를 기피하는 이유는 죽을 사(死)와 발음이 같기 때문입니다. 그런데 고대 그리스의 피타고라스 학파는 반대로 숫자 "4"를 무엇의 상징으로 가장 신성하게 여겼을까요?',
    options: [
      '정의(Justice)와 공정함, 그리고 1+2+3+4=10(테트락티스)을 완성하여 우주와 4원소·4계절·4방위를 이루는 완전한 질서의 수',
      '전쟁에서 승리하는 행운의 수',
      '금과 은의 무게 비율을 나타내는 수',
      '항해에서 바람을 부르는 바다의 수',
    ],
    answer:
      '정의(Justice)와 공정함, 그리고 1+2+3+4=10(테트락티스)을 완성하여 우주와 4원소·4계절·4방위를 이루는 완전한 질서의 수',
    funFactTitle:
      '피타고라스 학파가 목숨 걸고 맹세했던 신성한 삼각형 "테트락티스(1+2+3+4=10)"!',
    explanation:
      '피타고라스 학파는 최초의 제곱수(2 × 2 = 4)인 4를 어느 쪽으로도 치우치지 않는 "정의(Justice)"의 수로 보았으며, 점(1)·선(2)·면(3)·입체(4)를 더하면 완전한 수 10이 되는 테트락티스(Tetractys)를 학파 최고의 성물로 여겼습니다.',
  },
  {
    id: 'nl-194',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '동서양 숫자 문화와 1~45 상징',
    difficulty: '보통',
    question:
      '동양에서 환갑(회갑)이 만 ㅁㅁ세가 되는 해를 뜻하는 이유는 하늘의 10간(갑·을·병·정·무·기·경·신·임·계)과 땅의 12지(자·축·인·묘...)를 짝지어 해의 이름을 붙이는 간지(干支) 체계가 정확히 10과 12의 최소공배수인 ㅁㅁ년 만에 한 바퀴를 돌아 태어난 해로 돌아오기 때문이다.',
    options: ['60', '50', '70', '64'],
    answer: '60',
    acceptedAnswers: ['60', '육십', '60년', '60세'],
    funFactTitle:
      '10천간과 12지지의 최소공배수 lcm(10, 12) = 60이 만든 환갑(還甲)의 수학!',
    explanation:
      '천간 10개(홀수↔홀수, 짝수↔짝수로만 결합)와 지지 12개를 순서대로 짝지으면 10과 12의 최소공배수인 60가지 조합(갑자년부터 계해년까지)이 만들어져, 60년마다 자신이 태어난 갑자(甲子)로 돌아온다 하여 환갑(還甲)이라 부릅니다.',
  },
  {
    id: 'nl-195',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '동서양 숫자 문화와 1~45 상징',
    difficulty: '보통',
    question:
      '한자의 모양을 쪼개어 나이를 재치 있게 부르는 전통 별칭 중, "여든여덟 살(88세)"은 쌀 미(米) 자를 풀면 八十(80)과 八(8)이 된다 하여 "미수(米壽)"라 부릅니다. 그렇다면 백(百) 자에서 맨 위의 한 일(一) 획을 빼면 흰 백(白) 자가 된다 하여 "백수(白壽)"라 부르는 나이는 몇 세일까요?',
    options: ['99세 (100 - 1 = 99)', '100세', '90세', '81세'],
    answer: '99세 (100 - 1 = 99)',
    funFactTitle:
      '일백 백(百)에서 하나(一)를 빼면 흰 백(白), 100 - 1 = 99세 백수(白壽)!',
    explanation:
      '한자 파자(破字)를 이용한 나이 별칭은 77세 희수(喜壽, 喜의 초서가 七十七), 80세 산수(傘壽, 傘의 약자가 八十), 88세 미수(米壽, 八+十+八), 90세 졸수(卒壽, 卆가 九十), 99세 백수(白壽, 百-一=99), 108세 다수(茶壽, 艹(20)+八十八=108) 등 해학적인 숫자 문화를 담고 있습니다.',
  },
  {
    id: 'nl-196',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '동서양 숫자 문화와 1~45 상징',
    difficulty: '쉬움',
    question:
      '서양에서 결혼기념일을 보석과 금속에 비유할 때 결혼 25주년을 "은혼식(Silver wedding)", 결혼 50주년을 "금혼식(Golden wedding)"이라고 한다면, 결혼 ㅁㅁ주년은 영원히 변치 않는 보석에 비유해 "금강석혼식(다이아몬드혼식, Diamond wedding)"이라 부른다.',
    options: ['60', '30', '40', '45'],
    answer: '60',
    acceptedAnswers: ['60', '육십', '60주년'],
    funFactTitle:
      '25년은 은(Silver), 50년은 금(Gold), 60년은 다이아몬드(Diamond)!',
    explanation:
      '동양의 환갑 주기인 60년과 마찬가지로 서양에서도 60주년을 한 세기의 순환을 이룬 최고 영예의 기념일로 여겨 결혼 60주년이나 국왕 즉위 60주년(Diamond Jubilee)을 다이아몬드로 기념합니다.',
  },
  {
    id: 'nl-197',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '동서양 숫자 문화와 1~45 상징',
    difficulty: '보통',
    question:
      '플레잉 카드(트럼프 카드) 한 벌은 조커를 제외하면 스페이드·하트·다이아몬드·클로버 4개 무늬에 각각 1(A)부터 13(K)까지 총 52장으로 이루어져 있습니다. 이 카드 숫자들의 구성이 무엇을 상징하도록 설계되었다는 설이 가장 유명할까요?',
    options: [
      '4개의 무늬는 4계절, 각 무늬 13장은 한 계절의 13주, 전체 52장은 1년 52주, 그리고 모든 카드의 숫자를 다 더한 값(364)에 조커 1장을 더하면 1년 365일(태양력 달력)!',
      '유럽의 52개 도시와 4대 강을 나타낸 지도',
      '중세 기사단의 52가지 검술 자세',
      '연금술의 52가지 금속 원소',
    ],
    answer:
      '4개의 무늬는 4계절, 각 무늬 13장은 한 계절의 13주, 전체 52장은 1년 52주, 그리고 모든 카드의 숫자를 다 더한 값(364)에 조커 1장을 더하면 1년 365일(태양력 달력)!',
    funFactTitle:
      '트럼프 카드 52장의 숫자를 전부 더하면 91 × 4 = 364, 조커 1장을 더하면 365일!',
    explanation:
      '한 무늬의 카드 숫자 1(A)부터 13(K)까지를 모두 더하면 (13 × 14) ÷ 2 = 91(한 계절 91일)이고, 여기에 4개 무늬(사계절)를 곱하면 91 × 4 = 364가 되며, 조커 1장(1점)을 더하면 365일(나머지 조커 1장은 윤년 366일)과 절묘하게 맞아떨어집니다.',
  },
  {
    id: 'nl-198',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '동서양 숫자 문화와 1~45 상징',
    difficulty: '보통',
    question:
      '트럼프 카드 52장을 무작위로 섞을 때 나올 수 있는 서로 다른 카드 배열 순서의 가짓수는 "52!(52 팩토리얼 ≈ 8.06 × 10⁶⁷)"이다. 이 수는 지구가 탄생한 지 약 45억 년(약 1.4 × 10¹⁷초)보다도 비교할 수 없을 만큼 거대해서, 당신이 카드를 충분히 잘 섞는다면 그 카드 배열은 인류 역사상 단 ㅁ번도 나온 적이 없는 완전히 새로운 배열일 확률이 거의 100%이다.',
    options: ['한', '두', '열', '백'],
    answer: '한',
    acceptedAnswers: ['한', '1', '일', '한 번'],
    funFactTitle:
      '카드를 한 번 잘 섞는 순간, 우주 역사상 최초의 52!(8 × 10⁶⁷) 배열이 탄생한다!',
    explanation:
      '52!은 약 8,065해의 1만 배도 넘는 68자리 거대 수입니다. 빅뱅 이후 지금까지 흐른 시간(약 4 × 10¹⁷초) 동안 우주 모든 별에서 매초 수십억 번씩 카드를 섞었더라도 지금 당신이 섞은 배열과 겹칠 확률은 사실상 0에 가깝습니다.',
  },
  {
    id: 'nl-199',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '동서양 숫자 문화와 1~45 상징',
    difficulty: '보통',
    question:
      '마라톤 풀코스의 거리가 딱 떨어지는 40km나 42km가 아니라 "42.195km"라는 독특한 소수점 숫자로 영구히 고정된 역사적 이유는 무엇일까요?',
    options: [
      '1908년 제4회 런던 올림픽 당시 영국 왕실이 윈저성 창밖에서 출발을 보고 경기장 왕실 관람석(Royal Box) 바로 앞에서 결승선을 보도록 코스를 늘린 거리(26마일 385야드 = 42.195km)가 표준이 되었기 때문',
      '고대 그리스 전령 페이디피데스의 보폭을 정확히 측정한 거리이기 때문',
      '지구 둘레를 정확히 1,000으로 나눈 값이기 때문',
      '인간의 근육에 저장된 글리코겐이 고갈되는 정확한 물리적 한계점이 42.195km이기 때문',
    ],
    answer:
      '1908년 제4회 런던 올림픽 당시 영국 왕실이 윈저성 창밖에서 출발을 보고 경기장 왕실 관람석(Royal Box) 바로 앞에서 결승선을 보도록 코스를 늘린 거리(26마일 385야드 = 42.195km)가 표준이 되었기 때문',
    funFactTitle:
      '영국 왕실 관람석 앞까지 추가된 "385야드"가 만든 마라톤의 상징 숫자 42.195!',
    explanation:
      '제1회 아테네 올림픽부터 제3회까지는 약 40km 내외로 매번 거리가 달랐으나, 1908년 런던 올림픽에서 윈저성 동쪽 테라스부터 화이트시티 경기장 왕실석 앞까지 재어 달린 26마일 385야드(42.195km)가 극적인 명승부를 연출하면서 1924년 파리 올림픽부터 세계 공식 표준 거리로 채택되었습니다.',
  },
  {
    id: 'nl-200',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '동서양 숫자 문화와 1~45 상징',
    difficulty: '쉬움',
    question:
      '불교에서 인간의 몸과 마음이 겪는 모든 번뇌의 가짓수를 나타내어 염주의 알 개수와 절 수행의 대표적 기준이 되는 세 자리 숫자는 ㅁㅁㅁ이다. (안·이·비·설·신·의 6근 × 호·악·평 3수 × 정·염 2 × 과거·현재·미래 3세)',
    options: ['108', '100', '144', '365'],
    answer: '108',
    acceptedAnswers: ['108', '백팔', '108배', '108번뇌'],
    funFactTitle:
      '6 × 3 × 2 × 3 = 108! 수학적 곱셈 조합으로 계산된 불교의 108번뇌!',
    explanation:
      '108번뇌는 막연히 지어낸 숫자가 아니라 인간의 여섯 감각기관(6근)이 느끼는 세 가지 감정(좋음·싫음·그저 그럼 = 18)에 마음의 깨끗함과 더러움(18 × 2 = 36), 그리고 과거·현재·미래 삼세(36 × 3 = 108)를 곱한 체계적인 조합론의 산물입니다.',
  },
  {
    id: 'nl-201',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '동서양 숫자 문화와 1~45 상징',
    difficulty: '보통',
    question:
      '그런데 이 숫자 "108"은 동양 불교뿐만 아니라 천문학에서도 매우 신비로운 우연의 일치를 보여 줍니다. 태양과 지구, 달의 크기와 거리에서 나타나는 "108의 법칙"은 무엇일까요?',
    options: [
      '태양의 지름은 지구 지름의 약 108배(109배)이고, 지구에서 태양까지의 거리는 태양 지름의 약 108배이며, 지구에서 달까지의 거리도 달 지름의 약 108배이다',
      '달이 지구를 한 바퀴 도는 데 정확히 108시간이 걸린다',
      '태양계의 행성과 위성을 모두 합치면 정확히 108개이다',
      '일식이 정확히 108년마다 한 번씩 일어난다',
    ],
    answer:
      '태양의 지름은 지구 지름의 약 108배(109배)이고, 지구에서 태양까지의 거리는 태양 지름의 약 108배이며, 지구에서 달까지의 거리도 달 지름의 약 108배이다',
    funFactTitle:
      '지구-달 거리 = 달 지름 × 108, 지구-태양 거리 = 태양 지름 × 108! 그래서 개기일식이 일어난다!',
    explanation:
      '지구에서 태양까지의 거리가 태양 지름의 약 108배이고, 지구에서 달까지의 거리 또한 달 지름의 약 108배이기 때문에 하늘에서 바라본 태양과 달의 겉보기 크기가 똑같아져 달이 태양을 정확히 가리는 경이로운 개기일식이 일어납니다.',
  },
  {
    id: 'nl-202',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '동서양 숫자 문화와 1~45 상징',
    difficulty: '보통',
    question:
      '골프에서 정규 18홀 라운드를 돌 때 가방에 넣고 다닐 수 있는 골프채(클럽)의 최대 허용 개수는 로또 번호 안의 짝수이자 7의 두 배인 ㅁㅁ개 이하로 엄격히 규정되어 있으며, 영국의 전통 시(소네트, Sonnet)도 항상 ㅁㅁ행으로 쓰인다.',
    options: ['14', '12', '16', '18'],
    answer: '14',
    acceptedAnswers: ['14', '십사', '14개'],
    funFactTitle:
      '셰익스피어 소네트의 14행과 골프 가방 속 클럽 최대 14개의 규칙!',
    explanation:
      '1930년대 프로 골퍼들이 가방에 20~30개의 골프채를 넣고 다니며 캐디가 고통받자 영국 R&A와 미국 USGA가 불운의 수 13을 바로 넘긴 "최대 14개"로 클럽 수를 제한했으며, 문학에서는 셰익스피어의 소네트가 항상 14행의 운율로 완성됩니다.',
  },
  {
    id: 'nl-203',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '동서양 숫자 문화와 1~45 상징',
    difficulty: '보통',
    question:
      '전 세계 군주나 국가 원수를 환영할 때 예포(Salute)를 "21발" 발사하는 국제 외교 관례(21-gun salute)는 어디서 유래했을까요?',
    options: [
      '대항해시대 영국 해군 군함이 적대 의사가 없음을 밝히기 위해 함포 7발(행운의 홀수 7)을 바다에 쏘아 비우면, 해안 요새는 화약이 충분해 함포 1발당 3발씩(7 × 3 = 21발) 답례포를 쏘던 전통에서 유래',
      '유럽의 21개 왕국이 평화 조약을 맺은 데서 유래',
      '성인 나이가 만 21세였던 데서 유래',
      '대포 한 문이 하루에 쏠 수 있는 최대 횟수가 21발이었던 데서 유래',
    ],
    answer:
      '대항해시대 영국 해군 군함이 적대 의사가 없음을 밝히기 위해 함포 7발(행운의 홀수 7)을 바다에 쏘아 비우면, 해안 요새는 화약이 충분해 함포 1발당 3발씩(7 × 3 = 21발) 답례포를 쏘던 전통에서 유래',
    funFactTitle:
      '군함의 행운의 7발 × 육지 요새의 3배 답례 = 국가 원수 예포 21발!',
    explanation:
      '당시 해상에서는 짝수 발의 포격은 선장이나 선원의 사망(조포)을 뜻했기에 반드시 홀수 발을 쏘았는데, 군함이 신성한 숫자 7발을 쏘고 육지 요새가 3배인 21발로 화답하던 것이 19세기 이후 최고 예우인 21발 예포로 통합되었습니다.',
  },
  {
    id: 'nl-204',
    type: 'FILL_BLANK',
    category: 'NUMBER_LORE',
    categoryLabel: '동서양 숫자 문화와 1~45 상징',
    difficulty: '보통',
    question:
      '대한민국 로또 6/45에서 1번부터 45번까지의 모든 공 번호를 하나도 빠짐없이 전부 더하면(1 + 2 + 3 + … + 45 = (45 × 46) ÷ 2) 그 총합은 ㅁㅁㅁㅁ이다.',
    options: ['1035', '990', '1000', '1080'],
    answer: '1035',
    acceptedAnswers: ['1035', '1,035'],
    funFactTitle: '로또 추첨기 속 45개 공에 적힌 숫자의 총합은 정확히 1,035!',
    explanation:
      '가우스의 등차수열 합 공식을 적용하면 (45 × 46) ÷ 2 = 45 × 23 = 1,035가 됩니다. 또한 6개의 당첨 번호를 뽑았을 때 그 합계의 이론적 평균값(기댓값)은 23 × 6 = 138입니다.',
  },
  {
    id: 'nl-205',
    type: 'MULTIPLE_CHOICE',
    category: 'NUMBER_LORE',
    categoryLabel: '동서양 숫자 문화와 1~45 상징',
    difficulty: '쉬움',
    question:
      '로또 6/45에서 1부터 45까지의 숫자 중 한 게임의 6개 번호를 뽑았을 때, 6개 숫자의 합이 가질 수 있는 "가장 작은 최솟값(1+2+3+4+5+6)"과 "가장 큰 최댓값(40+41+42+43+44+45)", 그리고 둘의 정중앙인 "이론적 평균 합계"로 올바르게 짝지어진 것은?',
    options: [
      '최솟값 21 / 최댓값 255 / 정중앙 평균 138',
      '최솟값 15 / 최댓값 240 / 정중앙 평균 127.5',
      '최솟값 21 / 최댓값 270 / 정중앙 평균 145.5',
      '최솟값 6 / 최댓값 255 / 정중앙 평균 130.5',
    ],
    answer: '최솟값 21 / 최댓값 255 / 정중앙 평균 138',
    funFactTitle:
      '최소 합 21(삼칠일의 수) + 최대 합 255 = 276, 나누기 2를 하면 정중앙 평균 138!',
    explanation:
      '가장 작은 6개 번호(1+2+3+4+5+6)의 합은 여섯 번째 삼각수인 21이고, 가장 큰 6개 번호(40+41+42+43+44+45)의 합은 255이며, 두 값의 산술평균인 (21 + 255) ÷ 2 = 138이 로또 6개 번호 합계의 완벽한 대칭 중심점입니다.',
  },
];
