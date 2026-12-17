'use strict'

const { app, BrowserWindow, ipcMain, Tray, Menu, nativeImage, nativeTheme, screen, shell } = require('electron')
const path = require('node:path')
const fs = require('node:fs')
const os = require('node:os')
const crypto = require('node:crypto')
const { spawn, execFileSync } = require('node:child_process')
const { clampToArea, validPetBox } = require('./pet-bounds.cjs')

const APP_NAME = 'Buffy'
// The overlay window is larger than the pet and bubble so the message bubble can be
// resized bigger without moving the pet. The extra area is transparent and click-through.
const WIN_BOUNDS_W = 800
const WIN_H = 800
// Window size of older versions (464x540). Saved positions are shifted once on update.
const LEGACY_WIN_BOUNDS_W = 464
const LEGACY_WIN_H = 540
const LAYOUT_VERSION = 2
// Stage padding and pet wrap height (keep in step with styles.css).
const STAGE_PAD_LEFT = 10
const STAGE_PAD_RIGHT = 82
const STAGE_PAD_TOP = 6
const STAGE_PAD_BOTTOM = 6
const PET_WRAP_H = 138
const BUBBLE_W = 372
const BUBBLE_MIN_W = 260
const BUBBLE_MAX_W = 680
const BUBBLE_MIN_H = 150
const BUBBLE_MAX_H = 640
const MAX_CUSTOM_ACTIONS = 8
const MAX_MESSAGE_LENGTH = 4000
const MAX_ATTACHMENTS = 4
const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024
const ATTACHMENT_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.gif', '.bmp'])
const PET_SCALE_MIN = 0.6
const PET_SCALE_MAX = 1.2
const PET_CHARACTER_IDS = ['buffy', 'doc', 'chef', 'old-buff', 'rocker']
const CUSTOM_PET_ID_RE = /^custom:[a-z0-9][a-z0-9_-]{0,39}$/
const MAX_PET_JSON_BYTES = 256 * 1024
const MAX_PET_FILES = 80
const LOGIN_ARG = '--login-start'
const ROOT = path.join(__dirname, '..')
const ASSETS = path.join(ROOT, 'assets')

const BUILTIN_ACTIONS = Object.freeze([
  {
    id: 'email',
    label: 'Email',
    icon: 'mail',
    prompt: 'Check my email inbox. Summarize the unread messages and tell me which ones need a reply.',
  },
  {
    id: 'reply',
    label: 'Draft reply',
    icon: 'reply',
    prompt: 'Help me reply to the most recent email that needs an answer. Show me a draft first, and do not send it.',
  },
  {
    id: 'today',
    label: 'My day',
    icon: 'sun',
    prompt: 'Give me a short briefing on today: important emails, calendar events, and anything I should act on.',
  },
])

const DEFAULT_CONFIG = Object.freeze({
  x: null,
  y: null,
  target: 'buffy',
  alwaysOnTop: true,
  launchAtLogin: false,
  welcomeShown: false,
  petScale: 1,
  petCharacter: null,
  petColors: null,
  bubbleWidth: null,
  bubbleHeight: null,
  layoutVersion: LAYOUT_VERSION,
  customActions: [],
  recent: [],
})

app.setName(APP_NAME)
const userDataOverride = process.env.BUFFY_USER_DATA
if (userDataOverride) {
  fs.mkdirSync(userDataOverride, { recursive: true })
  app.setPath('userData', userDataOverride)
}
const CONFIG_PATH = path.join(app.getPath('userData'), 'config.json')
const PETS_DIR = path.join(app.getPath('userData'), 'pets')
const PET_ACCESSORIES_DIR = path.join(PETS_DIR, 'accessories')
// Carry over the saved position, shortcuts, and recent messages from the old Blip name.
const LEGACY_CONFIG_PATH = userDataOverride ? null : path.join(app.getPath('appData'), 'Blip', 'config.json')
if (LEGACY_CONFIG_PATH && !fs.existsSync(CONFIG_PATH) && fs.existsSync(LEGACY_CONFIG_PATH)) {
  try {
    fs.mkdirSync(path.dirname(CONFIG_PATH), { recursive: true })
    fs.copyFileSync(LEGACY_CONFIG_PATH, CONFIG_PATH)
  } catch {}
}
const MANUAL_TEST_BUBBLE = process.env.BUFFY_SHOW_BUBBLE === '1' || process.argv.includes('--show-bubble')
const MANUAL_TEST_WELCOME = process.env.BUFFY_SHOW_WELCOME === '1'

let mascotWin = null
let tray = null
let config = loadConfig()
let quitting = false

// Workout monitor: after Buffy sends a message, the mascot works out until FreeBuff is idle again.
let workoutSeq = 0
let workoutTimer = null
let workoutActive = false
let workoutStartedAt = 0
let workoutIdleSince = 0
let workoutMissingSince = 0
let workoutBaselineCount = 0
let workoutBaselineReply = ''
let workoutSentText = ''
let workoutSawWorking = false
let lastReplyShown = ''

// FreeBuff stores the chosen companion in companion.json (read-only for Buffy).
const FREEBUFF_CHARACTER_FALLBACK = 'buffy'
let freeBuffCharacter = FREEBUFF_CHARACTER_FALLBACK
let freeBuffCharacterTimer = null

// FreeBuff stores the chosen appearance theme in its local storage (read-only for Buffy).
const FREEBUFF_APPEARANCE_KEY = 'freebuff:workspace:account-appearance:v1'
const FREEBUFF_BASE_COLORS = Object.freeze({
  dark: Object.freeze({ surface: '#121312', accent: '#6da34d', text: '#ebecea' }),
  light: Object.freeze({ surface: '#f9faf9', accent: '#6da34d', text: '#181a19' }),
})
const FREEBUFF_THEME_FALLBACK = Object.freeze({
  alpine: { surface: '#152423', accent: '#a8d7ac', text: '#e2ede4' },
  dune: { surface: '#f4eee5', accent: '#ac613e', text: '#382b23' },
  tide: { surface: '#0e1d27', accent: '#73d4cd', text: '#dbe9ec' },
  blossom: { surface: '#f6eeee', accent: '#b4566f', text: '#3d292f' },
  orbit: { surface: '#171624', accent: '#c2aff7', text: '#e9e5f7' },
  'after-rain': { surface: '#e9efeb', accent: '#557b71', text: '#1c312c' },
  ember: { surface: '#1d1310', accent: '#f0a066', text: '#f3e5da' },
  kanagawa: { surface: '#f2ebd9', accent: '#2f5d8c', text: '#1f2a38' },
  aurora: { surface: '#14141f', accent: '#8de0b5', text: '#e3e2ee' },
  'violet-hour': { surface: '#eceaf5', accent: '#7560ae', text: '#2e2842' },
  phosphor: { surface: '#101c18', accent: '#a8e7ac', text: '#d5efdc' },
  mirage: { surface: '#f3ebdf', accent: '#b0603b', text: '#372921' },
  nebula: { surface: '#0f141d', accent: '#f3a37a', text: '#e3e8f0' },
  frost: { surface: '#eaf0f6', accent: '#3c72ad', text: '#1c2a39' },
  peach: { surface: '#fbf2ee', accent: '#d2604a', text: '#3a2621' },
  midnight: { surface: '#11121d', accent: '#a5b4ff', text: '#e6e8f5' },
  lilac: { surface: '#f4f1fb', accent: '#6c55c4', text: '#2b2440' },
  dusk: { surface: '#171220', accent: '#ffb38a', text: '#f3e7e1' },
  seafoam: { surface: '#eef6f2', accent: '#2a8a6e', text: '#1b362e' },
  graphite: { surface: '#14161c', accent: '#c9d1e0', text: '#e4e7ee' },
  daybreak: { surface: '#f2f4f9', accent: '#3f6fc4', text: '#1f2a40' },
  sherbet: { surface: '#f8f2f4', accent: '#d1557b', text: '#38222c' },
  paper: { surface: '#f1ede3', accent: '#8c6950', text: '#312d26' },
  carbon: { surface: '#191a1f', accent: '#9daecc', text: '#e1e3e9' },
  shine: { surface: '#0a0a0a', accent: '#50ecb3', text: '#ebebeb' },
  'gold-streak-fire': { surface: '#110d04', accent: '#f5c542', text: '#fff6dd' },
  'white-streak-fire': { surface: '#0c0c0e', accent: '#f4f1ea', text: '#fafafa' },
  'blue-streak-fire': { surface: '#070b14', accent: '#4da3ff', text: '#e6f0ff' },
  'plasma-streak-fire': { surface: '#0d0716', accent: '#c04dff', text: '#f3e8ff' },
  'rainbow-streak-fire': { surface: '#0b0b12', accent: '#8f7bff', text: '#f2f2ff' },
})
let freeBuffThemeId = 'light'
let freeBuffThemeColors = { ...FREEBUFF_BASE_COLORS.light }
let freeBuffThemeTimer = null
let freeBuffThemePresetCache = null
let freeBuffAppearance = null
let freeBuffAppearanceSig = null

// ---------------------------------------------------------------- custom pets

let petsWatchers = []
let petsWatchTimer = null

function ensurePetsFolders() {
  try { fs.mkdirSync(PETS_DIR, { recursive: true }) } catch {}
  try { fs.mkdirSync(PET_ACCESSORIES_DIR, { recursive: true }) } catch {}
}

function readPetFolder(dir, kind, errors) {
  const items = []
  let dirents = []
  try { dirents = fs.readdirSync(dir, { withFileTypes: true }) } catch { return items }
  const files = dirents
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith('.json'))
    .sort((a, b) => a.name.localeCompare(b.name))
    .slice(0, MAX_PET_FILES)
  for (const entry of files) {
    const file = entry.name
    try {
      const full = path.join(dir, file)
      if (fs.statSync(full).size > MAX_PET_JSON_BYTES) {
        errors.push(`${file}: file is too large`)
        continue
      }
      const data = JSON.parse(fs.readFileSync(full, 'utf8'))
      let list
      if (Array.isArray(data)) list = data
      else if (data && typeof data === 'object' && Array.isArray(data[kind === 'pet' ? 'pets' : 'accessories'])) list = data[kind === 'pet' ? 'pets' : 'accessories']
      else list = [data]
      for (const item of list) {
        if (item && typeof item === 'object' && !Array.isArray(item)) items.push({ ...item, _file: file })
        else errors.push(`${file}: expected a JSON object`)
      }
    } catch (error) {
      errors.push(`${file}: ${error instanceof SyntaxError ? 'invalid JSON' : 'could not be read'}`)
    }
  }
  return items
}

function readCustomPetLibrary() {
  ensurePetsFolders()
  const errors = []
  const pets = readPetFolder(PETS_DIR, 'pet', errors)
  const accessories = readPetFolder(PET_ACCESSORIES_DIR, 'accessory', errors)
  return { pets, accessories, errors }
}

function scheduleCustomPetsBroadcast() {
  if (petsWatchTimer) clearTimeout(petsWatchTimer)
  petsWatchTimer = setTimeout(() => {
    petsWatchTimer = null
    if (mascotWin && !mascotWin.isDestroyed()) mascotWin.webContents.send('buffy:pets', readCustomPetLibrary())
  }, 200)
}

function watchCustomPets() {
  ensurePetsFolders()
  for (const dir of [PETS_DIR, PET_ACCESSORIES_DIR]) {
    try {
      const watcher = fs.watch(dir, () => scheduleCustomPetsBroadcast())
      watcher.on('error', () => {})
      petsWatchers.push(watcher)
    } catch {}
  }
}

function normalizePetCharacterId(value) {
  if (typeof value !== 'string') return null
  const id = value.trim().toLowerCase()
  if (PET_CHARACTER_IDS.includes(id) || CUSTOM_PET_ID_RE.test(id)) return id
  return null
}

// ---------------------------------------------------------------- config

function loadConfig() {
  try {
    const raw = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'))
    const out = sanitizeConfig(raw)
    // Save the one-time position shift for the larger overlay window right away, so the
    // pet does not move again on the next start.
    if (!raw || raw.layoutVersion !== LAYOUT_VERSION) {
      try {
        fs.mkdirSync(path.dirname(CONFIG_PATH), { recursive: true })
        fs.writeFileSync(CONFIG_PATH, JSON.stringify(out, null, 2), 'utf8')
      } catch {}
    }
    return out
  } catch {
    return { ...DEFAULT_CONFIG, customActions: [], recent: [] }
  }
}

