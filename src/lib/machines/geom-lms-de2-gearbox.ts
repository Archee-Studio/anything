// ME Lab ME2089 Final Exam (17/12/2024) — Đề 2: Single-Stage Spur Gearbox Assembly
// Exact 1:1 millimeter reconstruction from D:\De5_PA1\GiaiDe_De2_HK241_HopGiamToc\nguon\ve.py
// Gear pair: m = 2 mm, z₁ = 20 (d₁ = 40 mm), z₂ = 60 (d₂ = 120 mm), center distance a = 80 mm.
// Coordinate system (mm):
//   X = axial shaft direction (x = 0 left outer housing face, 26 left wall, 55 cavity, 35 right wall -> 116)
//   Y = vertical (y = 0 Output Shaft II axis, y = +80 Input Shaft I axis, y = -85 base feet bottom)
//   Z = front/back depth (z = 0 is the exact A3 exam cross-section cutaway plane)

import {
  mat4PivotRotX,
  PbrMeshBuilder,
  type DynamicTransformMap,
  type MachinePartDef,
  type ProceduralMachineSpec,
} from "../webgl-pbr-engine";

// ════════════════════════════════════════════════════════════════════════════
// EXACT DIMENSION CONSTANTS (mm, from ve.py)
// ════════════════════════════════════════════════════════════════════════════

const CENTER_DIST = 80; // a = 80 mm (Input Shaft I at y=+80, Output Shaft II at y=0)
const WALL_LEFT_END = 26; // x = 0..26
const CAVITY_RIGHT_END = 81; // x = 26..81 (width = 55 mm)
const HOUSING_RIGHT_END = 116; // x = 81..116 (wall = 35 mm)

const BASE_Y = -85; // foot bottom plane resting on machinist table
const GEAR_X0 = 36;
const GEAR_X1 = 71; // face width b = 35 mm

const MOD = 2;
const Z1 = 20;
const Z2 = 60;
const R1_PITCH = (MOD * Z1) / 2; // 20 mm
const R2_PITCH = (MOD * Z2) / 2; // 60 mm
const TOOTH_DEPTH = MOD * 2.25; // 4.5 mm (ha = 2.0, hf = 2.5)

// Bearing 204 (Input Shaft I): 20 × 47 × 14
const BRG204_ID = 20;
const BRG204_OD = 47; // rOut = 23.5
const BRG204_W = 14;

// Bearing 206 (Output Shaft II): 30 × 62 × 16
const BRG206_ID = 30;
const BRG206_OD = 62; // rOut = 31
const BRG206_W = 16;

// Signature Bearing Cap dimensions (ve.py)
const CAP1_FLANGE_R = 38.5; // bottom edge = 80 - 38.5 = 41.5 mm
const CAP2_FLANGE_R = 46.0;
const CAP2_TOP_TRIM_Y = 39.0; // flat-trimmed -> 41.5 - 39.0 = +2.5 mm gap to Cap 1!
const CAP3_FLANGE_R = 46.0;

// Half-depths along Z (symmetric around A3 section plane z = 0)
const CAVITY_HALF_Z_LOW = 70; // clears gear z₂ rTip = 62 mm by +8 mm
const OUTER_HALF_Z_LOW = 81; // 11 mm cast wall around output gear
const FOOT_HALF_Z = 98; // wide mounting feet for stability

// ════════════════════════════════════════════════════════════════════════════
// GEOMETRY HELPERS (Outward-wound extrusions & exact tooth phase alignment)
// ════════════════════════════════════════════════════════════════════════════

type Pt2 = [number, number];

/** Rotate every vertex and normal in a PbrMeshBuilder around the X axis through (cy, cz). */
function rotateMeshX(mesh: PbrMeshBuilder, angleRad: number, cy: number, cz: number): void {
  const c = Math.cos(angleRad);
  const s = Math.sin(angleRad);
  const v = mesh.verts;
  for (let i = 0; i < v.length; i += 6) {
    const dy = v[i + 1]! - cy;
    const dz = v[i + 2]! - cz;
    v[i + 1] = cy + dy * c - dz * s;
    v[i + 2] = cz + dy * s + dz * c;
    const ny = v[i + 4]!;
    const nz = v[i + 5]!;
    v[i + 4] = ny * c - nz * s;
    v[i + 5] = ny * s + nz * c;
  }
}

/** Signed 2D polygon area (>0 means CCW in (u, v) plane). */
function polyArea(pts: Pt2[]): number {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]!;
    const q = pts[(i + 1) % pts.length]!;
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a * 0.5;
}

/**
 * Extrude a closed, convex-or-annular-friendly 2D YZ profile along X from x0 to x1.
 * Profile points are [y, z] pairs.
 */
