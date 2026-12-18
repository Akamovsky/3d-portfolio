import * as THREE from 'three'

export interface StarfieldRig {
  group: THREE.Group
  update: (time: number) => void
  dispose: () => void
}

const STAR_COUNT = 750
// Stars live far behind the window wall, well clear of the rail/cart
const STAR_Z_MIN = -30
const STAR_Z_MAX = -68
// Pure-black backdrop plane sits beyond every star, immune to scene fog
const BACKDROP_Z = -72

/**
 * Deep-space backdrop for the void behind the windows: a pure-black night sky
 * scattered with tiny pinpoint stars — a handful of them twinkling — rendered
 * as GPU points with a soft round falloff (never squares, never large).
 */
export function createStarfield(starCount = STAR_COUNT): StarfieldRig {
  const group = new THREE.Group()
  group.name = 'starfield'
  group.matrixAutoUpdate = false // static backdrop — transforms never change
  const disposables: Array<{ dispose: () => void }> = []

  const positions = new Float32Array(starCount * 3)
  const sizes = new Float32Array(starCount)
  const phases = new Float32Array(starCount)
  const twinkles = new Float32Array(starCount)
  const colors = new Float32Array(starCount * 3)

  for (let i = 0; i < starCount; i++) {
    positions[i * 3] = -60 + Math.random() * 100
    positions[i * 3 + 1] = -35 + Math.random() * 75
    positions[i * 3 + 2] = STAR_Z_MIN + Math.random() * (STAR_Z_MAX - STAR_Z_MIN)

    // Tiny pinpoints only: 1–2.8 px
    sizes[i] = 1.0 + Math.random() * 1.8
    phases[i] = Math.random()

    // ~30% of the stars twinkle noticeably, the rest hold nearly steady
    twinkles[i] = Math.random() < 0.3 ? 0.55 + Math.random() * 0.25 : 0.04 + Math.random() * 0.06

    // Mostly white with subtle blue/warm temperature variants
    const t = Math.random()
    const b = 0.6 + Math.random() * 0.4
    let r: number, g: number, bl: number
    if (t < 0.7) {
      r = g = bl = b
    } else if (t < 0.85) {
      r = b * 0.72
      g = b * 0.84
      bl = b
    } else {
      r = b
      g = b * 0.88
      bl = b * 0.72
    }
    colors[i * 3] = r
    colors[i * 3 + 1] = g
    colors[i * 3 + 2] = bl
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1))
  geometry.setAttribute('aTwinkle', new THREE.BufferAttribute(twinkles, 1))
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3))
  disposables.push(geometry)

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 }
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aPhase;
      attribute float aTwinkle;
      attribute vec3 aColor;

      uniform float uTime;

      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vColor = aColor;
        // Twinkle: a smooth brightness pulse; steady stars barely vary.
        float pulse = 0.5 + 0.5 * sin(uTime * (1.5 + aPhase * 2.5) + aPhase * 37.0);
        vAlpha = 1.0 - aTwinkle * pulse;

        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize;
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        // Soft round falloff — a pinpoint of light, not a square.
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        float a = smoothstep(0.5, 0.05, d) * vAlpha;
        if (a < 0.01) discard;
        gl_FragColor = vec4(vColor, a);
      }
    `
  })
  disposables.push(material)

  const stars = new THREE.Points(geometry, material)
  stars.castShadow = false
  stars.receiveShadow = false
  group.add(stars)

  // Pitch-black backdrop: pure #000000, immune to scene fog, sitting beyond
  // every star so the sky reads as absolute black space.
  const backdropGeometry = new THREE.PlaneGeometry(180, 140)
  const backdropMaterial = new THREE.MeshBasicMaterial({ color: 0x000000, fog: false })
  const backdrop = new THREE.Mesh(backdropGeometry, backdropMaterial)
  backdrop.position.set(-10, 2, BACKDROP_Z)
  backdrop.castShadow = false
  backdrop.receiveShadow = false
  group.add(backdrop)

  disposables.push(backdropGeometry, backdropMaterial)

  function update(time: number): void {
    const uTime = material.uniforms.uTime
    if (uTime) uTime.value = time
  }

  function dispose(): void {
    for (const d of disposables) d.dispose()
  }

  return { group, update, dispose }
}