function sanitizeConfig(raw) {
  const v = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  const out = { ...DEFAULT_CONFIG, customActions: [], recent: [] }
  if (Number.isFinite(v.x) && Number.isFinite(v.y)) {
    let x = v.x
    let y = v.y
    // Older configs stored the window position for the 464x540 window. The pet sits in
    // the bottom-right corner, so shift the window to keep him on the same screen spot.
    if (v.layoutVersion !== LAYOUT_VERSION) {
      x -= WIN_BOUNDS_W - LEGACY_WIN_BOUNDS_W
      y -= WIN_H - LEGACY_WIN_H
    }
    out.x = Math.round(Math.max(-20000, Math.min(20000, x)))
    out.y = Math.round(Math.max(-20000, Math.min(20000, y)))
  }
  out.layoutVersion = LAYOUT_VERSION
  if (v.target === 'buffy' || v.target === 'current') out.target = v.target
  if (typeof v.alwaysOnTop === 'boolean') out.alwaysOnTop = v.alwaysOnTop
  if (typeof v.launchAtLogin === 'boolean') out.launchAtLogin = v.launchAtLogin
  if (typeof v.welcomeShown === 'boolean') out.welcomeShown = v.welcomeShown
  if (Number.isFinite(v.petScale)) out.petScale = clampPetScale(v.petScale)
  const petCharacter = normalizePetCharacterId(v.petCharacter)
  if (petCharacter) out.petCharacter = petCharacter
  const petColors = sanitizePetColors(v.petColors)
  if (petColors) out.petColors = petColors
  if (Number.isFinite(v.bubbleWidth)) out.bubbleWidth = clampBubbleWidth(v.bubbleWidth)
  if (Number.isFinite(v.bubbleHeight)) out.bubbleHeight = clampBubbleHeight(v.bubbleHeight)
  if (Array.isArray(v.customActions)) {
    const seen = new Set()
    for (const item of v.customActions) {
      if (!item || typeof item !== 'object') continue
      const label = cleanLine(item.label, 16)
      const prompt = cleanPrompt(item.prompt, 500)
      if (!label || !prompt) continue
      let id = typeof item.id === 'string' && /^[a-z0-9_-]{1,40}$/i.test(item.id) ? item.id : crypto.randomUUID()
      if (seen.has(id)) id = crypto.randomUUID()
      seen.add(id)
      out.customActions.push({ id, label, prompt })
      if (out.customActions.length >= MAX_CUSTOM_ACTIONS) break
    }
  }
  if (Array.isArray(v.recent)) {
    out.recent = v.recent
      .filter((t) => typeof t === 'string' && t.trim())
      .map((t) => t.trim().slice(0, MAX_MESSAGE_LENGTH))
      .slice(0, 8)
  }
  return out
}

function cleanLine(value, max) {
  if (typeof value !== 'string') return ''
  return value.replace(/\s+/g, ' ').trim().slice(0, max)
}

function cleanPrompt(value, max) {
  if (typeof value !== 'string') return ''
  return value.replace(/\r\n?/g, '\n').trim().slice(0, max)
}

function clampPetScale(value) {
  const n = Number(value)
  if (!Number.isFinite(n)) return 1
  return Math.round(Math.min(PET_SCALE_MAX, Math.max(PET_SCALE_MIN, n)) * 20) / 20
}

function clampBubbleWidth(value) {
  const n = Number(value)
  if (!Number.isFinite(n)) return BUBBLE_W
  return Math.round(Math.min(BUBBLE_MAX_W, Math.max(BUBBLE_MIN_W, n)))
}

function clampBubbleHeight(value) {
  const n = Number(value)
  if (!Number.isFinite(n)) return BUBBLE_MIN_H
  return Math.round(Math.min(BUBBLE_MAX_H, Math.max(BUBBLE_MIN_H, n)))
}

function sanitizePetColors(value) {
  if (!value || typeof value !== 'object') return null
  const hex = /^#[0-9a-f]{6}$/i
  const surface = typeof value.surface === 'string' && hex.test(value.surface) ? value.surface.toLowerCase() : null
  const accent = typeof value.accent === 'string' && hex.test(value.accent) ? value.accent.toLowerCase() : null
  const text = typeof value.text === 'string' && hex.test(value.text) ? value.text.toLowerCase() : null
  if (!surface || !accent || !text) return null
  return { surface, accent, text }
}

function saveConfig() {
  try {
    fs.mkdirSync(path.dirname(CONFIG_PATH), { recursive: true })
    const temp = CONFIG_PATH + '.tmp'
    fs.writeFileSync(temp, JSON.stringify(config, null, 2), 'utf8')
    fs.renameSync(temp, CONFIG_PATH)
  } catch (error) {
    console.error('[buffy] could not save config:', error.message)
  }
}

function publicConfig() {
  return {
    target: config.target,
    alwaysOnTop: config.alwaysOnTop,
    launchAtLogin: config.launchAtLogin,
    welcomeShown: config.welcomeShown,
    petScale: config.petScale,
    petCharacter: config.petCharacter || null,
    petColors: config.petColors ? { ...config.petColors } : null,
    bubbleWidth: config.bubbleWidth,
    bubbleHeight: config.bubbleHeight,
    customActions: config.customActions.map((a) => ({ ...a })),
    recent: config.recent.slice(),
  }
}

function broadcastConfig() {
  if (mascotWin && !mascotWin.isDestroyed()) mascotWin.webContents.send('buffy:config', publicConfig())
  rebuildTrayMenu()
}

function setConfigPatch(patch) {
  if (!patch || typeof patch !== 'object') return
  if (typeof patch.welcomeShown === 'boolean') config.welcomeShown = patch.welcomeShown
  if (patch.target === 'buffy' || patch.target === 'current') config.target = patch.target
  if (typeof patch.alwaysOnTop === 'boolean') {
    config.alwaysOnTop = patch.alwaysOnTop
    applyAlwaysOnTop()
  }
  if (typeof patch.launchAtLogin === 'boolean') {
    config.launchAtLogin = patch.launchAtLogin
    applyLoginSetting()
  }
  if (Number.isFinite(patch.petScale)) config.petScale = clampPetScale(patch.petScale)
  if ('petCharacter' in patch) {
    if (patch.petCharacter == null || patch.petCharacter === '' || patch.petCharacter === 'auto') {
      config.petCharacter = null
    } else if (typeof patch.petCharacter === 'string') {
      const id = normalizePetCharacterId(patch.petCharacter)
      if (id) config.petCharacter = id
    }
  }
  if ('petColors' in patch) {
    if (patch.petColors == null) config.petColors = null
    else {
      const colors = sanitizePetColors(patch.petColors)
      if (colors) config.petColors = colors
    }
  }
  if ('bubbleWidth' in patch) {
    config.bubbleWidth = patch.bubbleWidth == null ? null : clampBubbleWidth(patch.bubbleWidth)
    if (!bubbleSide) bubbleW = config.bubbleWidth == null ? BUBBLE_W : config.bubbleWidth
  }
  if ('bubbleHeight' in patch) {
    config.bubbleHeight = patch.bubbleHeight == null ? null : clampBubbleHeight(patch.bubbleHeight)
  }
  saveConfig()
  broadcastConfig()
}

function adjustPetScale(delta) {
  const current = Number.isFinite(config.petScale) ? config.petScale : 1
  setConfigPatch({ petScale: current + delta })
}

function applyLoginSetting() {
  if (!app.isPackaged) return
  try {
    app.setLoginItemSettings({
      openAtLogin: config.launchAtLogin,
      path: process.execPath,
      args: [LOGIN_ARG],
    })
  } catch (error) {
    console.error('[buffy] could not update startup setting:', error.message)
  }
}

// ---------------------------------------------------------------- FreeBuff

function isFile(file) {
  try { return fs.statSync(file).isFile() } catch { return false }
}

function findFreeBuffCompanionFile() {
  const override = process.env.BUFFY_FREEBUFF_COMPANION_JSON
  if (override) return override
  const appData = app.getPath('appData')
  for (const name of ['Freebuff', 'FreeBuff', 'freebuff']) {
    const candidate = path.join(appData, name, 'companion.json')
    if (isFile(candidate)) return candidate
  }
  return null
}

function readFreeBuffCharacter(fallback) {
  try {
    const file = findFreeBuffCompanionFile()
    if (!file) return fallback
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'))
    const id = parsed && typeof parsed.character === 'string' ? parsed.character.trim().toLowerCase() : ''
    return id || fallback
  } catch {
    return fallback
  }
}

function watchFreeBuffCharacter() {
  freeBuffCharacter = readFreeBuffCharacter(FREEBUFF_CHARACTER_FALLBACK)
  if (freeBuffCharacterTimer) clearInterval(freeBuffCharacterTimer)
  freeBuffCharacterTimer = setInterval(() => {
    const next = readFreeBuffCharacter(freeBuffCharacter)
    if (next === freeBuffCharacter) return
    freeBuffCharacter = next
    if (mascotWin && !mascotWin.isDestroyed()) {
      mascotWin.webContents.send('buffy:character', { id: next })
    }
    console.log('[buffy] FreeBuff companion character:', next)
  }, 1000)
}

// ---------------------------------------------------------------- FreeBuff CLI

// The FreeBuff CLI (npm install -g freebuff) is a terminal app. It keeps its chats as
// files: <config>/projects/<project>/chats/<chat>/chat-messages.json + log.jsonl.
// Buffy reads those files to follow CLI tasks for every pet (built-in and custom).

const CLI_POLL_MS = 1200
const CLI_WORK_TIMEOUT_MS = 20 * 60 * 1000
const CLI_STALL_MS = 5 * 60 * 1000
const CLI_STARTUP_FRESH_MS = 5 * 60 * 1000
const CLI_RECENT_USE_MS = 30 * 60 * 1000
const CLI_MAX_REPLY = 4000

let cliRecentChatAt = 0

function freeBuffCliConfigDir() {
  const override = process.env.FREEBUFF_CONFIG_DIR
  // The CLI rejects a relative config path, so ignore one here too.
  if (override && path.isAbsolute(override)) return override
  return path.join(os.homedir(), '.config', 'manicode')
}

function freeBuffCliProjectsDir() {
  return path.join(freeBuffCliConfigDir(), 'projects')
}

function findFreeBuffCliExe() {
  const override = process.env.FREEBUFF_EXE
  if (override && isFile(override)) return override
  const native = path.join(freeBuffCliConfigDir(), process.platform === 'win32' ? 'freebuff.exe' : 'freebuff')
  if (isFile(native)) return native
  const names = process.platform === 'win32' ? ['freebuff.exe', 'freebuff.cmd', 'freebuff.bat'] : ['freebuff']
  const dirs = (process.env.PATH || '').split(path.delimiter).filter(Boolean)
  for (const dir of dirs) {
    for (const name of names) {
      const candidate = path.join(dir, name)
      if (isFile(candidate)) return candidate
    }
  }
  return null
}

function freeBuffCliAvailable() {
  return !!findFreeBuffCliExe() || fs.existsSync(freeBuffCliProjectsDir())
}

// The newest CLI chat (by chat-messages.json / log.jsonl write time) across all projects.
function findNewestCliChat() {
  const projectsDir = freeBuffCliProjectsDir()
  let projects = []
  try {
    projects = fs.readdirSync(projectsDir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name)
  } catch { return null }
  let best = null
  for (const project of projects) {
    const chatsDir = path.join(projectsDir, project, 'chats')
    let chats = []
    try {
      chats = fs.readdirSync(chatsDir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name)
    } catch { continue }
    for (const chat of chats) {
      const dir = path.join(chatsDir, chat)
      const messagesPath = path.join(dir, 'chat-messages.json')
      const logPath = path.join(dir, 'log.jsonl')
      let mtime = 0
      try { mtime = fs.statSync(messagesPath).mtimeMs } catch { continue }
      try { mtime = Math.max(mtime, fs.statSync(logPath).mtimeMs) } catch {}
      if (!best || mtime > best.mtime) best = { key: dir, project, chat, dir, messagesPath, logPath, mtime }
    }
  }
  return best
}

function cliProjectRootForChat(chatDir) {
  try {
    const state = JSON.parse(fs.readFileSync(path.join(chatDir, 'run-state.json'), 'utf8'))
    const root = state && state.sessionState && state.sessionState.fileContext && state.sessionState.fileContext.projectRoot
    if (typeof root === 'string' && root && fs.existsSync(root)) return root
  } catch {}
  return null
}

function countOccurrences(text, needle) {
  if (!text || !needle) return 0
  let count = 0
  let from = 0
  for (;;) {
    const at = text.indexOf(needle, from)
    if (at < 0) return count
    count += 1
    from = at + needle.length
  }
}

// The final answer of a CLI assistant message is its last text block.
function cliAnswerText(ai) {
  const blocks = Array.isArray(ai.blocks) ? ai.blocks : []
  let last = ''
  for (const block of blocks) {
    if (block && block.type === 'text' && typeof block.content === 'string' && block.content.trim()) last = block.content
  }
  if (last) return last.trim()
  if (typeof ai.content === 'string' && ai.content.trim()) return ai.content.trim()
  return ''
}

// Read one CLI chat: message list (chat-messages.json) + run markers (log.jsonl).
function readCliChatSnapshot(chat) {
  let messages = null
  try { messages = JSON.parse(fs.readFileSync(chat.messagesPath, 'utf8')) } catch { return null }
  if (!Array.isArray(messages)) return null
  let logText = ''
  try { logText = fs.readFileSync(chat.logPath, 'utf8') } catch {}
  let lastUserId = -1
  let lastUserText = ''
  let lastAiId = -1
  let lastAi = null
  for (let i = 0; i < messages.length; i++) {
    const m = messages[i]
    if (!m || typeof m !== 'object') continue
    if (m.variant === 'user') {
      lastUserId = i
      lastUserText = typeof m.content === 'string' ? m.content : ''
    } else if (m.variant === 'ai') {
      lastAiId = i
      lastAi = m
    }
  }
  const answer = lastAi ? cliAnswerText(lastAi) : ''
  return {
    count: messages.length,
    sent: countOccurrences(logText, '[send-message]'),
    finished: countOccurrences(logText, 'Main prompt finished'),
    lastUserId,
    lastUserText,
    lastAiId,
    complete: !!(lastAi && lastAi.isComplete === true),
    answer,
    answerKey: answer.length + ':' + answer.slice(0, 60),
  }
}

function normalizeCliText(text) {
  return String(text || '').replace(/\s+/g, ' ').trim()
}