function addRingExtrudeX(
  mesh: PbrMeshBuilder,
  outer: Pt2[],
  innerR: number,
  x0: number,
  x1: number,
  cy = 0,
  cz = 0,
): void {
  const lo = Math.min(x0, x1);
  const hi = Math.max(x0, x1);
  if (hi - lo < 1e-5 || outer.length < 3) return;
  const ccw = polyArea(outer) >= 0 ? outer : [...outer].reverse();
  const n = ccw.length;

  for (let i = 0; i < n; i++) {
    const a = ccw[i]!;
    const b = ccw[(i + 1) % n]!;
    const dy = b[0] - a[0];
    const dz = b[1] - a[1];
    const len = Math.hypot(dy, dz) || 1;
    // Outward normal for CCW polygon in (y, z) plane: (dz, -dy)
    const nSide: [number, number, number] = [0, dz / len, -dy / len];

    mesh.addQuad(
      [lo, a[0], a[1]],
      [hi, a[0], a[1]],
      [hi, b[0], b[1]],
      [lo, b[0], b[1]],
      nSide, nSide, nSide, nSide,
    );

    if (innerR > 1e-4) {
      const angA = Math.atan2(a[1] - cz, a[0] - cy);
      const angB = Math.atan2(b[1] - cz, b[0] - cy);
      const iaY = cy + Math.cos(angA) * innerR;
      const iaZ = cz + Math.sin(angA) * innerR;
      const ibY = cy + Math.cos(angB) * innerR;
      const ibZ = cz + Math.sin(angB) * innerR;

      // +X annular cap
      mesh.addQuad(
        [hi, iaY, iaZ],
        [hi, a[0], a[1]],
        [hi, b[0], b[1]],
        [hi, ibY, ibZ],
        [1, 0, 0], [1, 0, 0], [1, 0, 0], [1, 0, 0],
      );
      // -X annular cap
      mesh.addQuad(
        [lo, a[0], a[1]],
        [lo, iaY, iaZ],
        [lo, ibY, ibZ],
        [lo, b[0], b[1]],
        [-1, 0, 0], [-1, 0, 0], [-1, 0, 0], [-1, 0, 0],
      );
      // Inner cylindrical wall
      const inA: [number, number, number] = [0, -Math.cos(angA), -Math.sin(angA)];
      const inB: [number, number, number] = [0, -Math.cos(angB), -Math.sin(angB)];
      mesh.addQuad(
        [hi, iaY, iaZ],
        [lo, iaY, iaZ],
        [lo, ibY, ibZ],
        [hi, ibY, ibZ],
        inA, inA, inB, inB,
      );
    } else {
      mesh.addTri([hi, cy, cz], [hi, a[0], a[1]], [hi, b[0], b[1]], [1, 0, 0], [1, 0, 0], [1, 0, 0]);
      mesh.addTri([lo, cy, cz], [lo, b[0], b[1]], [lo, a[0], a[1]], [-1, 0, 0], [-1, 0, 0], [-1, 0, 0]);
    }
  }
}

/**
 * Add a hollow rectangular-wall box slice (outer shell minus inner rectangular cavity) along X.
 * Useful for clean cast-iron housing walls with guaranteed outward normals.
 */
function addHollowBoxWallX(
  mesh: PbrMeshBuilder,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  zOut: number,
  zIn: number,
): void {
  // Back wall (-Z)
  mesh.addBox(x0, y0, -zOut, x1, y1, -zIn);
  // Front wall (+Z)
  mesh.addBox(x0, y0, zIn, x1, y1, zOut);
}

/** Build the signature flat-trimmed Bearing Cap 2 outer flange profile in (y, z) plane. */
function makeCap2FlangeProfile(r: number, topTrimY: number, segs = 36): Pt2[] {
  const pts: Pt2[] = [];
  // Arc going CCW from right edge of flat top (180 - trimAngle? wait: y=r*sin(a), z=r*cos(a))
  // Since profile is [y, z]: y = r*cos(t), z = r*sin(t) -> flat trim at y = +topTrimY!
  const aStart = (Math.acos(Math.min(1, topTrimY / r)) * 180) / Math.PI; // ~32.03°
  const aEnd = 360 - aStart; // ~327.97°
  for (let i = 0; i <= segs; i++) {
    const deg = aStart + ((aEnd - aStart) * i) / segs;
    const rad = (deg * Math.PI) / 180;
    pts.push([Math.cos(rad) * r, Math.sin(rad) * r]);
  }
  // Explicitly close along the flat top edge at y = topTrimY
  return pts;
}

// ════════════════════════════════════════════════════════════════════════════
// PART BUILDERS (1:1 mm fidelity to ve.py)
// ════════════════════════════════════════════════════════════════════════════

function buildLowerHousing(): PbrMeshBuilder {
  const m = new PbrMeshBuilder();

  // Left & Right mounting feet (ve.py: x=-9..26 & x=81..116, y=-85..-71)
  m.addBox(-9, BASE_Y, -FOOT_HALF_Z, WALL_LEFT_END, -71, FOOT_HALF_Z);
  m.addBox(CAVITY_RIGHT_END, BASE_Y, -FOOT_HALF_Z, HOUSING_RIGHT_END, -71, FOOT_HALF_Z);

  // Sump floor bridging the cavity (ve.py: x=26..81, y=-80..-72)
  m.addBox(WALL_LEFT_END, -80, -OUTER_HALF_Z_LOW, CAVITY_RIGHT_END, -72, OUTER_HALF_Z_LOW);

  // Lower cast-iron side ribs under bearing bosses (y=-72..-46)
  m.addBox(11, -72, -48, WALL_LEFT_END, -46, 48);
  m.addBox(CAVITY_RIGHT_END, -72, -48, 91, -46, 48);

  // Cavity side walls enclosing gear z₂=60 from sump (-72) up to split plane (y=0)
  addHollowBoxWallX(m, WALL_LEFT_END, CAVITY_RIGHT_END, -72, 0, OUTER_HALF_Z_LOW, CAVITY_HALF_Z_LOW);

  // Left lower bearing wall (x=0..26, y=-46..0) with Ø62H7 bore (r=31)
  // Build lower semicircular boss + rectangular flange cheeks joining side walls
  addSemiArchWallX(m, 0, WALL_LEFT_END, 0, -46, 31, OUTER_HALF_Z_LOW, "lower");
  // Right lower bearing wall (x=81..116, y=-46..0) with Ø62H7 bore (r=31)
  addSemiArchWallX(m, CAVITY_RIGHT_END, HOUSING_RIGHT_END, 0, -46, 31, OUTER_HALF_Z_LOW, "lower");

  // Outer gusset stiffening brackets on feet (front/back edge ribs)
  for (const sz of [-1, 1]) {
    const z0 = sz > 0 ? 52 : -76;
    const z1 = sz > 0 ? 76 : -52;
    m.addBox(11, -71, z0, WALL_LEFT_END, -46, z1);
    m.addBox(CAVITY_RIGHT_END, -71, z0, 91, -46, z1);
  }

  // Split-plane flange ledges at y = -8..0 for bolted housing appearance (flush at |z|=OUTER_HALF_Z_LOW)
  m.addBox(0, -8, -OUTER_HALF_Z_LOW - 10, HOUSING_RIGHT_END, 0, -OUTER_HALF_Z_LOW);
  m.addBox(0, -8, OUTER_HALF_Z_LOW, HOUSING_RIGHT_END, 0, OUTER_HALF_Z_LOW + 10);

  // Drain plug boss on right front lower sump
  m.addCylinderZ(OUTER_HALF_Z_LOW, OUTER_HALF_Z_LOW + 5, 9, 0, 53.5, -62, 16);

  return m;
}

