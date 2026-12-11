# Go-live checklist and runbook (pilot)

**For:** the founder. **Pilot:** 2–3 clinics in Botswana and South Africa.
**Backend:** **Lovable Cloud** (decided 11 Dec 2026). The Azure set-up in
`infra/azure/` is kept as a fallback but is not in use.
**Status:** engineering for the pilot scope is built, merged and tested. What
is left are the founder-only steps below. Each one names who does it and how.

> **Claims rule** (from `docs/compliance/REGULATORY_READINESS.md`): say
> "built for POPIA & DPA", never "compliant", until that document's
> "Before claiming compliance" list is done.

---

## 1. Scope of the pilot

| In the pilot | Built in |
|---|---|
| Practices, sites, staff roles, two-step sign-in, invitations, audit log | Increment 1 |
| Patient registry, diary, today's queue, check-in, availability, portal booking | Increment 2 |
| Consultations: vitals, allergies, ICD-10 diagnoses, notes signed then amend-only, prescriptions, referral letters, documents | Increment 3 |
| Billing: price list, invoices, payments, receipts, credit notes, cash drawer, daily summary; portal invoices | Increment 4 |
| Hosting, sign-in, file storage, backups | Lovable Cloud |

**Deferred until after the pilot**:

| Deferred | What the clinics do in the meantime |
|---|---|
| Medical-aid claims (Increment 5) | Invoices record the scheme and member number. Clinics submit claims through the scheme's own portal or their existing switch. |
| SMS and email reminders, emailed invitations (Increment 6) | Reception phones patients. Invitation links are copied from the Staff screen and sent by hand. |
| Reports beyond the daily cashier summary, data imports (Increment 7) | Patients are registered by hand. Existing records stay in the old system for reference. |
| Video for telehealth | The app shows "Video coming soon". |
| Online payment in the portal | Patients pay at the desk, by card or EFT, or through their medical aid. |

---

## 2. How the database reaches Lovable Cloud

- `supabase/migrations/` stays the **source**: the 416 database checks in CI
  run against it.
- Lovable Cloud applies its own copies in `drizzle/migrations/`. CI
  (`scripts/check-migration-copies.sh`) fails if a copy differs from its
  source. The only allowed difference: Lovable creates the two storage buckets
  with its storage tool instead of SQL.
- **A new migration** goes in `supabase/migrations/` first, with tests. After
  it merges, ask Lovable to apply it, then add the pair to the check script.
- **A schema change made in Lovable** must be copied back into
  `supabase/migrations/`, with a test, in a PR. CI fails until it is.
  `20261213090000-harden-has-role-and-icd10.sql` was copied back this way.
- Lovable commits straight to `main`. Glance at the CI badge after each
  Lovable session. A red `main` means the next PR starts from a broken base.

---

## 3. Readiness matrix

✅ done · 🟡 founder action needed · ⛔ blocks go-live until done

