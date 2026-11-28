# YouTube 숏츠 주 3회(화·금·일) AI 자동 생성 및 업로드 파이프라인 Implementation Plan

> **For Antigravity:** REQUIRED SUB-SKILL: Load executing-plans to implement this plan task-by-task.

**Goal:** 매주 화요일(로또 상식), 금요일(금주 로또 번호 5조합 추천), 일요일(금요일 추천 5조합 적중 결과 및 실제 당첨번호 분석)에 마지막 5초 `hactto.com` 홍보 아웃트로가 포함된 9:16 YouTube 숏츠를 AI(Gemini + Google Cloud TTS + Remotion)로 자동 생성하고, `AdminPage.tsx`의 `@remotion/player` 실시간 프리뷰 검수 및 GitHub Actions 워커를 통해 AWS Lightsail 1GB RAM 서버 부하 없이 YouTube에 자동 업로드한다.

**Architecture:** `hactto-api`(Lightsail 1GB RAM)는 화·금·일 Cron 스케줄러로 DB 데이터 추출, Gemini 씬(Scene)별 대본 생성, Google Cloud TTS 음성(`.mp3`) 및 프레임 타임스탬프 매니페스트 생성까지만 경량 수행한다. `hactto-client`의 `AdminPage.tsx`는 `@remotion/player`를 내장해 렌더링 대기 0초로 실시간 미리보기·자막 수정을 제공하며, 승인 또는 예약 시각 도달 시 `hactto-api`가 `hactto-client`의 GitHub Actions(`workflow_dispatch`, 7GB RAM 무료 러너)를 트리거하여 1080×1920 30fps `.mp4` 렌더링 및 YouTube Data API v3 업로드를 수행하고 2단계 핸드셰이크(`jobId` ➔ `run_id` ➔ `youtubeVideoId`)로 상태를 동기화한다.

**Tech Stack:** NestJS 11 (`@nestjs/schedule`, `@nestjs/cqrs`), Prisma 7 (MySQL/MariaDB), Google Gemini API (`GeminiService`), Google Cloud Text-to-Speech API, React 19, Remotion (`remotion`, `@remotion/player`, `@remotion/cli`), GitHub Actions (`ubuntu-latest`), YouTube Data API v3.

---

## 👤 Part 1: 사용자님이 해야 할 작업 (User Setup Checklist)

코드 구현과 병행하거나 배포 전에 사용자님께서 직접 설정해 주셔야 하는 5가지 외부 계정 및 시크릿 설정입니다.

