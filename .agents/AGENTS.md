# Project Rules

## Pull Request Guidelines
- When creating a Release Pull Request from the `dev` branch to the `main` branch, no additional version bump is required (as it should already be updated in `dev`). However, you must explicitly highlight the accumulated version difference between `main` and `dev` (e.g., `1.0.0` ➔ `1.1.0`) in the PR title or description so reviewers can easily trace the release version.
- **Preventing `package.json` Merge Conflicts on `dev` ➔ `main` Release PRs (MANDATORY)**:
  - Because GitHub squash-merges (`(#PR)`) previous `dev` ➔ `main` Release PRs, `origin/main` has a diverged commit hash from `origin/dev`, causing `package.json` / `package-lock.json` version conflicts on subsequent Release PRs.
  - **Before creating (or right after creating) any Release PR from `dev` to `main`**, AND **before creating a new feature branch from `dev`**, always check if `origin/main` is already an ancestor of `dev` (`git merge-base --is-ancestor origin/main dev`).
  - If `origin/main` is NOT an ancestor of `dev`, you MUST sync `origin/main` into `dev` keeping `dev`'s newer version and files (`git checkout dev && git pull origin dev && git merge origin/main -X ours -m "chore: sync origin/main into dev to prevent release PR conflicts" && git push origin dev`) so the `dev` ➔ `main` PR is 100% conflict-free (`MERGEABLE`).

- When creating a Pull Request to the `dev` branch, you must bump the version in `package.json` and run `npm install` before committing.

## Versioning and Git Tagging Guidelines
- **Semantic Versioning (`N.M.L`) Rules**:
  - `N` (Major) & `M` (Minor): Feature additions and modifications.
  - `L` (Patch): Bug fixes, error resolutions, and `hotfix` commits (even when pushed directly to `dev`, `L` MUST be incremented in `package.json` and `package-lock.json`).
- **Git Tag Creation Policy**:
  - Whenever `N` or `M` is updated (any feature-related version bump), a git tag MUST be created on that commit (format: `vN.M.L`, e.g., `v2.0.0`, `v1.9.0`) and pushed to the remote repository (`git push origin vN.M.L`).
  - Patch updates (`L` only) do not require a git tag unless explicitly requested.


## Prisma Guidelines
- Do not use `prisma migrate dev` directly. Use `prisma db push` for local development. Migration is done using `.env.migrate.localhost` before merging into the `dev` branch.

- Always write Pull Request titles and bodies in detailed English.

## Git Branch Guidelines
- Branches must be created using the format: `anti/v1/{type:feat|chore|refactor|fix|hotfix}/{description}`

## Pre-PR Requirements
- Always run `npm run lint` and `npm run format` (or equivalent formatting/linting scripts) to ensure code quality before creating a Pull Request.
- Any files automatically modified by Prettier (`npm run format`) or ESLint (`npm run lint`) MUST be staged (`git add`) and committed so that all formatting/lint changes are included in version control and the Pull Request (never leave them unstaged or discarded).
## Deployment / `main` Branch Guidelines
- **No Direct Pushes**: Never push directly to the `main` branch. All changes to `main` MUST go through a Pull Request from `dev` to prevent unsynced code and pipeline failures.
- **Pre-Deployment Local Verification**: Before triggering any deployment or merging to `main`, you MUST locally verify that the code compiles successfully by running a full build (`npm run build`) and passes all linting (`npm run lint`).
- **Secure Secret Handling in CI/CD**: When modifying GitHub Actions workflows (`.yml`), NEVER use direct string interpolation for secrets (e.g., `echo "${{ secrets.VAR }}"`). ALWAYS pass secrets via `env` variables or Docker BuildKit secrets (`--mount=type=secret`) to prevent Bash syntax injection and runtime crashes.
- **Branch Context Awareness**: When debugging CI/CD pipelines, explicitly verify your current git branch (`git status`) before committing to ensure fixes are applied to the correct branch (e.g., `main`).

## Debate / Skill Trigger Rules
- **Mandatory `/debate` Skill Usage**: Whenever the user enters `/debate` or `debate` (or asks for a debate / pros-and-cons confrontation), you MUST load and execute the `debate-swarm` skill (`/Users/soowan95/.gemini/antigravity/skills/debate-swarm/SKILL.md`) using a real multi-agent swarm (`pro` vs `con`, 3 rounds) and save the final decision report to `~/Documents/Debates/debate_decision_<slug>.md`. Never answer with a plain text summary instead of running `debate-swarm`.
