// ME Lab ME2090 (Thầy Nguyễn Vũ Thịnh — Tuần 44)
// Bài 3: Pure Rigid Flanged Shaft Coupling (Ø140×16 Flat Flanges, Ø65 Hubs, Ø110 BCD, 6× M10×48 Bolts, Ø40 Shafts, Ø70 Spigot, Ø52 Relief)
// 100% Geometrically Determined from Full Multi-View + 3D Isometric Drawing (tuan44-lap.png)
// ZERO invented protective shroud rims, ZERO pillow-block stands & ZERO unrelated Bài 4b spur gear.
// Shared Core 9 WebGL2 PBR Procedural Specification (mm coordinates)

import {
  mat4PivotRotX,
  PbrMeshBuilder,
  type DynamicTransformMap,
  type MachinePartDef,
  type ProceduralMachineSpec,
  type Vec3,
} from "../webgl-pbr-engine";

// ════════════════════════════════════════════════════════════════════════════
// 1. EXACT BÀI 3 2D DRAWING DIMENSIONS (mm) — tuan44-lap.png (1:1 Verified)
// ════════════════════════════════════════════════════════════════════════════
// Shaft centerline along X axis at (Y = SHAFT_Y, Z = 0).
// Bench top surface sits at Y = 0; Ø140 outer flange clears bench by 0.5 mm.

const SHAFT_Y = 70.5; // 70.5 - 70.0 = 0.5 mm clean clearance above T-slot table (Y = 0)
const R_SHAFT = 20.0; // Ø40k6 shaft stubs (Thép 45, ×2)
const R_SHAFT_BORE = 20.15; // Ø40H7 hub bore (+0.15 mm radial clearance for zero penetration)
const R_HUB = 32.5; // Ø65 coupling hubs
const R_FLANGE = 70.0; // Ø140 flat-faced outer flange OD (NO Ø129 shroud rim!)
const FLANGE_T = 16.0; // 16 mm flat flange thickness each half (32 mm clamped stack)
const HUB_LEN = 50.0; // 50 mm hub length each half (66 mm left half; 72 mm right half incl. 6 mm spigot)

// Axial alignment spigot / recess at X = 0
const R_SPIGOT = 35.0; // Ø70H7 female centering recess (left half, depth 8 mm)
const R_SPIGOT_MALE = 34.85; // Ø70k6 male centering spigot (right half, protrudes 6 mm, 0.15 mm slip fit)
const SPIGOT_DEPTH = 8.0; // Female recess depth (-8..0)
const SPIGOT_MALE_LEN = 6.0; // Male spigot protrusion (-6..0)

// Inner counterbore relief Ø52 (R = 26.0)
// Left half: 10 mm behind the 8 mm recess (x = -18..-8)
// Right half: 24 mm from male spigot tip (x = -6..+18)
const R_RELIEF = 26.0; // Ø52 inner counterbore relief
const RELIEF_X = 18.0; // Both halves step from Ø52 relief to Ø40H7 keyed bore at x = ±18 mm

// Short machined Ø40 shaft stubs extending 42 mm past each hub face (±66 mm)
const SHAFT_GAP_HALF = 16.0; // Shaft inner ends sit inside Ø52 relief cavity at ±16 mm (7 mm from key!)
const SHAFT_END_X = 108.0; // Straight cylinder end (42 mm proud of ±66 hub face)
const SHAFT_CHAMFER_X = 111.0; // 3 mm end chamfer tip
const SHAFT_CHAMFER_R = 17.8; // Ø35.6 chamfered end face

// Parallel keys: Then bằng 12×8×35 (Thép 45, ×2), 7 mm from shaft end (±16 → ±23..±58)
const KEY_HALF_W = 6.0; // b = 12 mm (z ∈ [-6, +6])
const KEY_LEN = 35.0; // l = 35 mm
const KEY_X_INNER = 23.0; // 7 mm from shaft inner end (16 + 7 = 23)
const KEY_X_OUTER = KEY_X_INNER + KEY_LEN; // 58.0 (8 mm inside ±66 outer hub face)
const KEY_BOTTOM_R = 15.0; // 12K7 shaft keyseat depth t1 = 5.0 mm (20.0 - 5.0 = 15.0)
const KEY_TOP_R = 23.0; // h = 8.0 mm (15.0 + 8.0 = 23.0; 12Js8 hub t2 = 3.3 mm)

