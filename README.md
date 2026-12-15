# Stick Trainer

Practice precise joystick control in the browser. A mouse works too.

## Run

No dependencies and no build step. Node serves the files, because browsers do not load ES modules from `file://`.

```bash
pnpm start
```

Then open <http://localhost:8000> and press Start. Set `PORT` to use another port.

## Test

```bash
pnpm test
```

Uses Node's built-in test runner on the pure logic (drills, input shaping, settings, history).

## Layout

```
index.html           page markup
css/style.css        styles
server.js            tiny static server
js/main.js           state, frame loop, wiring
js/settings.js       defaults and localStorage
js/history.js        run history and best scores
js/math.js           small numeric helpers
js/input/            gamepad, keyboard, mouse, source picker
js/drills/           acquire, twist, track, hold, coast, spin, shared geometry
js/render/canvas.js  canvas drawing
js/ui/               panels: practice, result, status, progress, settings, devices
test/                node --test files
```

## License

[MIT](LICENSE)
