---
name: buffy-custom-pet
description: Design and build custom pets (characters) for the Buffy desktop pet app. Use this skill whenever the user asks to create, design, build, make, edit, fix or recreate a custom pet, character, mascot, avatar, outfit or look for Buffy — for example "make me a knight / wizard / cat / dragon / robot / gamer pet for Buffy", "design a custom character for my Buffy desktop pet", "add or fix a hat, cape, glasses, coat, laptop or prop on my pet", "make the working/coding animation better", or when working with Buffy pet JSON files (custom:<id>, %APPDATA%\Buffy\pets). It gives the rigs, palette rules, hide list, SVG layer slots, token geometry, a detailed reusable parts library, a toolkit with real-engine previews (state sheets, app-size previews, working filmstrips and GIFs), a working/coding animation spec, an accessory design guide, QA checklist and worked examples.
---

# Make a custom Buffy pet

A custom pet is one JSON file: a base rig, a palette, a `hide` list, and token-driven SVG layers. The app saves it as `custom:<id>` and shows it in **Customize Buffy… → Type → pet card**.

**The goal is a finished cartoon character, not a recolored rig.** A good pet has a clear silhouette, a readable face, 2–4 signature details, and a `working` animation that clearly shows the pet coding. Users see the `working` state with the **"Coding…"** badge more than any other state. A pet that reads a newspaper, lifts a barbell, or plays a controller in `working` is not finished.

## Quality bar

Check every pet against these rules before you ship it:

| Area | Bar |
|-|-|
| Silhouette | The pet reads as one character at 100 px wide. Signature details (hat, hair, headset, cape, prop) are visible in the app-size preview. |
| Face | Eyes, brows and mouth are readable and show emotion in all 14 states. Hide the rig face (`"face"`) and draw your own, or keep the rig face and add to it. |
| Working | The `working` state shows coding: a laptop, keyboard, code screen or terminal, with focused eyes, typing hands and live code. Never leave the rig's newspaper, guitar, barbell, clipboard or controller as the coding animation. |
| Detail | Each major accessory has 4+ parts: silhouette, outline, shade, highlight, 1–2 accents, and 1–2 animated details. Flat single-shape props look unfinished. |
| Palette | 1 base + 1 shade + 1 highlight + 1–2 accent colours. Identity colours go in extra palette keys so they survive custom colours mode. |
| Line | Consistent strokes (1.5–2.5 for details, 2–3 for outlines), round caps and joins. No hairline strokes under 1.2. |
| States | All 14 states work. No missing mouths, floating hats, stray rig props, or layers that vanish. |
| Modes | Both colour modes look right: own palette (`default`) and custom picked colours (`custom`). |
| Bounds | Pet art stays inside x 30…170, y −60…185. Effects stay inside x −45…245, y −85…205. Nothing clips at the screen edge. |
| Motion | Animation loops smoothly with `t`: periods 1.5–3 s, small amplitudes (1–4 px), no jitter, no fast flashing. |
| Reuse | Check the library first. Save new reusable parts back with `pet.cjs part`. |

## Workflow

### 1. Plan the character (one short design sheet)

Write this down before you draw:

- **Name, id, one-line description.**
- **3 signature details** (for example: teal headset, blue hoodie with pixel heart, neon laptop).
- **Base rig** (see step 3).
- **Palette**: standard keys + extra identity keys.
- **Hide list**.
- **Accessories** from the library + new layers to draw.
- **State plan**: what changes in each of the 14 states, especially `working`.

### 2. Check the library and installed pets first

```bash
node scripts/pet.cjs list
```

This shows built-in accessories, library parts, installed accessories and installed pets. Reuse parts with `"accessories": ["coding-laptop"]` or override colours with `{"use":"coding-laptop","colors":{"laptopBody":"#2f5fe0"}}`. Read installed pets in `%APPDATA%\Buffy\pets\*.json` for layer ideas.

### 3. Pick the rig

`old-buff` is the best base for custom pets with a custom `working` animation: the hands rest at chest height, and `hide: ["mid","back"]` removes the newspaper cleanly. `doc` works with `hide: ["mid"]`. `chef`, `rocker` and `buffy` have built-in working poses (knife, guitar, barbell) that look odd with a laptop; use them only if you hide their working parts and accept the pose. See `references/working-animation.md` for the full table.

### 4. Build the look

