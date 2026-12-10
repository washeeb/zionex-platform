import {
  Button, Checkbox, CounterBadge, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, Field, Input, Link, makeStyles,
  mergeClasses, MessageBar, MessageBarBody, Popover, PopoverSurface, PopoverTrigger, Spinner, Text, Textarea, Toast, ToastBody, ToastTitle, tokens,
  Tooltip, useToastController,
} from '@fluentui/react-components'
import { AlertRegular, CalculatorRegular, SaveRegular, SendRegular } from '@fluentui/react-icons'
import { useCallback, useEffect, useState } from 'react'
import { calculate } from '../calc.js'
import { CONNECTION, type ConnectionNotice } from '../connection.js'
import { navigate } from '../nav.js'
import { saveThenLeave, setLeaveAsker } from '../unsaved.js'

const useStyles = makeStyles({
  calc: { width: '16rem', display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalS },
  calcInput: { textAlign: 'right', fontFamily: tokens.fontFamilyMonospace },
  calcResult: { textAlign: 'right', minHeight: '1.4em', fontFamily: tokens.fontFamilyMonospace },
  keys: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: tokens.spacingHorizontalXS },
  key: { minWidth: 0 },
  equals: { gridColumn: 'span 4' },
  bellSurface: { width: '380px', maxWidth: 'calc(100vw - 24px)', padding: 0 },
  bellHead: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', padding: '10px 12px', borderBottom: `1px solid ${tokens.colorNeutralStroke2}` },
  bellList: { maxHeight: '60vh', overflowY: 'auto' },
  bellItem: { display: 'grid', gap: '2px', width: '100%', textAlign: 'left', padding: '10px 12px', border: 'none', borderBottom: `1px solid ${tokens.colorNeutralStroke2}`,
    backgroundColor: 'transparent', cursor: 'pointer', color: 'inherit', font: 'inherit', ':hover': { backgroundColor: tokens.colorNeutralBackground1Hover } },
  unread: { backgroundColor: tokens.colorBrandBackground2, ':hover': { backgroundColor: tokens.colorBrandBackground2Hover } },
  muted: { color: tokens.colorNeutralForeground3 },
  empty: { padding: '18px 12px', color: tokens.colorNeutralForeground3, textAlign: 'center' },
  badged: { position: 'relative', display: 'inline-flex' },
  counter: { position: 'absolute', top: '-6px', right: '-10px' },
  form: { display: 'flex', flexDirection: 'column', gap: '12px' },
})

const KEYS = ['C', '(', ')', '⌫', '7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '−', '0', '.', '%', '+']

/** The calculator in the top bar, for everyone: + − × ÷, brackets, percent (200 + 10% = 220), Copy result. */
export function Calculator() {
  const s = useStyles()
  const [sum, setSum] = useState('')
  const [error, setError] = useState('')
  let result: number | null = null
  try { result = calculate(sum) } catch { result = null }
  const press = (k: string) => {
    setError('')
    if (k === 'C') setSum('')
    else if (k === '⌫') setSum(sum.slice(0, -1))
    else setSum(sum + k)
  }
  const equals = () => {
    try {
      const r = calculate(sum)
      setSum(r === null ? '' : String(r))
      setError('')
    } catch (e) { setError(e instanceof Error ? e.message : 'Check the sum') }
  }
  return (
    <Popover positioning="below-end" trapFocus>
      <PopoverTrigger disableButtonEnhancement>
        <Tooltip content="Calculator" relationship="label"><Button appearance="subtle" icon={<CalculatorRegular />} /></Tooltip>
      </PopoverTrigger>
      <PopoverSurface aria-label="Calculator">
        <div className={s.calc}>
          <Input className={s.calcInput} value={sum} inputMode="decimal" placeholder="0" aria-label="Sum" autoFocus
            onChange={(_, d) => { setSum(d.value); setError('') }} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); equals() } }} />
          <Text className={s.calcResult} role="status">
            {error || (result !== null ? `= ${result.toLocaleString('en-GB', { maximumFractionDigits: 6 })}` : '')}
          </Text>
          <div className={s.keys}>
            {KEYS.map((k) => <Button key={k} className={s.key} size="small" onClick={() => press(k)}>{k}</Button>)}
            <Button className={s.equals} appearance="primary" onClick={equals}>=</Button>
          </div>
          {result !== null && <Link onClick={() => void navigator.clipboard?.writeText(String(result))}>Copy result</Link>}
        </div>
      </PopoverSurface>
    </Popover>
  )
}

