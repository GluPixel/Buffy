# Layers, slots, states, recipes

## Slots (back to front)

|#|Slot|Use|
|-|-|-|
|1|`worldBack`|Screen coords: shadow, aura, wings, props|
|2|`back`|Cape, wings, tail, hair, backpack|
|3|`headBack`|Behind head (tilts): hair, hood, helmet, ears|
|4|`hat`|Tilts; after headband, before face: hats, crowns, horns|
|5|`head`|Tilts; after rig face: glasses, monocle, brows, mustache, mouth, blush|
|6|`torso`|Coats, vests, shirts, armor, belts|
|7|`mid`|After head+torso, before arms: collars, ties, scarves, bibs|
|8|`front`|After arms: gloves, held props, belts, shields|
|9|`worldFront`|Top, screen coords: emotes (Zzz, sparkles, notes, steam)|

Order = list order (`accessories`, then `layers`; later on top), base garment first; `torso`/`mid`/`front`/`back` follow lean/squash. Canvas 300×300: art x 10…190, y −60…185 (viewBox `-50 -90 300 300`); effects x −45…245, y −85…205; `tx`/`hx`≈100, feet 170–175.

## The 14 states

|State|Pose / changes|
|-|-|
|`idle`|Rest.|
|`greeting`|Waves right hand high.|
|`thinking`|Hand to chin, thought dots.|
|`working`|Head down, hands at chest (`old-buff` paper).|
|`running`|Leans, speed lines, sweat; `handL` back.|
|`waiting`|One hand out.|
|`needs-you`|Arms raised, splutter; `hx` may shift.|
|`question`|Head tilted, hand on chin, `?`; `hx` shifts.|
|`done`|Eyes closed, sparkle, slight lift.|
|`celebrate`|Arms up, jumps, notes/sparkles, hat toss.|
|`stuck`|Worried, sweat, speech bubble; squashes; `chef` `faceDx`.|
|`asleep`|Sitting, eyes closed, Zzz; `hx` 104/104/103/100/100 (buffy/doc/chef/old-buff/rocker).|
|`poked`|Wide/flat, arms out, `!`; `tw`↑ `th`↓ (buffy 81.8×42.8).|
|`dragged`|Dangling, body rotated, arms up; `tw`↓ `th`↑ (buffy 67×57.2).|

Rig face = eyes + smile. `head` layers: **replace** (hide `face`, `old-buff` only) or **keep** (extras: glasses, mustache, nose). Kept smiles (buffy/rocker/doc/chef): cover `mouthY` with an opaque shape.

## State-specific layers

`states` layers: cover 14 states (one draws); slot order stacks.

```json
{ "id": "mouth-idle", "slot": "head", "states": ["idle", "waiting"], "svg": "<path d=\"M{{hx-4}},{{eyeY+35}} H{{hx+6}}\" fill=\"none\" stroke=\"{{ink}}\" stroke-width=\"2.8\" stroke-linecap=\"round\"/>" }
```

Missed state = mouth-less if rig mouth hidden; tweak one pose (e.g. brow in `running`) with `states` variants + a default layer.

## Torso shape (squircle)

Rig torso = capsule: straight top/bottom (`tw−th`), squircle ends radius `th/2`; `<rect>` leaves body slivers. Full-torso clothes = **exact path** from `node scripts/pet.cjs path` (`pet.cjs new` puts it in a `torso` layer). Two-tone: coat `fill="{{coat}}"`, same `d` + `{{vest}}`, then details.

- **Belts / bands / stripes:** plain `<rect>` at mid-torso fine (`y = torsoTop+th*0.35 … 0.65`, width `tw`); near the ends it narrows: safe half-width at `f = (y − torsoTop)/th` is `(tw−th)/2 + (th/2)*cos((f−0.5)*3.14159)` (`f` 0.5: `tw/2`; 0.3/0.7: `+0.4045*th`; 0.2/0.8: `+0.294*th`; 0.1/0.9: `+0.156*th`). Belt example: left `{{tx - ((tw-th)/2 + th*0.5*cos((0.72-0.5)*3.14159))}}`, y `{{torsoTop+th*0.66}}`, width `{{2*((tw-th)/2 + th*0.5*cos((0.72-0.5)*3.14159))}}`, height `{{th*0.15}}`; buckle `tx±tw*0.16`. Arms draw between `mid` and `front`: a `torso` coat sits under them; sleeves = rig (`sleeve`/`wear`).

### Head capsule path

Head = same squircle capsule, width 96 (`hx−48 … hx+48`), height `headBottom−headTop` (88 every state), from `node scripts/pet.cjs path --head`. For whole-head art (animals, robots, masks), draw it in **`hat`** with e.g. `fill="{{fur}}"`: it draws after head fill and headband, *before* eyes, pupils, blush, mouth, so face features stay on top (verified on old-buff, all 14 states). Add `"band"` to `hide` if a headband could show; ears/horns/hats in later `hat` layers.

## Recipes

Library parts (`library/`: `top-hat`, `cape`, `scarf`, `round-glasses`) are ready to use (add the id to `accessories`) or copy as a starting point.

- **Hat (`hat`):** on `headTop`; brim dips 3–10 below headband (no tilt gap), ≈ `hx±50…60`. Tall hats: `idleTop` ≈ hat top, widen `preview`. See `library/top-hat.json`.
- **Glasses (`head`):** `library/round-glasses.json` uses `hx+faceDx±19.5`, `eyeY`, r 16; `hx+faceDx` keeps them on the face in chef `stuck`.
- **Mustache / brows (`head`):** mustache half `translate({{hx}} {{eyeY+21}}) scale(0.94)`, mirror `scale(-0.94 0.94)`. Brows: leaves `translate({{hx±19.5}} {{eyeY-21}}) rotate(-9)`, mirror `scale(-1 1)`; y `eyeY-24` greeting, `-23` running, `-25` needs-you; stroke 2–3.5, opaque.
- **Cape / wings / tail (`back`):** shoulders (`shoulderL`, `shoulderR`, `torsoTop`) out/down; torso/arms paint over. `worldBack` stays upright on lean. See `library/cape.json`.
- **Held prop (`front`):** `handR.x/.y` tracks every wave: `<path d="M{{handR.x}},{{handR.y+8}} L{{handR.x}},{{handR.y+40}}" stroke="{{wood}}" stroke-width="4.2" stroke-linecap="round"/><circle cx="{{handR.x}}" cy="{{handR.y}}" r="10" fill="{{glove}}"/>`. Prop first, hand cover on top. Cane swaps hands (`handR` idle/running/waiting/asleep, `handL` else) -> two state layers.
- **Gloves (`front`):** circles at `handR`/`handL` r 11, `fill="{{glove}}"`; left `except: ["idle"]`.
- **Emotes (`worldFront`/`worldBack`):** sparkles/notes (`celebrate`), Zzz loop via `t` (`asleep`), steam (`working`); raw coords 0…200 x, 0…180 y; ignore rotation.
