<p align="center">
  <img src="assets/icon-128.png" width="112" height="112" alt="Buffy icon">
</p>

<h1 align="center">Buffy</h1>

<p align="center">A small desktop buddy for <a href="https://freebuff.com/app">FreeBuff</a> on Windows.</p>

Buffy sits on your desktop, follows your FreeBuff character and theme, and lets you send
quick messages without opening the app. You can drag him anywhere, resize him, change his
look, or make your own custom pets.

## Features

- **Desktop pet** — drag him around, scroll on him to resize (60%–120%), click him to poke
  him, click the mouse wheel to make him dance, and he naps after 30 seconds of no use.
- **Quick message bubble** — right-click the pet to open it. Send a message to Buffy or to
  the current FreeBuff chat, add up to 4 images, use the built-in shortcuts (Email, Draft
  reply, My day), or add your own shortcuts.
- **Resizable bubble** — drag the corner grip to make the bubble smaller or bigger
  (260×150 up to 680×640). The text, buttons, pet cards and message box scale with the
  bubble, so it stays full at any size. Double-click the grip to reset it. The size is
  saved.
- **Never clips off screen** — near a side edge, the two pet buttons (× quit and brush
  customize), the hover hint, and the bubble move to the other side of the pet. Near the
  top edge, the bubble opens under the pet and the hover hint moves under him too.
- **Customize pet** — pick the pet type (Buffy, Doc, Cheffy, Old Buff, Rocky, or a custom
  pet), change body and outfit colors, match the FreeBuff theme, and play tricks.
- **Custom pets and accessories** — add your own pet JSON files with a palette, hidden
  parts, and SVG layers. The `buffy-custom-pet` AI skill builds detailed pets with a
  real coding animation in the `working` state, reusable accessories, and real-engine
  previews. See [docs/CUSTOM_PETS.md](docs/CUSTOM_PETS.md) and
  [skills/README.md](skills/README.md).
- **Tray menu** — quick message, open FreeBuff, customize, pet size, message target,
  always on top, start with Windows, reset position, and quit.
- **Works with the FreeBuff CLI** — the pet shows his working animation and the reply
  bubble for FreeBuff CLI tasks (`freebuff` in a terminal) too. Quick messages go to the
  open CLI terminal when the CLI is in use.
- **FreeBuff bridge** — a small C# helper (`bridge/Program.cs`) finds the FreeBuff window,
  sends the message, and reads the reply.

## Install (Windows)

