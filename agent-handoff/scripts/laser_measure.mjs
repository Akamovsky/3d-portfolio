// Re-derive laser_pointer.glb measurements (companion to doc 04).
// Run from anywhere:  node agent-handoff/scripts/laser_measure.mjs
// Requires the project's node_modules (meshoptimizer). Paths resolve relative
// to this script: project root = two levels up.
//
// Decodes meshopt-compressed accessors, applies the FULL node hierarchy
// (GLTFLoader-equivalent world space) AND node-local space, then measures:
//   grip axis (PCA major of midsection), head axis (PCA minor of head),
//   lens rim plane + center, and compares with the code constants.
// ⚠️ If you change the asset or the constants in createLaserPointer.ts,
// re-run this and update agent-handoff/04-laser-asset-measurements.md.
import fs from 'fs'
import path from 'path'
import { fileURLToPath, pathToFileURL } from 'url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const GLB = path.join(ROOT, 'public/models/laser_pointer.glb')
const { MeshoptDecoder } = await import(pathToFileURL(path.join(ROOT, 'node_modules/meshoptimizer/meshopt_decoder.mjs')).href)
await MeshoptDecoder.ready

const buf = fs.readFileSync(GLB)
// --- parse GLB chunks ---
let off = 12, json = null, bin = null
while (off < buf.length) {
  const len = buf.readUInt32LE(off)
  const type = buf.toString('ascii', off + 4, off + 8)
  const data = buf.subarray(off + 8, off + 8 + len)
  if (type === 'JSON') json = JSON.parse(data.toString('utf8'))
  else if (type === 'BIN\0') bin = data
  off += 8 + len
}

// --- node hierarchy ---
console.log('NODES:')
json.nodes.forEach((n, i) => console.log(`  [${i}] ${n.name ?? ''} mesh=${n.mesh} children=${JSON.stringify(n.children)} T=${JSON.stringify(n.translation)} R=${JSON.stringify(n.rotation)} S=${JSON.stringify(n.scale)}`))

function localMatrix(n) {
  const [tx, ty, tz] = n.translation ?? [0, 0, 0]
  const [qx, qy, qz, qw] = n.rotation ?? [0, 0, 0, 1]
  const [sx, sy, sz] = n.scale ?? [1, 1, 1]
  const x2 = qx + qx, y2 = qy + qy, z2 = qz + qz
  const xx = qx * x2, xy = qx * y2, xz = qx * z2
  const yy = qy * y2, yz = qy * z2, zz = qz * z2
  const wx = qw * x2, wy = qw * y2, wz = qw * z2
  return [
    (1 - (yy + zz)) * sx, (xy + wz) * sx, (xz - wy) * sx, 0,
    (xy - wz) * sy, (1 - (xx + zz)) * sy, (yz + wx) * sy, 0,
    (xz + wy) * sz, (yz - wx) * sz, (1 - (xx + yy)) * sz, 0,
    tx, ty, tz, 1
  ]
}
function mul(a, b) {
  const o = new Array(16).fill(0)
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    let s = 0
    for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]
    o[c * 4 + r] = s
  }
  return o
}
function apply(m, v) {
  return [
    m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12],
    m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13],
    m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14]
  ]
}
const world = json.nodes.map(() => null)
function walk(i, parent) {
  world[i] = mul(parent, localMatrix(json.nodes[i]))
  for (const c of json.nodes[i].children ?? []) walk(c, world[i])
}
for (const root of json.scenes[json.scene ?? 0].nodes) walk(root, [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1])

