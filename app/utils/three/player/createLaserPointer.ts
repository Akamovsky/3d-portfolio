import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { flashlightConfig } from '~/config/three/flashlight.config'
import { isTestEnv } from '~/utils/three/math'

interface LaserAimResult {
  /** Index of the hovered room box, or null when aiming at shell/void. */
  boxIndex: number | null
  /** Index of the hovered social plaque (enabled list), or null. */
  socialIndex: number | null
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

/**
 * Aim range of the beam: long enough to reach the gallery corridor's far end
 * from the doorway (~25 m) so a level shot back into the hallway still lands
 * on a surface and draws the impact dot instead of stopping in mid-air.
 */
const BEAM_RANGE = 28
/** Handheld pointer length the GLB normalizes to. */
const DEVICE_LENGTH = 0.17
/** Equip raise amount (meters) — mirrors the flashlight's holster drop. */
const EQUIP_DROP = 0.34
/** Swap staging: the pointer rises only after the flashlight finished dropping. */
const EQUIP_DELAY = 0.28
/**
 * Measured from the GLB's decoded vertex data (meshopt + quantized), in
 * gltf.scene WORLD space — the FULL node hierarchy, including the Sketchfab
 * wrapper's −90° X rotation and 1.633× scale. Measuring these in the mesh
 * node's local space left the beam 40.5° off the barrel: node-local ≠ world.
 * The barrel is NOT axis-aligned (~27° off the model's X axis), nozzle at the
 * −X end; the +X end is the flat tail cap with the button.
 * BARREL_AXIS_TO_TAIL points toward the TAIL; nozzle dir = its negation.
 * See agent-handoff/04-laser-asset-measurements.md before changing these.
 */
const BARREL_AXIS_TO_TAIL = new THREE.Vector3(0.8901, -0.1178, -0.4403).normalize()
/** Center of the nozzle aperture rim (21-vertex planar fit), world space. */
const NOZZLE_APERTURE = new THREE.Vector3(-1.528, 0.5375, 0.7442)

/**
 * Lengthwise brightness mask for the beam cylinders (v=0 at the muzzle,
 * v=1 at the impact): fades in over the first few cm so the beam doesn't
 * read as a solid rod stabbed out of the tip, and fades out over the last
 * stretch so the impact dot — not a hard cylinder end — terminates it.
 */
function makeBeamGradient(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 2
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  if (ctx) {
    // canvas y=0 is the TOP; with flipY the texture v=0 is the canvas bottom.
    const g = ctx.createLinearGradient(0, canvas.height, 0, 0)
    g.addColorStop(0, '#000000')
    g.addColorStop(0.04, '#ffffff')
    g.addColorStop(0.82, '#c8c8c8')
    g.addColorStop(1, '#000000')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, canvas.width, canvas.height)
  }
  return new THREE.CanvasTexture(canvas)
}

