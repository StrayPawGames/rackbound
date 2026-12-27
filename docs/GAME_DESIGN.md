# Game design — current baseline

This document records the implemented v0.16.13 baseline and approved design principles. The creator must approve mechanical changes. Technical contracts are linked below. Commercial targets and unpublished content plans are maintained separately in private project documentation and are not public commitments.

## Vision and pillars

A supernatural pool roguelike: use deliberate billiards shots, adapt to an evolving build, and survive distinctive encounters. Pool skill should matter more than random spectacle. Upgrades should create meaningful tradeoffs and interactions; powerful combinations should be earned and understandable. Bosses should alter decisions, not merely add decoration or durability. Readability, responsive controls and satisfying feedback are central.

## Implemented baseline: v0.16.13

- **Run structure.** Eight encounters: tables 1–3, Warden, tables 4–6, Cryomancer. Clear all numbered balls to proceed through reward selection; cue ball is not an objective. Cryomancer reward leads to victory.
- **Life.** Start at 9, maximum 12. Scratch or unprotected dry shot costs one (not both); a protected ordinary opening break can miss free, while a dry selected Meteor costs one. A scoring, non-scratch shot costs zero. A regular clear awards 2 Life and a boss clear 4, capped after the penalty; death uses the final settled value. See [LIFE.md](../LIFE.md).
- **Bosses.** Warden uses pocket cover/roulette and slam interactions; Cryomancer uses marking, frozen balls and ice zones. Current progression depends on clear and Life, not legacy HP/damage. Preserve current boss behavior until a redesign is approved.
- **Build and control.** Current abilities include Meteor, Magnet, Black Hole, Strength, Overload, Ricochet and Precision. Technical effects and capture order are defined in [ABILITIES.md](../ABILITIES.md). Pullback power, gesture ownership and locks are defined in [PULLBACK.md](../PULLBACK.md). Physics uses fixed 60 Hz simulation with adaptive substeps per [PHYSICS.md](../PHYSICS.md).
- **Known boundaries.** LIFE.md records a hidden re-rack button without expenditure and no restore path despite serialized state. Do not advertise re-rack or save/resume as shipped features. Preserve simulation and settlement contracts; physical device checks remain distinct from emulated tests.

## Change control

Do not add new mechanics or adjust balance as part of presentation work. Confirm replayability, onboarding, boss decisions, controls and packaging with playtests before locking future scope. Keep the existing browser build as a test path. Engine migration, platform commitments and release dates require separate creator approval.
