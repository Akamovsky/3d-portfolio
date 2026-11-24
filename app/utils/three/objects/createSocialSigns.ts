import * as THREE from 'three'
import { enabledSocialLinks, type SocialLinkItem } from '~/config/content/socialLinks.config'
import type { RoomBoxBounds } from './createRoomBoxes'

export interface SocialSign {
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
/** Height above the crate row (crates top out at ~0.48 m). */
const SIGN_Y = 1.95
/** Spacing between enabled plaques along the wall. */
const SIGN_PITCH = 0.95
const LABEL_BASE = 0.28
const LABEL_HOVER = 1.05
const TEX_ANISOTROPY = 8

/** Plaque canvas: dark board, warm title, thin border — matches the room. */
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
  tex.anisotropy = TEX_ANISOTROPY
  return tex
}

/**
 * Social plaques on the bright room's WEST wall, above the archive crates.
 * One plaque per ENABLED entry in socialLinks.config.ts, spaced along the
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
  const signX = bounds.xWest + 0.03 // just proud of the wall face
  const runStart = zMid - ((links.length - 1) * SIGN_PITCH) / 2

  const plateGeo = new THREE.BoxGeometry(0.012, PLATE_H, PLATE_W)
  const labelGeo = new THREE.PlaneGeometry(PLATE_W - 0.06, PLATE_H - 0.06)
  geometries.push(plateGeo, labelGeo)

  const plateMaterial = new THREE.MeshStandardMaterial({
    color: 0x1a1611,
    roughness: 0.7,
    metalness: 0.25
  })
  materials.push(plateMaterial)

  for (let i = 0; i < links.length; i++) {
    const link = links[i]
    if (!link) continue
    const z = runStart + i * SIGN_PITCH
    const plate = new THREE.Mesh(plateGeo, plateMaterial)
    plate.position.set(signX, SIGN_Y, z)
    plate.castShadow = false
    plate.receiveShadow = true
    plate.userData.socialIndex = i
    group.add(plate)
    pickTargets.push(plate)

    const labelTexture = makePlaqueTexture(link.label)
    textures.push(labelTexture)
    const labelMaterial = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.8,
      metalness: 0,
      map: labelTexture,
      emissive: 0xffffff,
      emissiveMap: labelTexture,
      emissiveIntensity: LABEL_BASE
    })
    materials.push(labelMaterial)
    const label = new THREE.Mesh(labelGeo, labelMaterial)
    label.rotation.y = Math.PI / 2 // face the room (+x)
    label.position.set(signX + 0.008, SIGN_Y, z)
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
      const mat = sign.label.material as THREE.MeshStandardMaterial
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
