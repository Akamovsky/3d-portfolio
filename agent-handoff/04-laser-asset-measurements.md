# 04 — laser_pointer.glb: Verified Measurements & Alignment Root Cause

> ⚠️ MANDATORY: This file must be updated whenever the laser asset, its loading
> code, or the aiming constants change. If you re-measure, re-run
> `scripts/laser_measure.mjs` and paste the fresh numbers here with the commit
> hash. Update the "Last verified" line in the same commit. See README.md.

Last verified: commit `f1dc183`, 2026-11-20 (fix applied; measurements re-run
that day with `agent-handoff/scripts/laser_measure.mjs`).

**STATUS: FIXED in `f1dc183`.** The two constants below now hold the WORLD-space
values and the rig was verified in-page (real GLB, real loader): nozzle direction
maps to `(0, 0, -1)` exactly (0.00°), tip anchor sits on the barrel axis
(0.0007 off-axis, at −0.0784 m in device space), rotation determinant +1.

## Asset facts

- File: `public/models/laser_pointer.glb` (Sketchfab export, meshopt-compressed).
- One mesh, one primitive, **2376 vertices**. POSITION = int16 normalized
  (/32767), bufferViews carry `EXT_meshopt_compression` (decode with
  `MeshoptDecoder.decodeVertexBuffer(dst, count, stride, src)`; indices use
  `decodeIndexBuffer`). Accessor min/max are the raw quantized ints
  ([-32767,-19842,-9437] … [32767,19842,9437]) — NOT world coordinates.
- Shape: pistol-grip laser pointer. Nozzle/lens at the **-X end** of the
  node-local frame; barrel runs ~2° off the grip axis (head tilts slightly).

## Node hierarchy (the critical part)

```
[0] Sketchfab_Scene            (identity)
 └ [1] Sketchfab_model         rotation quat (-0.7071068, 0, 0, 0.7071068)
 │                             = −90° about X;  uniform scale 1.6332191
 │   └ [2] f6b380a8…merger…    (identity)
 │       └ [3] Object_2        mesh 0;  scale 1.1447380;
 │                             translation (0.000297, 0.015596, 0.198711)
```

GLTFLoader applies the FULL hierarchy. Therefore `gltf.scene` world space
(what `Box3.setFromObject(model)` and all app math see) is:

    world = RotX(−90°) ∘ scale(1.6332191) ∘ nodeLocal
    RotX(−90°): (x, y, z) → (x, z, −y)

**Node-local space ≠ app space.** This is the root cause of the alignment bug.

## Measured geometry (fresh decode, 2026-11-20)

### WORLD space (the app's space — use these for code constants)

- bbox min (-1.8691, -0.2139, -1.1576), max (1.8701, 0.8630, 1.1067)
- bbox center (0.0005, 0.3245, -0.0255); size (3.7392, 1.0769, 2.2643)
  → app scale = DEVICE_LENGTH 0.17 / 3.7392 ≈ 0.045465
- Grip axis (PCA major eigenvector of midsection verts): (0.8931, -0.1484, -0.4246)
- **Head/barrel axis (PCA minor eigenvector of head-section verts):
  (0.8901, -0.1178, -0.4403)** — points toward the tail (+x component ✓)
- **Lens rim: 21 verts, perfectly planar (min eigenvalue 4.3e-9),
  center (-1.5280, 0.5375, 0.7442), plane normal (0.8900, -0.1188, -0.4402)**
  (normal agrees with the head axis to <0.1° — cross-validated)
- Head-axis vs grip-axis angle: 1.97°

### NODE-local space (node [3] scale+translation only — NOT the app's space)

- bbox x [-1.1444, 1.1450], y [-0.6776, 0.7088], z [-0.1310, 0.5284]
- Grip axis: (0.8931, 0.4246, -0.1484)
- Head axis: (0.8901, 0.4403, -0.1178)
- Lens rim center: (-0.9356, -0.4557, 0.3291), normal (0.8900, 0.4402, -0.1188)

## Current code constants (createLaserPointer.ts) — FIXED in f1dc183

```ts
// WORLD space (full node hierarchy) — applied in f1dc183:
BARREL_AXIS_TO_TAIL = new THREE.Vector3(0.8901, -0.1178, -0.4403).normalize()
NOZZLE_APERTURE     = new THREE.Vector3(-1.528, 0.5375, 0.7442)
```

Before that commit they were (node-local space, WRONG — beam 40.55° off):

```ts
BARREL_AXIS_TO_TAIL = new THREE.Vector3(1, 0.5084, -0.0527).normalize()  // node-local
NOZZLE_APERTURE     = new THREE.Vector3(-1.0427, -0.5049, 0.3248)       // node-local
```

The app consumes these in **world space**: `center` comes from
`Box3.setFromObject(gltf.scene)` and `tipAnchor = (NOZZLE_APERTURE − center) * scale`.

Measured mismatch before the fix (fresh decode):
- code axis vs WORLD head axis: **40.55°**  ← the visible misalignment
- code aperture vs WORLD lens center: **1.2240 units** (≈5.6 cm after scale)
- code axis vs NODE head axis: 4.12° (confirms node-local provenance)
- code aperture vs NODE lens center: 0.1179

The −90° X rotation swaps y/z (with a sign flip), which is exactly the
relationship between the old constants and the world measurements.

## The fix (APPLIED — kept here as the record + re-verification guide)

1. ✅ World-space constants (above).
2. ✅ Residual tilt: there is NO constant aim tilt. The only residual is the
   equip-animation tilt `−0.7 · (1 − equipped01)`, which fades to exactly 0 at
   full equip — nothing to remove. (An earlier note here claimed a +0.10 rad
   constant raise; that was wrong.)
3. ✅ Numerically verified in-page against the loaded GLB (see STATUS above).
4. ✅ Visually consistent: on the built app the beam runs from the device's
   lens area (bottom-right) to the crosshair — pixel-audited, no detached beam.

## Re-measurement recipe

`node agent-handoff/scripts/laser_measure.mjs` (from project root) prints:
node transforms, decoded vertex count, bboxes in both spaces, grip/head axes
(PCA via Jacobi eigen of covariance), lens-rim plane fit (verts within 2 mm of
the extreme head-axis projection), and the comparison against code constants.
If the asset is replaced, re-run it and update this doc BEFORE touching code.

Pitfalls encoded in the script (learned the hard way):
- Accessor min/max are quantized ints — never use them as positions.
- bufferView data is meshopt-compressed; raw reads produce garbage.
- Apply the FULL node hierarchy for app-space numbers (the Sketchfab wrapper
  rotation/scale is easy to miss — it caused the 40° bug).
- PCA minor eigenvector = axis of a short wide cylinder (the head); major
  eigenvector = axis of a long thin one (the grip). Orient signs explicitly.
- When building a basis from measured axes, determinant must be +1 — a
  flipped column is a reflection and `setFromRotationMatrix` silently garbles it.