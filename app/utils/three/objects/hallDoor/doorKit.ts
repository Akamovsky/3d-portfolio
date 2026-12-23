import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { isLowGraphics } from '~/utils/three/materialQuality'

export interface DoorMaterials {
  glassMat:
    | THREE.MeshPhysicalMaterial
    | THREE.MeshStandardMaterial
    | THREE.MeshPhongMaterial
  backingMat:
    | THREE.MeshPhysicalMaterial
    | THREE.MeshStandardMaterial
    | THREE.MeshPhongMaterial
    | THREE.MeshLambertMaterial
  frameMat: THREE.MeshStandardMaterial | THREE.MeshPhongMaterial | THREE.MeshLambertMaterial
  trackMat: THREE.MeshStandardMaterial | THREE.MeshPhongMaterial | THREE.MeshLambertMaterial
  sensorBodyMat: THREE.MeshStandardMaterial | THREE.MeshPhongMaterial | THREE.MeshLambertMaterial
  ledMat: THREE.MeshStandardMaterial | THREE.MeshLambertMaterial
}

export interface DoorKit {
  geometries: THREE.BufferGeometry[]
  materials: THREE.Material[]
  textures: THREE.Texture[]
  mats: DoorMaterials
  box: (w: number, h: number, d: number) => THREE.BoxGeometry
  /** Beveled frame bar — soft edges catch light like machined aluminium. */
  rbox: (w: number, h: number, d: number) => RoundedBoxGeometry
  addMesh: (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    cast?: boolean
  ) => THREE.Mesh
  dispose: () => void
}

/** Tiny procedural equirect: cool overhead streaks + a warm lamp glint. */
function makeReflectionEnv(textures: THREE.Texture[]): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const sky = ctx.createLinearGradient(0, 0, 0, 128)
    sky.addColorStop(0, '#2a343d')
    sky.addColorStop(0.42, '#11161b')
    sky.addColorStop(1, '#04060a')
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, 256, 128)
    const streak = (cy: number, h: number, alpha: number): void => {
      const g = ctx.createLinearGradient(0, cy - h, 0, cy + h)
      g.addColorStop(0, 'rgba(220,235,255,0)')
      g.addColorStop(0.5, `rgba(220,235,255,${alpha})`)
      g.addColorStop(1, 'rgba(220,235,255,0)')
      ctx.fillStyle = g
      ctx.fillRect(0, cy - h, 256, h * 2)
    }
    streak(16, 6, 0.85)
    streak(32, 4, 0.4)
    // Horizon band + soft columns: horizontal reflections (the angles the
    // corridor player actually sees the door from) catch this band, so the
    // smoked glass reads as glossy glass instead of a black slab.
    const horizon = ctx.createLinearGradient(0, 46, 0, 90)
    horizon.addColorStop(0, 'rgba(175,195,215,0)')
    horizon.addColorStop(0.5, 'rgba(175,195,215,0.28)')
    horizon.addColorStop(1, 'rgba(175,195,215,0)')
    ctx.fillStyle = horizon
    ctx.fillRect(0, 46, 256, 44)
    const column = (cx: number, r: number, alpha: number): void => {
      const g = ctx.createRadialGradient(cx, 68, 1, cx, 68, r)
      g.addColorStop(0, `rgba(200,220,240,${alpha})`)
      g.addColorStop(1, 'rgba(200,220,240,0)')
      ctx.fillStyle = g
      ctx.fillRect(cx - r, 68 - r, r * 2, r * 2)
    }
    column(44, 30, 0.35)
    column(214, 26, 0.3)
    const warm = ctx.createRadialGradient(198, 72, 2, 198, 72, 48)
    warm.addColorStop(0, 'rgba(255,205,140,0.55)')
    warm.addColorStop(1, 'rgba(255,205,140,0)')
    ctx.fillStyle = warm
    ctx.fillRect(140, 16, 116, 112)
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.mapping = THREE.EquirectangularReflectionMapping
  tex.colorSpace = THREE.SRGBColorSpace
  textures.push(tex)
  return tex
}

