<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- AI gloss generation uses a public POST server function with bounded validated input and the AI Gateway SDK; messages are not stored because conversion is stateless.
- AI gloss clip matching is deterministic against dictionary-backed local entries only; model output cannot add video URLs or mark prototypes as verified.
- Keep AI gloss playback separate from experimental avatar playback so official clip matches are not replaced by illustrative or third-party motions.

- Experimental avatar definitions and alphabet handshapes stay in pure `sign-animations` data; preserve legacy labels, but `sign-performance` plays only explicitly reviewed motions with reference provenance so prototypes cannot become signs.
- The avatar clock in `sign-performance` owns queue timing and boundary events; React labels follow callbacks, while official-video timing remains separate to prevent drift.
- Solve arms in normalized world signing space using allocation-free two-bone IK, a persistent singularity bend plane and cached bind-direction/quaternion bases; validate real connected bone chains and clamp wrist envelopes to prevent drift and protect visibility.
- The signer GLB only has mouth morphs; leave them untouched and do not infer non-manual grammar from labels without reviewed cue data; cosmetic motion uses the performance clock so pause freezes the pose.
- Keep palm data in XYZ radians but interpolate on the shortest quaternion arc in pure math; seek/replay blends from a captured pose and completion is distinct from pausing on the last token to preserve continuous playback.
- Dev-only `window.__signer.state` and `sim(seconds)` expose the live queue for deterministic verification; `[data-scene-ready]` marks the first loaded-model frame.
- Keep voluntary head-turn demos visibly labeled and separate from the signing queue so they cannot be mistaken for reviewed ISL motions.
