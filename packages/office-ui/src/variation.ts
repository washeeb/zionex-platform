import { look, type LookKey } from '@washeeb/zionex-tokens'

/**
 * A product's variation of the one ZionEX look. Every product has the same shell, search, portal, lists and forms; a
 * variation changes what makes it its own: the colours (from the tokens), the menu band, the tile palette and texture,
 * the names it uses (Business Portal, Church Portal…), which menu look a person starts with, and the artwork.
 */
export interface Artwork { mark: string; markFlat: string; markMono: string; logo: string; logoDark: string; logoMono: string; loader: string }

export interface Variation {
  key: LookKey
  /** The full product name, e.g. "ZionEX Zoe". */
  name: string
  /** The word after ZionEX, e.g. "Zoe"; shown beside the lettermark. */
  short: string
  /** The product colour: buttons, links and selections when the organisation chose none. */
  colour: string
  /** The light shade, for the product colour written on dark backgrounds. */
  light: string
  /** A highlight (the current menu item's line, tile edges); the product colour when the product has none. */
  highlight: string
  /** The menu band (across the top) or rail (at the side). `null` = a dark shade of the organisation's colour. */
  band: string | null
  /** Colours for portal tiles, in order. */
  tiles: string[]
  /** The tiles' texture: the Suite's diagonal weave, or Zoe's stained glass. */
  texture: 'weave' | 'glass'
  /** The start page's name. */
  portal: string
  /** What the organisation is called in sentences: "company", "church". */
  organisation: string
  /** The menu look a person starts with (each person can switch). */
  defaultLook: 'top' | 'side'
  /** What the record search looks through, for its placeholder. */
  searchHint: string
  artwork: Artwork
}

type Own = Partial<Omit<Variation, 'key' | 'artwork'>>

const OWN: Partial<Record<LookKey, Own>> = {
  suite: {
    tiles: ['#2e7d5b', '#c66a2b', '#b5475f', '#5a6b86', '#2a6fb0', '#7a55c4', '#8a6d1f', '#38797a'],
    texture: 'weave', portal: 'Business Portal', organisation: 'company', defaultLook: 'top', searchHint: 'pages, customers, products',
  },
  zoe: {
    // Sky blue on slate and gold first (the product's own, owner 2026-12-13: "Calm Slate"), then the jewel colours of a
    // church window.
    band: 'linear-gradient(135deg, #0C4A6E 0%, #0F172A 60%, #031E4C 100%)',
    tiles: ['#0369A1', '#1E3A8A', '#8A6D1F', '#9F1239', '#0F766E', '#4C3A8F', '#B5475F', '#2E5D3A'],
    texture: 'glass', portal: 'Church Portal', organisation: 'church', defaultLook: 'side', searchHint: 'pages, people, places',
  },
}

/** The variation for a product or edition, with its artwork (the app imports only its own: `@washeeb/zionex-tokens/artwork/<key>`). */
export function variation(key: LookKey, artwork: Artwork): Variation {
  const t = look(key)
  const own = OWN[key] ?? {}
  return {
    key,
    name: t.name,
    short: t.name.replace(/^ZionEX\s*/, '') || 'Suite',
    colour: t.accent,
    light: t.light,
    highlight: t.gold ?? t.accent,
    band: null,
    tiles: OWN.suite!.tiles!,
    texture: 'weave',
    portal: 'Business Portal',
    organisation: 'company',
    defaultLook: 'top',
    searchHint: 'pages and records',
    ...own,
    artwork,
  }
}