// True when a prompt sent by Buffy reached a CLI chat file (checks all projects).
function findCliDeliveredChat(prompt, sinceMs) {
  const want = normalizeCliText(prompt)
  if (!want) return null
  const projectsDir = freeBuffCliProjectsDir()
  let projects = []
  try {
    projects = fs.readdirSync(projectsDir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name)
  } catch { return null }
  for (const project of projects) {
    const chatsDir = path.join(projectsDir, project, 'chats')
    let chats = []
    try {
      chats = fs.readdirSync(chatsDir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name)
    } catch { continue }
    for (const chat of chats) {
      const dir = path.join(chatsDir, chat)
      const file = path.join(dir, 'chat-messages.json')
      try {
        if (fs.statSync(file).mtimeMs < sinceMs - 2000) continue
        const messages = JSON.parse(fs.readFileSync(file, 'utf8'))
        if (!Array.isArray(messages)) continue
        for (let i = messages.length - 1; i >= 0; i--) {
          const m = messages[i]
          if (m && m.variant === 'user' && typeof m.content === 'string' && normalizeCliText(m.content) === want) return dir
        }
      } catch {}
    }
  }
  return null
}

async function waitForCliDelivery(prompt, sinceMs, timeoutMs) {
  const deadline = Date.now() + timeoutMs
  for (;;) {
    if (findCliDeliveredChat(prompt, sinceMs)) return true
    if (Date.now() >= deadline) return false
    await new Promise((resolve) => setTimeout(resolve, 400))
  }
}

// ---------------------------------------------------------------- FreeBuff theme

function findFreeBuffAppDataDir() {
  const appData = app.getPath('appData')
  for (const name of ['Freebuff', 'FreeBuff', 'freebuff']) {
    const dir = path.join(appData, name)
    if (fs.existsSync(dir)) return dir
  }
  return null
}

function findFreeBuffLocalStorageDir() {
  const dir = findFreeBuffAppDataDir()
  if (!dir) return null
  const parts = path.join(dir, 'Partitions')
  let best = null
  try {
    for (const name of fs.readdirSync(parts)) {
      if (!name.startsWith('freebuff-hosted')) continue
      const ls = path.join(parts, name, 'Local Storage', 'leveldb')
      if (!fs.existsSync(ls)) continue
      const mt = fs.statSync(ls).mtimeMs || 0
      if (!best || mt > best.mt) best = { dir: ls, mt }
    }
  } catch {}
  return best ? best.dir : null
}

function readVarint(buf, pos) {
  let result = 0
  let shift = 0
  let b = 0
  do {
    if (pos >= buf.length) throw new Error('bad varint')
    b = buf[pos++]
    result += (b & 0x7f) * Math.pow(2, shift)
    shift += 7
  } while ((b & 0x80) && shift < 64)
  return [result, pos]
}

function snappyDecompress(src) {
  let pos = 0
  let ulen
  ;[ulen, pos] = readVarint(src, 0)
  const out = Buffer.allocUnsafe(Math.max(0, ulen))
  let olen = 0
  while (pos < src.length && olen < ulen) {
    const tag = src[pos++]
    const kind = tag & 3
    if (kind === 0) {
      const n = tag >> 2
      let len
      if (n < 60) len = n + 1
      else {
        const extra = n - 59
        let v = 0
        for (let i = 0; i < extra; i++) v += src[pos++] * Math.pow(256, i)
        len = v + 1
      }
      if (pos + len > src.length || olen + len > ulen) throw new Error('bad snappy literal')
      src.copy(out, olen, pos, pos + len)
      pos += len
      olen += len
    } else {
      let len, offset
      if (kind === 1) {
        len = ((tag >> 2) & 7) + 4
        offset = ((tag & 0xe0) << 3) | src[pos++]
      } else if (kind === 2) {
        len = (tag >> 2) + 1
        offset = src.readUInt16LE(pos)
        pos += 2
      } else {
        len = (tag >> 2) + 1
        offset = src.readUInt32LE(pos)
        pos += 4
      }
      if (offset <= 0 || offset > olen || olen + len > ulen) throw new Error('bad snappy copy')
      for (let i = 0; i < len; i++) {
        out[olen] = out[olen - offset]
        olen++
      }
    }
  }
  return out.subarray(0, Math.min(olen, ulen))
}

function readLdbBlock(data, offset, size) {
  if (offset < 0 || offset + size > data.length) throw new Error('bad block handle')
  const raw = data.subarray(offset, offset + size)
  const ctype = offset + size < data.length ? data[offset + size] : 0
  if (ctype === 1) return snappyDecompress(raw)
  if (ctype === 0) return raw
  throw new Error('unsupported block compression')
}

function parseLdbBlockEntries(raw) {
  if (raw.length < 4) return []
  const numRestarts = raw.readUInt32LE(raw.length - 4)
  const limit = raw.length - 4 - numRestarts * 4
  if (limit < 0) return []
  let pos = 0
  let lastKey = Buffer.alloc(0)
  const entries = []
  while (pos < limit) {
    let shared, nonShared, vlen
    ;[shared, pos] = readVarint(raw, pos)
    ;[nonShared, pos] = readVarint(raw, pos)
    ;[vlen, pos] = readVarint(raw, pos)
    if (shared > lastKey.length || pos + nonShared + vlen > raw.length) break
    const key = Buffer.concat([lastKey.subarray(0, shared), raw.subarray(pos, pos + nonShared)])
    pos += nonShared
    const value = raw.subarray(pos, pos + vlen)
    pos += vlen
    lastKey = key
    entries.push({ key, value })
  }
  return entries
}

function readLdbFile(file) {
  const data = fs.readFileSync(file)
  if (data.length < 48) return []
  if (data.readBigUInt64LE(data.length - 8) !== 0xdb4775248b80fb57n) return []
  let pos = data.length - 48
  let v
  ;[v, pos] = readVarint(data, pos)
  ;[v, pos] = readVarint(data, pos)
  let idxOff, idxSize
  ;[idxOff, pos] = readVarint(data, pos)
  ;[idxSize, pos] = readVarint(data, pos)
  const indexEntries = parseLdbBlockEntries(readLdbBlock(data, idxOff, idxSize))
  const out = []
  for (const { value } of indexEntries) {
    try {
      let p = 0
      let off, size
      ;[off, p] = readVarint(value, p)
      ;[size, p] = readVarint(value, p)
      out.push(...parseLdbBlockEntries(readLdbBlock(data, off, size)))
    } catch {}
  }
  return out
}

function parseLogBuffer(data) {
  const batches = []
  const BLOCK = 32768
  let pos = 0
  let pending = null
  while (pos + 7 <= data.length) {
    const off = pos % BLOCK
    if (BLOCK - off < 7) { pos += BLOCK - off; continue }
    const length = data.readUInt16LE(pos + 4)
    const type = data[pos + 6]
    pos += 7
    if (length === 0 && type === 0) continue
    if (pos + length > data.length) break
    const chunk = data.subarray(pos, pos + length)
    pos += length
    if (type === 1) {
      batches.push(chunk)
      pending = null
    } else if (type === 2) {
      pending = [chunk]
    } else if (type === 3) {
      if (pending) pending.push(chunk)
    } else if (type === 4) {
      if (pending) {
        pending.push(chunk)
        batches.push(Buffer.concat(pending))
        pending = null
      }
    }
  }
  return batches
}

function parseWriteBatch(batch, onEntry) {
  if (batch.length < 12) return
  const seq = Number(batch.readBigUInt64LE(0))
  const count = batch.readUInt32LE(8)
  let pos = 12
  for (let i = 0; i < count && pos < batch.length; i++) {
    const type = batch[pos++]
    let klen
    ;[klen, pos] = readVarint(batch, pos)
    if (pos + klen > batch.length) break
    const key = batch.subarray(pos, pos + klen)
    pos += klen
    let value = Buffer.alloc(0)
    if (type === 1) {
      let vlen
      ;[vlen, pos] = readVarint(batch, pos)
      if (pos + vlen > batch.length) break
      value = batch.subarray(pos, pos + vlen)
      pos += vlen
    }
    onEntry(key, { seq: seq + i, type, value })
  }
}

function readLevelDbValue(dir, needle) {
  let best = null
  let names = []
  try { names = fs.readdirSync(dir) } catch { return null }
  for (const name of names) {
    const file = path.join(dir, name)
    try {
      if (name.endsWith('.log')) {
        const data = fs.readFileSync(file)
        for (const batch of parseLogBuffer(data)) {
          parseWriteBatch(batch, (key, entry) => {
            if (!key.includes(needle)) return
            if (!best || entry.seq > best.seq) best = entry
          })
        }
      } else if (name.endsWith('.ldb') || name.endsWith('.sst')) {
        for (const { key, value } of readLdbFile(file)) {
          if (key.length < 8 || !key.subarray(0, key.length - 8).includes(needle)) continue
          const tag = key.readBigUInt64LE(key.length - 8)
          const seq = Number(tag >> 8n)
          const type = Number(tag & 0xffn)
          if (!best || seq > best.seq) best = { seq, type, value }
        }
      }
    } catch {}
  }
  return best && best.type === 1 ? best.value : null
}

function decodeLevelDbJson(value) {
  if (!value || !value.length) return null
  let text
  if (value[0] === 0) text = value.subarray(1).toString('utf16le')
  else if (value[0] === 1) text = value.subarray(1).toString('utf8')
  else text = value.toString('utf8')
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start < 0 || end <= start) return null
  try { return JSON.parse(text.slice(start, end + 1)) } catch { return null }
}

