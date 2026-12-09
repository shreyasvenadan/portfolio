// The MyKaleidoscope page: a laptop on a desk, open on the team's weekly
// video call (scene3d/call.ts), with the longer story of the project beside
// it, or below it on phones. Built on the SeaLens page's layout (.dive-*).
import { useEffect, useRef } from 'react'
import { projects } from '../data/content'
import { prefersReducedMotion } from '../lib/sections'
import { createCallScene } from '../scene3d/call'
import { slug } from './ProjectCard'
import Grain from './Grain'

const project = projects.find((p) => p.title === 'MyKaleidoscope')!
const base = import.meta.env.BASE_URL

const hasWebGL = () => {
  try {
    return !!document.createElement('canvas').getContext('webgl2')
  } catch {
    return false
  }
}

// Back to the main page. Come from there, it's a step back in history, so
// the browser puts them back exactly where they were; otherwise the link
// takes them to MyKaleidoscope in the experience section.
function backToSea(e: React.MouseEvent) {
  const home = new URL(base, window.location.href)
  const from = document.referrer && new URL(document.referrer)
  if (from && from.origin === home.origin && from.pathname === home.pathname && history.length > 1) {
    e.preventDefault()
    history.back()
  }
}

export default function Kaleidoscope() {
  const scene = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (!hasWebGL()) return
    const call = createCallScene(scene.current!, { still: prefersReducedMotion() })
    return () => call.dispose()
  }, [])

  return (
    <>
      {/* The room's colours show until the scene draws, or without WebGL. */}
      <canvas ref={scene} className="call-scene" aria-label="A laptop on a desk, on a video call with the six of us. Click someone to make them jump." />
      <a href={`${base}#${slug(project.title)}`} onClick={backToSea} className="dive-back call-back font-display">
        ← back to the sea
      </a>

      <main className="dive-copy">
        {project.logo && <img src={project.logo} alt="" className="call-logo" />}
        <p className="dive-kicker font-display">
          Backend engineer · {project.role} · {project.location} · {project.period}
        </p>
        <h1 className="apple-name font-display">{project.title}</h1>
        <p className="dive-lead">{project.description}</p>

        <div className="dive-sections">
          {project.details?.map((section) => (
            <section key={section.heading} className={`dive-section${section.newColumn ? ' dive-new-column' : ''}`}>
              <h2 className="dive-heading font-display">{section.heading}</h2>
              {section.body && <p>{section.body}</p>}
              {section.points && (
                <ul className="dive-points">
                  {section.points.map((point) => (
                    <li key={point}>{point}</li>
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
      </main>
      <Grain />
    </>
  )
}