/**
 * Laser pointer viewmodel — the user-supplied GLB model (laser_pointer.glb,
 * meshopt-compressed). The flashlight/laser swap is STRICT: the pointer's
 * viewmodel group mounts under the camera only after the flashlight has
 * unmounted, and unmounts itself once it settles below view on the way back.
 * The beam is a thin two-layer emissive line (bright core inside a faint
 * halo) running from the model's nozzle to the surface under the crosshair,
 * with a soft radial-glow dot at the impact point. While equipped, the
 * whole device aims along the beam every frame — barrel and beam are
 * always collinear, even when aiming steeply up or down.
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
    opacity: 0.9,
    map: makeBeamGradient(),
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    // Emissive light is not fogged: a 25 m shot back into the corridor must
    // stay crisp red, not wash out toward the fog colour.
    fog: false
  })
  const beamGlowMaterial = new THREE.MeshBasicMaterial({
    color: 0xff2018,
    transparent: true,
    opacity: 0.16,
    map: beamMaterial.map,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false
  })
  materials.push(bodyMaterial, tipMaterial, beamMaterial, beamGlowMaterial)
  if (beamMaterial.map) textures.push(beamMaterial.map)

  // Emissive tip anchor for the beam origin (placed at the normalized front).
  const tipAnchor = new THREE.Object3D()
  tipAnchor.position.z = -0.085
  group.add(tipAnchor)

  // -------------------------------------------------------------------------
  // Device model: the user-supplied GLB, loaded asynchronously. Orientation
  // is derived from the loaded bbox — the model's LONGEST axis maps onto the
  // beam axis (-z), whichever axis that is, so it never reads tilted.
  // -------------------------------------------------------------------------
  const isTest = isTestEnv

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

        // Orient the MEASURED barrel axis onto the beam (-z), nozzle first,
        // keeping the model's +Y side (label/clip) facing up. Rows of R:
        // [-right, up, -nozzleDir] — a proper rotation (det +1).
        const nozzleDir = BARREL_AXIS_TO_TAIL.clone().negate()
        const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), nozzleDir).normalize()
        const up = new THREE.Vector3().crossVectors(nozzleDir, right).normalize()
        const rot = new THREE.Matrix4().set(
          -right.x, -right.y, -right.z, 0,
          up.x, up.y, up.z, 0,
          -nozzleDir.x, -nozzleDir.y, -nozzleDir.z, 0,
          0, 0, 0, 1
        )
        const oriented = new THREE.Group()
        oriented.quaternion.setFromRotationMatrix(rot)
        oriented.add(model)
        group.add(oriented)
        // Beam origin = the actual nozzle aperture, not a bbox guess.
        tipAnchor.position
          .copy(NOZZLE_APERTURE)
          .sub(center)
          .multiplyScalar(scale)
          .applyQuaternion(oriented.quaternion)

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

  // Thin core + faint halo. Real pointers read as a hairline with a whisper
  // of scatter — the old 6mm/13mm rods looked like lightsabers.
  const beamGeo = new THREE.CylinderGeometry(0.0022, 0.0022, 1, 6, 1, true)
  beamGeo.translate(0, 0.5, 0) // pivot at the base: scale.z = beam length
  beamGeo.rotateX(Math.PI / 2) // base at origin, body along +z (lookAt aims +z)
  geometries.push(beamGeo)
  const beam = new THREE.Mesh(beamGeo, beamMaterial)
  beam.visible = false
  beam.castShadow = false
  beamGroup.add(beam)

  const beamGlowGeo = new THREE.CylinderGeometry(0.006, 0.006, 1, 6, 1, true)
  beamGlowGeo.translate(0, 0.5, 0)
  beamGlowGeo.rotateX(Math.PI / 2)
  geometries.push(beamGlowGeo)
  const beamGlow = new THREE.Mesh(beamGlowGeo, beamGlowMaterial)
  beamGlow.visible = false
  beamGlow.castShadow = false
  beamGroup.add(beamGlow)

  // Impact dot: one soft radial sprite (white-hot core -> red -> nothing).
  // The old hard surface disc read as a stuck-on sticker; bloom now does
  // the glow. depthTest stays ON so the dot never shines through objects.
  const dotCanvas = document.createElement('canvas')
  dotCanvas.width = 64
  dotCanvas.height = 64
  const dctx = dotCanvas.getContext('2d')
  if (dctx) {
    const grad = dctx.createRadialGradient(32, 32, 1, 32, 32, 30)
    grad.addColorStop(0, 'rgba(255, 246, 238, 1)')
    grad.addColorStop(0.12, 'rgba(255, 130, 90, 0.9)')
    grad.addColorStop(0.35, 'rgba(255, 60, 40, 0.38)')
    grad.addColorStop(0.7, 'rgba(255, 45, 32, 0.1)')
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
    fog: false
  })
  materials.push(dotSpriteMaterial)
  const dotSprite = new THREE.Sprite(dotSpriteMaterial)
  dotSprite.scale.setScalar(0.035)
  dotSprite.visible = false
  beamGroup.add(dotSprite)

  // RED LIGHT EMISSION: real point lights ride the beam — a strong one at the
  // impact point and a softer fill along the barrel — so the laser paints its
  // surroundings red. They stay in the graph permanently with intensity 0 when
  // idle: toggling visibility would recompile every shader on first equip.
  const impactLight = new THREE.PointLight(0xff2a24, 0, 1.15, 2)
  impactLight.name = 'laser-impact-light'
  const beamLight = new THREE.PointLight(0xff2a24, 0, 2.0, 2)
  beamLight.name = 'laser-beam-light'
  beamGroup.add(impactLight, beamLight)

  const raycaster = new THREE.Raycaster()
  raycaster.far = BEAM_RANGE
  const CENTER = new THREE.Vector2(0, 0)
  const tipWorld = new THREE.Vector3()
  const endPoint = new THREE.Vector3()
  // Scratch for aiming the device along the beam (no per-frame allocation).
  const aimMat = new THREE.Matrix4()
  const aimQuat = new THREE.Quaternion()
  const camQuat = new THREE.Quaternion()
  const tiltQuat = new THREE.Quaternion()
  const X_AXIS = new THREE.Vector3(1, 0, 0)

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
    group.visible = equipped01 > 0.01

    if (equipped01 < 0.6) {
      group.rotation.set(-0.7 * (1 - equipped01), 0, 0)
      beam.visible = false
      beamGlow.visible = false
      dotSprite.visible = false
      hoveredBoxIndex = null
      impactLight.intensity = 0
      beamLight.intensity = 0
      return null
    }

    // Aim from the camera center (crosshair-accurate).
    camera.updateMatrixWorld()
    raycaster.setFromCamera(CENTER, camera)
    const hits = raycaster.intersectObjects(rayTargets, false)
    const hit = hits.length > 0 ? hits[0] : null
    endPoint.copy(raycaster.ray.origin).addScaledVector(raycaster.ray.direction, BEAM_RANGE)
    if (hit) endPoint.copy(hit.point)

    // Point the device itself along the beam: barrel and beam stay
    // collinear even when aiming steeply up/down. (The old fixed pose kept
    // the barrel horizontal while the beam angled away from the nozzle.)
    tipAnchor.getWorldPosition(tipWorld)
    aimMat.lookAt(tipWorld, endPoint, camera.up)
    aimQuat.setFromRotationMatrix(aimMat)
    camera.getWorldQuaternion(camQuat)
    group.quaternion.copy(camQuat).invert().multiply(aimQuat)
    // Residual raise-tilt from the equip animation, faded out at full equip.
    const raiseTilt = -0.7 * (1 - equipped01)
    if (raiseTilt !== 0) {
      tiltQuat.setFromAxisAngle(X_AXIS, raiseTilt)
      group.quaternion.multiply(tiltQuat)
    }
    // Beam origin follows the freshly aimed nozzle.
    tipAnchor.getWorldPosition(tipWorld)

    // Both beam layers (bright core + faint halo) stretch tip -> end point.
    const beamLen = Math.max(endPoint.distanceTo(tipWorld), 0.01)
    for (const layer of [beam, beamGlow]) {
      layer.visible = true
      layer.position.copy(tipWorld)
      layer.scale.set(1, 1, beamLen)
      layer.lookAt(endPoint)
    }

    // Soft glow dot just off the struck surface — no hard disc.
    if (hit) {
      const normal = hit.face
        ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld)
        : new THREE.Vector3(0, 1, 0)
      dotSprite.visible = true
      dotSprite.position.copy(hit.point).addScaledVector(normal, 0.015)
      // Red spill onto the surface: bright at the impact, softer along the beam.
      impactLight.position.copy(hit.point).addScaledVector(normal, 0.05)
      impactLight.intensity = 1.15
      beamLight.position.copy(tipWorld).lerp(endPoint, 0.5)
      beamLight.intensity = 0.4
      const onBox = typeof hit.object.userData.boxIndex === 'number'
      const rawSocial = hit.object.userData.socialIndex
      const socialIndex = typeof rawSocial === 'number' ? rawSocial : null
      dotSprite.scale.setScalar(onBox || socialIndex !== null ? 0.07 : 0.05)
      const boxIndex = onBox ? (hit.object.userData.boxIndex as number) : null
      hoveredBoxIndex = boxIndex
      return { boxIndex, socialIndex, point: hit.point.clone(), distance: hit.distance }
    }
    dotSprite.visible = false
    hoveredBoxIndex = null
    // Aiming into the void: the beam itself still glows, the impact does not.
    impactLight.intensity = 0
    beamLight.position.copy(tipWorld).lerp(endPoint, 0.5)
    beamLight.intensity = 0.18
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
