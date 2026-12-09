// The site's sound effects: most synthesized here, some recordings from
// public/sounds. The audio context is created on first use, which is always
// inside a click.
let ctx: AudioContext | null = null
const audio = () => (ctx ??= new AudioContext())

// A recording fetched up front and decoded on first use.
function clip(name: string) {
  const file = fetch(`${import.meta.env.BASE_URL}sounds/${name}.mp3`).then((r) => r.arrayBuffer())
  let buffer: Promise<AudioBuffer> | null = null
  return () => (buffer ??= file.then((f) => audio().decodeAudioData(f)))
}

// A long, low ship's horn, muffled because the ship is underwater.
export function shipHorn() {
  const a = audio()
  const t = a.currentTime
  const out = a.createGain()
  out.gain.setValueAtTime(0, t)
  out.gain.linearRampToValueAtTime(0.32, t + 0.25)
  out.gain.setValueAtTime(0.32, t + 2)
  out.gain.exponentialRampToValueAtTime(0.001, t + 2.9)
  const muffle = a.createBiquadFilter()
  muffle.type = 'lowpass'
  muffle.frequency.value = 520
  muffle.Q.value = 4
  muffle.connect(out).connect(a.destination)
  // Two slightly detuned reedy tones a fifth apart, sagging in pitch as they start.
  for (const [freq, detune] of [
    [87, -6],
    [87, 6],
    [130.5, 0],
  ]) {
    const osc = a.createOscillator()
    osc.type = 'sawtooth'
    osc.frequency.setValueAtTime(freq * 1.04, t)
    osc.frequency.exponentialRampToValueAtTime(freq, t + 0.3)
    osc.detune.value = detune
    osc.connect(muffle)
    osc.start(t)
    osc.stop(t + 3)
  }
}

// A dull thud: a quick low drop in pitch plus a puff of filtered noise.
export function thud() {
  const a = audio()
  const t = a.currentTime
  const out = a.createGain()
  out.gain.setValueAtTime(0.5, t)
  out.gain.exponentialRampToValueAtTime(0.001, t + 0.25)
  out.connect(a.destination)
  const osc = a.createOscillator()
  osc.frequency.setValueAtTime(160, t)
  osc.frequency.exponentialRampToValueAtTime(50, t + 0.2)
  osc.connect(out)
  osc.start(t)
  osc.stop(t + 0.3)
  const noise = a.createBufferSource()
  noise.buffer = a.createBuffer(1, a.sampleRate * 0.1, a.sampleRate)
  const data = noise.buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length)
  const lowpass = a.createBiquadFilter()
  lowpass.type = 'lowpass'
  lowpass.frequency.value = 700
  noise.connect(lowpass).connect(out)
  noise.start(t)
}

// An electric zap: one of three recorded zaps (public/sounds), picked at
// random and played in full. The files are fetched up front so the first zap
// isn't late, and decoded on first use. Resolves with the clip's length in
// seconds once it starts, so the lightning can be sized to match.
const ZAP_FILES = [1, 2, 3].map((n) => fetch(`${import.meta.env.BASE_URL}sounds/zap-${n}.mp3`).then((r) => r.arrayBuffer()))
let zaps: Promise<AudioBuffer[]> | null = null

export async function zapSound() {
  const a = audio()
  zaps ??= Promise.all(ZAP_FILES.map(async (file) => a.decodeAudioData(await file)))
  const buffers = await zaps
  const src = a.createBufferSource()
  src.buffer = buffers[Math.floor(Math.random() * buffers.length)]
  const out = a.createGain()
  out.gain.value = 0.7
  src.connect(out).connect(a.destination)
  src.start()
  return src.buffer.duration
}

// Poking a diver: one of nine "ouch"es (public/sounds/ouch-1..9), never the
// same one twice in a row. Fetched up front and decoded on first use.
const OUCHES = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => clip(`ouch-${n}`))
let lastOuch = -1

export async function ouch() {
  const a = audio()
  const pool = OUCHES.map((_, i) => i).filter((i) => i !== lastOuch)
  const pick = pool[Math.floor(Math.random() * pool.length)]
  lastOuch = pick
  const src = a.createBufferSource()
  src.buffer = await OUCHES[pick]()
  const out = a.createGain()
  out.gain.value = 0.8
  src.connect(out).connect(a.destination)
  src.start()
}

