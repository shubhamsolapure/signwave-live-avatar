import { blendOrientation, blendVector, clamp, minimumJerk, safeWrist, type Vec3 } from './sign-motion';
import AMRITA_MOTIONS from './amrita-motions.json';

export type Finger = { mcp: number; pip: number; dip: number; spread: number };
export type Handshape = { thumb: { opposition: number; flexion: number }; fingers: [Finger, Finger, Finger, Finger] };
function shape(curls: number[], opposition = 0.2, flexion = 0.1, fan = 0.09): Handshape {
  return { thumb: { opposition, flexion }, fingers: [0, 1, 2, 3].map((i) => ({ mcp: curls[i] * 1.05, pip: curls[i] * 1.35, dip: curls[i] * 0.9, spread: (i - 1.5) * fan })) as Handshape['fingers'] };
}
/** Generic anatomical shapes ONLY; no claim of ISL or alphabet correctness. Radians. */
export const HANDSHAPES = {
  relaxed: shape([0.12, 0.15, 0.18, 0.21]), flat: shape([0, 0, 0, 0]),
  fist: shape([1, 1, 1, 1], 0.8, 0.9, 0.02), indexPoint: shape([0, 1, 1, 1], 0.5, 0.3),
  O: shape([0.65, 0.7, 0.75, 0.8], 0.8, 0.55, 0.025), C: shape([0.45, 0.45, 0.5, 0.55], 0.55, 0.15),
  L: shape([0, 1, 1, 1], 0.05, 0), V: shape([0, 0, 1, 1], 0.6, 0.5, 0.16),
  Y: shape([1, 1, 1, 0], 0, 0), claw: shape([0.4, 0.4, 0.4, 0.4], 0.3, 0.3, 0.16),
  pinch: shape([0.65, 0.15, 0.18, 0.2], 0.9, 0.6), thumbsUp: shape([1, 1, 1, 1], 0, 0, 0.02),
  spread: shape([0, 0, 0, 0], 0.1, 0, 0.18),
  // Three extended fingers (index, middle, ring); little finger curled and thumb tucked.
  threeFingerW: shape([0, 0, 0, 1], 0.58, 0.62, 0.1),
  twoFlat: shape([0, 0, 1, 1], 0.5, 0.5, 0.02),
  pinkyUp: shape([1, 1, 1, 0], 0.7, 0.8, 0.04),
};
export type HandFrame = { wrist: Vec3; palm: Vec3; handshape: Handshape };
export type SigningPose = { right: HandFrame; left: HandFrame };
export type SignKeyframe = SigningPose & { t: number; phase: 'prep' | 'stroke' | 'hold' | 'retract' };
export type SignAnimation = { status: 'prototype' | 'reviewed'; source?: string; keyframes: SignKeyframe[]; duration: number };
export const LANDMARKS: Record<string, Vec3> = {
  forehead: [0, 1.49, 0.32], chin: [0, 1.36, 0.32], chest: [0, 1.21, 0.3],
  waist: [0, 0.98, 0.31], neutral: [0, 1.16, 0.39], left: [0.36, 1.15, 0.35], right: [-0.36, 1.15, 0.35],
};
function hand(wrist: Vec3, handshape = HANDSHAPES.relaxed, palm: Vec3 = [0, 0, 0]): HandFrame { return { wrist, palm, handshape }; }
export const NEUTRAL: SigningPose = { right: hand([-0.19, 0.98, 0.32], HANDSHAPES.relaxed, [0.25, 0.25, -0.3]), left: hand([0.19, 0.98, 0.32], HANDSHAPES.relaxed, [0.25, -0.25, 0.3]) };
export function createSigningPose(): SigningPose {
  return { right: hand([0, 0, 0], shape([0, 0, 0, 0])), left: hand([0, 0, 0], shape([0, 0, 0, 0])) };
}
function blendHand(a: HandFrame, b: HandFrame, t: number, out: HandFrame): void {
  blendVector(a.wrist, b.wrist, t, out.wrist); blendOrientation(a.palm, b.palm, t, out.palm);
  safeWrist(out.wrist, out.wrist);
  const k = minimumJerk(t);
  out.handshape.thumb.opposition = a.handshape.thumb.opposition + (b.handshape.thumb.opposition - a.handshape.thumb.opposition) * k;
  out.handshape.thumb.flexion = a.handshape.thumb.flexion + (b.handshape.thumb.flexion - a.handshape.thumb.flexion) * k;
  for (let i = 0; i < 4; i++) {
    const x = a.handshape.fingers[i], y = b.handshape.fingers[i], z = out.handshape.fingers[i];
    z.mcp = x.mcp + (y.mcp - x.mcp) * k; z.pip = x.pip + (y.pip - x.pip) * k;
    z.dip = x.dip + (y.dip - x.dip) * k; z.spread = x.spread + (y.spread - x.spread) * k;
  }
}
export function blendPose(a: SigningPose, b: SigningPose, t: number, out: SigningPose): void {
  blendHand(a.right, b.right, t, out.right); blendHand(a.left, b.left, t, out.left);
}
/** Samples bounded ordered keyframes without allocating. */
export function sampleKeyframes(sign: SignAnimation, time: number, out: SigningPose): void {
  const frames = sign.keyframes;
  const first = frames[0]; if (!first) { blendPose(NEUTRAL, NEUTRAL, 0, out); return; }
  if (time <= first.t) { blendPose(first, first, 0, out); return; }
  for (let i = 1; i < frames.length; i++) {
    const a = frames[i - 1], b = frames[i];
    if (time <= b.t) { blendPose(a, b, (time - a.t) / Math.max(0.0001, b.t - a.t), out); return; }
  }
  const last = frames[frames.length - 1]; blendPose(last, last, 0, out);
}
// Arm pose: [shoulderX (neg = forward/up), shoulderZ (inward), elbowX (neg = bend)]
type Arm = [number, number, number];
type Shape = "open" | "fist" | "point" | "bunch";
export type Pose = { r: Arm; l: Arm; shape: Shape; move: "none" | "wave" | "nod" | "circle" | "tap" | "forward"; both?: boolean };

// Relaxed but visible: hands rest in front of the waist so they never hide behind the body.
const REST: Arm = [-0.3, 0.2, -0.9];
const P = (r: Arm, shape: Shape, move: Pose["move"], l: Arm = REST): Pose => ({ r, l, shape, move });
const mirror = (a: Arm): Arm => [a[0], a[1], a[2]];

const FOREHEAD: Arm = [-1.05, 0.55, -2.2];
const CHIN: Arm = [-0.7, 0.5, -2.35];
const CHEST: Arm = [-0.35, 0.55, -1.85];
const FRONT: Arm = [-0.75, 0.35, -1.3];
const POINT: Arm = [-1.3, 0.15, -0.2];

