/* Custom pet builder: lets an AI (or a person) define new pets and reusable
   accessories as simple JSON files. Built on top of FreeBuff's pet engine so
   custom pets keep every normal animation and state. */
(() => {
  'use strict'

  const SLOTS = ['worldBack', 'back', 'headBack', 'hat', 'head', 'torso', 'mid', 'front', 'worldFront']
  const SLOT_HOOKS = {
    worldBack: 'worldBack',
    back: 'back',
    headBack: 'headBack',
    hat: 'hat',
    head: 'face',
    torso: 'torso',
    mid: 'mid',
    front: 'front',
    worldFront: 'worldFront',
  }
  const BASE_IDS = ['buffy', 'doc', 'chef', 'old-buff', 'rocker']
  const STATES = ['idle', 'greeting', 'thinking', 'working', 'running', 'waiting', 'needs-you', 'question', 'done', 'celebrate', 'stuck', 'asleep', 'poked', 'dragged']
  const HIDE_PARTS = ['band', 'hat', 'headBack', 'face', 'torso', 'mid', 'front', 'back', 'worldBack', 'worldFront', 'speech', 'blush']
  const WEAR_KEYS = ['sleeve', 'band', 'blushColor']
  const STANDARD_PALETTE_KEYS = ['body', 'shade', 'outfit', 'gear', 'ink', 'white', 'pupil', 'blush', 'blushColor', 'flame', 'shadow', 'dust']
  const COLOR_KEYS_RE = /^[a-zA-Z_][a-zA-Z0-9_]*$/
  const ID_RE = /^[a-z0-9][a-z0-9_-]{0,39}$/
  const HEX_RE = /^#[0-9a-f]{6}$/i
  const SAFE_COLOR_RE = /^(#[0-9a-f]{3,8}|(?:rgb|rgba|hsl|hsla)\([0-9.,%\s/]+\)|[a-z]+)$/i
  const VIEWBOX_RE = /^-?\d+(?:\.\d+)?(?:\s+-?\d+(?:\.\d+)?){3}$/
  const EXPR_FUNCTIONS = Object.freeze({ sin: Math.sin, cos: Math.cos })

  const ALLOWED_TAGS = new Set(['g', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'text', 'tspan'])
  const ALLOWED_ATTRS = new Set([
    'd', 'x', 'y', 'width', 'height', 'rx', 'ry', 'cx', 'cy', 'r', 'transform',
    'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit',
    'stroke-dasharray', 'stroke-dashoffset', 'opacity', 'fill-opacity', 'stroke-opacity',
    'fill-rule', 'clip-rule', 'points', 'x1', 'y1', 'x2', 'y2', 'dx', 'dy',
    'text-anchor', 'font-size', 'font-weight', 'font-family', 'letter-spacing', 'dominant-baseline',
  ])

  // Accessory pieces that come with Buffy. They can be mixed into any custom pet.
  const BUILTIN_ACCESSORIES = Object.freeze({
    'old-buff-hat': {
      id: 'old-buff-hat',
      name: 'Old Buff hat',
      slot: 'hat',
      colors: { hat: '#7d6e5e', hatBand: '#5c5145' },
      svg: '<g>' +
        '<path d="M{{hx-50}},{{headTop+5}} C{{hx-55}},{{headTop-11}} {{hx-30}},{{headTop-19}} {{hx}},{{headTop-19}} C{{hx+30}},{{headTop-19}} {{hx+55}},{{headTop-11}} {{hx+50}},{{headTop+5}} Z" fill="{{hat}}"/>' +
        '<path d="M{{hx-46}},{{headTop}} Q{{hx}},{{headTop-6}} {{hx+46}},{{headTop}} Q{{hx+53}},{{headTop+6}} {{hx+36}},{{headTop+7}} Q{{hx}},{{headTop+10}} {{hx-36}},{{headTop+7}} Q{{hx-53}},{{headTop+6}} {{hx-46}},{{headTop}} Z" fill="{{hatBand}}"/>' +
        '<circle cx="{{hx}}" cy="{{headTop-17}}" r="4.5" fill="{{hatBand}}"/>' +
        '</g>',
    },
    'rocker-jacket': {
      id: 'rocker-jacket',
      name: 'Rocky jacket',
      slot: 'torso',
      colors: { jacket: '#2b2c33', jacketHi: '#5f6370', shirt: '#ece8e2', zip: '#c9ccd4' },
      wear: { sleeve: 'jacket' },
      svg: '<g>' +
        '<rect x="{{tx-tw/2}}" y="{{torsoTop}}" width="{{tw}}" height="{{th}}" rx="{{tw/4}}" fill="{{jacket}}"/>' +
        '<path d="M{{tx-13}},{{torsoTop+1}} L{{tx+13}},{{torsoTop+1}} L{{tx+8}},{{torsoTop+th*0.52}} L{{tx}},{{torsoTop+th*0.7}} L{{tx-8}},{{torsoTop+th*0.52}} Z" fill="{{shirt}}"/>' +
        '<path d="M{{tx-13}},{{torsoTop+1}} L{{tx-25}},{{torsoTop+4}} L{{tx-14}},{{torsoTop+18}} L{{tx-4}},{{torsoTop+th*0.72}} Z" fill="{{jacketHi}}" stroke="{{jacket}}" stroke-width="1.4" stroke-linejoin="round"/>' +
        '<path d="M{{tx+13}},{{torsoTop+1}} L{{tx+25}},{{torsoTop+4}} L{{tx+14}},{{torsoTop+18}} L{{tx+4}},{{torsoTop+th*0.72}} Z" fill="{{jacketHi}}" stroke="{{jacket}}" stroke-width="1.4" stroke-linejoin="round"/>' +
        '<path d="M{{tx}},{{torsoTop+th*0.3}} L{{tx}},{{torsoTop+th-4}}" fill="none" stroke="{{zip}}" stroke-width="{{th*0.045}}" stroke-linecap="round"/>' +
        '<path d="M{{tx-tw*0.34}},{{torsoTop+th*0.76}} H{{tx-tw*0.12}} M{{tx+tw*0.12}},{{torsoTop+th*0.76}} H{{tx+tw*0.34}}" fill="none" stroke="{{zip}}" stroke-width="{{th*0.04}}" stroke-linecap="round"/>' +
        '</g>',
    },
    'chef-hat': {
      id: 'chef-hat',
      name: 'Cheffy hat',
      slot: 'hat',
      colors: { hat: '#ffffff', trim: '#d6d0c6' },
      svg: '<g>' +
        '<rect x="{{hx-45}}" y="{{headTop-26}}" width="90" height="44" rx="8" fill="{{hat}}"/>' +
        '<circle cx="{{hx-27}}" cy="{{headTop-26}}" r="23" fill="{{hat}}"/>' +
        '<circle cx="{{hx+27}}" cy="{{headTop-26}}" r="23" fill="{{hat}}"/>' +
        '<circle cx="{{hx}}" cy="{{headTop-42}}" r="30" fill="{{hat}}"/>' +
        '<path d="M{{hx-21}},{{headTop-6}} V{{headTop+10}} M{{hx}},{{headTop-6}} V{{headTop+9}} M{{hx+21}},{{headTop-6}} V{{headTop+10}}" fill="none" stroke="{{trim}}" stroke-width="3" stroke-linecap="round"/>' +
        '</g>',
    },
  })

  function normalizeHex(value) {
    if (typeof value !== 'string') return null
    const s = value.trim()
    if (/^#[0-9a-f]{3}$/i.test(s)) {
      return ('#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3]).toLowerCase()
    }
    return HEX_RE.test(s) ? s.toLowerCase() : null
  }

  function sanitizeColorValue(value) {
    if (typeof value !== 'string') return null
    const s = value.trim()
    return SAFE_COLOR_RE.test(s) ? s : null
  }

  function sanitizeColorMap(raw, hexOnly) {
    const out = {}
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out
    for (const [key, value] of Object.entries(raw)) {
      if (!COLOR_KEYS_RE.test(key)) continue
      if (key === 'flame' && !hexOnly && Array.isArray(value)) {
        const flame = value.slice(0, 3).map(sanitizeColorValue).filter(Boolean)
        if (flame.length === 3) out.flame = flame
        continue
      }
      const clean = hexOnly ? normalizeHex(value) : sanitizeColorValue(value)
      if (clean) out[key] = key === 'flame' && hexOnly ? clean : clean
    }
    return out
  }

  function sanitizePalette(raw) {
    const colors = {}
    const extra = {}
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { colors, extra }
    for (const [key, value] of Object.entries(raw)) {
      if (!COLOR_KEYS_RE.test(key)) continue
      if (key === 'flame' && Array.isArray(value)) {
        const flame = value.slice(0, 3).map(normalizeHex).filter(Boolean)
        if (flame.length === 3) colors.flame = flame
        continue
      }
      const clean = normalizeHex(value)
      if (!clean) continue
      if (STANDARD_PALETTE_KEYS.includes(key)) colors[key] = clean
      else {
        colors[key] = clean
        extra[key] = clean
      }
    }
    return { colors, extra }
  }

  function sanitizeStates(raw) {
    if (!Array.isArray(raw)) return null
    const out = raw.filter((s) => typeof s === 'string' && STATES.includes(s))
    return out.length ? out : null
  }

  // ---------------------------------------------------------------- SVG + token compiler

  function validateSvg(svg) {
    if (typeof svg !== 'string') return ''
    const text = svg.trim()
    if (!text || text.length > 30000) return ''
    if (/<\s*(?:script|foreignObject|iframe|object|embed|image|use|style|link|meta|audio|video|animate|set|defs|linearGradient|radialGradient|clipPath|mask|pattern|filter)\b/i.test(text)) return ''
    if (/\son[a-z]+\s*=/i.test(text)) return ''
    if (/(?:href|xlink:href|src)\s*=/i.test(text)) return ''
    if (/javascript:|data:/i.test(text)) return ''
    if (typeof DOMParser !== 'function') return text
    const sample = text.replace(/\{\{[\s\S]*?\}\}/g, '0')
    const doc = new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg">' + sample + '</svg>', 'image/svg+xml')
    if (!doc || !doc.documentElement || doc.querySelector('parsererror')) return ''
    const walk = (parent) => {
      for (const node of Array.from(parent.children || [])) {
        const tag = node.tagName.toLowerCase()
        if (!ALLOWED_TAGS.has(tag)) return false
        for (const attr of Array.from(node.attributes || [])) {
          const name = attr.name.toLowerCase()
          if (name === 'xmlns') continue
          if (!ALLOWED_ATTRS.has(name)) return false
        }
        if (!walk(node)) return false
      }
      return true
    }
    if (!walk(doc.documentElement)) return ''
    return text
  }

  function parseExpression(src) {
    let pos = 0
    const skip = () => { while (pos < src.length && /\s/.test(src[pos])) pos++ }
    const parseAdd = () => {
      let left = parseMul()
      for (;;) {
        skip()
        const ch = src[pos]
        if (ch !== '+' && ch !== '-') break
        pos++
        left = { t: 'bin', op: ch, a: left, b: parseMul() }
      }
      return left
    }
    const parseMul = () => {
      let left = parseUnary()
      for (;;) {
        skip()
        const ch = src[pos]
        if (ch !== '*' && ch !== '/' && ch !== '%') break
        pos++
        left = { t: 'bin', op: ch, a: left, b: parseUnary() }
      }
      return left
    }
    const parseUnary = () => {
      skip()
      const ch = src[pos]
      if (ch === '+' || ch === '-') {
        pos++
        return { t: 'un', op: ch, a: parseUnary() }
      }
      return parsePrimary()
    }
    const parsePrimary = () => {
      skip()
      if (src[pos] === '(') {
        pos++
        const node = parseAdd()
        skip()
        if (src[pos] !== ')') throw new Error('Unclosed token bracket')
        pos++
        return node
      }
      const num = /^(?:\d+(?:\.\d+)?|\.\d+)/.exec(src.slice(pos))
      if (num) {
        pos += num[0].length
        return { t: 'num', v: Number(num[0]) }
      }
      const id = /^[a-zA-Z_][a-zA-Z0-9_]*(?:\.[a-zA-Z_][a-zA-Z0-9_]*)*/.exec(src.slice(pos))
      if (id) {
        pos += id[0].length
        skip()
        if (src[pos] === '(') {
          pos++
          const args = []
          skip()
          if (src[pos] !== ')') {
            for (;;) {
              args.push(parseAdd())
              skip()
              if (src[pos] !== ',') break
              pos++
            }
          }
          if (src[pos] !== ')') throw new Error('Unclosed function call')
          pos++
          return { t: 'call', name: id[0], args }
        }
        return { t: 'id', path: id[0].split('.') }
      }
      throw new Error('Invalid token')
    }
    const node = parseAdd()
    skip()
    if (pos !== src.length) throw new Error('Invalid token')
    return node
  }

  function compileTemplate(svg) {
    const parts = []
    const re = /\{\{([\s\S]*?)\}\}/g
    let last = 0
    let match
    while ((match = re.exec(svg))) {
      if (match.index > last) parts.push({ text: svg.slice(last, match.index) })
      const src = match[1].trim()
      if (!src) throw new Error('Empty token')
      parts.push({ expr: parseExpression(src) })
      last = match.index + match[0].length
    }
    if (last < svg.length) parts.push({ text: svg.slice(last) })
    return parts
  }

  function resolvePath(vars, path) {
    let cur = vars
    for (const seg of path) {
      if (seg === '__proto__' || seg === 'prototype' || seg === 'constructor') throw new Error('Invalid token')
      if (cur == null || (typeof cur !== 'object' && typeof cur !== 'function') || !(seg in cur)) throw new Error('Unknown token: ' + seg)
      cur = cur[seg]
    }
    return cur
  }

  function evalNode(node, vars) {
    if (node.t === 'num') return node.v
    if (node.t === 'id') return resolvePath(vars, node.path)
    if (node.t === 'call') {
      const fn = Object.prototype.hasOwnProperty.call(EXPR_FUNCTIONS, node.name) ? EXPR_FUNCTIONS[node.name] : null
      if (!fn) throw new Error('Unknown function: ' + node.name)
      if (node.args.length !== fn.length) throw new Error('Wrong number of arguments')
      const value = fn(...node.args.map((arg) => evalNode(arg, vars)))
      if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error('Number expected')
      return value
    }
    if (node.t === 'un') {
      const value = evalNode(node.a, vars)
      if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error('Number expected')
      return node.op === '-' ? -value : value
    }
    if (node.t === 'bin') {
      const a = evalNode(node.a, vars)
      const b = evalNode(node.b, vars)
      if (typeof a !== 'number' || typeof b !== 'number' || !Number.isFinite(a) || !Number.isFinite(b)) throw new Error('Number expected')
      if (node.op === '+') return a + b
      if (node.op === '-') return a - b
      if (node.op === '*') return a * b
      if (node.op === '/') return b === 0 ? 0 : a / b
      if (node.op === '%') return b === 0 ? 0 : a % b
    }
    throw new Error('Invalid token')
  }

  function formatNumber(value) {
    const rounded = Math.round(value * 100) / 100
    return String(Object.is(rounded, -0) ? 0 : rounded)
  }

  function renderTemplate(parts, vars) {
    let out = ''
    for (const part of parts) {
      if (part.text !== undefined) { out += part.text; continue }
      const value = evalNode(part.expr, vars)
      if (typeof value === 'number') {
        if (!Number.isFinite(value)) throw new Error('Bad number')
        out += formatNumber(value)
      } else if (typeof value === 'string') {
        if (!SAFE_COLOR_RE.test(value)) throw new Error('Bad color')
        out += value
      } else {
        throw new Error('Bad token value')
      }
    }
    return out
  }

  // ---------------------------------------------------------------- library loading

  function normalizeAccessory(raw, source, errors) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
    const id = String(raw.id || '').trim().toLowerCase()
    if (!ID_RE.test(id)) {
      if (errors) errors.push(`${source || 'accessory'}: id must use lowercase letters, numbers, - or _`)
      return null
    }
    const slot = SLOTS.includes(raw.slot) ? raw.slot : ''
    if (!slot) {
      if (errors) errors.push(`${source || id}: slot must be one of ${SLOTS.join(', ')}`)
      return null
    }
    const svg = validateSvg(raw.svg)
    if (!svg) {
      if (errors) errors.push(`${source || id}: svg is missing or uses unsupported tags`)
      return null
    }
    let compiled
    try { compiled = compileTemplate(svg) } catch (error) {
      if (errors) errors.push(`${source || id}: ${error.message}`)
      return null
    }
    const wear = {}
    if (raw.wear && typeof raw.wear === 'object' && !Array.isArray(raw.wear)) {
      for (const key of WEAR_KEYS) {
        if (typeof raw.wear[key] === 'string' && raw.wear[key].trim()) wear[key] = raw.wear[key].trim()
      }
    }
    const num = (value, fallback) => Number.isFinite(Number(value)) ? Number(value) : fallback
    return {
      id,
      name: typeof raw.name === 'string' ? raw.name.trim().slice(0, 40) : id,
      slot,
      svg,
      compiled,
      colors: sanitizeColorMap(raw.colors, false),
      states: sanitizeStates(raw.states),
      except: sanitizeStates(raw.except),
      wear,
      x: num(raw.x, 0),
      y: num(raw.y, 0),
      scale: num(raw.scale, 1),
      rotate: num(raw.rotate, 0),
    }
  }

  function normalizePet(raw, accessories, source, errors) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
    const id = String(raw.id || '').trim().toLowerCase()
    if (!ID_RE.test(id)) {
      if (errors) errors.push(`${source || 'pet'}: id must use lowercase letters, numbers, - or _`)
      return null
    }
    const base = BASE_IDS.includes(String(raw.base || '').toLowerCase()) ? String(raw.base).toLowerCase() : 'buffy'
    const name = typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 24) : id
    const palette = sanitizePalette(raw.palette)
    const hide = Array.isArray(raw.hide) ? raw.hide.filter((h) => typeof h === 'string' && HIDE_PARTS.includes(h)) : []
    const layers = []

    const addLayer = (item, label) => {
      let rawLayer = item
      if (typeof item === 'string') {
        const key = item.trim().toLowerCase()
        const found = accessories.get(key)
        if (!found) { errors.push(`${source || id}: unknown accessory "${item}"`); return }
        rawLayer = { ...found, use: undefined }
      } else if (item && typeof item === 'object' && !Array.isArray(item)) {
        if (item.use) {
          const key = String(item.use).trim().toLowerCase()
          const found = accessories.get(key)
          if (!found) { errors.push(`${source || id}: unknown accessory "${item.use}"`); return }
          rawLayer = {
            ...found,
            ...item,
            id: found.id,
            slot: item.slot || found.slot,
            svg: found.svg,
            colors: { ...(found.colors || {}), ...(item.colors || {}) },
            wear: { ...(found.wear || {}), ...(item.wear || {}) },
            states: item.states !== undefined ? item.states : found.states,
            except: item.except !== undefined ? item.except : found.except,
          }
        }
      }
      if (rawLayer && typeof rawLayer === 'object' && !Array.isArray(rawLayer) && !rawLayer.id) {
        rawLayer = { ...rawLayer, id: 'layer-' + (layers.length + 1) }
      }
      const layer = normalizeAccessory(rawLayer, label || (source || id), errors)
      if (layer) layers.push(layer)
    }

    if (Array.isArray(raw.accessories)) raw.accessories.forEach((item, index) => addLayer(item, `${source || id} accessory ${index + 1}`))
    if (Array.isArray(raw.layers)) raw.layers.forEach((item, index) => addLayer(item, `${source || id} layer ${index + 1}`))

    let preview = null
    if (typeof raw.preview === 'string' && VIEWBOX_RE.test(raw.preview.trim())) preview = raw.preview.trim()
    else if (Array.isArray(raw.preview) && raw.preview.length === 4 && raw.preview.every((v) => Number.isFinite(Number(v)))) preview = raw.preview.map(Number).join(' ')
    const idleTop = Number.isFinite(Number(raw.idleTop)) ? Math.max(-100, Math.min(100, Number(raw.idleTop))) : null

    return {
      id,
      fullId: 'custom:' + id,
      name,
      description: typeof raw.description === 'string' ? raw.description.trim().slice(0, 140) : '',
      base,
      palette: palette.colors,
      paletteExtra: palette.extra,
      hide,
      layers,
      preview,
      idleTop,
      source: source || '',
    }
  }

  function normalizeLibrary(payload) {
    const errors = []
    const accessories = new Map()
    for (const def of Object.values(BUILTIN_ACCESSORIES)) {
      const clean = normalizeAccessory(def, 'built-in', [])
      if (clean) accessories.set(clean.id, clean)
    }
    const data = payload && typeof payload === 'object' ? payload : {}
    if (Array.isArray(data.errors)) {
      for (const message of data.errors) if (typeof message === 'string') errors.push(message)
    }
    if (Array.isArray(data.accessories)) {
      for (const raw of data.accessories) {
        const clean = normalizeAccessory(raw, raw && raw._file ? raw._file : 'accessory', errors)
        if (clean) accessories.set(clean.id, clean)
      }
    }
    const pets = new Map()
    if (Array.isArray(data.pets)) {
      for (const raw of data.pets) {
        const clean = normalizePet(raw, accessories, raw && raw._file ? raw._file : 'pet', errors)
        if (clean) pets.set(clean.fullId, clean)
      }
    }
    return { pets: Array.from(pets.values()), accessories, errors }
  }

  // ---------------------------------------------------------------- character builder

  function buildCharacter(engine, baseCharacter, def, colorSet, useDetailsColor, accessories) {
    if (!engine || !baseCharacter || !def) throw new Error('Missing pet data')
    const libAccessories = accessories instanceof Map ? accessories : new Map()
    // Defs from normalizeLibrary already have layers compiled. If buildCharacter is called
    // with a raw pet file, normalize it here.
    let pet = def
    if (!Array.isArray(def.layers) || !def.layers.every((layer) => layer && Array.isArray(layer.compiled))) {
      const localErrors = []
      pet = normalizePet(def, libAccessories, def.id || 'pet', localErrors)
      if (!pet) throw new Error(localErrors[0] || 'Invalid pet')
    }

    let character = engine.themedCharacter(baseCharacter, colorSet)
    if (!character) throw new Error('Pet engine could not theme the base character')
    const base = { ...(character.base || {}) }
    const states = {}
    for (const [name, state] of Object.entries(character.states || {})) {
      states[name] = state ? { ...state } : state
    }
    const colors = { ...(character.colors || {}) }

    // Pet palette gives the character its own look. When the user picks custom pet
    // colors, standard colors follow the picker, while special pet colors stay.
    if (pet.palette && typeof pet.palette === 'object') {
      for (const [key, value] of Object.entries(pet.palette)) {
        if (useDetailsColor && STANDARD_PALETTE_KEYS.includes(key)) continue
        colors[key] = Array.isArray(value) ? value.slice() : value
        if (key === 'sleeve') base.sleeve = value
      }
    }
    if (useDetailsColor) {
      colors.outfit = colorSet.text
      colors.gear = colorSet.text
    }
    if (character.colors && character.colors.sleeve && !base.sleeve) base.sleeve = character.colors.sleeve
    if (colors.sleeve) base.sleeve = colors.sleeve

    const hide = new Set(Array.isArray(pet.hide) ? pet.hide : [])
    const hookParts = ['hat', 'headBack', 'face', 'torso', 'mid', 'front', 'back', 'worldBack', 'worldFront', 'speech']
    for (const part of hide) {
      if (hookParts.includes(part)) {
        delete base[part]
        for (const state of Object.values(states)) if (state && Object.prototype.hasOwnProperty.call(state, part)) delete state[part]
      } else if (part === 'band') {
        base.band = false
        for (const state of Object.values(states)) if (state) state.band = false
      } else if (part === 'blush') {
        base.blush = false
        for (const state of Object.values(states)) if (state) state.blush = false
      }
    }

    const layers = Array.isArray(pet.layers) ? pet.layers : []
    const paletteVars = {}
    for (const [key, value] of Object.entries(colors)) {
      if (COLOR_KEYS_RE.test(key) && typeof value === 'string' && SAFE_COLOR_RE.test(value)) paletteVars[key] = value
    }

    // Accessories can dress the base rig (for example Rocky's jacket colors the sleeves).
    for (const layer of layers) {
      if (!layer.wear || typeof layer.wear !== 'object') continue
      const vars = { ...paletteVars, ...(layer.colors || {}) }
      for (const [key, val] of Object.entries(layer.wear)) {
        if (!WEAR_KEYS.includes(key)) continue
        let resolved = typeof vars[val] === 'string' && SAFE_COLOR_RE.test(vars[val]) ? vars[val] : val
        if (!SAFE_COLOR_RE.test(resolved)) continue
        if (key === 'sleeve') {
          base.sleeve = resolved
          for (const state of Object.values(states)) if (state) state.sleeve = resolved
        } else if (key === 'band') {
          base.band = resolved
          for (const state of Object.values(states)) if (state) state.band = resolved
        } else if (key === 'blushColor') {
          base.blushColor = resolved
          for (const state of Object.values(states)) if (state) state.blushColor = resolved
        }
      }
    }

    const stateNames = Object.keys(states).length ? Object.keys(states) : ['idle']
    for (const stateName of stateNames) {
      const state = states[stateName]
      if (!state) continue
      for (const slot of SLOTS) {
        const slotLayers = layers.filter((layer) => {
          if (!layer || layer.slot !== slot) return false
          if (layer.states && !layer.states.includes(stateName)) return false
          if (layer.except && layer.except.includes(stateName)) return false
          return true
        })
        if (!slotLayers.length) continue
        const hook = SLOT_HOOKS[slot]
        const stateHasHook = Object.prototype.hasOwnProperty.call(state, hook)
        const baseHasHook = Object.prototype.hasOwnProperty.call(base, hook)
        const original = stateHasHook ? state[hook] : (baseHasHook ? base[hook] : null)
        state[hook] = (ctx) => {
          let out = ''
          if (typeof original === 'function') {
            try { out += original(ctx) || '' } catch {}
          }
          for (const layer of slotLayers) {
            try {
              const vars = {
                ...ctx,
                ...paletteVars,
                ...(layer.colors || {}),
                halfTw: ctx.tw / 2,
                handLx: ctx.handL.x,
                handLy: ctx.handL.y,
                handRx: ctx.handR.x,
                handRy: ctx.handR.y,
                shoulderLx: ctx.shoulderL.x,
                shoulderLy: ctx.shoulderL.y,
                shoulderRx: ctx.shoulderR.x,
                shoulderRy: ctx.shoulderR.y,
              }
              let svg = renderTemplate(layer.compiled, vars)
              if (layer.x || layer.y || layer.rotate || layer.scale !== 1) {
                const transform = []
                if (layer.x || layer.y) transform.push(`translate(${formatNumber(layer.x)} ${formatNumber(layer.y)})`)
                if (layer.rotate) transform.push(`rotate(${formatNumber(layer.rotate)})`)
                if (layer.scale !== 1) transform.push(`scale(${formatNumber(layer.scale)})`)
                svg = `<g transform="${transform.join(' ')}">${svg}</g>`
              }
              out += svg
            } catch {}
          }
          return out
        }
      }
    }

    return { ...character, base, states, colors }
  }

  window.BuffyCustomPets = Object.freeze({
    BUILTIN_ACCESSORIES,
    SLOTS: SLOTS.slice(),
    STATES: STATES.slice(),
    HIDE_PARTS: HIDE_PARTS.slice(),
    normalizeLibrary,
    buildCharacter,
  })
})()
