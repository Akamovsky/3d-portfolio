import * as THREE from 'three'
import type { WindowLayout } from '~/utils/three/layout/windowLayout'
import type { WindowSeriesConfig } from '~~/content/windows'
import type { CollisionBox } from '~/utils/three/collision'
import { bakeUVs } from './textures'

/**
 * Wallpapered second-hallway window zone: continuous sill/lintel bands plus
 * full-height piers between and beside the window openings, all sharing the
 * room wall material with physical-scale UVs.
 */
export function createWindowWallSegments(params: {
  windowLayout: WindowLayout
  windowsLayoutConfig: WindowSeriesConfig
  wallMaterial: THREE.Material
  tileHeight: number
  wallTilesY: number
  hall2NorthFaceZ: number
  roomHeight: number
  wallThickness: number
}): { group: THREE.Group; collisionBoxes: CollisionBox[] } {
  const {
    windowLayout,
    windowsLayoutConfig,
    wallMaterial,
    tileHeight,
    wallTilesY,
    hall2NorthFaceZ,
    roomHeight,
    wallThickness
  } = params
  const t = wallThickness
  const collisionBoxes: CollisionBox[] = []

  const hall2WindowWallGroup = new THREE.Group()
  hall2WindowWallGroup.name = 'hall2-window-walls'

  const northWallZ = hall2NorthFaceZ - t / 2
  const zoneLen = windowLayout.zoneStartX - windowLayout.zoneEndX
  const zoneMidX = (windowLayout.zoneStartX + windowLayout.zoneEndX) / 2
  const edgePierW = (windowsLayoutConfig.pitch - windowsLayoutConfig.windowWidth) / 2
  const internalPierW = windowsLayoutConfig.pitch - windowsLayoutConfig.windowWidth

  // Continuous sill band (floor → sill height) — also the zone's collision footprint
  const sillGeo = new THREE.BoxGeometry(zoneLen, windowLayout.sillY, t)
  bakeUVs(
    sillGeo,
    zoneLen / tileHeight,
    windowLayout.sillY / tileHeight,
    0,
    0
  )
  const sillBand = new THREE.Mesh(sillGeo, wallMaterial)
  sillBand.position.set(zoneMidX, windowLayout.sillY / 2, northWallZ)
  sillBand.receiveShadow = true
  hall2WindowWallGroup.add(sillBand)

  // Continuous lintel band (head height → ceiling)
  const lintelGeo = new THREE.BoxGeometry(zoneLen, roomHeight - windowLayout.headY, t)
  bakeUVs(
    lintelGeo,
    zoneLen / tileHeight,
    (roomHeight - windowLayout.headY) / tileHeight,
    0,
    windowLayout.headY / tileHeight
  )
  const lintelBand = new THREE.Mesh(lintelGeo, wallMaterial)
  lintelBand.position.set(zoneMidX, (roomHeight + windowLayout.headY) / 2, northWallZ)
  lintelBand.receiveShadow = true
  hall2WindowWallGroup.add(lintelBand)

  // Full-height piers: east edge, between each pair of windows, west edge
  const zonePiers: Array<{ x: number; w: number }> = [
    { x: windowLayout.zoneStartX - edgePierW / 2, w: edgePierW }
  ]
  for (let i = 0; i < windowLayout.count - 1; i++) {
    const pierLeft = windowLayout.windowCentersX[i]
    const pierRight = windowLayout.windowCentersX[i + 1]
    if (pierLeft === undefined || pierRight === undefined) continue
    zonePiers.push({
      x: (pierLeft + pierRight) / 2,
      w: internalPierW
    })
  }
  if (windowLayout.count > 0) {
    zonePiers.push({ x: windowLayout.zoneEndX + edgePierW / 2, w: edgePierW })
  }
  for (const pier of zonePiers) {
    const pierGeo = new THREE.BoxGeometry(pier.w, roomHeight, t)
    bakeUVs(pierGeo, pier.w / tileHeight, wallTilesY)
    const pierMesh = new THREE.Mesh(pierGeo, wallMaterial)
    pierMesh.position.set(pier.x, roomHeight / 2, northWallZ)
    pierMesh.receiveShadow = true
    hall2WindowWallGroup.add(pierMesh)
  }

  // One collision strip spans the whole zone at the player's movement level
  collisionBoxes.push({
    minX: windowLayout.zoneEndX,
    maxX: windowLayout.zoneStartX,
    minZ: hall2NorthFaceZ - t,
    maxZ: hall2NorthFaceZ,
    section: 'hall2'
  })

  return { group: hall2WindowWallGroup, collisionBoxes }
}
