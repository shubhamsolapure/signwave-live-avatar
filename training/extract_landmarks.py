#!/usr/bin/env python3
"""Extract 3D body and hand landmarks from Amrita SLR clips using MediaPipe Tasks
and retarget them into SignWave's SignAnimation keyframe format.

Outputs remain status='prototype' until reviewed by an ISL-fluent reviewer.
"""
from __future__ import annotations

import argparse
import csv
import json
import math
from pathlib import Path
from typing import Any

import cv2
import mediapipe as mp
import numpy as np
from mediapipe.tasks import python as mp_python
from mediapipe.tasks.python import vision

FINGER_INDICES = (
    (5, 6, 7, 8),    # Index
    (9, 10, 11, 12), # Middle
    (13, 14, 15, 16),# Ring
    (17, 18, 19, 20),# Pinky
)

NEUTRAL_RIGHT = [-0.19, 0.98, 0.32]
NEUTRAL_LEFT = [0.19, 0.98, 0.32]
NEUTRAL_PALM_R = [0.25, 0.25, -0.3]
NEUTRAL_PALM_L = [0.25, -0.25, 0.3]


def clamp(v: float, lo: float, hi: float) -> float:
    return max(lo, min(hi, v))


def joint_angle(a: np.ndarray, b: np.ndarray, c: np.ndarray) -> float:
    v1 = b - a
    v2 = c - b
    n1 = np.linalg.norm(v1)
    n2 = np.linalg.norm(v2)
    if n1 < 1e-6 or n2 < 1e-6:
        return 0.0
    cos_a = float(np.clip(np.dot(v1, v2) / (n1 * n2), -1.0, 1.0))
    return float(math.acos(cos_a))


def extract_handshape(world_lms: list[Any]) -> dict[str, Any]:
    pts = np.array([[lm.x, lm.y, lm.z] for lm in world_lms], dtype=np.float64)
    wrist = pts[0]
    mid_mcp = pts[9]
    palm_axis = mid_mcp - wrist
    palm_len = max(1e-5, float(np.linalg.norm(palm_axis)))
    palm_dir = palm_axis / palm_len

    across = pts[17] - pts[5]
    across_norm = max(1e-5, float(np.linalg.norm(across)))
    across_dir = across / across_norm

    fingers = []
    for i, (mcp_i, pip_i, dip_i, tip_i) in enumerate(FINGER_INDICES):
        mcp = clamp(joint_angle(wrist, pts[mcp_i], pts[pip_i]), 0.0, 1.57)
        pip = clamp(joint_angle(pts[mcp_i], pts[pip_i], pts[dip_i]), 0.0, 1.85)
        dip = clamp(joint_angle(pts[pip_i], pts[dip_i], pts[tip_i]), 0.0, 1.35)
        prox_dir = pts[pip_i] - pts[mcp_i]
        prox_n = max(1e-5, float(np.linalg.norm(prox_dir)))
        lateral = float(np.dot(prox_dir / prox_n, across_dir))
        baseline = (i - 1.5) * 0.08
        spread = clamp(lateral * 0.35 + baseline * 0.4, -0.35, 0.35)
        fingers.append({
            "mcp": round(mcp, 4),
            "pip": round(pip, 4),
            "dip": round(dip, 4),
            "spread": round(spread, 4),
        })

    thumb_flex = clamp(
        (joint_angle(pts[1], pts[2], pts[3]) + joint_angle(pts[2], pts[3], pts[4])) * 0.65,
        0.0,
        1.3,
    )
    pinky_dist = float(np.linalg.norm(pts[4] - pts[17])) / palm_len
    opp = clamp(1.1 - pinky_dist * 0.75, 0.0, 1.1)

    return {
        "thumb": {"opposition": round(opp, 4), "flexion": round(thumb_flex, 4)},
        "fingers": fingers,
    }


