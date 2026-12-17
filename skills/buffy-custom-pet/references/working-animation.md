# The working (coding) animation

The `working` state is the most important state in a Buffy pet. FreeBuff shows the **"Coding…"** badge while the agent works, and the pet plays its `working` animation the whole time. Users look at this state more than any other.

**Rule:** a coding pet must look like it is coding. A newspaper, a guitar, a barbell, a clipboard or a game controller is not a coding animation.

## What the engine does in `working`

The rig sets the pose; your layers add the character and the prop. The engine also adds a small idle bob (`dy`, `headTilt`, hand movement) so a prop anchored to tokens moves with the pet.

| Base rig | Built-in working prop | Pose | Hide to replace it | Verdict |
|-|-|-|-|-|
| `old-buff` | Newspaper in `mid`, leaning prop in `back` | Head down, hands at chest (`handL` 60,143; `handR` 140,149) | `mid`, `back` | **Best base.** Hiding `mid` + `back` removes the newspaper cleanly; the laptop covers the rig hands. |
| `doc` | Clipboard in `mid`, pen hand in `front`, sweat lines in `worldFront` | Hands at chest | `mid` (add `front` if the pen peeks out) | Good. The laptop covers the pen hand. Hiding `front` also removes rig front props in other states. |
| `chef` | Knife hand in `front`, cutting board + veggies in `worldFront` | One hand raised with a knife | `front`, `worldFront` | Usable, but hiding `front` removes rig front props in other states. |
| `rocker` | Guitar in `mid`, sound lines in `worldFront` | Headbanging, eyes closed, head tilted | `mid`, `worldFront` | Avoid for coding pets. The pose looks odd with a laptop. |
| `buffy` | Deadlift barbell (rod in `mid`, plates in `front`, effort lines in `worldFront`) | Hands lift 32 px, strained eyes | `mid`, `front`, `worldFront` | Avoid for coding pets. The workout face looks odd with a laptop. |

`pet.cjs check` prints a warning if a custom working layer is present but the rig's working parts are not hidden. It also warns if `old-buff` still shows the newspaper or if no working layer exists.

## Recommended recipe: gamer coder

```json
{
  "base": "old-buff",
  "hide": ["hat", "band", "face", "mid", "back", "blush"],
  "accessories": ["gamer-hair", "gaming-headset", "gamer-hoodie", "coding-laptop"],
  "layers": [
    { "id": "brows-focused", "slot": "head", "states": ["working", "running"], "svg": "..." }
  ]
}
```

Why it works:

- `old-buff` keeps the hands at chest height, so the laptop sits naturally in front of the torso.
- `hide: ["mid","back"]` removes the newspaper and the leaning prop. `hide: ["face"]` removes the rig's brows, mustache and mouth so your own face layers show.
- `coding-laptop` is in `front` with `states: ["working"]`. It draws the lid, screen, code, keyboard deck, typing paws, mug and glow. It covers the rig hands, so there are no stray hands.
- Focused brows (`states: ["working"]`) sit above the screen. The rig's working pose already looks down, so the eyes read as looking at the code.
- The laptop covers the mouth, so you do not need a mouth layer in `working` (but keep one for the other states if you hide `face`).

## The coding laptop: geometry

All values use tokens, so the laptop follows the pet in every pose and squash/stretch. For `old-buff` in `working`: `tx=100`, `torsoTop=120.08`, `tw=72`, `th=49.92`.

| Part | Formula | Value (old-buff working) | Notes |
|-|-|-|-|
| Glow | `x=tx-tw*0.56`, `y=torsoTop-th*0.35`, `w=tw*1.12`, `h=th*0.54` | 60…140, 102.6…129.6 | Soft screen glow, opacity `0.12+0.05*sin(t/420)`. |
| Lid | `x=tx-tw*0.50`, `y=torsoTop-th*0.31`, `w=tw`, `h=th*0.73` | 64…136, 104.6…141 | Screen top just below the eyes (eye bottom ≈ 100). |
| Screen | `x=tx-tw*0.47`, `y=torsoTop-th*0.28`, `w=tw*0.94`, `h=th*0.67` | 66.2…133.8, 106.1…139.5 | Dark background, grid lines, title bar, code lines, cursor, progress bar. |
| Deck | `x=tx-tw*0.64`, `y=torsoTop+th*0.40`, `w=tw*1.28`, `h=th*0.30` | 54…146, 140…155 | Wide enough to cover the rig hands (`handL` 60, `handR` 140). |
| Keyboard rows | `y=torsoTop+th*0.475`, `+0.545`, `+0.615` | 143.8, 147.3, 150.8 | Dashed strokes (`stroke-dasharray="3.2 1.5"`), `keyHi` colour. |
| Typing paws | `tx ± tw*0.27`, `y=torsoTop+th*0.515 + 0.8*sin(t/110)` | 80.6 / 119.4, 145.8 | Sleeve, paw, three toes, highlight. Right paw uses `sin(t/110+1.8)`. |
| Mug | `tx+tw*0.64`, `y=torsoTop+th*0.70` | 146, 155 | Handle, highlight, steam with `sin(t/360)`. Ends at x≈156.5. |
| Sticker | `tx-tw*0.44`, `y=torsoTop+th*0.365` | 68.3, 138.3 | Small accent on the lid. |