- Start with `node scripts/pet.cjs new <id> --base old-buff` (or write the JSON by hand).
- Use tokens, never baked idle numbers: `hx`, `headTop`, `eyeY`, `mouthY`, `faceDx`, `tx`, `torsoTop`, `tw`, `th`, `handL`, `handR`, `shoulderL`, `shoulderR`, `t`.
- Torso clothes use the exact squircle path from `node scripts/pet.cjs path`. Head art uses the head capsule from `node scripts/pet.cjs path --head` in the `hat` slot.
- Draw the face: hide `"face"` and add brows, eyes (if needed), nose, cheeks and mouths for all 14 states. Cover the rig mouth with an opaque shape if you keep the rig face.
- Add hair, hat, outfit and accessories. Use the slots in order: `worldBack`, `back`, `headBack`, `hat`, `head`, `torso`, `mid`, `front`, `worldFront`.
- Keep the palette to 1 base + shade + highlight + 1–2 accents. Put identity colours in extra keys.

### 5. Build the working animation (the most important state)

Use the `coding-laptop` accessory (or `holo-code-screen`) and make it yours:

```json
{
  "base": "old-buff",
  "hide": ["hat", "band", "face", "mid", "back", "blush"],
  "accessories": ["coding-laptop"]
}
```

- The laptop sits in `front`, covers the rig hands, and draws its own typing paws on top.
- The screen shows live code: lines grow, the cursor blinks, the progress bar moves, the glow pulses, the mug steams.
- Add focused brows and eyes that look down at the screen. The laptop covers the mouth, so the brows and eyes do the acting.
- Keep the laptop inside x 30…170. The deck spans `tx ± tw*0.64`; the mug ends at `tx + tw*0.64 + 10.5`.
- If you draw your own working prop, follow the geometry and timing in `references/working-animation.md`.
- Do not use `game-controller` for the coding state. A controller is only for a pet whose job is gaming, and even then a coding laptop is the safer default for the app's "Coding…" badge.

### 6. Build the other 13 states

Use state-specific layers (`states` / `except`) for brows, mouths and effects. Cover all 14 states. See the state table in `references/design-guide.md` and the recipes in `references/layers-and-slots.md`.

### 7. Render and LOOK

```bash
node scripts/pet.cjs render <pet>.json --out previews
```

This validates the pet with the real app rules and writes:

- `<state>-<mode>.png` — 600×600 full-size state images.
- `idle-zoom-<mode>.png` — close-up of the idle face.
- `sheet-<mode>.png` — all 14 states in one image.
- `small-<state>-<mode>.png` and `small-sheet-<mode>.png` — app-size previews (about 100 px wide pet).
- `strip-working-<mode>.png` — 8-frame filmstrip of the working animation.
- `working-<mode>.gif` — animated GIF of the working state.

**Open the images and look at them.** Check the sheet, the idle zoom, the working strip/GIF, the small sheet and both modes. Fix what looks wrong and render again. Do not claim a look you did not view.

### 8. Save reusable parts

If a layer could be worn by another pet (hat, cape, coat, prop, headset, laptop, badge), save it:

```bash
node scripts/pet.cjs part <pet>.json <layer-id> <part-id> --name "Label"
```

