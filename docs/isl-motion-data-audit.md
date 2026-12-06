# ISL motion-data source and review audit

Audit date: 2026-12-06

## Safety and integration rule

Research only. No external recordings, landmarks, model weights, or third-party avatar assets have been downloaded or connected to the production avatar in this change.

A publicly downloadable clip, a CC licence, or an aggregation row marked "accepted" does not by itself establish that a sign is linguistically correct. Before a sign enters the production dictionary or avatar queue, require:
- exact upstream source URL and version/DOI;
- per-file licence and attribution record;
- permission for the intended use of the recording and derived landmarks;
- gloss, regional variant, signer/source, temporal boundaries, and annotation provenance;
- review by an ISL-fluent reviewer, preferably a Deaf native signer or qualified ISL educator;
- motion and rig-quality review on the existing SignWave skeleton.

Unreviewed material must remain out of the production dictionary and avatar queue. Keep the current official-video and text/letter fallback.

## Candidate source register

| Source | What the source reports | Rights/access | Review status and suitability |
|---|---|---|---|
| [Amrita SLR – Real Time ISL Dataset](https://data.mendeley.com/datasets/dtg9s785v8/1), DOI 10.17632/dtg9s785v8.1 | 50 signs; about 16 samples per class; 7 signers; 1920×1080, 28 FPS; varied devices, environments, distances, and seated/standing signing. | Mendeley page declares CC BY 4.0. Preserve attribution and inspect deposited files/metadata before processing or redistributing derivatives. | Best small research-pilot candidate. The source describes video, not ready-made 3D motion capture. Extracted landmarks need quality checks and ISL expert review. |
| [ISL-CSLTR](https://data.mendeley.com/datasets/kcmpdxky7p/1), DOI 10.17632/kcmpdxky7p.1 | 700 annotated videos, 100 spoken-language sentences, 18,863 sentence-level frames, word-level images, 7 signers; continuous sentence-level material. | Mendeley page declares CC BY 4.0. Attribute authors and dataset; verify deposited file contents and derivative use. | Useful for sentence context, gloss alignment, timing, and transitions. Not direct motion capture or a rig-animation dataset. Signer/gloss review still required. |
| [ISLVT – Indian Sign Language Video and Text dataset for sentences](https://data.mendeley.com/datasets/98mzk82wbb/1), DOI 10.17632/98mzk82wbb.1 | 76 English–Marathi–ISL gloss sentence pairs and 152 videos, including front/side views; published 28 March 2024. | Mendeley page declares CC BY 4.0; NLM Dataset Catalog independently lists CC BY 4.0. | Good sentence-level and Marathi/ISL alignment candidate. Public metadata does not establish expert review for every sign or provide a 3D-ready skeleton. |
| [FDMSE-ISL / ARGISL project](https://cs.rkmvu.ac.in/~isl/) and [access portal](https://cs.rkmvu.ac.in/~isl/isl-dataset/) | Project page reports 2,002 signs, 40,033 videos, 20 Deaf native ISL signers, three synchronized 60-FPS RGB views; depth/RGB modalities also described. | Dataset access is reviewed by the team. Portal states academic/non-commercial research only; commercial use, redistribution, and public hosting are prohibited. | Valuable research reference, but not cleared for production integration or public hosting. Do not connect until access is granted and exact permitted workflow is confirmed. |
| [ISL500 / ISL-DATA on Hugging Face](https://huggingface.co/datasets/ISL500/ISL-DATA) | Card reports 500 words, 15 users, about 7,500 videos, MediaPipe hand/body/face landmarks, MMPose pose arrays, and train/test mappings. | Card says research and academic use only; contact authors for commercial use. | Technically promising for rig retargeting, but not approved for public/commercial production. Obtain author permission and verify file-level metadata and signer review. |
| [Angirekula/isl-isolated-40words](https://huggingface.co/datasets/Angirekula/isl-isolated-40words) | Aggregated 642 clips / 40 glosses with per-row source, repository, licence, hashes, quality score, duplicate status, and review_status. Some displayed rows say accepted; others need manual review. | Card explicitly says multi-source aggregate, not one blanket licence. Redistribution must follow each upstream licence. | Do not treat "accepted" as ISL expert approval. Use only as a provenance index; verify every row's original source, licence, label, and human review before use. |

## What "reviewed" means here

These gates are separate:
1. Source review: authentic upstream source, stable version/DOI, known contributors, reproducible download.
2. Rights review: exact licence/restrictions checked for video, annotations, and derived pose data. Research-only permission is not permission to ship data in a public app.
3. Linguistic review: gloss and meaning checked by an ISL-fluent reviewer; regional variation and alternatives recorded.
4. Temporal review: sign boundaries, repetitions, holds, transitions, and non-manual features checked against video.
5. Motion review: landmarks complete, anatomically plausible, correct left/right orientation, and stable enough to retarget.
6. Avatar review: retargeted motion tested on the existing signer_man.glb rig and approved by an ISL reviewer. A plausible-looking gesture is not automatically a correct sign.

## Staged training plan

### Stage A — non-invasive preparation
- Preserve the existing GLB, HumanSigner, Signer3D, rig mappings, camera, lighting, clothing, website layout, and official-video mode.
- Create a per-clip provenance manifest: source, DOI/version, file path/hash, licence, attribution, gloss, signer pseudonym, regional note, frame rate, split, and review states.
- Keep raw videos out of the public web bundle. Use a private training workspace; ship only permitted derived model/animation assets.
- Use signer-independent train/validation/test splits. Never split adjacent frames from one recording across train and test.

### Stage B — pose extraction and quality control
- Extract body, hand, finger, face, and head landmarks from approved recordings.
- Normalize coordinates relative to torso/shoulders, retain timestamps and confidence values, and preserve both hands and non-manual cues.
- Reject clips with missing hands, poor tracking, ambiguous labels, or unresolved licensing.
- Compare extracted motion against the source recording before retargeting.

### Stage C — model and rig adapter
- Train a temporal model to map approved gloss/context to pose sequences or motion primitives; do not train or replace the GLB itself.
- Retarget output to the current SigningPose and existing rig through the current IK and finger-joint system.
- Add smoothing and joint-limit constraints without changing the avatar model or skeleton.
- Keep unknown or unreviewed signs on the existing neutral/text/official-video fallback.

### Stage D — evaluation and release gates
- Report signer-independent gloss accuracy where applicable, pose error, handshape/finger-joint error, temporal alignment, and expert-rated sign correctness.
- Test two-hand coordination, face/head cues, repetitions, coarticulation, pause/seek/replay, mobile framing, and WebGL fallback.
- Run unit tests, lint, and production build. Confirm official-video mode, voice/text input, navigation, and layout are unchanged.
- Release only signs that pass both rights and ISL review. State supported vocabulary and regional coverage.

## HamNoSys / SiGML note

The current src/lib/hamnosys/parser.ts explicitly implements a small internal synthetic research XML format; it is not a complete HamNoSys parser, SiGML parser, or converter. Existing fixtures are synthetic tests, not lexical ISL signs.

A relevant research implementation is [HamNoSys2SiGML (LREC 2020)](https://www.sign-lang.uni-hamburg.de/lrec/pub/2020.lrec-1.739.html), with [source repository](https://github.com/carolNeves/HamNoSys2SiGML). Before adoption, inspect its current licence, maintenance, dependencies, supported symbols, and tests. SiGML generated for another sign language must not be assumed to encode ISL correctly. Any SiGML-to-current-rig adapter must be tested without swapping the avatar.

## Current decision

No dataset is connected to the live avatar in this change. Amrita SLR, ISL-CSLTR, and ISLVT are practical public CC BY 4.0 candidates for a rights-aware research pilot. FDMSE-ISL and ISL500 have research/access restrictions as described by their source pages. The mixed Hugging Face aggregate is not a blanket-licensed dataset.

Next step: obtain and inspect approved files and secure ISL reviewer sign-off. Only then build the training set and connect approved motion outputs to the existing avatar.
