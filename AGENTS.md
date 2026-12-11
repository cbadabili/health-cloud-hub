# AGENTS.md

Instructions for every AI coding agent working in this repository: Codex,
Claude Code (whose `CLAUDE.md` imports this file) and any other. Keep this the
single source for how agents work together; the product rules stay where they
already are.

## Read first

- `docs/HANDOVER-CODEX.md`: the model, database helpers, **Ground rules**, the
  current tasks and "How to hand back". Its rules apply to every agent, not
  only Codex.
- `docs/CODEX-PROMPT.md`: the short version, including the hard rules and
  what each pull request must show.
- `infra/azure/README.md` and `docs/deploy/AZURE_SELF_HOSTED.md` before
  anything that touches hosting.

Where this file and those documents differ on product, database, security or
hosting rules, those documents win.

## Checks each pull request must pass

```bash
scripts/test-db.sh                     # all database tests green
npm test
npx tsc -p tsconfig.app.json --noEmit
npm run lint                           # 0 errors
npm run build
```

New screens also need screenshots at 390px and desktop, in light and dark mode.

## Working alongside other agents

Agents cannot see each other's sessions; the repository is the only shared channel.

- Start from the latest `main`, on your own branch: `codex/<topic>` for Codex,
  `claude/<topic>` for Claude Code. One agent per area at a time.
- Land changes through a pull request with green CI. Do not push to `main`.
- Before merging, fetch `main` again; if it moved, merge it in, check what the
  merge combined, re-run the affected checks and wait for CI on the merged head.
- This repository is public. Never commit secrets, patient data, personal
  details or internal hostnames beyond those already documented.

### Planned handoffs (the `agent-handoff` skill)

When the founder asks one agent to hand a task to the other, both agents use
the global `agent-handoff` skill, adapted to this repository as below. Where
the skill and this file differ, this file wins. There is no `HANDOFF.md` here:
the packet travels with its branch, so it never needs its own PR to `main`.

- **Plan (Claude by default).** Create `codex/<topic>` from the latest `main`
  and commit a work packet as `docs/handoffs/<yyyy-mm-dd>-<topic>.md` (copy
  `docs/handoffs/TEMPLATE.md`: goal, starting facts, scope and out of bounds,
  numbered steps each with an exact command and expected result, decisions for
  the founder, empty hand-back and review sections). Acceptance checks include
  the checks above. Push the branch and give the founder the one-line prompt
  for Codex.
- **Do (Codex by default).** Check out the packet's branch, add the
  acknowledgement line, and do the whole packet on that branch. Access
  control, patient data, compliance wording, pricing and scope are never
  technical choices: they go to `Decision needed: founder`. Out-of-scope
  issues are leads in the packet.
- **Hand back.** Fill the packet's six fields and per-step results, push, and
  open a draft PR from the branch with the description "How to hand back" asks
  for. The packet's `Owner:` line reads `Claude (review)`.
- **Review and finish.** Claude re-runs the checks on the branch head, fills
  gaps itself as commits on the same branch (the one exception to the
  `claude/<topic>` naming rule), records them in the packet's review section,
  waits for green CI and marks the PR ready.
- **Approve.** The founder merges. Deploys (`deploy.sh`, above all `prod`),
  Azure changes, secrets and anything touching real patient data stay the
  founder's call, named explicitly.
- After merge, the packet stays in `docs/handoffs/` as the record.

## Database (Lovable Cloud)

- The app runs on Lovable Cloud; schema changes go through Lovable's migration tool (recorded in `drizzle/migrations/`), applied in the same order as `supabase/migrations/`. `supabase/cloud-adapted/` holds copies with storage bucket inserts removed, because buckets are created with the storage tool.
- Import the client from `@/integrations/db`: it accepts either `VITE_SUPABASE_PUBLISHABLE_KEY` (Cloud) or `VITE_SUPABASE_ANON_KEY` (self-hosted). Types come from `@/integrations/database.types`, which re-exports the generated file.
- With no connection settings, public pages still render and sign-in/portals show "Sign-in is unavailable in this preview".