function readFreeBuffThemeBundlePresets() {
  const map = {}
  const dir = findFreeBuffAppDataDir()
  if (!dir) return map
  const bundles = path.join(dir, 'orchestrator-bundles')
  const versions = []
  try {
    const current = JSON.parse(fs.readFileSync(path.join(bundles, 'state.json'), 'utf8')).current
    if (typeof current === 'string' && current) versions.push(current)
  } catch {}
  try { versions.push(...fs.readdirSync(bundles).sort().reverse()) } catch {}
  const seen = new Set()
  const re = /\{version:1,id:"([a-z0-9-]+)",name:"[^"]*",colors:\{surface:"(#[0-9a-fA-F]{6})",accent:"(#[0-9a-fA-F]{6})",text:"(#[0-9a-fA-F]{6})"\}/g
  for (const version of versions) {
    if (!version || seen.has(version)) continue
    seen.add(version)
    const assets = path.join(bundles, version, 'ui', 'assets')
    let names = []
    try { names = fs.readdirSync(assets).filter((n) => /^index-.*\.js$/.test(n)) } catch { continue }
    let matched = 0
    for (const name of names) {
      try {
        const src = fs.readFileSync(path.join(assets, name), 'utf8')
        let m
        re.lastIndex = 0
        while ((m = re.exec(src))) {
          map[m[1]] = { surface: m[2].toLowerCase(), accent: m[3].toLowerCase(), text: m[4].toLowerCase() }
          matched++
        }
      } catch {}
    }
    if (matched > 0) break
  }
  return map
}

function getThemePresetMap() {
  if (!freeBuffThemePresetCache) {
    freeBuffThemePresetCache = { ...FREEBUFF_THEME_FALLBACK, ...readFreeBuffThemeBundlePresets() }
  }
  return freeBuffThemePresetCache
}

function validThemeColors(colors) {
  if (!colors || typeof colors !== 'object') return null
  const hex = /^#[0-9a-f]{6}$/i
  if (typeof colors.surface !== 'string' || !hex.test(colors.surface)) return null
  if (typeof colors.accent !== 'string' || !hex.test(colors.accent)) return null
  if (typeof colors.text !== 'string' || !hex.test(colors.text)) return null
  return { surface: colors.surface.toLowerCase(), accent: colors.accent.toLowerCase(), text: colors.text.toLowerCase() }
}

function readFreeBuffThemePreference() {
  try {
    const dir = findFreeBuffAppDataDir()
    if (!dir) return 'system'
    const value = fs.readFileSync(path.join(dir, 'theme'), 'utf8').trim()
    if (value === 'dark' || value === 'light' || value === 'system') return value
  } catch {}
  return 'system'
}

function baseThemeFor(pref) {
  const dark = pref === 'system' ? nativeTheme.shouldUseDarkColors : pref !== 'light'
  const key = dark ? 'dark' : 'light'
  return { id: key, colors: { ...FREEBUFF_BASE_COLORS[key] } }
}

function resolveFreeBuffTheme(appearance) {
  const prefs = appearance && typeof appearance === 'object' ? (appearance.preferences || appearance) : null
  const pref = readFreeBuffThemePreference()
  if (prefs && typeof prefs.selectedPreset === 'string') {
    const selected = prefs.selectedPreset.trim()
    if (selected === 'system') return baseThemeFor(pref)
    if (selected === 'dark' || selected === 'light') {
      return { id: selected, colors: { ...FREEBUFF_BASE_COLORS[selected] } }
    }
    if (Array.isArray(prefs.customPresets)) {
      const custom = prefs.customPresets.find((item) => item && item.id === selected)
      const colors = custom && validThemeColors(custom.colors)
      if (colors) return { id: selected, colors }
    }
    const preset = getThemePresetMap()[selected]
    if (preset) return { id: selected, colors: { ...preset } }
  }
  return baseThemeFor(pref)
}

function refreshFreeBuffTheme(notify) {
  const override = process.env.BUFFY_FREEBUFF_APPEARANCE_JSON
  if (override) {
    let sig = 'missing'
    try {
      const st = fs.statSync(override)
      sig = `${st.mtimeMs}:${st.size}`
    } catch {}
    if (sig !== freeBuffAppearanceSig) {
      if (sig === 'missing') {
        freeBuffAppearance = null
        freeBuffAppearanceSig = sig
      } else {
        try {
          const parsed = JSON.parse(fs.readFileSync(override, 'utf8'))
          if (parsed && typeof parsed === 'object') {
            freeBuffAppearance = parsed
            freeBuffAppearanceSig = sig
            const selected = parsed.preferences && parsed.preferences.selectedPreset
            if (typeof selected === 'string') console.log('[buffy] FreeBuff appearance:', selected)
          }
        } catch {}
      }
    }
  } else {
    const dir = findFreeBuffLocalStorageDir()
    let sig = ''
    if (dir) {
      try {
        sig = dir + '|' + fs.readdirSync(dir)
          .filter((name) => name.endsWith('.log') || name.endsWith('.ldb') || name.endsWith('.sst'))
          .sort()
          .map((name) => {
            try {
              const st = fs.statSync(path.join(dir, name))
              return `${name}:${st.mtimeMs}:${st.size}`
            } catch { return name }
          })
          .join(',')
      } catch {}
    }
    if (sig && sig !== freeBuffAppearanceSig) {
      const value = readLevelDbValue(dir, FREEBUFF_APPEARANCE_KEY)
      const parsed = decodeLevelDbJson(value)
      if (parsed && typeof parsed === 'object') {
        freeBuffAppearance = parsed
        freeBuffAppearanceSig = sig
        const selected = parsed.preferences && parsed.preferences.selectedPreset
        if (typeof selected === 'string') console.log('[buffy] FreeBuff appearance:', selected)
      }
    }
  }
  const next = freeBuffAppearance
    ? resolveFreeBuffTheme(freeBuffAppearance)
    : baseThemeFor(readFreeBuffThemePreference())
  const key = next.id + '|' + next.colors.surface + next.colors.accent + next.colors.text
  const previous = freeBuffThemeId + '|' + freeBuffThemeColors.surface + freeBuffThemeColors.accent + freeBuffThemeColors.text
  if (key === previous) return
  freeBuffThemeId = next.id
  freeBuffThemeColors = next.colors
  if (notify && mascotWin && !mascotWin.isDestroyed()) {
    mascotWin.webContents.send('buffy:theme', { id: freeBuffThemeId, colors: { ...freeBuffThemeColors } })
  }
  console.log('[buffy] FreeBuff theme:', freeBuffThemeId)
}

function watchFreeBuffTheme() {
  refreshFreeBuffTheme(false)
  if (freeBuffThemeTimer) clearInterval(freeBuffThemeTimer)
  freeBuffThemeTimer = setInterval(() => refreshFreeBuffTheme(true), 1000)
  try { nativeTheme.on('updated', () => refreshFreeBuffTheme(true)) } catch {}
}

function findFreeBuffExe() {
  const candidates = []
  const local = process.env.LOCALAPPDATA || ''
  if (local) {
    candidates.push(path.join(local, 'Programs', '@codebufffreebuff-desktop', 'Freebuff.exe'))
    candidates.push(path.join(local, 'Programs', 'Freebuff', 'Freebuff.exe'))
    candidates.push(path.join(local, 'Programs', 'FreeBuff', 'FreeBuff.exe'))
    try {
      for (const entry of fs.readdirSync(path.join(local, 'Programs'))) {
        if (/free.?buff/i.test(entry)) candidates.push(path.join(local, 'Programs', entry, 'Freebuff.exe'))
      }
    } catch {}
  }
  const pf = process.env.ProgramFiles || 'C:\\Program Files'
  candidates.push(path.join(pf, 'Freebuff', 'Freebuff.exe'))
  candidates.push(path.join(pf, 'FreeBuff', 'FreeBuff.exe'))
  for (const candidate of candidates) {
    if (candidate && isFile(candidate)) return candidate
  }
  return null
}

function bridgePath() {
  return app.isPackaged
    ? path.join(process.resourcesPath, 'BuffyBridge.exe')
    : path.join(ROOT, 'resources', 'BuffyBridge.exe')
}

function workoutStatePath() {
  return path.join(app.getPath('userData'), 'workout-state.txt')
}

function runBridge(args, stdin, timeoutMs) {
  return new Promise((resolve) => {
    const exe = bridgePath()
    if (!isFile(exe)) {
      resolve({ ok: false, code: 'bridge_missing', error: 'Buffy helper is missing. Reinstall Buffy and try again.' })
      return
    }
    let finished = false
    let stdout = ''
    let stderr = ''
    let child
    const finish = (value) => {
      if (finished) return
      finished = true
      clearTimeout(timer)
      resolve(value)
    }
    const timer = setTimeout(() => {
      try { child && child.kill() } catch {}
      finish({ ok: false, code: 'timeout', error: 'FreeBuff took too long to answer. Open FreeBuff and try again.' })
    }, timeoutMs)
    try {
      child = spawn(exe, args, { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true })
    } catch (error) {
      finish({ ok: false, code: 'bridge_failed', error: 'Could not start the Buffy helper.' })
      return
    }
    child.stdout.setEncoding('utf8')
    child.stderr.setEncoding('utf8')
    child.stdout.on('data', (chunk) => { stdout += chunk })
    child.stderr.on('data', (chunk) => { stderr += chunk })
    child.on('error', () => finish({ ok: false, code: 'bridge_failed', error: 'Could not start the Buffy helper.' }))
    child.on('close', () => {
      let parsed = null
      const lines = stdout.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
      for (let i = lines.length - 1; i >= 0; i--) {
        try {
          const value = JSON.parse(lines[i])
          if (value && typeof value === 'object' && 'ok' in value) { parsed = value; break }
        } catch {}
      }
      if (parsed) {
        finish(parsed)
      } else {
        console.error('[buffy] bridge output:', stdout.trim(), stderr.trim())
        finish({ ok: false, code: 'bridge_failed', error: 'Could not talk to FreeBuff. Open FreeBuff and try again.' })
      }
    })
    try {
      child.stdin.end(stdin || '')
    } catch {}
  })
}

function cliRecentlyUsed() {
  return Date.now() - cliRecentChatAt < CLI_RECENT_USE_MS
}

function openCliWindow(continueChat) {
  const cliExe = findFreeBuffCliExe()
  if (!cliExe) return false
  try {
    const chat = findNewestCliChat()
    const cwd = (chat && cliProjectRootForChat(chat.dir)) || os.homedir()
    const isScript = /\.(cmd|bat)$/i.test(cliExe)
    const cmd = isScript ? (process.env.ComSpec || 'cmd.exe') : cliExe
    const cliArgs = continueChat ? ['--continue'] : []
    const args = isScript ? ['/c', cliExe, ...cliArgs] : cliArgs
    // On Windows a detached console app gets its own console window.
    const child = spawn(cmd, args, { cwd, detached: true, stdio: 'ignore' })
    child.unref()
    return true
  } catch (error) {
    console.error('[buffy] could not open the FreeBuff CLI:', error.message)
    return false
  }
}

async function openFreeBuff() {
  const exe = findFreeBuffExe()
  const useCli = freeBuffCliAvailable() && (!exe || cliRecentlyUsed())
  if (!useCli && exe) {
    return runBridge(['open', '--exe', exe, '--state', workoutStatePath(), '--session', String(workoutSeq)], '', 25000)
  }
  if (openCliWindow(true)) return { ok: true, opened: 'cli' }
  shell.openExternal('https://freebuff.com/app').catch(() => {})
  return { ok: true, opened: 'web' }
}

function validateAttachments(value) {
  if (value == null) return { ok: true, paths: [] }
  if (!Array.isArray(value)) return { ok: false, error: 'Could not add those images.' }
  if (value.length > MAX_ATTACHMENTS) return { ok: false, error: 'You can add up to ' + MAX_ATTACHMENTS + ' images.' }
  const paths = []
  for (const item of value) {
    if (typeof item !== 'string' || !item.trim()) return { ok: false, error: 'One of the images is missing. Pick it again.' }
    const full = path.resolve(item)
    let st
    try { st = fs.statSync(full) } catch { return { ok: false, error: 'One of the images is missing. Pick it again.' } }
    if (!st.isFile()) return { ok: false, error: 'One of the images is missing. Pick it again.' }
    if (st.size <= 0 || st.size > MAX_ATTACHMENT_BYTES) return { ok: false, error: 'Each image must be 10 MB or smaller.' }
    if (!ATTACHMENT_EXTENSIONS.has(path.extname(full).toLowerCase())) {
      return { ok: false, error: 'Use a PNG, JPG, GIF, or BMP image.' }
    }
    if (!paths.includes(full)) paths.push(full)
  }
  return { ok: true, paths }
}

// Types a message into the FreeBuff CLI terminal window (or opens the CLI in a new window
// when none is running). The CLI chat files then carry the work state and the reply back.
const CLI_SEND_POWERSHELL = String.raw`
$ErrorActionPreference = 'Stop'
function Emit($obj) { [Console]::Out.WriteLine(($obj | ConvertTo-Json -Compress)) }
$result = @{ ok = $false; error = 'Could not find the FreeBuff CLI window. Open FreeBuff in a terminal and try again.' }
try {
  Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
public class BuffyCliWin {
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc cb, IntPtr l);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool BringWindowToTop(IntPtr h);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int cmd);
  [DllImport("user32.dll")] static extern bool AttachThreadInput(uint a, uint b, bool attach);
  [DllImport("kernel32.dll")] static extern bool FreeConsole();
  [DllImport("kernel32.dll")] static extern bool AttachConsole(uint pid);
  [DllImport("kernel32.dll")] static extern IntPtr GetConsoleWindow();
  [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
  public class Info { public long Hwnd; public uint Pid; public string Cls; public string Title; }
  public static List<Info> Windows() {
    List<Info> list = new List<Info>();
    EnumWindows(delegate(IntPtr h, IntPtr l) {
      if (!IsWindowVisible(h)) return true;
      uint pid;
      GetWindowThreadProcessId(h, out pid);
      StringBuilder c = new StringBuilder(256);
      GetClassName(h, c, 256);
      StringBuilder t = new StringBuilder(512);
      GetWindowText(h, t, 512);
      Info i = new Info();
      i.Hwnd = h.ToInt64();
      i.Pid = pid;
      i.Cls = c.ToString();
      i.Title = t.ToString();
      list.Add(i);
      return true;
    }, IntPtr.Zero);
    return list;
  }
  public static long ConsoleWindowFor(uint pid) {
    FreeConsole();
    bool ok = AttachConsole(pid);
    IntPtr h = ok ? GetConsoleWindow() : IntPtr.Zero;
    FreeConsole();
    return h.ToInt64();
  }
  public static bool IsClass(long hwnd, string cls) {
    StringBuilder c = new StringBuilder(256);
    GetClassName(new IntPtr(hwnd), c, 256);
    return string.Equals(c.ToString(), cls, StringComparison.Ordinal);
  }
  public static bool IsVisible(long hwnd) { return IsWindowVisible(new IntPtr(hwnd)); }
  public static long Foreground() { return GetForegroundWindow().ToInt64(); }
  public static bool ForceForeground(long hwnd) {
    IntPtr h = new IntPtr(hwnd);
    long fg = GetForegroundWindow().ToInt64();
    uint fgThread = 0;
    uint pid = 0;
    if (fg != 0) fgThread = GetWindowThreadProcessId(new IntPtr(fg), out pid);
    uint me = GetCurrentThreadId();
    if (fgThread != 0 && fgThread != me) AttachThreadInput(me, fgThread, true);
    if (IsIconic(h)) ShowWindow(h, 9); else ShowWindow(h, 5);
    BringWindowToTop(h);
    SetForegroundWindow(h);
    if (fgThread != 0 && fgThread != me) AttachThreadInput(me, fgThread, false);
    return GetForegroundWindow().ToInt64() == hwnd;
  }
}
'@
  Add-Type -AssemblyName System.Windows.Forms

  $exe = $env:BUFFY_CLI_EXE
  $cwd = $env:BUFFY_CLI_CWD
  $prompt = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($env:BUFFY_CLI_PROMPT_B64))
  $allowStart = ($env:BUFFY_CLI_START -eq '1')
  $continueChat = ($env:BUFFY_CLI_CONTINUE -eq '1')

  $procList = @()
  try { $procList = @(Get-CimInstance Win32_Process | Select-Object ProcessId, ParentProcessId, Name) }
  catch { $procList = @(Get-WmiObject Win32_Process | Select-Object ProcessId, ParentProcessId, Name) }
  $names = @{}
  $parents = @{}
  foreach ($p in $procList) {
    $k = [uint32]$p.ProcessId
    $names[$k] = [string]$p.Name
    $parents[$k] = [uint32]$p.ParentProcessId
  }
  $fbPids = @()
  foreach ($k in @($names.Keys)) {
    if ($names[$k] -match '^freebuff(\.exe)?$') { $fbPids += $k }
  }
  $wins = @([BuffyCliWin]::Windows())
  $wtWins = @($wins | Where-Object { $_.Cls -eq 'CASCADIA_HOSTING_WINDOW_CLASS' })

  function Resolve-Host([uint32]$procId) {
    $h = [BuffyCliWin]::ConsoleWindowFor($procId)
    if ($h -ne 0 -and [BuffyCliWin]::IsVisible($h) -and [BuffyCliWin]::IsClass($h, 'ConsoleWindowClass')) {
      return [long]$h
    }
    $cur = $procId
    for ($i = 0; $i -lt 12; $i++) {
      if (-not $parents.ContainsKey($cur)) { break }
      $par = $parents[$cur]
      if ($par -eq 0 -or $par -eq $cur) { break }
      $name = ''
      if ($names.ContainsKey($par)) { $name = $names[$par] }
      if ($name -match '^(WindowsTerminal|wt)(\.exe)?$') {
        # Only type into a Windows Terminal window when its process has a single window.
        $cands = @($wtWins | Where-Object { $_.Pid -eq $par })
        if ($cands.Count -eq 1) { return [long]$cands[0].Hwnd }
        return [long]0
      }
      if ($name -match '^(Code|Code - Insiders|Cursor|Windsurf|idea64|devenv)(\.exe)?$') { return [long]0 }
      $cur = $par
    }
    return [long]0
  }

  $target = [long]0
  foreach ($pid0 in @($fbPids | Sort-Object -Descending)) {
    $h = Resolve-Host $pid0
    if ($h -ne 0) { $target = [long]$h; break }
  }
  $mode = 'existing'
  if ($target -eq 0) {
    if ($fbPids.Count -gt 0) { throw 'Could not find the FreeBuff CLI window. Click the FreeBuff CLI terminal and try again.' }
    if (-not $allowStart) { throw 'FreeBuff CLI is not open.' }
    if (-not (Test-Path -LiteralPath $exe)) { throw 'FreeBuff CLI was not found.' }
    $before = @{}
    foreach ($w in $wins) { $before[[long]$w.Hwnd] = $true }
    $sp = @{ FilePath = $exe; WorkingDirectory = $cwd; PassThru = $true }
    if ($continueChat) { $sp.ArgumentList = @('--continue') }
    $proc = Start-Process @sp
    $mode = 'started'
    $deadline = (Get-Date).AddSeconds(25)
    while ((Get-Date) -lt $deadline -and $target -eq 0) {
      Start-Sleep -Milliseconds 350
      $h = [BuffyCliWin]::ConsoleWindowFor([uint32]$proc.Id)
      if ($h -ne 0 -and [BuffyCliWin]::IsVisible($h) -and [BuffyCliWin]::IsClass($h, 'ConsoleWindowClass')) { $target = [long]$h; break }
      $h = Resolve-Host ([uint32]$proc.Id)
      if ($h -ne 0) { $target = [long]$h; break }
      $new = @()
      foreach ($w in @([BuffyCliWin]::Windows())) {
        if (($w.Cls -eq 'ConsoleWindowClass' -or $w.Cls -eq 'CASCADIA_HOSTING_WINDOW_CLASS') -and -not $before.ContainsKey([long]$w.Hwnd)) { $new += $w }
      }
      if ($new.Count -eq 1) { $target = [long]$new[0].Hwnd; break }
    }
    if ($target -eq 0) { throw 'The FreeBuff CLI window did not open in time. Open FreeBuff in a terminal and try again.' }
    Start-Sleep -Seconds 6
  }

  $front = $false
  for ($i = 0; $i -lt 15 -and -not $front; $i++) {
    if ([BuffyCliWin]::ForceForeground($target)) { $front = $true; break }
    Start-Sleep -Milliseconds 200
  }
  if (-not $front) { throw 'Could not bring the FreeBuff CLI window to the front. Click the CLI window and try again.' }

  $oldClip = $null
  $hadOld = $false
  try { $oldClip = Get-Clipboard -Raw; $hadOld = $true } catch {}
  Set-Clipboard -Value $prompt
  Start-Sleep -Milliseconds 150
  [System.Windows.Forms.SendKeys]::SendWait('^v')
  Start-Sleep -Milliseconds 400
  [System.Windows.Forms.SendKeys]::SendWait('{ENTER}')
  Start-Sleep -Milliseconds 700
  try {
    if ($hadOld -and $oldClip -ne $null -and [BuffyCliWin]::Foreground() -eq $target) { Set-Clipboard -Value $oldClip }
  } catch {}
  $result = @{ ok = $true; mode = $mode; hwnd = $target }
} catch {
  $result = @{ ok = $false; error = [string]$_.Exception.Message }
}
Emit $result
`

function runCliTypingHelper(options) {
  return new Promise((resolve) => {
    if (process.platform !== 'win32') {
      resolve({ ok: false, error: 'Sending to the FreeBuff CLI works on Windows only.' })
      return
    }
    const ps = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
    let child = null
    let finished = false
    const finish = (value) => {
      if (finished) return
      finished = true
      clearTimeout(timer)
      resolve(value)
    }
    const timer = setTimeout(() => {
      try { child && child.kill() } catch {}
      finish({ ok: false, error: 'The FreeBuff CLI window did not answer in time. Click the CLI window and try again.' })
    }, 50000)
    try {
      child = spawn(ps, ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-EncodedCommand', Buffer.from(CLI_SEND_POWERSHELL, 'utf16le').toString('base64')], {
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true,
        env: {
          ...process.env,
          BUFFY_CLI_EXE: options.exe || '',
          BUFFY_CLI_CWD: options.cwd || '',
          BUFFY_CLI_PROMPT_B64: Buffer.from(options.prompt || '', 'utf8').toString('base64'),
          BUFFY_CLI_START: options.allowStart ? '1' : '0',
          BUFFY_CLI_CONTINUE: options.continueChat ? '1' : '0',
        },
      })
    } catch {
      finish({ ok: false, error: 'Could not start the Windows helper.' })
      return
    }
    let out = ''
    let err = ''
    child.stdout.setEncoding('utf8')
    child.stderr.setEncoding('utf8')
    child.stdout.on('data', (chunk) => { out += chunk })
    child.stderr.on('data', (chunk) => { err += chunk })
    child.on('error', () => finish({ ok: false, error: 'Could not start the Windows helper.' }))
    child.on('close', () => {
      const lines = out.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
      for (let i = lines.length - 1; i >= 0; i--) {
        try {
          const value = JSON.parse(lines[i])
          if (value && typeof value === 'object' && 'ok' in value) { finish(value); return }
        } catch {}
      }
      console.error('[buffy] CLI helper output:', out.trim(), err.trim())
      finish({ ok: false, error: 'Could not type into the FreeBuff CLI window. Click the CLI window and try again.' })
    })
  })
}

