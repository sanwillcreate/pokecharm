// Copies only the four companion folders the desktop app needs from the website's public/ folder.
// The legacy Pokémon-named folders in public/assets/creatures are deliberately not copied.
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const source = join(here, '..', '..', 'public', 'assets', 'creatures')
const target = join(here, '..', 'public', 'assets', 'creatures')
const companions = ['spark', 'ember', 'tide', 'moss']

rmSync(target, { recursive: true, force: true })
mkdirSync(target, { recursive: true })

for (const id of companions) {
  const folder = join(source, id)
  const files = [`${id}-sheet.png`, `${id}-atlas.json`]
  for (const file of files) {
    const from = join(folder, file)
    if (!existsSync(from)) throw new Error(`Missing companion asset: ${from}`)
  }
  mkdirSync(join(target, id), { recursive: true })
  for (const file of files) cpSync(join(folder, file), join(target, id, file))
}
console.log(`Copied ${companions.length} companion asset folders to desktop/public/assets/creatures`)

// Click sounds come from the repo-root sound/ folder. A missing file is not a build error:
// that companion stays silent in the app.
const soundSource = join(here, '..', '..', 'sound')
const soundTarget = join(here, '..', 'public', 'sound')
rmSync(soundTarget, { recursive: true, force: true })
mkdirSync(soundTarget, { recursive: true })
for (const id of companions) {
  const from = join(soundSource, `${id}.mp3`)
  if (existsSync(from)) {
    cpSync(from, join(soundTarget, `${id}.mp3`))
  } else {
    console.warn(`Warning: sound/${id}.mp3 not found. The ${id} companion will be silent.`)
  }
}
console.log('Click sound files processed from sound/')
