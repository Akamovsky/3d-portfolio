import * as THREE from 'three'
import { flashlightConfig } from '~/config/three/flashlight.config'
import { degToRad } from '~/utils/three/math'

export interface FlashlightRig {
  group: THREE.Group
  light: THREE.SpotLight
  lensMaterial: THREE.MeshStandardMaterial
  update: (state: 'off' | 'on', time: number, dt: number) => void
  setBrightness: (multiplier: number) => void
  dispose: () => void
}

/**
 * Flashlight lighting rebuilt around the emissive + bloom pipeline:
 * - the lens is an emissive material whose high intensity feeds UnrealBloomPass
 *   (the visible glow), while a single physical spotlight provides the actual
 *   beam (candela units, decay 2 = linear/physical falloff).
 * - on/off is a damped ramp on one `level` scalar driving both the spotlight
 *   intensity and the lens emissive, so light and glow always stay in sync.
 */
export function createFlashlight(): FlashlightRig {
  const cfg = flashlightConfig
  const group = new THREE.Group()
  group.rotation.order = 'YXZ'

  // Device body: dark metal handle + head (unchanged look).
  const barrelGeometry = new THREE.CylinderGeometry(0.035, 0.042, 0.22, 16).rotateX(Math.PI / 2)
  const barrelMaterial = new THREE.MeshStandardMaterial({
    color: 0x2a2d31,
    roughness: 0.45,
    metalness: 0.65
  })
  const body = new THREE.Mesh(barrelGeometry, barrelMaterial)

  const headGeometry = new THREE.CylinderGeometry(0.055, 0.045, 0.07, 16).rotateX(Math.PI / 2)
  const headMaterial = new THREE.MeshStandardMaterial({
    color: 0x2a2d31,
    roughness: 0.45,
    metalness: 0.65
  })
  const head = new THREE.Mesh(headGeometry, headMaterial)
  head.position.z = -0.14
  // Flashlight body/head sit behind the light emitter; turning off castShadow
  // on self-held meshes avoids self-shadowing and saves shadow-pass draw calls.
  body.castShadow = false
  head.castShadow = false

  // Glowing lens at the head front: the emissive surface picked up by bloom.
  const lensGeometry = new THREE.CylinderGeometry(0.043, 0.043, 0.012, 24).rotateX(Math.PI / 2)
  const lensMaterial = new THREE.MeshStandardMaterial({
    color: 0x0a0a0a,
    emissive: new THREE.Color(cfg.lens.color),
    emissiveIntensity: 0,
    roughness: 0.2,
    metalness: 0
  })
  const lens = new THREE.Mesh(lensGeometry, lensMaterial)
  lens.position.z = -0.175

  // Physical beam spotlight: intensity in candela, decay 2 (linear falloff).
  const light = new THREE.SpotLight(
    cfg.color,
    0,
    cfg.distance,
    degToRad(cfg.angleDeg),
    cfg.penumbra,
    cfg.decay
  )
  light.position.set(0, 0, -0.16)
  light.castShadow = cfg.castShadow
  light.shadow.mapSize.set(cfg.shadow.mapSize, cfg.shadow.mapSize)
  light.shadow.bias = cfg.shadow.bias
  light.shadow.normalBias = cfg.shadow.normalBias
  light.shadow.camera.near = cfg.shadow.near
  light.shadow.camera.far = cfg.shadow.far
  light.shadow.camera.updateProjectionMatrix()

  // The spotlight target lives inside the group so the beam aims along the
  // barrel axis wherever the camera looks (an out-of-graph target would aim
  // the beam at the world origin instead).
  const target = new THREE.Object3D()
  target.position.set(0, 0, -cfg.targetDistance)

  group.add(body, head, lens, light, target)
  light.target = target

  let level = 0
  // THREE.SpotLight starts visible, so the tracker must start true for the
  // construction-time applyLevel() to actually hide the light at level 0.
  let levelVisible = true
  // Brightness multiplier from the mouse wheel (1 = default intensity).
  let brightness = cfg.brightness.start

  function applyLevel() {
    // Perf: visibility flips only when crossing the epsilon so cached shader
    // variants stay hot while the ramp is within one of the two states.
    const shouldShow = level > 0.001
    if (shouldShow !== levelVisible) {
      light.visible = shouldShow
      levelVisible = shouldShow
    }
    light.intensity = cfg.intensity * level * brightness
    // Lens glow scales gently with brightness — enough feedback at the
    // device without its halo blowing out at max wheel.
    lensMaterial.emissiveIntensity = cfg.lens.emissiveIntensity * level * (0.6 + 0.4 * brightness)
  }

  applyLevel()

  function update(state: 'off' | 'on', time: number, dt: number) {
    void time
    const goal = state === 'on' ? 1 : 0
    level = THREE.MathUtils.damp(level, goal, cfg.transition.speed, dt)
    if (Math.abs(level - goal) < 0.001) level = goal
    applyLevel()
  }

  function setBrightness(multiplier: number) {
    brightness = THREE.MathUtils.clamp(multiplier, cfg.brightness.min, cfg.brightness.max)
    applyLevel()
  }

  function dispose() {
    barrelGeometry.dispose()
    headGeometry.dispose()
    lensGeometry.dispose()
    barrelMaterial.dispose()
    headMaterial.dispose()
    lensMaterial.dispose()
    light.dispose()
  }

  return { group, light, lensMaterial, update, setBrightness, dispose }
}
