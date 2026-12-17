#!/usr/bin/env node
'use strict'
/*
 * pet.cjs — Buffy custom pet toolkit.
 *
 * Commands:
 *   list
 *   new <id> [--base rig] [--name Name] [--desc Text] [--out file]
 *   path [--head]
 *   part <pet.json> <layer-id> <part-id> [--name Label] [--no-install] [--repo dir]
 *   check <pet.json> [--accessories dir] [--repo dir] [--strict]
 *   render <pet.json> [--out dir] [--states idle,working] [--modes default,custom]
 *          [--accessories dir] [--repo dir] [--strip states] [--anim states]
 *          [--frames N] [--duration MS] [--no-strip] [--no-anim] [--no-small]
 *
 * The render command uses the real Buffy pet engine (from the project or the
 * installed app) and writes PNG previews, a 14-state sheet, app-size previews,
 * animation filmstrips and animated GIFs. View the images before you ship.
 */

const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const vm = require('node:vm')

const STATES = ['idle', 'greeting', 'thinking', 'working', 'running', 'waiting', 'needs-you', 'question', 'done', 'celebrate', 'stuck', 'asleep', 'poked', 'dragged']
const BASE_IDS = ['buffy', 'doc', 'chef', 'old-buff', 'rocker']
const ID_RE = /^[a-z0-9][a-z0-9_-]{0,39}$/
const DEFAULT_COLORS = { surface: '#f9faf9', accent: '#6da34d', text: '#181a19' }
const CUSTOM_COLORS = { surface: '#fff8e7', accent: '#d99a14', text: '#976f21' }
const VIEWBOX = '-50 -90 300 300'
const ZOOM_VIEWBOX = '30 -18 140 198'
const SMALL_VIEWBOX = '5 -35 190 220'
const STRIP_VIEWBOX = '15 -30 170 215'
const BG = '#1b1526'
const LIB_DIR = path.join(__dirname, '..', 'library')

// What each base rig draws in the "working" state (the app shows "Coding..." then).
// A custom pet that wants its own coding animation must hide these parts or cover them.
const WORKING_RIGS = {
  'old-buff': {
    draws: 'a newspaper in "mid" and a leaning prop in "back"',
    hide: ['mid', 'back'],
    note: 'Best base for a custom working prop: the hands rest at chest height and hiding "mid" + "back" removes the newspaper cleanly.',
  },
  doc: {
    draws: 'a clipboard in "mid", a pen hand in "front" and sweat lines in "worldFront"',
    hide: ['mid'],
    note: 'The laptop covers the pen hand. Hide "front" too if the pen peeks out (it removes rig front props in other states).',
  },
  chef: {
    draws: 'a knife hand in "front" and a cutting board with veggies in "worldFront"',
    hide: ['front', 'worldFront'],
    note: 'Hiding "front" and "worldFront" removes rig props/effects in other states too; add your own layers if you need them.',
  },
  rocker: {
    draws: 'a guitar in "mid" and sound lines in "worldFront"; the pose is headbanging with closed eyes',
    hide: ['mid', 'worldFront'],
    note: 'The headbanging pose looks odd with a laptop. Prefer old-buff for coding pets.',
  },
  buffy: {
    draws: 'a deadlift barbell (rod in "mid", plates in "front", effort lines in "worldFront"); the hands lift 32px and the eyes are strained',
    hide: ['mid', 'front', 'worldFront'],
    note: 'The workout face and lifting hands look odd with a laptop. Prefer old-buff for coding pets.',
  },
}

// ---------------------------------------------------------------- small helpers

function petsDir () {
  if (process.env.BUFFY_PETS_DIR) return process.env.BUFFY_PETS_DIR
  if (process.platform === 'win32') {
    return path.join(process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'), 'Buffy', 'pets')
  }
  if (process.platform === 'darwin') {
    return path.join(os.homedir(), 'Library', 'Application Support', 'Buffy', 'pets')
  }
  return path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'Buffy', 'pets')
}

const PETS_DIR = petsDir()
const ACC_DIR = path.join(PETS_DIR, 'accessories')

function parseArgs (argv, booleans) {
  const out = { _: [] }
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg.startsWith('--')) {
      const name = arg.slice(2)
      if (booleans.includes(name)) out[name] = true
      else out[name] = argv[++i] || ''
    } else {
      out._.push(arg)
    }
  }
  return out
}

function readJson (file) {
  let text = fs.readFileSync(file, 'utf8')
  if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1)
  return JSON.parse(text)
}

function stripSvg (svg) {
  let out = String(svg || '')
  if (out.startsWith('<svg')) {
    const end = out.indexOf('>')
    if (end >= 0) out = out.slice(end + 1)
  }
  const close = out.lastIndexOf('</svg>')
  if (close >= 0) out = out.slice(0, close)
  return out
}

function svgDoc (content, viewBox, width, height, bg = BG) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${width}" height="${height}"><rect x="-500" y="-500" width="1400" height="1400" fill="${bg}"/>${content}</svg>`
}

