// Going to the MyKaleidoscope page, you join the team's call: a pre-join
// window, like a video call app's, zooms out of the card (the meeting, who's
// already in it, me on my webcam, Cancel and Join), a cursor glides over
// and presses Join, and the window closes and the page opens, where
// everyone's cameras come on. Escape stops it.
import { prefersReducedMotion } from './sections'

// Who's on the call already, as their initials (scene3d/call.ts).
const PEOPLE: [string, string, string][] = [
  ['SV', 'Shreyas Venadan', '#2f62a3'],
  ['TP', 'Thuy Pham', '#c2577a'],
  ['MA', 'Michael Angelo', '#c9831c'],
  ['AT', 'Aaron Tran', '#3c8d5a'],
  ['AS', 'Atharva Shanware', '#d8573c'],
  ['TD', 'Taniya Dastakeer', '#8a5bb5'],
]

const MIC = `<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></svg>`
const CAMERA = `<svg viewBox="0 0 24 24"><rect x="3" y="6.5" width="13" height="11" rx="2.5"/><path d="M16 10.5l5-3v9l-5-3z"/></svg>`
// The site's own cursor, a fishing hook (public/cursors, index.css), and the
// same hook baited with a worm, as over anything you can press. Its point,
// the hotspot, is at (6, 7).
const CURSORS = `${import.meta.env.BASE_URL}cursors/`
const HOOK = { x: 6, y: 7 }

// When each step happens, in ms from the click.
const SHOWN = 420
const MOVE = 700
const PRESS = 160
const CLOSE = 200

// Start loading my webcam (scene3d/call.ts) before it's needed, as the link
// is hovered, so it's there as soon as the window opens.
export const warmJoin = () => void import('../scene3d/call').catch(() => {})

