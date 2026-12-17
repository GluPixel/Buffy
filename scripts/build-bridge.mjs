import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const csc = 'C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe'
const wpf = 'C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319\\WPF'
const fx = 'C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319'
const outDir = path.join(root, 'resources')
fs.mkdirSync(outDir, { recursive: true })

if (!fs.existsSync(csc)) {
  console.error('Could not find the .NET Framework C# compiler at ' + csc)
  process.exit(1)
}

const out = path.join(outDir, 'BuffyBridge.exe')
const args = [
  '/nologo',
  '/target:winexe',
  '/optimize+',
  '/platform:x64',
  '/out:' + out,
  '/r:' + path.join(fx, 'System.Windows.Forms.dll'),
  '/r:' + path.join(fx, 'System.Drawing.dll'),
  '/r:' + path.join(wpf, 'UIAutomationClient.dll'),
  '/r:' + path.join(wpf, 'UIAutomationTypes.dll'),
  '/r:' + path.join(wpf, 'WindowsBase.dll'),
]
const icon = path.join(root, 'assets', 'icon.ico')
if (fs.existsSync(icon)) args.push('/win32icon:' + icon)
const manifest = path.join(root, 'bridge', 'app.manifest')
if (fs.existsSync(manifest)) args.push('/win32manifest:' + manifest)
args.push(path.join(root, 'bridge', 'Program.cs'))

try {
  execFileSync(csc, args, { stdio: 'inherit' })
  const stat = fs.statSync(out)
  console.log(`Built ${path.relative(root, out)} (${Math.round(stat.size / 1024)} KB)`)
} catch (error) {
  console.error('Bridge build failed.')
  process.exit(error.status || 1)
}
