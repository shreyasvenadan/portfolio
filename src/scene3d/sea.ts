// The open sea, as the island's page and the SeaLens page both show it: a
// wide plane that swells, its underside bright with the sky for when the
// camera's below, and banded colour so the swell reads in flat light.
import * as THREE from 'three'

export type SeaColors = { sea: string; seaDeep: string; seaLight: string; seaFoam: string; under: string }

export function createSea(colors: SeaColors) {
  const seaGeo = new THREE.PlaneGeometry(760, 440, 150, 88)
  seaGeo.rotateX(-Math.PI / 2)
  seaGeo.translate(0, 0, -150)
  const seaBase = Float32Array.from(seaGeo.attributes.position.array)
  const seaMat = new THREE.MeshLambertMaterial({ color: colors.sea, flatShading: true })
  // The swell barely tilts each facet, which flat lighting washes out. So the
  // sea is painted in drifting patches, banded like the toon shading: dark
  // troughs, the sea's own blue, lighter water, and foam where a patch peaks on
  // a facet turned to the sun. By night they're moonlit: indigo troughs, and
  // silvery glints.
  const seaShimmer = {
    shimmer: { value: 0 },
    sunDir: { value: new THREE.Vector3() },
    seaTime: { value: 0 },
    seaDeep: { value: new THREE.Color(colors.seaDeep) },
    seaLight: { value: new THREE.Color(colors.seaLight) },
    seaFoam: { value: new THREE.Color(colors.seaFoam) },
  }
  const seaWater = seaMat.onBeforeCompile
  seaMat.onBeforeCompile = (shader, renderer) => {
    seaWater.call(seaMat, shader, renderer)
    Object.assign(shader.uniforms, seaShimmer)
    shader.fragmentShader = /* glsl */ `
uniform float shimmer;
uniform vec3 sunDir;
uniform float seaTime;
uniform vec3 seaDeep;
uniform vec3 seaLight;
uniform vec3 seaFoam;
float seaHash( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
float seaNoise( vec2 p ) {
  vec2 i = floor( p );
  vec2 f = fract( p );
  f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( seaHash( i ), seaHash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( seaHash( i + vec2( 0.0, 1.0 ) ), seaHash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y );
}
${shader.fragmentShader}`.replace(
      '#include <opaque_fragment>',
      /* glsl */ `
  #ifdef USE_FOG
  if ( shimmer > 0.0 ) {
    // The facet's tilt away from level, in the view's space.
    vec3 up = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz );
    vec3 tilt = normal - up * dot( normal, up );
    // Two layers of patches drifting different ways, so nothing lines up.
    vec2 p = vFogWorld.xz;
    float v = seaNoise( p * 0.11 + vec2( 0.05, 0.03 ) * seaTime ) * 0.6
      + seaNoise( mat2( 0.8, -0.6, 0.6, 0.8 ) * p * 0.29 - vec2( 0.07, -0.05 ) * seaTime ) * 0.4
      + dot( tilt, sunDir ) * 3.0;
    // How lit the sea is here, to light the band colours the same.
    vec3 lit = outgoingLight / max( diffuseColor.rgb, vec3( 0.001 ) );
    vec3 band = v < 0.4 ? seaDeep : v < 0.6 ? diffuseColor.rgb : v < 0.76 ? seaLight : seaFoam;
    outgoingLight = mix( outgoingLight, band * lit, shimmer );
  }
  #endif
  #include <opaque_fragment>`,
    )
  }
  const top = new THREE.Mesh(seaGeo, seaMat)
  // Its underside, bright with the sky beyond, seen from below.
  const underMat = new THREE.MeshBasicMaterial({ color: colors.under, side: THREE.BackSide })
  const bottom = new THREE.Mesh(seaGeo, underMat)

  // The swell at a moment.
  function swell(at: number) {
    const pos = seaGeo.attributes.position
    for (let i = 0; i < pos.count; i++) pos.setY(i, waveAt(seaBase[i * 3], seaBase[i * 3 + 2], at))
    pos.needsUpdate = true
  }
  return { seaGeo, seaBase, seaMat, seaShimmer, underMat, meshes: [top, bottom], swell }
}

// The height of the swell at (x, z) at a moment.
export const waveAt = (x: number, z: number, t: number) =>
  0.13 * Math.sin(x * 0.33 + t * 1.3) +
  0.1 * Math.sin(z * 0.45 + t * 1.05) +
  0.05 * Math.sin((x + z) * 0.9 + t * 2.1) +
  // Crossing swells at odd angles, so the sea doesn't fall into rows.
  0.07 * Math.sin(x * 0.29 - z * 0.38 + t * 1.6) +
  0.05 * Math.sin(-x * 0.52 - z * 0.21 + t * 1.9)

