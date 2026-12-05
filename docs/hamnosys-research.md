# HamNoSys + SiGML integration and existing-avatar improvements

## Goal
Improve the existing SignWave 3D signer without replacing its GLB, rig, appearance, clothing, proportions, camera, website layout, translation flow, or official-video mode.

## What this change does
- Keeps `signer_man.glb` and the existing `HumanSigner` component.
- Smooths upper-arm and forearm IK rotations using frame-rate-independent quaternion interpolation.
- Retains the existing wrist, finger, and thumb easing and existing authored pose targets.
- Does not change the performance clock, sign timing, dictionary, translation routing, or official video player.

## HamNoSys and SiGML roles
HamNoSys is a notation system for describing sign parameters. SiGML is an XML-based, machine-readable representation based on HamNoSys that can be consumed by compatible signing-avatar systems. A genuine pipeline needs a standards-aware HamNoSys-to-SiGML conversion stage, followed by a SiGML-to-rig adapter for this project's skeleton.

## Current prototype limitations
The current `parseResearchSignXml` accepts a small, allowlisted internal research XML format. It is **not** a standards-compliant HamNoSys parser, a SiGML parser, or a HamNoSys-to-SiGML converter. Its fixtures are synthetic motion tests, not verified ISL signs. They must not be treated as dictionary entries or presented as accurate ISL.

## Safe integration plan
1. Select and pin a maintained, standards-aware HamNoSys-to-SiGML converter; verify its license, runtime compatibility, and test corpus before adding it.
2. Validate SiGML against the supported schema/DTD and reject unsupported constructs rather than silently approximating them.
3. Convert supported SiGML manual features into the existing `SigningPose` and timed keyframe representation; preserve both-hand coordination and movement timing.
4. Map those keyframes through the existing `HumanSigner` rig and IK. Do not introduce a second avatar or a parallel rendering pipeline.
5. Add ISL lexical data only when an ISL-qualified reviewer has validated the gloss, regional variant, notation, timing, source, and usage rights.
6. Keep unsupported or unreviewed words on the existing text/letter or official-video fallback.

## Validation still required
- Run unit tests, lint, and production build.
- Test arm/elbow transitions, wrists, all finger joints, thumb opposition, and both hands on the original GLB.
- Verify playback, pause, seek, speed, and sequence completion.
- Verify desktop/mobile framing and WebGL fallback.
- Verify official video mode and existing website navigation remain unchanged.
- Compare any future ISL signs with expert-reviewed reference material and Deaf-community feedback.

No production claim of complete HamNoSys/SiGML support or verified ISL accuracy should be made until these steps pass.