// --- accessor decode ---
const COMP = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }
const NCOMP = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }
function decodeAccessor(ai) {
  const acc = json.accessors[ai]
  const bv = json.bufferViews[acc.bufferView]
  const ext = bv.extensions?.EXT_meshopt_compression
  const cs = COMP[acc.componentType], nc = NCOMP[acc.type]
  const stride = ext ? ext.byteStride : cs * nc
  let bytes
  if (ext) {
    const src = bin.subarray(ext.byteOffset ?? 0, (ext.byteOffset ?? 0) + ext.byteLength)
    const dst = new Uint8Array(acc.count * stride)
    if (ext.mode === 'ATTRIBUTES') MeshoptDecoder.decodeVertexBuffer(dst, acc.count, stride, src)
    else MeshoptDecoder.decodeIndexBuffer(dst, acc.count, cs, src)
    bytes = dst
  } else {
    const start = (bv.byteOffset ?? 0) + (acc.byteOffset ?? 0)
    bytes = bin.subarray(start, start + acc.count * stride)
  }
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const out = []
  const ao = acc.byteOffset ?? 0
  for (let i = 0; i < acc.count; i++) {
    const v = []
    for (let c = 0; c < nc; c++) {
      const o = i * stride + ao + c * cs
      let x
      if (acc.componentType === 5126) x = dv.getFloat32(o, true)
      else if (acc.componentType === 5122) x = dv.getInt16(o, true)
      else if (acc.componentType === 5123) x = dv.getUint16(o, true)
      else if (acc.componentType === 5125) x = dv.getUint32(o, true)
      else if (acc.componentType === 5121) x = dv.getUint8(o)
      else x = dv.getInt8(o)
      if (acc.normalized) {
        const max = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 }[acc.componentType]
        x = Math.max(x / max, -1)
      }
      v.push(x)
    }
    out.push(v)
  }
  return out
}

const prim = json.meshes[0].primitives[0]
const posLocal = decodeAccessor(prim.attributes.POSITION)
console.log(`\nPOSITION: ${posLocal.length} verts, accessor min=${JSON.stringify(json.accessors[prim.attributes.POSITION].min)} max=${JSON.stringify(json.accessors[prim.attributes.POSITION].max)}`)

const meshNodeIdx = json.nodes.findIndex(n => n.mesh === 0)
const meshWorld = world[meshNodeIdx]
const meshLocalTRS = localMatrix(json.nodes[meshNodeIdx])
const vertsWorld = posLocal.map(v => apply(meshWorld, v))
const vertsNode = posLocal.map(v => apply(meshLocalTRS, v))

function bbox(vs) {
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity]
  for (const v of vs) for (let i = 0; i < 3; i++) { mn[i] = Math.min(mn[i], v[i]); mx[i] = Math.max(mx[i], v[i]) }
  return { mn, mx, center: mn.map((x, i) => (x + mx[i]) / 2), size: mx.map((x, i) => x - mn[i]) }
}
console.log('\nWORLD bbox (app space):', JSON.stringify(bbox(vertsWorld)))
console.log('NODE-local bbox:', JSON.stringify(bbox(vertsNode)))

// --- PCA (Jacobi eigen of covariance) ---
function pca(vs) {
  const c = [0, 0, 0]
  for (const v of vs) for (let i = 0; i < 3; i++) c[i] += v[i] / vs.length
  const cov = [[0,0,0],[0,0,0],[0,0,0]]
  for (const v of vs) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) cov[i][j] += (v[i]-c[i])*(v[j]-c[j]) / vs.length
  const A = cov.map(r => [...r]), V = [[1,0,0],[0,1,0],[0,0,1]]
  for (let sweep = 0; sweep < 50; sweep++) {
    let offDiag = 0
    for (let i = 0; i < 3; i++) for (let j = i+1; j < 3; j++) offDiag += A[i][j]*A[i][j]
    if (offDiag < 1e-18) break
    for (let p = 0; p < 2; p++) for (let q = p+1; q < 3; q++) {
      if (Math.abs(A[p][q]) < 1e-15) continue
      const theta = (A[q][q] - A[p][p]) / (2 * A[p][q])
      const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta*theta + 1))
      const cs = 1 / Math.sqrt(t*t + 1), sn = t * cs
      for (let k = 0; k < 3; k++) {
        const akp = A[k][p], akq = A[k][q]
        A[k][p] = cs*akp - sn*akq; A[k][q] = sn*akp + cs*akq
      }
      for (let k = 0; k < 3; k++) {
        const apk = A[p][k], aqk = A[q][k]
        A[p][k] = cs*apk - sn*aqk; A[q][k] = sn*apk + cs*aqk
      }
      for (let k = 0; k < 3; k++) {
        const vkp = V[k][p], vkq = V[k][q]
        V[k][p] = cs*vkp - sn*vkq; V[k][q] = sn*vkp + cs*vkq
      }
    }
  }
  const eig = [0,1,2].map(i => ({ val: A[i][i], vec: [V[0][i], V[1][i], V[2][i]] }))
  eig.sort((a, b) => b.val - a.val)
  return { center: c, eig }
}
const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2]
const norm = a => { const l = Math.hypot(...a); return a.map(x => x/l) }
const sub = (a, b) => a.map((x, i) => x - b[i])
const angleDeg = (a, b) => Math.acos(Math.min(1, Math.max(-1, dot(norm(a), norm(b))))) * 180 / Math.PI

