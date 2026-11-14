import * as THREE from 'three'
import { flashlightConfig } from '~/config/three/flashlight.config'

export interface LaserAimResult {
  /** Index of the hovered room box, or null when aiming at shell/void. */
  boxIndex: number | null
  point: THREE.Vector3
  distance: number
}

export interface LaserPointerRig {
  group: THREE.Group
  /** Raises the pointer into view / lowers it out (flashlight swap). */
  setEquipped: (equipped: boolean) => void
  /**
   * Per-frame: damp the equip animation, aim from the camera center, place
   * the beam + dot, and report which room box (if any) is under the dot.
   */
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
/** Equip raise amount (meters) — mirrors the flashlight's holster drop. */
const EQUIP_DROP = 0.34

/**
 * Laser pointer viewmodel — the flashlight's counterpart in the bright room.
 * Equipping damps it up from below the screen while the flashlight drops
 * away; the beam is a thin emissive cylinder from the pointer tip to the
 * first surface under the camera's crosshair, with an emissive dot at the
 * hit. Raycasting against room crates gives the hover target for feedback
 * and click-to-read.
 */
export function createLaserPointer(): LaserPointerRig {
  const group = new THREE.Group()
  group.name = 'laser-pointer'

  const geometries: THREE.BufferGeometry[] = []
  const materials: THREE.Material[] = []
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
    color: 0xff3a30,
    transparent: true,
    opacity: 0.8,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  })
  const dotMaterial = new THREE.MeshBasicMaterial({
    color: 0xff4a3a,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  })
  materials.push(bodyMaterial, tipMaterial, beamMaterial, dotMaterial)

  // Pointer body — a slim pen-like cylinder held like a pen.
  const bodyGeo = new THREE.CylinderGeometry(0.012, 0.014, 0.15, 12).rotateX(Math.PI / 2)
  const gripGeo = new THREE.CylinderGeometry(0.0145, 0.0145, 0.045, 12).rotateX(Math.PI / 2)
  const tipGeo = new THREE.CylinderGeometry(0.008, 0.012, 0.02, 12).rotateX(Math.PI / 2)
  const clipGeo = box(0.004, 0.02, 0.06)
  geometries.push(bodyGeo, gripGeo, tipGeo, clipGeo)

  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, z: number): THREE.Mesh => {
    const mesh = new THREE.Mesh(geo, mat)
    mesh.position.z = z
    mesh.castShadow = false
    mesh.receiveShadow = false
    group.add(mesh)
    return mesh
  }
  add(bodyGeo, bodyMaterial, 0.02)
  add(gripGeo, bodyMaterial, -0.055)
  add(tipGeo, tipMaterial, -0.095)
  add(clipGeo, bodyMaterial, 0.07)

  // Emissive tip anchor for the beam origin.
  const tipAnchor = new THREE.Object3D()
  tipAnchor.position.z = -0.1
  group.add(tipAnchor)

  // Beam: a unit-height cylinder stretched along the aim ray.
  const beamGeo = new THREE.CylinderGeometry(0.0016, 0.0016, 1, 6, 1, true)
  beamGeo.translate(0, 0.5, 0) // pivot at the base: scale.y = beam length
  beamGeo.rotateX(Math.PI / 2) // base at origin, body along -z
  geometries.push(beamGeo)
  const beam = new THREE.Mesh(beamGeo, beamMaterial)
  beam.visible = false
  beam.castShadow = false
  group.add(beam)

  // Hit dot: a small emissive disc placed on the surface.
  const dotGeo = new THREE.CircleGeometry(0.013, 12)
  geometries.push(dotGeo)
  const dot = new THREE.Mesh(dotGeo, dotMaterial)
  dot.visible = false
  dot.castShadow = false
  group.add(dot)

  const raycaster = new THREE.Raycaster()
  raycaster.far = BEAM_RANGE
  const CENTER = new THREE.Vector2(0, 0)


  let equipped = false
  let equipped01 = 0
  let hoveredBoxIndex: number | null = null

  function setEquipped(next: boolean): void {
    equipped = next
  }

  function update(
    dt: number,
    camera: THREE.Camera,
    rayTargets: THREE.Object3D[]
  ): LaserAimResult | null {
    equipped01 = THREE.MathUtils.damp(equipped01, equipped ? 1 : 0, 8, dt)
    if (Math.abs(equipped01 - (equipped ? 1 : 0)) < 0.001) equipped01 = equipped ? 1 : 0

    // Equip animation: rises from below the screen as the flashlight drops.
    group.position.y = flashlightConfig.handOffset.y - EQUIP_DROP * (1 - equipped01)
    group.rotation.x = -0.7 * (1 - equipped01)
    group.visible = equipped01 > 0.01

    if (equipped01 < 0.6) {
      beam.visible = false
      dot.visible = false
      hoveredBoxIndex = null
      return null
    }

    // Aim from the camera center (crosshair-accurate).
    raycaster.setFromCamera(CENTER, camera)
    const hits = raycaster.intersectObjects(rayTargets, false)
    const hit = hits.length > 0 ? hits[0] : null
    const tipWorld = tipAnchor.getWorldPosition(new THREE.Vector3())
    const endPoint = hit
      ? hit.point.clone()
      : raycaster.ray.origin.clone().addScaledVector(raycaster.ray.direction, BEAM_RANGE)

    // Beam from the pointer tip to the end point.
    const toEnd = endPoint.clone().sub(tipWorld)
    beam.visible = true
    beam.position.copy(tipWorld)
    beam.scale.set(1, 1, Math.max(toEnd.length(), 0.01))
    beam.lookAt(endPoint)

    // Dot on the surface, slightly lifted along the hit normal.
    if (hit) {
      const normal = hit.face
        ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld)
        : new THREE.Vector3(0, 1, 0)
      dot.visible = true
      dot.position.copy(hit.point).addScaledVector(normal, 0.004)
      dot.lookAt(hit.point.clone().add(normal))
      const onBox = typeof hit.object.userData.boxIndex === 'number'
      dot.scale.setScalar(onBox ? 1.6 : 1)
      const boxIndex = onBox ? (hit.object.userData.boxIndex as number) : null
      hoveredBoxIndex = boxIndex
      return { boxIndex, point: hit.point.clone(), distance: hit.distance }
    }
    dot.visible = false
    hoveredBoxIndex = null
    return null
  }

  function dispose(): void {
    for (const g of geometries) g.dispose()
    for (const m of materials) m.dispose()
  }

  return {
    group,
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