Bounds: the laptop spans x 54…156.5 and y 102.6…155. That is inside the safe pet area (x 30…170, y −60…185). If you widen the deck or move the mug, keep the right edge under 170.

## Motion timeline

The laptop uses `t` (milliseconds, same for all layers in a frame). All loops are smooth and slow:

| Detail | Formula | Period | Effect |
|-|-|-|-|
| Code line growth | `4+13*((t/3200+0.15)%1)` | 3.2 s | Lines type themselves, then restart. |
| Cursor blink | `opacity="{{0.35+0.65*(0.5+0.5*sin(t/130))}}"` | ≈0.8 s | Soft blink, not a hard flash. |
| Progress bar | `width="{{tw*0.80*(0.45+0.35*sin(t/520))}}"` | ≈3.3 s | Slow fill and drain. |
| Screen glow | `opacity="{{0.12+0.05*sin(t/420)}}"` | ≈2.6 s | Gentle pulse. |
| Typing paws | `0.8*sin(t/110)` and `0.8*sin(t/110+1.8)` | ≈0.7 s | Alternating taps, 0.8 px amplitude. |
| Steam | `opacity="{{0.35+0.35*sin(t/360)}}"` | ≈2.3 s | Soft steam pulse. |
| LED / power light | `opacity="{{0.45+0.5*(0.5+0.5*sin(t/280))}}"` | ≈1.8 s | Slow blink. |

Rules for motion:

- Use 2–4 slow loops, not 10 fast ones. The pet should look busy, not jittery.
- Keep amplitudes small: 0.5–2 px for bounces, 0.05–0.15 for opacity pulses.
- Use `% 1` for one-way loops (typing lines, scanlines) and `sin`/`cos` for back-and-forth loops (bounce, pulse).
- Never use `t` directly as a position without a modulo or sine; the value grows without limit.
- Test the strip: if two frames look identical, the motion is too slow or missing. If frames jump, the loop is too fast or the modulo is wrong.

## Screen content ideas

The screen should read as code even at app size. Use 4–6 short rounded bars in 3–4 colours, a title bar, and one moving element. Good additions:

- File name (`buffy.js`, `holo.sh`, `app.tsx`) in the title bar.
- Three window dots (pink, yellow, cyan).
- A blinking cursor at the end of a growing line.
- A progress bar or build bar.
- A small "build ok" or "tests pass" pill.
- A tiny terminal prompt (`>`) or git branch mark.
- A scanline moving down the screen (very low opacity).
- A small sticker on the lid (star, heart, pixel, logo).

Keep text small (2.6–3.2 units) and short. At app size the text is tiny, so the coloured bars and the moving cursor do most of the work.

## Alternatives to the laptop

### Holographic code screen (`holo-code-screen`)

A floating translucent screen with a glowing frame, code lines, a scanline, a "build ok" pill, a holographic keyboard strip, typing paws, a floating chip and a sparkle. Use it for robots, wizards, space pets or any character that should not hold a physical laptop.

```json
{ "base": "old-buff", "hide": ["mid", "back"], "accessories": ["holo-code-screen"] }
```

It uses the same geometry (screen top `torsoTop-th*0.34`, keyboard strip `torsoTop+th*0.38…0.68`, deck width `tw*1.28`) and the same motion rules. Colours: `holo`, `holoDim`, `screenBg`, `code1`–`code5`, `key`, `glow`.

### Tablet + stylus