async function sendToFreeBuffCli(clean, target, attachments) {
  const exe = findFreeBuffCliExe()
  if (!exe) return { ok: false, code: 'not_installed', error: 'FreeBuff was not found on this PC. Install FreeBuff Desktop or the FreeBuff CLI, then try again.' }
  if (process.platform !== 'win32') return { ok: false, code: 'cli_platform', error: 'Sending to the FreeBuff CLI works on Windows only.' }
  const chat = findNewestCliChat()
  if (chat && chat.mtime > cliRecentChatAt) cliRecentChatAt = chat.mtime
  const cwd = (chat && cliProjectRootForChat(chat.dir)) || os.homedir()
  let prompt = clean
  for (const file of attachments) prompt += (prompt ? ' ' : '') + '[image: ' + file + ']'
  // The CLI submits on Enter, so a pasted message must be one line.
  prompt = prompt.replace(/\s*\r?\n\s*/g, ' ').trim()
  if (!prompt) return { ok: false, code: 'empty', error: 'Type a message or add an image.' }
  const since = Date.now()
  const typed = await runCliTypingHelper({ exe, cwd, prompt, allowStart: true, continueChat: target === 'current' })
  if (!typed || !typed.ok) {
    return { ok: false, code: 'cli_send_failed', error: (typed && typed.error) || 'Could not type into the FreeBuff CLI window. Click the CLI window and try again.' }
  }
  const delivered = await waitForCliDelivery(prompt, since, 20000)
  if (!delivered) {
    return { ok: false, code: 'cli_not_confirmed', error: 'Buffy typed the message, but the FreeBuff CLI did not start it. Check the CLI window and try again.' }
  }
  return { ok: true, via: 'cli', targetUsed: target === 'current' ? 'current' : 'buffy' }
}

function focusMascotAfterSend() {
  if (mascotWin && !mascotWin.isDestroyed() && mascotWin.isVisible()) {
    try { mascotWin.focus() } catch {}
  }
}

async function sendToFreeBuff(text, target, files = []) {
  const clean = cleanPrompt(text, MAX_MESSAGE_LENGTH)
  const attachments = Array.isArray(files) ? files.filter((file) => typeof file === 'string' && file) : []
  if (!clean && !attachments.length) return { ok: false, code: 'empty', error: 'Type a message or add an image.' }
  const exe = findFreeBuffExe()
  // Use the CLI when it is the FreeBuff in use (or when FreeBuff Desktop is not installed).
  if (freeBuffCliAvailable() && (!exe || cliRecentlyUsed())) {
    const result = await sendToFreeBuffCli(clean, target, attachments)
    if (result && result.ok) {
      if (clean) {
        config.recent = [clean, ...config.recent.filter((t) => t !== clean)].slice(0, 8)
        saveConfig()
      }
      focusMascotAfterSend()
    }
    return result
  }
  if (!exe) {
    return {
      ok: false,
      code: 'not_installed',
      error: 'FreeBuff was not found on this PC. Install FreeBuff Desktop or the FreeBuff CLI, then try again.',
    }
  }
  const session = workoutSeq + 1
  const args = [
    'send', '--exe', exe, '--target', target === 'current' ? 'current' : 'buffy',
    '--state', workoutStatePath(), '--session', String(session),
  ]
  for (const file of attachments) args.push('--attach', file)
  const result = await runBridge(args, clean, 90000)
  if (result && result.ok) {
    if (clean) {
      config.recent = [clean, ...config.recent.filter((t) => t !== clean)].slice(0, 8)
      saveConfig()
    }
    workoutBaselineCount = Number.isFinite(result.assistantBefore) ? result.assistantBefore : 0
    workoutBaselineReply = typeof result.replyBefore === 'string' ? result.replyBefore : ''
    workoutSentText = clean
    beginWorkoutWatch(exe, session)
  }
  focusMascotAfterSend()
  return result
}

// ---------------------------------------------------------------- workout monitor

function sendWorkState(state) {
  if (mascotWin && !mascotWin.isDestroyed()) mascotWin.webContents.send('buffy:work-state', state)
}

function beginWorkoutWatch(exe, session) {
  workoutSeq = session
  clearTimeout(workoutTimer)
  workoutActive = true
  workoutIdleSince = 0
  workoutMissingSince = 0
  workoutSawWorking = false
  workoutStartedAt = Date.now()
  sendWorkState({ working: true, done: false, startedAt: workoutStartedAt })
  workoutTimer = setTimeout(() => pollWorkout(session, exe), 600)
}

function isNewWorkoutReply(reply, count, lastUser) {
  if (!reply) return false
  if (count > workoutBaselineCount || reply !== workoutBaselineReply) return true
  if (workoutSawWorking) return true
  const sent = (workoutSentText || '').replace(/\s+/g, ' ').trim()
  const last = (lastUser || '').replace(/\s+/g, ' ').trim()
  return !!sent && !!last && last === sent
}

async function pollWorkout(seq, exe) {
  if (seq !== workoutSeq || !workoutActive) return
  const elapsed = Date.now() - workoutStartedAt
  let status = null
  try {
    status = await runBridge([
      'status', '--exe', exe,
      '--state', workoutStatePath(), '--session', String(seq),
    ], '', 6000)
  } catch {}
  if (seq !== workoutSeq || !workoutActive) return
  if (status && status.ok && status.found) {
    workoutMissingSince = 0
    if (status.working) {
      workoutSawWorking = true
      workoutIdleSince = 0
    } else {
      const reply = typeof status.reply === 'string' ? status.reply.trim() : ''
      const count = Number.isFinite(status.assistantCount) ? status.assistantCount : 0
      const lastUser = typeof status.lastUser === 'string' ? status.lastUser : ''
      if (isNewWorkoutReply(reply, count, lastUser)) {
        // Confirm with one more short poll that the response really finished and the text is settled.
        if (workoutIdleSince && Date.now() - workoutIdleSince >= 250) {
          finishWorkout(seq, status)
          return
        }
        if (!workoutIdleSince) workoutIdleSince = Date.now()
        workoutTimer = setTimeout(() => pollWorkout(seq, exe), 350)
        return
      }
      // FreeBuff can show the idle button a moment before the final answer text renders.
      // Keep polling for a new reply instead of finishing with an empty bubble.
      if (!workoutIdleSince) workoutIdleSince = Date.now()
      else if (Date.now() - workoutIdleSince > 12000) {
        finishWorkout(seq, null)
        return
      }
    }
  } else {
    workoutIdleSince = 0
    if (!workoutMissingSince) workoutMissingSince = Date.now()
    else if (Date.now() - workoutMissingSince > 4500) {
      finishWorkout(seq, null)
      return
    }
  }
  if (elapsed > 20 * 60 * 1000) {
    finishWorkout(seq, null)
    return
  }
  const delay = status && status.ok && status.found && status.working ? 900 : 550
  workoutTimer = setTimeout(() => pollWorkout(seq, exe), delay)
}

function finishWorkout(seq, status) {
  if (seq !== workoutSeq) return
  clearTimeout(workoutTimer)
  workoutTimer = null
  workoutActive = false
  workoutIdleSince = 0
  workoutMissingSince = 0
  let reply = status && typeof status.reply === 'string' ? status.reply.trim() : ''
  const count = status && Number.isFinite(status.assistantCount) ? status.assistantCount : 0
  const lastUser = status && typeof status.lastUser === 'string' ? status.lastUser : ''
  const isNewReply = isNewWorkoutReply(reply, count, lastUser)
  if (!isNewReply) reply = ''
  if (reply) {
    lastReplyShown = reply
    if (reply.length > 4000) reply = reply.slice(0, 4000).trimEnd() + '…'
  }
  void cleanupWorkoutState(seq)
  sendWorkState({ working: false, done: true, reply })
}

function cleanupWorkoutState(seq) {
  return runBridge(['cleanup', '--state', workoutStatePath(), '--session', String(seq || 0)], '', 5000).catch(() => {})
}

function cleanupWorkoutStateSync() {
  try {
    const exe = bridgePath()
    if (!isFile(exe)) return
    execFileSync(exe, ['cleanup', '--state', workoutStatePath()], { timeout: 3500, windowsHide: true })
  } catch {}
}

function stopWorkoutWatch() {
  workoutSeq += 1
  clearTimeout(workoutTimer)
  workoutTimer = null
  workoutActive = false
  workoutIdleSince = 0
  workoutMissingSince = 0
  workoutSawWorking = false
}

// ---------------------------------------------------------------- FreeBuff CLI watch

