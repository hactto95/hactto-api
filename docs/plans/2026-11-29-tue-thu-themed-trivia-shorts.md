# Tue/Thu Themed Trivia Shorts & UI/Quiz Polish Implementation Plan

> **For Antigravity:** REQUIRED SUB-SKILL: Load executing-plans to implement this plan task-by-task.

**Goal:** Expand YouTube Shorts trivia automation to Tuesday (Korea Lotto / World History) and Thursday (Science & Math / Number Lore) with multi-cycle (`triviaCycle`) rotation across all 820 questions, eliminate all parenthetical/foreign-language answer spoilers in the 820 quiz questions, and fix full-width `.btn-neon.w-auto` buttons and broken native `<select>` dropdowns across the client.

**Architecture:** Extend `ShortsDayType` with `THU_TRIVIA` and add `triviaCycle` (default `1`) to `YoutubeShortsJob` in Prisma. Synchronize the spoiler-cleaned 820 quiz pool between `hactto-client` and `hactto-api` with disjoint day-type partitions, legacy ID normalization, automatic cycle promotion (`maxCycle + 1`), TTS blank sanitization, declarative Remotion visual theming (`TUE_TRIVIA` vs `THU_TRIVIA`), and a reusable `CustomSelect` component replacing all 9 native `<select>` elements.

**Tech Stack:** NestJS, Prisma, Google Gemini, Google Cloud TTS, React 19, TypeScript, Tailwind CSS v4, custom Remotion composition renderer, Jest.

---

### Task 1: Clean Answer Spoilers Across All 820 Quiz Questions (`hactto-client`)

**Files:**
- Modify: `/Users/soowan95/Documents/hactto/hactto-client/src/data/quizThemes/koreaLottoQuestions.ts`
- Modify: `/Users/soowan95/Documents/hactto/hactto-client/src/data/quizThemes/worldHistoryQuestions.ts`
- Modify: `/Users/soowan95/Documents/hactto/hactto-client/src/data/quizThemes/scienceMathQuestions.ts`
- Modify: `/Users/soowan95/Documents/hactto/hactto-client/src/data/quizThemes/numberLoreQuestions.ts`

**Steps:**
1. Remove parenthetical foreign/synonym translations adjacent to `ㅁ+` blanks (e.g., `ㅁㅁ(Śūnya)` ➔ `ㅁㅁ`, `[ㅁㅁㅁ(Venus)]` ➔ `[ㅁㅁㅁ]`, `[ㅁㅁㅁ(남편/아내)]` ➔ `[ㅁㅁㅁ]`, `ㅁ(京)` ➔ `ㅁ`) and remove duplicate answer leaks within the question text while preserving full educational detail in `explanation`.
2. Run a Node verification script across all 820 questions to assert 0 questions have `ㅁ+` adjacent to parenthetical hints or leak `acceptedAnswers`/`answer` in `FILL_BLANK` stems.

---

### Task 2: Fix `.btn-neon.w-auto` Full-Width Bug & Replace All 9 Native `<select>` Dropdowns (`hactto-client`)

**Files:**
- Modify: `/Users/soowan95/Documents/hactto/hactto-client/src/index.css`
- Create: `/Users/soowan95/Documents/hactto/hactto-client/src/components/CustomSelect.tsx`
- Modify: `/Users/soowan95/Documents/hactto/hactto-client/src/components/AdminPolicyManagement.tsx`
- Modify: `/Users/soowan95/Documents/hactto/hactto-client/src/components/PrivacyModal.tsx`
- Modify: `/Users/soowan95/Documents/hactto/hactto-client/src/components/TermsModal.tsx`
- Modify: `/Users/soowan95/Documents/hactto/hactto-client/src/pages/Dashboard/AdminPage.tsx`
- Modify: `/Users/soowan95/Documents/hactto/hactto-client/src/pages/Dashboard/Support.tsx`
- Modify: `/Users/soowan95/Documents/hactto/hactto-client/src/pages/Dashboard/Board.tsx`
- Modify: `/Users/soowan95/Documents/hactto/hactto-client/src/pages/Dashboard/Stats.tsx`

**Steps:**
1. Update `src/index.css` so `.btn-neon.w-auto` and `.input-glow.w-auto` respect `width: auto` and `flex-shrink: 0`.
2. Create `src/components/CustomSelect.tsx` supporting flat `options` and grouped `groups` (for `Stats.tsx`), custom trigger sizing, dark/light glass theme styling, checkmark indicator, and click-outside dismissal.
3. Replace all 9 native `<select>` elements across the 7 files and verify `grep -rn "<select" src/` returns 0 matches.