def extract_palm_euler(world_lms: list[Any], is_right: bool) -> list[float]:
    pts = np.array([[lm.x, lm.y, lm.z] for lm in world_lms], dtype=np.float64)
    # Camera coordinates: +x right, +y down, +z away. Convert to avatar space (+y up, +z toward camera).
    pts[:, 1] *= -1.0
    pts[:, 2] *= -1.0
    if not is_right:
        pts[:, 0] *= -1.0

    wrist = pts[0]
    finger_dir = pts[9] - wrist
    fn = max(1e-5, float(np.linalg.norm(finger_dir)))
    fy = finger_dir / fn

    across = pts[5] - pts[17] if is_right else pts[17] - pts[5]
    an = max(1e-5, float(np.linalg.norm(across)))
    fx = across / an
    fz = np.cross(fx, fy)
    fzn = max(1e-5, float(np.linalg.norm(fz)))
    fz /= fzn

    pitch = clamp(math.asin(clamp(-fy[2], -1.0, 1.0)), -1.4, 1.4)
    yaw = clamp(math.atan2(fz[0], fz[2]), -2.8, 2.8)
    roll = clamp(math.atan2(fx[1], fy[1]), -1.5, 1.5)
    return [round(pitch, 4), round(yaw, 4), round(roll, 4)]


def neutral_handshape() -> dict[str, Any]:
    return {
        "thumb": {"opposition": 0.2, "flexion": 0.1},
        "fingers": [
            {"mcp": round(c * 1.05, 4), "pip": round(c * 1.35, 4), "dip": round(c * 0.9, 4), "spread": round((i - 1.5) * 0.09, 4)}
            for i, c in enumerate((0.12, 0.15, 0.18, 0.21))
        ],
    }


