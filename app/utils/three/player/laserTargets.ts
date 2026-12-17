import * as THREE from 'three'

/**
 * True when a mesh is a solid visual surface the laser beam should stop on.
 *
 * Purely clear films and decal-like overlays pass instead:
 * - the window glass pane (opacity 0, depthWrite off) — a dot stopped on an
 *   invisible sheet in front of the stars read as the laser missing;
 * - window title plaques, the TV badge and picture glazing (transparent,
 *   depthWrite off) — their solid wall/frame/painting behind is the target.
 * Visible smoked glass (the hall door panes, opacity ~0.8) is still solid.
 */
function blocksLaser(mesh: THREE.Mesh): boolean {
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
  if (mats.length === 0) return false
  return mats.some((raw) => {
    const mat = raw as
      | (THREE.Material & { transparent?: boolean; opacity?: number; depthWrite?: boolean })
      | undefined
    if (!mat) return false
    if (mat.transparent !== true) return true
    if (mat.depthWrite === false) return false
    return (mat.opacity ?? 1) >= 0.5
  })
}

/**
 * Builds the laser's raycast target list from every solid mesh in the stage.
 *
 * The old hand-assembled list traversed only `room.group` + `hallDoor.group`
 * after `createStageEnvironment` had already re-parented the gallery corridor
 * shell (floor, ceiling, south wall, window-wall piers) and the window props
 * into their streaming sections — so holding the laser in the doorway band
 * and aiming back into the corridor let the beam run its full range with no
 * impact dot. Traversing the stage root sees every section regardless of
 * where streaming moved it.
 *
 * `exclude` carries per-object opt-outs: the paper sheet (a held page floats
 * in front of the camera and must never eat the beam).
 */
export function collectLaserTargets(
  root: THREE.Object3D,
  exclude: ReadonlySet<THREE.Object3D> = new Set()
): THREE.Mesh[] {
  const targets: THREE.Mesh[] = []
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh
    if (!mesh.isMesh) return
    if (exclude.has(mesh)) return
    if (!blocksLaser(mesh)) return
    targets.push(mesh)
  })
  return targets
}