const LEGACY_POSES: Record<string, Pose> = {
  Hello: P(FOREHEAD, "open", "forward"),
  Hi: P(FOREHEAD, "open", "forward"),
  "Thank you": P(CHIN, "open", "forward"),
  Yes: P(FRONT, "fist", "nod"),
  No: P(FRONT, "point", "wave"),
  Please: P(CHEST, "open", "circle"),
  Sorry: P(CHEST, "fist", "circle"),
  Help: { ...P(FRONT, "fist", "nod", mirror(FRONT)), both: true },
  Water: P(CHIN, "open", "tap"),
  Eat: P(CHIN, "bunch", "tap"),
  Food: P(CHIN, "bunch", "tap"),
  Drink: P(CHIN, "fist", "nod"),
  Home: { ...P([-0.9, 0.7, -1.4], "open", "none", [-0.9, 0.7, -1.4]), both: true },
  House: { ...P([-0.9, 0.7, -1.4], "open", "none", [-0.9, 0.7, -1.4]), both: true },
  "I / Me": P([-0.3, 0.6, -2.0], "point", "tap"),
  My: P(CHEST, "open", "tap"),
  You: P(POINT, "point", "forward"),
  Your: P(POINT, "open", "forward"),
  Name: { ...P(FRONT, "point", "tap", mirror(FRONT)), both: true },
  What: P(FRONT, "point", "wave"),
  Where: { ...P(FRONT, "open", "wave", mirror(FRONT)), both: true },
  Good: P(FRONT, "fist", "none"),
  Bad: P(FRONT, "fist", "nod"),
  Doctor: { ...P(FRONT, "bunch", "tap", mirror(FRONT)), both: true },
  Hospital: P([-0.4, 0.9, -1.6], "point", "tap"),
  Friend: { ...P(FRONT, "point", "circle", mirror(FRONT)), both: true },
  Family: { ...P(FRONT, "open", "circle", mirror(FRONT)), both: true },
  School: { ...P(FRONT, "open", "tap", mirror(FRONT)), both: true },
  Come: P(FRONT, "open", "nod"),
  Go: P(POINT, "point", "forward"),
  Stop: { ...P(FRONT, "open", "nod", mirror(FRONT)), both: true },
  Wait: { ...P(FRONT, "open", "none", mirror(FRONT)), both: true },
  Love: { ...P(CHEST, "fist", "none", mirror(CHEST)), both: true },
  Happy: P(CHEST, "open", "nod"),
  Morning: P([-1.2, 0.3, -1.0], "open", "nod"),
  Night: P([-0.9, 0.3, -1.2], "open", "nod"),
  Today: { ...P(FRONT, "open", "nod", mirror(FRONT)), both: true },
  Understand: P([-0.9, 0.2, -2.4], "point", "tap"),
  Need: { ...P(FRONT, "open", "forward", mirror(FRONT)), both: true },
  Want: { ...P(FRONT, "bunch", "forward", mirror(FRONT)), both: true },
  "Please help": { ...P(CHEST, "open", "nod", mirror(FRONT)), both: true },
  Medicine: P(CHIN, "bunch", "tap"),
  Milk: { ...P(FRONT, "fist", "circle", mirror(FRONT)), both: true },
  Mother: { ...P(CHEST, "open", "tap", mirror(CHEST)), both: true },
  Father: { ...P(FOREHEAD, "open", "tap", mirror(FOREHEAD)), both: true },
  Bus: { ...P(FRONT, "fist", "forward", mirror(FRONT)), both: true },
  Train: { ...P(FRONT, "fist", "circle", mirror(FRONT)), both: true },
  Toilet: P(FRONT, "point", "wave"),
  Bathroom: P(FRONT, "point", "wave"),
  Tomorrow: P(POINT, "open", "forward"),
  Yesterday: P(FOREHEAD, "point", "forward"),
  Now: { ...P(FRONT, "open", "nod", mirror(FRONT)), both: true },
  Later: P(POINT, "open", "forward"),
  Safe: { ...P(CHEST, "open", "circle", mirror(CHEST)), both: true },
  Danger: { ...P(FRONT, "open", "wave", mirror(FRONT)), both: true },
  Emergency: { ...P(FRONT, "open", "wave", mirror(FRONT)), both: true },
  Call: P([-0.9, 0.75, -1.2], "bunch", "tap"),
  Phone: P([-0.9, 0.75, -1.2], "bunch", "tap"),
  Again: { ...P(FRONT, "open", "circle", mirror(FRONT)), both: true },
  Finished: { ...P(FRONT, "open", "forward", mirror(FRONT)), both: true },
  Learn: P([-0.9, 0.2, -2.2], "bunch", "tap"),
  Work: { ...P(FRONT, "fist", "tap", mirror(FRONT)), both: true },
  Play: { ...P(FRONT, "open", "circle", mirror(FRONT)), both: true },
  Open: { ...P(FRONT, "open", "forward", mirror(FRONT)), both: true },
  Close: { ...P(FRONT, "fist", "circle", mirror(FRONT)), both: true },
  Sit: P([-0.4, 0.45, -1.8], "open", "tap"),
  Stand: P(FRONT, "open", "forward"),
  Book: { ...P(FRONT, "open", "circle", mirror(FRONT)), both: true },
  Teacher: { ...P(FRONT, "bunch", "tap", mirror(FRONT)), both: true },
  Student: { ...P(CHEST, "bunch", "tap", mirror(CHEST)), both: true },
  Money: { ...P(FRONT, "bunch", "tap", mirror(FRONT)), both: true },
  Police: P(FOREHEAD, "open", "tap"),
  Ambulance: { ...P(FRONT, "open", "forward", mirror(FRONT)), both: true },
  Pain: P(CHEST, "point", "tap"),
  // High-frequency words & questions
  How: { ...P(FRONT, "open", "wave", mirror(FRONT)), both: true },
  Are: P(FRONT, "open", "nod"),
  Is: P(FRONT, "open", "nod"),
  Am: P(CHEST, "point", "forward"),
  This: P(FRONT, "point", "nod"),
  That: P(POINT, "point", "forward"),
  Time: { ...P(FRONT, "point", "tap", mirror(FRONT)), both: true },
  Day: P(FRONT, "open", "forward"),
  Hungry: P(CHEST, "open", "nod"),
  Thirsty: P(CHIN, "point", "tap"),
  Tired: { ...P(CHEST, "open", "none", mirror(CHEST)), both: true },
  Sick: { ...P(FOREHEAD, "open", "tap", CHEST), both: true },
  Fine: P(FRONT, "fist", "nod"),
  OK: P(FRONT, "bunch", "nod"),
  Okay: P(FRONT, "bunch", "nod"),
  See: P(CHIN, "point", "forward"),
  Look: P(CHIN, "point", "forward"),
  Hear: P(CHIN, "open", "tap"),
  Speak: P(CHIN, "open", "forward"),
  Talk: { ...P(CHIN, "point", "circle", mirror(CHIN)), both: true },
  Know: P(FOREHEAD, "point", "tap"),
  Think: P(FOREHEAD, "point", "tap"),
  Feel: P(CHEST, "open", "circle"),
  Like: P(CHEST, "fist", "forward"),
  Who: P(CHIN, "point", "circle"),
  Why: P(FOREHEAD, "open", "forward"),
  Much: { ...P(FRONT, "open", "forward", mirror(FRONT)), both: true },
  Very: { ...P(FRONT, "open", "nod", mirror(FRONT)), both: true },
};
// Unknown words use a neutral two-hand presentation pose. This is not a substitute for the correct ISL alphabet handshape for each letter.
const LEGACY_SPELL_POSE: Pose = { ...P([-0.7, 0.3, -1.5], "point", "none", [-0.7, 0.3, -1.5]), both: true };
const LEGACY_IDLE_POSE: Pose = P(REST, "open", "none");


