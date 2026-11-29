# 화/목 테마별 로또 상식 쇼츠 및 미니게임 스포일러·전사 UI 개선 설계서

## 1. 목적 및 배경
- 기존에는 매주 **화요일(`TUE_TRIVIA`)**에만 64문항 단일 상식 풀에서 로또 지식 쇼츠를 업로드했으나, 클라이언트 미니게임 퀴즈가 **4대 테마 각 205문항(총 820문항)**으로 확장됨에 따라 쇼츠 업로드 일정을 **주 2회(화·목)**로 확대한다.
  - **화요일 (`TUE_TRIVIA`)**: `KOREA_LOTTO` (한국 로또 6/45) ↔ `WORLD_HISTORY` (세계·역사 로또) 2개 테마 교차 출제 (합산 410문항)
  - **목요일 (`THU_TRIVIA`)**: `SCIENCE_MATH` (추첨 과학·확률) ↔ `NUMBER_LORE` (숫자의 유래와 신비) 2개 테마 교차 출제 (합산 410문항)
- 또한 각 요일의 410문항이 한 바퀴 모두 출제되었을 때 기존 업로드 기록을 지우지 않고도 **`triviaCycle` (1번째 순회 ➔ 2번째 순회 ...)** 컬럼을 통해 영구 순회 업로드되도록 설계한다.
- 아울러 미니게임 820문항 중 `ㅁㅁ(Śūnya)` 등 문제 지문 내 괄호/외국어/동일 단어로 인해 정답이 미리 노출되는 스포일러 문항을 전수 수정하고, 클라이언트 전반의 `.btn-neon.w-auto` 가로 폭 100% 버그 및 네이티브 `<select>` 드롭다운 UI 깨짐 현상(9곳)을 전수 개선한다.

---

## 2. 아키텍처 설계 (섹션 1 ~ 4 & 토론 6대 가드레일 통합)

### 섹션 1: 데이터베이스(`THU_TRIVIA`, `triviaCycle`), 820문항 동기화 및 다회차 교차 출제 (`hactto-api`)
1. **Prisma 스키마 확장 (`prisma/schema/youtube-shorts/youtube-shorts.prisma`)**
   - `ShortsDayType` Enum에 `THU_TRIVIA` 추가 (`TUE_TRIVIA`, `THU_TRIVIA`, `FRI_RECOMMEND`, `SUN_REVIEW`).
   - `YoutubeShortsJob` 모델에 `triviaCycle Int @default(1) @map("trivia_cycle")` 추가 및 `@@index([dayType, triviaCycle])` 인덱스 구성.
2. **820문항 동기화 및 레거시 ID 호환 매핑**
   - `hactto-client/src/data/quizThemes/*.ts`의 스포일러 제거 완료본 820문항을 `hactto-api/src/modules/youtube-shorts/domain/constants/quiz-themes/*.ts`로 동기화.
   - 기존 64문항 시절 ID(`kr-01`, `hi-01`, `sc-01`, `ma-01`, `ex-01` 등)를 820문항 신규 ID(`kr-001`, `wh-001`, `sm-001` 등)로 변환하는 `normalizeLegacyTriviaId(id)` 제공.
3. **배타적 테마 파티셔닝 및 순회(Cycle) 자동 승급 알고리즘 (`pickNextShortsTriviaByDay`)**
   - **가드레일 1 반영**:
     - `TUE_TRIVIA` 후보군: `['KOREA_LOTTO', 'WORLD_HISTORY']` (410문항)
     - `THU_TRIVIA` 후보군: `['SCIENCE_MATH', 'NUMBER_LORE']` (410문항)
   - DB에서 해당 `dayType`의 `status != 'FAILED'`인 유효 Job 기록을 조회하여 `maxCycle`과 현재 사이클에서 사용된 ID 집합(`usedInCurrentCycle`), 그리고 직전 출제 문항의 `category`를 파악한다.
   - 현재 사이클(`maxCycle`)에서 410문항이 모두 소진되었다면 **`nextCycle = maxCycle + 1`**로 자동 승급하고 미출제 풀을 리셋한다.
   - 직전 출제 테마의 반대 테마를 우선 테마(`preferredCategory`)로 선택하여 매주 두 테마가 번갈아 출제되도록 보장한다.

