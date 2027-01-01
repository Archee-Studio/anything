// GOM 07: Pneumatic 6-Cylinder Radial Star Engine (P0007)
// Source: InventorWizard (Galba, J., 26/03/2011) — Sheet A2, Scale 1:2, 11.850 kg, 27 BOM parts.
// Exact Master-and-Slave Connecting Rod kinematics (6 cylinders × 60° spacing, 0.000 mm pin error).

import {
  mat4Identity,
  mat4Mul,
  mat4PivotRotZ,
  mat4RotateZ,
  mat4Translate,
  PbrMeshBuilder,
  type DynamicTransformMap,
  type MachinePartDef,
  type MachineStepSpec,
  type ProceduralMachineSpec,
  type Vec3,
} from "../webgl-pbr-engine";

// ════════════════════════════════════════════════════════════════════════════
// 1. EXACT DIMENSIONAL CONSTANTS (mm space, matched to P0007 Section A-A & B-B)
// ════════════════════════════════════════════════════════════════════════════

const CYL_COUNT = 6;
const CYL_ANGLES_RAD: readonly number[] = Array.from(
  { length: CYL_COUNT },
  (_, i) => (i * Math.PI) / 3,
); // 0°, 60°, 120°, 180°, 240°, 300° — exact Section A-A horizontal pair

// Oak stand & crankshaft center height
const STAND_TOP_Y = 0;
const STAND_H = 26;
const STAND_W = 248;
const STAND_D = 196;
const CRANK_CY = 132; // Clears lowest angled cylinder heads by ~22.7 mm above oak stand

// Exact Z stackup (mm) along crankshaft axis: -Z = Rear Valve, +Z = Front Flywheel
const CASE_Z0 = -20;
const CASE_Z1 = 16;
const CASE_CAV_Z0 = -14;
const CASE_CAV_Z1 = 14;
const CASE_GASKET_Z0 = 16;
const CASE_GASKET_Z1 = 18;
const CASE_COVER_Z0 = 18;
const CASE_COVER_Z1 = 26;

const VALVE_Z0 = -48;
const VALVE_Z1 = -22;
const BARB_Z0 = -78.2;
const BARB_Z1 = -52.2;

const BEARING_HOLDER_Z0 = 42;
const BEARING_HOLDER_Z1 = 56;
const FW_Z0 = 58;
const FW_Z1 = 80;

// Exact Radial Master-and-Slave Linkage Geometry (mm)
const R_CRANK = 12.0; // Stroke = 24 mm
const R_HUB = 18.0; // Brass knuckle pin circle radius on Connecting Rod Hub (#9)
const L_MASTER = 66.0; // Crankpin center -> Master piston wrist pin
const L_SLAVE = L_MASTER - R_HUB; // 48.0 mm (exact common length for all 6 rods!)

// Cylinder & bore radial coordinates from crankshaft center (mm)
const HEX_AF = 106.0; // sheet-3.png: 106 mm across flats
const HEX_APOTHEM = HEX_AF * 0.5; // 53.0 mm flat-to-center
const HEX_CORNER_R = HEX_APOTHEM / Math.cos(Math.PI / 6); // 61.199 mm corner-to-center
const R_CASE_IN = 45.0; // sheet-3.png: Ø90 mm inner bore
const R_CYL_BASE = 53.2; // Seated cleanly outside the 53.0 mm hex flat face
const R_CYL_TOP = 92.0;
const R_GASKET_TOP = 94.0;
const R_HEAD_TOP = 100.0; // sheet-4.png: 6.0 mm head thickness (94..100)
const R_BORE = 12.0; // Ø24 mm bore
const R_PISTON = 11.7; // 0.3 mm radial clearance
const PISTON_SKIRT_IN = 8.0; // Inward from wrist pin center
const PISTON_CROWN_OUT = 10.0; // Outward from wrist pin center

// Check sweep bounds:
// BDC wrist pin = 66 - 12 = 54 -> skirt = 46 mm >= 45 mm base (zero crankcase poke!)
// TDC wrist pin = 66 + 12 = 78 -> crown = 88 mm <= 92 mm bore top (4 mm headspace!)

// ════════════════════════════════════════════════════════════════════════════
// 2. LOCAL GEOMETRY HELPERS (guaranteed outward CCW winding)
// ════════════════════════════════════════════════════════════════════════════

function addHexPrismZ(
  m: PbrMeshBuilder,
  z0: number,
  z1: number,
  radius: number,
  cx = 0,
  cy = 0,
  rotOffset = 0,
): void {
  const aZ = Math.min(z0, z1);
  const bZ = Math.max(z0, z1);
  for (let i = 0; i < 6; i++) {
    const a0 = (i / 6) * Math.PI * 2 + rotOffset;
    const a1 = ((i + 1) / 6) * Math.PI * 2 + rotOffset;
    const x0 = cx + Math.cos(a0) * radius;
    const y0 = cy + Math.sin(a0) * radius;
    const x1 = cx + Math.cos(a1) * radius;
    const y1 = cy + Math.sin(a1) * radius;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 1;
    const sn: Vec3 = [dy / len, -dx / len, 0];
    m.addQuad([x0, y0, aZ], [x1, y1, aZ], [x1, y1, bZ], [x0, y0, bZ], sn, sn, sn, sn);
    m.addTri([cx, cy, bZ], [x0, y0, bZ], [x1, y1, bZ], [0, 0, 1], [0, 0, 1], [0, 0, 1]);
    m.addTri([cx, cy, aZ], [x1, y1, aZ], [x0, y0, aZ], [0, 0, -1], [0, 0, -1], [0, 0, -1]);
  }
}

/** Return outer radius of a regular hexagon centered at origin with flat normals at k*60° (apothem = flat distance). */
function hexOuterRadius(angle: number, apothem: number): number {
  const sector = Math.PI / 3;
  const half = Math.PI / 6;
  const local = ((((angle + half) % sector) + sector) % sector) - half;
  return apothem / Math.cos(local);
}

/** Add a closed hollow hexagonal prism along Z (flat normals at k*60°, inner circular bore rIn). */
function addHexRingZ(
  m: PbrMeshBuilder,
  z0: number,
  z1: number,
  apothem: number,
  rIn: number,
  cx = 0,
  cy = CRANK_CY,
  segsPerFlat = 6,
): void {
  const az = Math.min(z0, z1);
  const bz = Math.max(z0, z1);
  const total = 6 * segsPerFlat;
  // Offset by -30° so vertex indices 0, segsPerFlat, ... fall EXACTLY on hex corners
  const cornerStart = -Math.PI / 6;
  for (let i = 0; i < total; i++) {
    const a0 = cornerStart + (i / total) * Math.PI * 2;
    const a1 = cornerStart + ((i + 1) / total) * Math.PI * 2;
    const rO0 = hexOuterRadius(a0, apothem);
    const rO1 = hexOuterRadius(a1, apothem);
    const c0 = Math.cos(a0);
    const s0 = Math.sin(a0);
    const c1 = Math.cos(a1);
    const s1 = Math.sin(a1);

    const o0a: Vec3 = [cx + c0 * rO0, cy + s0 * rO0, az];
    const o1a: Vec3 = [cx + c1 * rO1, cy + s1 * rO1, az];
    const o1b: Vec3 = [cx + c1 * rO1, cy + s1 * rO1, bz];
    const o0b: Vec3 = [cx + c0 * rO0, cy + s0 * rO0, bz];
    const i0a: Vec3 = [cx + c0 * rIn, cy + s0 * rIn, az];
    const i1a: Vec3 = [cx + c1 * rIn, cy + s1 * rIn, az];
    const i1b: Vec3 = [cx + c1 * rIn, cy + s1 * rIn, bz];
    const i0b: Vec3 = [cx + c0 * rIn, cy + s0 * rIn, bz];

    const dx = o1a[0] - o0a[0];
    const dy = o1a[1] - o0a[1];
    const len = Math.hypot(dx, dy) || 1;
    const nO: Vec3 = [dy / len, -dx / len, 0];
    const nI0: Vec3 = [-c0, -s0, 0];
    const nI1: Vec3 = [-c1, -s1, 0];

    m.addQuad(o0a, o1a, o1b, o0b, nO, nO, nO, nO);
    m.addQuad(i1a, i0a, i0b, i1b, nI1, nI0, nI0, nI1);
    m.addQuad(i0b, o0b, o1b, i1b, [0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 0, 1]);
    m.addQuad(o0a, i0a, i1a, o1a, [0, 0, -1], [0, 0, -1], [0, 0, -1], [0, 0, -1]);
  }
}

