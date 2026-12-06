import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Euler, Quaternion } from 'three';
import { blendOrientation, createIKResult, minimumJerk, solveTwoBoneIK, type Vec3 } from './sign-motion';
import { blendPose, createSigningPose, isReviewedAnimation, NEUTRAL, sampleKeyframes, SIGN_ANIMATIONS, type SignAnimation } from './sign-animations';
import { advancePlayer, buildPerformance, createPlayer, samplePerformance } from './sign-performance';
import { inspectSignerRig, isConnectedRigChain, type RigNode } from './sign-rig';

// Synthetic numeric fixtures exercise the engine only; they are never shipped as sign definitions.
const TEST_KEY = '__engine_fixture__';
function fixture(): SignAnimation {
  const start = createSigningPose(), end = createSigningPose();
  blendPose(NEUTRAL, NEUTRAL, 0, start); blendPose(NEUTRAL, NEUTRAL, 0, end);
  start.right.wrist = [-0.25, 1.1, 0.35]; end.right.wrist = [-0.35, 1.2, 0.4];
  start.right.palm = [0, 0, Math.PI - 0.1]; end.right.palm = [0, 0, -Math.PI + 0.1];
  return { status: 'reviewed', source: '0emXzSDO61U', duration: 1,
    keyframes: [{ ...start, t: 0, phase: 'prep' }, { ...end, t: 1, phase: 'hold' }] };
}
const quaternion = (v: Vec3) => new Quaternion().setFromEuler(new Euler(...v));

describe('orientation interpolation', () => {
  it('preserves exact bounded endpoints', () => {
    const a: Vec3 = [0.2, 0.4, 3.1], b: Vec3 = [-0.3, -0.8, -3.1], out: Vec3 = [0, 0, 0];
    blendOrientation(a, b, -1, out); expect(out).toEqual(a);
    blendOrientation(a, b, 2, out); expect(out).toEqual(b);
  });
  it('crosses the pi boundary on the short arc rather than rotating through zero', () => {
    const out: Vec3 = [0, 0, 0];
    blendOrientation([0, 0, Math.PI - 0.1], [0, 0, -Math.PI + 0.1], 0.5, out);
    expect(Math.abs(out[2])).toBeCloseTo(Math.PI);
  });
  it('matches quaternion slerp for multi-axis and near-gimbal orientations', () => {
    const pairs: [Vec3, Vec3][] = [[[1, 1.56, 3], [-1, 1.58, -3]], [[0.7, -0.4, 2.7], [-0.6, 0.8, -2.8]]];
    for (const [a, b] of pairs) for (const t of [0, 0.01, 0.3, 0.5, 0.99, 1]) {
      const out: Vec3 = [0, 0, 0]; blendOrientation(a, b, t, out);
      expect(out.every(Number.isFinite)).toBe(true);
      const expected = quaternion(a).slerp(quaternion(b), minimumJerk(t));
      expect(Math.abs(expected.dot(quaternion(out)))).toBeCloseTo(1, 6);
    }
  });
  it('supports output aliasing either input', () => {
    const a: Vec3 = [0.2, -0.3, 3.1], b: Vec3 = [0.5, 0.2, -3.1], expected: Vec3 = [0, 0, 0];
    blendOrientation(a, b, 0.4, expected);
    const aliased: Vec3 = [...b]; blendOrientation(a, aliased, 0.4, aliased);
    expect(aliased).toEqual(expected);
  });
  it('has zero endpoint velocity and acceleration for natural starts and stops', () => {
    const h = 0.0001;
    expect(minimumJerk(h) / h).toBeLessThan(0.00001);
    expect((1 - minimumJerk(1 - h)) / h).toBeLessThan(0.00001);
    expect((minimumJerk(2 * h) - 2 * minimumJerk(h)) / (h * h)).toBeLessThan(0.01);
  });
});

