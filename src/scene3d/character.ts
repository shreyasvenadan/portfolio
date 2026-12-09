// Shreyas in 3D: a curly top with faded sides, a long-sleeve blue button-up, black jeans
// and black shoes. Stands with his feet at the origin, facing +z (the camera).
// Every few seconds he waves, looks around, shrugs or laughs; his eyes and
// head follow the cursor, and clicking him makes him jump. He reacts to what
// happens round him (react()), and can run about (stride, set by world.ts).
//
// Others can be built on him with a different `look` (the students at the
// Academy, scene3d/program.ts): skin, hair colour and cut, glasses, a
// T-shirt or button-up, colours of top, trousers and shoes.
import * as THREE from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { INK, inked, plain, seeded, toon } from './toon'

export const SKIN = '#b97848'
const HAIR = '#1b120d'
const HAIR_LIGHT = '#33231a'
const TOP_COLOUR = '#2f62a3'
const TOP_DARK_COLOUR = '#234c80'
const JEANS_COLOUR = '#24242a'
const SHOE_COLOUR = '#1d1d22'
const SHOE_TRIM_COLOUR = '#b7392f'
const MOUTH = '#6e211d'
// His club kit (the football page): a red shirt with a panel down the
// front, a blue stripe up the middle with a white one either side, as in
// the photos; white shorts, red socks.
const KIT_RED = '#d8343a'
const KIT_BLUE = '#2a4fa8'
const KIT_WHITE = '#f6f2ea'

// The shirt's colours and prints, wrapped round it (a lathe, so u runs
// round it, starting and ending at the front, and v up it, an equal share
// for each step of the profile). The club crest on his left chest, the
// kit-maker's mark on his right, and the sponsor, SEALENS, across the middle;
// on the back, if given, a name over a number.
export type ShirtBack = { name: string; number: number }
function shirtTexture(profile: THREE.Vector2[], back?: ShirtBack) {
  const W = 1024
  const H = 1024
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  for (let i = 0; i < W; i++) {
    const u = (i + 0.5) / W
    // How far round from the front, as a share of the way round.
    const d = Math.min(u, 1 - u)
    ctx.fillStyle = d < 0.035 ? KIT_BLUE : d < 0.075 ? KIT_WHITE : KIT_RED
    ctx.fillRect(i, 0, 1, H)
  }
  // Where a point on the front of the shirt (x across, y up) lands on the
  // canvas, and how big a unit of shirt is there, in pixels.
  const n = profile.length - 1
  // (`behind`: on the back, x still as seen from the front, so his left is +x
  // either way.)
  const at = (x: number, y: number, behind = false) => {
    const j = Math.max(1, profile.findIndex((p) => p.y >= y))
    const [a, b] = [profile[j - 1], profile[j]]
    const f = (y - a.y) / (b.y - a.y)
    const r = THREE.MathUtils.lerp(a.x, b.x, f)
    const v = (j - 1 + f) / n
    const ang = Math.asin(clamp(x / r, -1, 1))
    const u = (behind ? Math.PI - ang : ang) / (Math.PI * 2)
    return { px: ((u + 1) % 1) * W, py: (1 - v) * H, scale: W / (Math.PI * 2 * r) }
  }
  // Draw something centred at a spot on the shirt, also either side of the
  // seam at the front, so whatever crosses it is drawn whole.
  const print = (x: number, y: number, draw: (unit: number) => void, behind = false) => {
    const { px, py, scale } = at(x, y, behind)
    for (const off of [-W, 0, W]) {
      ctx.save()
      ctx.translate(px + off, py)
      draw(scale)
      ctx.restore()
    }
  }
  // The crest: a shield, blue with a white rim, a red-and-white stripe down
  // it and a ball in the middle.
  print(0.3, 2.12, (k) => {
    const w = 0.18 * k
    const h = 0.22 * k
    const shield = () => {
      ctx.beginPath()
      ctx.moveTo(-w / 2, -h / 2)
      ctx.lineTo(w / 2, -h / 2)
      ctx.lineTo(w / 2, h * 0.05)
      ctx.quadraticCurveTo(w / 2, h * 0.35, 0, h / 2)
      ctx.quadraticCurveTo(-w / 2, h * 0.35, -w / 2, h * 0.05)
      ctx.closePath()
    }
    shield()
    ctx.fillStyle = KIT_WHITE
    ctx.fill()
    ctx.save()
    ctx.translate(0, h * 0.02)
    ctx.scale(0.8, 0.82)
    shield()
    ctx.restore()
    ctx.fillStyle = KIT_BLUE
    ctx.fill()
    ctx.fillStyle = KIT_RED
    ctx.fillRect(-w * 0.12, -h * 0.38, w * 0.24, h * 0.72)
    ctx.beginPath()
    ctx.arc(0, -h * 0.02, w * 0.17, 0, Math.PI * 2)
    ctx.fillStyle = KIT_WHITE
    ctx.fill()
    ctx.lineWidth = w * 0.04
    ctx.strokeStyle = '#1d1d22'
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(0, -h * 0.02, w * 0.06, 0, Math.PI * 2)
    ctx.fillStyle = '#1d1d22'
    ctx.fill()
  })
  // The kit-maker's mark: two white chevrons.
  print(-0.3, 2.12, (k) => {
    const s = 0.13 * k
    ctx.strokeStyle = KIT_WHITE
    ctx.lineWidth = s * 0.22
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    for (const dy of [-0.22, 0.22]) {
      ctx.beginPath()
      ctx.moveTo(-s * 0.45, s * (dy - 0.2))
      ctx.lineTo(0, s * (dy + 0.2))
      ctx.lineTo(s * 0.45, s * (dy - 0.2))
      ctx.stroke()
    }
  })
  // The sponsor, across the chest: white, edged in navy so it reads over
  // the stripe too, with a little wave over it.
  print(0, 1.78, (k) => {
    const size = 0.15 * k
    ctx.font = `900 ${size}px 'Arial Black', 'Helvetica Neue', Arial, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.lineJoin = 'round'
    ctx.lineWidth = size * 0.16
    ctx.strokeStyle = '#1b2a5c'
    ctx.fillStyle = KIT_WHITE
    ctx.strokeText('SEALENS', 0, 0)
    ctx.fillText('SEALENS', 0, 0)
    const ww = size * 1.1
    const wy = -size * 0.75
    ctx.beginPath()
    ctx.moveTo(-ww, wy)
    ctx.bezierCurveTo(-ww / 2, wy - size * 0.25, -ww / 2, wy + size * 0.25, 0, wy)
    ctx.bezierCurveTo(ww / 2, wy - size * 0.25, ww / 2, wy + size * 0.25, ww, wy)
    ctx.lineWidth = size * 0.2
    ctx.stroke()
    ctx.lineWidth = size * 0.09
    ctx.strokeStyle = KIT_WHITE
    ctx.stroke()
  })
  // The back: the name across the shoulders, the number big below it,
  // white edged in navy.
  if (back) {
    const letter = (text: string, size: number, edge: number) => {
      ctx.font = `900 ${size}px 'Arial Black', 'Helvetica Neue', Arial, sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.lineJoin = 'round'
      ctx.lineWidth = size * edge
      ctx.strokeStyle = '#1b2a5c'
      ctx.fillStyle = KIT_WHITE
      ctx.strokeText(text, 0, 0)
      ctx.fillText(text, 0, 0)
    }
    print(0, 2.2, (k) => letter(back.name.toUpperCase(), 0.13 * k, 0.16), true)
    print(0, 1.82, (k) => letter(String(back.number), 0.42 * k, 0.07), true)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.anisotropy = 4
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

export type Action = 'wave' | 'look' | 'shrug' | 'laugh'
const ACTIONS: Action[] = ['wave', 'look', 'shrug', 'laugh']
const DURATION: Record<Action | 'jump', number> = { wave: 2.8, look: 3, shrug: 2, laugh: 2.2, jump: 0.95 }
const ACTION_GAP = 6.5
// A kick: the leg draws back, then swings through, meeting the ball at KICK_CONTACT seconds in.
const KICK = 0.75
export const KICK_CONTACT = KICK * 0.5
// A keepy-uppy flick, meeting the ball halfway through.
export const TAP = 0.34

// Things he does in response to what happens on the island:
//   cheer    arms up, hopping       point    an arm out at something
//   duck     crouched, arms up      shelter  under an umbrella
//   shrug    as when idle
export type Reaction = 'cheer' | 'point' | 'duck' | 'shelter' | 'shrug'

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x))
const smooth = (x: number) => x * x * (3 - 2 * x)
// 0 → 1 → 0 over an action, easing in and out over the first/last 20%.
const envelope = (x: number) => (x <= 0 || x >= 1 ? 0 : smooth(clamp(Math.min(x, 1 - x) / 0.2, 0, 1)))
const rad = THREE.MathUtils.degToRad

