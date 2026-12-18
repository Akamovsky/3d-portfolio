import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { createRoom } from '~/utils/three/objects/room/createRoom'
import { createDesk } from '~/utils/three/objects/props/createDesk'
import { environmentConfig } from '~/config/three/environment.config'
import { playerConfig } from '~/config/three/player.config'

describe('scene spatial grounding (real object graph)', () => {
  const room = createRoom()
  const desk = createDesk()

  function worldPos(obj: THREE.Object3D): THREE.Vector3 {
    const box = new THREE.Box3().setFromObject(obj)
    return box.isEmpty() ? new THREE.Vector3() : box.min
  }

  it('desk legs touch the floor exactly (no floating)', () => {
    desk.group.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(desk.group)
    expect(box.min.y).toBeCloseTo(0, 4)
    expect(box.max.y).toBeCloseTo(environmentConfig.desk.height, 4)
  })

  it('desk is inside the room footprint', () => {
    const { room: rc } = environmentConfig
    const box = new THREE.Box3().setFromObject(desk.group)
    expect(box.min.x).toBeGreaterThan(-rc.width / 2)
    expect(box.max.x).toBeLessThan(rc.width / 2)
    expect(box.min.z).toBeGreaterThan(-rc.depth / 2)
    expect(box.max.z).toBeLessThan(rc.depth / 2)
  })

  it('floor is a shadow receiver at y=0 and spans room width as a single texture', () => {
    const floor = room.group.children.find(
      (c) => (c as THREE.Mesh).isMesh && (c as THREE.Mesh).rotation.x === -Math.PI / 2
    ) as THREE.Mesh
    expect(floor).toBeDefined()
    expect(floor.receiveShadow).toBe(true)
    expect(floor.getWorldPosition(new THREE.Vector3()).y).toBe(0)

    // Floor texture: exactly 1.0 across width (no horizontal tiling) and
    // repeats along the length — baked into the geometry's UVs now.
    // (The bright-room floor is excluded: it's a smaller plane and tiles
    // physically at the same plank scale instead of a single-width stretch.)
    const floorMat = floor.material as THREE.MeshStandardMaterial
    if (floorMat.map && floor.name !== 'bright-room-floor') {
      expect(floorMat.map.repeat.x).toBeCloseTo(1.0, 5)
      expect(floorMat.map.repeat.y).toBeCloseTo(1.0, 5)
      const uv = floor.geometry.attributes.uv as THREE.BufferAttribute
      let uMin = Infinity
      let uMax = -Infinity
      let vMin = Infinity
      let vMax = -Infinity
      for (let i = 0; i < uv.count; i++) {
        uMin = Math.min(uMin, uv.getX(i))
        uMax = Math.max(uMax, uv.getX(i))
        vMin = Math.min(vMin, uv.getY(i))
        vMax = Math.max(vMax, uv.getY(i))
      }
      expect(uMax - uMin).toBeCloseTo(1.0, 4) // single texture across width
      expect(vMax - vMin).toBeGreaterThan(1.0) // repeats along the length
    }
  })

  it('walls repeat textures at natural scale without stretching', () => {
    // Find all wall meshes (BoxGeometry). Tiling is baked into each wall's
    // UVs: complete integer tiles vertically and balanced repeats per meter.
    const wallMeshes = room.group.children.filter(
      (c) => (c as THREE.Mesh).isMesh && (c as THREE.Mesh).geometry instanceof THREE.BoxGeometry
    ) as THREE.Mesh[]
    expect(wallMeshes.length).toBeGreaterThan(0)

    for (const wall of wallMeshes) {
      const mat = wall.material as THREE.MeshStandardMaterial
      if (mat.map) {
        // All walls share the same texture instance at repeat (1,1)
        expect(mat.map.repeat.x).toBeCloseTo(1.0, 5)
        expect(mat.map.repeat.y).toBeCloseTo(1.0, 5)

        const geo = wall.geometry as THREE.BoxGeometry
        const uv = geo.attributes.uv as THREE.BufferAttribute
        let uMin = Infinity
        let uMax = -Infinity
        let vMin = Infinity
        let vMax = -Infinity
        for (let i = 0; i < uv.count; i++) {
          uMin = Math.min(uMin, uv.getX(i))
          uMax = Math.max(uMax, uv.getX(i))
          vMin = Math.min(vMin, uv.getY(i))
          vMax = Math.max(vMax, uv.getY(i))
        }
        const uExtent = uMax - uMin
        const vExtent = vMax - vMin

        // Partial wall bands (e.g. the doorway header) bake at physical scale
        // but cannot carry the floor→ceiling 3-tile run — only require a
        // non-empty, correctly-scaled bake for them.
        if (wall.userData.wallBand === true) {
          expect(uExtent).toBeGreaterThan(0)
          const tile = environmentConfig.room.height / 3
          expect(Math.abs(uExtent / Math.max(geo.parameters.width, geo.parameters.depth) - 1 / tile)).toBeLessThan(0.1)
          continue
        }

        // Complete whole tiles in both dimensions
        expect(uExtent).toBeGreaterThan(0)
        expect(Number.isInteger(Math.round(uExtent))).toBe(true)
        expect(Math.round(vExtent)).toBe(3) // exactly 3 tiles floor → ceiling

        // Balanced repeats per meter in both dimensions (zero stretching)
        const length = Math.max(geo.parameters.width, geo.parameters.depth)
        const height = geo.parameters.height
        const repeatsPerMeterX = uExtent / length
        const repeatsPerMeterY = vExtent / height
        expect(Math.abs(repeatsPerMeterX - repeatsPerMeterY)).toBeLessThan(0.1)
      }
    }
  })

  it('desk and legs are shadow casters and receivers', () => {
    desk.group.traverse((obj) => {
      const mesh = obj as THREE.Mesh
      if (mesh.isMesh) {
        expect(mesh.castShadow).toBe(true)
        expect(mesh.receiveShadow).toBe(true)
      }
    })
  })

  it('paper rests in contact with the desk surface (gap ≈ 2mm, above normalBias)', () => {
    const gap = environmentConfig.paper.position.y - environmentConfig.desk.height
    expect(gap).toBeGreaterThanOrEqual(0)
    expect(gap).toBeCloseTo(0.002, 4)
  })

  it('paper stays within the desk footprint', () => {
    const { paper, desk: dc } = environmentConfig
    expect(Math.abs(paper.position.x - dc.position.x)).toBeLessThan(dc.width / 2 - paper.width / 2)
    expect(Math.abs(paper.position.z - dc.position.z)).toBeLessThan(dc.depth / 2 - paper.depth / 2)
  })

  it('player spawns behind the desk, paper within immediate reach ahead', () => {
    const { spawn, paper, room } = environmentConfig
    // Character behind the desk: spawn between the desk and the first wall,
    // with the paper on the desktop ahead of them (and inside interaction range).
    expect(spawn.position.z).toBeGreaterThan(paper.position.z)
    expect(spawn.position.z).toBeLessThan(room.depth / 2)
    const reach = Math.hypot(
      spawn.position.x - paper.position.x,
      spawn.position.z - paper.position.z
    )
    expect(reach).toBeLessThanOrEqual(environmentConfig.paper.interactionRange)
  })

  it('desk does not overlap the player spawn position (no clipping)', () => {
    const { spawn, desk: dc } = environmentConfig
    const dist = Math.hypot(
      spawn.position.x - dc.position.x,
      spawn.position.z - dc.position.z
    )
    expect(dist).toBeGreaterThan(dc.depth / 2 + playerConfig.playerRadius)
  })
})