describe('review gate and continuous playback', () => {
  beforeEach(() => { SIGN_ANIMATIONS[TEST_KEY] = fixture(); });
  afterEach(() => { delete SIGN_ANIMATIONS[TEST_KEY]; });
  it('requires reviewed status as well as reference provenance', () => {
    const motion = fixture();
    expect(isReviewedAnimation(motion)).toBe(true);
    expect(isReviewedAnimation({ ...motion, status: 'prototype' })).toBe(false);
    for (const source of ['', 'review-fixture', 'http://example.org/motion', 'https://source.invalid/motion']) {
      expect(isReviewedAnimation({ ...motion, source })).toBe(false);
    }
  });
  it('rejects duplicate times and missing endpoint coverage', () => {
    const motion = fixture();
    expect(isReviewedAnimation({ ...motion, keyframes: motion.keyframes.map((f) => ({ ...f, t: 0 })) })).toBe(false);
    expect(isReviewedAnimation({ ...motion, duration: 2 })).toBe(false);
    expect(isReviewedAnimation({ ...motion, keyframes: motion.keyframes.map((f) => ({ ...f, t: f.t + 0.1 })) })).toBe(false);
  });
  it('never uses a word prototype, unknown-word shape, or unreviewed alphabet gesture, even with experimental opt-in', () => {
    const queue = buildPerformance([{ word: 'Hello' }, { word: 'zzqx' }, { word: null, letter: 'A' }, { word: null, textOnly: true, sourceWord: 'अपरिचित' }]);
    const out = createSigningPose();
    for (const item of queue.items) {
      expect(item.supported).toBe(false); expect(item.nonManual).toBe('none');
      for (const t of [0, item.prep, item.duration / 2, item.duration]) {
        samplePerformance(item, t, out); expect(out).toEqual(NEUTRAL);
      }
    }
  });
  it('plays prototype word motions with explicit experimental opt-in while keeping unreviewed letters neutral and supported=false', () => {
    const queue = buildPerformance([
      Object.assign({ word: 'Hello' }, { experimental: true }),
      Object.assign({ word: null, letter: 'A' }, { experimental: true }),
      Object.assign({ word: null, textOnly: true, sourceWord: 'unknown' }, { experimental: true }),
    ]);
    expect(queue.items).toHaveLength(3);
    expect(queue.items.every((item) => !item.supported)).toBe(true);
    const out = createSigningPose();
    const wordItem = queue.items[0];
    if (!wordItem) throw new Error('Missing word item');
    samplePerformance(wordItem, wordItem.prep + wordItem.animation.duration * 0.5, out);
    expect(out.right.wrist).not.toEqual(NEUTRAL.right.wrist);
    for (const item of queue.items.slice(1)) {
      samplePerformance(item, item.prep + item.animation.duration * 0.5, out);
      expect(out).toEqual(NEUTRAL);
    }
  });
  it('keeps “how are you” neutral until each 3D motion is reviewed and sourced', () => {
    const queue = buildPerformance([
      { word: 'How' },
      { word: 'Are' },
      { word: 'You', punctuation: '?' },
    ]);
    expect(queue.items.map((item) => item.supported)).toEqual([false, false, false]);
    const out = createSigningPose();
    for (const item of queue.items) {
      samplePerformance(item, item.prep + item.animation.duration * 0.5, out);
      expect(out).toEqual(NEUTRAL);
    }
  });
  it('keeps prototype motions neutral when experimental mode is not selected', () => {
    const queue = buildPerformance([{ word: 'Hello' }, { word: null, letter: 'A' }]);
    expect(queue.items.every((item) => !item.supported)).toBe(true);
  });
  it('plays only the reviewed fixture and does not infer head grammar', () => {
    const queue = buildPerformance([{ word: TEST_KEY, sourceWord: 'no', punctuation: '?' }]);
    expect(queue.items[0]?.supported).toBe(true);
    expect(queue.items[0]?.animation.source).toBe('0emXzSDO61U');
    expect(queue.items[0]?.nonManual).toBe('none');
  });
  it('samples exact keyframe endpoints and finite intermediate orientations', () => {
    const motion = fixture(), out = createSigningPose();
    sampleKeyframes(motion, 0, out); expect(out.right.wrist).toEqual([-0.25, 1.1, 0.35]);
    sampleKeyframes(motion, 1, out); expect(out.right.wrist).toEqual([-0.35, 1.2, 0.4]);
    sampleKeyframes(motion, 0.5, out); expect(Math.abs(out.right.palm[2])).toBeCloseTo(Math.PI);
  });
  it('joins prep, stroke, retract and queue boundaries continuously', () => {
    const queue = buildPerformance([{ word: TEST_KEY }, { word: TEST_KEY }]);
    const a = createSigningPose(), b = createSigningPose();
    const first = queue.items[0], next = queue.items[1];
    if (!first || !next) throw new Error('Missing queue fixture');
    for (const boundary of [first.prep, first.prep + first.animation.duration]) {
      samplePerformance(first, boundary - 1e-6, a); samplePerformance(first, boundary + 1e-6, b);
      expect(Math.hypot(...a.right.wrist.map((v, i) => v - b.right.wrist[i]))).toBeLessThan(1e-5);
      expect(Math.abs(quaternion(a.right.palm).dot(quaternion(b.right.palm)))).toBeCloseTo(1, 6);
    }
    samplePerformance(first, first.duration, a); samplePerformance(next, 0, b); expect(a).toEqual(b);
  });
  it('freezes time and pose exactly, including pause at the very start and on the last token', () => {
    const queue = buildPerformance([{ word: TEST_KEY }]), player = createPlayer(), out = createSigningPose();
    advancePlayer(queue, player, 0, 1, false, out, {}); expect(out).toEqual(NEUTRAL);
    advancePlayer(queue, player, 0.7, 1, true, out, {});
    const frozen = structuredClone(out), elapsed = player.elapsed;
    advancePlayer(queue, player, 20, 1, false, out, {});
    expect(out).toEqual(frozen); expect(player.elapsed).toBe(elapsed); expect(player.completed).toBe(false);
    advancePlayer(queue, player, 0.1, 1, true, out, {}); expect(player.time).toBeCloseTo(0.8);
  });
  it('seeks/replays from a copied pose and eases without a first-frame jump', () => {
    const queue = buildPerformance([{ word: TEST_KEY }, { word: TEST_KEY }]), out = createSigningPose();
    const original = createPlayer(); advancePlayer(queue, original, 0.7, 1, true, out, {});
    const previous = structuredClone(out), sought = createPlayer(1, out);
    advancePlayer(queue, sought, 0, 1, false, out, {}); expect(out).toEqual(previous);
    advancePlayer(queue, sought, 0.01, 1, true, out, {});
    expect(Math.abs(out.right.wrist[0] - previous.right.wrist[0])).toBeLessThan(0.001);
    expect(sought.transitionFrom).not.toBe(out);
    const replay = createPlayer(0, out); advancePlayer(queue, replay, 20, 1, true, out, {});
    expect(replay.completed).toBe(true); expect(out).toEqual(NEUTRAL);
  });
  it('emits each boundary once for completion and again only for a new replay', () => {
    const queue = buildPerformance([{ word: TEST_KEY }, { word: null, letter: 'Z' }]), out = createSigningPose();
    const events: string[] = [], callbacks = { onSignStart: (i: number) => events.push(`start${i}`), onSignComplete: (i: number) => events.push(`end${i}`), onSequenceComplete: () => events.push('done') };
    const player = createPlayer(); advancePlayer(queue, player, 20, 1, true, out, callbacks); advancePlayer(queue, player, 20, 1, true, out, callbacks);
    expect(events).toEqual(['start0', 'end0', 'start1', 'end1', 'done']);
    advancePlayer(queue, createPlayer(), 20, 1, true, out, callbacks); expect(events.filter((e) => e === 'done')).toHaveLength(2);
  });
  it('handles empty queues, invalid seeks, and invalid time/speed safely', () => {
    const out = createSigningPose(); advancePlayer(buildPerformance([]), createPlayer(), 1, 1, true, out, {}); expect(out).toEqual(NEUTRAL);
    const queue = buildPerformance([{ word: TEST_KEY }]), player = createPlayer(99);
    advancePlayer(queue, player, NaN, 1, true, out, {}); expect(player.index).toBe(0); expect(player.time).toBe(0);
    advancePlayer(queue, player, 1, Infinity, true, out, {}); expect(player.time).toBe(0);
    advancePlayer(queue, player, 1, 0, true, out, {}); expect(player.time).toBe(0);
    expect(createPlayer(-3).index).toBe(0); expect(createPlayer(NaN).index).toBe(0);
  });
  it('returns exactly to neutral at punctuation and at sequence completion', () => {
    const queue = buildPerformance([{ word: TEST_KEY, punctuation: ',' }, { word: TEST_KEY, punctuation: '?' }]);
    expect(queue.items[0]?.pause).toBe(0.22); expect(queue.items[1]?.pause).toBe(0.5);
    const out = createSigningPose();
    for (const item of queue.items) { samplePerformance(item, item.duration, out); expect(out).toEqual(NEUTRAL); }
  });
});