/** Add a closed hollow hexagonal wall sector along Z (centered on a hex corner so cylinder ports stay open). */
function addHexWallArcZ(
  m: PbrMeshBuilder,
  z0: number,
  z1: number,
  apothem: number,
  rIn: number,
  aStart: number,
  aEnd: number,
  cornerAngle: number,
  cx = 0,
  cy = CRANK_CY,
): void {
  const az = Math.min(z0, z1);
  const bz = Math.max(z0, z1);
  const angles: number[] = [];
  const halfSteps = 4;
  for (let i = 0; i <= halfSteps; i++) {
    angles.push(aStart + (i / halfSteps) * (cornerAngle - aStart));
  }
  for (let i = 1; i <= halfSteps; i++) {
    angles.push(cornerAngle + (i / halfSteps) * (aEnd - cornerAngle));
  }

  for (let i = 0; i < angles.length - 1; i++) {
    const a0 = angles[i]!;
    const a1 = angles[i + 1]!;
    const rO0 = hexOuterRadius(a0, apothem);
    const rO1 = hexOuterRadius(a1, apothem);
    const c0 = Math.cos(a0);
    const s0 = Math.sin(a0);
    const c1 = Math.cos(a1);
    const s1 = Math.sin(a1);

    const o0a: Vec3 = [cx + c0 * rO0, cy + s0 * rO0, az];
    const o1a: Vec3 = [cx + c1 * rO1, cy + s1 * rO1, az];
    const o1b: Vec3 = [cx + c1 * rO1, cy + s1 * rO1, bz];
    const o0b: Vec3 = [cx + c0 * rO0, cy + s0 * rO0, bz];
    const i0a: Vec3 = [cx + c0 * rIn, cy + s0 * rIn, az];
    const i1a: Vec3 = [cx + c1 * rIn, cy + s1 * rIn, az];
    const i1b: Vec3 = [cx + c1 * rIn, cy + s1 * rIn, bz];
    const i0b: Vec3 = [cx + c0 * rIn, cy + s0 * rIn, bz];

    const dx = o1a[0] - o0a[0];
    const dy = o1a[1] - o0a[1];
    const len = Math.hypot(dx, dy) || 1;
    const nO: Vec3 = [dy / len, -dx / len, 0];
    const nI0: Vec3 = [-c0, -s0, 0];
    const nI1: Vec3 = [-c1, -s1, 0];

    m.addQuad(o0a, o1a, o1b, o0b, nO, nO, nO, nO);
    m.addQuad(i1a, i0a, i0b, i1b, nI1, nI0, nI0, nI1);
    m.addQuad(i0b, o0b, o1b, i1b, [0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 0, 1]);
    m.addQuad(o0a, i0a, i1a, o1a, [0, 0, -1], [0, 0, -1], [0, 0, -1], [0, 0, -1]);

    if (i === 0) {
      const nStart: Vec3 = [s0, -c0, 0];
      m.addQuad(i0a, o0a, o0b, i0b, nStart, nStart, nStart, nStart);
    }
    if (i === angles.length - 2) {
      const nEnd: Vec3 = [-s1, c1, 0];
      m.addQuad(o1a, i1a, i1b, o1b, nEnd, nEnd, nEnd, nEnd);
    }
  }
}

/** Add a rounded-rectangle prism oriented radially along `phi` from `r0` to `r1` (sheet-4.png Cylinder Head). */
function addRoundedRectRadial(
  m: PbrMeshBuilder,
  phi: number,
  r0: number,
  r1: number,
  halfT: number,
  halfZ: number,
  cornerR: number,
  cy = CRANK_CY,
  cz = 0,
  cornerSegs = 5,
): void {
  const c = Math.cos(phi);
  const s = Math.sin(phi);
  const pt = (r: number, t: number, z: number): Vec3 => [
    r * c - t * s,
    cy + r * s + t * c,
    cz + z,
  ];
  const nPos: Vec3 = [c, s, 0];
  const nNeg: Vec3 = [-c, -s, 0];

  const rC = Math.min(cornerR, halfT - 0.1, halfZ - 0.1);
  const loop: Array<[number, number, number, number]> = [];
  const corners: Array<[number, number, number]> = [
    [halfT - rC, halfZ - rC, 0],
    [-(halfT - rC), halfZ - rC, Math.PI * 0.5],
    [-(halfT - rC), -(halfZ - rC), Math.PI],
    [halfT - rC, -(halfZ - rC), Math.PI * 1.5],
  ];
  for (const [ct, cz0, a0] of corners) {
    for (let k = 0; k <= cornerSegs; k++) {
      const a = a0 + (k / cornerSegs) * (Math.PI * 0.5);
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      loop.push([ct + ca * rC, cz0 + sa * rC, ca, sa]);
    }
  }

  for (let i = 0; i < loop.length; i++) {
    const p0 = loop[i]!;
    const p1 = loop[(i + 1) % loop.length]!;
    const n0: Vec3 = [-s * p0[2], c * p0[2], p0[3]];
    const n1: Vec3 = [-s * p1[2], c * p1[2], p1[3]];
    m.addQuad(
      pt(r0, p0[0], p0[1]),
      pt(r1, p0[0], p0[1]),
      pt(r1, p1[0], p1[1]),
      pt(r0, p1[0], p1[1]),
      n0, n0, n1, n1,
    );
    m.addTri(
      pt(r1, 0, 0),
      pt(r1, p0[0], p0[1]),
      pt(r1, p1[0], p1[1]),
      nPos, nPos, nPos,
    );
    m.addTri(
      pt(r0, 0, 0),
      pt(r0, p1[0], p1[1]),
      pt(r0, p0[0], p0[1]),
      nNeg, nNeg, nNeg,
    );
  }
}

/** Add a watertight annular disc along Z with `holeCount` real through-holes on PCD `2*holePcdR` (sheet-5.png Valve #13). */
function addPerforatedDiscZ(
  m: PbrMeshBuilder,
  z0: number,
  z1: number,
  rOut: number,
  rIn: number,
  holePcdR: number,
  holeR: number,
  holeCount = 6,
  cx = 0,
  cy = CRANK_CY,
  holeSegs = 16,
): void {
  const az = Math.min(z0, z1);
  const bz = Math.max(z0, z1);
  const halfSec = Math.PI / holeCount;

  // Ray from (holePcdR, 0) in direction (dx, dy) to nearest sector boundary
  const rayToSectorBoundary = (dx: number, dy: number): [number, number] => {
    let bestT = Infinity;
    // Outer circle r = rOut: (hx + t dx)^2 + (t dy)^2 = rOut^2
    const bOut = 2 * holePcdR * dx;
    const cOut = holePcdR * holePcdR - rOut * rOut;
    const discOut = bOut * bOut - 4 * cOut;
    if (discOut >= 0) {
      const t = (-bOut + Math.sqrt(discOut)) * 0.5;
      if (t > 1e-6 && t < bestT) bestT = t;
    }
    // Inner circle r = rIn
    const cIn = holePcdR * holePcdR - rIn * rIn;
    const discIn = bOut * bOut - 4 * cIn;
    if (discIn >= 0) {
      const sq = Math.sqrt(discIn);
      const t1 = (-bOut - sq) * 0.5;
      const t2 = (-bOut + sq) * 0.5;
      if (t1 > 1e-6 && t1 < bestT) bestT = t1;
      if (t2 > 1e-6 && t2 < bestT) bestT = t2;
    }
    // Upper radial line: y = x * tan(halfSec)
    const tanS = Math.tan(halfSec);
    const denU = dy - dx * tanS;
    if (Math.abs(denU) > 1e-7) {
      const t = (holePcdR * tanS) / denU;
      if (t > 1e-6 && t < bestT) {
        const px = holePcdR + t * dx;
        if (px > 0) bestT = t;
      }
    }
    // Lower radial line: y = -x * tan(halfSec)
    const denL = dy + dx * tanS;
    if (Math.abs(denL) > 1e-7) {
      const t = (-holePcdR * tanS) / denL;
      if (t > 1e-6 && t < bestT) {
        const px = holePcdR + t * dx;
        if (px > 0) bestT = t;
      }
    }
    return [holePcdR + bestT * dx, bestT * dy];
  };

  // Build exact angle list around the hole including the 4 sector corner angles
  const cornerPts: Array<[number, number]> = [
    [rOut * Math.cos(halfSec), rOut * Math.sin(halfSec)],
    [rIn * Math.cos(halfSec), rIn * Math.sin(halfSec)],
    [rIn * Math.cos(-halfSec), rIn * Math.sin(-halfSec)],
    [rOut * Math.cos(-halfSec), rOut * Math.sin(-halfSec)],
  ];
  const angSet: number[] = [];
  for (let k = 0; k < holeSegs; k++) angSet.push((k / holeSegs) * Math.PI * 2);
  for (const [qx, qy] of cornerPts) {
    let a = Math.atan2(qy, qx - holePcdR);
    if (a < 0) a += Math.PI * 2;
    angSet.push(a);
  }
  // Subdivide the inner/outer arcs subtly for smooth roundness
  for (const frac of [-0.5, 0.5]) {
    const a = frac * halfSec;
    for (const rr of [rOut, rIn]) {
      let th = Math.atan2(rr * Math.sin(a), rr * Math.cos(a) - holePcdR);
      if (th < 0) th += Math.PI * 2;
      angSet.push(th);
    }
  }
  angSet.sort((a, b) => a - b);
  const angles: number[] = [];
  for (const a of angSet) {
    if (angles.length === 0 || Math.abs(a - angles[angles.length - 1]!) > 1e-3) {
      angles.push(a);
    }
  }

  for (let s = 0; s < holeCount; s++) {
    const secA = (s / holeCount) * Math.PI * 2;
    const cs = Math.cos(secA);
    const ss = Math.sin(secA);
    const toWorld = (lx: number, ly: number, z: number): Vec3 => [
      cx + lx * cs - ly * ss,
      cy + lx * ss + ly * cs,
      z,
    ];

    for (let i = 0; i < angles.length; i++) {
      const th0 = angles[i]!;
      const th1 = angles[(i + 1) % angles.length]!;
      const d0x = Math.cos(th0), d0y = Math.sin(th0);
      const d1x = Math.cos(th1), d1y = Math.sin(th1);
      const h0x = holePcdR + d0x * holeR, h0y = d0y * holeR;
      const h1x = holePcdR + d1x * holeR, h1y = d1y * holeR;
      const [b0x, b0y] = rayToSectorBoundary(d0x, d0y);
      const [b1x, b1y] = rayToSectorBoundary(d1x, d1y);

      // +Z cap (CCW from hole outward)
      m.addQuad(
        toWorld(h0x, h0y, bz),
        toWorld(b0x, b0y, bz),
        toWorld(b1x, b1y, bz),
        toWorld(h1x, h1y, bz),
        [0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 0, 1],
      );
      // -Z cap
      m.addQuad(
        toWorld(b0x, b0y, az),
        toWorld(h0x, h0y, az),
        toWorld(h1x, h1y, az),
        toWorld(b1x, b1y, az),
        [0, 0, -1], [0, 0, -1], [0, 0, -1], [0, 0, -1],
      );
      // Inner hole wall (inward normals pointing toward hole center)
      const nH0: Vec3 = [-(d0x * cs - d0y * ss), -(d0x * ss + d0y * cs), 0];
      const nH1: Vec3 = [-(d1x * cs - d1y * ss), -(d1x * ss + d1y * cs), 0];
      m.addQuad(
        toWorld(h1x, h1y, az),
        toWorld(h0x, h0y, az),
        toWorld(h0x, h0y, bz),
        toWorld(h1x, h1y, bz),
        nH1, nH0, nH0, nH1,
      );
    }
  }

  // Smooth outer wall & center bore wall
  const rimSegs = holeCount * 6;
  for (let i = 0; i < rimSegs; i++) {
    const a0 = (i / rimSegs) * Math.PI * 2;
    const a1 = ((i + 1) / rimSegs) * Math.PI * 2;
    const c0 = Math.cos(a0), s0 = Math.sin(a0);
    const c1 = Math.cos(a1), s1 = Math.sin(a1);
    const nO0: Vec3 = [c0, s0, 0];
    const nO1: Vec3 = [c1, s1, 0];
    const nI0: Vec3 = [-c0, -s0, 0];
    const nI1: Vec3 = [-c1, -s1, 0];
    m.addQuad(
      [cx + c0 * rOut, cy + s0 * rOut, az],
      [cx + c1 * rOut, cy + s1 * rOut, az],
      [cx + c1 * rOut, cy + s1 * rOut, bz],
      [cx + c0 * rOut, cy + s0 * rOut, bz],
      nO0, nO1, nO1, nO0,
    );
    m.addQuad(
      [cx + c1 * rIn, cy + s1 * rIn, az],
      [cx + c0 * rIn, cy + s0 * rIn, az],
      [cx + c0 * rIn, cy + s0 * rIn, bz],
      [cx + c1 * rIn, cy + s1 * rIn, bz],
      nI1, nI0, nI0, nI1,
    );
  }
}

