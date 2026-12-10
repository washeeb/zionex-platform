/** The pages opened lately in this browser, newest first: a convenience, not a record (from the ZionEX Suite). */
export type Page = { url: string; label: string }

let key = 'zx-recent'

/** Each product keeps its own list (several ZionEX apps may share a browser). */
export function setRecentKey(k: string) {
  key = k
}

export function rememberPage(url: string, label: string) {
  if (!label || url === '/') return
  try {
    const list = recentPages()
    localStorage.setItem(key, JSON.stringify([{ url, label }, ...list.filter((x) => x.url.split('?')[0] !== url.split('?')[0])].slice(0, 12)))
  } catch { /* private window or storage off: no list, nothing breaks */ }
}

export function recentPages(): Page[] {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(v) ? v.filter((x) => typeof x?.url === 'string' && typeof x?.label === 'string') : []
  } catch {
    return []
  }
}

/** The star is filled when the page on screen is a favourite. */
export function isFavourite(favourites: Page[], current: Page | null): boolean {
  return !!current && favourites.some((f) => f.url.split('?')[0] === current.url.split('?')[0])
}
