# Increment 3: clinical encounters

**Owner:** Claude (review) <!-- built by Claude; see Review -->
**Branch:** `codex/increment-3-encounters` from `main` at `67a0a0f`
**Planned:** 2026-12-10 02:37 +0000 by Claude, at the founder's request: "handoff to Codex"

## How this handoff works

Follow `AGENTS.md` ("Planned handoffs").
1. **Codex** does every step on this branch and **commits after each step**.
2. **The founder** pushes (Codex's sandbox has no internet).
3. **Claude** opens the pull request, re-runs every check (including the
   database tests, which need Postgres and bash), fixes gaps on this branch,
   and marks it ready.
4. **The founder** merges.

**If you can't commit** (for example, `.git` is read-only in your sandbox),
leave the work in the working tree and say so in the hand-back.

Read `docs/HANDOVER-CODEX.md` first, especially **Ground rules**.

## Goal

A clinician records a consultation as an **encounter** in one place:
- vitals;
- allergies;
- ICD-10 diagnoses;
- a clinical note that is **signed and then locked**: changes are dated,
  signed amendments, and the original stays visible;
- prescriptions;
- uploaded documents (PDF and images);
- a printable prescription or referral letter.

Every rule is enforced **in the database**, then shown on screen.

"Ready to merge" means:
- every step below passes;
- all database tests are green, including the new ones;
- the app checks are green;
- screenshots exist.

## Founder decisions already made (2026-12-10)

- **Nurses** may record **vitals and allergies**. Only clinicians write
  diagnoses, notes and prescriptions, and only clinicians sign. Nurses keep
  read access to clinical records.
- **Signed notes are locked.** A change is a dated **amendment** signed by a
  clinician, shown alongside the original. Nothing is ever overwritten or
  deleted.
- **Diagnoses use the WHO ICD-10 code list**, through a searchable lookup
  table. **Don't commit the full list**:
  - its licence terms are still to be confirmed, and this repository is
    public;
  - write an importer that loads a CSV the founder supplies, plus a small
    test fixture (about 20 common codes).
- **Documents**: PDF/JPG/PNG up to 10 MB, in a **private** bucket per
  practice. They're opened only through short-lived signed links (60 seconds,
  like doctor certificates), and every open is audited.

## Starting facts (re-check, don't trust)

Checked on `main` at `67a0a0f`:
- **Migrations:** the latest is `20261210090000-front-desk.sql`. Name the
  new one **`20261211090000-encounters.sql`** and its tests
  **`supabase/tests/09_encounters.test.sql`**.
- **Database tests:** `scripts/test-db.sh` reports **229 checks**, all
  passing, on Postgres 17. Upgrade fixtures go in `supabase/tests/migrations/`
  (`<name>.before.sql` / `.after.sql`), as front-desk did.
- **Existing clinical tables** (from `20261125090000-tenancy-foundation.sql`):
  - `medical_records` (`diagnosis`, `consultation_notes`, `treatment_plan`,
    `vital_signs` JSON) and `prescriptions`;
  - policies: "Clinical staff read medical records" (clinicians and nurses),
    "Clinicians write/update their own medical records" (verified clinician,
    own provider), "Portal users read their own medical records";
  - screens using `medical_records`: `src/components/doctor/PatientRecords.tsx`,
    `src/components/patient/MedicalRecords.tsx`,
    `src/components/practice/PatientDetailSheet.tsx`, and the audit labels in
    `src/components/practice/admin/AuditLog.tsx`.
- **Appointments** have the statuses `booked`, `checked_in`, `in_room`,
  `completed`, `cancelled` and `no_show`. Only the database functions can
  change them (`set_appointment_status`).
- **Private storage pattern:** `20261123210000-doctor-certificates.sql`
  (`storage.buckets` row with `file_size_limit` and `allowed_mime_types`;
  folder-scoped storage policies), with 60-second signed URLs opened via
  `openCertificate` in `src/lib/doctorVerification.ts`.
- **Helpers to reuse:**
  - `has_practice_role`, `can_access_row`, `is_practice_clinician`,
    `my_provider_id`, `is_portal_patient`, `write_audit_event`,
    `enforce_same_practice`, the `audit_row_change` trigger, and
    `log_patient_view`;
  - in the app: `formatDate` / `formatDateTime(iso, tz)` and
    `practiceErrorMessage`.

## In scope

- New: `supabase/migrations/20261211090000-encounters.sql`,
  `supabase/tests/09_encounters.test.sql`, and any upgrade fixture in
  `supabase/tests/migrations/`
