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
