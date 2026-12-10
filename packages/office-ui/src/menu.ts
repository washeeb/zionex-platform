/**
 * The menu an app's server sends for the person signed in (only what they may open), in the ZionEX shape: areas
 * (Structure, People…), each with sections and headed groups of pages; and "Create" for the things they may add.
 */
export type MenuItem = { label: string; url: string; badge?: number | string | null; words?: string[] }
export type MenuGroup = { label: string; items: MenuItem[] }
export type MenuSection = { label: string; groups: MenuGroup[] }
export type MenuTab = { label: string; icon?: string; sections: MenuSection[] }
export type Menu = { tabs: MenuTab[]; create: MenuGroup[] }

export type FoundPage = { label: string; url: string; where: string; words: string[] }

/** Every page of the menu once, with where it is ("Structure › Places"). */
export function flatMenu(menu: Menu): FoundPage[] {
  const seen = new Set<string>()
  const out: FoundPage[] = []
  for (const t of menu.tabs) {
    for (const s of t.sections) {
      for (const g of s.groups) {
        for (const i of g.items) {
          if (seen.has(i.url)) continue
          seen.add(i.url)
          out.push({ label: i.label, url: i.url, where: [t.label, s.label !== t.label ? s.label : '', g.label].filter(Boolean).join(' › '), words: i.words ?? [] })
        }
      }
    }
  }
  return out
}

/** Pages whose name, place or other words start with what was typed (each word), best first. */
export function findPages(menu: Menu, q: string, limit = 8): FoundPage[] {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length || q.trim().length < 2) return []
  const score = (p: FoundPage) => {
    const hay = [p.label, p.where, ...p.words].join(' ').toLowerCase()
    const tokens = hay.split(/[\s›/&,()-]+/).filter(Boolean)
    if (!words.every((w) => tokens.some((t) => t.startsWith(w)) || hay.includes(w))) return -1
    return (p.label.toLowerCase().startsWith(words[0]) ? 2 : 0) + (p.label.toLowerCase().includes(q.toLowerCase()) ? 1 : 0)
  }
  return flatMenu(menu).map((p) => [p, score(p)] as const).filter(([, s]) => s >= 0).sort((a, b) => b[1] - a[1]).slice(0, limit).map(([p]) => p)
}

/** The area a page belongs to (for the current area's mark in the menu). */
export function tabOf(menu: Menu, path: string): string | null {
  const clean = path.split('?')[0]
  let best: { label: string; len: number } | null = null
  for (const t of menu.tabs) {
    for (const s of t.sections) for (const g of s.groups) for (const i of g.items) {
      const u = i.url.split('?')[0]
      if ((clean === u || clean.startsWith(u + '/')) && (!best || u.length > best.len)) best = { label: t.label, len: u.length }
    }
  }
  return best?.label ?? null
}

/** The page's own label in the menu, for Recent and Favourites. */
export function labelOf(menu: Menu, path: string): string | null {
  const clean = path.split('?')[0]
  return flatMenu(menu).find((p) => p.url.split('?')[0] === clean)?.label ?? null
}
