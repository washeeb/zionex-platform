import {
  Button, Checkbox, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, DrawerBody, DrawerFooter, DrawerHeader,
  DrawerHeaderTitle, Dropdown, makeStyles, Menu, MenuItem, MenuList, MenuPopover, MenuTrigger, mergeClasses, Option, OverlayDrawer, ProgressBar,
  Spinner, Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow, Text, tokens, Tooltip, type GriffelStyle,
} from '@fluentui/react-components'
import {
  ArrowDownloadRegular, ChevronLeftRegular, ChevronRightRegular, CircleSmallFilled, DismissRegular, DocumentPdfRegular, DocumentTextRegular,
  FilterRegular, PrintRegular, TableRegular,
} from '@fluentui/react-icons'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { saveAsked, setLeaveGuard } from '../unsaved.js'
import { keepMoneyTogether } from '../words.js'

/**
 * A bar fixed to the bottom of a scrolling page (a form's save bar), flush with the bottom and both sides: the page's
 * own padding (its --zx-pad-* values, set by <Page>) is taken back, so the bar never "hangs" above the edge with the
 * page showing beneath it. Give the element data-edge="bottom".
 */
export const edgeBottom: GriffelStyle = {
  position: 'sticky', bottom: 'calc(-1 * var(--zx-pad-b, 0px))', zIndex: 3,
  marginTop: 'auto', marginInline: 'calc(-1 * var(--zx-pad-x, 0px))', marginBottom: 'calc(-1 * var(--zx-pad-b, 0px))',
  padding: '10px var(--zx-pad-x, 12px)', backgroundColor: tokens.colorNeutralBackground1,
  borderTop: `1px solid ${tokens.colorNeutralStroke2}`, boxShadow: '0 -4px 12px rgba(0,0,0,.06)',
}

/** The same at the top of a scrolling page: flush with the top and both sides once scrolled. */
export const edgeTop: GriffelStyle = {
  position: 'sticky', top: 'calc(-1 * var(--zx-pad-t, 0px))', zIndex: 2,
  marginInline: 'calc(-1 * var(--zx-pad-x, 0px))', padding: '8px var(--zx-pad-x, 12px)',
  backgroundColor: tokens.colorNeutralBackground2, borderBottom: `1px solid ${tokens.colorNeutralStroke2}`,
}

