import { blendPose, createSigningPose, letterAnimation, NEUTRAL, sampleKeyframes, getSignAnimation, isReviewedAnimation, type SignAnimation, type SigningPose } from './sign-animations';

export type SequenceToken = { word: string | null; letter?: string; punctuation?: string; sourceWord?: string; textOnly?: boolean; experimental?: boolean };
export type PerformanceItem = { token: SequenceToken; supported: boolean; nonManual: 'question' | 'negation' | 'yes' | 'none'; animation: SignAnimation; from: SigningPose; end: SigningPose; retract: SigningPose; start: number; duration: number; prep: number; pause: number };
export type Performance = { items: PerformanceItem[]; duration: number };
// A preserved non-Latin word gets a neutral hold, never a fabricated gesture.
const TEXT_ONLY_ANIMATION: SignAnimation = {
  status: 'prototype',
  duration: 0.65,
  keyframes: [
    { ...NEUTRAL, t: 0, phase: 'prep' },
    { ...NEUTRAL, t: 0.65, phase: 'hold' },
  ],
};

export function punctuationPause(punctuation = ''): number { return /[.!?;]/.test(punctuation) ? 0.5 : punctuation.includes(',') ? 0.22 : 0; }
/** Build once, outside the render loop. Unknown words must be expanded into letter slots by the caller. */
export function buildPerformance(tokens: SequenceToken[]): Performance {
  const items: PerformanceItem[] = [];
  let from = NEUTRAL, start = 0;
  tokens.forEach((token, index) => {
    const candidate = token.textOnly
      ? undefined
      : token.word
        ? getSignAnimation(token.word)
        : token.letter
          ? letterAnimation(token.letter)
          : undefined;
    // Official clip availability never promotes a procedural motion to reviewed.
    // Experimental mode may explicitly play prototype motion, but it remains unverified.
    const playable = !token.textOnly && candidate && (
      isReviewedAnimation(candidate) || (token.experimental === true && candidate.status === 'prototype')
    ) ? candidate : undefined;
    const supported = Boolean(playable);
    const animation = playable ?? TEXT_ONLY_ANIMATION;
    const end = createSigningPose(); sampleKeyframes(animation, animation.duration, end);
    const pause = punctuationPause(token.punctuation);
    const final = index === tokens.length - 1;
    const retract = createSigningPose(); blendPose(end, NEUTRAL, pause > 0 || final ? 1 : 0.22, retract);
    const prep = supported ? token.word ? 0.32 : 0.18 : 0.22;
    const duration = prep + animation.duration + 0.22 + pause;
    const label = (token.sourceWord ?? token.word ?? '').toLowerCase();
    const isWhQuestion = ['what', 'where', 'who', 'why', 'how'].includes(label);
    const nonManual = /\?/.test(token.punctuation ?? '') || isWhQuestion ? 'question' : ['no', 'not'].includes(label) ? 'negation' : label === 'yes' ? 'yes' : 'none';
    items.push({ token, supported, nonManual, animation, from, end, retract, start, duration, prep, pause });
    from = retract; start += duration;
  });
  return { items, duration: start };
}
export function samplePerformance(item: PerformanceItem, time: number, out: SigningPose): void {
  if (!item.supported) { blendPose(NEUTRAL, NEUTRAL, 0, out); return; }
  if (time >= item.duration) { blendPose(item.retract, item.retract, 0, out); return; }
  const first = item.animation.keyframes[0];
  if (!first) { blendPose(NEUTRAL, NEUTRAL, 0, out); return; }
  if (time < item.prep) blendPose(item.from, first, time / item.prep, out);
  else if (time <= item.prep + item.animation.duration) sampleKeyframes(item.animation, time - item.prep, out);
  else blendPose(item.end, item.retract, Math.min(1, (time - item.prep - item.animation.duration) / 0.22), out);
}
export type PlayerState = { index: number; time: number; started: boolean; completed: boolean; elapsed: number; transitionFrom: SigningPose | null; transitionTime: number };
export function createPlayer(index = 0, from?: SigningPose): PlayerState {
  const transitionFrom = from ? createSigningPose() : null;
  if (from && transitionFrom) blendPose(from, from, 0, transitionFrom);
  return { index: Number.isFinite(index) ? Math.max(0, Math.floor(index)) : 0, time: 0, started: false, completed: false, elapsed: 0, transitionFrom, transitionTime: 0 };
}
export type PlayerEvents = { onSignStart?: (index: number) => void; onSignComplete?: (index: number) => void; onSequenceComplete?: () => void };
/** Single clock; can also fixed-step in tests/dev tools. No timers or per-step allocations. */
export function advancePlayer(queue: Performance, state: PlayerState, dt: number, speed: number, playing: boolean, out: SigningPose, events: PlayerEvents): void {
  if (queue.items.length === 0) { blendPose(NEUTRAL, NEUTRAL, 0, out); return; }
  state.index = clampIndex(state.index, queue.items.length);
  let item = queue.items[state.index];
  if (!item) return;
  if (!state.started) { state.started = true; events.onSignStart?.(state.index); }
  const step = playing && !state.completed && Number.isFinite(dt) && Number.isFinite(speed)
    ? Math.max(0, dt) * Math.max(0, speed) : 0;
  state.time += step; state.transitionTime += step;
  while (state.time >= item.duration && !state.completed) {
    state.time -= item.duration; events.onSignComplete?.(state.index);
    if (state.index >= queue.items.length - 1) {
      state.completed = true; state.time = item.duration; events.onSequenceComplete?.(); break;
    }
     state.index++; item = queue.items[state.index];
     if (!item) return;
     events.onSignStart?.(state.index);
  }
  state.elapsed = item.start + state.time;
  samplePerformance(item, state.time, out);
  if (state.transitionFrom && state.transitionTime < 0.18 && !state.completed) {
    blendPose(state.transitionFrom, out, state.transitionTime / 0.18, out);
  } else state.transitionFrom = null;
}
function clampIndex(index: number, length: number): number {
  return Number.isFinite(index) ? Math.max(0, Math.min(length - 1, Math.floor(index))) : 0;
}
