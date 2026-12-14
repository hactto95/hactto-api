export interface AlgorithmDisplayInfo {
  name: string;
  description: string;
}

export const ALGORITHM_DISPLAY_MAP: Record<string, AlgorithmDisplayInfo> = {
  // Weights (가중치 기반 알고리즘)
  MAX_COUNT_WEIGHTS: {
    name: '핵또 자리별 최다 출현(열번호) 가중치 알고리즘',
    description:
      '각 추첨 위치(1~6번째 자리)별로 역대 가장 높은 빈도로 당첨된 번호들의 가중치를 결합한 알고리즘',
  },
  TOTAL_MAX_COUNT_WEIGHTS: {
    name: '핵또 전체 최다 출현(열번호) 가중치 알고리즘',
    description:
      '역대 전체 회차에서 누적 출현 빈도가 가장 높은 대표 열번호들을 집중 배치한 알고리즘',
  },
  RECENT_MAX_COUNT_WEIGHTS: {
    name: '핵또 최근 최다 출현(핫볼) 가중치 알고리즘',
    description:
      '최근 5~10회차 이내 흐름이 가장 뜨거운 다출현 핫볼군에 높은 가중치를 부여한 추세 추종형 알고리즘',
  },
  MIN_COUNT_WEIGHTS: {
    name: '핵또 자리별 최소 출현(냉번호) 가중치 알고리즘',
    description:
      '각 자리별로 출현 빈도가 낮았던 냉번호들의 주기적 반등을 노리는 역발상 가중치 알고리즘',
  },
  TOTAL_MIN_COUNT_WEIGHTS: {
    name: '핵또 전체 최소 출현(냉번호) 가중치 알고리즘',
    description:
      '역대 전체 회차 중 미출현 기간이 길었던 장기 미출현 냉번호들의 평균 회귀를 겨냥한 알고리즘',
  },
  RECENT_MIN_COUNT_WEIGHTS: {
    name: '핵또 최근 최소 출현(콜드볼) 가중치 알고리즘',
    description:
      '최근 회차에서 숨을 죽이고 있던 저빈도 콜드볼들의 출현 타이밍을 포착하는 알고리즘',
  },

  // Frequency (빈도 및 연관수 알고리즘)
  PAIR_FREQUENCY: {
    name: '핵또 동반 출현 2수(페어) 빈도 알고리즘',
    description:
      '역대 당첨 데이터에서 2개 번호가 한 세트로 동시에 자주 등장했던 궁합수(페어) 패턴 알고리즘',
  },
  RECENT_PAIR_FREQUENCY: {
    name: '핵또 최근 동반 출현 2수(페어) 빈도 알고리즘',
    description:
      '최근 단기 회차 데이터에서 유의미하게 짝을 이루어 등장한 2수 연관성 분석 알고리즘',
  },
  TRIPLET_FREQUENCY: {
    name: '핵또 동반 출현 3수(트리플) 빈도 알고리즘',
    description:
      '역대 회차 중 3개 번호가 동시에 일치했던 강력한 시너지 조합 빈도를 추적한 알고리즘',
  },
  RECENT_TRIPLET_FREQUENCY: {
    name: '핵또 최근 동반 출현 3수(트리플) 빈도 알고리즘',
    description:
      '최근 회차에서 연속적 시너지를 보인 3수 그룹을 선별한 알고리즘',
  },

  // Balance (균형 및 밸런스 알고리즘)
  SUM_BALANCE: {
    name: '핵또 총합 밸런스(100~175) 최적화 알고리즘',
    description:
      '역대 1등 당첨번호의 80% 이상이 집중되는 총합 황금 구간(100~175)을 타깃팅한 밸런스 알고리즘',
  },
  RECENT_SUM_BALANCE: {
    name: '핵또 최근 총합 흐름 밸런스 알고리즘',
    description:
      '최근 회차들의 총합 상향/하향 추세를 추적하여 최적의 합계 범위를 맞춘 알고리즘',
  },
  SUM_ODD_EVEN_BALANCE: {
    name: '핵또 총합 및 홀짝(3:3/4:2) 밸런스 알고리즘',
    description:
      '총합 균형과 홀수-짝수 출현 확률이 가장 높은 황금 비율(3:3 또는 4:2)을 동시 충족하는 알고리즘',
  },
  RECENT_SUM_ODD_EVEN_BALANCE: {
    name: '핵또 최근 총합 및 홀짝 복합 밸런스 알고리즘',
    description:
      '직전 회차 홀짝 쏠림 현상을 역보정하고 최근 총합 추세를 결합한 하이브리드 알고리즘',
  },

  // Premium (고도화 수학·연결성 알고리즘)
  MUTUAL_INFORMATION_PREMIUM: {
    name: '핵또 상호정보(Chow-Liu) 연결 트리 알고리즘',
    description:
      '번호 쌍 간 상호정보량(MI)으로 최대 정보 신장 트리(Chow-Liu Tree)를 구축해 정보 결합도가 가장 높은 6수 서브트리를 추출하는 정보이론 알고리즘',
  },
  BAYESIAN_PREMIUM: {
    name: '핵또 베이지안 디리클레 연쇄 추론 알고리즘',
    description:
      '시간 감쇠 디리클레-다항 사후분포와 조건부 결합확률 P(j|S)를 톰슨 샘플링으로 연쇄 갱신해 조건부 시너지가 높은 6수를 추론하는 베이지안 알고리즘',
  },
  GRAPH_NETWORK_PREMIUM: {
    name: '핵또 네트워크 중심성(PageRank) 클리크 알고리즘',
    description:
      '동반출현 가중 네트워크에서 Personalized PageRank 중심성과 최대가중 6-클리크(완전 부분그래프) 국소 탐색을 결합한 그래프 이론 알고리즘',
  },
  SPECTRAL_PREMIUM: {
    name: '핵또 스펙트럴 고유값 분해(PCA) 군집 알고리즘',
    description:
      '45×45 파이(φ) 상관행렬을 야코비 고유분해해 상위 고유벡터 공간에서 6개 직교 군집을 분할하고 주성분 기여도가 높은 대표 번호를 추출하는 선형대수 알고리즘',
  },
  EVOLUTIONARY_PREMIUM: {
    name: '핵또 다목적 진화·담금질(GA-SA) 최적화 알고리즘',
    description:
      '내부 연결강도와 구조적 균형(총합·AC·홀짝·구간 분산)을 동시에 최적화하는 유전 알고리즘(200개체)과 시뮬레이티드 어닐링 하이브리드 알고리즘',
  },
  MCMC_PREMIUM: {
    name: '핵또 MCMC 해밀토니안 에너지 샘플링 알고리즘',
    description:
      '2수 상호정보·3수 시너지·분포 제약을 결합한 해밀토니안 에너지 볼츠만 분포에서 메트로폴리스-헤이스팅스 마르코프 체인으로 저에너지 조합을 샘플링하는 통계물리 알고리즘',
  },
  ENSEMBLE_PREMIUM: {
    name: '핵또 마스터 앙상블(Borda-MCMC) 통합 알고리즘',
    description:
      '6대 프리미엄 수학 모델의 출력 분포를 보르다 합의(Borda Consensus) 사전분포로 융합한 뒤 2차 MCMC 에너지 정제로 최종 조합을 도출하는 최상위 플래그십 알고리즘',
  },

  // Ultra Premium (구독자 전용 초고도화 레짐·시계열 알고리즘)
  ANOMALY_REGIME_ULTRA_PREMIUM: {
    name: '핵또 이상 감지 상태 적응형(Anomaly Regime) 알고리즘',
    description:
      '7종 이상 패턴·복합 Z-Score·마르코프 전이·이변 갭 위험률(Hazard)로 현재 회차 국면을 판별해 소프트 페널티와 프리미엄 연결 모델을 동적 결합하는 구독자 전용 초고도화 탐색 알고리즘',
  },
  TEMPORAL_RESONANCE_ULTRA_PREMIUM: {
    name: '핵또 시계열 위상·이월 공명(Temporal Resonance) 알고리즘',
    description:
      '번호별 생존분석(Hazard) 출현 임계 압력, 다중 시간창 모멘텀(EWMA 5/15/50회), 이월수·이웃수 전이행렬, 주기성 공명을 단일 시간축으로 결합한 구독자 전용 초고도화 탐색 알고리즘',
  },
};

