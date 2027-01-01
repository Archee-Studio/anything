// GOM 08 — Manual Clamp: range 0 - 75mm (InventorWizard P0007-000.000)
// Designer: Galba, J. (11/02/2012) — Sheet A3, Scale 1:1, Total Mass: 0.528 kg
// 100% 2D-faithful WebGL2 PBR procedural specification matching Sheets 1–5
// (P0007-000.000, 001, 002, 006, 009) — strictly the 14 BOM items, zero non-BOM parts.
//
// Exact BOM role assignment (T16):
//   - Clamp Base (1, ×2, ral3009 red): full boomerang arm on arm_left:
//     Left Foot (7) -> lower Support (3) -> Main Hinge (6) -> upper Support (3) -> Spacer (2)
//   - Clamp Elbow (4/5, steel): inner scissor arm on arm_right:
//     Right Foot (7) -> Clamp Tee (9) -> Main Hinge (6)

import {
  type DynamicTransformMap,
  type MachinePartDef,
  type MachineStepSpec,
  mat4Mul,
  mat4PivotRotZ,
  mat4RotateY,
  mat4RotateZ,
  mat4Translate,
  PbrMeshBuilder,
  type ProceduralMachineSpec,
  type Vec3,
} from "../webgl-pbr-engine";

// ════════════════════════════════════════════════════════════════════════════
// 1. EXACT GEOMETRY & Z-LAYERING CONSTANTS (mm, Scale 1:1 from P0007 Sheets 1–5)
// ════════════════════════════════════════════════════════════════════════════

// Main scissor hinge (Item 6 — Clamp Hinge) center in world coordinates
const PIVOT_O: [number, number] = [0.0, 76.5];

// EXACT Sheet 3 (P0007-000.001) hole coordinates relative to Main Hinge O=(0,0)
// oriented via mirrorX + rot(-45°) to match Sheet 1 assembly view:
//   |O - T_TOP|   = 50.00 mm (upper leg to Ø8 Spacer hole)
//   |T_TOP - HI|  = 20.00 mm (upper Ø6 Support hole 20 mm down from top)
//   |O - SUP_LO|  = 50.00 mm (perpendicular/leg to corner Ø6 Support hole)
//   |FL - SUP_LO| = 45.03 mm (lower leg to Left Foot Ø6 hole)
//   14° + 14° symmetric bend around Main Hinge O.
const T_TOP_LOCAL: [number, number] = [25.71, 42.88]; // Item 2 — Clamp Base Spacer (on arm_left)
const SUP_HI_LOCAL: [number, number] = [15.43, 25.73]; // Item 3 — Upper Clamp Base Support (on arm_left)
const SUP_LO_LOCAL: [number, number] = [-42.88, -25.71]; // Item 3 — Lower Clamp Base Support (on arm_left)
const FOOT_L_LOCAL: [number, number] = [-19.70, -64.31]; // Item 7 — Left Foot pin (on arm_left)
const FOOT_R_LOCAL: [number, number] = [19.70, -64.31]; // Item 7 — Right Foot pin (on arm_right)

// Item 9 — Clamp Tee (M10 through-pivot trunnion) on arm_right (Clamp Elbow 4/5)
const T_BOT_LOCAL: [number, number] = [34.5, -24.5];

// Stroke angle: 0° (closed ~18.4 mm jaw gap, feet at Y=0.19 mm) -> 22° (open ~63.7 mm inside 0–75 mm)
const PHI_OPEN_RAD = (22.0 * Math.PI) / 180.0;

// Real ISO M10×1.5 leadscrew thread (T18)
const ROD_PITCH_MM = 1.5;
const ROD_CORE_R = 4.18; // M10×1.5 minor radius
const ROD_CREST_R = 5.0; // M10 major radius (Ø10.0 mm)

// Bore clearances for hollow swivels around M10×1.5 rod
const SWIVEL_BORE_R = 5.45; // >= ROD_CREST_R + 0.45 mm radial gap

// Exact Sheet 2 / 4 / 5 body half-widths (mm, symmetrical about Z=0)
const Z_TEE_HALF = 7.3; // Item 9 Clamp Tee: 14.6 mm wide (15×15×14.6 mm square prism)
const Z_HINGE_HALF = 7.5; // Item 6 Clamp Hinge: Ø18 × 15.0 mm drum
const Z_SPACER_HALF = 10.0; // Item 2 Clamp Base Spacer: Ø20 × 20.0 mm cylinder

// Plate thickness = EXACT 2.5 mm (Sheet 3: "Thickness: 2,5mm") with >= 0.4 mm air gaps
const PLATE_T = 2.5;
const Z_ELBOW_IN = 7.9; // 0.4 mm clear of Hinge (±7.5), 0.6 mm clear of Tee (±7.3)
const Z_ELBOW_OUT = Z_ELBOW_IN + PLATE_T; // 10.4
const Z_BASE_IN = 10.9; // 0.5 mm clear of Elbow (±10.4), 0.9 mm clear of Spacer (±10.0)
const Z_BASE_OUT = Z_BASE_IN + PLATE_T; // 13.4

// Foot clevis ears (2.5 mm thick each, 0.4 mm air gap outside cheek plates)
const JAW_FOOT_HALF_H = 12.0; // Foot spans 24 mm vertically; bottom rests at Y = 0.19 mm when closed
const JAW_REACH_X = 12.6; // Pin center to serrated jaw face (clears R=8.0 arm lug by >=0.6 mm)
const Z_FOOT_L_IN = Z_BASE_OUT + 0.4; // 13.8
const Z_FOOT_L_OUT = Z_FOOT_L_IN + PLATE_T; // 16.3
const Z_FOOT_R_IN = Z_ELBOW_OUT + 0.4; // 10.8
const Z_FOOT_R_OUT = Z_FOOT_R_IN + PLATE_T; // 13.3

// Closed reference distance L0 = ||T_top(0) - T_bot(0)||
const L0 = Math.hypot(T_TOP_LOCAL[0] - T_BOT_LOCAL[0], T_TOP_LOCAL[1] - T_BOT_LOCAL[1]);

const FOOT_LEFT_WORLD_CLOSED: [number, number] = [PIVOT_O[0] + FOOT_L_LOCAL[0], PIVOT_O[1] + FOOT_L_LOCAL[1]];
const FOOT_RIGHT_WORLD_CLOSED: [number, number] = [PIVOT_O[0] + FOOT_R_LOCAL[0], PIVOT_O[1] + FOOT_R_LOCAL[1]];

// ════════════════════════════════════════════════════════════════════════════
// 2. LOCAL 2D → 3D HELPERS (TANGENT STRUTS, HOLLOW BOSSES, E-CLIPS, M10 THREAD)
// ════════════════════════════════════════════════════════════════════════════

type Pt2 = [number, number];

function signedArea2D(pts: Pt2[]): number {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]!;
    const b = pts[(i + 1) % pts.length]!;
    s += a[0] * b[1] - b[0] * a[1];
  }
  return s * 0.5;
}

