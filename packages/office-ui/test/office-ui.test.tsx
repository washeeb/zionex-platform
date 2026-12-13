import { fireEvent, render, screen } from '@testing-library/react'
import * as zoeArt from '@washeeb/zionex-tokens/artwork/zoe'
import * as suiteArt from '@washeeb/zionex-tokens/artwork/suite'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import {
  contrast, findPages, flatMenu, href, MIN_CONTRAST, move, normalize, nudge, Shell, setBase, tabOf, themes, variation, ZionexProvider, type Menu,
} from '../src'

const zoe = variation('zoe', zoeArt)
const suite = variation('suite', suiteArt)

const menu: Menu = {
  tabs: [
    { label: 'Structure', icon: 'structure', sections: [{ label: 'Structure', groups: [{ label: '', items: [{ label: 'Places', url: '/structure' }, { label: 'Departments & groups', url: '/departments' }] }] }] },
    { label: 'People', icon: 'staff', sections: [{ label: 'People', groups: [{ label: 'Staff', items: [{ label: 'Staff', url: '/staff', words: ['users', 'accounts'] }, { label: 'Roles', url: '/roles' }] }] }] },
  ],
  create: [{ label: 'People', items: [{ label: 'Staff member', url: '/staff?new=1' }] }],
}

describe('variations', () => {
  it('each product keeps the ZionEX look with its own colours, names and touches', () => {
    expect(zoe.name).toBe('ZionEX Zoe')
    expect(zoe.short).toBe('Zoe')
    expect(zoe.colour).toBe('#0284C7')
    expect(zoe.highlight).toBe('#C9A227') // gold marks the current menu item
    expect(zoe.portal).toBe('Church Portal')
    expect(zoe.texture).toBe('glass')
    expect(zoe.defaultLook).toBe('side')
    expect(suite.portal).toBe('Business Portal')
    expect(suite.texture).toBe('weave')
    expect(suite.band).toBeNull() // the Suite's band follows the company's colour
  })

  it('the product colour reads in light and dark (WCAG AA) for links and buttons', () => {
    for (const v of [zoe, suite]) {
      const t = themes(v.colour)
      expect(contrast(t.light.colorBrandForegroundLink, t.light.colorNeutralBackground1)).toBeGreaterThanOrEqual(MIN_CONTRAST)
      expect(contrast(t.dark.colorBrandForegroundLink, t.dark.colorNeutralBackground1)).toBeGreaterThanOrEqual(MIN_CONTRAST)
      expect(contrast(t.dark.colorNeutralForegroundOnBrand, t.dark.colorBrandBackground)).toBeGreaterThanOrEqual(MIN_CONTRAST)
    }
  })

  it('uses slate surfaces in every app: never pure black, cards lighter than the page in dark, every text colour readable', () => {
    for (const hex of ['#0284C7', '#06AAAA', '#031E4C', '#FDE047']) { // Zoe, the Suite, a navy church, a pale yellow church
      const t = themes(hex)
      expect(t.light.colorNeutralBackground2).toBe('#F8FAFC')
      expect(t.light.colorNeutralBackground1).toBe('#FFFFFF')
      expect(t.dark.colorNeutralBackground2).toBe('#0F172A')
      expect(t.dark.colorNeutralBackground1).toBe('#1E293B')
      for (const theme of [t.light, t.dark]) {
        const all = JSON.stringify(theme).toLowerCase()
        expect(all).not.toContain('"#000000"')
        for (const fg of ['colorNeutralForeground1', 'colorNeutralForeground2', 'colorNeutralForeground3', 'colorBrandForegroundLink'] as const) {
          for (const bg of ['colorNeutralBackground1', 'colorNeutralBackground2'] as const) {
            expect(contrast(theme[fg], theme[bg]), `${hex} ${fg} on ${bg}`).toBeGreaterThanOrEqual(MIN_CONTRAST)
          }
        }
        expect(contrast(theme.colorNeutralForegroundOnBrand, theme.colorBrandBackground)).toBeGreaterThanOrEqual(MIN_CONTRAST)
      }
    }
  })
})