// A plane going down: a bang, then a whistle falling in pitch for `seconds`.
export function planeCrash(seconds: number) {
  thud()
  const a = audio()
  const t = a.currentTime
  const out = a.createGain()
  out.gain.setValueAtTime(0, t)
  out.gain.linearRampToValueAtTime(0.12, t + 0.1)
  out.gain.setValueAtTime(0.12, t + seconds - 0.1)
  out.gain.linearRampToValueAtTime(0, t + seconds)
  out.connect(a.destination)
  const osc = a.createOscillator()
  osc.frequency.setValueAtTime(1500, t)
  osc.frequency.exponentialRampToValueAtTime(350, t + seconds)
  osc.connect(out)
  osc.start(t)
  osc.stop(t + seconds)
}

// Something hitting the water: a burst of noise, darkening as it fades.
export function splash() {
  const a = audio()
  const t = a.currentTime
  const out = a.createGain()
  out.gain.setValueAtTime(0.45, t)
  out.gain.exponentialRampToValueAtTime(0.001, t + 0.9)
  out.connect(a.destination)
  const noise = a.createBufferSource()
  noise.buffer = a.createBuffer(1, a.sampleRate * 0.9, a.sampleRate)
  const data = noise.buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  const lowpass = a.createBiquadFilter()
  lowpass.type = 'lowpass'
  lowpass.frequency.setValueAtTime(3000, t)
  lowpass.frequency.exponentialRampToValueAtTime(300, t + 0.9)
  noise.connect(lowpass).connect(out)
  noise.start(t)
}

// A cannonball striking timber: a deep boom under a sharp splintering crack.
// Quieter, it's the ship's cannon going off out at sea.
export function cannonHit(volume = 0.6) {
  const a = audio()
  const t = a.currentTime
  const out = a.createGain()
  out.gain.setValueAtTime(volume, t)
  out.gain.exponentialRampToValueAtTime(0.001, t + 0.7)
  out.connect(a.destination)
  const boom = a.createOscillator()
  boom.frequency.setValueAtTime(130, t)
  boom.frequency.exponentialRampToValueAtTime(38, t + 0.5)
  boom.connect(out)
  boom.start(t)
  boom.stop(t + 0.7)
  const crack = a.createBufferSource()
  crack.buffer = a.createBuffer(1, a.sampleRate * 0.25, a.sampleRate)
  const data = crack.buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3
  const bandpass = a.createBiquadFilter()
  bandpass.type = 'bandpass'
  bandpass.frequency.value = 1800
  bandpass.Q.value = 0.8
  crack.connect(bandpass).connect(out)
  crack.start(t)
}

// A ship going down: a splash, then a low wooden groan sagging for `seconds`.
export function sinkingShip(seconds: number) {
  splash()
  const a = audio()
  const t = a.currentTime
  const out = a.createGain()
  out.gain.setValueAtTime(0, t)
  out.gain.linearRampToValueAtTime(0.18, t + 0.4)
  out.gain.setValueAtTime(0.18, t + seconds * 0.6)
  out.gain.linearRampToValueAtTime(0, t + seconds)
  const muffle = a.createBiquadFilter()
  muffle.type = 'lowpass'
  muffle.frequency.value = 320
  muffle.connect(out).connect(a.destination)
  for (const detune of [-8, 8]) {
    const osc = a.createOscillator()
    osc.type = 'sawtooth'
    osc.frequency.setValueAtTime(72, t)
    osc.frequency.exponentialRampToValueAtTime(42, t + seconds)
    osc.detune.value = detune
    osc.connect(muffle)
    osc.start(t)
    osc.stop(t + seconds)
  }
}