function blinkAt(t: number) {
  const cycle = Math.floor(t / 4.3)
  const phase = t % 4.3
  const one = (p: number) => (p > 0 && p < 0.14 ? Math.sin((p / 0.14) * Math.PI) : 0)
  // Every third blink is a quick double blink.
  return Math.max(one(phase), cycle % 3 === 0 ? one(phase - 0.24) : 0)
}

export type Gaze = { x: number; y: number; near: number }

// Haircuts: his curly top, a short cut with a quiff, long hair to the
// shoulders, a bun, or a buzz cut (the fade alone).
export type Cut = 'curly' | 'short' | 'long' | 'bun' | 'buzz'
export type HeadStyle = { hair?: string; hairLight?: string; cut?: Cut; glasses?: boolean; beard?: boolean }
export type Look = HeadStyle & {
  skin?: string
  shirt?: 'button' | 'tee'
  top?: string
  topDark?: string
  bottom?: string
  shoe?: string
  trim?: string
}

// His head, facing +z with its base (the neck) at y = 0: skull with a jaw,
// ears, nose, eyes, brows and curly hair, but no mouth (the island character
// smiles; the diver has a regulator in). `faceZ` is how far forward the face
// comes at (x, y), for putting things on it.
export function buildHead(skin = toon(SKIN), { hair: hairColor = HAIR, hairLight = HAIR_LIGHT, cut = 'curly', glasses = false, beard = false }: HeadStyle = {}) {
  const head = new THREE.Group()
  const hair = new THREE.Group()
  const brows = new THREE.Group()
  const eyes: THREE.Group[] = []
  const pupils: THREE.Group[] = []
  // Skull: a sphere whose lower half narrows into a jaw and a flattish
  // chin, so the face isn't a ball.
  const jaw = (y: number) => (y < 0 ? 1 - 0.3 * (-y / 0.6) ** 1.6 : 1)
  let skullGeometry: THREE.BufferGeometry = new THREE.SphereGeometry(0.6, 28, 20)
  skullGeometry.deleteAttribute('uv')
  skullGeometry.deleteAttribute('normal')
  skullGeometry = mergeVertices(skullGeometry)
  const sp = skullGeometry.attributes.position
  for (let v = 0; v < sp.count; v++) {
    const y = sp.getY(v)
    sp.setX(v, sp.getX(v) * jaw(y))
    if (y < -0.46) sp.setY(v, -0.46 + (y + 0.46) * 0.45)
  }
  skullGeometry.computeVertexNormals()
  const skull = inked(skullGeometry, skin, 3)
  skull.scale.set(0.9, 1.02, 0.9)
  skull.position.y = 0.52
  head.add(skull)
  for (const side of [-1, 1]) {
    const ear = inked(new THREE.SphereGeometry(0.12, 10, 8), skin, 2)
    ear.scale.set(0.6, 1, 0.8)
    ear.position.set(side * 0.53, 0.48, -0.02)
    head.add(ear)
  }
  const nose = inked(new THREE.SphereGeometry(0.07, 10, 8), skin, 1.8)
  nose.scale.set(1, 0.85, 0.9)
  nose.position.set(0, 0.42, 0.56)
  head.add(nose)

  // Eyes: dark ovals with a glint, on the front of the face.
  const ink = new THREE.MeshBasicMaterial({ color: INK })
  const glint = new THREE.MeshBasicMaterial({ color: '#ffffff' })
  for (const side of [-1, 1]) {
    const eye = new THREE.Group()
    eye.position.set(side * 0.2, 0.55, 0.5)
    eye.rotation.y = side * 0.32
    const pupil = new THREE.Group()
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), ink)
    ball.scale.set(0.85, 1.25, 0.5)
    const shine = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 6), glint)
    shine.position.set(0.025, 0.04, 0.035)
    pupil.add(ball, shine)
    eye.add(pupil)
    head.add(eye)
    eyes.push(eye)
    pupils.push(pupil)
  }
  head.add(brows)
  for (const side of [-1, 1]) {
    const brow = inked(new THREE.CapsuleGeometry(0.035, 0.14, 2, 6), toon(hairColor), 1.2)
    brow.rotation.z = Math.PI / 2 + side * 0.15
    brow.position.set(side * 0.21, 0.73, 0.485)
    brow.rotation.y = side * 0.32
    brows.add(brow)
  }
  // A curly top: a mop of little balls over the crown, with a fringe of curls
  // over the forehead, and the back and sides cut short in a fade (a shell
  // over the skull, tipped back so it comes down lower behind).
  head.add(hair)
  const fade = inked(new THREE.SphereGeometry(0.6, 28, 14, 0, Math.PI * 2, 0, 1.4), toon(hairColor), 2)
  fade.scale.set(0.9 * 1.02, 1.02 * 1.02, 0.9 * 1.02)
  fade.position.y = 0.52
  fade.rotation.x = -0.5
  hair.add(fade)
  const hairMat = toon(hairColor)
  if (cut === 'short' || cut === 'long' || cut === 'bun') {
    // A fuller crown over the fade, swept up into a little quiff at the front.
    const crown = inked(new THREE.SphereGeometry(0.6, 24, 12, 0, Math.PI * 2, 0, 1.15), hairMat, 2)
    crown.scale.set(0.96, 1.1, 0.97)
    crown.position.y = 0.55
    crown.rotation.x = -0.3
    hair.add(crown)
    const quiff = inked(new THREE.SphereGeometry(0.22, 12, 8), toon(hairLight), 1.8)
    quiff.scale.set(1.7, 0.6, 1)
    quiff.position.set(0.05, 1.1, 0.22)
    quiff.rotation.z = -0.15
    hair.add(quiff)
  }
  if (cut === 'long') {
    // Down the back to the shoulders, and a lock either side of the face.
    const back = inked(new THREE.CapsuleGeometry(0.42, 0.55, 3, 12), hairMat, 2)
    back.scale.set(1.2, 1, 0.55)
    back.position.set(0, 0.35, -0.3)
    hair.add(back)
    for (const side of [-1, 1]) {
      const lock = inked(new THREE.CapsuleGeometry(0.13, 0.5, 3, 8), hairMat, 1.8)
      lock.position.set(side * 0.5, 0.42, 0.02)
      lock.rotation.z = side * 0.08
      hair.add(lock)
    }
  }
  if (cut === 'bun') {
    const bun = inked(new THREE.SphereGeometry(0.24, 14, 10), hairMat, 2)
    bun.position.set(0, 1.2, -0.22)
    hair.add(bun)
  }
  if (glasses) {
    // Round frames over the eyes, with a bridge between.
    const frame = new THREE.MeshBasicMaterial({ color: INK })
    for (const side of [-1, 1]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.022, 6, 20), frame)
      rim.position.set(side * 0.2, 0.55, 0.56)
      rim.rotation.y = side * 0.32
      head.add(rim)
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.4), frame)
      arm.position.set(side * 0.43, 0.57, 0.32)
      arm.rotation.y = side * 0.2
      head.add(arm)
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.022, 0.022), frame)
    bridge.position.set(0, 0.58, 0.6)
    head.add(bridge)
  }
  const rand = seeded(3)
  const curl = new THREE.IcosahedronGeometry(1, 1)
  const curls: [number, number, number][] = []
  for (let lat = 34; lat <= 90; lat += 14) {
    const ring = Math.max(1, Math.round(Math.cos(rad(lat)) * 16))
    for (let i = 0; i < ring; i++) {
      const lon = (i / ring) * 360 + lat * 3
      // Leave the face clear below the hairline.
      const front = Math.cos(rad(lon - 90))
      if (front > 0.35 && lat < 48) continue
      curls.push([lat, lon, 0.15 + rand() * 0.04])
    }
  }
  for (let i = 0; i < 7; i++) curls.push([50 + rand() * 6, 90 + (i - 3) * 17 + rand() * 4, 0.13 + rand() * 0.03])
  for (const [lat, lon, r] of cut === 'curly' ? curls : []) {
    const ball = inked(curl, toon(rand() < 0.3 ? hairLight : hairColor), 1.8)
    ball.scale.setScalar(r)
    const d = 0.6
    // Hugging the skull, which narrows into the jaw below its middle.
    const narrow = jaw(Math.sin(rad(lat)) * d)
    ball.position.set(Math.cos(rad(lat)) * Math.cos(rad(lon)) * d * 0.94 * narrow, 0.56 + Math.sin(rad(lat)) * d * 1.04, Math.cos(rad(lat)) * Math.sin(rad(lon)) * d * 0.92)
    ball.rotation.set(rand() * 3, rand() * 3, 0)
    hair.add(ball)
  }

  const faceZ = (x: number, y: number) => {
    const ly = (y - 0.52) / 1.02
    return 0.9 * Math.sqrt(0.36 - (x / 0.9 / jaw(ly)) ** 2 - ly ** 2)
  }
  if (beard) {
    // Stubble: a shadow of hair just proud of the skin, over the jaw, the
    // chin and the top lip and up the sideburns, with the mouth left clear.
    // Cut from the skull itself, so it fits the face.
    // Finer than the skull, so its edge is smooth.
    let beardGeometry: THREE.BufferGeometry = new THREE.SphereGeometry(0.6, 72, 54)
    beardGeometry.deleteAttribute('uv')
    beardGeometry.deleteAttribute('normal')
    beardGeometry = mergeVertices(beardGeometry)
    const bp = beardGeometry.attributes.position
    for (let v = 0; v < bp.count; v++) {
      const y = bp.getY(v)
      bp.setX(v, bp.getX(v) * jaw(y))
      if (y < -0.46) bp.setY(v, -0.46 + (y + 0.46) * 0.45)
    }
    beardGeometry.computeVertexNormals()
    const inBeard = (v: number) => {
      const x = bp.getX(v) * 0.9
      const y = 0.52 + bp.getY(v) * 1.02
      const z = bp.getZ(v) * 0.9
      if (z < -0.05) return false
      if ((x / 0.15) ** 2 + ((y - 0.27) / 0.075) ** 2 < 1) return false
      return y < 0.4 || (Math.abs(x) > 0.38 && y < 0.6)
    }
    const index = beardGeometry.index!
    const kept: number[] = []
    for (let i = 0; i < index.count; i += 3) {
      const [a, b, c] = [index.getX(i), index.getX(i + 1), index.getX(i + 2)]
      if (inBeard(a) && inBeard(b) && inBeard(c)) kept.push(a, b, c)
    }
    beardGeometry.setIndex(kept)
    const shade = (skin as THREE.MeshToonMaterial).color.clone().lerp(new THREE.Color(hairColor), 0.55)
    const growth = plain(beardGeometry, toon(`#${shade.getHexString()}`))
    growth.scale.set(0.9 * 1.02, 1.02 * 1.012, 0.9 * 1.035)
    growth.position.y = 0.52
    head.add(growth)
  }
  return { head, hair, brows, eyes, pupils, faceZ }
}

