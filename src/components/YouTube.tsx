// The YouTube page, /portfolio/youtube/, opened by the camera on the island
// taking a photo (src/lib/snap.ts). Shreyas's channel as a film: the banner
// ("a film by shreyas venadan") seen through a camera's viewfinder, the
// photo just taken pinned beside it, the featured film up in lights on a
// cinema marquee, the rest of the films on a contact sheet of negatives
// (point at one and it's ringed in grease pencil), and the shorts running
// past on a reel of film. Any of them plays in a projector-dark viewer.
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { channel, featured, films, shorts, thumb, watch, type Video } from '../data/youtube'
import { prefersReducedMotion } from '../lib/sections'
import Grain from './Grain'
import PhotoViewer from './PhotoViewer'

const base = import.meta.env.BASE_URL

// Back to the island. Come from there, it's a step back in history, so the
// browser puts them back where they were.
function backToIsland(e: React.MouseEvent) {
  const home = new URL(base, window.location.href)
  const from = document.referrer && new URL(document.referrer)
  if (from && from.origin === home.origin && from.pathname === home.pathname && history.length > 1) {
    e.preventDefault()
    history.back()
  }
}

// "13 aug 2026".
const when = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' }).toLowerCase()

type Playing = { video: Video; short: boolean }

function PlayIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M8 5.14v13.72a1 1 0 0 0 1.52.85l11.1-6.86a1 1 0 0 0 0-1.7L9.52 4.29A1 1 0 0 0 8 5.14Z" />
    </svg>
  )
}

// A running timecode, hh:mm:ss:ff at 24 frames a second, from when the page
// opened. Written straight into the element, so the page doesn't re-render
// 24 times a second.
function Timecode() {
  const el = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const start = performance.now()
    const pad = (n: number) => String(n).padStart(2, '0')
    const draw = () => {
      const f = Math.floor(((performance.now() - start) / 1000) * 24)
      const s = Math.floor(f / 24)
      if (el.current) el.current.textContent = `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}:${pad(f % 24)}`
    }
    draw()
    if (prefersReducedMotion()) return
    const timer = window.setInterval(draw, 1000 / 24)
    return () => window.clearInterval(timer)
  }, [])
  return <span ref={el} />
}

// The banner, through the viewfinder: corner marks, REC, the timecode and
// the camera's settings round the edge.
function Viewfinder() {
  return (
    <div className="yt-hero">
      <img src={channel.banner} alt="Channel banner: a plane's wing over red-lit clouds at dusk, and the words “a film by Shreyas Venadan”." className="yt-banner" />
      <div className="yt-bars" aria-hidden />
      <div className="yt-finder" aria-hidden>
        <span className="yt-corner yt-tl" />
        <span className="yt-corner yt-tr" />
        <span className="yt-corner yt-bl" />
        <span className="yt-corner yt-br" />
        <span className="yt-rec">
          <i /> rec
        </span>
        <span className="yt-settings">4k · 24p · 180°</span>
        <span className="yt-time">
          <Timecode />
        </span>
        <span className="yt-lens">iso 800 · f/1.8</span>
        <span className="yt-cross" />
      </div>
    </div>
  )
}

