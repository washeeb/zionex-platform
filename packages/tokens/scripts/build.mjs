// Writes dist/ from tokens.json and artwork/:
//   index.js (ES module), index.d.ts and tokens.css (CSS variables);
//   artwork/<key>/*.svg and artwork/<key>/index.js for the Suite, every edition and every product.
// CSS: :root has the brand and the Suite's colours; [data-edition="pharmacy"] etc. swap the edition colours, and
// [data-product="zoe"] a product's (with its gold).
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { recolour, withSymbol } from './artwork.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const tokens = JSON.parse(readFileSync(join(root, 'tokens.json'), 'utf8'))
const hex = /^#[0-9A-F]{6}$/
const products = tokens.products ?? {}

for (const [key, e] of [...Object.entries(tokens.editions), ...Object.entries(products)]) {
  for (const c of [e.accent, e.light, e.pale, ...e.tile, ...(e.gold ? [e.gold] : [])]) {
    if (!hex.test(c)) throw new Error(`${key}: ${c} is not a #RRGGBB colour in capitals`)
  }
  if (key in tokens.editions && key in products) throw new Error(`${key} is both an edition and a product`)
}
if (!tokens.editions.suite) throw new Error('tokens.json needs a "suite" edition: it is the default')

const vars = (e) => [
  `  --zx-accent: ${e.accent};`,
  `  --zx-accent-light: ${e.light};`,
  `  --zx-accent-pale: ${e.pale};`,
  `  --zx-tile-from: ${e.tile[0]};`,
  `  --zx-tile-to: ${e.tile[1]};`,
  ...(e.gold ? [`  --zx-gold: ${e.gold};`] : []),
].join('\n')

const css = [
  '/* Generated from tokens.json by scripts/build.mjs. Do not edit. */',
  `:root {\n  --zx-navy: ${tokens.brand.navy};\n${vars(tokens.editions.suite)}\n}`,
  ...Object.entries(tokens.editions).filter(([k]) => k !== 'suite').map(([k, e]) => `[data-edition="${k}"] {\n${vars(e)}\n}`),
  ...Object.entries(products).map(([k, e]) => `[data-product="${k}"] {\n${vars(e)}\n}`),
].join('\n\n') + '\n'

const js = `// Generated from tokens.json by scripts/build.mjs. Do not edit.
export const brand = ${JSON.stringify(tokens.brand, null, 2)}

export const editions = ${JSON.stringify(tokens.editions, null, 2)}

/** Products of the ZionEX line beside the Suite (their own apps), with the same artwork in their own colours. */
export const products = ${JSON.stringify(products, null, 2)}

/** An edition's colours and name; an unknown or missing key gives the Suite's. */
export function edition(key) {
  return editions[key] ?? editions.suite
}

/** An edition's or a product's colours and name; an unknown or missing key gives the Suite's. */
export function look(key) {
  return products[key] ?? editions[key] ?? editions.suite
}
`

const keys = [...Object.keys(tokens.editions), ...Object.keys(products)]
const dts = `// Generated from tokens.json by scripts/build.mjs. Do not edit.
export type EditionKey = ${Object.keys(tokens.editions).map((k) => `'${k}'`).join(' | ')}
export type ProductKey = ${Object.keys(products).map((k) => `'${k}'`).join(' | ') || 'never'}
export type LookKey = EditionKey | ProductKey
export interface Edition { name: string; accent: string; light: string; pale: string; tile: [string, string] }
/** A product's look: an edition's colours, a gold for highlights, and the sign cut into the centre module. */
export interface Product extends Edition { gold?: string; symbol?: 'cross' }
export declare const brand: { name: string; company: string; navy: string; accent: string }
export declare const editions: Record<EditionKey, Edition>
export declare const products: Record<ProductKey, Product>
/** An edition's colours and name; an unknown or missing key gives the Suite's. */
export declare function edition(key: string | null | undefined): Edition
/** An edition's or a product's colours and name; an unknown or missing key gives the Suite's. */
export declare function look(key: string | null | undefined): Product
`

const dist = join(root, 'dist')
rmSync(dist, { recursive: true, force: true })
mkdirSync(dist, { recursive: true })
writeFileSync(join(dist, 'index.js'), js)
writeFileSync(join(dist, 'index.d.ts'), dts)
writeFileSync(join(dist, 'tokens.css'), css)

// Artwork: the Suite's master files, recoloured for each edition and product; a product's sign is cut into the centre.
const files = { mark: 'mark.svg', markFlat: 'mark-flat.svg', markMono: 'mark-mono.svg', logo: 'logo.svg', logoDark: 'logo-dark.svg', logoMono: 'logo-mono.svg', loader: 'loader.svg' }
const base = tokens.editions.suite
for (const key of keys) {
  const look = products[key] ?? tokens.editions[key]
  const out = join(dist, 'artwork', key)
  mkdirSync(out, { recursive: true })
  const strings = {}
  for (const [name, file] of Object.entries(files)) {
    let svg = readFileSync(join(root, 'artwork', file), 'utf8')
    if (key !== 'suite') svg = recolour(svg, base, look)
    if (look.symbol) svg = withSymbol(svg, look.symbol, file === 'loader.svg')
    if (key !== 'suite') svg = svg.replace(/aria-label="ZionEX"/, `aria-label="${look.name}"`)
    writeFileSync(join(out, file), svg)
    strings[name] = svg
  }
  writeFileSync(join(out, 'index.js'), `// Generated by scripts/build.mjs. Do not edit.\n${Object.entries(strings).map(([n, s]) => `export const ${n} = ${JSON.stringify(s)}`).join('\n')}\n`)
  writeFileSync(join(out, 'index.d.ts'), `// Generated by scripts/build.mjs. Do not edit.\n${Object.keys(strings).map((n) => `export declare const ${n}: string`).join('\n')}\n`)
}
console.log(`Wrote dist/ for ${Object.keys(tokens.editions).length} editions and ${Object.keys(products).length} products`)