export class Character {
  readonly root = new THREE.Group()
  // Everything that moves when he jumps, leans and breathes.
  private body = new THREE.Group()
  private torso = new THREE.Group()
  private head: THREE.Group
  private hair: THREE.Group
  private brows: THREE.Group
  private eyes: THREE.Group[]
  private pupils: THREE.Group[]
  private shoulders: THREE.Group[] = []
  private elbows: THREE.Group[] = []
  private hips: THREE.Group[] = []
  private umbrella: THREE.Group
  private mouths: Record<'grin' | 'laugh' | 'oh', THREE.Object3D>
  private jumpAt = -10
  private kickAt = -10
  private t = 0
  private reaction = { kind: 'shrug' as Reaction, at: -100, dur: 0, dir: new THREE.Vector2() }
  // How fast he's running, 0 (standing) to 1, and where in his stride he is.
  stride = 0
  private phase = 0
  // 0 to 1: concentrating (juggling a ball), so no idle waving or shrugging.
  focus = 0
  // What he does every few seconds when idle, in turn.
  idle: Action[] = ACTIONS
  // A wave hello, once, starting at this time (as given to update()).
  helloAt = -100
  // When his idle actions start, in his time (they come every ACTION_GAP
  // seconds from then).
  idleFrom = 1.5
  // Strolling rather than running: the same stride, but arms looser and a
  // smile rather than an open mouth.
  walking = false
  // When each foot last flicked up to keep a ball in the air (tap()).
  private taps = [-10, -10]