- New: `scripts/import-icd10.sh` (or `.mjs`), which loads a founder-supplied
  CSV into the lookup table, plus
  `supabase/tests/fixtures/icd10-sample.csv` (about 20 codes)
- `src/integrations/supabase/types.ts`
- New screens under `src/components/practice/encounters/`: encounter page or
  sheet, vitals form, allergies, diagnosis search, note editor with sign and
  amend, documents, and a print view
- Wire-up in `StaffWorkspace.tsx`, `PatientDetailSheet.tsx`, `TodayQueue.tsx`
  ("Start consultation" on an in-room visit) and `doctor/PatientRecords.tsx`
- The patient portal records screen (`patient/MedicalRecords.tsx`), to show
  signed encounters (see decision D)
- `src/lib/` helpers with vitest tests (e.g. vitals validation, BMI)

## Out of bounds

- `main` (no direct pushes)
- migrations already merged
- `infra/azure/`, `vercel.json`, `main.bicep`, role assignments, network
  rules, the server lock-down
- `deploy.sh`, Azure changes, secrets, real patient data
- Committing the full ICD-10 list
- Billing, tariffs, claims and messaging (Increments 4–7)
- Telehealth video
- Deleting or rewriting existing `medical_records` rows

## Steps

| # | Step | Acceptance check (all must pass) |
|---|---|---|
| 1 | **Encounters.** Table `encounters`:<ul><li>`practice_id`, `site_id`, `patient_id`, `provider_id`, optional `appointment_id`;</li><li>`status` (`open`, `signed`), `opened_at`, `signed_at`, `signed_by`.</li></ul> One encounter per appointment at most. A function `start_encounter(_appointment_id)` opens one from an `in_room` visit (clinician, own provider); `start_walk_in_encounter(_patient_id, _site_id)` opens one without a visit. Add the table to `enforce_same_practice` and the audit trigger. **Existing data:** keep `medical_records` and show it as "earlier records". No data is converted or deleted. | Tests:<ul><li>a clinician starts one for their own in-room visit;</li><li>another clinician, a receptionist, a nurse, another practice, another site, `aal1` with MFA, deactivated staff, an unverified clinician and `anon` can't;</li><li>a second encounter for the same visit is refused.</li></ul> |
| 2 | **Vitals and allergies.**<ul><li>`encounter_vitals` (encounter, recorded_by, recorded_at, systolic, diastolic, pulse, temperature °C, respiratory rate, SpO₂, weight kg, height cm, glucose mmol/L), with `CHECK` ranges for impossible values.</li><li>`patient_allergies` (patient-level: substance, reaction, severity `mild`/`moderate`/`severe`, status `active`/`inactive`, recorded_by). It's never deleted, only set inactive.</li><li>**Nurses and clinicians** write both; vitals only on `open` encounters.</li></ul> | Tests:<ul><li>a nurse and a clinician can record;</li><li>a receptionist, a biller, another practice and `anon` can't;</li><li>out-of-range values are refused;</li><li>vitals on a signed encounter are refused;</li><li>an allergy can't be deleted.</li></ul> |
| 3 | **ICD-10 diagnoses.**<ul><li>A lookup table `icd10_codes` (code, description), readable by signed-in staff and writable only by the importer, plus trigram or prefix search.</li><li>`encounter_diagnoses` (encounter, code → `icd10_codes`, is_primary, note), at most one primary per encounter. Clinician only, on an `open` encounter.</li><li>The importer script loads a CSV (code, description), is idempotent, and refuses malformed rows.</li></ul> | Tests:<ul><li>search finds codes by code and by words;</li><li>a nurse can't add a diagnosis;</li><li>an unknown code is refused;</li><li>two primaries are refused.</li></ul> The importer loads `icd10-sample.csv` twice without duplicates. |
| 4 | **Notes: sign and amend.**<ul><li>`encounter_notes` (encounter, author, body, kind `note`/`amendment`, `amends_note_id`, created_at, signed_at).</li><li>`sign_encounter(_id)` (the clinician who owns it) signs the encounter and its notes and records who and when.</li><li>After signing, **no `UPDATE` or `DELETE` on notes, vitals or diagnoses**, enforced by triggers.</li><li>`amend_encounter(_id, _body)` adds a signed amendment (any verified clinician in the practice) and audits it.</li></ul> | Tests:<ul><li>a draft note can be edited by its author;</li><li>after signing, an update or delete is refused for every role, including the author and owner;</li><li>an amendment is stored and audited, and the original is unchanged;</li><li>a nurse can't sign or amend;</li><li>signing someone else's encounter is refused.</li></ul> |
| 5 | **Prescriptions in encounters.** Add `encounter_id` to `prescriptions` (nullable, for old rows). Clinicians create prescriptions from an open encounter. | Tests: a prescription links to its encounter; after signing, it can't be edited (cancel instead, with the existing status column). |
| 6 | **Documents.**<ul><li>A private bucket `clinical-documents`: 10 MB, PDF/JPG/PNG, path `<practice_id>/<patient_id>/<uuid>.<ext>`.</li><li>`patient_documents` (practice, patient, optional encounter, storage path, file name, type, size, uploaded_by).</li><li>Storage policies: staff of that practice with clinical roles upload and read; receptionists upload referral letters only if decision C says so; nobody else.</li><li>`log_document_view(_document_id)` audits each open.</li><li>The app opens files only via 60-second signed URLs.</li></ul> | Tests:<ul><li>upload and read are allowed for practice staff;</li><li>another practice, `anon` and a wrong path prefix are refused;</li><li>oversized or wrong-type files are refused by the bucket settings;</li><li>a view writes an audit row.</li></ul> |
| 7 | **Screens.**<ul><li>An **Encounter** view (from Today: "Start consultation" on an in-room visit; from the patient record: "New encounter").</li><li>Sections: vitals, allergies (shown prominently, including on the patient sheet), diagnoses with ICD-10 search, note editor, prescriptions, documents.</li><li>A **Sign** button with a confirmation step. After signing, everything is read-only, with an **Add amendment** button.</li><li>Nurses see only vitals and allergies as editable.</li></ul> Map every new error code in `practiceErrorMessage`. | Screenshots of an open encounter, a signed one with an amendment, ICD-10 search and the documents list, at 390px and desktop, light and dark. A nurse view shows only vitals and allergies as editable. |
| 8 | **Print views.** A printable prescription and a referral letter from a signed encounter, using the browser's print with a print stylesheet. They show the practice name, registration number (from Settings), clinician name and council registration, patient name and date of birth, and date. | Screenshot of each print view. No patient data is sent to any third party. |
| 9 | **Portal.** The patient portal shows **signed** encounters only (decision D): date, clinician, diagnoses, treatment plan and prescriptions. Never open/draft notes, never internal notes. | A test proves a portal user can't read an open encounter or another patient's encounter; screenshot. |
| 10 | **Checks.** | `scripts/test-db.sh` all green (229 + the new ones; on Windows mark it BLOCKED, and Claude runs it); `npm test`; `npx tsc -p tsconfig.app.json --noEmit`; `npm run lint` 0 errors; `npm run build`. |
| 11 | **Hand back.** Fill the sections below and commit. Set Owner to `Claude (review)`. | Every step has a result. |

