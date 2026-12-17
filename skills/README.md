# `buffy-custom-pet` — AI skill for Buffy pets

This folder is a complete skill for AI assistants. It teaches an AI to design and build custom pets for the Buffy desktop pet app: detailed accessories, a real coding animation in the `working` state, all 14 states, both colour modes, and real-engine previews.

Give the whole `buffy-custom-pet` folder (or `skills.zip`) to anyone who wants to make pets.

## What is inside

```
buffy-custom-pet/
  SKILL.md                     Main instructions: quality bar, workflow, working spec, toolkit, defects
  references/
    format.md                  Schema, limits, colours, rigs, hide list, tokens, geometry
    layers-and-slots.md        Slots, 14 states, torso/head paths, recipes
    design-guide.md            Art direction, palette, 14-state acting, accessory anatomy, animation, QA
    working-animation.md       Full coding/working animation spec, rig table, laptop geometry, alternatives
  library/                     Reusable accessories (coding-laptop, holo-code-screen, gaming-headset,
                               gamer-hoodie, game-controller, top-hat, cape, scarf, round-glasses)
  scripts/pet.cjs              Toolkit: list, new, path, part, check, render
  examples/pixel-gamer.json    Worked gamer-coder pet with a coding laptop
```

## Install the skill

**FreeBuff:** add `buffy-custom-pet` as an account skill (Settings → Skills), or upload `skills.zip`.

**Other AI assistants that support skills:** copy the `buffy-custom-pet` folder into your skills folder (for example `~/.claude/skills/` or `~/.codex/skills/`). Keep the folder name `buffy-custom-pet` and keep `SKILL.md` at its root.

**No skill support?** Paste `SKILL.md` into the chat and attach `references/working-animation.md` and `references/design-guide.md`. The AI can read the rest from the folder.

## Requirements

- **Node.js 20+** for `scripts/pet.cjs`.
- **Buffy** installed (the toolkit reads the real engine from `%LOCALAPPDATA%\Programs\Buffy\resources\app.asar`), or the Buffy project folder passed with `--repo <path>` / `BUFFY_REPO`.
- **`sharp`** for PNG/GIF previews. In the Buffy project it is already installed (`npm install`). Elsewhere run `npm install sharp` in the folder where you run the toolkit, or pass `--repo <Buffy project>`.

## Quick start

```bash
# 1. See built-ins, library parts, installed accessories and pets
node scripts/pet.cjs list

# 2. Render the worked example (all 14 states, both modes, working strip + GIF, app-size previews)
node scripts/pet.cjs render examples/pixel-gamer.json --repo /path/to/Buffy --out previews

# 3. Open the images: sheet-default.png, idle-zoom-default.png,
#    strip-working-default.png, working-default.gif, small-sheet-default.png

# 4. Make your own pet
node scripts/pet.cjs new my-pet --base old-buff --name "My Pet" --desc "One line about it."
# edit my-pet.json, then:
node scripts/pet.cjs check my-pet.json --strict
node scripts/pet.cjs render my-pet.json --repo /path/to/Buffy --out previews
```

Install a finished pet by copying it to `%APPDATA%\Buffy\pets\<id>.json` (Windows). Buffy hot-reloads it. Pick it in **Customize Buffy… → Type**.

## What the skill makes

- **Detailed accessories:** 4+ parts each (silhouette, outline, shade, highlight, accents, motion), anchored to tokens so they follow every pose.
- **A real coding animation:** `coding-laptop` (screen with live code, typing paws, keyboard, coffee, glow) or `holo-code-screen` (floating holographic screen + light keyboard). The skill explains how to hide each rig's built-in working prop (newspaper, clipboard, knife, guitar, barbell) so the pet never reads a newspaper under the "Coding…" badge.
- **All 14 states:** brows, mouths and effects for idle, greeting, thinking, working, running, waiting, needs-you, question, done, celebrate, stuck, asleep, poked and dragged.
- **Both colour modes:** own palette and custom picked colours.
- **Proof:** state sheets, app-size previews, working filmstrips and animated GIFs from the real Buffy engine.

## Share it

Send `skills.zip` (in the Buffy repo root) or zip the `buffy-custom-pet` folder. The skill is self-contained: instructions, references, library parts, toolkit and example pet.
