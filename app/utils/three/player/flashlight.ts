import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { flashlightConfig } from '~/config/three/flashlight.config'
import { getDracoLoader } from '~/utils/three/createDracoLoader'
import { degToRad } from '~/utils/three/math'

export interface FlashlightRig {
  group: THREE.Group
  light: THREE.SpotLight
  lensMaterial: THREE.MeshStandardMaterial
  update: (state: 'off' | 'on', time: number, dt: number) => void
  setBrightness: (multiplier: number) => void
  /**
   * Holster animation — lowers the device out of view and fades its beam
   * (the laser pointer swap in the bright room). Re-call with false to raise.
   */
  setHolstered: (holstered: boolean) => void
  dispose: () => void
}

/** Standard handheld envelope the GLB is normalized into (meters). */
const DEVICE_LENGTH = 0.29
/** Forward axis of the model's geometry after normalization (beam = -z). */
const MODEL_CENTER_Z = -0.02

/**
 * Flashlight viewmodel + lighting rig:
 * - the visible device is the user-supplied GLB model (flashlight.glb,
 *   Draco-compressed, 464 tris, all-WebP textures) loaded with the same
 *   proxy-test/Draco/bbox-normalize approach as the desk model.
 * - the lens is an emissive disc at the model's muzzle whose intensity feeds
 *   UnrealBloomPass (the visible glow), while a single physical spotlight
 *   provides the beam (candela units, decay 2 = physical falloff).
 * - on/off is a damped ramp on one `level` scalar driving both the spotlight
 *   intensity and the lens emissive, so light and glow always stay in sync.
 */
