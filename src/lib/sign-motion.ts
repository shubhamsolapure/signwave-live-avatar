/** Allocation-free signing math. Units are metres in normalized body space. */
export type Vec3 = [number, number, number];
export type HeadTurnDirection = 'left' | 'right';
export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export function minimumJerk(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * x * (10 + x * (-15 + 6 * x));
}
/** A voluntary, non-linguistic head turn; startYaw keeps interrupted demos continuous. */
export function sampleHeadTurnDemo(direction: HeadTurnDirection, elapsed: number, startYaw = 0): number {
  if (!Number.isFinite(elapsed)) return 0;
  const origin = Number.isFinite(startYaw) ? startYaw : 0;
  if (elapsed <= 0) return origin;
  if (elapsed >= 0.96) return 0;
  const target = direction === 'left' ? 0.32 : -0.32;
  if (elapsed < 0.22) return origin + (target - origin) * minimumJerk(elapsed / 0.22);
  if (elapsed <= 0.62) return target;
  return target * (1 - minimumJerk((elapsed - 0.62) / 0.34));
}
export function blendVector(a: Vec3, b: Vec3, t: number, out: Vec3): void {
  const k = minimumJerk(t);
  for (let i = 0; i < 3; i++) out[i] = a[i] + (b[i] - a[i]) * k;
}
/** XYZ Euler input/output, shortest quaternion arc internally; no temporary objects. */
export function blendOrientation(a: Vec3, b: Vec3, t: number, out: Vec3): void {
  if (a[0] === b[0] && a[1] === b[1] && a[2] === b[2]) {
    out[0] = a[0]; out[1] = a[1]; out[2] = a[2]; return;
  }
  const k = minimumJerk(t);
  if (k === 0 || k === 1) {
    const source = k === 0 ? a : b;
    out[0] = source[0]; out[1] = source[1]; out[2] = source[2]; return;
  }
  const ac1 = Math.cos(a[0] / 2), ac2 = Math.cos(a[1] / 2), ac3 = Math.cos(a[2] / 2);
  const as1 = Math.sin(a[0] / 2), as2 = Math.sin(a[1] / 2), as3 = Math.sin(a[2] / 2);
  const bc1 = Math.cos(b[0] / 2), bc2 = Math.cos(b[1] / 2), bc3 = Math.cos(b[2] / 2);
  const bs1 = Math.sin(b[0] / 2), bs2 = Math.sin(b[1] / 2), bs3 = Math.sin(b[2] / 2);
  const ax = as1 * ac2 * ac3 + ac1 * as2 * as3, ay = ac1 * as2 * ac3 - as1 * ac2 * as3;
  const az = ac1 * ac2 * as3 + as1 * as2 * ac3, aw = ac1 * ac2 * ac3 - as1 * as2 * as3;
  let bx = bs1 * bc2 * bc3 + bc1 * bs2 * bs3, by = bc1 * bs2 * bc3 - bs1 * bc2 * bs3;
  let bz = bc1 * bc2 * bs3 + bs1 * bs2 * bc3, bw = bc1 * bc2 * bc3 - bs1 * bs2 * bs3;
  let dot = ax * bx + ay * by + az * bz + aw * bw;
  if (dot < 0) { dot = -dot; bx = -bx; by = -by; bz = -bz; bw = -bw; }
  let s0 = 1 - k, s1 = k;
  if (dot < 0.9995) {
    const angle = Math.acos(clamp(dot, -1, 1)), sin = Math.sin(angle);
    s0 = Math.sin((1 - k) * angle) / sin; s1 = Math.sin(k * angle) / sin;
  }
  let x = s0 * ax + s1 * bx, y = s0 * ay + s1 * by, z = s0 * az + s1 * bz, w = s0 * aw + s1 * bw;
  const length = Math.hypot(x, y, z, w); x /= length; y /= length; z /= length; w /= length;
  const m13 = clamp(2 * (x * z + y * w), -1, 1);
  out[1] = Math.asin(m13);
  if (Math.abs(m13) < 0.9999999) {
    out[0] = Math.atan2(2 * (x * w - y * z), 1 - 2 * (x * x + y * y));
    out[2] = Math.atan2(2 * (z * w - x * y), 1 - 2 * (y * y + z * z));
  } else {
    out[0] = Math.atan2(2 * (x * w + y * z), 1 - 2 * (x * x + z * z)); out[2] = 0;
  }
}
/** Keep the complete palm/fingers in front of head and torso, not just the wrist. */
export function safeWrist(target: Vec3, out: Vec3): void {
  out[0] = clamp(target[0], -0.55, 0.55);
  out[1] = clamp(target[1], 0.86, 1.58);
  out[2] = clamp(target[2], target[1] > 1.34 ? 0.32 : 0.29, 0.5);
}
export type IKResult = { elbow: Vec3; wrist: Vec3; reachable: boolean };
export function createIKResult(): IKResult { return { elbow: [0, 0, 0], wrist: [0, 0, 0], reachable: true }; }
/** Analytic two-bone solution with an elbow pole and bounded reach. Writes into reusable output. */
export function solveTwoBoneIK(shoulder: Vec3, target: Vec3, pole: Vec3, upper: number, lower: number, out: IKResult): void {
  if (!Number.isFinite(upper) || !Number.isFinite(lower) || upper <= 0 || lower <= 0
    || !shoulder.every(Number.isFinite) || !target.every(Number.isFinite) || !pole.every(Number.isFinite)) {
    for (let i = 0; i < 3; i++) out.elbow[i] = out.wrist[i] = Number.isFinite(shoulder[i]) ? shoulder[i] : 0;
    out.reachable = false; return;
  }
  const dx = target[0] - shoulder[0], dy = target[1] - shoulder[1], dz = target[2] - shoulder[2];
  const raw = Math.hypot(dx, dy, dz);
  const epsilon = Math.min(0.0001, Math.min(upper, lower) * 0.01);
  const d = clamp(raw, Math.abs(upper - lower) + epsilon, upper + lower - epsilon);
  const ux = raw > 1e-8 ? dx / raw : 0, uy = raw > 1e-8 ? dy / raw : -1, uz = raw > 1e-8 ? dz / raw : 0;
  let px = pole[0] - shoulder[0], py = pole[1] - shoulder[1], pz = pole[2] - shoulder[2];
  const dot = px * ux + py * uy + pz * uz;
  px -= dot * ux; py -= dot * uy; pz -= dot * uz;
  let norm = Math.hypot(px, py, pz);
  if (norm < 1e-6) {
    // Reuse the previous bend plane through a pole singularity instead of flipping the elbow.
    px = out.elbow[0] - shoulder[0]; py = out.elbow[1] - shoulder[1]; pz = out.elbow[2] - shoulder[2];
    const priorDot = px * ux + py * uy + pz * uz;
    px -= priorDot * ux; py -= priorDot * uy; pz -= priorDot * uz;
    norm = Math.hypot(px, py, pz);
  }
  if (norm < 1e-6) {
    // Pick an axis not parallel to the target, then project it onto the bend plane.
    px = Math.abs(ux) < 0.8 ? 1 : 0; py = Math.abs(ux) < 0.8 ? 0 : 1; pz = 0;
    const fallbackDot = px * ux + py * uy;
    px -= fallbackDot * ux; py -= fallbackDot * uy; pz -= fallbackDot * uz;
    norm = Math.hypot(px, py, pz);
  }
  const along = (upper * upper - lower * lower + d * d) / (2 * d);
  const height = Math.sqrt(Math.max(0, upper * upper - along * along));
  out.elbow[0] = shoulder[0] + ux * along + px / norm * height;
  out.elbow[1] = shoulder[1] + uy * along + py / norm * height;
  out.elbow[2] = shoulder[2] + uz * along + pz / norm * height;
  out.wrist[0] = shoulder[0] + ux * d;
  out.wrist[1] = shoulder[1] + uy * d;
  out.wrist[2] = shoulder[2] + uz * d;
  out.reachable = Math.abs(raw - d) < 0.0002;
}