export const SHORT_ALGORITHM_NAME_MAP: Record<string, string> = {
  // Weights
  MAX_COUNT_WEIGHTS: '자리 최다',
  TOTAL_MAX_COUNT_WEIGHTS: '전체 최다',
  RECENT_MAX_COUNT_WEIGHTS: '최근 핫볼',
  MIN_COUNT_WEIGHTS: '자리 최소',
  TOTAL_MIN_COUNT_WEIGHTS: '장기 미출현',
  RECENT_MIN_COUNT_WEIGHTS: '최근 콜드',

  // Frequency
  PAIR_FREQUENCY: '2수 궁합',
  RECENT_PAIR_FREQUENCY: '최근 2수',
  TRIPLET_FREQUENCY: '3수 시너지',
  RECENT_TRIPLET_FREQUENCY: '최근 3수',

  // Balance
  SUM_BALANCE: '총합 균형',
  RECENT_SUM_BALANCE: '최근 총합',
  SUM_ODD_EVEN_BALANCE: '총합·홀짝',
  RECENT_SUM_ODD_EVEN_BALANCE: '최근 복합',

  // Premium
  MUTUAL_INFORMATION_PREMIUM: '상호정보',
  BAYESIAN_PREMIUM: '베이지안',
  GRAPH_NETWORK_PREMIUM: '네트워크',
  SPECTRAL_PREMIUM: '스펙트럴',
  EVOLUTIONARY_PREMIUM: '진화최적화',
  MCMC_PREMIUM: 'MCMC',
  ENSEMBLE_PREMIUM: '앙상블',

  // Ultra Premium
  ANOMALY_REGIME_ULTRA_PREMIUM: '이상감지 레짐',
  TEMPORAL_RESONANCE_ULTRA_PREMIUM: '시계열 공명',
};

export function getAlgorithmDisplayInfo(type: string): AlgorithmDisplayInfo {
  return (
    ALGORITHM_DISPLAY_MAP[type] || {
      name: `핵또 통계 알고리즘 (${type})`,
      description: '역대 로또 공공 데이터 기반의 통계 알고리즘',
    }
  );
}

export function getShortAlgorithmName(type?: string | null): string {
  const key = String(type || '').trim();
  if (!key) return 'AI 조합';
  return SHORT_ALGORITHM_NAME_MAP[key] || 'AI 조합';
}
