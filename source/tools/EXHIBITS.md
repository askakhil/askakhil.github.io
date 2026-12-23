# How to build a lot

Each lot is one file, `src/exhibits/<lot id>.ts`, that default-exports `() => Exhibit` (see `src/kit.ts`). `src/exhibits/openshelf.ts` is the model to follow. The text, stops and button ids are in `src/content.ts`; the exhibit must make each stop's text visibly true.

- Lot space in metres: x right, y up, z negative going in. The visitor stands at `step.at` (eye height 1.7) and looks at `step.look`. Horizontal view is about 94 degrees on desktop, 45 on a phone. The text card covers the lower left on desktop (28% wide, 40% high), so keep the main action centre or right.
- The pad covers x -11.5..11.5, z -11.5..-26.9. Stay inside it. The lot sign stands at x 6.2, z -1.6.
- Big, solid, simple shapes, like an architect's model: matte, white and ink, with the lot colour for the thing that matters. The lot colour marks meaning, not decoration. One clear idea per stop.
- `step(i)` sets the state for a stop, from any earlier state (visitors jump around). `control(id)` handles buttons and clicks on objects marked with `clickable`. `on()` returns the ids shown as pressed. `status()` is one live line under the text, or ''.
- `update` gets `dt` and `t`. Ease with `damp`. When `still` is true, no looping motion: only changes the visitor caused.
- `solid` is a list of circles the visitor cannot walk through. No stop may be inside one.
- Text goes through `panel` with the `text` helper (font set, crisp at `res` 140 to 190). Smallest letters 0.16 m high at 8 m distance. Never overlap or clip text.
- Under about 90 meshes and 60k triangles. Share materials with `mat`; use `ownMat` only for parts that change colour. Redraw a panel only when its content changes, at most a few times a second.
- No outside files, no network, no new packages. Label sample data as sample.
- Check with `npx tsc --noEmit` and `node tools/shot.mjs`, then open the PNGs and look at them.
