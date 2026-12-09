# Increment 1 leftovers (Task A)

**Owner:** Claude (review)
**Branch:** `codex/increment-1-leftovers` from `main` at `f63181e`
**Planned:** 2026-12-08 08:07 +0000 by Claude, at the founder's request: "handoff to Codex" / "use codex cli"

## How this handoff works

The process in `AGENTS.md` ("Planned handoffs"):
1. Claude wrote this packet.
2. **Codex does every step on this branch** and hands back as a draft PR.
3. Claude reviews and finishes it on the same branch.
4. The founder merges.

Read `docs/HANDOVER-CODEX.md` (especially **Ground rules**) and
`docs/CODEX-PROMPT.md` first: their rules apply here. This repository is public:
no secrets, patient data or personal details in commits.

## Goal

Finish Task A from `docs/HANDOVER-CODEX.md`, items A1 to A5:
- remove every made-up number and dead button left from the old demo;
- wire the patient portal overview and records to real data;
- let nurses read clinical notes;
- show a clear screen when the app isn't configured.

"Ready to merge" means every step below passes, all checks are green, and a
draft PR is open.

## Starting facts (re-check, don't trust)

Checked on `main` at `f63181e`:
- **Patient dashboard** (`src/components/dashboards/PatientDashboard.tsx`): its
  stat cards are hardcoded ("Next Appointment … Dr. Smith - 2:30 PM",
  "Active Prescriptions … 2 refills needed", "Upcoming Payments … Due Mar 20",
  "Health Score").
- **Medical records** (`src/components/patient/MedicalRecords.tsx`): the records,
  prescriptions and allergies (`["Penicillin", "Shellfish"]`) are hardcoded
  arrays.
- **Super-admin dashboard** (`src/components/dashboards/SuperAdminDashboard.tsx`):
  made-up numbers ("2,847", "R284,750", "1,247", "15.8%"). The admin modules
  `SubscriptionManagement`, `PaymentsModule`, `ClaimsMonitoring` and
  `UserManagement` (in `src/components/admin/`) have no tables behind them.
- **Footer** (`src/components/Footer.tsx`): 9 `href="#"` links and the
  placeholder phone `+27 (0) 11 123 4567`.
- **Header** (`src/components/Header.tsx`, line ~68): a "Profile" menu item
  with no action.
- **Supabase client** (`src/integrations/supabase/client.ts`): throws at import
  when `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` are missing.
- **Nurses:** `src/pages/practice/StaffWorkspace.tsx` shows clinical tabs only
  when the user has a `provider_id`, so nurses see Patients only. Row-level
  security already lets nurses read `medical_records` and `prescriptions`.
- **Portal helper:** `myPortalPatientIds(userId)` in `src/lib/booking.ts`
  returns the patient record ids a portal user is linked to.
- **Database tests:** `scripts/test-db.sh` reports **164 checks**, all passing.
  CI runs them on Postgres 17.

## In scope

- `src/components/dashboards/PatientDashboard.tsx`, `SuperAdminDashboard.tsx`
- `src/components/patient/MedicalRecords.tsx`
- `src/components/admin/*.tsx`
- `src/pages/practice/StaffWorkspace.tsx`
- `src/components/doctor/PatientRecords.tsx`, `PrescriptionManager.tsx`
- `src/components/Footer.tsx`, `src/components/Header.tsx`
- `src/integrations/supabase/client.ts`, `src/main.tsx` or `src/App.tsx`
  (for the "not configured" screen)
- Only for A3, if needed: **one new** migration
  `supabase/migrations/20261208090000-platform-stats.sql`, plus
  `supabase/tests/07_platform_stats.test.sql`, and the matching entry in
  `src/integrations/supabase/types.ts`

## Out of bounds

- `main` (no direct pushes)
- migrations already merged (never edit them; the server checks checksums)
- `infra/azure/`, `vercel.json`, `main.bicep`, role assignments, network
  rules, the server lock-down
- `deploy.sh` (staging or prod), Azure changes, secrets, real patient data:
  these are the founder's gate