const LEGACY_SHAPES = { open: HANDSHAPES.flat, fist: HANDSHAPES.fist, point: HANDSHAPES.indexPoint, bunch: HANDSHAPES.O };
/** Automatic one-time migration of EVERY legacy word, not new linguistic definitions. */
function legacyHand(a: Arm, side: number, shape: Handshape): HandFrame {
  let landmark = LANDMARKS.neutral;
  if (a[2] < -2.1) landmark = a[0] < -0.9 ? LANDMARKS.forehead : LANDMARKS.chin;
  else if (a[2] < -1.7) landmark = LANDMARKS.chest;
  else if (a[2] > -0.5) landmark = LANDMARKS.neutral;
  const wrist: Vec3 = [side * clamp(0.24 - a[1] * 0.2, 0.08, 0.3), landmark[1], landmark[2]];
  return hand(wrist, shape, [0, -side * 0.18, side * 0.08]);
}
function migrate(pose: Pose): SignAnimation {
  const right = legacyHand(pose.r, -1, LEGACY_SHAPES[pose.shape]);
  const left = pose.both ? legacyHand(pose.l, 1, LEGACY_SHAPES[pose.shape]) : NEUTRAL.left;
  const stroke = { right, left };
  const frames: SignKeyframe[] = [{ ...stroke, t: 0, phase: 'prep' }];
  for (let i = 1; i <= 4; i++) {
    const u = i / 4, angle = u * Math.PI * 2;
    const offset: Vec3 = [0, 0, 0];
    if (pose.move === 'wave') offset[0] = Math.sin(angle) * 0.055;
    if (pose.move === 'nod') offset[1] = Math.sin(angle) * 0.04;
    if (pose.move === 'tap') offset[2] = Math.sin(u * Math.PI) * 0.05;
    if (pose.move === 'circle') { offset[0] = Math.sin(angle) * 0.04; offset[1] = (1 - Math.cos(angle)) * 0.025; }
    if (pose.move === 'forward') { offset[2] = Math.sin(u * Math.PI / 2) * 0.1; offset[1] = -u * 0.04; }
    const moved = (h: HandFrame, sign: number): HandFrame => hand([h.wrist[0] + offset[0] * sign, h.wrist[1] + offset[1], h.wrist[2] + offset[2]], h.handshape, h.palm);
    frames.push({ t: u * 0.9, phase: 'stroke', right: moved(right, 1), left: pose.both ? moved(left, -1) : left });
  }
  const end = frames[frames.length - 1];
  frames.push({ ...end, t: 1.08, phase: 'hold' });
  return { status: 'prototype', duration: 1.08, keyframes: frames };
}

const RAW_ANIMATIONS = Object.fromEntries(Object.entries(LEGACY_POSES).map(([word, pose]) => [word, migrate(pose)]));

// Water demo: three-finger W-shaped hand taps the chin twice.
// This is a procedural prototype, not a verified ISL definition.
const waterBaseHand = RAW_ANIMATIONS.Water.keyframes[0].right;
function waterTapFrame(t: number, z: number, phase: SignKeyframe["phase"]): SignKeyframe {
  return {
    right: hand(
      [waterBaseHand.wrist[0], LANDMARKS.chin[1], z],
      HANDSHAPES.threeFingerW,
      waterBaseHand.palm,
    ),
    left: NEUTRAL.left,
    t,
    phase,
  };
}
const WATER_DOUBLE_TAP: SignAnimation = {
  status: "prototype",
  duration: 0.82,
  keyframes: [
    waterTapFrame(0, 0.32, "prep"),
    waterTapFrame(0.16, 0.40, "stroke"),
    waterTapFrame(0.30, 0.32, "hold"),
    waterTapFrame(0.46, 0.40, "stroke"),
    waterTapFrame(0.60, 0.32, "retract"),
    waterTapFrame(0.82, 0.32, "hold"),
  ],
};

type HandSpec = { wrist: Vec3; palm: Vec3; shape: Handshape };
type SignSpec = {
  right: HandSpec;
  left?: HandSpec;
  rightEnd?: Partial<HandSpec>;
  leftEnd?: Partial<HandSpec>;
  move?: 'none' | 'nod' | 'wag' | 'circle' | 'tap2' | 'lift' | 'clap2' | 'tilt';
  duration?: number;
};

function buildSign(spec: SignSpec): SignAnimation {
  const duration = spec.duration ?? 1.1;
  const rStart = hand(spec.right.wrist, spec.right.shape, spec.right.palm);
  const lStart = spec.left ? hand(spec.left.wrist, spec.left.shape, spec.left.palm) : NEUTRAL.left;
  const rEndW = spec.rightEnd?.wrist ?? spec.right.wrist;
  const rEndP = spec.rightEnd?.palm ?? spec.right.palm;
  const rEndS = spec.rightEnd?.shape ?? spec.right.shape;
  const lEndW = spec.leftEnd?.wrist ?? (spec.left ? spec.left.wrist : NEUTRAL.left.wrist);
  const lEndP = spec.leftEnd?.palm ?? (spec.left ? spec.left.palm : NEUTRAL.left.palm);
  const lEndS = spec.leftEnd?.shape ?? (spec.left ? spec.left.shape : NEUTRAL.left.handshape);

  const keyframes: SignKeyframe[] = [{ t: 0, phase: 'prep', right: rStart, left: lStart }];
  const steps = 4;
  const strokeEnd = duration * 0.84;
  for (let i = 1; i <= steps; i++) {
    const u = i / steps;
    const angle = u * Math.PI * 2;
    const lerpV = (a: Vec3, b: Vec3): Vec3 => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
    const rw = lerpV(spec.right.wrist, rEndW);
    const rp = lerpV(spec.right.palm, rEndP);
    const lw = lerpV(lStart.wrist, lEndW);
    const lp = lerpV(lStart.palm, lEndP);

    if (spec.move === 'nod') rp[0] += Math.sin(angle * 2) * 0.35;
    if (spec.move === 'wag') rp[1] += Math.sin(angle * 2) * 0.38;
    if (spec.move === 'circle') {
      rw[0] += Math.sin(angle) * 0.045;
      rw[1] += (1 - Math.cos(angle)) * 0.03;
    }
    if (spec.move === 'tap2') {
      const tap = Math.abs(Math.sin(u * Math.PI * 2));
      rw[2] += tap * 0.045;
    }
    if (spec.move === 'lift') {
      const lift = Math.sin((u * Math.PI) / 2) * 0.09;
      rw[1] += lift;
      lw[1] += lift;
    }
    if (spec.move === 'clap2') {
      const gap = Math.abs(Math.sin(u * Math.PI * 2)) * 0.065;
      rw[0] = -0.04 - gap;
      lw[0] = 0.04 + gap;
    }
    if (spec.move === 'tilt') {
      rp[2] += Math.sin((u * Math.PI) / 2) * 0.65;
    }

    keyframes.push({
      t: u * strokeEnd,
      phase: 'stroke',
      right: hand(rw, u > 0.5 ? rEndS : spec.right.shape, rp),
      left: hand(lw, u > 0.5 ? lEndS : lStart.handshape, lp),
    });
  }
  const last = keyframes[keyframes.length - 1];
  keyframes.push({ t: duration, phase: 'hold', right: last.right, left: last.left });
  return { status: 'prototype', duration, keyframes };
}

