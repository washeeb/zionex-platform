import {
  Button, Checkbox, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, makeStyles, Menu, MenuDivider, MenuGroup,
  MenuGroupHeader, MenuItem, MenuItemCheckbox, MenuItemRadio, MenuList, MenuPopover, MenuTrigger, mergeClasses, SearchBox, Text, tokens,
} from '@fluentui/react-components'
import {
  ArrowDownRegular, ArrowLeftRegular, ArrowResetRegular, ArrowRightRegular, ArrowUpRegular, ChevronDownRegular, EyeOffRegular,
  LayoutColumnThreeRegular, MoreHorizontalRegular, PersonEditRegular,
} from '@fluentui/react-icons'
import { useMemo, useState, type ReactNode } from 'react'
import { AreaIcon } from '../Artwork.js'
import { flatMenu, tabOf, type Menu as MenuData } from '../menu.js'
import { href, linkClick } from '../nav.js'
import type { Variation } from '../variation.js'

/** Which panels show, in which column and order, and the tiles chosen: kept per person by the app's server. */
export type Placed = { id: string; col: number; hidden: boolean }
export type Tile = { url: string; label: string }
export type PortalLayout = { cols: 2 | 3; panels: Placed[]; tiles: Tile[] }

/** The standard portal for these panels (each with its column in a three-column layout). */
export function standardLayout(panels: { id: string; col: number }[], cols: 2 | 3 = 3): PortalLayout {
  return { cols, panels: panels.map((p) => ({ id: p.id, col: Math.min(p.col, cols - 1), hidden: false })), tiles: [] }
}

/** What the server kept, made whole: unknown panels dropped, missing ones added where the standard portal has them. */
export function normalize(saved: Partial<PortalLayout> | null | undefined, standard: { id: string; col: number }[]): PortalLayout {
  const cols: 2 | 3 = saved?.cols === 2 ? 2 : 3
  const known = new Set(standard.map((p) => p.id))
  const seen = new Set<string>()
  const panels: Placed[] = []
  for (const p of saved?.panels ?? []) {
    if (!known.has(p.id) || seen.has(p.id)) continue
    seen.add(p.id)
    panels.push({ id: p.id, col: Math.max(0, Math.min(cols - 1, p.col | 0)), hidden: !!p.hidden })
  }
  for (const p of standardLayout(standard, cols).panels) if (!seen.has(p.id)) panels.push(p)
  return { cols, panels, tiles: (saved?.tiles ?? []).slice(0, 8) }
}

export function column(layout: PortalLayout, col: number): Placed[] {
  return layout.panels.filter((p) => p.col === col && !p.hidden)
}

/** Move a panel to a column, before another panel (or to the end of that column). */
export function move(layout: PortalLayout, id: string, col: number, before: string | null): PortalLayout {
  const moving = layout.panels.find((p) => p.id === id)
  if (!moving) return layout
  const rest = layout.panels.filter((p) => p.id !== id)
  const placed = { ...moving, col: Math.max(0, Math.min(layout.cols - 1, col)) }
  let at = before ? rest.findIndex((p) => p.id === before) : -1
  if (at < 0) {
    const last = rest.map((p, i) => [p, i] as const).filter(([p]) => p.col === placed.col).pop()
    at = last ? last[1] + 1 : rest.length
  }
  return { ...layout, panels: [...rest.slice(0, at), placed, ...rest.slice(at)] }
}

/** One step for the keyboard: up or down within the column, or to the next column left or right. */
export function nudge(layout: PortalLayout, id: string, dir: 'up' | 'down' | 'left' | 'right'): PortalLayout {
  const p = layout.panels.find((x) => x.id === id)
  if (!p) return layout
  if (dir === 'left' || dir === 'right') return move(layout, id, p.col + (dir === 'left' ? -1 : 1), null)
  const col = column(layout, p.col)
  const i = col.findIndex((x) => x.id === id)
  if (dir === 'up') return i > 0 ? move(layout, id, p.col, col[i - 1].id) : layout
  return i < col.length - 1 ? move(layout, id, p.col, col[i + 2]?.id ?? null) : layout
}

export function withCols(layout: PortalLayout, cols: 2 | 3): PortalLayout {
  return { ...layout, cols, panels: layout.panels.map((p) => ({ ...p, col: Math.min(p.col, cols - 1) })) }
}

/** "Good morning, Ama" by the clock of the computer. */
export function greeting(name: string, now = new Date()): string {
  const h = now.getHours()
  return `${h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'}, ${name.split(' ')[0]}`
}