function parseStateList (value, fallback) {
  if (value === undefined) return fallback
  if (value === true || value === '' || value === 'all') return STATES.slice()
  if (value === 'none') return []
  const list = String(value).split(',').map((s) => s.trim()).filter((s) => STATES.includes(s))
  return list.length ? list : fallback
}

// ---------------------------------------------------------------- engine loading

function readAsarFile (asarPath, innerPath) {
  const fd = fs.openSync(asarPath, 'r')
  try {
    const header = Buffer.alloc(16)
    fs.readSync(fd, header, 0, 16, 0)
    const headerSize = header.readUInt32LE(4)
    const jsonSize = header.readUInt32LE(12)
    const json = Buffer.alloc(jsonSize)
    fs.readSync(fd, json, 0, jsonSize, 16)
    let node = JSON.parse(json.toString('utf8'))
    for (const part of innerPath.split('/')) node = node && node.files ? node.files[part] : null
    if (!node || typeof node.offset !== 'string') return null
    const size = Number(node.size) || 0
    const data = Buffer.alloc(size)
    fs.readSync(fd, data, 0, size, 8 + headerSize + Number(node.offset))
    return data.toString('utf8')
  } finally {
    fs.closeSync(fd)
  }
}

function installedAsarPaths () {
  const paths = []
  if (process.env.BUFFY_ASAR) paths.push(process.env.BUFFY_ASAR)
  if (process.platform === 'win32') {
    if (process.env.LOCALAPPDATA) paths.push(path.join(process.env.LOCALAPPDATA, 'Programs', 'Buffy', 'resources', 'app.asar'))
    if (process.env.PROGRAMFILES) paths.push(path.join(process.env.PROGRAMFILES, 'Buffy', 'resources', 'app.asar'))
  } else if (process.platform === 'darwin') {
    paths.push('/Applications/Buffy.app/Contents/Resources/app.asar')
  } else {
    paths.push('/opt/Buffy/resources/app.asar', '/usr/lib/buffy/resources/app.asar')
  }
  return paths
}

function loadEngine (repo) {
  const sources = []
  if (repo) {
    sources.push({
      label: 'project',
      engine: () => fs.readFileSync(path.join(repo, 'src', 'renderer', 'buffy-engine.js'), 'utf8'),
      custom: () => fs.readFileSync(path.join(repo, 'src', 'renderer', 'custom-pets.js'), 'utf8'),
    })
  }
  for (const asar of installedAsarPaths()) {
    if (!fs.existsSync(asar)) continue
    sources.push({
      label: 'installed Buffy app',
      engine: () => readAsarFile(asar, 'src/renderer/buffy-engine.js'),
      custom: () => readAsarFile(asar, 'src/renderer/custom-pets.js'),
    })
  }
  for (const source of sources) {
    let engineCode = null
    let customCode = null
    try {
      engineCode = source.engine()
      customCode = source.custom()
    } catch {}
    if (!engineCode || !customCode) continue
    const sandbox = {
      console,
      setTimeout,
      clearTimeout,
      setInterval,
      clearInterval,
      Math,
      Date,
      JSON,
      requestAnimationFrame: (cb) => setTimeout(() => cb(Date.now()), 16),
      cancelAnimationFrame: (id) => clearTimeout(id),
      performance: { now: () => Date.now() },
      navigator: { userAgent: 'node', platform: 'Win32' },
      document: {
        readyState: 'complete',
        addEventListener () {},
        removeEventListener () {},
        querySelector: () => null,
        querySelectorAll: () => [],
        getElementById: () => null,
        createElement: () => ({ style: {}, setAttribute () {}, addEventListener () {}, appendChild () {}, classList: { add () {}, remove () {}, toggle () {}, contains: () => false } }),
        createElementNS: () => ({ style: {}, setAttribute () {}, addEventListener () {}, appendChild () {} }),
        body: { appendChild () {}, addEventListener () {}, classList: { add () {}, remove () {}, toggle () {} } },
        documentElement: { style: {}, classList: { add () {}, remove () {}, toggle () {} } },
        head: { appendChild () {} },
      },
      location: { href: 'file:///', pathname: '/' },
    }
    sandbox.window = sandbox
    sandbox.self = sandbox
    sandbox.globalThis = sandbox
    sandbox.addEventListener = () => {}
    sandbox.removeEventListener = () => {}
    const context = vm.createContext(sandbox)
    try {
      vm.runInContext(engineCode, context, { filename: source.label + ':buffy-engine.js' })
      vm.runInContext(customCode, context, { filename: source.label + ':custom-pets.js' })
    } catch (error) {
      continue
    }
    if (!sandbox.__BuffyEngine || !sandbox.BuffyCustomPets) continue
    return { E: sandbox.__BuffyEngine, CP: sandbox.BuffyCustomPets, label: source.label }
  }
  throw new Error('Could not find buffy-engine.js and custom-pets.js. Looked in --repo / BUFFY_REPO and in the installed Buffy app (resources/app.asar). Pass --repo <Buffy project folder> or set BUFFY_ASAR to the app.asar path.')
}

