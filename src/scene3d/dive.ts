// The SeaLens page's scene: Living Seas Foundation's dive boat out on the
// bay at Padangbai, Bali, in the same golden-hour sea as the island's page.
// Mount Agung and the green headlands round the bay are behind it, clouds
// drift over, and the boat rides the swell with its divers sitting along
// the far side, facing us. Every so often one rolls back off it into the
// sea with a splash; their bubbles break the
// surface as they swim off below, and later they come back up the ladder.
// The camera drifts a little with the cursor, as on the island's page, so
// the boat moves against the hills and mountain behind it.
// Clicking the sun turns it to night (and the moon, back to day), easing
// from one to the other as on the island's page.
//
// On wide screens the boat is on the left with the page's text on the right;
// on narrow ones it's at the top and the text scrolls up over the scene.
import * as THREE from 'three'
import { isNight, subscribeNight, toggleNight } from '../lib/night'
import { boat, crew } from './boat'
import { Fx } from './fx'
import * as M from './models'
import { createSea } from './sea'
import { DAY, glow, NIGHT, skyDome } from './sky'
import { inked, jitter, outlineUniforms, seeded, toon } from './toon'
import { setWater } from './water'

// How big the boat (built in metres) is in the scene.
const BOAT_SCALE = 1.4
// The water's colour stops, from the surface down (water.ts), for the bits
// of hull and divers under it.
const WATER = [0, -12, -26, -50, -80, -110]

// Framing, for wide screens and for phones: where the camera is, where it
// looks, its field of view, and where the boat lies and which way it points
// (its near side, the one the divers roll off, turned towards us), and how
// far left the sun and moon sit, in view so they can be clicked.
const WIDE = { camera: new THREE.Vector3(0, 4.2, 26), look: new THREE.Vector3(0, 3.6, 0), fov: 32, boat: new THREE.Vector3(-8.4, 0, -5), yaw: 0.78, sun: -118, moon: -136 }
const NARROW = { camera: new THREE.Vector3(0, 4.6, 30), look: new THREE.Vector3(0, 0.6, 0), fov: 44, boat: new THREE.Vector3(0.4, 0, 0), yaw: 0.8, sun: -34, moon: -28 }

// The headlands' greens, by day and by night.
const GREENS = { day: ['#6f9a52', '#557f47'], night: ['#2f4a48', '#26403f'] }

// `click` and `over` take a point on the page: clicking the sun (or the
// moon) turns day to night and back, as on the island's page.
export type Dive = { click(x: number, y: number): boolean; over(x: number, y: number): boolean; dispose(): void }

