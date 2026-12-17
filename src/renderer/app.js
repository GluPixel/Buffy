(() => {
  'use strict'

  const $ = (id) => document.getElementById(id)

  const els = {
    stage: $('stage'),
    bubble: $('bubble'),
    bubbleResize: $('bubbleResize'),
    welcomeView: $('welcomeView'),
    composerView: $('composerView'),
    replyView: $('replyView'),
    welcomeClose: $('welcomeClose'),
    welcomeDismiss: $('welcomeDismiss'),
    welcomeTry: $('welcomeTry'),
    closeBubble: $('closeBubble'),
    closeReply: $('closeReply'),
    replyText: $('replyText'),
    replyOpen: $('replyOpen'),
    targetSelect: $('targetSelect'),
    messageInput: $('messageInput'),
    sendBtn: $('sendBtn'),
    attachBtn: $('attachBtn'),
    attachmentList: $('attachmentList'),
    imageInput: $('imageInput'),
    chips: $('chips'),
    addForm: $('addForm'),
    addLabel: $('addLabel'),
    addPrompt: $('addPrompt'),
    addError: $('addError'),
    addCancel: $('addCancel'),
    addSave: $('addSave'),
    status: $('status'),
    statusText: $('statusText'),
    statusOpen: $('statusOpen'),
    helperText: $('helperText'),
    emailHelp: $('emailHelp'),
    mascotWrap: $('mascotWrap'),
    quitBtn: $('quitBtn'),
    customizeBtn: $('customizeBtn'),
    mascot: $('mascot'),
    buffyHost: $('buffyHost'),
    petView: $('petView'),
    closePet: $('closePet'),
    petSizeRange: $('petSizeRange'),
    petSizeValue: $('petSizeValue'),
    petSizeDown: $('petSizeDown'),
    petSizeUp: $('petSizeUp'),
    petTypeGrid: $('petTypeGrid'),
    petTypeHint: $('petTypeHint'),
    petSwatches: $('petSwatches'),
    petColorAuto: $('petColorAuto'),
    petAccentColor: $('petAccentColor'),
    petTextColor: $('petTextColor'),
    openPetsFolder: $('openPetsFolder'),
    customPetsHint: $('customPetsHint'),
  }

  const SVG_OPEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
  const ICONS = {
    mail: SVG_OPEN + '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m3.8 7.2 8.2 5.8 8.2-5.8"/></svg>',
    reply: SVG_OPEN + '<path d="M9.5 7 4.5 12l5 5"/><path d="M4.5 12h8.7a5.8 5.8 0 0 1 5.8 5.8V19"/></svg>',
    sun: SVG_OPEN + '<circle cx="12" cy="12" r="4"/><path d="M12 2.6v2.1M12 19.3v2.1M4.7 4.7 6.2 6.2M17.8 17.8l1.5 1.5M2.6 12h2.1M19.3 12h2.1M4.7 19.3l1.5-1.5M17.8 6.2l1.5-1.5"/></svg>',
    custom: SVG_OPEN + '<path d="M13 2.8 5.2 13.4h5.9l-.9 7.8 8-10.7h-6l.8-7.7Z"/></svg>',
    plus: SVG_OPEN + '<path d="M12 5.2v13.6M5.2 12h13.6"/></svg>',
    close: SVG_OPEN + '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>',
    image: SVG_OPEN + '<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="8.5" cy="10" r="1.5"/><path d="m21 15-4.5-4.5L7 20"/></svg>',
  }

  let appState = null
  let config = null
  let bubbleOpen = false
  let bubbleMode = null
  let bubbleSeq = 0
  let isSending = false
  let statusKind = null
  let statusTimer = null
  let autoCloseTimer = null
  let pokeTimer = null
  let reactTimer = null
  let ignoreMouse = true
  let lastMouse = null
  let drag = null
  let suppressClickUntil = 0
  let addSaving = false
  let workingOut = false
  let doneTimer = null
  let replyTimer = null
  let pendingReply = null
  let pet = null
  let petEngine = null
  let petCharacters = new Map()
  let customPetLibrary = { pets: [], accessories: new Map(), errors: [] }
  let customPetDefs = new Map()
  let customPetsRev = 0
  let currentCharacterId = 'buffy'
  let currentColors = { surface: '#f9faf9', accent: '#6da34d', text: '#181a19' }
  let freeBuffCharacter = 'buffy'
  let freeBuffThemeId = 'light'
  let freeBuffColors = { surface: '#f9faf9', accent: '#6da34d', text: '#181a19' }
  let activeCharacterKey = ''
  let reactSeq = 0
  let petScale = 1
  let petScaleSaveTimer = null
  let petBoundsTimer = 0
  let petBoundsTries = 0
  let petBoundsCandidate = null
  // Window x shift of the pet wrap in the open-bubble flip layouts (CSS px), from the
  // last pet box report. Used to report the pet's normal-layout box while flipped.
  let flipLeftShiftPx = 206
  let flipRightShiftPx = 88
  // Normal-layout pet art box (window coords) and its offsets inside the 150x138 wrap.
  let petArtBox = null
  let petArtLeftOffset = 0
  let petArtRightOffset = 0
  let petArtBottomOffset = 0
  let bubbleResizeDrag = null
  let trickTimer = null
  let napTimer = null
  let isNapping = false
  let attachments = []
  let pickingImages = false
  const MAX_ATTACHMENTS = 4
  const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024

  // ------------------------------------------------------------------ boot

  async function init() {
    try {
      appState = await window.buffy.getState()
    } catch (error) {
      return
    }
    config = appState.config
    loadCustomPetLibrary(appState.customPets)
    freeBuffCharacter = typeof appState.character === 'string' && appState.character ? appState.character : 'buffy'
    freeBuffThemeId = appState.theme && typeof appState.theme.id === 'string' ? appState.theme.id : 'light'
    freeBuffColors = (appState.theme && normalizeColors(appState.theme.colors)) || { ...DEFAULT_MASCOT_COLORS }
    applyPetScale(config && config.petScale, false)
    applyBubbleSizeFromConfig()
    applyEdge(appState.edge, appState.top)
    mountMascot()
    updatePetLayout()
    bindEvents()
    scheduleNap()
    syncFromConfig()
    renderChips()
    resizeInput()
    updateSendEnabled()

    window.buffy.onOpenBubble((payload) => {
      const mode = payload && payload.mode === 'pet' ? 'pet' : payload && payload.mode === 'welcome' ? 'welcome' : 'composer'
      openBubble(mode)
    })
    window.buffy.onConfig((next) => {
      if (!next) return
      const prev = config
      const customChanged = JSON.stringify(next.customActions) !== JSON.stringify(config.customActions)
      config = next
      if (els.targetSelect.value !== config.target) els.targetSelect.value = config.target
      applyTargetCopy()
      if (customChanged) renderChips()
      if (prev.petScale !== config.petScale) applyPetScale(config.petScale, false)
      if (prev.petCharacter !== config.petCharacter || JSON.stringify(prev.petColors) !== JSON.stringify(config.petColors)) {
        applyMascotLook()
        if (bubbleOpen && bubbleMode === 'pet') renderPetPanel()
      }
      if (!bubbleResizeDrag && (prev.bubbleWidth !== config.bubbleWidth || prev.bubbleHeight !== config.bubbleHeight)) {
        applyBubbleSizeFromConfig()
      }
    })

    if (typeof window.buffy.onEdge === 'function') {
      window.buffy.onEdge((payload) => applyEdge(payload && payload.edge, payload && payload.top))
    }

    window.buffy.onWorkState((work) => {
      if (work && work.working) startWorkingOut()
      else if (work && work.done) finishWorkingOut(work.reply || '', true)
    })

    window.buffy.onCharacter((payload) => {
      if (payload && typeof payload.id === 'string') applyCompanionCharacter(payload.id)
    })

    window.buffy.onTheme((payload) => {
      applyCompanionTheme(payload)
    })

    if (typeof window.buffy.onCustomPets === 'function') {
      window.buffy.onCustomPets((payload) => applyCustomPetsPayload(payload))
    }

    if (!config.welcomeShown) {
      setTimeout(() => {
        if (!bubbleOpen) openBubble('welcome')
      }, 850)
    }
  }

  function syncFromConfig() {
    els.targetSelect.value = config.target === 'current' ? 'current' : 'buffy'
    applyTargetCopy()
  }

  function allActions() {
    return [...appState.builtinActions, ...config.customActions]
  }

  function applyTargetCopy() {
    const buffy = els.targetSelect.value !== 'current'
    els.helperText.textContent = buffy
      ? 'Buffy can use Gmail and Calendar connected in FreeBuff.'
      : 'Sends to the chat open in FreeBuff right now.'
    els.messageInput.placeholder = buffy ? 'Ask Buffy anything…' : 'Message the open FreeBuff chat…'
  }

  // ------------------------------------------------------------------ live mascot

  // The mascot is drawn by FreeBuff's own companion animation engine (buffy-engine.js) and
  // follows the companion character and theme colors chosen in FreeBuff.
  const DEFAULT_MASCOT_COLORS = Object.freeze({ surface: '#f9faf9', accent: '#6da34d', text: '#181a19' })
  const PET_SCALE_MIN = 0.6
  const PET_SCALE_MAX = 1.2
  const PET_SCALE_STEP = 0.05
  const BUBBLE_DEFAULT_W = 372
  const BUBBLE_MIN_W = 260
  const BUBBLE_MAX_W = 680
  const BUBBLE_MIN_H = 150
  const BUBBLE_MAX_H = 640
  // Must match HINT_BELOW_SHIFT in src/main.cjs: the pet moves up by this much inside
  // the window when the hover hint moves under him near the top of the screen.
  const HINT_BELOW_SHIFT = 64
  const NAP_IDLE_MS = 30000
  // Idle head top for each pet at 100%, measured from the rendered engine frame in
  // the 150x138 mascot box. The pet scales around a point 152px down that box, so the
  // bubble and edge pills follow every character and size instead of Cheffy's tall hat.
  const PET_IDLE_TOPS = Object.freeze({
    buffy: 10,
    doc: 9,
    chef: -52,
    'old-buff': -8.5,
    rocker: -27,
  })
  const PET_SCALE_ORIGIN_Y = 152
  const PET_BUBBLE_TAIL = 12.5
  const PET_BUBBLE_CLEARANCE = 10
  const PET_PILL_CLEARANCE = 8
  // Each pet has its own preview crop (size and position) so every face fills the card.
  // The old shared box was sized around Cheffy's tall hat, which made the other pets look small.
  const PET_PREVIEW_VIEWBOXES = Object.freeze({
    buffy: '32 22 134 118',
    doc: '30 18 136 118',
    chef: '2 -48 184 162',
    'old-buff': '25 -1 152 134',
    rocker: '-10 -16 178 146',
  })
  const PET_COLOR_PRESETS = Object.freeze([
    { name: 'Buffy', colors: Object.freeze({ surface: '#f9faf9', accent: '#6da34d', text: '#181a19' }) },
    { name: 'Mint', colors: Object.freeze({ surface: '#f2fbf7', accent: '#3fc7a0', text: '#12332a' }) },
    { name: 'Blossom', colors: Object.freeze({ surface: '#f6eeee', accent: '#b4566f', text: '#3d292f' }) },
    { name: 'Ocean', colors: Object.freeze({ surface: '#eaf0f6', accent: '#3c72ad', text: '#1c2a39' }) },
    { name: 'Sunset', colors: Object.freeze({ surface: '#fbf2ee', accent: '#d2604a', text: '#3a2621' }) },
    { name: 'Orbit', colors: Object.freeze({ surface: '#171624', accent: '#c2aff7', text: '#e9e5f7' }) },
    { name: 'Gold', colors: Object.freeze({ surface: '#fff8e7', accent: '#d99a14', text: '#3d2b08' }) },
    { name: 'Night', colors: Object.freeze({ surface: '#11121d', accent: '#7c9cff', text: '#e6e8f5' }) },
  ])

  function normalizeColors(value) {
    if (!value || typeof value !== 'object') return null
    const hex = /^#[0-9a-f]{6}$/i
    if (typeof value.surface !== 'string' || !hex.test(value.surface)) return null
    if (typeof value.accent !== 'string' || !hex.test(value.accent)) return null
    if (typeof value.text !== 'string' || !hex.test(value.text)) return null
    return { surface: value.surface.toLowerCase(), accent: value.accent.toLowerCase(), text: value.text.toLowerCase() }
  }

  function loadCustomPetLibrary(payload) {
    const api = window.BuffyCustomPets
    if (!api || typeof api.normalizeLibrary !== 'function') {
      customPetLibrary = { pets: [], accessories: new Map(), errors: [] }
      customPetDefs = new Map()
      return customPetLibrary
    }
    let lib
    try {
      lib = api.normalizeLibrary(payload)
    } catch (error) {
      console.error('[buffy] custom pets failed to load:', error)
      lib = { pets: [], accessories: new Map(), errors: ['Could not read custom pets'] }
    }
    customPetLibrary = lib
    customPetDefs = new Map(lib.pets.map((def) => [def.fullId, def]))
    customPetsRev++
    petCharacters = new Map()
    return lib
  }

  function applyCustomPetsPayload(payload) {
    loadCustomPetLibrary(payload)
    activeCharacterKey = ''
    applyMascotLook()
    if (bubbleOpen && bubbleMode === 'pet') renderPetPanel()
    else updateCustomPetsHint()
  }

  function refreshCustomPets() {
    try {
      const result = window.buffy.getCustomPets()
      if (result && typeof result.then === 'function') {
        return result.then((payload) => applyCustomPetsPayload(payload)).catch(() => {})
      }
    } catch {}
    return Promise.resolve()
  }

  function updateCustomPetsHint() {
    if (!els.customPetsHint) return
    const count = customPetLibrary.pets.length
    const errors = customPetLibrary.errors || []
    let text = 'Add AI-made pet JSON files to the pets folder.'
    if (count && errors.length) text = `${count} custom ${count === 1 ? 'pet' : 'pets'} loaded · ${errors.length} file issue${errors.length === 1 ? '' : 's'}`
    else if (count) text = `${count} custom ${count === 1 ? 'pet' : 'pets'} loaded`
    else if (errors.length) text = `${errors.length} pet file issue${errors.length === 1 ? '' : 's'}`
    els.customPetsHint.textContent = text
    els.customPetsHint.title = errors.length
      ? errors.join('\n')
      : 'Drop pet JSON files in the pets folder. Custom accessories go in its accessories subfolder.'
  }

  function resolveCharacterId(id) {
    if (!petEngine || !Array.isArray(petEngine.CHARACTERS) || !petEngine.CHARACTERS.length) return 'buffy'
    const wanted = String(id || '').trim().toLowerCase()
    if (wanted.startsWith('custom:') && customPetDefs.has(wanted)) return wanted
    const base = petEngine.CHARACTERS.find((c) => c.id === wanted)
      || petEngine.CHARACTERS.find((c) => c.id === 'buffy')
      || petEngine.CHARACTERS[0]
    return base ? base.id : 'buffy'
  }

  function getConfiguredCharacterKey() {
    const raw = config && typeof config.petCharacter === 'string' ? config.petCharacter.trim().toLowerCase() : ''
    if (!raw) return ''
    if (raw.startsWith('custom:')) return customPetDefs.has(raw) ? raw : ''
    if (petEngine && Array.isArray(petEngine.CHARACTERS) && petEngine.CHARACTERS.some((c) => c.id === raw)) return raw
    return ''
  }

  function getCustomBaseCharacter(def) {
    if (!petEngine || !Array.isArray(petEngine.CHARACTERS) || !petEngine.CHARACTERS.length) return null
    const baseId = def && def.base ? def.base : 'buffy'
    return petEngine.CHARACTERS.find((c) => c.id === baseId) || petEngine.CHARACTERS[0] || null
  }

  function buildThemedCharacter(E, base, colors, useDetailsColor) {
    let character = typeof E.themedCharacter === 'function'
      ? E.themedCharacter(base, colors)
      : base
    // In custom color mode the chosen detail color drives the outfit and gear directly,
    // so the picker visibly changes every pet (not only the few that use gear).
    if (useDetailsColor && character && character.colors) {
      character = { ...character, colors: { ...character.colors, outfit: colors.text, gear: colors.text } }
    }
    // Buffy's dark scarf is part of the idle torso drawing only. Draw it on every
    // Buffy pose, scaled to that pose's torso (Buffy's base torso is 72 x 52 units) so it
    // stays on the body instead of hanging over the legs in squashed poses like poked.
    // Other characters keep their own torso drawings untouched.
    const idleTorso = base && base.id === 'buffy' && base.states && base.states.idle && base.states.idle.torso
    if (idleTorso && character && character.states) {
      const torsoForState = (ctx) => {
        const kx = ctx.tw / 72
        const ky = ctx.th / 52
        if (Math.abs(kx - 1) < 0.001 && Math.abs(ky - 1) < 0.001) return idleTorso(ctx)
        return `<g transform="translate(${ctx.tx} ${ctx.torsoTop}) scale(${kx} ${ky}) translate(${-ctx.tx} ${-ctx.torsoTop})">${idleTorso(ctx)}</g>`
      }
      const states = {}
      for (const [name, state] of Object.entries(character.states)) {
        states[name] = state ? { ...state, torso: torsoForState } : state
      }
      character = { ...character, states }
    }
    return character
  }

  function hasCustomPetColors() {
    return !!(config && normalizeColors(config.petColors))
  }

  function getEngineCharacter(id, colors, useDetailsColor) {
    if (!petEngine || !Array.isArray(petEngine.CHARACTERS) || !petEngine.CHARACTERS.length) return null
    const wanted = resolveCharacterId(id)
    const colorSet = normalizeColors(colors) || DEFAULT_MASCOT_COLORS
    const customDef = wanted.startsWith('custom:') ? customPetDefs.get(wanted) : null
    if (customDef) {
      const base = getCustomBaseCharacter(customDef)
      if (!base) return null
      const key = wanted + '|' + base.id + '|' + colorSet.surface + '|' + colorSet.accent + '|' + colorSet.text + (useDetailsColor ? '|custom' : '') + '|rev' + customPetsRev
      if (!petCharacters.has(key)) {
        let character
        try {
          character = window.BuffyCustomPets.buildCharacter(petEngine, base, customDef, colorSet, useDetailsColor, customPetLibrary.accessories)
        } catch (error) {
          console.error('[buffy] custom pet build failed:', error)
          character = buildThemedCharacter(petEngine, base, colorSet, useDetailsColor)
        }
        petCharacters.set(key, { id: wanted, key, character })
      }
      return petCharacters.get(key)
    }
    const base = petEngine.CHARACTERS.find((c) => c.id === wanted) || petEngine.CHARACTERS[0]
    if (!base) return null
    const key = base.id + '|' + colorSet.surface + '|' + colorSet.accent + '|' + colorSet.text + (useDetailsColor ? '|custom' : '')
    if (!petCharacters.has(key)) {
      petCharacters.set(key, { id: base.id, key, character: buildThemedCharacter(petEngine, base, colorSet, useDetailsColor) })
    }
    return petCharacters.get(key)
  }

  function getFreeBuffColorSet() {
    return normalizeColors(freeBuffColors)
      || normalizeColors(appState && appState.theme && appState.theme.colors)
      || { ...DEFAULT_MASCOT_COLORS }
  }

  function getEffectiveCharacterId() {
    const configured = config && typeof config.petCharacter === 'string' ? config.petCharacter.trim().toLowerCase() : ''
    if (configured.startsWith('custom:') && !customPetDefs.has(configured)) return resolveCharacterId(freeBuffCharacter)
    return resolveCharacterId(configured || freeBuffCharacter)
  }

  function getEffectiveColors() {
    return normalizeColors(config && config.petColors) || getFreeBuffColorSet()
  }

  function applyMascotLook() {
    currentCharacterId = getEffectiveCharacterId()
    currentColors = getEffectiveColors()
    updatePetLayout()
    const entry = getEngineCharacter(currentCharacterId, currentColors, hasCustomPetColors())
    if (!entry || !pet) return
    if (entry.key === activeCharacterKey) return
    activeCharacterKey = entry.key
    if (typeof pet.setCharacter !== 'function') return
    try {
      pet.setCharacter(entry.character)
      if (typeof pet.setBubbleOpen === 'function') pet.setBubbleOpen(bubbleOpen)
    } catch (error) {
      console.error('[buffy] mascot look switch failed:', error)
    }
  }

  function applyCompanionCharacter(id) {
    const nextId = resolveCharacterId(id)
    if (!nextId) return
    freeBuffCharacter = nextId
    if (!config || config.petCharacter) return
    applyMascotLook()
    if (bubbleOpen && bubbleMode === 'pet') renderPetPanel()
  }

  function applyCompanionTheme(theme) {
    const next = normalizeColors(theme && theme.colors ? theme.colors : theme)
    if (!next) return
    freeBuffColors = next
    if (theme && typeof theme.id === 'string') freeBuffThemeId = theme.id
    if (config && config.petColors) return
    applyMascotLook()
    if (bubbleOpen && bubbleMode === 'pet') renderPetPanel()
  }

  function mountMascot() {
    const host = document.getElementById('buffyHost')
    const E = window.__BuffyEngine
    petEngine = null
    petCharacters = new Map()
    activeCharacterKey = ''
    currentCharacterId = 'buffy'
    currentColors = { ...DEFAULT_MASCOT_COLORS }
    if (host && E && typeof E.Pet === 'function' && Array.isArray(E.CHARACTERS) && E.CHARACTERS.length) {
      try {
        petEngine = E
        currentCharacterId = getEffectiveCharacterId()
        currentColors = getEffectiveColors()
        const entry = getEngineCharacter(currentCharacterId, currentColors, hasCustomPetColors())
        if (entry) {
          pet = new E.Pet(host, entry.character, 'idle')
          activeCharacterKey = entry.key
          els.mascotWrap.dataset.petState = 'idle'
          try { pet.setBubbleOpen(false) } catch {}
          return
        }
      } catch (error) {
        console.error('[buffy] mascot engine did not start:', error)
        pet = null
        petEngine = null
        petCharacters = new Map()
        activeCharacterKey = ''
        currentCharacterId = 'buffy'
        currentColors = { ...DEFAULT_MASCOT_COLORS }
      }
    }
    // Fallback: show the official idle drawing if the engine cannot load.
    if (host) host.remove()
    els.mascot.classList.add('static-art')
    els.mascot.innerHTML = appState.mascotSvg || ''
  }

  // ------------------------------------------------------------------ pet scale / customize

  function clampPetScale(value) {
    const n = Number(value)
    if (!Number.isFinite(n)) return 1
    const clamped = Math.max(PET_SCALE_MIN, Math.min(PET_SCALE_MAX, n))
    return Math.round(clamped * 20) / 20
  }

  function updatePetScaleDisplay() {
    const pct = Math.round(petScale * 100)
    if (els.petSizeRange && document.activeElement !== els.petSizeRange) els.petSizeRange.value = String(pct)
    if (els.petSizeValue) els.petSizeValue.textContent = pct + '%'
  }

  function getPetIdleTop(id) {
    const wanted = String(id || '').toLowerCase()
    const def = wanted.startsWith('custom:') ? customPetDefs.get(wanted) : null
    if (def && Number.isFinite(def.idleTop)) return def.idleTop
    const baseId = def ? def.base : wanted
    return Object.prototype.hasOwnProperty.call(PET_IDLE_TOPS, baseId) ? PET_IDLE_TOPS[baseId] : PET_IDLE_TOPS.buffy
  }

  // ------------------------------------------------------------------ edge + bubble size

  // The main process picks the side layout (flip-left / flip-right) from the pet's place
  // on the screen. It stays on while the bubble is closed too, so the side buttons and
  // the hover hint always have room on screen.
  function applyEdge(edge, top) {
    const stage = els.stage
    if (!stage) return
    stage.classList.toggle('flip-left', edge === 'left')
    stage.classList.toggle('flip-right', edge === 'right')
    stage.classList.toggle('hint-below', top === true)
    updateBubbleGeometry()
  }

  function clampBubbleWidth(value) {
    const n = Number(value)
    if (!Number.isFinite(n)) return BUBBLE_DEFAULT_W
    return Math.round(Math.min(BUBBLE_MAX_W, Math.max(BUBBLE_MIN_W, n)))
  }

  function clampBubbleHeight(value) {
    const n = Number(value)
    if (!Number.isFinite(n)) return BUBBLE_MIN_H
    return Math.round(Math.min(BUBBLE_MAX_H, Math.max(BUBBLE_MIN_H, n)))
  }

  function currentBubbleWidth() {
    return config && Number.isFinite(config.bubbleWidth) ? clampBubbleWidth(config.bubbleWidth) : BUBBLE_DEFAULT_W
  }

  function currentBubbleHeight() {
    return config && Number.isFinite(config.bubbleHeight) ? clampBubbleHeight(config.bubbleHeight) : null
  }

  // The bubble contents are drawn at the default width (372 px). A resized bubble
  // zooms its text, message box, pet cards and buttons with its width so a big bubble
  // is still full of content and a small bubble is compact.
  function bubbleScaleForWidth(width) {
    const n = Number(width)
    const w = Number.isFinite(n) ? n : BUBBLE_DEFAULT_W
    const s = Math.min(BUBBLE_MAX_W / BUBBLE_DEFAULT_W, Math.max(BUBBLE_MIN_W / BUBBLE_DEFAULT_W, w / BUBBLE_DEFAULT_W))
    return Math.round(s * 1000) / 1000
  }

  function setBubbleWidth(width) {
    const rootStyle = document.documentElement.style
    rootStyle.setProperty('--bubble-w', width + 'px')
    rootStyle.setProperty('--bubble-scale', String(bubbleScaleForWidth(width)))
  }

  function applyBubbleSizeFromConfig() {
    const rootStyle = document.documentElement.style
    const w = currentBubbleWidth()
    const h = currentBubbleHeight()
    setBubbleWidth(w)
    if (h == null) {
      rootStyle.removeProperty('--bubble-h')
      els.bubble.classList.remove('has-custom-h')
    } else {
      rootStyle.setProperty('--bubble-h', h + 'px')
      els.bubble.classList.add('has-custom-h')
    }
    updateBubbleGeometry()
  }

  // Keep the bubble tail and transform origin pointing at the pet's art centre for the
  // current bubble width and window layout.
  function updateBubbleGeometry() {
    if (!petArtBox) return
    const artWidth = Math.max(1, petArtBox.right - petArtBox.left)
    const winW = window.innerWidth
    const bubbleW = currentBubbleWidth()
    const rootStyle = document.documentElement.style
    const normalOrigin = petArtBox.left + artWidth / 2 - (winW - 82 - bubbleW)
    const leftOrigin = artWidth / 2
    const rightOrigin = bubbleW - artWidth / 2
    const clampTail = (v) => Math.max(12, Math.min(bubbleW - 30, v))
    rootStyle.setProperty('--bubble-origin-x', normalOrigin.toFixed(2) + 'px')
    rootStyle.setProperty('--bubble-tail-left', clampTail(normalOrigin - 9).toFixed(2) + 'px')
    rootStyle.setProperty('--flip-left-origin', leftOrigin.toFixed(2) + 'px')
    rootStyle.setProperty('--flip-right-origin', rightOrigin.toFixed(2) + 'px')
    rootStyle.setProperty('--flip-left-tail', clampTail(leftOrigin - 9).toFixed(2) + 'px')
    rootStyle.setProperty('--flip-right-tail', clampTail(rightOrigin - 9).toFixed(2) + 'px')
    rootStyle.setProperty('--pet-art-left', petArtLeftOffset.toFixed(2) + 'px')
    rootStyle.setProperty('--pet-art-right', petArtRightOffset.toFixed(2) + 'px')
    rootStyle.setProperty('--pet-art-bottom', petArtBottomOffset.toFixed(2) + 'px')
  }

  function updatePetLayout() {
    const baseTop = getPetIdleTop(currentCharacterId)
    const topAtScale = PET_SCALE_ORIGIN_Y + (baseTop - PET_SCALE_ORIGIN_Y) * petScale
    const bubbleGap = PET_BUBBLE_TAIL + PET_BUBBLE_CLEARANCE - topAtScale
    const pillGap = Math.max(4, PET_PILL_CLEARANCE - topAtScale)
    // Keep the side buttons below the bubble tail when a small pet lets the bubble sit low.
    const btnTop = Math.max(2, PET_BUBBLE_TAIL + 8 - bubbleGap)
    const rootStyle = document.documentElement.style
    rootStyle.setProperty('--pet-visual-top', topAtScale.toFixed(2) + 'px')
    // How far the pet's art reaches above his 150x138 wrap (negative when it starts lower).
    // The "bubble below" layout uses it to put the pet's art at the top of the window.
    rootStyle.setProperty('--pet-top-inset', (-topAtScale).toFixed(2) + 'px')
    rootStyle.setProperty('--bubble-gap', bubbleGap.toFixed(2) + 'px')
    rootStyle.setProperty('--pet-top-gap', pillGap.toFixed(2) + 'px')
    rootStyle.setProperty('--pet-btn-top', btnTop.toFixed(2) + 'px')
    schedulePetBounds()
  }

  // Tell the main process where the visible pet is inside the window, so it can let him
  // reach every screen edge (the window itself has a large empty band for the bubble).
  function reportPetBounds() {
    petBoundsTimer = 0
    const wrapEl = els.mascotWrap
    if (!wrapEl || !window.buffy || typeof window.buffy.setPetBounds !== 'function') return
    let wrap = null
    let box = null
    let hasArt = false
    // Measure with the hover lift off (one synchronous reflow, never painted).
    wrapEl.classList.add('bounds-measure')
    try {
      wrap = wrapEl.getBoundingClientRect()
      if (wrap.width && wrap.height) {
        // The visible pet is the union of the drawn parts; fall back to the wrap if the
        // pet drawing is not there yet.
        box = { left: wrap.left, top: wrap.top, right: wrap.right, bottom: wrap.bottom }
        const svg = els.buffyHost && els.buffyHost.isConnected ? els.buffyHost.querySelector('svg') : null
        let art = null
        for (const child of svg ? svg.children : []) {
          const r = child.getBoundingClientRect()
          if (!(r.width > 0) || !(r.height > 0)) continue
          art = art
            ? { left: Math.min(art.left, r.left), top: Math.min(art.top, r.top), right: Math.max(art.right, r.right), bottom: Math.max(art.bottom, r.bottom) }
            : { left: r.left, top: r.top, right: r.right, bottom: r.bottom }
        }
        if (art) { box = art; hasArt = true }
      }
    } finally {
      wrapEl.classList.remove('bounds-measure')
    }
    if (!wrap || !box) return
    // The pet drawing appears a moment after the window opens. Keep waiting for it (up
    // to ~4 s) instead of accepting the empty wrap box, so a startup while the pet is
    // busy still reports the real art box.
    if (!hasArt && petBoundsTries < 30) {
      petBoundsTries += 1
      clearTimeout(petBoundsTimer)
      petBoundsTimer = setTimeout(reportPetBounds, 140)
      return
    }
    // Offsets of the art inside the 150x138 wrap (the same in every layout).
    const artLeftOffset = box.left - wrap.left
    const artRightOffset = wrap.right - box.right
    const artBottomOffset = wrap.bottom - box.bottom
    // In the open-bubble layouts the pet is moved inside the window (to the top for
    // "bubble below", to a side edge for the flip layouts). Report his box as if he
    // stood in the normal layout (his wrap is always 6px above the window bottom).
    if (els.stage) {
      if (els.stage.classList.contains('bubble-below')) {
        const shift = window.innerHeight - 6 - wrap.height - wrap.top
        box = { left: box.left, top: box.top + shift, right: box.right, bottom: box.bottom + shift }
      }
      if (els.stage.classList.contains('hint-below')) {
        box = { left: box.left, top: box.top + HINT_BELOW_SHIFT, right: box.right, bottom: box.bottom + HINT_BELOW_SHIFT }
      }
      if (els.stage.classList.contains('flip-left')) {
        box = { left: box.left + flipLeftShiftPx, top: box.top, right: box.right + flipLeftShiftPx, bottom: box.bottom }
      } else if (els.stage.classList.contains('flip-right')) {
        box = { left: box.left - flipRightShiftPx, top: box.top, right: box.right - flipRightShiftPx, bottom: box.bottom }
      }
    }
    // Switching pets morphs between poses for about half a second, and tricks or drags
    // move the art. Accept a reading only when two in a row are the same.
    const prev = petBoundsCandidate
    if (!prev || Math.abs(prev.left - box.left) > 0.6 || Math.abs(prev.top - box.top) > 0.6
      || Math.abs(prev.right - box.right) > 0.6 || Math.abs(prev.bottom - box.bottom) > 0.6) {
      petBoundsCandidate = box
      if (petBoundsTries++ < 30) petBoundsTimer = setTimeout(reportPetBounds, 140)
      return
    }
    petBoundsCandidate = null
    petBoundsTries = 0
    // Layout values for the flip layouts (.stage.flip-left / .flip-right in styles.css):
    // the wrap shift that puts the pet's art at the window edge. The bubble tail and
    // transform origin are set by updateBubbleGeometry().
    flipLeftShiftPx = Math.max(0, box.left - 10)
    flipRightShiftPx = Math.max(0, (window.innerWidth - 10) - box.right)
    const rootStyle = document.documentElement.style
    rootStyle.setProperty('--flip-left-shift', flipLeftShiftPx.toFixed(2) + 'px')
    rootStyle.setProperty('--flip-right-shift', flipRightShiftPx.toFixed(2) + 'px')
    petArtBox = box
    petArtLeftOffset = artLeftOffset
    petArtRightOffset = artRightOffset
    petArtBottomOffset = artBottomOffset
    updateBubbleGeometry()
    const round = (n) => Math.round(n * 10) / 10
    try {
      window.buffy.setPetBounds({ left: round(box.left), top: round(box.top), right: round(box.right), bottom: round(box.bottom) })
    } catch {}
  }

  function schedulePetBounds(delay = 260) {
    petBoundsTries = 0
    petBoundsCandidate = null
    clearTimeout(petBoundsTimer)
    petBoundsTimer = setTimeout(reportPetBounds, delay)
  }

  function applyPetScale(value, save) {
    petScale = clampPetScale(value)
    document.documentElement.style.setProperty('--pet-scale', String(petScale))
    updatePetLayout()
    updatePetScaleDisplay()
    if (config) config.petScale = petScale
    if (save) {
      clearTimeout(petScaleSaveTimer)
      petScaleSaveTimer = setTimeout(() => {
        petScaleSaveTimer = null
        persistPetPatch({ petScale })
      }, 120)
    }
    return petScale
  }

  function persistPetPatch(patch) {
    try {
      const result = window.buffy.setConfig(patch)
      if (result && typeof result.catch === 'function') result.catch(() => {})
    } catch {}
  }

  function petColorsKey(colors) {
    const clean = normalizeColors(colors)
    return clean ? [clean.surface, clean.accent, clean.text].join('|') : ''
  }

  function petPreviewSvg(base, colors, customId) {
    try {
      if (!petEngine || !base || typeof petEngine.renderFrame !== 'function') return ''
      const colorSet = normalizeColors(colors) || DEFAULT_MASCOT_COLORS
      const def = customId && String(customId).startsWith('custom:') ? customPetDefs.get(customId) : null
      let themed
      if (def && window.BuffyCustomPets) {
        themed = window.BuffyCustomPets.buildCharacter(petEngine, base, def, colorSet, hasCustomPetColors(), customPetLibrary.accessories)
      } else {
        themed = buildThemedCharacter(petEngine, base, colorSet, hasCustomPetColors())
      }
      const now = performance.now()
      const markup = petEngine.renderFrame({ ch: themed, state: 'idle', t0: now }, null, 0, now, 1)
      if (typeof markup !== 'string' || !markup.trim()) return ''
      const box = (def && def.preview) || (base && PET_PREVIEW_VIEWBOXES[base.id]) || PET_PREVIEW_VIEWBOXES.buffy
      return `<svg viewBox="${box}" aria-hidden="true">${markup}</svg>`
    } catch {
      return ''
    }
  }

  function renderPetPanel() {
    if (!els.petTypeGrid || !els.petSwatches) return
    const effectiveColors = getEffectiveColors()
    const autoCharId = resolveCharacterId(freeBuffCharacter)

    els.petTypeGrid.textContent = ''
    const allChars = petEngine && Array.isArray(petEngine.CHARACTERS) ? petEngine.CHARACTERS : []
    const choices = [{ id: '', label: 'Auto', base: allChars.find((c) => c.id === autoCharId) || allChars[0] }]
    for (const c of allChars) choices.push({ id: c.id, label: c.name || c.id, base: c })
    for (const def of customPetLibrary.pets) {
      const base = getCustomBaseCharacter(def)
      if (!base) continue
      choices.push({ id: def.fullId, label: def.name || def.id, base, customId: def.fullId })
    }
    for (const choice of choices) {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'pet-type-btn'
      btn.dataset.petCharacter = choice.id
      btn.title = choice.id ? `Use the ${choice.label} ${choice.customId ? 'custom ' : ''}pet` : 'Follow the pet chosen in FreeBuff'
      const art = document.createElement('span')
      art.className = 'pet-type-art'
      const svg = petPreviewSvg(choice.base, effectiveColors, choice.customId)
      if (svg) {
        art.innerHTML = svg
      } else {
        const fallback = document.createElement('span')
        fallback.className = 'pet-type-fallback'
        fallback.textContent = choice.label.slice(0, 1).toUpperCase()
        art.appendChild(fallback)
      }
      const label = document.createElement('span')
      label.className = 'pet-type-label'
      label.textContent = choice.label
      btn.append(art, label)
      els.petTypeGrid.appendChild(btn)
    }

    els.petSwatches.textContent = ''
    for (const preset of PET_COLOR_PRESETS) {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'pet-swatch'
      btn.dataset.petColors = petColorsKey(preset.colors)
      btn.title = `${preset.name} colors`
      const dot = document.createElement('span')
      dot.className = 'pet-swatch-dot'
      dot.style.background = preset.colors.accent
      dot.style.borderColor = preset.colors.surface
      const label = document.createElement('span')
      label.className = 'pet-swatch-label'
      label.textContent = preset.name
      btn.append(dot, label)
      els.petSwatches.appendChild(btn)
    }
    updateCustomPetsHint()
    updatePetSelectionUI()
  }

  function updatePetSelectionUI() {
    if (!els.petSwatches || !els.petTypeGrid) return
    updatePetScaleDisplay()
    const petColors = normalizeColors(config && config.petColors)
    const currentKey = petColorsKey(petColors)
    if (els.petColorAuto) els.petColorAuto.classList.toggle('is-active', !petColors)
    els.petSwatches.querySelectorAll('.pet-swatch').forEach((btn) => {
      btn.classList.toggle('is-active', !!petColors && btn.dataset.petColors === currentKey)
    })
    const effective = getEffectiveColors()
    if (els.petAccentColor && document.activeElement !== els.petAccentColor) {
      els.petAccentColor.value = petColors ? petColors.accent : effective.accent
    }
    if (els.petTextColor && document.activeElement !== els.petTextColor) {
      els.petTextColor.value = petColors ? petColors.text : effective.text
    }
    const activeChar = getConfiguredCharacterKey()
    els.petTypeGrid.querySelectorAll('.pet-type-btn').forEach((btn) => {
      const id = btn.dataset.petCharacter || ''
      btn.classList.toggle('is-active', id ? id === activeChar : !activeChar)
    })
    if (els.petTypeHint) {
      const def = activeChar.startsWith('custom:') ? customPetDefs.get(activeChar) : null
      els.petTypeHint.textContent = def ? (def.name || def.id) : activeChar ? 'Custom type' : 'Auto follows FreeBuff'
    }
  }

  function choosePetCharacter(id) {
    const wanted = id && resolveCharacterId(id)
    config.petCharacter = wanted || null
    applyMascotLook()
    renderPetPanel()
    persistPetPatch({ petCharacter: config.petCharacter })
  }

  function choosePetColors(colors) {
    const clean = normalizeColors(colors)
    if (!clean) return
    config.petColors = clean
    applyMascotLook()
    renderPetPanel()
    persistPetPatch({ petColors: config.petColors })
  }

  function clearPetColors() {
    config.petColors = null
    applyMascotLook()
    renderPetPanel()
    persistPetPatch({ petColors: null })
  }

  function previewCustomPetColor(part, hex, commit) {
    if (!/^#[0-9a-f]{6}$/i.test(hex)) return
    const base = normalizeColors(config && config.petColors) || getFreeBuffColorSet()
    config.petColors = { ...base, [part]: hex.toLowerCase() }
    applyMascotLook()
    updatePetSelectionUI()
    if (commit) persistPetPatch({ petColors: config.petColors })
  }

  function clearActiveTrick() {
    document.querySelectorAll('.pet-trick-btn.is-active').forEach((btn) => btn.classList.remove('is-active'))
  }

  function markActiveTrick(state) {
    clearActiveTrick()
    if (state !== 'greeting' && state !== 'celebrate' && state !== 'asleep') return
    const btn = document.querySelector(`.pet-trick-btn[data-pet-trick="${state}"]`)
    if (btn) btn.classList.add('is-active')
  }

  function cancelNapTimer() {
    if (napTimer) clearTimeout(napTimer)
    napTimer = null
  }

  function scheduleNap(delay = NAP_IDLE_MS) {
    cancelNapTimer()
    if (workingOut) return
    napTimer = setTimeout(() => {
      napTimer = null
      if (workingOut || isNapping) return
      if (bubbleOpen || drag || trickTimer) {
        scheduleNap(bubbleOpen ? 8000 : 2500)
        return
      }
      // The pet naps on his own when he has not been used for a while.
      isNapping = true
      clearTimeout(pokeTimer)
      clearTimeout(doneTimer)
      clearTimeout(reactTimer)
      els.mascotWrap.classList.remove('is-happy', 'is-sad', 'is-thinking', 'is-poked', 'is-done')
      clearActiveTrick()
      setPetMood(null)
      setPetState('asleep')
    }, Math.max(1000, delay))
  }

  function wakeFromNap(schedule = true) {
    if (!isNapping) return false
    isNapping = false
    clearTimeout(pokeTimer)
    pokeTimer = null
    clearActiveTrick()
    els.mascotWrap.classList.remove('is-poked')
    if (!workingOut) setPetState('idle')
    if (schedule) scheduleNap()
    return true
  }

  function notePetActivity() {
    if (workingOut || isNapping) return
    scheduleNap()
  }

  function playPetTrick(state) {
    const canDanceDuringWork = state === 'celebrate'
    if (workingOut && !canDanceDuringWork) return
    clearTimeout(trickTimer)
    trickTimer = null
    clearTimeout(pokeTimer)
    clearTimeout(doneTimer)
    clearTimeout(reactTimer)
    cancelNapTimer()
    const seq = ++reactSeq
    els.mascotWrap.classList.remove('is-happy', 'is-sad', 'is-thinking', 'is-poked', 'is-done')
    setPetMood(null)
    clearActiveTrick()
    if (!state || state === 'idle') {
      if (workingOut) {
        setPetState('working')
        return
      }
      isNapping = false
      setPetState('idle')
      scheduleNap()
      return
    }
    if (state === 'asleep') {
      if (workingOut) {
        setPetState('working')
        return
      }
      isNapping = true
      setPetState('asleep')
      markActiveTrick('asleep')
      return
    }
    isNapping = false
    setPetState(state)
    if (state === 'greeting' || state === 'celebrate') {
      markActiveTrick(state)
      if (state === 'celebrate') els.mascotWrap.classList.add('is-happy')
      trickTimer = setTimeout(() => {
        trickTimer = null
        if (seq !== reactSeq) return
        els.mascotWrap.classList.remove('is-happy')
        clearActiveTrick()
        if (workingOut) {
          setPetState('working')
          return
        }
        setPetState('idle')
        scheduleNap()
      }, state === 'celebrate' ? 2400 : 1800)
    } else {
      scheduleNap()
    }
  }

  function setPetState(state) {
    if (els.mascotWrap) els.mascotWrap.dataset.petState = state || 'idle'
    // Back in the idle pose: take a fresh pet bounds reading after tricks or drags.
    if (!state || state === 'idle') schedulePetBounds(140)
    if (!pet || typeof pet.setState !== 'function') return
    try { pet.setState(state) } catch {}
  }

  function setPetMood(mood) {
    if (!pet || typeof pet.setMood !== 'function') return
    try { pet.setMood(mood) } catch {}
  }

  function setPetGaze(target) {
    if (!pet || typeof pet.setGaze !== 'function') return
    try { pet.setGaze(target) } catch {}
  }

  function syncPetBubble() {
    if (pet && typeof pet.setBubbleOpen === 'function') {
      try { pet.setBubbleOpen(bubbleOpen) } catch {}
    }
  }

  function updateGaze(x, y) {
    if (!pet || typeof pet.setGaze !== 'function') return
    if (drag && drag.moved) {
      setPetGaze(null)
      return
    }
    const rect = els.mascotWrap.getBoundingClientRect()
    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height * 0.58
    const dx = x - cx
    const dy = y - cy
    if (Math.hypot(dx, dy) > 440) setPetGaze(null)
    else setPetGaze({ x: dx / 150, y: dy / 120 })
  }

  // ------------------------------------------------------------------ mouse pass-through

  function setIgnoreMouse(next) {
    if (next === ignoreMouse) return
    ignoreMouse = next
    window.buffy.setIgnoreMouse(ignoreMouse)
  }

  function updateHit(e) {
    if (!e) return
    const x = typeof e.clientX === 'number' ? e.clientX : e.x
    const y = typeof e.clientY === 'number' ? e.clientY : e.y
    if (!Number.isFinite(x) || !Number.isFinite(y)) return
    lastMouse = { x, y }
    updateGaze(x, y)
    if (drag && drag.moved) return
    const el = document.elementFromPoint(x, y)
    const interactive = !!(el && el.closest('[data-hit]'))
    setIgnoreMouse(!interactive)
  }

  // ------------------------------------------------------------------ bubble open / close

  function markWelcomeSeen() {
    if (config.welcomeShown) return
    config.welcomeShown = true
    window.buffy.setConfig({ welcomeShown: true }).catch(() => {})
  }

  function renderReply(text) {
    els.replyText.textContent = text || ''
    els.replyText.scrollTop = 0
  }

  function scheduleReplyClose(delay = 30000) {
    clearTimeout(replyTimer)
    replyTimer = setTimeout(() => {
      replyTimer = null
      if (bubbleOpen && bubbleMode === 'reply') closeBubble()
    }, delay)
  }

  function showReply(text) {
    const clean = String(text || '').trim()
    if (!clean) return
    pendingReply = clean
    if (bubbleOpen && bubbleMode === 'composer' && (isSending || els.messageInput.value.trim() || !els.addForm.hidden)) return
    if (bubbleOpen && bubbleMode === 'welcome') markWelcomeSeen()
    if (bubbleOpen && bubbleMode === 'reply') {
      renderReply(pendingReply)
      scheduleReplyClose()
      return
    }
    openBubble('reply')
  }

  function openBubble(mode) {
    clearTimeout(autoCloseTimer)
    const nextMode = mode === 'welcome' ? 'welcome' : mode === 'reply' ? 'reply' : mode === 'pet' ? 'pet' : 'composer'
    if (nextMode === 'composer') pendingReply = null
    if (bubbleOpen && bubbleMode === 'welcome' && nextMode !== 'welcome') markWelcomeSeen()
    if (bubbleOpen && bubbleMode === 'composer' && nextMode === 'welcome') return
    if (isNapping) wakeFromNap(false)
    cancelNapTimer()

    bubbleMode = nextMode
    bubbleOpen = true
    els.welcomeView.hidden = bubbleMode !== 'welcome'
    els.composerView.hidden = bubbleMode !== 'composer'
    els.replyView.hidden = bubbleMode !== 'reply'
    els.petView.hidden = bubbleMode !== 'pet'

    if (bubbleMode === 'composer') {
      clearStatus()
      els.addForm.hidden = true
      els.addError.textContent = ''
      els.targetSelect.value = config.target === 'current' ? 'current' : 'buffy'
      applyTargetCopy()
      renderChips()
      resizeInput()
      updateSendEnabled()
    } else if (bubbleMode === 'reply') {
      clearStatus()
      renderReply(pendingReply || '')
      scheduleReplyClose()
    } else if (bubbleMode === 'pet') {
      clearStatus()
      refreshCustomPets()
      renderPetPanel()
    }

    const seq = ++bubbleSeq
    revealBubble(seq)
  }

  // Main knows where the pet sits on the screen. Ask it where the bubble goes: above
  // him or below him when he is near the top of the screen, and to the left or right
  // when he is near a side edge. Then show the bubble in that layout (the page classes
  // flip the column order, move the pet to the window edge and move the tail).
  async function fitBubble() {
    // Measure where the bubble's top sits in the normal (above) layout. If the page still
    // shows an open-bubble layout from before, flip the classes off for this one read
    // (same task, so nothing is painted in between).
    let topNeed = 0
    const stage = els.stage
    const wasBelow = stage.classList.contains('bubble-below')
    const wasLeft = stage.classList.contains('flip-left')
    const wasRight = stage.classList.contains('flip-right')
    if (wasBelow) stage.classList.remove('bubble-below')
    if (wasLeft) stage.classList.remove('flip-left')
    if (wasRight) stage.classList.remove('flip-right')
    try {
      let el = els.bubble
      while (el && el !== document.body) { topNeed += el.offsetTop; el = el.offsetParent }
    } catch {} finally {
      if (wasBelow) stage.classList.add('bubble-below')
      if (wasLeft) stage.classList.add('flip-left')
      if (wasRight) stage.classList.add('flip-right')
    }
    // Use the layout size (offsetWidth/offsetHeight): the closed bubble has a scale(.93)
    // transform, which would make getBoundingClientRect() report a smaller size.
    const customW = Number.isFinite(config && config.bubbleWidth)
    const customH = Number.isFinite(config && config.bubbleHeight)
    const gap = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--bubble-gap')) || 12.5
    const layout = {
      topNeed,
      bubbleW: customW ? config.bubbleWidth : (els.bubble.offsetWidth || BUBBLE_DEFAULT_W),
      bubbleH: customH ? config.bubbleHeight : (els.bubble.offsetHeight || 0),
      gap,
      customW,
      customH,
    }
    let side = 'above'
    let edge = null
    let res = null
    try {
      if (window.buffy && typeof window.buffy.setBubbleState === 'function') {
        res = await window.buffy.setBubbleState(true, layout)
        if (res && res.side === 'below') side = 'below'
        if (res && (res.edge === 'left' || res.edge === 'right')) edge = res.edge
      }
    } catch {}
    if (!bubbleOpen) return { side, edge }
    // Apply a size clamped by main (for example when the bubble is wider than the screen).
    if (res && Number.isFinite(res.bubbleW) && res.bubbleW !== layout.bubbleW) {
      if (customW && config) config.bubbleWidth = res.bubbleW
      setBubbleWidth(res.bubbleW)
    }
    if (res && Number.isFinite(res.bubbleH) && customH && res.bubbleH !== layout.bubbleH) {
      if (config) config.bubbleHeight = res.bubbleH
      document.documentElement.style.setProperty('--bubble-h', res.bubbleH + 'px')
    }
    updateBubbleGeometry()
    stage.classList.toggle('bubble-below', side === 'below')
    stage.classList.toggle('flip-left', edge === 'left')
    stage.classList.toggle('flip-right', edge === 'right')
    stage.classList.toggle('hint-below', !!(res && res.top))
    return { side, edge }
  }

  async function revealBubble(seq) {
    await fitBubble()
    if (seq !== bubbleSeq || !bubbleOpen) return
    els.bubble.classList.add('is-open')
    els.bubble.setAttribute('aria-hidden', 'false')
    document.body.classList.add('bubble-open')
    syncPetBubble()
    if (bubbleMode !== 'reply') window.buffy.focusWindow()

    requestAnimationFrame(() => {
      if (bubbleMode === 'welcome') {
        try { els.bubble.focus({ preventScroll: true }) } catch {}
      } else if (bubbleMode === 'composer') {
        try { els.messageInput.focus({ preventScroll: true }) } catch {}
        placeCaretAtEnd()
      } else if (bubbleMode === 'pet') {
        try { els.petView.scrollTop = 0 } catch {}
        try { els.bubble.focus({ preventScroll: true }) } catch {}
      } else {
        try { els.replyText.scrollTop = 0 } catch {}
      }
    })
  }

  function closeBubble(options = {}) {
    if (!bubbleOpen) return
    if (isSending && !options.force) return
    const closedMode = bubbleMode
    if (closedMode === 'welcome') markWelcomeSeen()
    clearTimeout(autoCloseTimer)
    clearTimeout(replyTimer)
    replyTimer = null
    const pending = closedMode === 'welcome' || closedMode === 'composer' ? pendingReply : null
    if (closedMode === 'reply' || closedMode === 'pet') pendingReply = null
    const closedFromLayout = els.stage.classList.contains('bubble-below')
    bubbleSeq++
    bubbleOpen = false
    bubbleMode = null
    // Closing from the "bubble below" layout: hide the bubble at once (no fade) while the
    // page is still in that layout, then move back up. The side layout (flip-left /
    // flip-right) stays on, so the side buttons and hover hint keep their room.
    els.bubble.classList.remove('is-open')
    if (closedFromLayout) void els.bubble.offsetWidth
    els.stage.classList.remove('bubble-below')
    els.bubble.setAttribute('aria-hidden', 'true')
    document.body.classList.remove('bubble-open')
    syncPetBubble()
    if (window.buffy && typeof window.buffy.setBubbleState === 'function') {
      try {
        const res = window.buffy.setBubbleState(false, {})
        if (res && typeof res.then === 'function') {
          res.then((value) => {
            if (value && (value.edge === 'left' || value.edge === 'right' || value.edge === null)) applyEdge(value.edge, value.top)
          }).catch(() => {})
        }
      } catch {}
    }
    els.addForm.hidden = true
    els.addError.textContent = ''
    if (document.activeElement && typeof document.activeElement.blur === 'function') document.activeElement.blur()
    if (lastMouse) updateHit(lastMouse)
    else setIgnoreMouse(true)
    if (!workingOut && !isNapping) scheduleNap()
    if (pending) {
      setTimeout(() => {
        if (!bubbleOpen && pendingReply) showReply(pendingReply)
      }, 240)
    }
  }

  // ------------------------------------------------------------------ bubble resize

  function applyResizePreview(width, height) {
    const rootStyle = document.documentElement.style
    setBubbleWidth(width)
    rootStyle.setProperty('--bubble-h', height + 'px')
    els.bubble.classList.add('has-custom-h')
    if (config) {
      config.bubbleWidth = width
      config.bubbleHeight = height
    }
    updateBubbleGeometry()
  }

  async function flushBubbleResize() {
    const d = bubbleResizeDrag
    if (!d) return
    d.raf = 0
    let res = null
    try { res = await window.buffy.resizeBubble(d.width, d.height) } catch {}
    if (!bubbleResizeDrag || bubbleResizeDrag !== d) return
    if (res && res.ok && (res.width !== d.width || res.height !== d.height)) {
      d.width = res.width
      d.height = res.height
      applyResizePreview(res.width, res.height)
    }
  }

  async function finishBubbleResize(e) {
    if (!bubbleResizeDrag) return
    if (e && e.pointerId !== undefined && e.pointerId !== bubbleResizeDrag.id) return
    const d = bubbleResizeDrag
    if (d.raf) {
      cancelAnimationFrame(d.raf)
      d.raf = 0
    }
    bubbleResizeDrag = null
    document.body.classList.remove('is-resizing-bubble')
    try {
      if (els.bubbleResize && els.bubbleResize.hasPointerCapture(d.id)) els.bubbleResize.releasePointerCapture(d.id)
    } catch {}
    const changed = Math.abs(d.width - d.startW) > 0.5 || Math.abs(d.height - d.startH) > 0.5
    if (changed) {
      if (config) {
        config.bubbleWidth = d.width
        config.bubbleHeight = d.height
      }
      try { await window.buffy.setConfig({ bubbleWidth: d.width, bubbleHeight: d.height }) } catch {}
      if (bubbleOpen) await fitBubble()
    } else if (config) {
      // A plain click on the grip must not turn the auto height into a fixed height.
      config.bubbleWidth = d.origW
      config.bubbleHeight = d.origH
      applyBubbleSizeFromConfig()
    }
    if (e) updateHit(e)
  }

  async function resetBubbleSize() {
    if (!bubbleOpen) return
    if (config) {
      config.bubbleWidth = null
      config.bubbleHeight = null
    }
    document.documentElement.style.removeProperty('--bubble-w')
    document.documentElement.style.removeProperty('--bubble-h')
    document.documentElement.style.setProperty('--bubble-scale', '1')
    els.bubble.classList.remove('has-custom-h')
    updateBubbleGeometry()
    try { await window.buffy.setConfig({ bubbleWidth: null, bubbleHeight: null }) } catch {}
    await fitBubble()
  }

  function placeCaretAtEnd() {
    const el = els.messageInput
    if (document.activeElement !== el) return
    try {
      const end = el.value.length
      el.setSelectionRange(end, end)
    } catch {}
  }

  // ------------------------------------------------------------------ status

  function clearStatus() {
    clearTimeout(statusTimer)
    statusTimer = null
    statusKind = null
    els.status.hidden = true
    els.status.className = 'status'
    els.statusText.textContent = ''
    els.statusOpen.hidden = true
  }

  function showStatus(kind, text, withOpenButton) {
    clearTimeout(statusTimer)
    statusKind = kind
    els.status.hidden = false
    els.status.className = 'status ' + kind
    els.statusText.textContent = text
    els.statusOpen.hidden = !withOpenButton
  }

  // ------------------------------------------------------------------ chips

  function renderChips() {
    if (!els.chips) return
    els.chips.textContent = ''
    for (const action of appState.builtinActions) {
      els.chips.appendChild(buildChip(action, false))
    }
    for (const action of config.customActions) {
      els.chips.appendChild(buildChip(action, true))
    }
    if (config.customActions.length < appState.maxCustomActions) {
      const add = document.createElement('button')
      add.type = 'button'
      add.className = 'chip-add'
      add.dataset.addAction = '1'
      add.title = 'Add your own shortcut'
      const icon = document.createElement('span')
      icon.style.display = 'inline-flex'
      icon.innerHTML = ICONS.plus
      add.appendChild(icon)
      add.appendChild(document.createTextNode('Add'))
      els.chips.appendChild(add)
    }
  }

  function buildChip(action, custom) {
    const wrap = document.createElement('div')
    wrap.className = 'chip-wrap' + (custom ? ' custom' : '')

    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'chip'
    btn.dataset.actionId = action.id
    btn.title = 'Send: ' + action.prompt

    const icon = document.createElement('span')
    icon.className = 'chip-ic ' + (custom ? 'custom' : action.icon || 'custom')
    icon.innerHTML = ICONS[custom ? 'custom' : action.icon] || ICONS.custom

    const label = document.createElement('span')
    label.textContent = action.label
    btn.appendChild(icon)
    btn.appendChild(label)
    wrap.appendChild(btn)

    if (custom) {
      const remove = document.createElement('button')
      remove.type = 'button'
      remove.className = 'chip-remove'
      remove.dataset.removeId = action.id
      remove.setAttribute('aria-label', 'Remove shortcut ' + action.label)
      remove.title = 'Remove shortcut'
      remove.innerHTML = ICONS.close
      wrap.appendChild(remove)
    }
    return wrap
  }

  function openAddForm() {
    clearTimeout(autoCloseTimer)
    clearStatus()
    if (config.customActions.length >= appState.maxCustomActions) {
      showStatus('error', 'You can keep up to ' + appState.maxCustomActions + ' shortcuts. Remove one to add another.')
      return
    }
    els.addLabel.value = ''
    els.addPrompt.value = ''
    els.addError.textContent = ''
    els.addForm.hidden = false
    els.addLabel.focus()
  }

  function closeAddForm(returnFocus) {
    els.addForm.hidden = true
    els.addError.textContent = ''
    if (returnFocus !== false) {
      try { els.messageInput.focus() } catch {}
    }
  }

  async function saveCustomAction() {
    if (addSaving) return
    const label = els.addLabel.value.replace(/\s+/g, ' ').trim()
    const prompt = els.addPrompt.value.trim()
    if (!label) {
      els.addError.textContent = 'Give the shortcut a short name.'
      els.addLabel.focus()
      return
    }
    if (!prompt) {
      els.addError.textContent = 'Type the message this shortcut should send.'
      els.addPrompt.focus()
      return
    }
    addSaving = true
    els.addSave.disabled = true
    let res
    try {
      res = await window.buffy.addAction({ label, prompt })
    } catch {
      res = { ok: false, error: 'Could not add that shortcut.' }
    }
    addSaving = false
    els.addSave.disabled = false
    if (!res || !res.ok) {
      els.addError.textContent = (res && res.error) || 'Could not add that shortcut.'
      return
    }
    config = res.config
    els.addForm.hidden = true
    renderChips()
    try { els.messageInput.focus() } catch {}
  }

  async function removeCustomAction(id) {
    clearTimeout(autoCloseTimer)
    try {
      const res = await window.buffy.removeAction(id)
      if (res && res.ok) {
        config = res.config
        renderChips()
      }
    } catch {}
  }

  // ------------------------------------------------------------------ input + sending

  function resizeInput() {
    const el = els.messageInput
    el.style.height = 'auto'
    const next = Math.max(46, Math.min(126, el.scrollHeight || 46))
    el.style.height = next + 'px'
    el.style.overflowY = (el.scrollHeight || 0) > 126 ? 'auto' : 'hidden'
  }

  function updateSendEnabled() {
    const hasText = els.messageInput.value.trim().length > 0
    els.sendBtn.disabled = isSending || (!hasText && attachments.length === 0)
  }

  function renderAttachments() {
    if (!els.attachmentList) return
    els.attachmentList.textContent = ''
    if (!attachments.length) {
      els.attachmentList.hidden = true
      return
    }
    els.attachmentList.hidden = false
    attachments.forEach((item, index) => {
      const chip = document.createElement('div')
      chip.className = 'attachment-item'
      if (item.preview) {
        const img = document.createElement('img')
        img.className = 'attachment-thumb'
        img.src = item.preview
        img.alt = ''
        chip.appendChild(img)
      } else {
        const fallback = document.createElement('span')
        fallback.className = 'attachment-thumb attachment-thumb-fallback'
        fallback.innerHTML = ICONS.image
        chip.appendChild(fallback)
      }
      const name = document.createElement('span')
      name.className = 'attachment-name'
      name.textContent = item.name || 'image'
      name.title = item.name || 'image'
      chip.appendChild(name)
      const remove = document.createElement('button')
      remove.type = 'button'
      remove.className = 'attachment-remove'
      remove.dataset.removeAttachment = String(index)
      remove.setAttribute('aria-label', 'Remove ' + (item.name || 'image'))
      remove.title = 'Remove image'
      remove.innerHTML = ICONS.close
      chip.appendChild(remove)
      els.attachmentList.appendChild(chip)
    })
  }

  function openImagePicker() {
    if (isSending || pickingImages || !els.imageInput) return
    clearTimeout(autoCloseTimer)
    pickingImages = true
    try { els.imageInput.value = '' } catch {}
    try {
      els.imageInput.click()
    } catch {
      pickingImages = false
    }
  }

  async function makeAttachmentPreview(file) {
    try {
      const bitmap = await createImageBitmap(file)
      const width = 64
      const height = Math.max(1, Math.round((bitmap.height / Math.max(1, bitmap.width)) * width))
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')
      if (!ctx) return ''
      ctx.drawImage(bitmap, 0, 0, width, height)
      if (typeof bitmap.close === 'function') bitmap.close()
      return canvas.toDataURL('image/png')
    } catch {
      return ''
    }
  }

  async function handleImageFiles(fileList) {
    const files = Array.from(fileList || [])
    if (!files.length) return
    let failed = 0
    let note = ''
    for (const file of files) {
      if (attachments.length >= MAX_ATTACHMENTS) { note = 'You can add up to ' + MAX_ATTACHMENTS + ' images.'; continue }
      const name = file && typeof file.name === 'string' && file.name ? file.name : 'image'
      const extMatch = /\.([a-z0-9]+)$/i.exec(name)
      const ext = extMatch ? extMatch[1].toLowerCase() : ''
      if (!['png', 'jpg', 'jpeg', 'gif', 'bmp'].includes(ext)) { note = 'Use a PNG, JPG, GIF, or BMP image.'; continue }
      if (!file.size || file.size > MAX_ATTACHMENT_BYTES) { note = 'Each image must be 10 MB or smaller.'; continue }
      let filePath = ''
      try { filePath = window.buffy.getPathForFile(file) } catch {}
      if (!filePath) { failed++; continue }
      if (attachments.some((a) => a.path === filePath)) { failed++; continue }
      const preview = await makeAttachmentPreview(file)
      attachments.push({ path: filePath, name, size: file.size, preview })
    }
    renderAttachments()
    updateSendEnabled()
    resizeInput()
    if (note) showStatus('error', note)
    else if (failed) showStatus('error', 'Could not add that image. Pick it again.')
    else if (statusKind === 'error') clearStatus()
    try { window.buffy.focusWindow() } catch {}
    try { els.messageInput.focus({ preventScroll: true }) } catch {}
    placeCaretAtEnd()
  }

  function removeAttachmentAt(index) {
    if (index < 0 || index >= attachments.length) return
    attachments.splice(index, 1)
    renderAttachments()
    updateSendEnabled()
    if (statusKind === 'error') clearStatus()
    try { els.messageInput.focus({ preventScroll: true }) } catch {}
  }

  function setBusy(busy) {
    els.messageInput.disabled = busy
    els.targetSelect.disabled = busy
    if (els.attachBtn) els.attachBtn.disabled = busy
    els.chips.classList.toggle('is-busy', busy)
    updateSendEnabled()
  }

  async function submitMessage(text, options = {}) {
    const sendingAttachments = options.fromChip ? [] : attachments.map((item) => item.path)
    let clean = String(text == null ? els.messageInput.value : text).replace(/\r\n?/g, '\n').trim()
    if ((!clean && sendingAttachments.length === 0) || isSending) return
    if (clean.length > 4000) clean = clean.slice(0, 4000)

    if (bubbleMode === 'welcome') {
      markWelcomeSeen()
      openBubble('composer')
    }
    clearTimeout(autoCloseTimer)
    const hadDraft = els.messageInput.value.trim().length > 0
    if (!options.fromChip) els.messageInput.value = clean

    isSending = true
    clearStatus()
    closeAddForm(false)
    setBusy(true)
    react('thinking', 0)
    const who = els.targetSelect.value === 'current' ? 'FreeBuff' : 'Buffy'
    showStatus('sending', 'Sending to ' + who + '…')

    let res
    try {
      res = await window.buffy.sendMessage(clean, els.targetSelect.value, sendingAttachments)
    } catch {
      res = { ok: false, error: 'Could not reach FreeBuff. Please try again.' }
    }

    isSending = false
    setBusy(false)

    if (res && res.ok) {
      if (!options.fromChip || !hadDraft) els.messageInput.value = ''
      if (sendingAttachments.length) {
        attachments = []
        renderAttachments()
      }
      resizeInput()
      updateSendEnabled()
      const targetName = res.targetUsed === 'buffy' ? 'Buffy' : 'FreeBuff'
      let message
      if (res.fallback) message = 'Sent to your current FreeBuff chat'
      else if (res.queued) message = 'Queued for ' + targetName
      else message = 'Sent to ' + targetName
      if (res.started) message += ' · FreeBuff is ready in the background'
      showStatus('success', message)
      startWorkingOut()
      autoCloseTimer = setTimeout(() => {
        if (bubbleOpen && !isSending && !els.messageInput.value.trim() && !attachments.length && els.addForm.hidden) closeBubble()
      }, 1400)
    } else {
      showStatus('error', (res && res.error) || 'Could not send the message. Open FreeBuff and try again.', true)
      react('sad', 2000)
      if (!options.fromChip) {
        els.messageInput.focus()
        placeCaretAtEnd()
      }
    }
  }

  // ------------------------------------------------------------------ mascot reactions

  function react(kind, duration) {
    // The workout animation wins while FreeBuff is busy.
    if (workingOut && (kind === 'happy' || kind === 'sad' || kind === 'thinking')) return
    clearTimeout(reactTimer)
    clearTimeout(doneTimer)
    clearTimeout(pokeTimer)
    clearTimeout(trickTimer)
    trickTimer = null
    cancelNapTimer()
    clearActiveTrick()
    isNapping = false
    const seq = ++reactSeq
    els.mascotWrap.classList.remove('is-happy', 'is-sad', 'is-thinking', 'is-poked', 'is-done')
    setPetMood(null)
    if (!kind) {
      setPetState('idle')
      scheduleNap()
      return
    }
    els.mascotWrap.classList.add('is-' + kind)
    if (kind === 'thinking') {
      setPetState('thinking')
    } else if (kind === 'happy') {
      setPetState('done')
    } else if (kind === 'sad') {
      setPetState('stuck')
      setPetMood('deflated')
    }
    if (duration > 0) {
      reactTimer = setTimeout(() => {
        if (seq !== reactSeq || workingOut) return
        els.mascotWrap.classList.remove('is-' + kind)
        setPetMood(null)
        setPetState('idle')
        scheduleNap()
      }, duration)
    }
  }

  function startWorkingOut() {
    clearTimeout(doneTimer)
    clearTimeout(reactTimer)
    clearTimeout(pokeTimer)
    clearTimeout(trickTimer)
    trickTimer = null
    cancelNapTimer()
    clearActiveTrick()
    isNapping = false
    clearTimeout(replyTimer)
    replyTimer = null
    pendingReply = null
    reactSeq++
    workingOut = true
    setPetMood(null)
    els.mascotWrap.classList.remove('is-happy', 'is-sad', 'is-thinking', 'is-poked', 'is-done')
    els.mascotWrap.classList.add('is-working-out')
    setPetState('working')
  }

  function finishWorkingOut(reply, force = false) {
    if (!workingOut && !force) return
    cancelNapTimer()
    isNapping = false
    workingOut = false
    clearTimeout(doneTimer)
    clearTimeout(reactTimer)
    clearTimeout(trickTimer)
    trickTimer = null
    clearActiveTrick()
    const seq = ++reactSeq
    els.mascotWrap.classList.remove('is-working-out', 'is-thinking', 'is-sad', 'is-happy', 'is-poked')
    // The happy pose, hop, and sparkles show that the job is finished, then settle back.
    els.mascotWrap.classList.add('is-done')
    setPetState('done')
    if (typeof reply === 'string' && reply.trim()) showReply(reply)
    doneTimer = setTimeout(() => {
      if (seq !== reactSeq || workingOut) return
      els.mascotWrap.classList.remove('is-done')
      setPetState('idle')
      scheduleNap()
    }, 1700)
  }

  function poke() {
    if (workingOut) return
    clearTimeout(pokeTimer)
    clearTimeout(doneTimer)
    clearTimeout(reactTimer)
    clearTimeout(trickTimer)
    trickTimer = null
    cancelNapTimer()
    clearActiveTrick()
    const seq = ++reactSeq
    els.mascotWrap.classList.remove('is-happy', 'is-sad', 'is-thinking', 'is-done')
    setPetMood(null)
    if (isNapping) {
      // A click wakes a napping pet instead of poking him.
      isNapping = false
      els.mascotWrap.classList.remove('is-poked')
      setPetState('idle')
      scheduleNap()
      return
    }
    setPetState('poked')
    els.mascotWrap.classList.add('is-poked')
    pokeTimer = setTimeout(() => {
      if (seq !== reactSeq || workingOut) return
      els.mascotWrap.classList.remove('is-poked')
      setPetState('idle')
      scheduleNap()
    }, 720)
  }

  async function openFreeBuffFromMascot() {
    if (bubbleOpen && !isSending) closeBubble()
    if (!workingOut) react('happy', 900)
    let res
    try {
      res = await window.buffy.openFreeBuff()
    } catch {
      res = { ok: false, error: 'Could not open FreeBuff. Please try again.' }
    }
    if (!res || !res.ok) {
      openBubble('composer')
      showStatus('error', (res && res.error) || 'Could not open FreeBuff.', true)
      react('sad', 2000)
    }
  }

  // ------------------------------------------------------------------ events

  function bindEvents() {
    // Pass-through: only the mascot and the open bubble catch the mouse.
    window.addEventListener('mousemove', updateHit, { passive: true })
    window.addEventListener('resize', () => schedulePetBounds(80))
    document.addEventListener('mouseleave', () => {
      setPetGaze(null)
      if (drag && drag.moved) return
      if (!drag) setIgnoreMouse(true)
    })

    // Mascot drag / click / double-click / right-click.
    const flushDragMove = () => {
      if (!drag) return
      drag.raf = 0
      if (drag.winX === null || drag.winY === null) return
      window.buffy.moveWindow(drag.winX + drag.dx, drag.winY + drag.dy)
      if (pet && typeof pet.lean === 'function') {
        // Tilt slightly with horizontal motion, like carrying a little figure.
        const lean = Math.max(-0.2, Math.min(0.2, drag.dx * 0.0028))
        try { pet.lean(lean) } catch {}
      }
    }

    els.quitBtn.addEventListener('pointerdown', (e) => {
      e.stopPropagation()
    })
    els.quitBtn.addEventListener('click', (e) => {
      e.preventDefault()
      e.stopPropagation()
      try { window.buffy.quitApp() } catch {}
    })
    els.quitBtn.addEventListener('dblclick', (e) => e.stopPropagation())
    els.quitBtn.addEventListener('contextmenu', (e) => {
      e.preventDefault()
      e.stopPropagation()
    })

    els.customizeBtn.addEventListener('pointerdown', (e) => {
      e.stopPropagation()
    })
    els.customizeBtn.addEventListener('click', (e) => {
      e.preventDefault()
      e.stopPropagation()
      if (bubbleOpen && bubbleMode === 'pet') closeBubble()
      else openBubble('pet')
    })
    els.customizeBtn.addEventListener('dblclick', (e) => e.stopPropagation())
    els.customizeBtn.addEventListener('contextmenu', (e) => {
      e.preventDefault()
      e.stopPropagation()
    })

    // Scroll over the pet to resize it.
    els.mascotWrap.addEventListener('wheel', (e) => {
      if (!e.deltaY) return
      e.preventDefault()
      if (isNapping) wakeFromNap()
      else notePetActivity()
      applyPetScale(petScale + (e.deltaY < 0 ? PET_SCALE_STEP : -PET_SCALE_STEP), true)
    }, { passive: false })

    // Hovering the pet keeps him awake while he is already awake.
    els.mascotWrap.addEventListener('mouseenter', () => {
      if (!isNapping) notePetActivity()
    })

    // Clicking the mouse wheel (middle button) makes the pet dance.
    els.mascotWrap.addEventListener('mousedown', (e) => {
      if (e.button === 1) e.preventDefault()
    })
    els.mascotWrap.addEventListener('auxclick', (e) => {
      if (e.button !== 1) return
      e.preventDefault()
      e.stopPropagation()
      if (performance.now() < suppressClickUntil) return
      playPetTrick('celebrate')
    })

    // Customize pet panel.
    els.closePet.addEventListener('click', () => closeBubble())
    els.petSizeRange.addEventListener('input', () => {
      applyPetScale(Number(els.petSizeRange.value) / 100, true)
    })
    els.petSizeDown.addEventListener('click', () => applyPetScale(petScale - PET_SCALE_STEP, true))
    els.petSizeUp.addEventListener('click', () => applyPetScale(petScale + PET_SCALE_STEP, true))
    els.petTypeGrid.addEventListener('click', (e) => {
      const target = e.target instanceof Element ? e.target : null
      const btn = target ? target.closest('.pet-type-btn') : null
      if (btn) choosePetCharacter(btn.dataset.petCharacter || null)
    })
    if (els.openPetsFolder) {
      els.openPetsFolder.addEventListener('click', () => {
        try {
          const result = window.buffy.openPetsFolder()
          if (result && typeof result.catch === 'function') result.catch(() => {})
        } catch {}
      })
    }
    els.petSwatches.addEventListener('click', (e) => {
      const target = e.target instanceof Element ? e.target : null
      const btn = target ? target.closest('.pet-swatch') : null
      if (!btn) return
      const preset = PET_COLOR_PRESETS.find((item) => petColorsKey(item.colors) === btn.dataset.petColors)
      if (preset) choosePetColors(preset.colors)
    })
    els.petColorAuto.addEventListener('click', clearPetColors)
    els.petAccentColor.addEventListener('input', () => previewCustomPetColor('accent', els.petAccentColor.value, false))
    els.petAccentColor.addEventListener('change', () => previewCustomPetColor('accent', els.petAccentColor.value, true))
    els.petTextColor.addEventListener('input', () => previewCustomPetColor('text', els.petTextColor.value, false))
    els.petTextColor.addEventListener('change', () => previewCustomPetColor('text', els.petTextColor.value, true))
    // Trick buttons react on press, so the first click works even when the window just got focus.
    els.petView.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return
      const target = e.target instanceof Element ? e.target : null
      const btn = target ? target.closest('[data-pet-trick]') : null
      if (!btn) return
      e.preventDefault()
      playPetTrick(btn.dataset.petTrick || 'idle')
    })
    els.petView.addEventListener('click', (e) => {
      // Mouse clicks already ran on pointerdown; keyboard activation has detail 0.
      if (e.detail !== 0) return
      const target = e.target instanceof Element ? e.target : null
      const btn = target ? target.closest('[data-pet-trick]') : null
      if (btn) playPetTrick(btn.dataset.petTrick || 'idle')
    })

    els.mascotWrap.addEventListener('pointerdown', async (e) => {
      if (e.button !== 0 || drag) return
      e.preventDefault()
      if (!isNapping) cancelNapTimer()
      const id = e.pointerId
      drag = {
        id,
        startX: e.screenX,
        startY: e.screenY,
        winX: null,
        winY: null,
        dx: 0,
        dy: 0,
        moved: false,
        raf: 0,
      }
      try { els.mascotWrap.setPointerCapture(id) } catch {}
      setIgnoreMouse(false)
      setPetGaze(null)
      if (pet && typeof pet.press === 'function') { try { pet.press(true) } catch {} }
      let pos = null
      try { pos = await window.buffy.getWindowPosition() } catch {}
      if (!drag || drag.id !== id) return
      if (pos && Number.isFinite(pos.x) && Number.isFinite(pos.y)) {
        drag.winX = pos.x
        drag.winY = pos.y
        if (drag.moved && !drag.raf) drag.raf = requestAnimationFrame(flushDragMove)
      }
    })

    window.addEventListener('pointermove', (e) => {
      updateHit(e)
      if (bubbleResizeDrag && e.pointerId === bubbleResizeDrag.id) {
        const d = bubbleResizeDrag
        const dx = e.screenX - d.startX
        const dy = e.screenY - d.startY
        const rawW = d.leftSide ? d.startW + dx : d.startW - dx
        const rawH = d.bottomSide ? d.startH + dy : d.startH - dy
        const availW = window.screen && window.screen.availWidth ? window.screen.availWidth : 1920
        const availH = window.screen && window.screen.availHeight ? window.screen.availHeight : 1080
        const maxW = Math.min(BUBBLE_MAX_W, Math.max(BUBBLE_MIN_W, Math.floor(availW - 40)))
        const maxH = Math.min(BUBBLE_MAX_H, Math.max(BUBBLE_MIN_H, Math.floor(availH - 180)))
        d.width = Math.max(BUBBLE_MIN_W, Math.min(maxW, Math.round(rawW)))
        d.height = Math.max(BUBBLE_MIN_H, Math.min(maxH, Math.round(rawH)))
        applyResizePreview(d.width, d.height)
        if (!d.raf) d.raf = requestAnimationFrame(flushBubbleResize)
        return
      }
      if (!drag || e.pointerId !== drag.id) return
      const dx = e.screenX - drag.startX
      const dy = e.screenY - drag.startY
      if (!drag.moved) {
        if (Math.hypot(dx, dy) < 5) return
        drag.moved = true
        clearTimeout(autoCloseTimer)
        clearTimeout(reactTimer)
        if (isNapping) wakeFromNap(false)
        els.mascotWrap.classList.remove('is-happy', 'is-sad', 'is-thinking', 'is-poked', 'is-done')
        els.mascotWrap.classList.add('is-dragging')
        document.body.classList.add('is-dragging-body')
        if (pet) {
          try {
            if (typeof pet.press === 'function') pet.press(false)
            if (typeof pet.lift === 'function') pet.lift(true)
          } catch {}
        }
      }
      drag.dx = dx
      drag.dy = dy
      if (drag.winX !== null && drag.winY !== null && !drag.raf) drag.raf = requestAnimationFrame(flushDragMove)
    })

    const finishDrag = async (e) => {
      if (!drag) return
      if (e && e.pointerId !== undefined && e.pointerId !== drag.id) return
      const moved = drag.moved
      const pointerId = drag.id
      if (drag.raf) {
        cancelAnimationFrame(drag.raf)
        drag.raf = 0
        if (moved && drag.winX !== null && drag.winY !== null) {
          window.buffy.moveWindow(drag.winX + drag.dx, drag.winY + drag.dy)
        }
      }
      drag = null
      els.mascotWrap.classList.remove('is-dragging')
      document.body.classList.remove('is-dragging-body')
      if (pet) {
        try {
          if (typeof pet.press === 'function') pet.press(false)
          if (moved) {
            if (typeof pet.lift === 'function') pet.lift(false)
            if (typeof pet.lean === 'function') pet.lean(0)
            if (typeof pet.land === 'function') pet.land()
          }
        } catch {}
      }
      try {
        if (els.mascotWrap.hasPointerCapture(pointerId)) els.mascotWrap.releasePointerCapture(pointerId)
      } catch {}
      if (moved) {
        suppressClickUntil = performance.now() + 380
        try { await window.buffy.savePosition() } catch {}
        if (e) updateHit(e)
      }
      if (!isNapping) notePetActivity()
    }
    window.addEventListener('pointerup', finishDrag)
    window.addEventListener('pointercancel', finishDrag)
    window.addEventListener('pointerup', finishBubbleResize)
    window.addEventListener('pointercancel', finishBubbleResize)

    els.mascotWrap.addEventListener('click', (e) => {
      if (e.button !== 0) return
      if (performance.now() < suppressClickUntil) return
      poke()
    })

    els.mascotWrap.addEventListener('dblclick', (e) => {
      if (e.button !== 0) return
      if (performance.now() < suppressClickUntil) return
      openFreeBuffFromMascot()
    })

    els.mascotWrap.addEventListener('contextmenu', (e) => {
      e.preventDefault()
      e.stopPropagation()
      if (performance.now() < suppressClickUntil) return
      if (bubbleOpen && bubbleMode === 'composer') {
        window.buffy.focusWindow()
        try { els.messageInput.focus({ preventScroll: true }) } catch {}
        placeCaretAtEnd()
      } else {
        openBubble('composer')
      }
    })

    els.mascotWrap.addEventListener('keydown', (e) => {
      if (e.target !== els.mascotWrap) return
      if (e.key === 'Enter' && e.shiftKey) {
        e.preventDefault()
        openFreeBuffFromMascot()
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        if (!bubbleOpen) openBubble('composer')
        try { els.messageInput.focus() } catch {}
      } else if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
        e.preventDefault()
        openBubble('composer')
      }
    })

    // Bubble resize grip: drag to resize, double-click to reset.
    if (els.bubbleResize) {
      els.bubbleResize.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 || !bubbleOpen) return
        e.preventDefault()
        e.stopPropagation()
        const rect = els.bubble.getBoundingClientRect()
        const stage = els.stage
        bubbleResizeDrag = {
          id: e.pointerId,
          startX: e.screenX,
          startY: e.screenY,
          startW: rect.width,
          startH: rect.height,
          leftSide: stage.classList.contains('flip-left'),
          bottomSide: stage.classList.contains('bubble-below'),
          width: rect.width,
          height: rect.height,
          origW: config ? config.bubbleWidth : null,
          origH: config ? config.bubbleHeight : null,
          raf: 0,
        }
        try { els.bubbleResize.setPointerCapture(e.pointerId) } catch {}
        document.body.classList.add('is-resizing-bubble')
        setIgnoreMouse(false)
      })
      els.bubbleResize.addEventListener('dblclick', (e) => {
        e.preventDefault()
        e.stopPropagation()
        resetBubbleSize()
      })
      els.bubbleResize.addEventListener('click', (e) => {
        e.preventDefault()
        e.stopPropagation()
      })
      els.bubbleResize.addEventListener('contextmenu', (e) => {
        e.preventDefault()
        e.stopPropagation()
      })
    }

    // Bubble header controls.
    els.closeBubble.addEventListener('click', () => closeBubble())
    els.closeReply.addEventListener('click', () => closeBubble())
    els.replyOpen.addEventListener('click', async () => {
      try { await window.buffy.openFreeBuff() } catch {}
    })
    els.bubble.addEventListener('mouseenter', () => {
      if (bubbleMode === 'reply') { clearTimeout(replyTimer); replyTimer = null }
    })
    els.bubble.addEventListener('mouseleave', () => {
      if (bubbleOpen && bubbleMode === 'reply') scheduleReplyClose(12000)
    })
    els.welcomeClose.addEventListener('click', () => { markWelcomeSeen(); closeBubble() })
    els.welcomeDismiss.addEventListener('click', () => { markWelcomeSeen(); closeBubble() })
    els.welcomeTry.addEventListener('click', () => { markWelcomeSeen(); openBubble('composer') })

    els.targetSelect.addEventListener('change', () => {
      config.target = els.targetSelect.value === 'current' ? 'current' : 'buffy'
      applyTargetCopy()
      window.buffy.setConfig({ target: config.target }).catch(() => {})
      try { els.messageInput.focus() } catch {}
    })

    // Composer input.
    els.messageInput.addEventListener('input', () => {
      clearTimeout(autoCloseTimer)
      if (statusKind === 'error') clearStatus()
      resizeInput()
      updateSendEnabled()
    })

    els.messageInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault()
        if (!els.sendBtn.disabled) submitMessage(els.messageInput.value)
      }
    })

    els.attachBtn.addEventListener('click', openImagePicker)
    els.imageInput.addEventListener('change', async () => {
      const files = els.imageInput.files
      pickingImages = false
      await handleImageFiles(files)
      try { els.imageInput.value = '' } catch {}
    })
    els.imageInput.addEventListener('cancel', () => {
      pickingImages = false
      try { window.buffy.focusWindow() } catch {}
    })
    window.addEventListener('focus', () => { pickingImages = false })
    els.attachmentList.addEventListener('click', (e) => {
      const target = e.target instanceof Element ? e.target : null
      const btn = target ? target.closest('[data-remove-attachment]') : null
      if (!btn) return
      e.preventDefault()
      e.stopPropagation()
      removeAttachmentAt(Number(btn.dataset.removeAttachment))
    })

    els.sendBtn.addEventListener('click', () => {
      if (!els.sendBtn.disabled) submitMessage(els.messageInput.value)
    })

    // Quick actions + custom shortcuts.
    els.chips.addEventListener('click', (e) => {
      if (isSending) return
      const target = e.target instanceof Element ? e.target : null
      if (!target) return
      const addBtn = target.closest('[data-add-action]')
      if (addBtn) {
        openAddForm()
        return
      }
      const removeBtn = target.closest('[data-remove-id]')
      if (removeBtn) {
        e.stopPropagation()
        removeCustomAction(removeBtn.dataset.removeId)
        return
      }
      const chip = target.closest('[data-action-id]')
      if (chip) {
        const action = allActions().find((item) => item.id === chip.dataset.actionId)
        if (action) submitMessage(action.prompt, { fromChip: true })
      }
    })

    els.addCancel.addEventListener('click', () => closeAddForm())
    els.addSave.addEventListener('click', saveCustomAction)
    els.addLabel.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault()
        els.addPrompt.focus()
      }
    })
    els.addPrompt.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault()
        saveCustomAction()
      }
    })
    els.addLabel.addEventListener('input', () => { els.addError.textContent = '' })
    els.addPrompt.addEventListener('input', () => { els.addError.textContent = '' })

    // Status "Open FreeBuff".
    els.statusOpen.addEventListener('click', async () => {
      try { await window.buffy.openFreeBuff() } catch {}
    })

    // Help link.
    els.emailHelp.addEventListener('click', () => {
      window.buffy.openEmailHelp().catch(() => {})
    })

    // Global keys.
    window.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'q') {
        e.preventDefault()
        try { window.buffy.quitApp() } catch {}
        return
      }
      if (e.key !== 'Escape') return
      if (!els.addForm.hidden) {
        e.preventDefault()
        closeAddForm()
        return
      }
      if (bubbleOpen) {
        e.preventDefault()
        closeBubble()
      }
    })

    // Clicking another app closes the bubble. Never close while a send is in flight:
    // Buffy briefly hands focus to FreeBuff during a send and takes it back afterwards.
    window.addEventListener('blur', () => {
      setTimeout(() => {
        if (!bubbleOpen || isSending || pickingImages || bubbleMode === 'reply' || bubbleMode === 'pet') return
        if (document.hasFocus()) return
        closeBubble()
      }, 80)
    })
  }

  init()
})()
