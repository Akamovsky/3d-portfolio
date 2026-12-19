import * as THREE from 'three'
import { environmentConfig } from '~/config/three/environment.config'
import type { NeonConfig } from '~/config/three/types'
import { setNeonState } from '~/stores/neonState'
import { playNeonFlicker } from '~/utils/audio/sfx'
import { isLowGraphics } from '~/utils/three/materialQuality'

export interface NeonRig {
  group: THREE.Group
  /** Segment point lights (visible only while the arrow is lit; the loading
   *  warm-up precompiles every light-count shader variant). */
  segmentLights: THREE.PointLight[]
  update: (state: 'off' | 'activating' | 'on', time: number, dt: number) => void
  dispose: () => void
}

interface NeonNoiseSeed {
  freq1: number
  freq2: number
  phase1: number
  phase2: number
  glitchChance?: number
}

interface NeonOptions {
  config?: NeonConfig
  rotationY?: number
  corridorDirZ?: number
  noiseSeed?: NeonNoiseSeed
  onActivateComplete?: () => void
}

const FLICKER_DURATION = 0.9
// Subtle, faint red tube emission: keeps the arrow visible as a guide
// without intense glaring bloom or blinding highlights.
const ON_EMISSIVE = 0.75
const TUBE_RADIUS = 0.018

interface OutlinePoint {
  u: number
  v: number
  r: number
}

/**
 * Closed arrow outline in the wall plane:
 * rounded-rect shaft + triangular head, like a bent neon glass tube.
 * u = along the arrow direction, v = vertical.
 */
function buildArrowOutline(dir: number): THREE.CurvePath<THREE.Vector3> {
  const to3D = (u: number, v: number) => new THREE.Vector3(0, v, u * dir)

  const corners: ReadonlyArray<OutlinePoint> = [
    { u: -0.55, v: 0.09, r: 0.03 },  // tail top
    { u: 0.1, v: 0.09, r: 0.03 },    // shaft/head join top
    { u: 0.1, v: 0.19, r: 0.045 },   // head top-back vertex
    { u: 0.45, v: 0, r: 0.07 },      // tip
    { u: 0.1, v: -0.19, r: 0.045 },  // head bottom-back vertex
    { u: 0.1, v: -0.09, r: 0.03 },   // shaft/head join bottom
    { u: -0.55, v: -0.09, r: 0.03 }  // tail bottom
  ]

  const path = new THREE.CurvePath<THREE.Vector3>()
  const count = corners.length
  let cursor: THREE.Vector3 | null = null

  for (let i = 0; i < count; i++) {
    const prev = corners[(i + count - 1) % count] as OutlinePoint
    const corner = corners[i] as OutlinePoint
    const next = corners[(i + 1) % count] as OutlinePoint

    const toPrev = new THREE.Vector2(prev.u - corner.u, prev.v - corner.v).normalize()
    const toNext = new THREE.Vector2(next.u - corner.u, next.v - corner.v).normalize()

    const p1 = to3D(corner.u + toPrev.x * corner.r, corner.v + toPrev.y * corner.r)
    const p2 = to3D(corner.u + toNext.x * corner.r, corner.v + toNext.y * corner.r)
    const apex = to3D(corner.u, corner.v)

    if (cursor) {
      path.add(new THREE.LineCurve3(cursor, p1))
    }
    path.add(new THREE.QuadraticBezierCurve3(p1, apex, p2))
    cursor = p2
  }

  // close the loop: last fillet exit → first fillet entry
  const first = corners[0] as OutlinePoint
  const last = corners[count - 1] as OutlinePoint
  const firstToPrev = new THREE.Vector2(last.u - first.u, last.v - first.v).normalize()
  const firstP1 = to3D(first.u + firstToPrev.x * first.r, first.v + firstToPrev.y * first.r)
  path.add(new THREE.LineCurve3(cursor as THREE.Vector3, firstP1))

  return path
}

