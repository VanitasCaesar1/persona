# persona-avatar

A face for your AI assistant. A 3D head on a soft 2D body, steered by one joystick, with ten expressions and four states that move on their own. For React Native and the web from one package, drawn in code: no Rive file, no native module of its own.

Push the dot and the eyes slide across the face first, the head swings round a beat later with a little overshoot, and the body leans last. Left alone it floats, breathes, blinks and glances round inside a soft aura, with motes of light drifting past, and it blinks when its gaze jumps a long way. Ten expressions shape the eyes and tilt the head, from happy and sad to an assistant's thinking, listening and speaking, and it blends between them on a spring. Four more are states with motion of their own: `loading` (two dots circle the crown like a halo), `notify` (a dot pings above one shoulder), `asleep` and `alert`.

**[Try it live →](https://vanitascaesar1.github.io/persona/)**

> **Status:** 0.1.0 is on npm. This README describes 0.3.0 on `main`, not yet published: the four moving states, `at`, `seed`, `toSvg`, `tintPalette` and the player are new in it. The web build is checked in headless WebKit. The React Native build (Skia) type-checks and its worklets compile, but it has **not yet been run on a simulator or a phone**, and Android is untried.

## Install

React Native (Expo, works in Expo Go):

```sh
npx expo install persona-avatar react-native-reanimated react-native-gesture-handler @shopify/react-native-skia expo-haptics
```

Web (React 19):

```sh
npm install persona-avatar motion
```

## Use

```tsx
// React Native (needs a GestureHandlerRootView around the app)
import { useSharedValue } from 'react-native-reanimated';
import { Persona, PersonaJoystick } from 'persona-avatar';

const x = useSharedValue(0); // -1 left … 1 right
const y = useSharedValue(0); // -1 up … 1 down

<Persona x={x} y={y} expression="thinking" size={300} />
<PersonaJoystick x={x} y={y} />
```

```tsx
// Web
import { useMotionValue } from 'motion/react';
import { Persona, PersonaJoystick } from 'persona-avatar/web';

const x = useMotionValue(0);
const y = useMotionValue(0);
```

`PersonaStage` is both in one card. `Persona` only reads `x` and `y`, so anything can steer it: a scroll position, a gyroscope, the cursor. Its chest fades out through an alpha mask, so it sits on any background.

`expression` is one of `neutral`, `happy`, `surprised`, `sad`, `annoyed`, `sleepy`, `curious`, `thinking`, `listening`, `speaking`, `loading`, `notify`, `asleep`, `alert` (`EXPRESSION_NAMES`), or a `FacePose` of your own: per eye `open`, `size`, `smile`, `inner` and `outer` (lids slanted toward or away from the nose) and `flat` (a level lid), plus `glow`, head `tilt` and `nod`, `lookX`/`lookY`, and a `pulse` at `rate` per second. Start from `EXPRESSIONS.neutral` and change what you need. `blinkLeft` and `blinkRight` (0 to 1 values) wink an eye on top of any expression.

| Export                        | What it is                                                                                                        |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `Persona`                     | The character. Props: `x`, `y`, `expression`, `blinkLeft`, `blinkRight`, `size`, `idle`, `palette`, `at`, `seed`. |
| `PersonaJoystick`             | The pad and knob. Writes `x` and `y`. Haptic tick at the edge; arrow keys on the web.                             |
| `PersonaStage`                | Both, in a card.                                                                                                  |
| `EXPRESSIONS`, `mixFace`      | The built-in poses, and the blend between two.                                                                    |
| `lightPalette`, `darkPalette` | Colours (`PersonaPalette`), from the aura to the joystick. Pass a partial one as `palette`.                       |
| `tintPalette`                 | A whole palette from three colours (`{ head, body, aura }`), shifted in OKLCH so the shading holds.               |
| `toSvg`                       | One moment as a standalone SVG string, for an image, an email or a server.                                        |
| `createPlayer`, `sceneAt`     | The animation as a pure clock: the same input and seed give the same frame at the same time.                      |

`at` (seconds) freezes `Persona` at one exact moment of its animation, the same on every device and every render: use it for thumbnails, posters and tests. `seed` picks where its idle glances go.

Reduce motion turns the floating, breathing, blinking, glancing and pulsing off, and expressions change at once; the springs that follow the stick stay, because the person causes them.

## How it works

The head is a 3D egg: round above its middle, tapering to a rounded chin pushed forward of the skull. Each frame its points are turned and projected with perspective, and its outline is the hull of them. The eyes sit on its surface, so they squash and slip round the edge as it turns. The body is flat on purpose. `src/core/scene.ts` is one pure function from the stick, the expression and an idle clock to a handful of SVG paths, shared by both entries: Skia draws them on React Native (GPU blur, masks and gradients on the UI thread), SVG on the web. The design is in [`docs/design.md`](https://github.com/VanitasCaesar1/persona/blob/main/docs/design.md).

MIT. The original design is by [alanomrv](https://x.com/alanomrv), who made it in Rive ([the clip](https://x.com/alanomrv/status/2130294575193641092)). Persona rebuilds the idea in code so it can ship in React Native and web apps.

The studio's exact frames and script were inspired by [bloub](https://github.com/jeremy-prt/bloub) (MIT); none of its code is in this package.
