// Writes dist/ from tokens.json: index.js (ES module), index.d.ts and tokens.css (CSS variables).
// CSS: :root has the brand and the Suite's colours; [data-edition="pharmacy"] etc. swap the edition colours.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const tokens = JSON.parse(readFileSync(join(root, 'tokens.json'), 'utf8'))
const hex = /^#[0-9A-F]{6}$/

for (const [key, e] of Object.entries(tokens.editions)) {
  for (const c of [e.accent, e.light, e.pale, ...e.tile]) {
    if (!hex.test(c)) throw new Error(`Edition ${key}: ${c} is not a #RRGGBB colour in capitals`)
  }
}
if (!tokens.editions.suite) throw new Error('tokens.json needs a "suite" edition: it is the default')

const vars = (e) => [
  `  --zx-accent: ${e.accent};`,
  `  --zx-accent-light: ${e.light};`,
  `  --zx-accent-pale: ${e.pale};`,
  `  --zx-tile-from: ${e.tile[0]};`,
  `  --zx-tile-to: ${e.tile[1]};`,
].join('\n')

const css = [
  '/* Generated from tokens.json by scripts/build.mjs. Do not edit. */',
  `:root {\n  --zx-navy: ${tokens.brand.navy};\n${vars(tokens.editions.suite)}\n}`,
  ...Object.entries(tokens.editions).filter(([k]) => k !== 'suite').map(([k, e]) => `[data-edition="${k}"] {\n${vars(e)}\n}`),
].join('\n\n') + '\n'

const js = `// Generated from tokens.json by scripts/build.mjs. Do not edit.
export const brand = ${JSON.stringify(tokens.brand, null, 2)}

export const editions = ${JSON.stringify(tokens.editions, null, 2)}

/** An edition's colours and name; an unknown or missing key gives the Suite's. */
export function edition(key) {
  return editions[key] ?? editions.suite
}
`

const dts = `// Generated from tokens.json by scripts/build.mjs. Do not edit.
export type EditionKey = ${Object.keys(tokens.editions).map((k) => `'${k}'`).join(' | ')}
export interface Edition { name: string; accent: string; light: string; pale: string; tile: [string, string] }
export declare const brand: { name: string; company: string; navy: string; accent: string }
export declare const editions: Record<EditionKey, Edition>
/** An edition's colours and name; an unknown or missing key gives the Suite's. */
export declare function edition(key: string | null | undefined): Edition
`

mkdirSync(join(root, 'dist'), { recursive: true })
writeFileSync(join(root, 'dist', 'index.js'), js)
writeFileSync(join(root, 'dist', 'index.d.ts'), dts)
writeFileSync(join(root, 'dist', 'tokens.css'), css)
console.log(`Wrote dist/ for ${Object.keys(tokens.editions).length} editions`)