export function createNeon(options?: NeonOptions): NeonRig {
  const cfg = options?.config ?? environmentConfig.neon
  const group = new THREE.Group()
  group.position.set(cfg.position.x, cfg.position.y, cfg.position.z)
  if (options?.rotationY !== undefined) {
    group.rotation.y = options.rotationY
  }

  // Corridor direction derived from actual scene orientation or custom option:
  const room = environmentConfig.room
  const spawn = environmentConfig.spawn.position
  const endWallZ = spawn.z > 0 ? -room.depth / 2 : room.depth / 2
  const corridorDirZ = options?.corridorDirZ ?? Math.sign(endWallZ - spawn.z)

  const path = buildArrowOutline(corridorDirZ)

  const tubeGeometry = new THREE.TubeGeometry(path, 160, TUBE_RADIUS, 10, true)

  const neonMaterial = isLowGraphics()
    ? new THREE.MeshLambertMaterial({ color: cfg.offColor })
    : new THREE.MeshStandardMaterial({
        color: cfg.offColor,
        roughness: 0.35
      })

  const tube = new THREE.Mesh(tubeGeometry, neonMaterial)
  tube.castShadow = false
  tube.receiveShadow = false
  group.add(tube)

  // Segment lights are placed along the arrow's long axis (u-space), NOT by
  // arc length: two u-space anchors — mid-shaft and mid-head — cover the arrow.
  // One segment light instead of two. The arrow is ~1m long and the old pair
  // sat 0.53m apart; a single centered light reads the same at this scale and
  // removes a point light from every fragment's light loop. The scene is
  // fill-rate bound, so light count is the dominant per-pixel cost.
  const segmentUs: ReadonlyArray<{ u: number; v: number }> = [
    { u: -0.1, v: 0 } // centered on the shaft/head join
  ]
  const segmentLights: THREE.PointLight[] = []
  const SEGMENT_INTENSITY = cfg.glowLight.intensity / segmentUs.length
  const SEGMENT_RANGE = cfg.glowLight.distance
  const SEGMENT_WALL_OFFSET = 0.35

  for (const { u, v } of segmentUs) {
    const light = new THREE.PointLight(cfg.glowColor, 0, SEGMENT_RANGE, 2)
    light.position.set(-SEGMENT_WALL_OFFSET, v, u * corridorDirZ)
    // Hidden while dark: a visible light with intensity 0 still costs a full
    // per-fragment light evaluation. Visible only while lit (variants are
    // precompiled during the loading warm-up, so activation never stalls).
    light.visible = false
    segmentLights.push(light)
    group.add(light)
  }

  function applySegmentLighting(intensityFactor: number) {
    for (const light of segmentLights) {
      light.intensity = SEGMENT_INTENSITY * intensityFactor
    }
  }

  // Independent randomized noise system per arrow instance
  const noise = options?.noiseSeed ?? {
    freq1: 11.3,
    freq2: 29.7,
    phase1: 0,
    phase2: 0,
    glitchChance: 0.06
  }

  let flickerTime = 0
  let lastBurstSound = 0
  let lastState: 'off' | 'activating' | 'on' | null = null

  function setLightsVisible(visible: boolean): void {
    for (const light of segmentLights) light.visible = visible
  }

  function update(state: 'off' | 'activating' | 'on', time: number, dt: number) {
    setLightsVisible(state !== 'off')
    if (state === 'off') {
      if (lastState !== 'off') {
        neonMaterial.color.setHex(cfg.offColor)
        neonMaterial.emissive.setHex(0x000000)
        lastState = 'off'
      }
      neonMaterial.emissiveIntensity = 0
      applySegmentLighting(0)
      return
    }

    if (state === 'activating') {
      lastState = 'activating'
      flickerTime += dt
      const t = flickerTime / FLICKER_DURATION
      if (t >= 1) {
        if (options?.onActivateComplete) {
          options.onActivateComplete()
        } else {
          setNeonState('on')
        }
        neonMaterial.emissive.setHex(cfg.glowColor)
        neonMaterial.color.setHex(cfg.glowColor)
        neonMaterial.emissiveIntensity = ON_EMISSIVE
        applySegmentLighting(1)
        return
      }
      const burst = Math.random() < 0.45
      if (burst && time - lastBurstSound > 0.14) {
        lastBurstSound = time
        playNeonFlicker()
      }
      neonMaterial.color.setHex(burst ? cfg.glowColor : cfg.offColor)
      neonMaterial.emissive.setHex(burst ? cfg.glowColor : 0x000000)
      neonMaterial.emissiveIntensity = burst ? ON_EMISSIVE : 0
      applySegmentLighting(burst ? 1 : 0)
      return
    }

    // ON: unique randomized noise pattern so each arrow flickers with its own organic signature
    if (lastState !== 'on') {
      neonMaterial.emissive.setHex(cfg.glowColor)
      neonMaterial.color.setHex(cfg.glowColor)
      lastState = 'on'
    }
    const glitchSpike = Math.random() < (noise.glitchChance ?? 0.06)
    const wobble =
      0.86 +
      Math.sin(time * noise.freq1 + noise.phase1) * 0.07 +
      Math.sin(time * noise.freq2 + noise.phase2) * 0.05 +
      (Math.random() - 0.5) * 0.1
    const factor = glitchSpike ? 1.6 : wobble
    neonMaterial.emissiveIntensity = ON_EMISSIVE * factor
    applySegmentLighting(factor)
  }

  function dispose() {
    tubeGeometry.dispose()
    neonMaterial.dispose()
    for (const light of segmentLights) light.dispose()
  }

  return { group, segmentLights, update, dispose }
}