/** Add a radial box in a cylinder's local frame (local +X = radial outward, local +Y = tangent, local +Z = shaft axis). */
function addRadialBox(
  m: PbrMeshBuilder,
  phi: number,
  r0: number,
  r1: number,
  t0: number,
  t1: number,
  z0: number,
  z1: number,
  cy = CRANK_CY,
): void {
  const c = Math.cos(phi);
  const s = Math.sin(phi);
  const pt = (r: number, t: number, z: number): Vec3 => [
    r * c - t * s,
    cy + r * s + t * c,
    z,
  ];
  const nR: Vec3 = [c, s, 0];
  const nNR: Vec3 = [-c, -s, 0];
  const nT: Vec3 = [-s, c, 0];
  const nNT: Vec3 = [s, -c, 0];

  const p000 = pt(r0, t0, z0);
  const p100 = pt(r1, t0, z0);
  const p110 = pt(r1, t1, z0);
  const p010 = pt(r0, t1, z0);
  const p001 = pt(r0, t0, z1);
  const p101 = pt(r1, t0, z1);
  const p111 = pt(r1, t1, z1);
  const p011 = pt(r0, t1, z1);

  m.addQuad(p001, p101, p111, p011, [0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 0, 1]);
  m.addQuad(p100, p000, p010, p110, [0, 0, -1], [0, 0, -1], [0, 0, -1], [0, 0, -1]);
  m.addQuad(p100, p101, p111, p110, nR, nR, nR, nR);
  m.addQuad(p001, p000, p010, p011, nNR, nNR, nNR, nNR);
  m.addQuad(p011, p111, p110, p010, nT, nT, nT, nT);
  m.addQuad(p000, p100, p101, p001, nNT, nNT, nNT, nNT);
}

/** Add a closed hollow cylindrical arc sector along the Z axis (outward CCW winding). */
function addCylinderArcZ(
  m: PbrMeshBuilder,
  z0: number,
  z1: number,
  rOut: number,
  rIn: number,
  aStart: number,
  aEnd: number,
  segs = 12,
  cx = 0,
  cy = CRANK_CY,
): void {
  const az = Math.min(z0, z1);
  const bz = Math.max(z0, z1);
  for (let i = 0; i < segs; i++) {
    const a0 = aStart + (i / segs) * (aEnd - aStart);
    const a1 = aStart + ((i + 1) / segs) * (aEnd - aStart);
    const c0 = Math.cos(a0);
    const s0 = Math.sin(a0);
    const c1 = Math.cos(a1);
    const s1 = Math.sin(a1);

    const o0a: Vec3 = [cx + c0 * rOut, cy + s0 * rOut, az];
    const o1a: Vec3 = [cx + c1 * rOut, cy + s1 * rOut, az];
    const o1b: Vec3 = [cx + c1 * rOut, cy + s1 * rOut, bz];
    const o0b: Vec3 = [cx + c0 * rOut, cy + s0 * rOut, bz];
    const i0a: Vec3 = [cx + c0 * rIn, cy + s0 * rIn, az];
    const i1a: Vec3 = [cx + c1 * rIn, cy + s1 * rIn, az];
    const i1b: Vec3 = [cx + c1 * rIn, cy + s1 * rIn, bz];
    const i0b: Vec3 = [cx + c0 * rIn, cy + s0 * rIn, bz];

    const nO0: Vec3 = [c0, s0, 0];
    const nO1: Vec3 = [c1, s1, 0];
    const nI0: Vec3 = [-c0, -s0, 0];
    const nI1: Vec3 = [-c1, -s1, 0];

    // Outer wall
    m.addQuad(o0a, o1a, o1b, o0b, nO0, nO1, nO1, nO0);
    // Inner wall
    m.addQuad(i1a, i0a, i0b, i1b, nI1, nI0, nI0, nI1);
    // +Z cap
    m.addQuad(i0b, o0b, o1b, i1b, [0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 0, 1]);
    // -Z cap
    m.addQuad(o0a, i0a, i1a, o1a, [0, 0, -1], [0, 0, -1], [0, 0, -1], [0, 0, -1]);

    // End caps
    if (i === 0) {
      const nStart: Vec3 = [s0, -c0, 0];
      m.addQuad(i0a, o0a, o0b, i0b, nStart, nStart, nStart, nStart);
    }
    if (i === segs - 1) {
      const nEnd: Vec3 = [-s1, c1, 0];
      m.addQuad(o1a, i1a, i1b, o1b, nEnd, nEnd, nEnd, nEnd);
    }
  }
}

/** Add a solid or hollow cylinder oriented radially along angle `phi` from `r0` to `r1`. */
function addRadialCylinder(
  m: PbrMeshBuilder,
  phi: number,
  r0: number,
  r1: number,
  rOut: number,
  rIn = 0,
  cy = CRANK_CY,
  cz = 0,
  segs = 28,
): void {
  const c = Math.cos(phi);
  const s = Math.sin(phi);
  const pt = (r: number, u: number, z: number): Vec3 => [
    r * c - u * s,
    cy + r * s + u * c,
    cz + z,
  ];
  const nAxisPos: Vec3 = [c, s, 0];
  const nAxisNeg: Vec3 = [-c, -s, 0];

  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    const ca0 = Math.cos(a0);
    const sa0 = Math.sin(a0);
    const ca1 = Math.cos(a1);
    const sa1 = Math.sin(a1);

    const n0: Vec3 = [-s * ca0, c * ca0, sa0];
    const n1: Vec3 = [-s * ca1, c * ca1, sa1];

    // Outer wall
    m.addQuad(
      pt(r0, rOut * ca0, rOut * sa0),
      pt(r1, rOut * ca0, rOut * sa0),
      pt(r1, rOut * ca1, rOut * sa1),
      pt(r0, rOut * ca1, rOut * sa1),
      n0, n0, n1, n1,
    );

    if (rIn > 1e-4) {
      const in0: Vec3 = [s * ca0, -c * ca0, -sa0];
      const in1: Vec3 = [s * ca1, -c * ca1, -sa1];
      m.addQuad(
        pt(r1, rIn * ca0, rIn * sa0),
        pt(r0, rIn * ca0, rIn * sa0),
        pt(r0, rIn * ca1, rIn * sa1),
        pt(r1, rIn * ca1, rIn * sa1),
        in0, in0, in1, in1,
      );
      m.addQuad(
        pt(r1, rIn * ca0, rIn * sa0),
        pt(r1, rOut * ca0, rOut * sa0),
        pt(r1, rOut * ca1, rOut * sa1),
        pt(r1, rIn * ca1, rIn * sa1),
        nAxisPos, nAxisPos, nAxisPos, nAxisPos,
      );
      m.addQuad(
        pt(r0, rOut * ca0, rOut * sa0),
        pt(r0, rIn * ca0, rIn * sa0),
        pt(r0, rIn * ca1, rIn * sa1),
        pt(r0, rOut * ca1, rOut * sa1),
        nAxisNeg, nAxisNeg, nAxisNeg, nAxisNeg,
      );
    } else {
      m.addTri(
        pt(r1, 0, 0),
        pt(r1, rOut * ca0, rOut * sa0),
        pt(r1, rOut * ca1, rOut * sa1),
        nAxisPos, nAxisPos, nAxisPos,
      );
      m.addTri(
        pt(r0, 0, 0),
        pt(r0, rOut * ca1, rOut * sa1),
        pt(r0, rOut * ca0, rOut * sa0),
        nAxisNeg, nAxisNeg, nAxisNeg,
      );
    }
  }
}

