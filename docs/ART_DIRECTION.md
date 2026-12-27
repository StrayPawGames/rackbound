# Art direction — production framework

No final palette, typography, character art, sound palette or visual style is selected here. Existing `visual-lab.html` is exploration-only; active `index.html` is the gameplay reference. Unreleased visual plans and concepts remain in private project documentation.

## Desired experience and priorities

Aim for a distinctive supernatural billiards identity with deliberate, premium-feeling materials and a strong visual hierarchy. The playable table is the focal point. Preserve ball identities, pockets and cover states, aim/ghost cues, power, Life, ability availability and boss telegraphs at all supported viewports. Effects reinforce decisions rather than obscure them.

## Visual production standard

- **Visual brief.** For each screen or encounter: intended emotion, focal point, state list, reference composition, palette and type proposals, asset specs, required feedback and known constraints. Show multiple original directions; creator selects before production.
- **Assets.** Create only needed production files. Record name/version, purpose, source/model or library, rights/provenance, AI-assisted status, modifications, approval and usage location. Review readability, consistency, usage rights and exported size. Do not use unapproved or copied assets.
- **Implementation.** Reference the approved mockup and asset manifest. Separate presentation from gameplay; do not change collision geometry, physics RNG, timing or control hit areas as incidental visual work. Preserve the standalone build contract.
- **Effects and audio.** Use clear state transitions and proportional feedback; no decorative animation may falsely suggest a mechanical effect. Preserve input responsiveness, avoid persistent flashing or excessive clutter, and provide a mute option. New audiovisual content requires creator approval.
- **Visual QA.** Capture repeatable regular table, Warden, Cryomancer, reward, aim and completion states using seeded fixtures when practical. Compare same viewport/browser/seed and controlled animation time; review compact and landscape layouts. Capture clips of impact, ability and transition effects. Review screenshots on desktop and physical phones when relevant; emulation is not device certification.

## Acceptance

Capture the existing visual baseline, generate alternative concepts and obtain creator approval, specify assets and feedback, integrate, compare, and review. Accept only if the creator prefers the result, states are legible, performance and control quality are not degraded, and appropriate regression tests remain green. Agree on quantitative visual/performance thresholds before implementation. Store asset provenance to support applicable shipping-content disclosures.
