// Living Seas Foundation's dive boat, the kind that runs out of Padangbai
// (with their name on it, see below): a long, narrow jukung hull, painted,
// with an upswept beak at the bow, bamboo outriggers either side on curved
// arms, a blue canopy on poles and an outboard on the stern. Divers sit along its sides, and every so often one back-rolls off
// into the sea, goes down (their bubbles coming up where they are), and
// later surfaces and climbs back up the ladder.
//
// Units are metres, the boat lies along x (bow at +x), the waterline is
// y = 0 and its near side (the one the divers roll off) is +z. The scene
// scales and places it.
import * as THREE from 'three'
import { buildHead, type HeadStyle } from './character'
import { inked, ramp, seeded, toon } from './toon'

export const BOAT = { length: 8, beam: 1.5, deck: 0.42 }
// The benches down either side: how high their tops are over the deck, and
// how far in from the gunwale the divers sit on them.
const BENCH = { top: 0.24, inset: 0.2, from: -2.1, to: 1.5 }
// The side the divers sit on and roll off, and the ladder's on: the far one
// (-z), so they sit facing us across the boat.
const OFF = -1
// How high someone's pelvis is over what they're sitting or standing on.
const SEATED = 0.24
const STANDING = 0.8
const HALF = BOAT.length / 2

// Half the hull's width, and the height of its sheer, at x.
export const hullWidth = (x: number) => (BOAT.beam / 2) * Math.pow(Math.max(0, 1 - Math.abs(x / HALF) ** 2.4), 0.55)
const sheer = (x: number) => {
  const t = x / HALF
  return BOAT.deck + 0.32 * t ** 4 + 0.5 * Math.max(0, t) ** 6
}
const keel = (x: number) => 0.5 * Math.sqrt(Math.max(0, 1 - (x / HALF) ** 2)) + 0.02

type Paint = { below: string; hull: string; stripe: string; trim: string }
export const PAINTS: Paint[] = [
  { below: '#b8452f', hull: '#f4efe6', stripe: '#2f6fb3', trim: '#f2c230' },
  { below: '#2f6fb3', hull: '#f2c230', stripe: '#e2553d', trim: '#f4efe6' },
  { below: '#b8452f', hull: '#3ea58f', stripe: '#f4efe6', trim: '#e2553d' },
]

// The hull: cross-sections along its length, U-shaped below and closed flat
// across the top (the deck), painted in bands by height.
function hull(paint: Paint) {
  const STATIONS = 34
  const AROUND = 18
  const rings: THREE.Vector3[][] = []
  for (let i = 0; i <= STATIONS; i++) {
    const x = -HALF + (i / STATIONS) * BOAT.length
    const w = Math.max(0.015, hullWidth(x))
    const s = sheer(x)
    const d = keel(x)
    const ring: THREE.Vector3[] = []
    for (let k = 0; k <= 12; k++) {
      const a = (k / 12) * Math.PI
      const sa = Math.sin(a)
      ring.push(new THREE.Vector3(x, s - (s + d) * Math.pow(sa, 0.75), Math.cos(a) * w))
    }
    // ...and back across the deck.
    for (let k = 1; k < AROUND - 12; k++) ring.push(new THREE.Vector3(x, s, -w + (k / (AROUND - 12)) * 2 * w))
    rings.push(ring)
  }
  const pos: number[] = []
  const col: number[] = []
  const c = new THREE.Color()
  const band = (y: number, top: boolean) => {
    if (top) return paint.hull
    if (y < 0.06) return paint.below
    if (y > 0.36) return paint.trim
    if (y > 0.2) return paint.stripe
    return paint.hull
  }
  const tri = (a: THREE.Vector3, b: THREE.Vector3, d: THREE.Vector3, top: boolean) => {
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, d.x, d.y, d.z)
    c.set(band((a.y + b.y + d.y) / 3, top))
    for (let k = 0; k < 3; k++) col.push(c.r, c.g, c.b)
  }
  const n = rings[0].length
  for (let i = 0; i < STATIONS; i++) {
    for (let k = 0; k < n; k++) {
      const a = rings[i][k]
      const b = rings[i][(k + 1) % n]
      const d = rings[i + 1][(k + 1) % n]
      const e = rings[i + 1][k]
      const top = k >= 12
      tri(a, d, e, top)
      tri(a, b, d, top)
    }
  }
  // Close the two ends.
  for (const [ring, flip] of [
    [rings[0], true],
    [rings[STATIONS], false],
  ] as const) {
    const mid = ring.reduce((m, p) => m.add(p), new THREE.Vector3()).divideScalar(n)
    for (let k = 0; k < n; k++) {
      const a = ring[k]
      const b = ring[(k + 1) % n]
      if (flip) tri(mid, b, a, false)
      else tri(mid, a, b, false)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.computeVertexNormals()
  return inked(g, toon('#ffffff', { vertexColors: true }), 2.2)
}

// A rod between two points.
function pole(a: THREE.Vector3, b: THREE.Vector3, r: number, color: string, px = 1.6) {
  const len = a.distanceTo(b)
  const m = inked(new THREE.CylinderGeometry(r, r, len, 7), toon(color), px)
  m.position.copy(a).add(b).multiplyScalar(0.5)
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())
  return m
}

// A bent bamboo pole through points.
function bent(points: THREE.Vector3[], r: number, color: string) {
  return inked(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 24, r, 6), toon(color), 1.6)
}

// Where the hull's side is (its z, on the +z side) at x and height y.
function hullZ(x: number, y: number) {
  const s = sheer(x)
  const d = keel(x)
  const sa = Math.pow(THREE.MathUtils.clamp((s - y) / (s + d), 0, 1), 1 / 0.75)
  return Math.max(0.015, hullWidth(x)) * Math.cos(Math.asin(sa))
}

// --- Living Seas -----------------------------------------------------------------