/** Add a cylinder radial along `phi`, offset by `(tOff, zOff)` in the cylinder's cross-section plane. */
function addRadialOffsetCylinder(
  m: PbrMeshBuilder,
  phi: number,
  r0: number,
  r1: number,
  rOut: number,
  tOff: number,
  zOff: number,
  segs = 10,
): void {
  const c = Math.cos(phi);
  const s = Math.sin(phi);
  const pt = (r: number, u: number, z: number): Vec3 => [
    r * c - (tOff + u) * s,
    CRANK_CY + r * s + (tOff + u) * c,
    zOff + z,
  ];
  const nAxisPos: Vec3 = [c, s, 0];
  const nAxisNeg: Vec3 = [-c, -s, 0];

  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    const ca0 = Math.cos(a0);
    const sa0 = Math.sin(a0);
    const ca1 = Math.cos(a1);
    const sa1 = Math.sin(a1);
    const n0: Vec3 = [-s * ca0, c * ca0, sa0];
    const n1: Vec3 = [-s * ca1, c * ca1, sa1];

    m.addQuad(
      pt(r0, rOut * ca0, rOut * sa0),
      pt(r1, rOut * ca0, rOut * sa0),
      pt(r1, rOut * ca1, rOut * sa1),
      pt(r0, rOut * ca1, rOut * sa1),
      n0, n0, n1, n1,
    );
    m.addTri(
      pt(r1, 0, 0),
      pt(r1, rOut * ca0, rOut * sa0),
      pt(r1, rOut * ca1, rOut * sa1),
      nAxisPos, nAxisPos, nAxisPos,
    );
    m.addTri(
      pt(r0, 0, 0),
      pt(r0, rOut * ca1, rOut * sa1),
      pt(r0, rOut * ca0, rOut * sa0),
      nAxisNeg, nAxisNeg, nAxisNeg,
    );
  }
}

/** Add a radial domed cap nut (DIN 1587 M6) along `phi`, offset by `(tOff, zOff)`. */
function addRadialDomedNut(
  m: PbrMeshBuilder,
  phi: number,
  rBase: number,
  hexR: number,
  hexH: number,
  tOff: number,
  zOff: number,
): void {
  addRadialOffsetCylinder(m, phi, rBase, rBase + hexH, hexR, tOff, zOff, 6);
  // Domed hemisphere cap approximation (two stepped rings)
  addRadialOffsetCylinder(m, phi, rBase + hexH, rBase + hexH + hexH * 0.42, hexR * 0.78, tOff, zOff, 10);
  addRadialOffsetCylinder(m, phi, rBase + hexH + hexH * 0.42, rBase + hexH + hexH * 0.65, hexR * 0.44, tOff, zOff, 8);
}

/** Add a UV sphere for ball bearing rolling elements. */
function addBallSphere(
  m: PbrMeshBuilder,
  cx: number,
  cy: number,
  cz: number,
  r: number,
  stacks = 6,
  slices = 8,
): void {
  for (let i = 0; i < stacks; i++) {
    const phi0 = (i / stacks) * Math.PI - Math.PI * 0.5;
    const phi1 = ((i + 1) / stacks) * Math.PI - Math.PI * 0.5;
    const cp0 = Math.cos(phi0);
    const sp0 = Math.sin(phi0);
    const cp1 = Math.cos(phi1);
    const sp1 = Math.sin(phi1);
    for (let j = 0; j < slices; j++) {
      const th0 = (j / slices) * Math.PI * 2;
      const th1 = ((j + 1) / slices) * Math.PI * 2;
      const ct0 = Math.cos(th0);
      const st0 = Math.sin(th0);
      const ct1 = Math.cos(th1);
      const st1 = Math.sin(th1);
      const n00: Vec3 = [cp0 * ct0, sp0, cp0 * st0];
      const n10: Vec3 = [cp0 * ct1, sp0, cp0 * st1];
      const n11: Vec3 = [cp1 * ct1, sp1, cp1 * st1];
      const n01: Vec3 = [cp1 * ct0, sp1, cp1 * st0];
      m.addQuad(
        [cx + n00[0] * r, cy + n00[1] * r, cz + n00[2] * r],
        [cx + n10[0] * r, cy + n10[1] * r, cz + n10[2] * r],
        [cx + n11[0] * r, cy + n11[1] * r, cz + n11[2] * r],
        [cx + n01[0] * r, cy + n01[1] * r, cz + n01[2] * r],
        n00, n10, n11, n01,
      );
    }
  }
}

/** SKF 6001 Deep-Groove Ball Bearing along Z axis (ID 12, OD 28, W 8 mm). */
function addBallBearingZ(
  mRaces: PbrMeshBuilder,
  mBalls: PbrMeshBuilder,
  z0: number,
  z1: number,
  id: number,
  od: number,
  balls = 8,
  cx = 0,
  cy = CRANK_CY,
): void {
  const rIn = id * 0.5;
  const rOut = od * 0.5;
  const radial = rOut - rIn;
  const rPitch = (rIn + rOut) * 0.5;
  const innerRaceRo = rIn + radial * 0.24;
  const outerRaceRi = rOut - radial * 0.24;
  const ballR = Math.min(radial * 0.21, (z1 - z0) * 0.32);
  const midZ = (z0 + z1) * 0.5;

  mRaces.addCylinderZ(z0, z1, innerRaceRo, rIn, cx, cy, 28);
  mRaces.addCylinderZ(z0, z1, rOut, outerRaceRi, cx, cy, 28);
  // Two side shield rings seated cleanly away from the balls (SKF 6001-2RS style)
  mRaces.addCylinderZ(z0 + 0.3, z0 + 1.0, outerRaceRi - 0.15, innerRaceRo + 0.15, cx, cy, 24);
  mRaces.addCylinderZ(z1 - 1.0, z1 - 0.3, outerRaceRi - 0.15, innerRaceRo + 0.15, cx, cy, 24);

  for (let i = 0; i < balls; i++) {
    const a = (i / balls) * Math.PI * 2;
    addBallSphere(mBalls, cx + Math.cos(a) * rPitch, cy + Math.sin(a) * rPitch, midZ, ballR, 6, 8);
  }
}

/** Pure rigid link transform in XY (no boss stretch!) mapping (0,0)->(x0,y0) and (0,L)->(x1,y1). */
function mat4RigidLinkXY(x0: number, y0: number, x1: number, y1: number, z = 0): Float32Array {
  const angle = -Math.atan2(x1 - x0, y1 - y0);
  return mat4Mul(mat4Translate(x0, y0, z), mat4RotateZ(angle));
}

// ════════════════════════════════════════════════════════════════════════════
// 3. EXACT MASTER-AND-SLAVE RADIAL KINEMATICS (0.000 mm pin-to-pin error)
// ════════════════════════════════════════════════════════════════════════════

export interface RadialKinematicsSnapshot {
  crankPin: [number, number];
  hubAngle: number;
  knucklePins: [number, number][];
  wristPins: [number, number][];
  pistonRadii: number[];
  maxPinErrorMm: number;
}

/**
 * Computes exact radial master-and-slave positions for all 6 cylinders at crank angle `thetaRad`.
 * Master cylinder i = 0 (phi = 0°) locks the brass Connecting Rod Hub orientation (`hubAngle`).
 * All 5 slave rods solve exact circle-line intersection along their 60°-spaced cylinder bores.
 */
