import { Button, CounterBadge, makeStyles, mergeClasses, Popover, PopoverSurface, PopoverTrigger, Text, tokens, Tooltip } from '@fluentui/react-components'
import { ChevronDownRegular, HistoryRegular, HomeFilled, StarFilled, StarRegular, TaskListSquareLtrRegular } from '@fluentui/react-icons'
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { AreaIcon, Artwork, ProductLogo } from '../Artwork.js'
import { tabOf, type Menu } from '../menu.js'
import { href, linkClick, navigate } from '../nav.js'
import { isFavourite, type Page } from '../recent.js'
import { menuShade, onColor } from '../theme.js'
import type { Variation } from '../variation.js'
import { AreaPanel, CreateMenu, FavouritesMenu, RecentMenu, type Look } from './Menus.js'
import { Search, type SearchAction, type SearchResult } from './Search.js'

const PHONE = '(max-width: 760px)'

const useStyles = makeStyles({
  root: { display: 'flex', height: '100%', minHeight: 0, backgroundColor: tokens.colorNeutralBackground2 },
  column: { flexDirection: 'column' },
  // The white band: the organisation (home on click) with "Powered by" under it, the search, then the tools.
  top: {
    display: 'grid', gridTemplateColumns: 'minmax(120px, 1fr) minmax(200px, 560px) minmax(120px, 1fr)', alignItems: 'center', gap: '16px',
    flex: '0 0 56px', height: '56px', padding: '0 16px', boxSizing: 'border-box', backgroundColor: tokens.colorNeutralBackground1,
    borderBottom: `1px solid ${tokens.colorNeutralStroke2}`,
    [`@media ${PHONE}`]: { gridTemplateColumns: 'minmax(0, 34%) minmax(88px, 1fr) auto', gap: '8px', padding: '0 8px' },
  },
  brandCol: { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', minWidth: 0, justifySelf: 'start', maxWidth: '100%' },
  brand: { display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, maxWidth: '100%', cursor: 'pointer', background: 'none', border: 'none', padding: 0, color: 'inherit', font: 'inherit', textDecorationLine: 'none' },
  orgLogo: { height: '30px', maxWidth: '140px', objectFit: 'contain' },
  powered: {
    display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: tokens.fontSizeBase100, lineHeight: '14px', color: tokens.colorNeutralForeground3,
    whiteSpace: 'nowrap', [`@media ${PHONE}`]: { display: 'none' },
  },
  right: { display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '4px', minWidth: 0 },
  // The coloured band (menu across the top).
  bar: { display: 'flex', alignItems: 'stretch', flex: '0 0 42px', height: '42px', padding: '0 8px', overflowX: 'auto', scrollbarWidth: 'none' },
  tab: {
    height: '42px', borderRadius: 0, color: 'inherit', fontWeight: tokens.fontWeightSemibold, whiteSpace: 'nowrap', minWidth: 'auto', flexShrink: 0,
    ':hover': { color: 'inherit', backgroundColor: 'rgba(255,255,255,.12)' }, ':hover:active': { color: 'inherit', backgroundColor: 'rgba(255,255,255,.18)' },
  },
  current: { boxShadow: 'inset 0 -3px 0 var(--zx-indicator)', backgroundColor: 'rgba(255,255,255,.10)' },
  badged: { position: 'relative', display: 'inline-flex' },
  badgeHost: { overflow: 'visible' },
  counter: { position: 'absolute', top: '-8px', right: '-12px' },
  sep: { width: '1px', margin: '10px 6px', backgroundColor: 'currentColor', opacity: 0.3, flex: '0 0 1px' },
  panel: { width: 'min(880px, calc(100vw - 32px))', maxHeight: '70vh', overflowY: 'auto', padding: '12px' },
  // The rail (menu at the side).
  rail: { flex: '0 0 88px', display: 'flex', flexDirection: 'column', overflowY: 'auto', scrollbarWidth: 'none' },
  railMark: { display: 'grid', placeItems: 'center', height: '64px', flex: '0 0 64px', border: 'none', background: 'none', cursor: 'pointer', padding: 0,
    ':focus-visible': { outline: '2px solid currentColor', outlineOffset: '-4px' } },
  item: {
    display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '4px', minHeight: '62px', width: '100%', flexShrink: 0,
    padding: '8px 4px', border: 'none', background: 'none', color: 'inherit', cursor: 'pointer', font: 'inherit', fontSize: tokens.fontSizeBase200,
    textAlign: 'center', lineHeight: '1.15', ':hover': { backgroundColor: 'rgba(255,255,255,.12)' },
    ':focus-visible': { outline: '2px solid currentColor', outlineOffset: '-4px' },
  },
  create: { minHeight: '64px' },
  railCurrent: { backgroundColor: 'rgba(255,255,255,.16)', boxShadow: 'inset 3px 0 0 var(--zx-indicator)' },
  railSep: { display: 'block', height: '1px', margin: '4px 14px', backgroundColor: 'currentColor', opacity: 0.25, flex: '0 0 1px' },
  icon: { fontSize: '24px', display: 'block' },
  railPanel: { boxSizing: 'border-box', width: 'min(320px, calc(100vw - 96px))', maxHeight: '80vh', overflowY: 'auto', padding: '10px' },
  railPanelTitle: { display: 'block', padding: '4px 8px 6px', fontSize: tokens.fontSizeBase400, fontWeight: tokens.fontWeightSemibold },
  col: { flex: '1 1 auto', display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0 },
  sideTop: { gridTemplateColumns: 'minmax(0, auto) minmax(200px, 1fr) auto', [`@media ${PHONE}`]: { gridTemplateColumns: 'minmax(0, 34%) minmax(88px, 1fr) auto' } },
  // Notices keep their own height; the page below scrolls (a squeezed notice would spill over the page).
  banners: { flex: '0 0 auto', maxHeight: '40vh', overflowY: 'auto' },
  main: { flex: '1 1 auto', display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0 },
  hideSmall: { [`@media ${PHONE}`]: { display: 'none' } },
})

function usePhone(): boolean {
  const q = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(PHONE) : null
  const [phone, setPhone] = useState(() => q?.matches ?? false)
  useEffect(() => {
    if (!q) return
    const on = () => setPhone(q.matches)
    q.addEventListener('change', on)
    return () => q.removeEventListener('change', on)
  }, [q])
  return phone
}

export interface ShellProps {
  variation: Variation
  /** The menu look this person chose; a phone always has the menu across the top (no room for a rail). */
  look: Look
  /** The organisation using the product (company, church): its name, logo and colour lead; the product says "Powered by". */
  org: { name: string; logo?: string | null; colour?: string | null; menuColour?: string | null }
  dark: boolean
  menu: Menu
  /** The page on screen (without the app's base). */
  path: string
  /** The page's own label, for Favourites; null on pages outside the menu. */
  page: Page | null
  todo?: { count: number; url: string } | null
  favourites: Page[]
  onFavourite: (page: Page) => Promise<unknown>
  searchRecords?: (q: string, signal: AbortSignal) => Promise<SearchResult[]>
  searchActions?: SearchAction[]
  /** Tools in the top bar, left to right (the place picker, calculator, bell, the person's menu). */
  tools: ReactNode
  /** Notices above every page (licence, support signed in…). */
  banners?: ReactNode
  children: ReactNode
}

/**
 * The ZionEX back office's frame, in the product's variation. Two looks, as in the ZionEX Suite: the menu areas on a
 * coloured band across the top, each dropping its pages down in columns; or a coloured rail at the side, each area an
 * icon with its name, opening its pages beside the rail. Home, To-do, Recent and Favourites come first in both.
 */
export function Shell(p: ShellProps) {
  const s = useStyles()
  const phone = usePhone()
  const look: Look = phone ? 'top' : p.look
  const [open, setOpen] = useState<string | null>(null)
  const band = p.variation.band ?? p.org.menuColour ?? menuShade(p.org.colour ?? p.variation.colour)
  const ink = p.variation.band ? '#ffffff' : onColor(band)
  const current = tabOf(p.menu, p.path)
  const atHome = p.path === '/'
  const atTodo = !!p.todo && p.path === p.todo.url
  const barRef = useRef<HTMLElement>(null)
  // The current area stays in view on a narrow band (the band scrolls sideways).
  useEffect(() => { barRef.current?.querySelector<HTMLElement>('[aria-current="page"]')?.scrollIntoView?.({ block: 'nearest', inline: 'center' }) }, [current, look])
  const bandStyle = { background: band, color: ink, '--zx-indicator': p.variation.highlight } as CSSProperties

  const orgBlock = (
    <div className={s.brandCol}>
      <a className={s.brand} href={href('/')} onClick={(e) => linkClick(e, '/')} aria-label={`${p.org.name}: ${p.variation.portal}`}>
        {p.org.logo ? <img className={s.orgLogo} src={p.org.logo} alt="" /> : null}
        <Text weight="semibold" size={400} truncate wrap={false} className={p.org.logo ? s.hideSmall : undefined}>{p.org.name}</Text>
      </a>
      <span className={s.powered}>Powered by <ProductLogo variation={p.variation} dark={p.dark} height={11} /></span>
    </div>
  )
  const search = <Search menu={p.menu} records={p.searchRecords} actions={p.searchActions} hint={p.variation.searchHint} />
  const favStar = isFavourite(p.favourites, p.page) ? <StarFilled /> : <StarRegular />

  if (look === 'top') {
    return (
      <div className={mergeClasses(s.root, s.column)} data-product={p.variation.key} data-look="top">
        <header className={s.top}>
          {orgBlock}
          {search}
          <div className={s.right}>
            <span className={s.hideSmall}><CreateMenu menu={p.menu} /></span>
            {p.tools}
          </div>
        </header>
        <nav ref={barRef} className={s.bar} style={bandStyle} aria-label="Menu">
          <Tooltip content={p.variation.portal} relationship="label">
            <Button appearance="transparent" className={mergeClasses(s.tab, atHome && s.current)} icon={<HomeFilled />} onClick={() => navigate('/')}
              aria-current={atHome ? 'page' : undefined} />
          </Tooltip>
          {p.todo && (
            <Tooltip content={p.todo.count ? `To-do: ${p.todo.count} waiting for you` : 'To-do'} relationship="label">
              <Button appearance="transparent" className={mergeClasses(s.tab, s.badgeHost, atTodo && s.current)} aria-current={atTodo ? 'page' : undefined}
                onClick={() => navigate(p.todo!.url)}
                icon={<span className={s.badged}><TaskListSquareLtrRegular />{p.todo.count > 0 && <CounterBadge className={s.counter} count={p.todo.count} overflowCount={99} size="small" color="danger" />}</span>} />
            </Tooltip>
          )}
          <RecentMenu trigger={<Tooltip content="Recent pages" relationship="label"><Button appearance="transparent" className={s.tab} icon={<HistoryRegular />} /></Tooltip>} />
          <FavouritesMenu favourites={p.favourites} current={p.page} onToggle={p.onFavourite}
            trigger={<Tooltip content="Favourites" relationship="label"><Button appearance="transparent" className={s.tab} icon={favStar} /></Tooltip>} />
          <span className={s.sep} aria-hidden />
          {p.menu.tabs.map((t) => (
            <Popover key={t.label} open={open === t.label} onOpenChange={(_, d) => setOpen(d.open ? t.label : null)} positioning="below-start" trapFocus>
              <PopoverTrigger disableButtonEnhancement>
                <Button appearance="transparent" className={mergeClasses(s.tab, current === t.label && s.current)} icon={<ChevronDownRegular />} iconPosition="after"
                  aria-current={current === t.label ? 'page' : undefined}>{t.label}</Button>
              </PopoverTrigger>
              <PopoverSurface className={s.panel}><AreaPanel tab={t} path={p.path} onPick={() => setOpen(null)} /></PopoverSurface>
            </Popover>
          ))}
        </nav>
        {p.banners && <div className={s.banners}>{p.banners}</div>}
        <main className={s.main} data-zx-main>{p.children}</main>
      </div>
    )
  }

  return (
    <div className={s.root} data-product={p.variation.key} data-look="side">
      <nav ref={barRef} className={s.rail} style={bandStyle} aria-label="Menu">
        <button type="button" className={s.railMark} onClick={() => navigate('/')} aria-label={`${p.variation.portal}`} title={p.variation.portal}>
          <Artwork svg={p.variation.artwork.mark} height={40} />
        </button>
        <CreateMenu menu={p.menu} trigger={
          <button type="button" className={mergeClasses(s.item, s.create)} style={{ backgroundColor: 'rgba(255,255,255,.10)' }}>
            <AreaIcon label="Create" className={s.icon} />Create
          </button>} />
        <button type="button" className={mergeClasses(s.item, atHome && s.railCurrent)} onClick={() => navigate('/')} aria-current={atHome ? 'page' : undefined}>
          <AreaIcon label="Home" className={s.icon} />Portal
        </button>
        {p.todo && (
          <button type="button" className={mergeClasses(s.item, atTodo && s.railCurrent)} onClick={() => navigate(p.todo!.url)} aria-current={atTodo ? 'page' : undefined}
            aria-label={p.todo.count ? `To-do, ${p.todo.count} waiting for you` : 'To-do'}>
            <span className={s.badged}><AreaIcon label="To-do" className={s.icon} />{p.todo.count > 0 && <CounterBadge className={s.counter} count={p.todo.count} overflowCount={99} size="small" color="danger" />}</span>To-do
          </button>
        )}
        <RecentMenu beside trigger={<button type="button" className={s.item}><HistoryRegular className={s.icon} aria-hidden />Recent</button>} />
        <FavouritesMenu beside favourites={p.favourites} current={p.page} onToggle={p.onFavourite}
          trigger={<button type="button" className={s.item}><span className={s.icon} aria-hidden>{favStar}</span>Favourites</button>} />
        <span className={s.railSep} aria-hidden />
        {p.menu.tabs.map((t) => (
          <Popover key={t.label} open={open === t.label} onOpenChange={(_, d) => setOpen(d.open ? t.label : null)} positioning="after-top" trapFocus>
            <PopoverTrigger disableButtonEnhancement>
              <button type="button" className={mergeClasses(s.item, current === t.label && s.railCurrent)} aria-current={current === t.label ? 'page' : undefined}>
                <AreaIcon icon={t.icon} label={t.label} className={s.icon} />{t.label}
              </button>
            </PopoverTrigger>
            <PopoverSurface className={s.railPanel}>
              <Text className={s.railPanelTitle}>{t.label}</Text>
              <AreaPanel tab={t} path={p.path} narrow onPick={() => setOpen(null)} />
            </PopoverSurface>
          </Popover>
        ))}
      </nav>
      <div className={s.col}>
        <header className={mergeClasses(s.top, s.sideTop)}>
          {orgBlock}
          {search}
          <div className={s.right}>{p.tools}</div>
        </header>
        {p.banners && <div className={s.banners}>{p.banners}</div>}
        <main className={s.main} data-zx-main>{p.children}</main>
      </div>
    </div>
  )
}
