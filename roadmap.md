# Patient onboarding

- [x] Inspect sign-up, patient record creation, practice directory needs and booking rules.
- [x] Add secure practice discovery and patient onboarding persistence with access-control tests.
- [x] Build the guided practice selection, first-visit concerns and first appointment flow.
- [x] Connect sign-up and the patient portal so new and returning patients land in the right step.
- [x] Verify a confirmed patient can complete the journey, including validation, failure recovery and mobile/dark layouts.
- [ ] Verify sign-up verification email delivery with a real patient inbox (needs a real test inbox).
- [x] Run migration-copy, app, type, lint and build checks; commit the completed feature.

Patients find a practice through a searchable directory of approved practices. Visit-prep AI remains optional, patient-reviewed and explicitly shared; onboarding must not diagnose or invent details.

Live verification used a confirmed temporary patient and isolated made-up clinic: location search, visit details, real booking, database read-back, patient-portal read-back and AI-form handoff all passed. Desktop and 390px layouts passed in light and dark with no page errors. Temporary clinic, booking and patient records were removed afterward. A UI sign-up attempt correctly rejected the reserved example.com domain; verification email delivery remains untested.