function loadSharp (repo) {
  const candidates = ['sharp', path.join(process.cwd(), 'node_modules', 'sharp'), path.join(__dirname, '..', '..', '..', 'node_modules', 'sharp')]
  if (repo) candidates.push(path.join(repo, 'node_modules', 'sharp'))
  for (const candidate of candidates) {
    try {
      const mod = require(candidate)
      if (mod && typeof mod === 'function') return mod
    } catch {}
  }
  return null
}

function loadAccessoryDir (dir) {
  const out = []
  if (!dir || !fs.existsSync(dir)) return out
  for (const name of fs.readdirSync(dir).sort()) {
    if (!name.toLowerCase().endsWith('.json')) continue
    try {
      const raw = readJson(path.join(dir, name))
      if (raw && !Array.isArray(raw) && (typeof raw.base === 'string' || Array.isArray(raw.pets))) continue
      if (Array.isArray(raw)) {
        for (const item of raw) if (item && typeof item === 'object') out.push({ ...item, _file: name })
      } else if (raw && Array.isArray(raw.accessories)) {
        for (const item of raw.accessories) if (item && typeof item === 'object') out.push({ ...item, _file: name })
      } else if (raw && typeof raw === 'object') {
        out.push({ ...raw, _file: name })
      }
    } catch (error) {
      console.error('accessory file skipped: ' + name + ': ' + error.message)
    }
  }
  return out
}

function loadPetFile (file, args) {
  const resolved = path.resolve(file)
  const raw = readJson(resolved)
  const pet = Array.isArray(raw) ? raw[0] : Array.isArray(raw.pets) ? raw.pets[0] : raw
  if (!pet || typeof pet !== 'object') throw new Error('No pet object found in ' + resolved)
  const engine = loadEngine(args.repo || process.env.BUFFY_REPO || '')
  const dirs = args.accessories ? [path.resolve(args.accessories)] : [LIB_DIR, ACC_DIR, path.join(path.dirname(resolved), 'accessories')]
  let accessories = []
  for (const dir of dirs) accessories = accessories.concat(loadAccessoryDir(dir))
  const lib = engine.CP.normalizeLibrary({ pets: [{ ...pet }], accessories })
  return { resolved, raw, pet, engine, lib }
}

// ---------------------------------------------------------------- analysis

function activeLayers (pet, state) {
  return pet.layers.filter((layer) => {
    if (layer.states && !layer.states.includes(state)) return false
    if (layer.except && layer.except.includes(state)) return false
    return true
  })
}

function analyzePet (pet) {
  const warnings = []
  const hide = new Set(pet.hide || [])
  const working = activeLayers(pet, 'working')
  const idleIds = new Set(activeLayers(pet, 'idle').map((layer) => layer.id))
  const workingProps = working.filter((layer) => !idleIds.has(layer.id) && ['front', 'mid', 'worldFront', 'back', 'torso'].includes(layer.slot))
  const rig = WORKING_RIGS[pet.base]
  if (!working.length) {
    warnings.push('No custom layer is active in "working". The pet will show the base rig\'s built-in working animation only. Add a working layer (for example the coding-laptop accessory) so it looks like it is coding.')
  } else if (!workingProps.length) {
    warnings.push('No working prop layer is active only in "working" (for example a front, mid or worldFront layer with states:["working"]). The pet may look idle while coding. Add coding-laptop or your own working prop.')
  }
  if (workingProps.some((layer) => layer.id === 'game-controller')) {
    warnings.push('"game-controller" is a gaming prop, not a coding animation. The app shows "Coding…" in working; use coding-laptop or holo-code-screen instead.')
  }
  if (rig) {
    const missing = rig.hide.filter((key) => !hide.has(key))
    if (working.length && missing.length) {
      warnings.push(`Base rig "${pet.base}" draws ${rig.draws} in "working". Add ${missing.map((k) => '"' + k + '"').join(', ')} to hide, or cover it with your working prop.`)
    }
    if (!working.length && pet.base === 'old-buff' && !hide.has('mid')) {
      warnings.push('old-buff reads a newspaper in "working". Add "mid" and "back" to hide, then add a working prop such as coding-laptop.')
    }
  }
  if (hide.has('face')) {
    const missingFace = STATES.filter((state) => !activeLayers(pet, state).some((layer) => layer.slot === 'head'))
    if (missingFace.length) {
      warnings.push('"face" is hidden, but these states have no "head" layer for the mouth/brows: ' + missingFace.join(', ') + '. Add a head layer for every state.')
    }
  }
  return { warnings, working, workingProps, rig }
}