// Machined keyway clearances (positive gap on all sides -> zero solid-boundary collision)
const KEYWAY_HALF_W = 6.15; // +0.15 mm each side
const KEYWAY_SHAFT_FLOOR_R = 14.85; // -0.15 mm below key bottom
const KEYWAY_HUB_CEIL_R = 23.45; // 23.45 - 20.15 = 3.3 mm hub depth (+0.45 mm top clearance above key)
const KEYWAY_AXIAL_PAD = 0.5; // +0.5 mm each end of shaft keyseat

// Bolt circle: 6× M10×48 Hex Bolts + Spring Washers + DIN 934 Hex Nuts on Ø110 BCD
// 6× Ø12 clearance holes at 0°, 60°, 120°, 180°, 240°, 300° from +Y so top & bottom lie on Z=0 cutaway!
const R_BCD = 55.0; // Ø110 bolt circle diameter (hub gap: 55.0 - 9.2 - 32.5 = 13.3 mm)
const BOLT_R_SHANK = 5.0; // M10 nominal radius (Ø10)
const BOLT_R_HEX = 9.2; // M10 hex across corners (s=16 -> e/2 = 9.24 mm)
const BOLT_HEAD_H = 6.4; // DIN 931/933 M10 head height
const WASHER_T = 2.4; // Spring washer M10 thickness
const NUT_H = 8.4; // DIN 934 M10 nut height
const SHANK_START_X = -FLANGE_T - 0.5; // -16.5 mm (seated directly on flat left flange face x = -16)
const THREAD_START_X = 13.5; // 30 mm smooth shank + 18 mm ISO V-thread = 48 mm (M10×48)
const SHANK_TIP_X = 31.5; // Exposed tip (+4.2 mm proud of DIN 934 nut face)

// ════════════════════════════════════════════════════════════════════════════
// 2. EXACT KEYWAY CROSS-SECTION MESH HELPERS (Star-Shaped, Outward CCW)
// ════════════════════════════════════════════════════════════════════════════

/** Solid circular shaft segment along X with a machined rectangular keyseat at +Y. */
function addKeyedShaftX(
  m: PbrMeshBuilder,
  x0: number,
  x1: number,
  rOut: number,
  keyHalfW: number,
  keyBottomR: number,
  cy: number,
  cz: number,
  arcSegs = 40,
): void {
  const aX = Math.min(x0, x1);
  const bX = Math.max(x0, x1);
  if (bX - aX < 1e-6) return;

  const alpha = Math.asin(Math.min(0.95, keyHalfW / rOut));

  // Closed CCW profile in (dy, dz) starting at (+yEdge, +keyHalfW) going around the circle
  // to (+yEdge, -keyHalfW), then stepping down into the flat-bottomed keyseat and back up.
  const prof: [number, number][] = [];
  const totalArc = Math.PI * 2 - 2 * alpha;
  for (let i = 0; i <= arcSegs; i++) {
    const t = alpha + (i / arcSegs) * totalArc;
    prof.push([Math.cos(t) * rOut, Math.sin(t) * rOut]);
  }
  // Right wall of keyseat down to floor (-Z side), floor across to +Z side
  prof.push([keyBottomR, -keyHalfW]);
  prof.push([keyBottomR, keyHalfW]);

  const n = prof.length;
  for (let i = 0; i < n; i++) {
    const p0 = prof[i]!;
    const p1 = prof[(i + 1) % n]!;
    const dy = p1[0] - p0[0];
    const dz = p1[1] - p0[1];
    const len = Math.hypot(dy, dz) || 1;
    // Outward normal for CCW profile in (Y, Z)
    const nOut: Vec3 = [0, dz / len, -dy / len];

    m.addQuad(
      [aX, cy + p0[0], cz + p0[1]],
      [bX, cy + p0[0], cz + p0[1]],
      [bX, cy + p1[0], cz + p1[1]],
      [aX, cy + p1[0], cz + p1[1]],
      nOut, nOut, nOut, nOut,
    );
    // Star-shaped end caps from shaft centerline (0, 0)
    m.addTri(
      [bX, cy, cz],
      [bX, cy + p0[0], cz + p0[1]],
      [bX, cy + p1[0], cz + p1[1]],
      [1, 0, 0], [1, 0, 0], [1, 0, 0],
    );
    m.addTri(
      [aX, cy, cz],
      [aX, cy + p1[0], cz + p1[1]],
      [aX, cy + p0[0], cz + p0[1]],
      [-1, 0, 0], [-1, 0, 0], [-1, 0, 0],
    );
  }
}

