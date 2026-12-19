import * as THREE from 'three'
import { enabledSocialLinks, type SocialLinkItem } from '~~/content/social'
import { isLowGraphics, graphicsAnisotropy } from '~/utils/three/materialQuality'
import type { RoomBoxBounds } from './createRoomBoxes'

interface SocialSign {
  index: number
  link: SocialLinkItem
  mesh: THREE.Mesh
  label: THREE.Mesh
}

export interface SocialSignsRig {
  group: THREE.Group
  signs: SocialSign[]
  /** Meshes the laser ray may hit (each carries `userData.socialIndex`). */
  pickTargets: THREE.Mesh[]
  setHovered: (index: number | null) => void
  update: (dt: number) => void
  dispose: () => void
}

/** Plaque plate: 0.62 × 0.30 m on the west wall. */
const PLATE_W = 0.62
const PLATE_H = 0.3
/** Plate thickness — the plaque reads as a mounted board, not a decal. */
const PLATE_T = 0.012
/** Sits ~2 mm proud of the wall (was 24 mm — the float made it look pasted on). */
const WALL_GAP = 0.002
/** Soft contact-shadow plane between the wall and the plate. */
const AO_GAP = 0.0012
/** Height above the crate row (crates top out at ~0.48 m). */
const SIGN_Y = 2.1
/** Spacing between enabled plaques along the wall. */
const SIGN_PITCH = 0.95
/**
 * Label emissive: the base is low so the ROOM LAMP lights the plaque like a
 * painted board — the old 0.28 uniform glow read as a lit UI sticker. Hover
 * still brightens it (that is interaction feedback, not decoration).
 */
const LABEL_BASE = 0.15
const LABEL_HOVER = 0.95
const TEX_ANISOTROPY = 8
const SOFT_TEX_ANISOTROPY = 2

/** Low-contrast painted-board map: grain + a lit top edge, no flat plastic fill. */
function makeBoardTexture(low = false): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = '#1c1712'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    // Sparse grain so the board is not a perfectly uniform rectangle.
    let seed = 0x9e3779b9
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0
      return seed / 4294967296
    }
    for (let i = 0; i < 2600; i++) {
      const x = rnd() * canvas.width
      const y = rnd() * canvas.height
      const v = 20 + Math.floor(rnd() * 16)
      ctx.fillStyle = `rgba(${v + 6}, ${v + 3}, ${v}, ${0.06 + rnd() * 0.1})`
      ctx.fillRect(x, y, 1 + rnd() * 2, 1)
    }
    // Bevel hint: room light falls from above, so the top edge catches it.
    ctx.fillStyle = 'rgba(120, 108, 88, 0.28)'
    ctx.fillRect(0, 0, canvas.width, 2)
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)'
    ctx.fillRect(0, canvas.height - 2, canvas.width, 2)
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = low ? 4 : graphicsAnisotropy(8, 16)
  return tex
}

/**
 * Soft contact shadow painted onto the wall around the plate: dark core (hidden
 * behind the plate) fading to transparent. This is the ambient occlusion that
 * makes a mounted object sit ON the wall instead of hovering in front of it.
 */
function makeContactShadowTexture(low = false): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = low ? 256 : 512
  canvas.height = low ? 150 : 300
  const k = low ? 0.5 : 1
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const plateW = (PLATE_W / (PLATE_W + 0.16)) * canvas.width
    const plateH = (PLATE_H / (PLATE_H + 0.16)) * canvas.height
    const x = (canvas.width - plateW) / 2
    // Slight downward bias — the room lamp is overhead.
    const y = (canvas.height - plateH) / 2 + canvas.height * 0.012
    ctx.shadowColor = 'rgba(0, 0, 0, 0.9)'
    ctx.shadowBlur = 26 * k
    ctx.shadowOffsetY = 6 * k
    ctx.fillStyle = 'rgba(0, 0, 0, 1)'
    ctx.fillRect(x, y, plateW, plateH)
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = low ? SOFT_TEX_ANISOTROPY : graphicsAnisotropy(8, 16)
  return tex
}

/** Plaque label canvas: dark board, warm title, thin border — matches the room. */
function makePlaqueTexture(label: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 220
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = '#241d14'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.strokeStyle = 'rgba(201, 196, 184, 0.45)'
    ctx.lineWidth = 4
    ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20)
    ctx.fillStyle = '#e8e0cb'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const FONT_STACK = '"Segoe UI", "SF Pro Text", "Helvetica Neue", Arial, sans-serif'
    let size = 64
    ctx.font = `600 ${size}px ${FONT_STACK}`
    while (ctx.measureText(label).width > canvas.width - 90 && size > 30) {
      size -= 2
      ctx.font = `600 ${size}px ${FONT_STACK}`
    }
    ctx.fillText(label, canvas.width / 2, canvas.height / 2 + 2)
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = graphicsAnisotropy(TEX_ANISOTROPY, 16)
  return tex
}

