/**
 * What the person is told when the server cannot be reached (from the ZionEX Suite). The app's request helper reports
 * here; <ConnectionNotices> shows it. A background refresh that keeps failing is said once, then "Connected again" when
 * it is back; something the person just did that failed is said by the page itself.
 */
export const CONNECTION = 'zx-connection'
export type ConnectionNotice = 'background' | 'back' | 'stalled'

const say = (n: ConnectionNotice) => window.dispatchEvent(new CustomEvent<ConnectionNotice>(CONNECTION, { detail: n }))

let misses = 0
let told = false

/** A request reached the server (whatever it answered). */
export function reached() {
  misses = 0
  if (told) {
    told = false
    say('back')
  }
}

/** A request did not reach the server. `background`: a refresh the person did not ask for (the bell, a count). */
export function missed(background: boolean) {
  if (!background) return
  misses++
  if (misses >= 2 && !told) {
    told = true
    say('background')
  }
}

/** A request got no answer in time (the line stalled without breaking). */
export function stalled() {
  say('stalled')
}

/** Long work under way (imports, bulk changes): how many requests are on their way, for the progress card. */
export const BUSY = 'zx-busy'
let inflight = 0
export function busy(by: 1 | -1) {
  inflight = Math.max(0, inflight + by)
  window.dispatchEvent(new CustomEvent<number>(BUSY, { detail: inflight }))
}
