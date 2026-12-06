# ISL dataset comparison and selection decision

Checked: 2026-12-06. This comparison is based on the linked original dataset pages and their published descriptions. It is a metadata/source review, not an independent audit of every raw recording or sign label.

## Decision summary

There is no single best dataset for all stages:

- **Best technically useful landmark reference:** ISL500 / ISL-DATA, because its card describes both raw clips and MediaPipe hand/face/body landmarks plus MMPose pose arrays. Its stated terms are research/academic use only, so do not ship its recordings or derived data in the public app without explicit written permission.
- **Best initial openly licensed video pilot:** Amrita SLR, CC BY 4.0, 50 signs, approximately 16 samples per class, 7 signers, 28 FPS, varied environments and devices. It has no ready-made 3D rig motion in the description. It is small and must not be treated as sufficient vocabulary coverage.
- **Best continuous-sentence timing/context complement:** ISL-CSLTR, CC BY 4.0, 700 annotated videos, 100 spoken-language sentences, 7 signers, sentence-level frames and word-level images. Its description says two native signers plus four student volunteers (the stated total is seven signers); retain signer-level provenance and validate labels.
- **Best multi-view/depth research reference:** FDMSE-ISL, 2,002 signs, 40,033 isolated videos, 20 Deaf native signers, three synchronized 60 FPS RGB views and additional RGB/depth modality. Access is reviewed and the portal restricts use to academic/non-commercial research, prohibits commercial use and redistribution/public hosting. Do not integrate into a public product.
- **Useful sentence-pair complement:** ISLVT, 76 English–Marathi–ISL gloss sentence pairs and 152 videos with front/side views, CC BY 4.0. It is not a dense motion-capture set and public metadata does not establish expert validation of every gloss.
- **Do not use as a blanket-licensed corpus:** Angirekula's 40-word aggregate has 642 clips and per-row source/licence/review metadata, but mixes upstream licences. "Accepted" in its metadata is not proof of ISL expert approval; check each row and upstream licence individually.

## Comparison

| Dataset | Published scope | Motion representation | Rights/access stated by source | Recommended role |
|---|---|---|---|---|
| ISL500 / ISL-DATA | 500 words, 15 users, about 7,500 videos | MediaPipe hand/face/body landmarks and MMPose pose arrays | Research/academic use; contact authors for commercial use | Research-only technical reference for landmark schema and retargeting experiments |
| Amrita SLR | 50 signs, ~16 samples/class, 7 signers, 28 FPS | Raw 1080p video; average 56 frames/clip | CC BY 4.0 | First licensed video pilot after file-level checks and ISL review |
| ISL-CSLTR | 700 annotated videos, 100 sentences, 7 signers | Sentence-level frames, word-level images, timing/annotations | CC BY 4.0 | Sentence context, timing and continuous-signing research |
| FDMSE-ISL | 2,002 signs, 40,033 videos, 20 Deaf native signers | Synchronized multi-view 60 FPS RGB and additional RGB/depth | Reviewed access; academic/non-commercial only; no commercial use or redistribution/public hosting | Research reference only; access approval required |
| ISLVT | 76 sentence pairs, 152 videos | Front/side video and English/Marathi/ISL gloss pairs | CC BY 4.0; NLM catalog independently lists CC BY 4.0 | Marathi/ISL sentence alignment and temporal research |
| Angirekula 40-word aggregate | 642 clips, 40 glosses | Video plus row-level provenance, hashes, quality and review fields | Multi-source; no single aggregate licence | Provenance discovery only; per-row clearance required |

## Source links and verification notes

- Amrita SLR: https://data.mendeley.com/datasets/dtg9s785v8/1 — DOI 10.17632/dtg9s785v8.1; source page states CC BY 4.0 and 1.36 GB ZIP.
- ISL-CSLTR: https://data.mendeley.com/datasets/kcmpdxky7p/1 — DOI 10.17632/kcmpdxky7p.1; source page states CC BY 4.0.
- ISLVT: https://data.mendeley.com/datasets/98mzk82wbb/1 — DOI 10.17632/98mzk82wbb.1; source page and NLM Dataset Catalog state CC BY 4.0. NLM record: https://datasetcatalog.nlm.nih.gov/dataset?q=0001309336
- FDMSE-ISL project description: https://cs.rkmvu.ac.in/~isl/dataset.html
- FDMSE-ISL reviewed access and terms: https://cs.rkmvu.ac.in/~isl/isl-dataset/
- ISL500 card: https://huggingface.co/datasets/ISL500/ISL-DATA
- Angirekula aggregate card: https://huggingface.co/datasets/Angirekula/isl-isolated-40words

## What was and was not verified

Verified from source descriptions: dataset size claims, listed modalities, stated licence/access terms, and the presence of annotation/landmark formats in dataset cards.

Not independently verified: every clip's identity, sign correctness, consent scope, regional correctness, frame-by-frame annotation quality, and suitability for the current avatar rig. Dataset pages do not replace per-file checks or Deaf/ISL-fluent linguistic review.

## Implementation choice

Start a **private research pilot** with Amrita SLR only, because its source page declares CC BY 4.0 and its scale is manageable. Preserve attribution and validate each deposited file. Use ISL-CSLTR/ISLVT later for sentence timing/context, after reconciling gloss conventions. Treat ISL500 as a restricted technical reference unless the authors grant broader permission. Do not request or use FDMSE-ISL outside its approved academic/non-commercial access terms.

No raw recordings or third-party landmarks are copied into this repository or the public web bundle. No sign is marked production-reviewed by this metadata audit.
