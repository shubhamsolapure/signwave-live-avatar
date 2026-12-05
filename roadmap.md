# Roadmap
## Animation-engine audit and safety
- [x] Audit signer, sampling, IK, rig ancestry, and playback controls
- [x] Gate 3D playback on reviewed motion provenance and preserve visible fallback
- [x] Improve palm interpolation, bind-based arm stability, and pause/seek/replay
- [ ] Extend and run regression tests; verify desktop/mobile fallback and controls
- [ ] Check automatic production build result
- [x] Voice/text → ISL with verified signs + fingerspelling
- [x] Fix typecheck errors
- [x] 3D live character performs the signs
- [ ] Add AI-assisted concise ISL gloss with official clip matching and unsupported-sign flags
- [ ] Test gloss safety rules and verify message-to-clip flow
- [x] Realistic fair-skinned male 3D signer with movable fingers

## Continuous experimental avatar
- [ ] Data-driven prototype keyframes and editable generic handshapes
- [ ] Two-bone IK and continuous queue with synchronized controls
- [ ] Subtle non-manual motion and upper-body framing
- [ ] Pure-function tests and desktop/mobile playback verification

## Reviewed avatar signs
- [ ] Add text-matched 3D signs only from reviewed ISL motion recordings; “how are you” remains neutral until reviewed motion data is supplied
