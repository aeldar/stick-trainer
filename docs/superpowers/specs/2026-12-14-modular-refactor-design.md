# Stick Trainer: modular refactor

Size: a project (one file becomes about 20). Behaviour does not change.

## Intent

`stick-trainer.html` is 587 lines of CSS, markup and JS in one file. It works, but a global mutable `db`, mixed responsibilities and zero tests make it hard to change safely. Split it into small ES modules that the browser loads directly.

## Goals

- Clear folders: input, drills, render, ui, settings, math.
- No build step, no bundler, no runtime dependencies, no `npm install`.
- Pure logic (drills, scoring, input shaping) runs in Node with `node --test`, so it has tests.
- Same look, same behaviour, same `localStorage` key (`sticktrainer.v1`), so saved history survives.

## Non-goals and anti-goals

- No new features, no visual redesign.
- No TypeScript, framework, bundler or minifier.
- Anti-goal: anything that makes a first run harder than `pnpm start`, then open the page.

## Constraints

- Browsers block ES modules on `file://`. The app is served by `server.js`, a tiny static server written in Node with no dependencies, started with `pnpm start`. The README says so.
- Use modern, widely available ("baseline") JavaScript, HTML and CSS: optional chaining, `??`, `.at()`, CSS nesting, logical properties, `inset`, and so on. Look and behaviour do not change.
- pnpm is the only package manager. It is used only to create `package.json` (`pnpm init`) and run scripts. There is nothing to install.
- Modules must not touch the DOM, `localStorage` or `navigator` at import time, so Node can import them.

## Approaches considered

1. **Native ES modules (chosen).** Real imports and exports, and testable in Node. The cost is a static server instead of double-click.
2. **Classic script tags with a shared global namespace.** Double-click still works. Rejected: load order matters, there are no real imports, and Node testing is awkward.

## Layout

```
index.html              markup only (renamed from stick-trainer.html)
css/style.css           tokens, layout, components (moved as is)
js/main.js              creates state, wires modules, runs the frame loop
js/math.js              clamp, dist, mean, median, rnd
js/settings.js          DEFAULTS, load(), save()
js/input/gamepad.js     pad lookup, axis mapping, deadzone and curve (shape), axis detect
js/input/keyboard.js    keyboard demo input with smoothing
js/input/mouse.js       pointer to stick units
js/input/index.js       readInput(): picks the source, returns {x,y,z,raw,src,pad,pads}
js/drills/area.js       toDisc, inArea, newTarget (shared geometry)
js/drills/acquire.js    acquire and twist
js/drills/track.js
js/drills/hold.js
js/drills/index.js      ORDER and the registry
js/render/canvas.js     fit, drawPad, drawTarget, drawCursor, draw
js/ui/*.js              drills panel, devices panel, settings panel, progress, result, status strip
test/*.test.js          node --test
server.js               tiny static file server (node:http, node:fs), no dependencies
package.json            created with `pnpm init`; "type":"module", scripts `start` and `test`, no dependencies
```

## Decisions

- **One drill shape.** Each drill exports `{ id, dims, label, dir, desc, fmt, init, step, summarize }`. This replaces the separate `DRILL`, `META` and `summarize()`. `twist` is `acquire` with `dims = 1`, as today.
- **No global `db`.** `main.js` owns one state object (`settings`, `history`). Functions that need settings take them as arguments (for example `shape(v, settings)`, `draw(p, run, settings, colors)`).
- **Input without hidden globals.** The keyboard smoothing state and the mouse position live in closures made by `createKeyboard()` and `createMouse(canvas)`.
- **Colours** are read from CSS variables once at start and passed to the renderer.
- **UI modules** build their own DOM and take `(state, callbacks)`. No UI framework. The device panel keeps its redraw-signature trick, hidden inside `ui/devices.js`.
- **Tests** cover `math`, `shape()`, `inArea` and `newTarget`, each drill's `step` and `summarize` with fixed input and a stubbed `Math.random`, and the history and best-score logic.

My calls (change if you disagree):

- Rename `stick-trainer.html` to `index.html`, so the server root just works. The README is updated.
- `package.json` sets `"type": "module"` so Node reads `.js` as ES modules, and has `start` (`node server.js`) and `test` (`node --test`) scripts. It lists no dependencies.
- The Google Fonts link stays as is.

## Order of work

1. Add `package.json`, then characterization tests for the current pure logic (extracted as is).
2. Move CSS out, then split JS bottom-up: math, settings, input, drills, render, ui, main.
3. After each step: run tests and load the page over a local server to check it still plays.
4. Update the README (how to run with `pnpm start`, how to test with `pnpm test`, folder map).