// The boat is Living Seas Foundation's, the reef restoration group in
// Padangbai SeaLens was made with: their name on a board along each side of
// the hull. Drawn on a canvas, in
// the site's font once it's loaded.
const NAVY = '#0f3b5f'
function nameTexture(width: number, height: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const c = canvas.getContext('2d')!
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  const paint = () => {
    c.clearRect(0, 0, width, height)
    draw(c)
    texture.needsUpdate = true
  }
  paint()
  document.fonts?.ready.then(paint)
  return texture
}
// The name, "LIVINGSEAS" bold and "FOUNDATION" small and spaced out after
// it, centred on (x, y).
const spaced = (c: CanvasRenderingContext2D, px: number) => {
  if ('letterSpacing' in c) (c as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${px}px`
}
function wordmark(c: CanvasRenderingContext2D, x: number, y: number, size: number) {
  c.textBaseline = 'middle'
  c.textAlign = 'left'
  c.fillStyle = NAVY
  const big = `800 ${size}px Figtree, system-ui, sans-serif`
  const small = `600 ${size * 0.42}px Figtree, system-ui, sans-serif`
  c.font = big
  const w1 = c.measureText('LIVINGSEAS').width
  c.font = small
  spaced(c, size * 0.08)
  const w2 = c.measureText('FOUNDATION').width
  const gap = size * 0.3
  const left = x - (w1 + gap + w2) / 2
  spaced(c, 0)
  c.font = big
  c.fillText('LIVINGSEAS', left, y)
  c.font = small
  spaced(c, size * 0.08)
  c.fillText('FOUNDATION', left + w1 + gap, y + size * 0.04)
  spaced(c, 0)
}
let boardTexture: THREE.Texture | undefined

// The name board: a white panel along the hull near the bow, bent to follow
// the side, reading the right way round from either side.
function nameBoard(side: number) {
  boardTexture ??= nameTexture(1024, 128, (c) => {
    c.fillStyle = '#fbf8f0'
    c.beginPath()
    c.roundRect(4, 4, 1016, 120, 26)
    c.fill()
    c.lineWidth = 6
    c.strokeStyle = NAVY
    c.stroke()
    wordmark(c, 512, 66, 78)
  })
  const X0 = 0.35
  const X1 = 2.75
  const Y0 = 0.13
  const Y1 = 0.41
  const NX = 28
  const NY = 3
  const pos: number[] = []
  const uv: number[] = []
  const index: number[] = []
  for (let j = 0; j <= NY; j++) {
    for (let i = 0; i <= NX; i++) {
      const u = i / NX
      const v = j / NY
      // Read left to right from this side: +x is to the right seen from +z.
      const x = side > 0 ? X0 + (X1 - X0) * u : X1 - (X1 - X0) * u
      // Rising a little towards the bow, with the sheer.
      const y = Y0 + (Y1 - Y0) * v + 0.06 * ((x - X0) / (X1 - X0)) ** 2
      pos.push(x, y, side * (hullZ(x, y) + 0.012))
      uv.push(u, v)
    }
  }
  for (let j = 0; j < NY; j++) {
    for (let i = 0; i < NX; i++) {
      const a = j * (NX + 1) + i
      const b = a + 1
      const c = a + NX + 1
      const d = c + 1
      if (side > 0) index.push(a, b, d, a, d, c)
      else index.push(a, d, b, a, c, d)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(index)
  g.computeVertexNormals()
  const board = new THREE.Mesh(g, new THREE.MeshToonMaterial({ map: boardTexture, gradientMap: ramp, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 }))
  board.receiveShadow = true
  return board
}

export type Boat = { root: THREE.Group; ladder: THREE.Vector3; stern: THREE.Vector3 }

// `bare`: a smaller fishing jukung, with no canopy, engine or ladder, for
// the ones moored further out.
export function boat(paint = PAINTS[0], bare = false): Boat {
  const root = new THREE.Group()
  root.add(hull(paint))

  // The beak at the bow, swept up, with an eye painted either side, and a
  // little tail at the stern.
  const beak = inked(new THREE.ConeGeometry(0.09, 1.1, 8).rotateZ(-Math.PI / 2).translate(0.5, 0, 0), toon(paint.stripe), 1.8)
  beak.position.set(HALF - 0.05, sheer(HALF) - 0.08, 0)
  beak.rotation.z = 0.42
  root.add(beak)
  for (const side of [-1, 1]) {
    const eye = inked(new THREE.SphereGeometry(0.11, 12, 8), toon('#f4efe6'), 1.4)
    eye.scale.z = 0.3
    eye.position.set(HALF - 0.55, sheer(HALF - 0.55) - 0.12, side * (hullWidth(HALF - 0.55) + 0.005))
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), toon('#120d0a'))
    pupil.position.set(0.02, 0, side * 0.03)
    eye.add(pupil)
    root.add(eye)
  }
  const tail = inked(new THREE.ConeGeometry(0.07, 0.6, 8).rotateZ(Math.PI / 2).translate(-0.28, 0, 0), toon(paint.stripe), 1.6)
  tail.position.set(-HALF + 0.05, sheer(-HALF) - 0.06, 0)
  tail.rotation.z = -0.5
  root.add(tail)

  // The outriggers: two arms bowed up over the hull and down to a float
  // either side, each float a bamboo pole with upturned ends, sitting in
  // the water.
  const OUT = bare ? 1.9 : 2.5
  const BAMBOO = '#c9a463'
  for (const ax of [-1.7, 1.9].map((x) => x * (bare ? 0.8 : 1))) {
    const y = sheer(ax)
    root.add(
      bent(
        [new THREE.Vector3(ax, 0.05, -OUT), new THREE.Vector3(ax, y + 0.35, -OUT * 0.55), new THREE.Vector3(ax, y + 0.18, 0), new THREE.Vector3(ax, y + 0.35, OUT * 0.55), new THREE.Vector3(ax, 0.05, OUT)],
        0.045,
        '#3a2c22',
      ),
    )
  }
  for (const side of [-1, 1]) {
    const len = bare ? 4.2 : 5.6
    root.add(
      bent(
        [
          new THREE.Vector3(-len / 2, 0.22, side * OUT),
          new THREE.Vector3(-len / 2 + 0.4, 0.02, side * OUT),
          new THREE.Vector3(len / 2 - 0.4, 0.02, side * OUT),
          new THREE.Vector3(len / 2, 0.22, side * OUT),
        ],
        0.08,
        BAMBOO,
      ),
    )
  }

  const ladder = new THREE.Vector3(-2.7, 0, OFF * (hullWidth(-2.7) + 0.06))
  const stern = new THREE.Vector3(-HALF + 0.35, sheer(-HALF + 0.35), 0)
  if (!bare) {
    // The canopy: a blue tarp on four posts.
    const ROOF = 2.05
    for (const x of [-2.4, 1.6]) for (const z of [-1, 1]) root.add(pole(new THREE.Vector3(x, sheer(x), z * hullWidth(x) * 0.8), new THREE.Vector3(x, sheer(x) + ROOF, z * 0.62), 0.035, '#5a4636'))
    const roof = inked(new THREE.BoxGeometry(4.6, 0.06, 1.55), toon('#2f86c9'), 2)
    roof.position.set(-0.4, BOAT.deck + ROOF + 0.03, 0)
    root.add(roof)
    const valance = inked(new THREE.BoxGeometry(4.62, 0.14, 1.57), toon('#f2c230'), 1.4)
    valance.position.set(-0.4, BOAT.deck + ROOF - 0.04, 0)
    root.add(valance)

    // Living Seas: their name on both sides.
    root.add(nameBoard(1), nameBoard(-1))

    // The outboard, tilted down into the water, and a fuel can.
    const motor = new THREE.Group()
    const cowl = inked(new THREE.BoxGeometry(0.34, 0.42, 0.3), toon('#2a2e36'), 1.8)
    cowl.position.y = 0.2
    const leg = inked(new THREE.BoxGeometry(0.1, 0.8, 0.12), toon('#3a3d45'), 1.4)
    leg.position.y = -0.38
    motor.add(cowl, leg)
    motor.position.set(-HALF - 0.05, sheer(-HALF + 0.2) + 0.05, 0)
    root.add(motor)
    const can = inked(new THREE.BoxGeometry(0.28, 0.3, 0.2), toon('#e2553d'), 1.4)
    can.position.set(-HALF + 0.95, BOAT.deck + 0.15, -0.3)
    root.add(can)

    // The benches the divers sit on, down either side.
    const WOOD = '#8a5a3a'
    for (const side of [-1, 1]) {
      const z = side * (hullWidth(0) - BENCH.inset)
      const seat = inked(new THREE.BoxGeometry(BENCH.to - BENCH.from, 0.06, 0.3), toon(WOOD), 1.4)
      seat.position.set((BENCH.from + BENCH.to) / 2, BOAT.deck + BENCH.top - 0.03, z)
      root.add(seat)
      for (const x of [BENCH.from + 0.2, (BENCH.from + BENCH.to) / 2, BENCH.to - 0.2]) {
        const leg = inked(new THREE.BoxGeometry(0.06, BENCH.top, 0.22), toon(WOOD), 1.2)
        leg.position.set(x, BOAT.deck + BENCH.top / 2 - 0.03, z)
        root.add(leg)
      }
    }

    // Spare tanks racked along the middle.
    for (let i = 0; i < 5; i++) {
      const tank = inked(new THREE.CapsuleGeometry(0.09, 0.5, 3, 10), toon(i % 3 ? '#d8dde3' : '#f2c230'), 1.4)
      tank.position.set(-1.3 + i * 0.32, BOAT.deck + 0.36, -0.05)
      root.add(tank)
    }

    // The ladder over the divers' side, down into the water.
    const top = new THREE.Vector3(ladder.x, sheer(ladder.x) + 0.12, ladder.z - OFF * 0.05)
    for (const dx of [-0.17, 0.17]) {
      root.add(pole(top.clone().setX(ladder.x + dx), new THREE.Vector3(ladder.x + dx, -0.9, ladder.z + OFF * 0.12), 0.025, '#c9ced6', 1.2))
    }
    for (let k = 0; k < 4; k++) {
      const y = -0.75 + k * 0.32
      const z = ladder.z + OFF * (0.12 - ((y + 0.9) / (top.y + 0.9)) * 0.12)
      root.add(pole(new THREE.Vector3(ladder.x - 0.17, y, z), new THREE.Vector3(ladder.x + 0.17, y, z), 0.02, '#c9ced6', 1.1))
    }
  }
  return { root, ladder, stern }
}

// --- people on board ---------------------------------------------------------------

// A pose, as joint angles (radians): thighs from straight down (negative
// swings them forward), knees (positive bends the shin back), ankles
// (negative tips the fin or foot forward), upper arms (negative swings them
// forward), elbows (negative folds the forearm forward), and how hard the
// legs are kicking and the arms climbing.
export type Pose = { hip: number; knee: number; ankle: number; shoulder: number; elbow: number; kick: number; reach: number }
export const SIT: Pose = { hip: -1.5, knee: 1.45, ankle: -1.2, shoulder: -0.25, elbow: -0.9, kick: 0, reach: 0 }
export const MASK: Pose = { hip: -1.5, knee: 1.45, ankle: -1.2, shoulder: -1.5, elbow: -1.75, kick: 0, reach: 0 }
export const TUCK: Pose = { hip: -1.8, knee: 1.9, ankle: -0.6, shoulder: -1.5, elbow: -1.75, kick: 0, reach: 0 }
export const SWIM: Pose = { hip: 0.05, knee: 0.25, ankle: 0.15, shoulder: -0.15, elbow: -0.6, kick: 1, reach: 0 }
export const HANG: Pose = { hip: -0.25, knee: 0.5, ankle: 0.1, shoulder: -0.5, elbow: -0.6, kick: 0.5, reach: 0 }
export const CLIMB: Pose = { hip: -0.7, knee: 1.1, ankle: -0.5, shoulder: -2.6, elbow: -0.3, kick: 0, reach: 1 }
export const STAND: Pose = { hip: 0, knee: 0.05, ankle: -1.3, shoulder: -0.1, elbow: -0.3, kick: 0, reach: 0 }

// Who someone is: their head (skin, hair, cut, beard) and, for a diver, the
// colours of their wetsuit, BCD and its trim, tank and fins; for the
// boatman, his T-shirt and sarong.
type Look = HeadStyle & { skin: string; suit: string; bcd: string; trim: string; tank: string; fins: string }
type Boatman = HeadStyle & { skin: string; tee: string; sarong: string; band: string }

const DARK = '#2a2e36'
const STEEL = '#c9ced6'
// The people are built in the island characters' units and proportions
// (scene3d/character.ts: about 3.3 tall, with a big head), shrunk to a
// person's size in metres.
const SIZE = 0.53
// The torso's outline, as on the island: squared shoulders tapering to the waist.
const TORSO = [
  [0, 1.45],
  [0.35, 1.45],
  [0.36, 1.55],
  [0.43, 1.9],
  [0.47, 2.3],
  [0.43, 2.41],
  [0.3, 2.48],
  [0, 2.5],
].map(([r, y]) => new THREE.Vector2(r, y))
const UPPER = 0.58
const FORE = 0.62
const THIGH = 0.64
const SHIN = 0.62

const tube = (points: [number, number, number][], radius: number) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), points.length * 8, radius, 6, false)

// A diver (or the boatman), built round the pelvis at the origin and facing
// +z, about 1.75 m standing.
export class BoatPerson {
  readonly root = new THREE.Group()
  private hips: THREE.Group[] = []
  private knees: THREE.Group[] = []
  private ankles: THREE.Group[] = []
  private shoulders: THREE.Group[] = []
  private elbows: THREE.Group[] = []
  private head: THREE.Group
  private eyes: THREE.Group[]
  private blinkAt: number

  constructor(look: Look | Boatman, seed = 0) {
    const diver = 'suit' in look
    const body = new THREE.Group()
    body.scale.setScalar(SIZE)
    body.position.y = -1.3 * SIZE
    this.root.add(body)
    const skin = toon(look.skin)
    const suit = toon(diver ? look.suit : look.tee)
    const dark = toon(DARK)
    this.blinkAt = seed * 1.7

    // --- the torso: a wetsuit (or a T-shirt) round the island's torso shape
    const hips = inked(new THREE.CapsuleGeometry(0.33, 0.25, 3, 12), diver ? suit : toon(look.sarong), 2.5)
    hips.scale.set(1, 1, 0.7)
    hips.position.y = 1.3
    const chest = inked(new THREE.LatheGeometry(TORSO, 20), suit, 2.5)
    chest.scale.z = 0.68
    const neck = inked(new THREE.CylinderGeometry(0.13, 0.14, 0.32, 10), diver ? suit : skin, 2)
    neck.position.set(0, 2.55, 0.02)
    body.add(hips, chest, neck)

    if (diver) {
      // The BCD over it: a vest with a coloured front, straps over the
      // shoulders and a cummerbund with a buckle.
      const vest = inked(new THREE.LatheGeometry(TORSO.slice(1, 7).map((p) => new THREE.Vector2(p.x + 0.04, p.y)), 20), toon(look.bcd), 2)
      vest.scale.z = 0.7
      const front = inked(
        new THREE.LatheGeometry(TORSO.slice(2, 6).map((p) => new THREE.Vector2(p.x + 0.055, p.y)), 18, -Math.PI * 0.3, Math.PI * 0.6),
        toon(look.trim),
        1.2,
      )
      front.scale.z = 0.71
      const belly = inked(new THREE.TorusGeometry(0.4, 0.05, 6, 24).rotateX(Math.PI / 2), dark, 1.2)
      belly.scale.z = 0.72
      belly.position.y = 1.62
      const buckle = inked(new THREE.BoxGeometry(0.14, 0.09, 0.04), toon(STEEL), 1.2)
      buckle.position.set(0, 1.62, 0.3)
      body.add(vest, front, belly, buckle)
      for (const side of [-1, 1]) {
        body.add(inked(tube([[side * 0.24, 2.0, 0.34], [side * 0.3, 2.42, 0.18], [side * 0.3, 2.47, -0.1], [side * 0.26, 2.2, -0.36]], 0.035), dark, 1))
      }
      // The weight belt, with its lead blocks and buckle.
      const belt = inked(new THREE.TorusGeometry(0.36, 0.04, 6, 24).rotateX(Math.PI / 2), dark, 1.2)
      belt.scale.z = 0.72
      belt.position.y = 1.4
      body.add(belt)
      for (const a of [-1.1, -0.45, 0.45, 1.1]) {
        const lead = inked(new THREE.BoxGeometry(0.11, 0.1, 0.07), toon('#7d828a'), 1.1)
        lead.position.set(Math.sin(a) * 0.37, 1.4, Math.cos(a) * 0.27)
        lead.rotation.y = a
        body.add(lead)
      }
      const clasp = inked(new THREE.BoxGeometry(0.12, 0.08, 0.03), toon(STEEL), 1)
      clasp.position.set(0, 1.4, 0.27)
      body.add(clasp)

      // The tank on the back, with its valve, band and boot.
      const tank = inked(new THREE.CapsuleGeometry(0.21, 0.95, 4, 14), toon(look.tank), 2.5)
      tank.position.set(0, 1.95, -0.52)
      const valve = inked(new THREE.CylinderGeometry(0.07, 0.07, 0.16, 10), dark, 1.5)
      valve.position.set(0, 2.68, -0.52)
      const knob = inked(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 10).rotateZ(Math.PI / 2), dark, 1.2)
      knob.position.set(0.1, 2.72, -0.52)
      const band = inked(new THREE.CylinderGeometry(0.225, 0.225, 0.08, 14), dark, 1.2)
      band.position.set(0, 1.85, -0.52)
      const boot = inked(new THREE.CylinderGeometry(0.225, 0.2, 0.18, 14), dark, 1.2)
      boot.position.set(0, 1.42, -0.52)
      body.add(tank, valve, knob, band, boot)

      // Hoses: the inflator over the left shoulder, the gauges down the
      // right side to a console at the hip, and the spare (yellow) second
      // stage clipped to the chest.
      body.add(inked(tube([[-0.08, 2.72, -0.5], [-0.34, 2.62, -0.22], [-0.42, 2.38, 0.14], [-0.34, 2.02, 0.36]], 0.032), dark, 1))
      const inflator = inked(new THREE.CylinderGeometry(0.05, 0.05, 0.16, 10), toon('#3a3d45'), 1.2)
      inflator.position.set(-0.33, 1.94, 0.37)
      body.add(inflator)
      body.add(inked(tube([[0.08, 2.7, -0.5], [0.42, 2.45, -0.36], [0.52, 1.9, -0.04], [0.5, 1.5, 0.16]], 0.03), dark, 1))
      const consoleBody = inked(new THREE.CylinderGeometry(0.11, 0.11, 0.07, 16).rotateX(Math.PI / 2), dark, 1.3)
      consoleBody.position.set(0.5, 1.42, 0.2)
      const dial = new THREE.Mesh(new THREE.CircleGeometry(0.08, 16), new THREE.MeshBasicMaterial({ color: '#f4efe6' }))
      dial.position.set(0.5, 1.42, 0.24)
      const needle = new THREE.Mesh(new THREE.PlaneGeometry(0.012, 0.06).translate(0, 0.03, 0), new THREE.MeshBasicMaterial({ color: '#e2553d' }))
      needle.position.set(0.5, 1.42, 0.245)
      needle.rotation.z = -0.8 - seed * 0.3
      body.add(consoleBody, dial, needle)
      body.add(inked(tube([[0.06, 2.66, -0.48], [0.3, 2.4, -0.1], [0.24, 2.12, 0.36]], 0.028), toon('#f2c230'), 1))
      const octo = inked(new THREE.CylinderGeometry(0.09, 0.09, 0.08, 12).rotateX(Math.PI / 2), toon('#f2c230'), 1.3)
      octo.position.set(0.22, 2.06, 0.42)
      body.add(octo)
    } else {
      // The boatman's sarong, wrapped round over his shorts, with a band of
      // pattern near the hem.
      const sarong = inked(new THREE.CylinderGeometry(0.38, 0.44, 0.5, 16), toon(look.sarong), 2)
      sarong.scale.z = 0.75
      sarong.position.y = 1.18
      const hem = inked(new THREE.CylinderGeometry(0.445, 0.45, 0.09, 16), toon(look.band), 1.2)
      hem.scale.z = 0.76
      hem.position.y = 1.0
      body.add(sarong, hem)
    }

    // --- the head: the island characters' face and hair, and for divers a
    // mask and a regulator in; the boatman smiles under his udeng.
    const h = buildHead(skin, look)
    this.head = h.head
    this.eyes = h.eyes
    this.head.position.y = 2.72
    body.add(this.head)
    if (diver) {
      const bend = (g: THREE.BufferGeometry, z: number) => {
        const p = g.attributes.position
        for (let v = 0; v < p.count; v++) p.setZ(v, p.getZ(v) + z - 0.85 * p.getX(v) ** 2)
        g.computeVertexNormals()
        return g
      }
      const frame = inked(bend(new THREE.TorusGeometry(0.16, 0.035, 8, 32).scale(2.05, 0.9, 1), 0.56), toon(look.trim), 1.8)
      frame.position.y = 0.585
      const pane = new THREE.Mesh(
        bend(new THREE.CircleGeometry(0.16, 32).scale(2.05, 0.9, 1), 0.545),
        new THREE.MeshBasicMaterial({ color: '#bfe9f2', transparent: true, opacity: 0.28, depthWrite: false }),
      )
      pane.position.y = 0.585
      const around: [number, number, number][] = []
      for (let a = 140; a <= 400; a += 20) around.push([Math.cos((a * Math.PI) / 180) * 0.555, 0, Math.sin((a * Math.PI) / 180) * 0.555])
      const strap = inked(tube(around, 0.03), dark, 1.2)
      strap.position.y = 0.6
      this.head.add(frame, pane, strap)
      const mouthZ = h.faceZ(0, 0.3)
      const bite = inked(new THREE.CylinderGeometry(0.06, 0.06, 0.08, 10).rotateX(Math.PI / 2), dark, 1.5)
      bite.position.set(0, 0.3, mouthZ + 0.03)
      const stage = inked(new THREE.CylinderGeometry(0.12, 0.12, 0.1, 14).rotateX(Math.PI / 2), toon('#3a3d45'), 1.8)
      stage.position.set(0, 0.28, mouthZ + 0.11)
      const purge = new THREE.Mesh(new THREE.CircleGeometry(0.07, 12), toon(look.trim))
      purge.position.set(0, 0.28, mouthZ + 0.161)
      this.head.add(bite, stage, purge)
      // The regulator's hose, over the right shoulder to the tank.
      body.add(inked(tube([[0.12, 2.98, 0.68], [0.4, 2.86, 0.5], [0.52, 2.72, 0.05], [0.3, 2.66, -0.45], [0.05, 2.74, -0.5]], 0.04), dark, 1.2))
    } else {
      const smile: THREE.Vector3[] = []
      for (let i = 0; i <= 8; i++) {
        const s = i / 4 - 1
        const x = s * 0.13
        const y = 0.3 + 0.024 * s * s + 0.01 * s ** 4 + 0.006 * s
        smile.push(new THREE.Vector3(x, y, h.faceZ(x, y) + 0.004))
      }
      this.head.add(inked(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(smile), 24, 0.017, 6, false), new THREE.MeshBasicMaterial({ color: '#6e211d' }), 1))
      // The udeng: a white cloth bound round the head, knotted at the front
      // with its ends standing up.
      const udeng = toon('#f4efe6')
      const wrap = inked(new THREE.TorusGeometry(0.47, 0.08, 8, 28).rotateX(Math.PI / 2), udeng, 1.6)
      wrap.scale.z = 0.95
      wrap.position.y = 0.95
      const crown = inked(new THREE.SphereGeometry(0.46, 18, 8, 0, Math.PI * 2, 0, Math.PI * 0.42), udeng, 1.6)
      crown.position.y = 0.96
      const knot = inked(new THREE.SphereGeometry(0.1, 10, 8), udeng, 1.4)
      knot.position.set(0, 1.04, 0.44)
      const ends = inked(new THREE.ConeGeometry(0.08, 0.26, 4), udeng, 1.4)
      ends.position.set(0, 1.22, 0.4)
      ends.rotation.x = -0.35
      const trim = inked(new THREE.TorusGeometry(0.475, 0.025, 6, 28).rotateX(Math.PI / 2), toon('#d8a93a'), 1)
      trim.scale.z = 0.95
      trim.position.y = 0.88
      this.head.add(wrap, crown, knot, ends, trim)
    }

    // --- arms: wetsuit sleeves (a stripe of the BCD's trim at the
    // shoulder) or short T-shirt sleeves, bare hands, a dive computer
    for (const side of [-1, 1]) {
      const shoulder = new THREE.Group()
      shoulder.position.set(side * 0.47, 2.36, 0)
      shoulder.rotation.z = side * 0.1
      const upper = inked(new THREE.CapsuleGeometry(0.11, UPPER - 0.2, 3, 10), suit, 2.2)
      upper.position.y = -UPPER / 2
      shoulder.add(upper)
      if (diver) {
        const stripe = inked(new THREE.CylinderGeometry(0.118, 0.118, 0.07, 12), toon(look.trim), 1)
        stripe.position.y = -0.16
        shoulder.add(stripe)
      } else {
        const arm = inked(new THREE.CapsuleGeometry(0.095, UPPER - 0.3, 3, 10), skin, 2)
        arm.position.y = -UPPER * 0.7
        shoulder.add(arm)
      }
      const elbow = new THREE.Group()
      elbow.position.y = -UPPER
      shoulder.add(elbow)
      const fore = inked(new THREE.CapsuleGeometry(0.1, FORE - 0.22, 3, 10), diver ? suit : skin, 2.2)
      fore.position.y = -FORE / 2 + 0.04
      const hand = inked(new THREE.SphereGeometry(0.12, 12, 10), skin, 2)
      hand.scale.set(0.85, 1.1, 0.75)
      hand.position.y = -FORE
      const thumb = inked(new THREE.CapsuleGeometry(0.04, 0.07, 2, 6), skin, 1.4)
      thumb.position.set(-side * 0.08, -FORE + 0.05, 0.06)
      thumb.rotation.z = -side * 0.5
      elbow.add(fore, hand, thumb)
      if (diver && side < 0) {
        const computer = inked(new THREE.BoxGeometry(0.17, 0.07, 0.15), dark, 1.2)
        computer.position.set(0, -FORE + 0.16, 0.06)
        const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.09).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#7fd6c9' }))
        screen.position.set(0, -FORE + 0.196, 0.06)
        elbow.add(computer, screen)
      }
      body.add(shoulder)
      this.shoulders.push(shoulder)
      this.elbows.push(elbow)

      // --- legs: wetsuit with knee pads, booties and fins (or bare legs
      // and sandals)
      const hip = new THREE.Group()
      hip.position.set(side * 0.19, 1.32, 0)
      const thigh = inked(new THREE.CapsuleGeometry(0.16, THIGH - 0.24, 3, 10), diver ? suit : toon(look.sarong), 2.4)
      thigh.position.y = -THIGH / 2
      const knee = new THREE.Group()
      knee.position.y = -THIGH
      const shin = inked(new THREE.CapsuleGeometry(0.14, SHIN - 0.2, 3, 10), diver ? suit : skin, 2.4)
      shin.position.y = -SHIN / 2
      knee.add(shin)
      if (diver) {
        const pad = inked(new THREE.SphereGeometry(0.1, 10, 8), dark, 1.2)
        pad.scale.set(1, 1, 0.5)
        pad.position.set(0, -0.02, 0.13)
        knee.add(pad)
      }
      const ankle = new THREE.Group()
      ankle.position.y = -SHIN
      knee.add(ankle)
      if (diver) {
        const bootie = inked(new THREE.CapsuleGeometry(0.13, 0.12, 3, 10), dark, 2)
        bootie.position.y = -0.02
        const pocket = inked(new THREE.BoxGeometry(0.3, 0.3, 0.2), toon(DARK), 1.8)
        pocket.position.set(0, -0.22, 0.02)
        // The blade: wider at its tip, a darker rail down each side.
        const outline: [number, number][] = [
          [-0.15, 0],
          [0.15, 0],
          [0.27, 0.95],
          [0.2, 1.0],
          [0, 0.96],
          [-0.2, 1.0],
          [-0.27, 0.95],
        ]
        const blade = inked(
          new THREE.ExtrudeGeometry(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, -y))), { depth: 0.025, bevelEnabled: false }).translate(0, -0.3, -0.012),
          toon(look.fins),
          1.6,
        )
        for (const s of [-1, 1]) ankle.add(inked(tube([[s * 0.15, -0.3, 0.02], [s * 0.21, -0.8, 0.02], [s * 0.25, -1.24, 0.02]], 0.022), dark, 0.8))
        ankle.add(bootie, pocket, blade)
      } else {
        const foot = inked(new THREE.CapsuleGeometry(0.1, 0.18, 3, 8).rotateX(Math.PI / 2), skin, 1.8)
        foot.position.set(0, -0.06, 0.1)
        const sandal = inked(new THREE.BoxGeometry(0.22, 0.03, 0.36), toon('#5a3a26'), 1.2)
        sandal.position.set(0, -0.15, 0.1)
        ankle.add(foot, sandal)
      }
      hip.add(thigh, knee)
      body.add(hip)
      this.hips.push(hip)
      this.knees.push(knee)
      this.ankles.push(ankle)
    }
  }

  // Sets the limbs to a pose; `t` drives the kicking, climbing and blinking.
  pose(p: Pose, t: number) {
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1
      const kick = Math.sin(t * 4.2) * 0.32 * p.kick * s
      const climb = Math.sin(t * 5) * 0.45 * p.reach * s
      this.hips[i].rotation.x = p.hip + kick + climb
      this.knees[i].rotation.x = p.knee + Math.max(0, kick) * 0.6 + Math.max(0, climb)
      this.ankles[i].rotation.x = p.ankle + kick * 0.5
      // With a hand up to the mask, the other holds the regulator in.
      this.shoulders[i].rotation.x = p.shoulder + (i ? 0.2 : 0) * Math.min(1, -p.elbow / 2) - climb * 0.6
      this.elbows[i].rotation.x = p.elbow
    }
    this.head.rotation.x = -0.12 * p.kick
    // Blinking every few seconds.
    const b = (t + this.blinkAt) % 4.6
    const blink = b < 0.14 ? Math.sin((b / 0.14) * Math.PI) : 0
    for (const eye of this.eyes) eye.scale.y = 1 - blink * 0.88
  }

  look(yaw: number) {
    this.head.rotation.y = yaw
  }
}

export const LOOKS: Look[] = [
  { skin: '#c68a5e', hair: '#1b120d', cut: 'short', suit: '#1f232b', bcd: '#2b2f38', trim: '#2f86c9', tank: '#d8dde3', fins: '#2f86c9' },
  { skin: '#f1c9a5', hair: '#a0662f', hairLight: '#c48a4c', cut: 'bun', suit: '#22252c', bcd: '#2b2f38', trim: '#e2553d', tank: '#f2c230', fins: '#e2553d' },
  { skin: '#8d5a3b', hair: '#140d09', cut: 'buzz', beard: true, suit: '#1d2a33', bcd: '#25313a', trim: '#2a9d8f', tank: '#d8dde3', fins: '#2a9d8f' },
  { skin: '#e0ac80', hair: '#2a1d18', cut: 'long', suit: '#262229', bcd: '#2b2f38', trim: '#f2c230', tank: '#d8dde3', fins: '#f2c230' },
  { skin: '#b5794e', hair: '#1b120d', cut: 'curly', suit: '#1f232b', bcd: '#2b2f38', trim: '#8a5fc7', tank: '#f2c230', fins: '#8a5fc7' },
  { skin: '#f3d2b8', hair: '#e2c27a', hairLight: '#f0d896', cut: 'short', suit: '#1f232b', bcd: '#2b2f38', trim: '#f08a3c', tank: '#d8dde3', fins: '#f08a3c' },
]
export const BOATMAN: Boatman = { skin: '#9b6a45', hair: '#1b120d', cut: 'short', tee: '#2f86c9', sarong: '#7a3b2a', band: '#d8a93a' }

// --- who does what -----------------------------------------------------------------

// A diver's movements are keyframes (in the boat's space), eased between.
type Key = { at: number; pos: THREE.Vector3; q: THREE.Quaternion; pose: Pose; hide?: boolean }
const orient = (yaw: number, pitch: number) => new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ'))
const ease = (f: number) => f * f * (3 - 2 * f)
const lerpPose = (a: Pose, b: Pose, f: number): Pose => ({
  hip: a.hip + (b.hip - a.hip) * f,
  knee: a.knee + (b.knee - a.knee) * f,
  ankle: a.ankle + (b.ankle - a.ankle) * f,
  shoulder: a.shoulder + (b.shoulder - a.shoulder) * f,
  elbow: a.elbow + (b.elbow - a.elbow) * f,
  kick: a.kick + (b.kick - a.kick) * f,
  reach: a.reach + (b.reach - a.reach) * f,
})

export type Crew = {
  people: BoatPerson[]
  // `splash`: a diver hits the water; `bubbles`: one under it breathes out,
  // and the bubbles break the surface above them (in the boat's space).
  update(t: number, dt: number, events: { splash(at: THREE.Vector3): void; bubbles(at: THREE.Vector3): void }): void
}

// Who's aboard: six divers, three on the benches along each side, facing
// each other across the boat (staggered so that, seen from the camera's
// angle, the far ones show between the near ones), who take turns to roll off their side, and
// the boatman at the stern.
export function crew(b: Boat, still: boolean): Crew {
  const rand = seeded(23)
  // Where each sits: along the boat, and which side (+1 near, -1 far).
  const SEATS: [number, number][] = [
    [1.1, OFF],
    [-0.1, OFF],
    [-1.3, OFF],
    [1.2, -OFF],
    [0, -OFF],
    [-1.2, -OFF],
  ]
  // Facing in across the boat from a side (and, from the ladder's side,
  // facing the boat to climb it).
  const facing = (side: number) => (side > 0 ? Math.PI : 0)
  const inward = facing(OFF)
  type Diver = { who: BoatPerson; seat: THREE.Vector3; side: number; keys: Key[] | null; start: number; splashed: boolean; breath: number; idle: number }
  const divers: Diver[] = SEATS.map(([x, side], i) => {
    const who = new BoatPerson(LOOKS[i % LOOKS.length], i)
    const seat = new THREE.Vector3(x, BOAT.deck + BENCH.top + SEATED, side * (hullWidth(0) - BENCH.inset))
    who.root.position.copy(seat)
    who.root.quaternion.copy(orient(facing(side), 0))
    b.root.add(who.root)
    return { who, seat, side, keys: null, start: 0, splashed: false, breath: 0, idle: rand() * 6 }
  })
  const others: { who: BoatPerson; phase: number }[] = []
  const boatman = new BoatPerson(BOATMAN, 9)
  boatman.root.position.copy(b.stern).y += SEATED + 0.06
  boatman.root.quaternion.copy(orient(Math.PI / 2, 0))
  b.root.add(boatman.root)
  others.push({ who: boatman, phase: 1 })

  // The whole trip, from the seat back to the seat.
  function trip(d: Diver): Key[] {
    const s = d.seat
    const out = s.z
    // Out over the side: away from the boat's middle.
    const o = (z: number) => out + d.side * z
    const at = (x: number, y: number, z: number) => new THREE.Vector3(x, y, o(z))
    const ladder = b.ladder
    const k = (at: number, pos: THREE.Vector3, q: THREE.Quaternion, pose: Pose, hide = false): Key => ({ at, pos, q, pose, hide })
    const off = 13 + rand() * 4
    const deep = -2.4 - rand() * 0.8
    const sit = orient(facing(d.side), 0)
    // Leaning back, and going over backwards: a negative pitch tips the head
    // back, which (facing in) is out over the side.
    const back = (pitch: number) => orient(facing(d.side), pitch)
    const ladderAt = (y: number, z: number) => new THREE.Vector3(ladder.x, y, ladder.z + OFF * z)
    return [
      k(0, s.clone(), sit, SIT),
      k(1.4, s.clone(), sit, MASK),
      k(2.0, at(s.x, s.y + 0.02, 0.06), back(-0.4), MASK),
      // Over backwards, into the water.
      k(2.7, at(s.x, 0.35, 0.95), back(-1.9), TUCK),
      k(3.3, at(s.x + 0.1, -0.7, 1.35), back(-2.9), TUCK),
      // Righting themself and sinking, then heading off.
      k(5.0, at(s.x + 0.3, -1.5, 1.7), orient(0.4, 0.2), HANG),
      k(7.0, at(s.x + 1.6, deep, 2.1), orient(1.2, 1.35), SWIM),
      k(7.0 + off / 0.85, at(s.x + off, deep - 0.4, 2.8), orient(Math.PI / 2, 1.45), SWIM),
      // Gone a while, then back from the other way, to the ladder.
      k(7.1 + off / 0.85, ladderAt(deep, 2.6).setX(-13), orient(Math.PI / 2, 1.45), SWIM, true),
      k(14 + off / 0.85 + rand() * 6, ladderAt(deep, 2.6).setX(-13), orient(Math.PI / 2, 1.45), SWIM, true),
      ...((base: number): Key[] => [
        k(base + 13, ladderAt(-1.4, 0.9).setX(ladder.x - 0.6), orient(Math.PI / 2, 1.2), SWIM),
        k(base + 15, ladderAt(-0.9, 0.42), orient(inward, 0), HANG),
        k(base + 17.5, ladderAt(BOAT.deck + 0.55, 0.1), orient(inward, 0), CLIMB),
        k(base + 18.5, new THREE.Vector3(ladder.x, BOAT.deck + STANDING, 0), orient(inward, 0), STAND),
        k(base + 20.5, new THREE.Vector3(s.x, BOAT.deck + STANDING, 0), orient(Math.PI / 2, 0), STAND),
        k(base + 21.5, s.clone(), sit, SIT),
      ])(14 + off / 0.85 + 6),
    ]
  }

  const spare = new THREE.Vector3()
  let nextGo = still ? Infinity : 3
  return {
    people: [...divers.map((d) => d.who), ...others.map((o) => o.who)],
    update(t, dt, events) {
      // Every so often the next one who's sitting goes in, one at a time
      // or now and then two close together, but never more than two away
      // at once, so the boat's never empty.
      nextGo -= dt
      if (nextGo <= 0) {
        const ready = divers.filter((d) => !d.keys)
        const d = divers.length - ready.length < 2 ? ready[Math.floor(rand() * ready.length)] : undefined
        if (d) {
          d.keys = trip(d)
          d.start = t
          d.splashed = false
        }
        nextGo = rand() < 0.25 ? 3 : 8 + rand() * 7
      }
      for (const d of divers) {
        const r = d.who.root
        if (!d.keys) {
          d.who.pose(SIT, t)
          d.who.look(Math.sin(t * 0.4 + d.idle) * 0.5)
          continue
        }
        const at = t - d.start
        const keys = d.keys
        let i = 0
        while (i < keys.length - 2 && keys[i + 1].at < at) i++
        const a = keys[i]
        const z = keys[i + 1]
        const f = ease(THREE.MathUtils.clamp((at - a.at) / (z.at - a.at), 0, 1))
        r.position.lerpVectors(a.pos, z.pos, f)
        r.quaternion.slerpQuaternions(a.q, z.q, f)
        // Out of sight while it's away; swimming back in from off to the side.
        r.visible = !z.hide
        d.who.pose(lerpPose(a.pose, z.pose, f), t)
        d.who.look(0)
        // In they go.
        if (!d.splashed && r.position.y < 0.1 && at < 5) {
          d.splashed = true
          events.splash(spare.copy(r.position))
        }
        // Breathing out, under water: bubbles coming up over them.
        d.breath -= dt
        if (r.visible && r.position.y < -0.5 && d.breath <= 0) {
          d.breath = 1.6 + rand()
          events.bubbles(spare.copy(r.position))
        }
        if (at > keys[keys.length - 1].at) {
          d.keys = null
          r.position.copy(d.seat)
          r.quaternion.copy(orient(facing(d.side), 0))
          r.visible = true
        }
      }
      for (const o of others) {
        o.who.pose(SIT, t)
        o.who.look(Math.sin(t * 0.3 + o.phase) * 0.6)
      }
    },
  }
}