function pointInTri2D(p: Pt2, a: Pt2, b: Pt2, c: Pt2): boolean {
  const c1 = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
  const c2 = (c[0] - b[0]) * (p[1] - b[1]) - (c[1] - b[1]) * (p[0] - b[0]);
  const c3 = (a[0] - c[0]) * (p[1] - c[1]) - (a[1] - c[1]) * (p[0] - c[0]);
  return c1 >= -1e-6 && c2 >= -1e-6 && c3 >= -1e-6;
}

function triangulateCCW(pts: Pt2[]): [number, number, number][] {
  const idx = pts.map((_, i) => i);
  const tris: [number, number, number][] = [];
  let guard = 0;
  while (idx.length > 3 && guard++ < 500) {
    let clipped = false;
    for (let i = 0; i < idx.length; i++) {
      const i0 = idx[(i - 1 + idx.length) % idx.length]!;
      const i1 = idx[i]!;
      const i2 = idx[(i + 1) % idx.length]!;
      const a = pts[i0]!;
      const b = pts[i1]!;
      const c = pts[i2]!;
      const cross = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      if (cross <= 1e-6) continue;
      let contains = false;
      for (let j = 0; j < idx.length; j++) {
        const k = idx[j]!;
        if (k === i0 || k === i1 || k === i2) continue;
        if (pointInTri2D(pts[k]!, a, b, c)) {
          contains = true;
          break;
        }
      }
      if (!contains) {
        tris.push([i0, i1, i2]);
        idx.splice(i, 1);
        clipped = true;
        break;
      }
    }
    if (!clipped) break;
  }
  if (idx.length === 3) {
    tris.push([idx[0]!, idx[1]!, idx[2]!]);
  }
  return tris;
}

/** Extrudes an arbitrary 2D XY polygon along Z with outward CCW winding. */
function addExtrudedPolyZ(mesh: PbrMeshBuilder, rawPts: Pt2[], z0: number, z1: number): void {
  const lo = Math.min(z0, z1);
  const hi = Math.max(z0, z1);
  if (rawPts.length < 3 || hi - lo < 1e-5) return;
  const pts = signedArea2D(rawPts) < 0 ? [...rawPts].reverse() : rawPts;
  const tris = triangulateCCW(pts);

  for (const [i0, i1, i2] of tris) {
    const a = pts[i0]!;
    const b = pts[i1]!;
    const c = pts[i2]!;
    mesh.addTri([a[0], a[1], hi], [b[0], b[1], hi], [c[0], c[1], hi], [0, 0, 1], [0, 0, 1], [0, 0, 1]);
    mesh.addTri([a[0], a[1], lo], [c[0], c[1], lo], [b[0], b[1], lo], [0, 0, -1], [0, 0, -1], [0, 0, -1]);
  }

  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]!;
    const b = pts[(i + 1) % pts.length]!;
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy);
    if (len < 1e-6) continue;
    const n: Vec3 = [dy / len, -dx / len, 0];
    mesh.addQuad([a[0], a[1], lo], [b[0], b[1], lo], [b[0], b[1], hi], [a[0], a[1], hi], n, n, n, n);
  }
}

/**
 * Adds a flat tapered strut bar in Z connecting outside ring (cxA,cyA,rA) to outside ring (cxB,cyB,rB).
 * Strictly stops at the outer radii so pin/trunnion holes remain 100% open & penetration-free.
 */
function addLinkBarZ(
  mesh: PbrMeshBuilder,
  ax: number,
  ay: number,
  rA: number,
  hwA: number,
  bx: number,
  by: number,
  rB: number,
  hwB: number,
  z0: number,
  z1: number,
): void {
  const dx = bx - ax;
  const dy = by - ay;
  const d = Math.hypot(dx, dy);
  if (d <= rA + rB + 0.2) return;
  const ux = dx / d;
  const uy = dy / d;
  const nx = -uy;
  const ny = ux;
  const pAx = ax + ux * (rA - 0.35);
  const pAy = ay + uy * (rA - 0.35);
  const pBx = bx - ux * (rB - 0.35);
  const pBy = by - uy * (rB - 0.35);
  const poly: Pt2[] = [
    [pAx - nx * hwA, pAy - ny * hwA],
    [pBx - nx * hwB, pBy - ny * hwB],
    [pBx + nx * hwB, pBy + ny * hwB],
    [pAx + nx * hwA, pAy + ny * hwA],
  ];
  addExtrudedPolyZ(mesh, poly, z0, z1);
}

/** Adds a rounded-corner square prism along Y with a genuinely hollow circular Y-axis bore. */
function addHollowSquarePrismY(
  mesh: PbrMeshBuilder,
  y0: number,
  y1: number,
  halfW: number,
  halfD: number,
  cornerR: number,
  rIn: number,
  segs = 28,
): void {
  const lo = Math.min(y0, y1);
  const hi = Math.max(y0, y1);
  const outer: Pt2[] = [];
  const inner: Pt2[] = [];
  // Sample outer rounded rectangle & inner circle at matching angles
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    inner.push([rIn * ca, rIn * sa]);
    // Ray intersection with rounded box [-halfW..halfW] x [-halfD..halfD]
    const tx = Math.abs(ca) > 1e-6 ? halfW / Math.abs(ca) : 1e9;
    const tz = Math.abs(sa) > 1e-6 ? halfD / Math.abs(sa) : 1e9;
    let t = Math.min(tx, tz);
    let px = ca * t;
    let pz = sa * t;
    // Apply R2 corner fillet per Sheet 5 (P0007-000.009)
    const ix = halfW - cornerR;
    const iz = halfD - cornerR;
    if (Math.abs(px) > ix && Math.abs(pz) > iz) {
      const sx = px >= 0 ? 1 : -1;
      const sz = pz >= 0 ? 1 : -1;
      const dx = Math.abs(px) - ix;
      const dz = Math.abs(pz) - iz;
      const len = Math.hypot(dx, dz) || 1;
      px = sx * (ix + (dx / len) * cornerR);
      pz = sz * (iz + (dz / len) * cornerR);
    }
    outer.push([px, pz]);
  }

  for (let i = 0; i < segs; i++) {
    const j = (i + 1) % segs;
    const o0 = outer[i]!;
    const o1 = outer[j]!;
    const i0 = inner[i]!;
    const i1 = inner[j]!;

    // Outer wall
    const dx = o1[0] - o0[0];
    const dz = o1[1] - o0[1];
    const l = Math.hypot(dx, dz) || 1;
    const nOut: Vec3 = [dz / l, 0, -dx / l];
    mesh.addQuad(
      [o0[0], lo, o0[1]],
      [o0[0], hi, o0[1]],
      [o1[0], hi, o1[1]],
      [o1[0], lo, o1[1]],
      nOut, nOut, nOut, nOut,
    );

    // Inner bore wall
    const nIn0: Vec3 = [-Math.cos((i / segs) * Math.PI * 2), 0, -Math.sin((i / segs) * Math.PI * 2)];
    const nIn1: Vec3 = [-Math.cos((j / segs) * Math.PI * 2), 0, -Math.sin((j / segs) * Math.PI * 2)];
    mesh.addQuad(
      [i1[0], lo, i1[1]],
      [i1[0], hi, i1[1]],
      [i0[0], hi, i0[1]],
      [i0[0], lo, i0[1]],
      nIn1, nIn1, nIn0, nIn0,
    );

    // Top ring (+Y)
    mesh.addQuad(
      [i0[0], hi, i0[1]],
      [o0[0], hi, o0[1]],
      [o1[0], hi, o1[1]],
      [i1[0], hi, i1[1]],
      [0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0],
    );
    // Bottom ring (-Y)
    mesh.addQuad(
      [o0[0], lo, o0[1]],
      [i0[0], lo, i0[1]],
      [i1[0], lo, i1[1]],
      [o1[0], lo, o1[1]],
      [0, -1, 0], [0, -1, 0], [0, -1, 0], [0, -1, 0],
    );
  }
}

