import { describe, expect, it } from 'vitest'
import { count, list, pluralOf, word } from '../src/words'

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