const useStyles = makeStyles({
  // A column, so a form's save bar can sit at the foot of the window even when the form is short.
  page: {
    flex: '1 1 auto', overflowY: 'auto', display: 'flex', flexDirection: 'column', '& > *': { flexShrink: 0 },
    padding: '16px 20px 32px', '--zx-pad-t': '16px', '--zx-pad-x': '20px', '--zx-pad-b': '32px',
    '@media (max-width: 760px)': { padding: '12px 10px 24px', '--zx-pad-t': '12px', '--zx-pad-x': '10px', '--zx-pad-b': '24px' },
  },
  narrowPage: { '& > *': { maxWidth: '880px', width: '100%' } },
  head: { display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', marginBottom: '14px' },
  title: { fontSize: '22px', lineHeight: '28px', fontWeight: tokens.fontWeightSemibold, margin: 0 },
  muted: { color: tokens.colorNeutralForeground3 },
  actions: { display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' },
  card: {
    backgroundColor: tokens.colorNeutralBackground1, borderRadius: tokens.borderRadiusXLarge, boxShadow: tokens.shadow4,
    border: `1px solid ${tokens.colorNeutralStroke2}`, padding: '16px', minWidth: 0, marginBottom: '16px',
  },
  cardTitle: { fontSize: tokens.fontSizeBase400, fontWeight: tokens.fontWeightSemibold, margin: '0 0 8px' },
  cards: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '10px', marginBottom: '14px' },
  figure: { padding: '12px 14px', borderRadius: tokens.borderRadiusLarge, backgroundColor: tokens.colorNeutralBackground1, border: `1px solid ${tokens.colorNeutralStroke2}` },
  big: { display: 'block', fontSize: '20px', fontWeight: tokens.fontWeightBold, fontVariantNumeric: 'tabular-nums' },
  // Lists
  wrap: { position: 'relative', overflowX: 'auto', backgroundColor: tokens.colorNeutralBackground1, borderRadius: tokens.borderRadiusXLarge,
    border: `1px solid ${tokens.colorNeutralStroke2}`, boxShadow: tokens.shadow4 },
  bar: { position: 'absolute', insetInline: 0, top: 0 },
  thead: { backgroundColor: tokens.colorNeutralBackground2, position: 'sticky', top: 0, zIndex: 1 },
  row: { cursor: 'pointer', ':focus-visible': { outline: `2px solid ${tokens.colorStrokeFocus2}`, outlineOffset: '-2px' } },
  end: { textAlign: 'right', fontVariantNumeric: 'tabular-nums', '& .fui-Text': { textAlign: 'inherit' } },
  tick: { width: '36px', paddingInlineEnd: 0 },
  empty: { padding: '40px 16px', textAlign: 'center', color: tokens.colorNeutralForeground3 },
  pager: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', padding: '10px 4px' },
  pagerRight: { display: 'flex', alignItems: 'center', gap: '6px' },
  drawer: { width: 'min(400px, 100vw)' },
  drawerBody: {
    display: 'flex', flexDirection: 'column', gap: '12px', paddingBottom: '16px', '& .fui-Field': { minWidth: 0 },
    '& .fui-Input, & .fui-Dropdown, & .fui-Combobox, & .fui-Select': { minWidth: 0, width: '100%', maxWidth: '100%' },
  },
  drawerFoot: { display: 'flex', justifyContent: 'space-between', gap: '8px', borderTop: `1px solid ${tokens.colorNeutralStroke2}`, paddingTop: '12px' },
  // Save bar
  saveBar: { ...edgeBottom, display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' },
  note: { display: 'inline-flex', alignItems: 'center', gap: '4px', color: tokens.colorPaletteDarkOrangeForeground1 },
  grow: { flex: '1 1 auto' },
  buttons: { display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'flex-end' },
  hint: { color: tokens.colorNeutralForeground3, textAlign: 'right', minWidth: 0 },
})

/** A page's scrolling area, with the padding the edge bars take back. `narrow` keeps forms and settings readable. */
export function Page({ children, narrow = false, label }: { children: ReactNode; narrow?: boolean; label?: string }) {
  const s = useStyles()
  return <div className={mergeClasses(s.page, narrow && s.narrowPage, 'zx-rise')} aria-label={label}>{children}</div>
}

/** A page's heading, its one-line explanation, and its actions on the right. */
export function PageHead({ title, hint, actions }: { title: string; hint?: ReactNode; actions?: ReactNode }) {
  const s = useStyles()
  return (
    <div className={s.head}>
      <div>
        <h1 className={s.title}>{title}</h1>
        {hint && <Text className={s.muted}>{hint}</Text>}
      </div>
      {actions && <div className={s.actions}>{actions}</div>}
    </div>
  )
}

/** A white card on the page (a section of a form, a panel of figures). */
export function Card({ title, children, actions }: { title?: string; children: ReactNode; actions?: ReactNode }) {
  const s = useStyles()
  return (
    <section className={s.card}>
      {(title || actions) && <div className={s.head} style={{ marginBottom: 8 }}>{title && <h2 className={s.cardTitle}>{title}</h2>}{actions && <div className={s.actions}>{actions}</div>}</div>}
      {children}
    </section>
  )
}

/** Figures for what the page shows (how many, the total…). */
export function Figures({ items }: { items: { label: string; value: ReactNode; tone?: string }[] }) {
  const s = useStyles()
  return (
    <div className={s.cards}>
      {items.map((i) => (
        <div key={i.label} className={s.figure}>
          <Text size={200} className={s.muted}>{i.label}</Text>
          <span className={s.big} style={i.tone ? { color: i.tone } : undefined}>{i.value}</span>
        </div>
      ))}
    </div>
  )
}

export type Column<T> = { key: string; label: string; sort?: string; end?: boolean; width?: number | string; render: (row: T) => ReactNode }

/**
 * A list as a Fluent table: headers sort (click again to turn the order round), a row opens with a click or Enter, a
 * thin bar shows while the next page loads, and rows keep their place while loading so the page does not jump. With
 * `selected`, each row has a tick box for actions on several rows. Wide lists scroll sideways inside their card.
 */
export function DataTable<T extends { id: string }>({ label, columns, rows, sort, dir, loading = false, empty, onSort, onOpen, selected, onSelect, minWidth = 640 }: {
  label: string; columns: Column<T>[]; rows: T[]; sort?: string; dir?: 'asc' | 'desc'; loading?: boolean; empty: ReactNode
  onSort?: (sort: string, dir: 'asc' | 'desc') => void; onOpen?: (row: T) => void
  selected?: ReadonlySet<string>; onSelect?: (ids: string[], on: boolean) => void; minWidth?: number
}) {
  const s = useStyles()
  const ticking = selected !== undefined && onSelect !== undefined
  const onPage = rows.filter((r) => selected?.has(r.id)).length
  return (
    <div className={s.wrap}>
      {loading && <ProgressBar className={s.bar} thickness="medium" aria-label="Loading" />}
      <Table aria-label={label} size="medium" style={{ minWidth }}>
        <TableHeader className={s.thead}>
          <TableRow>
            {ticking && (
              <TableHeaderCell className={s.tick}>
                <Checkbox aria-label="Tick every row on this page" checked={onPage === 0 ? false : onPage === rows.length ? true : 'mixed'}
                  onChange={(_, d) => onSelect(rows.map((r) => r.id), d.checked === true)} />
              </TableHeaderCell>
            )}
            {columns.map((c) => (
              <TableHeaderCell key={c.key} className={mergeClasses(c.end && s.end)} style={c.width ? { width: c.width } : undefined}
                button={c.end ? { style: { justifyContent: 'flex-end' } } : undefined}
                sortDirection={c.sort && c.sort === sort ? (dir === 'asc' ? 'ascending' : 'descending') : undefined}
                onClick={c.sort && onSort ? () => onSort(c.sort!, c.sort === sort && dir === 'desc' ? 'asc' : 'desc') : undefined}>
                {c.label}
              </TableHeaderCell>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r.id} className={onOpen ? s.row : undefined} tabIndex={onOpen ? 0 : undefined} onClick={onOpen ? () => onOpen(r) : undefined}
              onKeyDown={onOpen ? (e) => { if (e.key === 'Enter' && e.target === e.currentTarget) onOpen(r) } : undefined} aria-selected={ticking ? selected.has(r.id) : undefined}>
              {ticking && (
                <TableCell className={s.tick} onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                  <Checkbox aria-label="Tick this row" checked={selected.has(r.id)} onChange={(_, d) => onSelect([r.id], d.checked === true)} />
                </TableCell>
              )}
              {/* break-word, not anywhere: "anywhere" also shrinks a column's narrowest width to one letter, so a long
                  summary was squeezed while other columns stood half empty. */}
              {columns.map((c) => {
                const cell = c.render(r)
                return <TableCell key={c.key} className={mergeClasses(c.end && s.end)} style={{ overflowWrap: 'break-word' }}>{typeof cell === 'string' ? keepMoneyTogether(cell) : cell}</TableCell>
              })}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {!loading && rows.length === 0 && <div className={s.empty}>{empty}</div>}
    </div>
  )
}

/** "1–25 of 312", previous and next, and how many rows a page shows. */
export function Pager({ page, per, total, options = [25, 50, 100], onPage, onPer }: {
  page: number; per: number; total: number; options?: number[]; onPage: (p: number) => void; onPer: (n: number) => void
}) {
  const s = useStyles()
  const last = Math.max(1, Math.ceil(total / per))
  const from = total === 0 ? 0 : (page - 1) * per + 1
  const to = Math.min(total, page * per)
  return (
    <div className={s.pager}>
      <Text size={300}>{from}–{to} of {total.toLocaleString('en-GB')}</Text>
      <div className={s.pagerRight}>
        <Text size={300}>Rows</Text>
        <Dropdown aria-label="Rows per page" size="small" value={String(per)} selectedOptions={[String(per)]} style={{ minWidth: 70 }}
          onOptionSelect={(_, d) => d.optionValue && onPer(Number(d.optionValue))}>
          {options.map((o) => <Option key={o} value={String(o)}>{String(o)}</Option>)}
        </Dropdown>
        <Button appearance="subtle" icon={<ChevronLeftRegular />} aria-label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)} />
        <Text size={300}>Page {page} of {last}</Text>
        <Button appearance="subtle" icon={<ChevronRightRegular />} aria-label="Next page" disabled={page >= last} onClick={() => onPage(page + 1)} />
      </div>
    </div>
  )
}

/**
 * The Filters button and its side panel, the same on every list: it fits any phone, scrolls when long, and keeps
 * Clear all and Apply in view. Nothing is applied until Apply, so a half-chosen filter never reloads the list.
 */
export function FilterPanel({ count, onOpen, onClear, onApply, children, title = 'Filters' }: {
  count: number; onOpen?: () => void; onClear: () => void; onApply: () => void; children: ReactNode; title?: string
}) {
  const s = useStyles()
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)
  return (
    <>
      <Button icon={<FilterRegular />} onClick={() => { onOpen?.(); setOpen(true) }}>{`Filters${count ? ` (${count})` : ''}`}</Button>
      <OverlayDrawer open={open} position="end" className={s.drawer} onOpenChange={(_, d) => setOpen(d.open)}>
        <DrawerHeader>
          <DrawerHeaderTitle action={<Button appearance="subtle" aria-label="Close" icon={<DismissRegular />} onClick={close} />}>{title}</DrawerHeaderTitle>
        </DrawerHeader>
        <DrawerBody>
          <form className={s.drawerBody} id="zx-filters" onSubmit={(e) => { e.preventDefault(); onApply(); close() }}>{children}</form>
        </DrawerBody>
        <DrawerFooter className={s.drawerFoot}>
          <Button onClick={() => { onClear(); close() }}>Clear all</Button>
          <Button appearance="primary" type="submit" form="zx-filters">Apply</Button>
        </DrawerFooter>
      </OverlayDrawer>
    </>
  )
}

/** The file name the server gave (Content-Disposition), or a plain one. */
export function fileName(disposition: string | null, fallback: string): string {
  const m = disposition?.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i)
  return m ? decodeURIComponent(m[1]) : fallback
}