export function solveRadialKinematics(thetaRad: number): RadialKinematicsSnapshot {
  const cx = R_CRANK * Math.cos(thetaRad);
  const cy = R_CRANK * Math.sin(thetaRad);

  // Master cylinder 0 (phi_0 = 0°, horizontal +X)
  const px0 = cx + Math.sqrt(Math.max(1e-6, L_MASTER * L_MASTER - cy * cy));
  const py0 = 0;
  const hubAngle = Math.atan2(py0 - cy, px0 - cx);

  const knucklePins: [number, number][] = [];
  const wristPins: [number, number][] = [];
  const pistonRadii: number[] = [];
  let maxPinErrorMm = 0;

  for (let i = 0; i < CYL_COUNT; i++) {
    const phi = CYL_ANGLES_RAD[i]!;
    const cp = Math.cos(phi);
    const sp = Math.sin(phi);

    // Knuckle pin on brass Connecting Rod Hub (#9)
    const kx = cx + R_HUB * Math.cos(hubAngle + phi);
    const ky = cy + R_HUB * Math.sin(hubAngle + phi);
    knucklePins.push([kx, ky]);

    if (i === 0) {
      wristPins.push([px0, py0]);
      pistonRadii.push(px0);
      const err = Math.abs(Math.hypot(px0 - kx, py0 - ky) - L_SLAVE);
      if (err > maxPinErrorMm) maxPinErrorMm = err;
    } else {
      // Exact circle-line intersection along cylinder axis (cp, sp)
      const s = kx * cp + ky * sp;
      const d = -kx * sp + ky * cp;
      const disc = Math.max(1e-6, L_SLAVE * L_SLAVE - d * d);
      const r = s + Math.sqrt(disc);
      const px = r * cp;
      const py = r * sp;
      wristPins.push([px, py]);
      pistonRadii.push(r);
      const err = Math.abs(Math.hypot(px - kx, py - ky) - L_SLAVE);
      if (err > maxPinErrorMm) maxPinErrorMm = err;
    }
  }

  return {
    crankPin: [cx, cy],
    hubAngle,
    knucklePins,
    wristPins,
    pistonRadii,
    maxPinErrorMm,
  };
}

// ════════════════════════════════════════════════════════════════════════════
// 4. PART BUILDER (27 BOM Items, Authentic P0007 Material Palette)
// ════════════════════════════════════════════════════════════════════════════