const COORDINATED_SIGNS: Record<string, SignAnimation> = {
  Hello: buildSign({ right: { wrist: [-0.14, 1.48, 0.33], palm: [0.05, 0.25, -0.15], shape: HANDSHAPES.flat }, rightEnd: { wrist: [-0.26, 1.50, 0.40], palm: [-0.08, 0.4, -0.25] } }),
  Hi: buildSign({ right: { wrist: [-0.14, 1.48, 0.33], palm: [0.05, 0.25, -0.15], shape: HANDSHAPES.flat }, rightEnd: { wrist: [-0.26, 1.50, 0.40], palm: [-0.08, 0.4, -0.25] } }),
  'Thank you': buildSign({ right: { wrist: [-0.04, 1.37, 0.33], palm: [0.25, Math.PI * 0.92, 0], shape: HANDSHAPES.flat }, rightEnd: { wrist: [-0.06, 1.24, 0.46], palm: [-0.55, Math.PI * 0.85, 0] } }),
  Yes: buildSign({ right: { wrist: [-0.20, 1.24, 0.38], palm: [0, 0.1, 0], shape: HANDSHAPES.fist }, move: 'nod' }),
  No: buildSign({ right: { wrist: [-0.20, 1.26, 0.39], palm: [0, 0, 0], shape: HANDSHAPES.indexPoint }, move: 'wag' }),
  Please: buildSign({ right: { wrist: [-0.04, 1.20, 0.30], palm: [0, Math.PI, 0], shape: HANDSHAPES.flat }, move: 'circle' }),
  Sorry: buildSign({ right: { wrist: [-0.04, 1.20, 0.30], palm: [0, Math.PI, 0], shape: HANDSHAPES.fist }, move: 'circle' }),
  Help: buildSign({ right: { wrist: [-0.04, 1.15, 0.38], palm: [0, -Math.PI / 2, 0], shape: HANDSHAPES.thumbsUp }, left: { wrist: [0.04, 1.07, 0.38], palm: [-Math.PI / 2, 0, 0], shape: HANDSHAPES.flat }, move: 'lift' }),
  Eat: buildSign({ right: { wrist: [-0.04, 1.37, 0.34], palm: [0.2, Math.PI, 0], shape: HANDSHAPES.pinch }, move: 'tap2' }),
  Food: buildSign({ right: { wrist: [-0.04, 1.37, 0.34], palm: [0.2, Math.PI, 0], shape: HANDSHAPES.pinch }, move: 'tap2' }),
  Drink: buildSign({ right: { wrist: [-0.08, 1.32, 0.36], palm: [0, -Math.PI * 0.55, 0], shape: HANDSHAPES.C }, rightEnd: { wrist: [-0.04, 1.37, 0.34] }, move: 'tilt' }),
  Home: buildSign({ right: { wrist: [-0.14, 1.32, 0.36], palm: [0.45, -1.15, 0.35], shape: HANDSHAPES.flat }, left: { wrist: [0.14, 1.32, 0.36], palm: [0.45, 1.15, -0.35], shape: HANDSHAPES.flat }, rightEnd: { wrist: [-0.08, 1.36, 0.37] }, leftEnd: { wrist: [0.08, 1.36, 0.37] } }),
  House: buildSign({ right: { wrist: [-0.14, 1.32, 0.36], palm: [0.45, -1.15, 0.35], shape: HANDSHAPES.flat }, left: { wrist: [0.14, 1.32, 0.36], palm: [0.45, 1.15, -0.35], shape: HANDSHAPES.flat }, rightEnd: { wrist: [-0.08, 1.36, 0.37] }, leftEnd: { wrist: [0.08, 1.36, 0.37] } }),
  'I / Me': buildSign({ right: { wrist: [-0.04, 1.22, 0.32], palm: [0.1, Math.PI, 0], shape: HANDSHAPES.indexPoint }, rightEnd: { wrist: [-0.02, 1.22, 0.30] } }),
  My: buildSign({ right: { wrist: [-0.03, 1.20, 0.30], palm: [0, Math.PI, 0], shape: HANDSHAPES.flat } }),
  You: buildSign({ right: { wrist: [-0.16, 1.24, 0.42], palm: [-0.25, 0.08, 0], shape: HANDSHAPES.indexPoint }, rightEnd: { wrist: [-0.16, 1.24, 0.49] } }),
  Your: buildSign({ right: { wrist: [-0.16, 1.22, 0.38], palm: [0, 0, 0], shape: HANDSHAPES.flat }, rightEnd: { wrist: [-0.16, 1.22, 0.48] } }),
  Good: buildSign({ right: { wrist: [-0.16, 1.20, 0.39], palm: [0, -Math.PI / 2, 0], shape: HANDSHAPES.thumbsUp }, rightEnd: { wrist: [-0.16, 1.24, 0.43] } }),
  Bad: buildSign({ right: { wrist: [-0.18, 1.28, 0.39], palm: [0, 0, 0], shape: HANDSHAPES.pinkyUp }, rightEnd: { wrist: [-0.18, 1.12, 0.40], palm: [0.25, 0, 0] } }),
  Love: buildSign({ right: { wrist: [0.05, 1.21, 0.31], palm: [0, Math.PI, 0.35], shape: HANDSHAPES.fist }, left: { wrist: [-0.05, 1.21, 0.32], palm: [0, Math.PI, -0.35], shape: HANDSHAPES.fist } }),
  Happy: buildSign({ right: { wrist: [-0.04, 1.16, 0.30], palm: [0, Math.PI, 0], shape: HANDSHAPES.flat }, rightEnd: { wrist: [-0.04, 1.27, 0.31] }, move: 'tap2' }),
  Family: buildSign({ right: { wrist: [-0.10, 1.20, 0.36], palm: [0, -0.5, 0], shape: HANDSHAPES.pinch }, left: { wrist: [0.10, 1.20, 0.36], palm: [0, 0.5, 0], shape: HANDSHAPES.pinch }, rightEnd: { wrist: [-0.12, 1.20, 0.44], palm: [0, 0.3, 0] }, leftEnd: { wrist: [0.12, 1.20, 0.44], palm: [0, -0.3, 0] } }),
  School: buildSign({ right: { wrist: [-0.06, 1.18, 0.38], palm: [0, -Math.PI / 2, 0], shape: HANDSHAPES.flat }, left: { wrist: [0.06, 1.18, 0.38], palm: [0, Math.PI / 2, 0], shape: HANDSHAPES.flat }, move: 'clap2' }),
  Book: buildSign({ right: { wrist: [-0.04, 1.18, 0.38], palm: [0, -Math.PI / 2, 0], shape: HANDSHAPES.flat }, left: { wrist: [0.04, 1.18, 0.38], palm: [0, Math.PI / 2, 0], shape: HANDSHAPES.flat }, rightEnd: { wrist: [-0.11, 1.18, 0.40], palm: [-Math.PI / 2, 0, -0.25] }, leftEnd: { wrist: [0.11, 1.18, 0.40], palm: [-Math.PI / 2, 0, 0.25] } }),
  Stop: buildSign({ right: { wrist: [-0.08, 1.30, 0.38], palm: [0, -Math.PI / 2, 0], shape: HANDSHAPES.flat }, left: { wrist: [0.04, 1.12, 0.38], palm: [-Math.PI / 2, 0, 0], shape: HANDSHAPES.flat }, rightEnd: { wrist: [0.02, 1.16, 0.39] } }),
  Wait: buildSign({ right: { wrist: [-0.20, 1.20, 0.40], palm: [0, 0, 0], shape: HANDSHAPES.flat }, left: { wrist: [0.20, 1.20, 0.40], palm: [0, 0, 0], shape: HANDSHAPES.flat } }),
  Where: buildSign({ right: { wrist: [-0.16, 1.20, 0.38], palm: [-Math.PI / 2, 0, 0], shape: HANDSHAPES.spread }, left: { wrist: [0.16, 1.20, 0.38], palm: [-Math.PI / 2, 0, 0], shape: HANDSHAPES.spread }, rightEnd: { wrist: [-0.26, 1.22, 0.40] }, leftEnd: { wrist: [0.26, 1.22, 0.40] } }),
  Is: buildSign({ right: { wrist: [-0.16, 1.22, 0.38], palm: [0, 0, 0], shape: HANDSHAPES.flat }, move: 'nod' }),
  Hospital: {
    status: 'prototype',
    duration: 1.25,
    keyframes: [
      { t: 0, phase: 'prep', right: hand([0.16, 1.33, 0.31], HANDSHAPES.twoFlat, [0.15, Math.PI * 0.45, 0]), left: NEUTRAL.left },
      { t: 0.35, phase: 'stroke', right: hand([0.16, 1.21, 0.31], HANDSHAPES.twoFlat, [0.15, Math.PI * 0.45, 0]), left: NEUTRAL.left },
      { t: 0.55, phase: 'stroke', right: hand([0.11, 1.27, 0.31], HANDSHAPES.twoFlat, [0.15, Math.PI * 0.45, 0]), left: NEUTRAL.left },
      { t: 0.95, phase: 'stroke', right: hand([0.21, 1.27, 0.31], HANDSHAPES.twoFlat, [0.15, Math.PI * 0.45, 0]), left: NEUTRAL.left },
      { t: 1.25, phase: 'hold', right: hand([0.21, 1.27, 0.31], HANDSHAPES.twoFlat, [0.15, Math.PI * 0.45, 0]), left: NEUTRAL.left },
    ],
  },
  Need: buildSign({ right: { wrist: [-0.14, 1.18, 0.38], palm: [-Math.PI / 2, 0, 0], shape: HANDSHAPES.claw }, left: { wrist: [0.14, 1.18, 0.38], palm: [-Math.PI / 2, 0, 0], shape: HANDSHAPES.claw }, rightEnd: { wrist: [-0.14, 1.10, 0.42] }, leftEnd: { wrist: [0.14, 1.10, 0.42] } }),
  Want: buildSign({ right: { wrist: [-0.16, 1.18, 0.45], palm: [-Math.PI / 2, 0, 0], shape: HANDSHAPES.claw }, left: { wrist: [0.16, 1.18, 0.45], palm: [-Math.PI / 2, 0, 0], shape: HANDSHAPES.claw }, rightEnd: { wrist: [-0.14, 1.16, 0.33] }, leftEnd: { wrist: [0.14, 1.16, 0.33] } }),
  'Please help': buildSign({ right: { wrist: [-0.04, 1.16, 0.38], palm: [0, -Math.PI / 2, 0], shape: HANDSHAPES.thumbsUp }, left: { wrist: [0.04, 1.08, 0.38], palm: [-Math.PI / 2, 0, 0], shape: HANDSHAPES.flat }, move: 'lift' }),
  Name: buildSign({ right: { wrist: [-0.04, 1.24, 0.38], palm: [-Math.PI / 2, 0, 0], shape: HANDSHAPES.twoFlat }, left: { wrist: [0.06, 1.18, 0.38], palm: [-Math.PI / 2, 0, 0], shape: HANDSHAPES.twoFlat }, move: 'tap2' }),
  What: buildSign({ right: { wrist: [-0.20, 1.26, 0.40], palm: [0, 0, 0], shape: HANDSHAPES.indexPoint }, move: 'wag' }),
  Doctor: buildSign({ right: { wrist: [-0.02, 1.18, 0.38], palm: [0.3, 0, 0], shape: HANDSHAPES.twoFlat }, left: { wrist: [0.08, 1.12, 0.38], palm: [-Math.PI / 2, 0, 0], shape: HANDSHAPES.flat }, rightEnd: { wrist: [0.05, 1.14, 0.38] }, move: 'tap2' }),
  Friend: buildSign({ right: { wrist: [-0.05, 1.20, 0.38], palm: [0, -Math.PI / 2, 0], shape: HANDSHAPES.claw }, left: { wrist: [0.05, 1.18, 0.38], palm: [0, Math.PI / 2, 0], shape: HANDSHAPES.claw }, move: 'lift' }),
  Come: buildSign({ right: { wrist: [-0.18, 1.22, 0.46], palm: [-Math.PI / 2, 0, 0], shape: HANDSHAPES.flat }, rightEnd: { wrist: [-0.14, 1.22, 0.34], shape: HANDSHAPES.claw } }),
  Go: buildSign({ right: { wrist: [-0.16, 1.22, 0.36], palm: [-0.2, 0, 0], shape: HANDSHAPES.indexPoint }, rightEnd: { wrist: [-0.18, 1.24, 0.49] } }),
  Morning: buildSign({ right: { wrist: [-0.08, 1.10, 0.36], palm: [0, Math.PI, 0], shape: HANDSHAPES.flat }, left: { wrist: [0.08, 1.08, 0.36], palm: [Math.PI / 2, 0, 0], shape: HANDSHAPES.flat }, rightEnd: { wrist: [-0.08, 1.32, 0.38], palm: [0, 0, 0] } }),
  Night: buildSign({ right: { wrist: [-0.08, 1.30, 0.38], palm: [Math.PI / 2, 0, 0], shape: HANDSHAPES.claw }, left: { wrist: [0.08, 1.14, 0.38], palm: [Math.PI / 2, 0, 0], shape: HANDSHAPES.flat }, rightEnd: { wrist: [0.04, 1.16, 0.38] } }),
  Today: buildSign({ right: { wrist: [-0.16, 1.20, 0.38], palm: [-Math.PI / 2, 0, 0], shape: HANDSHAPES.flat }, left: { wrist: [0.16, 1.20, 0.38], palm: [-Math.PI / 2, 0, 0], shape: HANDSHAPES.flat }, rightEnd: { wrist: [-0.16, 1.12, 0.40] }, leftEnd: { wrist: [0.16, 1.12, 0.40] } }),
  Understand: buildSign({ right: { wrist: [-0.13, 1.44, 0.33], palm: [0, Math.PI * 0.8, 0], shape: HANDSHAPES.indexPoint }, rightEnd: { wrist: [-0.15, 1.49, 0.36] } }),
  Medicine: buildSign({ right: { wrist: [-0.02, 1.18, 0.38], palm: [0.2, 0, 0], shape: HANDSHAPES.indexPoint }, left: { wrist: [0.06, 1.12, 0.38], palm: [-Math.PI / 2, 0, 0], shape: HANDSHAPES.flat }, rightEnd: { wrist: [0.04, 1.14, 0.38] }, move: 'tap2' }),
  Milk: buildSign({ right: { wrist: [-0.12, 1.20, 0.38], palm: [0, -Math.PI / 2, 0], shape: HANDSHAPES.C }, left: { wrist: [0.12, 1.16, 0.38], palm: [0, Math.PI / 2, 0], shape: HANDSHAPES.C }, rightEnd: { wrist: [-0.12, 1.14, 0.38], shape: HANDSHAPES.fist }, leftEnd: { wrist: [0.12, 1.10, 0.38], shape: HANDSHAPES.fist } }),
  Mother: buildSign({ right: { wrist: [-0.06, 1.36, 0.33], palm: [0, Math.PI * 0.85, 0], shape: HANDSHAPES.flat }, move: 'tap2' }),
  Father: buildSign({ right: { wrist: [-0.08, 1.48, 0.33], palm: [0, Math.PI * 0.85, 0], shape: HANDSHAPES.flat }, move: 'tap2' }),
  Bus: buildSign({ right: { wrist: [-0.16, 1.18, 0.40], palm: [0, -Math.PI / 2, 0], shape: HANDSHAPES.fist }, left: { wrist: [0.16, 1.18, 0.40], palm: [0, Math.PI / 2, 0], shape: HANDSHAPES.fist }, move: 'tilt' }),
  Train: buildSign({ right: { wrist: [-0.08, 1.18, 0.38], palm: [0, -Math.PI / 2, 0], shape: HANDSHAPES.twoFlat }, left: { wrist: [0.08, 1.16, 0.38], palm: [0, Math.PI / 2, 0], shape: HANDSHAPES.twoFlat }, move: 'circle' }),
  Toilet: buildSign({ right: { wrist: [-0.18, 1.26, 0.38], palm: [0, 0, 0], shape: HANDSHAPES.thumbsUp }, move: 'wag' }),
  Bathroom: buildSign({ right: { wrist: [-0.18, 1.26, 0.38], palm: [0, 0, 0], shape: HANDSHAPES.thumbsUp }, move: 'wag' }),
  Tomorrow: buildSign({ right: { wrist: [-0.08, 1.36, 0.34], palm: [0, -Math.PI / 2, 0], shape: HANDSHAPES.thumbsUp }, rightEnd: { wrist: [-0.12, 1.32, 0.46], palm: [-0.3, -Math.PI / 2, 0] } }),
  Yesterday: buildSign({ right: { wrist: [-0.10, 1.36, 0.34], palm: [0, Math.PI * 0.85, 0], shape: HANDSHAPES.thumbsUp }, rightEnd: { wrist: [-0.16, 1.40, 0.30] } }),
  Now: buildSign({ right: { wrist: [-0.16, 1.22, 0.38], palm: [-Math.PI / 2, 0, 0], shape: HANDSHAPES.Y }, left: { wrist: [0.16, 1.22, 0.38], palm: [-Math.PI / 2, 0, 0], shape: HANDSHAPES.Y }, rightEnd: { wrist: [-0.16, 1.12, 0.38] }, leftEnd: { wrist: [0.16, 1.12, 0.38] } }),
  Later: buildSign({ right: { wrist: [-0.16, 1.24, 0.36], palm: [0, -Math.PI / 2, 0], shape: HANDSHAPES.L }, rightEnd: { wrist: [-0.18, 1.20, 0.46], palm: [-0.45, -Math.PI / 2, 0] } }),
  Safe: buildSign({ right: { wrist: [0.04, 1.20, 0.34], palm: [0, Math.PI, 0.25], shape: HANDSHAPES.fist }, left: { wrist: [-0.04, 1.20, 0.35], palm: [0, Math.PI, -0.25], shape: HANDSHAPES.fist }, rightEnd: { wrist: [-0.20, 1.18, 0.38], palm: [0, 0, 0] }, leftEnd: { wrist: [0.20, 1.18, 0.38], palm: [0, 0, 0] } }),
  Danger: buildSign({ right: { wrist: [-0.22, 1.30, 0.40], palm: [0, 0, 0], shape: HANDSHAPES.spread }, left: { wrist: [0.22, 1.30, 0.40], palm: [0, 0, 0], shape: HANDSHAPES.spread }, move: 'wag' }),
  Emergency: buildSign({ right: { wrist: [-0.20, 1.32, 0.40], palm: [0, 0, 0], shape: HANDSHAPES.spread }, left: { wrist: [0.20, 1.32, 0.40], palm: [0, 0, 0], shape: HANDSHAPES.spread }, move: 'wag' }),
  Call: buildSign({ right: { wrist: [-0.14, 1.38, 0.34], palm: [0.15, -Math.PI * 0.65, 0], shape: HANDSHAPES.Y } }),
  Phone: buildSign({ right: { wrist: [-0.14, 1.38, 0.34], palm: [0.15, -Math.PI * 0.65, 0], shape: HANDSHAPES.Y } }),
  Again: buildSign({ right: { wrist: [-0.10, 1.22, 0.38], palm: [0, Math.PI, 0], shape: HANDSHAPES.claw }, left: { wrist: [0.08, 1.12, 0.38], palm: [-Math.PI / 2, 0, 0], shape: HANDSHAPES.flat }, rightEnd: { wrist: [0.04, 1.15, 0.38], palm: [-Math.PI / 2, 0, 0] } }),
  Finished: buildSign({ right: { wrist: [-0.14, 1.20, 0.38], palm: [0, Math.PI, 0], shape: HANDSHAPES.spread }, left: { wrist: [0.14, 1.20, 0.38], palm: [0, Math.PI, 0], shape: HANDSHAPES.spread }, rightEnd: { wrist: [-0.26, 1.18, 0.40], palm: [0, 0, 0] }, leftEnd: { wrist: [0.26, 1.18, 0.40], palm: [0, 0, 0] } }),
  Learn: buildSign({ right: { wrist: [-0.04, 1.16, 0.38], palm: [-Math.PI / 2, 0, 0], shape: HANDSHAPES.spread }, left: { wrist: [0.06, 1.12, 0.38], palm: [-Math.PI / 2, 0, 0], shape: HANDSHAPES.flat }, rightEnd: { wrist: [-0.08, 1.46, 0.33], shape: HANDSHAPES.pinch } }),
  Work: buildSign({ right: { wrist: [-0.04, 1.18, 0.38], palm: [Math.PI / 2, 0, 0], shape: HANDSHAPES.fist }, left: { wrist: [0.06, 1.12, 0.38], palm: [Math.PI / 2, 0, 0], shape: HANDSHAPES.fist }, move: 'tap2' }),
  Play: buildSign({ right: { wrist: [-0.18, 1.20, 0.40], palm: [0, 0, 0], shape: HANDSHAPES.Y }, left: { wrist: [0.18, 1.20, 0.40], palm: [0, 0, 0], shape: HANDSHAPES.Y }, move: 'wag' }),
  Open: buildSign({ right: { wrist: [-0.04, 1.20, 0.38], palm: [0, 0, 0], shape: HANDSHAPES.flat }, left: { wrist: [0.04, 1.20, 0.38], palm: [0, 0, 0], shape: HANDSHAPES.flat }, rightEnd: { wrist: [-0.22, 1.20, 0.38], palm: [0, -0.5, 0] }, leftEnd: { wrist: [0.22, 1.20, 0.38], palm: [0, 0.5, 0] } }),
  Close: buildSign({ right: { wrist: [-0.22, 1.20, 0.38], palm: [0, -0.5, 0], shape: HANDSHAPES.flat }, left: { wrist: [0.22, 1.20, 0.38], palm: [0, 0.5, 0], shape: HANDSHAPES.flat }, rightEnd: { wrist: [-0.04, 1.20, 0.38], palm: [0, 0, 0] }, leftEnd: { wrist: [0.04, 1.20, 0.38], palm: [0, 0, 0] } }),
  Sit: buildSign({ right: { wrist: [-0.04, 1.20, 0.38], palm: [Math.PI / 2, 0, 0], shape: HANDSHAPES.twoFlat }, left: { wrist: [0.06, 1.14, 0.38], palm: [Math.PI / 2, 0, 0], shape: HANDSHAPES.twoFlat }, rightEnd: { wrist: [0.04, 1.16, 0.38] } }),
  Stand: buildSign({ right: { wrist: [-0.04, 1.22, 0.38], palm: [Math.PI, 0, 0], shape: HANDSHAPES.V }, left: { wrist: [0.06, 1.12, 0.38], palm: [-Math.PI / 2, 0, 0], shape: HANDSHAPES.flat }, rightEnd: { wrist: [0.04, 1.16, 0.38] } }),
  Teacher: buildSign({ right: { wrist: [-0.14, 1.44, 0.35], palm: [0, -Math.PI / 2, 0], shape: HANDSHAPES.pinch }, left: { wrist: [0.14, 1.44, 0.35], palm: [0, Math.PI / 2, 0], shape: HANDSHAPES.pinch }, rightEnd: { wrist: [-0.18, 1.40, 0.45] }, leftEnd: { wrist: [0.18, 1.40, 0.45] } }),
  Student: buildSign({ right: { wrist: [-0.04, 1.14, 0.38], palm: [-Math.PI / 2, 0, 0], shape: HANDSHAPES.spread }, left: { wrist: [0.06, 1.10, 0.38], palm: [-Math.PI / 2, 0, 0], shape: HANDSHAPES.flat }, rightEnd: { wrist: [-0.08, 1.46, 0.33], shape: HANDSHAPES.pinch } }),
  Money: buildSign({ right: { wrist: [-0.14, 1.18, 0.38], palm: [-Math.PI / 2, 0, 0], shape: HANDSHAPES.pinch }, move: 'tap2' }),
  Police: buildSign({ right: { wrist: [-0.12, 1.49, 0.33], palm: [0, 0.3, -0.2], shape: HANDSHAPES.flat }, move: 'tap2' }),
  Ambulance: buildSign({ right: { wrist: [-0.18, 1.26, 0.40], palm: [0, 0, 0], shape: HANDSHAPES.spread }, left: { wrist: [0.18, 1.26, 0.40], palm: [0, 0, 0], shape: HANDSHAPES.spread }, move: 'tilt' }),
  Pain: buildSign({ right: { wrist: [-0.08, 1.20, 0.38], palm: [0, -Math.PI / 2, 0], shape: HANDSHAPES.indexPoint }, left: { wrist: [0.08, 1.20, 0.38], palm: [0, Math.PI / 2, 0], shape: HANDSHAPES.indexPoint }, move: 'tilt' }),
  How: buildSign({ right: { wrist: [-0.10, 1.18, 0.38], palm: [Math.PI / 2, 0, 0], shape: HANDSHAPES.claw }, left: { wrist: [0.10, 1.18, 0.38], palm: [Math.PI / 2, 0, 0], shape: HANDSHAPES.claw }, rightEnd: { wrist: [-0.14, 1.20, 0.42], palm: [-Math.PI / 2, 0, 0], shape: HANDSHAPES.flat }, leftEnd: { wrist: [0.14, 1.20, 0.42], palm: [-Math.PI / 2, 0, 0], shape: HANDSHAPES.flat } }),
  Are: buildSign({ right: { wrist: [-0.16, 1.22, 0.38], palm: [0, 0, 0], shape: HANDSHAPES.flat }, move: 'nod' }),
  Am: buildSign({ right: { wrist: [-0.04, 1.22, 0.32], palm: [0, Math.PI, 0], shape: HANDSHAPES.indexPoint } }),
  This: buildSign({ right: { wrist: [-0.14, 1.16, 0.40], palm: [Math.PI / 3, 0, 0], shape: HANDSHAPES.indexPoint }, move: 'nod' }),
  That: buildSign({ right: { wrist: [-0.18, 1.24, 0.46], palm: [-0.2, 0, 0], shape: HANDSHAPES.indexPoint } }),
  Time: buildSign({ right: { wrist: [-0.02, 1.22, 0.38], palm: [0.4, 0, 0], shape: HANDSHAPES.indexPoint }, left: { wrist: [0.06, 1.12, 0.38], palm: [Math.PI / 2, 0, 0], shape: HANDSHAPES.flat }, rightEnd: { wrist: [0.04, 1.15, 0.38] }, move: 'tap2' }),
  Day: buildSign({ right: { wrist: [-0.18, 1.26, 0.38], palm: [0, 0, 0], shape: HANDSHAPES.indexPoint }, rightEnd: { wrist: [-0.04, 1.14, 0.38] } }),
  Hungry: buildSign({ right: { wrist: [-0.03, 1.22, 0.31], palm: [0, Math.PI, 0], shape: HANDSHAPES.C }, rightEnd: { wrist: [-0.03, 1.05, 0.31] } }),
  Thirsty: buildSign({ right: { wrist: [-0.02, 1.34, 0.33], palm: [0, Math.PI, 0], shape: HANDSHAPES.indexPoint }, rightEnd: { wrist: [-0.02, 1.18, 0.31] } }),
  Tired: buildSign({ right: { wrist: [-0.10, 1.24, 0.31], palm: [0, Math.PI, 0], shape: HANDSHAPES.claw }, left: { wrist: [0.10, 1.24, 0.31], palm: [0, Math.PI, 0], shape: HANDSHAPES.claw }, rightEnd: { wrist: [-0.12, 1.10, 0.32], palm: [-Math.PI / 3, Math.PI, 0] }, leftEnd: { wrist: [0.12, 1.10, 0.32], palm: [-Math.PI / 3, Math.PI, 0] } }),
  Sick: buildSign({ right: { wrist: [-0.04, 1.48, 0.33], palm: [0, Math.PI, 0], shape: HANDSHAPES.claw }, left: { wrist: [0.04, 1.14, 0.31], palm: [0, Math.PI, 0], shape: HANDSHAPES.claw } }),
  Fine: buildSign({ right: { wrist: [-0.06, 1.22, 0.33], palm: [0, -Math.PI / 2, 0], shape: HANDSHAPES.spread }, rightEnd: { wrist: [-0.06, 1.22, 0.42] } }),
  OK: buildSign({ right: { wrist: [-0.18, 1.26, 0.39], palm: [0, 0, 0], shape: HANDSHAPES.pinch }, move: 'nod' }),
  Okay: buildSign({ right: { wrist: [-0.18, 1.26, 0.39], palm: [0, 0, 0], shape: HANDSHAPES.pinch }, move: 'nod' }),
  See: buildSign({ right: { wrist: [-0.06, 1.42, 0.34], palm: [0, Math.PI, 0], shape: HANDSHAPES.V }, rightEnd: { wrist: [-0.08, 1.40, 0.46] } }),
  Look: buildSign({ right: { wrist: [-0.06, 1.42, 0.34], palm: [0, Math.PI, 0], shape: HANDSHAPES.V }, rightEnd: { wrist: [-0.12, 1.38, 0.46], palm: [0, 0.4, 0] } }),
  Hear: buildSign({ right: { wrist: [-0.14, 1.42, 0.33], palm: [0, Math.PI * 0.7, 0], shape: HANDSHAPES.indexPoint }, move: 'tap2' }),
  Speak: buildSign({ right: { wrist: [-0.04, 1.36, 0.34], palm: [0, Math.PI * 0.85, 0], shape: HANDSHAPES.flat }, rightEnd: { wrist: [-0.06, 1.34, 0.44] } }),
  Talk: buildSign({ right: { wrist: [-0.08, 1.34, 0.36], palm: [0, -Math.PI / 2, 0], shape: HANDSHAPES.indexPoint }, left: { wrist: [0.08, 1.34, 0.36], palm: [0, Math.PI / 2, 0], shape: HANDSHAPES.indexPoint }, move: 'circle' }),
  Know: buildSign({ right: { wrist: [-0.10, 1.48, 0.33], palm: [0, Math.PI * 0.85, 0], shape: HANDSHAPES.flat }, move: 'tap2' }),
  Think: buildSign({ right: { wrist: [-0.10, 1.48, 0.33], palm: [0, Math.PI * 0.85, 0], shape: HANDSHAPES.indexPoint }, move: 'tap2' }),
  Feel: buildSign({ right: { wrist: [-0.02, 1.22, 0.30], palm: [0, Math.PI, 0], shape: HANDSHAPES.spread }, rightEnd: { wrist: [-0.02, 1.30, 0.31] } }),
  Like: buildSign({ right: { wrist: [-0.04, 1.22, 0.31], palm: [0, Math.PI, 0], shape: HANDSHAPES.spread }, rightEnd: { wrist: [-0.06, 1.22, 0.42], shape: HANDSHAPES.pinch } }),
  Who: buildSign({ right: { wrist: [-0.06, 1.36, 0.35], palm: [0, Math.PI * 0.8, 0], shape: HANDSHAPES.indexPoint }, move: 'circle' }),
  Why: buildSign({ right: { wrist: [-0.08, 1.48, 0.33], palm: [0, Math.PI * 0.85, 0], shape: HANDSHAPES.spread }, rightEnd: { wrist: [-0.14, 1.42, 0.42], shape: HANDSHAPES.Y } }),
  Much: buildSign({ right: { wrist: [-0.12, 1.20, 0.38], palm: [0, -Math.PI / 2, 0], shape: HANDSHAPES.claw }, left: { wrist: [0.12, 1.20, 0.38], palm: [0, Math.PI / 2, 0], shape: HANDSHAPES.claw }, rightEnd: { wrist: [-0.28, 1.20, 0.38] }, leftEnd: { wrist: [0.28, 1.20, 0.38] } }),
  Very: buildSign({ right: { wrist: [-0.12, 1.22, 0.38], palm: [0, -Math.PI / 2, 0], shape: HANDSHAPES.V }, left: { wrist: [0.12, 1.22, 0.38], palm: [0, Math.PI / 2, 0], shape: HANDSHAPES.V }, rightEnd: { wrist: [-0.24, 1.24, 0.40] }, leftEnd: { wrist: [0.24, 1.24, 0.40] } }),
};