For artists, designers and note-takers: a tablet in `front` at chest height (cover the rig hands), a stylus in one paw, a canvas with a drawing that draws itself (a growing stroke with `(t/3000)%1`), and a small colour palette. Use `states: ["working"]`. Keep the tablet inside `tx ± tw*0.60`.

### Dual monitors

For a hacker/streamer: the laptop plus a floating second screen in `worldFront` at `x=tx+tw*0.50…tx+tw*0.95`, `y=torsoTop-th*0.55…torsoTop-th*0.10`, showing a terminal or a graph. Keep the right edge under 170. Add a slow scrolling line and a blinking prompt.

### Robot arm / mechanical keyboard

For a robot or engineer: a small robot arm in `front` at the side of the keyboard, tapping keys with `sin(t/90)`, and a mechanical keyboard with chunky keycaps. Keep the arm inside the deck width.

### Game controller (only for a gaming job)

`game-controller` is a detailed controller with animated sticks and buttons. Use it only if the character's job is gaming (for example, an esports pet). The app badge still says "Coding…", so a coding laptop is the safer default for every pet. Do not combine a controller with a laptop in the same state.

## Drawing your own working prop: checklist

1. **Hide the rig's working prop** (table above). Run `pet.cjs check` and fix every working warning.
2. **Cover the rig hands.** The rig draws hands at `handL`/`handR`. Make the prop wide enough (deck `tx ± tw*0.64` for a laptop) or draw a hand cover on top.
3. **Add your own hands on top.** Typing paws in the same style as the pet (sleeve, paw, toes, highlight). Do not add a separate custom hand layer in `working` if the prop already has paws (that makes four hands).
4. **Keep the eyes visible.** Screen top at `torsoTop - th*0.31` or lower. The eyes and brows carry the emotion.
5. **Add focused brows** in `head` with `states: ["working"]`. Angled down toward the centre, 2–3.5 stroke, opaque.
6. **Make the screen read as code.** Title bar, 4–6 code bars, cursor, progress bar, 3–4 colours.
7. **Add 2–4 slow loops** (code growth, cursor, paw bounce, glow, steam).
8. **Stay in bounds:** x 30…170, y −60…185.
9. **Render and view** `strip-working-<mode>.png`, `working-<mode>.gif`, `small-working-<mode>.png` and `sheet-<mode>.png` in both modes.

## Working-state QA

```bash
node scripts/pet.cjs check <pet>.json --strict
node scripts/pet.cjs render <pet>.json --out previews
```

View:

- `strip-working-default.png` and `strip-working-custom.png` — 8 frames over 2.4 s. Check that the code grows, the cursor blinks, the paws move, and nothing jumps or clips.
- `working-default.gif` and `working-custom.gif` — the real loop.
- `small-working-default.png` — app size. The laptop and code must still read.
- `sheet-default.png` and `sheet-custom.png` — the working state next to the other 13 states. No stray newspaper, knife, guitar or barbell.
- `idle-zoom-default.png` — the face and accessories in detail.

If the pet uses a reusable working prop, also test it on `doc` (hide `mid`) and `chef` (hide `front`, `worldFront`) to make sure the prop is not tied to `old-buff` numbers.

## Common working defects

| Symptom | Cause | Fix |
|-|-|-|
| Newspaper still shows | `old-buff` `mid` not hidden | Add `"mid","back"` to `hide`. |
| Knife/guitar/barbell peeks out | Rig working parts not hidden | Hide the rig's working parts (table above). |
| Four hands | Custom hand layer + typing paws | Remove the custom hand layer in `working`; the laptop covers the rig hands. |
| Rig hands peek at the deck edges | Deck too narrow | Widen the deck to `tx ± tw*0.64` or add a hand cover. |
| Laptop covers the eyes | Screen too high | Move the screen top to `torsoTop - th*0.31` or lower. |
| Laptop floats above the body | Baked numbers | Anchor to `tx`, `torsoTop`, `tw`, `th`. |
| Laptop clips at the screen edge | Too wide or off-centre | Keep the right edge under x 170; centre on `tx`. |
| Code unreadable | Too many tiny lines or low contrast | 4–6 bars, 2.4–2.6 height, bright colours on a dark screen. |
| Animation looks frozen | No `t` motion or period too long | Add code growth, cursor blink, paw bounce, glow. |
| Animation looks jittery | Fast periods or big amplitudes | Periods ≥ 1.5 s, amplitudes ≤ 2 px. |
| Working looks like idle | No working prop or prop hidden | Add `coding-laptop` or `holo-code-screen`; check `states`. |