### 섹션 2: 목요일 스케줄러, Gemini 프롬프트/TTS 가드레일 및 API 확장 (`hactto-api`)
1. **Cron 스케줄러**
   - `HacttoCronExpression.THURSDAY_AT_9AM = '0 0 9 * * 4'` 추가.
   - `TaskService.generateThursdayTriviaShorts()`에서 매주 목요일 09:00 KST에 `GenerateShortsJobCommand(ShortsDayType.THU_TRIVIA)` 실행 (기본 예약 업로드 시각: 당일 18:00 KST).
2. **Gemini 대본 생성 및 TTS 빈칸 방어**
   - **가드레일 3 반영 (Immutable Hard Overwrite)**: Gemini 응답은 오직 나레이션/자막 문구와 제목 보강에만 사용하고, `manifest.trivia` 및 각 씬의 `visualData`(`question`, `options`, `answer`, `funFactTitle`, `explanation`)는 정적 원본 데이터를 그대로 바인딩한다.
   - **가드레일 4 반영 (TTS Blank Sanitizer)**: TTS 합성 전 나레이션 문자열에서 `/ㅁ+|□+|_+|\[빈칸\]/g` 패턴을 자연스러운 의문사(`몇 ` 또는 `무엇`)로 치환하는 `sanitizeTriviaNarrationForTts()`를 거치도록 강제한다.

### 섹션 3: Remotion 비주얼 테마 분기, 인라인 빈칸 배지 및 관리자 UI (`hactto-client`)
1. **선언적 비주얼 테마 (`TRIVIA_THEME_CONFIG`) 및 인라인 빈칸 연출 (`TuesdayTriviaShorts.tsx`)**
   - **가드레일 5 & 6 반영**:
     - `TUE_TRIVIA` (딥 인디고·네이비 배경 + 골드/인디고 배지 `HACTTO 로또 상식 #{episode}`)
     - `THU_TRIVIA` (딥 에메랄드·시안 배경 + 에메랄드/시안 배지 `HACTTO 과학·수학 #{episode}`)
     - 질문 텍스트 내 `ㅁ+` 토큰을 파싱하여 `QUESTION` 페이즈에서는 하이라이트 빈칸 배지(`[ ? ]`)로, `ANSWER` 페이즈에서는 정답 텍스트(`[ {answer} ]`)가 인라인으로 채워지도록 렌더링한다.
2. **관리자 쇼츠 스튜디오 (`AdminYoutubeShortsTab.tsx`)**
   - 화/목/금/일 4종 생성 버튼 및 필터 드롭다운 지원.
   - 에피소드 카드 및 상세 편집기에 `{triviaCycle}번째 순회` 배지 표시 및 `THU_TRIVIA` 퀴즈 메타데이터 양방향 편집 지원.

### 섹션 4: 미니게임 820문항 정답 스포일러 제거 및 전사 버튼/드롭다운 UI 수정 (`hactto-client`)
1. **820문항 스포일러 전수 제거**:
   - `ㅁㅁ(Śūnya)` 등 빈칸 인접 외국어/동의어 괄호 병기 및 지문 내 정답 노출 문구를 전수 정리하고, 자동 검증 테스트로 스포일러 0건을 보장한다.
2. **`.btn-neon` 가로 폭 100% 충돌 해결 (`src/index.css`, `AdminPage.tsx`)**:
   - `src/index.css`에 `.btn-neon.w-auto { width: auto; flex-shrink: 0; }` 규칙을 추가하여 Tailwind v4 레이어 우선순위 문제를 근본적으로 해결한다.
3. **네이티브 `<select>` 9곳 커스텀 드롭다운(`CustomSelect.tsx`) 전수 교체**:
   - `AdminPolicyManagement.tsx` (2곳), `PrivacyModal.tsx` (1곳), `TermsModal.tsx` (1곳), `AdminPage.tsx` (1곳), `Support.tsx` (1곳), `Board.tsx` (2곳), `Stats.tsx` (1곳)의 네이티브 `<select>`를 다크/라이트 테마 대응 커스텀 드롭다운(`CustomSelect`)으로 전수 교체한다.