const MERGED_ANIMATIONS = {
  ...RAW_ANIMATIONS,
  ...(AMRITA_MOTIONS as unknown as Record<string, SignAnimation>),
  ...COORDINATED_SIGNS,
};

// Both Case-Preserved and Lowercase keys mapped for 100% reliable matching.
export const SIGN_ANIMATIONS: Record<string, SignAnimation> = {
  ...MERGED_ANIMATIONS,
  ...Object.fromEntries(Object.entries(MERGED_ANIMATIONS).map(([k, v]) => [k.toLowerCase(), v])),
  Water: WATER_DOUBLE_TAP,
  water: WATER_DOUBLE_TAP,
};

export const LEGACY_WORDS = Object.keys(LEGACY_POSES);

export const WORD_ANIMATION_SYNONYMS: Record<string, string> = {
  "i": "I / Me", "me": "I / Me", "im": "I / Me",
  "helping": "Help", "helps": "Help", "helped": "Help",
  "drinking": "Drink", "drinks": "Drink", "drank": "Drink",
  "eating": "Eat", "eats": "Eat", "ate": "Eat",
  "needing": "Need", "needs": "Need", "needed": "Need",
  "wanting": "Want", "wants": "Want", "wanted": "Want",
  "speaking": "Speak", "speaks": "Speak", "spoke": "Speak",
  "talking": "Talk", "talks": "Talk", "talked": "Talk",
  "knowing": "Know", "knows": "Know", "knew": "Know",
  "thinking": "Think", "thinks": "Think", "thought": "Think",
  "feeling": "Feel", "feels": "Feel", "felt": "Feel",
  "liking": "Like", "likes": "Like", "liked": "Like",
  "going": "Go", "goes": "Go", "went": "Go",
  "coming": "Come", "comes": "Come", "came": "Come",
  "stopping": "Stop", "stops": "Stop", "stopped": "Stop",
  "waiting": "Wait", "waits": "Wait", "waited": "Wait",
  "loving": "Love", "loves": "Love", "loved": "Love",
  "seeing": "See", "sees": "See", "saw": "See", "watching": "See", "watch": "See",
  "looking": "Look", "looks": "Look", "looked": "Look",
  "hearing": "Hear", "hears": "Hear", "heard": "Hear", "listening": "Hear", "listen": "Hear",
  "working": "Work", "works": "Work", "worked": "Work",
  "playing": "Play", "plays": "Play", "played": "Play",
  "learning": "Learn", "learns": "Learn", "learned": "Learn",
  "calling": "Call", "calls": "Call", "called": "Call",
  "medicines": "Medicine", "medicine": "Medicine",
  "hospitals": "Hospital", "clinic": "Hospital",
  "doctors": "Doctor",
  "teachers": "Teacher",
  "students": "Student",
  "books": "Book",
  "friends": "Friend",
  "families": "Family",
  "houses": "House", "homes": "Home",
  // Hindi transliterations to core ISL concepts
  "namaste": "Hello", "pranam": "Hello",
  "dhanyawad": "Thank you", "shukriya": "Thank you",
  "madad": "Help", "sahayata": "Help",
  "paani": "Water", "pani": "Water", "jal": "Water",
  "khana": "Food", "bhojan": "Food",
  "aspatal": "Hospital", "dawa": "Medicine",
  "ghar": "Home", "makaan": "House",
  "haan": "Yes", "ji": "Yes",
  "nahin": "No", "nahi": "No", "mat": "No",
  "aap": "You", "tum": "You", "tu": "You",
  "main": "I / Me", "hum": "I / Me",
  "parivaar": "Family", "dost": "Friend", "mitra": "Friend",
  "vidyalaya": "School",
  "kitab": "Book", "pustak": "Book",
  "aaj": "Today", "kal": "Tomorrow",
  "subah": "Morning", "raat": "Night",
  "theek": "OK", "achha": "Good", "bura": "Bad",
  "kripya": "Please", "maaf": "Sorry",
};

