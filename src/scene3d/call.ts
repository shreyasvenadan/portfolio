// The scene behind the MyKaleidoscope page: a laptop on a desk, in the
// island's cel-shaded, ink-outlined style, open on the team's weekly video
// call. The camera starts back from the desk and closes in on the laptop.
//
// The call is live: each of the six people on it (the five of us from RMIT
// and Thuy, our product owner at Spectrum Tuition) is a 3D character
// (scene3d/character.ts) sitting in their own room, filmed by their own
// webcam. Every frame, each webcam is drawn into its tile of a render target,
// the call's window (top bar, names, toolbar) is drawn over that, and the
// result is the laptop's screen. Whoever's talking gets the green border;
// click someone to make them jump, and hand them the floor. Their eyes follow
// the cursor.
//
// On wide screens the laptop sits on the left with the page's text on the
// right; on narrow ones it's at the top and the text scrolls up over it.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { Character, type Gaze, type Look } from './character'
import { inked, jitter, outlineUniforms, plain, seeded, toon } from './toon'

export type CallScene = { dispose(): void }

const BASE = import.meta.env.BASE_URL

// --- The people on the call -------------------------------------------------
// Roughly how each of us looks: Thuy and Aaron are Vietnamese, Michael is
// Indonesian, and Taniya, Atharva and I are Indian.
type Backdrop = 'shelf' | 'window' | 'plants' | 'poster' | 'logo' | 'frames'
type Person = { name: string; look: Look; wall: string; backdrop: Backdrop; lamp: string }
const PEOPLE: Person[] = [
  { name: 'Shreyas Venadan', look: {}, wall: '#d8e2e6', backdrop: 'shelf', lamp: '#fff1dc' },
  {
    name: 'Thuy Pham · Spectrum',
    look: { skin: '#efc9a3', hair: '#17110e', hairLight: '#2c211b', cut: 'long', shirt: 'button', top: '#f6f2ea', topDark: '#d9d2c4' },
    wall: '#f3ece0',
    backdrop: 'logo',
    lamp: '#fff7ea',
  },
  {
    name: 'Michael Angelo',
    look: { skin: '#cf9a6b', hair: '#1b120d', hairLight: '#33231a', cut: 'short', shirt: 'tee', top: '#20242c', topDark: '#111418' },
    wall: '#c9d6c3',
    backdrop: 'window',
    lamp: '#f4f8ff',
  },
  {
    name: 'Aaron Tran',
    look: { skin: '#ecc39c', hair: '#141010', hairLight: '#2a2220', cut: 'short', glasses: true, shirt: 'tee', top: '#3c8d5a', topDark: '#2c6c44' },
    wall: '#e9d6c0',
    backdrop: 'poster',
    lamp: '#ffe9cc',
  },
  {
    name: 'Atharva Shanware',
    look: { skin: '#a8703f', hair: '#1b120d', hairLight: '#33231a', cut: 'short', beard: true, shirt: 'button', top: '#e45a3c', topDark: '#b8432a' },
    wall: '#d4cfe4',
    backdrop: 'frames',
    lamp: '#fff1dc',
  },
  {
    name: 'Taniya Dastakeer',
    look: { skin: '#b57a4c', hair: '#1a1210', hairLight: '#2e211b', cut: 'long', shirt: 'button', top: '#8a5bb5', topDark: '#6c4593' },
    wall: '#f0e2cf',
    backdrop: 'plants',
    lamp: '#ffeed6',
  },
]

// --- The call's window, drawn on a canvas ---------------------------------------
// Laid out on a 1600 × 1000 canvas (the screen is 16:10): a top bar, the six
// webcams in a 3 × 2 grid, and the toolbar along the bottom.
const W = 1600
const H = 1000
// The Mac's menu bar, with the notch in the middle of it, then the call's
// own title bar under it.
const MENU = 34
const NOTCH = 200
const TOP = 56
const BOTTOM = 104
const GAP = 10
const GRID = { x: 18, y: MENU + TOP + 12, w: W - 36, h: H - MENU - TOP - BOTTOM - 24 }
const TILE_W = (GRID.w - GAP * 2) / 3
const TILE_H = (GRID.h - GAP) / 2
const tileRect = (i: number) => ({
  x: GRID.x + (i % 3) * (TILE_W + GAP),
  y: GRID.y + Math.floor(i / 3) * (TILE_H + GAP),
  w: TILE_W,
  h: TILE_H,
})
const TALK = '#2fd16a'
// The circles behind people's initials while their camera's off.
const AVATARS = ['#2f62a3', '#c2577a', '#c9831c', '#3c8d5a', '#d8573c', '#8a5bb5']
const SANS = '"Figtree", system-ui, sans-serif'
const HAND = '"Pencil Child", "Comic Sans MS", cursive'

function rounded(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

// The toolbar's icons, each drawn round (x, y), about 40px across.
function mic(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, muted: boolean, colour: string) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(s, s)
  ctx.strokeStyle = colour
  ctx.fillStyle = colour
  ctx.lineWidth = 2.6
  ctx.lineCap = 'round'
  rounded(ctx, -5, -13, 10, 17, 5)
  ctx.fill()
  ctx.beginPath()
  ctx.arc(0, -2, 9, 0.15 * Math.PI, 0.85 * Math.PI)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(0, 7)
  ctx.lineTo(0, 12)
  ctx.stroke()
  if (muted) {
    ctx.strokeStyle = '#e8483f'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(-11, -14)
    ctx.lineTo(11, 12)
    ctx.stroke()
  }
  ctx.restore()
}

