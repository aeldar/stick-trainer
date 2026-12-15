# Stick Trainer

Practice precise joystick control in the browser. A mouse works too.

Made first for pilots of space sims such as Elite Dangerous who want to practise inertia and flight assist off (FA off), and
useful for any joystick user. The Inertia drill is the default: the stick pushes a cursor, and it keeps drifting until you
push back. Flip and Burn adds a vehicle with a heading: twist turns it, the stick burns along the nose, and you stop by turning around. Orbit uses the same vehicle for circle strafing: keep a moving target in front of the nose while you drift around it, between two range rings, and the score is the percent of the run on target. Docking asks you to stop on a pad under a speed limit that shrinks near the pad; going over it inside the docking zone is a crash that sends you back to the round start while the clock keeps running. A Vehicle feel setting (Nimble to Sluggish) sets thrust, turn and reverse thrust together. Unofficial, not affiliated with Frontier Developments.

Two devices work too: with two or more sticks connected, each of left/right, forward/back and twist can come from its own device (a main device is the default), and two sticks of the same model are told apart by a `#2` suffix. Axis maps stay per device.

Three static guides sit next to the trainer, for readers and search engines: flying with flight assist off, flip and burn, and joystick and HOTAS setup. They live in `guides/*/index.html`, need no JavaScript, and are listed in `sitemap.xml`.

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
index.html           page markup, Help text and SEO tags
guides/              static guide pages, one directory each (flight-assist-off, flip-and-burn, joystick-setup)
sitemap.xml          the trainer and the guides; every URL is checked by test/guides.test.js
css/style.css        styles
server.js            tiny static server
js/main.js           state, frame loop, wiring
js/settings.js       defaults and localStorage
js/presets.js        vehicle feel presets (thrust, turn, reverse)
js/history.js        run history and best scores
js/math.js           small numeric helpers
js/input/            gamepad, keyboard, mouse, source picker
js/drills/           coast (Inertia), spin (Inertia Twist), flip (Flip and Burn), orbit, docking, acquire, twist, track, hold, shared geometry
js/render/canvas.js  canvas drawing
js/ui/               panels: practice, result, status, progress, settings, devices
test/                node --test files
```

## License

[MIT](LICENSE)