// Glass smashing: a bright crash of noise, then a scatter of tinkling shards.
export function glassBreak() {
  const a = audio()
  const t = a.currentTime
  const crash = a.createBufferSource()
  crash.buffer = a.createBuffer(1, a.sampleRate * 0.35, a.sampleRate)
  const data = crash.buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3
  const highpass = a.createBiquadFilter()
  highpass.type = 'highpass'
  highpass.frequency.value = 2500
  const crashGain = a.createGain()
  crashGain.gain.value = 0.5
  crash.connect(highpass).connect(crashGain).connect(a.destination)
  crash.start(t)
  for (let i = 0; i < 7; i++) {
    const at = t + 0.03 + Math.random() * 0.3
    const ring = a.createOscillator()
    ring.frequency.value = 2500 + Math.random() * 3500
    const env = a.createGain()
    env.gain.setValueAtTime(0.1, at)
    env.gain.exponentialRampToValueAtTime(0.001, at + 0.12 + Math.random() * 0.2)
    ring.connect(env).connect(a.destination)
    ring.start(at)
    ring.stop(at + 0.4)
  }
}


// Steady rain: a recording (public/sounds/rain-loop.mp3, its end crossfaded
// into its start so it loops without a seam), swelling in. Returns a function
// that fades it out. Falls back to synthesized hiss if it can't load.
const RAIN = clip('rain-loop')

export function rainfall() {
  const a = audio()
  const out = a.createGain()
  out.gain.value = 0
  out.connect(a.destination)
  let src: AudioBufferSourceNode | null = null
  let stopSynth: (() => void) | null = null
  let stopped = false
  RAIN()
    .then((buffer) => {
      if (stopped) return
      src = a.createBufferSource()
      src.buffer = buffer
      src.loop = true
      src.connect(out)
      const t = a.currentTime
      src.start(t, Math.random() * buffer.duration)
      out.gain.setValueAtTime(0, t)
      out.gain.linearRampToValueAtTime(0.6, t + 1.5)
    })
    .catch(() => {
      if (!stopped) stopSynth = synthRain()
    })
  return () => {
    stopped = true
    stopSynth?.()
    const now = a.currentTime
    out.gain.cancelScheduledValues(now)
    out.gain.setValueAtTime(out.gain.value, now)
    out.gain.linearRampToValueAtTime(0, now + 2)
    src?.stop(now + 2.1)
  }
}

// The synthesized rain: soft looping hiss that swells in.
function synthRain() {
  const a = audio()
  const t = a.currentTime
  const out = a.createGain()
  out.gain.setValueAtTime(0, t)
  out.gain.linearRampToValueAtTime(0.14, t + 1.2)
  out.connect(a.destination)
  const noise = a.createBufferSource()
  noise.buffer = a.createBuffer(1, a.sampleRate * 2, a.sampleRate)
  const data = noise.buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  noise.loop = true
  const bandpass = a.createBiquadFilter()
  bandpass.type = 'bandpass'
  bandpass.frequency.value = 2400
  bandpass.Q.value = 0.6
  noise.connect(bandpass).connect(out)
  noise.start(t)
  return () => {
    const now = a.currentTime
    out.gain.cancelScheduledValues(now)
    out.gain.setValueAtTime(out.gain.value, now)
    out.gain.linearRampToValueAtTime(0, now + 1.5)
    noise.stop(now + 1.6)
  }
}

// Thunder: one of three recorded strikes (public/sounds/thunder-1..3), each
// starting on its crack and rolling away, never the same one twice running.
// Falls back to the synthesized thunder if they can't load.
const THUNDERS = [1, 2, 3].map((n) => clip(`thunder-${n}`))
let lastThunder = -1

export function thunder() {
  const a = audio()
  const pool = [0, 1, 2].filter((i) => i !== lastThunder)
  const pick = pool[Math.floor(Math.random() * pool.length)]
  lastThunder = pick
  THUNDERS[pick]()
    .then((buffer) => {
      const src = a.createBufferSource()
      src.buffer = buffer
      const out = a.createGain()
      out.gain.value = 0.8
      src.connect(out).connect(a.destination)
      src.start()
    })
    .catch(synthThunder)
}

