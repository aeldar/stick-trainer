# Stick Trainer

Practise precise joystick control in the browser: <https://sticktrainer.eu>. A mouse works too.

Made first for pilots of space sims such as Elite Dangerous who want to practise inertia and flight assist off (FA off), and useful for any joystick user. Unofficial, not affiliated with Frontier Developments.

<p>
  <img src="public/img/demo-inertia.gif" width="320" alt="Inertia drill: a cursor is pushed to a ring, drifts, is pushed back and stops inside it.">
  <img src="public/img/demo-flip.gif" width="320" alt="Flip and Burn drill: a vehicle turns, burns, flips around and stops inside a ring.">
</p>

Both clips are scripted demos of the drills (Inertia, then Flip and Burn), not a person flying.

## Drills

- **Inertia** (the default): the stick pushes a cursor, and it keeps drifting until you push back.
- **Flip and Burn**: a vehicle with a heading. Twist turns it, the stick burns along the nose or strafes sideways (weaker), and you stop by turning around.
- **Orbit**: circle strafing with the same vehicle. Keep a moving target in front of the nose while you drift around it, between two range rings. The score is the percent of the run on target.
- **Docking**: stop on a pad under a speed limit that shrinks near the pad. Going over it inside the docking zone is a crash that sends you back to the round start while the clock keeps running.

A Vehicle feel setting (Nimble to Sluggish) sets thrust, turn, reverse thrust and strafe thrust together.

With two or more sticks connected, each of left/right, forward/back, twist and strafe can come from its own device (a main device is the default). Two sticks of the same model are told apart by a `#2` suffix, and axis maps stay per device.

Three static guides sit next to the trainer, for readers and search engines: flying with flight assist off, flip and burn, and joystick and HOTAS setup. They live in `src/guides/*/index.html`, need no JavaScript, and are listed in `sitemap.xml`.

## Run

The site lives in `src/`, and files copied as they are live in `public/`. It is built with Vite.

```bash
pnpm install
pnpm start
```

Then open <http://localhost:8000> and press Start. Set `PORT` to use another port. The page updates after a change. `pnpm build` builds the site into `dist/`, and `pnpm preview` serves that build.

## Test

```bash
pnpm check
pnpm lint
pnpm test
```

`pnpm check` checks the types. `pnpm lint` checks layout and likely mistakes, and `pnpm format` fixes layout. `pnpm test` builds the site, then runs Vitest on the pure logic (drills, input shaping, settings, history) and on the pages. Tests sit next to the code they test; feature tests are in `test/`.

## Feedback

- Email: feedback@sticktrainer.eu
- Bugs: [open an issue](https://github.com/aeldar/stick-trainer/issues/new). The Feedback menu on the site fills in the version, browser and sticks.
- Questions and ideas: [Discussions](https://github.com/aeldar/stick-trainer/discussions)

## License

[MIT](LICENSE)