export type Notification = { id: string; title: string; body?: string | null; url?: string | null; at: string; read: boolean }

/** Where the bell gets its notifications: the app's server. */
export interface BellSource {
  count: () => Promise<number>
  list: () => Promise<Notification[]>
  read: (id: string) => Promise<unknown>
  readAll: () => Promise<unknown>
  clear?: () => Promise<unknown>
}

/** The bell: how many are unread (fresh every half minute), the latest ones; one opens its page and is marked read. */
export function Bell({ source }: { source: BellSource }) {
  const s = useStyles()
  const [count, setCount] = useState(0)
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<Notification[] | null>(null)
  useEffect(() => {
    const read = () => { source.count().then(setCount).catch(() => undefined) }
    read()
    const t = setInterval(read, 30000)
    return () => clearInterval(t)
  }, [source])
  const load = useCallback(() => {
    source.list().then((list) => { setItems(list); setCount(list.filter((n) => !n.read).length) }).catch(() => setItems([]))
  }, [source])
  const pick = (n: Notification) => {
    if (!n.read) void source.read(n.id).then(() => setCount((c) => Math.max(0, c - 1))).catch(() => undefined)
    setOpen(false)
    if (n.url) navigate(n.url)
  }
  return (
    <Popover open={open} onOpenChange={(_, d) => { setOpen(d.open); if (d.open) { setItems(null); load() } }} positioning="below-end" trapFocus>
      <PopoverTrigger disableButtonEnhancement>
        <Tooltip content={count ? `Notifications: ${count} unread` : 'Notifications'} relationship="label">
          <Button appearance="subtle" style={{ overflow: 'visible' }}
            icon={<span className={s.badged}><AlertRegular />{count > 0 && <CounterBadge className={s.counter} count={count} overflowCount={99} size="small" color="danger" />}</span>} />
        </Tooltip>
      </PopoverTrigger>
      <PopoverSurface className={s.bellSurface} aria-label="Notifications">
        <div className={s.bellHead}>
          <Text weight="semibold">Notifications</Text>
          <span>
            <Button size="small" appearance="subtle" disabled={!count} onClick={() => source.readAll().then(() => { setCount(0); load() })}>Mark all read</Button>
            {source.clear && <Button size="small" appearance="subtle" disabled={!items?.length} onClick={() => source.clear!().then(() => { setCount(0); setItems([]) })}>Clear</Button>}
          </span>
        </div>
        <div className={s.bellList}>
          {items === null ? <div className={s.empty}><Spinner size="tiny" /></div>
            : items.length === 0 ? <div className={s.empty}>No notifications.</div>
            : items.map((n) => (
              <button key={n.id} type="button" className={mergeClasses(s.bellItem, !n.read && s.unread)} onClick={() => pick(n)}>
                <Text weight={n.read ? 'regular' : 'semibold'}>{n.title}</Text>
                {n.body && <Text size={200}>{n.body}</Text>}
                <Text size={100} className={s.muted}>{n.at}{n.url ? ' · Open' : ''}</Text>
              </button>
            ))}
        </div>
      </PopoverSurface>
    </Popover>
  )
}

/** "You have unsaved changes": Save and leave, Leave without saving, or Stay (mounted once, for every page). */
export function LeaveDialog() {
  const [leave, setLeave] = useState<(() => void) | null>(null)
  useEffect(() => {
    setLeaveAsker((go) => setLeave(() => go))
    return () => setLeaveAsker(null)
  }, [])
  const close = () => setLeave(null)
  return (
    <Dialog open={!!leave} onOpenChange={(_, d) => { if (!d.open) close() }}>
      <DialogSurface>
        <DialogBody>
          <DialogTitle>You have unsaved changes</DialogTitle>
          <DialogContent>Save them before you leave this page? If you leave without saving, they are lost.</DialogContent>
          <DialogActions fluid>
            <Button appearance="primary" icon={<SaveRegular />} onClick={() => { const go = leave; close(); if (go) saveThenLeave(go) }}>Save and leave</Button>
            <Button onClick={() => { const go = leave; close(); go?.() }}>Leave without saving</Button>
            <Button appearance="subtle" onClick={close}>Stay</Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  )
}

/**
 * "Report a problem": what the person was doing and what happened, with the page and browser they were on, and a
 * picture of the screen (Win+Shift+S, then Ctrl+V here, or a file). `send` returns the message to show (or throws).
 */