/** Add a quad guaranteed to be wound outward along the desired normal vector. */
function addOutwardQuad(
  m: PbrMeshBuilder,
  a: [number, number, number],
  b: [number, number, number],
  c: [number, number, number],
  d: [number, number, number],
  nA: [number, number, number],
  nB: [number, number, number] = nA,
  nC: [number, number, number] = nB,
  nD: [number, number, number] = nA,
): void {
  const e1x = b[0] - a[0], e1y = b[1] - a[1], e1z = b[2] - a[2];
  const e2x = c[0] - a[0], e2y = c[1] - a[1], e2z = c[2] - a[2];
  const cx = e1y * e2z - e1z * e2y;
  const cy = e1z * e2x - e1x * e2z;
  const cz = e1x * e2y - e1y * e2x;
  if (cx * nA[0] + cy * nA[1] + cz * nA[2] >= 0) {
    m.addQuad(a, b, c, d, nA, nB, nC, nD);
  } else {
    m.addQuad(a, d, c, b, nA, nD, nC, nB);
  }
}

/**
 * Build a single watertight, manifold half-bearing-wall block (lower: y<cy, upper: y>cy)
 * with an exact cylindrical bore of radius boreR and ZERO internal walls at z = +/-boreR.
 */
function addSemiArchWallX(
  m: PbrMeshBuilder,
  x0: number,
  x1: number,
  cy: number,
  yFar: number,
  boreR: number,
  halfZ: number,
  side: "lower" | "upper",
): void {
  const segs = 24;
  const lo = Math.min(x0, x1);
  const hi = Math.max(x0, x1);
  const isLower = side === "lower";
  const signY = isLower ? -1 : 1;
  const nSplit: [number, number, number] = [0, -signY, 0];
  const nFar: [number, number, number] = [0, signY, 0];
  const nPosX: [number, number, number] = [1, 0, 0];
  const nNegX: [number, number, number] = [-1, 0, 0];

  // Outer perimeter flat walls (no internal vertical walls at z = +/-boreR!)
  addOutwardQuad(m, [lo, yFar, -halfZ], [hi, yFar, -halfZ], [hi, yFar, halfZ], [lo, yFar, halfZ], nFar);
  addOutwardQuad(m, [lo, cy, halfZ], [hi, cy, halfZ], [hi, yFar, halfZ], [lo, yFar, halfZ], [0, 0, 1]);
  addOutwardQuad(m, [lo, cy, -halfZ], [hi, cy, -halfZ], [hi, yFar, -halfZ], [lo, yFar, -halfZ], [0, 0, -1]);
  addOutwardQuad(m, [lo, cy, boreR], [hi, cy, boreR], [hi, cy, halfZ], [lo, cy, halfZ], nSplit);
  addOutwardQuad(m, [lo, cy, -halfZ], [hi, cy, -halfZ], [hi, cy, -boreR], [lo, cy, -boreR], nSplit);

  // +X and -X cheek end caps (|z| = boreR..halfZ)
  addOutwardQuad(m, [hi, cy, boreR], [hi, cy, halfZ], [hi, yFar, halfZ], [hi, yFar, boreR], nPosX);
  addOutwardQuad(m, [lo, cy, boreR], [lo, cy, halfZ], [lo, yFar, halfZ], [lo, yFar, boreR], nNegX);
  addOutwardQuad(m, [hi, cy, -halfZ], [hi, cy, -boreR], [hi, yFar, -boreR], [hi, yFar, -halfZ], nPosX);
  addOutwardQuad(m, [lo, cy, -halfZ], [lo, cy, -boreR], [lo, yFar, -boreR], [lo, yFar, -halfZ], nNegX);

  // Bore cylindrical inner wall + +X/-X arch end caps (z = -boreR..+boreR)
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI;
    const a1 = ((i + 1) / segs) * Math.PI;

    const zA = boreR * Math.cos(a0);
    const yA = cy + signY * boreR * Math.sin(a0);
    const zB = boreR * Math.cos(a1);
    const yB = cy + signY * boreR * Math.sin(a1);

    const nInA: [number, number, number] = [0, -signY * Math.sin(a0), -Math.cos(a0)];
    const nInB: [number, number, number] = [0, -signY * Math.sin(a1), -Math.cos(a1)];

    addOutwardQuad(
      m,
      [lo, yA, zA],
      [hi, yA, zA],
      [hi, yB, zB],
      [lo, yB, zB],
      nInA, nInA, nInB, nInB,
    );
    addOutwardQuad(m, [hi, yA, zA], [hi, yFar, zA], [hi, yFar, zB], [hi, yB, zB], nPosX);
    addOutwardQuad(m, [lo, yA, zA], [lo, yFar, zA], [lo, yFar, zB], [lo, yB, zB], nNegX);
  }
}