function printAnalysis (pet, analysis) {
  console.log('State coverage (custom layers active in each state):')
  for (const state of STATES) {
    const layers = activeLayers(pet, state)
    const names = layers.map((layer) => layer.id + '[' + layer.slot + ']')
    console.log('  ' + state.padEnd(10) + (names.length ? names.join(', ') : '(base rig only)'))
  }
  const rig = analysis.rig
  if (rig) {
    console.log(`Working state: base "${pet.base}" draws ${rig.draws}.`)
    console.log('  ' + rig.note)
  }
  if (analysis.warnings.length) {
    console.log('Warnings:')
    for (const warning of analysis.warnings) console.log('  - ' + warning)
  } else {
    console.log('Working state: OK (custom working layers present and rig working parts handled).')
  }
}

// ---------------------------------------------------------------- commands

function cmdList () {
  let builtins = []
  try {
    const engine = loadEngine(process.env.BUFFY_REPO || '')
    builtins = Array.from(engine.CP.normalizeLibrary({ accessories: [] }).accessories.values())
  } catch {}
  const describe = (item) => `${item.id} [${item.slot}]${item.states ? ' (' + item.states.join(',') + ')' : ''}${item.colors && Object.keys(item.colors).length ? ' colors: ' + Object.keys(item.colors).join(',') : ''}`
  if (builtins.length) console.log('Built-in accessories: ' + builtins.map(describe).join(', '))
  const library = loadAccessoryDir(LIB_DIR)
  console.log(`Library parts (${LIB_DIR}): ` + (library.length ? library.map(describe).join(', ') : '(none)'))
  const installed = loadAccessoryDir(ACC_DIR)
  console.log(`Installed accessories (${ACC_DIR}): ` + (installed.length ? installed.map(describe).join(', ') : '(none)'))
  const pets = []
  if (fs.existsSync(PETS_DIR)) {
    for (const name of fs.readdirSync(PETS_DIR).sort()) {
      if (!name.toLowerCase().endsWith('.json')) continue
      try {
        const raw = readJson(path.join(PETS_DIR, name))
        const list = Array.isArray(raw) ? raw : Array.isArray(raw.pets) ? raw.pets : [raw]
        for (const pet of list) {
          if (pet && typeof pet === 'object' && pet.id) pets.push(`${pet.id} "${pet.name || pet.id}" [${pet.base || 'buffy'}, ${(pet.layers || []).length} layers]`)
        }
      } catch {}
    }
  }
  console.log(`Installed pets (${PETS_DIR}): ` + (pets.length ? pets.join(', ') : '(none)'))
  console.log('Use a part: "accessories": ["part-id"] or {"use":"part-id","colors":{...}}.')
  console.log('Save a layer as a part: node pet.cjs part <pet.json> <layer-id> <part-id>.')
}

function cmdNew (args) {
  const id = String(args._[0] || '').toLowerCase()
  if (!ID_RE.test(id)) {
    console.error('Usage: node pet.cjs new <id> [--base rig] [--name Name] [--desc Text] [--out file]')
    process.exit(2)
  }
  const base = BASE_IDS.includes(args.base) ? args.base : 'buffy'
  const pet = {
    id,
    name: args.name || id,
    description: args.desc || '',
    base,
    palette: {
      body: '#e8b48a',
      shade: '#c98f63',
      outfit: '#3b4a6b',
      gear: '#e9b949',
      ink: '#2b2017',
      white: '#fff8ee',
      pupil: '#2b2017',
      blush: '#f0a0a0',
    },
    hide: [],
    accessories: [],
    layers: [
      { id: 'outfit', slot: 'torso', svg: '<path d="' + torsoPath() + '" fill="{{outfit}}"/>' },
    ],
  }
  const out = args.out || id + '.json'
  fs.writeFileSync(out, JSON.stringify(pet, null, 2) + '\n')
  console.log('Wrote ' + out + ' (base ' + base + '). Edit it, then: node pet.cjs render ' + out)
}

