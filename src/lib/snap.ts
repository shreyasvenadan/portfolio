// Going to the YouTube page: the camera on the island's tripod turns to
// face the screen and takes a photo (scene3d/world.ts). Its flash fills the
// screen white, and the page opens. The YouTube page starts on that same
// white (its <html> gets data-flash before first paint, see
// youtube/index.html), which fades away as the page develops, like a photo,
// and the photo just taken lands on it.
import { prefersReducedMotion } from './sections'

// Also read by the inline script in youtube/index.html.
const KEY = 'snap-at'
const PHOTO = 'snap-photo'

export const YOUTUBE_PAGE = `${import.meta.env.BASE_URL}youtube/`

// The flash: the screen goes white, holds, and the page opens. `photo` is
// the island as the camera saw it, as an image URL.
export function snapOver(photo: string | null) {
  try {
    sessionStorage.setItem(KEY, String(Date.now()))
    if (photo) sessionStorage.setItem(PHOTO, photo)
  } catch {
    // Without storage the next page just opens without the photo.
  }
  if (prefersReducedMotion()) {
    window.location.href = YOUTUBE_PAGE
    return
  }
  const flash = document.createElement('div')
  flash.className = 'snap-flash'
  flash.setAttribute('aria-hidden', 'true')
  document.body.append(flash)
  // A hard white burst, then a held white while the page goes.
  flash.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 60, fill: 'forwards' }).onfinish = () => {
    window.setTimeout(() => (window.location.href = YOUTUBE_PAGE), 260)
  }
  // Coming back to this page from the history cache, it'd still be white.
  window.addEventListener('pageshow', (e) => e.persisted && flash.remove(), { once: true })
}

// On arrival: if the camera brought us here, the white fades as the page
// develops. Returns the photo it took, if there is one, for the page to show.
export function snapDevelop(): string | null {
  const root = document.documentElement
  let photo: string | null = null
  try {
    photo = sessionStorage.getItem(PHOTO)
    sessionStorage.removeItem(PHOTO)
  } catch {
    // No storage, no photo.
  }
  if (!('flash' in root.dataset)) return null
  delete root.dataset.flash
  if (prefersReducedMotion()) return photo
  const cover = document.createElement('div')
  cover.className = 'snap-flash'
  cover.setAttribute('aria-hidden', 'true')
  document.body.append(cover)
  cover.animate([{ opacity: 1 }, { opacity: 1, offset: 0.15 }, { opacity: 0 }], { duration: 1600, easing: 'ease-out', fill: 'forwards' }).onfinish = () => cover.remove()
  return photo
}
