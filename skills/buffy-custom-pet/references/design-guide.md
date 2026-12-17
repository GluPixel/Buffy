# Design guide: make a pet look finished

This guide is about taste and craft. The format rules are in `format.md`; the slot and state recipes are in `layers-and-slots.md`; the working animation has its own guide in `working-animation.md`.

## 1. What "finished" means

A finished pet looks like a character someone designed on purpose. It is not a base rig with a hat dropped on top. It has:

- **One clear silhouette.** At 100 px wide, you can tell what it is. Big shapes first: head, body, hat/hair, prop.
- **A readable face.** Eyes, brows and mouth show emotion in every state. The face is the first thing people look at.
- **2–4 signature details.** A gamer has a headset, a hoodie with a pixel heart, and a neon laptop. A knight has a plume, a tabard, and a sword. More than 4 details becomes noise.
- **Consistent line and colour.** Strokes are the same weight family, corners are rounded, colours come from one palette.
- **Depth.** Every big shape has an outline, a shade and a highlight. Flat single-colour shapes look like placeholders.
- **Life.** Small loops (breathing, blinking, pulsing lights, steam, swaying cloth, typing) make the pet feel alive.
- **A real working animation.** The pet codes on a laptop or code screen. It does not read a newspaper.

## 2. Design sheet (write this first)

Before you draw, write a short design sheet:

```
Name: Pixel Gamer
Id: pixel-gamer
Description: A cheerful gamer in a blue hoodie and glowing headset who codes on a neon laptop.
Base rig: old-buff
Signature details: teal gaming headset, blue hoodie with pixel heart, neon coding laptop
Palette:
  standard: body #f2c49b, shade #cf946c, outfit #4b5fc7, white #fff9f2, ink #2a1e36
  extra: hair #2b1f3f, hoodie #2f5fe0, neon #5ff2cf, heart #ff6b86, ...
Hide: hat, band, face, mid, back, worldFront, blush
Accessories: gamer-hair, gaming-headset, gamer-hoodie, coding-laptop
Layers: hair-back, brows-* (6), nose, cheeks, mouth-* (7), effects (10)
States: idle calm, greeting wave, thinking dots, working laptop + focused brows, ...
```

The design sheet keeps you from adding random layers. If a layer does not support a signature detail or a state, do not draw it.

## 3. Palette

### Standard keys vs extra keys

Standard keys are the rig's body colours. In custom colours mode (when the user picks Body/Outfit colours in Customize), the app replaces them:

`body`, `shade`, `outfit`, `gear`, `ink`, `white`, `pupil`, `blush`, `blushColor`, `flame`, `shadow`, `dust`.

`sleeve` always survives. Every other key is an **extra key** and always survives.

**Rule:** identity colours (hoodie blue, headset teal, hair purple, gold trim, laptop colours) go in extra keys. Only skin/base colours go in standard keys.

### A simple palette recipe

- **Base:** one main colour (body or outfit).
- **Shade:** 15–25% darker, slightly more saturated.
- **Highlight:** 20–35% lighter, slightly less saturated.
- **Accent 1:** a bright colour for lights, hearts, buttons (teal, pink, gold).
- **Accent 2:** a secondary accent for contrast (yellow, orange, sky blue).
- **Ink:** near-black with a tint of the base hue (not pure black).
- **White:** warm or cool off-white (not pure white).

Aim for 60% base, 25% shade/outline, 10% highlight, 5% accents. Too many bright colours look noisy.

### Contrast

- Dark outlines on light fills, light highlights on dark fills.
- Text and code on screens need high contrast: bright cyan/yellow/pink on a very dark blue background.
- Check both modes: in custom mode the body/outfit colours change, so extra-key details must still look good against the new colours.

## 4. Line and shape

- **Strokes:** 2–3 for main outlines, 1.5–2 for details, 1–1.5 for tiny accents. Never go under 1.2 for anything that must read at app size.
- **Caps and joins:** `stroke-linecap="round"` and `stroke-linejoin="round"` on almost everything. Sharp corners look harsh next to the rig's rounded shapes.
- **Shapes:** rounded rectangles (`rx`), circles, capsules, soft curves. Avoid hard 90° corners unless the character is a robot or a box.
- **Shade:** one darker shape on the lower/right side, or a darker inner shape. Do not use gradients (not allowed).
- **Highlight:** one lighter stroke or ellipse on the upper/left side, opacity 0.35–0.75.
- **Pixel art:** if the character is pixel-themed, use small `<rect>` blocks on a consistent grid (for example 1.35 scale, 1-unit pixels). Keep the grid consistent across the whole accessory.
- **Text:** use `font-family="Arial, sans-serif"`, `font-weight="700"`, and keep it short. Text is allowed but it is tiny at app size; use it for labels, not for important detail.