  // `kit`: in his football kit instead of the shirt and jeans. `look`:
  // someone else, built the same way (see Look).
  constructor({ kit = false, look = {}, back }: { kit?: boolean; look?: Look; back?: ShirtBack } = {}) {
    this.root.add(this.body)
    const skin = toon(look.skin ?? SKIN)
    const TOP = look.top ?? TOP_COLOUR
    const TOP_DARK = look.topDark ?? TOP_DARK_COLOUR
    const JEANS = look.bottom ?? JEANS_COLOUR
    const SHOE = look.shoe ?? SHOE_COLOUR
    const SHOE_TRIM = look.trim ?? SHOE_TRIM_COLOUR
    // Short sleeves: the kit, or a T-shirt.
    const tee = !kit && look.shirt === 'tee'
    const bare = kit || tee

    // --- legs and shoes, swinging from the hip
    const HIP = 1.25
    for (const side of [-1, 1]) {
      const hip = new THREE.Group()
      hip.position.set(side * 0.21, HIP, 0)
      this.body.add(hip)
      this.hips.push(hip)
      const leg = inked(new THREE.CapsuleGeometry(0.15, 0.87, 3, 10), kit ? skin : toon(JEANS), 2.5)
      leg.position.set(0, 0.72 - HIP, 0)
      hip.add(leg)
      if (kit) {
        const shorts = inked(new THREE.CapsuleGeometry(0.19, 0.2, 3, 10), toon(KIT_WHITE), 2.5)
        shorts.position.y = 1.13 - HIP
        hip.add(shorts)
        const sock = inked(new THREE.CylinderGeometry(0.16, 0.15, 0.46, 10), toon(KIT_RED), 2.5)
        sock.position.y = 0.4 - HIP
        hip.add(sock)
      }
      const shoe = inked(new THREE.CapsuleGeometry(0.16, 0.26, 3, 10), toon(SHOE), 2.5)
      shoe.rotation.x = Math.PI / 2
      shoe.scale.set(1.1, 1, 0.75)
      shoe.position.set(side * 0.01, 0.14 - HIP, 0.1)
      hip.add(shoe)
      const trim = inked(new THREE.BoxGeometry(0.34, 0.05, 0.6), toon(SHOE_TRIM), 1.5)
      trim.position.set(side * 0.01, 0.03 - HIP, 0.1)
      hip.add(trim)
    }

    // --- torso: blue button-up, tucked into black jeans
    this.body.add(this.torso)
    const hips = inked(new THREE.CapsuleGeometry(0.33, 0.25, 3, 12), toon(kit ? KIT_WHITE : JEANS), 2.5)
    hips.scale.set(1, 1, 0.7)
    hips.position.y = 1.3
    this.torso.add(hips)
    // Squared-off shoulders tapering to the waist, rather than a round barrel.
    const shirtProfile = [
      [0, 1.45], [0.35, 1.45], [0.36, 1.55], [0.43, 1.9], [0.47, 2.3], [0.43, 2.41], [0.3, 2.48], [0, 2.5],
    ].map(([r, y]) => new THREE.Vector2(r, y))
    const shirt = inked(new THREE.LatheGeometry(shirtProfile, 32), kit ? toon('#ffffff', { map: shirtTexture(shirtProfile, back) }) : toon(TOP), 2.5)
    shirt.scale.z = 0.68
    this.torso.add(shirt)
    if (kit) {
      const collar = inked(new THREE.TorusGeometry(0.15, 0.035, 6, 16), toon(KIT_BLUE), 1.5)
      collar.rotation.x = Math.PI / 2 - 0.2
      collar.position.set(0, 2.47, 0.02)
      this.torso.add(collar)
    }
    const shirtDetails = new THREE.Group()
    shirtDetails.visible = !bare
    this.torso.add(shirtDetails)
    const placket = inked(new THREE.BoxGeometry(0.06, 0.95, 0.03), toon(TOP_DARK), 1.2)
    // How far the shirt's front sits forward at a given height.
    const shirtFront = (y: number) => {
      const i = shirtProfile.findIndex((p) => p.y >= y)
      const [a, b] = [shirtProfile[i - 1], shirtProfile[i]]
      return THREE.MathUtils.lerp(a.x, b.x, (y - a.y) / (b.y - a.y)) * shirt.scale.z
    }
    placket.position.set(0.02, 1.88, shirtFront(1.88) + 0.008)
    placket.rotation.x = 0.09
    shirtDetails.add(placket)
    const button = new THREE.SphereGeometry(0.03, 8, 6)
    for (const y of [2.25, 2.05, 1.85, 1.65, 1.47]) {
      const b = new THREE.Mesh(button, toon('#e8edf3'))
      b.position.set(0.06, y, shirtFront(y) + 0.02)
      shirtDetails.add(b)
    }
    // Pointed collar, sitting in front of the neck.
    for (const side of [-1, 1]) {
      const s = new THREE.Shape()
      s.moveTo(0, 0)
      s.lineTo(side * 0.22, 0.04)
      s.lineTo(side * 0.06, -0.2)
      s.lineTo(0, 0)
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: false })
      const collar = inked(g, toon(TOP), 1.8)
      collar.position.set(0, 2.47, 0.2)
      collar.rotation.x = -0.35
      shirtDetails.add(collar)
    }
    const neck = inked(new THREE.CylinderGeometry(0.12, 0.13, 0.32, 10), skin, 2)
    neck.position.set(0, 2.55, 0.02)
    this.torso.add(neck)

    // --- arms: shoulder → upper sleeve → elbow → forearm, cuff and hand
    for (const side of [-1, 1]) {
      const shoulder = new THREE.Group()
      shoulder.position.set(side * 0.47, 2.36, 0)
      this.torso.add(shoulder)
      const upper = inked(new THREE.CapsuleGeometry(0.11, 0.44, 3, 10), toon(kit ? KIT_RED : TOP), 2.5)
      upper.position.y = -0.3
      shoulder.add(upper)
      const elbow = new THREE.Group()
      elbow.position.y = -0.58
      shoulder.add(elbow)
      const fore = inked(new THREE.CapsuleGeometry(0.1, 0.42, 3, 10), bare ? skin : toon(TOP), 2.5)
      fore.position.y = -0.26
      elbow.add(fore)
      const cuff = inked(new THREE.CylinderGeometry(0.115, 0.115, 0.08, 10), toon(TOP_DARK), 1.5)
      cuff.position.y = -0.5
      cuff.visible = !bare
      elbow.add(cuff)
      const hand = inked(new THREE.SphereGeometry(0.14, 12, 10), skin, 2.5)
      hand.scale.set(0.9, 1.1, 0.75)
      hand.position.y = -0.66
      elbow.add(hand)
      const thumb = inked(new THREE.CapsuleGeometry(0.045, 0.08, 2, 6), skin, 1.5)
      thumb.position.set(-side * 0.11, -0.6, 0.05)
      thumb.rotation.z = -side * 0.6
      elbow.add(thumb)
      this.shoulders.push(shoulder)
      this.elbows.push(elbow)
    }

    // --- head
    const h = buildHead(skin, look)
    ;({ head: this.head, hair: this.hair, brows: this.brows, eyes: this.eyes, pupils: this.pupils } = h)
    this.head.position.y = 2.72
    this.torso.add(this.head)

    // Mouths: a grin, an open laugh and a surprised "oh"; one shows at a time.
    // The grin is a shallow curve that hugs the face, thinning to its corners
    // and a touch higher on one side.
    const smilePoints = []
    for (let i = 0; i <= 8; i++) {
      const s = i / 4 - 1
      const x = s * 0.13
      const y = 0.3 + 0.024 * s * s + 0.01 * s ** 4 + 0.006 * s
      smilePoints.push(new THREE.Vector3(x, y, h.faceZ(x, y) + 0.004))
    }
    const smileCurve = new THREE.CatmullRomCurve3(smilePoints)
    const segments = 24
    const smile = new THREE.TubeGeometry(smileCurve, segments, 0.017, 6, false)
    const pos = smile.attributes.position
    const centre = new THREE.Vector3()
    const p = new THREE.Vector3()
    for (let v = 0; v < pos.count; v++) {
      const u = Math.floor(v / 7) / segments
      smileCurve.getPointAt(u, centre)
      const taper = 0.25 + 0.75 * Math.sin(u * Math.PI) ** 0.7
      p.fromBufferAttribute(pos, v).sub(centre).multiplyScalar(taper).add(centre)
      pos.setXYZ(v, p.x, p.y, p.z)
    }
    smile.computeVertexNormals()
    const grin = inked(smile, new THREE.MeshBasicMaterial({ color: MOUTH }), 1)
    const laughShape = new THREE.Shape()
    laughShape.absarc(0, 0, 0.13, Math.PI, Math.PI * 2, false)
    laughShape.lineTo(-0.13, 0)
    // The open mouths are bent round onto the face, so they sit on it
    // from the side too, just proud of the skin.
    const onFace = (g: THREE.BufferGeometry, x0: number, y0: number, z0: number) => {
      const q = g.attributes.position
      for (let v = 0; v < q.count; v++) q.setZ(v, h.faceZ(x0 + q.getX(v), y0 + q.getY(v)) + z0 + q.getZ(v))
      g.computeVertexNormals()
      return g
    }
    const laugh = inked(onFace(new THREE.ExtrudeGeometry(laughShape, { depth: 0.03, curveSegments: 16, bevelEnabled: false }), 0, 0.33, -0.018), toon(MOUTH), 1.8)
    laugh.position.y = 0.33
    const oh = inked(onFace(new THREE.SphereGeometry(0.06, 10, 8).scale(1, 1.2, 0.4), 0, 0.29, 0.004), toon(MOUTH), 1.8)
    oh.position.y = 0.29
    this.mouths = { grin, laugh, oh }
    this.head.add(grin, laugh, oh)

    // A red umbrella in his right hand, for the rain; hidden until then.
    this.umbrella = new THREE.Group()
    const shaft = inked(new THREE.CylinderGeometry(0.03, 0.03, 2.3, 6), toon('#2a2320'), 1.5)
    shaft.position.y = 1.15
    const canopy = inked(new THREE.SphereGeometry(1.15, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2), toon('#d64541', { side: THREE.DoubleSide }), 2.5)
    canopy.scale.y = 0.55
    canopy.position.y = 2.2
    const knob = inked(new THREE.SphereGeometry(0.07, 8, 6), toon('#2a2320'), 1.5)
    knob.position.y = 2.85
    this.umbrella.add(shaft, canopy, knob)
    this.umbrella.position.y = -0.66
    this.umbrella.visible = false
    this.elbows[1].add(this.umbrella)
  }

  // Do something about what just happened, for `seconds`. `dir` is which way
  // to point, as seen on screen (x right, y up).
  react(kind: Reaction, seconds: number, dir?: { x: number; y: number }) {
    const r = this.reaction
    const d = new THREE.Vector2(dir?.x ?? 1, dir?.y ?? 0).normalize()
    // Already doing it: just keep it up for longer.
    if (r.kind === kind && this.t - r.at > 0.25 && this.t - r.at < r.dur - 0.35) {
      r.dur = this.t - r.at + seconds
      r.dir.copy(d)
    } else this.reaction = { kind, at: this.t, dur: seconds, dir: d }
  }

  // Box round his body on screen, for clicks.
  hitTarget() {
    return this.body
  }

  jump() {
    if (this.t - this.jumpAt > DURATION.jump) this.jumpAt = this.t
  }

  kick() {
    this.kickAt = this.t
  }

  // A quick flick of one foot (0 or 1), to keep a ball up.
  tap(foot: 0 | 1) {
    this.taps[foot] = this.t
  }

  update(t: number, gaze: Gaze, lean: number, still: boolean) {
    const dt = Math.max(0, Math.min(0.05, t - this.t))
    this.t = t
    // --- What he's reacting to, if anything: in quickly, out a little slower.
    const r = this.reaction
    const age = t - r.at
    const w = age < 0 || age > r.dur ? 0 : still ? 1 : smooth(clamp(Math.min(age / 0.25, (r.dur - age) / 0.35), 0, 1))
    const as = (kind: Reaction) => (r.kind === kind ? w : 0)
    const cheer = as('cheer')
    const point = as('point')
    const duck = as('duck')
    const shelter = as('shelter')
    // Running, he doesn't stop for idle actions.
    const run = still ? 0 : this.stride
    this.phase += dt * 11 * run
    const busy = Math.max(w, run, this.focus)

    // --- Idle actions, one every few seconds, plus click-to-jump.
    const since = t - this.idleFrom
    const slot = Math.floor(since / ACTION_GAP)
    const idle = this.idle
    let action = idle[((slot % idle.length) + idle.length) % idle.length]
    let ax = since >= 0 ? (since - slot * ACTION_GAP) / DURATION[action] : -1
    const hello = (t - this.helloAt) / DURATION.wave
    if (hello >= 0 && hello < 1) {
      action = 'wave'
      ax = hello
    }
    const e = still ? 0 : envelope(ax) * (1 - busy)
    const on = (name: Action) => (action === name ? e : 0)
    const jx = (t - this.jumpAt) / DURATION.jump
    const jumping = !still && jx >= 0 && jx < 1

    const wave = on('wave')
    const shrug = Math.max(on('shrug'), as('shrug'))
    const laugh = on('laugh')
    const lookAround = on('look')

    // Look-around overrides the cursor: glance left, then right. Pointing,
    // he looks where he's pointing; cheering, up at the sky.
    const glance = Math.sin(clamp(ax, 0, 1) * Math.PI * 2)
    const free = (1 - lookAround) * (1 - point) * (1 - cheer * 0.6)
    const lx = gaze.x * free + glance * lookAround + r.dir.x * 0.9 * point
    const ly = gaze.y * free - 0.2 * lookAround - r.dir.y * 0.7 * point - 0.5 * cheer - 0.3 * shelter

    // Jump: crouch, launch, land with a squash.
    let jumpY = 0
    let squash = 0
    if (jumping) {
      if (jx < 0.15) squash = Math.sin((jx / 0.15) * Math.PI) * 0.08
      else if (jx < 0.8) jumpY = 0.45 * Math.sin(((jx - 0.15) / 0.65) * Math.PI)
      else squash = Math.sin(((jx - 0.8) / 0.2) * Math.PI) * 0.1
    }
    const stretch = jumping && jx >= 0.15 && jx < 0.45 ? 0.05 : 0
    const airborne = jumping ? envelope(jx) : 0
    // Cheering, little hops; ducking, a crouch.
    const hop = still ? 0 : Math.abs(Math.sin(age * 9)) * 0.16 * cheer
    squash = Math.max(squash, duck * 0.16)

    // --- Body: breathing bob, gentle sway, scroll lean, jump, running bounce.
    const bob = still ? 0 : Math.sin(t * 1.7) * 0.012 + Math.sin(t * 14) * 0.008 * laugh
    const sway = still ? 0 : Math.sin(t * 0.55) * 1.2 * (1 - run)
    const bounce = Math.abs(Math.sin(this.phase)) * 0.09 * run
    const intro = still ? 1 : clamp(t / 0.9, 0, 1)
    const introY = -(1 - smooth(intro)) * 0.3 + Math.sin(intro * Math.PI) * 0.05
    this.body.position.y = bob + jumpY + introY + hop + bounce
    this.body.rotation.z = -rad(sway + lean)
    this.body.rotation.x = rad(8 * run + 10 * duck)
    this.body.scale.set(1 + squash * 0.8 - stretch * 0.6, 1 - squash + stretch, 1 + squash * 0.8 - stretch * 0.6)
    this.torso.scale.y = 1 + (still ? 0 : Math.sin(t * 1.7) * 0.006)

    // --- Legs swing as he runs.
    const swing = Math.sin(this.phase) * 0.75 * run
    this.hips[0].rotation.x = swing
    this.hips[1].rotation.x = -swing
    // Kicking: his right leg draws back, whips through and follows up high,
    // then settles; leaning back a little into it.
    const kk = (t - this.kickAt) / KICK
    if (kk >= 0 && kk < 1) {
      const leg = kk < 0.4 ? smooth(kk / 0.4) * 0.8 : kk < 0.55 ? 0.8 - smooth((kk - 0.4) / 0.15) * 2.2 : -1.4 * (1 - smooth((kk - 0.55) / 0.45))
      this.hips[0].rotation.x = leg
      this.body.rotation.x -= Math.max(0, -leg) * 0.12
    }
    // Keepy-uppies: the foot comes up in front and drops back.
    for (const foot of [0, 1] as const) {
      const tk = (t - this.taps[foot]) / TAP
      if (tk >= 0 && tk < 1) this.hips[foot].rotation.x = -Math.sin(tk * Math.PI) * 0.8
    }

    // --- Arms (angles as in the drawn version; screen-clockwise is -z here).
    const lift = (shrug * 10 + airborne * 4) * 0.0045
    const waveSwing = Math.sin(t * 10) * 22
    const pump = Math.sin(age * 12) * 14
    const [shL, shR] = this.shoulders
    const [elL, elR] = this.elbows
    shL.position.y = 2.36 + lift
    shR.position.y = 2.36 + lift
    // Pointing: the arm on that side, straight out along the direction.
    const aim = Math.atan2(r.dir.x, -r.dir.y)
    const pointL = r.dir.x < 0 ? point : 0
    const pointR = r.dir.x < 0 ? 0 : point
    const restL = -rad(8 + shrug * 16 + airborne * 60)
    const restR = rad(8 + wave * 142 + shrug * 16 + airborne * 60)
    const blend = (rest: number, poses: [number, number][]) => poses.reduce((v, [k, angle]) => v + (angle - v) * k, rest)
    shL.rotation.z = blend(restL, [
      [pointL, aim],
      [cheer, -rad(150 + pump)],
      [duck, -rad(160)],
    ])
    shR.rotation.z = blend(restR, [
      [pointR, aim],
      [cheer, rad(150 - pump)],
      [duck, rad(160)],
      [shelter, rad(20)],
    ])
    // Waving, the forearm comes forward a little, towards whoever he's waving
    // at; running, the arms swing against the legs.
    shR.rotation.x = -wave * 0.25 - duck * 0.35 + swing * 0.8
    shL.rotation.x = -duck * 0.35 - swing * 0.8
    elL.rotation.z = blend(-rad(shrug * 75 + airborne * 20 + laugh * 10), [
      [pointL, 0],
      [cheer, -rad(15)],
      [duck, -rad(100)],
    ])
    elR.rotation.z = blend(-rad(wave * (-35 + waveSwing) - shrug * 75 - airborne * 20 - laugh * 10), [
      [pointR, 0],
      [cheer, rad(15)],
      [duck, rad(100)],
      [shelter, rad(120)],
    ])
    // Shrugging, the forearms turn out, palms up.
    const bend = this.walking ? 0.25 : 0.9
    elL.rotation.x = -shrug * 0.6 - run * bend
    elR.rotation.x = -shrug * 0.6 - run * bend
    // The umbrella stays straight up, whatever his arm's doing, and pops open.
    this.umbrella.visible = shelter > 0.02
    this.umbrella.scale.set(shelter, 1, shelter)
    this.umbrella.quaternion.copy(shR.quaternion).multiply(elR.quaternion).invert()

    // --- Head, hair, face.
    const tilt = lx * 4 + shrug * 7 - laugh * 4 + Math.sin(t * 0.8) * (still ? 0 : 1)
    this.head.rotation.set(rad(ly * 14 - laugh * 8), rad(lx * 28), -rad(tilt))
    const hairLag = still ? 0 : Math.sin(t * 1.7 - 0.9) * 0.008 - (jumping ? Math.cos(((jx - 0.15) / 0.65) * Math.PI) * 0.03 * airborne : 0)
    this.hair.position.y = hairLag

    this.brows.position.y = (3 * gaze.near + 5 * wave + 8 * shrug + 4 * lookAround + 9 * (jumping && jx < 0.5 ? airborne : 0) + 8 * Math.max(cheer, point, duck)) * 0.006

    const shut = Math.max(blinkAt(t), laugh * 0.6, cheer * 0.5, duck * 0.9)
    for (const eye of this.eyes) eye.scale.y = 1 - shut * 0.88
    for (const pupil of this.pupils) pupil.position.set(lx * 0.025, -ly * 0.025, 0)

    const mouth = jumping ? (jx < 0.4 ? 'oh' : 'laugh') : cheer > 0.1 || laugh > 0.1 || (run > 0.1 && !this.walking) ? 'laugh' : point > 0.1 || duck > 0.1 ? 'oh' : 'grin'
    for (const [name, m] of Object.entries(this.mouths)) m.visible = name === mouth
  }

  // Where to aim the gaze from: the middle of his face.
  faceAt(target: THREE.Vector3) {
    return this.head.localToWorld(target.set(0, 0.5, 0.4))
  }

  // The top of his hair.
  topAt(target: THREE.Vector3) {
    return this.head.localToWorld(target.set(0, 1.25, 0))
  }
}
