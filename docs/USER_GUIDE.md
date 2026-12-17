# Buffy user guide

Buffy is a small desktop pet for FreeBuff on Windows. This guide covers everything you can
do with him.

## The pet

| Action | What happens |
| --- | --- |
| Drag the pet | Moves him. He stays inside the screen work area. |
| Double-click the pet | Opens FreeBuff. |
| Right-click the pet | Opens the Quick message bubble. |
| Scroll on the pet | Makes him smaller or bigger (60%–120%). |
| Click the pet | Pokes him. |
| Click the mouse wheel on the pet | Makes him dance. |
| Wait 30 seconds without use | He falls asleep. Hover, click, or drag him to wake him. |
| × button beside the pet | Quits Buffy. |
| Brush button beside the pet | Opens the Customize pet panel. |

The two buttons beside the pet are always visible. The hover hint (the dark pill above the
pet) appears when you hover over him and tells you the main actions.

## Quick message bubble

Right-click the pet to open the bubble. The bubble has:

- **To** — send to **Buffy** (the assistant) or to the **Current chat** in FreeBuff.
- **Message box** — type a message. Press **Enter** to send, or **Shift+Enter** for a new
  line.
- **Image button** — attach up to 4 images (PNG, JPG, JPEG, GIF, BMP; up to 10 MB each).
- **Quick actions** — **Email**, **Draft reply**, and **My day** send ready-made prompts.
  Click **+ Add** to make your own shortcut (a short name and the message it sends). You
  can keep up to 8 shortcuts. Custom shortcuts have a small × to remove them.
- **Status line** — shows what is happening (sending, working, done, or an error).
- **Reply view** — when FreeBuff finishes, the reply appears in the bubble. Click **Open
  FreeBuff** to read the full reply in the app.
- **Email setup** — opens the FreeBuff integrations guide.

Press **Esc** or click the × in the bubble header to close it. Clicking outside the bubble
also closes it.

### Resize the bubble

The bubble has a small corner grip (three diagonal lines):

- **Drag the grip** to make the bubble smaller or bigger. The smallest size is 260×150 and
  the largest is 680×640. The bubble also stops at the screen edges.
- **The contents scale with the bubble.** When the bubble is wider, its text, buttons, pet
  cards and message box get bigger too. When the bubble has a custom height, the message
  box or the reply box grows to fill the extra room. A very small bubble scrolls.
- **Double-click the grip** to reset the bubble to its default size (372 px wide, height
  fits the content).
- The grip sits on the free corner: top-left normally, top-right when the bubble opens to
  the right of the pet, bottom-left when the bubble opens under the pet, and bottom-right
  when it opens under the pet and to the left.
- Your bubble size is saved in `config.json` (`bubbleWidth` and `bubbleHeight`). A `null`
  value means the default size.

## Use Buffy with the FreeBuff CLI

Buffy also works with the [FreeBuff CLI](https://docs.freebuff.page/cli) (`freebuff` in a
terminal), with every pet (the built-in pets and custom pets):

- **Working and done** — when a FreeBuff CLI task starts, the pet shows his working
  animation. When the task finishes, he does the done hop and the reply bubble shows the
  CLI's final answer. This works for tasks you start in the terminal and for messages you
  send from Buffy. Buffy reads the CLI chat files in
  `%USERPROFILE%\.config\manicode\projects` (or `FREEBUFF_CONFIG_DIR` if you set it).
- **Send a quick message** — when the FreeBuff CLI is open, or was used in the last 30
  minutes, **Send** types the message into the FreeBuff CLI terminal window and presses
  Enter. If no FreeBuff CLI is open, Buffy starts one in a new terminal window. In the
  CLI, the message goes to the chat that is open in that terminal. Image attachments are
  added to the message as image file paths.
- **Open FreeBuff** — double-clicking the pet opens the FreeBuff CLI in a new terminal
  window when FreeBuff Desktop is not installed, or when the CLI was used recently.

Buffy uses the FreeBuff CLI when it is active, and FreeBuff Desktop when it is not.

## Edge behavior (no clipping)

Buffy keeps his UI on screen when he is close to an edge:

- **Near the left edge** — the two pet buttons move to the right side of the pet. The hover
  hint moves to the right of the pet. The bubble opens to the right of the pet, with its
  tail pointing left at the pet.
- **Near the right edge** — the bubble opens to the left of the pet, with its tail pointing
  right at the pet. The hover hint stays on the pet's right side and grows to the left.
- **Near the top edge** — the bubble opens under the pet. When the bubble is closed, the
  hover hint moves under the pet so it is not cut off. When the bubble is open under the
  pet, the hover hint is hidden.
- **Near the bottom edge** — the pet stays on screen. The bubble opens above the pet, or
  under it if there is no room above.

The pet stays on the same screen spot when the layout flips. Only the window around him
moves.

## Customize pet

Click the brush button beside the pet (or use the tray menu) to open **Customize pet**:

- **Size** — use the − / + buttons or the slider (60%–120%). You can also scroll on the
  pet.
- **Type** — **Auto follows FreeBuff** uses the character FreeBuff is showing. You can also
  pick a built-in pet (Buffy, Doc, Cheffy, Old Buff, Rocky) or a custom pet. Click **Pets
  folder** to open `%APPDATA%\Buffy\pets\`.
- **Color** — pick a preset swatch, click **Match FreeBuff** to follow the FreeBuff theme,
  or pick your own **Body** and **Outfit** colors.
- **Tricks** — click **Wave**, **Dance**, **Nap**, or **Wake** to play a trick.

## Tray menu

Right-click the Buffy icon in the Windows tray (it may be in the hidden-icons area):

- **Quick message…** — open the Quick message bubble.
- **Open FreeBuff** — open the FreeBuff app.
- **Customize Buffy…** — open the Customize pet panel.
- **Pet size** — Smaller, Larger, or a preset (70%, 100%, 120%).
- **Send quick messages to** — Buffy (assistant) or Current FreeBuff chat.
- **Always on top** — keep Buffy above other windows.
- **Start with Windows** — start Buffy when you sign in.
- **Reset mascot position** — move the pet back to the bottom-right corner.
- **Set up email in FreeBuff…** — open the FreeBuff integrations guide.
- **Open FreeBuff web** — open FreeBuff in your browser.
- **Quit Buffy** — close the app.

## First run

The first time Buffy starts, the bubble shows a short welcome with three tips. Click **Got
it** to close it, or **Try a message** to open the Quick message box. The welcome is shown
only once (`welcomeShown` in `config.json`).

## Files and settings

Buffy keeps your settings in:

```
%APPDATA%\Buffy\config.json
```

Custom pets and accessories go in:

```
%APPDATA%\Buffy\pets\
%APPDATA%\Buffy\pets\accessories\
```

See [CONFIG.md](CONFIG.md) for every setting, and [CUSTOM_PETS.md](CUSTOM_PETS.md) for
custom pets.

To move the pet back to the default spot, use **Reset mascot position** in the tray menu.
To reset all settings, quit Buffy, delete `config.json`, and start Buffy again.

## Keyboard shortcuts

| Key | Where | Action |
| --- | --- | --- |
| Enter | Message box | Send the message |
| Shift+Enter | Message box | New line |
| Esc | Bubble | Close the bubble |
| Ctrl+Q | App | Quit Buffy |
| Enter / Space | Pet (focused) | Open the Quick message bubble |
| Shift+Enter | Pet (focused) | Open FreeBuff |
| Context Menu / Shift+F10 | Pet (focused) | Open the Quick message bubble |