/** Smoked tinted glass + dark anodised aluminium materials bundle. */
function createDoorMaterials(textures: THREE.Texture[]): DoorMaterials {
  const env = makeReflectionEnv(textures)
  const low = isLowGraphics()
  const glassMat = low
    ? new THREE.MeshPhongMaterial({
        color: 0x1a222a,
        specular: 0x8fa7bb,
        shininess: 120,
        transparent: true,
        opacity: 0.82,
        envMap: env,
        reflectivity: 0.65
      })
    : new THREE.MeshPhysicalMaterial({
        color: 0x1a222a,
        metalness: 0,
        roughness: 0.05,
        clearcoat: 1,
        clearcoatRoughness: 0.04,
        transparent: true,
        opacity: 0.82,
        envMap: env,
        envMapIntensity: 2.2
      })
  const backingMat = low
    ? new THREE.MeshPhongMaterial({
        color: 0x10161c,
        specular: 0x26323d,
        shininess: 40,
        envMap: env,
        reflectivity: 0.35
      })
    : new THREE.MeshPhysicalMaterial({
        color: 0x10161c,
        metalness: 0.1,
        roughness: 0.08,
        clearcoat: 1,
        clearcoatRoughness: 0.05,
        envMap: env,
        envMapIntensity: 1.8
      })
  const frameMat = low
    ? new THREE.MeshPhongMaterial({
        color: 0x4e5863,
        specular: 0x7f8e9c,
        shininess: 52,
        envMap: env,
        reflectivity: 0.45
      })
    : new THREE.MeshStandardMaterial({
        color: 0x4e5863,
        roughness: 0.26,
        metalness: 0.9,
        envMap: env,
        envMapIntensity: 1.5
      })
  const trackMat = low
    ? new THREE.MeshPhongMaterial({
        color: 0x2a3037,
        specular: 0x454f58,
        shininess: 30,
        envMap: env,
        reflectivity: 0.25
      })
    : new THREE.MeshStandardMaterial({
        color: 0x2a3037,
        roughness: 0.46,
        metalness: 0.55,
        envMap: env,
        envMapIntensity: 0.8
      })
  const sensorBodyMat = low
    ? new THREE.MeshPhongMaterial({
        color: 0x343b43,
        specular: 0x505a64,
        shininess: 34
      })
    : new THREE.MeshStandardMaterial({
        color: 0x343b43,
        roughness: 0.3,
        metalness: 0.6,
        envMap: env,
        envMapIntensity: 1.2
      })
  const ledMat = low
    ? new THREE.MeshLambertMaterial({
        color: 0x180b0b,
        emissive: 0xff2a1e,
        emissiveIntensity: 0.45
      })
    : new THREE.MeshStandardMaterial({
        color: 0x180b0b,
        emissive: 0xff2a1e,
        emissiveIntensity: 0.45,
        roughness: 0.4
      })
  return { glassMat, backingMat, frameMat, trackMat, sensorBodyMat, ledMat }
}

/** Per-door tracking of geometries/materials/textures + mesh helpers. */
export function createDoorKit(): DoorKit {
  const geometries: THREE.BufferGeometry[] = []
  const textures: THREE.Texture[] = []
  const mats = createDoorMaterials(textures)
  const materials: THREE.Material[] = [
    mats.glassMat,
    mats.backingMat,
    mats.frameMat,
    mats.trackMat,
    mats.sensorBodyMat,
    mats.ledMat
  ]

  const box = (w: number, h: number, d: number): THREE.BoxGeometry => {
    const g = new THREE.BoxGeometry(w, h, d)
    geometries.push(g)
    return g
  }
  const rbox = (w: number, h: number, d: number): RoundedBoxGeometry => {
    const radius = Math.min(0.0035, Math.min(w, h, d) * 0.3)
    const g = new RoundedBoxGeometry(w, h, d, 2, radius)
    geometries.push(g)
    return g
  }
  const addMesh = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    cast = true
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(geo, mat)
    mesh.position.set(x, y, z)
    mesh.castShadow = cast
    mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }

  return {
    geometries,
    materials,
    textures,
    mats,
    box,
    rbox,
    addMesh,
    dispose() {
      for (const g of geometries) g.dispose()
      for (const m of materials) m.dispose()
      for (const t of textures) t.dispose()
    }
  }
}