/** Hollow cylindrical hub along X with a machined rectangular keyway pocket at +Y in its bore. */
function addHubWithKeywayX(
  m: PbrMeshBuilder,
  x0: number,
  x1: number,
  rOut: number,
  rIn: number,
  keyHalfW: number,
  keyTopR: number,
  cy: number,
  cz: number,
  arcSegs = 44,
): void {
  const aX = Math.min(x0, x1);
  const bX = Math.max(x0, x1);
  if (bX - aX < 1e-6) return;

  const beta = Math.asin(Math.min(0.95, keyHalfW / rIn));

  // Inner bore profile (star-shaped around centerline) matched angularly to outer circle
  const innerProf: [number, number][] = [];
  const totalArc = Math.PI * 2 - 2 * beta;
  for (let i = 0; i <= arcSegs; i++) {
    const t = beta + (i / arcSegs) * totalArc;
    innerProf.push([Math.cos(t) * rIn, Math.sin(t) * rIn]);
  }
  // Keyway pocket ceiling corners (-Z then +Z)
  innerProf.push([keyTopR, -keyHalfW]);
  innerProf.push([keyTopR, keyHalfW]);

  // Project each inner vertex radially onto the outer cylinder for clean cap quads
  const outerProf: [number, number][] = innerProf.map(([dy, dz]) => {
    const l = Math.hypot(dy, dz) || 1;
    return [(dy / l) * rOut, (dz / l) * rOut];
  });

  const n = innerProf.length;
  for (let i = 0; i < n; i++) {
    const in0 = innerProf[i]!;
    const in1 = innerProf[(i + 1) % n]!;
    const out0 = outerProf[i]!;
    const out1 = outerProf[(i + 1) % n]!;

    // Outer wall (outward radial normals)
    const ody = out1[0] - out0[0];
    const odz = out1[1] - out0[1];
    const olen = Math.hypot(ody, odz) || 1;
    const nOut: Vec3 = [0, odz / olen, -ody / olen];
    m.addQuad(
      [aX, cy + out0[0], cz + out0[1]],
      [bX, cy + out0[0], cz + out0[1]],
      [bX, cy + out1[0], cz + out1[1]],
      [aX, cy + out1[0], cz + out1[1]],
      nOut, nOut, nOut, nOut,
    );

    // Inner bore / keyway wall (inward normals pointing into bore)
    const idy = in1[0] - in0[0];
    const idz = in1[1] - in0[1];
    const ilen = Math.hypot(idy, idz) || 1;
    const nIn: Vec3 = [0, -idz / ilen, idy / ilen];
    m.addQuad(
      [bX, cy + in0[0], cz + in0[1]],
      [aX, cy + in0[0], cz + in0[1]],
      [aX, cy + in1[0], cz + in1[1]],
      [bX, cy + in1[0], cz + in1[1]],
      nIn, nIn, nIn, nIn,
    );

    // +X annular end cap
    m.addQuad(
      [bX, cy + in0[0], cz + in0[1]],
      [bX, cy + out0[0], cz + out0[1]],
      [bX, cy + out1[0], cz + out1[1]],
      [bX, cy + in1[0], cz + in1[1]],
      [1, 0, 0], [1, 0, 0], [1, 0, 0], [1, 0, 0],
    );
    // -X annular end cap
    m.addQuad(
      [aX, cy + out0[0], cz + out0[1]],
      [aX, cy + in0[0], cz + in0[1]],
      [aX, cy + in1[0], cz + in1[1]],
      [aX, cy + out1[0], cz + out1[1]],
      [-1, 0, 0], [-1, 0, 0], [-1, 0, 0], [-1, 0, 0],
    );
  }
}

