# Increment 2: front desk (Task B)

**Owner:** Claude (review)
**Branch:** `codex/increment-2-front-desk` from `main` at `0b0954d`
**Planned:** 2026-12-09 16:38 +0000 by Claude, at the founder's request: "handoff to Codex"

## How this handoff works

Follow `AGENTS.md` ("Planned handoffs").
1. **Codex** does every step on this branch and **commits as it goes**.
2. **The founder** pushes (Codex's sandbox has no internet).
3. **Claude** opens the pull request, re-runs every check (including the
   database tests, which need Postgres and bash), fixes gaps on this branch,
   and marks it ready.
4. **The founder** merges.

Read `docs/HANDOVER-CODEX.md` first, especially **Ground rules** and
**Task B**. This packet follows Task B, with the corrections listed under
"Starting facts".

**If you can't commit** (for example, `.git` is read-only in your sandbox),
leave the work in the working tree and say so in the hand-back. The founder
will commit it.

## Goal

Reception runs the day from one diary. A visit goes booked → checked in →
in room → completed, or is cancelled or a no-show. Every rule (who may book,
no double-booking of a doctor or an exclusive room, allowed status changes)
is enforced **in the database**, then shown in a Diary screen and a Today
queue.

"Ready to merge" means:
- every step below passes;
- all database tests are green, including the new ones;
- the app checks are green;
- screenshots of Diary, Today and the book dialog exist.

## Starting facts (re-check, don't trust)

Checked on `main` at `0b0954d`:
- **Migrations:** the latest is `20261208090000-platform-stats.sql`.
  - Corrections to the handover: the new migration must sort after it, so
    name it **`20261210090000-front-desk.sql`** (the handover's
    `20261126…` would sort before merged files). The test file is
    **`supabase/tests/08_front_desk.test.sql`**, because `07_` is taken.
  - **Never edit a merged migration.** Redefine functions in the new one with
    `CREATE OR REPLACE`.
- **Database tests:** `scripts/test-db.sh` reports **181 checks**, all
  passing, on Postgres 17. The concurrency test
  `supabase/tests/concurrency/booking_race.sh` exists; copy its pattern for
  `room_race.sh`.
- **Today's double-booking lock** (in `book_appointment`, last defined in
  `20261125090000-tenancy-foundation.sql`) is
  `pg_advisory_xact_lock(hashtextextended(_provider_id::text || '|' || _starts_at::text, 0))`.
  It's per provider and exact start time, so it misses overlapping lengths.
  Replace it with a lock per provider and per room, then an overlap check.
- **Appointment status:** a free-text column defaulting to `'scheduled'`.
  `scheduled` appears 17 times in `src/` and the migrations (grep
  `'scheduled'` and `"scheduled"`). Every place in `src/` that writes or
  compares it must move to the new statuses.
- **Helpers to reuse:**
  - `can_access_row(practice, site, roles)`, `has_practice_role`,
    `is_practice_clinician`, `my_provider_id`, `write_audit_event` (database);
  - `zonedTimeToDate`, `formatTime`, `formatDate`, `todayIn` in
    `src/lib/locale.ts`;
  - `practiceErrorMessage` in `src/lib/practice.ts`, `bookingErrorMessage` in
    `src/lib/booking.ts`;
  - the patient search in `src/components/practice/PatientRegistry.tsx`;
  - the dialog patterns in `RegisterPatientDialog.tsx`.
- **Workspace tabs** live in `src/pages/practice/StaffWorkspace.tsx`.
  Front-desk roles today see only Patients; clinicians see My diary, Notes,
  Prescriptions and Telehealth; nurses see Notes and Prescriptions (read-only).
- **Rooms** have `exclusive BOOLEAN`, and sites have a `timezone`. Both come
  from the tenancy migration.

## In scope

- New: `supabase/migrations/20261210090000-front-desk.sql`,
  `supabase/tests/08_front_desk.test.sql`,
  `supabase/tests/concurrency/room_race.sh`
- `src/integrations/supabase/types.ts` (the new tables, columns and functions)
- New: `src/components/practice/Diary.tsx`, `TodayQueue.tsx`,
  `BookAppointmentDialog.tsx`, `admin/AvailabilityAdmin.tsx`