function buildUpperHousing(): PbrMeshBuilder {
  const m = new PbrMeshBuilder();

  // Split-plane flange ledges at y = 0..8 matching lower housing (flush at |z|=OUTER_HALF_Z_LOW)
  m.addBox(0, 0, -OUTER_HALF_Z_LOW - 10, HOUSING_RIGHT_END, 8, -OUTER_HALF_Z_LOW);
  m.addBox(0, 0, OUTER_HALF_Z_LOW, HOUSING_RIGHT_END, 8, OUTER_HALF_Z_LOW + 10);

  // Upper half of Output Shaft II left bearing wall (x=0..26, y=0..46) with Ø62H7 bore (r=31)
  addSemiArchWallX(m, 0, WALL_LEFT_END, 0, 46, 31, OUTER_HALF_Z_LOW, "upper");
  // Upper half of Output Shaft II right bearing wall (x=81..116, y=0..46) with Ø62H7 bore (r=31)
  addSemiArchWallX(m, CAVITY_RIGHT_END, HOUSING_RIGHT_END, 0, 46, 31, OUTER_HALF_Z_LOW, "upper");

  // Side walls enclosing gear z₂=60 from split plane (y=0) up to y=68
  addHollowBoxWallX(m, WALL_LEFT_END, CAVITY_RIGHT_END, 0, 68, OUTER_HALF_Z_LOW, CAVITY_HALF_Z_LOW);

  // Neck bridge walls between Output Shaft II boss (y=46) and Input Shaft I boss (y=56.5)
  m.addBox(0, 46, -42, WALL_LEFT_END, 56.5, 42);
  m.addBox(CAVITY_RIGHT_END, 46, -42, HOUSING_RIGHT_END, 56.5, 42);

  // Tapered upper shell narrowing toward Input Shaft I (y=68..112)
  const UPPER_HALF_Z_OUT = 46;
  const UPPER_HALF_Z_IN = 35;
  addHollowBoxWallX(m, WALL_LEFT_END, CAVITY_RIGHT_END, 68, 112, UPPER_HALF_Z_OUT, UPPER_HALF_Z_IN);

  // Stepped horizontal roof shoulder closing wide lower cavity (z=35..81) at y=66..74
  addHollowBoxWallX(m, WALL_LEFT_END, CAVITY_RIGHT_END, 66, 74, OUTER_HALF_Z_LOW, UPPER_HALF_Z_IN);

  // Top roof vault closing pinion cavity (ve.py: top at y=123, inner roof y=112)
  m.addBox(WALL_LEFT_END, 112, -UPPER_HALF_Z_OUT, CAVITY_RIGHT_END, 123, UPPER_HALF_Z_OUT);
  // Chamfered top crown fillets / boss ridge along X
  m.addBox(WALL_LEFT_END + 6, 119, -32, CAVITY_RIGHT_END - 6, 123, 32);

  // Input Shaft I LEFT bearing boss (x=0..26, y=80, z=0):
  // Bore Ø47H7 (r=23.5), outer radius 38.5 mm (matches Cap 1 flange exactly!)
  m.addCylinderX(0, WALL_LEFT_END, CAP1_FLANGE_R, BRG204_OD / 2, CENTER_DIST, 0, 40);
  // Top web uniting left bearing boss to roof (y=103.5..118.5)
  m.addBox(0, 108, -28, WALL_LEFT_END, 118.5, 28);

  // Input Shaft I RIGHT blind bearing pocket (x=81..110, y=80, z=0):
  // x=81..95: bore Ø47H7 (r=23.5) housing right Bearing 204
  m.addCylinderX(CAVITY_RIGHT_END, 95, 36, BRG204_OD / 2, CENTER_DIST, 0, 40);
  // x=95..100: clearance bore (r=16) for shaft blind tail x=95..97 (+3 mm axial clearance!)
  m.addCylinderX(95, 100, 36, 16, CENTER_DIST, 0, 32);
  // x=100..110: solid closed blind end wall (ve.py outer rounded boss reaches x=110)
  m.addCylinderX(100, 110, 36, 0, CENTER_DIST, 0, 40);
  // Vertical rib anchoring right pocket into upper housing roof & lower neck
  m.addBox(CAVITY_RIGHT_END, 46, -28, 98, 112, 28);

  return m;
}