This writes `library/<part-id>.json`, installs it to `%APPDATA%\Buffy\pets\accessories\`, and replaces the layer with the accessory id. Test the part on at least two rigs before you call it done.

### 9. Install and report

Copy the pet to `%APPDATA%\Buffy\pets\<id>.json`. Buffy hot-reloads it. Select it in **Customize Buffy… → Type**. Report what you checked: images viewed, 14 states, both modes, working strip/GIF, parts saved. Never claim a look you did not see.

## Working animation spec (short version)

The app shows **"Coding…"** while FreeBuff works. The pet must look busy coding.

| Base rig | Built-in working animation | What to hide | Verdict |
|-|-|-|-|
| `old-buff` | Newspaper in `mid`, leaning prop in `back` | `mid`, `back` | **Best.** Hands at chest, clean replacement. |
| `doc` | Clipboard in `mid`, pen hand in `front`, sweat in `worldFront` | `mid` (add `front` if the pen peeks out) | Good. The laptop covers the pen hand. |
| `chef` | Knife hand in `front`, cutting board + veggies in `worldFront` | `front`, `worldFront` | Usable, but hiding `front` removes rig props in other states. |
| `rocker` | Guitar in `mid`, sound lines in `worldFront`; headbanging pose | `mid`, `worldFront` | Avoid for coding pets. The pose looks odd with a laptop. |
| `buffy` | Deadlift barbell (`mid`, `front`, `worldFront`); hands lift 32 px; strained eyes | `mid`, `front`, `worldFront` | Avoid for coding pets. The workout face looks odd with a laptop. |

**The coding-laptop recipe:**

- Slot `front`, `states: ["working"]`.
- Screen top just below the eyes (`torsoTop - th*0.31`), screen bottom at `torsoTop + th*0.42`, deck at `torsoTop + th*0.40 … +0.70`.
- Deck spans `tx ± tw*0.64` to cover the rig hands; typing paws at `tx ± tw*0.27`, `torsoTop + th*0.515`.
- Code lines grow with `(t/3200 + offset) % 1`; cursor blinks with `sin(t/130)`; progress bar with `sin(t/520)`; glow with `sin(t/420)`; steam with `sin(t/360)`.
- Typing paws bounce with `0.8*sin(t/110)` and `0.8*sin(t/110+1.8)`.
- Add focused brows (`states: ["working"]`) and eyes that look down (the rig's working pose already looks down).

See `references/working-animation.md` for the full spec, alternatives (`holo-code-screen`, tablet + stylus, dual monitors, robot arm) and QA.

## Accessory design (short version)

A detailed accessory has:

1. **Silhouette** — the big shape, anchored to tokens.
2. **Outline** — 1.5–2.5 stroke in a darker shade.
3. **Shade** — one darker shape for depth.
4. **Highlight** — one lighter shape or stroke.
5. **Accents** — 1–2 small details (lights, buttons, stickers, trim).
6. **Motion** — 1–2 animated details using `t` (pulse, blink, sway, steam, bounce).

Rules:

- Anchor to tokens (`hx`, `headTop`, `eyeY`, `tx`, `torsoTop`, `tw`, `th`, `handL`, `handR`, `shoulderL`, `shoulderR`, `t`).
- Use `states` / `except` so props appear only when they make sense.
- Put props in `front` before hand covers; put effects in `worldFront`.
- Keep props inside x 30…170; keep effects inside x −45…245.
- Give every colour a key in `colors`; override per pet with `{"use":"id","colors":{...}}`.
- Test on at least two rigs. Save reusable parts with `pet.cjs part`.

See `references/design-guide.md` for the full guide and `library/` for worked examples (`coding-laptop`, `holo-code-screen`, `gaming-headset`, `gamer-hoodie`, `top-hat`, `cape`, `scarf`, `round-glasses`).

## The 14 states (acting guide)

| State | App meaning | What the pet should do |
|-|-|-|
| `idle` | Resting | Calm face, relaxed hands, gentle breathing. |
| `greeting` | Hello | Happy brows, smile, wave with `handR` (rig waves). |
| `thinking` | Thinking | Curious brows, flat mouth, hand near chin, thought dots. |
| `working` | Coding | Focused brows, eyes on the laptop, typing paws, live code, coffee. |
| `running` | Busy/running | Focused brows, flat mouth, speed lines, sweat. |
| `waiting` | Waiting | Calm face, small smile, waiting dots. |
| `needs-you` | Needs attention | Worried brows, frown, alert marks, raised arms. |
| `question` | Question | Curious brows, small "o" mouth, question mark. |
| `done` | Finished | Calm/happy face, sparkles, closed eyes (rig). |
| `celebrate` | Success | Happy brows, big grin, confetti, notes, arms up. |
| `stuck` | Error/stuck | Worried brows, frown, sweat, error bubble. |
| `asleep` | Sleeping | Closed eyes (rig), small "o" mouth, Zzz. |
| `poked` | Poked | Alert brows, yell mouth, exclamation marks, arms out. |
| `dragged` | Dragged | Worried brows, frown, whoosh lines, dangling. |

Full acting notes and per-state layer ideas: `references/design-guide.md`.

## Toolkit

`node scripts/pet.cjs <command>` (Node.js; PNG/GIF previews need `sharp`):

| Command | What it does |
|-|-|
| `list` | Built-ins, library parts, installed accessories and pets. |
| `new <id> [--base rig] [--name N] [--desc D] [--out f]` | Scaffold a pet JSON with palette and torso layer. |
| `path [--head]` | Print the exact torso squircle path (or head capsule path). |
| `part <pet.json> <layer-id> <part-id> [--name L] [--no-install]` | Save a layer as a reusable accessory in the library and installed accessories. |
| `check <pet.json> [--strict]` | Validate and print state coverage, working-state checks and warnings. |
| `render <pet.json> [options]` | Validate and render previews with the real engine. |

Render options:

- `--out <dir>` — output folder (default `pet-preview-<id>`).
- `--states idle,working` — render only these states (default all 14).
- `--modes default,custom` — colour modes (default both).
- `--accessories <dir>` — extra accessory folder (replaces the default search paths).
- `--repo <dir>` — use the project engine and `sharp` (or set `BUFFY_REPO`).
- `--strip working` / `--anim working` — choose filmstrip/GIF states (`none` to skip).
- `--frames N` — filmstrip frames (default 8) / GIF frames (default 16).
- `--duration MS` — animation loop length (default 2400).
- `--no-strip`, `--no-anim`, `--no-small` — skip those outputs.

The engine comes from the project (`--repo` / `BUFFY_REPO`) or the installed app (`%LOCALAPPDATA%\Programs\Buffy\resources\app.asar` / `BUFFY_ASAR`).

## Golden rules

- **Reuse, then invent.** Check `pet.cjs list` and installed pets first. Save new parts back to the library.
- **Tokens, not numbers.** Tokens follow every pose and squash/stretch. Baked idle numbers break in other states.
- **The working state is the star.** A coding pet must show coding. Hide the rig's working prop and add a detailed laptop or code screen.
- **Look before you claim.** Only viewed images prove the look. View the sheet, idle zoom, working strip/GIF, small sheet and both modes.
- **Detail wins.** 4+ parts per major accessory, 1–2 animated details, consistent strokes, 1 base + shade + highlight + 1–2 accents.
- **Cover all 14 states.** No missing mouths, floating hats, stray rig props or invisible layers.
- **Stay in bounds.** Pet art x 30…170, y −60…185. Effects x −45…245, y −85…205.
- **Test both modes.** Standard palette keys change in custom colours mode; identity colours must be extra keys.

## Defects and fixes

| Symptom | Cause | Fix |
|-|-|-|
| Pet reads a newspaper in `working` | `old-buff` `mid` not hidden, no working prop | Add `"mid","back"` to `hide`, add `coding-laptop` or your own working layer. |
| Knife/guitar/barbell peeks out in `working` | Rig working prop not hidden | Hide the rig's working parts (table above) or cover them with your prop. |
| Working prop floats or clips | Baked numbers or too wide | Anchor to `tx`/`torsoTop`/`tw`/`th`; keep inside x 30…170. |
| Four hands in `working` | Custom hand layer + laptop typing paws | Remove the custom hand layer in `working` (the laptop covers the rig hands). |
| Laptop covers the eyes | Screen too high | Screen top at `torsoTop - th*0.31` or lower; keep eyes visible. |
| Mouth missing in a state | `face` hidden, no mouth layer for that state | Add a mouth layer for every state; check the coverage table. |
| Two mouths | Rig smile shows through | Cover `mouthY` with an opaque shape or hide `face` (old-buff). |
| Hat floats in `question`/`greeting` | Anchored to idle numbers | Anchor to `headTop`; brim 3–10 below the headband. |
| Glasses off in chef `stuck` | Uses `hx` instead of `hx+faceDx` | Use `hx+faceDx` (see `round-glasses`). |
| Colours change in custom mode | Identity colour in a standard key | Move it to an extra palette key. |
| Layer vanishes | Token typo or forbidden tag | Check token names; any token error drops the whole layer. |
| Prop hidden behind hand | Wrong slot/order | Put the prop in `front` before the hand cover, or use `worldFront`. |
| Unreadable at app size | Thin strokes, tiny shapes | Strokes ≥ 1.5–2, shapes ≥ 4–6 units; check `small-sheet`. |
| Speech bubble overlaps tall hat | `idleTop` too low | Set `idleTop` to the tallest idle top; adjust `preview`. |
| Working animation looks dead | No motion or too fast | Add 2–4 slow loops (code growth, cursor blink, paw bounce, glow, steam); periods 1.5–3 s. |

## Files

- `references/format.md` — schema, limits, colours, rigs, `hide`, tokens, geometry.
- `references/layers-and-slots.md` — slots, 14 states, torso/head paths, recipes.
- `references/design-guide.md` — art direction, palette, 14-state acting, accessory anatomy, animation, QA rubric.
- `references/working-animation.md` — full working/coding animation spec, rig table, laptop geometry, alternatives, QA.
- `library/` — reusable accessories (`coding-laptop`, `holo-code-screen`, `gaming-headset`, `gamer-hoodie`, `top-hat`, `cape`, `scarf`, `round-glasses`, `game-controller`).
- `scripts/pet.cjs` — toolkit.
- `examples/pixel-gamer.json` — worked gamer-coder pet.

Limits: `id` `[a-z0-9][a-z0-9_-]{0,39}`; `name` ≤ 24; `description` ≤ 140; SVG fragment ≤ 30000 chars; allowed tags `g path rect circle ellipse line polyline polygon text tspan`; no `defs`, gradients, filters, `clipPath`, `mask`, `image`, `use`, `style`, scripts or `url()`.