// The channel itself, under the banner: its picture, name and handle, what
// it's about, and the way to it.
function ChannelCard({ photo }: { photo: string | null }) {
  const [open, setOpen] = useState(false)
  // The photo's shape, the screen's when it was taken, known once it loads.
  const [ratio, setRatio] = useState(16 / 10)
  return (
    <section className="yt-card">
      <img src={channel.avatar} alt="" className="yt-avatar" />
      <div className="yt-who">
        <p className="yt-kicker font-display">filmmaker · storyteller</p>
        <h1 className="yt-name">{channel.name}</h1>
        <p className="yt-handle">
          {channel.handle} · {films.length} films · {shorts.length} shorts
        </p>
        <p className="yt-tagline font-display">“{channel.tagline}”</p>
        <div className="yt-actions">
          <a href={`${channel.url}?sub_confirmation=1`} target="_blank" rel="noreferrer" className="yt-subscribe font-display">
            subscribe
          </a>
          <a href={channel.url} target="_blank" rel="noreferrer" className="yt-visit font-display">
            the channel ↗
          </a>
        </div>
      </div>
      {/* The photo the camera on the island just took: opens bigger. */}
      {photo && (
        <figure className="yt-snap">
          <span className="polaroid-tape" aria-hidden />
          <button type="button" onClick={() => setOpen(true)} aria-label="View the photo bigger">
            <img src={photo} alt="The island, as the camera on the tripod just saw it." onLoad={(e) => setRatio(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight || ratio)} />
          </button>
          <figcaption className="font-display">the island, just now</figcaption>
        </figure>
      )}
      {photo && open && (
        <PhotoViewer
          items={[{ full: photo, thumb: photo, caption: 'the island, just now', alt: 'The island, as the camera on the tripod just saw it.', ratio }]}
          index={0}
          setIndex={() => {}}
          onClose={() => setOpen(false)}
        />
      )}
    </section>
  )
}

// The featured film (data/youtube.ts), up in lights: a cinema marquee with
// chasing bulbs over the screen.
function NowShowing({ play }: { play: (p: Playing) => void }) {
  const film = featured
  return (
    <section className="yt-section yt-now">
      <div className="yt-marquee font-display" aria-hidden>
        <span className="yt-bulbs" />
        <span className="yt-marquee-text">
          now showing <b>{film.title}</b>
        </span>
        <span className="yt-bulbs" />
      </div>
      <h2 className="sr-only">Now showing: {film.title}</h2>
      <button type="button" className="yt-screen" onClick={() => play({ video: film, short: false })} aria-label={`Play ${film.title}`}>
        <img src={thumb(film)} alt="" />
        <span className="yt-screen-play">
          <PlayIcon className="ml-1 h-9 w-9" />
        </span>
      </button>
      <p className="yt-screen-meta">
        released {when(film.date)} · runs {film.length}
      </p>
    </section>
  )
}

