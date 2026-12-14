-- Seed U · PREMIUM algorithms (subscriber-only, 0 HON) so both local and production DBs
-- automatically register them during `prisma migrate deploy`.
INSERT INTO `algorithm` (`type`, `name`, `complexity`, `tier`, `description`)
VALUES
  (
    'ANOMALY_REGIME_ULTRA_PREMIUM',
    '핵또 이상 감지 상태 적응형(Anomaly Regime) 알고리즘',
    0,
    'ULTRA_PREMIUM',
    '7종 이상 패턴·복합 Z-Score·마르코프 전이·이변 갭 위험률(Hazard)로 현재 회차 국면을 판별해 소프트 페널티와 프리미엄 연결 모델을 동적 결합하는 구독자 전용 초고도화 탐색 알고리즘'
  ),
  (
    'TEMPORAL_RESONANCE_ULTRA_PREMIUM',
    '핵또 시계열 위상·이월 공명(Temporal Resonance) 알고리즘',
    0,
    'ULTRA_PREMIUM',
    '번호별 생존분석(Hazard) 출현 임계 압력, 다중 시간창 모멘텀(EWMA 5/15/50회), 이월수·이웃수 전이행렬, 주기성 공명을 단일 시간축으로 결합한 구독자 전용 초고도화 탐색 알고리즘'
  )
ON DUPLICATE KEY UPDATE
  `name` = VALUES(`name`),
  `complexity` = VALUES(`complexity`),
  `tier` = VALUES(`tier`),
  `description` = VALUES(`description`);