/** DIN 6799 E-clip retaining washer centered on the Z axis. */
function addRetainingEClipZ(
  mesh: PbrMeshBuilder,
  cx: number,
  cy: number,
  z0: number,
  z1: number,
  rIn: number,
  rOut: number,
): void {
  const nSeg = 18;
  const openHalf = 0.55;
  const startA = openHalf;
  const endA = Math.PI * 2 - openHalf;
  for (let i = 0; i < nSeg; i++) {
    const a0 = startA + (i / nSeg) * (endA - startA);
    const a1 = startA + ((i + 1) / nSeg) * (endA - startA);
    const c0 = Math.cos(a0);
    const s0 = Math.sin(a0);
    const c1 = Math.cos(a1);
    const s1 = Math.sin(a1);
    mesh.addQuad(
      [cx + rOut * c0, cy + rOut * s0, z0],
      [cx + rOut * c1, cy + rOut * s1, z0],
      [cx + rOut * c1, cy + rOut * s1, z1],
      [cx + rOut * c0, cy + rOut * s0, z1],
      [c0, s0, 0], [c1, s1, 0], [c1, s1, 0], [c0, s0, 0],
    );
    mesh.addQuad(
      [cx + rIn * c1, cy + rIn * s1, z0],
      [cx + rIn * c0, cy + rIn * s0, z0],
      [cx + rIn * c0, cy + rIn * s0, z1],
      [cx + rIn * c1, cy + rIn * s1, z1],
      [-c1, -s1, 0], [-c0, -s0, 0], [-c0, -s0, 0], [-c1, -s1, 0],
    );
    mesh.addQuad(
      [cx + rIn * c0, cy + rIn * s0, z1],
      [cx + rOut * c0, cy + rOut * s0, z1],
      [cx + rOut * c1, cy + rOut * s1, z1],
      [cx + rIn * c1, cy + rIn * s1, z1],
      [0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 0, 1],
    );
    mesh.addQuad(
      [cx + rOut * c0, cy + rOut * s0, z0],
      [cx + rIn * c0, cy + rIn * s0, z0],
      [cx + rIn * c1, cy + rIn * s1, z0],
      [cx + rOut * c1, cy + rOut * s1, z0],
      [0, 0, -1], [0, 0, -1], [0, 0, -1], [0, 0, -1],
    );
  }
}

/** DIN 6799 E-clip retaining washer centered on the Y axis. */
function addRetainingEClipY(
  mesh: PbrMeshBuilder,
  cx: number,
  cz: number,
  y0: number,
  y1: number,
  rIn: number,
  rOut: number,
): void {
  const nSeg = 18;
  const openHalf = 0.55;
  const startA = openHalf;
  const endA = Math.PI * 2 - openHalf;
  for (let i = 0; i < nSeg; i++) {
    const a0 = startA + (i / nSeg) * (endA - startA);
    const a1 = startA + ((i + 1) / nSeg) * (endA - startA);
    const c0 = Math.cos(a0);
    const s0 = Math.sin(a0);
    const c1 = Math.cos(a1);
    const s1 = Math.sin(a1);
    mesh.addQuad(
      [cx + rOut * c0, y0, cz + rOut * s0],
      [cx + rOut * c0, y1, cz + rOut * s0],
      [cx + rOut * c1, y1, cz + rOut * s1],
      [cx + rOut * c1, y0, cz + rOut * s1],
      [c0, 0, s0], [c0, 0, s0], [c1, 0, s1], [c1, 0, s1],
    );
    mesh.addQuad(
      [cx + rIn * c1, y0, cz + rIn * s1],
      [cx + rIn * c1, y1, cz + rIn * s1],
      [cx + rIn * c0, y1, cz + rIn * s0],
      [cx + rIn * c0, y0, cz + rIn * s0],
      [-c1, 0, -s1], [-c1, 0, -s1], [-c0, 0, -s0], [-c0, 0, -s0],
    );
    mesh.addQuad(
      [cx + rIn * c0, y1, cz + rIn * s0],
      [cx + rIn * c1, y1, cz + rIn * s1],
      [cx + rOut * c1, y1, cz + rOut * s1],
      [cx + rOut * c0, y1, cz + rOut * s0],
      [0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0],
    );
    mesh.addQuad(
      [cx + rOut * c0, y0, cz + rOut * s0],
      [cx + rOut * c1, y0, cz + rOut * s1],
      [cx + rIn * c1, y0, cz + rIn * s1],
      [cx + rIn * c0, y0, cz + rIn * s0],
      [0, -1, 0], [0, -1, 0], [0, -1, 0], [0, -1, 0],
    );
  }
}

/** ISO 7045 M4×10 pan-head screw with Phillips cross recess (+) slot. */
function addPanHeadScrewZ(mesh: PbrMeshBuilder, cx: number, cy: number, seatZ: number, dir: 1 | -1): void {
  const headR = 3.5;
  const headH = 2.2;
  const z0 = dir > 0 ? seatZ : seatZ - headH;
  const z1 = dir > 0 ? seatZ + headH : seatZ;
  mesh.addCylinderZ(z0, z1, headR, 0, cx, cy, 18);
  const capZ0 = dir > 0 ? z1 : z0 - 0.55;
  const capZ1 = dir > 0 ? z1 + 0.55 : z0;
  const slotHalf = 0.55;
  const qSpan = 2.05;
  for (const sx of [-1, 1] as const) {
    for (const sy of [-1, 1] as const) {
      const xA = cx + sx * slotHalf;
      const xB = cx + sx * qSpan;
      const yA = cy + sy * slotHalf;
      const yB = cy + sy * qSpan;
      mesh.addBox(Math.min(xA, xB), Math.min(yA, yB), capZ0, Math.max(xA, xB), Math.max(yA, yB), capZ1);
    }
  }
}