---

### Task 3: Extend Client Remotion Compositions & Admin Shorts Studio for `THU_TRIVIA` (`hactto-client`)

**Files:**
- Modify: `/Users/soowan95/Documents/hactto/hactto-client/src/remotion/types/shorts-manifest.types.ts`
- Modify: `/Users/soowan95/Documents/hactto/hactto-client/src/remotion/HacttoShortsPlayer.tsx`
- Modify: `/Users/soowan95/Documents/hactto/hactto-client/src/remotion/compositions/TuesdayTriviaShorts.tsx`
- Modify: `/Users/soowan95/Documents/hactto/hactto-client/src/components/AdminYoutubeShortsTab.tsx`

**Steps:**
1. Add `'THU_TRIVIA'` to `ShortsDayType`, `category?: string` to `ShortsTriviaPayload`, and `triviaCycle?: number | null` to `YoutubeShortsJobRecord`.
2. Add declarative `TRIVIA_THEME_CONFIG` (Indigo/Gold for `TUE_TRIVIA`, Emerald/Cyan for `THU_TRIVIA`) and inline `ㅁ+` blank badge / answer fill rendering in `TuesdayTriviaShorts.tsx`.
3. Update `HacttoShortsPlayer.tsx` and `AdminYoutubeShortsTab.tsx` to support `THU_TRIVIA` generation, filtering, cycle badge display (`{triviaCycle}번째 순회`), and two-way trivia editing.

---

### Task 4: Prisma Schema, 820-Question Sync, Multi-Cycle Rotation & Thu Scheduler (`hactto-api`)

**Files:**
- Modify: `/Users/soowan95/Documents/hactto/hactto-api/prisma/schema/youtube-shorts/youtube-shorts.prisma`
- Create: `/Users/soowan95/Documents/hactto/hactto-api/prisma/migrations/20261129160000_add_thu_trivia_and_trivia_cycle/migration.sql`
- Create: `/Users/soowan95/Documents/hactto/hactto-api/src/modules/youtube-shorts/domain/constants/quiz-themes/koreaLottoQuestions.ts`
- Create: `/Users/soowan95/Documents/hactto/hactto-api/src/modules/youtube-shorts/domain/constants/quiz-themes/worldHistoryQuestions.ts`
- Create: `/Users/soowan95/Documents/hactto/hactto-api/src/modules/youtube-shorts/domain/constants/quiz-themes/scienceMathQuestions.ts`
- Create: `/Users/soowan95/Documents/hactto/hactto-api/src/modules/youtube-shorts/domain/constants/quiz-themes/numberLoreQuestions.ts`
- Modify: `/Users/soowan95/Documents/hactto/hactto-api/src/modules/youtube-shorts/domain/constants/lotto-trivia.constants.ts`
- Modify: `/Users/soowan95/Documents/hactto/hactto-api/src/common/tasks/hactto-cron-expression.enum.ts`
- Modify: `/Users/soowan95/Documents/hactto/hactto-api/src/common/tasks/task.service.ts`
- Modify: `/Users/soowan95/Documents/hactto/hactto-api/src/common/services/gemini.service.ts`
- Modify: `/Users/soowan95/Documents/hactto/hactto-api/src/modules/youtube-shorts/application/command-handlers/generate-shorts-job.handler.ts`
- Modify: `/Users/soowan95/Documents/hactto/hactto-api/src/modules/youtube-shorts/presentation/youtube-shorts.controller.ts`
- Modify: `/Users/soowan95/Documents/hactto/hactto-api/src/modules/youtube-shorts/application/command-handlers/generate-shorts-job.handler.spec.ts`

**Steps:**
1. Update `youtube-shorts.prisma` with `THU_TRIVIA` and `triviaCycle`, create migration SQL, and run `npx prisma generate`.
2. Sync the 4 cleaned quiz theme files (820 questions) to `hactto-api` and implement `normalizeLegacyTriviaId`, `pickNextShortsTriviaByDay`, and `sanitizeTriviaNarrationForTts` in `lotto-trivia.constants.ts`.
3. Update `GeminiService`, `GenerateShortsJobHandler`, `TaskService` (`THURSDAY_AT_9AM`), and `YoutubeShortsController`.
4. Add unit tests in `generate-shorts-job.handler.spec.ts` verifying 820-question integrity (0 spoilers), Tue/Thu alternating theme selection, legacy ID normalization, and automatic Cycle 1 ➔ Cycle 2 promotion when all 410 day-type questions are exhausted.