// The synthesized thunder: a sharp crack, then a long low rumble that rolls
// and dies away.
function synthThunder() {
  const a = audio()
  const t = a.currentTime
  const crack = a.createBufferSource()
  crack.buffer = a.createBuffer(1, a.sampleRate * 0.3, a.sampleRate)
  const crackData = crack.buffer.getChannelData(0)
  for (let i = 0; i < crackData.length; i++) crackData[i] = (Math.random() * 2 - 1) * (1 - i / crackData.length) ** 2
  const highpass = a.createBiquadFilter()
  highpass.type = 'highpass'
  highpass.frequency.value = 1200
  const crackGain = a.createGain()
  crackGain.gain.value = 0.45
  crack.connect(highpass).connect(crackGain).connect(a.destination)
  crack.start(t)
  const rumble = a.createBufferSource()
  rumble.buffer = a.createBuffer(1, a.sampleRate * 3, a.sampleRate)
  const data = rumble.buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  const lowpass = a.createBiquadFilter()
  lowpass.type = 'lowpass'
  lowpass.frequency.setValueAtTime(400, t)
  lowpass.frequency.exponentialRampToValueAtTime(90, t + 3)
  const out = a.createGain()
  out.gain.setValueAtTime(0, t)
  out.gain.linearRampToValueAtTime(0.9, t + 0.15)
  // A couple of swells as the rumble rolls.
  out.gain.linearRampToValueAtTime(0.45, t + 0.8)
  out.gain.linearRampToValueAtTime(0.7, t + 1.3)
  out.gain.exponentialRampToValueAtTime(0.001, t + 3)
  rumble.connect(lowpass).connect(out).connect(a.destination)
  rumble.start(t)
}

// A wish: a rising run of soft bell tones.
export function chime() {
  const a = audio()
  const t = a.currentTime
  ;[1046.5, 1318.5, 1568, 2093].forEach((freq, i) => {
    const at = t + i * 0.09
    const bell = a.createOscillator()
    bell.type = 'sine'
    bell.frequency.value = freq
    const env = a.createGain()
    env.gain.setValueAtTime(0, at)
    env.gain.linearRampToValueAtTime(0.12, at + 0.01)
    env.gain.exponentialRampToValueAtTime(0.001, at + 1.2)
    bell.connect(env).connect(a.destination)
    bell.start(at)
    bell.stop(at + 1.3)
  })
}

// A seagull: two or three harsh, falling "kee-ow" cries.
export function squawk() {
  const a = audio()
  const t = a.currentTime
  const cries = 2 + Math.round(Math.random())
  for (let i = 0; i < cries; i++) {
    const at = t + i * 0.24
    const env = a.createGain()
    env.gain.setValueAtTime(0, at)
    env.gain.linearRampToValueAtTime(0.16, at + 0.02)
    env.gain.exponentialRampToValueAtTime(0.001, at + 0.2)
    const nasal = a.createBiquadFilter()
    nasal.type = 'bandpass'
    nasal.frequency.value = 1700
    nasal.Q.value = 2.5
    nasal.connect(env).connect(a.destination)
    const osc = a.createOscillator()
    osc.type = 'sawtooth'
    osc.frequency.setValueAtTime(1500 + Math.random() * 200, at)
    osc.frequency.exponentialRampToValueAtTime(700, at + 0.18)
    // A fast wobble makes it rasp.
    const wobble = a.createOscillator()
    wobble.frequency.value = 38
    const depth = a.createGain()
    depth.gain.value = 60
    wobble.connect(depth).connect(osc.frequency)
    osc.connect(nasal)
    osc.start(at)
    osc.stop(at + 0.22)
    wobble.start(at)
    wobble.stop(at + 0.22)
  }
}

// A crab's claws: two quick, dry clicks.
export function snip() {
  const a = audio()
  const t = a.currentTime
  for (const at of [t, t + 0.09]) {
    const click = a.createBufferSource()
    click.buffer = a.createBuffer(1, a.sampleRate * 0.03, a.sampleRate)
    const data = click.buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 4
    const bandpass = a.createBiquadFilter()
    bandpass.type = 'bandpass'
    bandpass.frequency.value = 3200
    bandpass.Q.value = 3
    const env = a.createGain()
    env.gain.value = 0.5
    click.connect(bandpass).connect(env).connect(a.destination)
    click.start(at)
  }
}

// A cannonball whistling down, falling in pitch over `seconds`.
export function whistle(seconds: number) {
  const a = audio()
  const t = a.currentTime
  const env = a.createGain()
  env.gain.setValueAtTime(0, t)
  env.gain.linearRampToValueAtTime(0.06, t + seconds * 0.4)
  env.gain.linearRampToValueAtTime(0, t + seconds)
  env.connect(a.destination)
  const osc = a.createOscillator()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(1800, t)
  osc.frequency.exponentialRampToValueAtTime(500, t + seconds)
  osc.connect(env)
  osc.start(t)
  osc.stop(t + seconds)
}