### User Step 1: Google Cloud Console API 2종 추가 활성화
> 현재 `hactto-api`에 `GEMINI_API_KEY`는 이미 연동되어 있으므로, 동일 Google Cloud 프로젝트에서 아래 2개 API만 추가로 켜주시면 됩니다.
1. [Google Cloud Console - API 라이브러리](https://console.cloud.google.com/apis/library) 접속
2. **Cloud Text-to-Speech API** 검색 ➔ **[사용(Enable)]** 클릭
   - 한국어 자연스러운 음성(`ko-KR-Neural2-C` 남성 또는 `ko-KR-Neural2-A` 여성) 합성에 사용되며, 월 100만 자(숏츠 약 1,500편 분량)까지 무료입니다.
   - 기존 `GEMINI_API_KEY`에 Cloud Text-to-Speech API 권한을 추가하거나, 전용 API Key(`GOOGLE_TTS_API_KEY`)를 발급합니다.
3. **YouTube Data API v3** 검색 ➔ **[사용(Enable)]** 클릭

### User Step 2: YouTube 업로드용 OAuth 2.0 클라이언트 ID 및 Refresh Token 발급 (최초 1회)
1. **OAuth 동의 화면(OAuth Consent Screen) 설정**:
   - 사용자 유형: **외부(External)** 선택 후 앱 이름(`Hactto Shorts Uploader`) 입력
   - 범위(Scopes): `https://www.googleapis.com/auth/youtube.upload`, `https://www.googleapis.com/auth/youtube.readonly` 추가
   - **[중요] 게시 상태(Publishing Status)를 '테스트'에서 '프로덕션 게시(In Production)'로 전환**:
     - Google OAuth가 '테스트' 상태이면 Refresh Token이 **7일마다 강제 만료**됩니다. '프로덕션'으로 전환해 두면(본인 채널 로그인 시 Google 검수 완료 전이라도 '고급 -> 안전하지 않은 페이지로 이동'으로 1회 승인 가능) Refresh Token이 만료되지 않고 영구 유지됩니다.
2. **OAuth 2.0 클라이언트 ID 생성**:
   - 애플리케이션 유형: **웹 애플리케이션** (또는 데스크톱 앱)
   - 승인된 리디렉션 URI: `https://developers.google.com/oauthplayground` 추가
   - 발급된 `YOUTUBE_CLIENT_ID`와 `YOUTUBE_CLIENT_SECRET` 복사
3. **OAuth 2.0 Playground에서 `YOUTUBE_REFRESH_TOKEN` 발급**:
   - [Google OAuth2 Playground](https://developers.google.com/oauthplayground/) 접속 ➔ 우측 상단 톱니바퀴(⚙️) 클릭 ➔ `Use your own OAuth credentials` 체크 후 `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET` 입력
   - 좌측 Step 1에서 `YouTube Data API v3` ➔ `https://www.googleapis.com/auth/youtube.upload` 및 `https://www.googleapis.com/auth/youtube.readonly` 선택 후 **[Authorize APIs]** 클릭
   - 숏츠를 업로드할 **핵또(Hactto) 공식 YouTube 채널 계정**으로 로그인 및 허용
   - Step 2에서 **[Exchange authorization code for tokens]** 클릭 ➔ `Refresh token` 값을 복사(`YOUTUBE_REFRESH_TOKEN`)

### User Step 3: YouTube 채널 전화번호 인증 확인
- [YouTube 스튜디오](https://studio.youtube.com/) ➔ **설정** ➔ **채널** ➔ **기능 사용 자격 요건**에서:
  - **2. 중급 기능**(전화번호 인증) 및 **3. 고급 기능**(일일 업로드 제한 해제 및 설명란 외부 링크 `https://hactto.com` 클릭 활성화)이 **사용 설정됨** 상태인지 확인합니다.

### User Step 4: GitHub Personal Access Token (PAT) 발급 (`workflow_dispatch` 트리거용)
- `hactto-api`가 `hactto-client` 레포지토리의 GitHub Actions 렌더링 워커를 깨울 수 있도록 토큰을 발급합니다.
1. GitHub ➔ **Settings** ➔ **Developer settings** ➔ **Personal access tokens** ➔ **Fine-grained tokens**
2. Repository access: `hactto-client` 선택
3. Permissions: **Actions (Read and write)** 부여 후 토큰 생성 (`GITHUB_ACTIONS_PAT`)

### User Step 5: 환경변수 등록 (`hactto-api` `.env` & `hactto-client` GitHub Secrets)
1. **`hactto-api` 서버 `.env` 추가 항목**:
   ```env
   # 기존 GEMINI_API_KEY 재사용 가능 (또는 별도 TTS 키)
   GOOGLE_TTS_API_KEY="AIzaSy..."
   GOOGLE_TTS_VOICE_NAME="ko-KR-Neural2-C"

   # GitHub Actions 렌더 워커 트리거 및 콜백 서명용 시크릿
   GITHUB_REPO_OWNER="soowan95"
   GITHUB_CLIENT_REPO="hactto-client"
   GITHUB_ACTIONS_PAT="github_pat_..."
   SHORTS_WEBHOOK_SECRET="랜덤_32자_시크릿_문자열"

   # YouTube 자동 스케줄러 활성화 여부
   SHORTS_AUTO_GENERATE_ENABLED="true"
   SHORTS_AUTO_UPLOAD_ENABLED="true"
   ```
2. **`hactto-client` 레포지토리 GitHub Actions Secrets (`Settings -> Secrets and variables -> Actions`) 추가 항목**:
   - `HACTTO_API_URL`: `https://api.hactto.com` (운영 API 주소)
   - `SHORTS_WEBHOOK_SECRET`: `hactto-api`의 `SHORTS_WEBHOOK_SECRET`과 동일한 값
   - `YOUTUBE_CLIENT_ID`: Step 2에서 발급한 Client ID
   - `YOUTUBE_CLIENT_SECRET`: Step 2에서 발급한 Client Secret
   - `YOUTUBE_REFRESH_TOKEN`: Step 2에서 발급한 Refresh Token

---

## 🤖 Part 2: Antigravity가 구현할 상세 태스크 (Agent Implementation Tasks)

토론(`/debate`)에서 확정된 **5대 엔지니어링 가드레일**을 반영하여 8개의 단계별 태스크로 나누어 구현합니다.

### Task 1: `YoutubeShortsJob` Prisma 스키마 설계, 로컬 `db push` 및 배포용 Migration 파일 생성 (`hactto-api`)

> **프로젝트 Prisma 규칙 (`AGENTS.md`) 준수**:
> - 로컬 개발 중에는 `prisma migrate dev`를 직접 호출하지 않고 `prisma db push`로 스키마를 동기화합니다.
> - `dev` 브랜치 병합 및 운영 배포(`deploy.sh` ➔ `node scripts/run-migrations.js` ➔ `npx prisma migrate deploy`) 전에 반드시 `.env.migrate.localhost` 기반 마이그레이션 폴더 및 `prisma/migrations/<timestamp>_add_youtube_shorts_job_table/migration.sql` 파일을 생성해 커밋에 포함해야 합니다.

**Files:**
- Create: `prisma/schema/youtube-shorts/youtube-shorts.prisma`
- Create: `prisma/migrations/<YYYYMMDDHHMMSS>_add_youtube_shorts_job_table/migration.sql`

**Step 1: Prisma 모델 파일 생성 (`prisma/schema/youtube-shorts/youtube-shorts.prisma`)**

```prisma
enum ShortsDayType {
  TUE_TRIVIA
  FRI_RECOMMEND
  SUN_REVIEW
}

enum ShortsJobStatus {
  READY_FOR_REVIEW
  DISPATCHED
  RENDERING
  UPLOADED
  FAILED
}

/**
 * 화/금/일 AI YouTube 숏츠 에피소드 및 렌더링/업로드 상태 관리
 */
model YoutubeShortsJob {
  id               String          @id @default(uuid())
  episode          Int             // 대상 로또 회차 (화/금: 다가올 추첨 회차, 일: 방금 추첨된 회차)
  dayType          ShortsDayType   @map("day_type")
  status           ShortsJobStatus @default(READY_FOR_REVIEW)

  title            String          @db.VarChar(200)
  description      String          @db.Text
  tags             String          @db.Text // JSON string array of hashtags

  triviaId         String?         @map("trivia_id") @db.VarChar(50) // 화요일 상식 중복 방지용 ID (예: kr-01)
  recommendedGames String?         @map("recommended_games") @db.LongText // 금요일 추천 5조합 JSON (일요일 복기 시 참조)
  reviewSummary    String?         @map("review_summary") @db.LongText // 일요일 당첨 대조 결과 및 통계 JSON

  manifestJson     String          @map("manifest_json") @db.LongText // Remotion 씬별 자막, durationInFrames, props 매니페스트
  audioBase64      String?         @map("audio_base64") @db.LongText // 씬별 또는 통합 TTS MP3 Base64 (~300-500KB)
  totalFrames      Int             @default(1200) @map("total_frames") // 30fps 기준 전체 프레임 수 (마지막 150프레임 아웃트로 포함)

  githubRunId      String?         @map("github_run_id") @db.VarChar(100)
  youtubeVideoId   String?         @map("youtube_video_id") @db.VarChar(100)
  errorMessage     String?         @map("error_message") @db.Text

  scheduledUploadAt DateTime?      @map("scheduled_upload_at")
  dispatchedAt      DateTime?      @map("dispatched_at")
  uploadedAt        DateTime?      @map("uploaded_at")
  createdAt         DateTime       @default(now()) @map("created_at")
  updatedAt         DateTime       @updatedAt @map("updated_at")

  @@index([episode, dayType])
  @@index([status])
  @@index([triviaId])
  @@map("youtube_shorts_job")
}
```

**Step 2: 로컬 개발 DB 스키마 반영 (`prisma db push`) 및 Prisma Client 생성**

Run:
```bash
npx dotenv -e .env.migrate.localhost -- npx prisma db push
npx prisma generate --schema=./prisma/schema/
```
Expected: `✔ Generated Prisma Client`

**Step 3: 배포 전(`dev` 병합 전) `.env.migrate.localhost` 기반 Migration SQL 파일 생성**

- `deploy.sh`의 `docker compose run --rm api-${TARGET_COLOR} node scripts/run-migrations.js` (`npx prisma migrate deploy`)가 운영 DB에서 무중단으로 테이블을 생성할 수 있도록 마이그레이션 파일을 생성합니다.
- 생성 명령어 (로컬 마이그레이션 DB 사용 시):
  ```bash
  npx dotenv -e .env.migrate.localhost -- npx prisma migrate dev --name add_youtube_shorts_job_table --create-only
  ```
- 생성 및 검증될 `prisma/migrations/<YYYYMMDDHHMMSS>_add_youtube_shorts_job_table/migration.sql` 내용:
  ```sql
  -- CreateTable
  CREATE TABLE `youtube_shorts_job` (
      `id` VARCHAR(191) NOT NULL,
      `episode` INTEGER NOT NULL,
      `day_type` ENUM('TUE_TRIVIA', 'FRI_RECOMMEND', 'SUN_REVIEW') NOT NULL,
      `status` ENUM('READY_FOR_REVIEW', 'DISPATCHED', 'RENDERING', 'UPLOADED', 'FAILED') NOT NULL DEFAULT 'READY_FOR_REVIEW',
      `title` VARCHAR(200) NOT NULL,
      `description` TEXT NOT NULL,
      `tags` TEXT NOT NULL,
      `trivia_id` VARCHAR(50) NULL,
      `recommended_games` LONGTEXT NULL,
      `review_summary` LONGTEXT NULL,
      `manifest_json` LONGTEXT NOT NULL,
      `audio_base64` LONGTEXT NULL,
      `total_frames` INTEGER NOT NULL DEFAULT 1200,
      `github_run_id` VARCHAR(100) NULL,
      `youtube_video_id` VARCHAR(100) NULL,
      `error_message` TEXT NULL,
      `scheduled_upload_at` DATETIME(3) NULL,
      `dispatched_at` DATETIME(3) NULL,
      `uploaded_at` DATETIME(3) NULL,
      `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      `updated_at` DATETIME(3) NOT NULL,

      INDEX `youtube_shorts_job_episode_day_type_idx`(`episode`, `day_type`),
      INDEX `youtube_shorts_job_status_idx`(`status`),
      INDEX `youtube_shorts_job_trivia_id_idx`(`trivia_id`),
      PRIMARY KEY (`id`)
  ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  ```
- 로컬 마이그레이션 상태 동기화 확인:
  ```bash
  npx dotenv -e .env.migrate.localhost -- npx prisma migrate resolve --applied <YYYYMMDDHHMMSS>_add_youtube_shorts_job_table
  npx dotenv -e .env.migrate.localhost -- npx prisma migrate status
  ```
  Expected: `Database schema is up to date!`

---

### Task 2: 화요일 로또 상식 데이터(`lotto-trivia.constants.ts`) 및 Google Cloud TTS 서비스 구현 (`hactto-api`)

**Files:**
- Create: `src/modules/youtube-shorts/domain/constants/lotto-trivia.constants.ts`
- Create: `src/modules/youtube-shorts/infrastructure/services/google-tts.service.ts`
- Test: `src/modules/youtube-shorts/infrastructure/services/google-tts.service.spec.ts`

**Step 1: `google-tts.service.spec.ts` 단위 테스트 작성**
- 씬(Scene) 배열(`intro`, `body_1..N`, `outro`)을 입력받아 각 씬의 오디오 Base64와 정확한 MP3 재생 길이(`durationMs`, 30fps 기준 `durationInFrames`)를 계산하고, 마지막 `outro` 씬("데이터로 분석하는 스마트한 로또, 지금 검색창에 hactto.com 을 입력하세요!")은 항상 고정 150프레임(5초) 이상으로 매핑되는지 검증합니다.

**Step 2: `GoogleTtsService` 구현 (가드레일 1 반영 — 씬 단위 발화 길이 계산으로 싱크 드리프트 원천 차단)**
- Google Cloud Text-to-Speech REST API (`https://texttospeech.googleapis.com/v1/text:synthesize`)를 호출하여 각 씬별 짧은 문장을 `MP3`로 합성합니다.
- MP3 버퍼 크기/비트레이트(또는 CBR 128kbps 기준 정확한 바이트 길이 `bytes * 8 / 128000`)로 각 씬의 정확한 `durationMs`와 `durationInFrames = Math.ceil((durationMs / 1000) * 30) + 12`(여유 호흡 0.4초)를 산출합니다.
- 이 방식을 사용하면 단일 MP3 통짜 합성에서 발생하는 후반부 자막·화면 밀림(드리프트)이 **0프레임**이 됩니다.

**Step 3: `lotto-trivia.constants.ts` 구축**
- `hactto-client/src/data/minigameQuizData.ts`의 64개 로또 상식 문항을 백엔드 상수로 공유하고, `YoutubeShortsJob` 테이블에서 이미 `triviaId`가 사용된 문항을 제외한 미사용 상식을 자동 픽업(64개 모두 소진 시 가장 오래된 순 순환)하는 헬퍼를 작성합니다.

---

### Task 3: Gemini 숏츠 대본 생성 확장 (`GeminiService`에 화·금·일 숏츠 프롬프트 추가)

**Files:**
- Modify: `src/common/services/gemini.service.ts`
- Test: `src/common/services/gemini.service.spec.ts`

**Step 1: 화·금·일 3종 숏츠 전용 JSON 스키마 프롬프트 메서드 추가**
1. `generateTuesdayTriviaShorts(trivia: LottoTriviaItem)`:
   - 구조: `[Scene 1: 3초 후킹 질문 & 4지선다 퀴즈]` ➔ `[Scene 2: 정답 공개 및 반전 팩트]` ➔ `[Scene 3: 로또 확률/역사 핵심 해설]` ➔ `[Scene 4: 고정 5초 hactto.com 홍보 아웃트로]`
2. `generateFridayRecommendShorts(ctx: FridayShortsContext)`:
   - 구조: `[Scene 1: 다가올 제 N회차 로또 핵심 흐름 & 핫/콜드볼 후킹]` ➔ `[Scene 2~6: 게임 A~E 5조합 번호 및 알고리즘 선정 이유 한 줄 브리핑]` ➔ `[Scene 7: 캡처 타임 & 원픽 강조]` ➔ `[Scene 8: 고정 5초 hactto.com 홍보 아웃트로]`
3. `generateSundayReviewShorts(ctx: SundayShortsContext)`:
   - 구조: `[Scene 1: 제 N회차 실제 1등 당첨번호 & 보너스볼 발표]` ➔ `[Scene 2: 당첨번호 통계 분석 (홀짝 비율, 총합, 고저, AC값, 연번/이월수)]` ➔ `[Scene 3: 금요일 핵또 추천 5조합 실제 적중 대조 결과 하이라이트]` ➔ `[Scene 4: 고정 5초 hactto.com 홍보 아웃트로]`

---

### Task 4: 화·금·일 숏츠 생성 Command Handler 및 금↔일 데이터 파이프라인 구현 (`hactto-api`)

**Files:**
- Create: `src/modules/youtube-shorts/youtube-shorts.module.ts`
- Create: `src/modules/youtube-shorts/application/commands/generate-shorts-job.command.ts`
- Create: `src/modules/youtube-shorts/application/command-handlers/generate-shorts-job.handler.ts`
- Test: `src/modules/youtube-shorts/application/command-handlers/generate-shorts-job.handler.spec.ts`

**Step 1: 금요일 추천 5조합 박제 및 일요일 자동 대조 로직 구현**
- **금요일 (`FRI_RECOMMEND`)**:
  - 최신 추첨 완료 회차가 `round`일 때 다가올 회차 `targetEpisode = round + 1`을 대상으로 `LotteryAnalysisModule`의 예측 알고리즘 5종 조합(게임 A~E)을 추출합니다.
  - 추출된 5조합 배열을 `YoutubeShortsJob.recommendedGames`에 JSON으로 영구 저장합니다.
- **일요일 (`SUN_REVIEW`)**:
  - 토요일 밤 추첨되어 DB에 저장된 실제 `targetEpisode` 당첨번호(`lt1WnNo`~`lt6WnNo`, `ltBnsWnNo`)와 `WinningNumberAnalysis`(홀짝, 고저, 총합, AC값 등)를 조회합니다.
  - 금요일에 저장된 `YoutubeShortsJob` (`episode = targetEpisode`, `dayType = 'FRI_RECOMMEND'`)의 `recommendedGames` 5조합을 불러와 각 게임(A~E)별 **적중 번호 배열(`matchedNumbers`), 보너스볼 일치 여부(`bonusMatched`), 아차상(±1 근접 번호 `nearMissNumbers`)**을 정밀 계산하여 `reviewSummary`와 `manifestJson`에 포함합니다.

---

### Task 5: GitHub Actions 디스패처, 2단계 핸드셰이크 콜백, 관리자 API 및 화·금·일 Cron 연결 (`hactto-api`)

**Files:**
- Create: `src/modules/youtube-shorts/infrastructure/services/github-actions-dispatcher.service.ts`
- Create: `src/modules/youtube-shorts/presentation/youtube-shorts.controller.ts`
- Modify: `src/common/tasks/hactto-cron-expression.enum.ts`
- Modify: `src/common/tasks/task.service.ts`
- Modify: `src/modules/root.module.ts`

**Step 1: 엔드포인트 구성 (`YoutubeShortsController`)**
- 관리자 전용 (`@Admin()`):
  - `GET /manager/youtube-shorts`: 생성된 화·금·일 숏츠 Job 목록 및 최신 상태 조회
  - `GET /manager/youtube-shorts/:id`: 특정 Job의 `manifestJson` 및 씬별 오디오 데이터 조회 (`@remotion/player` 프리뷰용)
  - `POST /manager/youtube-shorts/generate`: 화/금/일 중 원하는 타입과 회차를 지정해 즉시 생성 (`READY_FOR_REVIEW`)
  - `PATCH /manager/youtube-shorts/:id`: 관리자가 `AdminPage.tsx`에서 수정한 제목, 설명, 씬 자막을 즉시 반영
  - `POST /manager/youtube-shorts/:id/dispatch`: 검수 완료 후 GitHub Actions 렌더링 & YouTube 업로드 즉시 실행 트리거
- 워커 전용 (`x-shorts-webhook-secret` 헤더 서명 검증 — 가드레일 3 & 5 반영):
  - `GET /youtube-shorts/worker/jobs/:id/payload`: GitHub Actions 워커가 렌더링에 필요한 `manifestJson`, 씬별 오디오 Base64, YouTube 메타데이터를 Pull
  - `PATCH /youtube-shorts/worker/jobs/:id/start`: 워커 부팅 첫 스텝(0초)에서 `githubRunId` 역등록 및 상태를 `RENDERING`으로 전환
  - `POST /youtube-shorts/worker/jobs/:id/complete`: 워커 종료 시(`if: always()`) 성공(`UPLOADED` + `youtubeVideoId`) 또는 실패(`FAILED` + `errorMessage`) 콜백 수신 및 Slack 알림 발송

**Step 2: 화·금·일 Cron 스케줄러 등록 (`TaskService`)**
- **화요일 09:00 KST** (`0 0 9 * * 2`): 화요일 로또 상식 숏츠 자동 생성 (`READY_FOR_REVIEW`, 예약 업로드 시각 18:00 KST)
- **금요일 09:00 KST** (`0 0 9 * * 5`): 금요일 금주 로또 5조합 추천 숏츠 자동 생성 (`READY_FOR_REVIEW`, 예약 업로드 시각 18:00 KST)
- **일요일 09:30 KST** (`0 30 9 * * 0`): 일요일 추천 번호 적중 복기 & 실제 당첨번호 분석 숏츠 자동 생성 (`READY_FOR_REVIEW`, 예약 업로드 시각 12:00 KST)
- **매시간 정각 체크 (`0 0 * * * *`)**: `SHORTS_AUTO_UPLOAD_ENABLED=true`일 때 `status === 'READY_FOR_REVIEW'`이고 `scheduledUploadAt <= now`인 Job을 자동으로 GitHub Actions 워커에 디스패치(반자동: 관리자가 그 전에 수정/즉시 업로드하거나 반려 가능).

---

### Task 6: Remotion 9:16 숏츠 템플릿 3종 + 5초 `hactto.com` 홍보 아웃트로 제작 (`hactto-client`)

**Files:**
- Modify: `package.json` (`remotion`, `@remotion/player`, `@remotion/cli` 추가)
- Create: `src/remotion/types/shorts-manifest.types.ts`
- Create: `src/remotion/components/HacttoPromoOutro.tsx`
- Create: `src/remotion/compositions/TuesdayTriviaShorts.tsx`
- Create: `src/remotion/compositions/FridayRecommendShorts.tsx`
- Create: `src/remotion/compositions/SundayReviewShorts.tsx`
- Create: `src/remotion/HacttoShortsComposition.tsx`
- Create: `src/remotion/index.ts`

**Step 1: 공통 5초 홍보 엔딩 시퀀스 `HacttoPromoOutro.tsx` 구현 (150 frames @ 30fps, 1080×1920)**
- 모든 요일 영상의 마지막 `<Sequence from={totalFrames - 150} durationInFrames={150}>`에 고정 결합됩니다.
- `hactto-client`의 기존 `HacttoLogo`와 브랜드 컬러(네온 인디고/골드 그라데이션), 3D 로또 볼 플로팅 효과, 검색창 타이핑 애니메이션(`🔍 hactto.com`), 핵심 슬로건(`"데이터로 분석하는 스마트한 로또, 핵또"`), 하단 CTA 배너를 렌더링합니다.

**Step 2: 요일별 9:16(1080×1920) 컴포지션 3종 구현**
1. `TuesdayTriviaShorts.tsx`:
   - 상단 카테고리 배지(`한국 로또 역사` / `로또 과학 & 규칙` / `확률과 수학`) + 3초 카운트다운 링 타이머 + 4지선다 보기 하이라이트 + 정답 팝업 & 해설 카드 + 씬별 자막 바 + `HacttoPromoOutro`.
2. `FridayRecommendShorts.tsx`:
   - `제 N회차 핵또 AI 추천 5조합` 헤더 + 최근 5회차 HOT/COLD 볼 미니 배지 + 게임 A~E 5줄의 로또 공(`LottoBall` 색상 규칙 동일 적용)이 스프링 애니메이션으로 등장 + AI 원픽(One-Pick) 골드 테두리 강조 + 캡처 타임 안내 + `HacttoPromoOutro`.
3. `SundayReviewShorts.tsx`:
   - 상단 `제 N회차 실제 1등 당첨번호` (6개 볼 + 보너스 볼) + 핵심 통계 4종(홀짝 비율, 총합, 고저, AC값) 대시보드 카드 + 금요일 추천 5조합(A~E) 대조표(적중 번호 골드 발광 이펙트, ±1 아차상 표시) + `HacttoPromoOutro`.

---

### Task 7: 관리자 페이지(`AdminPage.tsx`)에 `@remotion/player` 기반 유튜브 숏츠 관리 탭 추가 (`hactto-client`)

**Files:**
- Create: `src/components/AdminYoutubeShortsTab.tsx`
- Modify: `src/pages/Dashboard/AdminPage.tsx`

**Step 1: `AdminYoutubeShortsTab.tsx` 구현 (가드레일 2 반영 — 쿼터 소모 0 실시간 프리뷰 & 편집)**
- 좌측 패널:
  - 회차 및 요일 타입(`화요일 상식` / `금요일 5조합 추천` / `일요일 당첨번호 분석`) 선택 후 **[AI 숏츠 즉시 생성]** 버튼
  - 에피소드 목록 카드 (상태 배지: `검수 대기`, `렌더링 중`, `업로드 완료`, `실패`, YouTube 바로가기 링크)
  - 선택된 에피소드의 제목, 설명, 해시태그, 씬별 자막 텍스트 실시간 편집 폼 + **[수정 저장]** 버튼
  - **[YouTube 렌더링 & 업로드 실행]** 버튼
- 우측 패널:
  - `@remotion/player` (360×640 축소 뷰포트, 실제 해상도 1080×1920, 30fps)를 임베드하여 서버 렌더링 대기 없이 **0초 만에 영상·음성·자막·5초 아웃트로를 브라우저에서 즉시 재생**합니다.

---

### Task 8: GitHub Actions 7GB RAM 렌더링 & YouTube 업로드 워커 구축 (`hactto-client`)

**Files:**
- Create: `scripts/render-and-upload-shorts.mjs`
- Create: `.github/workflows/render-youtube-shorts.yml`

**Step 1: `scripts/render-and-upload-shorts.mjs` 작성 (가드레일 3 & 4 반영)**
1. **부팅 핸드셰이크**: 시작 즉시 `PATCH ${HACTTO_API_URL}/youtube-shorts/worker/jobs/${JOB_ID}/start`를 호출하여 `GITHUB_RUN_ID`를 등록합니다.
2. **페이로드 Pull & 로컬 오디오 디스크 저장**: `GET ${HACTTO_API_URL}/youtube-shorts/worker/jobs/${JOB_ID}/payload`에서 `manifestJson`과 각 씬의 `audioBase64`를 받아 `public/shorts-audio/scene-N.mp3` 로컬 파일로 저장하고, 매니페스트의 오디오 경로를 로컬 정적 파일(`staticFile(...)`)로 매핑하여 `delayRender()` 네트워크 타임아웃을 원천 차단합니다.
3. **Remotion MP4 렌더링**: `npx remotion render src/remotion/index.ts HacttoShorts out/shorts-${JOB_ID}.mp4 --props=./out/props.json --codec=h264` 실행.
4. **멱등성 체크 (`playlistItems.list`, 1 unit)**: YouTube OAuth2 Access Token을 갱신한 뒤, 채널의 최근 업로드 영상 5개 설명란에 `[HACTTO_JOB:${JOB_ID}]` 식별자가 이미 존재하는지 확인합니다. 이미 존재하면 업로드를 건너뛰고 기존 `videoId`를 반환합니다.
5. **YouTube Data API v3 Resumable Upload**: `out/shorts-${JOB_ID}.mp4`를 스트림으로 업로드(`status.privacyStatus = 'public'`, `status.selfDeclaredMadeForKids = false`)하고 `videoId`를 획득합니다.
6. **완료 콜백 (`--retry 5` 지수 백오프)**: `POST ${HACTTO_API_URL}/youtube-shorts/worker/jobs/${JOB_ID}/complete`로 `youtubeVideoId` 또는 에러 메시지를 리포트합니다.

**Step 2: `.github/workflows/render-youtube-shorts.yml` 워크플로우 작성**
- `on: workflow_dispatch` (`inputs.jobId` 필수)
- `ubuntu-latest` (7GB RAM, 2 vCPU)에서 Node 22, 한글 폰트(`fonts-noto-cjk`), `ffmpeg` 및 Chromium 캐시를 로드하여 1~2분 내 렌더링 및 업로드를 완결합니다.

---

### Task 9: `dev` 병합 및 배포 전 Prisma Migration 검증, 버전 범프(`N.M.L`), Git 태그 및 PR 생성 (`hactto-api` & `hactto-client`)

**Files:**
- Verify: `hactto-api/prisma/migrations/<YYYYMMDDHHMMSS>_add_youtube_shorts_job_table/migration.sql`
- Modify: `hactto-api/package.json`, `hactto-api/package-lock.json` (`1.14.1` ➔ `1.15.0`)
- Modify: `hactto-client/package.json`, `hactto-client/package-lock.json` (`2.5.1` ➔ `2.6.0`)

**Step 1: 브랜치 생성 전 `origin/main` ➔ `dev` 동기화 확인 (`AGENTS.md` 필수 규칙)**
- `git merge-base --is-ancestor origin/main dev` 확인 후 필요 시 `git merge origin/main -X ours`로 릴리즈 PR 충돌을 사전 방지합니다.
- 브랜치명: `anti/v1/feat/youtube-shorts-automation`

**Step 2: `.env.migrate.localhost` 기반 Prisma Migration 파일 최종 검증 (`hactto-api`)**
- `deploy.sh`가 운영 배포 시 실행하는 `node scripts/run-migrations.js` (`npx prisma migrate deploy`)에서 오류가 발생하지 않도록, `prisma/migrations/<YYYYMMDDHHMMSS>_add_youtube_shorts_job_table/migration.sql`이 정상 생성되어 있고 `npx dotenv -e .env.migrate.localhost -- npx prisma migrate status`가 `Database schema is up to date!`를 반환하는지 검증합니다.

**Step 3: Pre-PR 코드 품질 및 빌드 검증 (`hactto-api` & `hactto-client`)**
- 각 레포지토리에서 아래 명령어를 모두 통과하는지 확인합니다:
  ```bash
  npm run format
  npm run lint
  npm test
  npm run build
  ```

**Step 4: Minor(`M`) 버전 업데이트, `npm install` 및 Git Tag(`v1.15.0`, `v2.6.0`) 푸시**
- 신규 기능 추가이므로 `hactto-api`는 `1.15.0`, `hactto-client`는 `2.6.0`으로 `package.json` 버전을 올리고 `npm install`을 실행해 `package-lock.json`을 갱신합니다.
- 커밋 후 `v1.15.0` (`hactto-api`) 및 `v2.6.0` (`hactto-client`) 태그를 생성하여 원격 저장소에 푸시하고 상세한 영문 PR을 생성합니다.
