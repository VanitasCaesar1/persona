<p align="center">
  <a href="https://vanitascaesar1.github.io/persona/"><img src="assets/persona.gif" width="360" alt="Persona: a glowing 3D head on a soft body turns, changes expression and winks" /></a>
</p>

<h1 align="center">Persona</h1>

<p align="center">
  A face for your AI assistant. React Native and the web.<br />
  <a href="https://vanitascaesar1.github.io/persona/"><b>Try it live →</b></a>
</p>

Every AI ships a glowing orb or a blob. Persona is the next step: it gives yours a head that turns in real 3D, eyes that feel, and a body that breathes. One joystick steers it, ten expressions colour it, four states (loading, a ping, asleep, alert) move on their own, and left alone it floats inside a soft aura with motes of light drifting past. It is drawn in code: Skia on React Native (works in Expo Go), SVG and Motion on the web. No Rive file, no native module of its own.

```sh
npx expo install persona-avatar react-native-reanimated react-native-gesture-handler @shopify/react-native-skia expo-haptics
```

```tsx
import { useSharedValue } from 'react-native-reanimated';
import { Persona, PersonaJoystick } from 'persona-avatar';

const x = useSharedValue(0);
const y = useSharedValue(0);

<Persona x={x} y={y} expression="listening" />
<PersonaJoystick x={x} y={y} />
```

The full guide is in the package's [README](packages/persona-avatar/README.md), and the design, with what has and has not been verified, is in [`docs/design.md`](docs/design.md).

> **Status:** 0.1.0 is on npm. `main` holds 0.3.0, not yet published: the four moving states, exact frames (`at`), `toSvg`, `tintPalette` and a deterministic player. The web build is tested in headless WebKit; the React Native build type-checks but has not yet run on a device.

**[Studio →](https://vanitascaesar1.github.io/persona/studio/)** Colour it on a round colour field, write a short script of lines and faces, and export a PNG, SVG, GIF or MP4. Everything runs in your browser.

## This repo

| Path                      | What                                                                               |
| ------------------------- | ---------------------------------------------------------------------------------- |
| `packages/persona-avatar` | The package: `src/core` (the pure scene), `src/native` (Skia), `src/web` (SVG).    |
| `site`                    | The site and the studio (Vite + React), deployed to GitHub Pages from `main`.      |
| `docs/design.md`          | The design.                                                                        |
| `site/src/vendor/bloub`   | [bloub](https://github.com/jeremy-prt/bloub)'s engine (MIT), for the pitch's blob. |

```sh
bun install
bun run site    # the site, with the package from source
bun run check   # lint, typecheck, tests, build
```

MIT. The original design is by [alanomrv](https://x.com/alanomrv), who made it in Rive ([the clip](https://x.com/alanomrv/status/2130294575193641092)). Persona rebuilds the idea in code so it can ship in React Native and web apps.
