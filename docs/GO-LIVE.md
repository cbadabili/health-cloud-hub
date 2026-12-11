# Go-live checklist and runbook (pilot)

**For:** the founder. **Pilot:** 2–3 clinics in Botswana and South Africa.
**Status:** engineering for the pilot scope is built and tested. What is left
are the founder-only steps below. Each one names who does it and how.

> **Claims rule** (from `docs/compliance/REGULATORY_READINESS.md`): say
> "built for POPIA & DPA", never "compliant", until that document's
> "Before claiming compliance" list is done.

---

## 1. Scope of the pilot

| In the pilot | Built in |
|---|---|
| Practices, sites, staff roles, two-step sign-in, invitations, audit log | Increment 1 |
| Patient registry, diary, today's queue, check-in, availability, portal booking | Increment 2 |
| Consultations: vitals, allergies, ICD-10 diagnoses, notes signed then amend-only, prescriptions, referral letters, documents | Increment 3 (PR #26) |
| Billing: price list, invoices, payments, receipts, credit notes, cash drawer, daily summary; portal invoices | Increment 4 (PR #27) |
| Hosting in Azure South Africa North, nightly backups, restore drill | Azure PRs (merged) |
| Point-in-time recovery (restore to any second in 35 days) | PR #28 |

**Deferred until after the pilot**:

| Deferred | What the clinics do in the meantime |
|---|---|
| Medical-aid claims (Increment 5) | Invoices record the scheme and member number. Clinics submit claims through the scheme's own portal or their existing switch. |
| SMS and email reminders, emailed invitations (Increment 6) | Reception phones patients. Invitation links are copied from the Staff screen and sent by hand. |
| Reports beyond the daily cashier summary, data imports (Increment 7) | Patients are registered by hand. Existing records stay in the old system for reference. |
| Video for telehealth | The app shows "Video coming soon". |
| Online payment in the portal | Patients pay at the desk, by card or EFT, or through their medical aid. |

All of the above is merged to `main` (PRs #26–#29, 11 Dec 2026).

### Hosting: Azure for patients, Lovable Cloud for the editor preview
- **Staging and production run on Azure** (South Africa North), as below, so
  patient data stays in South Africa.
- **The Lovable editor preview runs on Lovable Cloud**, Lovable's own
  database, using the `.env` Lovable commits. Use it for trying screens with
  **made-up data only, never real patients**. It is outside South Africa and
  is not covered by our backups.
- Vercel builds use the Azure address and key that `deploy.sh` prints. They
  override the `.env`, so the two never mix (`src/integrations/db.ts`).
- **Schema in both places.** `supabase/migrations/` is the source: CI tests
  it, and `deploy.sh` applies it to Azure. Lovable Cloud applies its copies in
  `drizzle/migrations/`, and CI (`scripts/check-migration-copies.sh`) fails if
  a copy drifts from its source. A schema change made in Lovable must be
  copied back into `supabase/migrations/` with a test, or Azure never gets it.
- Lovable commits straight to `main`. Check that CI on `main` is green after
  each Lovable session.

---

## 2. Readiness matrix

✅ done · 🟡 founder action needed · ⛔ blocks go-live until done

| Area | Status | What's left / who |
|---|---|---|
| App features for the pilot | ✅ | Merged. |
| Database tests (RLS, roles, concurrency, upgrade) | ✅ | 416 checks, run in CI on every PR. |
| Staging environment | ⛔ | Founder: `infra/azure/README.md` steps 1–4 in Cloud Shell. |
| Production environment | ⛔ | Founder: README step 5, only after staging passes §4 below. |
| DNS (`api.`, `staging.` subdomains of `clinithetics.beedab.com`) | ⛔ | Founder: add the records `deploy.sh` prints. |
| Vercel settings (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` for Preview and Production) | ⛔ | Founder: values printed by `deploy.sh`; the anon key is public by design. |
| Email (sign-up confirmations, password resets) | ⛔ | Founder: `ops.sh <env> email-setup`, then re-run `deploy.sh`. |
| Backups and restore drill | ⛔ | Founder: README step 6 (nightly backup drill **and** point-in-time drill) on staging, then on production. Keep the output. |
| Lock backup retention | 🟡 | Founder: README step 7, once happy. |
| First platform admin | ⛔ | Founder: README step 8. |
| ICD-10 code list | ⛔ | Founder, **decision A**: get the WHO ICD-10 file and confirm the licence for commercial use, then run `scripts/import-icd10.sh` (needs `code,description` columns). Without it, diagnosis search finds nothing. For the Lovable preview (no direct database access), `scripts/import-icd10.sh --emit-sql codes.csv out/` writes files to paste into Lovable's SQL editor. |
| Price lists | 🟡 | Each clinic's manager or biller enters prices in Billing → Price list (nothing is seeded). |
| Provider working hours | 🟡 | Each clinic's manager: Availability tab. Portal booking only offers times inside these. |
| Tax invoices / VAT | ⛔ | Founder + accountant: must printed invoices say "Tax invoice" with a VAT number (South Africa if VAT-registered; Botswana VAT)? Today they say "Invoice" and show no VAT. Small change once decided. |
| Pula prices on the pricing page | 🟡 | Founder: fill `BWP` in `src/config/pricing.ts` (`PLAN_PRICES`). They show as "Contact us" until filled in. |
| Privacy policy, terms, company details | ⛔ | Founder + counsel: fill the `null` values in `src/content/*.ts`; pages show "To confirm" until then. |
| Information Officer (SA) / DPO (Botswana) | ⛔ | Founder: appoint and register (REGULATORY_READINESS §6). |
| Operator agreement with each clinic; DPAs with Microsoft and Vercel | ⛔ | Founder + counsel. |
| Botswana "copy must remain in Botswana" question | ⛔ | Founder + counsel: Botswana clinics' data is stored in South Africa. Get a written view before a Botswana clinic goes live. A South African clinic can go live first. |
| Breach response plan | ⛔ | Founder: fill §6 below and keep it with the clinic contracts. |

---

## 3. Before the first clinic: one-time setup (founder)

1. **Staging**: follow `infra/azure/README.md` steps 1–4, or let Claude run
   `deploy.sh` (the README's "Letting Codex … deploy" section applies to
   Claude too).
2. **Smoke test staging** with `bash infra/azure/ops.sh staging smoke`, then
   walk through §4 by hand.
3. **Import ICD-10** on staging with `scripts/import-icd10.sh` (run it with the
   staging database URL). Check that the diagnosis search finds "J06.9".
4. **Drills on staging**: README step 6. Save both outputs.
5. **Production**: README step 5, then step 8.
   - Import ICD-10 into production.
   - Run the drills again on production.
6. **Legal**: privacy policy, terms, operator agreement, Information Officer.
   The pages show "To confirm" until these are done. **Don't onboard a clinic
   while they do.**

---

## 4. Acceptance walk-through (staging, about 45 minutes)

Use test patients only. Never use real patient data on staging.

1. **Practice and staff**:
   - sign up as an owner; set up two-step sign-in; create the practice;
   - invite a receptionist and a clinician;
   - approve the clinician's registration as platform admin.
2. **Front desk**:
   - register a patient;
   - book an appointment in the Diary;
   - check the patient in from Today.
3. **Consultation** (as the clinician):
   - start the consultation from Today;
   - record vitals and an allergy;
   - add diagnosis J06.9 and a note;
   - prescribe and print the prescription;
   - sign;
   - confirm the note can no longer be edited, then add an amendment.
4. **Billing** (as reception):
   - open the cash drawer;
   - click Bill on the finished visit;
   - add the consultation fee and issue the invoice;
   - take part of it in cash and the rest by card;
   - print the invoice and a receipt;
   - count and close the drawer.
5. **Manager**:
   - Cashier → Daily summary shows the day's totals and the drawer's variance;
   - the Audit log shows the steps above.
6. **Portal**:
   - link the patient's portal account (reception verifies ID);
   - the patient sees the signed consultation and the invoice, and can print it;
   - the patient never sees a draft.
7. **Phone**: repeat steps 3 and 4 on a phone, in light and dark mode.

If any step fails, stop and report it with a screenshot. Don't work around it.

---

## 5. Day-to-day running

| When | What | How |
|---|---|---|
| Every morning (pilot weeks) | Any alert emails overnight? | Azure sends email for server down, disk, backup missing, and WAL shipping stopped. |
| Weekly | Health check | `bash infra/azure/ops.sh prod check` |
| Quarterly | Restore drills | README step 6, on production. Keep the output. |
| On every update | Deploy staging, smoke, then production | README "Updating later"; deploy production outside clinic hours (the database restarts for a few seconds). |

### Something was deleted or changed by mistake
1. Note **when** it happened, as exactly as possible.
2. Rebuild the database as it was just before, as a separate copy:
   ```bash
   bash infra/azure/ops.sh prod restore-to-time "2026-12-11 15:41:00+02"
   ```
3. Copy the lost rows back through Studio. Replacing the whole live database
   is the last resort; it is described in README "Point-in-time recovery".
4. Remove the copy:
   ```bash
   bash infra/azure/ops.sh prod restore-stop
   ```

### The app is down
1. Run `bash infra/azure/ops.sh prod check` and `logs`.
2. If the server is gone, see README "If something goes wrong". Restore with
   `--from-azure`. At most about 6 minutes of changes can be lost.

### Downtime procedure for the clinics (give them this on day 1)
- Keep a paper day sheet with name, ID, time, reason, fee, and how the patient paid.
- Write paper receipts from a numbered receipt book. Afterwards, enter each
  payment against its invoice, with the paper receipt number as the reference.
- Write consultation notes on paper and add them to the consultation when the
  app is back. Note in the text that they were written on paper during downtime.

---

## 6. Incident contacts (founder fills in before go-live)

| Role | Name | Phone | Email |
|---|---|---|---|
| Technical lead (first call) | | | |
| Information Officer (SA) | | | |
| Data Protection Officer (Botswana) | | | |
| Counsel | | | |
| Azure support plan / account | | | |

Deadlines if personal data is breached:
- **South Africa:** notify the Information Regulator (eServices portal) and
  the affected people as soon as reasonably possible.
- **Botswana:** notify the IDPC within 72 hours **[verify with counsel]**.

Details are in `docs/compliance/REGULATORY_READINESS.md`.
