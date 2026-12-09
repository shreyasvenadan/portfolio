// The sky over the sea, shared by the island's page and the SeaLens page:
// the day and night palettes, the dome, and the glow behind the sun or moon.
import * as THREE from 'three'

// Golden hour, and night.
export const DAY = { top: '#f0a865', low: '#fbe2b4', sea: '#35a2b1', seaDeep: '#1a6492', seaLight: '#62c6cc', seaFoam: '#eef9f5', under: '#a9e4e2', hemi: '#fff2dc', ground: '#c9a46a', sun: '#fff1d6', light: 1.4, fill: 0.9, ambient: 1.35 }
export const NIGHT = { top: '#1d2656', low: '#4f5c9c', sea: '#1d4e74', seaDeep: '#152a5c', seaLight: '#3f86b8', seaFoam: '#d4e2ff', under: '#3b5f8c', hemi: '#8090d0', ground: '#2a3050', sun: '#b4c4ff', light: 0.55, fill: 0.3, ambient: 0.75 }

// The sky: a dome shading from the horizon colour up to the top colour,
// which from under the water the water shading colours in instead.
export function skyDome(top: string, low: string) {
  const uniforms = { top: { value: new THREE.Color(top) }, low: { value: new THREE.Color(low) } }
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(1000, 32, 16),
    new THREE.ShaderMaterial({
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...uniforms },
      defines: { NO_HAZE: '', GLOW: '' },
      fog: true,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        #include <fog_pars_vertex>
        void main() {
          vDir = normalize(position);
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 top;
        uniform vec3 low;
        varying vec3 vDir;
        #include <fog_pars_fragment>
        void main() {
          float h = clamp(vDir.y * 3.2, 0.0, 1.0);
          gl_FragColor = vec4(mix(low, top, pow(h, 0.8)), 1.0);
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    }),
  )
  return { sky, uniforms }
}

// A soft round glow behind the sun or moon, always facing the camera.
export function glow(color: string, size: number) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const c = canvas.getContext('2d')!
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, color)
  g.addColorStop(0.35, `${color}88`)
  g.addColorStop(1, `${color}00`)
  c.fillStyle = g
  c.fillRect(0, 0, 128, 128)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, fog: false, depthWrite: false, transparent: true, opacity: 0.6 }))
  sprite.scale.setScalar(size)
  sprite.position.z = -1
  return sprite
}