| Area | Status | What's left / who |
|---|---|---|
| App features for the pilot | ✅ | Merged. |
| Database tests (RLS, roles, concurrency, upgrade) | ✅ | 416 checks, run in CI on every PR. |
| Schema on Lovable Cloud | 🟡 | Founder: confirm in Lovable that migrations 0000–0012 are applied (Lovable's "Loaded 14 migrations" commit suggests yes). |
| **Where Lovable Cloud stores the data** | ⛔ | Founder + counsel, **decision B**, see §4. This is the main open question. |
| Storage buckets | ⛔ | Founder, in Lovable → Cloud → Storage: `clinical-documents` **private**, 10 MB, PDF/JPEG/PNG only; `doctor-certificates` **private**, 5 MB, PDF/JPEG/PNG only. Public buckets would expose patient files. |
| Sign-in settings | ⛔ | Founder, in Lovable → Cloud → Users/Auth: site URL `https://clinithetics.beedab.com`; redirect URLs for that domain and the Lovable preview; email confirmation on; **TOTP multi-factor on** (staff must use two-step sign-in). |
| Custom domain | ⛔ | Founder: Lovable → Publish → domain `clinithetics.beedab.com`, then add the DNS records Lovable shows. |
| Email (sign-up confirmations, password resets) | 🟡 | Lovable Cloud sends these. Send yourself a password reset to check it arrives. Optional: a custom sender domain. |
| Backups and restore | ⛔ | Founder: in Lovable, find what backups Cloud keeps, how far back, and how to restore. Write it in §6. Test one restore before real patient data goes in. The Azure point-in-time scripts don't apply. |
| First platform admin | ⛔ | Founder: sign up with your own email, then run in Lovable's SQL editor (or ask Lovable to run it): `UPDATE public.user_roles SET role = 'super_admin' WHERE user_id = (SELECT id FROM auth.users WHERE email = 'you@example.com');` |
| ICD-10 code list | ⛔ | Founder, **decision A**: get the WHO ICD-10 file and confirm the licence for commercial use. Then run `scripts/import-icd10.sh --emit-sql codes.csv out/` and run each `out/icd10-NNN-of-NNN.sql` in Lovable's SQL editor. Each file holds at most 2,000 codes and is safe to rerun. Without the list, diagnosis search finds nothing. |
| Price lists | 🟡 | Each clinic's manager or biller enters prices in Billing → Price list (nothing is seeded). |
| Provider working hours | 🟡 | Each clinic's manager: Availability tab. Portal booking only offers times inside these. |
| Tax invoices / VAT | ⛔ | Founder + accountant: must printed invoices say "Tax invoice" with a VAT number (South Africa if VAT-registered; Botswana VAT)? Today they say "Invoice" and show no VAT. Small change once decided. |
| Pula prices on the pricing page | 🟡 | Founder: fill `BWP` in `src/config/pricing.ts` (`PLAN_PRICES`). They show as "Contact us" until filled in. |
| Privacy policy, terms, company details | ⛔ | Founder + counsel: fill the `null` values in `src/content/*.ts`; pages show "To confirm" until then. They must name Lovable (and its hosting provider) as where data is processed. |
| Information Officer (SA) / DPO (Botswana) | ⛔ | Founder: appoint and register (REGULATORY_READINESS §6). |
| Operator agreement with each clinic; data processing agreement with Lovable | ⛔ | Founder + counsel. |
| Breach response plan | ⛔ | Founder: fill §8 below and keep it with the clinic contracts. |

---

## 4. Decision B: where the data lives (founder + counsel)

On Azure, data stayed in South Africa North. On Lovable Cloud it is wherever
Lovable hosts the project, probably outside Southern Africa. Health
information is "special personal information" under POPIA and sensitive data
under Botswana's Data Protection Act. So before **real** patient data goes in:

1. **Ask Lovable**, in writing:
   - which region hosts this project, and whether it can be moved;
   - which sub-processors they use;
   - whether they sign a data processing agreement;
   - what backups they keep and for how long.
2. **South Africa (POPIA s72):** a transfer outside SA needs a lawful basis,
   such as binding agreement terms or the patient's consent. Counsel confirms
   which basis applies.
3. **Botswana:** the open question about keeping a copy in Botswana still
   stands, and is now about the Lovable region rather than South Africa.
4. Record the answer in `docs/compliance/REGULATORY_READINESS.md` and in the
   privacy policy.

If the answer is "it must stay in-region", the Azure set-up in `infra/azure/`
is the fallback. It is tested and ready to deploy.

---

## 5. Before the first clinic: one-time setup (founder)

1. **Decision B** (§4) answered in writing.
2. **Lovable settings:** buckets, sign-in, domain, email (§3).
3. **First platform admin** (§3).
4. **ICD-10:** licence confirmed, then import (§3). Check that the diagnosis
   search finds "J06.9".
5. **Backups:** find out what Lovable keeps, test a restore, and write it in §6.
6. **Acceptance walk-through** (§7) in the Lovable preview, with test patients
   only.
7. **Legal:** privacy policy, terms, operator agreement, Information Officer.
   The pages show "To confirm" until these are done. **Don't onboard a clinic
   while they do.**

---

## 6. Backups and mistaken changes (founder fills in after step 5)

| Question | Answer |
|---|---|
| How often Lovable Cloud backs up | |
| How long backups are kept | |
| Can it restore to a point in time? | |
| How to request a restore | |
| Last restore test (date, result) | |

If something is deleted or changed by mistake:
1. Note **when** it happened, as exactly as possible.
2. Check the **Audit log** (owner or manager, Audit tab). It shows who changed
   which record, when, and which fields changed. It does **not** keep the old
   values.
3. To get the old values back, restore from Lovable's backup as written above.
   That's why the backup answers matter.

---

## 7. Acceptance walk-through (about 45 minutes)

Use test patients only, and remove them before the first clinic starts.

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
   - upload a PDF document and open it;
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

### Downtime procedure for the clinics (give them this on day 1)
- Keep a paper day sheet with name, ID, time, reason, fee, and how the patient paid.
- Write paper receipts from a numbered receipt book. Afterwards, enter each
  payment against its invoice, with the paper receipt number as the reference.
- Write consultation notes on paper and add them to the consultation when the
  app is back. Note in the text that they were written on paper during downtime.

---

## 8. Incident contacts (founder fills in before go-live)

| Role | Name | Phone | Email |
|---|---|---|---|
| Technical lead (first call) | | | |
| Information Officer (SA) | | | |
| Data Protection Officer (Botswana) | | | |
| Counsel | | | |
| Lovable support | | | |

Deadlines if personal data is breached:
- **South Africa:** notify the Information Regulator (eServices portal) and
  the affected people as soon as reasonably possible.
- **Botswana:** notify the IDPC within 72 hours **[verify with counsel]**.

Details are in `docs/compliance/REGULATORY_READINESS.md`.
