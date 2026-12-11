# AI pre-visit summaries

- [x] Inspect the patient preparation flow, appointment access rules and existing backend functions.
- [x] Set up the current AI Gateway SDK and generate types for the workspace default text model.
- [x] Add secure storage and access rules for patient-owned pre-visit summaries.
- [x] Build the patient concern form, structured AI generation, review and sharing experience.
- [x] Make shared summaries available to the appointment's authorised care team.
- [x] Test generation success, validation, failure recovery and unauthorised access.
- [x] Verify the patient flow in the browser and check mobile, dark mode, tests, types and lint.
- [x] Commit the completed feature.

The patient reviews the summary before sharing. Keep medical advice out of the output: organise only what the patient reports.

Live verification completed with temporary preview accounts: AI generation, editing, private draft saving, explicit sharing, clinician read access, draft privacy, and phone/dark layouts. The isolated SQL runner could not create its scratch database; app tests, types, lint and live backend checks are used instead.