// The other films, newest first, on a contact sheet: each a frame of negative, edge-printed with
// its number and date; pointed at, it's ringed in red grease pencil.
function ContactSheet({ play }: { play: (p: Playing) => void }) {
  const rest = films.filter((v) => v !== featured)
  return (
    <section className="yt-section">
      <h2 className="yt-heading font-display">the films</h2>
      <p className="yt-sub">Every one on the contact sheet. Pick a frame.</p>
      <ol className="yt-sheet">
        {rest.map((v, i) => (
          <li key={v.id} className="yt-frame">
            <span className="yt-edge font-mono" aria-hidden>
              <span>SV 400</span>
              <span>▸ {String(i + 2).padStart(2, '0')}A</span>
            </span>
            <button type="button" onClick={() => play({ video: v, short: false })} aria-label={`Play ${v.title}`}>
              <span className="yt-shot">
                <img src={thumb(v)} alt="" loading="lazy" decoding="async" />
                <span className="yt-runtime font-mono">{v.length}</span>
              </span>
              {/* The grease-pencil ring, drawn on when pointed at. */}
              <svg className="yt-ring" viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden>
                <path d="M8 32 C6 12 30 3 54 4 C80 5 97 16 95 32 C93 50 70 58 46 57 C22 56 5 47 9 28 C11 20 18 14 26 11" pathLength="1" />
              </svg>
            </button>
            <span className="yt-edge yt-edge-low font-mono" aria-hidden>
              <span>{when(v.date)}</span>
              <span>▸ {String(i + 2).padStart(2, '0')}</span>
            </span>
            <p className="yt-label font-display">{v.title}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}

// The shorts, on a strip of film drifting past. It stops when pointed at,
// touched or tabbed into, and scrolls by hand too.
function Reel({ play }: { play: (p: Playing) => void }) {
  const strip = useRef<HTMLDivElement>(null)
  const held = useRef(false)
  useEffect(() => {
    const el = strip.current
    if (!el || prefersReducedMotion()) return
    let raf = 0
    let last = performance.now()
    let carry = 0
    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      if (!held.current) {
        // scrollLeft only takes whole pixels on some browsers, so the
        // fractions are saved up.
        carry += dt * 28
        const whole = Math.floor(carry)
        carry -= whole
        el.scrollLeft += whole
        // The list is there twice; past the first, back to the start.
        const half = el.scrollWidth / 2
        if (el.scrollLeft >= half) el.scrollLeft -= half
      }
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [])
  const hold = (on: boolean) => () => (held.current = on)
  return (
    <section className="yt-section yt-reel-section">
      <h2 className="yt-heading font-display">the shorts</h2>
      <p className="yt-sub">A reel of little moments. Hover to stop it.</p>
      <div
        ref={strip}
        className="yt-reel"
        onPointerEnter={hold(true)}
        onPointerLeave={hold(false)}
        onPointerDown={hold(true)}
        onFocus={hold(true)}
        onBlur={hold(false)}
      >
        <ul>
          {[...shorts, ...shorts].map((v, i) => {
            const copy = i >= shorts.length
            return (
              <li key={`${v.id}-${copy ? 'b' : 'a'}`} aria-hidden={copy || undefined}>
                <button type="button" tabIndex={copy ? -1 : undefined} onClick={() => play({ video: v, short: true })} aria-label={`Play short: ${v.title}`}>
                  <img src={thumb(v)} alt="" loading="lazy" decoding="async" />
                  <span className="yt-reel-title font-display">{v.title}</span>
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}

// The viewer: the video playing in a dark room, as if projected. Escape, ✕
// or the dark round it close it.
function Projector({ playing, onClose }: { playing: Playing; onClose: () => void }) {
  const closeBtn = useRef<HTMLButtonElement>(null)
  const { video, short } = playing
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null
    closeBtn.current?.focus()
    const overflow = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      document.documentElement.style.overflow = overflow
      window.removeEventListener('keydown', onKey)
      back?.focus()
    }
  }, [onClose])
  return createPortal(
    <div className="yt-projector" role="dialog" aria-modal="true" aria-label={video.title} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`yt-projected${short ? ' yt-projected-short' : ''}`}>
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&rel=0&modestbranding=1`}
          title={video.title}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
        />
      </div>
      <div className="yt-projector-bar">
        <p className="font-display">{video.title}</p>
        <a href={watch(video, short)} target="_blank" rel="noreferrer" className="font-display">
          on youtube ↗
        </a>
        <button ref={closeBtn} type="button" onClick={onClose} aria-label="Close" className="yt-close">
          ✕
        </button>
      </div>
    </div>,
    document.body,
  )
}

export default function YouTube({ photo }: { photo: string | null }) {
  const [playing, setPlaying] = useState<Playing | null>(null)
  const close = useCallback(() => setPlaying(null), [])
  return (
    <>
      <a href={base} onClick={backToIsland} className="dive-back font-display">
        ← back to the island
      </a>
      <main className="yt-page">
        <Viewfinder />
        <ChannelCard photo={photo} />
        <NowShowing play={setPlaying} />
        <ContactSheet play={setPlaying} />
        <Reel play={setPlaying} />
        <footer className="yt-credits">
          <p className="yt-credits-small font-display">a film by</p>
          <p className="yt-credits-name">{channel.name}</p>
          <p className="yt-credits-small">
            <a href={channel.url} target="_blank" rel="noreferrer" className="font-display">
              more on youtube ↗
            </a>
          </p>
        </footer>
      </main>
      <Grain />
      {playing && <Projector playing={playing} onClose={close} />}
    </>
  )
}
