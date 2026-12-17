const fs = require('node:fs')
const path = require('node:path')
const sharp = require('sharp')

const root = path.resolve(__dirname, '..')
const assets = path.join(root, 'assets')
const iconSvg = path.join(assets, 'icon.svg')
const traySvg = path.join(assets, 'tray.svg')

function buildIco(sourcePngs, outPath) {
  // ICO with PNG-compressed frames. Vista+ (and electron-builder) accept this for every size.
  const images = sourcePngs.map((file) => fs.readFileSync(file))
  const count = images.length
  const header = Buffer.alloc(6)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(count, 4)
  const entries = []
  let offset = 6 + count * 16
  sourcePngs.forEach((file, index) => {
    const data = images[index]
    const png = fs.readFileSync(file)
    const width = png.readUInt32BE(16)
    const height = png.readUInt32BE(20)
    const entry = Buffer.alloc(16)
    entry.writeUInt8(width >= 256 ? 0 : width, 0)
    entry.writeUInt8(height >= 256 ? 0 : height, 1)
    entry.writeUInt8(0, 2)
    entry.writeUInt8(0, 3)
    entry.writeUInt16LE(1, 4)
    entry.writeUInt16LE(32, 6)
    entry.writeUInt32LE(data.length, 8)
    entry.writeUInt32LE(offset, 12)
    offset += data.length
    entries.push(entry)
  })
  fs.writeFileSync(outPath, Buffer.concat([header, ...entries, ...images]))
}

async function main() {
  await sharp(iconSvg, { density: 384 }).resize(512, 512).png().toFile(path.join(assets, 'icon.png'))
  await sharp(iconSvg, { density: 768 }).resize(256, 256).png().toFile(path.join(assets, 'icon-256.png'))
  await sharp(iconSvg, { density: 1536 }).resize(128, 128).png().toFile(path.join(assets, 'icon-128.png'))
  await sharp(iconSvg, { density: 1536 }).resize(64, 64).png().toFile(path.join(assets, 'icon-64.png'))
  await sharp(iconSvg, { density: 1536 }).resize(48, 48).png().toFile(path.join(assets, 'icon-48.png'))
  await sharp(iconSvg, { density: 1536 }).resize(32, 32).png().toFile(path.join(assets, 'icon-32.png'))
  await sharp(iconSvg, { density: 1536 }).resize(16, 16).png().toFile(path.join(assets, 'icon-16.png'))

  await sharp(traySvg, { density: 768 }).resize(256, 256).png().toFile(path.join(assets, 'tray-256.png'))
  await sharp(traySvg, { density: 768 }).resize(64, 64).png().toFile(path.join(assets, 'tray-64.png'))
  await sharp(traySvg, { density: 768 }).resize(32, 32).png().toFile(path.join(assets, 'tray-32.png'))
  await sharp(traySvg, { density: 768 }).resize(24, 24).png().toFile(path.join(assets, 'tray-24.png'))
  await sharp(traySvg, { density: 768 }).resize(16, 16).png().toFile(path.join(assets, 'tray-16.png'))

  buildIco(
    ['icon-256.png', 'icon-128.png', 'icon-64.png', 'icon-48.png', 'icon-32.png', 'icon-16.png'].map((f) => path.join(assets, f)),
    path.join(assets, 'icon.ico')
  )
  buildIco(
    ['tray-64.png', 'tray-32.png', 'tray-24.png', 'tray-16.png'].map((f) => path.join(assets, f)),
    path.join(assets, 'tray.ico')
  )
  fs.copyFileSync(path.join(assets, 'tray-32.png'), path.join(assets, 'tray.png'))
  console.log('Icons generated in assets/: icon.png, icon.ico, tray.ico, tray.png')
}

main().catch((error) => { console.error(error); process.exit(1) })