/** M10×1.5 threaded rod along local +Y axis (T18). */
function addThreadedRodY(
  mesh: PbrMeshBuilder,
  y0: number,
  y1: number,
  rCore: number,
  rCrest: number,
  pitch: number,
  segs = 20,
): void {
  mesh.addCylinderY(y0, y1, rCore, 0, 0, 0, segs);
  const turns = Math.floor((y1 - y0) / pitch);
  for (let i = 0; i < turns; i++) {
    const ya = y0 + i * pitch;
    mesh.addFrustumY(ya, ya + pitch * 0.34, rCore, rCrest, 0, 0, segs);
    mesh.addFrustumY(ya + pitch * 0.34, ya + pitch * 0.68, rCrest, rCore, 0, 0, segs);
  }
}

/**
 * Adds a Ø8 trunnion journal with Ø6 × 1 mm DIN 6799-6 E-clip groove on one Z side.
 * Matches Sheet 4 (P0007-000.006) & Sheet 5 (P0007-000.009) Detail A/B.
 */
function addTrunnionJournalZ(
  mesh: PbrMeshBuilder,
  zStart: number,
  zGrooveIn: number,
  grooveW: number,
  zEnd: number,
  cx: number,
  cy: number,
  sign: 1 | -1,
): void {
  const s = sign;
  // Main Ø8 journal (r = 4.0)
  const a0 = s > 0 ? zStart : -zGrooveIn;
  const a1 = s > 0 ? zGrooveIn : -zStart;
  mesh.addCylinderZ(a0, a1, 4.0, 0, cx, cy, 20);
  // Ø6 × 1 mm E-clip groove (r = 3.0)
  const g0 = s > 0 ? zGrooveIn : -(zGrooveIn + grooveW);
  const g1 = s > 0 ? zGrooveIn + grooveW : -zGrooveIn;
  mesh.addCylinderZ(g0, g1, 3.0, 0, cx, cy, 20);
  // Retaining lip Ø8 -> 0.5×45° chamfer end
  const lipIn = zGrooveIn + grooveW;
  const lipOut = zEnd;
  if (lipOut > lipIn + 0.05) {
    const l0 = s > 0 ? lipIn : -lipOut;
    const l1 = s > 0 ? lipOut : -lipIn;
    mesh.addCylinderZ(l0, l1, 4.0, 0, cx, cy, 20);
  }
}

/**
 * Builds a serrated jaw Clamp Foot (Item 7) centered on its pin at (cx, cy).
 * Exact 3 flat-topped teeth / 2 slots matching Sheet 1 (T18).
 */
function buildSerratedFootMesh(
  cx: number,
  cy: number,
  faceDir: 1 | -1,
  clevisInnerZ: number,
  clevisOuterZ: number,
): PbrMeshBuilder {
  const m = new PbrMeshBuilder();
  const s = faceDir; // +1 left foot (teeth face +X), -1 right foot (teeth face -X)

  // Solid jaw block on the serrated gripping side (starts at ±8.6 mm to clear R=8.0 arm lugs at all angles)
  const faceX = cx + s * JAW_REACH_X;
  const backX = cx + s * 8.6;
  m.addBox(
    Math.min(faceX - s * 1.4, backX),
    cy - JAW_FOOT_HALF_H,
    -clevisOuterZ,
    Math.max(faceX - s * 1.4, backX),
    cy + JAW_FOOT_HALF_H,
    clevisOuterZ,
  );

  // EXACT 3 flat-topped teeth / 2 slots matching P0007-000.000 front view (T18)
  const teeth = 3;
  const totalH = JAW_FOOT_HALF_H * 2.0; // 24 mm
  const stepY = totalH / teeth; // 8 mm per pitch
  for (let i = 0; i < teeth; i++) {
    const ty = cy - JAW_FOOT_HALF_H + (i + 0.5) * stepY;
    const xBase = faceX - s * 1.4;
    const xTip = faceX;
    const rootHalf = stepY * 0.36;
    const flatHalf = stepY * 0.24;
    const toothPoly: Pt2[] =
      s > 0
        ? [
            [xBase, ty - rootHalf],
            [xTip, ty - flatHalf],
            [xTip, ty + flatHalf],
            [xBase, ty + rootHalf],
          ]
        : [
            [xBase, ty + rootHalf],
            [xTip, ty + flatHalf],
            [xTip, ty - flatHalf],
            [xBase, ty - rootHalf],
          ];
    addExtrudedPolyZ(m, toothPoly, -clevisOuterZ + 0.25, clevisOuterZ - 0.25);
  }

  // Hollow clevis ears straddling arm cheek plates (rIn = 3.4 mm clears Ø6.4 Acetal pin r=3.2)
  m.addCylinderZ(-clevisOuterZ, -clevisInnerZ, 6.2, 3.4, cx, cy, 20);
  m.addCylinderZ(clevisInnerZ, clevisOuterZ, 6.2, 3.4, cx, cy, 20);
  // Bridge connecting jaw block to hollow clevis ears (stops cleanly outside r=6.2)
  const b0 = Math.min(cx + s * 6.0, backX);
  const b1 = Math.max(cx + s * 6.0, backX);
  m.addBox(b0, cy - 6.0, -clevisOuterZ, b1, cy - 2.0, -clevisInnerZ);
  m.addBox(b0, cy + 2.0, -clevisOuterZ, b1, cy + 6.0, -clevisInnerZ);
  m.addBox(b0, cy - 6.0, clevisInnerZ, b1, cy - 2.0, clevisOuterZ);
  m.addBox(b0, cy + 2.0, clevisInnerZ, b1, cy + 6.0, clevisOuterZ);

  return m;
}

// ════════════════════════════════════════════════════════════════════════════
// 3. EXACT 2D-FAITHFUL KINEMATIC SOLVER (T16 — Un-swapped Arm Roles)
// ════════════════════════════════════════════════════════════════════════════

function rot2(x: number, y: number, ang: number): [number, number] {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  return [x * c - y * s, x * s + y * c];
}

function clampPhaseAngle(thetaRad: number): number {
  const p = (((thetaRad / (Math.PI * 2)) % 1) + 1) % 1;
  // 0.00-0.22: close | 0.22-0.50: clamped dwell | 0.50-0.72: open | 0.72-1.00: open dwell
  if (p < 0.22) {
    const t = p / 0.22;
    return PHI_OPEN_RAD * (0.5 + 0.5 * Math.cos(Math.PI * t));
  }
  if (p < 0.50) return 0.0;
  if (p < 0.72) {
    const t = (p - 0.50) / 0.22;
    return PHI_OPEN_RAD * (0.5 - 0.5 * Math.cos(Math.PI * t));
  }
  return PHI_OPEN_RAD;
}