- `src/pages/practice/StaffWorkspace.tsx`,
  `src/components/practice/PatientDetailSheet.tsx`,
  `src/components/doctor/AppointmentScheduler.tsx`
- Patient-facing screens that compare `scheduled`: `AppointmentBooking.tsx`,
  `TelehealthAccess.tsx`, `PatientDashboard.tsx`
- `src/lib/booking.ts`, `src/lib/practice.ts`, and any new helper in
  `src/lib/` with its vitest tests

## Out of bounds

- `main` (no direct pushes)
- migrations already merged
- `infra/azure/`, `vercel.json`, `main.bicep`, role assignments, network
  rules, the server lock-down
- `deploy.sh` (staging or prod), Azure changes, secrets, real patient data:
  the founder's gate
- Clinical notes, billing, claims and messaging (Increments 3–7)
- Telehealth video
- Pricing, policy or terms wording

## Steps

| # | Step | Acceptance check (all must pass) |
|---|---|---|
| 1 | **Statuses and timing.** In the new migration:<ul><li>Convert `scheduled` → `booked`, and add a `CHECK` limiting status to `booked`, `checked_in`, `in_room`, `completed`, `cancelled`, `no_show`. The default becomes `booked`.</li><li>Add `ends_at` (backfill `appointment_date + 30 minutes`, `CHECK (ends_at > appointment_date)`, then `NOT NULL`), `checked_in_at`, `in_room_at`, `completed_at`, `cancelled_reason`, `booked_by`.</li></ul> | On a fresh database, `scripts/test-db.sh` applies all migrations. A test proves an old `scheduled` row becomes `booked` and that a status outside the set is refused. |
| 2 | **Availability.** Tables `provider_availability` (`practice_id`, `provider_id`, `site_id`, `weekday 0–6`, `start_time`, `end_time`, practice-local times; check `end_time > start_time`) and `availability_exceptions` (`practice_id`, `provider_id`, `date`, optional times, `reason`).<ul><li>RLS: members read; owner and manager write; a clinician writes their own.</li><li>Add both to `enforce_same_practice` and the audit trigger.</li></ul> | Tests:<ul><li>owner, manager and own clinician can write;</li><li>another clinician, a receptionist, another practice and `anon` can't;</li><li>a cross-practice `provider_id` or `site_id` is refused.</li></ul> |
| 3 | **Clash rules.** Before any insert or reschedule, take `pg_advisory_xact_lock` per provider **and** per room (when the room is `exclusive`), then refuse overlaps with active appointments (not `cancelled` or `no_show`).<ul><li>Errors: `SLOT_TAKEN` (provider) and `ROOM_TAKEN`.</li><li>Optionally add a `btree_gist` exclusion constraint as a second line. Keep it only if it passes on Postgres 17.</li></ul> | Tests:<ul><li>overlapping but not equal times for one provider are refused;</li><li>back-to-back times are allowed;</li><li>an exclusive room refuses overlaps; a shared room allows them;</li><li>cancelled and no-show appointments don't block.</li></ul> `supabase/tests/concurrency/room_race.sh`: two parallel bookings of one exclusive room at overlapping times, and exactly one wins. |
| 4 | **Functions** (`SECURITY DEFINER`, `SET search_path = ''`, `REVOKE … FROM PUBLIC, anon`, audited with `write_audit_event`):<ul><li>`staff_book_appointment(_patient_id, _provider_id, _site_id, _room_id, _starts_at, _minutes, _type, _reason, _force)`;</li><li>`reschedule_appointment(_id, _starts_at, _minutes, _room_id)`, only for `booked`;</li><li>`set_appointment_status(_id, _status, _reason)`;</li><li>`practice_diary(_practice_id, _from, _to, _site_id)`.</li></ul> Booking is allowed for owner, manager, receptionist, nurse and clinician with site access (`can_access_row`). Patient, provider, site and room must all be in one practice. **Outside availability** → `OUTSIDE_AVAILABILITY`, unless front desk passes `_force := true`; record the override in the audit metadata. **Allowed transitions only:**<ul><li>`booked` → `checked_in`, `cancelled` or `no_show`;</li><li>`checked_in` → `in_room` or `cancelled`;</li><li>`in_room` → `completed`.</li></ul> Each sets its timestamp; `cancelled` needs a reason (`REASON_REQUIRED`). Re-define the portal's `book_appointment` and `cancel_my_appointment` to use the new statuses, availability and clash rules (same signatures). | Tests:<ul><li>each role allowed or denied;</li><li>another practice; another site (site-scoped receptionist);</li><li>`aal1` when MFA is required; deactivated staff;</li><li>every allowed and every disallowed transition;</li><li>cancel without a reason;</li><li>availability with and without override, and that the override is audited;</li><li>`practice_diary` returns only rows the caller may see;</li><li>`anon` refused everywhere;</li><li>the existing booking tests (`04_patient_booking`) still pass, updated only where the status name changed.</li></ul> |
| 5 | **Diary** (`Diary.tsx`, tab "Diary" for front desk and clinicians):<ul><li>a day view with providers as columns, a week toggle and a site filter;</li><li>times in the practice time zone;</li><li>empty slot → `BookAppointmentDialog` (patient search, provider, room, length, reason; override shown only to front desk);</li><li>appointment → reschedule, cancel with a reason, change status.</li></ul> At 390px it becomes one provider at a time, with a provider picker. Map every new error code in `practiceErrorMessage` / `bookingErrorMessage`. | Screenshots at 390px and desktop, light and dark. A booking refused by the database shows the friendly message and no success toast. |
| 6 | **Today queue** (`TodayQueue.tsx`, tab "Today"): today's appointments grouped Waiting to arrive / Checked in / In room / Done, with one-tap buttons only for the allowed next status, plus a **Walk-in** button (a booking that starts now). | Screenshots as above. Buttons offered match the allowed transitions exactly. |
| 7 | **Availability admin** (`admin/AvailabilityAdmin.tsx`): weekly hours and exceptions per provider. Owners and managers can edit anyone's; clinicians only their own. | Screenshot, plus one test proving a clinician can't save another clinician's hours through the API. |
| 8 | **Wire-up:**<ul><li>"Book appointment" in `PatientDetailSheet`;</li><li>`AppointmentScheduler` status buttons call `set_appointment_status`, with labels following the new statuses;</li><li>patient-facing screens use `booked` (and show the new statuses sensibly);</li><li>a vitest test for any new time or slot helper, e.g. overlap or slot generation in `Africa/Johannesburg` while the browser is in another time zone.</li></ul> | `grep -rnE "'scheduled'\|\"scheduled\"" src` → no output. `npm test` includes the new tests. |
| 9 | **Checks.** | `scripts/test-db.sh` all green (181 + the new ones; on Windows mark it BLOCKED, and Claude runs it); `npm test`; `npx tsc -p tsconfig.app.json --noEmit`; `npm run lint` 0 errors; `npm run build`. Screenshots of Diary, Today, the book dialog and Availability at 390px and desktop, light and dark, where your environment allows. |
| 10 | **Hand back.** Fill the sections below and commit. If you can push and open a draft PR, do; otherwise the founder pushes and Claude opens it. Set Owner to `Claude (review)`. | Every step has a result. |

