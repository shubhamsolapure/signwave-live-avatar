import { blendPose, createSigningPose, letterAnimation, NEUTRAL, sampleKeyframes, getSignAnimation, isReviewedAnimation, type SignAnimation, type SigningPose } from './sign-animations';

export type SequenceToken = { word: string | null; letter?: string; punctuation?: string; sourceWord?: string; textOnly?: boolean };
export type PerformanceItem = { token: SequenceToken; nonManual: 'question' | 'negation' | 'yes' | 'none'; animation: SignAnimation; from: SigningPose; end: SigningPose; retract: SigningPose; start: number; duration: number; prep: number; pause: number };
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
        ? getSignAnimation(token.word) ?? letterAnimation(token.sourceWord || "")
        : token.letter
          ? letterAnimation(token.letter)
          : undefined;
    // Prototype gestures can play as illustrative demos, but are not verified ISL.
    // Only unsupported scripts explicitly marked textOnly remain neutral.
    const animation = token.textOnly ? TEXT_ONLY_ANIMATION : candidate ?? TEXT_ONLY_ANIMATION;
    const displayOnly = Boolean(token.textOnly) || !candidate;
    const end = createSigningPose(); sampleKeyframes(animation, animation.duration, end);
    const pause = punctuationPause(token.punctuation);
    const final = index === tokens.length - 1;
    const retract = createSigningPose(); blendPose(end, NEUTRAL, pause > 0 || final ? 1 : 0.22, retract);
    const prep = displayOnly ? 0 : token.word ? 0.32 : 0.18;
    const duration = prep + animation.duration + 0.22 + pause;
    const label = (token.sourceWord ?? token.word ?? '').toLowerCase();
    const nonManual = displayOnly || !isReviewedAnimation(candidate) ? 'none' : /\?/.test(token.punctuation ?? '') ? 'question' : ['no', 'not'].includes(label) ? 'negation' : label === 'yes' ? 'yes' : 'none';
    items.push({ token, nonManual, animation, from, end, retract, start, duration, prep, pause });
    from = retract; start += duration;
  });
  return { items, duration: start };
}
export function samplePerformance(item: PerformanceItem, time: number, out: SigningPose): void {
  const first = item.animation.keyframes[0];
  if (!first) { blendPose(NEUTRAL, NEUTRAL, 0, out); return; }
  if (time < item.prep) blendPose(item.from, first, time / item.prep, out);
  else if (time <= item.prep + item.animation.duration) sampleKeyframes(item.animation, time - item.prep, out);
  else blendPose(item.end, item.retract, Math.min(1, (time - item.prep - item.animation.duration) / 0.22), out);
}
export type PlayerState = { index: number; time: number; started: boolean; completed: boolean; elapsed: number };
export function createPlayer(index = 0): PlayerState { return { index, time: 0, started: false, completed: false, elapsed: 0 }; }
export type PlayerEvents = { onSignStart?: (index: number) => void; onSignComplete?: (index: number) => void; onSequenceComplete?: () => void };
/** Single clock; can also fixed-step in tests/dev tools. No timers or per-step allocations. */
export function advancePlayer(queue: Performance, state: PlayerState, dt: number, speed: number, playing: boolean, out: SigningPose, events: PlayerEvents): void {
  let item = queue.items[state.index];
  if (!item) { blendPose(NEUTRAL, NEUTRAL, 0, out); return; }
  if (!state.started) { state.started = true; events.onSignStart?.(state.index); }
  if (playing && !state.completed) state.time += Math.max(0, dt) * Math.max(0.1, speed);
  while (state.time >= item.duration && !state.completed) {
    state.time -= item.duration; events.onSignComplete?.(state.index);
    if (state.index >= queue.items.length - 1) {
      state.completed = true; state.time = item.duration; events.onSequenceComplete?.(); break;
    }
    state.index++; item = queue.items[state.index]; events.onSignStart?.(state.index);
  }
  state.elapsed = item.start + state.time;
  // A paused manual seek previews the stroke rather than an unrelated previous word.
  samplePerformance(item, !playing && state.time === 0 ? item.prep : state.time, out);
}