function measure(vs, label) {
  console.log(`\n===== ${label} =====`)
  const all = pca(vs)
  const rough = all.eig[0].vec
  const projs = vs.map(v => dot(sub(v, all.center), rough)).sort((a, b) => a - b)
  const p30 = projs[Math.floor(projs.length * 0.30)], p70 = projs[Math.floor(projs.length * 0.70)]
  const mid = vs.filter(v => { const p = dot(sub(v, all.center), rough); return p >= p30 && p <= p70 })
  const grip = pca(mid).eig[0].vec
  const gProjs = vs.map(v => dot(sub(v, all.center), grip))
  const gMin = Math.min(...gProjs), gMax = Math.max(...gProjs)
  const span = gMax - gMin
  const endA = vs.filter(v => dot(sub(v, all.center), grip) <= gMin + span * 0.22)
  const endB = vs.filter(v => dot(sub(v, all.center), grip) >= gMax - span * 0.22)
  const pa = pca(endA), pb = pca(endB)
  const spreadA = Math.sqrt(pa.eig[1].val + pa.eig[2].val), spreadB = Math.sqrt(pb.eig[1].val + pb.eig[2].val)
  console.log(`grip axis (PCA major mid): [${grip.map(x => x.toFixed(4))}]`)
  console.log(`end A (min-proj): n=${endA.length} spread=${spreadA.toFixed(4)} | end B (max-proj): n=${endB.length} spread=${spreadB.toFixed(4)}`)
  const head = spreadA > spreadB ? endA : endB
  const headPca = pca(head)
  let headAxis = headPca.eig[2].vec // minor eig = axis of short wide cylinder
  if (dot(headAxis, grip) < 0) headAxis = headAxis.map(x => -x)
  console.log(`head axis (PCA minor): [${headAxis.map(x => x.toFixed(4))}]  eigvals=${headPca.eig.map(e => e.val.toExponential(2))}`)
  const hProjs = head.map(v => dot(sub(v, headPca.center), headAxis))
  const hMax = Math.max(...hProjs)
  const rim = head.filter(v => dot(sub(v, headPca.center), headAxis) >= hMax - 0.002)
  const rimC = [0,0,0]
  for (const v of rim) for (let i = 0; i < 3; i++) rimC[i] += v[i] / rim.length
  const rimPca = pca(rim)
  console.log(`lens rim: n=${rim.length} center=[${rimC.map(x => x.toFixed(4))}] planeNormal=[${rimPca.eig[2].vec.map(x => x.toFixed(4))}] planarity(minEig)=${rimPca.eig[2].val.toExponential(2)}`)
  console.log(`angle head-axis vs grip-axis: ${angleDeg(headAxis, grip).toFixed(2)} deg`)
  return { grip, headAxis, rimC, rimNormal: rimPca.eig[2].vec }
}

const mw = measure(vertsWorld, 'WORLD space (app / GLTFLoader)')
const mn2 = measure(vertsNode, 'NODE-local space (node scale+translation only)')

// --- compare with code constants (keep in sync with createLaserPointer.ts) ---
const CODE_AXIS = norm([1, 0.5084, -0.0527])
const CODE_APERTURE = [-1.0427, -0.5049, 0.3248]
console.log('\n===== CODE COMPARISON =====')
console.log(`BARREL_AXIS_TO_TAIL code=[${CODE_AXIS.map(x=>x.toFixed(4))}]`)
console.log(`  vs WORLD head axis: ${angleDeg(CODE_AXIS, mw.headAxis).toFixed(2)} deg`)
console.log(`  vs NODE  head axis: ${angleDeg(CODE_AXIS, mn2.headAxis).toFixed(2)} deg`)
console.log(`NOZZLE_APERTURE code=[${CODE_APERTURE}]`)
console.log(`  dist to WORLD lens center: ${Math.hypot(...sub(CODE_APERTURE, mw.rimC)).toFixed(4)}`)
console.log(`  dist to NODE  lens center: ${Math.hypot(...sub(CODE_APERTURE, mn2.rimC)).toFixed(4)}`)
console.log('\nSUGGESTED (world space):')
console.log(`  BARREL_AXIS_TO_TAIL ~ [${mw.headAxis.map(x=>x.toFixed(4))}]`)
console.log(`  NOZZLE_APERTURE ~ [${mw.rimC.map(x=>x.toFixed(4))}]`)