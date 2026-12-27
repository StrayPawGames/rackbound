# Stray Paw Games — AI development instructions

Scope: all coding agents in StrayPawGames/rackbound. Keep existing Rackbound identifiers unless the creator approves a rename.

## Authority and scope

- **Creator authority.** The creator approves mechanics, art, platform, scope and merges. Distinguish implemented facts, approved decisions and proposals. Stop and report conflicts between documentation, behavior and approval.
- **Before work.** Confirm the approved brief, repository, branch, base commit, clean status and affected systems. Read [README.md](README.md), [game design](docs/GAME_DESIGN.md) and relevant [BASELINE](BASELINE.md), [PULLBACK](PULLBACK.md), [PHYSICS](PHYSICS.md), [ABILITIES](ABILITIES.md) and [LIFE](LIFE.md) docs. For visuals, read [art direction](docs/ART_DIRECTION.md). Preserve unrelated work.
- **Branching.** Branch from confirmed development (currently `playtest/stabilization`). No direct main edits, history rewrites, force pushes or merges without approval. One implementation owner; reviewers do not edit by default.

## Roles and handoffs

- **ChatGPT:** creative production, design critique, art/asset briefs, acceptance criteria, task planning and visual comparison. The creator approves creative choices.
- **Claude Code:** primary implementation, integration, tests and evidence.
- **Codex:** independent technical review of the brief and diff, targeted verification, findings and untested risks. Report before editing.
- **Creator:** decisions, scope, acceptance, merges, releases and spending.
- Use Trello for work status and approved task references; GitHub for public-safe durable documentation and implementation history. Do not duplicate every task as an issue.
- If the primary tool reaches its allowance, ask the creator before switching implementation owner. A different tool or independent session reviews; never let two agents edit the same files concurrently. If both are unavailable, pause or plan. No subscription upgrade or paid service without approval.
- Keep the handoff brief: task, approved specification, base/candidate commit, diff or PR, test commands/results, visual evidence if applicable, assumptions and outstanding checks.

## Implementation safeguards

- **Gameplay integrity.** Visual tasks preserve physics, collision geometry, input locks, aim, ability ordering, Life, rewards, progression, save semantics and balance. Pause for approval of mechanics changes. Isolate cosmetic from seeded gameplay randomness.
- **Repository integrity.** Preserve lowercase `index.html`, archived E01.5, immutable v0.16.9 reference and path checker. Keep self-contained public packaging. Engine migration, new dependencies, paid APIs or deployment require separate approval.
- **Assets and security.** Use only approved assets with recorded source, usage rights or provenance, AI involvement and intended use. Keep unapproved concepts, credentials, private data, tentative pricing, commercial strategy, unpublished content and confidential plans out of the public repository, including branches, commits and PRs. Keep them in private project documentation. Never include test harness code in the shipped build.

## Verification and delivery

- **Test honestly.** Run `npm run check:paths` and relevant Playwright suites for code changes. For significant behavior or release candidates run the full working-tree suite per README. Retain existing assertions; update expectations only for a separately approved behavior/version change. Report failures, retries, skipped tests, environment and exact commit. Never claim device testing from browser emulation.
- **Evidence.** For presentation changes capture matched before/after screenshots; record dynamic effects and real-device checks where relevant. Report files changed, acceptance criteria, limitations and remaining risks. Do not publish or deploy without separate authorization.
- **Proportional review.** Documentation/typos: inspect diff and links, report tests not applicable. Visual/UI: creative approval, visual evidence and relevant regressions. Gameplay: design approval, independent engineering review and QA. Core physics/architecture: full technical review and regression suite. Release: full creator approval and release checks.
- **Review gate.** Significant changes require independent review. Findings: P0 critical, P1 major, P2 meaningful, P3 minor; cite file/line, impact and reproduction, distinguish defects from hypotheses, and report unrun tests. Resolve P0/P1 and explicitly disposition lower severity findings before creator-authorized merge. Never claim an unavailable CI check passed.
