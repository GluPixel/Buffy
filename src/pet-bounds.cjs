'use strict'

// Pure geometry helpers for pet window placement. Kept free of Electron imports so the
// math can be checked with plain Node.

// Clamp a window position so that `box` — the part of the window that must stay
// visible, in window coordinates — stays inside `area` with `margin` px to spare.
function clampToArea(x, y, area, box, margin = 4) {
  const minX = area.x + margin - box.left
  const maxX = Math.max(minX, area.x + area.width - margin - box.right)
  const minY = area.y + margin - box.top
  const maxY = Math.max(minY, area.y + area.height - margin - box.bottom)
  return {
    x: Math.round(Math.max(minX, Math.min(maxX, x))),
    y: Math.round(Math.max(minY, Math.min(maxY, y))),
  }
}

// Validate the visible pet box reported by the renderer (window coordinates, CSS px).
function validPetBox(box) {
  if (!box || typeof box !== 'object') return null
  const left = Number(box.left)
  const top = Number(box.top)
  const right = Number(box.right)
  const bottom = Number(box.bottom)
  if (![left, top, right, bottom].every(Number.isFinite)) return null
  const width = right - left
  const height = bottom - top
  if (width < 40 || height < 40 || width > 700 || height > 700) return null
  if (left < -200 || top < -200 || left > 700 || top > 700) return null
  return { left, top, right, bottom }
}

module.exports = { clampToArea, validPetBox }
