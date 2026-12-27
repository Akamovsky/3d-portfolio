import * as THREE from 'three'
import { publicPath } from '~/utils/publicPath'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { flashlightConfig } from '~/config/three/flashlight.config'
import { getDracoLoader } from '~/utils/three/createDracoLoader'
import { degToRad, isTestEnv } from '~/utils/three/math'
import {
  downgradeObjectMaterialsToLambert,
  isLowGraphics
} from '~/utils/three/materialQuality'

export interface FlashlightRig {
  /** The device meshes — mount/unmount this on the swap. */
  group: THREE.Group
  /** The spotlight + target — mounted ONCE, never removed (constant light count). */
  lightGroup: THREE.Group
  light: THREE.SpotLight
  lensMaterial: THREE.MeshStandardMaterial
  /** Resolves when the GLB model (or the test proxy) is loaded. */
  ready: Promise<void>
  update: (state: 'off' | 'on', time: number, dt: number) => void
  setBrightness: (multiplier: number) => void
  /**
   * Holster animation — lowers the device out of view and fades its beam
   * (the laser pointer swap in the bright room). Re-call with false to raise.
   */
  setHolstered: (holstered: boolean) => void
  /** Removes the device meshes from the scene graph (strict XOR swap). */
  unmount: () => void
  /** Re-attaches the device meshes under `parent` (immediately or staged). */
  mount: (parent: THREE.Object3D) => void
  /**
   * Stages a re-mount under `parent` after `delay` seconds. Armed ONCE —
   * calling it every frame while waiting does not postpone the re-mount.
   */
  scheduleMount: (parent: THREE.Object3D, delay: number) => void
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
  const low = isLowGraphics()
  const group = new THREE.Group()
  group.rotation.order = 'YXZ'

  const geometries: THREE.BufferGeometry[] = []
  const materials: THREE.Material[] = []
  let resolveReady: () => void = () => {}
  let readyDone = false
  const ready = new Promise<void>((resolve) => {
    resolveReady = resolve
  })
  const markReady = (): void => {
    if (readyDone) return
    readyDone = true
    resolveReady()
  }

  // -------------------------------------------------------------------------
  // Device model. In test environments (Vitest/Node, no DOM) a synchronous
  // proxy box stands in for the GLB so spatial tests can read the rig.
  // -------------------------------------------------------------------------
  const isTest = isTestEnv

  if (isTest) {
    const proxyGeometry = new THREE.BoxGeometry(0.064, 0.064, DEVICE_LENGTH)
    geometries.push(proxyGeometry)
    const proxyMaterial = low
      ? new THREE.MeshLambertMaterial({ color: 0x2a2d31 })
      : new THREE.MeshStandardMaterial({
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
    markReady()
  } else if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    const loader = new GLTFLoader()
    loader.setDRACOLoader(getDracoLoader())
    loader.load(
      publicPath('/models/flashlight.glb'),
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

        // Low: replace the loaded PBR materials with diffuse Lambert ones.
        if (low) downgradeObjectMaterialsToLambert(oriented, materials)

        group.add(oriented)
        markReady()
      },
      undefined,
      (err) => {
        console.warn('Failed to load flashlight.glb:', err)
        markReady()
      }
    )
  }
  if (typeof window === 'undefined' || typeof document === 'undefined') markReady()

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
  // Manual shadow updates: the tick sets needsUpdate only when the camera
  // or a caster actually moved (standing still re-renders nothing).
  light.shadow.autoUpdate = false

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
  // The spotlight lives in its own PERSISTENT group, mounted separately from
  // the meshes: removing the device from the hand must not remove the light
  // from the graph (a changing light count recompiles every shader).
  const lightGroup = new THREE.Group()
  lightGroup.name = 'flashlight-light'
  lightGroup.add(light, target)
  group.add(holder, lightGroup)
  light.target = target

  let level = 0
  // Brightness multiplier from the mouse wheel (1 = default intensity).
  let brightness = cfg.brightness.start
  // Holster animation: 0 = in hand, 1 = put away (dropped + beam off).
  let holstered = false
  let holstered01 = 0
  const HOLSTER_LAMBDA = 10
  // Re-equip delay: when un-holstering, the device waits this long before
  // rising — so the OTHER device (laser lowering) leaves the view first.
  let reEquipDelay = 0

  function applyLevel() {
    // High keeps the spotlight mounted at intensity 0 so toggling F/holstering
    // never changes the scene's light count. Low culls the spotlight from the
    // fragment loop while it is off or holstered (precompiled light ladder).
    light.visible = low ? level > 0.005 && holstered01 < 0.9 : true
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
    // Holster drop: the device sinks well below the screen and rolls away.
    if (reEquipDelay > 0) reEquipDelay = Math.max(0, reEquipDelay - dt)
    if (remountDelay > 0) {
      remountDelay = Math.max(0, remountDelay - dt)
      if (remountDelay <= 0 && mountedParent && !mountedParent.children.includes(group)) {
        mountedParent.add(group)
      }
    }
    const holsteredGoal = holstered || reEquipDelay > 0 || remountDelay > 0 ? 1 : 0
    holstered01 = THREE.MathUtils.damp(holstered01, holsteredGoal, HOLSTER_LAMBDA, dt)
    if (Math.abs(holstered01 - holsteredGoal) < 0.001) holstered01 = holsteredGoal
    holder.position.y = -0.55 * holstered01
    holder.rotation.z = -0.9 * holstered01
    // STRICT exclusivity: once the drop finishes, the flashlight is removed
    // from the render entirely — the laser pointer and the flashlight can
    // never be visible at the same time, even for a frame.
    holder.visible = holstered01 < 0.9
    applyLevel()
  }

  function setBrightness(multiplier: number) {
    brightness = THREE.MathUtils.clamp(multiplier, cfg.brightness.min, cfg.brightness.max)
    applyLevel()
  }

  function setHolstered(next: boolean): void {
    if (holstered === next) return
    holstered = next
    // Staged swap: rising back is delayed so the laser finishes lowering first.
    if (!next) reEquipDelay = 0.28
  }

  let mountedParent: THREE.Object3D | null = null
  let remountDelay = 0

  function unmount(): void {
    mountedParent?.remove(group)
  }

  function mount(parent: THREE.Object3D): void {
    mountedParent = parent
    if (remountDelay <= 0) {
      parent.add(group)
    }
  }

  /** Convenience for the swap: stage a re-mount after the laser lowers. */
  function scheduleMount(parent: THREE.Object3D, delay: number): void {
    mountedParent = parent
    // Arm ONCE: the tick calls this every frame while the player is outside —
    // resetting the countdown per frame would postpone the re-mount forever.
    if (remountDelay <= 0 && !group.parent) remountDelay = delay
    group.visible = holstered01 < 0.9 // stays hidden until raised
  }

  function dispose() {
    for (const g of geometries) g.dispose()
    for (const m of materials) m.dispose()
    light.dispose()
  }

  return {
    group,
    lightGroup,
    light,
    lensMaterial,
    ready,
    update,
    setBrightness,
    setHolstered,
    unmount,
    mount,
    scheduleMount,
    dispose
  }
}
