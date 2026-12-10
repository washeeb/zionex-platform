import { makeStyles, mergeClasses, SearchBox, Spinner, Text, tokens } from '@fluentui/react-components'
import { useEffect, useMemo, useRef, useState } from 'react'
import { findPages, type Menu } from '../menu.js'
import { navigate } from '../nav.js'
import { recentPages } from '../recent.js'

const useStyles = makeStyles({
  // minWidth 0: on a phone the box gives way to the tools beside it instead of pushing them over itself.
  root: { position: 'relative', width: '100%', maxWidth: '560px', minWidth: 0 },
  box: { width: '100%', maxWidth: 'none', minWidth: 0 },
  list: {
    position: 'absolute', top: 'calc(100% + 4px)', insetInline: 0, zIndex: 100, maxHeight: '60vh', overflowY: 'auto', padding: '6px 0',
    backgroundColor: tokens.colorNeutralBackground1, borderRadius: tokens.borderRadiusLarge, boxShadow: tokens.shadow16,
    border: `1px solid ${tokens.colorNeutralStroke2}`, minWidth: 'min(260px, calc(100vw - 16px))',
  },
  head: { display: 'block', padding: '6px 12px 2px', color: tokens.colorNeutralForeground3, fontSize: tokens.fontSizeBase200, fontWeight: tokens.fontWeightSemibold },
  item: {
    display: 'flex', flexDirection: 'column', gap: '1px', padding: '6px 12px', cursor: 'pointer', color: tokens.colorNeutralForeground1,
    ':hover': { backgroundColor: tokens.colorNeutralBackground1Hover },
  },
  active: { backgroundColor: tokens.colorNeutralBackground1Selected, boxShadow: `inset 3px 0 0 ${tokens.colorBrandStroke1}` },
  sub: { color: tokens.colorNeutralForeground3, fontSize: tokens.fontSizeBase200 },
  empty: { padding: '8px 12px', color: tokens.colorNeutralForeground3 },
  keys: { padding: '6px 12px 2px', color: tokens.colorNeutralForeground3, fontSize: tokens.fontSizeBase100, borderTop: `1px solid ${tokens.colorNeutralStroke2}`, marginTop: '4px' },
})

export type SearchResult = { title: string; sub?: string; url: string; group: string }
/** Things the box can do as well as find ("Report a problem", "Switch to the side menu"). */
export type SearchAction = { label: string; hint?: string; words?: string[]; run: () => void }

type Hit = { key: string; title: string; sub: string; group: string; go: () => void }

/**
 * One box for everything (Ctrl+K or /): pages of the menu and actions as you type, then records from the app's own
 * search; the recent pages when it is empty. Arrow keys and Enter, or the mouse.
 */
export function Search({ menu, records, actions = [], hint = 'pages and records' }: {
  menu: Menu; records?: (q: string, signal: AbortSignal) => Promise<SearchResult[]>; actions?: SearchAction[]; hint?: string
}) {
  const s = useStyles()
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [found, setFound] = useState<SearchResult[]>([])
  const [busy, setBusy] = useState(false)
  const [at, setAt] = useState(0)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && (e.target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName))
      if ((e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !typing)) {
        e.preventDefault()
        input.current?.focus()
        setOpen(true)
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])

  useEffect(() => {
    if (!records || q.trim().length < 2) {
      setFound([])
      return
    }
    const ctl = new AbortController()
    const t = setTimeout(() => {
      setBusy(true)
      records(q.trim(), ctl.signal).then(setFound).catch(() => undefined).finally(() => { if (!ctl.signal.aborted) setBusy(false) })
    }, 250)
    return () => { clearTimeout(t); ctl.abort() }
  }, [q, records])

  const hits: Hit[] = useMemo(() => {
    const text = q.trim().toLowerCase()
    if (!text) {
      return recentPages().slice(0, 6).map((p) => ({ key: `r-${p.url}`, title: p.label, sub: '', group: 'Recent', go: () => navigate(p.url) }))
    }
    const acts = text.length >= 2 ? actions.filter((a) => [a.label, ...(a.words ?? [])].some((w) => w.toLowerCase().includes(text))) : []
    return [
      ...findPages(menu, q, 6).map((p) => ({ key: `p-${p.url}`, title: p.label, sub: p.where, group: 'Pages', go: () => navigate(p.url) })),
      ...acts.slice(0, 4).map((a) => ({ key: `a-${a.label}`, title: a.label, sub: a.hint ?? '', group: 'Do', go: a.run })),
      ...found.map((r, i) => ({ key: `f-${r.url}-${i}`, title: r.title, sub: r.sub ?? '', group: r.group, go: () => navigate(r.url) })),
    ]
  }, [menu, q, found, actions, open]) // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (h: Hit) => {
    setOpen(false)
    setQ('')
    input.current?.blur()
    h.go()
  }
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setAt((a) => Math.min(a + 1, hits.length - 1)) }
    if (e.key === 'ArrowUp') { e.preventDefault(); setAt((a) => Math.max(a - 1, 0)) }
    if (e.key === 'Enter' && hits[at]) { e.preventDefault(); pick(hits[at]) }
    if (e.key === 'Escape') { setOpen(false); input.current?.blur() }
  }

  const showing = open && (q.trim() !== '' || hits.length > 0)
  let lastGroup = ''
  return (
    <div className={s.root} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false) }}>
      <SearchBox ref={input} className={s.box} value={q} placeholder={`Search ${hint}… (Ctrl+K)`}
        aria-label="Search" aria-expanded={showing} aria-controls="zx-search-list" role="combobox" aria-autocomplete="list"
        aria-activedescendant={showing && hits[at] ? `zx-hit-${at}` : undefined}
        onChange={(_, d) => { setQ(d.value); setOpen(true); setAt(0) }} onFocus={() => setOpen(true)} onKeyDown={onKey} />
      {showing && (
        <div id="zx-search-list" className={s.list} role="listbox" aria-label="Results">
          {hits.map((h, i) => {
            const head = h.group !== lastGroup ? <Text className={s.head}>{h.group}</Text> : null
            lastGroup = h.group
            return (
              <div key={h.key}>
                {head}
                <div id={`zx-hit-${i}`} role="option" tabIndex={-1} aria-selected={i === at} className={mergeClasses(s.item, i === at && s.active)}
                  onMouseDown={(e) => e.preventDefault()} onClick={() => pick(h)} onMouseEnter={() => setAt(i)}>
                  <Text weight="semibold">{h.title}</Text>
                  {h.sub && <Text className={s.sub}>{h.sub}</Text>}
                </div>
              </div>
            )
          })}
          {busy && <div className={s.empty}><Spinner size="tiny" label="Searching…" /></div>}
          {!busy && q.trim() !== '' && hits.length === 0 && <div className={s.empty}>Nothing found for “{q.trim()}”.</div>}
          <div className={s.keys} aria-hidden>↑ ↓ to move · Enter to open · Esc to close</div>
        </div>
      )}
    </div>
  )
}
