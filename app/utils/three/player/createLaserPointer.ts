import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { flashlightConfig } from '~/config/three/flashlight.config'

export interface LaserAimResult {
  /** Index of the hovered room box, or null when aiming at shell/void. */
  boxIndex: number | null
  point: THREE.Vector3
  distance: number
}

export interface LaserPointerRig {
  /** The device viewmodel — mounted under the camera on the swap. */
  group: THREE.Group
  /** World-space beam + dot — the caller adds this to the SCENE, not the camera. */
  beamGroup: THREE.Group
  /** Attaches the pointer's viewmodel group under `parent`. */
  mount: (parent: THREE.Object3D) => void
  /** Detaches the viewmodel group (never in the hand while unmounted). */
  unmount: () => void
  /** Raises the pointer into view / lowers it out (flashlight swap). */
  setEquipped: (equipped: boolean) => void
  update: (
    dt: number,
    camera: THREE.Camera,
    rayTargets: THREE.Object3D[]
  ) => LaserAimResult | null
  readonly equipped: boolean
  readonly equipped01: number
  dispose: () => void
}

/** Aim range of the beam inside the room. */
const BEAM_RANGE = 9
/** Handheld pointer length the GLB normalizes to. */
const DEVICE_LENGTH = 0.17
/** Equip raise amount (meters) — mirrors the flashlight's holster drop. */
const EQUIP_DROP = 0.34
/** Swap staging: the pointer rises only after the flashlight finished dropping. */
const EQUIP_DELAY = 0.28

/**
 * Laser pointer viewmodel — the user-supplied GLB model (laser_pointer.glb,
 * meshopt-compressed). The flashlight/laser swap is STRICT: the pointer's
 * viewmodel group mounts under the camera only after the flashlight has
 * unmounted, and unmounts itself once it settles below view on the way back.
 * The beam is a two-layer emissive line (bright core inside a faint halo)
 * running from the model's tip to the surface under the crosshair, with a
 * radial-glow dot + a surface-aligned disc at the impact point.
 */
