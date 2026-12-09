// The football page's scene: Shreyas in his club kit doing keepy-uppies in
// front of the goal at his home ground, in the island's cel-shaded,
// ink-outlined style, like the program pages' scenes (scene3d/program.ts):
//
// - the goal behind him, the keeper in it, set on his line;
// - a rail round the pitch with hoardings on it, each one an honour of his
//   (Best and Fairest, the Golden Boot, KMCC), as a real ground has ads;
// - a covered stand behind the goal with a crowd in it, the scoreboard on
//   its roof keeping his score, and bunting along its front;
// - the clubrooms off to the right, with flags on the roof;
// - two teammates standing about, floodlight towers, gum trees.
//
// Click anywhere and he shoots that way: into the net (or the keeper's
// gloves, more often the nearer it is to him), off the frame, or over or
// wide and on into whatever's there: the crowd (bonking whoever it hits),
// the hoardings, the trees, the clubrooms, or out of the ground. Click him or the ball (or call shoot()) and he picks
// his own spot: mostly
// he scores, the keeper diving the wrong way, the crowd jumping up and the
// scoreboard ticking over; but sometimes the keeper saves it, or it comes
// back off a post or the bar, or flies over or wide into the hoardings, and
// the crowd groans. Then a new ball drops in and he starts again.
//
// Day is golden hour; at night (setNight) the floodlights come on, beams
// and all, the clubrooms' windows light up and the stars come out. It fades
// from one to the other in place, so nothing jumps.
//
// On wide screens he stands on the left with the page's text on the right
// (the ground carries on behind it, through the frosted panel); on narrow
// ones he's at the top and the text scrolls up over the scene.
import * as THREE from 'three'
import { Character, KICK_CONTACT, TAP, type Look as Style } from './character'
import { cloud, football } from './models'
import { inked, outlineUniforms, plain, seeded, toon } from './toon'

type Look = { top: string; low: string; hemi: string; ground: string; sun: string; light: number; ambient: number; disc: string; lines: string }
const DAY: Look = { top: '#f0a865', low: '#fbe2b4', hemi: '#fff2dc', ground: '#6f8f4a', sun: '#ffe2b0', light: 1.5, ambient: 1.3, disc: '#ffe08a', lines: '#f6f2ea' }
const NIGHT: Look = { top: '#141b40', low: '#3d4a86', hemi: '#8a96d0', ground: '#2a3a3a', sun: '#eef0ff', light: 1.25, ambient: 0.8, disc: '#eef0ff', lines: '#e4e8f4' }
// How long the ground takes to go from day to night, or back, in seconds
// (as long as the program pages' fade).
const FADE = 3.5

const BALL = 0.22
// The goal, behind him and a little to the left, facing him.
const GOAL = new THREE.Vector3(-2.6, 0, -9)
const GOAL_W = 6.4
const GOAL_H = 2.9
const GOAL_D = 1.8
// One keepy-uppy, foot to foot, in seconds.
const JUGGLE = 0.78
// The rail round the pitch, behind the goal.
const RAIL_Z = -16
// The stand behind the goal: its front edge, and how far it runs across.
const STAND = { front: -29, x0: -21, x1: 5, rows: 5, step: 0.62, depth: 1.35 }

const FONT = `'Pencil Child', 'Comic Sans MS', cursive`

export type PitchStats = { juggles: number; goals: number; against: number }
export type Pitch = { shoot(aim?: THREE.Vector3, into?: THREE.Vector3): void; setNight(night: boolean): void; dispose(): void }

type Animate = (t: number, dt: number) => void