export function ReportProblem({ open, onClose, send, supportName = 'SyncLytics support', canLetSupportConnect = false }: {
  open: boolean; onClose: () => void; send: (form: FormData) => Promise<string>; supportName?: string; canLetSupportConnect?: boolean
}) {
  const s = useStyles()
  const [message, setMessage] = useState('')
  const [picture, setPicture] = useState<File | null>(null)
  const [connect, setConnect] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState('')
  const close = () => {
    setMessage(''); setPicture(null); setConnect(false); setError(''); setDone('')
    onClose()
  }
  const go = () => {
    const form = new FormData()
    form.append('message', message)
    form.append('page', location.pathname + location.search)
    form.append('browser', `${navigator.userAgent} · ${window.innerWidth}×${window.innerHeight}`)
    if (picture) form.append('screenshot', picture)
    if (connect) form.append('let_support_connect', '1')
    setBusy(true)
    setError('')
    send(form).then(setDone).catch((e: unknown) => setError(e instanceof Error ? e.message : String(e))).finally(() => setBusy(false))
  }
  return (
    <Dialog open={open} onOpenChange={(_, d) => { if (!d.open) close() }}>
      <DialogSurface>
        <DialogBody>
          <DialogTitle>Report a problem</DialogTitle>
          <DialogContent>
            {done ? <MessageBar intent="success"><MessageBarBody>{done}</MessageBarBody></MessageBar> : (
              <div className={s.form} onPaste={(e) => {
                const f = [...(e.clipboardData?.files ?? [])].find((x) => x.type.startsWith('image/'))
                if (f) { e.preventDefault(); setPicture(f) }
              }}>
                <Text>What were you doing, and what happened? {supportName} gets this with the page you are on.</Text>
                <Field label="What happened" required validationMessage={error || undefined}>
                  <Textarea rows={5} maxLength={5000} value={message} onChange={(_, d) => setMessage(d.value)} />
                </Field>
                <Field label="Picture of the screen (optional)" hint="Press Win+Shift+S, then Ctrl+V here, or choose a file.">
                  <input type="file" accept="image/*" onChange={(e) => setPicture(e.target.files?.[0] ?? null)} />
                </Field>
                {picture && <Text size={200}>Picture added ✓ ({picture.name || 'pasted'})</Text>}
                {canLetSupportConnect && (
                  <Checkbox checked={connect} onChange={(_, d) => setConnect(!!d.checked)} label={`Let ${supportName} sign in to look at this problem until it is solved`} />
                )}
              </div>
            )}
          </DialogContent>
          <DialogActions>
            {done ? <Button appearance="primary" onClick={close}>Close</Button> : <>
              <Button onClick={close}>Cancel</Button>
              <Button appearance="primary" icon={<SendRegular />} disabled={busy || message.trim().length === 0} onClick={go}>{busy ? 'Sending…' : 'Send'}</Button>
            </>}
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  )
}

const NOTICES: Record<ConnectionNotice, { title: string; body: string | null; intent: 'error' | 'success' }> = {
  background: { intent: 'error', title: 'Could not reach the server', body: 'The internet or network connection keeps dropping. The page carries on by itself when it is back; if this lasts, check the connection.' },
  stalled: { intent: 'error', title: 'No answer from the server', body: 'The connection stalled, so the page stopped waiting. What you typed is still here: try again. If you were saving, check whether it was saved before saving again.' },
  back: { intent: 'success', title: 'Connected again', body: null },
}

/** Says when the connection keeps dropping, when a request got no answer, and when it is back. */
export function ConnectionNotices({ toaster }: { toaster: string }) {
  const { dispatchToast, dismissToast } = useToastController(toaster)
  useEffect(() => {
    const on = (e: Event) => {
      const kind = (e as CustomEvent<ConnectionNotice>).detail
      const n = NOTICES[kind]
      if (!n) return
      dispatchToast(
        <Toast>
          <ToastTitle action={n.intent === 'error' ? <Link onClick={() => dismissToast(`zx-connection-${kind}`)}>Close</Link> : undefined}>{n.title}</ToastTitle>
          {n.body && <ToastBody>{n.body}</ToastBody>}
        </Toast>,
        { intent: n.intent, timeout: n.intent === 'error' ? -1 : 4000, toastId: n.intent === 'error' ? `zx-connection-${kind}` : undefined })
      if (kind === 'back') dismissToast('zx-connection-background')
    }
    window.addEventListener(CONNECTION, on)
    return () => window.removeEventListener(CONNECTION, on)
  }, [dispatchToast, dismissToast])
  return null
}