function icon(ctx: CanvasRenderingContext2D, kind: string, x: number, y: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.strokeStyle = '#e8e8ea'
  ctx.fillStyle = '#e8e8ea'
  ctx.lineWidth = 2.8
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  if (kind === 'video') {
    rounded(ctx, -17, -10, 24, 20, 4)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(9, -3)
    ctx.lineTo(18, -9)
    ctx.lineTo(18, 9)
    ctx.lineTo(9, 3)
    ctx.closePath()
    ctx.stroke()
  } else if (kind === 'people') {
    ctx.beginPath()
    ctx.arc(-5, -6, 6, 0, Math.PI * 2)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(-5, 14, 12, Math.PI * 1.1, Math.PI * 1.9)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(10, -4, 5, 0, Math.PI * 2)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(11, 14, 9, Math.PI * 1.2, Math.PI * 1.9)
    ctx.stroke()
  } else if (kind === 'chat') {
    rounded(ctx, -16, -13, 32, 22, 6)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(-8, 9)
    ctx.lineTo(-11, 16)
    ctx.lineTo(-1, 9)
    ctx.stroke()
  } else if (kind === 'share') {
    ctx.fillStyle = TALK
    rounded(ctx, -18, -15, 36, 30, 7)
    ctx.fill()
    ctx.strokeStyle = '#ffffff'
    ctx.beginPath()
    ctx.moveTo(0, 8)
    ctx.lineTo(0, -8)
    ctx.moveTo(-7, -1)
    ctx.lineTo(0, -8)
    ctx.lineTo(7, -1)
    ctx.stroke()
  } else if (kind === 'record') {
    ctx.beginPath()
    ctx.arc(0, 0, 14, 0, Math.PI * 2)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(0, 0, 6, 0, Math.PI * 2)
    ctx.fill()
  } else if (kind === 'react') {
    ctx.beginPath()
    ctx.arc(0, 0, 14, 0, Math.PI * 2)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(0, 2, 7, 0.15 * Math.PI, 0.85 * Math.PI)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(-5, -4, 1.8, 0, Math.PI * 2)
    ctx.arc(5, -4, 1.8, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

// The whole window but the webcams, which are left clear for the tiles
// underneath to show through.
// How big a tile is as it pops in, `p` (0 to 1) of the way: from half size,
// overshooting a little and settling.
function pop(p: number) {
  const c = 1.70158
  const q = p - 1
  return 0.5 + 0.5 * (1 + (c + 1) * q ** 3 + c * q ** 2)
}

// `joined`: how far each person is through popping in, 0 (not here yet:
// their camera's off, so it's their initials) to 1 (on camera).
function drawWindow(ctx: CanvasRenderingContext2D, talking: number, seconds: number, joined: number[]) {
  ctx.clearRect(0, 0, W, H)
  ctx.fillStyle = '#111113'
  ctx.fillRect(0, 0, W, H)

  // The Mac's menu bar: the app's menus on the left, the time on the right,
  // and the notch in the middle.
  ctx.fillStyle = '#0a0a0b'
  ctx.fillRect(0, 0, W, MENU)
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  ctx.fillStyle = '#f2f2f4'
  let mx = 24
  for (const [item, weight] of [
    ['Meeting', 700],
    ['Edit', 500],
    ['View', 500],
    ['Window', 500],
    ['Help', 500],
  ] as const) {
    ctx.font = `${weight} 19px ${SANS}`
    ctx.fillText(item, mx, MENU / 2 + 1)
    mx += ctx.measureText(item).width + 26
  }
  ctx.textAlign = 'right'
  ctx.font = `500 19px ${SANS}`
  ctx.fillText('Wed 7:42 pm', W - 22, MENU / 2 + 1)
  // Battery and wi-fi.
  ctx.strokeStyle = '#f2f2f4'
  ctx.lineWidth = 2
  rounded(ctx, W - 186, 10, 30, 14, 4)
  ctx.stroke()
  ctx.fillRect(W - 183, 13, 18, 8)
  ctx.fillRect(W - 155, 14, 3, 6)
  for (const r of [5, 10, 15]) {
    ctx.beginPath()
    ctx.arc(W - 220, 27, r, 1.25 * Math.PI, 1.75 * Math.PI)
    ctx.stroke()
  }
  ctx.fillStyle = '#000000'
  rounded(ctx, (W - NOTCH) / 2, -16, NOTCH, MENU + 16, 14)
  ctx.fill()

  // The call's title bar: the window's three buttons, a green shield (it's
  // encrypted), the meeting, the time and the view.
  ctx.save()
  ctx.translate(0, MENU)
  ctx.fillStyle = '#1c1c1f'
  ctx.fillRect(0, 0, W, TOP)
  ;['#ff5f57', '#febc2e', '#28c840'].forEach((colour, i) => {
    ctx.fillStyle = colour
    ctx.beginPath()
    ctx.arc(30 + i * 26, TOP / 2, 8, 0, Math.PI * 2)
    ctx.fill()
  })
  ctx.fillStyle = TALK
  ctx.beginPath()
  ctx.moveTo(122, 16)
  ctx.lineTo(136, 12)
  ctx.lineTo(150, 16)
  ctx.quadraticCurveTo(150, 36, 136, 44)
  ctx.quadraticCurveTo(122, 36, 122, 16)
  ctx.fill()
  ctx.fillStyle = '#e8e8ea'
  ctx.font = `600 24px ${SANS}`
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'
  ctx.fillText('Kaleidoscope Path · weekly sprint review', W / 2, TOP / 2 + 1)
  ctx.textAlign = 'right'
  ctx.font = `500 22px ${SANS}`
  const hh = Math.floor(seconds / 3600)
  const mm = Math.floor(seconds / 60) % 60
  const ss = Math.floor(seconds) % 60
  const clock = [hh, mm, ss].map((n) => String(n).padStart(2, '0')).join(':')
  ctx.fillStyle = '#9a9aa2'
  ctx.fillText(clock, W - 190, TOP / 2 + 1)
  ctx.fillStyle = '#e8e8ea'
  ctx.fillText('Gallery view', W - 26, TOP / 2 + 1)
  ctx.textAlign = 'left'
  ctx.fillStyle = '#e8483f'
  ctx.beginPath()
  ctx.arc(W - 372, TOP / 2, 7, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#e8e8ea'
  ctx.fillText('REC', W - 358, TOP / 2 + 1)
  ctx.restore()

  // The webcams: clear holes with rounded corners, each with a name tag.
  PEOPLE.forEach((person, i) => {
    const { x, y, w, h } = tileRect(i)
    const p = joined[i]
    if (p < 1) {
      // Camera off: their initials on a dark tile.
      ctx.fillStyle = '#232327'
      rounded(ctx, x, y, w, h, 12)
      ctx.fill()
      ctx.fillStyle = AVATARS[i % AVATARS.length]
      ctx.beginPath()
      ctx.arc(x + w / 2, y + h / 2 - 10, 62, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#ffffff'
      ctx.font = `700 48px ${SANS}`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      const initials = person.name
        .split(' ')
        .slice(0, 2)
        .map((word) => word[0])
        .join('')
      ctx.fillText(initials, x + w / 2, y + h / 2 - 8)
    }
    if (p > 0) {
      // Their webcam, showing through, popping up from the middle.
      const s = pop(p)
      ctx.save()
      ctx.globalCompositeOperation = 'destination-out'
      ctx.globalAlpha = Math.min(1, p * 3)
      rounded(ctx, x + (w * (1 - s)) / 2, y + (h * (1 - s)) / 2, w * s, h * s, 12)
      ctx.fill()
      ctx.restore()
    }
    if (i === talking && p === 1) {
      ctx.strokeStyle = TALK
      ctx.lineWidth = 6
      rounded(ctx, x + 3, y + 3, w - 6, h - 6, 10)
      ctx.stroke()
    }
    ctx.font = `600 22px ${SANS}`
    ctx.textAlign = 'left'
    const label = person.name + (i === 0 ? ' (me)' : '')
    const tw = ctx.measureText(label).width
    ctx.fillStyle = 'rgba(10, 10, 12, 0.72)'
    rounded(ctx, x + 12, y + h - 48, tw + 58, 36, 8)
    ctx.fill()
    mic(ctx, x + 32, y + h - 29, 0.85, i !== talking, '#f2f2f2')
    ctx.fillStyle = '#ffffff'
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'left'
    ctx.fillText(label, x + 52, y + h - 29)
  })

  // Toolbar.
  const ty = H - BOTTOM
  ctx.fillStyle = '#1c1c1f'
  ctx.fillRect(0, ty, W, BOTTOM)
  ctx.textAlign = 'center'
  ctx.font = `500 18px ${SANS}`
  const button = (x: number, label: string, draw: () => void) => {
    draw()
    ctx.fillStyle = '#d6d6da'
    ctx.fillText(label, x, ty + 78)
  }
  button(70, talking === 0 ? 'Mute' : 'Unmute', () => mic(ctx, 70, ty + 38, 1.25, talking !== 0, '#e8e8ea'))
  button(180, 'Stop Video', () => icon(ctx, 'video', 180, ty + 38))
  const middle = [
    ['people', 'Participants'],
    ['chat', 'Chat'],
    ['share', 'Share Screen'],
    ['record', 'Record'],
    ['react', 'Reactions'],
  ]
  middle.forEach(([kind, label], i) => {
    const x = W / 2 + (i - 2) * 150
    button(x, label, () => icon(ctx, kind, x, ty + 38))
  })
  // How many are on the call, by Participants.
  ctx.fillStyle = '#e8e8ea'
  ctx.font = `600 16px ${SANS}`
  ctx.fillText(String(joined.filter((p) => p > 0).length), W / 2 - 300 + 30, ty + 26)
  ctx.font = `500 18px ${SANS}`
  ctx.fillStyle = '#e0352b'
  rounded(ctx, W - 130, ty + 28, 100, 46, 10)
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.font = `700 21px ${SANS}`
  ctx.fillText('End', W - 80, ty + 52)
  ctx.textAlign = 'left'
}

// --- Each person's own room, seen by their webcam --------------------------------
const CAM_FOV = 32
// How high the middle of a character's face is.
const FACE_Y = 2.98

function webcamRoom(person: Person, index: number, logo: THREE.Texture) {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(person.wall)
  scene.add(new THREE.HemisphereLight('#ffffff', '#8a8178', 1.55))
  const key = new THREE.DirectionalLight(person.lamp, 1.15)
  key.position.set(index % 2 ? 3 : -3, 5, 6)
  scene.add(key)

  const me = new Character({ look: person.look })
  scene.add(me.root)

  const rand = seeded(index * 31 + 7)
  const side = index % 2 ? -1 : 1
  const Z = -1.6
  const wall = plain(new THREE.PlaneGeometry(12, 8), toon(person.wall))
  wall.position.set(0, 2.6, Z - 0.05)
  scene.add(wall)

  if (person.backdrop === 'shelf') {
    // A wall shelf of books and a small plant.
    const board = inked(new THREE.BoxGeometry(1.5, 0.07, 0.35), toon('#8a5b3a'), 1.5)
    board.position.set(side * 1.25, 3.15, Z + 0.17)
    scene.add(board)
    let x = side * 1.25 - 0.62
    for (let b = 0; b < 7; b++) {
      const h = 0.32 + rand() * 0.16
      const w = 0.09 + rand() * 0.05
      const book = inked(new THREE.BoxGeometry(w, h, 0.26), toon(['#2f62a3', '#f2c230', '#d8343a', '#3c8d5a', '#f6f2ea', '#20242c'][b % 6]), 1.2)
      book.position.set(x + w / 2, 3.19 + h / 2, Z + 0.17)
      book.rotation.z = b === 5 ? -0.25 : 0
      scene.add(book)
      x += w + 0.01
    }
    const pot = inked(new THREE.CylinderGeometry(0.11, 0.08, 0.2, 10), toon('#e45a3c'), 1.2)
    pot.position.set(side * 1.25 + 0.5, 3.29, Z + 0.17)
    scene.add(pot)
    const leaves = inked(jitter(new THREE.IcosahedronGeometry(0.17, 1), 0.06, index), toon('#4f8a46'), 1.2)
    leaves.position.set(side * 1.25 + 0.5, 3.5, Z + 0.17)
    scene.add(leaves)
  } else if (person.backdrop === 'window') {
    // A window onto a blue sky, white frame and a cross bar.
    const glass = plain(new THREE.PlaneGeometry(1.3, 1.5), new THREE.MeshBasicMaterial({ color: '#a8d4ef' }))
    glass.position.set(side * 1.35, 2.9, Z)
    scene.add(glass)
    const frame = toon('#f6f4ef')
    for (const [x, y, w, h] of [
      [0, 0.75, 1.4, 0.08],
      [0, -0.75, 1.4, 0.08],
      [0.65, 0, 0.08, 1.58],
      [-0.65, 0, 0.08, 1.58],
      [0, 0, 1.3, 0.05],
      [0, 0, 0.05, 1.5],
    ]) {
      const bar = inked(new THREE.BoxGeometry(w, h, 0.06), frame, 1.2)
      bar.position.set(side * 1.35 + x, 2.9 + y, Z + 0.03)
      scene.add(bar)
    }
  } else if (person.backdrop === 'poster') {
    // A gig poster, a few bold shapes.
    const card = inked(new THREE.BoxGeometry(0.95, 1.3, 0.03), toon('#20242c'), 1.2)
    card.position.set(side * 1.3, 2.95, Z + 0.02)
    scene.add(card)
    const sun = plain(new THREE.CircleGeometry(0.28, 24), new THREE.MeshBasicMaterial({ color: '#f2c230' }))
    sun.position.set(side * 1.3, 3.15, Z + 0.04)
    scene.add(sun)
    const band = plain(new THREE.PlaneGeometry(0.8, 0.12), new THREE.MeshBasicMaterial({ color: '#e45a3c' }))
    band.position.set(side * 1.3, 2.6, Z + 0.04)
    scene.add(band)
  } else if (person.backdrop === 'logo') {
    // Spectrum Tuition's logo, framed on the wall.
    const frame = inked(new THREE.BoxGeometry(1.0, 1.0, 0.05), toon('#2a2a30'), 1.2)
    frame.position.set(side * 1.3, 3.0, Z + 0.02)
    scene.add(frame)
    const mat = plain(new THREE.PlaneGeometry(0.88, 0.88), new THREE.MeshBasicMaterial({ color: '#ffffff' }))
    mat.position.set(side * 1.3, 3.0, Z + 0.05)
    scene.add(mat)
    const mark = plain(new THREE.PlaneGeometry(0.7, 0.7), new THREE.MeshBasicMaterial({ map: logo, transparent: true }))
    mark.position.set(side * 1.3, 3.0, Z + 0.06)
    scene.add(mark)
  } else if (person.backdrop === 'frames') {
    // Two small frames, one above the other.
    for (const [dy, colour] of [
      [0.42, '#3b8fb8'],
      [-0.32, '#3c8d5a'],
    ] as const) {
      const frame = inked(new THREE.BoxGeometry(0.62, 0.5, 0.04), toon('#f6f2ea'), 1.2)
      frame.position.set(side * 1.3, 2.95 + dy, Z + 0.02)
      scene.add(frame)
      const art = plain(new THREE.PlaneGeometry(0.48, 0.36), new THREE.MeshBasicMaterial({ color: colour }))
      art.position.set(side * 1.3, 2.95 + dy, Z + 0.05)
      scene.add(art)
    }
  } else {
    // Plants on a sideboard.
    const top = inked(new THREE.BoxGeometry(1.6, 0.1, 0.5), toon('#c9a26e'), 1.5)
    top.position.set(side * 1.3, 2.05, Z + 0.25)
    scene.add(top)
    for (const [dx, s] of [
      [-0.45, 0.32],
      [0.35, 0.42],
    ]) {
      const pot = inked(new THREE.CylinderGeometry(0.15, 0.11, 0.28, 10), toon('#f6f2ea'), 1.2)
      pot.position.set(side * 1.3 + dx, 2.24, Z + 0.25)
      scene.add(pot)
      const leaves = inked(jitter(new THREE.IcosahedronGeometry(s, 1), 0.1, index + dx * 10), toon('#3f7a3c'), 1.2)
      leaves.position.set(side * 1.3 + dx, 2.4 + s, Z + 0.25)
      scene.add(leaves)
    }
  }

  // The webcam: level with their face, which sits in the middle of the
  // tile; each at its own distance, as no two people set theirs up the same.
  const camera = new THREE.PerspectiveCamera(CAM_FOV, TILE_W / TILE_H, 0.1, 40)
  camera.position.set(0, FACE_Y + 0.05, 3.3 + rand() * 0.4)
  camera.lookAt(0, FACE_Y, 0)
  return { scene, camera, me }
}

// --- The desk -----------------------------------------------------------------------
// The laptop's screen, 16:10, on the lid that hinges up from the back of the base.
const SCREEN_W = 3.1
const SCREEN_H = SCREEN_W / 1.6
const LID_TILT = 0.24

function canvasTexture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!
  draw(ctx)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return { texture, ctx }
}

// The laptop: a MacBook Pro in space grey.
const SPACE_GREY = '#7b7e85'
const KEYCAP = '#121315'

// A MacBook's keyboard: black keys in the space grey deck, half-height function
// keys with Touch ID at the end, and the arrows as an inverted T.
function keyboard() {
  return canvasTexture(512, 200, (ctx) => {
    ctx.fillStyle = SPACE_GREY
    ctx.fillRect(0, 0, 512, 200)
    const PAD = 6
    const GAP = 4
    const KEY = 30
    const FN = 18
    // Each row's keys as widths, in key units; every row adds up to 14.5.
    const rows: number[][] = [
      [1.5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.5],
      [1.5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      [1.75, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.75],
      [2.25, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.25],
      // fn, control, option, command, space, command, option, then the arrows.
      [1, 1, 1, 1.25, 5, 1.25, 1, 1, 1, 1],
    ]
    let y = PAD
    rows.forEach((row, r) => {
      const h = r === 0 ? FN : KEY
      const unit = (512 - PAD * 2 - GAP * (row.length - 1)) / 14.5
      let x = PAD
      row.forEach((u, k) => {
        const w = u * unit
        ctx.fillStyle = r === 0 && k === row.length - 1 ? '#2a2c30' : KEYCAP
        if (r === rows.length - 1 && k === row.length - 2) {
          // Up over down, each half height.
          const half = (h - GAP / 2) / 2
          rounded(ctx, x, y, w, half, 3)
          ctx.fill()
          rounded(ctx, x, y + half + GAP / 2, w, half, 3)
          ctx.fill()
        } else if (r === rows.length - 1 && (k === row.length - 3 || k === row.length - 1)) {
          // Left and right, half height at the bottom.
          const half = (h - GAP / 2) / 2
          rounded(ctx, x, y + half + GAP / 2, w, half, 3)
          ctx.fill()
        } else {
          rounded(ctx, x, y, w, h, 4)
          ctx.fill()
        }
        x += w + GAP
      })
      y += h + GAP
    })
  }).texture
}

// A speaker grille: rows of tiny holes, either side of the keyboard.
function grille() {
  return canvasTexture(74, 208, (ctx) => {
    ctx.fillStyle = SPACE_GREY
    ctx.fillRect(0, 0, 74, 208)
    ctx.fillStyle = '#26272b'
    for (let y = 3; y < 206; y += 5)
      for (let x = 3 + ((y / 5) % 2) * 2.5; x < 72; x += 5) {
        ctx.beginPath()
        ctx.arc(x, y, 1.2, 0, Math.PI * 2)
        ctx.fill()
      }
  }).texture
}

// A flat rectangle with rounded corners, facing +z.
function roundedPlane(w: number, h: number, r: number) {
  const shape = new THREE.Shape()
  shape.moveTo(-w / 2 + r, -h / 2)
  shape.lineTo(w / 2 - r, -h / 2)
  shape.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r)
  shape.lineTo(w / 2, h / 2 - r)
  shape.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2)
  shape.lineTo(-w / 2 + r, h / 2)
  shape.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r)
  shape.lineTo(-w / 2, -h / 2 + r)
  shape.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2)
  return new THREE.ShapeGeometry(shape, 6)
}

// A corkboard of sticky notes: the sprint, as it was on Jira.
function corkboard() {
  const { texture, ctx } = canvasTexture(1024, 680, () => {})
  const draw = () => {
    const rand = seeded(5)
    ctx.fillStyle = '#c99c66'
    ctx.fillRect(0, 0, 1024, 680)
    for (let i = 0; i < 2600; i++) {
      ctx.fillStyle = rand() < 0.5 ? 'rgba(120, 78, 40, 0.35)' : 'rgba(240, 208, 160, 0.35)'
      ctx.fillRect(rand() * 1024, rand() * 680, 3, 3)
    }
    ctx.fillStyle = '#2a241e'
    ctx.font = `64px ${HAND}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const columns = [
      { title: 'To do', notes: ['Spiral memory', 'Communities'] },
      { title: 'Doing', notes: ['New Path button', 'Tests!!'] },
      { title: 'Done', notes: ['Wheel of Life', 'Success Path', 'Calendar link'] },
    ]
    const colours = ['#f7e36b', '#f6a6c1', '#9fe0c4', '#a8cdf5', '#f9c27a']
    columns.forEach((col, c) => {
      const cx = 175 + c * 337
      ctx.fillStyle = '#2a241e'
      ctx.font = `60px ${HAND}`
      ctx.fillText(col.title, cx, 64)
      col.notes.forEach((note, n) => {
        ctx.save()
        ctx.translate(cx + (rand() - 0.5) * 40, 200 + n * 170)
        ctx.rotate((rand() - 0.5) * 0.16)
        ctx.fillStyle = 'rgba(0, 0, 0, 0.18)'
        ctx.fillRect(-112, -68, 230, 146)
        ctx.fillStyle = colours[(c * 2 + n) % colours.length]
        ctx.fillRect(-118, -74, 230, 146)
        ctx.fillStyle = '#2a241e'
        ctx.font = `38px ${HAND}`
        ctx.fillText(note, -3, -2, 210)
        ctx.fillStyle = '#d8343a'
        ctx.beginPath()
        ctx.arc(-3, -62, 9, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      })
    })
    texture.needsUpdate = true
  }
  draw()
  return { texture, draw }
}

// The window: Melbourne at dusk, the towers' lights coming on.
function dusk() {
  return canvasTexture(512, 512, (ctx) => {
    const sky = ctx.createLinearGradient(0, 0, 0, 512)
    sky.addColorStop(0, '#53609e')
    sky.addColorStop(0.55, '#d98a8a')
    sky.addColorStop(1, '#f6c27a')
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, 512, 512)
    const rand = seeded(11)
    let x = -10
    while (x < 512) {
      const w = 40 + rand() * 50
      const h = 120 + rand() * 230
      ctx.fillStyle = rand() < 0.5 ? '#3a3552' : '#2e2a44'
      ctx.fillRect(x, 512 - h, w, h)
      for (let wy = 512 - h + 12; wy < 500; wy += 18)
        for (let wx = x + 7; wx < x + w - 8; wx += 12)
          if (rand() < 0.3) {
            ctx.fillStyle = '#ffd98a'
            ctx.fillRect(wx, wy, 5, 8)
          }
      x += w + 4
    }
  }).texture
}

function desk(scene: THREE.Scene, screenTexture: THREE.Texture) {
  // Wall, and the desk along it.
  const wall = plain(new THREE.PlaneGeometry(80, 40), toon('#e4d3b6'))
  wall.position.set(0, 4, -5)
  scene.add(wall)
  const top = inked(new THREE.BoxGeometry(22, 0.35, 10), toon('#b07c4c'), 2.5)
  top.position.set(0, -0.175, 0)
  scene.add(top)

  // The laptop: a space grey MacBook Pro, rounded at every corner, the
  // keyboard between two speaker grilles, a big trackpad, a black hinge,
  // and thin bezels round a screen with the camera in its notch.
  const laptop = new THREE.Group()
  scene.add(laptop)
  const aluminium = toon(SPACE_GREY)
  const base = inked(new RoundedBoxGeometry(3.3, 0.12, 2.3, 3, 0.05), aluminium, 2)
  base.position.set(0, 0.06, 0)
  laptop.add(base)
  const keys = plain(new THREE.PlaneGeometry(2.5, 2.5 / 2.56), toon('#ffffff', { map: keyboard() }))
  keys.rotation.x = -Math.PI / 2
  keys.position.set(0, 0.121, -0.42)
  laptop.add(keys)
  const holes = grille()
  for (const side of [-1, 1]) {
    // Fills the strip from the keyboard's edge (x = 1.25) out to where the
    // base's rounded edge starts (x = 1.60), as on the real thing.
    const speaker = plain(new THREE.PlaneGeometry(0.35, 2.5 / 2.56), toon('#ffffff', { map: holes }))
    speaker.rotation.x = -Math.PI / 2
    speaker.position.set(side * 1.425, 0.121, -0.42)
    laptop.add(speaker)
  }
  const pad = plain(roundedPlane(1.6, 0.85, 0.06), toon('#6f7279'))
  pad.rotation.x = -Math.PI / 2
  pad.position.set(0, 0.122, 0.6)
  laptop.add(pad)
  const hinge = inked(new THREE.CylinderGeometry(0.06, 0.06, 2.7, 12), toon('#1b1c1f'), 1.5)
  hinge.rotation.z = Math.PI / 2
  hinge.position.set(0, 0.12, -1.12)
  laptop.add(hinge)

  const lid = new THREE.Group()
  lid.position.set(0, 0.12, -1.13)
  lid.rotation.x = -LID_TILT
  laptop.add(lid)
  const shell = inked(new RoundedBoxGeometry(3.3, 2.18, 0.07, 3, 0.03), aluminium, 2)
  shell.position.set(0, 1.09, -0.035)
  lid.add(shell)
  const bezel = plain(roundedPlane(3.24, 2.12, 0.07), new THREE.MeshBasicMaterial({ color: '#08080a' }))
  bezel.position.set(0, 1.09, 0.002)
  lid.add(bezel)
  const SCREEN_Y = 1.1
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN_W, SCREEN_H), new THREE.MeshBasicMaterial({ map: screenTexture, toneMapped: false }))
  screen.position.set(0, SCREEN_Y, 0.004)
  lid.add(screen)
  // The camera, in the notch (drawn as part of the screen, see drawWindow).
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.014, 12), new THREE.MeshBasicMaterial({ color: '#1d2633' }))
  lens.position.set(0, SCREEN_Y + SCREEN_H / 2 - (MENU / H) * SCREEN_H * 0.5, 0.006)
  lid.add(lens)
  // The screen's glow on the keys and the desk.
  const glow = new THREE.PointLight('#cfe0ff', 2.2, 5, 1.6)
  glow.position.set(0, 1.0, 1.0)
  lid.add(glow)

  // A mug of coffee.
  const mug = inked(new THREE.CylinderGeometry(0.3, 0.27, 0.62, 18), toon('#f2c230'), 2)
  mug.position.set(2.55, 0.31, 0.75)
  scene.add(mug)
  const handle = inked(new THREE.TorusGeometry(0.16, 0.045, 8, 16), toon('#f2c230'), 1.5)
  handle.position.set(2.87, 0.33, 0.75)
  scene.add(handle)
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.26, 18), toon('#4a2a18'))
  coffee.rotation.x = -Math.PI / 2
  coffee.position.set(2.55, 0.57, 0.75)
  scene.add(coffee)

  // A notebook, a pen, and sticky notes on the desk.
  const book = new THREE.Group()
  book.position.set(-2.75, 0, 0.75)
  book.rotation.y = 0.22
  scene.add(book)
  const cover = inked(new THREE.BoxGeometry(1.3, 0.1, 1.75), toon('#2f62a3'), 2)
  cover.position.y = 0.05
  book.add(cover)
  // The pages, showing along the edge opposite the spine.
  const pages = plain(new THREE.BoxGeometry(1.3, 0.06, 1.68), toon('#f6f2ea'))
  pages.position.set(0.03, 0.05, 0)
  book.add(pages)
  const pen = inked(new THREE.CylinderGeometry(0.035, 0.035, 1.2, 8), toon('#20242c'), 1.5)
  pen.rotation.set(Math.PI / 2, 0, -0.5)
  pen.position.set(-1.9, 0.12, 1.25)
  scene.add(pen)
  for (const [x, z, r, c] of [
    [1.95, 1.55, 0.3, '#f7e36b'],
    [2.2, 1.45, -0.2, '#f6a6c1'],
  ] as const) {
    const note = inked(new THREE.BoxGeometry(0.55, 0.02, 0.55), toon(c), 1.2)
    note.position.set(x, 0.01, z)
    note.rotation.y = r
    scene.add(note)
  }

  // A plant at the back corner.
  const pot = inked(new THREE.CylinderGeometry(0.45, 0.34, 0.85, 14), toon('#e45a3c'), 2)
  pot.position.set(-3.4, 0.43, -2.6)
  scene.add(pot)
  for (const [x, y, z, s] of [
    [-3.4, 1.25, -2.6, 0.62],
    [-3.75, 1.05, -2.45, 0.42],
    [-3.05, 1.1, -2.4, 0.45],
  ]) {
    const leaves = inked(jitter(new THREE.IcosahedronGeometry(s, 1), 0.14, x * 13), toon('#4f8a46'), 2)
    leaves.position.set(x, y, z)
    scene.add(leaves)
  }

  // A desk lamp at the back on the right, lit.
  const lampMat = toon('#20242c')
  const lampBase = inked(new THREE.CylinderGeometry(0.4, 0.45, 0.1, 16), lampMat, 2)
  lampBase.position.set(3.6, 0.05, -2.6)
  scene.add(lampBase)
  const arm = inked(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 8), lampMat, 1.5)
  arm.position.set(3.4, 1.1, -2.6)
  arm.rotation.z = 0.2
  scene.add(arm)
  const shade = inked(new THREE.ConeGeometry(0.42, 0.6, 16, 1, true), lampMat, 2)
  shade.position.set(2.95, 2.2, -2.45)
  shade.rotation.z = 0.9
  scene.add(shade)
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshBasicMaterial({ color: '#fff1c4' }))
  bulb.position.set(2.82, 2.05, -2.45)
  scene.add(bulb)
  const lamp = new THREE.PointLight('#ffd9a0', 7, 9, 1.4)
  lamp.position.copy(bulb.position)
  scene.add(lamp)

  // On the wall: the sprint board, and a window onto the city.
  const board = corkboard()
  const frame = inked(new THREE.BoxGeometry(3.4, 2.36, 0.1), toon('#7a5232'), 2)
  frame.position.set(-2.1, 3.2, -4.94)
  scene.add(frame)
  const cork = plain(new THREE.PlaneGeometry(3.18, 2.12), toon('#ffffff', { map: board.texture }))
  cork.position.set(-2.1, 3.2, -4.88)
  scene.add(cork)
  const view = plain(new THREE.PlaneGeometry(3.2, 3.2), new THREE.MeshBasicMaterial({ map: dusk() }))
  view.position.set(3.9, 4.1, -4.97)
  scene.add(view)
  const sill = toon('#f6f4ef')
  for (const [x, y, w, h] of [
    [0, 1.66, 3.5, 0.14],
    [0, -1.66, 3.7, 0.2],
    [1.66, 0, 0.14, 3.46],
    [-1.66, 0, 0.14, 3.46],
    [0, 0, 3.2, 0.08],
    [0, 0, 0.08, 3.2],
  ]) {
    const bar = inked(new THREE.BoxGeometry(w, h, 0.12), sill, 2)
    bar.position.set(3.9 + x, 4.1 + y, -4.9)
    scene.add(bar)
  }

  return { screen, redrawBoard: board.draw }
}

// --- The scene ----------------------------------------------------------------------

// What the camera looks at (the laptop, a little below its screen's middle)
// and the way it looks from, down at the desk from in front.
const TARGET = new THREE.Vector3(0, 0.95, -0.75)
const FROM = new THREE.Vector3(0, 0.34, 1).normalize()
const FOV = 28
// How long the camera takes to close in on the laptop, in seconds.
const ZOOM_IN = 2.8

// The cursor, once it's really been moved: browsers send a pointermove as a
// page opens under a still mouse, and that shouldn't turn anyone's head, so
// it only counts once it's a few pixels from where it was first seen.
function cursorMoves(onMove: (e: PointerEvent) => void) {
  let first: { x: number; y: number } | null = null
  let moved = false
  return (e: PointerEvent) => {
    if (!moved) {
      first ??= { x: e.clientX, y: e.clientY }
      if (Math.hypot(e.clientX - first.x, e.clientY - first.y) < 6) return
      moved = true
    }
    onMove(e)
  }
}

// Just my webcam, live, on its own canvas: the preview in the window that
// asks you to join the call (lib/join.ts), on the main page. I sit still,
// just breathing and blinking, and look at the cursor. Throws without WebGL.
export function webcamPreview(canvas: HTMLCanvasElement): CallScene {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  const { scene, camera, me } = webcamRoom(PEOPLE[0], 0, new THREE.Texture())
  // No waving, shrugging or laughing here.
  me.focus = 1
  // A wider lens than on the call, as the preview's wider and shorter.
  camera.fov = 40
  const gaze: Gaze = { x: 0, y: 0, near: 0 }
  // The rest of the page's scene shares the outlines' resolution: borrowed
  // for each frame here, then given back.
  const theirs = new THREE.Vector2()
  let size = { w: 0, h: 0 }
  let pointer: { x: number; y: number } | null = null
  // Looking straight out at first, then at the cursor once it moves.
  const move = cursorMoves((e) => (pointer = { x: e.clientX, y: e.clientY }))
  window.addEventListener('pointermove', move)
  const start = performance.now()
  let raf = 0
  const tick = (now: number) => {
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    if (w && h && (w !== size.w || h !== size.h)) {
      size = { w, h }
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
    if (pointer) {
      const r = canvas.getBoundingClientRect()
      const dx = pointer.x - (r.left + r.width / 2)
      const dy = pointer.y - (r.top + r.height * 0.4)
      const len = Math.hypot(dx, dy) || 1
      const reach = Math.min(1, len / 260)
      gaze.x += ((dx / len) * reach - gaze.x) * 0.12
      gaze.y += ((dy / len) * reach - gaze.y) * 0.12
    }
    me.update((now - start) / 1000, gaze, 0, false)
    theirs.copy(outlineUniforms.resolution.value)
    outlineUniforms.resolution.value.set(size.w, size.h).multiplyScalar(1.4)
    renderer.render(scene, camera)
    outlineUniforms.resolution.value.copy(theirs)
    raf = requestAnimationFrame(tick)
  }
  raf = requestAnimationFrame(tick)
  return {
    dispose() {
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', move)
      renderer.dispose()
    },
  }
}

export function createCallScene(canvas: HTMLCanvasElement, { still, onReady }: { still: boolean; onReady?: () => void }): CallScene {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#e4d3b6')
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 200)

  scene.add(new THREE.HemisphereLight('#fff4e6', '#6b5a48', 1.35))
  const sun = new THREE.DirectionalLight('#fff0dc', 1.1)
  sun.position.set(-5, 10, 8)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, far: 40 })
  scene.add(sun)

  // The screen: the call drawn into this, every frame.
  const target = new THREE.WebGLRenderTarget(800, 500, { samples: 4 })
  target.texture.colorSpace = THREE.SRGBColorSpace
  const { screen, redrawBoard } = desk(scene, target.texture)

  // The call's window, laid over the webcams.
  const chrome = canvasTexture(W, H, () => {})
  const overlay = new THREE.Scene()
  overlay.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: chrome.texture, transparent: true, toneMapped: false, depthTest: false })))
  const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  flat.position.z = 0.5

  const logo = new THREE.TextureLoader().load(`${BASE}spectrum-tuition-logo.png`, () => still && requestAnimationFrame(tick))
  logo.colorSpace = THREE.SRGBColorSpace
  const webcams = PEOPLE.map((person, i) => webcamRoom(person, i, logo))
  // So they don't all wave at once.
  const offsets = PEOPLE.map((_, i) => i * 2.3 + 0.7)
  const gazes: Gaze[] = PEOPLE.map(() => ({ x: 0, y: 0, near: 0 }))

  // Joining the call: everyone's camera comes on one after another, me
  // first, as the camera closes in. Reduced motion, they're all already here.
  const JOIN = PEOPLE.map((_, i) => (still ? -10 : 1.3 + i * 0.45))
  const POP = 0.35
  let joined: number[] = PEOPLE.map(() => (still ? 1 : 0))
  // On the call, no one waves, except once to say hello as they join; the
  // rest of the time they look round, shrug and laugh.
  webcams.forEach(({ me }, i) => {
    me.idle = ['look', 'shrug', 'laugh']
    if (!still) {
      me.helloAt = JOIN[i] + POP + offsets[i]
      // Nothing else till they've joined and said hello, so no one's
      // glancing about as their camera comes on.
      me.idleFrom = me.helloAt + 2.8 + 1.5
    }
  })

  // Who's talking: no one till everyone's in, then Thuy, then someone new
  // every few seconds, or whoever was clicked.
  const rand = seeded(3)
  let talking = still ? 1 : -1
  let nextTurn = JOIN[JOIN.length - 1] + POP + 0.8
  let drawnFor = ''
  const redrawWindow = (seconds: number) => {
    const popping = joined.some((p) => p > 0 && p < 1)
    const key = `${talking}:${Math.floor(seconds)}:${popping ? joined.map((p) => p.toFixed(3)).join() : joined.join()}`
    if (key === drawnFor) return
    drawnFor = key
    drawWindow(chrome.ctx, talking, seconds, joined)
    chrome.texture.needsUpdate = true
  }
  // Once the fonts arrive, draw again with them.
  document.fonts?.load(`48px ${HAND}`).then(() => {
    redrawBoard()
    drawnFor = ''
    if (still) requestAnimationFrame(tick)
  })
  document.fonts?.ready.then(() => {
    drawnFor = ''
    if (still) requestAnimationFrame(tick)
  })

  // --- framing: back far enough that the laptop fits beside (or above) the text
  let size = { w: 0, h: 0 }
  let wide = true
  let distance = 12
  const mainResolution = new THREE.Vector2()
  function resize() {
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    if (!w || !h || (w === size.w && h === size.h)) return
    size = { w, h }
    renderer.setSize(w, h, false)
    mainResolution.set(w, h)
    wide = w >= 768
    // Drawn as if in the middle of a bigger frame, of which we see the part
    // that puts the laptop `fx` across and `fy` down the window.
    const fx = wide ? 0.2 : 0.5
    const fy = wide ? 0.5 : 0.3
    const fullW = 2 * w * (1 - fx)
    const fullH = 2 * h * (1 - fy)
    camera.aspect = fullW / fullH
    camera.setViewOffset(fullW, fullH, fullW - w, fullH - h, w, h)
    camera.updateProjectionMatrix()
    // The world's height across the window, per unit of distance.
    const k = Math.tan(THREE.MathUtils.degToRad(FOV / 2)) / (1 - fy)
    const across = wide ? 0.38 : 0.9
    const down = wide ? 0.62 : 0.46
    distance = Math.max(3.4 / (across * (w / h) * k), 2.7 / (down * k))
    // The call, drawn at about the size it shows on screen.
    const dpr = renderer.getPixelRatio()
    const shown = (SCREEN_W / (distance * k * (w / h))) * w
    const rw = THREE.MathUtils.clamp(Math.round((shown * dpr) / 64) * 64, 512, 2048)
    target.setSize(rw, Math.round((rw * H) / W))
  }

  // The cursor, in the window's pixels, and for the camera's sway as -0.5..0.5.
  const pointer = new THREE.Vector2(-1, -1)
  const sway = new THREE.Vector2()
  const eased = new THREE.Vector2()
  let pointed = false
  const ray = new THREE.Raycaster()
  const ndc = new THREE.Vector2()
  // Which of the webcams is under the cursor, if any.
  function tileAt(x: number, y: number) {
    ndc.set((x / size.w) * 2 - 1, -(y / size.h) * 2 + 1)
    ray.setFromCamera(ndc, camera)
    const hit = ray.intersectObject(screen, false)[0]
    if (!hit?.uv) return -1
    const cx = hit.uv.x * W
    const cy = (1 - hit.uv.y) * H
    return PEOPLE.findIndex((_, i) => {
      const r = tileRect(i)
      return cx >= r.x && cx <= r.x + r.w && cy >= r.y && cy <= r.y + r.h
    })
  }
  // Everyone faces the screen as they join; once the cursor really moves,
  // they look at it.
  const follow = cursorMoves((e) => {
    pointer.set(e.clientX, e.clientY)
    pointed = true
  })
  const move = (e: PointerEvent) => {
    follow(e)
    sway.set(e.clientX / window.innerWidth - 0.5, e.clientY / window.innerHeight - 0.5)
    canvas.style.cursor = e.target === canvas && tileAt(e.clientX, e.clientY) >= 0 ? 'pointer' : ''
  }
  const click = (e: MouseEvent) => {
    if (e.target !== canvas) return
    const i = tileAt(e.clientX, e.clientY)
    if (i < 0 || joined[i] < 1) return
    webcams[i].me.jump()
    talking = i
    nextTurn = t + 6
    if (still) requestAnimationFrame(tick)
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('click', click)

  // Where each person's face is on the page, to look at the cursor from.
  const face = new THREE.Vector3()
  function faceOnPage(i: number) {
    const r = tileRect(i)
    const u = (r.x + r.w / 2) / W
    const v = 1 - (r.y + r.h * 0.4) / H
    face.set((u - 0.5) * SCREEN_W, (v - 0.5) * SCREEN_H, 0)
    screen.localToWorld(face)
    face.project(camera)
    return { x: ((face.x + 1) / 2) * size.w, y: ((1 - face.y) / 2) * size.h }
  }

  // --- the loop
  let last = performance.now()
  let t = 0
  let raf = 0
  const look = new THREE.Vector3()
  function tick(now: number) {
    resize()
    const dt = still ? 0 : THREE.MathUtils.clamp((now - last) / 1000, 0, 0.05)
    last = now
    t += dt

    // The camera closes in on the laptop, then drifts a little, and swings
    // round with the cursor.
    const k = still ? 1 : Math.min(1, t / ZOOM_IN)
    const ease = k * k * (3 - 2 * k)
    const d = distance * (1 + 0.75 * (1 - ease))
    camera.position.copy(TARGET).addScaledVector(FROM, d)
    camera.position.y += (1 - ease) * 1.5
    if (!still) eased.lerp(sway, 0.04)
    camera.position.x += Math.sin(t * 0.13) * 0.25 + eased.x * 1.2
    camera.position.y += Math.sin(t * 0.1) * 0.08 - eased.y * 0.5
    look.copy(TARGET)
    camera.lookAt(look)
    camera.updateMatrixWorld()

    // Turns at talking.
    joined = JOIN.map((at) => THREE.MathUtils.clamp((t - at) / POP, 0, 1))
    if (!still && t > nextTurn && talking < 0) {
      talking = 1
      nextTurn = t + 4 + rand() * 4
    } else if (!still && t > nextTurn) {
      let next = talking
      while (next === talking) next = Math.floor(rand() * PEOPLE.length)
      talking = next
      nextTurn = t + 4 + rand() * 4
    }

    // The webcams, each into its tile of the screen.
    const sx = target.width / W
    const sy = target.height / H
    const dpr = renderer.getPixelRatio()
    renderer.setRenderTarget(target)
    renderer.setClearColor('#111113', 1)
    renderer.clear()
    webcams.forEach(({ scene: room, camera: cam, me }, i) => {
      if (joined[i] === 0) return
      // Popping in, the picture grows with its tile.
      const full = tileRect(i)
      const s = pop(joined[i])
      const r = { x: full.x + (full.w * (1 - s)) / 2, y: full.y + (full.h * (1 - s)) / 2, w: full.w * s, h: full.h * s }
      const vx = Math.round(r.x * sx)
      const vw = Math.max(1, Math.round(r.w * sx))
      const vh = Math.max(1, Math.round(r.h * sy))
      const vy = target.height - Math.round(r.y * sy) - vh
      target.viewport.set(vx, vy, vw, vh)
      target.scissor.set(vx, vy, vw, vh)
      target.scissorTest = true
      renderer.setRenderTarget(target)
      // Ink lines about a pixel and a half wide on the page.
      outlineUniforms.resolution.value.set(vw, vh).multiplyScalar(1.6 / dpr)
      if (pointed) {
        const at = faceOnPage(i)
        const dx = pointer.x - at.x
        const dy = pointer.y - at.y
        const len = Math.hypot(dx, dy) || 1
        const reach = Math.min(1, len / 260)
        gazes[i].x += ((dx / len) * reach - gazes[i].x) * (still ? 1 : 0.12)
        gazes[i].y += ((dy / len) * reach - gazes[i].y) * (still ? 1 : 0.12)
      }
      me.update(t + offsets[i], gazes[i], 0, still)
      renderer.render(room, cam)
    })
    target.viewport.set(0, 0, target.width, target.height)
    target.scissorTest = false
    renderer.setRenderTarget(target)
    redrawWindow(t + 42 * 60 + 17)
    renderer.autoClear = false
    renderer.render(overlay, flat)
    renderer.autoClear = true
    renderer.setRenderTarget(null)

    outlineUniforms.resolution.value.copy(mainResolution)
    renderer.render(scene, camera)
    if (onReady) {
      onReady()
      onReady = undefined
    }
    if (!still) raf = requestAnimationFrame(tick)
  }

  let disposed = false
  renderer
    .compileAsync(scene, camera)
    .catch(() => {})
    .then(() => {
      if (disposed) return
      last = performance.now()
      raf = requestAnimationFrame(tick)
    })
  const onResize = () => still && requestAnimationFrame(tick)
  window.addEventListener('resize', onResize)

  return {
    dispose() {
      disposed = true
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('click', click)
      target.dispose()
      chrome.texture.dispose()
      logo.dispose()
      renderer.dispose()
    },
  }
}