// The exact squircle torso path, built from tokens (same shape as the rig torso).
const TORSO_PATH = 'M{{tx-tw/2+th*0.5}},{{torsoTop}}L{{tx+tw/2-th*0.5}},{{torsoTop}}C{{tx+tw/2-th*0.35}},{{torsoTop}} {{tx+tw/2-th*0.2635}},{{torsoTop}} {{tx+tw/2-th*0.1905}},{{torsoTop+th*0.0195}}C{{tx+tw/2-th*0.098}},{{torsoTop+th*0.044}} {{tx+tw/2-th*0.044}},{{torsoTop+th*0.098}} {{tx+tw/2-th*0.0195}},{{torsoTop+th*0.1905}}C{{tx+tw/2}},{{torsoTop+th*0.2635}} {{tx+tw/2}},{{torsoTop+th*0.35}} {{tx+tw/2}},{{torsoTop+th*0.5}}L{{tx+tw/2}},{{torsoTop+th*0.5}}C{{tx+tw/2}},{{torsoTop+th*0.65}} {{tx+tw/2}},{{torsoTop+th*0.7365}} {{tx+tw/2-th*0.0195}},{{torsoTop+th*0.8095}}C{{tx+tw/2-th*0.044}},{{torsoTop+th*0.902}} {{tx+tw/2-th*0.098}},{{torsoTop+th*0.956}} {{tx+tw/2-th*0.1905}},{{torsoTop+th*0.9805}}C{{tx+tw/2-th*0.2635}},{{torsoTop+th*1}} {{tx+tw/2-th*0.35}},{{torsoTop+th*1}} {{tx+tw/2-th*0.5}},{{torsoTop+th*1}}L{{tx-tw/2+th*0.5}},{{torsoTop+th*1}}C{{tx-tw/2+th*0.35}},{{torsoTop+th*1}} {{tx-tw/2+th*0.2635}},{{torsoTop+th*1}} {{tx-tw/2+th*0.1905}},{{torsoTop+th*0.9805}}C{{tx-tw/2+th*0.098}},{{torsoTop+th*0.956}} {{tx-tw/2+th*0.044}},{{torsoTop+th*0.902}} {{tx-tw/2+th*0.0195}},{{torsoTop+th*0.8095}}C{{tx-tw/2}},{{torsoTop+th*0.7365}} {{tx-tw/2}},{{torsoTop+th*0.65}} {{tx-tw/2}},{{torsoTop+th*0.5}}L{{tx-tw/2}},{{torsoTop+th*0.5}}C{{tx-tw/2}},{{torsoTop+th*0.35}} {{tx-tw/2}},{{torsoTop+th*0.2635}} {{tx-tw/2+th*0.0195}},{{torsoTop+th*0.1905}}C{{tx-tw/2+th*0.044}},{{torsoTop+th*0.098}} {{tx-tw/2+th*0.098}},{{torsoTop+th*0.044}} {{tx-tw/2+th*0.1905}},{{torsoTop+th*0.0195}}C{{tx-tw/2+th*0.2635}},{{torsoTop}} {{tx-tw/2+th*0.35}},{{torsoTop}} {{tx-tw/2+th*0.5}},{{torsoTop}}Z'
const HEAD_PATH = 'M{{hx-96/2+(headBottom-headTop)*0.5}},{{headTop}}L{{hx+96/2-(headBottom-headTop)*0.5}},{{headTop}}C{{hx+96/2-(headBottom-headTop)*0.35}},{{headTop}} {{hx+96/2-(headBottom-headTop)*0.2635}},{{headTop}} {{hx+96/2-(headBottom-headTop)*0.1905}},{{headTop+(headBottom-headTop)*0.0195}}C{{hx+96/2-(headBottom-headTop)*0.098}},{{headTop+(headBottom-headTop)*0.044}} {{hx+96/2-(headBottom-headTop)*0.044}},{{headTop+(headBottom-headTop)*0.098}} {{hx+96/2-(headBottom-headTop)*0.0195}},{{headTop+(headBottom-headTop)*0.1905}}C{{hx+96/2}},{{headTop+(headBottom-headTop)*0.2635}} {{hx+96/2}},{{headTop+(headBottom-headTop)*0.35}} {{hx+96/2}},{{headTop+(headBottom-headTop)*0.5}}L{{hx+96/2}},{{headTop+(headBottom-headTop)*0.5}}C{{hx+96/2}},{{headTop+(headBottom-headTop)*0.65}} {{hx+96/2}},{{headTop+(headBottom-headTop)*0.7365}} {{hx+96/2-(headBottom-headTop)*0.0195}},{{headTop+(headBottom-headTop)*0.8095}}C{{hx+96/2-(headBottom-headTop)*0.044}},{{headTop+(headBottom-headTop)*0.902}} {{hx+96/2-(headBottom-headTop)*0.098}},{{headTop+(headBottom-headTop)*0.956}} {{hx+96/2-(headBottom-headTop)*0.1905}},{{headTop+(headBottom-headTop)*0.9805}}C{{hx+96/2-(headBottom-headTop)*0.2635}},{{headTop+(headBottom-headTop)*1}} {{hx+96/2-(headBottom-headTop)*0.35}},{{headTop+(headBottom-headTop)*1}} {{hx+96/2-(headBottom-headTop)*0.5}},{{headTop+(headBottom-headTop)*1}}L{{hx-96/2+(headBottom-headTop)*0.5}},{{headTop+(headBottom-headTop)*1}}C{{hx-96/2+(headBottom-headTop)*0.35}},{{headTop+(headBottom-headTop)*1}} {{hx-96/2+(headBottom-headTop)*0.2635}},{{headTop+(headBottom-headTop)*1}} {{hx-96/2+(headBottom-headTop)*0.1905}},{{headTop+(headBottom-headTop)*0.9805}}C{{hx-96/2+(headBottom-headTop)*0.098}},{{headTop+(headBottom-headTop)*0.956}} {{hx-96/2+(headBottom-headTop)*0.044}},{{headTop+(headBottom-headTop)*0.902}} {{hx-96/2+(headBottom-headTop)*0.0195}},{{headTop+(headBottom-headTop)*0.8095}}C{{hx-96/2}},{{headTop+(headBottom-headTop)*0.7365}} {{hx-96/2}},{{headTop+(headBottom-headTop)*0.65}} {{hx-96/2}},{{headTop+(headBottom-headTop)*0.5}}L{{hx-96/2}},{{headTop+(headBottom-headTop)*0.5}}C{{hx-96/2}},{{headTop+(headBottom-headTop)*0.35}} {{hx-96/2}},{{headTop+(headBottom-headTop)*0.2635}} {{hx-96/2+(headBottom-headTop)*0.0195}},{{headTop+(headBottom-headTop)*0.1905}}C{{hx-96/2+(headBottom-headTop)*0.044}},{{headTop+(headBottom-headTop)*0.098}} {{hx-96/2+(headBottom-headTop)*0.098}},{{headTop+(headBottom-headTop)*0.044}} {{hx-96/2+(headBottom-headTop)*0.1905}},{{headTop+(headBottom-headTop)*0.0195}}C{{hx-96/2+(headBottom-headTop)*0.2635}},{{headTop}} {{hx-96/2+(headBottom-headTop)*0.35}},{{headTop}} {{hx-96/2+(headBottom-headTop)*0.5}},{{headTop}}Z'
function torsoPath () {
  return TORSO_PATH
}
function headPath () {
  return HEAD_PATH
}