function buildInputPinionShaft(): PbrMeshBuilder {
  const m = new PbrMeshBuilder();
  const y = CENTER_DIST;

  // Chamfer x=-31..-29 (r=5.5 -> 7.5)
  m.addFrustumX(-31, -29, 5.5, 7.5, y, 0, 28);
  // Ø15 keyed input end (x=-29..-13, r=7.5)
  m.addCylinderX(-29, -13, 7.5, 0, y, 0, 32);
  // Ø18 oil seal journal (x=-13..12, r=9.0)
  m.addCylinderX(-13, 12, 9.0, 0, y, 0, 32);
  // Ø20 left bearing 204 journal (x=12..26, r=10.0)
  m.addCylinderX(12, 26, 10.0, 0, y, 0, 32);
  // Ø28 left shoulder (x=26..36, r=14.0, len=10)
  m.addCylinderX(26, 36, 14.0, 0, y, 0, 32);

  // Integral Pinion z₁ = 20, m = 2, d₁ = 40 mm (x=36..71, solid)
  const pinion = new PbrMeshBuilder();
  pinion.addSpurGearX(GEAR_X0, GEAR_X1, R1_PITCH, Z1, 0, y, 0, TOOTH_DEPTH);
  // Align tooth #10 center to exact angle 180° (-Y) so mating tooth/valley mesh with zero collision!
  const step1 = (Math.PI * 2) / Z1;
  rotateMeshX(pinion, -0.37 * step1, y, 0);
  // Append pinion into shaft mesh
  const vBase = m.verts.length / 6;
  for (let i = 0; i < pinion.verts.length; i++) m.verts.push(pinion.verts[i]!);
  for (let i = 0; i < pinion.idx.length; i++) m.idx.push(pinion.idx[i]! + vBase);

  // Ø28 right shoulder (x=71..81, r=14.0, len=10)
  m.addCylinderX(71, 81, 14.0, 0, y, 0, 32);
  // Ø20 right bearing 204 journal (x=81..95, r=10.0)
  m.addCylinderX(81, 95, 10.0, 0, y, 0, 32);
  // Blind tail chamfer (x=95..97, r=10 -> 8)
  m.addFrustumX(95, 97, 10.0, 8.0, y, 0, 28);

  return m;
}

function buildInputKeywayMarker(): PbrMeshBuilder {
  // Subtle dark keyway seat visually recessed along top of Ø15 input end (b=5 mm, x=-30..-18.5)
  const m = new PbrMeshBuilder();
  m.addBox(-30, CENTER_DIST + 5.6, -2.5, -18.5, CENTER_DIST + 7.65, 2.5);
  return m;
}

function buildOutputShaft(): PbrMeshBuilder {
  const m = new PbrMeshBuilder();

  // Chamfer x=8..10 (r=13 -> 15)
  m.addFrustumX(8, 10, 13.0, 15.0, 0, 0, 32);
  // Ø30 left bearing 206 journal (x=10..26, r=15.0)
  m.addCylinderX(10, 26, 15.0, 0, 0, 0, 36);
  // Ø40 shaft shoulder (x=26..36, r=20.0, len=10)
  m.addCylinderX(26, 36, 20.0, 0, 0, 0, 40);
  // Ø32 gear seat (x=36..71, r=16.0, len=35)
  m.addCylinderX(36, 71, 16.0, 0, 0, 0, 40);
  // Ø30 spacer + right bearing 206 journal (x=71..97, r=15.0, len=26)
  m.addCylinderX(71, 97, 15.0, 0, 0, 0, 36);
  // Ø28 oil seal journal (x=97..132, r=14.0)
  m.addCylinderX(97, 132, 14.0, 0, 0, 0, 36);
  // Ø25 keyed output end (x=132..157, r=12.5)
  m.addCylinderX(132, 157, 12.5, 0, 0, 0, 36);
  // Chamfer x=157..159 (r=12.5 -> 10.5)
  m.addFrustumX(157, 159, 12.5, 10.5, 0, 0, 32);

  return m;
}

function buildOutputKeywayMarker(): PbrMeshBuilder {
  // Dark keyway seat visually showing the b=8 mm keyway on Ø25 output end (x=138..158)
  const m = new PbrMeshBuilder();
  m.addBox(138, 9.6, -4.0, 158, 12.65, 4.0);
  return m;
}

function buildGearZ2(): PbrMeshBuilder {
  const m = new PbrMeshBuilder();

  // Outer toothed rim z₂=60, m=2, d₂=120 mm (x=36..71, boreR=47 -> 10.5 mm thick rim wall)
  const rim = new PbrMeshBuilder();
  rim.addSpurGearX(GEAR_X0, GEAR_X1, R2_PITCH, Z2, 47, 0, 0, TOOTH_DEPTH);
  // Align tooth #0 center to exact angle 0° (+Y) so +Math.PI/60 places valley #0 dead-center at +Y!
  const step2 = (Math.PI * 2) / Z2;
  rotateMeshX(rim, -0.37 * step2, 0, 0);
  const vBase = m.verts.length / 6;
  for (let i = 0; i < rim.verts.length; i++) m.verts.push(rim.verts[i]!);
  for (let i = 0; i < rim.idx.length; i++) m.idx.push(rim.idx[i]! + vBase);

  // Recessed machined web (x=45..62, rOut=47.5, rIn=25.5)
  m.addCylinderX(45, 62, 47.5, 25.5, 0, 0, 48);

  // Central hub boss (x=36..71, rOut=26.5, rIn=16.0 matching Ø32H7/k6)
  m.addCylinderX(GEAR_X0, GEAR_X1, 26.5, 16.0, 0, 0, 40);

  return m;
}

function buildParallelKey(): PbrMeshBuilder {
  // TCVN 2261 parallel key 10 × 8 × 28 (ve.py: x=39.5..67.5, y=11..19, z=-5..5)
  const m = new PbrMeshBuilder();
  m.addBox(39.5, 11.0, -5.0, 67.5, 19.0, 5.0);
  return m;
}

function buildSpacerSleeve(): PbrMeshBuilder {
  // Spacer sleeve (bạc chặn) between gear z₂ and right Bearing 206 (ve.py: x=71..81, r=15..21)
  const m = new PbrMeshBuilder();
  m.addCylinderX(71, 81, 21.0, 15.0, 0, 0, 36);
  return m;
}

function buildBearing204Pair(): PbrMeshBuilder {
  const m = new PbrMeshBuilder();
  // Left Bearing 204: x = 12..26, y = 80
  m.addBallBearingX(12, 12 + BRG204_W, BRG204_ID, BRG204_OD, 8, CENTER_DIST, 0);
  // Right Bearing 204: x = 81..95, y = 80
  m.addBallBearingX(CAVITY_RIGHT_END, CAVITY_RIGHT_END + BRG204_W, BRG204_ID, BRG204_OD, 8, CENTER_DIST, 0);
  return m;
}