1. Get `Buffy-Setup-1.0.0.exe` from the
   [Releases](https://github.com/GluPixel/Buffy/releases) page if a release is available,
   or build it yourself with `npm run dist` (see [Run from source](#run-from-source)).
2. Run the installer. Buffy starts and sits near the bottom-right corner of your screen.
3. Right-click the pet for a quick message, double-click him to open FreeBuff, or use the
   tray icon.

Buffy needs Windows 10/11 (x64). FreeBuff is needed for sending messages and reading
replies; the pet itself runs without it.

## Run from source

You need [Node.js](https://nodejs.org/) 20 or newer on Windows.

```bash
npm install
npm start
```

`npm start` runs the app with Electron. To build the FreeBuff bridge helper, you also need
the .NET Framework 4 C# compiler (`C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe`,
included with Windows):

```bash
npm run build:bridge
```

To make the installer or an unpacked build:

```bash
npm run pack   # dist/win-unpacked
npm run dist   # dist/Buffy-Setup-1.0.0.exe
```

## How to use

| Action | What it does |
| --- | --- |
| Drag the pet | Move him anywhere on the screen |
| Double-click the pet | Open FreeBuff |
| Right-click the pet | Open the Quick message bubble |
| Scroll on the pet | Make him smaller or bigger |
| Click the pet | Poke him |
| Click the mouse wheel on the pet | Make him dance |
| × button | Quit Buffy |
| Brush button | Open Customize pet |
| Drag the bubble corner | Resize the bubble |
| Double-click the bubble corner | Reset the bubble size |
| Esc | Close the bubble |
| Enter / Shift+Enter | Send / new line in the message box |
| Ctrl+Q | Quit Buffy |

The full guide is in [docs/USER_GUIDE.md](docs/USER_GUIDE.md).

## Works with the FreeBuff CLI

Buffy also works with the [FreeBuff CLI](https://docs.freebuff.page/cli)
(`npm install -g freebuff`), with every pet (Buffy, Doc, Cheffy, Old Buff, Rocky, and
custom pets):

- **Working and done** — when a FreeBuff CLI task starts, the pet shows its working
  animation. When the task finishes, it does the done hop and the reply bubble shows the
  CLI's final answer. This works for tasks you start in a terminal and for messages you
  send from Buffy. Buffy reads the CLI chat files in
  `%USERPROFILE%\.config\manicode\projects` (or `FREEBUFF_CONFIG_DIR` if you set it).
- **Send a quick message** — when the CLI is open, or was used in the last 30 minutes,
  **Send** types the message into the FreeBuff CLI terminal window and presses Enter. If
  no CLI is open, Buffy starts one in a new terminal window. In the CLI, the message goes
  to the chat that is open in that terminal. Image attachments are added to the message
  as image file paths.
- **Open FreeBuff** — double-clicking the pet opens the FreeBuff CLI in a new terminal
  window when FreeBuff Desktop is not installed, or when the CLI was used recently.

Buffy uses the FreeBuff CLI when it is active, and FreeBuff Desktop when it is not. See
[docs/USER_GUIDE.md](docs/USER_GUIDE.md) for the full guide.

## Make custom pets with an AI

The repo includes the **`buffy-custom-pet` skill** in
[`skills/buffy-custom-pet/`](skills/buffy-custom-pet/SKILL.md). Give it to an AI
assistant (or upload `skills.zip`) and ask for a pet. The skill teaches the AI to:

- design a finished character with a clear silhouette, readable face and 2–4
  signature details;
- build detailed, animated accessories (4+ parts each) and reuse the parts library;
- replace the rig's built-in `working` prop (newspaper, clipboard, knife, guitar,
  barbell) with a real coding animation: a laptop or holographic code screen with
  live code, typing paws, coffee and a glow;
- cover all 14 states and both colour modes;
- render state sheets, app-size previews, working filmstrips and animated GIFs with
  the real Buffy engine, then look at them and fix what is wrong.

Quick start (from the repo root):

```bash
node skills/buffy-custom-pet/scripts/pet.cjs list
node skills/buffy-custom-pet/scripts/pet.cjs render examples/pets/pixel-gamer.json --repo . --out previews
```

Open `previews/sheet-default.png`, `previews/strip-working-default.png`,
`previews/working-default.gif` and `previews/small-sheet-default.png` to see the
result. To share the skill, send `skills.zip` or the `skills/buffy-custom-pet`
folder. Full instructions: [skills/README.md](skills/README.md).

## Where files live

| Path | What it is |
| --- | --- |
| `%APPDATA%\Buffy\config.json` | Your settings (position, pet size, colors, bubble size, shortcuts) |
| `%APPDATA%\Buffy\pets\` | Custom pet JSON files |
| `%APPDATA%\Buffy\pets\accessories\` | Shared custom accessory JSON files |
| `%LOCALAPPDATA%\Programs\Buffy\` | Installed app files |

## Project structure

```
assets/            Icons, tray images, and the fallback mascot SVG
bridge/            C# FreeBuff bridge (UI Automation helper)
docs/              User guide, development guide, config reference, custom pets
examples/          Example pets and accessories
resources/         Built BuffyBridge.exe (made by npm run build:bridge)
scripts/           Build scripts (bridge, icons)
skills/            "buffy-custom-pet" skill for AI assistants (SKILL.md, references, library, toolkit, example)
src/
  main.cjs         Electron main process: window, layout, config, tray, IPC
  preload.cjs      Safe bridge between the page and the main process
  pet-bounds.cjs   Pet box clamping helpers
  renderer/
    index.html     Bubble, pet, and customize panel markup
    styles.css     Layout, edge flipping, bubble sizing, animations
    app.js         Pet logic, bubble, resize, customize panel
    buffy-engine.js  Pet animation engine
    custom-pets.js   Custom pet loader and layer renderer
```

## Documentation

- [User guide](docs/USER_GUIDE.md) — every action, the bubble, the tray menu, and edge behavior.
- [Custom pets and accessories](docs/CUSTOM_PETS.md) — make your own pet JSON files.
- [AI pet skill](skills/README.md) — install and share the `buffy-custom-pet` skill.
- [Configuration](docs/CONFIG.md) — every field in `config.json`.
- [Development](docs/DEVELOPMENT.md) — run, build, test, and understand the layout code.

## License

[MIT](LICENSE)