function updateKinematics(thetaRad: number, _revBlend: number, _timeSec: number): DynamicTransformMap {
  const phi = clampPhaseAngle(thetaRad);

  // arm_left = Clamp Base (1, ×2), Support (3, ×2), Spacer (2): rotates CW by -phi to open Left Foot (-X)
  const armLeft = mat4PivotRotZ(-phi, PIVOT_O[0], PIVOT_O[1]);
  // arm_right = Clamp Elbow (4, 5), Hinge (6), Tee (9): rotates CCW by +phi to open Right Foot (+X)
  const armRight = mat4PivotRotZ(+phi, PIVOT_O[0], PIVOT_O[1]);

  // Foot pins stay strictly upright as arms swing
  const [flx, fly] = rot2(FOOT_L_LOCAL[0], FOOT_L_LOCAL[1], -phi);
  const footLeft = mat4Translate(flx - FOOT_L_LOCAL[0], fly - FOOT_L_LOCAL[1], 0);

  const [frx, fry] = rot2(FOOT_R_LOCAL[0], FOOT_R_LOCAL[1], +phi);
  const footRight = mat4Translate(frx - FOOT_R_LOCAL[0], fry - FOOT_R_LOCAL[1], 0);

  // T16: UN-SWAPPED SWIVELS!
  //   - swivel_top (Item 2 — Spacer, M10 swivel nut) is mounted on arm_left (Clamp Base 1, rotates by -phi)
  //   - swivel_bot (Item 9 — Clamp Tee, lower trunnion) is mounted on arm_right (Clamp Elbow 4/5, rotates by +phi)
  const [topRelX, topRelY] = rot2(T_TOP_LOCAL[0], T_TOP_LOCAL[1], -phi);
  const topX = PIVOT_O[0] + topRelX;
  const topY = PIVOT_O[1] + topRelY;

  const [botRelX, botRelY] = rot2(T_BOT_LOCAL[0], T_BOT_LOCAL[1], +phi);
  const botX = PIVOT_O[0] + botRelX;
  const botY = PIVOT_O[1] + botRelY;

  // Exact pin-to-pin rod angle & length
  const dx = topX - botX;
  const dy = topY - botY;
  const rodLen = Math.hypot(dx, dy) || L0;
  const rodAngle = -Math.atan2(dx, dy);

  const swivelTop = mat4Mul(mat4Translate(topX, topY, 0), mat4RotateZ(rodAngle));
  const swivelBot = mat4Mul(mat4Translate(botX, botY, 0), mat4RotateZ(rodAngle));

  // Clamp Rod (8) & Lever (10) anchored axially at Tee (9), threading through Spacer (2) at real M10×1.5 pitch
  const spinRad = (rodLen - L0) * ((Math.PI * 2) / ROD_PITCH_MM);
  const clampRod = mat4Mul(
    mat4Translate(botX, botY, 0),
    mat4Mul(mat4RotateZ(rodAngle), mat4RotateY(spinRad)),
  );

  return {
    arm_left: armLeft,
    arm_right: armRight,
    foot_left: footLeft,
    foot_right: footRight,
    swivel_top: swivelTop,
    swivel_bot: swivelBot,
    clamp_rod: clampRod,
  };
}

// ════════════════════════════════════════════════════════════════════════════
// 4. PROCEDURAL PART BUILDERS (STRICTLY 14 BOM ITEMS — T19 NO TEST WORKPIECE)
// ════════════════════════════════════════════════════════════════════════════

