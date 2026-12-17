/**
 * Counted words for messages people read, the same in every ZionEX product: "1 line", "3 lines", "2 batches",
 * "1 person" / "4 people"; never "line(s)". No React: import from "@washeeb/zionex-office-ui/words" anywhere.
 * The server has the same rules (ZionEX\Platform\Support\Words).
 */
const IRREGULAR: Record<string, string> = { person: 'people', child: 'children' }

/** The plural of the last word of a phrase: line → lines, batch → batches, entry → entries, stock request → stock requests. */
export function pluralOf(one: string): string {
  const m = /^(.*?)(\S+)$/.exec(one)
  if (!m) return one
  const [, head, last] = m
  const irregular = IRREGULAR[last.toLowerCase()]
  if (irregular) return head + irregular
  if (/[^aeiou]y$/i.test(last)) return head + last.slice(0, -1) + 'ies'
  if (/(s|x|z|ch|sh)$/i.test(last)) return head + last + 'es'
  return head + last + 's'
}

/** "1 line", "1,240 lines", "1.5 hours". A figure already formatted (a string such as "1,240") is shown as given. */
export function count(n: number | string, one: string, many?: string): string {
  const v = typeof n === 'string' ? Number(n.replace(/,/g, '')) : n
  return `${typeof n === 'string' ? n : n.toLocaleString()} ${Math.abs(v) === 1 ? one : many ?? pluralOf(one)}`
}

/** The word alone, to agree with a number: word(2, 'is', 'are') → "are"; word(1, 'line') → "line". */
export function word(n: number, one: string, many?: string): string {
  return Math.abs(n) === 1 ? one : many ?? pluralOf(one)
}

/** "A", "A and B", "A, B and C"; past `max`: "A, B, C and 4 more". */
export function list(items: string[], max = 3): string {
  const xs = items.filter(Boolean)
  if (xs.length > max) return `${xs.slice(0, max).join(', ')} and ${xs.length - max} more`
  return xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`
}

/**
 * Text from the server keeps an amount on one line: "GH₵ 15.00" never breaks after the sign (the space after a
 * currency sign or code becomes a no-break space). Lists apply it to their text cells.
 */
export function keepMoneyTogether(text: string): string {
  return text.replace(/(GH₵|₦|KSh|CFA|[$€£]|\b[A-Z]{3}) (?=-?\d)/g, '$1\u00a0')
}
