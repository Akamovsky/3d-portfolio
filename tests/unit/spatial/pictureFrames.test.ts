import { afterEach, describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { createPictureFrames } from '~/utils/three/objects/props/createPictureFrames'
import { skillsConfig, filterEnabledSkills, type SkillItem } from '~~/content/skills'
import { environmentConfig } from '~/config/three/environment.config'
import { QUALITY_STORAGE_KEY } from '~/config/three/quality.config'
import { resetQualityState, setQualitySetting } from '~/stores/qualityState'

afterEach(() => {
  try {
    window.localStorage.removeItem(QUALITY_STORAGE_KEY)
  } catch {
    // jsdom storage may be unavailable
  }
  resetQualityState()
})

describe('picture frames & overhead fluorescent light (opposite wall)', () => {
  it('dynamically matches the count of configured tech stacks', () => {
    const defaultRig = createPictureFrames()
    expect(defaultRig.frames).toHaveLength(filterEnabledSkills(skillsConfig).length)
    expect(defaultRig.frames).toHaveLength(30)

    // Test dynamic scaling with 3 items (1 row x 3 cols)
    const customThree: SkillItem[] = [
      { id: 'react', name: 'React', category: 'UI', color: '#61dafb', description: 'Components' },
      { id: 'python', name: 'Python', category: 'BACKEND', color: '#3776ab', description: 'Data & APIs' },
      { id: 'docker', name: 'Docker', category: 'DEVOPS', color: '#2496ed', description: 'Containers' }
    ]
    const rig3 = createPictureFrames(customThree)
    expect(rig3.frames).toHaveLength(3)
    expect(rig3.grid.rows).toBe(1)
    expect(rig3.grid.cols).toBe(3)

    // Test dynamic scaling with 7 items (3 rows x 3 cols)
    const customSeven: SkillItem[] = [
      ...customThree,
      { id: 'go', name: 'Go', category: 'SYSTEMS', color: '#00add8', description: 'Concurrency' },
      { id: 'rust', name: 'Rust', category: 'PERFORMANCE', color: '#dea584', description: 'Memory Safety' },
      { id: 'graphql', name: 'GraphQL', category: 'API', color: '#e10098', description: 'Query Language' },
      { id: 'redis', name: 'Redis', category: 'CACHE', color: '#dc382d', description: 'In-Memory Store' }
    ]
    const rig7 = createPictureFrames(customSeven)
    expect(rig7.frames).toHaveLength(7)
    expect(rig7.grid.rows).toBe(3)
    expect(rig7.grid.cols).toBe(3)
  })

  it('handles empty config gracefully', () => {
    const emptyRig = createPictureFrames([])
    expect(emptyRig.frames).toHaveLength(0)
    expect(emptyRig.grid.rows).toBe(0)
    expect(emptyRig.grid.cols).toBe(0)
  })

  it('skips skills marked enabled: false', () => {
    const withDisabled: SkillItem[] = [
      { id: 'vue', name: 'Vue.js', category: 'FRONTEND', color: '#42b883', description: 'UI', enabled: true },
      { id: 'react', name: 'React', category: 'FRONTEND', color: '#61dafb', description: 'UI', enabled: false },
      { id: 'docker', name: 'Docker', category: 'DEVOPS', color: '#2496ed', description: 'Containers', enabled: true }
    ]
    const rig = createPictureFrames(withDisabled)
    expect(rig.frames).toHaveLength(2)
    expect(rig.frames.map((f) => f.item.id)).toEqual(['vue', 'docker'])
    expect(rig.grid.cols).toBe(2)
    rig.dispose()
  })

  it('fits the full 30-poster wall inside the room without overlapping', () => {
    const rig = createPictureFrames()
    const { room } = environmentConfig
    expect(rig.frames).toHaveLength(30)
    const boxes = rig.frames.map((frame) => {
      frame.group.updateMatrixWorld(true)
      return new THREE.Box3().setFromObject(frame.group)
    })
    for (const box of boxes) {
      expect(box.min.x).toBeGreaterThan(-room.width / 2)
      expect(box.max.x).toBeLessThan(room.width / 2)
      expect(box.min.y).toBeGreaterThan(0)
      expect(box.max.y).toBeLessThan(room.height - 0.05) // clears the fluorescent fixture
    }
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i]!
        const b = boxes[j]!
        const overlapX = a.min.x < b.max.x - 1e-4 && a.max.x > b.min.x + 1e-4
        const overlapY = a.min.y < b.max.y - 1e-4 && a.max.y > b.min.y + 1e-4
        expect(overlapX && overlapY).toBe(false)
      }
    }
    rig.dispose()
  })

  it('mounts frames on the opposite end wall facing straight down the corridor', () => {
    const rig = createPictureFrames()
    const { room } = environmentConfig

    // Opposite end wall inner face is at z = -room.depth / 2 (-7.00m)
    const expectedWallZ = -room.depth / 2

    for (const frame of rig.frames) {
      // Positioned flush along the opposite end wall
      expect(frame.group.position.z).toBeCloseTo(expectedWallZ, 1)
      expect(frame.group.position.z).toBeGreaterThan(expectedWallZ - 0.05)
      expect(frame.group.position.z).toBeLessThan(0) // Far end wall (opposite the spawn at z > 0)

      // Centered within room width boundaries (-2.0m to +2.0m)
      expect(frame.group.position.x).toBeGreaterThan(-room.width / 2 + 0.3)
      expect(frame.group.position.x).toBeLessThan(room.width / 2 - 0.3)

      // Inside the wall height (from above the skirting to below the fixture)
      expect(frame.group.position.y).toBeGreaterThan(0.2)
      expect(frame.group.position.y).toBeLessThan(room.height - 0.1)

      // Facing straight into the corridor (+z direction towards spawn/desk)
      expect(frame.group.rotation.y).toBeCloseTo(0, 4)
    }
  })

  it('organizes frames in a structured grid layout across the wall', () => {
    const rig = createPictureFrames()
    const enabledCount = filterEnabledSkills(skillsConfig).length
    // Structural contract (count-agnostic): the grid covers every frame,
    // rows = ceil(count / cols), full rows hold `cols` frames except the last.
    expect(rig.grid.cols).toBeGreaterThan(0)
    expect(rig.grid.rows).toBe(Math.ceil(enabledCount / rig.grid.cols))

    const rows = Array.from({ length: rig.grid.rows }, (_, r) =>
      rig.frames.filter((f) => f.row === r)
    )
    expect(rows.reduce((sum, row) => sum + row.length, 0)).toBe(enabledCount)
    expect(rows[0]).toHaveLength(rig.grid.cols)

    // Top row is higher than bottom row
    expect(rows[0]![0]!.group.position.y).toBeGreaterThan(
      rows[rows.length - 1]![0]!.group.position.y
    )

    // Columns are ordered horizontally from left to right in every row
    for (const row of rows) {
      for (let c = 1; c < row.length; c++) {
        expect(row[c]!.group.position.x).toBeGreaterThan(row[c - 1]!.group.position.x)
      }
    }
  })

  it('completely removes LED backlights from behind all picture frames', () => {
    const rig = createPictureFrames()

    for (const frame of rig.frames) {
      // Frames must no longer have any wall glow plane or led strip meshes
      expect('wallGlowMesh' in frame).toBe(false)
      expect('ledStripMesh' in frame).toBe(false)

      // Poster artwork has zero emissive light
      expect(frame.posterMaterial.emissive.getHex()).toBe(0)

      // Children only consist of frame backplate, 4 metal border bars, poster, and glass
      const childMeshes = frame.group.children.filter((c) => (c as THREE.Mesh).isMesh)
      expect(childMeshes.length).toBe(7) // 1 backplate + 4 borders + 1 poster + 1 glass
    }
  })

  it('includes sleek outer frames and anti-glare glass panes with zero specular washout', () => {
    const rig = createPictureFrames()

    for (const frame of rig.frames) {
      // 1. Anti-glare glass cover pane
      expect(frame.glassMesh).toBeDefined()
      expect(frame.glassMaterial).toBeDefined()
      expect(frame.glassMaterial.isMeshLambertMaterial).toBe(true)
      expect(frame.glassMaterial.transparent).toBe(true)
      expect(frame.glassMaterial.opacity).toBeLessThan(0.25)
      expect(frame.glassMaterial.depthWrite).toBe(false)

      // 2. Poster artwork underneath glass
      expect(frame.posterMesh).toBeDefined()
      expect(frame.posterMaterial.isMeshLambertMaterial).toBe(true)

      // Glass sits slightly in front of the poster (local z)
      expect(frame.glassMesh.position.z).toBeGreaterThan(frame.posterMesh.position.z)
    }
  })

  it('installs overhead linear fluorescent light (mehtabi) using segment lights architecture', () => {
    const rig = createPictureFrames()
    const { room } = environmentConfig
    const fluo = rig.fluorescent

    expect(fluo).toBeDefined()
    expect(fluo.fixtureGroup).toBeDefined()
    expect(fluo.tubeMesh).toBeDefined()
    expect(fluo.segmentLights).toBeDefined()
    // Four segment lights spread evenly across the 3.6m fixture.
    expect(fluo.segmentLights.length).toBe(4)

    // Mounted at the top junction where the opposite wall meets the ceiling
    expect(fluo.fixtureGroup.position.y).toBeCloseTo(room.height - 0.05, 2)
    expect(fluo.fixtureGroup.position.z).toBeCloseTo(-room.depth / 2 + 0.045, 2)

    // Runs across almost the entire width of the opposite wall (room width = 4.0m)
    const casingGeo = fluo.casingMesh.geometry as THREE.BoxGeometry
    expect(casingGeo.parameters.width).toBeGreaterThanOrEqual(3.5)
    expect(casingGeo.parameters.width).toBeLessThanOrEqual(room.width)

    // Contains full-length linear fluorescent tube
    const tubeGeo = fluo.tubeMesh.geometry as THREE.CylinderGeometry
    expect(tubeGeo.parameters.height).toBeGreaterThanOrEqual(3.4)

    // Segment point lights are distributed across the tube. Four lights give a
    // more even spread across the 3.6m fixture than two; TOTAL_INTENSITY is
    // divided by the count, so brightness is unchanged.
    const xPositions = fluo.segmentLights.map((l) => l.position.x)
    expect(fluo.segmentLights.length).toBe(4)
    const minX = Math.min(...xPositions)
    const maxX = Math.max(...xPositions)
    expect(maxX - minX).toBeGreaterThanOrEqual(2.2)

    // Segment lights sit room-ward of the wall plane
    for (const light of fluo.segmentLights) {
      expect(light.isPointLight).toBe(true)
      // Sits just in front of the tube, inside the casing footprint. It used to
      // be pushed 0.30m into the room, which washed the wall and frame faces
      // from the front and produced a redundant cast behind the frames.
      expect(light.position.z).toBeGreaterThan(0.05)
      expect(light.position.z).toBeLessThan(0.2)
      expect(light.castShadow).toBe(false)
      expect(light.distance).toBeGreaterThanOrEqual(4.0)
    }
  })

  it('keeps fluorescent light completely OFF when neon arrow is off', () => {
    const rig = createPictureFrames()
    rig.update('off', 0, 0.016)

    expect(rig.fluorescent.tubeMaterial.emissiveIntensity).toBe(0)
    for (const light of rig.fluorescent.segmentLights) {
      expect(light.intensity).toBe(0)
      expect(light.visible).toBe(false)
    }
  })

  it('illuminates real downward light across the wall, frames, and floor when neon arrow turns ON', () => {
    const rig = createPictureFrames()

    // Simulate steady ON state
    for (let t = 0; t < 2; t += 0.016) {
      rig.update('on', t, 0.016)
    }

    // Fluorescent tube emits radiant natural white glow
    expect(rig.fluorescent.tubeMaterial.emissiveIntensity).toBeGreaterThan(0.8)
    expect(rig.fluorescent.tubeMaterial.emissive.getHex()).toBe(0xffc873) // vintage incandescent

    // Segment point lights emit real light into the scene with calibrated gentle brightness
    for (const light of rig.fluorescent.segmentLights) {
      expect(light.intensity).toBeGreaterThan(1.0)
      expect(light.visible).toBe(true)
    }

    const totalIntensity = rig.fluorescent.segmentLights.reduce((sum, l) => sum + l.intensity, 0)
    expect(totalIntensity).toBeGreaterThan(6.0)
  })

  it('disposes all segment lights and resources cleanly without errors', () => {
    const rig = createPictureFrames()
    expect(() => rig.dispose()).not.toThrow()
  })

  it('Low tier trims the fixture to two centered lights with Lambert casing and the same total output', () => {
    setQualitySetting('low')
    const rig = createPictureFrames()
    const fluo = rig.fluorescent

    expect(fluo.segmentLights).toHaveLength(2)
    expect(fluo.casingMaterial.isMeshLambertMaterial).toBe(true)
    expect(fluo.tubeMaterial.isMeshLambertMaterial).toBe(true)

    const xs = fluo.segmentLights.map((l) => l.position.x)
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(1.5)
    expect(Math.max(...xs)).toBeLessThanOrEqual(1.0)
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(-1.0)

    for (let t = 0; t < 2; t += 0.016) rig.update('on', t, 0.016)
    const total = fluo.segmentLights.reduce((sum, l) => sum + l.intensity, 0)
    expect(total).toBeGreaterThan(9)
    expect(total).toBeLessThan(11)
    for (const light of fluo.segmentLights) expect(light.visible).toBe(true)
    rig.dispose()
  })
})