function buildParts(): MachinePartDef[] {
  const parts: MachinePartDef[] = [];
  const [ox, oy] = PIVOT_O;

  const topX = ox + T_TOP_LOCAL[0];
  const topY = oy + T_TOP_LOCAL[1];
  const supHiX = ox + SUP_HI_LOCAL[0];
  const supHiY = oy + SUP_HI_LOCAL[1];
  const supLoX = ox + SUP_LO_LOCAL[0];
  const supLoY = oy + SUP_LO_LOCAL[1];
  const [flx, fly] = FOOT_LEFT_WORLD_CLOSED;
  const [frx, fry] = FOOT_RIGHT_WORLD_CLOSED;
  const botX = ox + T_BOT_LOCAL[0];
  const botY = oy + T_BOT_LOCAL[1];

  // ── STEP 1: Clamp Base (Item 1 ×2, ral3009 red), Support (Item 3 ×2), M4 Screws (Item 14 ×4), Spacer (Item 2 ×1, brass) ──
  {
    const baseMesh = new PbrMeshBuilder();
    // Hollow bosses matching Sheet 3 exact radii & bores (every pin/trunnion hole stays 100% open!)
    const R_TOP_OUT = 10.0; // R10 top end cap (Sheet 3)
    const R_TOP_IN = 4.25; // clears Ø8 Spacer trunnion (r=4.0) by 0.25 mm
    const R_HI_OUT = 8.0; // upper Support boss
    const R_HI_IN = 3.2; // Ø6 THRU hole
    const R_O_OUT = 10.5; // Main Hinge boss
    const R_O_IN = 4.25; // clears Ø8 Hinge trunnion (r=4.0) by 0.25 mm
    const R_LO_OUT = 8.5; // R8 lower corner boss
    const R_LO_IN = 3.2; // Ø6 THRU hole
    const R_FL_OUT = 8.0; // R8 lower foot lug
    const R_FL_IN = 3.4; // clears Ø6.4 Acetal pin (r=3.2) by 0.2 mm

    for (const [z0, z1] of [
      [-Z_BASE_OUT, -Z_BASE_IN],
      [Z_BASE_IN, Z_BASE_OUT],
    ] as const) {
      // 5 hollow bearing/fastener rings
      baseMesh.addCylinderZ(z0, z1, R_TOP_OUT, R_TOP_IN, topX, topY, 24);
      baseMesh.addCylinderZ(z0, z1, R_HI_OUT, R_HI_IN, supHiX, supHiY, 20);
      baseMesh.addCylinderZ(z0, z1, R_O_OUT, R_O_IN, ox, oy, 24);
      baseMesh.addCylinderZ(z0, z1, R_LO_OUT, R_LO_IN, supLoX, supLoY, 20);
      baseMesh.addCylinderZ(z0, z1, R_FL_OUT, R_FL_IN, flx, fly, 20);
      // Tangent strut bars connecting exact Sheet 3 boomerang chain (no hole blocked!)
      addLinkBarZ(baseMesh, flx, fly, R_FL_OUT, 7.6, supLoX, supLoY, R_LO_OUT, 8.0, z0, z1);
      addLinkBarZ(baseMesh, supLoX, supLoY, R_LO_OUT, 8.2, ox, oy, R_O_OUT, 9.6, z0, z1);
      addLinkBarZ(baseMesh, ox, oy, R_O_OUT, 9.2, supHiX, supHiY, R_HI_OUT, 7.8, z0, z1);
      addLinkBarZ(baseMesh, supHiX, supHiY, R_HI_OUT, 7.8, topX, topY, R_TOP_OUT, 9.2, z0, z1);
    }

    parts.push({
      name: "000.001 Clamp Base (×2) — Steel, Mild (2.5 mm)",
      mat: "ral3009", // T17: crimson oxide red matching Sheet 3
      step: 1,
      explodeOffset: [-34, -18, 0],
      mesh: baseMesh,
      dynamicGroup: "arm_left",
    });

    // Item 3 — Clamp Base Support (×2) spacer blocks between Clamp Base cheek plates
    const supMesh = new PbrMeshBuilder();
    supMesh.addCylinderZ(-Z_BASE_IN + 0.25, Z_BASE_IN - 0.25, 5.2, 2.2, supLoX, supLoY, 18);
    supMesh.addCylinderZ(-Z_BASE_IN + 0.25, Z_BASE_IN - 0.25, 5.2, 2.2, supHiX, supHiY, 18);
    parts.push({
      name: "000.003 Clamp Base Support (×2) — Steel, Mild",
      mat: "darkSteel",
      step: 1,
      explodeOffset: [-24, 0, -28],
      mesh: supMesh,
      dynamicGroup: "arm_left",
    });

    // Item 14 (first 4 of 8) — ISO 7045 M4×10 pan-head screws fastening Base Support spacers
    const supScrews = new PbrMeshBuilder();
    for (const [sx, sy] of [
      [supLoX, supLoY],
      [supHiX, supHiY],
    ] as const) {
      addPanHeadScrewZ(supScrews, sx, sy, Z_BASE_OUT, 1);
      addPanHeadScrewZ(supScrews, sx, sy, -Z_BASE_OUT, -1);
    }
    parts.push({
      name: "ISO 7045 M4×10 Pan Head Screw (×4) — Base Support",
      mat: "chrome",
      step: 1,
      explodeOffset: [-20, 0, 28],
      mesh: supScrews,
      dynamicGroup: "arm_left",
      screwAxis: "z",
    });

    // Item 2 — Clamp Base Spacer (×1): Ø20 × 20 mm BRASS cylinder with M10×1.5 hollow bore (T17, T18)
    const spacerBody = new PbrMeshBuilder();
    spacerBody.addCylinderY(-Z_SPACER_HALF, Z_SPACER_HALF, 10.0, SWIVEL_BORE_R, 0, 0, 28);
    parts.push({
      name: "000.002 Clamp Base Spacer — Ø20×20 M10 Swivel Nut",
      mat: "brass", // T17: brass body matching Sheet 2
      step: 1,
      explodeOffset: [18, 28, 0],
      mesh: spacerBody,
      dynamicGroup: "swivel_top",
    });

    // Item 2 trunnions: Ø8 mm steel journals (25.2 mm total span -> ±12.6 mm, Sheet 2)
    const spacerTrunnions = new PbrMeshBuilder();
    spacerTrunnions.addCylinderZ(Z_SPACER_HALF, 12.6, 4.0, 0, 0, 0, 20);
    spacerTrunnions.addCylinderZ(-12.6, -Z_SPACER_HALF, 4.0, 0, 0, 0, 20);
    parts.push({
      name: "000.002 Clamp Base Spacer Trunnions (Ø8 mm)",
      mat: "steel", // T17: steel trunnion journals
      step: 1,
      explodeOffset: [18, 28, 18],
      mesh: spacerTrunnions,
      dynamicGroup: "swivel_top",
    });
  }

  // ── STEP 2: Clamp Elbow Right (Item 4), Clamp Elbow Left (Item 5), Clamp Hinge (Item 6, brass) ──
  {
    const R_FR_OUT = 8.0;
    const R_FR_IN = 3.4; // clears Ø6.4 Acetal pin (r=3.2)
    const R_BOT_OUT = 9.0; // Clamp Tee (9) Ø8 trunnion boss
    const R_BOT_IN = 4.25; // clears Ø8 Tee trunnion (r=4.0) by 0.25 mm
    const R_EO_OUT = 10.5; // Main Hinge boss
    const R_EO_IN = 4.25; // clears Ø8 Hinge trunnion (r=4.0) by 0.25 mm

    const buildElbowPlate = (z0: number, z1: number): PbrMeshBuilder => {
      const m = new PbrMeshBuilder();
      m.addCylinderZ(z0, z1, R_FR_OUT, R_FR_IN, frx, fry, 20);
      m.addCylinderZ(z0, z1, R_BOT_OUT, R_BOT_IN, botX, botY, 24);
      m.addCylinderZ(z0, z1, R_EO_OUT, R_EO_IN, ox, oy, 24);
      // Tangent strut bars connecting Right Foot -> Clamp Tee -> Main Hinge (all holes open!)
      addLinkBarZ(m, frx, fry, R_FR_OUT, 7.6, botX, botY, R_BOT_OUT, 8.2, z0, z1);
      addLinkBarZ(m, botX, botY, R_BOT_OUT, 8.2, ox, oy, R_EO_OUT, 9.2, z0, z1);
      return m;
    };

    parts.push({
      name: "000.004 Clamp Elbow Right — Steel, Mild (2.5 mm)",
      mat: "steel",
      step: 2,
      explodeOffset: [26, -6, 26],
      mesh: buildElbowPlate(Z_ELBOW_IN, Z_ELBOW_OUT),
      dynamicGroup: "arm_right",
    });

    parts.push({
      name: "000.005 Clamp Elbow Left — Steel, Mild (2.5 mm)",
      mat: "steel",
      step: 2,
      explodeOffset: [26, -6, -26],
      mesh: buildElbowPlate(-Z_ELBOW_OUT, -Z_ELBOW_IN),
      dynamicGroup: "arm_right",
    });

    // Item 6 — Clamp Hinge: Ø18 × 15 mm BRASS drum (Sheet 4, T17)
    const hingeDrum = new PbrMeshBuilder();
    hingeDrum.addCylinderZ(-Z_HINGE_HALF, Z_HINGE_HALF, 9.0, 0, ox, oy, 24);
    parts.push({
      name: "000.006 Clamp Hinge — Ø18×15 Drum",
      mat: "brass", // T17: brass drum matching Sheet 4
      step: 2,
      explodeOffset: [0, 12, -32],
      mesh: hingeDrum,
      dynamicGroup: "arm_right",
    });

    // Item 6 trunnions: Ø8 mm steel journals with Ø6 × 1 mm E-clip grooves (30 mm total -> ±15.0 mm)
    const hingeTrunnions = new PbrMeshBuilder();
    addTrunnionJournalZ(hingeTrunnions, Z_HINGE_HALF, Z_BASE_OUT + 0.4, 1.0, 15.0, ox, oy, 1);
    addTrunnionJournalZ(hingeTrunnions, Z_HINGE_HALF, Z_BASE_OUT + 0.4, 1.0, 15.0, ox, oy, -1);
    parts.push({
      name: "000.006 Clamp Hinge Trunnions (Ø8 mm, Ø6 Groove)",
      mat: "steel", // T17: steel trunnion journals
      step: 2,
      explodeOffset: [0, 16, 34],
      mesh: hingeTrunnions,
      dynamicGroup: "arm_right",
    });

    // Item 13 (first 2 of 4) — DIN 6799-6 Retaining Washers on Main Hinge Ø6 grooves
    const eclipMain = new PbrMeshBuilder();
    addRetainingEClipZ(eclipMain, ox, oy, Z_BASE_OUT + 0.45, Z_BASE_OUT + 1.35, 3.15, 5.8);
    addRetainingEClipZ(eclipMain, ox, oy, -(Z_BASE_OUT + 1.35), -(Z_BASE_OUT + 0.45), 3.15, 5.8);
    parts.push({
      name: "DIN 6799-6 Retaining Washer (×2) — Main Hinge",
      mat: "blackOxide",
      step: 2,
      explodeOffset: [0, 16, 42],
      mesh: eclipMain,
      dynamicGroup: "arm_left",
    });
  }

  // ── STEP 3: Clamp Tee (Item 9 ×1, brass square prism) + DIN 6799-6 Retaining Washers (Item 13 ×2) ──
  {
    // EXACT Sheet 5 (P0007-000.009): 15 × 15 × 14.6 mm square prism with R2 corner fillets & M10 bore (T17, T18)
    const teeMesh = new PbrMeshBuilder();
    addHollowSquarePrismY(teeMesh, -7.5, 7.5, 7.5, Z_TEE_HALF, 2.0, SWIVEL_BORE_R, 28);
    parts.push({
      name: "000.009 Clamp Tee — 15×15×14.6 Square Trunnion Block",
      mat: "brass", // T17: brass square prism matching Sheet 5
      step: 3,
      explodeOffset: [36, -12, 0],
      mesh: teeMesh,
      dynamicGroup: "swivel_bot",
    });

    // Split Ø8 mm steel trunnions with Ø6 × 1 mm E-clip grooves (26.0 mm total -> ±13.0 mm, Sheet 5)
    const teeTrunnions = new PbrMeshBuilder();
    addTrunnionJournalZ(teeTrunnions, Z_TEE_HALF, Z_ELBOW_OUT + 0.4, 1.0, 13.0, 0, 0, 1);
    addTrunnionJournalZ(teeTrunnions, Z_TEE_HALF, Z_ELBOW_OUT + 0.4, 1.0, 13.0, 0, 0, -1);
    parts.push({
      name: "000.009 Clamp Tee Trunnions (Ø8 mm, Ø6 Groove)",
      mat: "steel", // T17: steel trunnion journals
      step: 3,
      explodeOffset: [38, -12, 26],
      mesh: teeTrunnions,
      dynamicGroup: "swivel_bot",
    });

    const teeClips = new PbrMeshBuilder();
    addRetainingEClipZ(teeClips, 0, 0, Z_ELBOW_OUT + 0.45, Z_ELBOW_OUT + 1.35, 3.15, 5.8);
    addRetainingEClipZ(teeClips, 0, 0, -(Z_ELBOW_OUT + 1.35), -(Z_ELBOW_OUT + 0.45), 3.15, 5.8);
    parts.push({
      name: "DIN 6799-6 Retaining Washer (×2) — Clamp Tee",
      mat: "blackOxide",
      step: 3,
      explodeOffset: [38, -12, 34],
      mesh: teeClips,
      dynamicGroup: "swivel_bot",
    });
  }

  // ── STEP 4: Clamp Rod (Item 8 ×1, M10×1.5) + DIN 6799-5 Retaining Washer (Item 12 ×1) ──
  {
    const rodMesh = new PbrMeshBuilder();
    // Lower Ø5.0 mm journal protruding below Clamp Tee (9) for DIN 6799-5 E-clip
    rodMesh.addCylinderY(-12.0, -7.2, 2.5, 0, 0, 0, 18);
    // Smooth shoulder inside Clamp Tee bore (r = ROD_CREST_R clears SWIVEL_BORE_R by 0.45 mm)
    rodMesh.addCylinderY(-7.2, 8.0, ROD_CREST_R, 0, 0, 0, 22);
    // Long stainless M10×1.5 threaded screw body passing cleanly through Spacer (2)
    addThreadedRodY(rodMesh, 8.0, 88.0, ROD_CORE_R, ROD_CREST_R, ROD_PITCH_MM, 20);
    // Top cylindrical head with cross-hole boss for Clamp Lever (10)
    rodMesh.addCylinderY(88.0, 102.0, 6.2, 0, 0, 0, 22);
    rodMesh.addFrustumY(102.0, 103.5, 6.2, 4.6, 0, 0, 22);

    parts.push({
      name: "000.008 Clamp Rod (M10×1.5) — Stainless Steel",
      mat: "chrome",
      step: 4,
      explodeOffset: [24, 52, 0],
      mesh: rodMesh,
      dynamicGroup: "clamp_rod",
    });

    // Item 12 — DIN 6799-5 Retaining Washer securing Clamp Rod below Clamp Tee
    const clip5 = new PbrMeshBuilder();
    addRetainingEClipY(clip5, 0, 0, -10.8, -9.4, 2.65, 5.0);
    parts.push({
      name: "DIN 6799-5 Retaining Washer — Clamp Rod Journal",
      mat: "blackOxide",
      step: 4,
      explodeOffset: [32, -32, 0],
      mesh: clip5,
      dynamicGroup: "swivel_bot",
    });
  }

  // ── STEP 5: Clamp Lever (Item 10 ×1) — Bent Ergonomic Stainless T-Bar Handle ──
  {
    const leverMesh = new PbrMeshBuilder();
    const leverPts: Vec3[] = [
      [-34.0, 79.0, 0],
      [-33.0, 86.5, 0],
      [-29.5, 92.0, 0],
      [-23.0, 94.5, 0],
      [0.0, 96.0, 0],
      [28.0, 98.0, 0],
      [35.0, 99.0, 0],
    ];
    leverMesh.addTubePath(leverPts, 2.5, 14);
    leverMesh.addCylinderY(77.4, 79.1, 2.85, 0, -34.0, 0, 16);
    leverMesh.addCylinderX(34.8, 36.5, 2.85, 0, 99.0, 0, 16);
    parts.push({
      name: "000.010 Clamp Lever — Stainless Steel",
      mat: "chrome",
      step: 5,
      explodeOffset: [-12, 68, 0],
      mesh: leverMesh,
      dynamicGroup: "clamp_rod",
    });
  }

  // ── STEP 6: Clamp Foot (Item 7 ×2, 3 teeth / 2 slots), Acetal Pin (Item 11 ×2), M4 Screws (Item 14 ×4) ──
  {
    parts.push({
      name: "000.007 Clamp Foot Left — Steel (3-Tooth)",
      mat: "blackOxide",
      step: 6,
      explodeOffset: [-42, -16, 0],
      mesh: buildSerratedFootMesh(flx, fly, +1, Z_FOOT_L_IN, Z_FOOT_L_OUT),
      dynamicGroup: "foot_left",
    });

    parts.push({
      name: "000.007 Clamp Foot Right — Steel (3-Tooth)",
      mat: "blackOxide",
      step: 6,
      explodeOffset: [42, -16, 0],
      mesh: buildSerratedFootMesh(frx, fry, -1, Z_FOOT_R_IN, Z_FOOT_R_OUT),
      dynamicGroup: "foot_right",
    });

    // Item 11 — Clamp Foot Pin (×2, Acetal Resin, White)
    const pinLeft = new PbrMeshBuilder();
    pinLeft.addCylinderZ(-Z_FOOT_L_OUT + 0.4, Z_FOOT_L_OUT - 0.4, 3.2, 1.4, flx, fly, 20);
    parts.push({
      name: "000.011 Clamp Foot Pin Left — Acetal Resin, White",
      mat: "alu",
      step: 6,
      explodeOffset: [-34, -12, 30],
      mesh: pinLeft,
      dynamicGroup: "foot_left",
    });

    const pinRight = new PbrMeshBuilder();
    pinRight.addCylinderZ(-Z_FOOT_R_OUT + 0.4, Z_FOOT_R_OUT - 0.4, 3.2, 1.4, frx, fry, 20);
    parts.push({
      name: "000.011 Clamp Foot Pin Right — Acetal Resin, White",
      mat: "alu",
      step: 6,
      explodeOffset: [34, -12, 30],
      mesh: pinRight,
      dynamicGroup: "foot_right",
    });

    // Item 14 (remaining 4 of 8) — ISO 7045 M4×10 pan-head screws securing both Foot pins
    const footScrewsL = new PbrMeshBuilder();
    addPanHeadScrewZ(footScrewsL, flx, fly, Z_FOOT_L_OUT, 1);
    addPanHeadScrewZ(footScrewsL, flx, fly, -Z_FOOT_L_OUT, -1);
    parts.push({
      name: "ISO 7045 M4×10 Pan Head Screw (×2) — Left Foot",
      mat: "chrome",
      step: 6,
      explodeOffset: [-40, -14, 36],
      mesh: footScrewsL,
      dynamicGroup: "foot_left",
      screwAxis: "z",
    });

    const footScrewsR = new PbrMeshBuilder();
    addPanHeadScrewZ(footScrewsR, frx, fry, Z_FOOT_R_OUT, 1);
    addPanHeadScrewZ(footScrewsR, frx, fry, -Z_FOOT_R_OUT, -1);
    parts.push({
      name: "ISO 7045 M4×10 Pan Head Screw (×2) — Right Foot",
      mat: "chrome",
      step: 6,
      explodeOffset: [40, -14, 36],
      mesh: footScrewsR,
      dynamicGroup: "foot_right",
      screwAxis: "z",
    });
  }

  return parts;
}