/**
 * Social plaques on the bright room's WEST wall, above the archive crates.
 * One plaque per ENABLED entry in content/social.ts, spaced along the
 * crate row's centre. Each plaque is a laser raycast target carrying
 * `userData.socialIndex` — the laser aim returns it, the tick drives the
 * hover glow + DOM hint, and a click opens the link in a new tab.
 */
export function createSocialSigns(bounds: RoomBoxBounds): SocialSignsRig {
  const group = new THREE.Group()
  group.name = 'social-signs'
  group.userData.dynamic = true // never part of the static matrix bake

  const geometries: THREE.BufferGeometry[] = []
  const materials: THREE.Material[] = []
  const textures: THREE.Texture[] = []
  const signs: SocialSign[] = []
  const pickTargets: THREE.Mesh[] = []

  const links = enabledSocialLinks()
  const zMid = (bounds.zMin + bounds.zMax) / 2
  // Plate centre: back face WALL_GAP off the wall, front face toward the room.
  const signX = bounds.xWest + WALL_GAP + PLATE_T / 2
  const labelX = signX + PLATE_T / 2 + 0.001
  const runStart = zMid - ((links.length - 1) * SIGN_PITCH) / 2

  const plateGeo = new THREE.BoxGeometry(PLATE_T, PLATE_H, PLATE_W)
  const labelGeo = new THREE.PlaneGeometry(PLATE_W - 0.06, PLATE_H - 0.06)
  const aoGeo = new THREE.PlaneGeometry(PLATE_W + 0.16, PLATE_H + 0.16)
  geometries.push(plateGeo, labelGeo, aoGeo)

  const low = isLowGraphics()
  const boardTexture = makeBoardTexture(low)
  const contactShadowTexture = makeContactShadowTexture(low)
  textures.push(boardTexture, contactShadowTexture)

  const plateMaterial = low
    ? new THREE.MeshLambertMaterial({ map: boardTexture, color: 0xffffff })
    : new THREE.MeshStandardMaterial({
        map: boardTexture,
        color: 0xffffff,
        roughness: 0.85,
        metalness: 0
      })
  const aoMaterial = new THREE.MeshBasicMaterial({
    map: contactShadowTexture,
    transparent: true,
    depthWrite: false,
    opacity: 0.85
  })
  materials.push(plateMaterial, aoMaterial)

  for (let i = 0; i < links.length; i++) {
    const link = links[i]
    if (!link) continue
    const z = runStart + i * SIGN_PITCH

    // Wall-mounted board: contact shadow first, then plate, then label.
    const ao = new THREE.Mesh(aoGeo, aoMaterial)
    ao.rotation.y = Math.PI / 2 // face +x, like the plate
    ao.position.set(bounds.xWest + AO_GAP, SIGN_Y - 0.005, z)
    ao.renderOrder = 1
    group.add(ao)

    const plate = new THREE.Mesh(plateGeo, plateMaterial)
    plate.position.set(signX, SIGN_Y, z)
    plate.castShadow = false
    plate.receiveShadow = true
    plate.userData.socialIndex = i
    group.add(plate)
    pickTargets.push(plate)

    const labelTexture = makePlaqueTexture(link.label)
    textures.push(labelTexture)
    const labelMaterial = low
      ? new THREE.MeshLambertMaterial({
          color: 0xffffff,
          map: labelTexture,
          emissive: 0xffffff,
          emissiveMap: labelTexture,
          emissiveIntensity: LABEL_BASE
        })
      : new THREE.MeshStandardMaterial({
          color: 0xffffff,
          roughness: 0.85,
          metalness: 0,
          map: labelTexture,
          emissive: 0xffffff,
          emissiveMap: labelTexture,
          emissiveIntensity: LABEL_BASE
        })
    materials.push(labelMaterial)
    const label = new THREE.Mesh(labelGeo, labelMaterial)
    label.rotation.y = Math.PI / 2 // face the room (+x)
    label.position.set(labelX, SIGN_Y, z)
    label.userData.socialIndex = i
    group.add(label)
    pickTargets.push(label)

    signs.push({ index: i, link, mesh: plate, label })
  }

  let hovered: number | null = null
  const glow = signs.map(() => LABEL_BASE)

  function setHovered(index: number | null): void {
    hovered = index
  }

  function update(dt: number): void {
    for (const sign of signs) {
      const target = hovered === sign.index ? LABEL_HOVER : LABEL_BASE
      glow[sign.index] = THREE.MathUtils.damp(glow[sign.index] ?? target, target, 10, dt)
      const mat = sign.label.material as THREE.MeshStandardMaterial | THREE.MeshLambertMaterial
      mat.emissiveIntensity = glow[sign.index] ?? target
    }
  }

  function dispose(): void {
    for (const g of geometries) g.dispose()
    for (const m of materials) m.dispose()
    for (const t of textures) t.dispose()
  }

  return { group, signs, pickTargets, setHovered, update, dispose }
}
