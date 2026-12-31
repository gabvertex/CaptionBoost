// Crea captionboost-extension.zip per il Chrome Web Store: solo i file usati e
// senza gli indirizzi localhost, che servono solo in sviluppo.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const FILES = [
  'background.js', 'bridge.js', 'content-script.js', 'auth-module.js',
  'popup.html', 'popup.js', 'settings.html', 'settings.js',
  'icons/icon-16.png', 'icons/icon-48.png', 'icons/icon-128.png',
]
const isPublic = (url) => !url.startsWith('http://localhost')

const manifest = JSON.parse(fs.readFileSync('extension/manifest.json', 'utf8'))
manifest.host_permissions = manifest.host_permissions.filter(isPublic)
for (const script of manifest.content_scripts) script.matches = script.matches.filter(isPublic)

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'captionboost-'))
try {
  for (const file of FILES) fs.cpSync(`extension/${file}`, path.join(dir, file))
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2))
  // tar di Windows (bsdtar) sa creare gli zip; quello di Git Bash no
  execFileSync(`${process.env.SystemRoot}\\System32\\tar.exe`, [
    '-a', '-c', '-f', path.resolve('captionboost-extension.zip'), '-C', dir, 'manifest.json', ...FILES,
  ])
} finally {
  fs.rmSync(dir, { recursive: true, force: true })
}
console.log(`captionboost-extension.zip creato (versione ${manifest.version})`)
