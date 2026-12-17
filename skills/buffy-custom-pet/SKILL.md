---
name: buffy-custom-pet
description: Design and build custom pets (characters) for the Buffy desktop pet app. Use this skill whenever the user asks to create, design, build, make, edit, fix or recreate a custom pet, character, mascot, avatar, outfit or look for Buffy — for example "make me a knight / wizard / cat / dragon / robot pet for Buffy", "design a custom character for my Buffy desktop pet", "add or fix a hat, cape, glasses, monocle, coat or shirt on my pet", "fix the corners / gap of my pet's clothes", or when working with Buffy pet JSON files (custom:<id>, %APPDATA%\Buffy\pets). It gives the rigs, palette rules, hide list, SVG layer slots, token geometry (including the exact squircle torso path), a reusable parts library, a toolkit (list, scaffold, save parts, render previews), QA checklist and worked examples needed to make a pet look right in every animation state and colour mode.
---

# Make a custom Buffy pet

1 JSON file (rig + palette + `hide` + token SVG layers) at `%APPDATA%\Buffy\pets\<id>.json`; tray **Customize Buffy… → Type → pet card**. Match the brief in all 14 states, both colour modes.

## Toolkit

`node scripts/pet.cjs <command>` (Node.js; PNG previews need `sharp`):

