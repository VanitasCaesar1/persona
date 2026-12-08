# Persona: a 3D head on a 2D body, driven by one joystick

- **Status:** Proposed 2026-12-08; moved out of tabcn into its own repo 2026-12-09. Not yet reviewed with EGM.
- **Package:** `persona-avatar`, in `packages/persona-avatar`. Not published yet.
- **Site:** `site/` (Vite + React, static), deployed to https://vanitascaesar1.github.io/persona/ on every push to `main`.

## Why

Every AI product ships a glowing orb or a blob; Persona is the next step after both. The owner shared [a clip from alanomrv on X](https://x.com/alanomrv/status/2130294575193641092): an assistant with a **3D head and a 2D body, both driven by one joystick**, made in Rive. It started inside tabcn and became its own project once it outgrew a tab-bar library.

The first build was drawn from the one-line description alone (X would not serve the page) and came out as a cartoon with a face. It was wrong; this document describes the rebuild from the clip.

## The reference, measured

From the 1600 × 1080 clip (the last seconds show Rive's editor):

- **A faceless mannequin on white.** An egg-shaped head with a pointed chin, 318 wide and 455 tall, then a long neck and sloped shoulders (830 wide) that fade into the page. No nose, mouth, ears or hair.
- **Colour is a soft gradient, shading 0.** The head runs mauve at the crown, coral at the eyes, orange, then yellow at the chin, with a pale rim round its edge. The neck is orange with light along its edges. The chest is lavender at the shoulders, periwinkle below, sage in the middle, and fades out at the bottom.
- **Two glowing white eyes**, 48 × 62 and 133 apart, a little below the head's middle. A blink turns each into a thin bar. Left and right blink separately (`lEyeBlink` 55, `rEyeBlink` 78 in the editor); there is a `smileEyes` and a `glow` (75) with a `glowWidth` (50).
- **A mesh head.** `segments` 32, `perspective` 1500. It turns with the stick; the chin swings sideways, the far eye is squashed against the edge and the neck leans after it. The body is flat and only shifts.
- **The joystick** is a small dark pad with a glowing dot.

## Decision

### 1. Not Rive

A Rive animation is a `.riv` file authored in Rive's editor, played by `rive-react-native` (a dev build, so not Expo Go). The owner chose to build it in code: Reanimated driving Skia (`@shopify/react-native-skia`, in Expo Go) on React Native, and SVG with Motion on the web. No `.riv`, no native module of our own. Skia was chosen over `react-native-svg` for its GPU blur, alpha masks and gradients, which the ethereal look leans on; `react-native-svg`'s filters draw on the CPU.

### 2. The head is a real 3D head, drawn flat

The head is an ellipse above its middle, tapering below it to a rounded point, with the chin pushed forward of the skull. That last part matters: a plain solid of revolution looks the same from every side, so turning it moved only the eyes (the first rebuild's mistake). With the chin in front, a turn swings it sideways, as in the clip. On every frame its points are turned by yaw (up to 30°), pitch and roll about the top of the neck, projected with perspective 1500, and the head's outline is the hull of those points, its corners rounded (Chaikin) so the chin never kinks. A turn also rolls the head a little, so the chin leads, as in the clip, and slides it 40 units over the neck. The eyes are pills placed on the surface by longitude and height, so they slide, squash and slip round the edge as it turns.

The body is flat: the neck and shoulders are one shape that shifts, leans, breathes and rises with the stick. The neck's top follows the head.

The gradients are in the shape's own units, so the colours travel with it. The whole drawing is painted through an alpha mask that eases the chest out to nothing (`MASK` and the `fade` gradient), so it melts into whatever is behind it: a white page, a dark one, a photo.

### 3. Expressions

The clip's Rive panel has `lEyeBlink`, `rEyeBlink`, `smileEyes`, `glow` and `glowWidth`. An earlier build took the last three as separate 0 to 1 props; that gave a smile and not much else, and the owner asked for better controls and expressions. Now `Persona` takes one `expression`: a built-in name or a `FacePose`.

A `FacePose` is a few numbers per eye and a few for the face:

| Field            | Does                                                                                                                    |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `open`, `size`   | Per eye: how tall (above 1 wide open) and how big.                                                                      |
| `smile`          | Per eye: the eye bends into a thick arch with rounded ends.                                                             |
| `inner`, `outer` | Per eye: a straight lid cuts the top off, lower toward the nose (cross) or the outer corner (sad).                      |
| `flat`           | Per eye: a level lid (sleepy, sceptical). The lid never goes below the eye's bottom.                                    |
| `glow`           | The light round the eyes and on the face.                                                                               |
| `tilt`, `nod`    | Head roll and pitch, added to the stick's.                                                                              |
| `lookX`, `lookY` | Where the eyes look within the face, added to the stick's.                                                              |
| `pulse`, `rate`  | A pulse of glow, eye size and a tiny nod, at `rate` per second. Two sines out of step, so a fast pulse reads as speech. |

Ten built in: `neutral`, `happy`, `surprised`, `sad`, `annoyed`, `sleepy`, `curious` (one eye wide, one half shut), and an assistant's `thinking` (looking up and away, slow pulse), `listening` and `speaking` (fast pulse). A change blends from wherever the face is to the new pose on its own spring (230/21, a touch of overshoot). The pulse's clock advances at the blended rate, so a change of rate never jumps. `blinkLeft` and `blinkRight` stay as 0 to 1 values for winks, on top of any expression.

The eyes also slide ahead of the head by up to 0.26 radians when the stick moves fast, so they get there first.

### 3a. The look

Kept to the clip: no outlines anywhere. The head's edge melts into a pale tint (a radial gradient), the chin's yellow climbs a little up the jaw, a coral light on the face follows the eyes (a patch of the head's surface, clamped to the side that faces us), and each eye has its own soft oval of light, blurred. The body's fills are blurred a little (σ 1.5) and its edge light is one inset stroke blurred hard (σ 9): a glow along the neck and shoulders that dies out by the chest, never a line.

### 3b. Ethereal

The owner asked for it to feel ethereal. Four things, all in the shared scene so both renderers get them:

- **An aura:** an oval of eased radial light behind the head, centred low on the face so it fades out inside the drawing. Coral-pink on a light page; violet on a dark one, where coral turns maroon.
- **Drift:** an idle clock (`drift`, in seconds) floats the head 6 units every 6.4 s and sways it on a 9.7 s cycle, out of step so it never visibly repeats.
- **Motes:** six specks of light rise past the head in their own lanes and clocks, swelling in and shrinking away, always outside its outline.
- **The mask fade** above, so it dissolves instead of ending.

The idle clock stops when `idle` is off or motion is reduced.

### 4. One joystick, three speeds

The input is two numbers, `x` and `y`, each −1 to 1 (right and down are positive). Three springs follow them at different speeds:

| Layer | Spring                   | Does                                                                          |
| ----- | ------------------------ | ----------------------------------------------------------------------------- |
| Eyes  | stiff, critically damped | Slide across the face ahead of the head.                                      |
| Head  | medium, slight overshoot | Yaw up to 30°, pitch 21° up and 16° down, a chin-leading roll.                |
| Body  | soft, overshoots         | Shifts, tilts and breathes. The neck is pulled between the head and the body. |

At rest it breathes, blinks and drifts. Reduce motion turns all of it off; the springs stay, since the person is causing them.

### 4a. Between inputs (added in 0.2)

The springs only answer the stick, so a held stick used to mean a frozen stare. `src/core/attention.ts` is a pure, seeded stepper both renderers advance once a frame (`stepAttention(state, x, y, dt, alive)`):

- **Glances.** After 2.2 s with the stick still, the eyes glance: mostly small looks round the point they were given (eyes only), about one in four a look away (sideways and a little up, with the head taking 35% of it and a blink on the way out and back). Each holds 0.5 to 1.6 s, with 1.6 to 4.2 s between. Any movement of the stick drops the glance at once. Only when `idle` is on.
- **A blink with a big jump.** Stick travel over 0.95 within about a quarter second (a decaying sum) brings one quick blink, at most once per 1.3 s, the way people blink with a large eye movement. Slow steering never does. The first frame only learns where the stick starts, so mounting off-centre is not a jump.
- **Arcing turns** (in `computeScene`). While the head is ahead of the body, mid-turn, it leans further into the turn (up to 0.09 rad) and the chin dips (up to 0.07 rad); both settle as the body catches up. No new input: it reads the gap between the head and body springs, which is large only mid-turn, so a held glance does not tilt the head.

The glance is added to the stick before the eye and head springs (the eyes take all of it, the head `follow` of it), so glances move on the same springs as everything else. Reduce motion turns glances and these blinks off.

### 4b. The joystick (refined in 0.2)

The pad is a shallow well with a dotted ring at the knob's reach and a tick at each of the four ways, instead of a full crosshair. The knob is larger (20% of the pad), domed, with a contact shadow; a tether runs from the middle to it, and its glow brightens with distance, so the direction reads at a glance. It swells a little while held. On the web a press no longer starts a text selection when the drag leaves the pad, and focuses the pad without a focus ring so the arrow keys still work; on React Native a touch near a corner starts the knob at its reach, not beyond it.

### 5. Public API

The same names on both entries:

- `Persona`: draws it. Takes `x` and `y`, `expression`, and `blinkLeft`/`blinkRight` (Reanimated `SharedValue<number>` on React Native, Motion `MotionValue<number>` on the web), so it can be driven by the joystick, a scroll position, a gyroscope or a mouse.
- `PersonaJoystick`: the dark pad and glowing dot. Writes `x` and `y`. The dot springs back to centre. Screen readers adjust it. Haptic tick at the edge on a phone; arrow keys on the web.
- `PersonaStage`: both, with their own values.
- `EXPRESSIONS`, `EXPRESSION_NAMES`, `mixFace`, and the types `PersonaExpression`, `FacePose`, `EyePose`.
- `lightPalette`, `darkPalette`, `PersonaPalette`, and `tintPalette` (0.3).
- `createPlayer`, `stepPlayer` and `toSvg` (0.3): exact frames and SVG output.

### 6. Layout in the package

`src/core/` is pure TypeScript both entries use: `scene.ts` turns the stick (as the eyes, head and body see it), the blinks, the blended expression, the pulse's phase and `breath` into path strings (`computeScene`); `layers()` and `gradients()` say how they are painted. `expressions.ts` holds the poses and `mixFace`. The renderers only map those lists to elements. Every function carries a `'worklet'` directive, so Reanimated can call it on the UI thread; on the web it is a plain function.

### 7. Not built

- A real Rive file, or a `.riv` export.
- `glowWidth`: the halo's width is fixed; only its strength is a control.
- A mouth. The clip's head has none, and the expressions are all in the eyes and the head's tilt.
- Speech and lip sync, and more than one character.
- A native example app; the site's live demo is the web build.

### 8. States with motion, exact frames, colours of your own, and a studio (0.3)

The owner set the bar with [bloub](https://github.com/jeremy-prt/bloub) by Jérémy (MIT): a recreation of another avatar that is a tool people use, not a page they look at. What makes it good, and what we take as rules of our own (no code, assets, layout or names taken from it in the package or the studio):

1. **The drawing is a function of time.** Their engine samples any moment exactly, so thumbnails, a board of every state and exports all match the live figure. Ours: a deterministic **player** in `core/player.ts` steps everything the live renderer animates (the three stick springs, the expression's spring, the lids, glances, blinks, breathing, drift and the pulse) at a fixed step from a seed. `<Persona at={seconds}>` draws one exact moment with no animation loop; exports step the same player frame by frame.
2. **Some states move on their own.** Four new expressions carry an effect, drawn by `computeScene` as two new paths (`orbitBack`, behind the head, and `extras`, in front), so both renderers get them through `layers()` with no renderer code:
   - `loading`: three dots circle the head on a tilted ring, passing behind it, and the eyes follow the leading one.
   - `notify`: a dot pings beside the head with a ripple, and the eyes and head turn toward it.
   - `asleep`: the eyes shut (`shut`), the head droops, the glow dims.
   - `alert`: the eyes go wide, the head snaps up on the face spring's overshoot and trembles (`shake`).
     The effects run on the pulse's clock (`phase`), so `SceneInput` keeps its shape. `FacePose` gains optional `orbit`, `ping`, `shut` and `shake` (0 when missing), so poses written for 0.2 still type-check. There are fourteen expressions; the first ten keep their order and keys.
3. **You can make it yours.** `tintPalette(base, { head, body, aura })` derives a whole palette from up to three colours, keeping the light the default one has: the crown paler, the colour strongest at the eyes, warmer and lighter to the chin; the chest a cool ramp of the body colour; the aura and motes from the aura colour. Done in OKLCH so lightness holds as the hue changes.
4. **What you make, you can take away.** `toSvg(input, palette, { size, background })` writes one moment as a standalone SVG string (gradients, blurs and the fade inline), for files, servers and rasterising.

**The studio** (`site/studio/`, its own page at `/persona/studio/`, linked from the notch). Its layout is ours, built from Persona's own pieces, not theirs:

- **Centre:** the figure on its stage, with the speech bubble showing the current line, the joystick under it and a transport (play, time).
- **Left, Look:** a colour field in the spirit of Arc's theme picker: a soft round pad of colour where you drag up to three points (head, body, aura), a glow slider and a row of presets; expressions as live thumbnails drawn with `at`; switches for idle, aura and motes; the background.
- **Right, Script:** an assistant's conversation as a list of beats (expression, a line, how long it holds, where it looks), each a bubble. Add, reorder (drag, or Alt with the arrows), delete with undo; start from a preset. It plays on the figure.
- **Export,** as a share sheet: PNG or SVG of this moment, GIF or MP4 of the script, at a chosen size and background. GIF and MP4 encoders load only when first used (`gifenc`, `mp4-muxer`; MP4 needs WebCodecs and is hidden without it).
- **Kept between visits** in `localStorage` (wrapped, so a private window still works). **Links:** `#face=<name>` opens on an expression, `#script=<data>` opens a shared script, `#board` shows every expression frozen side by side.
- **Phone:** the figure on top, Look / Script / Export as a segmented sheet below.

**The arrival:** the figure wakes with its eyes shut and opens them. In the studio it then glances left and right and settles; on the landing page it skips the glance, because the face already follows the pointer there. Reduce motion skips the arrival.

### 9. The pitch: an orb, a blob, then a face

The landing page's scroll pitch puts Persona next to what assistants ship today, in three beats: "Every AI ships a glowing orb." over a sphere, "Or a blob." as it melts into a blob, and "Give yours a face." as the blob dissolves into Persona. The blob is the real thing: [bloub](https://github.com/jeremy-prt/bloub) by Jérémy Perret (MIT), whose framework-free engine is vendored unchanged in `site/src/vendor/bloub/` with its licence and source commit, drawn by a React port of its Vue renderer (`site/src/bloub.tsx`). It plays bloub's own sequence from its resting ball each time its beat comes on screen, in the page's ink. bloub recreates the x.ai bot avatar; neither is affiliated with Persona. Only the site uses it; the package never imports it.

## Verification

- `bun run check`: Biome, `tsc` on the package and the site, 52 tests (`bun test`: the player giving the same frame however its time is chunked, the four moving states drawing finite paths, `toSvg`, `tintPalette`, glances, their reach and seeding, no glances when not alive, input ending a glance, one blink for a big jump and none for slow steering, the arcing turn, finite paths over the whole stick range and every expression, symmetry, the turn and slide, the chin leading, pitch, blinks and winks, the happy arch, wide and lidded eyes, lid slants, tilt and nod, the pulse, the blend, edge light inside the body, blooms round the eyes, both eyes on the face at a full turn, blur runs, eyes leading and the body lagging, breathing, drift, motes, the aura, and the mask fade), and the package build (bob).
- Web: the site built and driven in headless WebKit (Playwright) at desktop and phone sizes, light and dark, with no console errors and no sideways scroll.
- React Native: the Skia renderer type-checks and its worklets compile. **Not yet run on a simulator or phone**, and Android is untried. Check first: animated `SkPath` props, radial gradients on the non-square head and body, and blur cost per frame.
