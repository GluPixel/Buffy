# Pet format, rigs, tokens

## Files
- Pets: `%APPDATA%\Buffy\pets\<id>.json`; accessories: `...\pets\accessories\<id>.json`; object, array or `{"pets":[…]}`/`{"accessories":[…]}`; hot-reload on change/**Customize Buffy…** open.
- **Customize Buffy… -> Type -> pet card** = `config.json` `"petCharacter":"custom:<id>"`; **Pet colours** adds `"petColors":{"surface":"#fff8e7","accent":"#d99a14","text":"#976f21"}` (custom-colours mode).
- **Fails quietly:** bad token/tag/accessory drops the layer; bad colour/`hide`/state ignored; rejected -> "file issue" hint. `pet.cjs render` reports app errors.

## Pet object
|Field|Rules/default|
|-|-|
|`id`|**Required** `[a-z0-9][a-z0-9_-]{0,39}`; saved `custom:<id>`.|
|`name`|Label, cut 24; default `id`.|
|`description`|One sentence, cut 140.|
|`base`|buffy, doc, chef, old-buff, rocker; default buffy.|
|`palette`|`key:"#rrggbb"` (3 ok); key = token name, not geometry token; `flame` = 3 hex. Standard: body, shade, outfit, gear, ink, white, pupil, blush, blushColor, flame, shadow, dust (custom mode replaces), sleeve (always); others = **extra** (`coat`) -> `{{key}}`.|
|`hide`|band, hat, headBack, face, torso, mid, front, back, worldBack, worldFront, speech, blush. Hide the rig's working prop in `working` with `mid`/`front`/`worldFront` (see Base rigs).|
|`accessories`|Ids or override objects; drawn first.|
|`layers`|Inline layers; after accessories.|
|`preview`|viewBox `"minX minY width height"`; defaults buffy `32 22 134 118`, doc `30 18 136 118`, chef `2 -48 184 162`, old-buff `25 -1 152 134`, rocker `-10 -16 178 146`.|
|`idleTop`|-100...100 idle top y; defaults buffy `10`, doc `9`, chef `-52`, old-buff `-8.5`, rocker `-27`; tall headgear = its top.|

### Accessory entry
String id = as-is; object `{"use":id,"colors":{...},"states":[...],"x":0}`: `colors`/`wear` merge; `states`/`except` **replace**; `svg` fixed; `slot`/`x`/`y`/`scale`/`rotate` replace.

### Layer object
|Field|Rules|
|-|-|
|`id`|Optional; missing -> `layer-<n>`.|
|`name`|Label <= 40.|
|`slot`|**Required**: worldBack, back, headBack, hat, head, torso, mid, front, worldFront.|
|`svg`|**Required** fragment (no `<svg>`), <= 30000 chars. Tags: `g path rect circle ellipse line polyline polygon text tspan`. Attrs: `d x y width height rx ry cx cy r transform fill stroke stroke-width stroke-linecap stroke-linejoin stroke-miterlimit stroke-dasharray stroke-dashoffset opacity fill-opacity stroke-opacity fill-rule clip-rule points x1 y1 x2 y2 dx dy text-anchor font-size font-weight font-family letter-spacing dominant-baseline`. No `defs`, gradients, filters, `clipPath`, `mask`, `image`, `use`, `style`, `url()`, scripts/events. Colours: `#hex`, `rgb()`/name, `{{token}}`; escape `&` `<` `>` as `&amp;` `&lt;` `&gt;`.|
|`colors`|Layer colour tokens (`#hex` 3-8, `rgb()/rgba()/hsl()/hsla()`, colour word); override palette keys.|
|`states`|Draw only in these (omit = all; unknown dropped).|
|`except`|Hide in these.|
|`x`,`y`,`scale`,`rotate`|Wrapper `translate(x y) rotate(r) scale(s)` about `(0,0)` in 300x300 space (degrees; pivot `transform="rotate(a cx cy)"`).|

### Accessory file
Layer fields (`id` required) + `wear`: `{"sleeve"|"band"|"blushColor":"<color>"}` recolours rig parts; value = colour token or literal colour. Duplicate ids: later filename wins.

### Built-in accessories
|Id|Slot|Colours|Notes|
|-|-|-|-|
|old-buff-hat|`hat`|hat `#7d6e5e`, hatBand `#5c5145`|Flat cap; on `headTop`.|
|rocker-jacket|`torso`|jacket `#2b2c33`, jacketHi `#5f6370`, shirt `#ece8e2`, zip `#c9ccd4`|Lapel jacket, shirt, zip, pockets; `wear` paints arms `jacket`. Rounded rect (`rx="{{tw/4}}"`), not squircle; own layer for flush fit.|
|chef-hat|`hat`|hat `#ffffff`, trim `#d6d0c6`|Tall white toque; on `headTop`.|

## Colour modes
Theme (`surface`, `accent`, `text`) tints `body` light accent, `shade` softer, `outfit`/`gear` dark accent, `sleeve` accent, `ink`/`pupil` near-black, `white` near-white, `blush` pink; then `palette`: **own-palette** (`config.petColors` unset) = `palette` overrides theme colours; **custom-colours** (`config.petColors` set) = standard keys except `sleeve` **skipped**, `outfit`+`gear` = user `text`, extra keys apply. Identity colours (coat, gold, trim) -> **extra keys**; standard keys = base skin. `render` renders both (`-default`, `-custom`); later `wear` wins; `hide` first. Key meanings: `body` head, `shade` torso+arms, `outfit` hands/feet/headband/scarf/apron trim, `sleeve` arm fill (overrides shade), `ink` brows/mouth, `white` eye whites/brows/mustache/hair, `pupil`, `blush` cheeks, `gear` accents, `flame` 3 colours.

## Base rigs
All: squircle head+big eyes, pill torso, capsule arms (hands r≈10.5), ellipse feet (rx 12.5, ry 8.5, y≈163.5); sizes/art/props vary.

|Base|Look|Hideable (`hide`)|
|-|-|-|
|`buffy`|Plain, smile, headband.|`torso` scarf tails; `band` headband; `blush` cheeks.|
|`old-buff`|Big low head (96×88), flat cap, white brows+mustache+mouth (`face`), cane.|`hat` cap·`band` headband·`face` brows+mustache+**mouth**·`mid` cane + **newspaper**·`back` leaning prop·`blush` cheeks.|
|`rocker`|Pompadour, lapel jacket+shirt+zip, electric guitar, sparkles.|`hat` pompadour·`torso` jacket+shirt (body plain; `wear.sleeve` still paints arms)·`face` no idle change·`mid` **guitar**·`worldFront` **sound lines**.|
|`doc`|Mirror band, round glasses+sparkles, lab coat/vest, red book.|`face` glasses+sparkles·`mid` book + **clipboard**·`front` **pen hand**·`worldFront` **sweat lines**·`torso` lab coat/vest·`band` mirror band.|
|`chef`|White toque, apron+neckerchief, mustache, wooden spoon.|`hat` toque·`face` mustache·`torso` apron+neckerchief·`band` headband·`front` **knife hand**·`worldFront` **cutting board + veggies**.|

**Working state:** the bold parts above are the rig's built-in `working` animation. Hide them and add a coding prop (`coding-laptop` or `holo-code-screen`) so the pet looks like it is coding. `old-buff` + `hide: ["mid","back"]` is the cleanest base. Full table: `references/working-animation.md`.

**Can't** hide: eyes, head/torso shape, arms, hands, feet, rig mouth (`buffy`/`rocker`/`doc` smile, `chef` open mouth). All hidden: `old-buff` **eyes only** (draw mouth); others eyes+own mouth/smile. Fixed-colour extras (cap, doc coat/book, toque, rocker guitar/jacket): `hide`+own layer.

## Tokens
`{{expression}}` in SVG attributes/text -> number (<=2 decimals) or colour. Case-sensitive.

|Token|Meaning|
|-|-|
|`hx`,`tx`|Head/torso centre x (tilt pivot; `tx`=100 idle, usually `hx`).|
|`headTop`,`headBottom`|Head box y: `hx±48` wide, 88 tall idle.|
|`eyeY`|Eye line y; eyes `hx±19.5` (≈23×28).|
|`mouthY`,`faceDx`|Mouth line y; pose face x-shift (`hx+faceDx`, chef `stuck`).|
|`torsoTop`,`tw`,`th`|Torso box top/width/height (`tx±tw/2`, +`th`); `halfTw`=`tw/2`.|
|`handL`,`handR`|Hands `.x/.y` (aliases `handLx`,`handLy`,`handRx`,`handRy`).|
|`shoulderL`,`shoulderR`|Shoulders `.x/.y` (aliases `shoulderLx`,…).|
|`t`,`c`|Time ms (same all layers/frame); colour object (`{{c.body}}`/`{{c.coat}}`… any key).|
|palette/`colors`|`{{coat}}`,`{{gold}}`,`{{body}}`; layer colours override palette.|

`c` keys: engine `body`,`shade`,`outfit`,`gear`,`ink`,`white`,`pupil`,`blush`,`blushColor`,`sleeve`,`flame`,`shadow`,`dust`,`dark` + palette keys.

### Expressions
- Numbers, `+ - * / %`, parens, unary `+`/`-`; `%` loops (`t/1000%3`). `sin`,`cos` only (radians); no `sqrt`/`abs`/`min`/`max`/`floor`/`if`.
- Dotted `handL.x`, `c.coat` (bare `handL` = object). Maths needs numbers: `{{tw*0.5}}` ok, `{{coat*2}}` fails. Output <=2 decimals; strings = colours (`#hex`,`rgb()/rgba()/hsl()/hsla()`,word); booleans/objects invalid.
- **Any token error silently drops the whole layer**; check names above.

## Geometry/movement
- **Eyes**: white rounded rect, pupil ≈13×17.7. **Head capsule**: tilts with head; recolour in `hat` (`pet.cjs path --head`).
- **Torso**: squircle *capsule* (`pet.cjs path`), radius `th/2`, widest at `torsoTop+th/2`, edges `tw−th`; `torsoTop+th≈170` all rigs/states.

Idle (all bases): hx=tx=100, headBottom=headTop+88, eyeY=headTop+46, mouthY=headTop+67.5, torsoTop=headTop+80:

|Base|headTop|tw|th|handL|handR|shoulderL/R y|
|-|-|-|-|-|-|-|
|buffy|37.8|71.8|52.2|62/150|138/150|129.8|
|doc|37.8|71.8|52.2|68/154|127/121|129.8|
|chef|37.8|71.8|52.2|59/151|140/120|129.8|
|old-buff|41.9|74.7|48.1|55/153|148/132|133.0|
|rocker|37.8|71.8|52.2|34/125|144/111|129.8|

- **Never** bake idle numbers; use tokens+offsets (`eyeY+12`, `torsoTop+th*0.3`). Tokens follow every pose and squash/stretch: buffy `poked` `tw=81.8, th=42.8`, `dragged` `tw=67, th=57.2`; `asleep` `hx` 104, `question` 102.
- **Head** group rotates about `(hx, headBottom−4)` (`hat`,`headBack`,`head`,`face` slots); `mid`,`front`,`torso`,`back` follow body.
- **Hands travel**: buffy `handR` (138,150) -> (152.8,106.3) `needs-you`, (143.6,108.6) `done`. Rig draws speech bubbles/particles (`thinking`,`question`,`stuck`,`waiting`); hide `speech` only if replacing.
- **Working pose**: `old-buff` hands at chest (`handL` 60,143; `handR` 140,149); `doc` (`72,155` / `110,145`); `chef` (`68,145` / `146,109`); `rocker` (`77,149` / `138,126`); `buffy` hands lift 32 px (`74,125` / `126,125`). Anchor working props to `tx`/`torsoTop`/`tw`/`th`; see `references/working-animation.md`.