function buildParts(): MachinePartDef[] {
  const parts: MachinePartDef[] = [];

  // ── STEP 1: Oak Stand (#15), Bearing Stand (#17), Bearing Holder (#16), Crankcase (#1) & Bearings (#18, #19) ──
  const standMesh = new PbrMeshBuilder();
  standMesh.addBox(-STAND_W * 0.5, -STAND_H, -STAND_D * 0.5, STAND_W * 0.5, STAND_TOP_Y - 3, STAND_D * 0.5);
  // Subtle chamfered upper plinth step matching drawing isometric
  standMesh.addBox(-STAND_W * 0.5 + 3, STAND_TOP_Y - 3, -STAND_D * 0.5 + 3, STAND_W * 0.5 - 3, STAND_TOP_Y, STAND_D * 0.5 - 3);
  parts.push({
    name: "oak_stand_15",
    mat: "oak",
    step: 1,
    explodeOffset: [0, -70, 0],
    cuttable: false,
    mesh: standMesh,
  });

  // Bearing Stand (#17, painted oxide red RAL3009 — stepped V-cradle cleanly clearing lower hex crankcase corner)
  const bearingStandMesh = new PbrMeshBuilder();
  // Wide bolted base plate on oak stand
  bearingStandMesh.addBox(-58, 0, -36, 58, 10, 6);
  // Stepped upright cradle fitting cleanly beneath hex crankcase bottom corner (y = 132 - 61.2 = 70.8 mm)
  bearingStandMesh.addBox(-26, 10, -24, 26, 30, -10);
  bearingStandMesh.addBox(-19, 30, -24, 19, 54, -10);
  bearingStandMesh.addBox(-12, 54, -24, 12, 68, -10);
  bearingStandMesh.addBox(-6, 68, -24, 6, CRANK_CY - HEX_CORNER_R - 0.3, -10);
  // Rear stiffening web strictly clear of valve housing
  bearingStandMesh.addBox(-8, 10, -32, 8, 54, -24);
  parts.push({
    name: "bearing_stand_17",
    mat: "ral3009",
    step: 1,
    explodeOffset: [0, -30, -35],
    cuttable: false,
    mesh: bearingStandMesh,
  });

  // 4× Socket Head Cap Screws (#23, ISO 4762 M10×25) bolting Bearing Stand to oak stand
  const standBoltsMesh = new PbrMeshBuilder();
  for (const [bx, bz] of [
    [-46, -26],
    [46, -26],
    [-46, -4],
    [46, -4],
  ] as const) {
    standBoltsMesh.addCylinderY(10, 18, 6.2, 0, bx, bz, 16);
    standBoltsMesh.addCylinderY(18, 18.6, 5.2, 3.2, bx, bz, 6);
  }
  parts.push({
    name: "stand_cap_screws_23",
    mat: "steel",
    step: 1,
    explodeOffset: [0, 35, 0],
    cuttable: false,
    mesh: standBoltsMesh,
  });

  // Front Bearing Holder (#16, oxide red RAL3009 — bore strictly clears SKF 6001 OD by >= 0.5 mm)
  const bearingHolderMesh = new PbrMeshBuilder();
  bearingHolderMesh.addBox(-34, 0, 36, 34, 10, 62);
  // Center pedestal stops cleanly beneath the outer bearing housing ring (r = 21.0)
  bearingHolderMesh.addBox(-10, 10, BEARING_HOLDER_Z0, 10, CRANK_CY - 20.9, BEARING_HOLDER_Z1);
  // Side gussets meeting the outer curvature of the r = 21.0 ring cleanly
  bearingHolderMesh.addBox(-16, 10, BEARING_HOLDER_Z0, -10, CRANK_CY - 18.4, BEARING_HOLDER_Z1);
  bearingHolderMesh.addBox(10, 10, BEARING_HOLDER_Z0, 16, CRANK_CY - 18.4, BEARING_HOLDER_Z1);
  bearingHolderMesh.addCylinderZ(BEARING_HOLDER_Z0, BEARING_HOLDER_Z1, 21, 14.5, 0, CRANK_CY, 32);
  parts.push({
    name: "bearing_holder_16",
    mat: "ral3009",
    step: 1,
    explodeOffset: [0, -15, 50],
    cuttable: false,
    mesh: bearingHolderMesh,
  });

  // Main Crankcase (#1, Aluminum-6061, HEXAGONAL 106 mm across flats — matches sheet-3.png & sheet-1.png)
  const crankcaseMesh = new PbrMeshBuilder();
  // Rear wall with SKF 6001 bearing bore (ID 28 mm outer race seat -> r = 14.5 mm clear)
  addHexRingZ(crankcaseMesh, CASE_Z0, CASE_CAV_Z0, HEX_APOTHEM, 14.5, 0, CRANK_CY, 6);
  // 6 machined hexagonal barrel wall sectors strictly BETWEEN the 6 cylinder bores (open ±17.5° port per flat)
  const portHalfRad = (17.5 * Math.PI) / 180;
  for (let i = 0; i < CYL_COUNT; i++) {
    const aStart = CYL_ANGLES_RAD[i]! + portHalfRad;
    const aEnd = CYL_ANGLES_RAD[i]! + Math.PI / 3 - portHalfRad;
    const cornerAngle = CYL_ANGLES_RAD[i]! + Math.PI / 6;
    addHexWallArcZ(crankcaseMesh, CASE_CAV_Z0, CASE_Z1, HEX_APOTHEM, R_CASE_IN, aStart, aEnd, cornerAngle, 0, CRANK_CY);
  }
  parts.push({
    name: "crankcase_body_1",
    mat: "alu",
    step: 1,
    explodeOffset: [0, 0, -25],
    cuttable: true,
    mesh: crankcaseMesh,
  });

  // 3× SKF 6001 Single Row Ball Bearings (#19, ID 12, OD 28, W 8 mm) + DIN 472 Retaining Ring (#18)
  const bearingRacesMesh = new PbrMeshBuilder();
  const bearingBallsMesh = new PbrMeshBuilder();
  // Rear main bearing in crankcase back web
  addBallBearingZ(bearingRacesMesh, bearingBallsMesh, -22, -14, 12, 28, 8);
  // Front main bearing in crankcase cover
  addBallBearingZ(bearingRacesMesh, bearingBallsMesh, CASE_COVER_Z0, CASE_COVER_Z1, 12, 28, 8);
  // Outer flywheel support bearing in bearing holder (#16)
  addBallBearingZ(bearingRacesMesh, bearingBallsMesh, 44, 52, 12, 28, 8);
  parts.push({
    name: "skf_6001_races_19",
    mat: "darkSteel",
    step: 1,
    explodeOffset: [0, 0, 20],
    cuttable: false,
    mesh: bearingRacesMesh,
  });
  parts.push({
    name: "skf_6001_balls_19",
    mat: "chrome",
    step: 1,
    explodeOffset: [0, 0, 20],
    cuttable: false,
    mesh: bearingBallsMesh,
  });

  const retainingRingMesh = new PbrMeshBuilder();
  retainingRingMesh.addCylinderZ(52.2, 53.5, 14.5, 12.2, 0, CRANK_CY, 28);
  parts.push({
    name: "retaining_ring_18",
    mat: "blackOxide",
    step: 1,
    explodeOffset: [0, 0, 62],
    cuttable: false,
    mesh: retainingRingMesh,
  });

  // ── STEP 2: Assembly Crankshaft (#8) with Twin Symmetrical Counterweight Webs & Valve Crank (sheet-2.png) ──
  const shaftMesh = new PbrMeshBuilder();
  // Rear drive tang extending into brass Rotary Valve (#13) center bore (Ø10 -> r=4.6 clears 5.0)
  shaftMesh.addCylinderZ(-41.5, -22, 4.6, 0, 0, CRANK_CY, 20);
  // Eccentric rear Valve Crank arm & drive pin (sheet-2.png Item 4) engaging Ø4 hole on PCD Ø24 (r=12.0)
  shaftMesh.addBarBetween([0, CRANK_CY, -24.5], [12.0, CRANK_CY, -24.5], 4.8, 1.9, {
    bosses: true,
    bossR: 5.4,
    bossHalfT: 2.0,
  });
  shaftMesh.addCylinderZ(-40.5, -26.4, 1.75, 0, 12.0, CRANK_CY, 14);
  // Rear main journal through rear SKF 6001
  shaftMesh.addCylinderZ(-22, -11.5, 6.0, 0, 0, CRANK_CY, 24);
  // Front shaft through cover bearing, air gap, holder bearing & flywheel hub
  shaftMesh.addCylinderZ(11.5, 81.5, 6.0, 0, 0, CRANK_CY, 24);
  // Crankpin at +X = R_CRANK (theta = 0°), straddled symmetrically by both counterweight webs
  shaftMesh.addCylinderZ(-5.5, 5.5, 4.5, 0, R_CRANK, CRANK_CY, 22);
  parts.push({
    name: "crankshaft_shaft_8",
    mat: "chrome",
    step: 2,
    explodeOffset: [0, 0, 40],
    cuttable: false,
    dynamicGroup: "crankshaft",
    mesh: shaftMesh,
  });

  const webMesh = new PbrMeshBuilder();
  // Rear counterweight web (z = -11.5..-5.5)
  webMesh.addBarBetween([0, CRANK_CY, -8.5], [R_CRANK, CRANK_CY, -8.5], 9.2, 3.0, {
    bosses: true,
    bossR: 10.5,
    bossHalfT: 3.1,
  });
  addCylinderArcZ(webMesh, -11.5, -5.5, 27.5, 6.0, Math.PI * 0.62, Math.PI * 1.38, 12, 0, CRANK_CY);
  // Symmetrical front counterweight web (z = +5.5..+11.5) straddling crankpin & rod hub
  webMesh.addBarBetween([0, CRANK_CY, 8.5], [R_CRANK, CRANK_CY, 8.5], 9.2, 3.0, {
    bosses: true,
    bossR: 10.5,
    bossHalfT: 3.1,
  });
  addCylinderArcZ(webMesh, 5.5, 11.5, 27.5, 6.0, Math.PI * 0.62, Math.PI * 1.38, 12, 0, CRANK_CY);
  parts.push({
    name: "crankshaft_counterweight_8",
    mat: "darkSteel",
    step: 2,
    explodeOffset: [0, 0, 32],
    cuttable: false,
    dynamicGroup: "crankshaft",
    mesh: webMesh,
  });

  // ── STEP 3: Brass Connecting Rod Hub (#9), 6× Connecting Rods (#7), 6× Pins (#21) & 6× Pistons (#6) ──
  // Built in hub-local coordinates centered at (0,0,0) so `hub` transform rotates by hubAngle and translates to crankpin!
  const hubMesh = new PbrMeshBuilder();
  hubMesh.addCylinderZ(-4.2, 4.2, 13.5, 4.6, 0, 0, 32);
  // 6 machined knuckle pin lugs at radius R_HUB = 18 mm
  for (const phi of CYL_ANGLES_RAD) {
    const px = Math.cos(phi) * R_HUB;
    const py = Math.sin(phi) * R_HUB;
    // Lower and upper clevis forks straddling connecting rod (z = -2.2..+2.2)
    hubMesh.addBarBetween([0, 0, -3.3], [px, py, -3.3], 4.8, 0.9, { bosses: true, bossR: 5.2, bossHalfT: 0.95 });
    hubMesh.addBarBetween([0, 0, 3.3], [px, py, 3.3], 4.8, 0.9, { bosses: true, bossR: 5.2, bossHalfT: 0.95 });
  }
  parts.push({
    name: "connecting_rod_hub_9",
    mat: "brass",
    step: 3,
    explodeOffset: [0, 0, 30],
    cuttable: false,
    dynamicGroup: "hub",
    mesh: hubMesh,
  });

  const hubPinsMesh = new PbrMeshBuilder();
  for (const phi of CYL_ANGLES_RAD) {
    hubPinsMesh.addCylinderZ(-4.8, 4.8, 2.5, 0, Math.cos(phi) * R_HUB, Math.sin(phi) * R_HUB, 14);
  }
  parts.push({
    name: "knuckle_pins_21",
    mat: "chrome",
    step: 3,
    explodeOffset: [0, 0, 46],
    cuttable: false,
    dynamicGroup: "hub",
    mesh: hubPinsMesh,
  });

  // 6× Aluminum-6061 Connecting Rods (#7), built rigidly at exact length L_SLAVE = 48.0 mm along +Y
  for (let i = 0; i < CYL_COUNT; i++) {
    const rodMesh = new PbrMeshBuilder();
    // Hollow big-end and small-end bearing eyes (bore rIn = 2.65 > pin r = 2.50 -> zero pin penetration!)
    rodMesh.addCylinderZ(-2.15, 2.15, 4.5, 2.65, 0, 0, 18);
    rodMesh.addCylinderZ(-2.15, 2.15, 4.5, 2.65, 0, L_SLAVE, 18);
    // Flat machined shank terminating cleanly inside the outer wall of each eye (3.6..L_SLAVE-3.6 > pin r=2.50!)
    rodMesh.addBox(-2.6, 3.6, -1.9, 2.6, L_SLAVE - 3.6, 1.9);
    // Lightening pocket ribs (side flanges)
    rodMesh.addBox(-2.45, 7.5, -2.15, -1.35, L_SLAVE - 7.5, 2.15);
    rodMesh.addBox(1.35, 7.5, -2.15, 2.45, L_SLAVE - 7.5, 2.15);

    const phi = CYL_ANGLES_RAD[i]!;
    parts.push({
      name: `connecting_rod_7_c${i + 1}`,
      mat: "alu",
      step: 3,
      explodeOffset: [Math.cos(phi) * 26, Math.sin(phi) * 26, 22],
      cuttable: false,
      dynamicGroup: `rod_${i}`,
      mesh: rodMesh,
    });

    // Assembly Piston (#6) built in local frame: wrist pin at (0,0,0), crown along +X
    // Real hollow skirt (-8.0..+4.9, rIn=8.0) + solid crown (+4.9..+10.0) so connecting rod swings freely inside!
    const pistonMesh = new PbrMeshBuilder();
    addRadialCylinder(pistonMesh, 0, -PISTON_SKIRT_IN, 4.9, R_PISTON, 8.0, 0, 0, 26);
    addRadialCylinder(pistonMesh, 0, 4.9, PISTON_CROWN_OUT, R_PISTON, 0, 0, 0, 26);
    parts.push({
      name: `piston_body_6_c${i + 1}`,
      mat: "alu",
      step: 3,
      explodeOffset: [Math.cos(phi) * 44, Math.sin(phi) * 44, 0],
      cuttable: false,
      dynamicGroup: `piston_${i}`,
      mesh: pistonMesh,
    });

    const ringMesh = new PbrMeshBuilder();
    addRadialCylinder(ringMesh, 0, 5.2, 6.5, R_PISTON + 0.16, R_PISTON - 0.5, 0, 0, 26);
    addRadialCylinder(ringMesh, 0, 7.2, 8.5, R_PISTON + 0.16, R_PISTON - 0.5, 0, 0, 26);
    parts.push({
      name: `piston_rings_6_c${i + 1}`,
      mat: "darkSteel",
      step: 3,
      explodeOffset: [Math.cos(phi) * 48, Math.sin(phi) * 48, 0],
      cuttable: false,
      dynamicGroup: `piston_${i}`,
      mesh: ringMesh,
    });

    const wristPinMesh = new PbrMeshBuilder();
    wristPinMesh.addCylinderZ(-10.6, 10.6, 2.5, 0, 0, 0, 14);
    parts.push({
      name: `wrist_pin_6_c${i + 1}`,
      mat: "chrome",
      step: 3,
      explodeOffset: [Math.cos(phi) * 44, Math.sin(phi) * 44, 20],
      cuttable: false,
      dynamicGroup: `piston_${i}`,
      mesh: wristPinMesh,
    });
  }

  // ── STEP 4: 6× Finned Dark-Anodized Cylinders (#2), Gaskets (#3), Rounded-Square Heads (#4), Bolts (#5) & Domed Nuts (#20) ──
  const cylFinsMesh = new PbrMeshBuilder();
  const cylLinersMesh = new PbrMeshBuilder();
  const gasketsMesh = new PbrMeshBuilder();
  const headsMesh = new PbrMeshBuilder();
  const headBoltsMesh = new PbrMeshBuilder();
  const headNutsMesh = new PbrMeshBuilder();

  for (const phi of CYL_ANGLES_RAD) {
    // Inner brass cylinder liner (visible at bore mouth & cutaway!)
    addRadialCylinder(cylLinersMesh, phi, R_CYL_BASE, R_CYL_TOP, R_BORE + 1.4, R_BORE, CRANK_CY, 0, 28);

    // Dark anodized barrel core (seated cleanly outside 53.0 mm hex flat face!)
    addRadialCylinder(cylFinsMesh, phi, R_CYL_BASE, R_CYL_TOP, 15.6, R_BORE + 1.4, CRANK_CY, 0, 28);
    // Base mounting flange
    addRadialCylinder(cylFinsMesh, phi, R_CYL_BASE, R_CYL_BASE + 3.0, 19.0, R_BORE + 1.4, CRANK_CY, 0, 28);
    // Top head flange
    addRadialCylinder(cylFinsMesh, phi, R_CYL_TOP - 3.0, R_CYL_TOP, 20.8, R_BORE + 1.4, CRANK_CY, 0, 28);

    // 10 crisp CNC cooling fins along barrel (r = 57.6 .. 87.8 mm, 1.4 mm thick)
    for (let f = 0; f < 10; f++) {
      const rf0 = 57.6 + f * 3.15;
      const rf1 = rf0 + 1.4;
      addRadialCylinder(cylFinsMesh, phi, rf0, rf1, 20.6, 15.2, CRANK_CY, 0, 28);
    }

    // Cylinder Head Gasket (#3, Rubber)
    addRadialCylinder(gasketsMesh, phi, R_CYL_TOP, R_GASKET_TOP, 20.8, R_BORE, CRANK_CY, 0, 28);

    // Cylinder Head (#4, rounded-square 50×45×6 mm dark anodized cap matching sheet-4.png!)
    addRoundedRectRadial(headsMesh, phi, R_GASKET_TOP, R_HEAD_TOP, 22.5, 25.0, 4.0, CRANK_CY, 0, 5);

    // 4× Cylinder Head Bolts (#5) + 4× DIN 1587 M6 Domed Cap Nuts (#20) per cylinder (6 × 4 = 24!)
    for (const [bt, bz] of [
      [15.8, 17.8],
      [-15.8, 17.8],
      [15.8, -17.8],
      [-15.8, -17.8],
    ] as const) {
      addRadialOffsetCylinder(headBoltsMesh, phi, R_CYL_TOP + 0.2, R_HEAD_TOP + 0.2, 2.0, bt, bz, 8);
      addRadialDomedNut(headNutsMesh, phi, R_HEAD_TOP + 0.1, 3.6, 4.0, bt, bz);
    }
  }

  parts.push({
    name: "cylinders_finned_2",
    mat: "blackOxide",
    step: 4,
    explodeOffset: [0, 0, -18],
    cuttable: true,
    mesh: cylFinsMesh,
  });
  parts.push({
    name: "cylinder_liners_brass_2",
    mat: "brass",
    step: 4,
    explodeOffset: [0, 0, -18],
    cuttable: true,
    mesh: cylLinersMesh,
  });
  parts.push({
    name: "cylinder_head_gaskets_3",
    mat: "rubber",
    step: 4,
    explodeOffset: [0, 0, 12],
    cuttable: true,
    mesh: gasketsMesh,
  });
  parts.push({
    name: "cylinder_heads_4",
    mat: "blackOxide",
    step: 4,
    explodeOffset: [0, 0, 26],
    cuttable: false,
    mesh: headsMesh,
  });
  parts.push({
    name: "cylinder_head_bolts_5",
    mat: "steel",
    step: 4,
    explodeOffset: [0, 0, 34],
    cuttable: false,
    mesh: headBoltsMesh,
  });
  parts.push({
    name: "head_domed_cap_nuts_20",
    mat: "steel",
    step: 4,
    explodeOffset: [0, 0, 42],
    cuttable: false,
    mesh: headNutsMesh,
  });

  // ── STEP 5: Rear Rotary Valve (#13), Valve Housing (#14), Hose Barb (#25) & Silencer (#27) ──
  // Internal drilled air passages route compressed air directly through Valve Housing (#14) & Crankcase (#1).
  const valveHousingMesh = new PbrMeshBuilder();
  // Bore enlarged to r = 21.4 mm to cleanly house the Ø42 brass Rotary Valve disc (#13)
  valveHousingMesh.addCylinderZ(VALVE_Z0, VALVE_Z1, 32, 21.4, 0, CRANK_CY, 36);
  // Mounting flange against rear of crankcase
  valveHousingMesh.addCylinderZ(VALVE_Z1 - 6, VALVE_Z1, 38, 21.4, 0, CRANK_CY, 36);
  // Rear intake boss
  valveHousingMesh.addCylinderZ(VALVE_Z0 - 4, VALVE_Z0, 16, 6, 0, CRANK_CY, 24);
  parts.push({
    name: "valve_housing_14",
    mat: "ral3009",
    step: 5,
    explodeOffset: [0, 0, -58],
    cuttable: true,
    mesh: valveHousingMesh,
  });

  // Rotary Valve (#13, Brass, Soft Yellow — exact Ø42×14 disc with 6× Ø4 through holes on PCD Ø24, sheet-5.png!)
  const rotaryValveMesh = new PbrMeshBuilder();
  addPerforatedDiscZ(rotaryValveMesh, -41.0, -27.0, 21.0, 5.0, 12.0, 2.0, 6, 0, CRANK_CY, 16);
  parts.push({
    name: "rotary_valve_13",
    mat: "brass",
    step: 5,
    explodeOffset: [0, 0, -45],
    cuttable: false,
    dynamicGroup: "crankshaft",
    mesh: rotaryValveMesh,
  });

  // 6× Hex Socket Head Cap Screws (#22, ISO 4762 M6×45) seated cleanly on rear face of valve housing flange
  const valveBoltsMesh = new PbrMeshBuilder();
  for (let i = 0; i < 6; i++) {
    const a = CYL_ANGLES_RAD[i]! + Math.PI / 6;
    const bx = Math.cos(a) * 35.0;
    const by = CRANK_CY + Math.sin(a) * 35.0;
    valveBoltsMesh.addCylinderZ(VALVE_Z1 - 10.0, VALVE_Z1 - 6.2, 2.6, 0, bx, by, 6);
  }
  parts.push({
    name: "valve_housing_bolts_22",
    mat: "steel",
    step: 5,
    explodeOffset: [0, 0, -72],
    cuttable: false,
    mesh: valveBoltsMesh,
  });

  // Parker Hose Barb to Male Pipe (#25, Brass, Soft Yellow) centered on rear intake
  const barbMesh = new PbrMeshBuilder();
  addHexPrismZ(barbMesh, BARB_Z1 - 8, BARB_Z1, 8.8, 0, CRANK_CY);
  barbMesh.addCylinderZ(BARB_Z0 + 14, BARB_Z1 - 8, 5.8, 3.0, 0, CRANK_CY, 20);
  // Stepped hose barbs
  for (const bz of [BARB_Z0 + 10, BARB_Z0 + 5, BARB_Z0] as const) {
    barbMesh.addCylinderZ(bz, bz + 4.5, 5.6, 2.8, 0, CRANK_CY, 20);
    barbMesh.addCylinderZ(bz + 4.5, bz + 5.2, 4.4, 2.8, 0, CRANK_CY, 20);
  }
  parts.push({
    name: "parker_hose_barb_25",
    mat: "brass",
    step: 5,
    explodeOffset: [0, 0, -88],
    cuttable: false,
    mesh: barbMesh,
  });

  // Silencer M8 (#27, Brass, Soft Yellow) mounted horizontally at +X (silPhi = 0, matches sheet-1.png)
  const silencerMesh = new PbrMeshBuilder();
  const silPhi = 0;
  const silZ = -39.5;
  addRadialCylinder(silencerMesh, silPhi, 32.3, 39.3, 5.5, 0, CRANK_CY, silZ, 6);
  addRadialCylinder(silencerMesh, silPhi, 39.3, 45.3, 4.2, 0, CRANK_CY, silZ, 16);
  addRadialCylinder(silencerMesh, silPhi, 45.3, 59.3, 7.2, 0, CRANK_CY, silZ, 18);
  addRadialCylinder(silencerMesh, silPhi, 59.3, 62.3, 5.0, 0, CRANK_CY, silZ, 16);
  parts.push({
    name: "silencer_m8_27",
    mat: "brass",
    step: 5,
    explodeOffset: [Math.cos(silPhi) * 30, Math.sin(silPhi) * 30, -35],
    cuttable: false,
    mesh: silencerMesh,
  });

  // ── STEP 6: Hexagonal Gasket (#11), Cuttable Alu Cover (#10), Screws (#24), Flywheel (#12) & Set Screw (#26) ──
  const caseGasketMesh = new PbrMeshBuilder();
  addHexRingZ(caseGasketMesh, CASE_GASKET_Z0, CASE_GASKET_Z1, HEX_APOTHEM, R_CASE_IN, 0, CRANK_CY, 6);
  parts.push({
    name: "crankcase_gasket_11",
    mat: "rubber",
    step: 6,
    explodeOffset: [0, 0, 28],
    cuttable: true,
    mesh: caseGasketMesh,
  });

  const caseCoverMesh = new PbrMeshBuilder();
  addHexRingZ(caseCoverMesh, CASE_COVER_Z0, CASE_COVER_Z1, HEX_APOTHEM, 14.5, 0, CRANK_CY, 6);
  // Central bearing boss ring protruding slightly forward
  caseCoverMesh.addCylinderZ(CASE_COVER_Z1, CASE_COVER_Z1 + 3.0, 22.0, 14.5, 0, CRANK_CY, 32);
  parts.push({
    name: "crankcase_cover_10",
    mat: "alu",
    step: 6,
    explodeOffset: [0, 0, 52],
    cuttable: true,
    mesh: caseCoverMesh,
  });

  // 6× Cross Recessed Pan Head Machine Screws (#24, ISO 7045 M6×16) on PCD Ø102 mm (r = 51 mm at hex corners, sheet-3.png)
  const coverScrewsMesh = new PbrMeshBuilder();
  for (let i = 0; i < 6; i++) {
    const a = CYL_ANGLES_RAD[i]! + Math.PI / 6;
    const sx = Math.cos(a) * 51.0;
    const sy = CRANK_CY + Math.sin(a) * 51.0;
    coverScrewsMesh.addCylinderZ(CASE_COVER_Z1, CASE_COVER_Z1 + 3.8, 3.8, 0, sx, sy, 16);
    coverScrewsMesh.addCylinderZ(CASE_COVER_Z1 + 3.8, CASE_COVER_Z1 + 4.3, 2.2, 0.8, sx, sy, 4);
  }
  parts.push({
    name: "cover_pan_screws_24",
    mat: "steel",
    step: 6,
    explodeOffset: [0, 0, 68],
    cuttable: true,
    mesh: coverScrewsMesh,
  });

  // Heavy Machined Flywheel (#12, 1.863 kg) matching P0007 sheet-1.png:
  // machined steel outer rim + solid recessed oxide-red (ral3009) inner web & hub
  const fwRimMesh = new PbrMeshBuilder();
  fwRimMesh.addCylinderZ(FW_Z0, FW_Z1, 52.0, 41.0, 0, CRANK_CY, 40);
  // Subtle recessed rim bevel ring on front face
  fwRimMesh.addCylinderZ(FW_Z1, FW_Z1 + 1.5, 49.5, 43.0, 0, CRANK_CY, 40);
  parts.push({
    name: "flywheel_rim_12",
    mat: "steel",
    step: 6,
    explodeOffset: [0, 0, 88],
    cuttable: false,
    dynamicGroup: "crankshaft",
    mesh: fwRimMesh,
  });

  const fwWebMesh = new PbrMeshBuilder();
  // Inner hub boss (ID 6.2 clears crankshaft journal r=6.0)
  fwWebMesh.addCylinderZ(FW_Z0 + 1.0, FW_Z1 - 1.0, 16.5, 6.2, 0, CRANK_CY, 32);
  // Solid recessed ral3009 web spanning hub (16.5) to rim (41.0)
  fwWebMesh.addCylinderZ(FW_Z0 + 5.0, FW_Z1 - 5.0, 41.0, 16.5, 0, CRANK_CY, 40);
  parts.push({
    name: "flywheel_web_12",
    mat: "ral3009",
    step: 6,
    explodeOffset: [0, 0, 88],
    cuttable: false,
    dynamicGroup: "crankshaft",
    mesh: fwWebMesh,
  });

  // Radial dog-point set screw (#26, ISO 4028 M5×8) on flywheel hub boss (steel)
  const fwSetScrewMesh = new PbrMeshBuilder();
  fwSetScrewMesh.addCylinderY(CRANK_CY + 16.6, CRANK_CY + 24.5, 2.5, 0, 0, FW_Z0 + 6, 12);
  parts.push({
    name: "flywheel_set_screw_26",
    mat: "steel",
    step: 6,
    explodeOffset: [0, 0, 102],
    cuttable: false,
    dynamicGroup: "crankshaft",
    mesh: fwSetScrewMesh,
  });

  return parts;
}

