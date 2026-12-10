import {
  Avatar, Button, CounterBadge, makeStyles, Menu, MenuDivider, MenuGroup, MenuGroupHeader, MenuItem, MenuItemRadio, MenuList, MenuPopover,
  MenuTrigger, mergeClasses, Popover, PopoverSurface, PopoverTrigger, Text, tokens, Tooltip,
} from '@fluentui/react-components'
import { AddRegular, ArrowExitRegular, PersonRegular, PersonSupportRegular, StarAddRegular, StarDismissRegular, StarOffRegular } from '@fluentui/react-icons'
import { useState, type ReactElement, type ReactNode } from 'react'
import type { Menu as MenuData, MenuTab } from '../menu.js'
import { href, linkClick, navigate } from '../nav.js'
import { recentPages, type Page } from '../recent.js'

const useStyles = makeStyles({
  cols: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: '6px 20px', padding: '4px' },
  narrow: { gridTemplateColumns: '1fr' },
  section: { display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 },
  h: { fontSize: tokens.fontSizeBase300, fontWeight: tokens.fontWeightSemibold, color: tokens.colorBrandForeground1, padding: '6px 8px 2px' },
  g: { fontSize: tokens.fontSizeBase200, fontWeight: tokens.fontWeightSemibold, color: tokens.colorNeutralForeground3, padding: '6px 8px 0', textTransform: 'uppercase', letterSpacing: '.04em' },
  a: {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', padding: '5px 8px', borderRadius: tokens.borderRadiusMedium,
    color: tokens.colorNeutralForeground1, textDecorationLine: 'none', fontSize: tokens.fontSizeBase300,
    ':hover': { backgroundColor: tokens.colorNeutralBackground1Hover, color: tokens.colorNeutralForeground1Hover },
    ':focus-visible': { outline: `2px solid ${tokens.colorStrokeFocus2}` },
  },
  here: { backgroundColor: tokens.colorNeutralBackground1Selected, fontWeight: tokens.fontWeightSemibold },
  surface: { width: '320px', maxWidth: 'calc(100vw - 24px)', maxHeight: '70vh', overflowY: 'auto', padding: '10px' },
  title: { display: 'block', padding: '2px 8px 8px', fontWeight: tokens.fontWeightSemibold, fontSize: tokens.fontSizeBase400 },
  row: { display: 'flex', alignItems: 'center', gap: '4px', borderRadius: tokens.borderRadiusMedium, ':hover': { backgroundColor: tokens.colorNeutralBackground1Hover } },
  link: {
    flex: '1 1 auto', minWidth: 0, display: 'block', padding: '7px 8px', color: tokens.colorNeutralForeground1, textDecorationLine: 'none',
    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', ':focus-visible': { outline: `2px solid ${tokens.colorStrokeFocus2}` },
  },
  empty: { display: 'block', padding: '4px 8px 8px', color: tokens.colorNeutralForeground3 },
  foot: { borderTop: `1px solid ${tokens.colorNeutralStroke2}`, marginTop: '6px', paddingTop: '6px' },
  error: { display: 'block', padding: '4px 8px', color: tokens.colorPaletteRedForeground1 },
})

/** The pages of one menu area, in its sections and headed groups, as columns (a drop-down at the top, a fly-out at the side). */
export function AreaPanel({ tab, path, onPick, narrow = false }: { tab: MenuTab; path: string; onPick: () => void; narrow?: boolean }) {
  const s = useStyles()
  return (
    <nav className={mergeClasses(s.cols, narrow && s.narrow)} aria-label={tab.label}>
      {tab.sections.map((sec) => (
        <div key={sec.label} className={s.section}>
          {tab.sections.length > 1 && <Text className={s.h}>{sec.label}</Text>}
          {sec.groups.map((g, gi) => (
            <div key={`${g.label}-${gi}`} className={s.section}>
              {g.label && <Text className={s.g}>{g.label}</Text>}
              {g.items.map((i) => {
                const here = path === i.url.split('?')[0]
                return (
                  <a key={i.url} className={mergeClasses(s.a, here && s.here)} href={href(i.url)} aria-current={here ? 'page' : undefined}
                    onClick={(e) => { linkClick(e, i.url); if (!e.ctrlKey && !e.metaKey) onPick() }}>
                    <span>{i.label}</span>
                    {!!i.badge && <CounterBadge count={Number(i.badge) || 0} overflowCount={99} size="small" appearance="filled" color="danger" />}
                  </a>
                )
              })}
            </div>
          ))}
        </div>
      ))}
    </nav>
  )
}

/** "Create": whatever this person may add, grouped as in the menu. */
export function CreateMenu({ menu, trigger }: { menu: MenuData; trigger?: ReactElement }) {
  if (!menu.create.length) return null
  return (
    <Menu positioning={trigger ? 'after-top' : 'below-end'}>
      <MenuTrigger disableButtonEnhancement>{trigger ?? <Button appearance="primary" icon={<AddRegular />}>Create</Button>}</MenuTrigger>
      <MenuPopover style={{ maxHeight: '70vh', overflowY: 'auto' }}>
        <MenuList>
          {menu.create.map((g) => (
            <MenuGroup key={g.label}>
              <MenuGroupHeader>{g.label}</MenuGroupHeader>
              {g.items.map((i) => <MenuItem key={i.url} onClick={() => navigate(i.url)}>{i.label}</MenuItem>)}
            </MenuGroup>
          ))}
        </MenuList>
      </MenuPopover>
    </Menu>
  )
}

