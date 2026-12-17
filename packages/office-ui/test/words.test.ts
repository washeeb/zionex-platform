import { describe, expect, it } from 'vitest'
import { count, keepMoneyTogether, list, pluralOf, word } from '../src/words'

describe('counted words', () => {
  it('says 1 line and 3 lines, never line(s)', () => {
    expect(count(1, 'line')).toBe('1 line')
    expect(count(3, 'line')).toBe('3 lines')
    expect(count(0, 'sale')).toBe('0 sales')
    expect(count('1.5', 'hour')).toBe('1.5 hours')
    expect(count('1', 'hour')).toBe('1 hour')
  })
  it('knows the usual English plurals', () => {
    expect(pluralOf('batch')).toBe('batches')
    expect(pluralOf('person')).toBe('people')
    expect(pluralOf('entry')).toBe('entries')
    expect(pluralOf('day')).toBe('days')
    expect(pluralOf('stock request')).toBe('stock requests')
  })
  it('agrees the verb and lists names', () => {
    expect(word(1, 'is', 'are')).toBe('is')
    expect(word(4, 'has', 'have')).toBe('have')
    expect(word(2, 'passkey')).toBe('passkeys')
    expect(list(['A', 'B', 'C'])).toBe('A, B and C')
    expect(list(['A', 'B', 'C', 'D', 'E'])).toBe('A, B, C and 2 more')
  })
})

describe('keepMoneyTogether', () => {
  it('keeps an amount on one line after its currency sign or code', () => {
    expect(keepMoneyTogether('sold at GH₵ 20.00; the price now is GH₵ 15.00')).toBe('sold at GH₵ 20.00; the price now is GH₵ 15.00')
    expect(keepMoneyTogether('owes USD -5 and £ 3')).toBe('owes USD -5 and £ 3')
    expect(keepMoneyTogether('-2 AMP in PHA-W1')).toBe('-2 AMP in PHA-W1') // words and codes stay as they are
  })
})

describe('the shared styles', () => {
  it('let table columns size to their content and keep badges and buttons on one line', async () => {
    const { readFileSync } = await import('node:fs')
    const css = readFileSync('src/styles.css', 'utf8')
    expect(css).toContain('table.fui-Table { table-layout: auto; }')
    expect(css).toMatch(/\.fui-Badge \{ white-space: nowrap;/)
    expect(css).toMatch(/\.fui-DialogActions\.fui-DialogActions \{ flex-wrap: wrap;/)
  })
})
