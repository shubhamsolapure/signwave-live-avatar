#!/usr/bin/env python3
"""Validate an explicitly reviewed ISL video manifest and make signer-safe splits.

This tool does not download data, infer labels, approve licences, or certify signs.
A human must populate the review fields after checking each source clip.
Only CC-BY-4.0 rows with all three review gates approved are emitted.
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import json
import random
import sys
from collections import defaultdict
from pathlib import Path
from urllib.parse import urlparse

REQUIRED = {
    "clip_id", "video_path", "source_url", "source_version", "license",
    "attribution", "gloss", "signer_id", "fps", "duration_seconds",
    "sha256", "rights_review", "isl_review", "motion_review",
}
APPROVED = {"approved", "pass", "yes"}
ALLOWED_LICENSES = {"CC-BY-4.0", "CC BY 4.0"}
SPLIT_SEED = 20261206


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def signer_splits(signers: list[str]) -> dict[str, str]:
    """Deterministic 70/15/15 signer split; no signer crosses partitions."""
    ordered = sorted(signers, key=lambda value: hashlib.sha256(
        f"{SPLIT_SEED}:{value}".encode("utf-8")
    ).hexdigest())
    n = len(ordered)
    if n < 3:
        raise ValueError("At least 3 distinct signers are required for signer-independent splits.")
    train_n = max(1, round(n * 0.70))
    val_n = max(1, round(n * 0.15))
    if train_n + val_n >= n:
        train_n = n - 2
        val_n = 1
    mapping = {}
    for signer in ordered[:train_n]:
        mapping[signer] = "train"
    for signer in ordered[train_n:train_n + val_n]:
        mapping[signer] = "validation"
    for signer in ordered[train_n + val_n:]:
        mapping[signer] = "test"
    return mapping


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", required=True, type=Path, help="Dataset root containing the video files.")
    parser.add_argument("--input", required=True, type=Path, help="Human-reviewed source manifest CSV.")
    parser.add_argument("--output", required=True, type=Path, help="Output approved manifest CSV.")
    parser.add_argument("--report", type=Path, help="Optional JSON audit report.")
    args = parser.parse_args()

    root = args.root.resolve()
    errors: list[str] = []
    accepted: list[dict[str, str]] = []
    seen_ids: set[str] = set()
    seen_hashes: set[str] = set()
    try:
        with args.input.open("r", encoding="utf-8-sig", newline="") as stream:
            reader = csv.DictReader(stream)
            missing = REQUIRED - set(reader.fieldnames or [])
            if missing:
                raise ValueError("Missing columns: " + ", ".join(sorted(missing)))
            rows = list(reader)
    except Exception as exc:
        print(f"Manifest read failed: {exc}", file=sys.stderr)
        return 2

    for line, row in enumerate(rows, start=2):
        prefix = f"line {line}"
        clip_id = row.get("clip_id", "").strip()
        if not clip_id or clip_id in seen_ids:
            errors.append(f"{prefix}: missing or duplicate clip_id {clip_id!r}")
            continue
        seen_ids.add(clip_id)

        if row.get("license", "").strip() not in ALLOWED_LICENSES:
            errors.append(f"{prefix} ({clip_id}): licence is not explicitly CC BY 4.0; exclude or obtain separate legal review")
            continue
        if any(row.get(field, "").strip().lower() not in APPROVED
               for field in ("rights_review", "isl_review", "motion_review")):
            errors.append(f"{prefix} ({clip_id}): rights, ISL, and motion review must all be approved")
            continue

        source = urlparse(row.get("source_url", "").strip())
        if source.scheme != "https" or not source.netloc or not row.get("source_version", "").strip():
            errors.append(f"{prefix} ({clip_id}): source_url must be HTTPS and source_version must be present")
            continue
        if not all(row.get(field, "").strip() for field in ("attribution", "gloss", "signer_id")):
            errors.append(f"{prefix} ({clip_id}): attribution, gloss, and signer_id are required")
            continue

        try:
            fps = float(row["fps"])
            duration = float(row["duration_seconds"])
            if not (0 < fps <= 240 and 0 < duration <= 60):
                raise ValueError
        except (TypeError, ValueError):
            errors.append(f"{prefix} ({clip_id}): fps or duration_seconds is outside allowed bounds")
            continue

        relative = Path(row["video_path"])
        if relative.is_absolute() or ".." in relative.parts:
            errors.append(f"{prefix} ({clip_id}): video_path must be a safe relative path")
            continue
        video = (root / relative).resolve()
        if root not in video.parents or not video.is_file():
            errors.append(f"{prefix} ({clip_id}): video file missing or outside dataset root")
            continue

        actual_hash = sha256_file(video)
        expected_hash = row.get("sha256", "").strip().lower()
        if len(expected_hash) != 64 or actual_hash != expected_hash:
            errors.append(f"{prefix} ({clip_id}): SHA-256 missing or does not match file")
            continue
        if actual_hash in seen_hashes:
            errors.append(f"{prefix} ({clip_id}): duplicate file hash")
            continue
        seen_hashes.add(actual_hash)
        accepted.append({key: value.strip() for key, value in row.items()})

    if errors:
        print("Manifest validation blocked; no approved output written:", file=sys.stderr)
        for error in errors:
            print(f"- {error}", file=sys.stderr)
        print(f"Accepted: {len(accepted)} / {len(rows)}", file=sys.stderr)
        return 1

    split_map = signer_splits(sorted({row["signer_id"] for row in accepted}))
    for row in accepted:
        row["split"] = split_map[row["signer_id"]]

    args.output.parent.mkdir(parents=True, exist_ok=True)
    fieldnames = list(rows[0].keys()) + ["split"] if rows else sorted(REQUIRED) + ["split"]
    with args.output.open("w", encoding="utf-8", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(accepted)

    report = {
        "status": "validated_manifest_only",
        "clips": len(accepted),
        "signers": len(split_map),
        "split_signers": {
            split: sorted(signer for signer, assigned in split_map.items() if assigned == split)
            for split in ("train", "validation", "test")
        },
        "warning": "This does not verify the truth of human review declarations or certify ISL correctness.",
    }
    if args.report:
        args.report.parent.mkdir(parents=True, exist_ok=True)
        args.report.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
