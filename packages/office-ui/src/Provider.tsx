import { FluentProvider, makeStyles, Text, Toaster, tokens } from '@fluentui/react-components'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Artwork, ProductLogo } from './Artwork.js'
import { ConnectionNotices, LeaveDialog } from './shell/Tools.js'
import { themes } from './theme.js'
import type { Variation } from './variation.js'

export type Appearance = 'system' | 'light' | 'dark'

/** Light or dark as the computer is set, or as the person chose. */
export function useDark(choice: Appearance = 'system'): boolean {
  const q = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null
  const [system, setSystem] = useState(() => q?.matches ?? false)
  useEffect(() => {
    if (!q) return
    const on = () => setSystem(q.matches)
    q.addEventListener('change', on)
    return () => q.removeEventListener('change', on)
  }, [q])
  return choice === 'system' ? system : choice === 'dark'
}

export const TOASTER = 'zx-toaster'

/**
 * Everything around the app once: the theme in the organisation's colour (or the product's) with WCAG contrast in light
 * and dark, the product's marks on <html> (data-product, data-theme) for the stylesheet, the toaster, the unsaved
 * changes question and the connection notices.
 */
export function ZionexProvider({ variation, colour, dark, children }: { variation: Variation; colour?: string | null; dark: boolean; children: ReactNode }) {
  const theme = useMemo(() => themes(colour || variation.colour), [colour, variation.colour])
  useEffect(() => {
    const root = document.documentElement
    root.dataset.product = variation.key
    root.dataset.theme = dark ? 'dark' : 'light'
    root.style.colorScheme = dark ? 'dark' : 'light'
  }, [variation.key, dark])
  return (
    <FluentProvider theme={dark ? theme.dark : theme.light} style={{ height: '100%' }}>
      {children}
      <Toaster toasterId={TOASTER} position="bottom-end" pauseOnHover />
      <LeaveDialog />
      <ConnectionNotices toaster={TOASTER} />
    </FluentProvider>
  )
}

const useStyles = makeStyles({
  page: {
    minHeight: '100%', boxSizing: 'border-box', display: 'grid', gridTemplateRows: 'auto 1fr auto', justifyItems: 'center',
    backgroundColor: tokens.colorNeutralBackground2, position: 'relative', overflowY: 'auto',
  },
  hero: { position: 'absolute', insetInline: 0, top: 0, height: 'min(42vh, 340px)', zIndex: 0 },
  brand: { position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px', padding: '40px 16px 20px', color: '#ffffff' },
  card: {
    position: 'relative', zIndex: 1, width: 'min(440px, calc(100vw - 24px))', boxSizing: 'border-box', alignSelf: 'start',
    backgroundColor: tokens.colorNeutralBackground1, borderRadius: tokens.borderRadiusXLarge, boxShadow: tokens.shadow28,
    border: `1px solid ${tokens.colorNeutralStroke2}`, padding: '28px 24px', display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: '14px',
  },
  org: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', textAlign: 'center' },
  orgLogo: { maxHeight: '56px', maxWidth: '220px', objectFit: 'contain' },
  orgName: { fontSize: tokens.fontSizeBase500, fontWeight: tokens.fontWeightSemibold, margin: 0 },
  foot: { position: 'relative', zIndex: 1, display: 'flex', alignItems: 'center', gap: '8px', padding: '20px 16px 24px', color: tokens.colorNeutralForeground3, fontSize: tokens.fontSizeBase200 },
})

/**
 * The page around signing in, in the product's variation: the product's band across the top with its mark, the
 * organisation's own name and logo on the card (theirs leads), and "Powered by" the product underneath.
 */
export function AuthFrame({ variation, dark, org, tagline, children }: {
  variation: Variation; dark: boolean; org: { name: string; logo?: string | null } | null; tagline?: string; children: ReactNode
}) {
  const s = useStyles()
  return (
    <main className={s.page}>
      <div className={s.hero} style={{ background: variation.band ?? `linear-gradient(135deg, ${variation.colour}, #031E4C)` }} aria-hidden />
      <div className={s.brand}>
        <Artwork svg={variation.artwork.mark} height={64} />
        <ProductLogo variation={variation} dark height={22} />
        {tagline && <Text size={200} style={{ opacity: 0.85 }}>{tagline}</Text>}
      </div>
      <div className={s.card}>
        {org && (
          <div className={s.org}>
            {org.logo && <img className={s.orgLogo} src={org.logo} alt="" />}
            <h1 className={s.orgName}>{org.name}</h1>
          </div>
        )}
        {children}
      </div>
      <footer className={s.foot}>Powered by <ProductLogo variation={variation} dark={dark} height={13} /> · SyncLytics</footer>
    </main>
  )
}