function buildBearing206Pair(): PbrMeshBuilder {
  const m = new PbrMeshBuilder();
  // Left Bearing 206: x = 10..26, y = 0
  m.addBallBearingX(10, 10 + BRG206_W, BRG206_ID, BRG206_OD, 10, 0, 0);
  // Right Bearing 206: x = 81..97, y = 0
  m.addBallBearingX(CAVITY_RIGHT_END, CAVITY_RIGHT_END + BRG206_W, BRG206_ID, BRG206_OD, 10, 0, 0);
  return m;
}

function buildOilSeal18x35x8(): PbrMeshBuilder {
  // Input shaft rubber oil seal 18-35-8 seated in Cap 1 (x=-8..0, y=80)
  const m = new PbrMeshBuilder();
  m.addCylinderX(-8, -5.0, 17.5, 9.0, CENTER_DIST, 0, 36);
  m.addCylinderX(-5.0, 0, 17.5, 13.0, CENTER_DIST, 0, 36);
  m.addCylinderX(-5.0, 0, 9.9, 9.0, CENTER_DIST, 0, 36);
  return m;
}

function buildOilSeal28x45x8(): PbrMeshBuilder {
  // Output shaft rubber oil seal 28-45-8 seated in Cap 3 (x=116..124, y=0)
  const m = new PbrMeshBuilder();
  m.addCylinderX(121.0, 124.0, 22.5, 14.0, 0, 0, 40);
  m.addCylinderX(116.0, 121.0, 22.5, 18.0, 0, 0, 40);
  m.addCylinderX(116.0, 121.0, 14.9, 14.0, 0, 0, 40);
  return m;
}

function buildOilSealSprings(): PbrMeshBuilder {
  // Internal steel garter springs facing INTO the gearbox housing (ve.py)
  const m = new PbrMeshBuilder();
  m.addCylinderX(-3.8, -2.4, 11.8, 10.4, CENTER_DIST, 0, 32);
  m.addCylinderX(118.4, 119.8, 16.8, 15.4, 0, 0, 36);
  return m;
}

function buildCap1OpenInput(): PbrMeshBuilder {
  // Bearing Cap 1 (left input, OPEN, round flange R = 38.5 mm, ve.py)
  const m = new PbrMeshBuilder();
  // Outer flange x = -8..0, bore for 18-35-8 oil seal (r=17.5)
  m.addCylinderX(-8, 0, CAP1_FLANGE_R, 17.5, CENTER_DIST, 0, 40);
  // Retaining lip wall x = 0..7, bore clearing Ø18 shaft (r=9.2)
  m.addCylinderX(0, 7, BRG204_OD / 2, 9.2, CENTER_DIST, 0, 36);
  // Spigot collar x = 7..12, seating against Bearing 204 outer race (r=18.5..23.5)
  m.addCylinderX(7, 12, BRG204_OD / 2, 18.5, CENTER_DIST, 0, 36);
  return m;
}

function buildCap2ClosedOutput(): PbrMeshBuilder {
  // Bearing Cap 2 (left output, CLOSED, signature TOP FLANGE FLAT-TRIMMED at y = +39.0 mm!)
  const m = new PbrMeshBuilder();
  const flangeProfile = makeCap2FlangeProfile(CAP2_FLANGE_R, CAP2_TOP_TRIM_Y, 36);
  // Solid outer flange plate x = -8..0 (closed!)
  addRingExtrudeX(m, flangeProfile, 0, -8, 0, 0, 0);
  // Inner closed wall x = 0..5 (clears output shaft left end x=8 by +3 mm!)
  m.addCylinderX(0, 5, BRG206_OD / 2, 0, 0, 0, 40);
  // Spigot collar x = 5..10 seating against Bearing 206 outer race (r=26..31)
  m.addCylinderX(5, 10, BRG206_OD / 2, 26.0, 0, 0, 40);
  return m;
}

function buildCap3OpenOutput(): PbrMeshBuilder {
  // Bearing Cap 3 (right output, OPEN, round flange R = 46 mm, spigot len = 19 mm, ve.py)
  const m = new PbrMeshBuilder();
  // Spigot collar x = 97..109 seating against Bearing 206 outer race (r=26..31)
  m.addCylinderX(97, 109, BRG206_OD / 2, 26.0, 0, 0, 40);
  // Retaining lip wall x = 109..116, bore clearing Ø28 shaft (r=14.25)
  m.addCylinderX(109, 116, BRG206_OD / 2, 14.25, 0, 0, 40);
  // Round flange x = 116..124, bore for 28-45-8 oil seal (r=22.5)
  m.addCylinderX(116, 124, CAP3_FLANGE_R, 22.5, 0, 0, 44);
  return m;
}