/** Validate animation timing and numeric pose data before it reaches the frame loop. */
export function isValidAnimationData(animation: SignAnimation | undefined): animation is SignAnimation {
  if (!animation || !Number.isFinite(animation.duration) || animation.duration <= 0 || animation.keyframes.length < 2) return false;
  if (animation.keyframes[0]?.t !== 0 || animation.keyframes.at(-1)?.t !== animation.duration) return false;
  let previous = -Infinity;
  for (const frame of animation.keyframes) {
    if (!Number.isFinite(frame.t) || frame.t <= previous || frame.t < 0 || frame.t > animation.duration) return false;
    previous = frame.t;
    const values = [
      ...frame.right.wrist, ...frame.left.wrist, ...frame.right.palm, ...frame.left.palm,
      frame.right.handshape.thumb.opposition, frame.right.handshape.thumb.flexion,
      frame.left.handshape.thumb.opposition, frame.left.handshape.thumb.flexion,
      ...frame.right.handshape.fingers.flatMap((finger) => [finger.mcp, finger.pip, finger.dip, finger.spread]),
      ...frame.left.handshape.fingers.flatMap((finger) => [finger.mcp, finger.pip, finger.dip, finger.spread]),
    ];
    if (!values.every(Number.isFinite)) return false;
  }
  return previous <= animation.duration;
}