// Join the call from `card` and go to `url`. `at`, where the click was, is
// where the cursor sets off from.
export function joinCall(url: string, card: Element, at?: { x: number; y: number }) {
  const leave = () => {
    window.location.href = url
  }
  if (prefersReducedMotion()) return leave()

  const wrap = document.createElement('div')
  wrap.className = 'join'
  wrap.setAttribute('aria-hidden', 'true')
  wrap.innerHTML = `
    <div class="join-backdrop"></div>
    <div class="join-window">
      <div class="join-body">
        <p class="join-kicker">You're invited to</p>
        <p class="join-title">Kaleidoscope Path · weekly sprint review</p>
        <div class="join-preview">
          <span class="join-you">SV</span>
          <canvas class="join-cam"></canvas>
          <span class="join-name">Shreyas Venadan</span>
        </div>
        <div class="join-in">
          <span class="join-faces">${PEOPLE.map(([initials, , colour]) => `<span style="background:${colour}">${initials}</span>`).join('')}</span>
          <span>${PEOPLE.length} people are in this call</span>
        </div>
        <div class="join-controls">
          <span class="join-toggle">${MIC}</span>
          <span class="join-toggle">${CAMERA}</span>
          <span class="join-gap"></span>
          <span class="join-cancel">Cancel</span>
          <span class="join-go">Join</span>
        </div>
      </div>
    </div>
    <div class="join-pointer"><img src="${CURSORS}hook.svg" alt="" /><img class="join-bait" src="${CURSORS}hook-pointer.svg" alt="" /></div>`
  document.body.append(wrap)
  const win = wrap.querySelector<HTMLElement>('.join-window')!
  const backdrop = wrap.querySelector<HTMLElement>('.join-backdrop')!
  const go = wrap.querySelector<HTMLElement>('.join-go')!
  const pointer = wrap.querySelector<HTMLElement>('.join-pointer')!

  // My webcam in the preview, as on the call (scene3d/call.ts), loaded only
  // now; until it draws, or without WebGL, my initials.
  let cam: { dispose(): void } | null = null
  let gone = false
  const camera = wrap.querySelector<HTMLCanvasElement>('.join-cam')!
  import('../scene3d/call')
    .then(({ webcamPreview }) => {
      if (gone) return
      cam = webcamPreview(camera)
      camera.classList.add('join-live')
    })
    .catch(() => {})
  const stop = () => {
    gone = true
    cam?.dispose()
  }

  // The window zooms out of the card, from where it is on the screen.
  const r = card.getBoundingClientRect()
  const w = win.getBoundingClientRect()
  const dx = r.left + r.width / 2 - (w.left + w.width / 2)
  const dy = r.top + r.height / 2 - (w.top + w.height / 2)
  win.animate([{ transform: `translate(${dx}px, ${dy}px) scale(0.2)`, opacity: 0 }, { transform: 'none', opacity: 1 }], {
    duration: SHOWN,
    easing: 'cubic-bezier(0.2, 0.9, 0.3, 1.1)',
  })
  backdrop.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 })

  // Then the cursor glides from where they clicked (or the corner below the
  // window, from the keyboard) to Join, in a gentle curve, and presses it.
  const from = at && (at.x || at.y) ? at : { x: w.right + 40, y: w.bottom + 60 }
  let to = from
  const place = (p: { x: number; y: number }, scale = 1) => ({ transform: `translate(${p.x - HOOK.x}px, ${p.y - HOOK.y}px) scale(${scale})` })
  Object.assign(pointer.style, place(from))
  const timers: number[] = []
  const later = (ms: number, f: () => void) => timers.push(window.setTimeout(f, ms))
  later(SHOWN, () => {
    // Where Join is now the window's in place.
    const b = go.getBoundingClientRect()
    to = { x: b.left + b.width * 0.55, y: b.top + b.height * 0.6 }
    const mid = { x: (from.x + to.x) / 2 + (to.y - from.y) * 0.15, y: (from.y + to.y) / 2 - Math.abs(to.x - from.x) * 0.12 }
    pointer.animate([{ ...place(from), opacity: 0 }, { ...place(mid), opacity: 1, offset: 0.5 }, { ...place(to), opacity: 1 }], {
      duration: MOVE,
      easing: 'cubic-bezier(0.45, 0, 0.25, 1)',
      fill: 'forwards',
    })
  })
  // Over Join, the worm goes on the hook.
  later(SHOWN + MOVE * 0.85, () => pointer.classList.add('join-baited'))
  later(SHOWN + MOVE + 80, () => {
    pointer.animate([place(to), place(to, 0.82), place(to)], { duration: PRESS, fill: 'forwards' })
    go.classList.add('join-pressed')
  })
  later(SHOWN + MOVE + 80 + PRESS, () => {
    go.classList.remove('join-pressed')
    go.textContent = 'Joining…'
  })
  // Joined: the window closes, and on to the call. The page stays dimmed
  // behind until the next one draws.
  later(SHOWN + MOVE + 80 + PRESS + 260, () => {
    pointer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: 'forwards' })
    win.animate([{ transform: 'none', opacity: 1 }, { transform: 'scale(0.94)', opacity: 0 }], { duration: CLOSE, easing: 'ease-in', fill: 'forwards' }).onfinish = () => {
      stop()
      leave()
    }
  })

  // Escape stops it, and the window shrinks back into the card.
  const keys = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return
    document.removeEventListener('keydown', keys)
    timers.forEach(clearTimeout)
    for (const a of wrap.getAnimations({ subtree: true })) a.cancel()
    win.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${dx}px, ${dy}px) scale(0.2)`, opacity: 0 }], { duration: 260, easing: 'ease-in', fill: 'forwards' })
    pointer.style.opacity = '0'
    backdrop.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: 'forwards' }).onfinish = () => {
      stop()
      wrap.remove()
    }
  }
  document.addEventListener('keydown', keys)
  // Coming back to this page from the history cache, it'd still be covered.
  window.addEventListener(
    'pageshow',
    (e) => {
      if (!e.persisted) return
      stop()
      wrap.remove()
    },
    { once: true },
  )
}
