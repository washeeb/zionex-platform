import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { brand, edition, editions } from '../dist/index.js'

test('every edition has a name, its colours and a two-stop tile', () => {
  assert.equal(brand.name, 'ZionEX')
  for (const [key, e] of Object.entries(editions)) {
    assert.match(e.name, /^ZionEX /, key)
    assert.equal(e.tile.length, 2, key)
  }
})

test('an unknown or missing edition falls back to the Suite', () => {
  assert.equal(edition('pharmacy').accent, '#16A34A')
  assert.equal(edition('bakery'), editions.suite)
  assert.equal(edition(undefined), editions.suite)
})

test('no two editions share an accent colour, so they are told apart by colour', () => {
  const accents = Object.values(editions).map((e) => e.accent)
  assert.equal(new Set(accents).size, accents.length)
})

test('the CSS sets the Suite at :root and each other edition under data-edition', () => {
  const css = readFileSync(new URL('../dist/tokens.css', import.meta.url), 'utf8')
  assert.match(css, /:root \{\n {2}--zx-navy: #031E4C;\n {2}--zx-accent: #06AAAA;/)
  assert.match(css, /\[data-edition="pharmacy"\] \{\n {2}--zx-accent: #16A34A;/)
  assert.doesNotMatch(css, /\[data-edition="suite"\]/)
})

test('a product has its colours, its gold and its sign; look() finds editions and products', async () => {
  const { look, products } = await import('../dist/index.js')
  assert.equal(products.zoe.name, 'ZionEX Zoe')
  assert.equal(products.zoe.symbol, 'cross')
  assert.equal(look('zoe').accent, '#0284C7')
  assert.equal(look('pharmacy').accent, '#16A34A')
  assert.equal(look('nothing'), editions.suite)
  const accents = [...Object.values(editions), ...Object.values(products)].map((e) => e.accent)
  assert.equal(new Set(accents).size, accents.length)
})

test('the CSS sets a product under data-product, with its gold', () => {
  const css = readFileSync(new URL('../dist/tokens.css', import.meta.url), 'utf8')
  assert.match(css, /\[data-product="zoe"\] \{\n {2}--zx-accent: #0284C7;[\s\S]*--zx-gold: #C9A227;/)
})

test('the artwork: the Suite as drawn, an edition recoloured, a product with its cross cut out of the centre', async () => {
  const suite = await import('../dist/artwork/suite/index.js')
  const pharmacy = await import('../dist/artwork/pharmacy/index.js')
  const zoe = await import('../dist/artwork/zoe/index.js')
  const master = readFileSync(new URL('../artwork/logo.svg', import.meta.url), 'utf8')
  assert.equal(suite.logo, master)
  assert.match(pharmacy.mark, /#16A34A/)
  assert.doesNotMatch(pharmacy.mark, /#06AAAA/)
  for (const name of ['mark', 'markFlat', 'markMono', 'logo', 'logoDark', 'logoMono', 'loader']) {
    const svg = zoe[name]
    assert.doesNotMatch(svg, /#06AAAA|#3FD0C9|#BFEDEA/i, `${name} still has the Suite's teal`)
    assert.match(svg, /<mask id="zx-(loader-)?cross"/, `${name} has no cross`)
    assert.equal((svg.match(/mask="url\(#zx-(loader-)?cross\)"/g) ?? []).length, 1, `${name}: the cross is on one module`)
  }
  assert.match(zoe.mark, /aria-label="ZionEX Zoe"/)
  assert.match(zoe.mark, /stop-color="#0C4A6E"/) // the slate-blue tile
  assert.match(zoe.logo, /fill="#031E4C"/) // "Zion" stays navy
})