function buildCapScrews(): PbrMeshBuilder {
  // 9× M5×14 hex cap screws (3 per bearing cap), exact ve.py head r=4.4, h=3.5, shank=14
  const m = new PbrMeshBuilder();

  // Cap 1 (left input, y=80, bolt circle R=31): angles 90°, 210°, 330° -> top screw on A3 section plane!
  const cap1Angles = [90, 210, 330];
  for (const deg of cap1Angles) {
    const rad = (deg * Math.PI) / 180;
    const py = CENTER_DIST + Math.sin(rad) * 31.0;
    const pz = Math.cos(rad) * 31.0;
    m.addHexBoltX([-8, py, pz], 4.4, 3.5, 14, -1);
  }

  // Cap 2 (left output, y=0, bolt circle R=38.5): angles 270°, 30°, 150° -> bottom screw on A3 section plane!
  const cap2Angles = [270, 30, 150];
  for (const deg of cap2Angles) {
    const rad = (deg * Math.PI) / 180;
    const py = Math.sin(rad) * 38.5;
    const pz = Math.cos(rad) * 38.5;
    m.addHexBoltX([-8, py, pz], 4.4, 3.5, 14, -1);
  }

  // Cap 3 (right output, y=0, bolt circle R=38.5): angles 270°, 30°, 150° -> bottom screw on A3 section plane!
  for (const deg of cap2Angles) {
    const rad = (deg * Math.PI) / 180;
    const py = Math.sin(rad) * 38.5;
    const pz = Math.cos(rad) * 38.5;
    m.addHexBoltX([124, py, pz], 4.4, 3.5, 14, 1);
  }

  return m;
}

// ════════════════════════════════════════════════════════════════════════════
// EXPORTED MACHINE SPECIFICATION (7-Step Assembly + Exact 1:3 Gear Kinematics)
// ════════════════════════════════════════════════════════════════════════════

