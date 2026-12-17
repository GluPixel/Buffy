# Configuration reference

Buffy saves its settings in:

```
%APPDATA%\Buffy\config.json
```

The file is created on first start. Buffy writes it atomically (a `.tmp` file is renamed
over the old one). You can edit it while Buffy is closed; Buffy reads it on start.

## Fields

| Field | Type | Default | What it does |
| --- | --- | --- | --- |
| `x` | number \| null | `null` | The pet's own window x position (the resting spot, not the flipped window position). `null` uses the default bottom-right spot. |
| `y` | number \| null | `null` | The pet's own window y position. `null` uses the default bottom-right spot. |
| `target` | `"buffy"` \| `"current"` | `"buffy"` | Who receives quick messages: the Buffy assistant or the current FreeBuff chat. |
| `alwaysOnTop` | boolean | `true` | Keep the pet above other windows. |
| `launchAtLogin` | boolean | `false` | Start Buffy when you sign in to Windows. |
| `welcomeShown` | boolean | `false` | Set to `true` after the first-run welcome bubble is dismissed. |
| `petScale` | number | `1` | Pet size, from `0.6` to `1.2` (60%–120%), rounded to steps of 0.05. |
| `petCharacter` | string \| null | `null` | `null` follows FreeBuff automatically. Otherwise a built-in id (`buffy`, `doc`, `chef`, `old-buff`, `rocker`) or a custom pet id (`custom:<id>`). |
| `petColors` | object \| null | `null` | Custom colors: `{ "surface": "#rrggbb", "accent": "#rrggbb", "text": "#rrggbb" }`. `null` matches FreeBuff. |
| `bubbleWidth` | number \| null | `null` | Saved bubble width in pixels, clamped to 260–680. `null` uses the default 372. |
| `bubbleHeight` | number \| null | `null` | Saved bubble height in pixels, clamped to 150–640. `null` lets the bubble fit its content. |
| `layoutVersion` | number | `2` | Layout version. Older configs (without `2`) are shifted once for the larger overlay window. Do not edit by hand. |
| `customActions` | array | `[]` | Your quick shortcuts. Each item is `{ "id": "...", "label": "...", "prompt": "..." }`. Up to 8. `label` is at most 16 characters, `prompt` at most 500. |
| `recent` | array | `[]` | Recently sent messages (up to 8, each up to 4000 characters). |

## Layout version 2

Version 1 of Buffy used a 464×540 overlay window. Version 2 uses an 800×800 window so the
bubble can grow without moving the pet. When Buffy loads a config without
`"layoutVersion": 2`, it shifts the saved `x` and `y` by `-336` and `-260` once, so the pet
stays on the same screen spot, and saves the file with `layoutVersion: 2`.

## Example

```json
{
  "x": 862,
  "y": -590,
  "target": "buffy",
  "alwaysOnTop": true,
  "launchAtLogin": false,
  "welcomeShown": true,
  "petScale": 1,
  "petCharacter": null,
  "petColors": null,
  "bubbleWidth": 480,
  "bubbleHeight": 300,
  "layoutVersion": 2,
  "customActions": [
    {
      "id": "slack",
      "label": "Slack",
      "prompt": "Check my unread Slack messages and summarize them."
    }
  ],
  "recent": []
}
```

## Notes

- `x` and `y` are the pet's resting spot. When the pet is near a side edge, the window is
  moved sideways so the pet stays on screen; when the bubble opens under the pet, the
  window is moved down. Buffy saves the resting spot, not the moved window position.
- The pet is always clamped so the visible art stays inside the display work area (with a
  4 px margin).
- `bubbleWidth` and `bubbleHeight` are saved when you finish dragging the bubble grip.
  Double-clicking the grip sets both back to `null`.
- Invalid values are ignored and replaced by defaults when Buffy loads the file.