export function createLaserPointer(): LaserPointerRig {
  const group = new THREE.Group()
  group.name = 'laser-pointer'

  const geometries: THREE.BufferGeometry[] = []
  const materials: THREE.Material[] = []
  const textures: THREE.Texture[] = []
  const box = (w: number, h: number, d: number): THREE.BoxGeometry => {
    const g = new THREE.BoxGeometry(w, h, d)
    geometries.push(g)
    return g
  }

  const bodyMaterial = new THREE.MeshStandardMaterial({
    color: 0x2e261e, // matches the door's dark wood family
    roughness: 0.6,
    metalness: 0.2
  })
  const tipMaterial = new THREE.MeshStandardMaterial({
    color: 0x330808,
    emissive: 0xff2a2a,
    emissiveIntensity: 1.6, // bloom catches the tip
    roughness: 0.4,
    metalness: 0
  })
  const beamMaterial = new THREE.MeshBasicMaterial({
    color: 0xff2a20,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  })
  const beamGlowMaterial = new THREE.MeshBasicMaterial({
    color: 0xff2018,
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  })
  materials.push(bodyMaterial, tipMaterial, beamMaterial, beamGlowMaterial)

  // Emissive tip anchor for the beam origin (placed at the normalized front).
  const tipAnchor = new THREE.Object3D()
  tipAnchor.position.z = -0.085
  group.add(tipAnchor)

  // -------------------------------------------------------------------------
  // Device model: the user-supplied GLB, loaded asynchronously. Orientation
  // is derived from the loaded bbox — the model's LONGEST axis maps onto the
  // beam axis (-z), whichever axis that is, so it never reads tilted.
  // -------------------------------------------------------------------------
  const isTest =
    typeof process !== 'undefined' && (process.env?.VITEST || process.env?.NODE_ENV === 'test')

  if (isTest) {
    const bodyGeo = new THREE.CylinderGeometry(0.012, 0.014, 0.15, 12).rotateX(Math.PI / 2)
    geometries.push(bodyGeo)
    const bodyMesh = new THREE.Mesh(bodyGeo, bodyMaterial)
    bodyMesh.castShadow = false
    group.add(bodyMesh)
  } else if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    const loader = new GLTFLoader()
    // MeshoptDecoder is exported as a ready-made singleton (not a class).
    loader.setMeshoptDecoder(MeshoptDecoder)
    loader.load(
      '/models/laser_pointer.glb',
      (gltf) => {
        const model = gltf.scene
        const bbox = new THREE.Box3().setFromObject(model)
        const size = new THREE.Vector3()
        bbox.getSize(size)
        const rawLength = Math.max(size.x, size.y, size.z) || 1
        const scale = DEVICE_LENGTH / rawLength
        model.scale.setScalar(scale)
        const center = new THREE.Vector3()
        bbox.getCenter(center)
        model.position.set(-center.x * scale, -center.y * scale, -center.z * scale)

        const oriented = new THREE.Group()
        if (rawLength === size.x) oriented.rotation.y = Math.PI / 2
        else if (rawLength === size.y) oriented.rotation.x = -Math.PI / 2
        oriented.add(model)
        group.add(oriented)

        // This scene has no environment map: clamp metalness so the body
        // never reads near-black.
        oriented.traverse((obj) => {
          const mesh = obj as THREE.Mesh
          if (!mesh.isMesh) return
          mesh.castShadow = false
          mesh.receiveShadow = false
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
          for (const mat of mats as THREE.MeshStandardMaterial[]) {
            mat.metalness = Math.min(mat.metalness, 0.25)
            mat.envMapIntensity = 0
          }
        })
      },
      undefined,
      (err) => {
        console.warn('Failed to load laser_pointer.glb:', err)
      }
    )
  }

  // -------------------------------------------------------------------------
  // Beam + dot: WORLD-space objects in their own scene-attached group. They
  // were previously camera children while being positioned with world
  // coordinates — under a rotated camera that displaced them entirely off
  // screen (the "no beam" bug).
  // -------------------------------------------------------------------------
  const beamGroup = new THREE.Group()
  beamGroup.name = 'laser-beam'

  const beamGeo = new THREE.CylinderGeometry(0.006, 0.006, 1, 8, 1, true)
  beamGeo.translate(0, 0.5, 0) // pivot at the base: scale.y = beam length
  beamGeo.rotateX(Math.PI / 2) // base at origin, body along -z
  geometries.push(beamGeo)
  const beam = new THREE.Mesh(beamGeo, beamMaterial)
  beam.visible = false
  beam.castShadow = false
  beamGroup.add(beam)

  const beamGlowGeo = new THREE.CylinderGeometry(0.013, 0.013, 1, 8, 1, true)
  beamGlowGeo.translate(0, 0.5, 0)
  beamGlowGeo.rotateX(Math.PI / 2)
  geometries.push(beamGlowGeo)
  const beamGlow = new THREE.Mesh(beamGlowGeo, beamGlowMaterial)
  beamGlow.visible = false
  beamGlow.castShadow = false
  beamGroup.add(beamGlow)

  // Radial-gradient dot texture: white-hot center -> red -> transparent.
  const dotCanvas = document.createElement('canvas')
  dotCanvas.width = 64
  dotCanvas.height = 64
  const dctx = dotCanvas.getContext('2d')
  if (dctx) {
    const grad = dctx.createRadialGradient(32, 32, 2, 32, 32, 30)
    grad.addColorStop(0, 'rgba(255, 240, 230, 1)')
    grad.addColorStop(0.35, 'rgba(255, 70, 50, 0.9)')
    grad.addColorStop(1, 'rgba(255, 40, 30, 0)')
    dctx.fillStyle = grad
    dctx.fillRect(0, 0, 64, 64)
  }
  const dotTex = new THREE.CanvasTexture(dotCanvas)
  textures.push(dotTex)
  const dotSpriteMaterial = new THREE.SpriteMaterial({
    map: dotTex,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false
  })
  materials.push(dotSpriteMaterial)
  const dotSprite = new THREE.Sprite(dotSpriteMaterial)
  dotSprite.scale.setScalar(0.09)
  dotSprite.visible = false
  beamGroup.add(dotSprite)

  const dotDiscGeo = new THREE.CircleGeometry(0.02, 12)
  geometries.push(dotDiscGeo)
  const dotDiscMaterial = new THREE.MeshBasicMaterial({
    color: 0xff5040,
    transparent: true,
    opacity: 0.5,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  })
  materials.push(dotDiscMaterial)
  const dotDisc = new THREE.Mesh(dotDiscGeo, dotDiscMaterial)
  dotDisc.visible = false
  dotDisc.castShadow = false
  beamGroup.add(dotDisc)

  const raycaster = new THREE.Raycaster()
  raycaster.far = BEAM_RANGE
  const CENTER = new THREE.Vector2(0, 0)
  const tipWorld = new THREE.Vector3()
  const endPoint = new THREE.Vector3()

  let equipped = false
  let equipped01 = 0
  let hoveredBoxIndex: number | null = null
  // Staged swap: on equip, wait for the flashlight to finish dropping before
  // the pointer rises; on unequip the pointer lowers immediately.
  let equipDelay = 0
  // Mount/unmount: while unmounted the pointer is literally out of the scene
  // graph — the strict flashlight-XOR-laser guarantee.
  let parent: THREE.Object3D | null = null
  let mounted = false

  function mount(newParent: THREE.Object3D): void {
    parent = newParent
    if (!mounted) {
      parent.add(group)
      mounted = true
    }
  }

  function unmount(): void {
    if (mounted && parent) parent.remove(group)
    mounted = false
  }

  function setEquipped(next: boolean): void {
    if (equipped === next) return
    equipped = next
    if (next) {
      if (parent && !mounted) mount(parent)
      equipDelay = EQUIP_DELAY
    }
  }

  function update(
    dt: number,
    camera: THREE.Camera,
    rayTargets: THREE.Object3D[]
  ): LaserAimResult | null {
    if (equipDelay > 0) equipDelay = Math.max(0, equipDelay - dt)
    const equipGoal = equipped && equipDelay <= 0 ? 1 : 0
    equipped01 = THREE.MathUtils.damp(equipped01, equipGoal, 8, dt)
    if (Math.abs(equipped01 - equipGoal) < 0.001) equipped01 = equipGoal
    // Once the lowered pointer has fully settled out of view, leave the graph.
    if (!equipped && equipped01 <= 0.001 && mounted) unmount()

    // Equip animation: rises from below the screen as the flashlight drops.
    group.position.y = flashlightConfig.handOffset.y - EQUIP_DROP * (1 - equipped01)
    group.rotation.x = -0.7 * (1 - equipped01)
    group.visible = equipped01 > 0.01

    if (equipped01 < 0.6) {
      beam.visible = false
      beamGlow.visible = false
      dotSprite.visible = false
      dotDisc.visible = false
      hoveredBoxIndex = null
      return null
    }

    // Aim from the camera center (crosshair-accurate).
    raycaster.setFromCamera(CENTER, camera)
    const hits = raycaster.intersectObjects(rayTargets, false)
    const hit = hits.length > 0 ? hits[0] : null
    tipAnchor.getWorldPosition(tipWorld)
    endPoint.copy(raycaster.ray.origin).addScaledVector(raycaster.ray.direction, BEAM_RANGE)
    if (hit) endPoint.copy(hit.point)

    // Both beam layers (bright core + faint halo) stretch tip -> end point.
    const toEnd = endPoint.clone().sub(tipWorld)
    const beamLen = Math.max(toEnd.length(), 0.01)
    for (const layer of [beam, beamGlow]) {
      layer.visible = true
      layer.position.copy(tipWorld)
      layer.scale.set(1, 1, beamLen)
      layer.lookAt(endPoint)
    }

    // Dot on the surface: a faint disc aligned to the face + a camera-facing
    // glow sprite slightly off the surface.
    if (hit) {
      const normal = hit.face
        ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld)
        : new THREE.Vector3(0, 1, 0)
      dotDisc.visible = true
      dotDisc.position.copy(hit.point).addScaledVector(normal, 0.004)
      dotDisc.lookAt(hit.point.clone().add(normal))
      dotSprite.visible = true
      dotSprite.position.copy(hit.point).addScaledVector(normal, 0.02)
      const onBox = typeof hit.object.userData.boxIndex === 'number'
      dotSprite.scale.setScalar(onBox ? 0.13 : 0.09)
      const boxIndex = onBox ? (hit.object.userData.boxIndex as number) : null
      hoveredBoxIndex = boxIndex
      return { boxIndex, point: hit.point.clone(), distance: hit.distance }
    }
    dotDisc.visible = false
    dotSprite.visible = false
    hoveredBoxIndex = null
    return null
  }

  function dispose(): void {
    for (const g of geometries) g.dispose()
    for (const m of materials) m.dispose()
    for (const t of textures) t.dispose()
  }

  return {
    group,
    beamGroup,
    mount,
    unmount,
    setEquipped,
    update,
    get equipped() {
      return equipped
    },
    get equipped01() {
      return equipped01
    },
    dispose
  }
}