describe('menu and addresses', () => {
  it('finds pages by their name, their place and their other words', () => {
    expect(flatMenu(menu)).toHaveLength(4)
    expect(findPages(menu, 'rol')[0].label).toBe('Roles')
    expect(findPages(menu, 'accounts')[0].label).toBe('Staff')
    expect(findPages(menu, 'people staff')[0].where).toBe('People › Staff')
    expect(tabOf(menu, '/staff/123')).toBe('People')
    expect(tabOf(menu, '/')).toBeNull()
  })

  it('writes addresses under the app base', () => {
    setBase('/app/')
    expect(href('/staff')).toBe('/app/staff')
    expect(href('/app/staff')).toBe('/app/staff')
    expect(href('https://example.org')).toBe('https://example.org')
    setBase('')
  })
})

describe('portal layout', () => {
  const standard = [{ id: 'reminders', col: 0 }, { id: 'tiles', col: 1 }, { id: 'figures', col: 2 }]
  it('makes a saved layout whole and moves panels', () => {
    const l = normalize({ cols: 2, panels: [{ id: 'tiles', col: 5, hidden: false }, { id: 'gone', col: 0, hidden: false }] }, standard)
    expect(l.cols).toBe(2)
    expect(l.panels.map((p) => p.id)).toEqual(['tiles', 'reminders', 'figures'])
    expect(l.panels.find((p) => p.id === 'tiles')!.col).toBe(1)
    const m = move(l, 'reminders', 1, 'tiles')
    expect(m.panels.filter((p) => p.col === 1).map((p) => p.id)).toEqual(['reminders', 'tiles', 'figures'])
    expect(nudge(m, 'tiles', 'left').panels.find((p) => p.id === 'tiles')!.col).toBe(0)
  })
})

describe('the shell', () => {
  const props = {
    variation: zoe, org: { name: 'Grace Assembly' }, dark: false, menu, path: '/staff', page: { url: '/staff', label: 'Staff' },
    todo: { count: 3, url: '/todo' }, favourites: [], onFavourite: async () => [], tools: <span>tools</span>,
  }

  it('the side look: the product mark, Portal, To-do with its count, the areas with the current one marked', () => {
    render(<ZionexProvider variation={zoe} dark={false}><Shell {...props} look="side"><p>page</p></Shell></ZionexProvider>)
    expect(document.documentElement.dataset.product).toBe('zoe')
    expect(screen.getByRole('button', { name: 'Church Portal' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'To-do, 3 waiting for you' })).toBeTruthy()
    expect(screen.getByRole('button', { name: /People/ }).getAttribute('aria-current')).toBe('page')
    expect(screen.getByRole('button', { name: /Structure/ }).getAttribute('aria-current')).toBeNull()
    expect(screen.getByRole('img', { name: 'ZionEX Zoe' })).toBeTruthy() // "Powered by" the product
    expect(screen.getByText('Grace Assembly')).toBeTruthy()
  })

  it('the top look: the areas on the band drop down their pages; search finds pages with Ctrl+K', () => {
    render(<ZionexProvider variation={zoe} dark={false}><Shell {...props} look="top"><p>page</p></Shell></ZionexProvider>)
    fireEvent.click(screen.getByRole('button', { name: 'Structure' }))
    expect(screen.getByRole('link', { name: 'Places' })).toBeTruthy()
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    const box = screen.getByRole('combobox', { name: 'Search' })
    expect(document.activeElement).toBe(box)
    fireEvent.change(box, { target: { value: 'rol' } })
    expect(screen.getByRole('option', { name: /Roles/ })).toBeTruthy()
  })
})

describe('code rules', () => {
  const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => {
    const p = join(dir, f)
    return statSync(p).isDirectory() ? files(p) : /\.(ts|tsx)$/.test(f) ? [p] : []
  })
  it('no ${ inside plain quotes (it would be sent literally and the style dropped)', () => {
    for (const f of files(join(import.meta.dirname, '..', 'src'))) {
      const bad = readFileSync(f, 'utf8').split('\n').map((l) => l.replace(/`[^`]*`/g, '``')).filter((l) => /'[^'`]*\$\{[^'`]*'|"[^"`]*\$\{[^"`]*"/.test(l))
      expect(bad, f).toEqual([])
    }
  })
})
