import { describe, it, expect } from 'vitest';
import { minimumJerk, blendOrientation, blendVector, createIKResult, solveTwoBoneIK, safeWrist, sampleHeadTurnDemo } from './sign-motion';
import { inspectSignerRig, isConnectedRigChain, normalizeRigBoneName, type RigNode } from './sign-rig';
import { SIGN_ANIMATIONS, LEGACY_WORDS, blendPose, createSigningPose, sampleKeyframes, NEUTRAL, letterAnimation, isReviewedAnimation, LANDMARKS } from './sign-animations';
import { buildPerformance, createPlayer, advancePlayer, punctuationPause } from './sign-performance';
describe('experimental signing math', () => {
  it('animates two voluntary head-turn demos and returns each to center', () => {
    expect(sampleHeadTurnDemo('left', 0)).toBe(0);
    expect(sampleHeadTurnDemo('left', 0.22)).toBeCloseTo(0.32);
    expect(sampleHeadTurnDemo('left', 0.42)).toBeCloseTo(0.32);
    expect(sampleHeadTurnDemo('left', 0.79)).toBeGreaterThan(0);
    expect(sampleHeadTurnDemo('left', 0.96)).toBe(0);
    expect(sampleHeadTurnDemo('right', 0.22)).toBeCloseTo(-0.32);
    expect(sampleHeadTurnDemo('right', 0.42)).toBeCloseTo(-0.32);
    expect(sampleHeadTurnDemo('right', 0.96)).toBe(0);
    expect(sampleHeadTurnDemo('right', Number.NaN)).toBe(0);
  });
  it('starts an interrupted head-turn demo from its current angle without a snap', () => {
    const currentYaw = sampleHeadTurnDemo('left', 0.11);
    expect(currentYaw).toBeGreaterThan(0);
    expect(sampleHeadTurnDemo('right', 0, currentYaw)).toBeCloseTo(currentYaw);
    expect(sampleHeadTurnDemo('right', 0.0001, currentYaw)).toBeCloseTo(currentYaw, 3);
    expect(sampleHeadTurnDemo('right', 0.22, currentYaw)).toBeCloseTo(-0.32);
    expect(sampleHeadTurnDemo('right', 0.96, currentYaw)).toBe(0);
  });
  it('minimum jerk has bounded endpoints and midpoint', () => { expect(minimumJerk(-1)).toBe(0); expect(minimumJerk(1)).toBe(1); expect(minimumJerk(0.5)).toBe(0.5); expect(minimumJerk(2)).toBe(1); });
  it('blends into reusable vectors', () => { const out: [number,number,number] = [0,0,0]; blendVector([0,0,0],[2,4,6],0.5,out); expect(out).toEqual([1,2,3]); });
  it('solves a reachable target with exact limb lengths', () => { const out=createIKResult(); solveTwoBoneIK([0,0,0],[0.3,0,0.3],[0,-1,0],0.3,0.3,out); expect(Math.hypot(...out.elbow)).toBeCloseTo(0.3); expect(Math.hypot(out.wrist[0]-out.elbow[0],out.wrist[1]-out.elbow[1],out.wrist[2]-out.elbow[2])).toBeCloseTo(0.3); expect(out.wrist[0]).toBeCloseTo(0.3); expect(out.reachable).toBe(true); });
  it('clamps unreachable and singular targets without NaN', () => { const out=createIKResult(); for (const target of [[0,0,0],[4,0,0]] as [number,number,number][]) { solveTwoBoneIK([0,0,0],target,[1,0,0],0.3,0.2,out); expect(out.elbow.every(Number.isFinite)).toBe(true); expect(out.wrist.every(Number.isFinite)).toBe(true); expect(Math.hypot(...out.wrist)).toBeLessThanOrEqual(0.5); } });
  it('keeps wrist envelopes ahead of torso and head', () => { const out: [number,number,number]=[0,0,0]; safeWrist([0,1.5,-1],out); expect(out[2]).toBe(0.32); safeWrist([0,1.1,-1],out); expect(out[2]).toBe(0.29); });
  it('keeps every legacy word mapped to an experimental prototype', () => {
    expect(LEGACY_WORDS.length).toBeGreaterThan(70);
    for (const word of LEGACY_WORDS) expect(SIGN_ANIMATIONS[word]).toBeDefined();
    expect(Object.values(SIGN_ANIMATIONS).every((sign) => sign.status === 'prototype')).toBe(true);
  });
  it('samples endpoints and intermediate keyframes', () => { const sign=SIGN_ANIMATIONS['Hello']; const out=createSigningPose(); sampleKeyframes(sign,-1,out); expect(out.right.wrist).toEqual(sign.keyframes[0].right.wrist); sampleKeyframes(sign,99,out); expect(out.right.wrist).toEqual(sign.keyframes[sign.keyframes.length-1].right.wrist); sampleKeyframes(sign,0.1,out); expect(out.right.wrist.every(Number.isFinite)).toBe(true); });
  it('animates Water as a three-finger W shape tapping the chin exactly twice', () => {
    const water = SIGN_ANIMATIONS.Water;
    expect(water.status).toBe('prototype');
    expect(water.duration).toBeCloseTo(0.82);
    expect(water.keyframes).toHaveLength(6);
    for (const frame of water.keyframes) {
      expect(frame.right.wrist[1]).toBeCloseTo(LANDMARKS.chin[1]);
      const fingers = frame.right.handshape.fingers;
      expect(fingers.slice(0, 3).every((finger) => finger.mcp === 0 && finger.pip === 0 && finger.dip === 0)).toBe(true);
      expect(fingers[3].mcp).toBeGreaterThan(0.9);
    }
    expect(water.keyframes.filter((frame) => frame.phase === 'stroke' && frame.right.wrist[2] >= 0.4)).toHaveLength(2);
    expect(water.keyframes.map((frame) => frame.right.wrist[2])).toEqual([0.32, 0.4, 0.32, 0.4, 0.32, 0.32]);
  });

  it('keeps the prototype letter-shape data available for development only', () => {
    for (const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
      const animation = letterAnimation(letter);
      expect(animation.status).toBe('prototype');
      expect(animation.keyframes.length).toBeGreaterThan(0);
      const final = animation.keyframes[animation.keyframes.length - 1];
      expect(final?.right.handshape.fingers).toHaveLength(4);
      expect(final?.left.handshape.fingers).toHaveLength(4);
       if (!final) throw new Error('Missing letter frame');
       expect([...final.right.wrist, ...final.left.wrist].every(Number.isFinite)).toBe(true);
    }
  });
  it('requires review status, source provenance, ordered keyframes and finite values', () => {
    const prototype = SIGN_ANIMATIONS.Hello;
    expect(isReviewedAnimation(prototype)).toBe(false);
    const reviewed = { ...prototype, status: 'reviewed' as const, source: '0emXzSDO61U' };
    expect(isReviewedAnimation(reviewed)).toBe(true);
    expect(isReviewedAnimation({ ...reviewed, source: '' })).toBe(false);
    expect(isReviewedAnimation({ ...reviewed, keyframes: [] })).toBe(false);
    const invalid = { ...reviewed, keyframes: reviewed.keyframes.map((frame, index) => index === 1 ? { ...frame, t: -1 } : frame) };
    expect(isReviewedAnimation(invalid)).toBe(false);
  });
  it('blocks unreviewed words and letters when experimental opt-in is not set', () => {
    const q = buildPerformance([{ word: 'Hello' }, { word: null, letter: 'A', sourceWord: 'unknown' }]);
    expect(q.items).toHaveLength(2);
    for (const item of q.items) {
      expect(item.animation.status).toBe('prototype');
      expect(item.supported).toBe(false);
      const out = createSigningPose();
      for (const time of [0, 0.2, 0.5, 1]) {
        sampleKeyframes(item.animation, time, out);
        expect(out.right.wrist).toEqual(NEUTRAL.right.wrist);
        expect(out.left.wrist).toEqual(NEUTRAL.left.wrist);
        expect(out.right.handshape).toEqual(NEUTRAL.right.handshape);
      }
      expect(item.nonManual).toBe('none');
    }
  });
  it('keeps prototype word and letter motions neutral even with explicit experimental opt-in', () => {
    const q = buildPerformance([
      { word: 'Hello', experimental: true },
      { word: null, letter: 'A', sourceWord: 'unknown', experimental: true },
    ]);
    expect(q.items).toHaveLength(2);
    expect(q.items.every((item) => !item.supported)).toBe(true);
    expect(q.items[0]?.animation.status).toBe('prototype');
    expect(q.items[0]?.animation.keyframes[0]?.right.wrist).toEqual(NEUTRAL.right.wrist);
    expect(q.items[1]?.animation.status).toBe('prototype');
    expect(q.items[1]?.animation.keyframes[0]?.right.handshape).toEqual(NEUTRAL.right.handshape);
  });
  it('keeps explicitly text-only tokens in a neutral avatar hold', () => {
    const q = buildPerformance([{ word: null, textOnly: true, sourceWord: 'अपरिचित' }]);
    const player = createPlayer(), out = createSigningPose();
    advancePlayer(q, player, 0.2, 1, true, out, {});
    out.right.wrist.forEach((value, i) => expect(value).toBeCloseTo(NEUTRAL.right.wrist[i]));
    out.left.wrist.forEach((value, i) => expect(value).toBeCloseTo(NEUTRAL.left.wrist[i]));
  });
  it('normalizes Mixamo hierarchy prefixes and reports missing hand joints', () => {
    expect(normalizeRigBoneName('Armature|mixamorig:RightHandIndex1')).toBe('righthandindex1');
    const names = ['RightArm', 'RightForeArm', 'RightHand', 'LeftArm', 'LeftForeArm', 'LeftHand'];
    for (const side of ['Right', 'Left']) {
      for (const finger of ['Index', 'Middle', 'Ring', 'Pinky', 'Thumb']) {
        for (const joint of [1, 2, 3]) names.push(`${side}Hand${finger}${joint}`);
      }
    }
    const complete = inspectSignerRig(names);
    expect(complete.canAnimateArms).toBe(true);
    expect(complete.canAnimateBothHands).toBe(true);
    expect(complete.missingBones).toEqual([]);
    const partial = inspectSignerRig(names.filter((name) => name !== 'RightHandPinky2'));
    expect(partial.canAnimateBothHands).toBe(false);
    expect(partial.missingBones).toContain('righthandpinky2');
  });
  it('keeps unsupported-script slots neutral instead of inventing a gesture', () => {
    const q = buildPerformance([{ word: null, textOnly: true, sourceWord: 'अपरिचित' }]);
    const player = createPlayer(), out = createSigningPose();
    advancePlayer(q, player, 0.2, 1, true, out, {});
    out.right.wrist.forEach((value, i) => expect(value).toBeCloseTo(NEUTRAL.right.wrist[i]));
    out.left.wrist.forEach((value, i) => expect(value).toBeCloseTo(NEUTRAL.left.wrist[i]));
  });
  it('pauses at commas and sentence ends', () => { expect(punctuationPause(',')).toBe(0.22); expect(punctuationPause('?')).toBe(0.5); expect(punctuationPause('.')).toBe(0.5); });
  it('keeps pause frozen and speed factors real', () => { const q=buildPerformance([{word:'Hello'},{word:'Help'}]); const p=createPlayer(), out=createSigningPose(); advancePlayer(q,p,0.2,0.5,true,out,{}); expect(p.time).toBe(0.1); advancePlayer(q,p,1,1,false,out,{}); expect(p.time).toBe(0.1); });
  it('emits each boundary once and returns neutral at end', () => { const q=buildPerformance([{word:'Hello'},{word:'Help'}]); const p=createPlayer(),out=createSigningPose(), events: string[]=[]; const callbacks={onSignStart:(i:number)=>events.push(`start${i}`),onSignComplete:(i:number)=>events.push(`end${i}`),onSequenceComplete:()=>events.push('done')}; advancePlayer(q,p,20,1,true,out,callbacks); advancePlayer(q,p,20,1,true,out,callbacks); expect(events).toEqual(['start0','end0','start1','end1','done']); out.right.wrist.forEach((value, i) => expect(value).toBeCloseTo(NEUTRAL.right.wrist[i])); });
  it('joins queue boundaries without positional discontinuity', () => { const q=buildPerformance([{word:'Hello'},{word:'Help'}]); expect(q.items[1].from.right.wrist).toEqual(q.items[0].retract.right.wrist); });
});