/** "Recent" (the clock): the pages opened lately in this browser, newest first. */
export function RecentMenu({ trigger, beside = false }: { trigger: ReactElement; beside?: boolean }) {
  const s = useStyles()
  const [open, setOpen] = useState(false)
  const [pages, setPages] = useState<Page[]>([])
  return (
    <Popover open={open} onOpenChange={(_, d) => { setOpen(d.open); if (d.open) setPages(recentPages()) }} positioning={beside ? 'after-top' : 'below-start'} trapFocus>
      <PopoverTrigger disableButtonEnhancement>{trigger}</PopoverTrigger>
      <PopoverSurface className={s.surface} aria-label="Recent pages">
        <Text className={s.title}>Recent</Text>
        {pages.length === 0 && <Text className={s.empty}>Pages you open appear here.</Text>}
        {pages.map((p) => (
          <div key={p.url} className={s.row}>
            <a className={s.link} href={href(p.url)} onClick={(e) => { linkClick(e, p.url); setOpen(false) }}>{p.label}</a>
          </div>
        ))}
      </PopoverSurface>
    </Popover>
  )
}

/**
 * "Favourites" (the star): the person's favourite pages, on every computer (kept by the app's server), with a button
 * to add the page on screen, or take it off.
 */
export function FavouritesMenu({ trigger, favourites, current, onToggle, beside = false }: {
  trigger: ReactElement; favourites: Page[]; current: Page | null; onToggle: (p: Page) => Promise<unknown>; beside?: boolean
}) {
  const s = useStyles()
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  const here = current ? favourites.find((f) => f.url.split('?')[0] === current.url.split('?')[0]) : undefined
  const toggle = (p: Page) => {
    setError('')
    onToggle(p).catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)))
  }
  return (
    <Popover open={open} onOpenChange={(_, d) => setOpen(d.open)} positioning={beside ? 'after-top' : 'below-start'} trapFocus>
      <PopoverTrigger disableButtonEnhancement>{trigger}</PopoverTrigger>
      <PopoverSurface className={s.surface} aria-label="Favourite pages">
        <Text className={s.title}>Favourites</Text>
        {favourites.length === 0 && <Text className={s.empty}>No favourites yet. Open a page, then add it here.</Text>}
        {favourites.map((f) => (
          <div key={f.url} className={s.row}>
            <a className={s.link} href={href(f.url)} onClick={(e) => { linkClick(e, f.url); setOpen(false) }}>{f.label}</a>
            <Tooltip content={`Take “${f.label}” off`} relationship="label">
              <Button appearance="subtle" size="small" icon={<StarDismissRegular />} onClick={() => toggle(f)} />
            </Tooltip>
          </div>
        ))}
        {error && <Text className={s.error}>{error}</Text>}
        {current && (
          <div className={s.foot}>
            <Button appearance="subtle" icon={here ? <StarOffRegular /> : <StarAddRegular />} onClick={() => toggle(here ?? current)}>
              {here ? `Take “${current.label}” off` : `Add “${current.label}”`}
            </Button>
          </div>
        )}
      </PopoverSurface>
    </Popover>
  )
}

export type Look = 'top' | 'side'

/** The person, top right: their account, the menu look (across the top or at the side), Report a problem, sign out. */
export function UserMenu({ user, look, onLook, onAccount, onReport, onSignOut, extra }: {
  user: { name: string; role?: string | null; photo?: string | null }; look: Look; onLook: (l: Look) => void
  onAccount?: () => void; onReport?: () => void; onSignOut: () => void; extra?: ReactNode
}) {
  return (
    <Menu checkedValues={{ look: [look] }} onCheckedValueChange={(_, d) => d.name === 'look' && onLook(d.checkedItems[0] as Look)}>
      <MenuTrigger disableButtonEnhancement>
        <Button appearance="subtle" className="zx-user-button" aria-label={`${user.name}, your menu`}
          icon={<Avatar name={user.name} image={user.photo ? { src: user.photo } : undefined} size={28} color="colorful" />}>
          <span className="zx-user-text"><Text weight="semibold" block truncate wrap={false}>{user.name}</Text>
            {user.role && <Text size={200} block truncate wrap={false}>{user.role}</Text>}</span>
        </Button>
      </MenuTrigger>
      <MenuPopover>
        <MenuList>
          {onAccount && <MenuItem icon={<PersonRegular />} onClick={onAccount}>My account</MenuItem>}
          {extra}
          <MenuDivider />
          <MenuGroup>
            <MenuGroupHeader>Menu</MenuGroupHeader>
            <MenuItemRadio name="look" value="top">Across the top</MenuItemRadio>
            <MenuItemRadio name="look" value="side">At the side</MenuItemRadio>
          </MenuGroup>
          <MenuDivider />
          {onReport && <MenuItem icon={<PersonSupportRegular />} onClick={onReport}>Report a problem</MenuItem>}
          <MenuItem icon={<ArrowExitRegular />} onClick={onSignOut}>Sign out</MenuItem>
        </MenuList>
      </MenuPopover>
    </Menu>
  )
}