/** Reviewed motions additionally require a real reference/provenance record. */
export function isReviewedAnimation(animation: SignAnimation | undefined): animation is SignAnimation {
  if (!animation || animation.status !== "reviewed" || !animation.source?.trim()) return false;
  const source = animation.source.trim();
  if (!/^[A-Za-z0-9_-]{11}$/.test(source)) {
    try { const url = new URL(source); if (url.protocol !== 'https:' || !url.hostname || url.hostname.endsWith('.invalid')) return false; }
    catch { return false; }
  }
  return isValidAnimationData(animation);
}

export function getSignAnimation(word: string | null | undefined): SignAnimation | undefined {
  if (!word) return undefined;
  const clean = word.trim().toLowerCase();
  if (SIGN_ANIMATIONS[clean]) return SIGN_ANIMATIONS[clean];
  if (SIGN_ANIMATIONS[word]) return SIGN_ANIMATIONS[word];
  const cap = clean.charAt(0).toUpperCase() + clean.slice(1);
  if (SIGN_ANIMATIONS[cap]) return SIGN_ANIMATIONS[cap];
  const syn = WORD_ANIMATION_SYNONYMS[clean];
  if (syn) {
    if (SIGN_ANIMATIONS[syn]) return SIGN_ANIMATIONS[syn];
    if (SIGN_ANIMATIONS[syn.toLowerCase()]) return SIGN_ANIMATIONS[syn.toLowerCase()];
  }
  return undefined;
}