export function createPitch(
  canvas: HTMLCanvasElement,
  { still, night, onStats, onReady }: { still: boolean; night: boolean; onStats?: (s: PitchStats) => void; onReady?: () => void },
): Pitch {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  const scene = new THREE.Scene()
  scene.fog = new THREE.Fog(DAY.low, 45, 130)
  const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 1200)
  const rand = seeded(7)
  const animations: Animate[] = []
  // What a shot over or wide can fly into, beyond the goal.
  const scenery: THREE.Object3D[] = []

  // --- sky
  const skyUniforms = { top: { value: new THREE.Color() }, low: { value: new THREE.Color() } }
  scene.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(500, 32, 16),
      new THREE.ShaderMaterial({
        uniforms: skyUniforms,
        side: THREE.BackSide,
        depthWrite: false,
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 top;
          uniform vec3 low;
          varying vec3 vDir;
          void main() {
            float h = clamp(vDir.y * 3.2, 0.0, 1.0);
            gl_FragColor = vec4(mix(low, top, pow(h, 0.8)), 1.0);
            #include <colorspace_fragment>
          }`,
      }),
    ),
  )
  // A low sun behind, over the trees, that sinks as the moon rises.
  const discMat = new THREE.MeshBasicMaterial({ fog: false })
  const disc = new THREE.Mesh(new THREE.CircleGeometry(6, 32), discMat)
  scene.add(disc)
  // Stars, out at night.
  const starPts: number[] = []
  for (let i = 0; i < 260; i++) {
    const a = (rand() - 0.5) * Math.PI * 1.3
    const e = 0.06 + rand() * 0.5
    starPts.push(Math.sin(a) * Math.cos(e) * 400, Math.sin(e) * 400, -Math.cos(a) * Math.cos(e) * 400)
  }
  const starMat = new THREE.PointsMaterial({ color: '#fffbe8', size: 2, sizeAttenuation: false, transparent: true, fog: false, depthWrite: false })
  scene.add(new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(starPts, 3)), starMat))
  const clouds: THREE.Group[] = []
  for (const [x, y, z, s, seed] of [
    [-30, 17, -100, 2.4, 1],
    [14, 21, -110, 3, 2],
    [46, 14, -115, 2.6, 3],
  ]) {
    const c = cloud(seed)
    c.position.set(x, y, z)
    c.scale.setScalar(s)
    c.userData.x = x
    scene.add(c)
    clouds.push(c)
  }
  animations.push((t) => clouds.forEach((c) => (c.position.x = c.userData.x + t * 0.25)))

  // --- light: by day warm and low from behind-left, so shadows fall towards
  // us; by night the floodlights, high and in front
  const hemi = new THREE.HemisphereLight()
  scene.add(hemi)
  const sun = new THREE.DirectionalLight()
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, far: 70 })
  scene.add(sun)
  const sunDay = new THREE.Vector3(-8, 9, -10)
  const sunNight = new THREE.Vector3(2, 16, 6)
  // By night, a soft light from our side too (the floodlights behind the
  // camera): the floodlights above leave faces in shade, so his face would
  // go as dark as his brows and hair. No shadows from it.
  const fill = new THREE.DirectionalLight('#fff3dc', 0)
  fill.position.set(1, 5, 20)
  scene.add(fill)

  // --- the pitch: mown stripes, white lines
  const stripes = document.createElement('canvas')
  stripes.width = 2
  stripes.height = 16
  const sctx = stripes.getContext('2d')!
  for (let i = 0; i < 16; i++) {
    sctx.fillStyle = (i >> 1) % 2 ? '#6fae4f' : '#7cbd59'
    sctx.fillRect(0, i, 2, 1)
  }
  const grassMap = new THREE.CanvasTexture(stripes)
  grassMap.magFilter = THREE.NearestFilter
  grassMap.wrapS = grassMap.wrapT = THREE.RepeatWrapping
  grassMap.repeat.set(1, 10)
  grassMap.colorSpace = THREE.SRGBColorSpace
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(160, 160).rotateX(-Math.PI / 2), toon('#ffffff', { map: grassMap }))
  grass.receiveShadow = true
  scene.add(grass)
  // Behind the rail, the grass is left long: no stripes.
  const rough = plain(new THREE.PlaneGeometry(160, 60).rotateX(-Math.PI / 2), toon('#5f9a46'))
  rough.position.set(0, 0.005, RAIL_Z - 30)
  scene.add(rough)

  const lineMat = new THREE.MeshBasicMaterial()
  const line = (x: number, z: number, w: number, d: number) => {
    const m = plain(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), lineMat)
    m.position.set(x, 0.01, z)
    scene.add(m)
  }
  // The goal line, the six-yard and the eighteen-yard boxes, the penalty spot.
  line(GOAL.x, GOAL.z, 70, 0.12)
  for (const [w, d] of [
    [GOAL_W + 5, 2.8],
    [GOAL_W + 15, 8.5],
  ]) {
    line(GOAL.x - w / 2, GOAL.z + d / 2, 0.12, d)
    line(GOAL.x + w / 2, GOAL.z + d / 2, 0.12, d)
    line(GOAL.x, GOAL.z + d, w, 0.12)
  }
  const spot = plain(new THREE.CircleGeometry(0.14, 12).rotateX(-Math.PI / 2), lineMat)
  spot.position.set(GOAL.x, 0.01, GOAL.z + 6)
  scene.add(spot)
  // The D at the top of the box.
  const arc = plain(new THREE.RingGeometry(4, 4.12, 40, 1, Math.PI * 0.22, Math.PI * 0.56).rotateX(-Math.PI / 2), lineMat)
  arc.position.set(GOAL.x, 0.01, GOAL.z + 6)
  arc.rotation.y = Math.PI
  scene.add(arc)

  // --- the goal: white posts and a net that bulges when it's hit
  const goal = new THREE.Group()
  goal.position.copy(GOAL)
  scene.add(goal)
  const white = toon('#f6f2ea')
  const post = (a: THREE.Vector3, b: THREE.Vector3, r = 0.09) => {
    const len = a.distanceTo(b)
    const m = inked(new THREE.CylinderGeometry(r, r, len, 10), white, 2.5)
    m.position.copy(a).add(b).multiplyScalar(0.5)
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())
    goal.add(m)
  }
  const hw = GOAL_W / 2
  post(new THREE.Vector3(-hw, 0, 0), new THREE.Vector3(-hw, GOAL_H, 0))
  post(new THREE.Vector3(hw, 0, 0), new THREE.Vector3(hw, GOAL_H, 0))
  post(new THREE.Vector3(-hw - 0.09, GOAL_H, 0), new THREE.Vector3(hw + 0.09, GOAL_H, 0))
  for (const x of [-hw, hw]) post(new THREE.Vector3(x, GOAL_H, 0), new THREE.Vector3(x, 0, -GOAL_D), 0.035)
  post(new THREE.Vector3(-hw, 0.02, -GOAL_D), new THREE.Vector3(hw, 0.02, -GOAL_D), 0.035)
  // The net: grids over the back and the sides.
  const netMat = new THREE.LineBasicMaterial({ color: '#fbf7ee', transparent: true, opacity: 0.75 })
  const grid = (w: number, h: number, step: number) => {
    const pts: number[] = []
    for (let x = 0; x <= w + 1e-6; x += step) pts.push(x, 0, 0, x, h, 0)
    for (let y = 0; y <= h + 1e-6; y += step) pts.push(0, y, 0, w, y, 0)
    return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
  }
  // The back of the net slopes from the crossbar down to the ground behind;
  // it's in a group pivoting on the crossbar, so it can bulge back.
  const back = new THREE.Group()
  back.position.y = GOAL_H
  goal.add(back)
  const slope = new THREE.LineSegments(grid(GOAL_W, Math.hypot(GOAL_H, GOAL_D), 0.3), netMat)
  slope.position.x = -hw
  slope.rotation.x = Math.atan2(-GOAL_D, -GOAL_H)
  back.add(slope)
  for (const side of [-1, 1]) {
    const pts: number[] = []
    for (let z = 0; z <= GOAL_D + 1e-6; z += 0.3) {
      const top = GOAL_H * (1 - z / GOAL_D)
      pts.push(0, 0, -z, 0, top, -z)
    }
    for (let y = 0; y <= GOAL_H + 1e-6; y += 0.3) pts.push(0, y, 0, 0, y, -GOAL_D * (1 - y / GOAL_H))
    const sideNet = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)), netMat)
    sideNet.position.x = side * hw
    goal.add(sideNet)
  }

  // --- training gear: a line of cones, a ball bag, water bottles
  const cone = new THREE.ConeGeometry(0.22, 0.5, 10)
  for (const [x, z] of [
    [4.2, -1.5],
    [5, -3.2],
    [5.8, -4.9],
    [6.6, -6.6],
  ]) {
    const c = inked(cone, toon('#ff8a3d'), 2)
    c.position.set(x, 0.25, z)
    scene.add(c)
  }
  const bag = inked(new THREE.SphereGeometry(0.75, 14, 10).scale(1, 0.8, 1), toon('#2a4fa8'), 2.5)
  bag.position.set(-7.2, 0.55, -6)
  scene.add(bag)
  for (let i = 0; i < 3; i++) {
    const b = football(BALL)
    b.position.set(-7.2 + (i - 1) * 0.34, 1.12 + (i === 1 ? 0.1 : 0), -6 + (i === 1 ? -0.15 : 0.1))
    scene.add(b)
  }
  for (let i = 0; i < 4; i++) {
    const bottle = inked(new THREE.CylinderGeometry(0.09, 0.1, 0.42, 8), toon(i % 2 ? '#d8343a' : '#f6f2ea'), 1.5)
    bottle.position.set(-8.6 + i * 0.28, 0.21, -4.6)
    scene.add(bottle)
  }

  // --- the rail round the pitch, and the hoardings on it
  const railMat = toon('#f6f2ea')
  for (let x = -60; x <= 60; x += 3) {
    const p = inked(new THREE.CylinderGeometry(0.06, 0.06, 1.15, 6), railMat, 1.5)
    p.position.set(x, 0.58, RAIL_Z)
    scene.add(p)
  }
  const rail = inked(new THREE.CylinderGeometry(0.05, 0.05, 120, 6).rotateZ(Math.PI / 2), railMat, 1.5)
  rail.position.set(0, 1.12, RAIL_Z)
  scene.add(rail)
  scenery.push(grass, rough, rail)
  const HONOURS: [string, string, string][] = [
    ['best & fairest', '2026', '#d8343a'],
    ['golden boot', '2026', '#f2c230'],
    ['KMCC winners', '2024 · 2026', '#2a4fa8'],
    ['14+ years', 'on the pitch', '#3c8d5a'],
    ['youth coach', 'grassroots', '#d8343a'],
    ['first trophy', '2023', '#f2c230'],
    ['best player', 'KMCC 2026', '#2a4fa8'],
    ['brisbane', 'tournament 2026', '#3c8d5a'],
  ]
  const BOARD = { w: 6.4, h: 1.05 }
  const boards: { ctx: CanvasRenderingContext2D; tex: THREE.CanvasTexture; words: [string, string, string] }[] = []
  const drawBoard = (b: (typeof boards)[number]) => {
    const [big, small, colour] = b.words
    const c = b.ctx
    const { width: W, height: H } = c.canvas
    c.fillStyle = colour
    c.fillRect(0, 0, W, H)
    c.fillStyle = colour === '#f2c230' ? '#120d0a' : '#fffdf6'
    c.textBaseline = 'middle'
    c.font = `92px ${FONT}`
    c.fillText(big, 36, H / 2 + 4)
    const bw = c.measureText(big).width
    c.font = `54px ${FONT}`
    c.globalAlpha = 0.8
    c.fillText(small, Math.min(W - 24 - c.measureText(small).width, 36 + bw + 40), H / 2 + 10)
    c.globalAlpha = 1
    b.tex.needsUpdate = true
  }
  const boardGeometry = new THREE.BoxGeometry(BOARD.w, BOARD.h, 0.08)
  HONOURS.forEach((words, i) => {
    const c = document.createElement('canvas')
    c.width = 1024
    c.height = 168
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 4
    const b = { ctx: c.getContext('2d')!, tex, words }
    boards.push(b)
    drawBoard(b)
    const face = toon('#ffffff', { map: tex })
    const edge = toon('#2a2320')
    const m = inked(boardGeometry, [edge, edge, edge, edge, face, edge] as unknown as THREE.Material, 2)
    // Two runs of boards, either side of the goal's line of sight, so the
    // goal isn't lost against them.
    const x = (i - HONOURS.length / 2 + 0.5) * (BOARD.w + 0.4) + GOAL.x
    m.position.set(x, BOARD.h / 2 + 0.02, RAIL_Z - 0.4)
    m.rotation.x = -0.08
    scene.add(m)
    scenery.push(m)
  })

  // --- the stand behind the goal: stepped terraces of seats under a roof on
  // posts, a crowd in it, bunting along the front, the scoreboard on top
  const stand = new THREE.Group()
  scene.add(stand)
  scenery.push(stand)
  const standW = STAND.x1 - STAND.x0
  const standMid = (STAND.x0 + STAND.x1) / 2
  const concrete = toon('#c9c2b4')
  for (let r = 0; r < STAND.rows; r++) {
    const step = inked(new THREE.BoxGeometry(standW, STAND.step * (r + 1), STAND.depth), concrete, 2)
    step.position.set(standMid, (STAND.step * (r + 1)) / 2, STAND.front - STAND.depth * (r + 0.5))
    stand.add(step)
    // A bench of seats along each step, in the club's colours.
    const seats = inked(new THREE.BoxGeometry(standW - 0.4, 0.22, 0.55), toon(r % 2 ? '#2a4fa8' : '#d8343a'), 1.5)
    seats.position.set(standMid, STAND.step * (r + 1) + 0.11, STAND.front - STAND.depth * (r + 0.5) - 0.2)
    stand.add(seats)
  }
  const standBack = STAND.front - STAND.depth * STAND.rows
  const ROOF_Y = STAND.step * STAND.rows + 3.4
  const backWall = inked(new THREE.BoxGeometry(standW, ROOF_Y, 0.3), toon('#a8a091'), 2)
  backWall.position.set(standMid, ROOF_Y / 2, standBack - 0.15)
  stand.add(backWall)
  for (const x of [STAND.x0, STAND.x0 + standW / 3, STAND.x1 - standW / 3, STAND.x1]) {
    const p = inked(new THREE.CylinderGeometry(0.12, 0.12, ROOF_Y, 8), toon('#3a3f4a'), 2)
    p.position.set(x, ROOF_Y / 2, STAND.front - 0.2)
    stand.add(p)
  }
  // The roof slopes up to the front, as stands' do.
  const roof = inked(new THREE.BoxGeometry(standW + 1, 0.22, STAND.depth * STAND.rows + 1.4), toon('#d8343a'), 2.5)
  roof.position.set(standMid, ROOF_Y + 0.25, (STAND.front + standBack) / 2 - 0.1)
  roof.rotation.x = -0.09
  stand.add(roof)
  const fascia = inked(new THREE.BoxGeometry(standW + 1, 0.5, 0.12), toon('#f6f2ea'), 2)
  fascia.position.set(standMid, ROOF_Y + 0.55, STAND.front + 0.58)
  stand.add(fascia)
  // Bunting, in sags between the posts, the flags fluttering.
  const flagGeometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-0.2, 0, 0, 0.2, 0, 0, 0, -0.42, 0], 3))
  flagGeometry.computeVertexNormals()
  const bunting: THREE.Mesh[] = []
  const BUNTING = ['#d8343a', '#f6f2ea', '#2a4fa8', '#f2c230']
  for (let i = 0, x = STAND.x0 + 0.3; x < STAND.x1 - 0.2; x += 0.62, i++) {
    const u = (x - STAND.x0) / (standW / 3)
    const sag = Math.sin((u % 1) * Math.PI) * 0.55
    const f = plain(flagGeometry, toon(BUNTING[i % 4], { side: THREE.DoubleSide }))
    f.position.set(x, ROOF_Y - 0.05 - sag, STAND.front + 0.1)
    f.userData.phase = i * 0.7
    stand.add(f)
    bunting.push(f)
  }
  animations.push((t) => bunting.forEach((f) => (f.rotation.x = Math.sin(t * 3 + f.userData.phase) * 0.35)))

  // The crowd: simple folk on the benches, who jump up when he scores.
  const SKINS = ['#f1c9a5', '#e8b98f', '#d9a477', '#b97848', '#8d5a35', '#6b4026']
  const HAIRS = ['#1b120d', '#151515', '#3b2414', '#6b4423', '#a8743f', '#d8d2c8']
  const SHIRTS = ['#d8343a', '#2a4fa8', '#f6f2ea', '#f2c230', '#20242c', '#3c8d5a', '#d8343a', '#2a4fa8']
  const bodyGeometry = new THREE.CapsuleGeometry(0.34, 0.5, 3, 10)
  const headGeometry = new THREE.SphereGeometry(0.3, 14, 10)
  const hairGeometry = new THREE.SphereGeometry(0.32, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55)
  const armGeometry = new THREE.CapsuleGeometry(0.09, 0.5, 3, 6).translate(0, -0.3, 0)
  const scarfGeometry = new THREE.TorusGeometry(0.22, 0.08, 6, 12).rotateX(Math.PI / 2)
  // `bonk`: when a ball last hit them.
  type Fan = { root: THREE.Group; arms: THREE.Group[]; base: number; phase: number; keen: number; bonk: number }
  const fans: Fan[] = []
  for (let r = 0; r < STAND.rows; r++) {
    for (let x = STAND.x0 + 0.8; x < STAND.x1 - 0.6; x += 1.05) {
      if (rand() < 0.42) continue
      const root = new THREE.Group()
      const body = inked(bodyGeometry, toon(SHIRTS[Math.floor(rand() * SHIRTS.length)]), 2)
      body.position.y = 0.55
      const head = inked(headGeometry, toon(SKINS[Math.floor(rand() * SKINS.length)]), 2)
      head.position.y = 1.32
      const hair = inked(hairGeometry, toon(HAIRS[Math.floor(rand() * HAIRS.length)]), 1.5)
      hair.position.y = 1.36
      hair.rotation.x = -0.25
      root.add(body, head, hair)
      // Some have a scarf on in the club's colours.
      if (rand() < 0.35) {
        const scarf = inked(scarfGeometry, toon(rand() < 0.5 ? '#d8343a' : '#2a4fa8'), 1.5)
        scarf.position.y = 1.02
        root.add(scarf)
      }
      const arms: THREE.Group[] = []
      for (const side of [-1, 1]) {
        const shoulder = new THREE.Group()
        shoulder.position.set(side * 0.38, 0.92, 0)
        const arm = inked(armGeometry, body.material as THREE.Material, 1.5)
        shoulder.add(arm)
        shoulder.rotation.z = side * 0.15
        root.add(shoulder)
        arms.push(shoulder)
      }
      const base = STAND.step * (r + 1) + 0.05
      root.position.set(x + (rand() - 0.5) * 0.3, base, STAND.front - STAND.depth * (r + 0.5) + 0.05)
      root.rotation.y = (rand() - 0.5) * 0.4
      stand.add(root)
      fans.push({ root, arms, base, phase: rand() * 10, keen: 0.6 + rand() * 0.4, bonk: -10 })
    }
  }
  // After a goal they're up on their feet, jumping, arms waving; after a
  // near miss they half rise, hands up to their heads, and lean back.
  let crowd = { at: -10, kind: 'cheer' as 'cheer' | 'groan' }
  animations.push((t) => {
    const c = t - crowd.at
    const up = c >= 0 && c < 3 ? Math.min(1, c / 0.25, (3 - c) / 0.5) : 0
    const cheer = crowd.kind === 'cheer'
    for (const f of fans) {
      const hop = cheer ? up * f.keen * Math.abs(Math.sin((t + f.phase) * 7)) * 0.35 : 0
      f.root.position.y = f.base + up * (cheer ? 0.25 : 0.12) + hop
      // Now and then one of them shifts in their seat.
      f.root.rotation.z = Math.sin(t * 0.7 + f.phase) * 0.04
      f.root.rotation.x = cheer ? 0 : -up * f.keen * 0.18
      // Hit by the ball: knocked back, wobbling.
      const b = t - f.bonk
      if (b >= 0 && b < 1.2) {
        const k = 1 - b / 1.2
        f.root.rotation.x -= Math.sin(b * 11) * 0.4 * k + 0.25 * k
        f.root.rotation.z += Math.sin(b * 7) * 0.2 * k
      }
      const raise = cheer ? 2.6 + Math.sin(t * 9 + f.phase) * 0.25 : 2.35
      f.arms.forEach((a, i) => (a.rotation.z = (i ? 1 : -1) * (0.15 + up * f.keen * raise)))
    }
  })

  // The scoreboard, up on the stand's roof: his goals for HOME, every miss
  // or save a point to AWAY, and the keepy-uppies he's on.
  const sb = document.createElement('canvas')
  sb.width = 768
  sb.height = 320
  const sbx = sb.getContext('2d')!
  const sbTex = new THREE.CanvasTexture(sb)
  sbTex.colorSpace = THREE.SRGBColorSpace
  sbTex.anisotropy = 4
  let shown: PitchStats = { juggles: 0, goals: 0, against: 0 }
  const drawScore = () => {
    const W = sb.width
    const H = sb.height
    sbx.fillStyle = '#16181f'
    sbx.fillRect(0, 0, W, H)
    sbx.strokeStyle = '#f2c230'
    sbx.lineWidth = 8
    sbx.strokeRect(10, 10, W - 20, H - 20)
    sbx.textAlign = 'center'
    sbx.textBaseline = 'middle'
    sbx.fillStyle = '#fffdf6'
    sbx.font = `52px ${FONT}`
    sbx.fillText('home', W * 0.25, 62)
    sbx.fillText('away', W * 0.75, 62)
    sbx.fillStyle = '#f2c230'
    sbx.font = `150px ${FONT}`
    sbx.fillText(String(shown.goals), W * 0.25, 158)
    sbx.fillText(String(shown.against), W * 0.75, 158)
    sbx.fillStyle = '#fffdf6'
    sbx.fillText('–', W / 2, 150)
    sbx.font = `42px ${FONT}`
    sbx.fillStyle = '#ff8a6a'
    sbx.fillText(`keepy-uppies ${shown.juggles}`, W / 2, 262)
    sbTex.needsUpdate = true
  }
  drawScore()
  const board = new THREE.Group()
  const SB = { w: 5.6, h: 2.33 }
  const frame = inked(new THREE.BoxGeometry(SB.w + 0.3, SB.h + 0.3, 0.3), toon('#2a2d36'), 2.5)
  const face = new THREE.Mesh(new THREE.PlaneGeometry(SB.w, SB.h), new THREE.MeshBasicMaterial({ map: sbTex }))
  face.position.z = 0.16
  board.add(frame, face)
  for (const side of [-1, 1]) {
    const leg = inked(new THREE.BoxGeometry(0.16, 1.4, 0.16), toon('#3a3f4a'), 1.5)
    leg.position.set(side * SB.w * 0.32, -SB.h / 2 - 0.55, 0)
    board.add(leg)
  }
  board.position.set(GOAL.x - 2, ROOF_Y + 0.6 + 1.4 + SB.h / 2, (STAND.front + standBack) / 2)
  board.rotation.y = 0.06
  scene.add(board)
  scenery.push(board)

  // --- the clubrooms, off to the right: brick, two storeys, a balcony
  // along the top one, flags on the roof
  const club = new THREE.Group()
  club.position.set(23, 0, -36)
  club.rotation.y = -0.35
  scene.add(club)
  scenery.push(club)
  const CW = 16
  const CH = 7.4
  const brick = inked(new THREE.BoxGeometry(CW, CH, 7), toon('#b5553c'), 2.5)
  brick.position.y = CH / 2
  club.add(brick)
  const band = inked(new THREE.BoxGeometry(CW + 0.1, 0.4, 7.1), toon('#efe4cf'), 1.5)
  band.position.y = 3.6
  club.add(band)
  const clubRoof = inked(new THREE.BoxGeometry(CW + 1, 0.4, 8), toon('#3a3f4a'), 2.5)
  clubRoof.position.y = CH + 0.2
  club.add(clubRoof)
  // Windows: dark glass by day, warm and lit at night.
  const glass = new THREE.MeshBasicMaterial()
  const windowGeometry = new THREE.PlaneGeometry(1.6, 1.5)
  for (const y of [1.9, 5.4]) {
    for (let i = 0; i < 6; i++) {
      const x = -CW / 2 + 1.6 + i * 2.55
      if (y < 3 && i === 2) continue
      const w = plain(windowGeometry, glass)
      w.position.set(x, y, 3.52)
      club.add(w)
      const sill = inked(new THREE.BoxGeometry(1.8, 0.12, 0.2), toon('#efe4cf'), 1.2)
      sill.position.set(x, y - 0.8, 3.56)
      club.add(sill)
    }
  }
  const door = inked(new THREE.BoxGeometry(1.4, 2.5, 0.1), toon('#2a4fa8'), 2)
  door.position.set(-CW / 2 + 1.6 + 2 * 2.55, 1.25, 3.52)
  club.add(door)
  // The balcony: a slab and a rail along the top floor.
  const deck = inked(new THREE.BoxGeometry(CW, 0.22, 1.5), concrete, 2)
  deck.position.set(0, 4, 4.2)
  club.add(deck)
  const balRail = inked(new THREE.BoxGeometry(CW, 0.1, 0.1), railMat, 1.5)
  balRail.position.set(0, 5, 4.92)
  club.add(balRail)
  for (let x = -CW / 2 + 0.2; x <= CW / 2; x += 0.8) {
    const b = inked(new THREE.BoxGeometry(0.06, 1, 0.06), railMat, 1)
    b.position.set(x, 4.55, 4.92)
    club.add(b)
  }
  // The sign over the door.
  const sign = document.createElement('canvas')
  sign.width = 1024
  sign.height = 160
  const signTex = new THREE.CanvasTexture(sign)
  signTex.colorSpace = THREE.SRGBColorSpace
  const drawSign = () => {
    const c = sign.getContext('2d')!
    c.fillStyle = '#f6f2ea'
    c.fillRect(0, 0, 1024, 160)
    c.fillStyle = '#d8343a'
    c.fillRect(0, 0, 1024, 14)
    c.fillRect(0, 146, 1024, 14)
    c.fillStyle = '#120d0a'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = `96px ${FONT}`
    c.fillText('clubrooms', 512, 86)
    signTex.needsUpdate = true
  }
  drawSign()
  const signBoard = inked(new THREE.BoxGeometry(7, 1.1, 0.12), [concrete, concrete, concrete, concrete, toon('#ffffff', { map: signTex }), concrete] as unknown as THREE.Material, 2)
  signBoard.position.set(0, CH - 0.9, 3.6)
  club.add(signBoard)
  // Flags on the roof, waving.
  const flags: THREE.Mesh[] = []
  for (const [x, colour] of [
    [-CW / 2 + 1, '#d8343a'],
    [CW / 2 - 1, '#2a4fa8'],
  ] as [number, string][]) {
    const pole = inked(new THREE.CylinderGeometry(0.06, 0.06, 3.2, 6), railMat, 1.5)
    pole.position.set(x, CH + 1.8, 2)
    club.add(pole)
    const cloth = inked(new THREE.PlaneGeometry(1.6, 1, 6, 1).translate(0.8, 0, 0), toon(colour, { side: THREE.DoubleSide }), 1.5)
    cloth.position.set(x, CH + 2.85, 2)
    club.add(cloth)
    flags.push(cloth)
  }
  const flagBase = flags.map((f) => Float32Array.from(f.geometry.attributes.position.array))
  animations.push((t) =>
    flags.forEach((f, k) => {
      const pos = f.geometry.attributes.position
      const base = flagBase[k]
      for (let i = 0; i < pos.count; i++) {
        const x = base[i * 3]
        pos.setZ(i, Math.sin(t * 4 + x * 2.2 + k) * 0.18 * (x / 1.6))
      }
      pos.needsUpdate = true
    }),
  )

  // --- floodlights: four towers round the ground; by night their lamps
  // blaze and beams of light fall on the pitch
  const lampMat = new THREE.MeshBasicMaterial({ fog: false })
  const beamMat = new THREE.MeshBasicMaterial({ color: '#fff6d8', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false })
  const beams: THREE.Mesh[] = []
  for (const [x, z] of [
    [-13, -44],
    [20, -46],
    [-40, 10],
    [44, 10],
  ]) {
    const tower = new THREE.Group()
    const H = 13
    const mast = inked(new THREE.CylinderGeometry(0.2, 0.32, H, 8), toon('#4a4f5c'), 2)
    mast.position.y = H / 2
    const head = inked(new THREE.BoxGeometry(3.4, 1.8, 0.4), toon('#3a3f4a'), 2)
    head.position.set(0, H + 0.4, 0.2)
    head.rotation.x = 0.35
    tower.add(mast, head)
    for (let i = 0; i < 8; i++) {
      const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.3, 12), lampMat)
      lamp.position.set(-1.2 + (i % 4) * 0.8, -0.4 + Math.floor(i / 4) * 0.8, 0.21)
      head.add(lamp)
    }
    tower.position.set(x, 0, z)
    // Turned to face the middle of the pitch, in front of the goal.
    tower.lookAt(0, 0, 2)
    scene.add(tower)
    scenery.push(tower)
    // The beam: a long open cone from the lamps down to the pitch.
    const from = new THREE.Vector3(x, H + 0.4, z)
    const to = new THREE.Vector3(x * 0.25, 0, z * 0.25 + 2)
    const len = from.distanceTo(to)
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 9, len, 24, 1, true), beamMat)
    beam.position.copy(from).add(to).multiplyScalar(0.5)
    beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), from.clone().sub(to).normalize())
    beam.renderOrder = 2
    scene.add(beam)
    beams.push(beam)
  }

  // --- gum trees along the back, pale trunks and dull green crowns
  const leaf = new THREE.IcosahedronGeometry(1, 0)
  const trunkGeometry = new THREE.CylinderGeometry(0.18, 0.32, 1, 6).translate(0, 0.5, 0)
  for (let i = 0; i < 26; i++) {
    const x = -70 + i * 5.6 + (rand() - 0.5) * 3
    const z = -46 - rand() * 8
    const s = 1.4 + rand() * 1.4
    const tree = new THREE.Group()
    const trunk = inked(trunkGeometry, toon(rand() < 0.5 ? '#d9cfc0' : '#c4b7a3'), 2)
    trunk.scale.set(s, s * 4, s)
    tree.add(trunk)
    const greens = ['#4f7a45', '#5f8a4e', '#6b8f5a', '#3f6e3c']
    for (let k = 0; k < 3; k++) {
      const crown = inked(leaf, toon(greens[Math.floor(rand() * greens.length)]), 2)
      crown.position.set((rand() - 0.5) * s * 1.6, s * (3.6 + k * 0.9 + rand() * 0.6), (rand() - 0.5) * s)
      crown.scale.set(s * (1.2 + rand() * 0.5), s * (0.9 + rand() * 0.4), s * (1.1 + rand() * 0.4))
      crown.rotation.y = rand() * 3
      tree.add(crown)
    }
    tree.position.set(x, 0, z)
    scene.add(tree)
    scenery.push(tree)
  }

  // --- him, and the ball
  const me = new Character({ kit: true, back: { name: 'Venadan', number: 10 } })
  scene.add(me.root)
  me.focus = 1
  const ball = football(BALL)
  scene.add(ball)

  // --- the keeper, in green, set on his line, watching the ball
  const keeper = new Character({
    look: { skin: '#e8b98f', hair: '#3b2414', hairLight: '#5a3a22', cut: 'short', shirt: 'tee', top: '#3fae4a', topDark: '#2c8a37', bottom: '#1d1d22', shoe: '#1d1d22', trim: '#f2c230' } satisfies Style,
  })
  keeper.focus = 1
  const KEEPER_SCALE = 0.82
  keeper.root.scale.setScalar(KEEPER_SCALE)
  const KEEPER_Z = GOAL.z + 0.7
  keeper.root.position.set(GOAL.x, 0, KEEPER_Z)
  scene.add(keeper.root)
  // Which way he dives, how far, and when, for the shot that's on. With no
  // direction he jumps straight up.
  let dive: { dir: number; reach: number; at: number; up: number; lift?: number } = { dir: 0, reach: 2, at: -10, up: -10 }
  // Where he stands, near enough still in the middle of his line, just
  // edging a touch side to side.
  const keeperX = (at: number) => GOAL.x - 0.2 + Math.sin(at * 0.5) * 0.12

  // --- teammates, off to the right, standing together for a chat
  const mates = [
    new Character({ kit: true, look: { skin: '#b97848', hair: '#151515', hairLight: '#2b2b2b', cut: 'buzz' } }),
    new Character({ kit: true, look: { skin: '#f1c9a5', hair: '#6b4423', hairLight: '#8a5a32', cut: 'short' } }),
  ]
  const spots = [new THREE.Vector3(8.5, 0, -7), new THREE.Vector3(11, 0, -5)]
  mates.forEach((m, i) => {
    m.focus = 1
    m.root.position.copy(spots[i])
    const other = spots[1 - i]
    m.root.rotation.y = Math.atan2(other.x - spots[i].x, other.z - spots[i].z)
    scene.add(m.root)
    // Posed once, and left be.
    m.update(0, { x: 0, y: 0.1, near: 0 }, 0, true)
  })

  // --- framing: him on the left (or at the top), the text beside (or below)
  let size = { w: 0, h: 0 }
  let wide = true
  // How far back the camera sits (wide windows): further on tall ones, so
  // the far post still fits.
  let camBack = 17
  function resize() {
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    if (!w || !h || (w === size.w && h === size.h)) return
    size = { w, h }
    renderer.setSize(w, h, false)
    outlineUniforms.resolution.value.set(w, h)
    wide = w >= 768
    // He's drawn as if in the middle of a bigger frame, of which we see the
    // part that puts him `fx` across and `fy` down the window.
    // Wide, he's pushed right enough that the whole goal fits to his left,
    // its far post clear of the window's edge (the goal's left post is
    // about 0.37 of the window's height to his left, from 17 back, and
    // nearer to him the further back the camera is).
    const fy = wide ? 0.56 : 0.3
    const margin = 0.05 * w
    const fx = wide ? THREE.MathUtils.clamp((0.37 * h + margin) / w, 0.21, 0.32) : 0.5
    const POST = Math.abs(GOAL.x - GOAL_W / 2)
    const perUnit = (h * (1 - fy)) / Math.tan(THREE.MathUtils.degToRad(15))
    camBack = wide ? THREE.MathUtils.clamp((POST * perUnit) / (fx * w - margin) + GOAL.z, 17, 24) : 29
    const fullW = 2 * w * (1 - fx)
    const fullH = 2 * h * (1 - fy)
    camera.aspect = fullW / fullH
    camera.setViewOffset(fullW, fullH, fullW - w, fullH - h, w, h)
    camera.updateProjectionMatrix()
  }
  resize()
  // The cursor, as -0.5..0.5 across and down the window, and the camera's
  // eased follow of it, as on the program pages: a little, so he stays put
  // enough to click.
  const pointer = new THREE.Vector2(0, 0)
  const eased = new THREE.Vector2(0, 0)
  const onPointer = (e: PointerEvent) => pointer.set(e.clientX / window.innerWidth - 0.5, e.clientY / window.innerHeight - 0.5)
  window.addEventListener('pointermove', onPointer)
  const lookAt = new THREE.Vector3(0, 1.6, 0)
  const placeCamera = (t: number) => {
    camera.position.set(0, wide ? 3.4 : 4.6, camBack)
    camera.position.x += Math.sin(t * 0.12) * 0.35 + eased.x * 1.2
    camera.position.y += Math.sin(t * 0.09) * 0.1 - eased.y * 0.4
    camera.lookAt(lookAt)
  }

  // --- day and night
  let n = night ? 1 : 0
  let nTo = n
  const mix = (a: string, b: string, k: number) => new THREE.Color(a).lerp(new THREE.Color(b), k)
  const shade = (k: number) => {
    const s = k * k * (3 - 2 * k)
    skyUniforms.top.value.copy(mix(DAY.top, NIGHT.top, s))
    skyUniforms.low.value.copy(mix(DAY.low, NIGHT.low, s))
    ;(scene.fog as THREE.Fog).color.copy(skyUniforms.low.value)
    hemi.color.copy(mix(DAY.hemi, NIGHT.hemi, s))
    hemi.groundColor.copy(mix(DAY.ground, NIGHT.ground, s))
    hemi.intensity = THREE.MathUtils.lerp(DAY.ambient, NIGHT.ambient, s)
    sun.color.copy(mix(DAY.sun, NIGHT.sun, s))
    // The sun sets before the floodlights warm up: a dip in the middle.
    sun.intensity = THREE.MathUtils.lerp(DAY.light, NIGHT.light, s) * (1 - Math.sin(s * Math.PI) * 0.35)
    sun.position.lerpVectors(sunDay, sunNight, s)
    discMat.color.copy(mix(DAY.disc, NIGHT.disc, s))
    // The sun sinks behind the trees; the moon rises higher, off to the left.
    disc.position.set(-30 - s * 10, s < 0.5 ? 14 - s * 30 : -1 + (s - 0.5) * 2 * 42, -120)
    disc.scale.setScalar(s < 0.5 ? 1 : 0.8)
    starMat.opacity = Math.max(0, s * 1.4 - 0.4)
    lineMat.color.copy(mix(DAY.lines, NIGHT.lines, s))
    // The floodlights come on late in the dusk.
    const on = THREE.MathUtils.clamp((s - 0.4) / 0.6, 0, 1)
    lampMat.color.copy(mix('#c9ccd4', '#fff8d8', on))
    beamMat.opacity = on * 0.14
    fill.intensity = on * 0.9
    beams.forEach((b) => (b.visible = on > 0))
    glass.color.copy(mix('#3a4a5c', '#ffd98a', on))
  }
  shade(n)

  // --- what the ball is doing
  type Flight = { from: THREE.Vector3; to: THREE.Vector3; at: number; dur: number; arc: number }
  // How a shot turns out: in, saved, off a post or the bar, over, or wide.
  type Outcome = 'goal' | 'save' | 'post' | 'bar' | 'over' | 'wide'
  // A shot's path after he strikes it: one flight after another, each with
  // what happens when the ball gets there.
  type Leg = { to: THREE.Vector3; dur: number; arc: number; hit?: () => void }
  type State =
    | { kind: 'juggle'; foot: 0 | 1; next: 0 | 1; tapped: boolean }
    | { kind: 'shot'; struck: boolean; kicked: boolean; outcome: Outcome; legs: Leg[]; aim?: THREE.Vector3; into?: THREE.Vector3 }
    | { kind: 'after'; at: number; outcome: Outcome }
    | { kind: 'drop' }
  let state: State = { kind: 'juggle', foot: 0, next: 1, tapped: false }
  let flight: Flight
  let t = 0
  const stats: PitchStats = { juggles: 0, goals: 0, against: 0 }
  const tell = () => {
    onStats?.({ ...stats })
    shown = { ...stats }
    drawScore()
  }
  // Where a foot meets the ball, in his frame: in front and up a little.
  const footAt = (foot: 0 | 1) => new THREE.Vector3(foot ? 0.21 : -0.21, 0.72, 0.88)
  const fly = (from: THREE.Vector3, to: THREE.Vector3, dur: number, arc: number) => (flight = { from, to, at: t, dur, arc })
  const heights = [1.2, 1.5, 1.1, 1.8, 1.3]
  const juggle = (foot: 0 | 1, next: 0 | 1) => {
    state = { kind: 'juggle', foot, next, tapped: false }
    fly(me.root.localToWorld(footAt(foot)), me.root.localToWorld(footAt(next)), JUGGLE, heights[stats.juggles % heights.length])
  }
  // He faces a little to the right of the camera while juggling.
  const REST_YAW = 0.25
  let yaw = REST_YAW
  let yawTo = REST_YAW
  me.root.rotation.y = yaw
  me.root.updateMatrixWorld()
  juggle(0, 1)

  // `aim`: where on the goal line (z = GOAL.z) he's aiming, if anywhere;
  // `into`: where it ends up if that's over or wide.
  function shoot(aim?: THREE.Vector3, into?: THREE.Vector3) {
    if (still || state.kind !== 'juggle') return
    // He turns to where he's aiming while the ball drops to his striking foot.
    const toGoal = (aim ?? GOAL).clone().setY(0).sub(me.root.position)
    yawTo = Math.atan2(toGoal.x, toGoal.z)
    const turned = new THREE.Object3D()
    turned.rotation.y = yawTo
    turned.updateMatrixWorld()
    const strike = turned.localToWorld(new THREE.Vector3(-0.21, BALL + 0.05, 0.75))
    state = { kind: 'shot', struck: false, kicked: false, outcome: aim ? aimedOutcome(aim) : pickOutcome(), legs: [], aim, into }
    fly(ball.position.clone(), strike, 0.55, 0.5)
  }

  // Mostly he scores; now and then not.
  const ODDS: [Outcome, number][] = [
    ['goal', 0.45],
    ['save', 0.18],
    ['post', 0.1],
    ['bar', 0.09],
    ['over', 0.09],
    ['wide', 0.09],
  ]
  function pickOutcome(): Outcome {
    let r = rand()
    for (const [o, p] of ODDS) if ((r -= p) < 0) return o
    return 'goal'
  }

  // Aimed: what's on target goes in or is saved (the nearer the keeper, and
  // the lower, the likelier he gets it); the frame, if it's right on it;
  // otherwise over or wide.
  function aimedOutcome(aim: THREE.Vector3): Outcome {
    const hw = GOAL_W / 2
    const dx = Math.abs(aim.x - GOAL.x)
    if (aim.y > GOAL_H + 0.15) return 'over'
    if (dx > hw + 0.15) return 'wide'
    if (dx > hw - 0.4) return 'post'
    if (aim.y > GOAL_H - 0.35) return 'bar'
    // Straight at him (within his body, ~1.2m) he gets it most of the time;
    // that falls away fast as it heads towards the corners.
    const off = Math.abs(aim.x - keeperX(t + 0.6))
    if (off < 1.2) return rand() < (aim.y < 2 ? 0.85 : 0.7) ? 'save' : 'goal'
    const near = 1 - THREE.MathUtils.clamp((off - 1.2) / 1.6, 0, 1)
    const low = aim.y < 1.6 ? 1 : 0.55
    return rand() < 0.12 + 0.55 * near * low ? 'save' : 'goal'
  }

  // When the net bulges, and when the frame of the goal rattles.
  let netAt = -10
  let rattleAt = -10
  const scored = () => {
    stats.goals++
    stats.juggles = 0
    tell()
    netAt = t
    crowd = { at: t, kind: 'cheer' }
    me.react('cheer', 2.4)
  }
  const missed = (how: 'shrug' | 'duck') => {
    stats.against++
    stats.juggles = 0
    tell()
    crowd = { at: t, kind: 'groan' }
    me.react(how, 2)
  }
  const rattle = () => {
    rattleAt = t
    missed('duck')
  }

  // The flight from `from` that ends at `end` and passes `at` (a point on
  // the goal line) on the way: where it should end up across, and how high
  // it arcs, so it's at `at` as it crosses the line.
  function through(from: THREE.Vector3, at: THREE.Vector3, endY: number, endZ: number) {
    const ug = (at.z - from.z) / (endZ - from.z)
    const end = new THREE.Vector3(from.x + (at.x - from.x) / ug, endY, endZ)
    const arc = (at.y - from.y - (endY - from.y) * ug) / (4 * ug * (1 - ug))
    return { end, arc }
  }

  // The path of the shot once struck, and the keeper's dive for it.
  function plan(outcome: Outcome, from: THREE.Vector3, target?: THREE.Vector3, into?: THREE.Vector3): Leg[] {
    const hw = GOAL_W / 2
    const gx = GOAL.x
    const gz = GOAL.z
    const side = target ? (target.x < gx ? -1 : 1) : rand() < 0.5 ? -1 : 1
    switch (outcome) {
      case 'goal': {
        // Into a corner (or where he aimed), the keeper going the other way.
        const aim = target
          ? new THREE.Vector3(THREE.MathUtils.clamp(target.x, gx - hw + 0.45, gx + hw - 0.45), THREE.MathUtils.clamp(target.y, 0.3, GOAL_H - 0.45), gz - 0.35)
          : new THREE.Vector3(gx + side * (0.6 + rand() * (hw - 1.3)), 0.45 + rand() * (GOAL_H - 1.1), gz - 0.35)
        dive = { dir: -side, reach: 2, at: t + 0.12, up: t + 2.6 }
        return [
          { to: aim, dur: 0.6, arc: 0.6, hit: scored },
          // It drops to the bottom of the net.
          { to: new THREE.Vector3(aim.x, BALL, gz - GOAL_D + 0.35), dur: 0.5, arc: 0 },
        ]
      }
      case 'save': {
        if (target) {
          const kx = keeperX(t + 0.6)
          const dist = Math.abs(target.x - kx)
          const dir = target.x < kx ? -1 : 1
          if (dist < 1.2) {
            // Straight at him: he jumps, takes it on the body, and it
            // bounces back out onto the pitch.
            const at = new THREE.Vector3(kx, THREE.MathUtils.clamp(target.y, 0.6, 2), KEEPER_Z + 0.35)
            dive = { dir: 0, reach: 0, at: t + 0.2, up: t + 1 }
            const land = new THREE.Vector3(kx + (rand() - 0.5) * 3, BALL, gz + 5 + rand() * 2)
            return [
              { to: at, dur: 0.6, arc: 0.4, hit: () => missed('shrug') },
              { to: land, dur: 0.8, arc: 1.2 },
              { to: land.clone().add(new THREE.Vector3(0, 0, 1.2)), dur: 0.5, arc: 0.3 },
            ]
          }
          // Out at full stretch to where it's going, high or low, and he
          // palms it round the post.
          const reach = THREE.MathUtils.clamp(dist - 1.45, 0.3, 2.2)
          const lift = THREE.MathUtils.clamp(target.y - 0.8, 0, 1.2)
          const hands = new THREE.Vector3(kx + dir * (reach + 1.45), 0.55 + lift, KEEPER_Z + 0.2)
          dive = { dir, reach, at: t + 0.15, up: t + 2.4, lift }
          const out = new THREE.Vector3(gx + dir * (hw + 2.4), BALL, gz - 1.6)
          return [
            { to: hands, dur: 0.6, arc: 0.35, hit: () => missed('shrug') },
            { to: out, dur: 0.75, arc: 1.7 },
            { to: out.clone().add(new THREE.Vector3(dir * 1.6, 0, -1.4)), dur: 0.6, arc: 0.3 },
          ]
        }
        // He guesses right: the ball meets him at full stretch, and he
        // palms it round the post.
        const reach = 0.9
        const feet = keeperX(t + 0.6) + side * reach
        const hands = new THREE.Vector3(feet + side * 1.45, 0.55, KEEPER_Z + 0.2)
        dive = { dir: side, reach, at: t + 0.15, up: t + 2.4 }
        const out = new THREE.Vector3(gx + side * (hw + 2.4), BALL, gz - 1.6)
        return [
          { to: hands, dur: 0.6, arc: 0.35, hit: () => missed('shrug') },
          { to: out, dur: 0.75, arc: 1.7 },
          { to: out.clone().add(new THREE.Vector3(side * 1.6, 0, -1.4)), dur: 0.6, arc: 0.3 },
        ]
      }
      case 'post':
      case 'bar': {
        // Off the inside of a post, or the underside of the bar, and back
        // out onto the pitch, bouncing.
        const aim =
          outcome === 'post'
            ? new THREE.Vector3(gx + side * (hw - 0.25), target ? THREE.MathUtils.clamp(target.y, 0.4, GOAL_H - 0.4) : 0.6 + rand() * 1.5, gz)
            : new THREE.Vector3(target ? target.x : gx + (rand() - 0.5) * (GOAL_W - 2), GOAL_H - 0.28, gz)
        dive = outcome === 'post' ? { dir: -side, reach: 1.4, at: t + 0.2, up: t + 2.2 } : { dir: 0, reach: 0, at: t + 0.25, up: t + 0.9 }
        const land = new THREE.Vector3(aim.x - side * (1.5 + rand() * 2) * (outcome === 'post' ? 1 : 0.5), BALL, gz + 4 + rand() * 3)
        const step = land.clone().sub(aim).setY(0).multiplyScalar(0.45)
        return [
          { to: aim, dur: 0.6, arc: outcome === 'bar' ? 0.8 : 0.5, hit: rattle },
          { to: land, dur: 0.8, arc: outcome === 'bar' ? 1.6 : 1 },
          { to: land.clone().add(step), dur: 0.5, arc: 0.45 },
          { to: land.clone().addScaledVector(step, 1.5), dur: 0.5, arc: 0 },
        ]
      }
      case 'over':
      case 'wide': {
        if (into) return flyInto(outcome, from, into)
        // Over the bar, or past a post, and into the hoardings behind.
        const at = target
          ? new THREE.Vector3(
              THREE.MathUtils.clamp(target.x, gx - hw - 6, gx + hw + 6),
              THREE.MathUtils.clamp(target.y, outcome === 'over' ? GOAL_H + 0.5 : 0.4, GOAL_H + 3.5),
              gz,
            )
          : outcome === 'over'
            ? new THREE.Vector3(gx + (rand() - 0.5) * (GOAL_W - 1), GOAL_H + 0.7 + rand() * 0.8, gz)
            : new THREE.Vector3(gx + side * (hw + 0.6 + rand() * 1.2), 0.6 + rand() * 1.2, gz)
        dive = outcome === 'over' ? { dir: 0, reach: 0, at: t + 0.25, up: t + 0.9 } : { dir: side, reach: 1.2, at: t + 0.2, up: t + 2.2 }
        const { end, arc } = through(from, at, 0.55, RAIL_Z + 0.45)
        return [
          { to: end, dur: 1, arc, hit: () => missed('shrug') },
          { to: new THREE.Vector3(end.x, BALL, end.z + 1.3), dur: 0.5, arc: 0.35 },
        ]
      }
    }
  }

  // Where a ball that's come down at (x, z) comes to rest: on the step of
  // the stand it's over, or on the grass.
  function restY(x: number, z: number) {
    if (x < STAND.x0 || x > STAND.x1 || z > STAND.front || z < standBack) return BALL
    const r = Math.min(STAND.rows - 1, Math.floor((STAND.front - z) / STAND.depth))
    return STAND.step * (r + 1) + 0.22 + BALL
  }

  // Over or wide, on into what he aimed at: there, then down off it.
  function flyInto(outcome: Outcome, from: THREE.Vector3, into: THREE.Vector3): Leg[] {
    const dist = Math.hypot(into.x - from.x, into.z - from.z)
    const dur = THREE.MathUtils.clamp(dist / 20, 0.6, 2.2)
    let arc = dist * 0.05
    // Clear the bar on the way, if it's going over it.
    const ug = (GOAL.z - from.z) / (into.z - from.z)
    if (outcome === 'over' && ug > 0 && ug < 1) {
      const base = from.y + (into.y - from.y) * ug
      arc = Math.max(arc, (GOAL_H + 0.5 - base) / (4 * ug * (1 - ug)))
    }
    const hit = () => {
      missed('shrug')
      // Whoever it hits in the crowd gets a knock.
      let near: Fan | undefined
      let best = 1.3
      const at = new THREE.Vector3()
      for (const f of fans) {
        const d = f.root.getWorldPosition(at).setY(at.y + 0.8).distanceTo(into)
        if (d < best) [best, near] = [d, f]
      }
      if (near) near.bonk = t
    }
    // Back off what it hit, a little towards the pitch, and down; or, if
    // it was the grass, bouncing on.
    const away = new THREE.Vector3(from.x - into.x, 0, from.z - into.z).normalize()
    if (into.y < BALL + 0.05) away.negate()
    const dx = into.x + away.x * 0.9
    const dz = into.z + away.z * 0.9
    const down = new THREE.Vector3(dx, restY(dx, dz), dz)
    const fall = Math.max(0, into.y - down.y)
    return [
      { to: into, dur, arc, hit },
      { to: down, dur: 0.35 + Math.sqrt(fall) * 0.2, arc: 0.4 },
      { to: down.clone().addScaledVector(away, 0.6), dur: 0.4, arc: 0.15 },
    ]
  }

  // --- pointing at him or the ball, and clicking
  const ray = new THREE.Raycaster()
  const mouse = new THREE.Vector2()
  const gaze = { x: 0, y: 0, near: 0 }
  const pick = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect()
    mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    ray.setFromCamera(mouse, camera)
    return ray.intersectObjects([ball, me.hitTarget()], true).length > 0
  }
  const onMove = (e: PointerEvent) => {
    canvas.style.cursor = still || state.kind !== 'juggle' ? '' : pick(e) ? 'var(--cursor-pointer)' : 'crosshair'
  }
  // Where a click points, on the goal line, if it's out in front of him.
  const goalLine = new THREE.Plane(new THREE.Vector3(0, 0, 1), -GOAL.z)
  const aimAt = new THREE.Vector3()
  // On him or the ball, he picks his spot; anywhere else, he shoots that way.
  const onClick = (e: PointerEvent) => {
    if (pick(e)) return shoot()
    if (!ray.ray.intersectPlane(goalLine, aimAt)) return
    // What's there, if he misses the goal: the first thing the click lands
    // on, just short of it; or nothing, and it's out of the ground.
    const hit = ray.intersectObjects(scenery, true)[0]
    const into = hit
      ? hit.point.clone().addScaledVector(ray.ray.direction, -BALL)
      : ray.ray.at((ray.ray.origin.z + 70) / -ray.ray.direction.z, new THREE.Vector3())
    into.y = Math.max(BALL, into.y)
    shoot(new THREE.Vector3(aimAt.x, Math.max(0.3, aimAt.y), GOAL.z), into)
  }
  canvas.addEventListener('pointermove', onMove)
  canvas.addEventListener('click', onClick as (e: Event) => void)

  // --- the keeper's moves
  const keeperGaze = { x: 0, y: 0, near: 0 }
  const keeperLocal = new THREE.Vector3()
  function moveKeeper() {
    const k = keeper.root
    // Set in the middle of his line, barely edging.
    let x = keeperX(t)
    let y = 0
    let roll = 0
    // Diving: out to one side and down, then back up again.
    const d = THREE.MathUtils.clamp((t - dive.at) / 0.4, 0, 1)
    const r = THREE.MathUtils.clamp((t - dive.up) / 0.7, 0, 1)
    const p = d * (1 - r)
    if (p > 0) {
      const ease = p * p * (3 - 2 * p)
      x += dive.dir * ease * dive.reach
      y = Math.sin(Math.min(1, d) * Math.PI) * (dive.dir ? 0.5 : 0.9) * (1 - r)
      // Up for a high one: held there till the ball's in his hands, then down.
      if (dive.lift) y += dive.lift * ease * (1 - THREE.MathUtils.clamp((t - dive.at - 0.5) / 0.4, 0, 1))
      roll = -dive.dir * ease * 1.35
    }
    k.position.set(x, y, KEEPER_Z)
    k.rotation.z = roll
    keeperLocal.copy(ball.position)
    k.worldToLocal(keeperLocal)
    keeperGaze.x = THREE.MathUtils.clamp(keeperLocal.x / 3, -1, 1)
    keeperGaze.y = THREE.MathUtils.clamp((3.1 - keeperLocal.y) / 3, -0.6, 1)
    keeper.update(t, keeperGaze, 0, still)
  }

  // --- the loop
  const local = new THREE.Vector3()
  let last = performance.now()
  let raf = 0
  function tick(now: number) {
    resize()
    const dt = still ? 0 : THREE.MathUtils.clamp((now - last) / 1000, 0, 0.05)
    last = now
    t += dt

    // Day turning to night, or back.
    if (n !== nTo) {
      n = still ? nTo : n < nTo ? Math.min(nTo, n + dt / FADE) : Math.max(nTo, n - dt / FADE)
      shade(n)
    }

    if (!still) eased.lerp(pointer, 0.04)
    placeCamera(t)

    // Turning, gently.
    yaw += (yawTo - yaw) * Math.min(1, dt * 8)
    me.root.rotation.y = yaw
    me.root.updateMatrixWorld()

    // How far along the current flight the ball is. (Worked out again
    // below, after any of these hands it on to a new flight.)
    let u = Math.min(1, (t - flight.at) / flight.dur)
    if (state.kind === 'juggle') {
      // Flick the foot so it meets the ball as it comes down.
      if (!state.tapped && t >= flight.at + flight.dur - TAP / 2) {
        me.tap(state.next)
        state.tapped = true
      }
      if (u >= 1) {
        stats.juggles++
        tell()
        // Mostly foot to foot, now and then the same foot twice.
        const next: 0 | 1 = rand() < 0.75 ? (state.next ? 0 : 1) : state.next
        juggle(state.next, next)
      }
    } else if (state.kind === 'shot' && !state.kicked && !state.struck && t >= flight.at + flight.dur - KICK_CONTACT) {
      // Swing, on the scene's clock, so foot and ball meet even if frames drop.
      me.kick()
      state.kicked = true
    } else if (state.kind === 'shot' && u >= 1) {
      if (!state.struck) {
        // Struck: off along the shot's path, the keeper diving for it.
        state.struck = true
        state.legs = plan(state.outcome, ball.position.clone(), state.aim, state.into)
      } else state.legs.shift()?.hit?.()
      const leg = state.legs[0]
      if (leg) fly(ball.position.clone(), leg.to, leg.dur, leg.arc)
      else state = { kind: 'after', at: t, outcome: state.outcome }
    } else if (state.kind === 'after') {
      if (t - state.at > 0.6) yawTo = REST_YAW
      if (t - state.at > 2.6) {
        // A new ball, dropped in from above onto his foot.
        state = { kind: 'drop' }
        fly(new THREE.Vector3(2.5, 9, 1.5), me.root.localToWorld(footAt(0)), 0.9, 0)
      }
    } else if (state.kind === 'drop' && u >= 1) juggle(0, 1)

    // The net bulges out as the ball hits it; the frame shudders when the
    // ball hits that.
    back.scale.z = 1 + Math.sin(Math.min(1, (t - netAt) / 0.5) * Math.PI) * 0.4
    const shudder = t - rattleAt
    goal.rotation.z = shudder < 0.8 ? Math.sin(shudder * 55) * 0.012 * (1 - shudder / 0.8) : 0

    // The ball along its flight, spinning.
    u = Math.min(1, (t - flight.at) / flight.dur)
    ball.position.lerpVectors(flight.from, flight.to, state.kind === 'drop' ? u * u : u)
    ball.position.y += 4 * flight.arc * u * (1 - u)
    if (state.kind === 'shot' || state.kind === 'drop') ball.position.y = Math.max(BALL, ball.position.y)
    ball.rotation.x -= dt * (state.kind === 'shot' ? 14 : 5)
    ball.rotation.z += dt * 1.5

    // He watches the ball.
    local.copy(ball.position)
    me.root.worldToLocal(local)
    gaze.x = THREE.MathUtils.clamp(local.x / 2, -1, 1)
    gaze.y = THREE.MathUtils.clamp((3.1 - local.y) / 2.4, -0.6, 1)
    if (state.kind === 'after' && state.outcome === 'goal') gaze.y = -0.2
    me.update(t, gaze, 0, still)
    moveKeeper()

    for (const a of animations) a(t, dt)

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
      if (!disposed) raf = requestAnimationFrame(tick)
    })
  const onResize = () => still && requestAnimationFrame(tick)
  window.addEventListener('resize', onResize)
  // The signs are written in the page's display font: once it's in, again.
  document.fonts?.load(`40px ${FONT}`).then(
    () => {
      if (disposed) return
      boards.forEach(drawBoard)
      drawScore()
      drawSign()
      if (still) requestAnimationFrame(tick)
    },
    () => {},
  )

  return {
    shoot,
    setNight(to: boolean) {
      nTo = to ? 1 : 0
      if (still && !disposed) requestAnimationFrame(tick)
    },
    dispose() {
      disposed = true
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('pointermove', onPointer)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('click', onClick as (e: Event) => void)
      renderer.dispose()
    },
  }
}