function cmdPath (args) {
  if (args.head) console.log('<path d="' + headPath() + '" fill="{{fur}}"/>')
  else console.log('<path d="' + torsoPath() + '" fill="{{coat}}"/>')
}

function cmdPart (args) {
  const [petFile, layerId, partId] = args._
  if (!petFile || !layerId || !partId || !ID_RE.test(partId)) {
    console.error('Usage: node pet.cjs part <pet.json> <layer-id> <part-id> [--name Label] [--no-install] [--repo dir]')
    process.exit(2)
  }
  const raw = readJson(petFile)
  const pet = Array.isArray(raw) ? raw[0] : Array.isArray(raw.pets) ? raw.pets[0] : raw
  const layers = Array.isArray(pet.layers) ? pet.layers : []
  const index = layers.findIndex((layer) => layer && layer.id === layerId)
  if (index < 0) {
    console.error('Layer not found: ' + layerId + '. Layers: ' + layers.map((layer) => layer && layer.id).join(', '))
    process.exit(1)
  }
  const layer = layers[index]
  const part = { id: partId, name: args.name || layer.name || partId, slot: layer.slot }
  for (const key of ['colors', 'wear', 'states', 'except', 'x', 'y', 'scale', 'rotate']) {
    if (layer[key] !== undefined) part[key] = layer[key]
  }
  part.svg = layer.svg
  try {
    const engine = loadEngine(args.repo || process.env.BUFFY_REPO || '')
    const lib = engine.CP.normalizeLibrary({ accessories: [part] })
    if (lib.errors.length) {
      console.error('Part failed validation:')
      for (const error of lib.errors) console.error('  - ' + error)
      process.exit(1)
    }
  } catch (error) {
    console.error('note: ' + error.message)
  }
  const text = JSON.stringify(part, null, 2) + '\n'
  const written = []
  try {
    fs.mkdirSync(LIB_DIR, { recursive: true })
    fs.writeFileSync(path.join(LIB_DIR, partId + '.json'), text)
    written.push(path.join(LIB_DIR, partId + '.json'))
  } catch (error) {
    console.error('note: could not write library: ' + error.message)
  }
  if (!args['no-install']) {
    fs.mkdirSync(ACC_DIR, { recursive: true })
    fs.writeFileSync(path.join(ACC_DIR, partId + '.json'), text)
    written.push(path.join(ACC_DIR, partId + '.json'))
  }
  layers.splice(index, 1)
  if (!Array.isArray(pet.accessories)) pet.accessories = []
  pet.accessories.push(partId)
  fs.writeFileSync(petFile, JSON.stringify(raw, null, 2) + '\n')
  console.log('Saved part ' + partId + ' (' + part.slot + '):\n  ' + written.join('\n  '))
  console.log('Updated ' + petFile + ': layer "' + layerId + '" is now accessory "' + partId + '".')
}

function cmdCheck (args) {
  const file = args._[0]
  if (!file) {
    console.error('Usage: node pet.cjs check <pet.json> [--accessories dir] [--repo dir] [--strict]')
    process.exit(2)
  }
  const { pet, lib } = loadPetFile(file, args)
  if (lib.errors.length) {
    console.error('Pet failed validation — the app would show these errors:')
    for (const error of lib.errors) console.error('  - ' + error)
    process.exit(1)
  }
  const normalized = lib.pets[0]
  if (!normalized) {
    console.error('Pet was dropped by the normalizer.')
    process.exit(1)
  }
  const analysis = analyzePet(normalized)
  printAnalysis(normalized, analysis)
  if (args.strict && analysis.warnings.length) process.exit(1)
}