// A camera's shutter: two quick bright clicks, the curtain opening and
// closing, over a short mechanical whirr.
export function shutter() {
  const a = audio()
  const t = a.currentTime
  const click = (at: number, gain: number) => {
    const out = a.createGain()
    out.gain.setValueAtTime(gain, at)
    out.gain.exponentialRampToValueAtTime(0.001, at + 0.05)
    out.connect(a.destination)
    const noise = a.createBufferSource()
    noise.buffer = a.createBuffer(1, a.sampleRate * 0.05, a.sampleRate)
    const data = noise.buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 2
    const band = a.createBiquadFilter()
    band.type = 'bandpass'
    band.frequency.value = 3200
    band.Q.value = 0.8
    noise.connect(band).connect(out)
    noise.start(at)
  }
  click(t, 0.7)
  click(t + 0.075, 0.5)
  const whirr = a.createOscillator()
  whirr.type = 'square'
  whirr.frequency.setValueAtTime(220, t)
  whirr.frequency.linearRampToValueAtTime(160, t + 0.12)
  const soft = a.createGain()
  soft.gain.setValueAtTime(0.025, t)
  soft.gain.exponentialRampToValueAtTime(0.001, t + 0.14)
  whirr.connect(soft).connect(a.destination)
  whirr.start(t)
  whirr.stop(t + 0.15)
}

// A padlock rattled against its hasp: three quick metallic clinks, each a
// couple of inharmonic partials that ring briefly.
export function clank() {
  const a = audio()
  const t = a.currentTime
  ;[0, 0.11, 0.2].forEach((delay, i) => {
    const at = t + delay
    const out = a.createGain()
    out.gain.setValueAtTime(0.16 - i * 0.03, at)
    out.gain.exponentialRampToValueAtTime(0.001, at + 0.22)
    out.connect(a.destination)
    for (const freq of [1870, 2930, 4410]) {
      const osc = a.createOscillator()
      osc.type = 'triangle'
      osc.frequency.value = freq * (1 + (Math.random() - 0.5) * 0.04)
      osc.connect(out)
      osc.start(at)
      osc.stop(at + 0.24)
    }
  })
}

// The chest bursting open: a deep boom, a rising run of bells into a bright
// major chord, and a long glittering shimmer of high twinkles.
export function fanfare() {
  const a = audio()
  const t = a.currentTime
  const boom = a.createOscillator()
  const boomGain = a.createGain()
  boom.frequency.setValueAtTime(110, t)
  boom.frequency.exponentialRampToValueAtTime(38, t + 0.6)
  boomGain.gain.setValueAtTime(0.5, t)
  boomGain.gain.exponentialRampToValueAtTime(0.001, t + 0.8)
  boom.connect(boomGain).connect(a.destination)
  boom.start(t)
  boom.stop(t + 0.85)
  const bell = (freq: number, at: number, gain: number, length: number) => {
    const osc = a.createOscillator()
    osc.type = 'sine'
    osc.frequency.value = freq
    const env = a.createGain()
    env.gain.setValueAtTime(0, at)
    env.gain.linearRampToValueAtTime(gain, at + 0.012)
    env.gain.exponentialRampToValueAtTime(0.001, at + length)
    osc.connect(env).connect(a.destination)
    osc.start(at)
    osc.stop(at + length + 0.05)
  }
  // C major, up two octaves, landing on a held chord.
  const run = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568, 2093]
  run.forEach((freq, i) => bell(freq, t + 0.15 + i * 0.07, 0.09, 0.9))
  const land = t + 0.15 + run.length * 0.07 + 0.05
  for (const freq of [523.25, 659.25, 783.99, 1046.5]) bell(freq, land, 0.07, 2.6)
  // Coins and glitter: high random twinkles spread over a few seconds.
  for (let i = 0; i < 40; i++) bell(2400 + Math.random() * 3200, land + Math.random() * 3, 0.025, 0.35)
}