// ════════════════════════════════════════════════════════════════════════════
// 5. SHOP ASSEMBLY STEPS & EXPORTED MACHINE SPEC
// ════════════════════════════════════════════════════════════════════════════

const STEPS: readonly MachineStepSpec[] = [
  {
    title: "Khung đế kẹp đỏ & ống ren xoay đồng thau",
    titleEn: "Clamp Base & Upper Swivel Spacer",
    detail: "Lắp cặp má Clamp Base (1, dày 2.5 mm, đỏ RAL 3009), 2 ống lót Support (3), 4 vít M4×10 (14) và khối ren xoay M10 Spacer Ø20×20 (2).",
    detailEn: "Assemble paired crimson Clamp Base plates (1, 2.5 mm), Supports (3), 4× M4×10 screws (14), and brass Ø20×20 M10 Spacer (2).",
  },
  {
    title: "Cụm tay khuỷu trong & khớp bản lề đồng thau",
    titleEn: "Clamp Elbow & Brass Hinge",
    detail: "Ghép Clamp Elbow Right/Left (4, 5, dày 2.5 mm) với tang trống Clamp Hinge Ø18×15 đồng thau (6), ngõng Ø8 rãnh Ø6 và 2 phe DIN 6799-6 (13).",
    detailEn: "Mate Clamp Elbow Right/Left (4, 5, 2.5 mm) with brass Ø18×15 Hinge (6), Ø8/Ø6 grooved trunnions, and 2× DIN 6799-6 clips (13).",
  },
  {
    title: "Khối vuông chữ T & ngõng xoay trục vít",
    titleEn: "Square Clamp Tee Trunnion",
    detail: "Lắp khối vuông Clamp Tee 15×15×14.6 đồng thau (9) vào giữa 2 má Clamp Elbow, giữ bằng 2 phe cài DIN 6799-6 (13).",
    detailEn: "Mount the brass 15×15×14.6 Clamp Tee (9) between Clamp Elbow plates, retained by 2× DIN 6799-6 clips (13).",
  },
  {
    title: "Trục vít kẹp ren M10×1.5 & phe DIN 6799-5",
    titleEn: "M10×1.5 Clamp Rod & Retaining Clip",
    detail: "Luồn trục vít thép không gỉ M10×1.5 Clamp Rod (8) xuyên qua Spacer (2) xuống Tee (9) và khóa vai dưới bằng phe DIN 6799-5 (12).",
    detailEn: "Thread stainless M10×1.5 Clamp Rod (8) through Spacer (2) into Tee (9) and retain the lower journal with DIN 6799-5 clip (12).",
  },
  {
    title: "Tay quay chữ T bằng thép không gỉ",
    titleEn: "Clamp Lever (T-Bar Handle)",
    detail: "Xỏ cần tay quay uốn cong Clamp Lever (10) qua lỗ đầu trục vít để tạo đòn bẩy siết/mở kẹp nhẹ nhàng.",
    detailEn: "Slide the bent stainless Clamp Lever (10) through the top cross-hole for smooth tightening and quick release.",
  },
  {
    title: "Má kẹp 3 răng & chốt nhựa Acetal trắng",
    titleEn: "3-Tooth Clamp Feet & Acetal Pins",
    detail: "Gắn 2 má kẹp thép 3 răng/2 rãnh Clamp Foot (7) lên chốt nhựa Acetal trắng (11) và khóa bằng 4 vít ISO 7045 M4×10 (14).",
    detailEn: "Fit both 3-tooth serrated Clamp Feet (7) onto white Acetal Resin pins (11) and lock with 4× M4×10 screws (14).",
  },
];

export const GOM08_TOGGLE_CLAMP_SPEC: ProceduralMachineSpec = {
  id: "gom08",
  name: "Đồ gá kẹp cơ khí bằng tay (0–75 mm)",
  nameEn: "Manual Clamp 0–75 mm (P0007-000.000)",
  centerMm: [4.0, 70.0, 0.0],
  baseYmm: 0.0,
  benchWidthMm: 220,
  benchDepthMm: 140,
  steps: STEPS,
  presets: {
    iso: { yaw: 0.42, pitch: 0.34, dist: 2.95 },
    front: { yaw: 0.0, pitch: 0.08, dist: 2.85 },
    top: { yaw: 0.0, pitch: 1.38, dist: 2.95 },
    side: { yaw: Math.PI * 0.5, pitch: 0.14, dist: 2.95 },
  },
  defaultRpm: 18,
  maxRpm: 45,
  hasReverse: false,
  cutPlaneAxis: "z",
  cutPlaneDefault: 0,
  buildParts,
  updateKinematics,
};