describe('IK and real rig failure handling', () => {
  it('keeps both limb lengths exact across a moving reachable wrist path', () => {
    const result = createIKResult(), shoulder: Vec3 = [-0.2, 1.4, 0];
    for (let i = 0; i <= 100; i++) {
      const target: Vec3 = [-0.25 - i * 0.001, 1.1 + i * 0.001, 0.35];
      solveTwoBoneIK(shoulder, target, [-0.65, 1, 0.24], 0.3, 0.3, result);
      expect(result.reachable).toBe(true);
      expect(Math.hypot(...result.elbow.map((v, j) => v - shoulder[j]))).toBeCloseTo(0.3, 6);
      expect(Math.hypot(...result.wrist.map((v, j) => v - result.elbow[j]))).toBeCloseTo(0.3, 6);
      expect(result.wrist[2]).toBeGreaterThan(0.29);
    }
  });
  it('preserves the previous elbow plane at a singular pole', () => {
    const result = createIKResult();
    solveTwoBoneIK([0, 0, 0], [0.3, 0, 0], [0, -1, 0], 0.3, 0.3, result);
    const previous = [...result.elbow];
    solveTwoBoneIK([0, 0, 0], [0.3, 0, 0], [1, 0, 0], 0.3, 0.3, result);
    expect(result.elbow).toEqual(previous);
  });
  it('fails closed for zero/invalid limb lengths or nonfinite targets', () => {
    const result = createIKResult();
    for (const length of [0, -1, NaN, Infinity]) {
      solveTwoBoneIK([0, 1, 0], [0.3, 1, 0.3], [0, 0, 0], length, 0.3, result);
      expect(result.reachable).toBe(false); expect(result.wrist).toEqual([0, 1, 0]);
    }
    solveTwoBoneIK([0, 1, 0], [NaN, 1, 0], [0, 0, 0], 0.3, 0.3, result);
    expect(result.reachable).toBe(false); expect(result.elbow.every(Number.isFinite)).toBe(true);
  });
  it('accepts connected helper nodes but rejects missing, detached and cyclic chains', () => {
    const arm: RigNode = { parent: null }, helper: RigNode = { parent: arm }, forearm: RigNode = { parent: helper }, hand: RigNode = { parent: forearm };
    expect(isConnectedRigChain([arm, forearm, hand])).toBe(true);
    expect(isConnectedRigChain([arm, undefined, hand])).toBe(false);
    forearm.parent = null; expect(isConnectedRigChain([arm, forearm, hand])).toBe(false);
    forearm.parent = hand; expect(isConnectedRigChain([arm, forearm, hand])).toBe(false);
    expect(isConnectedRigChain([arm, arm])).toBe(false);
  });
  it('does not mistake complete bone names for a connected articulated rig', () => {
    const nodes = new Map<string, RigNode>();
    for (const side of ['right', 'left']) {
      const arm: RigNode = { parent: null }, forearm: RigNode = { parent: arm }, hand: RigNode = { parent: forearm };
      nodes.set(`${side}arm`, arm); nodes.set(`${side}forearm`, forearm); nodes.set(`${side}hand`, hand);
      for (const finger of ['index', 'middle', 'ring', 'pinky', 'thumb']) {
        let parent = hand;
        for (const joint of [1, 2, 3]) { const node: RigNode = { parent }; nodes.set(`${side}hand${finger}${joint}`, node); parent = node; }
      }
    }
    expect(inspectSignerRig(nodes.keys(), nodes).canAnimateBothHands).toBe(true);
    const detached = nodes.get('righthandindex2'); if (!detached) throw new Error('Missing test joint'); detached.parent = null;
    expect(inspectSignerRig(nodes.keys(), nodes).canAnimateBothHands).toBe(false);
    expect(inspectSignerRig(nodes.keys(), nodes).disconnectedChains).toContain('righthand');
    nodes.delete('leftforearm'); expect(inspectSignerRig(nodes.keys(), nodes).canAnimateArms).toBe(false);
  });
});