// ---------------------------------------------------------------- render

function sheetSvg (frames, viewBox, cellW, cellH, labelSize, bg = '#221b30') {
  const cols = 5
  const rows = Math.ceil(frames.length / cols)
  const labelH = labelSize + 8
  const width = cols * cellW
  const height = rows * (cellH + labelH)
  let body = ''
  frames.forEach((frame, index) => {
    const x = (index % cols) * cellW
    const y = Math.floor(index / cols) * (cellH + labelH)
    body += `<svg x="${x}" y="${y}" width="${cellW}" height="${cellH}" viewBox="${viewBox}"><rect x="-500" y="-500" width="1400" height="1400" fill="${bg}"/>${frame.svg}</svg>`
    body += `<text x="${x + cellW / 2}" y="${y + cellH + labelSize + 2}" font-family="Arial, sans-serif" font-size="${labelSize}" fill="#e9d8a6" text-anchor="middle">${frame.label}</text>`
  })
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="${width}" height="${height}" fill="${BG}"/>${body}</svg>`
}

async function cmdRender (args) {
  const file = args._[0] || ''
  if (!file) {
    console.error('Usage: node pet.cjs render <pet.json> [options] (try --help)')
    process.exit(2)
  }
  const { resolved, pet, engine, lib } = loadPetFile(file, args)
  if (lib.errors.length) {
    console.error('Pet failed validation — the app would show these errors:')
    for (const error of lib.errors) console.error('  - ' + error)
    process.exit(1)
  }
  const normalized = lib.pets[0]
  if (!normalized) {
    console.error('Pet was dropped by the normalizer.')
    process.exit(1)
  }
  const { E, CP } = engine
  const baseCharacter = E.CHARACTERS.find((c) => c.id === normalized.base) || E.CHARACTERS[0]
  const outDir = path.resolve(args.out || 'pet-preview-' + normalized.id)
  fs.mkdirSync(outDir, { recursive: true })
  const sharp = loadSharp(args.repo || process.env.BUFFY_REPO || '')
  if (!sharp) {
    console.error('The "sharp" package is not installed, so PNG previews cannot be made. Run: npm install sharp')
    process.exit(1)
  }
  const modes = {
    default: { colors: DEFAULT_COLORS, details: false, label: 'own palette, stock FreeBuff colours (no pet colours picked)' },
    custom: { colors: CUSTOM_COLORS, details: true, label: 'custom picked colours (details mode): standard palette keys overridden' },
  }
  const modeNames = String(args.modes || 'default,custom').split(',').map((s) => s.trim()).filter((s) => modes[s])
  if (!modeNames.length) {
    console.error('Bad --modes: ' + args.modes)
    process.exit(2)
  }
  const allStates = !args.states || args.states === 'all'
  const states = allStates ? STATES.slice() : parseStateList(args.states, [])
  if (!states.length) {
    console.error('Bad --states: ' + args.states + '. Use: ' + STATES.join(', '))
    process.exit(2)
  }
  const stripStates = args['no-strip'] ? [] : parseStateList(args.strip, allStates ? ['working'] : []).filter((s) => states.includes(s))
  const animStates = args['no-anim'] ? [] : parseStateList(args.anim, allStates ? ['working'] : []).filter((s) => states.includes(s))
  const small = !args['no-small']
  const stripFrames = Math.max(2, Math.min(24, Number(args.frames) || 8))
  const animFrames = Math.max(2, Math.min(40, Number(args.frames) || 16))
  const duration = Math.max(400, Math.min(10000, Number(args.duration) || 2400))
  const analysis = analyzePet(normalized)
  let fileCount = 0

  for (const modeName of modeNames) {
    const mode = modes[modeName]
    let character
    try {
      character = CP.buildCharacter(E, baseCharacter, normalized, mode.colors, mode.details, lib.accessories)
    } catch (error) {
      console.error('buildCharacter failed: ' + (error && error.message || error))
      process.exit(1)
    }
    const frameSvg = (state, now) => stripSvg(E.renderFrame({ ch: character, state, t0: 1000 }, null, 0, now, 1))
    const writePng = async (name, svg, width, height) => {
      await sharp(Buffer.from(svg)).png().toFile(path.join(outDir, name))
      fileCount++
    }
    // Full-size state images.
    for (const state of states) {
      await writePng(`${state}-${modeName}.png`, svgDoc(frameSvg(state, 1700), VIEWBOX, 600, 600), 600, 600)
    }
    // Close idle zoom.
    await writePng(`idle-zoom-${modeName}.png`, svgDoc(frameSvg('idle', 1700), ZOOM_VIEWBOX, 560, 792), 560, 792)
    // 14-state sheet.
    if (allStates) {
      const frames = STATES.map((state) => ({ label: state, svg: frameSvg(state, 1700) }))
      const sheet = sheetSvg(frames, VIEWBOX, 220, 250, 15)
      await writePng(`sheet-${modeName}.png`, sheet, 5 * 220, 3 * (250 + 23))
    }
    // App-size previews (the pet is about 100px wide on screen).
    if (small) {
      for (const state of states) {
        await writePng(`small-${state}-${modeName}.png`, svgDoc(frameSvg(state, 1700), SMALL_VIEWBOX, 150, 174), 150, 174)
      }
      if (allStates) {
        const frames = STATES.map((state) => ({ label: state, svg: frameSvg(state, 1700) }))
        const sheet = sheetSvg(frames, SMALL_VIEWBOX, 120, 139, 10)
        await writePng(`small-sheet-${modeName}.png`, sheet, 5 * 120, 3 * (139 + 18))
      }
    }
    // Animation filmstrips (PNG): 4 columns, each frame labeled with its time.
    for (const state of stripStates) {
      const frames = []
      for (let i = 0; i < stripFrames; i++) {
        const ms = (i * duration) / stripFrames
        frames.push({ label: (ms / 1000).toFixed(2) + 's', svg: frameSvg(state, 1000 + ms) })
      }
      const strip = sheetSvg(frames, STRIP_VIEWBOX, 200, 253, 12)
      await writePng(`strip-${state}-${modeName}.png`, strip, 4 * 200, Math.ceil(stripFrames / 4) * (253 + 20))
    }
    // Animated GIFs for the chosen states.
    for (const state of animStates) {
      const buffers = []
      for (let i = 0; i < animFrames; i++) {
        const ms = (i * duration) / animFrames
        const svg = svgDoc(frameSvg(state, 1000 + ms), STRIP_VIEWBOX, 300, 379)
        buffers.push(await sharp(Buffer.from(svg)).png().toBuffer())
      }
      const delay = Math.max(20, Math.round(duration / animFrames))
      await sharp(buffers, { join: { animated: true } }).gif({ delay: buffers.map(() => delay), loop: 0 }).toFile(path.join(outDir, `${state}-${modeName}.gif`))
      fileCount++
    }
  }

  console.log(`Rendered ${fileCount} file(s) with the ${engine.label} engine (base rig: ${baseCharacter.id}, layers: ${normalized.layers.length})`)
  console.log('Output folder: ' + outDir)
  console.log('Modes:')
  for (const name of modeNames) console.log(`  ${name}: ${modes[name].label}`)
  if (allStates) console.log('Sheet order (row by row): ' + STATES.join(', '))
  if (stripStates.length) console.log('Filmstrips: ' + stripStates.map((s) => `strip-${s}-<mode>.png`).join(', ') + ` (${stripFrames} frames over ${(duration / 1000).toFixed(1)}s)`)
  if (animStates.length) console.log('Animated GIFs: ' + animStates.map((s) => `${s}-<mode>.gif`).join(', '))
  if (small) console.log('App-size previews: small-<state>-<mode>.png' + (allStates ? ', small-sheet-<mode>.png' : ''))
  console.log('Files are PNG/GIF images. View them with your image viewer.')
  printAnalysis(normalized, analysis)
}

// ---------------------------------------------------------------- main

function main () {
  const command = process.argv[2]
  const rest = process.argv.slice(3)
  if (!command || command === '--help' || command === '-h') {
    const source = fs.readFileSync(__filename, 'utf8')
    const start = source.indexOf('/*')
    const end = source.indexOf('*/', start)
    console.log(source.slice(start + 2, end).replace(/^ \* ?/gm, '').trim())
    return
  }
  if (command === 'list') return cmdList()
  if (command === 'new') return cmdNew(parseArgs(rest, []))
  if (command === 'path') return cmdPath(parseArgs(rest, ['head']))
  if (command === 'part') return cmdPart(parseArgs(rest, ['no-install']))
  if (command === 'check') return cmdCheck(parseArgs(rest, ['strict']))
  if (command === 'render') {
    return cmdRender(parseArgs(rest, ['no-strip', 'no-anim', 'no-small'])).catch((error) => {
      console.error(error && error.stack || error)
      process.exit(1)
    })
  }
  console.error('Unknown command: ' + command + ' (try --help)')
  process.exit(2)
}

if (require.main === module) {
  Promise.resolve().then(main).catch((error) => {
    console.error(error && error.stack || error)
    process.exit(1)
  })
}

module.exports = { STATES, BASE_IDS, WORKING_RIGS, loadEngine, loadSharp, loadAccessoryDir, analyzePet, activeLayers, stripSvg, svgDoc, VIEWBOX, ZOOM_VIEWBOX, SMALL_VIEWBOX, STRIP_VIEWBOX, BG, LIB_DIR }