// Buffy follows FreeBuff CLI tasks from the CLI chat files. When the CLI starts a task,
// the pet shows his working animation; when the CLI finishes, the pet shows the done hop
// and the reply bubble shows the final answer. This works for every pet (built-in and
// custom) and for tasks started in the terminal or from Buffy.

let cliWatchTimer = null
let cliWatchRunning = false
let cliWatchStartedAt = 0
let cliTrack = null

function startCliWatch() {
  if (cliWatchRunning) return
  cliWatchRunning = true
  cliWatchStartedAt = Date.now()
  cliTrack = null
  const tick = () => {
    cliWatchTimer = null
    if (!cliWatchRunning) return
    try { pollCliWatch() } catch (error) { console.error('[buffy] CLI watch:', error.message) }
    if (cliWatchRunning) cliWatchTimer = setTimeout(tick, CLI_POLL_MS)
  }
  tick()
}

function stopCliWatch() {
  cliWatchRunning = false
  if (cliWatchTimer) clearTimeout(cliWatchTimer)
  cliWatchTimer = null
  cliTrack = null
}

function sendCliWorkState(state) {
  // The desktop workout watcher owns the pet while Buffy sends to FreeBuff Desktop.
  if (workoutActive) return
  sendWorkState(state)
}

function cliTrackIsPending(snap) {
  if (snap.lastUserId >= 0 && snap.lastAiId < snap.lastUserId) {
    // Slash commands like /new or /model do not start a task.
    return !/^\s*\//.test(snap.lastUserText)
  }
  if (snap.lastAiId > snap.lastUserId) return !snap.complete
  return false
}

function startCliWork(now) {
  if (!cliTrack) return
  cliTrack.working = true
  cliTrack.startedAt = now
  cliTrack.completeSince = 0
  sendCliWorkState({ working: true, done: false, startedAt: now, source: 'cli' })
}

function finishCliWork(reply, force) {
  if (!cliTrack) return
  const wasWorking = cliTrack.working
  cliTrack.working = false
  cliTrack.startedAt = 0
  cliTrack.completeSince = 0
  if (!wasWorking && !force) return
  let clean = typeof reply === 'string' ? reply.trim() : ''
  if (clean.length > CLI_MAX_REPLY) clean = clean.slice(0, CLI_MAX_REPLY).trimEnd() + '…'
  if (clean) lastReplyShown = clean
  sendCliWorkState({ working: false, done: true, reply: clean, source: 'cli' })
}

function pollCliWatch() {
  if (!fs.existsSync(freeBuffCliProjectsDir())) return
  const now = Date.now()
  const chat = findNewestCliChat()
  if (!chat) return
  if (chat.mtime > cliRecentChatAt) cliRecentChatAt = chat.mtime
  if (cliTrack && cliTrack.key !== chat.key) {
    // A newer chat took over: end the old watch (no reply) and watch the new chat.
    if (cliTrack.working) finishCliWork('', true)
    cliTrack = null
  }
  const snap = readCliChatSnapshot(chat)
  if (!snap) return
  let isNew = false
  if (!cliTrack) {
    isNew = true
    cliTrack = {
      key: chat.key,
      working: false,
      startedAt: 0,
      completeSince: 0,
      count: snap.count,
      sent: snap.sent,
      finished: snap.finished,
      answerKey: snap.answerKey,
    }
  }
  const tr = cliTrack
  const activity = isNew || snap.count !== tr.count || snap.sent !== tr.sent || snap.finished !== tr.finished || snap.answerKey !== tr.answerKey
  tr.count = snap.count
  tr.sent = snap.sent
  tr.finished = snap.finished
  tr.answerKey = snap.answerKey
  const fresh = now - chat.mtime < CLI_STARTUP_FRESH_MS
  const atStartup = now - cliWatchStartedAt < 3000
  const pending = cliTrackIsPending(snap)
  const done = snap.lastAiId > snap.lastUserId && snap.complete && !!snap.answer
  if (pending) {
    tr.completeSince = 0
    if (!tr.working) {
      // Start for new CLI activity, or for a task already running when Buffy starts.
      if (activity && fresh) startCliWork(now)
    } else if (now - tr.startedAt > CLI_WORK_TIMEOUT_MS || (now - tr.startedAt > 60000 && now - chat.mtime > CLI_STALL_MS)) {
      finishCliWork('', true)
    }
    return
  }
  if (done) {
    tr.completeSince = 0
    if (tr.working || (activity && !atStartup && fresh)) finishCliWork(snap.answer, true)
    return
  }
  // The last CLI message is complete but has no text yet (or there is no user message).
  if (tr.working) {
    if (snap.complete) {
      if (!tr.completeSince) tr.completeSince = now
      else if (now - tr.completeSince > 4000 || now - tr.startedAt > CLI_WORK_TIMEOUT_MS) finishCliWork('', true)
    } else {
      tr.completeSince = 0
      if (now - tr.startedAt > CLI_WORK_TIMEOUT_MS) finishCliWork('', true)
    }
  }
}

// ---------------------------------------------------------------- windows

// The window is much bigger than the visible pet: the empty band above him is the
// speech-bubble room. Clamp on the pet's visible box (reported by the renderer in
// window coordinates) so he can reach every edge of the screen.
//
// While a bubble is open there are two axes of layout:
//   above / below - the bubble is drawn in the band above the pet (normal layout), or
//                   the pet sits near the top of the screen, so the window moves down
//                   and the page flips: the pet goes to the top of the window and the
//                   bubble opens under him (.stage.bubble-below in styles.css);
//   left / right  - the pet sits near a side edge of the screen, so the window moves
//                   sideways and the page flips: the pet goes to that window edge and
//                   the bubble opens toward the middle of the screen
//                   (.stage.flip-left / .stage.flip-right in styles.css).
// The pet stays on the same screen spot in every layout.

const PET_CLAMP_MARGIN = 4
// Until the renderer reports the real pet box (right after startup) use a box larger
// than any idle pet, so a saved position is never pulled away from a screen edge.
// Shifted by the window growth (336, 260) from the old 464x540 window.
const PET_BOX_START = Object.freeze({ left: 496, top: 560, right: 756, bottom: 820 })
// Top of the visible pet inside the window in the "bubble below" layout (.stage padding-top).
const BELOW_ART_TOP = 6
// Room above the pet needed for the hover hint pill before it moves under the pet.
const HINT_TOP_ROOM = 48
// Extra window room below the pet when the hover hint moves under him (window moves down
// by this much and the pet moves up inside the window, so he stays on the same spot).
const HINT_BELOW_SHIFT = 64
// Room kept between the window content and the screen edge in the flip layouts.
const EDGE_ROOM = 10
// Room needed on the left for the hover hint and the side buttons before the pet flips
// to the left-edge layout (the hint is about 360px wide).
const HINT_ROOM = 400

let petBox = { ...PET_BOX_START }
// null while the bubble is closed; otherwise the open bubble layout: 'above' or 'below'.
let bubbleSide = null
// null, 'left' or 'right': the pet's side layout. It stays on while the bubble is closed
// too, so the side buttons and the hover hint always have room on screen.
let bubbleEdge = null
// Current bubble size and its top edge inside the window in the normal layout.
let bubbleW = config.bubbleWidth == null ? BUBBLE_W : clampBubbleWidth(config.bubbleWidth)
let bubbleH = 0
let bubbleTop = 6
// Current vertical window shift for the "hint under the pet" layout (0 or HINT_BELOW_SHIFT).
let hintShiftPx = 0
// True once the page has reported the real pet art box (before that petBox is a guess).
let petBoxKnown = false

// Window x offset that puts the pet's art at the window edge for a flip layout.
function flipShiftFor(edge) {
  if (edge === 'left') return EDGE_ROOM - petBox.left
  if (edge === 'right') return (WIN_BOUNDS_W - EDGE_ROOM) - petBox.right
  return 0
}

// The pet's box in window coordinates for a bubble layout: the flip layouts move the
// pet to the window edge, the "below" layout moves him to the top.
function petBoxFor(edge, side) {
  const dx = flipShiftFor(edge)
  const dy = side === 'below' ? BELOW_ART_TOP - petBox.top : 0
  return {
    left: petBox.left + dx,
    top: petBox.top + dy,
    right: petBox.right + dx,
    bottom: petBox.bottom + dy,
  }
}

// The bubble's box in window coordinates for a bubble layout.
function bubbleBoxFor(edge, side) {
  const left = edge === 'left'
    ? STAGE_PAD_LEFT
    : edge === 'right'
      ? WIN_BOUNDS_W - EDGE_ROOM - bubbleW
      : WIN_BOUNDS_W - STAGE_PAD_RIGHT - bubbleW
  if (side === 'below') {
    // In the below layout the bubble sits under the pet, at the bottom of the window.
    const top = WIN_H + 24 - petBox.top
    return { left, top, right: left + bubbleW, bottom: top + bubbleH }
  }
  return { left, top: bubbleTop, right: left + bubbleW, bottom: bubbleTop + bubbleH }
}

// The pet's box in window coordinates for the current layout, including the vertical
// shift of the "hint under the pet" layout while the bubble is closed.
function petBoxForCurrent(edge, side) {
  const b = petBoxFor(edge, side)
  if (side === null && hintShiftPx) {
    return { left: b.left, top: b.top - hintShiftPx, right: b.right, bottom: b.bottom - hintShiftPx }
  }
  return b
}

function targetDisplayFor(x, y, box) {
  const b = box || petBoxForCurrent(bubbleEdge, bubbleSide)
  const center = {
    x: x + (b.left + b.right) / 2,
    y: y + (b.top + b.bottom) / 2,
  }
  return screen.getDisplayNearestPoint({ x: Math.round(center.x), y: Math.round(center.y) })
}

// Free placement: the visible pet stays inside the display's work area.
function clampPetPosition(x, y) {
  return clampToArea(x, y, targetDisplayFor(x, y, petBox).workArea, petBox, PET_CLAMP_MARGIN)
}

// Box (window coordinates) that must stay on screen while a bubble is open: the bubble
// plus the pet in the current layout.
function openBox(side, edge) {
  const b = bubbleBoxFor(edge, side)
  const p = petBoxFor(edge, side)
  return {
    left: Math.min(b.left, p.left),
    top: Math.min(b.top, p.top),
    right: Math.max(b.right, p.right),
    bottom: Math.max(b.bottom, p.bottom),
  }
}

function clampPosition(x, y) {
  const box = bubbleSide ? openBox(bubbleSide, bubbleEdge) : petBoxForCurrent(bubbleEdge, null)
  return clampToArea(x, y, targetDisplayFor(x, y, box).workArea, box, PET_CLAMP_MARGIN)
}

// Window y that puts the pet's art at BELOW_ART_TOP while the "bubble below" layout is on.
function belowWindowY(y) {
  return Math.round(y + petBox.top - BELOW_ART_TOP)
}

// Window x that keeps the pet on his own screen spot x in a flip layout.
function windowXFor(x, edge) {
  if (edge === 'left') return Math.round(x + petBox.left - EDGE_ROOM)
  if (edge === 'right') return Math.round(x + petBox.right - (WIN_BOUNDS_W - EDGE_ROOM))
  return x
}

// The pet's own window x from a window x in a flip layout.
function normalXFrom(x, edge) {
  if (edge === 'left') return x - (petBox.left - EDGE_ROOM)
  if (edge === 'right') return x - (petBox.right - (WIN_BOUNDS_W - EDGE_ROOM))
  return x
}

// The pet's own window spot, from the current window position (which may be moved
// sideways or down for the open bubble).
function restingSpot(x, y) {
  const nx = normalXFrom(x, bubbleEdge)
  let ny = bubbleSide === 'below' ? y + BELOW_ART_TOP - petBox.top : y
  if (bubbleSide === null) ny -= hintShiftPx
  return clampPetPosition(nx, ny)
}

// True when the pet's art top at the normal-layout spot (x, y) is so close to the top of
// the screen that the hover hint above him would be cut off.
function petTopNearEdgeAt(x, y) {
  const area = targetDisplayFor(x, y, petBox).workArea
  return y + petBox.top < area.y + HINT_TOP_ROOM
}

// Window position for the pet's own spot (x, y) in a layout. `top` tells the page to
// move the hover hint under the pet (and the pet up inside the window).
function layoutWindowPos(x, y, edge, side) {
  const top = side === null && petTopNearEdgeAt(x, y)
  return {
    x: windowXFor(x, edge),
    y: (side === 'below' ? belowWindowY(y) : y) + (top ? HINT_BELOW_SHIFT : 0),
    top,
  }
}

// Pick the side layout for the pet's own window spot x: 'left' or 'right' when the pet
// is near a side edge (so the buttons, hover hint and bubble have room), otherwise null.
function chooseEdge(x, area) {
  const leftLimit = area.x + PET_CLAMP_MARGIN
  const rightLimit = area.x + area.width - PET_CLAMP_MARGIN
  const petLeft = x + petBox.left
  // Near the left edge: flip so the buttons and the hover hint have room to the right.
  if (petLeft < leftLimit + HINT_ROOM) return 'left'
  // The bubble in the normal layout sits at the right of the content box.
  const bubbleLeft = x + WIN_BOUNDS_W - STAGE_PAD_RIGHT - bubbleW
  const bubbleRight = x + WIN_BOUNDS_W - STAGE_PAD_RIGHT
  if (bubbleLeft >= leftLimit && bubbleRight <= rightLimit) return null
  // Otherwise open the bubble toward the side with room.
  if (petLeft + bubbleW <= rightLimit) return 'left'
  return 'right'
}