// Unreviewed prototype handshapes. They remain useful for development, but are not played as ISL fingerspelling.
const LETTER_HANDSHAPES: Record<string, Handshape> = {
  A: HANDSHAPES.fist,
  B: HANDSHAPES.flat,
  C: HANDSHAPES.C,
  D: HANDSHAPES.indexPoint,
  E: HANDSHAPES.claw,
  F: HANDSHAPES.pinch,
  G: HANDSHAPES.indexPoint,
  H: HANDSHAPES.twoFlat,
  I: HANDSHAPES.fist,
  J: HANDSHAPES.indexPoint,
  K: HANDSHAPES.V,
  L: HANDSHAPES.L,
  M: HANDSHAPES.claw,
  N: HANDSHAPES.twoFlat,
  O: HANDSHAPES.O,
  P: HANDSHAPES.indexPoint,
  Q: HANDSHAPES.pinch,
  R: HANDSHAPES.twoFlat,
  S: HANDSHAPES.fist,
  T: HANDSHAPES.thumbsUp,
  U: HANDSHAPES.twoFlat,
  V: HANDSHAPES.V,
  W: HANDSHAPES.spread,
  X: HANDSHAPES.claw,
  Y: HANDSHAPES.Y,
  Z: HANDSHAPES.indexPoint,
};

export function letterAnimation(letter: string): SignAnimation {
  const upper = (letter || '').toUpperCase().trim();
  const shape = LETTER_HANDSHAPES[upper] ?? HANDSHAPES.indexPoint;

  // Active two-handed chest-level signing: Right hand presents letter, Left hand acts as base
  const rightPrep = hand([-0.22, 1.25, 0.36], shape, [0, -0.15, 0.1]);
  const rightStroke = hand([-0.24, 1.28, 0.40], shape, [0, -0.1, 0.15]);
  const leftBase = hand([0.18, 1.12, 0.34], HANDSHAPES.flat, [0.1, 0.18, -0.1]);

  return {
    status: 'prototype',
    source: '0emXzSDO61U',
    duration: 0.65,
    keyframes: [
      { right: rightPrep, left: leftBase, t: 0, phase: 'prep' },
      { right: rightStroke, left: leftBase, t: 0.35, phase: 'stroke' },
      { right: rightStroke, left: leftBase, t: 0.65, phase: 'hold' },
    ],
  };
}