export function createFlashlight(): FlashlightRig {
  const cfg = flashlightConfig
  const group = new THREE.Group()
  group.rotation.order = 'YXZ'

  const geometries: THREE.BufferGeometry[] = []
  const materials: THREE.MeshStandardMaterial[] = []

  // -------------------------------------------------------------------------
  // Device model. In test environments (Vitest/Node, no DOM) a synchronous
  // proxy box stands in for the GLB so spatial tests can read the rig.
  // -------------------------------------------------------------------------
  const isTest =
    typeof process !== 'undefined' && (process.env?.VITEST || process.env?.NODE_ENV === 'test')

  if (isTest) {
    const proxyGeometry = new THREE.BoxGeometry(0.064, 0.064, DEVICE_LENGTH)
    geometries.push(proxyGeometry)
    const proxyMaterial = new THREE.MeshStandardMaterial({
      color: 0x2a2d31, // stage-tested body tone
      roughness: 0.42,
      metalness: 0.6
    })
    materials.push(proxyMaterial)
    const proxy = new THREE.Mesh(proxyGeometry, proxyMaterial)
    proxy.position.z = MODEL_CENTER_Z
    proxy.castShadow = false
    proxy.receiveShadow = false
    group.add(proxy)
  } else if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    const loader = new GLTFLoader()
    loader.setDRACOLoader(getDracoLoader())
    loader.load(
      '/models/flashlight.glb',
      (gltf) => {
        const model = gltf.scene

        // Normalize: longest axis (the device's length, +x in this model)
        // scaled to the handheld envelope, geometry centered on the origin.
        const bbox = new THREE.Box3().setFromObject(model)
        const rawLength = bbox.max.x - bbox.min.x || 2
        const scale = DEVICE_LENGTH / rawLength
        model.scale.setScalar(scale)
        const centerX = ((bbox.min.x + bbox.max.x) / 2) * scale
        const centerY = ((bbox.min.y + bbox.max.y) / 2) * scale
        const centerZ = ((bbox.min.z + bbox.max.z) / 2) * scale
        model.position.set(-centerX, -centerY, -centerZ)

        // Map the model's +x length axis onto -z (the beam direction). If the
        // muzzle ends up facing the player instead, flip this to -Math.PI / 2.
        const oriented = new THREE.Group()
        oriented.rotation.y = Math.PI / 2
        oriented.add(model)
        oriented.position.z = MODEL_CENTER_Z

        // Viewmodel convention: no self-shadowing, no receiving — saves
        // shadow-pass draw calls and avoids beam acne on the device itself.
        oriented.traverse((child) => {
          const mesh = child as THREE.Mesh
          if (mesh.isMesh) {
            mesh.castShadow = false
            mesh.receiveShadow = false
          }
        })

        group.add(oriented)
      },
      undefined,
      (err) => {
        console.warn('Failed to load flashlight.glb:', err)
      }
    )
  }

  // Glowing lens at the muzzle: the emissive surface picked up by bloom.
  // Kept as a rig-owned disc (the GLB has no separate lens part) so the
  // light/glow ramp contract stays intact.
  const lensGeometry = new THREE.CylinderGeometry(0.03, 0.03, 0.01, 24).rotateX(Math.PI / 2)
  geometries.push(lensGeometry)
  const lensMaterial = new THREE.MeshStandardMaterial({
    color: 0x0a0a0a,
    emissive: new THREE.Color(cfg.lens.color),
    emissiveIntensity: 0,
    roughness: 0.2,
    metalness: 0
  })
  materials.push(lensMaterial)
  const lens = new THREE.Mesh(lensGeometry, lensMaterial)
  lens.position.z = MODEL_CENTER_Z - DEVICE_LENGTH / 2 - 0.004
  lens.castShadow = false
  lens.receiveShadow = false
  group.add(lens)

  // Physical beam spotlight: intensity in candela, decay 2 (linear falloff).
  const light = new THREE.SpotLight(
    cfg.color,
    0,
    cfg.distance,
    degToRad(cfg.angleDeg),
    cfg.penumbra,
    cfg.decay
  )
  light.position.set(0, 0, -0.12)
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

  // Inner holder: the holster animation moves THIS group (position drop +
  // roll) while the outer group stays where the camera mounting puts it.
  const holder = new THREE.Group()
  holder.name = 'flashlight-holder'
  group.add(holder)
  for (const child of [...group.children]) {
    if (child !== holder) holder.add(child)
  }
  holder.add(light, target)
  light.target = target

  let level = 0
  // THREE.SpotLight starts visible, so the tracker must start true for the
  // construction-time applyLevel() to actually hide the light at level 0.
  let levelVisible = true
  // Brightness multiplier from the mouse wheel (1 = default intensity).
  let brightness = cfg.brightness.start
  // Holster animation: 0 = in hand, 1 = put away (dropped + beam off).
  let holstered = false
  let holstered01 = 0
  const HOLSTER_LAMBDA = 7

  function applyLevel() {
    // Perf: visibility flips only when crossing the epsilon so cached shader
    // variants stay hot while the ramp is within one of the two states.
    const shouldShow = level > 0.001
    if (shouldShow !== levelVisible) {
      light.visible = shouldShow
      levelVisible = shouldShow
    }
    // Holstered: the beam fades out with the device's drop animation.
    light.intensity = cfg.intensity * level * brightness * (1 - holstered01)
    // Lens glow scales gently with brightness — enough feedback at the
    // device without its halo blowing out at max wheel.
    lensMaterial.emissiveIntensity =
      cfg.lens.emissiveIntensity * level * (0.6 + 0.4 * brightness) * (1 - holstered01)
  }

  applyLevel()

  function update(state: 'off' | 'on', time: number, dt: number) {
    void time
    const goal = state === 'on' ? 1 : 0
    level = THREE.MathUtils.damp(level, goal, cfg.transition.speed, dt)
    if (Math.abs(level - goal) < 0.001) level = goal
    // Holster drop: the device sinks below the screen and rolls away.
    holstered01 = THREE.MathUtils.damp(holstered01, holstered ? 1 : 0, 7, dt)
    if (Math.abs(holstered01 - (holstered ? 1 : 0)) < 0.001) holstered01 = holstered ? 1 : 0
    holder.position.y = -0.36 * holstered01
    holder.rotation.z = -0.9 * holstered01
    applyLevel()
  }

  function setBrightness(multiplier: number) {
    brightness = THREE.MathUtils.clamp(multiplier, cfg.brightness.min, cfg.brightness.max)
    applyLevel()
  }

  function setHolstered(next: boolean): void {
    holstered = next
  }

  function dispose() {
    for (const g of geometries) g.dispose()
    for (const m of materials) m.dispose()
    light.dispose()
  }

  return { group, light, lensMaterial, update, setBrightness, setHolstered, dispose }
}