// ════════════════════════════════════════════════════════════════════════════
// 5. 6-STEP SHOP ASSEMBLY & EXPORTED SPEC
// ════════════════════════════════════════════════════════════════════════════

const STEPS: readonly MachineStepSpec[] = [
  {
    title: "Đế gỗ sồi, Gối ổ & Thân cacte",
    titleEn: "Stand, Bearing Pedestals & Crankcase",
    detail: "Lắp đế gỗ sồi (#15), giá đỡ ổ bi (#17), gối đỡ trước (#16) bằng bu-lông M10 (#23), thân cacte (#1) và 3 ổ bi SKF 6001 (#19).",
    detailEn: "Mount oak stand (#15), bearing stand (#17), front bearing holder (#16) with M10 bolts (#23), crankcase (#1) and 3× SKF 6001 bearings (#19).",
  },
  {
    title: "Trục khuỷu & Đối trọng",
    titleEn: "Crankshaft & Counterweight",
    detail: "Đặt cụm trục khuỷu (#8) kèm má đối trọng cân bằng và chốt khuỷu trung tâm qua ổ bi SKF 6001.",
    detailEn: "Install crankshaft assembly (#8) with balanced counterweight fan web and single central crankpin through SKF 6001 bearings.",
  },
  {
    title: "Bầu đồng, 6 Tay biên & 6 Pít-tông",
    titleEn: "Master Hub, 6 Rods & 6 Pistons",
    detail: "Lắp bầu nối đồng thau (#9), 6 chốt song song (#21), 6 tay biên nhôm (#7) và 6 pít-tông (#6) chuyển động chính xác theo góc 60°.",
    detailEn: "Assemble brass connecting rod hub (#9), 6 parallel pins (#21), 6 aluminum rods (#7), and 6 pistons (#6) at exact 60° radial spacing.",
  },
  {
    title: "6 Xi-lanh tản nhiệt & Nắp quy-lát",
    titleEn: "6 Finned Radial Cylinders & Heads",
    detail: "Siết 6 xi-lanh nhôm có cánh tản nhiệt (#2), gioăng cao su (#3), nắp quy-lát (#4), 24 bu-lông (#5) và 24 đai ốc mũ (#20).",
    detailEn: "Bolt 6 finned aluminum cylinders (#2) with brass liners, rubber gaskets (#3), heads (#4), 24 bolts (#5) and 24 domed cap nuts (#20).",
  },
  {
    title: "Van xoay khí nén & Đường khí nội bộ",
    titleEn: "Rear Rotary Air Valve & Internal Passages",
    detail: "Gắn van xoay đồng Ø42×14 có 6 lỗ Ø4 (#13), vỏ van (#14) có đường khí khoan ngầm dẫn vào cacte (#1), đầu nối khí Parker (#25) và giảm thanh M8 ngang (#27).",
    detailEn: "Attach Ø42×14 brass rotary valve with 6× Ø4 holes (#13), valve housing (#14) with internal drilled air passages into crankcase (#1), Parker hose barb (#25) and horizontal M8 silencer (#27).",
  },
  {
    title: "Nắp cacte trước, Bánh đà & Vít trí",
    titleEn: "Front Cover, Flywheel & Set Screw",
    detail: "Đóng gioăng lục giác (#11), nắp cacte lục giác nhôm (#10, có thể cắt mặt cắt), 6 vít đầu dù (#24), bánh đà vành thép – màng đỏ đặc (#12) và vít trí thép ISO 4028 (#26).",
    detailEn: "Close hexagonal gasket (#11), cuttable aluminum hex cover (#10), 6 pan screws (#24), steel-rimmed flywheel with solid red recessed web (#12) and radial steel set screw (#26).",
  },
];

