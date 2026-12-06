# SignWave ISL research training workspace

This folder is intentionally separate from the production React application. It prepares a traceable, reviewed dataset manifest; it does not add videos, weights, third-party assets, or experimental signs to the public site.

## Dataset selection

See [the source comparison](../docs/isl-dataset-comparison.md).

The first possible pilot is Amrita SLR because its Mendeley source page declares CC BY 4.0 and describes 50 signs recorded by seven signers. Check the actual deposited archive, attribution, and any file-level notices before use. CC BY 4.0 is not a claim that the annotations are linguistically correct.

ISL500 is a useful landmark-format reference (MediaPipe and MMPose), but its card says academic/research use only. Do not use its files in the public application or a commercial workflow without written permission from the authors. FDMSE-ISL has reviewed access and academic/non-commercial restrictions. Do not redistribute or host it publicly. ISL-CSLTR and ISLVT are sentence-level complements, not motion-capture sources.

## Required review before a clip is eligible

For every clip, a qualified project reviewer must confirm:
1. Source/version and attribution are recorded.
2. The exact clip and any derived landmarks are covered by the stated licence and intended use.
3. An ISL-fluent reviewer has checked gloss, meaning, regional variant and signer context.
4. Motion extraction is complete, temporally aligned, anatomically plausible and left/right correct.
5. The extracted motion has been tested against the existing avatar rig.

The CSV's review columns are declarations made by the project team. The script verifies that they are present and approved; it cannot independently prove the declarations.

## Prepare a manifest

Create a CSV with these columns:

`clip_id,video_path,source_url,source_version,license,attribution,gloss,signer_id,fps,duration_seconds,sha256,rights_review,isl_review,motion_review`

Use a relative video path under the dataset root. Store a SHA-256 for each source file. Example values for the review fields are `approved` or `pending`; only `approved` rows pass. The validator currently permits CC BY 4.0 rows only. Research-only or mixed-licence data is deliberately blocked.

Run:

```bash
python training/validate_manifest.py --root /path/to/private-dataset --input /path/to/clips.csv --output training-output/approved_manifest.csv --report training-output/audit.json
```

The script checks file existence, path traversal, hashes, duplicates, source metadata, required review declarations and signer-independent splits. It does not download or upload recordings.

## Training and avatar integration plan

1. Extract synchronized pose sequences from approved videos in a private environment. Preserve timestamps, both hands, finger joints, body, face/head cues and confidence scores.
2. Normalize using torso/shoulder coordinates and retain original frame rate and sequence duration.
3. Train recognition/sequence models with signer-independent splits. Report per-class and signer-held-out metrics; avoid frame-level random splits.
4. For avatar generation, a separate motion-sequence model/retargeting stage is needed. A classifier that predicts a gloss does not generate a sign animation.
5. Convert approved motion sequences into the existing `SignAnimation` keyframe representation and run them through the current `HumanSigner`, `SigningPose`, IK and finger-joint path.
6. Only mark an animation `reviewed` after rights, ISL linguistic, motion and avatar checks. Keep unsupported signs on the current text/letter or official-video fallback.

## Preservation boundary

Do not change `signer_man.glb`, `HumanSigner.tsx`, `Signer3D.tsx`, camera, lighting, clothing, layout, navigation, microphone, official-video mode or existing translation routing as part of data preparation. Do not add a second avatar. No training artifact is automatically wired into the production animation dictionary.