- `list` — built-ins, library parts, installed accessories and pets.
- `new <id> [--base rig] [--name N] [--desc D]` — scaffold pet JSON (palette + torso layer).
- `path [--head]` — exact torso squircle path (or head capsule path).
- `part <pet.json> <layer-id> <part-id> [--name L]` — save a layer as a reusable accessory: writes `library/<part-id>.json`, installs it to `pets\accessories\`, makes the pet use it by id.
- `render <pet.json> [--out dir] [--states ..] [--modes default,custom]` — app validation (exit 1 on errors) + real-engine PNGs.

## Workflow

1. **Plan.** Sheet: name, 1-line description, must-haves, rig, hide list, palette keys, layers (`{id, slot, states, purpose}`).
2. **Check the library first.** `pet.cjs list` shows built-ins (`old-buff-hat`, `rocker-jacket`, `chef-hat`), library parts (`top-hat`, `cape`, `scarf`, `round-glasses`, plus parts saved by earlier pets), installed accessories and installed pets. Reuse them; read `%APPDATA%\Buffy\pets\*.json` to borrow layers/palettes. Add with `"accessories": ["part-id"]` or `{"use":"part-id","colors":{...}}`.
3. **Rig + palette.** `references/format.md`: rigs + `hide` (`old-buff` + hide `face` = eyes only; `buffy` blank). Identity colours -> **extra** keys; standard keys (`body`, `shade`, `outfit`, `gear`, `ink`, `white`, `pupil`, `blush`, `blushColor`, `flame`, `shadow`, `dust`) vanish in "details" mode (user colours); `sleeve` survives.
4. **Draw new layers.** `references/layers-and-slots.md`: token coords (`hx`, `headTop`, `eyeY`, `faceDx`, `tx`, `torsoTop`, `tw`, `th`, `handL.x`...), no baked idle numbers; torso clothes = exact squircle path (`pet.cjs path`), coat `fill="{{coat}}"`, vest same `d` + `{{vest}}`; whole-head art = **head capsule** (`pet.cjs path --head`) in `hat` with `fill="{{fur}}"`; slots back->front `worldBack` `back` `headBack` `hat` `head` `torso` `mid` `front` `worldFront`; `states`/`except` variants, hidden rig face (`old-buff` + `"face"`) covers all 14 states; SVG tags `g path rect circle ellipse line polyline polygon text tspan`, geometry/presentation attrs only, no `defs`, gradients, filters, `clipPath`, `mask`, `image`, `use`, `style`, scripts, `url()`, fragment only, <= 30000 chars; `{{expr}}`: numbers, `+ - * / %`, `()`, `sin`, `cos`, dotted (`handL.x`, `c.coat`), bad token drops the **whole layer**, `t` = ms.
5. **Write JSON** (`pet.cjs new` scaffolds it):
   ```json
   {"id":"sir-robin","name":"Sir Robin","base":"old-buff",
    "palette":{"body":"#e8b48a","coat":"#3b4a6b","gold":"#e9b949"},
    "hide":["hat","band","face","mid"],
    "accessories":["top-hat",{"use":"cape","colors":{"cape":"#2f5d3a"}}],
    "layers":[{"id":"tunic","slot":"torso","svg":"<path d=\"...TORSO PATH...\" fill=\"{{coat}}\"/>"}]}
   ```
   `hide:["face"]` (old-buff) needs mouth/brow layers (all 14 states).
6. **Validate, render, LOOK.** `pet.cjs render <file>.json --out previews`: app errors (exit 1) + real-engine PNGs `idle-*.png`, `idle-zoom-*.png`, `sheet-*.png` x default/custom modes. **Open them**: corners/hat/eyes/strokes, every pose.
7. **Repeat.** Fix JSON, render, view.
8. **Save reusable parts.** Any layer another pet could wear (hat, cape, coat, prop, glasses, badge...) -> `pet.cjs part <pet.json> <layer-id> <part-id>`. It lands in the skill library (shared with everyone who has the skill) and in `pets\accessories\` (live for all pets); the pet uses it by id. Give it a clear name and colour keys.
9. **Install, report.** Copy to `%APPDATA%\Buffy\pets\<id>.json`; hot-reload; no disk? deliver file + path. Saved as `custom:<id>`; pet colours switch modes. Report checks (images viewed, 14 states, both modes, parts saved); never claim unseen looks.

## Golden rules

- **Reuse, then invent.** Check `pet.cjs list` and installed pets first. New parts go back to the library so the next pet starts richer.
- **Tokens, not numbers.** Tokens follow pose (buffy `tw`/`th`: `poked` 81.8×42.8, `dragged` 67×57.2); baked numbers break outside idle.
- **Exact torso squircle (`th/2`), extra palette keys, readable:** strokes >= 1.5-2; 1 base + shade + highlight + 1-2 accents; flat fills, round caps.
- **Look before you claim:** only viewed PNGs (idles, zooms, sheets) prove the look.

## Defects

- Coat-corner sliver -> rect/circle: torso path (`pet.cjs path`).
- Hat floats in `question`/`greeting` -> anchor `headTop`, brim 3-10 below.
- Glasses off in chef `stuck` -> `hx+faceDx` (library `round-glasses` does this).
- Two mouths -> rig smile: cover `mouthY` or drop 2nd.
- Preset colours change -> standard-key identity colours: extra keys.
- Layer missing in a state -> `states` typo: cover 14; check sheet.
- Prop misses waving hand -> anchor `handL`/`handR`; split states.
- Rig head shows round pet head (custom mode) -> head capsule in `hat`, extra `fur`.
- Prop hidden -> `front` slot: prop first, hand cover after.
- Unreadable in app -> strokes >= 1.5-2, shapes >= 4-6 (~150-300 px) (also fixes drift: use tokens).
- Speech bubble layout shifted -> `idleTop` = tallest idle top; adjust `preview`.
- Ship: brief in both-mode idle PNGs; viewed idles/zooms/sheets after last edit; limits OK; installed; answer lists checks.

## Files

`references/format.md` (schema, limits, colours, rigs, `hide`, tokens, geometry), `references/layers-and-slots.md` (slots, states, torso/head paths, recipes), `library/` (reusable accessories; new parts are saved here), `scripts/pet.cjs` (toolkit).

Engine comes from the installed app (`%LOCALAPPDATA%\Programs\Buffy\resources\app.asar`/`BUFFY_ASAR`) or project (`--repo`/`BUFFY_REPO`); render needs `sharp`. `id` `[a-z0-9][a-z0-9_-]{0,39}`; `name` <= 24; `description` <= 140.