// True when the pet is so close to the top of the screen that the hover hint above him
// would be cut off. The page then shows the hint under the pet instead.
function petTopNearEdge() {
  if (!mascotWin || mascotWin.isDestroyed()) return false
  if (!petBoxKnown || bubbleSide !== null) return false
  const [x, y] = mascotWin.getPosition()
  const pb = petBoxFor(bubbleEdge, null)
  const area = targetDisplayFor(x, y, pb).workArea
  return (y + pb.top - hintShiftPx) < area.y + HINT_TOP_ROOM
}

function notifyEdge() {
  if (mascotWin && !mascotWin.isDestroyed()) {
    mascotWin.webContents.send('buffy:edge', { edge: bubbleEdge, top: petTopNearEdge() })
  }
}

// Open, close or re-fit the bubble. `layout` is reported by the renderer for the current
// bubble content: { topNeed, bubbleW, bubbleH, customW, customH }.
// Returns the layout to use: { side, edge, bubbleW, bubbleH }.
function handleBubbleState(open, layout) {
  if (!mascotWin || mascotWin.isDestroyed()) return { side: 'above', edge: null, top: false, bubbleW, bubbleH }
  const wantOpen = open === true
  const info = layout && typeof layout === 'object' ? layout : {}
  const [x, y] = mascotWin.getPosition()
  if (!wantOpen) {
    if (!bubbleSide) return { side: 'above', edge: bubbleEdge, top: petTopNearEdge(), bubbleW, bubbleH }
    const rest = restingSpot(x, y)
    bubbleSide = null
    bubbleH = 0
    bubbleTop = 0
    const area = targetDisplayFor(rest.x, rest.y, petBox).workArea
    bubbleEdge = chooseEdge(rest.x, area)
    const target = layoutWindowPos(rest.x, rest.y, bubbleEdge, null)
    hintShiftPx = target.top ? HINT_BELOW_SHIFT : 0
    if (target.x !== x || target.y !== y) placeWindow(target.x, target.y)
    if (rest.x !== config.x || rest.y !== config.y) {
      config.x = rest.x
      config.y = rest.y
      saveConfig()
    }
    notifyEdge()
    return { side: 'above', edge: bubbleEdge, top: target.top, bubbleW, bubbleH }
  }
  // Opening, or re-fitting the open bubble for new content or a new size.
  const rest = restingSpot(x, y)
  const area = targetDisplayFor(rest.x, rest.y, petBox).workArea
  const leftLimit = area.x + PET_CLAMP_MARGIN
  const rightLimit = area.x + area.width - PET_CLAMP_MARGIN
  const topLimit = area.y + PET_CLAMP_MARGIN
  const bottomLimit = area.y + area.height - PET_CLAMP_MARGIN
  const reqW = clampBubbleWidth(info.bubbleW)
  const reqH = clampBubbleHeight(info.bubbleH)
  const customH = info.customH === true
  const topNeedRaw = Number.isFinite(info.topNeed) ? Math.max(0, Math.min(WIN_H, info.topNeed)) : 0
  const edge = chooseEdge(rest.x, area)
  const petLeft = rest.x + petBox.left
  const petRight = rest.x + petBox.right
  // Clamp the bubble width to the room on the chosen side.
  let maxW
  if (edge === 'left') maxW = rightLimit - petLeft
  else if (edge === 'right') maxW = petRight - leftLimit
  else maxW = (rest.x + WIN_BOUNDS_W - STAGE_PAD_RIGHT) - leftLimit
  const bw = Math.max(BUBBLE_MIN_W, Math.min(reqW, Math.floor(maxW)))
  // Room above and below the pet inside the window and on screen.
  const maxAboveWindow = petBox.top - 22.5 - STAGE_PAD_TOP
  const maxAboveScreen = (rest.y + petBox.top - 22.5) - topLimit
  const maxAboveH = Math.min(maxAboveWindow, maxAboveScreen)
  const belowY = belowWindowY(rest.y)
  const belowBubbleTop = WIN_H + 24 - petBox.top
  const maxBelowWindow = petBox.top - 30
  const maxBelowScreen = bottomLimit - (belowY + belowBubbleTop)
  const maxBelowH = Math.min(maxBelowWindow, maxBelowScreen)
  let bh = reqH
  if (customH) bh = Math.max(BUBBLE_MIN_H, Math.min(reqH, Math.floor(Math.max(maxAboveH, maxBelowH))))
  const topNeed = customH ? Math.max(STAGE_PAD_TOP, petBox.top - 22.5 - bh) : topNeedRaw
  let side = 'above'
  let wy = rest.y
  if (rest.y + topNeed < topLimit) {
    // Above does not fit. Try below.
    if (belowY + belowBubbleTop + bh <= bottomLimit) {
      side = 'below'
      wy = belowY
    } else {
      // Neither fits fully: slide down so the bubble fits above as well as possible.
      wy = Math.max(rest.y, topLimit - topNeed)
    }
  }
  if (side === 'above' && customH) {
    const room = (wy + petBox.top - 22.5) - topLimit
    if (bh > room) bh = Math.max(BUBBLE_MIN_H, Math.floor(room))
  }
  if (side === 'below' && customH) {
    const room = bottomLimit - (wy + belowBubbleTop)
    if (bh > room) bh = Math.max(BUBBLE_MIN_H, Math.floor(room))
  }
  bubbleW = bw
  bubbleH = bh
  bubbleTop = side === 'below' ? belowBubbleTop : Math.max(STAGE_PAD_TOP, petBox.top - 22.5 - bh)
  bubbleSide = side
  bubbleEdge = edge
  hintShiftPx = 0
  const wx = windowXFor(rest.x, edge)
  if (wx !== x || wy !== y) placeWindow(wx, wy)
  notifyEdge()
  return { side, edge, top: false, bubbleW: bw, bubbleH: bh }
}

// Resize the open bubble while the user drags its corner. The pet stays on his screen
// spot; the bubble's anchored side stays put and the size is clamped to the screen.
function resizeBubble(payload) {
  if (!mascotWin || mascotWin.isDestroyed() || !bubbleSide) return { ok: false }
  const info = payload && typeof payload === 'object' ? payload : {}
  const reqW = clampBubbleWidth(info.width)
  const reqH = clampBubbleHeight(info.height)
  const [x, y] = mascotWin.getPosition()
  const pb = petBoxFor(bubbleEdge, bubbleSide)
  const screenPet = { left: x + pb.left, top: y + pb.top, right: x + pb.right, bottom: y + pb.bottom }
  const area = targetDisplayFor(x, y, pb).workArea
  const leftLimit = area.x + PET_CLAMP_MARGIN
  const rightLimit = area.x + area.width - PET_CLAMP_MARGIN
  const topLimit = area.y + PET_CLAMP_MARGIN
  const bottomLimit = area.y + area.height - PET_CLAMP_MARGIN
  let maxW
  if (bubbleEdge === 'left') {
    maxW = rightLimit - screenPet.left
  } else {
    const anchorRight = bubbleEdge === 'right'
      ? screenPet.right
      : screenPet.right + (WIN_BOUNDS_W - STAGE_PAD_RIGHT - petBox.right)
    maxW = anchorRight - leftLimit
  }
  let maxH
  if (bubbleSide === 'below') {
    const topAtScale = petBox.top - (WIN_H - 144)
    const bubbleTopScreen = screenPet.top + 162 - topAtScale
    maxH = Math.min(bottomLimit - bubbleTopScreen, petBox.top - 30)
  } else {
    const bubbleBottomScreen = screenPet.top - 22.5
    maxH = Math.min(bubbleBottomScreen - topLimit, petBox.top - 22.5 - STAGE_PAD_TOP)
  }
  const newW = Math.max(BUBBLE_MIN_W, Math.min(reqW, Math.floor(maxW)))
  const newH = Math.max(BUBBLE_MIN_H, Math.min(reqH, Math.floor(maxH)))
  bubbleW = newW
  bubbleH = newH
  bubbleTop = bubbleSide === 'below'
    ? WIN_H + 24 - petBox.top
    : Math.max(STAGE_PAD_TOP, pb.top - 22.5 - newH)
  return { ok: true, width: newW, height: newH }
}

function defaultPosition() {
  const area = screen.getPrimaryDisplay().workArea
  return {
    x: Math.round(area.x + area.width - WIN_BOUNDS_W - 6),
    y: Math.round(area.y + area.height - WIN_H - 4),
  }
}

function initialPosition() {
  if (Number.isFinite(config.x) && Number.isFinite(config.y)) {
    return clampPosition(config.x, config.y)
  }
  return defaultPosition()
}

function applyAlwaysOnTop() {
  if (!mascotWin || mascotWin.isDestroyed()) return
  const onTop = !!config.alwaysOnTop
  // On Windows the "floating" level puts the window under the taskbar band and it
  // loses topmost; "screen-saver" is plain topmost above every normal window.
  const level = onTop ? (process.platform === 'win32' ? 'screen-saver' : 'floating') : 'normal'
  try {
    mascotWin.setAlwaysOnTop(onTop, level)
  } catch {
    try { mascotWin.setAlwaysOnTop(onTop) } catch {}
  }
}

// Move with setBounds and a fixed size. On Windows, setPosition on a transparent
// frameless window makes it grow slightly on every call, which fights the drag.
function placeWindow(x, y) {
  if (!mascotWin || mascotWin.isDestroyed()) return
  mascotWin.setBounds({ x: Math.round(x), y: Math.round(y), width: WIN_BOUNDS_W, height: WIN_H })
}

function createWindow() {
  const pos = initialPosition()
  const iconPath = path.join(ASSETS, app.isPackaged ? 'icon.ico' : 'icon.png')
  mascotWin = new BrowserWindow({
    width: WIN_BOUNDS_W,
    height: WIN_H,
    x: pos.x,
    y: pos.y,
    title: APP_NAME,
    icon: isFile(iconPath) ? iconPath : undefined,
    type: process.platform === 'win32' ? 'toolbar' : undefined,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    focusable: true,
    show: false,
    roundedCorners: false,
    alwaysOnTop: config.alwaysOnTop,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webviewTag: false,
      spellcheck: false,
      backgroundThrottling: false,
    },
  })

  mascotWin.once('ready-to-show', () => {
    if (!mascotWin || mascotWin.isDestroyed()) return
    try { mascotWin.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true }) } catch {}
    mascotWin.showInactive()
    // On Windows the first show can leave the page a few pixels larger than the fixed
    // window box; one setBounds call makes the page 464x540 like the layout expects.
    const [cx, cy] = mascotWin.getPosition()
    placeWindow(cx, cy)
    // Topmost only sticks once the window is shown.
    applyAlwaysOnTop()
    mascotWin.setIgnoreMouseEvents(true, { forward: true })
  })

  mascotWin.on('show', () => applyAlwaysOnTop())

  mascotWin.on('closed', () => {
    mascotWin = null
    bubbleSide = null
    bubbleEdge = null
  })
  // The overlay layout assumes one fixed size; keep the OS from stretching it.
  // Do not resize the window from a resize handler: Electron fires resize during moves,
  // and calling setSize there makes the window fight the drag.
  mascotWin.on('will-resize', (event) => event.preventDefault())
  mascotWin.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  mascotWin.webContents.on('will-navigate', (event) => event.preventDefault())
  mascotWin.webContents.on('did-finish-load', () => console.log('[buffy] renderer loaded'))
  mascotWin.webContents.on('did-fail-load', (_event, code, description, url) => {
    console.error('[buffy] renderer failed to load:', code, description, url)
  })
  mascotWin.webContents.on('preload-error', (_event, preloadPath, error) => {
    console.error('[buffy] preload failed:', preloadPath, error && error.message ? error.message : error)
  })
  mascotWin.webContents.on('console-message', (...args) => {
    const first = args[0]
    if (first && typeof first === 'object' && 'message' in first) {
      console.log('[renderer]', first.level, first.message, `${first.sourceId || ''}:${first.lineNumber || 0}`)
    } else {
      const [, level, message, line, sourceId] = args
      console.log('[renderer]', level, message, `${sourceId || ''}:${line || 0}`)
    }
  })
  mascotWin.webContents.on('render-process-gone', (_event, details) => {
    console.error('[buffy] renderer process gone:', details && details.reason)
  })

  mascotWin.loadFile(path.join(__dirname, 'renderer', 'index.html'))
}

function focusMascotWindow() {
  if (!mascotWin || mascotWin.isDestroyed()) return
  if (!mascotWin.isVisible()) mascotWin.show()
  try { mascotWin.focus() } catch {}
}

function openBubbleFromOutside(mode) {
  if (!mascotWin || mascotWin.isDestroyed()) createWindow()
  focusMascotWindow()
  if (mascotWin && !mascotWin.isDestroyed()) {
    mascotWin.webContents.send('buffy:open-bubble', { mode: mode || 'composer' })
  }
}

function repositionOnDisplayChange() {
  if (!mascotWin || mascotWin.isDestroyed()) return
  const [x, y] = mascotWin.getPosition()
  const rest = restingSpot(x, y)
  const area = targetDisplayFor(rest.x, rest.y, petBox).workArea
  bubbleEdge = chooseEdge(rest.x, area)
  const target = layoutWindowPos(rest.x, rest.y, bubbleEdge, bubbleSide)
  hintShiftPx = bubbleSide === null && target.top ? HINT_BELOW_SHIFT : 0
  const fit = clampPosition(target.x, target.y)
  placeWindow(fit.x, fit.y)
  const spot = restingSpot(fit.x, fit.y)
  config.x = spot.x
  config.y = spot.y
  saveConfig()
  notifyEdge()
}

// ---------------------------------------------------------------- tray

