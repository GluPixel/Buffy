# Custom Buffy pets and accessories

Buffy can load custom pets made by an AI (or by hand). A custom pet uses one of
FreeBuff's built-in animation rigs, so it moves, naps, gets poked, works out and
plays every trick like a normal pet. You change its colors, hide built-in parts,
and add reusable accessories (hats, jackets, belts, chains, laptops, anything).

For the best results, give an AI the **`buffy-custom-pet` skill** in
[`skills/buffy-custom-pet/`](../skills/buffy-custom-pet/SKILL.md). It includes a
detailed design guide, a reusable parts library, a working/coding animation spec,
and a toolkit that renders previews with the real Buffy engine. You can share the
skill as `skills.zip` in the repo root.

## Where files go

On Windows, the folder is:

```
%APPDATA%\Buffy\pets\
%APPDATA%\Buffy\pets\accessories\
```

The **Pets folder** button in Customize pet opens `pets\`. Drop `.json` files
there while Buffy is running; Buffy reloads them automatically and when the
customize panel opens. Pet files go in `pets\`; shared accessory files go in
`pets\accessories\`. Files can hold one object or `{ "pets": [...] }` /
`{ "accessories": [...] }`.

A custom pet is selected in **Customize pet → Type** and is saved in Buffy's
config as `"custom:<id>"`. Nothing changes for the built-in pets.

## AI start prompt

Give an AI working on this project the skill and this prompt (adjust the look you want):

> Read `skills/buffy-custom-pet/SKILL.md` and follow it. Build a new custom pet
> for Buffy as a JSON file in `%APPDATA%\Buffy\pets\<id>.json`. Use `old-buff`
> with `hide: ["mid","back"]` and the `coding-laptop` accessory so the `working`
> state shows coding, not a newspaper. Give it its own palette, detailed SVG
> layers for all 14 states, and reusable accessories where it makes sense. Render
> the previews with `scripts/pet.cjs render`, view the sheet, idle zoom, working
> strip/GIF and app-size previews in both colour modes, and fix what looks wrong
> before you finish.

## Pet file

```json
{
  "id": "titan",
  "name": "Titan",
  "description": "A gold-medal gym champion.",
  "base": "old-buff",
  "palette": {
    "body": "#d99a5b",
    "shade": "#b87a3e",
    "outfit": "#f0e4c8",
    "gear": "#3b2a17",
    "ink": "#2b2017",
    "blush": "#d2604a"
  },
  "hide": ["hat", "blush"],
  "accessories": [
    "champion-belt",
    { "use": "old-buff-hat", "colors": { "hat": "#9a7b45", "hatBand": "#5a4326" } },
    { "use": "rocker-jacket", "states": ["idle", "greeting", "celebrate"] }
  ],
  "layers": [
    {
      "id": "gold-chain",
      "slot": "mid",
      "svg": "<path d=\"M{{tx-tw*0.26}},{{torsoTop+2}} Q{{tx}},{{torsoTop+th*0.2}} {{tx+tw*0.26}},{{torsoTop+2}}\" fill=\"none\" stroke=\"#ffd66b\" stroke-width=\"3\" stroke-linecap=\"round\"/>"
    }
  ]
}
```

Fields:

- `id`: lowercase letters, numbers, `-`, `_` (max 40). The saved choice is `custom:<id>`.
- `name`: short label shown under the pet preview.
- `base`: animation rig and body to start from: `buffy`, `doc`, `chef`, `old-buff`, or `rocker`. Default `buffy`. `old-buff` and `rocker` are the buffest bodies; `buffy` is the blankest starting point.
- `palette`: default colors; any 6-digit hex. Standard keys: `body`, `shade`, `outfit`, `gear`, `ink`, `white`, `pupil`, `blush`, `sleeve`, `flame` (array of 3 hex colors). Extra keys such as `belt` or `trim` become color tokens for your layers. When the user picks custom Body/Outfit colors in Customize, those picker colors take over standard keys while special keys stay.
- `hide`: optional list of built-in parts to remove: `band`, `hat`, `headBack`, `face`, `torso`, `mid`, `front`, `back`, `worldBack`, `worldFront`, `speech`, `blush`.
- `accessories`: optional list. Each entry is a built-in or custom accessory id (string), or an object `{ "use": "id", "colors": {...}, "states": [...], "except": [...], "x": 0, "y": 0, "scale": 1, "rotate": 0 }`. `states` limits it to those states; `except` hides it in those states. Available states: `idle`, `greeting`, `thinking`, `working`, `running`, `waiting`, `needs-you`, `question`, `done`, `celebrate`, `stuck`, `asleep`, `poked`, `dragged`.
- `layers`: optional list of inline layers with the same shape as an accessory (`slot`, `svg`, optional `id`, `name`, `colors`, `states`, `except`, `x`, `y`, `scale`, `rotate`). Inline layers draw after `accessories`.
- `preview`: optional SVG viewBox string, e.g. `"25 -1 152 134"`, to frame the Type card.
- `idleTop`: optional number for bubble spacing if extra headgear changes the top.

## Built-in accessories

- `old-buff-hat`: Old Buff's hat. Colors: `hat`, `hatBand`. Slot: `hat`.
- `rocker-jacket`: Rocky's dark lapel jacket, white shirt, zipper; also colors the sleeves. Colors: `jacket`, `jacketHi`, `shirt`, `zip`. Slot: `torso`.
- `chef-hat`: Cheffy's tall white hat. Colors: `hat`, `trim`. Slot: `hat`.

Add them directly:

```json
"accessories": ["old-buff-hat", "rocker-jacket"]
```

## Working (coding) animation

The app shows the **"Coding…"** badge while FreeBuff works. The pet must look like
it is coding in the `working` state. Each base rig has a built-in working prop
that you must hide before you add your own:

| Base rig | Built-in working prop | Hide to replace it |
| --- | --- | --- |
| `old-buff` | Newspaper in `mid`, leaning prop in `back` | `mid`, `back` |
| `doc` | Clipboard in `mid`, pen hand in `front`, sweat in `worldFront` | `mid` (add `front` if the pen peeks out) |
| `chef` | Knife hand in `front`, cutting board + veggies in `worldFront` | `front`, `worldFront` |
| `rocker` | Guitar in `mid`, sound lines in `worldFront`; headbanging pose | `mid`, `worldFront` (avoid for coding pets) |
| `buffy` | Deadlift barbell (`mid`, `front`, `worldFront`); hands lift 32 px | `mid`, `front`, `worldFront` (avoid for coding pets) |

`old-buff` is the best base for a coding pet. The `coding-laptop` library part
sits in `front`, covers the rig hands, and draws a detailed laptop with live code,
typing paws, a keyboard, a coffee mug and a soft glow:

```json
{
  "id": "my-coder",
  "name": "My Coder",
  "base": "old-buff",
  "palette": { "body": "#f2c49b", "shade": "#cf946c", "outfit": "#4b5fc7", "white": "#fff9f2", "ink": "#2a1e36" },
  "hide": ["hat", "band", "face", "mid", "back", "blush"],
  "accessories": ["coding-laptop"],
  "layers": [
    { "id": "brows-focused", "slot": "head", "states": ["working", "running"], "svg": "<path d=\"M{{hx-27}},{{eyeY-20}} L{{hx-13}},{{eyeY-24}} M{{hx+27}},{{eyeY-20}} L{{hx+13}},{{eyeY-24}}\" fill=\"none\" stroke=\"{{ink}}\" stroke-width=\"3\" stroke-linecap=\"round\"/>" }
  ]
}
```

Copy `skills/buffy-custom-pet/library/coding-laptop.json` (and the other library
parts) into `%APPDATA%\Buffy\pets\accessories\` to use them. `holo-code-screen`
is a second working prop: a floating holographic code screen with a light
keyboard, for robots, wizards and space pets. See
[`skills/buffy-custom-pet/references/working-animation.md`](../skills/buffy-custom-pet/references/working-animation.md)
for the full spec, geometry, motion formulas and alternatives.

## Skill library parts

The skill ships reusable, detailed accessories in
`skills/buffy-custom-pet/library/`. Copy them to `pets\accessories\` (or use
`node skills/buffy-custom-pet/scripts/pet.cjs part` to save your own):

- `coding-laptop` (`front`, `working`): laptop with live code, typing paws, keyboard, coffee, glow.
- `holo-code-screen` (`front`, `working`): floating holographic code screen, light keyboard, typing paws, chip, sparkle.
- `gaming-headset` (`hat`, all states): neon headset with pulsing lights and a mic LED.
- `gamer-hoodie` (`torso`, all states): hoodie with pocket, swaying drawstrings and a pulsing pixel heart.
- `game-controller` (`front`, `working`): detailed controller with animated sticks and buttons (only for a pet whose job is gaming).
- `top-hat`, `cape`, `scarf`, `round-glasses`: hats, cloth and face wear.

## Custom accessory files

Put a shared accessory in `pets\accessories\<id>.json`:

```json
{
  "id": "champion-belt",
  "name": "Champion belt",
  "slot": "front",
  "colors": { "belt": "#d4a017", "beltTrim": "#fff0b3", "beltStrap": "#5c3d1e" },
  "svg": "<rect x=\"{{tx-tw*0.45}}\" y=\"{{torsoTop+th*0.78}}\" width=\"{{tw*0.9}}\" height=\"{{th*0.16}}\" rx=\"{{th*0.05}}\" fill=\"{{beltStrap}}\"/><rect x=\"{{tx-tw*0.17}}\" y=\"{{torsoTop+th*0.73}}\" width=\"{{tw*0.34}}\" height=\"{{th*0.26}}\" rx=\"{{th*0.06}}\" fill=\"{{belt}}\" stroke=\"{{beltTrim}}\" stroke-width=\"2\"/>"
}
```

Accessory fields: `id`, `slot`, `svg` (required), `colors`, optional `states`, `except`, `x`, `y`, `scale`, `rotate`, and optional `wear` (`{ "sleeve": "jacket", "band": "color", "blushColor": "color" }`) to recolor built-in base parts. `wear` values are color tokens or safe color strings. For example, `rocker-jacket` uses `"wear": { "sleeve": "jacket" }`.

If two files use the same accessory id, the later one in filename order wins.

## Layer slots (draw order)

1. `worldBack` — behind everything, in screen coordinates.
2. `back` — behind the body, follows the body transform.
3. `headBack` — behind the head inside the rotated head group.
4. `hat` — on the head after the band, before the face; it tilts with the head.
5. `head` — after the face features (maps to the engine `face` hook).
6. `torso` — after the base torso shape; use `tw`, `th`, `tx`, `torsoTop`.
7. `mid` — after the head and torso, before the arms (necklaces, collars).
8. `front` — after the arms (belts, badges, held items).
9. `worldFront` — in front of everything, in screen coordinates.

All pet-attached slots use the same 300×300 SVG space as the engine, so draw
with tokens rather than fixed numbers.

## SVG and tokens

The `svg` field is an SVG **fragment** (do not include an `<svg>` wrapper).
Allowed tags: `g`, `path`, `rect`, `circle`, `ellipse`, `line`, `polyline`,
`polygon`, `text`, `tspan`. Allowed attributes are normal geometry and
presentation attributes (`d`, `x`, `y`, `width`, `height`, `rx`, `ry`, `cx`,
`cy`, `r`, `transform`, `fill`, `stroke`, `stroke-width`, `stroke-linecap`,
`stroke-linejoin`, `stroke-dasharray`, `opacity`, `fill-rule`, `points`, text
attributes, and so on). No scripts, styles, external links, images, event
handlers, `defs`, gradients, filters, or CSS `url(...)`.

Use `{{ expression }}` anywhere in the SVG. Expressions can be numbers, colors,
or simple arithmetic (`+ - * / %` and parentheses), plus `sin(x)` and `cos(x)` in
radians. Coordinates are rounded to 2 decimals automatically.

Geometry tokens available in every slot:

- `hx`, `headTop`, `headBottom`, `eyeY`, `mouthY` — head position.
- `tx`, `torsoTop`, `tw`, `th`, `halfTw` — torso box.
- `handL.x`, `handL.y`, `handR.x`, `handR.y` (also `handLx`, `handLy`, `handRx`, `handRy`), `shoulderL.x`, `shoulderL.y`, `shoulderR.x`, `shoulderR.y`.
- `t` — animation time in milliseconds; `c` — full engine color object (`{{c.body}}`).
  Use `t` with `%` and `sin` to make layers loop, for example
  `{{128+40*((t/1000)%3)/3}}` moves from 128 to 168 every 3 seconds.

Color tokens:

- Any key in the pet `palette`, e.g. `{{body}}`, `{{outfit}}`, `{{belt}}`, or `{{c.outfit}}`.
- Any key in the accessory's own `colors`, e.g. `{{hat}}`, `{{jacket}}`. Accessory colors override pet palette keys with the same name.

Example hat that fits the head:

```json
{
  "id": "propeller-cap",
  "slot": "hat",
  "colors": { "cap": "#e74c3c", "brim": "#c0392b", "prop": "#f1c40f" },
  "svg": "<g><path d=\"M{{hx-42}},{{headTop}} Q{{hx}},{{headTop-46}} {{hx+42}},{{headTop}} Z\" fill=\"{{cap}}\"/><rect x=\"{{hx-48}}\" y=\"{{headTop-3}}\" width=\"96\" height=\"9\" rx=\"4.5\" fill=\"{{brim}}\"/><line x1=\"{{hx}}\" y1=\"{{headTop-36}}\" x2=\"{{hx}}\" y2=\"{{headTop-55}}\" stroke=\"{{prop}}\" stroke-width=\"4\"/><circle cx=\"{{hx}}\" cy=\"{{headTop-58}}\" r=\"7\" fill=\"{{prop}}\"/></g>"
}
```

## Worked example

Copy `examples/accessories/champion-belt.json` into
`%APPDATA%\Buffy\pets\accessories\` and `examples/pets/titan.json` into
`%APPDATA%\Buffy\pets\`. Open **Customize pet → Type** and pick **Titan**.

Titan starts from the `old-buff` rig, hides the default hat and blush, uses a
custom warm palette, layers in the champion belt and gold chain, and wears
recolored versions of Old Buff's hat and Rocky's jacket.

`examples/pets/testy.json` is a second example: a mint-green sprout buddy with a
custom head capsule, belly patch, state-specific mouths, sparkle layers, and a
`holo-code-screen` in the `working` state. It is a good starting point for a pet
with many custom layers and a non-laptop coding prop.

`examples/pets/pixel-gamer.json` is the gamer-coder example: a blue hoodie, a
neon gaming headset, a pixel heart, and a `coding-laptop` in the `working` state.
It uses the skill library parts and shows the full 14-state face and effects set.
Render it with:

```bash
node skills/buffy-custom-pet/scripts/pet.cjs render examples/pets/pixel-gamer.json --repo . --out previews
```
