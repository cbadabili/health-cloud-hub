# Work packet template

Copy to `docs/handoffs/<yyyy-mm-dd>-<topic>.md` on a new `codex/<topic>` branch
from the latest `main`. The process is in `AGENTS.md`, "Planned handoffs".
Take times from the clock (`date "+%F %R %z"`); never estimate them.
This repository is public: no secrets, patient data or personal details.

---

# <Title>

**Owner:** Codex (step 2) <!-- then: Claude (review) → founder (merge) -->
**Branch:** `codex/<topic>` from `main` at `<sha>`
**Planned:** <yyyy-mm-dd HH:MM +zzzz> by Claude, at the founder's request: "<their words>"

## Goal

<One paragraph: the change and what "ready to merge" means.>

## Starting facts (re-check, don't trust)

- <files, migrations, behaviour, test counts as last observed>

## In scope

- <exact paths>

## Out of bounds

- `main` (no direct pushes), migrations already merged, `main.bicep`, role assignments, network rules, server lock-down.
- `deploy.sh` (staging or prod), Azure changes, secrets, real patient data (founder's gate).

## Steps

| # | Step | Acceptance check (all must pass) |
|---|---|---|
| 1 | <what to do> | <exact command> → <expected result> |
| n-1 | **Checks.** | `scripts/test-db.sh` all green; `npm test`; `npx tsc -p tsconfig.app.json --noEmit`; `npm run lint` 0 errors; `npm run build`; screenshots for new screens (390px and desktop, light and dark). |
| n | **Hand back.** Fill the sections below, push, open a draft PR (description as in "How to hand back"), set Owner to `Claude (review)`. | Draft PR open; every step has a result. |

## Decisions needed from the founder

Codex carries on with everything else meanwhile.

- **A.** <question> Options: <…>

## Execution notes

Suggested tier/effort: <…>. Headless option: `codex exec "<prompt>"`.

---

**Codex acknowledgement:** _(one line with real time, then start.)_

## Hand-back (Codex)

- Files changed (and new migrations, in order):
- Checks run (exact commands):
- Results:
- Where the evidence is:
- Unresolved risks, leads and decisions needed:
- Exact next action and who:

| Step | Result (PASS / FAIL / BLOCKED) | Evidence |
|---|---|---|
| 1 | | |

## Review (Claude)

_(checks re-run on the branch head and their results; gaps found and the commit that filled each; CI status; what the founder is asked to approve.)_

## Approval

_(the founder's words, with date and time.)_