function rebuildTrayMenu() {
  if (!tray) return
  const menu = Menu.buildFromTemplate([
    { label: 'Quick message…', click: () => { if (mascotWin && mascotWin.isDestroyed()) createWindow(); openBubbleFromOutside('composer') } },
    { label: 'Open FreeBuff', click: () => { openFreeBuff() } },
    { label: 'Customize Buffy…', click: () => { if (mascotWin && mascotWin.isDestroyed()) createWindow(); openBubbleFromOutside('pet') } },
    {
      label: 'Pet size',
      submenu: [
        { label: 'Smaller', click: () => adjustPetScale(-0.05) },
        { label: 'Larger', click: () => adjustPetScale(0.05) },
        { type: 'separator' },
        ...[70, 100, 120].map((pct) => ({
          label: pct + '%',
          type: 'radio',
          checked: Math.abs((Number.isFinite(config.petScale) ? config.petScale : 1) * 100 - pct) < 2.6,
          click: () => setConfigPatch({ petScale: pct / 100 }),
        })),
      ],
    },
    { type: 'separator' },
    {
      label: 'Send quick messages to',
      submenu: [
        { label: 'Buffy (assistant)', type: 'radio', checked: config.target === 'buffy', click: () => setConfigPatch({ target: 'buffy' }) },
        { label: 'Current FreeBuff chat', type: 'radio', checked: config.target === 'current', click: () => setConfigPatch({ target: 'current' }) },
      ],
    },
    {
      label: 'Always on top',
      type: 'checkbox',
      checked: config.alwaysOnTop,
      click: (item) => setConfigPatch({ alwaysOnTop: item.checked }),
    },
    {
      label: 'Start with Windows',
      type: 'checkbox',
      checked: config.launchAtLogin,
      click: (item) => setConfigPatch({ launchAtLogin: item.checked }),
    },
    { label: 'Reset mascot position', click: () => {
      if (mascotWin && mascotWin.isDestroyed()) createWindow()
      if (!mascotWin) return
      const p = defaultPosition()
      const area = screen.getPrimaryDisplay().workArea
      const rest = clampPetPosition(p.x, p.y)
      bubbleEdge = chooseEdge(rest.x, area)
      let target = layoutWindowPos(rest.x, rest.y, bubbleEdge, bubbleSide)
      hintShiftPx = bubbleSide === null && target.top ? HINT_BELOW_SHIFT : 0
      if (bubbleSide) target = clampPosition(target.x, target.y)
      placeWindow(target.x, target.y)
      config.x = rest.x
      config.y = rest.y
      saveConfig()
      notifyEdge()
    } },
    { type: 'separator' },
    { label: 'Set up email in FreeBuff…', click: () => { shell.openExternal('https://docs.freebuff.page/integrations').catch(() => {}) } },
    { label: 'Open FreeBuff web', click: () => { shell.openExternal('https://freebuff.com/app').catch(() => {}) } },
    { type: 'separator' },
    { label: 'Quit Buffy', click: () => { quitting = true; app.quit() } },
  ])
  tray.setContextMenu(menu)
}

function createTray() {
  const trayPng = path.join(ASSETS, 'tray.png')
  let image = nativeImage.createFromPath(trayPng)
  if (image.isEmpty()) image = nativeImage.createFromPath(path.join(ASSETS, 'icon-32.png'))
  if (process.platform === 'win32') image = image.resize({ width: 32, height: 32, quality: 'best' })
  tray = new Tray(image)
  tray.setToolTip('Buffy — double-click for FreeBuff, right-click for a quick message')
  rebuildTrayMenu()
  let clickTimer = null
  tray.on('click', () => {
    if (clickTimer) clearTimeout(clickTimer)
    clickTimer = setTimeout(() => {
      clickTimer = null
      openBubbleFromOutside('composer')
    }, 240)
  })
  tray.on('double-click', () => {
    if (clickTimer) { clearTimeout(clickTimer); clickTimer = null }
    openFreeBuff()
  })
}

function openEmailHelp() {
  shell.openExternal('https://docs.freebuff.page/integrations').catch(() => {})
  return { ok: true }
}

// ---------------------------------------------------------------- IPC

function registerIpc() {
  ipcMain.handle('buffy:get-state', () => {
    let mascotSvg = ''
    try { mascotSvg = fs.readFileSync(path.join(ASSETS, 'mascot.svg'), 'utf8') } catch {}
    freeBuffCharacter = readFreeBuffCharacter(freeBuffCharacter)
    refreshFreeBuffTheme(false)
    return {
      config: publicConfig(),
      builtinActions: BUILTIN_ACTIONS.map((a) => ({ ...a })),
      mascotSvg,
      maxCustomActions: MAX_CUSTOM_ACTIONS,
      freebuffFound: !!findFreeBuffExe() || freeBuffCliAvailable(),
      character: freeBuffCharacter,
      theme: { id: freeBuffThemeId, colors: { ...freeBuffThemeColors } },
      customPets: readCustomPetLibrary(),
      edge: bubbleEdge,
      top: petTopNearEdge(),
      version: app.getVersion(),
      platform: process.platform,
    }
  })

  ipcMain.handle('buffy:set-config', (_event, patch) => {
    setConfigPatch(patch)
    return { ok: true, config: publicConfig() }
  })

  ipcMain.handle('buffy:get-custom-pets', () => readCustomPetLibrary())

  ipcMain.handle('buffy:open-pets-folder', async () => {
    ensurePetsFolders()
    const error = await shell.openPath(PETS_DIR)
    return error ? { ok: false, error } : { ok: true }
  })

  ipcMain.handle('buffy:add-action', (_event, action) => {
    if (config.customActions.length >= MAX_CUSTOM_ACTIONS) {
      return { ok: false, error: `You can keep up to ${MAX_CUSTOM_ACTIONS} shortcuts.` }
    }
    const label = cleanLine(action && action.label, 16)
    const prompt = cleanPrompt(action && action.prompt, 500)
    if (!label) return { ok: false, error: 'Give the shortcut a short name.' }
    if (!prompt) return { ok: false, error: 'Type the message this shortcut should send.' }
    if (config.customActions.some((a) => a.label.toLowerCase() === label.toLowerCase())) {
      return { ok: false, error: 'A shortcut with that name already exists.' }
    }
    const item = { id: crypto.randomUUID(), label, prompt }
    config.customActions.push(item)
    saveConfig()
    broadcastConfig()
    return { ok: true, config: publicConfig(), item }
  })

  ipcMain.handle('buffy:remove-action', (_event, id) => {
    const before = config.customActions.length
    config.customActions = config.customActions.filter((a) => a.id !== id)
    if (config.customActions.length !== before) {
      saveConfig()
      broadcastConfig()
    }
    return { ok: true, config: publicConfig() }
  })

  ipcMain.handle('buffy:send', async (_event, payload) => {
    const rawText = payload && payload.text
    const text = typeof rawText === 'string' ? rawText : ''
    const target = payload && payload.target === 'current' ? 'current' : 'buffy'
    const checked = validateAttachments(payload && payload.attachments)
    if (!checked.ok) return { ok: false, code: 'attachment', error: checked.error }
    if (!text.trim() && !checked.paths.length) return { ok: false, code: 'empty', error: 'Type a message or add an image.' }
    return sendToFreeBuff(text, target, checked.paths)
  })

  ipcMain.handle('buffy:open-freebuff', () => openFreeBuff())
  ipcMain.handle('buffy:open-email-help', () => openEmailHelp())

  ipcMain.handle('buffy:get-window-position', () => {
    if (!mascotWin || mascotWin.isDestroyed()) return { x: 0, y: 0 }
    const [x, y] = mascotWin.getPosition()
    return { x, y }
  })

  ipcMain.handle('buffy:save-position', () => {
    if (!mascotWin || mascotWin.isDestroyed()) return { ok: false }
    const [x, y] = mascotWin.getPosition()
    // While the bubble is open the window may be moved for the bubble layout. Save the
    // pet's own spot so he stays there once the bubble closes.
    const rest = restingSpot(x, y)
    const area = targetDisplayFor(rest.x, rest.y, petBox).workArea
    const nextEdge = chooseEdge(rest.x, area)
    const edgeChanged = nextEdge !== bubbleEdge
    bubbleEdge = nextEdge
    const target = layoutWindowPos(rest.x, rest.y, bubbleEdge, bubbleSide)
    const newShift = bubbleSide === null && target.top ? HINT_BELOW_SHIFT : 0
    const shiftChanged = newShift !== hintShiftPx
    hintShiftPx = newShift
    if (target.x !== x || target.y !== y) placeWindow(target.x, target.y)
    config.x = rest.x
    config.y = rest.y
    saveConfig()
    if (edgeChanged || shiftChanged) notifyEdge()
    return { ok: true, edge: bubbleEdge, top: bubbleSide === null && target.top }
  })

  ipcMain.on('buffy:move-window', (_event, value) => {
    if (!mascotWin || mascotWin.isDestroyed() || !value) return
    if (!Number.isFinite(value.x) || !Number.isFinite(value.y)) return
    const next = clampPosition(value.x, value.y)
    placeWindow(next.x, next.y)
  })

  ipcMain.on('buffy:pet-bounds', (_event, box) => {
    const next = validPetBox(box)
    if (!next) return
    if (next.left === petBox.left && next.top === petBox.top && next.right === petBox.right && next.bottom === petBox.bottom) return
    petBox = next
    petBoxKnown = true
    if (!mascotWin || mascotWin.isDestroyed()) return
    const [x, y] = mascotWin.getPosition()
    // In the "bubble below" layout the page keeps the pet's art at the top of the
    // window, so a new size or pet needs no window move.
    if (bubbleSide === 'below') {
      const rest = restingSpot(x, y)
      if (rest.x !== config.x || rest.y !== config.y) {
        config.x = rest.x
        config.y = rest.y
        saveConfig()
      }
      return
    }
    // A different pet or size changes the visible box: keep the whole pet on screen.
    const fit = clampPosition(x, y)
    // Now that the real pet box is known, pick the side layout (for example flip-left
    // when the pet is near the left screen edge) and the hint layout near the top.
    const rest = restingSpot(fit.x, fit.y)
    const area = targetDisplayFor(rest.x, rest.y, petBox).workArea
    const nextEdge = chooseEdge(rest.x, area)
    const target = layoutWindowPos(rest.x, rest.y, nextEdge, bubbleSide)
    const newShift = bubbleSide === null && target.top ? HINT_BELOW_SHIFT : 0
    const changed = nextEdge !== bubbleEdge || target.x !== x || target.y !== y || newShift !== hintShiftPx
    bubbleEdge = nextEdge
    hintShiftPx = newShift
    if (changed) {
      placeWindow(target.x, target.y)
      notifyEdge()
    }
    if (rest.x !== config.x || rest.y !== config.y) {
      config.x = rest.x
      config.y = rest.y
      saveConfig()
    }
  })

  // Where the bubble goes depends on the pet's place on the screen (see handleBubbleState).
  ipcMain.handle('buffy:bubble-state', (_event, open, layout) => handleBubbleState(open, layout))
  ipcMain.handle('buffy:resize-bubble', (_event, payload) => resizeBubble(payload))

  ipcMain.on('buffy:set-ignore-mouse', (_event, ignore) => {
    if (!mascotWin || mascotWin.isDestroyed()) return
    mascotWin.setIgnoreMouseEvents(ignore === true, { forward: true })
  })

  ipcMain.on('buffy:focus-window', () => focusMascotWindow())

  ipcMain.on('buffy:quit', () => {
    quitting = true
    app.quit()
  })
}

// ---------------------------------------------------------------- app lifecycle

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => openBubbleFromOutside('composer'))

  app.whenReady().then(() => {
    app.setAppUserModelId('com.buffy.desktop')
    registerIpc()
    watchFreeBuffCharacter()
    watchFreeBuffTheme()
    watchCustomPets()
    startCliWatch()
    createWindow()
    try { createTray() } catch (error) { console.error('[buffy] tray failed:', error.message) }
    applyAlwaysOnTop()
    applyLoginSetting()
    screen.on('display-metrics-changed', repositionOnDisplayChange)
    screen.on('display-removed', repositionOnDisplayChange)
    screen.on('display-added', repositionOnDisplayChange)

    if (MANUAL_TEST_WELCOME) {
      config.welcomeShown = false
      saveConfig()
    }
    if (MANUAL_TEST_BUBBLE) {
      setTimeout(() => openBubbleFromOutside(MANUAL_TEST_WELCOME ? 'welcome' : 'composer'), 900)
    }

    // Update startup registration when the installed app moves.
    if (config.launchAtLogin) applyLoginSetting()
  })

  app.on('before-quit', () => {
    quitting = true
    stopWorkoutWatch()
    stopCliWatch()
    cleanupWorkoutStateSync()
    if (freeBuffCharacterTimer) clearInterval(freeBuffCharacterTimer)
    freeBuffCharacterTimer = null
    if (freeBuffThemeTimer) clearInterval(freeBuffThemeTimer)
    freeBuffThemeTimer = null
    if (petsWatchTimer) clearTimeout(petsWatchTimer)
    petsWatchTimer = null
    for (const watcher of petsWatchers) { try { watcher.close() } catch {} }
    petsWatchers = []
  })
  app.on('window-all-closed', () => { if (quitting) app.quit() })
  app.on('activate', () => openBubbleFromOutside('composer'))
}

process.on('uncaughtException', (error) => {
  try {
    const log = path.join(app.getPath('userData'), 'buffy-error.log')
    fs.appendFileSync(log, `[${new Date().toISOString()}] ${error && error.stack ? error.stack : error}\n`)
  } catch {}
})

process.on('unhandledRejection', (error) => {
  try {
    const log = path.join(app.getPath('userData'), 'buffy-error.log')
    fs.appendFileSync(log, `[${new Date().toISOString()}] unhandled rejection: ${error && error.stack ? error.stack : error}\n`)
  } catch {}
})