def process_clip(
    video_path: Path,
    hand_landmarker: vision.HandLandmarker,
    pose_landmarker: vision.PoseLandmarker,
    num_samples: int = 7,
) -> dict[str, Any] | None:
    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        return None
    try:
        fps = float(cap.get(cv2.CAP_PROP_FPS) or 30.0)
        total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
        if total <= 0 or fps <= 0:
            return None
        duration = round(min(4.0, max(0.6, total / fps)), 3)
        indices = np.linspace(0, max(0, total - 1), num=num_samples, dtype=int)

        keyframes: list[dict[str, Any]] = []
        last_r = {"wrist": list(NEUTRAL_RIGHT), "palm": list(NEUTRAL_PALM_R), "handshape": neutral_handshape()}
        last_l = {"wrist": list(NEUTRAL_LEFT), "palm": list(NEUTRAL_PALM_L), "handshape": neutral_handshape()}

        for k_idx, frame_idx in enumerate(indices):
            cap.set(cv2.CAP_PROP_POS_FRAMES, int(frame_idx))
            ok, frame_bgr = cap.read()
            if not ok or frame_bgr is None:
                continue
            frame_rgb = cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2RGB)
            mp_img = mp.Image(image_format=mp.ImageFormat.SRGB, data=frame_rgb)

            pose_res = pose_landmarker.detect(mp_img)
            hand_res = hand_landmarker.detect(mp_img)

            sh_cx, sh_cy, sh_cz, sh_w = 0.5, 0.35, 0.0, 0.3
            r_wrist = list(last_r["wrist"])
            l_wrist = list(last_l["wrist"])

            if pose_res.pose_landmarks:
                plm = pose_res.pose_landmarks[0]
                l_sh, r_sh = plm[11], plm[12]
                sh_cx = (l_sh.x + r_sh.x) * 0.5
                sh_cy = (l_sh.y + r_sh.y) * 0.5
                sh_cz = (l_sh.z + r_sh.z) * 0.5
                sh_w = max(0.15, math.hypot(l_sh.x - r_sh.x, l_sh.y - r_sh.y))

                # Pose 16 = Right wrist, 15 = Left wrist
                rw, lw = plm[16], plm[15]
                if rw.visibility > 0.35:
                    r_wrist = [
                        round(clamp((sh_cx - rw.x) / sh_w * 0.40, -0.55, 0.55), 4),
                        round(clamp(1.42 - (rw.y - sh_cy) / sh_w * 0.44, 0.86, 1.58), 4),
                        round(clamp(0.36 - (rw.z - sh_cz) * 0.35, 0.29, 0.50), 4),
                    ]
                if lw.visibility > 0.35:
                    l_wrist = [
                        round(clamp((sh_cx - lw.x) / sh_w * 0.40, -0.55, 0.55), 4),
                        round(clamp(1.42 - (lw.y - sh_cy) / sh_w * 0.44, 0.86, 1.58), 4),
                        round(clamp(0.36 - (lw.z - sh_cz) * 0.35, 0.29, 0.50), 4),
                    ]

            r_frame = {"wrist": r_wrist, "palm": list(last_r["palm"]), "handshape": last_r["handshape"]}
            l_frame = {"wrist": l_wrist, "palm": list(last_l["palm"]), "handshape": last_l["handshape"]}

            if hand_res.hand_world_landmarks and hand_res.handedness:
                for h_idx, handed in enumerate(hand_res.handedness):
                    label = handed[0].category_name.lower()
                    w_lms = hand_res.hand_world_landmarks[h_idx]
                    # MediaPipe image handedness in unmirrored front camera: "Left" = subject's right hand
                    is_right = label == "left"
                    hs = extract_handshape(w_lms)
                    palm = extract_palm_euler(w_lms, is_right=is_right)
                    if is_right:
                        r_frame["palm"] = palm
                        r_frame["handshape"] = hs
                    else:
                        l_frame["palm"] = palm
                        l_frame["handshape"] = hs

            last_r, last_l = r_frame, l_frame
            t_val = round(duration * (k_idx / max(1, len(indices) - 1)), 3)
            phase = "prep" if k_idx == 0 else "hold" if k_idx == len(indices) - 1 else "stroke"
            keyframes.append({"t": t_val, "phase": phase, "right": r_frame, "left": l_frame})

        if not keyframes:
            return None
        return {"status": "prototype", "duration": duration, "keyframes": keyframes}
    finally:
        cap.release()


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", required=True, type=Path, help="Extracted dataset root.")
    parser.add_argument("--manifest", required=True, type=Path, help="Source clips.csv manifest.")
    parser.add_argument("--models", required=True, type=Path, help="Directory with hand_landmarker.task and pose_landmarker_lite.task.")
    parser.add_argument("--output", required=True, type=Path, help="Output JSON path.")
    parser.add_argument("--glosses", nargs="*", help="Optional subset of glosses to extract.")
    parser.add_argument("--per-gloss", type=int, default=1, help="Max clips per gloss (default: 1).")
    args = parser.parse_args()

    hand_opts = vision.HandLandmarkerOptions(
        base_options=mp_python.BaseOptions(model_asset_path=str(args.models / "hand_landmarker.task")),
        num_hands=2,
        min_hand_detection_confidence=0.35,
    )
    pose_opts = vision.PoseLandmarkerOptions(
        base_options=mp_python.BaseOptions(model_asset_path=str(args.models / "pose_landmarker_lite.task")),
        num_poses=1,
        min_pose_detection_confidence=0.35,
    )

    wanted = {g.lower() for g in args.glosses} if args.glosses else None
    counts: dict[str, int] = {}
    results: dict[str, list[dict[str, Any]]] = {}

    with args.manifest.open("r", encoding="utf-8-sig", newline="") as stream:
        rows = list(csv.DictReader(stream))

    with vision.HandLandmarker.create_from_options(hand_opts) as hand_lm, \
         vision.PoseLandmarker.create_from_options(pose_opts) as pose_lm:
        for row in rows:
            gloss = row["gloss"].strip().lower()
            if wanted is not None and gloss not in wanted:
                continue
            if counts.get(gloss, 0) >= args.per_gloss:
                continue
            video = args.root / row["video_path"]
            anim = process_clip(video, hand_lm, pose_lm)
            if anim is None:
                continue
            counts[gloss] = counts.get(gloss, 0) + 1
            results.setdefault(gloss, []).append({
                "clip_id": row["clip_id"],
                "signer_id": row["signer_id"],
                "license": row["license"],
                "source_url": row["source_url"],
                **anim,
            })

    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(results, indent=2), encoding="utf-8")
    print(f"Extracted {sum(len(v) for v in results.values())} motions across {len(results)} glosses -> {args.output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