## 5. Readability at app size

The pet is about 100 px wide on screen. The `small-sheet-<mode>.png` preview shows every state at that size. Check it.

- A detail smaller than 4–6 units (in the 300×300 space) disappears at app size. Make eyes, buttons, lights and props big enough.
- Thin strokes under 1.2 vanish. Use 1.5–2.5.
- Low-contrast details (dark blue on dark purple) vanish. Use a lighter or brighter colour.
- The working laptop screen must read as a screen at app size: a dark rectangle with 4–6 bright bars and a glowing edge. Tiny text is a bonus, not the main read.
- The silhouette must read without colour: hat, hair, headset, cape, prop.

## 6. The 14 states: acting guide

The rig sets the body pose. Your layers set the face and the effects. Cover all 14 states.

| State | App meaning | Rig pose | Face | Effects / props | Common mistakes |
|-|-|-|-|-|-|
| `idle` | Resting | Standing, arms relaxed | Calm brows, soft smile, open eyes | None (or a tiny idle detail) | Over-animated idle; too many effects. |
| `greeting` | Hello | Right hand waves high | Happy brows, smile | Wave lines near `handR` | Wave lines not following `handR`; mouth missing. |
| `thinking` | Thinking | Hand to chin, thought dots | Curious brows (one raised), flat mouth | Thought dots (rig draws them) | Adding your own dots on top of the rig's dots. |
| `working` | Coding | Head down, hands at chest | Focused brows, eyes down | Coding laptop or holo screen, coffee, live code | Newspaper/guitar/barbell/controller; four hands; screen covering eyes. |
| `running` | Busy/running | Leaning, speed lines, sweat | Focused brows, flat mouth | Speed lines, sweat drops | Speed lines that do not move; mouth missing. |
| `waiting` | Waiting | One hand out | Calm brows, small smile | Waiting dots | Dots that overlap the hand. |
| `needs-you` | Needs attention | Arms raised, splutter | Worried brows, frown | Alert marks, exclamation lines | Marks hidden behind raised arms; use `worldFront`. |
| `question` | Question | Head tilted, hand on chin, `?` | Curious brows, small "o" mouth | Question mark (rig draws it) | Face layers not using `hx+faceDx`. |
| `done` | Finished | Eyes closed, slight lift | Calm/happy brows, smile | Sparkles | Sparkles covering the face. |
| `celebrate` | Success | Arms up, jumps, notes/sparkles | Happy brows, big grin | Confetti, notes, stars | Confetti too dense; face covered. |
| `stuck` | Error/stuck | Worried, sweat, speech bubble, squash | Worried brows, frown | Sweat drops, error bubble | Bubble cut off at the top; use `idleTop`/`preview`. |
| `asleep` | Sleeping | Sitting, eyes closed | Calm brows, small "o" mouth | Zzz loop | Zzz not looping; mouth missing. |
| `poked` | Poked | Wide/flat, arms out, `!` | Alert brows, yell mouth | Exclamation marks | Face stretched wrong; use tokens. |
| `dragged` | Dragged | Dangling, body rotated, arms up | Worried brows, frown | Whoosh lines | Whoosh lines rotating with the body; use `worldFront`. |

### Face construction

If you hide `"face"` (old-buff), you own the whole face. Draw:

