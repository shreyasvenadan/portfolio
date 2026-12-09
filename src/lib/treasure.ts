// The treasure chest on the sea floor. It stays padlocked until every
// discovery on the island has been found (src/lib/discoveries.ts): clicking it
// before then rattles the lock and says how many are left. Once they're all
// found it bursts open: a flash, god rays, a beam of light, coins erupting
// out of it and raining down the whole screen, glitter, and then a note (its
// words are in data/content.ts).
import { treasureNote } from '../data/content'
import { showNote } from './bottle'
import { DISCOVERIES, foundDiscoveries } from './discoveries'
import { prefersReducedMotion } from './sections'
import { clank, fanfare } from './sound'

// What the chest itself does, drawn or 3D.
export type ChestHooks = {
  // Shaken against its lock.
  rattle(): void
  // Lock knocked off, lid thrown open (`still`: without the fuss).
  open(still: boolean): void
}

let busy = false

export const chestUnlocked = () => foundDiscoveries().size >= DISCOVERIES.length

// A click on the chest, whose top is at (x, y) on screen.
export function clickChest(x: number, y: number, hooks: ChestHooks) {
  if (busy) return
  if (!chestUnlocked()) {
    clank()
    hooks.rattle()
    lockedTag(x, y)
    return
  }
  busy = true
  fanfare()
  const still = prefersReducedMotion()
  hooks.open(still)
  if (!still) spectacle(x, y)
  window.setTimeout(() => showNote(treasureNote, () => (busy = false), 'treasure-note'), still ? 0 : 2600)
}

// --- locked --------------------------------------------------------------------------

let tag: HTMLElement | null = null
let tagTimer = 0

function lockedTag(x: number, y: number) {
  tag?.remove()
  window.clearTimeout(tagTimer)
  const found = foundDiscoveries().size
  const total = DISCOVERIES.length
  tag = document.createElement('div')
  tag.className = 'chest-tag font-display'
  tag.setAttribute('role', 'status')
  const head = document.createElement('p')
  head.className = 'chest-tag-head'
  head.textContent = `locked · ${found}/${total} discoveries`
  const sub = document.createElement('p')
  sub.className = 'chest-tag-sub'
  sub.textContent =
    total - found === 1 ? 'One secret left on the island. Find it to open the chest.' : 'Find every secret on the island to open it.'
  tag.append(head, sub)
  tag.style.left = `${Math.min(window.innerWidth - 150, Math.max(150, x))}px`
  // Pinned to the page where the chest is, so it scrolls away with it.
  tag.style.top = `${Math.max(90, y - 16) + window.scrollY}px`
  document.body.append(tag)
  const mine = tag
  tagTimer = window.setTimeout(() => {
    mine.classList.add('chest-tag-out')
    window.setTimeout(() => mine.remove(), 300)
  }, 3200)
}

// --- the spectacle -------------------------------------------------------------------

const rand = (lo: number, hi: number) => lo + Math.random() * (hi - lo)
const COINS = ['#ffd166', '#ffc23d', '#ffe08a']
const GEMS = ['#ff5d8f', '#4fd1ff', '#7cf29c', '#b98cff']

