// The person's last click or key (from the ZionEX Suite): kept in localStorage, so every open tab counts. An app can
// tell its server how long ago it was (inputAge), so the page's own refreshes keep nobody signed in, and sign a person
// out after a quiet spell (watchIdle).

const KEY = 'zx-last-input'

function mark(): void {
  try { localStorage.setItem(KEY, String(Date.now())) } catch { /* private mode: the server's own check still applies */ }
}

function last(): number {
  try { return Number(localStorage.getItem(KEY)) || 0 } catch { return 0 }
}

let started = false

/** Start recording clicks and keys (once); opening the page counts as use. */
export function trackInput(): void {
  if (started || typeof window === 'undefined') return
  started = true
  mark()
  for (const e of ['pointerdown', 'keydown', 'wheel', 'touchstart']) addEventListener(e, mark, { capture: true, passive: true })
}

/** Whole seconds since the last click or key in any tab; null before anything is recorded. */
export function inputAge(): number | null {
  const at = last()
  return at ? Math.max(0, Math.floor((Date.now() - at) / 1000)) : null
}

/** Calls onIdle once the person has not clicked or typed for this many minutes (checked every half minute). */
export function watchIdle(minutes: number, onIdle: () => void): () => void {
  trackInput()
  const t = setInterval(() => {
    const age = inputAge()
    if (age !== null && age >= minutes * 60) {
      clearInterval(t)
      onIdle()
    }
  }, 30000)
  return () => clearInterval(t)
}
