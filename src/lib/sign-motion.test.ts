import { describe, it, expect } from 'vitest';
import { minimumJerk, blendVector, createIKResult, solveTwoBoneIK, safeWrist } from './sign-motion';
import { SIGN_ANIMATIONS, LEGACY_WORDS, createSigningPose, sampleKeyframes, NEUTRAL, letterAnimation } from './sign-animations';
import { buildPerformance, createPlayer, advancePlayer, punctuationPause } from './sign-performance';
describe('experimental signing math', () => {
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
  it('builds finite two-hand prototype poses for all 26 letters', () => {
    for (const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
      const animation = letterAnimation(letter);
      expect(animation.status).toBe('prototype');
      expect(animation.keyframes.length).toBeGreaterThan(0);
      const final = animation.keyframes[animation.keyframes.length - 1];
      expect(final?.right.handshape.fingers).toHaveLength(4);
      expect(final?.left.handshape.fingers).toHaveLength(4);
      expect([...final!.right.wrist, ...final!.left.wrist].every(Number.isFinite)).toBe(true);
    }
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
