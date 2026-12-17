# Development guide

This guide is for people who want to run, change, or build Buffy.

## Requirements

- Windows 10 or 11 (x64)
- [Node.js](https://nodejs.org/) 20 or newer (with npm)
- .NET Framework 4 C# compiler for the FreeBuff bridge (included with Windows):
  `C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe`

Buffy is an Electron app. The renderer is plain HTML, CSS, and JavaScript with no build
step. The main process and preload script are CommonJS.

## Setup

```bash
npm install
npm start
```

`npm start` runs `electron .` from the project folder.

### Scripts

| Script | What it does |
| --- | --- |
| `npm start` | Run Buffy from source. |
| `npm run build:bridge` | Compile `bridge/Program.cs` into `resources/BuffyBridge.exe`. |
| `npm run icons` | Regenerate the icon and tray PNG/ICO files from the SVG sources. |
| `npm run pack` | Build the bridge and make an unpacked app in `dist/win-unpacked`. |
| `npm run dist` | Build the bridge and make the NSIS installer `dist/Buffy-Setup-1.0.0.exe`. |

`npm run pack` and `npm run dist` use `electron-builder`. The installer is written to
`dist/`.

## Environment variables and flags

| Name | What it does |
| --- | --- |
| `BUFFY_USER_DATA` | Use a different user data folder instead of `%APPDATA%\Buffy`. Use this for tests so the real config is not touched. |
| `BUFFY_SHOW_BUBBLE=1` or `--show-bubble` | Open the Quick message bubble on start. |
| `BUFFY_SHOW_WELCOME=1` | Show the welcome bubble on start. |
| `--login-start` | Start hidden to the tray (used by the Windows login item). |

Example for a safe test run:

```bash
BUFFY_USER_DATA="$TEMP/buffy-test" npm start
```

## Project layout

```
src/main.cjs              Electron main process
src/preload.cjs           contextBridge API (window.buffy)
src/pet-bounds.cjs        clampToArea / validPetBox helpers
src/renderer/index.html   Bubble, pet, and Customize pet markup
src/renderer/styles.css   Layout, edge flipping, bubble sizing, animations
src/renderer/app.js       Pet, bubble, resize, customize panel, IPC calls
src/renderer/buffy-engine.js   Pet animation engine (states, rigs, tricks)
src/renderer/custom-pets.js    Custom pet loader, palette, SVG layer renderer
bridge/Program.cs         C# FreeBuff bridge (UI Automation)
scripts/build-bridge.mjs  Compiles the bridge with csc.exe
scripts/make-icons.cjs    Makes icon and tray images
assets/                   Icons, tray images, mascot.svg
docs/                     Documentation
examples/                 Example pets and accessories
examples/pets/pixel-gamer.json  Gamer-coder example (coding laptop, 14 states)
skills/buffy-custom-pet/  AI skill for making custom pets (SKILL.md, references, library, toolkit, example)
skills.zip                Packaged skill for sharing
resources/                Built BuffyBridge.exe
```

## How the window and layout work

Buffy uses one frameless, transparent, always-on-top window. The window is **800×800**
pixels. The pet sits in the bottom-right of the window, and the rest of the window is
transparent and click-through: the renderer tells the main process when the pointer is over
a `[data-hit]` element (`buffy:set-ignore-mouse`).

The window is larger than the pet so the message bubble can grow without moving the pet.
The pet's visible art box is measured in the renderer (`reportPetBounds`) and sent to the
main process (`buffy:pet-bounds`). The main process uses that box for all layout and
clamping.

### Constants

In `src/main.cjs`:

| Constant | Value | Meaning |
| --- | --- | --- |
| `WIN_BOUNDS_W`, `WIN_H` | 800, 800 | Overlay window size. |
| `LEGACY_WIN_BOUNDS_W`, `LEGACY_WIN_H` | 464, 540 | Old window size (for config migration). |
| `STAGE_PAD_LEFT`, `STAGE_PAD_RIGHT`, `STAGE_PAD_TOP`, `STAGE_PAD_BOTTOM` | 10, 82, 6, 6 | Stage padding (keep in step with `styles.css`). |
| `PET_WRAP_H` | 138 | Pet wrap height. |
| `BUBBLE_W` | 372 | Default bubble width. |
| `BUBBLE_MIN_W`, `BUBBLE_MAX_W` | 260, 680 | Bubble width limits. |
| `BUBBLE_MIN_H`, `BUBBLE_MAX_H` | 150, 640 | Bubble height limits. |
| `HINT_ROOM` | 400 | Room needed beside the pet for the hint and buttons. |
| `HINT_TOP_ROOM` | 48 | Room needed above the pet for the hover hint. |
| `HINT_BELOW_SHIFT` | 64 | Extra window room below the pet when the hint moves under him. |
| `BELOW_ART_TOP` | 6 | Pet art top in the "bubble below" layout. |
| `EDGE_ROOM` | 10 | Gap between the pet art and the window edge in flip layouts. |
| `PET_CLAMP_MARGIN` | 4 | Minimum gap between the pet/bubble and the work area edge. |

The renderer has matching constants in `src/renderer/app.js` (`BUBBLE_*`,
`HINT_BELOW_SHIFT`) and CSS variables in `:root` in `styles.css`.

### Layout states

The main process owns the layout state:

- `bubbleEdge`: `'left'`, `'right'`, or `null`. Chosen by `chooseEdge(x, area)` from the
  pet's resting spot. It applies even when the bubble is closed, so the buttons and hover
  hint stay on the safe side.
- `bubbleSide`: `'above'`, `'below'`, or `null` (bubble closed). `handleBubbleState` picks
  `'below'` when the bubble does not fit above the pet and fits below it.
- `hintShiftPx`: `0` or `HINT_BELOW_SHIFT`. Active when the bubble is closed and the pet's
  art top is closer than `HINT_TOP_ROOM` to the top of the work area.

The renderer applies these as classes on `#stage`:

| Class | Effect |
| --- | --- |
| `flip-left` | The pet moves to the left edge of the window; the bubble opens to the right of the pet; the two pet buttons move to the right side of the pet; the hover hint is left-aligned to the pet. |
| `flip-right` | The pet moves to the right edge of the window; the bubble opens to the left of the pet; the hover hint is right-aligned to the pet. |
| `bubble-below` | The pet moves to the top of the window; the bubble opens under the pet. |
| `hint-below` | The pet moves up inside the window; the hover hint and work badge move under the pet. |

The window position is moved by the main process so the pet stays on the same screen spot
when a class changes. For example, in `flip-left` the window moves right by
`petBox.left - EDGE_ROOM`, and the pet moves left inside the window by the same amount.

Key functions in `src/main.cjs`:

- `petBoxFor(edge, side)` — pet box in window coordinates for a layout.
- `petBoxForCurrent(edge, side)` — same, plus the `hint-below` vertical shift.
- `bubbleBoxFor(edge, side)` — bubble box in window coordinates.
- `chooseEdge(x, area)` — picks `'left'`, `'right'`, or `null`.
- `layoutWindowPos(x, y, edge, side)` — window position for the pet's resting spot, plus
  the `top` flag for `hint-below`.
- `restingSpot(x, y)` — the pet's own spot from the current window position.
- `handleBubbleState(open, layout)` — opens, closes, or re-fits the bubble and returns
  `{ side, edge, top, bubbleW, bubbleH }`.
- `resizeBubble(payload)` — clamps a dragged bubble size to the screen and returns
  `{ ok, width, height }`.

Key functions in `src/renderer/app.js`:

- `applyEdge(edge, top)` — toggles `flip-left`, `flip-right`, and `hint-below`.
- `updateBubbleGeometry()` — sets the CSS variables for the bubble tail, transform origin,
  and pet art offsets.
- `reportPetBounds()` — measures the pet art box, undoes the layout shifts, and sends the
  normal-layout box to the main process.
- `fitBubble()` — asks the main process for the bubble layout and applies the returned
  size, side, edge, and top flag.
- `applyResizePreview` / `flushBubbleResize` / `finishBubbleResize` / `resetBubbleSize` —
  bubble resize drag and reset.

### Bubble resize

The grip is `#bubbleResize` inside the bubble. Its corner is set by CSS for each layout:

| Layout | Grip corner | Drag to grow |
| --- | --- | --- |
| Normal, `flip-right` | Top-left | Left / up |
| `flip-left` | Top-right | Right / up |
| `bubble-below` | Bottom-left | Left / down |
| `bubble-below.flip-left` | Bottom-right | Right / down |

While dragging, the renderer previews the size and calls `buffy:resize-bubble` (throttled
with `requestAnimationFrame`). The main process clamps the size to the screen and the
bubble limits. On release, the renderer saves `bubbleWidth` and `bubbleHeight` in the
config. Double-clicking the grip sets both to `null` (default size).

The bubble contents scale with the bubble width. `setBubbleWidth()` in `app.js` sets
`--bubble-w` and `--bubble-scale`; the scale is `bubbleWidth / 372`, clamped to the
260–680 width range, so the default 372 px bubble has scale 1. The four views
(`.welcome-view`, `.composer-view`, `.reply-view`, `.pet-view`) use CSS
`zoom: var(--bubble-scale)`. The bubble padding, radius, border, and the resize grip use
`calc(… * var(--bubble-scale))`. In the composer and reply views, a custom bubble height
(`.bubble.has-custom-h`) lets the message box (`#messageInput`, inside a flex `.input-card`)
or the reply box (`.reply-text`) grow to fill the bubble, so a big bubble has no empty
space. When the content is taller than a small bubble, the view scrolls.

### IPC channels

| Channel | Direction | Purpose |
| --- | --- | --- |
| `buffy:get-state` | invoke | Initial config, mascot SVG, theme, custom pets, edge, top, version. |
| `buffy:set-config` | invoke | Patch config fields and broadcast the new config. |
| `buffy:get-custom-pets` | invoke | Read the custom pet library. |
| `buffy:open-pets-folder` | invoke | Open `%APPDATA%\Buffy\pets` in Explorer. |
| `buffy:open-freebuff` | invoke | Open the FreeBuff app. |
| `buffy:send` | invoke | Send a quick message (with optional image attachments). |
| `buffy:add-action` / `buffy:remove-action` | invoke | Add or remove a custom shortcut. |
| `buffy:open-email-help` | invoke | Open the FreeBuff integrations guide. |
| `buffy:focus-window` | send | Focus the pet window. |
| `buffy:quit` | send | Quit Buffy. |
| `buffy:set-ignore-mouse` | send | Make the window click-through or clickable. |
| `buffy:move-window` | send | Move the window while dragging the pet. |
| `buffy:pet-bounds` | send | Report the pet art box. |
| `buffy:bubble-state` | invoke | Open, close, or re-fit the bubble. |
| `buffy:resize-bubble` | invoke | Clamp a bubble resize. |
| `buffy:get-window-position` | invoke | Current window position. |
| `buffy:save-position` | invoke | Save the resting spot and re-evaluate the edge/top layout. |
| `buffy:edge` | main → renderer | Edge/top layout changed. |
| `buffy:config` | main → renderer | Config changed. |
| `buffy:work-state` | main → renderer | FreeBuff work state (working, done, reply). |
| `buffy:character` / `buffy:theme` | main → renderer | FreeBuff character and theme changed. |
| `buffy:pets` | main → renderer | Custom pets changed. |
| `buffy:open-bubble` | main → renderer | Open the bubble from the tray or a second instance. |

## FreeBuff bridge

`bridge/Program.cs` is a small C# WinForms/UI Automation helper. The main process starts
`BuffyBridge.exe` to find the FreeBuff window, paste a message, send it, and read the reply
or work state. In development it is loaded from `resources/BuffyBridge.exe`; in the
installed app it is loaded from `process.resourcesPath`.

Build it with:

```bash
npm run build:bridge
```

The script uses the .NET Framework 4 compiler at
`C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe` and writes
`resources/BuffyBridge.exe`.

## FreeBuff CLI

Buffy also follows the FreeBuff CLI (`npm install -g freebuff`). The CLI has no local
control API, so Buffy reads its chat files and types into its terminal window:

- Config folder: `FREEBUFF_CONFIG_DIR` (absolute path only) or `~/.config/manicode`.
- Chats: `<config>/projects/<project>/chats/<chat>/chat-messages.json` and `log.jsonl`.
- `findNewestCliChat()` picks the chat with the newest `chat-messages.json` or `log.jsonl`
  write time, across all projects. `cliProjectRootForChat()` reads `run-state.json`
  (`sessionState.fileContext.projectRoot`) to get the folder for opening or starting the CLI.
- `readCliChatSnapshot()` reads the messages and the run markers. A user message has
  `variant: 'user'` and `content`. An assistant message has `variant: 'ai'`, `blocks`
  (`type: 'text'` with `content`, `type: 'tool'`, ...), and `isComplete`. The answer is the
  last text block of the last `ai` message. `log.jsonl` is counted for `[send-message]` and
  `Main prompt finished`. A message file that is being written (invalid JSON) is skipped.
  User messages that start with `/` (slash commands) do not start a watch.
- `startCliWatch()` / `pollCliWatch()` poll every 1.2 s. Working starts when the last user
  message has no complete `ai` message after it (or a new chat appears), and when a task
  that is already running is fresh at startup. Done fires when the last `ai` message after
  the last user message is `isComplete` with a text answer. The reply is capped at 4000
  characters. A task stops after 20 minutes, or after 5 minutes without file writes.
- Work state goes through the same `buffy:work-state` channel as the desktop bridge, so
  every pet (built-in and custom) shows its `working` and `done` states.
- `runCliTypingHelper()` runs the embedded PowerShell script `CLI_SEND_POWERSHELL`
  (`powershell.exe -EncodedCommand`). It finds the `freebuff` process window (classic
  `ConsoleWindowClass` console, or a Windows Terminal window when the process has exactly
  one), brings it to the front, pastes the message with the clipboard, and presses Enter.
  If no CLI process is running, it starts `freebuff` (`--continue` for the Current chat
  target) in the last project folder. `sendToFreeBuffCli()` then waits up to 20 s for the
  prompt to appear as a user message in a CLI chat file before it reports success.
- `sendToFreeBuff()` uses the CLI path when FreeBuff Desktop is not installed, or when the
  CLI chat files changed in the last 30 minutes. Otherwise it uses the desktop bridge.
- `openFreeBuff()` opens the CLI window in the same cases; otherwise it uses the bridge,
  and the browser as the last fallback.
- The renderer `onWorkState` handler starts working on `working`, and finishes on `done`
  even when idle (`finishWorkingOut(reply, true)`), so a task that finishes between two
  polls still shows the done hop and the reply.

## Testing

- Use `BUFFY_USER_DATA` with a temp folder so the real `%APPDATA%\Buffy\config.json` is not
  touched.
- For UI checks you can start Electron with a remote debugging port:

  ```bash
  BUFFY_USER_DATA="$TEMP/buffy-test" node_modules/.bin/electron . --remote-debugging-port=9333
  ```

  Then connect to `http://127.0.0.1:9333/json` and use the page target. The renderer exposes
  `window.buffy` (the preload API) for state checks and layout tests.
- Test the edge layouts by moving the pet to the left, right, top, and bottom edges, with
  the bubble closed and open. Check that the buttons, hover hint, bubble, and resize grip
  stay on screen.
- Test the bubble resize in every layout: normal, `flip-left`, `flip-right`, `bubble-below`,
  and `bubble-below.flip-left`. Check the minimum and maximum sizes, the double-click reset,
  and that the size comes back after a reload.
- Test the config migration with an old config that has no `layoutVersion` and no bubble
  size fields.

## Code notes

- The renderer runs with `contextIsolation: true`, `nodeIntegration: false`, and
  `sandbox: true`. It can only use the `window.buffy` API from `src/preload.cjs`.
- The page has a strict Content Security Policy: no inline scripts, no remote resources.
- `src/main.cjs` saves the config atomically and clamps all values in `sanitizeConfig`.
- The pet art box is the union of the drawn SVG children, not the 150×138 wrap. This keeps
  clamping accurate for tall hats and wide accessories.
- The window uses `setBounds` with a fixed size. On Windows, `setPosition` on a transparent
  frameless window can make it grow slightly on every call.

## Release checklist

1. Update `version` in `package.json`.
2. Run `npm run build:bridge` if `bridge/Program.cs` changed.
3. Run `npm run dist` and test the installer.
4. Update `README.md` and docs if behavior changed.
5. Commit, tag the version, and push.