- **Brows:** two short strokes or leaves at `hx+faceDx ± 19.5`, `eyeY - 21` (adjust per state). Stroke 2–3.5, round caps, opaque. Mirror with `scale(-1 1)`.
- **Eyes:** the rig draws the eyes (white + pupil) unless you hide them (you cannot hide eyes with `hide`; the rig always draws them). If you want different eyes, cover them with your own eye whites and pupils in `head`. Most pets keep the rig eyes and add brows, nose, cheeks and mouth.
- **Nose:** a small ellipse or dot at `hx+faceDx`, `eyeY+12` (for old-buff, `eyeY+12` is around the nose area; adjust to the rig).
- **Cheeks:** two soft ellipses at `hx+faceDx ± 27`, `eyeY+18`, opacity 0.5–0.8.
- **Mouths:** at `hx+faceDx`, `eyeY+35` (old-buff). Smile: `M hx-6,eyeY+34 Q hx,eyeY+40 hx+6,eyeY+34` with stroke 2.8. Flat: `M hx-5,eyeY+36 H hx+5`. Frown: `M hx-6,eyeY+39 Q hx,eyeY+33 hx+6,eyeY+39`. Small "o": ellipse `rx=3.2 ry=4`. Grin: filled path with tongue. Yell: tall open ellipse with tongue. Focus: small tongue-out or flat line (covered by the laptop in working).
- **Covering the rig mouth:** if you keep the rig face (buffy/rocker/doc/chef), the rig smile still shows. Cover it with an opaque shape in the body colour at `mouthY`, then draw your mouth on top. Or hide `face` (old-buff) and draw everything.

Always use `hx+faceDx` (not `hx`) so the face follows the head in `question` and `chef` `stuck`.

## 7. Accessory anatomy

A detailed accessory has six parts:

1. **Silhouette:** the main shape, anchored to tokens. Big and readable.
2. **Outline:** a 1.5–2.5 stroke in a darker shade.
3. **Shade:** one darker shape for depth (underside, inner edge, shadow).
4. **Highlight:** one lighter shape or stroke (top edge, glass shine, rim light).
5. **Accents:** 1–2 small details (lights, buttons, stickers, trim, stitches).
6. **Motion:** 1–2 animated details using `t` (pulse, blink, sway, steam, bounce).

### Worked examples in the library

- **`coding-laptop`** (`front`, `working`): glow, lid, screen, grid, title bar, window dots, file name, 5 code lines, cursor, progress bar, sticker, lid highlight, deck, deck highlight, 3 keyboard rows, spacebar, power LED, bottom glow, 2 typing paws (sleeve, paw, 3 toes, highlight), mug (handle, body, highlight, 2 steam curls). 30+ shapes, 8 animated details.
- **`holo-code-screen`** (`front`, `working`): glow, projector beam, translucent screen, top highlight, window dots, file name, "build ok" pill, 5 code lines, cursor, progress bar, scanline, keyboard strip, key rows, spacebar, bottom glow, 2 typing paws, floating chip, sparkle. 35+ shapes.
- **`gaming-headset`** (`hat`, all states): headband, neon strip, inner highlight, top cushion, mic boom (2 strokes), mic capsule, mic highlight, mic LED, 2 ear cups (outer, inner, neon glow, neon bar, 2 screws each). 20+ shapes, pulsing neon and mic LED.
- **`gamer-hoodie`** (`torso`, all states): squircle body, shoulder highlight, pocket, pocket seams, hood collar, 2 swaying drawstrings, 2 aglets, pulsing pixel heart. 12+ shapes.
- **`top-hat`**, **`cape`**, **`scarf`**, **`round-glasses`**: simpler accessories; good starting points for hats, cloth and face wear.

### Anchoring rules

- Head wear: `hx`, `headTop`, `eyeY`, `headBottom`. The `hat`/`headBack`/`head` slots tilt with the head.
- Torso wear: `tx`, `torsoTop`, `tw`, `th`. The `torso`/`mid`/`front`/`back` slots follow the body.
- Held props: `handL`, `handR` (`.x`, `.y`), `shoulderL`, `shoulderR`.
- Screen-space effects: `worldFront`/`worldBack` use raw coordinates around the pet (x 0…200, y 0…180), not tokens.
- Never bake idle numbers (like `x="64"`). Use `tx-tw*0.5` so the prop follows every pose.

### Layering rules

- Accessories draw first, then inline layers, in list order. Later layers are on top.
- A held prop in `front` draws after the rig arms. If you add your own hand cover, put it after the prop.
- A prop that should sit behind the arms goes in `mid` or `torso`.
- Effects go in `worldFront` (top) or `worldBack` (behind).
- If a prop is hidden by the rig's arm, move it to `front` or `worldFront`.

### State variants

- Use `states` to show a prop only when it makes sense (laptop in `working`, confetti in `celebrate`).
- Use `except` to hide a prop in specific states.
- For a reusable accessory, keep it state-agnostic (all states) unless it is a working prop. Working props use `states: ["working"]`.
- If a prop needs different geometry in different states, split it into two layers with different `states`.

### Saving reusable parts