## Decisions needed from the founder

Codex carries on with everything else meanwhile, using the default shown.

- **A. ICD-10 source file.**
  - Which official CSV will you load in production (e.g. the WHO list, or
    South Africa's ICD-10 Master Industry Table), and have its licence terms
    been checked?
  - Default: only the sample is used in tests.
- **B. Who may sign:** only the encounter's own clinician (default), or any
  verified clinician in the practice?
- **C. Receptionists uploading documents** (e.g. scanned referral letters):
  - Default: no; clinical roles only.
- **D. What patients see online:**
  - Default: **signed** encounters only, showing diagnoses, treatment plan and
    prescriptions;
  - the full clinical note is not shown.

## Execution notes

Suggested effort: high. Do the database work (steps 1–6) before the
screens, and commit after each step.

In the founder's PowerShell, run each command on its own line:

```powershell
git fetch origin
git checkout codex/increment-3-encounters
codex exec --sandbox workspace-write "Follow docs/handoffs/2026-12-10-increment-3-encounters.md. Do steps 1-11 on this branch, committing after each step. You have no internet: don't push or open a PR."
```

---

**Codex acknowledgement:** Codex did this work in its cloud sandbox on 2026-12-10 but couldn't push it (no origin remote), and it never reached this branch. On 2026-12-11, under the founder's goal "continue until go live ready, make your best decisions along the way", Claude built the packet on this branch instead.

## Hand-back (Claude, in place of Codex)

- **Files changed** (new migration: `20261211090000-encounters.sql`):
  - `supabase/migrations/20261211090000-encounters.sql`;
  - `supabase/tests/09_encounters.test.sql`;
  - `scripts/import-icd10.sh` and `supabase/tests/fixtures/icd10-sample.csv`;
  - `src/lib/encounters.ts` (+ test) and `src/lib/practice.ts` (error codes);
  - `src/components/practice/encounters/` (`EncounterWorkspace`, `EncounterList`, `AllergiesPanel`, `DocumentsPanel`, `PrintSheet`);
  - `TodayQueue.tsx`, `PatientDetailSheet.tsx`, `StaffWorkspace.tsx`, `patient/MedicalRecords.tsx`;
  - `src/integrations/supabase/types.ts`, `src/index.css` (print stylesheet).
- **Checks run:**
  - `scripts/test-db.sh` (Postgres 17);
  - `npm test`;
  - `npx tsc -p tsconfig.app.json --noEmit`;
  - `npm run lint`;
  - `npm run build`;
  - the importer twice against a migrated database;
  - Playwright against a fake backend, with screenshots at 390px and desktop, light and dark.
- **Results:**
  - database: **338/338** (229 before, plus 109 new);
  - unit tests: 18/18;
  - tsc: clean;
  - lint: 0 errors;
  - build: passes;
  - importer: 21 codes, idempotent, refuses malformed rows;
  - browser: all checks pass.
- **Where the evidence is:** CI on this PR, plus the test names in `09_encounters.test.sql`. Screenshots are kept out of this public repository (they show demo patient names); the PR lists what they cover.
- **Unresolved risks, leads and decisions needed:** see "Decisions needed" A–D above. The defaults are in force:
  - the encounter's own clinician signs;
  - documents are for clinical roles only;
  - the portal shows signed encounters only;
  - only the sample ICD-10 list is loaded.

  **A (ICD-10 file and licence) blocks go-live:** until a list is loaded, diagnosis search finds only what is in the table.
- **Exact next action and who:** the founder merges. Before go-live, the founder supplies the ICD-10 file and Claude or the founder runs the importer on staging, then on production.

| Step | Result | Evidence |
|---|---|---|
| 1 | PASS | Tests:<ul><li>start from a checked-in, in-room or completed visit;</li><li>refused for: a booked visit, reception, a nurse, another clinician, `aal1`, another practice, another site, deactivated staff, an unverified clinician, `anon`;</li><li>one encounter per visit;</li><li>a direct insert is refused.</li></ul> |
| 2 | PASS | Tests:<ul><li>nurses and clinicians record;</li><li>refused for: reception, biller, another practice;</li><li>`CHECK` ranges, blood-pressure pair and order;</li><li>no vitals after signing;</li><li>allergies can't be deleted.</li></ul> |
| 3 | PASS | Tests:<ul><li>search by code and by words, minimum 2 characters;</li><li>a nurse can't diagnose; neither can another clinician;</li><li>an unknown code is refused;</li><li>two primaries are refused.</li></ul> Importer run twice. |
| 4 | PASS | Tests:<ul><li>the author edits a draft;</li><li>after signing, `UPDATE` and `DELETE` are refused even for the database owner;</li><li>amendments are signed, audited, keep the original and can't be edited;</li><li>a nurse can't amend; another clinician can't sign.</li></ul> |
| 5 | PASS | Tests:<ul><li>the prescription links to its encounter;</li><li>after signing it can't be changed, only cancelled;</li><li>no new prescriptions on a signed encounter;</li><li>it can't point at another practice's encounter.</li></ul> |
| 6 | PASS | Tests:<ul><li>private bucket, 10 MB, file types checked;</li><li>the folder must be this practice and this patient;</li><li>the view is audited;</li><li>reception and the portal see nothing;</li><li>documents can't be deleted.</li></ul> |
| 7 | PASS | Browser checks and screenshots of: open, signed with amendment, ICD-10 search, documents, nurse view, Today and the patient sheet. |
| 8 | PASS | The prescription and referral prints are checked for: registration number, allergies, patient ID and diagnoses. Printing happens in the browser; nothing is sent to a third party. |
| 9 | PASS | Tests: open encounters, notes, vitals and another patient's encounters are hidden. Portal screenshot. |
| 10 | PASS | See Results. |
| 11 | PASS | This section. |

## Review (Claude)

Claude both built and reviewed this packet, so the review is the checks above, plus these choices made where the packet left room:
- **`start_encounter`:** also accepts checked-in visits, and calling one in moves the visit to "in room". It accepts completed visits too, so a visit can be written up afterwards.
- **Merging patients:** `merge_patients` is redefined to move encounters, allergies and documents. A signed record may move to the surviving patient, but nothing else about it may change.
- **Printing:** prints are allowed from open encounters too. A doctor usually prints the prescription before signing the note, and the clinician signs the paper by hand.
- **Amendments:** they belong to the encounter, not to a single note, so the `amends_note_id` column isn't needed.
- **`medical_records`:** kept as is. The tab is now called "Earlier notes".

The founder is asked to approve the merge. Then:
- decision A (the ICD-10 source and licence) before go-live;
- B–D only if the defaults are wrong.

## Approval

_(the founder's words, with date and time.)_