export const GOM07_RADIAL_PNEUMATIC_SPEC: ProceduralMachineSpec = {
  id: "gom07",
  name: "Động cơ khí nén 6 xi-lanh hình sao (GOM 07 · P0007)",
  nameEn: "6-Cylinder Radial Pneumatic Engine (P0007)",
  centerMm: [0, 108, 4],
  baseYmm: STAND_TOP_Y - STAND_H,
  benchWidthMm: 460,
  benchDepthMm: 360,
  benchCenterXmm: 0,
  benchFrontZmm: 185,
  steps: STEPS,
  presets: {
    iso: { yaw: 0.72, pitch: 0.36, dist: 3.15 },
    front: { yaw: 0.0, pitch: 0.08, dist: 3.0 },
    top: { yaw: 0.0, pitch: 1.32, dist: 3.25 },
    side: { yaw: Math.PI * 0.5, pitch: 0.14, dist: 3.1 },
  },
  defaultRpm: 110,
  maxRpm: 360,
  hasReverse: true,
  cutPlaneAxis: "z",
  cutPlaneDefault: 12,
  buildParts,
  updateKinematics: (thetaRad: number, _revBlend: number, _timeSec: number): DynamicTransformMap => {
    const snap = solveRadialKinematics(thetaRad);
    const [cx, cy] = snap.crankPin;

    const map: DynamicTransformMap = {
      crankshaft: mat4PivotRotZ(thetaRad, 0, CRANK_CY),
      hub: mat4Mul(mat4Translate(cx, CRANK_CY + cy, 0), mat4RotateZ(snap.hubAngle)),
    };

    for (let i = 0; i < CYL_COUNT; i++) {
      const [kx, ky] = snap.knucklePins[i]!;
      const [px, py] = snap.wristPins[i]!;
      const phi = CYL_ANGLES_RAD[i]!;

      // Rigid exact pin-to-pin transform for connecting rod (zero boss stretch!)
      map[`rod_${i}`] = mat4RigidLinkXY(kx, CRANK_CY + ky, px, CRANK_CY + py, 0);

      // Pure radial translation + orientation for piston inside its bore
      map[`piston_${i}`] = mat4Mul(mat4Translate(px, CRANK_CY + py, 0), mat4RotateZ(phi));
    }

    // Ensure identity fallback exists
    if (!map.crankshaft) map.crankshaft = mat4Identity();
    return map;
  },
};