When a layer could be worn by another pet:

```bash
node scripts/pet.cjs part my-pet.json my-layer my-part --name "My Part"
```

- `id` must be lowercase letters, numbers, `-`, `_` (max 40).
- Give every colour a key in `colors` so other pets can override it.
- Test the part on at least two rigs (for example `old-buff` and `doc`).
- Do not include pet-specific palette keys that another pet may not have; define defaults in `colors`.
- Parts that use `{{body}}`, `{{shade}}`, `{{outfit}}`, `{{white}}` inherit the pet's colours; that is good for hands, sleeves and skin.

## 8. Animation principles

- `t` is time in milliseconds. It is the same for all layers in a frame.
- Use `sin(t/period)` for back-and-forth motion (bounce, pulse, sway, steam).
- Use `(t/period + offset) % 1` for one-way loops (typing lines, scanlines, progress, falling particles).
- Periods: 1.5–3 s for slow loops (glow, steam, progress), 0.6–1.2 s for small bounces (paws, buttons), 0.5–0.9 s for blinks.
- Amplitudes: 0.5–2 px for bounces, 0.05–0.15 for opacity, 1–3° for rotation.
- Stagger paired motions with a phase offset (`sin(t/110+1.8)`) so left and right do not move in lockstep.
- Do not animate everything. Pick 1–2 details per accessory and 2–4 details for the working prop.
- Do not use fast flashing (periods under 0.3 s) or large jumps. They look broken and can be uncomfortable.
- Check the filmstrip: 8 frames over 2.4 s should show clear, smooth change.

## 9. QA rubric

Run:

```bash
node scripts/pet.cjs check <pet>.json --strict
node scripts/pet.cjs render <pet>.json --out previews
```

Then view the images and score each line:

- [ ] **Sheet:** all 14 states present, no missing mouths, no floating hats, no stray rig props.
- [ ] **Working:** laptop/code screen visible, focused brows, typing paws, live code, no newspaper/knife/guitar/barbell/controller.
- [ ] **Working strip/GIF:** code grows, cursor blinks, paws bounce, glow/steam moves, no jumps or clipping.
- [ ] **Idle zoom:** face, hair, headset/hat, outfit details are clean; strokes consistent; no gaps.
- [ ] **Small sheet:** pet reads at app size; signature details visible; working laptop reads as a screen.
- [ ] **Default mode:** own palette looks right.
- [ ] **Custom mode:** standard keys changed, extra-key identity colours survived, contrast still good.
- [ ] **Bounds:** nothing clips at the screen edge; props inside x 30…170.
- [ ] **Coverage:** every state has the layers it needs (check the coverage table from `check`).
- [ ] **Parts:** reusable layers saved with `part` and tested on a second rig.

If any line fails, fix it and render again. Do not ship a pet you have not viewed.

## 10. Common defects

| Symptom | Cause | Fix |
|-|-|-|
| Coat corner sliver | `<rect>` torso | Use the exact squircle path (`pet.cjs path`). |
| Hat floats in `question`/`greeting` | Baked idle numbers | Anchor to `headTop`; brim 3–10 below the headband. |
| Glasses off in chef `stuck` | Uses `hx` | Use `hx+faceDx`. |
| Two mouths | Rig smile shows through | Cover `mouthY` or hide `face` (old-buff). |
| Colours change in custom mode | Identity colour in a standard key | Move it to an extra key. |
| Layer missing in a state | `states` typo or missing default | Cover all 14 states; check the coverage table. |
| Prop misses the waving hand | Anchored to fixed numbers | Anchor to `handL`/`handR`; split states. |
| Rig head shows through a custom head | No head capsule | Draw the head capsule in `hat` with an extra `fur` key. |
| Prop hidden behind the arm | Wrong slot | Use `front` (after arms) or `worldFront`. |
| Unreadable at app size | Thin strokes, tiny shapes | Strokes ≥ 1.5–2, shapes ≥ 4–6 units; check `small-sheet`. |
| Speech bubble overlaps a tall hat | `idleTop` too low | Set `idleTop` to the tallest idle top; adjust `preview`. |
| Layer vanishes | Token typo or forbidden tag | Check token names; any token error drops the whole layer. |
| Working animation looks dead | No motion | Add 2–4 slow loops. |
| Working animation looks jittery | Fast periods, big amplitudes | Periods ≥ 1.5 s, amplitudes ≤ 2 px. |
