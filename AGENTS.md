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

- Experimental avatar definitions and generic/nullable alphabet handshapes live in pure `sign-animations` data; preserve all legacy labels so migration never silently drops a word.
- The avatar clock in `sign-performance` owns queue timing and boundary events; React labels follow callbacks, while official-video timing remains separate to prevent drift.
- Solve arms in normalized world signing space using allocation-free analytic two-bone IK and cached rig quaternions; clamp wrist envelopes in front of the body to protect visibility.
- The signer GLB only has mouth morphs; use head/neck for prototype non-manual cues and leave mouth morphs untouched rather than fabricate face grammar.
- Dev-only `window.__signer.state` and `sim(seconds)` expose the live queue for deterministic verification; `[data-scene-ready]` marks the first loaded-model frame.