- Giving `super_admin` any access to `patients`, `appointments`,
  `medical_records`, `prescriptions`, `invoices` or `audit_events` rows
- Policy or terms wording (`src/pages/PrivacyPolicy.tsx`,
  `TermsOfService.tsx`); the pricing amounts

## Steps

| # | Step | Acceptance check (all must pass) |
|---|---|---|
| 1 | **A1 Patient overview.** Replace the hardcoded stat cards in `PatientDashboard.tsx` with real data: <ul><li>next appointment: provider name and practice-local time via `formatDate` / `formatTime(iso, provider timezone)`;</li><li>count of active prescriptions;</li><li>count of unpaid invoices.</li></ul> All of it from rows for `myPortalPatientIds(user.id)`. Use `list_bookable_providers` for names and time zones, as `AppointmentBooking.tsx` does. Remove the "Health Score" card. Empty states say what to do next (e.g. "No appointments yet. Book one."). | `grep -nE "Health Score\|Dr\. Smith\|Due Mar 20\|2 refills" src/components/dashboards/PatientDashboard.tsx` → no output. The overview renders with zero rows without errors. |
| 2 | **A2 Patient records.** Replace the hardcoded arrays in `MedicalRecords.tsx` with rows from `medical_records` and `prescriptions` where `patient_id` is in `myPortalPatientIds(user.id)`. Show dates in the provider's time zone. Allergies show "Ask your practice"; there's no allergies table until Increment 3. Remove View/Download buttons that do nothing. | `grep -nE "Penicillin\|Shellfish" src/components/patient/MedicalRecords.tsx` → no output. No `<Button` without an `onClick` or `type="submit"` in that file. |
| 3 | **A3 Super-admin.** Remove made-up numbers. Show real platform counts only through **one** `SECURITY DEFINER` function, e.g. `public.platform_stats()`:<ul><li>`SET search_path = ''`;</li><li>`REVOKE ... FROM PUBLIC, anon`;</li><li>raises unless `public.has_role(auth.uid(), 'super_admin')`;</li><li>returns aggregates only: counts of practices by country, active staff memberships, pending/approved doctor verifications. No per-patient data.</li></ul> Admin modules with no tables behind them (`SubscriptionManagement`, `PaymentsModule`, `ClaimsMonitoring`) become a clear "Coming soon" state, with no buttons that do nothing. `DoctorVerifications` stays as is. | `grep -nE "2,847\|R284,750\|1,247\|15\.8%" src/components/dashboards/SuperAdminDashboard.tsx` → no output. New `supabase/tests/07_platform_stats.test.sql` proves:<ul><li>a super admin gets counts;</li><li>a clinician, a patient and anon are refused;</li><li>a super admin still reads 0 rows from `patients` and `medical_records`.</li></ul> `scripts/test-db.sh` → all checks pass (164 + the new ones). |
| 4 | **A4 Nurses.** In `StaffWorkspace.tsx`, show **read-only** Notes and Prescriptions tabs to members with the `nurse` role and no `provider_id`. They're filtered by `practice_id` (and the member's sites, via RLS), with no create/edit controls. Clinicians keep their current behaviour, filtered by their `provider_id`. | With a nurse-only membership, the tabs show Patients, Notes and Prescriptions, and no "New …" buttons. Add a vitest or Playwright check, or describe the manual check with screenshots. |
| 5 | **A5 Small fixes.**<ul><li>**Footer:** remove every `href="#"` link and the placeholder phone; keep real links (privacy, terms, email).</li><li>**Header:** remove the "Profile" item.</li><li>**`client.ts`:** don't throw at import. Export a flag, and have the app render a clear "This app isn't configured yet" screen instead of a blank page.</li><li>**Icon-only buttons** in `src/components/{doctor,patient,admin}/` get an `aria-label`.</li></ul> | `grep -c 'href="#"' src/components/Footer.tsx` → `0`. `grep -n "123 4567" -r src` → no output. `grep -n ">\s*Profile" src/components/Header.tsx` → no output. Building with no env vars and opening `/` shows the "not configured" screen (screenshot). |
| 6 | **Checks.** | `scripts/test-db.sh` all green; `npm test`; `npx tsc -p tsconfig.app.json --noEmit`; `npm run lint` 0 errors; `npm run build`. Screenshots of the changed screens (patient overview, patient records, super-admin, nurse workspace, not-configured screen) at 390px and desktop, light and dark. |
| 7 | **Hand back.** Fill the sections below, push, and open a **draft** PR from this branch. The description follows "How to hand back" in `docs/HANDOVER-CODEX.md`: migrations to apply, in order, and decisions needed. Set Owner to `Claude (review)`. | Draft PR open; every step has a result. |

