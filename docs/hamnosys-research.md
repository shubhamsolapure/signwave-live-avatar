# HamNoSys research prototype

## Scope
This branch introduces an isolated, opt-in research experiment. It does not claim complete HamNoSys or SiGML conformance and does not create verified ISL lexical entries.

The XML accepted by `parseResearchSignXml` is a deliberately small, allowlisted internal research interchange format. It is NOT a general SiGML parser. The three fixtures are synthetic motion examples, not ISL words or signs.

## Current supported fields
- one hand (right or left)
- existing generic anatomical handshape presets
- body-relative location: neutral, chest, chin, forehead, left, right
- movement: hold, tap, forward, circle
- one or two repetitions

Unknown elements, attributes, handshapes, locations and movements are rejected. XML input is size-limited and parsed as XML; it is never executed or inserted as HTML.

## Avatar
`ResearchHumanSigner` is a self-contained procedural Three.js/R3F research avatar. It replaces the prior GLB signer only in the research branch. It is a prototype rig, not production-quality sign-language biomechanics. Finger joints and wrist articulation are simplified; arm paths are currently direct visual segments and need anatomical IK refinement.

## Validation and provenance
All fixtures are marked experimental and state that they are not validated ISL. Do not add real ISL lexical entries until an ISL expert has checked the transcription, gloss, regional variant, handedness, location, movement, timing and source permission. Keep experimental definitions separate from approved signs and reviewed animations.

## Next research steps
1. Compare the internal representation with the official HamNoSys specification and a standards-compliant SiGML producer/consumer.
2. Implement a standards-based parser/serializer only after selecting and testing a maintained implementation.
3. Obtain expert-reviewed ISL data with explicit provenance and usage rights.
4. Add two-hand coordination, finger joint curves, palm orientation, non-manual cues and full-body timing.
5. Conduct deaf-community usability and linguistic validation.

## Manual QA
- Load the avatar on desktop and mobile; verify both hands remain visible.
- Check existing avatar playback controls and the official video-reference mode.
- Try all three synthetic fixtures and unsupported tokens.
- Confirm no experimental fixture appears in approved dictionary or official video matches.
- Test WebGL-disabled fallback and reduced-motion preferences.
