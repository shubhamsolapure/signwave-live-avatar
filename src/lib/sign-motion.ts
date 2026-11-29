/** Allocation-free signing math. Units are metres in normalized body space. */
export type Vec3 = [number, number, number];
export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export function minimumJerk(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * x * (10 + x * (-15 + 6 * x));
}
export function blendVector(a: Vec3, b: Vec3, t: number, out: Vec3): void {
  const k = minimumJerk(t);
  for (let i = 0; i < 3; i++) out[i] = a[i] + (b[i] - a[i]) * k;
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
  const dx = target[0] - shoulder[0], dy = target[1] - shoulder[1], dz = target[2] - shoulder[2];
  const raw = Math.hypot(dx, dy, dz);
  const d = clamp(raw, Math.abs(upper - lower) + 0.0001, upper + lower - 0.0001);
  const ux = raw > 1e-8 ? dx / raw : 0, uy = raw > 1e-8 ? dy / raw : -1, uz = raw > 1e-8 ? dz / raw : 0;
  let px = pole[0] - shoulder[0], py = pole[1] - shoulder[1], pz = pole[2] - shoulder[2];
  const dot = px * ux + py * uy + pz * uz;
  px -= dot * ux; py -= dot * uy; pz -= dot * uz;
  let norm = Math.hypot(px, py, pz);
  if (norm < 1e-8) {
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