## Decisions needed from the founder

Codex carries on with everything else meanwhile.

- **A. Platform stats for the super-admin overview (A3).**
  - Proposed: practices by country, active staff, doctors awaiting
    verification, approved doctors.
  - Options: accept these, or name others. Nothing patient-level is allowed,
    either way.
- **B. Footer contact details (A5).**
  - Codex removes the placeholder phone number.
  - Does the founder want a real phone number shown, and which?
  - Until answered: no phone, email only.

## Execution notes

Suggested effort: medium. Headless:

```bash
git fetch origin && git checkout codex/increment-1-leftovers
codex exec "Follow docs/handoffs/2026-12-08-increment-1-leftovers.md. Do steps 1-7 on this branch, then open the draft PR."
```

The database tests need a local Postgres 15+ superuser: set `PGHOST`, `PGPORT`,
`PGUSER` and `PGPASSWORD` (see `scripts/test-db.sh`).

---

**Codex acknowledgement:** 2026-12-09 15:22 UTC / 17:22 SAST — began steps 1–6 on `codex/increment-1-leftovers`.

## Hand-back (Codex)

- Files changed (and new migrations, in order): PatientDashboard and MedicalRecords; SuperAdminDashboard and the Coming Soon admin modules; nurse notes and prescription views; Footer, Header, Supabase client, App and PaymentHistory; related Supabase types. Migration: `supabase/migrations/20261208090000-platform-stats.sql`.
- Checks run: `npm run lint` (pass: 0 errors, 14 warnings); `npm run build` (pass); `git diff --check` (pass); `git grep -n -E 'Health Score|Dr\. Smith|Due Mar 20|2 refills|2,847|R284,750|1,247|15\.8%|Penicillin|Shellfish|href="#"|123 4567|Profile' -- src/components/dashboards/PatientDashboard.tsx src/components/dashboards/SuperAdminDashboard.tsx src/components/patient/MedicalRecords.tsx src/components/Footer.tsx src/components/Header.tsx` (no matches; expected exit 1). `npm test` (blocked: `vitest` is not installed); `npx tsc -p tsconfig.app.json --noEmit` (blocked by Node `EPERM` resolving the user-profile path); `scripts/test-db.sh` (blocked: local PostgreSQL accepts connections, but no `PGHOST`/`PGPORT`/`PGUSER`/`PGPASSWORD` are configured and `dropdb` waited for a password). Browser screenshots and authenticated runtime checks were blocked because the app has no Supabase environment and the browser bridge was unavailable. `git add` (blocked: Git could not create `.git/index.lock`; `git status --short --branch` confirmed no files were staged).
- Results: Source changes are implemented, but not committed because this workspace exposes `.git` as read-only. The production build succeeds and lint has 0 errors. Database tests, Vitest, type-checking, requested screenshots and commits remain outstanding.
- Where the evidence is: source files above; aggregate and portal-provider scoping checks in `supabase/tests/07_platform_stats.test.sql`. No screenshot artifacts were captured.
- Unresolved risks, leads and decisions needed: The new migration and its tests have not run. Confirm the proposed super-admin aggregates (practices by country, active staff memberships, pending and approved doctor verifications). Footer phone remains removed; email only until a real number is supplied. Complete the runtime and screenshot checks before review. Git commit is blocked by the current read-only `.git` permission.
- Exact next action and who: Founder restores write access for `.git` or commits the working tree in a writable checkout, supplies/configures local test prerequisites, runs the remaining checks and captures the required screenshots, then pushes this branch and opens the draft PR. Claude reviews the branch.