/** Fetch a file the server makes and save it under its name. A refusal comes back as its message; null = saved. */
export async function download(url: string, fallback: string): Promise<string | null> {
  try {
    const res = await fetch(url, { credentials: 'same-origin', headers: { Accept: 'application/json, */*' } })
    if (!res.ok) {
      const body = await res.json().catch(() => ({}))
      return body.message ?? 'The file could not be made. Try again.'
    }
    const blob = await res.blob()
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = fileName(res.headers.get('Content-Disposition'), fallback)
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(a.href), 10000)
    return null
  } catch {
    return 'The file could not be made. Check the connection and try again.'
  }
}

/** A PDF is laid out in the server's memory: beyond this many rows it is offered as Excel or CSV only. */
export const PDF_ROWS = 800

/**
 * Export, as on every ZionEX list: what the list shows (its search, filters and order, all pages) as Excel, CSV or
 * PDF, and Print. `url` is the app's export address; `format=` is added.
 */
export function ExportMenu({ url, name, query = '', total, formats = ['xlsx', 'csv', 'pdf'] }: {
  url: string; name: string; query?: string; total: number | null; formats?: ('xlsx' | 'csv' | 'pdf')[]
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const tooMany = total !== null && total > PDF_ROWS
  const go = async (format: 'xlsx' | 'csv' | 'pdf') => {
    setBusy(true)
    const problem = await download(`${url}?${query}${query ? '&' : ''}format=${format}`, `${name}.${format}`)
    if (problem) setError(problem)
    setBusy(false)
  }
  return (
    <>
      <Menu>
        <MenuTrigger disableButtonEnhancement>
          <Button icon={busy ? <Spinner size="tiny" /> : <ArrowDownloadRegular />} disabled={busy || total === 0}>{busy ? 'Preparing…' : 'Export'}</Button>
        </MenuTrigger>
        <MenuPopover>
          <MenuList>
            {formats.includes('xlsx') && <MenuItem icon={<TableRegular />} onClick={() => go('xlsx')}>Export to Excel (.xlsx)</MenuItem>}
            {formats.includes('csv') && <MenuItem icon={<DocumentTextRegular />} onClick={() => go('csv')}>Export to CSV</MenuItem>}
            {formats.includes('pdf') && (tooMany ? (
              <Tooltip content={`${total?.toLocaleString('en-GB')} rows are too many for a PDF (about ${PDF_ROWS} fit). Narrow the list, or use Excel or CSV.`} relationship="description">
                <MenuItem icon={<DocumentPdfRegular />} disabled>Export to PDF</MenuItem>
              </Tooltip>
            ) : <MenuItem icon={<DocumentPdfRegular />} onClick={() => go('pdf')}>Export to PDF</MenuItem>)}
            <MenuItem icon={<PrintRegular />} onClick={() => window.print()}>Print this page</MenuItem>
          </MenuList>
        </MenuPopover>
      </Menu>
      {error && (
        <Dialog open onOpenChange={(_, d) => !d.open && setError('')}>
          <DialogSurface style={{ maxWidth: 460 }}>
            <DialogBody>
              <DialogTitle>Export not made</DialogTitle>
              <DialogContent>{error}</DialogContent>
              <DialogActions><Button appearance="primary" onClick={() => setError('')}>OK</Button></DialogActions>
            </DialogBody>
          </DialogSurface>
        </Dialog>
      )}
    </>
  )
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/**
 * The save bar at the foot of every form (Cancel, Save…; the last button, or the one marked data-save, saves), pinned
 * flush to the bottom. Given the form's values it also says "Unsaved changes", saves with Ctrl+S, and asks before the
 * person moves away with unsaved changes. A change counts only after the person has typed or clicked in the page.
 */
export function SaveBar({ value, saveKey = true, hint, children }: { value?: unknown; saveKey?: boolean; hint?: string | null; children: ReactNode }) {
  const s = useStyles()
  const base = useRef<string>(JSON.stringify(value))
  const now = useRef(value)
  const touched = useRef(false)
  const bar = useRef<HTMLDivElement>(null)
  const [dirty, setDirty] = useState(false)
  const [justSaved, setJustSaved] = useState(false)
  now.current = value

  useEffect(() => {
    if (!touched.current) base.current = JSON.stringify(value)
    setDirty(touched.current && !same(JSON.parse(base.current ?? 'null'), value))
  }, [value])

  useEffect(() => {
    const press = () => {
      const buttons = bar.current?.querySelectorAll('button')
      const main = bar.current?.querySelector<HTMLButtonElement>('button[data-save]') ?? buttons?.[buttons.length - 1]
      if (main && !main.disabled && main.getAttribute('aria-disabled') !== 'true') main.click()
    }
    const page = bar.current?.closest('main') ?? bar.current?.parentElement
    const touch = (e: Event) => {
      if (page && e.target instanceof Node && page.contains(e.target) && !bar.current?.contains(e.target)) touched.current = true
    }
    const keys = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 's' && saveKey) {
        e.preventDefault()
        saveAsked()
        press()
      }
    }
    document.addEventListener('pointerdown', touch, true)
    document.addEventListener('keydown', touch, true)
    document.addEventListener('input', touch, true)
    document.addEventListener('keydown', keys)
    const off = setLeaveGuard({
      dirty: () => touched.current && base.current !== JSON.stringify(now.current),
      save: press,
      saved: () => {
        base.current = JSON.stringify(now.current)
        touched.current = false
        setDirty(false)
        setJustSaved(true)
      },
    })
    return () => {
      off()
      document.removeEventListener('pointerdown', touch, true)
      document.removeEventListener('keydown', touch, true)
      document.removeEventListener('input', touch, true)
      document.removeEventListener('keydown', keys)
    }
  }, [saveKey])

  useEffect(() => { if (dirty) setJustSaved(false) }, [dirty])

  return (
    <div ref={bar} className={s.saveBar} data-edge="bottom" role="region" aria-label="Save" onClickCapture={(e) => { if ((e.target as HTMLElement).closest('button')) saveAsked() }}>
      {value !== undefined && (dirty
        ? <Text className={s.note} role="status"><CircleSmallFilled />Unsaved changes{saveKey ? ' · Ctrl+S saves' : ''}</Text>
        : justSaved ? <Text className={s.muted} role="status">Saved</Text> : null)}
      <span className={s.grow} />
      {hint && <Text size={200} className={s.hint}>{hint}</Text>}
      <div className={s.buttons}>{children}</div>
    </div>
  )
}

/**
 * Load something for the page's search and filters. A request replaced by a newer one is cancelled and leaves "loading"
 * and any error to the newer one, so the list never flashes empty.
 */
export function useLoad<T>(load: (signal: AbortSignal) => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [tick, setTick] = useState(0)
  useEffect(() => {
    const ctl = new AbortController()
    setLoading(true)
    load(ctl.signal).then((d) => { setData(d); setError('') })
      .catch((e: unknown) => { if (!ctl.signal.aborted) setError(e instanceof Error ? e.message : String(e)) })
      .finally(() => { if (!ctl.signal.aborted) setLoading(false) })
    return () => ctl.abort()
  }, [...deps, tick]) // eslint-disable-line react-hooks/exhaustive-deps
  return { data, loading, error, reload: () => setTick((t) => t + 1), setData }
}
