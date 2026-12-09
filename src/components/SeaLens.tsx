// The SeaLens page: a dive boat out on the bay at Padangbai (scene3d/dive.ts),
// with the longer story of SeaLens beside it, or below it on phones.
import { useEffect, useRef } from 'react'
import { projects } from '../data/content'
import { pageReady } from '../lib/lockOn'
import { prefersReducedMotion } from '../lib/sections'
import { createDive } from '../scene3d/dive'

const project = projects.find((p) => p.title === 'SeaLens')!
const hostname = (url: string) => new URL(url).hostname.replace(/^www\./, '')

const hasWebGL = () => {
  try {
    return !!document.createElement('canvas').getContext('webgl2')
  } catch {
    return false
  }
}

// Back to the main page. Come from there, it's a step back in history, so
// the browser puts them back exactly where they were; otherwise the link
// takes them to SeaLens in the experience section.
function backToSea(e: React.MouseEvent) {
  const home = new URL(import.meta.env.BASE_URL, window.location.href)
  const from = document.referrer && new URL(document.referrer)
  if (from && from.origin === home.origin && from.pathname === home.pathname && history.length > 1) {
    e.preventDefault()
    history.back()
  }
}

// The website first, then the Mac app; at the top of the story and again at the end.
function Links() {
  return (
    <div className="dive-links font-display">
      {project.demo && (
        <a href={project.demo} target="_blank" rel="noreferrer">
          Visit {hostname(project.demo)}
        </a>
      )}
      {project.app && (
        <a href={project.app} target="_blank" rel="noreferrer">
          Get it on the Mac App Store
        </a>
      )}
      {project.repo && (
        <a href={project.repo} target="_blank" rel="noreferrer">
          View the code
        </a>
      )}
    </div>
  )
}

export default function SeaLens() {
  const scene = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (!hasWebGL()) return pageReady()
    const dive = createDive(scene.current!, { still: prefersReducedMotion(), onReady: pageReady })
    // The scene sits behind the page, so clicks are hit-tested by position,
    // and the cursor shows when it's over the sun or moon.
    const ignore = (e: Event) => !!(e.target as Element).closest('a, button, main')
    const point = (e: MouseEvent) => {
      document.body.style.cursor = !ignore(e) && dive.over(e.clientX, e.clientY) ? 'var(--cursor-pointer)' : ''
    }
    const click = (e: MouseEvent) => {
      if (ignore(e)) return
      dive.click(e.clientX, e.clientY)
      point(e)
    }
    window.addEventListener('click', click)
    window.addEventListener('pointermove', point)
    return () => {
      window.removeEventListener('click', click)
      window.removeEventListener('pointermove', point)
      document.body.style.cursor = ''
      dive.dispose()
    }
  }, [])

  return (
    <>
      <canvas ref={scene} className="dive-scene" aria-hidden />
      <a href={`${import.meta.env.BASE_URL}#sealens`} onClick={backToSea} className="dive-back font-display">
        ← back to the sea
      </a>

      <main className="dive-copy">
        <p className="dive-kicker font-display">Co-founder · Tech and marketing lead</p>
        <h1 className="dive-title font-display">
          {project.logo && <img src={project.logo} alt="" className="dive-logo" />}
          {project.title}
        </h1>
        <p className="dive-lead">{project.description}</p>
        <Links />

        {/* One column, or two side by side when the panel is wide (index.css). */}
        <div className="dive-sections">
        {project.details?.map((section) => (
          <section key={section.heading} className="dive-section">
            <h2 className="dive-heading font-display">{section.heading}</h2>
            {section.body && <p>{section.body}</p>}
            {section.points && (
              <ul className="dive-points">
                {section.points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            )}
            {section.links && (
              <ul className="dive-points">
                {section.links.map((link) => (
                  <li key={link.href}>
                    <a href={link.href} target="_blank" rel="noreferrer" className="dive-link">
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}

        <section className="dive-section">
          <h2 className="dive-heading font-display">Built with</h2>
          <p>{project.tech.join(', ')}</p>
        </section>
        </div>

        <Links />
      </main>
    </>
  )
}