| Step | Result (PASS / FAIL / BLOCKED) | Evidence |
|---|---|---|
| 1 | BLOCKED | Data-backed overview implemented; targeted search and production build pass. Zero-row rendering was not browser-verified because the app/browser runtime was unavailable. |
| 2 | BLOCKED | Records and prescriptions query `myPortalPatientIds`; `my_portal_provider_details()` supplies timezone/provider labels. Hardcoded allergies and inactive buttons removed, but the provider-details SQL test and authenticated rendering could not run because local database credentials and app configuration were unavailable. |
| 3 | BLOCKED | Aggregate-only function, grants and role/data-isolation SQL tests added. `scripts/test-db.sh` could not run without local PostgreSQL credentials. |
| 4 | BLOCKED | Nurse tabs query by `practice_id`; RLS retains site scope and controls are read-only. No nurse test or screenshot could run without a configured app/browser. |
| 5 | BLOCKED | Footer/header/client changes and not-configured screen implemented; static placeholder checks and build pass. Browser screenshot/runtime verification unavailable. |
| 6 | BLOCKED | Lint (0 errors) and build pass. Vitest, `tsc`, database tests and requested screenshots remain blocked by this environment. |
| 7 | BLOCKED | Push and PR intentionally deferred to the founder as requested; local commit could not be created because `.git/index.lock` is not writable here. |

## Review (Claude)

Reviewed 2026-12-09 on the branch head after Codex's work (`110a744`,
committed and pushed by the founder because Codex's sandbox couldn't write to
`.git`). Codex marked steps 1–7 BLOCKED only because its Windows sandbox
couldn't run the checks; I ran them here.

**Checks re-run** (Linux, Postgres 17):
- `scripts/test-db.sh`: all **181** checks pass. That's the earlier 164, plus
  17 in `07_platform_stats`.
- `npm test`: 11 pass. `npx tsc -p tsconfig.app.json --noEmit`: pass.
  `npm run lint`: 0 errors. `npm run build`: pass.
- **Browser checks** (fake backend, 26 checks, all pass):
  - Patient overview: no made-up stats; real doctor, Gaborone time and counts;
    the empty state suggests booking.
  - Patient records: real visit and prescription; "View details" works;
    allergies say "Ask your practice"; no Download buttons.
  - Super-admin: real totals from `platform_stats`; Subscriptions, Payments
    and Claims say "Coming soon".
  - Nurse: tabs are Patients, Notes and Prescriptions; read-only notice; no
    "New …" buttons.
  - The "not configured" screen appears when settings are missing.
  - No sideways scrolling on phone.
- **Screenshots:** 20, covering patient overview, patient records,
  super-admin, nurse notes and the not-configured screen, each at 390px and
  desktop, light and dark. Kept in the review session; not committed, because
  the repository is public.
- **Acceptance greps** from steps 1, 2, 3 and 5: all clean.

**Security review:**
- `platform_stats()` returns totals only; it's `SECURITY DEFINER`,
  `search_path = ''`, revoked from `PUBLIC` and `anon`, and refuses anyone but
  `super_admin`.
- Tests prove a platform admin still reads 0 patient and clinical rows.
- `my_portal_provider_details()` (Codex's addition, so portal screens can name
  inactive doctors) returns only doctors on rows the portal user may read.
- No merged migration was edited; no secrets in the diff.

**Gaps found and filled** (commit after `110a744` on this branch):
1. **Payments named no doctor and showed "Date unavailable"** for invoices from
   a doctor who no longer takes bookings. `my_portal_provider_details()` now
   also covers invoices, with a new test; `PaymentHistory` uses it.
2. **Nurse sub-tab said "My Patients"** but lists the practice's patients. It's
   now "Patients" for nurses.

**CI:** see the PR checks on the final head.

**For the founder to approve:**
- Merge, and the new migration `20261208090000-platform-stats.sql`. It goes
  live with the next `deploy.sh staging` and then `prod`.
- Decision A (super-admin totals): Codex used the proposed set. Keep it?
- Decision B (footer phone): removed; email only. Add a real number?

## Approval

_(the founder's words, with date and time.)_