// `onReady` is called once the scene has drawn its first frame.
export function createDive(canvas: HTMLCanvasElement, { still, onReady }: { still: boolean; onReady?: () => void }): Dive {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  // How far into night it is, easing towards whichever was last chosen.
  let night = isNight() ? 1 : 0
  const scene = new THREE.Scene()
  scene.fog = new THREE.Fog(DAY.low, 70, 340)
  const camera = new THREE.PerspectiveCamera(32, 1, 0.5, 1500)
  const fx = new Fx(scene)

  // --- sky, with the sun low over the bay; at night it sets behind the
  // hills and the moon rises in its place, and the stars come out.
  const { sky, uniforms: skyUniforms } = skyDome(DAY.top, DAY.low)
  scene.add(sky)
  const sun = new THREE.Group()
  const sunBall = inked(new THREE.SphereGeometry(13, 24, 16), new THREE.MeshBasicMaterial({ color: '#ffd680', fog: false }), 3)
  sunBall.castShadow = false
  sun.add(sunBall, glow('#ffd680', 70))
  sun.position.set(-118, 30, -320)
  scene.add(sun)
  const moon = new THREE.Group()
  const moonBall = inked(new THREE.SphereGeometry(9, 24, 16), new THREE.MeshBasicMaterial({ color: '#f4f1d8', fog: false }), 3)
  moonBall.castShadow = false
  for (const [x, y, r] of [
    [-3, 2, 1.8],
    [3.2, -2.4, 1.3],
    [2.2, 3.4, 0.9],
  ]) {
    const crater = new THREE.Mesh(new THREE.CircleGeometry(r, 12), new THREE.MeshBasicMaterial({ color: '#dcd6b4', fog: false }))
    crater.position.set(x, y, 8.4)
    moonBall.add(crater)
  }
  moon.add(moonBall, glow('#f4f1d8', 40))
  moon.position.set(-136, -30, -320)
  scene.add(moon)
  const stars = (() => {
    const rand = seeded(5)
    const pts: number[] = []
    for (let i = 0; i < 320; i++) {
      const a = (rand() - 0.5) * Math.PI * 0.9
      const e = 0.06 + rand() * 0.5
      pts.push(Math.sin(a) * Math.cos(e) * 900, Math.sin(e) * 900, -Math.cos(a) * Math.cos(e) * 900)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
    return new THREE.Points(g, new THREE.PointsMaterial({ color: '#fff8dc', size: 2.4, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }))
  })()
  scene.add(stars)

  // --- light: from the sun (or moon) behind and to the left, so shadows fall
  // forward and to the right, and a soft fill from in front.
  const hemi = new THREE.HemisphereLight(DAY.hemi, DAY.ground, DAY.ambient)
  scene.add(hemi)
  const light = new THREE.DirectionalLight(DAY.sun, DAY.light)
  light.position.set(-12, 16, -8)
  light.target.position.set(0, 0, 0)
  light.castShadow = true
  light.shadow.mapSize.set(2048, 2048)
  for (const [k, v] of Object.entries({ left: -16, right: 16, top: 14, bottom: -14, far: 60 })) (light.shadow.camera as unknown as Record<string, number>)[k] = v
  light.shadow.bias = -0.0008
  light.shadow.normalBias = 0.02
  light.shadow.radius = 4
  scene.add(light, light.target)
  const fill = new THREE.DirectionalLight(DAY.sun, DAY.fill)
  fill.position.set(-14, 22, 16)
  scene.add(fill)

  // --- the sea, as on the island's page
  const sea = createSea(DAY)
  scene.add(...sea.meshes)

  // --- Padangbai: Mount Agung beyond, green headlands either side of the
  // bay with houses among the trees, and the beach between them.
  scene.add(M.horizon())
  // Their own materials, so their greens can darken at night.
  const GREEN = toon(GREENS.day[0]).clone()
  const DEEP_GREEN = toon(GREENS.day[1]).clone()
  const lump = new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2)
  for (const [x, z, rx, h, rz, c] of [
    [-96, -170, 56, 10, 30, DEEP_GREEN],
    [-52, -182, 28, 6, 18, GREEN],
    [92, -176, 56, 12, 30, DEEP_GREEN],
    [48, -190, 26, 6, 16, GREEN],
    [0, -232, 110, 14, 30, DEEP_GREEN],
  ] as [number, number, number, number, number, THREE.Material][]) {
    const hill = inked(jitter(lump.clone(), 0.07, x), c, 2)
    hill.scale.set(rx, h, rz)
    hill.position.set(x, -0.4, z)
    hill.castShadow = hill.receiveShadow = false
    scene.add(hill)
  }
  const beach = inked(new THREE.BoxGeometry(84, 0.8, 9), toon(M.SAND), 1.5)
  beach.position.set(0, 0, -192)
  scene.add(beach)
  const town = seeded(7)
  for (let i = 0; i < 22; i++) {
    const x = -34 + town() * 70
    const z = -199 - town() * 8
    const house = new THREE.Group()
    const wall = inked(new THREE.BoxGeometry(3, 2.2, 2.6), toon(['#f4efe6', '#f1d69e', '#e9d8c8'][i % 3]), 1.4)
    wall.position.y = 1.1
    const roof = inked(new THREE.ConeGeometry(2.4, 1.6, 4).rotateY(Math.PI / 4), toon(['#b8452f', '#9a3b2a', '#c4683e'][i % 3]), 1.4)
    roof.position.y = 3
    house.add(wall, roof)
    house.position.set(x, 0.4 + Math.max(0, -z - 199) * 1.2, z)
    house.scale.setScalar(1 + town() * 0.4)
    scene.add(house)
  }
  for (let i = 0; i < 30; i++) {
    const tree = inked(jitter(new THREE.IcosahedronGeometry(1, 0), 0.2, i), i % 2 ? GREEN : DEEP_GREEN, 1.4)
    tree.position.set((i % 2 ? -1 : 1) * (44 + town() * 14), 3 + town() * 3, -184 - town() * 12)
    tree.scale.setScalar(3 + town() * 2)
    scene.add(tree)
  }

  // --- clouds drifting across, as on the island's page
  const clouds = [
    { obj: M.cloud(1), scale: 3, dur: 140, delay: 30, y: 21, z: -110 },
    { obj: M.cloud(2), scale: 2.2, dur: 110, delay: 80, y: 16, z: -80 },
    { obj: M.cloud(3), scale: 3.4, dur: 170, delay: 130, y: 28, z: -150 },
  ]
  for (const c of clouds) {
    c.obj.scale.setScalar(c.scale)
    c.obj.traverse((o) => (o.castShadow = false))
    scene.add(c.obj)
  }

  // --- the dive boat, and who's aboard
  const diveBoat = boat()
  diveBoat.root.scale.setScalar(BOAT_SCALE)
  scene.add(diveBoat.root)
  const aboard = crew(diveBoat, still)
  const rise = new THREE.Vector3()

  // --- framing, drifting with the cursor
  const pointer = new THREE.Vector2(window.innerWidth / 2, window.innerHeight / 3)
  const eased = new THREE.Vector2(0, 0)
  let frame = WIDE
  const move = (e: PointerEvent) => pointer.set(e.clientX, e.clientY)
  window.addEventListener('pointermove', move)
  function aim() {
    camera.position.set(frame.camera.x + eased.x * 2.2, frame.camera.y - eased.y * 0.8, frame.camera.z)
    camera.lookAt(frame.look)
    camera.updateMatrixWorld()
  }
  let size = { w: 0, h: 0 }
  function resize() {
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    if (!w || !h || (w === size.w && h === size.h)) return
    size = { w, h }
    renderer.setSize(w, h, false)
    frame = w >= 768 ? WIDE : NARROW
    camera.fov = frame.fov
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    aim()
    outlineUniforms.resolution.value.set(w, h)
    diveBoat.root.position.copy(frame.boat)
    diveBoat.root.rotation.y = frame.yaw
    sun.position.x = frame.sun
    moon.position.x = frame.moon
  }
  resize()

  // --- day and night, as on the island's page: the colours ease from one to
  // the other over a second or two, the sun sets and the moon rises, and
  // the shadows fade out through the change and back in.
  const mixA = new THREE.Color()
  const mixB = new THREE.Color()
  const mix = (a: string, b: string, k: number) => mixA.set(a).lerp(mixB.set(b), k)
  function setLight(k: number) {
    skyUniforms.top.value.copy(mix(DAY.top, NIGHT.top, k))
    skyUniforms.low.value.copy(mix(DAY.low, NIGHT.low, k))
    ;(scene.fog as THREE.Fog).color.copy(skyUniforms.low.value)
    sea.seaMat.color.copy(mix(DAY.sea, NIGHT.sea, k))
    sea.seaShimmer.seaDeep.value.copy(mix(DAY.seaDeep, NIGHT.seaDeep, k))
    sea.seaShimmer.seaLight.value.copy(mix(DAY.seaLight, NIGHT.seaLight, k))
    sea.seaShimmer.seaFoam.value.copy(mix(DAY.seaFoam, NIGHT.seaFoam, k))
    sea.underMat.color.copy(mix(DAY.under, NIGHT.under, k))
    hemi.color.copy(mix(DAY.hemi, NIGHT.hemi, k))
    hemi.groundColor.copy(mix(DAY.ground, NIGHT.ground, k))
    hemi.intensity = THREE.MathUtils.lerp(DAY.ambient, NIGHT.ambient, k)
    light.color.copy(mix(DAY.sun, NIGHT.sun, k))
    light.intensity = THREE.MathUtils.lerp(DAY.light, NIGHT.light, k)
    light.shadow.intensity = THREE.MathUtils.smoothstep(Math.abs(k - 0.5) * 2, 0.3, 1)
    fill.color.copy(light.color)
    fill.intensity = THREE.MathUtils.lerp(DAY.fill, NIGHT.fill, k)
    GREEN.color.copy(mix(GREENS.day[0], GREENS.night[0], k))
    DEEP_GREEN.color.copy(mix(GREENS.day[1], GREENS.night[1], k))
    sun.position.y = 30 - k * 60
    moon.position.y = -30 + k * 92
    sun.visible = k < 0.98
    moon.visible = k > 0.02
    ;(stars.material as THREE.PointsMaterial).opacity = k
  }
  setLight(night)

  // --- the loop
  let last = performance.now()
  let t = 0
  let raf = 0

  function tick(now: number) {
    resize()
    // (The first frame's timestamp can be from just before the scene started.)
    const real = THREE.MathUtils.clamp((now - last) / 1000, 0, 0.05)
    const dt = still ? 0 : real
    last = now
    t += dt
    // Ambient motion stops when reduced motion is asked for.
    const at = still ? 24 : t
    // The camera eases towards the cursor.
    if (!still) {
      eased.x += (pointer.x / window.innerWidth - 0.5 - eased.x) * 0.04
      eased.y += (pointer.y / window.innerHeight - 0.5 - eased.y) * 0.04
      aim()
    }
    // Day and night ease into each other (at once, with reduced motion).
    const goal = isNight() ? 1 : 0
    night = still ? goal : night + (goal - night) * (1 - Math.exp(-real * 2.5))
    setLight(night)

    sea.swell(at)
    sea.seaShimmer.shimmer.value = 0.6
    sea.seaShimmer.seaTime.value = at
    sea.seaShimmer.sunDir.value.copy(light.position).sub(light.target.position).setY(0).normalize().transformDirection(camera.matrixWorldInverse)
    for (const c of clouds) {
      const f = (((at + c.delay) % c.dur) / c.dur) * 2 - 1
      c.obj.position.set(f * 220, c.y, c.z)
    }

    // The boat rides the swell.
    diveBoat.root.position.y = frame.boat.y + Math.sin(at * 1.1) * 0.06
    diveBoat.root.rotation.x = Math.sin(at * 0.9 + 1) * 0.025
    diveBoat.root.rotation.z = Math.sin(at * 0.7) * 0.015
    aboard.update(t, dt, {
      splash: (p) => {
        const w = diveBoat.root.localToWorld(p.clone())
        fx.splash(w.x, w.z, 0.8)
      },
      bubbles: (p) => {
        diveBoat.root.localToWorld(rise.copy(p))
        for (let i = 0; i < 4; i++) {
          const x = rise.x + (Math.random() - 0.5) * 0.5
          const z = rise.z + (Math.random() - 0.5) * 0.5
          window.setTimeout(() => fx.bubble(x, z), i * 140)
        }
      },
    })
    fx.step()

    setWater(WATER, night, camera)
    renderer.render(scene, camera)
    if (onReady) {
      onReady()
      onReady = undefined
    }
    if (!still) raf = requestAnimationFrame(tick)
  }

  // Compile the shaders before the first frame, off the main thread where
  // the GPU driver allows, so starting up doesn't freeze the page.
  let disposed = false
  renderer
    .compileAsync(scene, camera)
    .catch(() => {})
    .then(() => {
      if (!disposed) raf = requestAnimationFrame(tick)
    })
  // With reduced motion the scene only draws when something changes.
  const redraw = () => still && !disposed && requestAnimationFrame(tick)
  window.addEventListener('resize', redraw)
  const unsubscribe = subscribeNight(redraw)

  // Whether a point on the page is over the sun (by day) or the moon (by night).
  const ray = new THREE.Raycaster()
  const ndc = new THREE.Vector2()
  function onOrb(x: number, y: number) {
    const r = canvas.getBoundingClientRect()
    if (x < r.left || x > r.right || y < r.top || y > r.bottom) return false
    ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1)
    ray.setFromCamera(ndc, camera)
    const orb = night > 0.5 ? moonBall : sunBall
    return ray.intersectObject(orb, true).some((h) => !h.object.userData.outline)
  }

  return {
    click(x, y) {
      if (!onOrb(x, y)) return false
      toggleNight()
      return true
    },
    over: onOrb,
    dispose() {
      disposed = true
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', redraw)
      window.removeEventListener('pointermove', move)
      unsubscribe()
      renderer.dispose()
    },
  }
}