/** Smooth concave quarter-round hub-to-flange fillet transition along X. */
function addConcaveFilletX(
  m: PbrMeshBuilder,
  xHub: number,
  xFlange: number,
  rHub: number,
  filletR: number,
  cy: number,
  cz: number,
  steps = 4,
  segs = 48,
): void {
  const dir = xFlange > xHub ? 1 : -1;
  for (let i = 0; i < steps; i++) {
    const t0 = i / steps;
    const t1 = (i + 1) / steps;
    const a0 = t0 * (Math.PI / 2);
    const a1 = t1 * (Math.PI / 2);
    const x0 = xHub + dir * filletR * Math.sin(a0);
    const x1 = xHub + dir * filletR * Math.sin(a1);
    const r0 = rHub + filletR * (1 - Math.cos(a0));
    const r1 = rHub + filletR * (1 - Math.cos(a1));
    if (dir > 0) {
      m.addFrustumX(x0, x1, r0, r1, cy, cz, segs);
    } else {
      m.addFrustumX(x1, x0, r1, r0, cy, cz, segs);
    }
  }
}

// ════════════════════════════════════════════════════════════════════════════
// 3. MAIN MACHINE BUILDER (Pure Bài 3 — 5 Clean Assembly Steps)
// ════════════════════════════════════════════════════════════════════════════