## Decisions needed from the founder

Codex carries on with everything else meanwhile, using the default shown.

- **A. Default appointment length.**
  - Default: 15 minutes for walk-ins, 30 for bookings.
  - Change it?
- **B. Who may override availability** (book outside a doctor's hours).
  - Default: owner, manager and receptionist; recorded in the audit log.
  - Nurses too?
- **C. Portal bookings outside availability.**
  - Default: refused (patients only see times inside a doctor's hours).
  - Is that right?

## Execution notes

Suggested effort: high. The database work (steps 1–4) comes before the
screens. Commit after each step.

In the founder's PowerShell, run each command on its own line:

```powershell
git fetch origin
git checkout codex/increment-2-front-desk
codex exec --sandbox workspace-write "Follow docs/handoffs/2026-12-09-increment-2-front-desk.md. Do steps 1-10 on this branch, committing after each step. You have no internet: don't push or open a PR."
```

---

**Codex acknowledgement:** 2026-12-09 16:41 UTC — Started steps 1–10 on `codex/increment-2-front-desk`; will commit each completed step and keep the work local.

## Hand-back (Codex)

- Files changed (and new migrations, in order):
  - New migration `supabase/migrations/20261210090000-front-desk.sql`, after `20261208090000-platform-stats.sql`.
  - New coverage `supabase/tests/08_front_desk.test.sql`, migration fixtures under `supabase/tests/migrations/`, and `supabase/tests/concurrency/room_race.sh`; updated `scripts/test-db.sh`, `04_patient_booking.test.sql`, `06_tenancy_foundation.test.sql`, and `concurrency/booking_race.sh`.
  - New diary, Today queue, booking and appointment action dialogs, availability admin, shared patient search and diary helpers/tests; updated staff workspace, patient detail, patient booking/dashboard/telehealth screens, doctor appointment/telehealth screens, Supabase types, and booking/practice error maps.
- Checks run (exact commands):
  - `npm run lint` — exit 0, 0 errors, 12 warnings (remaining warnings are existing hook/Fast Refresh warnings).
  - `npm run build` — exit 0.
  - `git diff --check` — exit 0.
  - `Get-ChildItem src -Recurse -File | Select-String -SimpleMatch -Pattern "'scheduled'",'"scheduled"'` — no matches.
  - `npm test` — attempted; Vitest is not installed in this workspace (`vitest` not recognized).
  - `npm exec --offline -- tsc --typeRoots ./node_modules/@types -p tsconfig.app.json --noEmit` — attempted; Node failed with `EPERM` while resolving the user-profile parent directory.
  - `bash scripts/test-db.sh` — attempted; Windows denied Bash with `E_ACCESSDENIED`.
- Results:
  - The implementation and tests are present on this branch. The migration, DB tests, concurrency tests, and Vitest helper test could not be executed here.
  - The requested per-step commits could not be created: Git cannot write `.git/index.lock` (`Permission denied`). Changes remain in the working tree. No push or PR was attempted.
  - Diary/Today/booking/availability screenshots were not captured; this environment has no working database/test runner to provide authenticated practice data.
- Where the evidence is:
  - Migration and policy/function coverage: `supabase/migrations/20261210090000-front-desk.sql`, `supabase/tests/08_front_desk.test.sql`, and `supabase/tests/migrations/20261210090000-front-desk.*.sql`.
  - UI and local time helper coverage: `src/components/practice/Diary.tsx`, `TodayQueue.tsx`, `BookAppointmentDialog.tsx`, `AppointmentActionsDialog.tsx`, `admin/AvailabilityAdmin.tsx`, `src/lib/diary.ts`, and `src/lib/diary.test.ts`.
  - The clean old-status search and successful local lint/build are recorded above.
- Unresolved risks, leads and decisions needed:
  - Postgres migration application, all database assertions, and the overlapping-room race still need a Postgres 17 run.
  - Vitest and TypeScript checks still need to run in an environment with the required binaries and permitted filesystem access; screenshots still need authenticated app data.
  - Handoff defaults used: 30-minute bookings, 15-minute walk-ins, owner/manager/receptionist availability override, and no patient portal booking outside availability.
- Exact next action and who:
  - Founder: make the requested local commits (one per step) or provide a workspace where `.git` is writable. Claude (review) then runs `scripts/test-db.sh`, `npm test`, `npx tsc -p tsconfig.app.json --noEmit`, lint/build, captures the requested screenshots, and records any fixes on this branch. Founder handles any push and merge.

| Step | Result (PASS / FAIL / BLOCKED) | Evidence |
|---|---|---|
| 1 | BLOCKED | Migration/status constraint, backfill fixture and test are present; the DB runner could not run. |
| 2 | BLOCKED | Availability tables, RLS, integrity/audit triggers and role tests are present; DB tests could not run. |
| 3 | BLOCKED | Provider/room locks, overlap tests and room race script are present; Postgres concurrency test could not run. |
| 4 | BLOCKED | Audited RPCs, portal replacements and role/transition/diary tests are present; DB tests could not run. |
| 5 | BLOCKED | Diary and booking UI are present; runtime/API proof and requested screenshots are outstanding. |
| 6 | BLOCKED | Today queue and transition buttons are present; runtime/API proof and requested screenshots are outstanding. |
| 7 | BLOCKED | Availability admin and clinician RLS test are present; API test and screenshot are outstanding. |
| 8 | BLOCKED | Wiring and `src/lib/diary.test.ts` are present; old status search is clean, but Vitest could not run. |
| 9 | BLOCKED | Lint/build and diff checks pass; DB, Vitest, TypeScript and screenshots remain unverified. |
| 10 | BLOCKED | Hand-back filled; Git index is not writable, so per-step commits are absent. |

## Review (Claude)

Reviewed 2026-12-09 on the branch head after Codex's work (`a31a756`,
committed and pushed by the founder because Codex's sandbox couldn't write to
`.git`). Codex marked its checks BLOCKED (Windows, no Postgres/bash); I ran
them here.

**Checks re-run** (Linux, Postgres 17):
- `scripts/test-db.sh`: all **229** checks pass. That's 181 before, plus:
  - 45 in `08_front_desk`;
  - the upgrade assertion that an old `scheduled` visit becomes `booked`, with
    `ends_at` filled;
  - `room_race.sh`: two simultaneous bookings of one exclusive room, exactly
    one succeeds.
- `npm test`: 13 pass, including the new `diary.test.ts`.
  `npx tsc -p tsconfig.app.json --noEmit`: pass. `npm run lint`: 0 errors.
  `npm run build`: pass. No `'scheduled'` left in `src/`.
- **Browser checks** against a fake backend, with the browser set to New York
  to prove practice-local times. 22 checks pass:
  - **Diary:** Gaborone times; no other practice's doctors; no past start
    times.
  - **Booking:** sends the right patient, doctor, time and length, with no
    override unless ticked. A clash refused by the database shows a friendly
    message, and the dialog stays open.
  - **Rescheduling:** keeps the visit's room.
  - **Today:** the buttons offered match the allowed transitions exactly;
    "Check in" calls `set_appointment_status`; cancelling asks for a reason.
  - **Availability:** shows for owners, not for receptionists.
  - No sideways scrolling on phone.
- **Screenshots:** 16, covering Diary, Today, the book dialog and
  Availability, each at 390px and desktop, light and dark. Kept in the review
  session, not committed (public repository).

**Security review of `20261210090000-front-desk.sql`:**
- **Double-booking:** enforced by a database trigger, so it holds whatever
  screen writes. Locks are always taken doctor first, then room, so no
  deadlock.
- **Writes:** all appointment writes go through audited `SECURITY DEFINER`
  functions (`search_path = ''`, revoked from `anon`). Direct
  `INSERT`/`UPDATE`/`DELETE` on `appointments` is revoked.
- **Reads:** `practice_diary` checks practice role and site scope per row.
  Availability tables have RLS and are in the cross-practice check.
- No merged migration was edited. Existing tests changed only for the new
  `ends_at` column and `booked` status; one now expects an explicit refusal
  instead of a silent no-op, because direct updates are now revoked.

**Gaps found and filled** (commit after `a31a756`):
1. **Booking from a Diary slot didn't pre-fill the doctor or site.**
   - Cause: the Radix Select component reports an empty value when its
     options are replaced while loading, wiping the pre-filled choice.
   - Fix: every dropdown in the new screens now ignores empty values.
2. **Rescheduling silently removed the visit's room**, the same cause.
   - It sent `_room_id: null`, which also freed the room for double-booking.
   - Confirmed before the fix (`null`) and after it (`r1`); covered by the
     browser check.
3. **The Diary offered start times that had already passed today.** The
   database refused them; they're now hidden (use Walk-in instead).

**Leads (not fixed, small):**
- Day headers show ISO dates (`2026-12-09`); `formatDate` would read better.
- `practice_diary` writes an audit entry on every diary load, which may make
  the audit log busy. Fine for now; revisit if it's noisy.

**CI:** see the PR checks on the final head.

**For the founder to approve:**
- Merge, and the new migration `20261210090000-front-desk.sql`. It goes live
  with `deploy.sh staging`, then `prod`.
- **Important after deploying:** online (portal) booking and staff booking
  now follow each doctor's working hours. Until an owner or manager sets
  hours in **Availability**:
  - online booking refuses every time;
  - staff bookings need the override.
- Decisions: the defaults were used (30-minute bookings, 15-minute walk-ins;
  owner, manager and receptionist may override hours; no portal booking
  outside hours). Keep them?

## Approval

_(the founder's words, with date and time.)_