function spectacle(x: number, y: number) {
  const W = window.innerWidth
  const H = window.innerHeight
  const layer = document.createElement('div')
  layer.className = 'treasure'
  layer.setAttribute('aria-hidden', 'true')
  document.body.append(layer)
  const add = (className: string, style: Partial<CSSStyleDeclaration> = {}) => {
    const el = document.createElement('div')
    el.className = className
    Object.assign(el.style, style)
    layer.append(el)
    return el
  }
  const at = (el: HTMLElement, size: number) => {
    el.style.width = el.style.height = `${size}px`
    el.style.left = `${x - size / 2}px`
    el.style.top = `${y - size / 2}px`
  }

  // A flash of gold light from the chest, washing over the screen.
  add('treasure-flash', { background: `radial-gradient(circle at ${x}px ${y}px, rgb(255 244 200 / 0.95), rgb(255 200 80 / 0.55) 25%, rgb(255 170 40 / 0) 70%)` }).animate(
    [{ opacity: 0 }, { opacity: 1, offset: 0.08 }, { opacity: 0 }],
    { duration: 1600, easing: 'ease-out', fill: 'both' },
  )

  // God rays turning slowly behind it all.
  const raysSize = Math.hypot(W, H) * 2
  const rays = add('treasure-rays')
  at(rays, raysSize)
  rays.animate(
    [
      { opacity: 0, transform: 'rotate(0deg) scale(0.2)' },
      { opacity: 0.8, transform: 'rotate(25deg) scale(1)', offset: 0.2 },
      { opacity: 0.55, transform: 'rotate(70deg) scale(1)', offset: 0.7 },
      { opacity: 0, transform: 'rotate(100deg) scale(1.05)' },
    ],
    { duration: 5200, easing: 'linear', fill: 'both' },
  )

  // A beam of light shooting up out of the chest.
  const beam = add('treasure-beam', { left: `${x - 90}px`, top: '0', height: `${y}px` })
  beam.animate(
    [
      { opacity: 0, transform: 'scaleY(0) scaleX(0.3)' },
      { opacity: 1, transform: 'scaleY(1) scaleX(1)', offset: 0.12 },
      { opacity: 0.8, transform: 'scaleY(1) scaleX(0.8)', offset: 0.6 },
      { opacity: 0, transform: 'scaleY(1) scaleX(0.2)' },
    ],
    { duration: 3400, easing: 'ease-out', fill: 'both' },
  )

  // Shockwaves.
  for (const [delay, colour] of [
    [0, '#fff3c4'],
    [180, '#ffd166'],
    [380, '#ffab3d'],
  ] as const) {
    const ring = add('treasure-ring', { borderColor: colour })
    at(ring, 40)
    ring.animate(
      [
        { opacity: 1, transform: 'scale(0)' },
        { opacity: 0, transform: `scale(${Math.max(W, H) / 14})` },
      ],
      { duration: 1400, delay, easing: 'cubic-bezier(0.1, 0.7, 0.3, 1)', fill: 'both' },
    )
  }

  // Coins and gems erupting out of the chest, arcing up and falling away.
  const gravity = H * 1.6
  for (let i = 0; i < 110; i++) {
    const gem = i % 7 === 0
    const size = gem ? rand(14, 22) : rand(16, 30)
    const el = add(gem ? 'treasure-gem' : 'treasure-coin')
    el.style.width = el.style.height = `${size}px`
    el.style.setProperty('--c', gem ? GEMS[i % GEMS.length] : COINS[i % COINS.length])
    const angle = -Math.PI / 2 + rand(-0.75, 0.75)
    const speed = H * rand(0.9, 1.7)
    const [vx, vy] = [Math.cos(angle) * speed, Math.sin(angle) * speed]
    const duration = rand(1.8, 2.8)
    const spin = rand(2, 6) * (Math.random() < 0.5 ? -1 : 1)
    const frames: Keyframe[] = []
    for (let k = 0; k <= 14; k++) {
      const s = (k / 14) * duration
      const px = x + vx * s - size / 2
      const py = y + vy * s + 0.5 * gravity * s * s - size / 2
      frames.push({ transform: `translate(${px}px, ${py}px) rotateY(${spin * 360 * (k / 14)}deg) rotate(${k * 12 * spin}deg)`, opacity: k === 14 ? 0 : 1 })
    }
    el.animate(frames, { duration: duration * 1000, delay: rand(0, 650), easing: 'linear', fill: 'both' })
  }

  // Then gold raining down the whole screen.
  for (let i = 0; i < 150; i++) {
    const gem = i % 9 === 0
    const size = gem ? rand(12, 20) : rand(14, 26)
    const el = add(gem ? 'treasure-gem' : 'treasure-coin')
    el.style.width = el.style.height = `${size}px`
    el.style.setProperty('--c', gem ? GEMS[i % GEMS.length] : COINS[i % COINS.length])
    const x0 = rand(-20, W + 20)
    const sway = rand(20, 70) * (Math.random() < 0.5 ? -1 : 1)
    const spin = rand(2, 5)
    el.animate(
      [
        { transform: `translate(${x0}px, ${-40}px) rotateY(0deg)` },
        { transform: `translate(${x0 + sway}px, ${H * 0.5}px) rotateY(${spin * 180}deg) rotate(${sway}deg)`, offset: 0.5 },
        { transform: `translate(${x0 - sway * 0.4}px, ${H + 40}px) rotateY(${spin * 360}deg) rotate(${-sway}deg)` },
      ],
      { duration: rand(1800, 3000), delay: 500 + rand(0, 2600), easing: 'cubic-bezier(0.4, 0, 0.9, 0.7)', fill: 'both' },
    )
  }

  // Glitter twinkling all over.
  for (let i = 0; i < 70; i++) {
    const size = rand(10, 26)
    const el = add('treasure-glint', { left: `${rand(0, W)}px`, top: `${rand(0, H)}px` })
    el.style.width = el.style.height = `${size}px`
    el.animate(
      [
        { opacity: 0, transform: 'scale(0) rotate(0deg)' },
        { opacity: 1, transform: 'scale(1) rotate(45deg)', offset: 0.4 },
        { opacity: 0, transform: 'scale(0) rotate(90deg)' },
      ],
      { duration: rand(600, 1100), delay: 200 + rand(0, 3600), easing: 'ease-out', fill: 'both' },
    )
  }

  window.setTimeout(() => layer.remove(), 6500)
}