const useStyles = makeStyles({
  head: { display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', marginBottom: '14px' },
  title: { fontSize: '22px', lineHeight: '28px', fontWeight: tokens.fontWeightSemibold, margin: 0 },
  sub: { color: tokens.colorNeutralForeground3, display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' },
  tools: { display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' },
  grid: { display: 'grid', gap: '16px', alignItems: 'start', '@media (max-width: 1100px)': { gridTemplateColumns: '1fr !important' } },
  col: { display: 'grid', gap: '16px', minWidth: 0, minHeight: '80px', alignContent: 'start' },
  panel: {
    backgroundColor: tokens.colorNeutralBackground1, borderRadius: tokens.borderRadiusXLarge, boxShadow: tokens.shadow4,
    border: `1px solid ${tokens.colorNeutralStroke2}`, minWidth: 0, overflow: 'hidden',
  },
  grab: { display: 'flex', justifyContent: 'center', height: '10px', cursor: 'grab', color: tokens.colorNeutralForeground4, ':hover': { color: tokens.colorNeutralForeground2 } },
  grabBar: { width: '28px', height: '3px', borderRadius: '2px', backgroundColor: 'currentColor', marginTop: '4px' },
  panelHead: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', padding: '2px 8px 0 16px' },
  panelTitle: { fontSize: tokens.fontSizeBase400, fontWeight: tokens.fontWeightSemibold, padding: '6px 0', margin: 0 },
  panelBody: { padding: '6px 16px 16px' },
  tiles: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: '12px' },
  tile: {
    display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '8px', minHeight: '92px', padding: '12px',
    borderRadius: tokens.borderRadiusXLarge, color: '#ffffff', textDecorationLine: 'none', textAlign: 'center', fontWeight: tokens.fontWeightSemibold,
    boxShadow: tokens.shadow4, transitionProperty: 'transform, box-shadow', transitionDuration: '.15s',
    ':hover': { transform: 'translateY(-2px)', boxShadow: tokens.shadow16, color: '#ffffff' }, ':focus-visible': { outline: `3px solid ${tokens.colorStrokeFocus2}` },
  },
  tileIcon: { fontSize: '28px' },
  remRow: {
    display: 'flex', alignItems: 'baseline', gap: '10px', padding: '6px 0 6px 12px', borderLeft: '3px solid var(--zx-s2)', textDecorationLine: 'none',
    color: tokens.colorNeutralForeground1, borderRadius: '2px', ':hover': { backgroundColor: tokens.colorNeutralBackground1Hover },
  },
  urgent: { borderLeftColor: 'var(--zx-bad)' },
  remCount: { fontSize: '20px', fontWeight: tokens.fontWeightBold, lineHeight: '1.1', fontVariantNumeric: 'tabular-nums', minWidth: '28px', textAlign: 'right' },
  remLabel: { color: tokens.colorBrandForeground1 },
  remList: { display: 'grid', gap: '4px' },
  muted: { color: tokens.colorNeutralForeground3 },
  pick: { display: 'grid', gap: '4px', maxHeight: '50vh', overflowY: 'auto', marginTop: '8px' },
})

export type PanelDef = { id: string; title: string; render: () => ReactNode }

/**
 * The portal (the start page), as the ZionEX Suite's Business Portal: panels in two or three columns that each person
 * arranges (dragged by their handle, or moved from their ⋯ menu with the keyboard), hides and brings back, with tiles
 * they choose. Kept for the person by `onLayout` (null = back to the standard portal).
 */
export function PortalBoard({ variation, sub, tools, panels, layout, onLayout, menu, onChooseTiles }: {
  variation: Variation; sub?: ReactNode; tools?: ReactNode; panels: PanelDef[]; layout: PortalLayout
  onLayout: (l: PortalLayout | null) => void; menu: MenuData; onChooseTiles?: (tiles: Tile[]) => void
}) {
  const s = useStyles()
  const [dragging, setDragging] = useState<string | null>(null)
  const [dropAt, setDropAt] = useState<{ col: number; before: string | null } | null>(null)
  const [picking, setPicking] = useState(false)
  const cols = layout.cols
  const byId = new Map(panels.map((p) => [p.id, p]))
  const template = cols === 3 ? 'minmax(0, 1fr) minmax(0, 1.25fr) minmax(0, 1fr)' : 'minmax(0, 1fr) minmax(0, 1fr)'
  const drop = (col: number) => {
    if (dragging && dropAt) onLayout(move(layout, dragging, col, dropAt.before === dragging ? null : dropAt.before))
    setDragging(null)
    setDropAt(null)
  }
  return (
    <>
      <div className={s.head}>
        <div>
          <h1 className={s.title}>{variation.portal}</h1>
          {sub && <div className={s.sub}>{sub}</div>}
        </div>
        <div className={s.tools}>
          {tools}
          <Menu checkedValues={{ panels: layout.panels.filter((p) => !p.hidden).map((p) => p.id) }}
            onCheckedValueChange={(_, d) => d.name === 'panels' && onLayout({ ...layout, panels: layout.panels.map((p) => ({ ...p, hidden: !d.checkedItems.includes(p.id) })) })}>
            <MenuTrigger disableButtonEnhancement><Button appearance="subtle" icon={<PersonEditRegular />}>Personalize <ChevronDownRegular /></Button></MenuTrigger>
            <MenuPopover>
              <MenuList>
                <MenuGroup>
                  <MenuGroupHeader>Panels on your {variation.portal}</MenuGroupHeader>
                  {layout.panels.filter((p) => byId.has(p.id)).map((p) => <MenuItemCheckbox key={p.id} name="panels" value={p.id}>{byId.get(p.id)!.title}</MenuItemCheckbox>)}
                </MenuGroup>
                {onChooseTiles && <><MenuDivider /><MenuItem onClick={() => setPicking(true)}>Choose tiles…</MenuItem></>}
              </MenuList>
            </MenuPopover>
          </Menu>
          <Menu checkedValues={{ cols: [String(cols)] }} onCheckedValueChange={(_, d) => d.name === 'cols' && onLayout(withCols(layout, d.checkedItems[0] === '2' ? 2 : 3))}>
            <MenuTrigger disableButtonEnhancement><Button appearance="subtle" icon={<LayoutColumnThreeRegular />}>Layout <ChevronDownRegular /></Button></MenuTrigger>
            <MenuPopover>
              <MenuList>
                <MenuGroup>
                  <MenuGroupHeader>Columns</MenuGroupHeader>
                  <MenuItemRadio name="cols" value="3">Three columns</MenuItemRadio>
                  <MenuItemRadio name="cols" value="2">Two columns</MenuItemRadio>
                </MenuGroup>
                <MenuDivider />
                <MenuItem icon={<ArrowResetRegular />} onClick={() => onLayout(null)}>Back to the standard {variation.portal}</MenuItem>
              </MenuList>
            </MenuPopover>
          </Menu>
        </div>
      </div>
      <div className={s.grid} style={{ gridTemplateColumns: template }}>
        {Array.from({ length: cols }, (_, c) => (
          <div key={c} className={mergeClasses(s.col, !!dragging && dropAt?.col === c && dropAt.before === null && 'zx-drop')} aria-label={`Column ${c + 1}`}
            onDragOver={(e) => { if (!dragging) return; e.preventDefault(); if (e.target === e.currentTarget) setDropAt({ col: c, before: null }) }}
            onDrop={(e) => { e.preventDefault(); drop(c) }}>
            {column(layout, c).filter((p) => byId.has(p.id)).map((p, i) => {
              const def = byId.get(p.id)!
              return (
                <section key={p.id} className={mergeClasses(s.panel, 'zx-rise', dragging === p.id && 'zx-dragging', dropAt?.before === p.id && dragging !== p.id && 'zx-drop')}
                  style={{ animationDelay: `${(c * 3 + i) * 40}ms` }} aria-labelledby={`panel-${p.id}`}
                  onDragOver={(e) => {
                    if (!dragging) return
                    e.preventDefault()
                    e.stopPropagation()
                    const r = e.currentTarget.getBoundingClientRect()
                    const list = column(layout, c)
                    setDropAt({ col: c, before: e.clientY > r.top + r.height / 2 ? (list[i + 1]?.id ?? null) : p.id })
                  }}>
                  <div className={s.grab} draggable onDragStart={(e) => { setDragging(p.id); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', p.id) }}
                    onDragEnd={() => { setDragging(null); setDropAt(null) }} title="Drag to move this panel" aria-hidden><span className={s.grabBar} /></div>
                  <div className={s.panelHead}>
                    <h2 id={`panel-${p.id}`} className={s.panelTitle}>{def.title}</h2>
                    <Menu>
                      <MenuTrigger disableButtonEnhancement><Button appearance="subtle" size="small" icon={<MoreHorizontalRegular />} aria-label={`${def.title}: move or hide`} /></MenuTrigger>
                      <MenuPopover>
                        <MenuList>
                          <MenuItem icon={<ArrowUpRegular />} onClick={() => onLayout(nudge(layout, p.id, 'up'))}>Move up</MenuItem>
                          <MenuItem icon={<ArrowDownRegular />} onClick={() => onLayout(nudge(layout, p.id, 'down'))}>Move down</MenuItem>
                          {c > 0 && <MenuItem icon={<ArrowLeftRegular />} onClick={() => onLayout(nudge(layout, p.id, 'left'))}>Move to the left column</MenuItem>}
                          {c < cols - 1 && <MenuItem icon={<ArrowRightRegular />} onClick={() => onLayout(nudge(layout, p.id, 'right'))}>Move to the right column</MenuItem>}
                          <MenuDivider />
                          <MenuItem icon={<EyeOffRegular />} onClick={() => onLayout({ ...layout, panels: layout.panels.map((x) => (x.id === p.id ? { ...x, hidden: true } : x)) })}>Hide (Personalize brings it back)</MenuItem>
                        </MenuList>
                      </MenuPopover>
                    </Menu>
                  </div>
                  <div className={s.panelBody}>{def.render()}</div>
                </section>
              )
            })}
          </div>
        ))}
      </div>
      {picking && onChooseTiles && <TilePicker menu={menu} chosen={layout.tiles} onSave={(t) => { onChooseTiles(t); setPicking(false) }} onCancel={() => setPicking(false)} />}
    </>
  )
}

/** Tiles: big coloured shortcuts in the product's palette and texture (the Suite's weave, Zoe's stained glass). */
export function Tiles({ variation, menu, tiles, fallback = [] }: { variation: Variation; menu: MenuData; tiles: Tile[]; fallback?: string[] }) {
  const s = useStyles()
  const pages = flatMenu(menu)
  const open = (url: string) => pages.find((p) => p.url.split('?')[0] === url.split('?')[0])
  const shown = tiles.length ? tiles.filter((t) => open(t.url))
    : fallback.map((u) => open(u)).filter((p): p is NonNullable<typeof p> => !!p).slice(0, 6).map((p) => ({ url: p.url, label: p.label }))
  if (!shown.length) return <Text className={s.muted}>Choose tiles under Personalize.</Text>
  return (
    <div className={s.tiles}>
      {shown.map((t, i) => {
        const tab = menu.tabs.find((x) => x.label === tabOf(menu, t.url))
        return (
          <a key={t.url} className={mergeClasses(s.tile, 'zx-tile')} data-texture={variation.texture} style={{ backgroundColor: variation.tiles[i % variation.tiles.length] }}
            href={href(t.url)} onClick={(e) => linkClick(e, t.url)}>
            <AreaIcon icon={tab?.icon} label={tab?.label ?? 'More'} className={s.tileIcon} />{t.label}
          </a>
        )
      })}
    </div>
  )
}

export type Reminder = { label: string; count: number; url: string; urgent?: boolean }

/** Reminders: what waits for the person, urgent first; nothing waiting says so. */
export function Reminders({ items, empty = 'Nothing is waiting for you.' }: { items: Reminder[]; empty?: string }) {
  const s = useStyles()
  const waiting = items.filter((r) => r.count > 0).sort((a, b) => Number(!!b.urgent) - Number(!!a.urgent))
  if (!waiting.length) return <Text className={s.muted}>{empty}</Text>
  return (
    <div className={s.remList}>
      {waiting.map((r) => (
        <a key={r.url + r.label} className={mergeClasses(s.remRow, r.urgent && s.urgent)} href={href(r.url)} onClick={(e) => linkClick(e, r.url)}>
          <span className={s.remCount}>{r.count.toLocaleString('en-GB')}</span><span className={s.remLabel}>{r.label}</span>
        </a>
      ))}
    </div>
  )
}

/** Personalize → Choose tiles: up to 8 pages of the menu, in the order ticked. */
function TilePicker({ menu, chosen, onSave, onCancel }: { menu: MenuData; chosen: Tile[]; onSave: (t: Tile[]) => void; onCancel: () => void }) {
  const s = useStyles()
  const [picked, setPicked] = useState<Tile[]>(chosen)
  const [q, setQ] = useState('')
  const pages = useMemo(() => flatMenu(menu).filter((p) => `${p.label} ${p.where}`.toLowerCase().includes(q.toLowerCase())), [menu, q])
  const has = (url: string) => picked.some((t) => t.url === url)
  return (
    <Dialog open onOpenChange={(_, d) => !d.open && onCancel()}>
      <DialogSurface>
        <DialogBody>
          <DialogTitle>Choose tiles</DialogTitle>
          <DialogContent>
            <Text>Up to 8 pages, in the order you tick them ({picked.length} chosen).</Text>
            <SearchBox value={q} onChange={(_, d) => setQ(d.value)} placeholder="Find a page" style={{ width: '100%', marginTop: 8 }} />
            <div className={s.pick}>
              {pages.map((p) => (
                <Checkbox key={p.url} label={`${p.label} · ${p.where}`} checked={has(p.url)} disabled={!has(p.url) && picked.length >= 8}
                  onChange={(_, d) => setPicked(d.checked ? [...picked, { url: p.url, label: p.label }] : picked.filter((t) => t.url !== p.url))} />
              ))}
            </div>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setPicked([])}>Clear</Button>
            <Button onClick={onCancel}>Cancel</Button>
            <Button appearance="primary" onClick={() => onSave(picked)}>Save</Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  )
}