export const LMS_DE2_GEARBOX_SPEC: ProceduralMachineSpec = {
  id: "lms-de2-gearbox",
  name: "Hộp giảm tốc 1 cấp (Đề 2 HK241)",
  nameEn: "Single-Stage Spur Gearbox (ME Lab ME2089 Đề 2)",
  scaleMmToWorld: 0.011,
  centerMm: [58, 19, 0],
  baseYmm: BASE_Y,
  benchWidthMm: 310,
  benchDepthMm: 270,
  benchCenterXmm: 58,
  benchFrontZmm: 135,
  defaultRpm: 180,
  maxRpm: 420,
  hasReverse: true,
  cutPlaneAxis: "z",
  cutPlaneDefault: 0,
  presets: {
    iso: { yaw: 0.62, pitch: 0.34, dist: 3.85 },
    front: { yaw: 0.0, pitch: 0.05, dist: 3.35 },
    top: { yaw: 0.0, pitch: 1.48, dist: 3.9 },
    side: { yaw: Math.PI / 2, pitch: 0.08, dist: 3.55 },
  },
  steps: [
    {
      title: "Thân hộp dưới (Gang xám)",
      titleEn: "Lower Cast-Iron Housing",
      detail: "Bệ chân đế tỳ mặt bàn (-85 mm), vách trái 26 mm, lòng hộp 55 mm, vách phải 35 mm, lỗ ổ Ø62H7.",
      detailEn: "Split lower sump resting on y=-85 mm, 26/55/35 mm walls, Ø62H7 lower bearing bores.",
    },
    {
      title: "Trục vào liền bánh răng z₁=20 & 2 ổ bi 204",
      titleEn: "Input Pinion-Shaft I & 204 Bearings",
      detail: "Trục vào y=+80 mm, bánh răng liền trục z₁=20, m=2, d₁=40 mm, 2 ổ bi 204 (20×47×14).",
      detailEn: "Pinion-shaft at y=+80 mm (z₁=20, m=2, d₁=40 mm) supported by 2× 204 ball bearings (20×47×14).",
    },
    {
      title: "Trục ra, then 10×8×28, bánh răng z₂=60 & 2 ổ bi 206",
      titleEn: "Output Shaft II, Key, Gear z₂=60 & 206 Bearings",
      detail: "Then bằng 10×8×28 lắp bánh răng z₂=60 (d₂=120 mm, tỉ số 1:3), bạc chặn 10 mm, 2 ổ bi 206.",
      detailEn: "Output shaft y=0, 10×8×28 key, z₂=60 gear (d₂=120 mm, 1:3 ratio), 10 mm spacer, 2× 206 bearings.",
    },
    {
      title: "Nắp hộp trên (Gang xám)",
      titleEn: "Upper Cast-Iron Housing Cover",
      detail: "Nắp trên ghép theo mặt chia trục ra y=0, lỗ ổ 204 trái Ø47H7, hốc kín phải sâu 14 mm.",
      detailEn: "Upper lid along split plane y=0, left Ø47H7 bore, closed 14 mm right pocket for input tail.",
    },
    {
      title: "Vòng phớt 18-35-8 & 28-45-8",
      titleEn: "Oil Seals (18-35-8 & 28-45-8)",
      detail: "Phớt cao su chắn dầu trục vào (18×35×8) và trục ra (28×45×8), mặt hở lò xo quay vào trong hộp.",
      detailEn: "Rubber lip seals for input (18-35-8) and output (28-45-8) with garter springs facing inward.",
    },
    {
      title: "Nắp ổ 1, 2 (vát phẳng 39), 3",
      titleEn: "Bearing Caps 1, 2 (Flat-Trimmed) & 3",
      detail: "Nắp 1 bích R38,5; nắp 2 kín vát phẳng y=39 mm tránh đụng nắp 1 (khe hở +2,5 mm); nắp 3 bích R46.",
      detailEn: "Cap 1 R38.5; closed Cap 2 flat-trimmed at y=39 mm (+2.5 mm gap to Cap 1); Cap 3 round R46.",
    },
    {
      title: "9 vít nắp ổ M5×14",
      titleEn: "9× M5×14 Cap Screws",
      detail: "Mỗi nắp ổ bắt 3 vít M5×14 (vòng tâm Ø62 cho nắp 1, Ø77 cho nắp 2 & 3).",
      detailEn: "3× M5×14 hex screws per cap on R31 (Cap 1) and R38.5 (Caps 2 & 3) bolt circles.",
    },
  ],
  buildParts: (): MachinePartDef[] => [
    // Step 1: Lower Housing
    {
      name: "Lower Housing Base (ral7031)",
      mat: "ral7031",
      step: 1,
      explodeOffset: [0, 0, 0],
      cuttable: true,
      mesh: buildLowerHousing(),
    },

    // Step 2: Input Pinion-Shaft I + 2× Bearing 204
    {
      name: "Input Pinion-Shaft I (z₁=20, m=2)",
      mat: "steel",
      step: 2,
      explodeOffset: [-110, 0, 0],
      cuttable: false,
      dynamicGroup: "inputShaft",
      mesh: buildInputPinionShaft(),
    },
    {
      name: "Input Shaft Keyway Slot (b=5)",
      mat: "blackOxide",
      step: 2,
      explodeOffset: [-110, 0, 0],
      cuttable: false,
      dynamicGroup: "inputShaft",
      mesh: buildInputKeywayMarker(),
    },
    {
      name: "2× Ball Bearing 204 (20×47×14)",
      mat: "chrome",
      step: 2,
      explodeOffset: [-60, 0, 0],
      cuttable: false,
      mesh: buildBearing204Pair(),
    },

    // Step 3: Output Shaft II + Key 10×8×28 + Gear z₂=60 + Spacer + 2× Bearing 206
    {
      name: "Output Shaft II (Ø30/Ø32/Ø25)",
      mat: "steel",
      step: 3,
      explodeOffset: [110, 0, 0],
      cuttable: false,
      dynamicGroup: "outputShaft",
      mesh: buildOutputShaft(),
    },
    {
      name: "Output Shaft Keyway Slot (b=8)",
      mat: "blackOxide",
      step: 3,
      explodeOffset: [110, 0, 0],
      cuttable: false,
      dynamicGroup: "outputShaft",
      mesh: buildOutputKeywayMarker(),
    },
    {
      name: "Parallel Key 10×8×28 (TCVN 2261)",
      mat: "darkSteel",
      step: 3,
      explodeOffset: [0, 40, 0],
      cuttable: false,
      dynamicGroup: "outputShaft",
      mesh: buildParallelKey(),
    },
    {
      name: "Spur Gear z₂=60 (m=2, d₂=120)",
      mat: "steel",
      step: 3,
      explodeOffset: [0, -55, 0],
      cuttable: false,
      dynamicGroup: "outputShaft",
      mesh: buildGearZ2(),
    },
    {
      name: "Spacer Sleeve (Ø42/Ø30×10)",
      mat: "darkSteel",
      step: 3,
      explodeOffset: [75, 0, 0],
      cuttable: false,
      dynamicGroup: "outputShaft",
      mesh: buildSpacerSleeve(),
    },
    {
      name: "2× Ball Bearing 206 (30×62×16)",
      mat: "chrome",
      step: 3,
      explodeOffset: [55, 0, 0],
      cuttable: false,
      mesh: buildBearing206Pair(),
    },

    // Step 4: Upper Housing Cover
    {
      name: "Upper Housing Cover (ral7031)",
      mat: "ral7031",
      step: 4,
      explodeOffset: [0, 105, 0],
      cuttable: true,
      mesh: buildUpperHousing(),
    },

    // Step 5: Oil Seals 18-35-8 & 28-45-8 + Garter Springs
    {
      name: "Oil Seal 18-35-8 (Input)",
      mat: "rubber",
      step: 5,
      explodeOffset: [-80, 0, 0],
      cuttable: true,
      mesh: buildOilSeal18x35x8(),
    },
    {
      name: "Oil Seal 28-45-8 (Output)",
      mat: "rubber",
      step: 5,
      explodeOffset: [80, 0, 0],
      cuttable: true,
      mesh: buildOilSeal28x45x8(),
    },
    {
      name: "Oil Seal Garter Springs",
      mat: "chrome",
      step: 5,
      explodeOffset: [0, 0, 0],
      cuttable: true,
      mesh: buildOilSealSprings(),
    },

    // Step 6: Bearing Caps 1, 2 (Flat-trimmed at y=39!), 3
    {
      name: "Bearing Cap 1 (Open, R38.5)",
      mat: "darkSteel",
      step: 6,
      explodeOffset: [-120, 0, 0],
      cuttable: true,
      mesh: buildCap1OpenInput(),
    },
    {
      name: "Bearing Cap 2 (Closed, Trim y=39)",
      mat: "darkSteel",
      step: 6,
      explodeOffset: [-120, 0, 0],
      cuttable: true,
      mesh: buildCap2ClosedOutput(),
    },
    {
      name: "Bearing Cap 3 (Open, R46)",
      mat: "darkSteel",
      step: 6,
      explodeOffset: [120, 0, 0],
      cuttable: true,
      mesh: buildCap3OpenOutput(),
    },

    // Step 7: 9× M5×14 Cap Screws
    {
      name: "9× M5×14 Cap Screws",
      mat: "blackOxide",
      step: 7,
      explodeOffset: [0, 0, 0],
      cuttable: false,
      mesh: buildCapScrews(),
    },
  ],
  updateKinematics: (thetaRad: number): DynamicTransformMap => {
    // Exact 1:3 speed reduction, opposite rotation direction, and +π/60 half-tooth phase offset
    // so pinion z₁=20 tooth dead-center meshes cleanly inside gear z₂=60 valley with ZERO collision!
    const thetaOut = -thetaRad * (Z1 / Z2) + Math.PI / Z2;
    return {
      inputShaft: mat4PivotRotX(thetaRad, CENTER_DIST, 0),
      outputShaft: mat4PivotRotX(thetaOut, 0, 0),
    };
  },
};
