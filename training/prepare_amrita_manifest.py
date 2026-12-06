#!/usr/bin/env python3
"""Generate an unreviewed source manifest CSV from an extracted Amrita SLR directory.

All review gates (rights_review, isl_review, motion_review) are initialized to
'pending' so a qualified reviewer must explicitly approve rows before
training/validate_manifest.py emits an approved manifest.
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import re
from pathlib import Path

try:
    import cv2
except ImportError:
    cv2 = None  # type: ignore[assignment]

FIELDNAMES = [
    "clip_id",
    "video_path",
    "source_url",
    "source_version",
    "license",
    "attribution",
    "gloss",
    "signer_id",
    "fps",
    "duration_seconds",
    "sha256",
    "rights_review",
    "isl_review",
    "motion_review",
]

KNOWN_SIGNER_PREFIXES = (
    "krishnaraj",
    "manideep",
    "nachiketh",
    "0403",
)


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def parse_gloss(folder_name: str) -> str:
    cleaned = re.sub(r"^\d+\.", "", folder_name).strip().lower()
    return cleaned


def infer_signer_id(filename: str) -> str:
    low = filename.lower()
    for prefix in KNOWN_SIGNER_PREFIXES:
        if low.startswith(prefix):
            return f"amrita_{prefix}"
    stem = Path(filename).stem
    alpha = re.match(r"^([a-zA-Z]+)", stem)
    if alpha:
        return f"amrita_{alpha.group(1).lower()}"
    return "amrita_unknown"


def probe_video(path: Path) -> tuple[float, float]:
    if cv2 is None:
        return 30.0, 2.0
    cap = cv2.VideoCapture(str(path))
    try:
        fps = float(cap.get(cv2.CAP_PROP_FPS) or 30.0)
        frames = float(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0.0)
        if fps <= 0 or fps > 240:
            fps = 30.0
        duration = round(frames / fps, 3) if frames > 0 else 2.0
        if duration <= 0 or duration > 60:
            duration = 2.0
        return round(fps, 3), duration
    finally:
        cap.release()


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", required=True, type=Path, help="Extracted Amrita SLR root folder.")
    parser.add_argument("--output", required=True, type=Path, help="Output CSV manifest path.")
    parser.add_argument("--review-status", default="pending", help="Initial review status (default: pending).")
    args = parser.parse_args()

    root = args.root.resolve()
    videos = sorted(root.rglob("*.mp4"))
    rows: list[dict[str, str]] = []
    seen_hashes: set[str] = set()

    for idx, video in enumerate(videos, start=1):
        digest = sha256_file(video)
        if digest in seen_hashes:
            continue
        seen_hashes.add(digest)
        rel = video.relative_to(root).as_posix()
        gloss = parse_gloss(video.parent.name)
        signer_id = infer_signer_id(video.name)
        fps, duration = probe_video(video)
        rows.append({
            "clip_id": f"amrita_{idx:04d}_{gloss}",
            "video_path": rel,
            "source_url": "https://data.mendeley.com/datasets/dtg9s785v8/1",
            "source_version": "1",
            "license": "CC BY 4.0",
            "attribution": "Amrita SLR: Real Time ISL Dataset (Mendeley Data)",
            "gloss": gloss,
            "signer_id": signer_id,
            "fps": str(fps),
            "duration_seconds": str(duration),
            "sha256": digest,
            "rights_review": args.review_status,
            "isl_review": args.review_status,
            "motion_review": args.review_status,
        })

    args.output.parent.mkdir(parents=True, exist_ok=True)
    with args.output.open("w", encoding="utf-8", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=FIELDNAMES)
        writer.writeheader()
        writer.writerows(rows)

    print(f"Wrote {len(rows)} unique clips to {args.output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
