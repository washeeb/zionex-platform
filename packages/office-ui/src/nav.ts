import { useEffect, useState } from 'react'
import { confirmLeave, hasUnsaved } from './unsaved.js'

/**
 * Moving between pages without reloading the app (from the ZionEX Suite): the address bar, Back and Forward work as for
 * any site, and a page with unsaved changes asks first. The app's pages live under a base address (`/office`, `/app`);
 * paths inside the app are written without it ("/staff").
 */
const EVENT = 'zx-navigate'
let base = ''

/** Set once by the app before it renders: where its pages live, e.g. "/app". */
export function setBase(path: string) {
  base = path.replace(/\/+$/, '')
}

/** The address of a page inside the app, as a link's href. */
export function href(path: string): string {
  if (/^[a-z]+:/i.test(path) || path.startsWith(base + '/') || path === base) return path
  return `${base}${path.startsWith('/') ? path : `/${path}`}`
}

/** The page on screen, without the base ("/staff"; "/" for the start page). */
export function currentPath(): string {
  const p = typeof location === 'undefined' ? '/' : location.pathname
  const inner = base && p.startsWith(base) ? p.slice(base.length) : p
  return inner === '' ? '/' : inner.replace(/\/+$/, '') || '/'
}

/** Open a page of the app. With unsaved changes on this page, the person is asked first. */
export function navigate(to: string, replace = false) {
  const target = href(to)
  if (target === location.pathname + location.search) return
  confirmLeave(() => go(target, replace))
}

function go(target: string, replace: boolean) {
  if (replace) history.replaceState(null, '', target)
  else history.pushState(null, '', target)
  window.dispatchEvent(new Event(EVENT))
  // A new page starts at the top and tells screen readers where it is.
  document.querySelector<HTMLElement>('[data-zx-main]')?.scrollTo?.({ top: 0 })
}

let shown = typeof location === 'undefined' ? '' : location.pathname + location.search

/** The page on screen (without the base), and its query; follows links, Back and Forward. */
export function usePath(): { path: string; query: URLSearchParams } {
  const read = () => ({ path: currentPath(), query: new URLSearchParams(location.search) })
  const [at, setAt] = useState(read)
  useEffect(() => {
    const update = () => {
      shown = location.pathname + location.search
      setAt(read())
    }
    const back = () => {
      const to = location.pathname + location.search
      if (to === shown || !hasUnsaved()) { update(); return }
      history.pushState(null, '', shown) // stay on the page with the changes while the person decides
      confirmLeave(() => go(to, false))
    }
    window.addEventListener('popstate', back)
    window.addEventListener(EVENT, update)
    return () => {
      window.removeEventListener('popstate', back)
      window.removeEventListener(EVENT, update)
    }
  }, [])
  return at
}

/** A plain click on a link inside the app: handled here (no reload). A middle or Ctrl click opens a new tab as usual. */
export function linkClick(e: React.MouseEvent, to: string) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  e.preventDefault()
  navigate(to)
}