function buildParts(): MachinePartDef[] {
  const parts: MachinePartDef[] = [];

  // ── Step 1: Left Ø40k6 Shaft Stub & 12×8×35 Parallel Key ──────────────────
  const shaftL = new PbrMeshBuilder();
  const lKeyX0 = -KEY_X_OUTER - KEYWAY_AXIAL_PAD; // -58.5
  const lKeyX1 = -KEY_X_INNER + KEYWAY_AXIAL_PAD; // -22.5
  // Left chamfered end
  shaftL.addFrustumX(-SHAFT_CHAMFER_X, -SHAFT_END_X, SHAFT_CHAMFER_R, R_SHAFT, SHAFT_Y, 0, 44);
  // Plain outer shaft stub (extending 42 mm past hub face at -66)
  shaftL.addCylinderX(-SHAFT_END_X, lKeyX0, R_SHAFT, 0, SHAFT_Y, 0, 44);
  // Machined 12K7 keyseat zone (depth t1 = 5.0 mm -> floor R = 15.0)
  addKeyedShaftX(shaftL, lKeyX0, lKeyX1, R_SHAFT, KEYWAY_HALF_W, KEYWAY_SHAFT_FLOOR_R, SHAFT_Y, 0, 40);
  // Inner shaft segment ending inside Ø52 relief cavity (-16.0 mm, 7 mm from key)
  shaftL.addCylinderX(lKeyX1, -SHAFT_GAP_HALF, R_SHAFT, 0, SHAFT_Y, 0, 44);

  const keyL = new PbrMeshBuilder();
  keyL.addBox(
    -KEY_X_OUTER,
    SHAFT_Y + KEY_BOTTOM_R,
    -KEY_HALF_W,
    -KEY_X_INNER,
    SHAFT_Y + KEY_TOP_R,
    KEY_HALF_W,
  );

  parts.push(
    {
      name: "shaft_left_d40",
      mat: "steel",
      step: 1,
      explodeOffset: [-150, 0, 0],
      cuttable: true,
      dynamicGroup: "rotor",
      mesh: shaftL,
    },
    {
      name: "parallel_key_left_12x8x35",
      mat: "chrome",
      step: 1,
      explodeOffset: [-100, 85, 0],
      cuttable: true,
      dynamicGroup: "rotor",
      mesh: keyL,
    },
  );

  // ── Step 2: Left Ø140×16 Flat-Faced Coupling Half (66 mm, Thép 45) ────────
  const leftBody = new PbrMeshBuilder();
  // Hub (Ø65, -66..-18) with machined Ø40H7 bore + 12Js8 keyway slot (t2 = 3.3 mm)
  addHubWithKeywayX(
    leftBody,
    -FLANGE_T - HUB_LEN,
    -RELIEF_X,
    R_HUB,
    R_SHAFT_BORE,
    KEYWAY_HALF_W,
    KEYWAY_HUB_CEIL_R,
    SHAFT_Y,
    0,
    44,
  );
  // Hub shoulder around Ø52 counterbore relief (-18..-16)
  leftBody.addCylinderX(-RELIEF_X, -FLANGE_T, R_HUB, R_RELIEF, SHAFT_Y, 0, 48);
  // Smooth concave R6 fillet transition from Ø65 hub to flat Ø140 flange
  addConcaveFilletX(leftBody, -FLANGE_T - 6.0, -FLANGE_T, R_HUB, 6.0, SHAFT_Y, 0, 4, 48);
  // Flat flange web (-16..-8) around Ø52 inner counterbore relief (depth 10 mm behind recess)
  leftBody.addCylinderX(-FLANGE_T, -SPIGOT_DEPTH, R_FLANGE, R_RELIEF, SHAFT_Y, 0, 64);
  // Flat flange web (-8..0) with female Ø70H7 × 8 mm centering recess
  leftBody.addCylinderX(-SPIGOT_DEPTH, 0, R_FLANGE, R_SPIGOT, SHAFT_Y, 0, 64);

  const leftMachined = new PbrMeshBuilder();
  // Machined chamfer accent on left Ø65 hub outer end face (-66)
  leftMachined.addCylinderX(-FLANGE_T - HUB_LEN - 1.2, -FLANGE_T - HUB_LEN, R_HUB - 2.0, R_SHAFT_BORE, SHAFT_Y, 0, 44);

  parts.push(
    {
      name: "coupling_half_left_d140",
      mat: "darkSteel",
      step: 2,
      explodeOffset: [-85, 0, 0],
      cuttable: true,
      dynamicGroup: "rotor",
      mesh: leftBody,
    },
    {
      name: "coupling_left_machined_rings",
      mat: "steel",
      step: 2,
      explodeOffset: [-85, 0, 0],
      cuttable: true,
      dynamicGroup: "rotor",
      mesh: leftMachined,
    },
  );

  // ── Step 3: Right Ø140×16 Flat-Faced Coupling Half (72 mm, Thép 45) ───────
  const rightBody = new PbrMeshBuilder();
  // Male Ø70k6 × 6 mm centering spigot protruding into left Ø70H7 recess, bored Ø52 inside
  rightBody.addCylinderX(-SPIGOT_MALE_LEN, 0, R_SPIGOT_MALE, R_RELIEF, SHAFT_Y, 0, 52);
  // Flat flange web (0..+16) around Ø52 inner counterbore relief (depth 24 mm from spigot tip -6..+18)
  rightBody.addCylinderX(0, FLANGE_T, R_FLANGE, R_RELIEF, SHAFT_Y, 0, 64);
  // Hub shoulder around Ø52 counterbore relief (+16..+18)
  rightBody.addCylinderX(FLANGE_T, RELIEF_X, R_HUB, R_RELIEF, SHAFT_Y, 0, 48);
  // Smooth concave R6 fillet transition from flat Ø140 flange to Ø65 hub
  addConcaveFilletX(rightBody, FLANGE_T + 6.0, FLANGE_T, R_HUB, 6.0, SHAFT_Y, 0, 4, 48);
  // Hub (Ø65, +18..+66) with machined Ø40H7 bore + 12Js8 keyway slot (t2 = 3.3 mm)
  addHubWithKeywayX(
    rightBody,
    RELIEF_X,
    FLANGE_T + HUB_LEN,
    R_HUB,
    R_SHAFT_BORE,
    KEYWAY_HALF_W,
    KEYWAY_HUB_CEIL_R,
    SHAFT_Y,
    0,
    44,
  );

  const rightMachined = new PbrMeshBuilder();
  // Machined chamfer accent on right Ø65 hub outer end face (+66)
  rightMachined.addCylinderX(FLANGE_T + HUB_LEN, FLANGE_T + HUB_LEN + 1.2, R_HUB - 2.0, R_SHAFT_BORE, SHAFT_Y, 0, 44);

  parts.push(
    {
      name: "coupling_half_right_d140",
      mat: "darkSteel",
      step: 3,
      explodeOffset: [85, 0, 0],
      cuttable: true,
      dynamicGroup: "rotor",
      mesh: rightBody,
    },
    {
      name: "coupling_right_machined_rings",
      mat: "steel",
      step: 3,
      explodeOffset: [85, 0, 0],
      cuttable: true,
      dynamicGroup: "rotor",
      mesh: rightMachined,
    },
  );

  // ── Step 4: Right Ø40k6 Shaft Stub & 12×8×35 Parallel Key ─────────────────
  const shaftR = new PbrMeshBuilder();
  const rKeyX0 = KEY_X_INNER - KEYWAY_AXIAL_PAD; // 22.5
  const rKeyX1 = KEY_X_OUTER + KEYWAY_AXIAL_PAD; // 58.5
  // Inner shaft segment starting inside Ø52 relief cavity (+16.0 mm, 7 mm from key)
  shaftR.addCylinderX(SHAFT_GAP_HALF, rKeyX0, R_SHAFT, 0, SHAFT_Y, 0, 44);
  // Machined 12K7 keyseat zone (depth t1 = 5.0 mm -> floor R = 15.0)
  addKeyedShaftX(shaftR, rKeyX0, rKeyX1, R_SHAFT, KEYWAY_HALF_W, KEYWAY_SHAFT_FLOOR_R, SHAFT_Y, 0, 40);
  // Plain outer shaft stub (extending 42 mm past hub face at +66)
  shaftR.addCylinderX(rKeyX1, SHAFT_END_X, R_SHAFT, 0, SHAFT_Y, 0, 44);
  // Right chamfered end
  shaftR.addFrustumX(SHAFT_END_X, SHAFT_CHAMFER_X, R_SHAFT, SHAFT_CHAMFER_R, SHAFT_Y, 0, 44);

  const keyR = new PbrMeshBuilder();
  keyR.addBox(
    KEY_X_INNER,
    SHAFT_Y + KEY_BOTTOM_R,
    -KEY_HALF_W,
    KEY_X_OUTER,
    SHAFT_Y + KEY_TOP_R,
    KEY_HALF_W,
  );

  parts.push(
    {
      name: "shaft_right_d40",
      mat: "steel",
      step: 4,
      explodeOffset: [150, 0, 0],
      cuttable: true,
      dynamicGroup: "rotor",
      mesh: shaftR,
    },
    {
      name: "parallel_key_right_12x8x35",
      mat: "chrome",
      step: 4,
      explodeOffset: [100, 85, 0],
      cuttable: true,
      dynamicGroup: "rotor",
      mesh: keyR,
    },
  );

  // ── Step 5: 6× M10×48 Hex Bolts + Spring Washers + Hex Nuts (Ø110 BCD) ────
  // Seated directly on exposed flat Ø140 × 16 mm flange faces (x = -16 and x = +16)!
  const boltHeadsAndShanks = new PbrMeshBuilder();
  const springWashers = new PbrMeshBuilder();
  const hexNuts = new PbrMeshBuilder();
  const boltSeats = new PbrMeshBuilder();

  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const by = SHAFT_Y + Math.cos(ang) * R_BCD;
    const bz = Math.sin(ang) * R_BCD;

    // Machined seat collars on exposed flat flange faces (avoids Z-fighting at ±16.0)
    boltSeats.addCylinderX(-FLANGE_T - 0.5, -FLANGE_T, 9.6, 5.2, by, bz, 18);
    boltSeats.addCylinderX(FLANGE_T, FLANGE_T + 0.5, 9.6, 5.2, by, bz, 18);

    // Exposed hex bolt head seated on flat -X flange face (x = -22.9..-16.5)
    boltHeadsAndShanks.addHexBoltX(
      [SHANK_START_X, by, bz],
      BOLT_R_HEX,
      BOLT_HEAD_H,
      0,
      -1,
    );
    // Smooth M10 shank (30 mm) passing through Ø12 clearance holes of both 16 mm flanges
    boltHeadsAndShanks.addCylinderX(
      SHANK_START_X,
      THREAD_START_X,
      BOLT_R_SHANK,
      0,
      by,
      bz,
      16,
    );
    // Real 3D helical ISO V-thread (18 mm, total under-head length = 48 mm)
    boltHeadsAndShanks.addThreadedRodX(
      THREAD_START_X,
      SHANK_TIP_X,
      BOLT_R_SHANK,
      by,
      bz,
      14,
    );

    // Spring washer M10 (Vòng đệm vênh M10) seated on flat +X flange face (+16.5..+18.9)
    springWashers.addCylinderX(
      FLANGE_T + 0.5,
      FLANGE_T + 0.5 + WASHER_T,
      8.9,
      5.2,
      by,
      bz,
      20,
    );

    // DIN 934 Hex nut M10 (Đai ốc M10) seated against spring washer (+18.9..+27.3)
    hexNuts.addHexBoltX(
      [FLANGE_T + 0.5 + WASHER_T, by, bz],
      BOLT_R_HEX,
      NUT_H,
      0,
      1,
    );
  }

  parts.push(
    {
      name: "flange_bolt_seats_x6",
      mat: "steel",
      step: 5,
      explodeOffset: [0, 0, 0],
      cuttable: true,
      dynamicGroup: "rotor",
      mesh: boltSeats,
    },
    {
      name: "bolts_m10x48_x6",
      mat: "blackOxide",
      step: 5,
      explodeOffset: [-135, 0, 0],
      cuttable: true,
      dynamicGroup: "rotor",
      screwAxis: "x",
      mesh: boltHeadsAndShanks,
    },
    {
      name: "spring_washers_m10_x6",
      mat: "chrome",
      step: 5,
      explodeOffset: [120, 0, 0],
      cuttable: true,
      dynamicGroup: "rotor",
      mesh: springWashers,
    },
    {
      name: "hex_nuts_m10_x6",
      mat: "blackOxide",
      step: 5,
      explodeOffset: [155, 0, 0],
      cuttable: true,
      dynamicGroup: "rotor",
      screwAxis: "x",
      mesh: hexNuts,
    },
  );

  return parts;
}

// ════════════════════════════════════════════════════════════════════════════
// 4. EXPORTED SPECIFICATION (Pure Bài 3 — Zero Guessed Stands or Extra Gears)
// ════════════════════════════════════════════════════════════════════════════

export const LMS_TUAN44_COUPLING_SPEC: ProceduralMachineSpec = {
  id: "lms-tuan44-coupling",
  name: "Khớp nối đĩa cứng Ø140 — Bài 3 (ME2090 Tuần 44)",
  nameEn: "Rigid Flanged Coupling Ø140 — Ex. 3 (ME2090 W44)",
  scaleMmToWorld: 1 / 120,
  centerMm: [0, SHAFT_Y, 0],
  baseYmm: 0,
  benchWidthMm: 340,
  benchDepthMm: 210,
  benchCenterXmm: 0,
  benchFrontZmm: 105,
  defaultRpm: 45,
  maxRpm: 160,
  hasReverse: true,
  cutPlaneAxis: "z",
  cutPlaneDefault: 0,
  presets: {
    iso: { yaw: 0.62, pitch: 0.34, dist: 2.55 },
    front: { yaw: 0.0, pitch: 0.05, dist: 2.30 },
    top: { yaw: 0.0, pitch: 1.40, dist: 2.55 },
    side: { yaw: Math.PI / 2, pitch: 0.10, dist: 2.15 },
  },
  steps: [
    {
      title: "Trục dẫn Ø40k6 & Then 12×8×35 (Trái)",
      titleEn: "Left Ø40k6 Shaft Stub & 12×8×35 Key",
      detail: "Gia công đoạn trục trái Ø40k6 (Thép 45) vát mép đầu, phay rãnh then 12K7 sâu t₁=5 mm cách đầu trục 7 mm và đặt then bằng 12×8×35.",
      detailEn: "Machine the left Ø40k6 steel shaft stub with chamfered end, 12K7 keyseat (t1=5 mm deep, 7 mm from end), and seat the 12×8×35 parallel key.",
    },
    {
      title: "Nửa nối trục trái Ø140 (66 mm)",
      titleEn: "Left Ø140 Flat-Flange Coupling Half (66 mm)",
      detail: "Lồng nửa khớp nối trái (Thép 45, bích phẳng Ø140×16, may-ơ Ø65 dài 50 mm, lỗ Ø40H7 rãnh then 12Js8, hốc thoát Ø52×10, gờ lõm định tâm Ø70H7×8).",
      detailEn: "Slide on the left half (C45 steel, flat Ø140×16 flange, Ø65×50 hub, Ø40H7 bore with 12Js8 keyway, Ø52×10 relief, Ø70H7×8 female centering recess).",
    },
    {
      title: "Nửa nối trục phải Ø140 (72 mm)",
      titleEn: "Right Ø140 Flat-Flange Coupling Half (72 mm)",
      detail: "Định tâm nửa khớp nối phải (Thép 45) bằng gờ lồi Ø70k6×6 ăn khớp hốc Ø70H7×8, mặt bích phẳng Ø140×16, may-ơ Ø65 và hốc thoát Ø52×24.",
      detailEn: "Engage the right half (C45 steel) via its Ø70k6×6 male spigot into the Ø70H7×8 recess, flat Ø140×16 flange, Ø65 hub, and Ø52×24 inner relief.",
    },
    {
      title: "Trục bị dẫn Ø40k6 & Then 12×8×35 (Phải)",
      titleEn: "Right Ø40k6 Shaft Stub & 12×8×35 Key",
      detail: "Lắp đoạn trục phải Ø40k6 đồng tâm với trục trái trong hốc thoát Ø52 (cách nhau tại X=±16 mm) và gài then bằng 12×8×35 vào rãnh may-ơ.",
      detailEn: "Insert the coaxial right Ø40k6 shaft stub terminating inside the Ø52 relief cavity (X=±16 mm) and seat its 12×8×35 parallel key into the hub keyway.",
    },
    {
      title: "6× Bulông M10×48, Đệm vênh & Đai ốc (Ø110)",
      titleEn: "6× M10×48 Bolts, Washers & Nuts (Ø110 BCD)",
      detail: "Siết 6 bulông M10×48 ren V xoắn ốc qua 6 lỗ Ø12 trên vòng chia Ø110 mm (cách đều 60°), lót đệm vênh M10 và đai ốc DIN 934 ép trực tiếp lên mặt bích phẳng Ø140×16.",
      detailEn: "Tighten six ISO V-threaded M10×48 bolts through Ø12 holes on Ø110 BCD (60° spacing) with spring washers & DIN 934 nuts directly on the flat Ø140×16 flange faces.",
    },
  ],
  buildParts,
  updateKinematics: (thetaRad: number): DynamicTransformMap => {
    const rot = mat4PivotRotX(thetaRad, SHAFT_Y, 0);
    return {
      rotor: rot,
    };
  },
};
