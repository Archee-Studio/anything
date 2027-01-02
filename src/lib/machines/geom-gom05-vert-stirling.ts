// GOM 05: Vertical Stirling Engine with Glass Dome (P0005 / Drawing 0001)
// Reconstructed from InventorWizard sheet vertical-stirling-P0005-sheet-1.png
// (Galba, J., 19/12/2009 — Sheet A2, Scale 1:1, 39-item BOM)
//
// Mechanical architecture (100% 2D-faithful Gamma Stirling, 39-item BOM):
//   • Circular oiled-oak Standard (1) on 4 rubber Foot Cushions (32)
//   • Angled oak Standard Shaft (2) supporting cantilevered stainless Base (3)
//   • Single cantilevered brass Base Support (10) on -Z side per sheet-2.png
//   • Double concentric borosilicate Glass Heater Domes (22 inner, 23 outer)
//   • Vertical 8-fin brass Cylinder (4) cold jacket, 6-bolt Cover (5) & Head (6)
//   • Horizontal brass Transfer Cylinder (9) coupled via Flowshaft (8) & 11 mm Tube (31)
//   • Vertical 5-hole perforated Support Link (11) on compact Holder (7) at Head level
//   • 6-hole solid recessed disc Flywheel (13) & open E-clip DIN 6799 (38) on stud (26)
//   • Exact 90°-phased Gamma kinematics:
//       Power/Transfer piston (29): theta       (horizontal +X)
//       Displacer piston      (21): theta + π/2 (vertical Y, 90° leading)
//   • Strictly separated Z-planes & zero collisions 0..360° (0 non-BOM fabrications)

import {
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
// 1. EXACT COORDINATE SYSTEM & ZERO-COLLISION CONSTANTS (mm)
// ════════════════════════════════════════════════════════════════════════════
//   +Y = UP (workbench top surface = baseYmm = 0)
//   +X = RIGHT (from displacer cylinder toward angled oak shaft & transfer cyl)
//   +Z = FRONT (flywheel mounted on -Z side, crank linkages layered along Z)

const CX_D = -12.0; // Vertical displacer cylinder & crankshaft centerline X
const CY_CRANK = 185.0; // Overhead crankshaft centerline Y (clears head bolts, compact per sheet-1 Sec A-A)

// Vertical Y-stack (bottom of rubber feet = 0 mm)
const FOOT_H = 4.0;
const BASE_OAK_R = 58.0;
const BASE_OAK_Y0 = FOOT_H; // 4.0
const BASE_OAK_Y1 = 16.0; // 16.0

// Concentric double glass heater domes (hemispherical bottom centered at DOME_CY)
const DOME_CY = 66.0;
const DOME_TOP_Y = 104.0;
const OUTER_DOME_RO = 17.0; // bottom Y = 66 - 17 = 49.0
const OUTER_DOME_RI = 15.2;
const INNER_DOME_RO = 12.6; // bottom Y = 66 - 12.6 = 53.4 (2.6 mm radial air gap)
const INNER_DOME_RI = 11.2; // inner floor Y = 54.8

// Vertical finned brass displacer cylinder (cooling jacket — 8 fins per sheet-1)
const CYL_Y0 = 109.2;
const CYL_Y1 = 138.0;
const CYL_CORE_RO = 19.5;
const CYL_CORE_RI = 14.0;
const CYL_FIN_RO = 28.0;
const HEAD_Y0 = 138.0;
const HEAD_Y1 = 142.0;
const GLAND_Y1 = 144.8;

// Cantilevered stainless steel Base plate (3)
const PLATE_X0 = -42.0;
const PLATE_X1 = 48.0;
const PLATE_Y0 = 104.0;
const PLATE_Y1 = 109.0;
const PLATE_Z0 = -24.0;
const PLATE_Z1 = 24.0;

// Horizontal brass Transfer Cylinder (9, power cylinder) along +X at y = CY_CRANK
const TCYL_X0 = 33.5;
const TCYL_X1 = 68.5;
const TCYL_RO = 14.0;
const TCYL_RI = 9.5;

// Strictly separated Z-planes (single cantilevered rear Base Support per sheet-2.png!)
const Z_FLYWHEEL_0 = -30.0;
const Z_FLYWHEEL_1 = -22.0; // 2.0 mm gap to single rear Base Support (10)
const Z_CHEEK_R0 = -20.0;
const Z_CHEEK_R1 = -12.0; // 8.0 mm thick per sheet-2.png (2.5 mm gap to crank web)
const Z_WEB_D0 = -9.5;
const Z_WEB_D1 = -5.5; // 2.5 mm gap to Crankrod 1
const Z_ROD_D = -1.5; // Crankrod 1 center (halfT = 1.5 -> -3.0 .. 0.0)
const Z_ROD_P = 8.0; // Eccentric (6.45..9.55), Crankrod 2 (6.6..9.4), clear of front link (+4.0)!
const Z_LINK_SUP = -1.5; // Vertical Support Link (11) lever Z plane (aligned w/ displacer stud)
const X_SUP_PIVOT = -43.0; // Support Link Stud (26) X at outer edge of Cylinder Head
const Y_SUP_PIVOT = 142.0; // Support Link Stud (26) Y at Cylinder Head level (compact Holder 7!)
const SUP_ARM_LEN = 32.0; // Vertical perforated Support Link (11) pin-to-pin length (5 holes)
const CONN_LINK_LEN = 26.0; // Rigid Connecting Link (24) constant pin-to-pin length (|32-26|=6 < 32.6, 32+26=58 > 40.4)

// Exact kinematic linkage dimensions (mm)
const CRANK_R_DISPLACER = 8.0; // stroke = 16.0 mm (phase = theta + π/2)
const ROD_LEN_DISPLACER = 25.0; // Crankrod 1 (14) pin-to-pin length (yd midpoint = 160.0)
const PISTON_ROD_DROP = 62.0; // wrist pin yd -> displacer piston skirt top
const DISPLACER_SKIRT_H = 22.0; // BDC skirt bottom = 152 - 62 - 22 = 68.0 mm (hemi = 64.5)
const DISPLACER_R = 9.0; // 2.2 mm radial gap in inner glass cylinder (rIn=11.2)

const CRANK_R_POWER = 8.0; // stroke = 16.0 mm (phase = theta)
const ROD_LEN_POWER = 30.0; // Crankrod 2 (15) pin-to-pin length
const TP_ROD_OFFSET = 24.5; // wrist pin xp -> transfer piston back face
const TP_LEN = 14.0; // Transfer Piston (29) length (TDC front = 26+24.5+14 = 64.5 vs head 68.5)
const TP_R = 9.1; // 0.4 mm running clearance inside TCYL_RI = 9.5

// Dynamic group rest references (used by kinematics)
const DISPLACER_REF_Y = 160.0; // midpoint of yd [152 .. 168]
const TRANSFER_REF_X = 18.0; // midpoint of xp [10 .. 26]

// ════════════════════════════════════════════════════════════════════════════
// 2. GEOMETRY HELPERS (watertight outward-wound domes, flames, rods)
// ════════════════════════════════════════════════════════════════════════════

/**
 * Adds a double-walled closed-bottom borosilicate glass test-tube dome
 * centered at (cx, cz), hemispherical base center at cyBase, extending up to yTop.
 */
function addGlassDomeY(
  m: PbrMeshBuilder,
  cx: number,
  cz: number,
  cyBase: number,
  rOut: number,
  rIn: number,
  yTop: number,
  radialSegs = 36,
  hemiStacks = 10,
): void {
  // Cylindrical upper walls (outer + inner + top rim ring; NO internal bottom cap at cyBase!)
  for (let j = 0; j < radialSegs; j++) {
    const a0 = (j / radialSegs) * Math.PI * 2;
    const a1 = ((j + 1) / radialSegs) * Math.PI * 2;
    const c0 = Math.cos(a0);
    const s0 = Math.sin(a0);
    const c1 = Math.cos(a1);
    const s1 = Math.sin(a1);

    const n0: Vec3 = [c0, 0, s0];
    const n1: Vec3 = [c1, 0, s1];
    const ni0: Vec3 = [-c0, 0, -s0];
    const ni1: Vec3 = [-c1, 0, -s1];

    // Outer cylinder wall
    m.addQuad(
      [cx + c0 * rOut, cyBase, cz + s0 * rOut],
      [cx + c0 * rOut, yTop, cz + s0 * rOut],
      [cx + c1 * rOut, yTop, cz + s1 * rOut],
      [cx + c1 * rOut, cyBase, cz + s1 * rOut],
      n0, n0, n1, n1,
    );
    // Inner cylinder wall (inward normal)
    m.addQuad(
      [cx + c0 * rIn, cyBase, cz + s0 * rIn],
      [cx + c1 * rIn, cyBase, cz + s1 * rIn],
      [cx + c1 * rIn, yTop, cz + s1 * rIn],
      [cx + c0 * rIn, yTop, cz + s0 * rIn],
      ni0, ni1, ni1, ni0,
    );
    // Top rim annulus
    const nUp: Vec3 = [0, 1, 0];
    m.addQuad(
      [cx + c0 * rIn, yTop, cz + s0 * rIn],
      [cx + c1 * rIn, yTop, cz + s1 * rIn],
      [cx + c1 * rOut, yTop, cz + s1 * rOut],
      [cx + c0 * rOut, yTop, cz + s0 * rOut],
      nUp, nUp, nUp, nUp,
    );
  }

  // Outer hemisphere (bottom pole to equator)
  for (let i = 0; i < hemiStacks; i++) {
    const p0 = -Math.PI * 0.5 + (i / hemiStacks) * (Math.PI * 0.5);
    const p1 = -Math.PI * 0.5 + ((i + 1) / hemiStacks) * (Math.PI * 0.5);
    const cp0 = Math.cos(p0);
    const sp0 = Math.sin(p0);
    const cp1 = Math.cos(p1);
    const sp1 = Math.sin(p1);

    for (let j = 0; j < radialSegs; j++) {
      const a0 = (j / radialSegs) * Math.PI * 2;
      const a1 = ((j + 1) / radialSegs) * Math.PI * 2;
      const c0 = Math.cos(a0);
      const s0 = Math.sin(a0);
      const c1 = Math.cos(a1);
      const s1 = Math.sin(a1);

      const n00: Vec3 = [cp0 * c0, sp0, cp0 * s0];
      const n01: Vec3 = [cp0 * c1, sp0, cp0 * s1];
      const n11: Vec3 = [cp1 * c1, sp1, cp1 * s1];
      const n10: Vec3 = [cp1 * c0, sp1, cp1 * s0];

      const v00: Vec3 = [cx + n00[0] * rOut, cyBase + n00[1] * rOut, cz + n00[2] * rOut];
      const v01: Vec3 = [cx + n01[0] * rOut, cyBase + n01[1] * rOut, cz + n01[2] * rOut];
      const v11: Vec3 = [cx + n11[0] * rOut, cyBase + n11[1] * rOut, cz + n11[2] * rOut];
      const v10: Vec3 = [cx + n10[0] * rOut, cyBase + n10[1] * rOut, cz + n10[2] * rOut];

      m.addQuad(v00, v10, v11, v01, n00, n10, n11, n01);
    }
  }

  // Inner hemisphere (inward-facing cavity wall for realistic glass refraction thickness)
  for (let i = 0; i < hemiStacks; i++) {
    const p0 = -Math.PI * 0.5 + (i / hemiStacks) * (Math.PI * 0.5);
    const p1 = -Math.PI * 0.5 + ((i + 1) / hemiStacks) * (Math.PI * 0.5);
    const cp0 = Math.cos(p0);
    const sp0 = Math.sin(p0);
    const cp1 = Math.cos(p1);
    const sp1 = Math.sin(p1);

    for (let j = 0; j < radialSegs; j++) {
      const a0 = (j / radialSegs) * Math.PI * 2;
      const a1 = ((j + 1) / radialSegs) * Math.PI * 2;
      const c0 = Math.cos(a0);
      const s0 = Math.sin(a0);
      const c1 = Math.cos(a1);
      const s1 = Math.sin(a1);

      const n00: Vec3 = [-cp0 * c0, -sp0, -cp0 * s0];
      const n01: Vec3 = [-cp0 * c1, -sp0, -cp0 * s1];
      const n11: Vec3 = [-cp1 * c1, -sp1, -cp1 * s1];
      const n10: Vec3 = [-cp1 * c0, -sp1, -cp1 * s0];

      const v00: Vec3 = [cx + cp0 * c0 * rIn, cyBase + sp0 * rIn, cz + cp0 * s0 * rIn];
      const v01: Vec3 = [cx + cp0 * c1 * rIn, cyBase + sp0 * rIn, cz + cp0 * s1 * rIn];
      const v11: Vec3 = [cx + cp1 * c1 * rIn, cyBase + sp1 * rIn, cz + cp1 * s1 * rIn];
      const v10: Vec3 = [cx + cp1 * c0 * rIn, cyBase + sp1 * rIn, cz + cp1 * s0 * rIn];

      m.addQuad(v00, v01, v11, v10, n00, n01, n11, n10);
    }
  }
}

/** Smooth closed hemispherical bottom cap for the alloy-steel displacer piston. */
function addHemisphereCapBottomY(
  m: PbrMeshBuilder,
  cx: number,
  cz: number,
  cyCenter: number,
  radius: number,
  height: number,
  radialSegs = 28,
  stacks = 6,
): void {
  const sy = height / Math.max(radius, 1e-4);
  for (let i = 0; i < stacks; i++) {
    const p0 = -Math.PI * 0.5 + (i / stacks) * (Math.PI * 0.5);
    const p1 = -Math.PI * 0.5 + ((i + 1) / stacks) * (Math.PI * 0.5);
    const cp0 = Math.cos(p0);
    const sp0 = Math.sin(p0);
    const cp1 = Math.cos(p1);
    const sp1 = Math.sin(p1);

    for (let j = 0; j < radialSegs; j++) {
      const a0 = (j / radialSegs) * Math.PI * 2;
      const a1 = ((j + 1) / radialSegs) * Math.PI * 2;
      const c0 = Math.cos(a0);
      const s0 = Math.sin(a0);
      const c1 = Math.cos(a1);
      const s1 = Math.sin(a1);

      const n00: Vec3 = [cp0 * c0, sp0 / sy, cp0 * s0];
      const n01: Vec3 = [cp0 * c1, sp0 / sy, cp0 * s1];
      const n11: Vec3 = [cp1 * c1, sp1 / sy, cp1 * s1];
      const n10: Vec3 = [cp1 * c0, sp1 / sy, cp1 * s0];

      const v00: Vec3 = [cx + cp0 * c0 * radius, cyCenter + sp0 * height, cz + cp0 * s0 * radius];
      const v01: Vec3 = [cx + cp0 * c1 * radius, cyCenter + sp0 * height, cz + cp0 * s1 * radius];
      const v11: Vec3 = [cx + cp1 * c1 * radius, cyCenter + sp1 * height, cz + cp1 * s1 * radius];
      const v10: Vec3 = [cx + cp1 * c0 * radius, cyCenter + sp1 * height, cz + cp1 * s0 * radius];

      m.addQuad(v00, v10, v11, v01, n00, n10, n11, n01);
    }
  }
}

/**
 * Solid recessed disc flywheel with 6 circular lightening holes (matching sheet-1.png).
 * Built as 6 watertight 60° polar sectors connecting each circular hole directly to
 * the hub ring and rim ring, plus raised front/back rim flanges & central hub.
 */
function addSixHoleDiscFlywheelZ(
  m: PbrMeshBuilder,
  z0: number,
  z1: number,
  rOut: number,
  rWebOut: number,
  rHub: number,
  holePCD: number,
  holeR: number,
  zWeb0: number,
  zWeb1: number,
  cx: number,
  cy: number,
): void {
  // Raised outer rim & inner hub
  m.addCylinderZ(z0, z1, rOut, rWebOut, cx, cy, 48);
  m.addCylinderZ(z0, z1, rHub, 0.0, cx, cy, 24);
  // Subtle machined rim bevel ring
  m.addCylinderZ(z0 + 0.8, z1 - 0.8, rOut + 0.4, rOut - 0.2, cx, cy, 48);

  // Recessed solid web with 6 circular through-holes (6 × 60° sectors)
  const nHoles = 6;
  const segsPerHole = 16;
  const nFront: Vec3 = [0, 0, 1];
  const nBack: Vec3 = [0, 0, -1];
  const span = (Math.PI * 2) / nHoles;

  for (let h = 0; h < nHoles; h++) {
    const aCenter = h * span;
    const hcx = cx + Math.cos(aCenter) * holePCD;
    const hcy = cy + Math.sin(aCenter) * holePCD;

    // Collect loop of hole rim vertices and corresponding outer sector-boundary vertices
    const holePts: [number, number][] = [];
    const outerPts: [number, number][] = [];

    for (let s = 0; s < segsPerHole; s++) {
      const aLocal = (s / segsPerHole) * Math.PI * 2;
      const hx = hcx + Math.cos(aLocal) * holeR;
      const hy = hcy + Math.sin(aLocal) * holeR;
      holePts.push([hx, hy]);

      // Ray-cast from hole center outward to sector boundary: r in [rHub, rWebOut], angle in aCenter ± span/2
      const dx = Math.cos(aLocal);
      const dy = Math.sin(aLocal);
      // March along ray to hit either rWebOut, rHub, or the two radial sector edges
      let tBest = rOut;
      const ox = hcx - cx;
      const oy = hcy - cy;
      // Circle rWebOut: |o + t d|^2 = rWebOut^2
      const b = ox * dx + oy * dy;
      const cOut = ox * ox + oy * oy - rWebOut * rWebOut;
      const discOut = b * b - cOut;
      if (discOut >= 0) {
        const t = -b + Math.sqrt(discOut);
        if (t > 0.1 && t < tBest) tBest = t;
      }
      // Circle rHub (only if ray points toward origin)
      const cIn = ox * ox + oy * oy - rHub * rHub;
      const discIn = b * b - cIn;
      if (discIn >= 0) {
        const t = -b - Math.sqrt(discIn);
        if (t > 0.1 && t < tBest) tBest = t;
      }
      // Two radial sector divider rays at aCenter ± span/2
      for (const side of [-1, 1]) {
        const aEdge = aCenter + side * span * 0.5;
        const ex = Math.cos(aEdge);
        const ey = Math.sin(aEdge);
        // Solve o + t d = u e  =>  t (d × e) = e × o
        const denom = dx * ey - dy * ex;
        if (Math.abs(denom) > 1e-6) {
          const t = (ex * oy - ey * ox) / denom;
          const u = (ex * (oy + t * dy) + ey * (ox + t * dx));
          if (t > 0.1 && u >= rHub - 0.1 && u <= rWebOut + 0.1 && t < tBest) {
            tBest = t;
          }
        }
      }
      outerPts.push([hcx + dx * tBest, hcy + dy * tBest]);
    }

    for (let s = 0; s < segsPerHole; s++) {
      const sNext = (s + 1) % segsPerHole;
      const [hx0, hy0] = holePts[s]!;
      const [hx1, hy1] = holePts[sNext]!;
      const [ox0, oy0] = outerPts[s]!;
      const [ox1, oy1] = outerPts[sNext]!;

      // Front web face (+Z)
      m.addQuad(
        [hx0, hy0, zWeb1],
        [ox0, oy0, zWeb1],
        [ox1, oy1, zWeb1],
        [hx1, hy1, zWeb1],
        nFront, nFront, nFront, nFront,
      );
      // Back web face (-Z)
      m.addQuad(
        [hx0, hy0, zWeb0],
        [hx1, hy1, zWeb0],
        [ox1, oy1, zWeb0],
        [ox0, oy0, zWeb0],
        nBack, nBack, nBack, nBack,
      );
      // Inner hole cylinder wall (inward normal toward hole center)
      const in0x = hcx - hx0;
      const in0y = hcy - hy0;
      const l0 = Math.hypot(in0x, in0y) || 1;
      const in1x = hcx - hx1;
      const in1y = hcy - hy1;
      const l1 = Math.hypot(in1x, in1y) || 1;
      const ni0: Vec3 = [in0x / l0, in0y / l0, 0];
      const ni1: Vec3 = [in1x / l1, in1y / l1, 0];
      m.addQuad(
        [hx0, hy0, zWeb0],
        [hx0, hy0, zWeb1],
        [hx1, hy1, zWeb1],
        [hx1, hy1, zWeb0],
        ni0, ni0, ni1, ni1,
      );
    }
  }
}

/**
 * Vertical Support Link (11) along local +X from (x0, y0) to (x0 + len, y0) with
 * true hollow end bosses and `nHoles` circular lightening holes (sheet-1 Sec A-A).
 */
function addPerforatedLinkX(
  m: PbrMeshBuilder,
  x0: number,
  y0: number,
  len: number,
  halfW: number,
  halfT: number,
  bossR: number,
  boreR: number,
  zCenter: number,
  nHoles = 5,
  holeR = 1.45,
): void {
  const z0 = zCenter - halfT;
  const z1 = zCenter + halfT;
  // Two hollow pivot end bosses
  m.addCylinderZ(z0, z1, bossR, boreR, x0, y0, 20);
  m.addCylinderZ(z0, z1, bossR, boreR, x0 + len, y0, 20);

  // Side rails framing the perforated web
  const railH = 0.85;
  m.addBox(x0 + bossR - 0.2, y0 + halfW - railH, z0, x0 + len - bossR + 0.2, y0 + halfW, z1);
  m.addBox(x0 + bossR - 0.2, y0 - halfW, z0, x0 + len - bossR + 0.2, y0 - halfW + railH, z1);

  // Circular lightening hole rings + vertical webs between them
  const span = len - 2 * bossR;
  const step = span / nHoles;
  const webHalfW = halfW - railH;
  const segs = 14;
  const nF: Vec3 = [0, 0, 1];
  const nB: Vec3 = [0, 0, -1];

  for (let i = 0; i < nHoles; i++) {
    const cx = x0 + bossR + (i + 0.5) * step;
    const xL = cx - step * 0.5;
    const xR = cx + step * 0.5;
    for (let s = 0; s < segs; s++) {
      const a0 = (s / segs) * Math.PI * 2;
      const a1 = ((s + 1) / segs) * Math.PI * 2;
      const c0 = Math.cos(a0);
      const s0 = Math.sin(a0);
      const c1 = Math.cos(a1);
      const s1 = Math.sin(a1);
      const hx0 = cx + c0 * holeR;
      const hy0 = y0 + s0 * holeR;
      const hx1 = cx + c1 * holeR;
      const hy1 = y0 + s1 * holeR;

      // Project onto rectangular cell [xL..xR] × [y0-webHalfW..y0+webHalfW]
      const project = (c: number, sn: number): [number, number] => {
        const tx = Math.abs(c) > 1e-5 ? (step * 0.5) / Math.abs(c) : 1e6;
        const ty = Math.abs(sn) > 1e-5 ? webHalfW / Math.abs(sn) : 1e6;
        const t = Math.min(tx, ty);
        return [cx + c * t, y0 + sn * t];
      };
      const [ox0, oy0] = project(c0, s0);
      const [ox1, oy1] = project(c1, s1);

      m.addQuad([hx0, hy0, z1], [ox0, oy0, z1], [ox1, oy1, z1], [hx1, hy1, z1], nF, nF, nF, nF);
      m.addQuad([hx0, hy0, z0], [hx1, hy1, z0], [ox1, oy1, z0], [ox0, oy0, z0], nB, nB, nB, nB);
      const ni0: Vec3 = [-c0, -s0, 0];
      const ni1: Vec3 = [-c1, -s1, 0];
      m.addQuad([hx0, hy0, z0], [hx0, hy0, z1], [hx1, hy1, z1], [hx1, hy1, z0], ni0, ni0, ni1, ni1);
    }
    // Thin vertical rib filler at outer cell seam between adjacent holes
    if (i === 0) {
      m.addBox(xL - 0.15, y0 - webHalfW, z0, xL + 0.05, y0 + webHalfW, z1);
    }
    if (i === nHoles - 1) {
      m.addBox(xR - 0.05, y0 - webHalfW, z0, xR + 0.15, y0 + webHalfW, z1);
    }
  }
}

/** Open C-shaped E-clip retaining washer (DIN 6799 - 2,3) in the XY plane centered at (cx, cy). */
function addEClipZ(
  m: PbrMeshBuilder,
  z0: number,
  z1: number,
  rOut: number,
  rIn: number,
  cx: number,
  cy: number,
  gapAngleRad = 1.2,
  segs = 18,
): void {
  const start = gapAngleRad * 0.5;
  const sweep = Math.PI * 2 - gapAngleRad;
  const nF: Vec3 = [0, 0, 1];
  const nB: Vec3 = [0, 0, -1];
  for (let i = 0; i < segs; i++) {
    const a0 = start + (i / segs) * sweep;
    const a1 = start + ((i + 1) / segs) * sweep;
    const c0 = Math.cos(a0);
    const s0 = Math.sin(a0);
    const c1 = Math.cos(a1);
    const s1 = Math.sin(a1);
    const no0: Vec3 = [c0, s0, 0];
    const no1: Vec3 = [c1, s1, 0];
    const ni0: Vec3 = [-c0, -s0, 0];
    const ni1: Vec3 = [-c1, -s1, 0];
    // Front (+Z) & Back (-Z)
    m.addQuad(
      [cx + c0 * rIn, cy + s0 * rIn, z1],
      [cx + c0 * rOut, cy + s0 * rOut, z1],
      [cx + c1 * rOut, cy + s1 * rOut, z1],
      [cx + c1 * rIn, cy + s1 * rIn, z1],
      nF, nF, nF, nF,
    );
    m.addQuad(
      [cx + c0 * rIn, cy + s0 * rIn, z0],
      [cx + c1 * rIn, cy + s1 * rIn, z0],
      [cx + c1 * rOut, cy + s1 * rOut, z0],
      [cx + c0 * rOut, cy + s0 * rOut, z0],
      nB, nB, nB, nB,
    );
    // Outer & inner rim
    m.addQuad(
      [cx + c0 * rOut, cy + s0 * rOut, z0],
      [cx + c1 * rOut, cy + s1 * rOut, z0],
      [cx + c1 * rOut, cy + s1 * rOut, z1],
      [cx + c0 * rOut, cy + s0 * rOut, z1],
      no0, no1, no1, no0,
    );
    m.addQuad(
      [cx + c0 * rIn, cy + s0 * rIn, z0],
      [cx + c0 * rIn, cy + s0 * rIn, z1],
      [cx + c1 * rIn, cy + s1 * rIn, z1],
      [cx + c1 * rIn, cy + s1 * rIn, z0],
      ni0, ni0, ni1, ni1,
    );
  }
}

/** Connecting rod / lever along +Y from (0,0) to (0,len) with true hollow bearing bores. */
function addEyeBarY(
  m: PbrMeshBuilder,
  len: number,
  halfW: number,
  halfT: number,
  bossR0: number,
  boreR0: number,
  bossR1: number,
  boreR1: number,
  bossHalfT: number,
  zCenter = 0,
): void {
  m.addCylinderZ(zCenter - bossHalfT, zCenter + bossHalfT, bossR0, boreR0, 0, 0, 24);
  m.addCylinderZ(zCenter - bossHalfT, zCenter + bossHalfT, bossR1, boreR1, 0, len, 24);
  const y0 = bossR0 - 0.15;
  const y1 = len - bossR1 + 0.15;
  if (y1 > y0) {
    m.addBox(-halfW, y0, zCenter - halfT, halfW, y1, zCenter + halfT);
  }
}

/** Eccentric strap connecting rod along +Y with hollow big-end strap ring around (0,0). */
function addEccentricStrapRodY(
  m: PbrMeshBuilder,
  strapRo: number,
  strapRi: number,
  len: number,
  halfW: number,
  halfT: number,
  smallRo: number,
  smallRi: number,
  bossHalfT: number,
): void {
  m.addCylinderZ(-bossHalfT, bossHalfT, strapRo, strapRi, 0, 0, 36);
  m.addCylinderZ(-bossHalfT, bossHalfT, smallRo, smallRi, 0, len, 24);
  const y0 = strapRo - 0.25;
  const y1 = len - smallRo + 0.25;
  if (y1 > y0) {
    m.addBox(-halfW, y0, -halfT, halfW, y1, halfT);
  }
}

/** Rigid XY pin-to-pin transform (no scaling so bearing bosses stay 100% circular). */
function mat4RigidLinkXY(x0: number, y0: number, x1: number, y1: number, z: number): Float32Array {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const angle = -Math.atan2(dx, dy);
  return mat4Mul(mat4Translate(x0, y0, z), mat4RotateZ(angle));
}

// ════════════════════════════════════════════════════════════════════════════
// 3. 7 LOGICAL SHOP ASSEMBLY STEPS (Bilingual VI / EN)
// ════════════════════════════════════════════════════════════════════════════

const GOM05_STEPS: readonly MachineStepSpec[] = [
  {
    title: "Đặt đế gỗ sồi (1), chân cao su (32) & khung đỡ (2, 3, 10)",
    titleEn: "Base plate, rubber feet & oak pillar (1, 2, 3, 10, 32)",
    detail:
      "Lắp 4 chân đệm cao su (32) dưới đế gỗ sồi tròn (1), dựng trụ chéo gỗ sồi (2) bằng vít chìm DIN 963 M5×12/M5×20 (36, 37) và bắt tấm đế inox (3) cùng giá đỡ trục khuỷu đồng vàng đơn (10) bên phía bánh đà (-Z).",
    detailEn:
      "Fit 4 rubber foot cushions (32) beneath the circular oak Standard (1), bolt the angled oak shaft (2) with DIN 963 M5 screws (36, 37), then mount stainless Base (3) and single cantilevered brass Base Support (10).",
  },
  {
    title: "Lắp chụp thủy tinh kép chịu nhiệt (22, 23)",
    titleEn: "Seat concentric borosilicate heater domes (22, 23)",
    detail:
      "Lồng chụp thủy tinh trong (22) và ngoài (23) đồng tâm với khe hở khí 2.6 mm xuyên qua lỗ trung tâm của tấm đế inox (3).",
    detailEn:
      "Assemble concentric Inner (22) and Outer (23) borosilicate heater domes with a 2.6 mm radial gap through the stainless Base opening.",
  },
  {
    title: "Lắp nắp kẹp 6 bu-lông (5), xi-lanh 8 cánh (4) & nắp đầu (6)",
    titleEn: "Mount 6-bolt cover, 8-fin cylinder & head (4, 5, 6)",
    detail:
      "Kẹp vòng nắp xi-lanh 6 bu-lông (5), dựng xi-lanh đồng vàng 8 cánh tản nhiệt (4) và đậy nắp đầu xi-lanh inox (6) theo đúng bản vẽ sheet-1 & sheet-3.",
    detailEn:
      "Clamp the 6-bolt Cylinder Cover (5), seat the 8-fin brass Cylinder (4), and bolt Cylinder Head (6) per sheet-1 and sheet-3.",
  },
  {
    title: "Lắp xi-lanh công suất ngang (9) & ống dẫn khí (8, 30, 31)",
    titleEn: "Install horizontal power cylinder & transfer duct (8, 9, 30, 31)",
    detail:
      "Gá xi-lanh truyền khí đồng thau nằm ngang (9) đồng trục trục khuỷu (Y = 180 mm), nối ống dẫn khí Flowshaft (8) ngắn gọn cùng ống cao su dài 11 mm (31) và 2 bu-lông (30).",
    detailEn:
      "Mount the horizontal brass Transfer Cylinder (9) coaxial with the crankshaft (Y = 180 mm) and connect the compact Flowshaft air duct (8), 11 mm rubber Tube (31), and bolts (30).",
  },
  {
    title: "Lắp pít-tông trao đổi nhiệt (21) & pít-tông công suất (29)",
    titleEn: "Insert displacer & power pistons (18, 19, 21, 27–29)",
    detail:
      "Đưa pít-tông thép hợp kim đầu tròn (21) và cần pít-tông inox (18) xuyên bạc dẫn hướng lên chốt (19); lắp pít-tông ngang inox (29), cần thép (28) và đầu chữ thập đồng (27).",
    detailEn:
      "Slide the hemispherical-nosed alloy-steel Displacer Piston (21) and rod (18) through the head gland to stud (19); install stainless Transfer Piston (29), rod (28), and brass Crosshead (27).",
  },
  {
    title: "Lắp trục khuỷu 90°, cam lệch tâm (12) & đòn đỡ đứng 5 lỗ (11)",
    titleEn: "Fit 90° crankshaft, eccentric & 5-hole vertical support link (7, 11–12, 14–17, 20, 24–26)",
    detail:
      "Lắp trục khuỷu trên gối đỡ đơn (10), cam lệch tâm (12), tay biên đồng đỏ số 1 (14, θ+90°) và số 2 (15, θ), cùng đòn đỡ đứng 5 lỗ giảm khối lượng (11) gắn trên giá đỡ gọn (7).",
    detailEn:
      "Assemble the cantilevered crankshaft, Eccentric Sheave (12), copper Crankrod 1 (14, θ+90°) and Crankrod 2 (15, θ), plus the vertical 5-hole Support Link (11) on compact Holder (7).",
  },
  {
    title: "Lắp bánh đà đĩa đặc 6 lỗ (13), vòng phe hở (38) & vít DIN (33–35, 39)",
    titleEn: "Mount 6-hole solid disc flywheel, E-clip & DIN fasteners (13, 33–35, 38–39)",
    detail:
      "Gắn bánh đà thép không gỉ Ø74 mm dạng đĩa đặc khoét 6 lỗ (13) lên đầu trục -Z khóa bằng vít chìm DIN 7991 M3×12 (39); lắp phe cài hở DIN 6799 - 2,3 (38) lên chốt đòn đỡ (26) và siết đủ vít DIN 84 / DIN 912.",
    detailEn:
      "Fit the Ø74 mm stainless-steel 6-hole solid recessed disc Flywheel (13) secured by DIN 7991 M3×12 (39); seat the open E-clip DIN 6799 - 2,3 (38) on link stud (26) and torque DIN 84/912 fasteners.",
  },
];

// ════════════════════════════════════════════════════════════════════════════
// 4. PART BUILDER (All 39 BOM items represented cleanly)
// ════════════════════════════════════════════════════════════════════════════

function buildGom05Parts(): MachinePartDef[] {
  const parts: MachinePartDef[] = [];

  // ── STEP 1: Base & Pillars (Items 1, 2, 3, 10, 32, 36, 37) ────────────────
  // Item 32: 4× Rubber Foot Cushions (seated at Y = 0)
  {
    const m = new PbrMeshBuilder();
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
      const fx = Math.cos(ang) * 43.0;
      const fz = Math.sin(ang) * 43.0;
      m.addCylinderY(0.0, FOOT_H, 5.5, 0, fx, fz, 20);
      m.addFrustumY(0.0, 1.2, 4.6, 5.5, fx, fz, 20);
    }
    parts.push({
      name: "Foot Cushions ×4 (Item 32 — Rubber)",
      mat: "rubber",
      step: 1,
      explodeOffset: [0, -18, 0],
      mesh: m,
    });
  }

  // Item 1: Circular Turned Oak Standard Base (Ø116 × 12 mm chamfered)
  {
    const m = new PbrMeshBuilder();
    m.addCylinderY(BASE_OAK_Y0, BASE_OAK_Y1 - 2.0, BASE_OAK_R, 0, 0, 0, 48);
    m.addFrustumY(BASE_OAK_Y1 - 2.0, BASE_OAK_Y1, BASE_OAK_R, BASE_OAK_R - 2.5, 0, 0, 48);
    parts.push({
      name: "Standard (Item 1 — Wood Oak)",
      mat: "oak",
      step: 1,
      explodeOffset: [0, -10, 0],
      mesh: m,
    });
  }

  // Item 2: Angled Oak Standard Shaft (flat-ended mitered beam clipped squarely between y=16.15 and y=103.85)
  {
    const m = new PbrMeshBuilder();
    const y0 = BASE_OAK_Y1 + 0.15;
    const y1 = PLATE_Y0 - 0.15;
    const x0 = 39.0;
    const x1 = 22.0;
    const hw = 9.5;
    const hz = 11.0;
    // Bottom vertices at y0
    const b00: Vec3 = [x0 - hw, y0, -hz];
    const b10: Vec3 = [x0 + hw, y0, -hz];
    const b11: Vec3 = [x0 + hw, y0, hz];
    const b01: Vec3 = [x0 - hw, y0, hz];
    // Top vertices at y1
    const t00: Vec3 = [x1 - hw, y1, -hz];
    const t10: Vec3 = [x1 + hw, y1, -hz];
    const t11: Vec3 = [x1 + hw, y1, hz];
    const t01: Vec3 = [x1 - hw, y1, hz];
    // 4 side faces + bottom/top flat caps (outward normals)
    const nDown: Vec3 = [0, -1, 0];
    const nUp: Vec3 = [0, 1, 0];
    const dx = x1 - x0;
    const dy = y1 - y0;
    const inv = 1 / Math.hypot(dx, dy);
    const nLeft: Vec3 = [-dy * inv, dx * inv, 0];
    const nRight: Vec3 = [dy * inv, -dx * inv, 0];
    const nBack: Vec3 = [0, 0, -1];
    const nFront: Vec3 = [0, 0, 1];
    m.addQuad(b00, b01, b11, b10, nDown, nDown, nDown, nDown);
    m.addQuad(t00, t10, t11, t01, nUp, nUp, nUp, nUp);
    m.addQuad(b00, t00, t01, b01, nLeft, nLeft, nLeft, nLeft);
    m.addQuad(b10, b11, t11, t10, nRight, nRight, nRight, nRight);
    m.addQuad(b00, b10, t10, t00, nBack, nBack, nBack, nBack);
    m.addQuad(b01, t01, t11, b11, nFront, nFront, nFront, nFront);
    parts.push({
      name: "Standard Shaft (Item 2 — Wood Oak)",
      mat: "oak",
      step: 1,
      explodeOffset: [26, -4, 0],
      mesh: m,
    });
  }

  // Item 36 & 37: DIN 963 M5×12 & M5×20 Countersunk Screw heads seated flush on outer surfaces
  {
    const m = new PbrMeshBuilder();
    // Item 37 at underside of oak base (x = 39, below BASE_OAK_Y0 = 4.0)
    m.addFrustumY(2.0, BASE_OAK_Y0 - 0.1, 4.4, 2.6, 39.0, 0.0, 16);
    // Item 36 on top of Base plate (x = 22, above PLATE_Y1 = 109.0)
    m.addFrustumY(PLATE_Y1 + 0.1, PLATE_Y1 + 2.0, 2.6, 4.4, 22.0, 0.0, 16);
    parts.push({
      name: "Countersunk Screws DIN 963 M5×12/20 (Items 36–37)",
      mat: "steel",
      step: 1,
      explodeOffset: [26, -16, 0],
      mesh: m,
    });
  }

  // Item 3: Cantilevered Stainless Steel Base Plate with central clearance opening for glass domes
  {
    const m = new PbrMeshBuilder();
    // Solid right deck (x = +6 .. +48) supporting oak pillar & transfer cylinder pedestal
    m.addBox(6.0, PLATE_Y0, PLATE_Z0, PLATE_X1, PLATE_Y1, PLATE_Z1);
    // Front & rear side rails around glass domes (OUTER_DOME_RO=17 at x=-12 -> z=-17..+17)
    m.addBox(PLATE_X0, PLATE_Y0, PLATE_Z0, 6.0, PLATE_Y1, -18.0);
    m.addBox(PLATE_X0, PLATE_Y0, 18.0, 6.0, PLATE_Y1, PLATE_Z1);
    // Left bridge bar closing the C-frame (x = -42 .. -30)
    m.addBox(PLATE_X0, PLATE_Y0, -18.0, -30.0, PLATE_Y1, 18.0);
    parts.push({
      name: "Base (Item 3 — Stainless Steel)",
      mat: "steel",
      step: 1,
      explodeOffset: [0, 8, 0],
      mesh: m,
    });
  }

  // Item 10: Single Cantilevered Vertical Brass Base Support (sheet-2.png: 8 mm thick on -Z flywheel side)
  {
    const m = new PbrMeshBuilder();
    const supY0 = HEAD_Y1 + 0.1; // 142.1 mm resting cleanly on Cylinder Head (6)
    // Mounting flange (X = -25.5 .. +1.5, Z = -19.2 .. -11.8) seated on Cylinder Head
    m.addBox(-25.5, supY0, -19.2, 1.5, supY0 + 4.5, -11.8);
    // Single vertical cantilevered bearing column (8.0 mm thick: Z = -20.0 .. -12.0)
    m.addBox(-19.0, supY0 + 4.5, Z_CHEEK_R0, -5.0, CY_CRANK - 8.0, Z_CHEEK_R1);
    // Hollow Ø4 H8 bearing boss at crankshaft axis (CX_D, CY_CRANK)
    m.addCylinderZ(Z_CHEEK_R0, Z_CHEEK_R1, 11.5, 3.8, CX_D, CY_CRANK, 28);
    parts.push({
      name: "Base Support (Item 10 — Brass, Soft Yellow)",
      mat: "brass",
      step: 1,
      explodeOffset: [0, 24, -14],
      mesh: m,
    });
  }

  // ── STEP 2: Double Glass Heater Domes (Items 22, 23) ──────────────────────
  // (No fabricated non-BOM spirit burner or opaque flame.)
  // Item 23: Outer Heater Dome (Glass)
  {
    const m = new PbrMeshBuilder();
    addGlassDomeY(m, CX_D, 0, DOME_CY, OUTER_DOME_RO, OUTER_DOME_RI, DOME_TOP_Y, 36, 10);
    parts.push({
      name: "Outer Heater Dome (Item 23 — Glass)",
      mat: "glass",
      step: 2,
      explodeOffset: [0, -30, 0],
      cuttable: true,
      mesh: m,
    });
  }

  // Item 22: Inner Heater Dome (Glass)
  {
    const m = new PbrMeshBuilder();
    addGlassDomeY(m, CX_D, 0, DOME_CY, INNER_DOME_RO, INNER_DOME_RI, DOME_TOP_Y, 32, 9);
    parts.push({
      name: "Inner Heater Dome (Item 22 — Glass)",
      mat: "glass",
      step: 2,
      explodeOffset: [0, -22, 0],
      cuttable: true,
      mesh: m,
    });
  }

  // ── STEP 3: 6-Bolt Cylinder Cover, 8-Fin Cylinder & Head (Items 4, 5, 6) ──
  // Item 5: Cylinder Cover (Stainless Steel clamping ring outside Outer Dome, below Base plate, 6 bolts)
  {
    const m = new PbrMeshBuilder();
    m.addCylinderY(99.85, PLATE_Y0 - 0.15, 23.0, OUTER_DOME_RO + 0.45, CX_D, 0, 36);
    parts.push({
      name: "Cylinder Cover — 6-Bolt (Item 5 — Stainless Steel)",
      mat: "steel",
      step: 3,
      explodeOffset: [0, -10, 0],
      cuttable: true,
      mesh: m,
    });
  }

  // Item 4: Vertical Finned Brass Displacer Cylinder (8 horizontal cooling fins matching sheet-1.png)
  {
    const m = new PbrMeshBuilder();
    // Main hollow barrel seated cleanly on top of Base plate (3)
    m.addCylinderY(CYL_Y0, CYL_Y1, CYL_CORE_RO, CYL_CORE_RI, CX_D, 0, 36);
    // Lower & upper mounting flanges
    m.addCylinderY(CYL_Y0, CYL_Y0 + 3.0, 25.0, CYL_CORE_RI, CX_D, 0, 36);
    m.addCylinderY(CYL_Y1 - 3.0, CYL_Y1, 25.0, CYL_CORE_RI, CX_D, 0, 36);
    // 8 crisp radial cooling fins matching P0005 sheet-1 Sec A-A & side view
    const nFins = 8;
    const finStart = CYL_Y0 + 4.4;
    const finStep = 2.8;
    for (let i = 0; i < nFins; i++) {
      const fy = finStart + i * finStep;
      m.addCylinderY(fy, fy + 1.2, CYL_FIN_RO, CYL_CORE_RO - 0.5, CX_D, 0, 40);
    }
    // Side air transfer outlet boss facing +X toward Flowshaft (8)
    m.addCylinderX(CX_D + CYL_CORE_RO - 2.0, CX_D + CYL_FIN_RO + 4.0, 5.5, 2.4, 128.0, 0.0, 20);
    parts.push({
      name: "Cylinder — 8-Fin Cooling Jacket (Item 4 — Brass, Soft Yellow)",
      mat: "brass",
      step: 3,
      explodeOffset: [0, 0, 0],
      cuttable: true,
      mesh: m,
    });
  }

  // Item 6: Cylinder Head (Stainless Steel) with central gland boss
  {
    const m = new PbrMeshBuilder();
    m.addCylinderY(HEAD_Y0, HEAD_Y1, 25.0, 2.5, CX_D, 0, 36);
    // Central gland boss for vertical Piston Rod (18)
    m.addCylinderY(HEAD_Y1, GLAND_Y1, 6.2, 2.5, CX_D, 0, 24);
    parts.push({
      name: "Cylinder Head (Item 6 — Stainless Steel)",
      mat: "steel",
      step: 3,
      explodeOffset: [0, 14, 0],
      cuttable: true,
      mesh: m,
    });
  }

  // ── STEP 4: Power Cylinder & Air Transfer Duct (Items 8, 9, 30, 31) ───────
  // Item 9: Horizontal Brass Transfer Cylinder coaxial at y = CY_CRANK (180 mm)
  {
    const m = new PbrMeshBuilder();
    m.addCylinderX(TCYL_X0, TCYL_X1, TCYL_RO, TCYL_RI, CY_CRANK, 0.0, 36);
    // Turned stiffening bands / mounting flanges
    m.addCylinderX(TCYL_X0, TCYL_X0 + 4.0, TCYL_RO + 3.0, TCYL_RI, CY_CRANK, 0.0, 36);
    m.addCylinderX(TCYL_X1 - 4.0, TCYL_X1, TCYL_RO + 3.0, TCYL_RI, CY_CRANK, 0.0, 36);
    // Closed rear cylinder head cap on +X end
    m.addCylinderX(TCYL_X1, TCYL_X1 + 4.0, TCYL_RO + 2.5, 0.0, CY_CRANK, 0.0, 36);
    // Underside mounting saddle & air port boss (no fabricated steel pedestal!)
    m.addBox(TCYL_X0 + 4.0, CY_CRANK - TCYL_RO - 3.0, -8.0, TCYL_X1 - 4.0, CY_CRANK - TCYL_RO + 2.0, 8.0);
    m.addCylinderY(CY_CRANK - TCYL_RO - 8.0, CY_CRANK - TCYL_RI, 5.2, 2.4, 48.0, 0.0, 20);
    parts.push({
      name: "Transfer Cylinder (Item 9 — Brass, Soft Yellow)",
      mat: "brass",
      step: 4,
      explodeOffset: [28, 12, 0],
      cuttable: true,
      mesh: m,
    });
  }

  // Item 8: Compact Flowshaft (Stainless Steel air transfer duct, r = 2.2 mm inside 11 mm Tube 31)
  {
    const m = new PbrMeshBuilder();
    const xOutlet = CX_D + CYL_FIN_RO + 4.0; // 20.0
    const yPort = CY_CRANK - TCYL_RO - 8.0; // 158.0
    const ductPts: Vec3[] = [
      [xOutlet + 2.1, 128.0, 0.0],
      [36.0, 128.0, 0.0],
      [44.5, 130.5, 0.0],
      [48.0, 137.0, 0.0],
      [48.0, yPort - 2.1, 0.0],
    ];
    m.addTubePath(ductPts, 2.2, 16);
    // Flange collars at both ends (clear seam gap against Cylinder & Transfer Cylinder)
    m.addCylinderX(xOutlet + 0.35, xOutlet + 2.8, 5.5, 0, 128.0, 0.0, 20);
    m.addCylinderY(yPort - 2.8, yPort - 0.35, 5.2, 0, 48.0, 0.0, 20);
    parts.push({
      name: "Flowshaft — Air Transfer Duct (Item 8 — Stainless Steel)",
      mat: "chrome",
      step: 4,
      explodeOffset: [36, 0, 0],
      mesh: m,
    });
  }

  // Item 31: Tube (Rubber flexible sleeve coupling — exact sheet-5.png: L=11 mm, OD=Ø6.5, ID=Ø5.5)
  {
    const m = new PbrMeshBuilder();
    m.addCylinderY(144.0, 155.0, 3.25, 2.75, 48.0, 0.0, 24);
    parts.push({
      name: "Tube Coupling — 11 mm (Item 31 — Rubber)",
      mat: "rubber",
      step: 4,
      explodeOffset: [36, 6, 0],
      mesh: m,
    });
  }

  // Item 30: Flowshaft Bolts ×2 (hex heads seated cleanly on outer face of flange collar)
  {
    const m = new PbrMeshBuilder();
    const xBolt = CX_D + CYL_FIN_RO + 4.0 + 2.95; // 22.95 (outside collar 22.8)
    m.addHexBoltX([xBolt, 132.5, 0.0], 1.8, 1.7, 0, 1);
    m.addHexBoltX([xBolt, 123.5, 0.0], 1.8, 1.7, 0, 1);
    parts.push({
      name: "Flowshaft Bolts ×2 (Item 30 — Stainless Steel)",
      mat: "steel",
      step: 4,
      explodeOffset: [42, 0, 0],
      mesh: m,
    });
  }

  // ── STEP 5: Displacer & Power Pistons (Items 18, 19, 21, 27, 28, 29) ──────
  // Dynamic group "displacerPiston" built around wrist-pin Y = DISPLACER_REF_Y
  {
    const mPiston = new PbrMeshBuilder();
    const pTop = DISPLACER_REF_Y - PISTON_ROD_DROP; // 96.0 mm at ref
    const pBot = pTop - DISPLACER_SKIRT_H; // 73.0 mm at ref
    // Hollow thin-wall alloy-steel displacer drum + top disc
    mPiston.addCylinderY(pBot, pTop, DISPLACER_R, 0, CX_D, 0.0, 32);
    // Smooth hemispherical nose cap matching inner glass dome curvature
    addHemisphereCapBottomY(mPiston, CX_D, 0.0, pBot, DISPLACER_R, 3.5, 28, 6);
    // Subtle sealing groove ring near top
    mPiston.addCylinderY(pTop - 4.0, pTop - 2.6, DISPLACER_R + 0.15, DISPLACER_R - 0.5, CX_D, 0.0, 32);
    parts.push({
      name: "Piston — Displacer (Item 21 — Alloy Steel)",
      mat: "darkSteel",
      step: 5,
      explodeOffset: [0, 34, 0],
      mesh: mPiston,
      dynamicGroup: "displacerPiston",
    });

    // Item 18: Piston Rod (vertical stainless steel rod from piston top to Crosshead bottom saddle)
    const mRod = new PbrMeshBuilder();
    mRod.addCylinderY(pTop + 0.1, DISPLACER_REF_Y - 5.5, 2.0, 0, CX_D, 0.0, 20);
    parts.push({
      name: "Piston Rod (Item 18 — Stainless Steel)",
      mat: "chrome",
      step: 5,
      explodeOffset: [0, 40, 0],
      mesh: mRod,
      dynamicGroup: "displacerPiston",
    });

    // Item 19: Piston Stud (copper alloy clevis pin at wrist pin Y = DISPLACER_REF_Y)
    const mStud = new PbrMeshBuilder();
    mStud.addCylinderZ(-7.2, 4.2, 1.5, 0, CX_D, DISPLACER_REF_Y, 16);
    parts.push({
      name: "Piston Stud (Item 19 — Copper Alloy)",
      mat: "bronze",
      step: 5,
      explodeOffset: [0, 42, 0],
      mesh: mStud,
      dynamicGroup: "displacerPiston",
    });

    // Item 27: Brass Crosshead U-clevis straddling Crankrod 1 small end cleanly
    const mCross = new PbrMeshBuilder();
    // Rear & front cheeks with hollow bore around Piston Stud (r=1.5 vs bore=1.95)
    mCross.addCylinderZ(-5.0, -3.4, 3.8, 1.95, CX_D, DISPLACER_REF_Y, 20);
    mCross.addCylinderZ(0.4, 2.0, 3.8, 1.95, CX_D, DISPLACER_REF_Y, 20);
    // Lower saddle bridge connecting both cheeks below Crankrod 1 small end boss (r=3.8)
    mCross.addBox(CX_D - 3.4, DISPLACER_REF_Y - 5.4, -5.0, CX_D + 3.4, DISPLACER_REF_Y - 4.2, 2.0);
    parts.push({
      name: "Crosshead (Item 27 — Brass, Soft Yellow)",
      mat: "brass",
      step: 5,
      explodeOffset: [0, 44, 0],
      mesh: mCross,
      dynamicGroup: "displacerPiston",
    });
  }

  // Dynamic group "transferPiston" built around wrist-pin X = TRANSFER_REF_X
  {
    const mTp = new PbrMeshBuilder();
    const xBack = TRANSFER_REF_X + TP_ROD_OFFSET;
    const xFront = xBack + TP_LEN;
    mTp.addCylinderX(xBack, xFront, TP_R, 0, CY_CRANK, 0.0, 32);
    // Two machined labyrinth sealing grooves
    mTp.addCylinderX(xBack + 3.0, xBack + 4.2, TP_R + 0.1, TP_R - 0.5, CY_CRANK, 0.0, 32);
    mTp.addCylinderX(xFront - 4.2, xFront - 3.0, TP_R + 0.1, TP_R - 0.5, CY_CRANK, 0.0, 32);
    parts.push({
      name: "Transfer Piston (Item 29 — Stainless Steel)",
      mat: "chrome",
      step: 5,
      explodeOffset: [38, 12, 0],
      mesh: mTp,
      dynamicGroup: "transferPiston",
    });

    // Item 28: Transfer Piston Rod (mild steel) with U-clevis straddling Crankrod 2 small end
    const mTpRod = new PbrMeshBuilder();
    mTpRod.addCylinderX(TRANSFER_REF_X + 6.9, xBack - 0.1, 2.2, 0, CY_CRANK, 0.0, 18);
    // Rear & front clevis cheeks straddling Crankrod 2 (z=4.8..7.6)
    mTpRod.addCylinderZ(Z_ROD_P - 3.3, Z_ROD_P - 1.8, 3.4, 2.05, TRANSFER_REF_X, CY_CRANK, 20);
    mTpRod.addCylinderZ(Z_ROD_P + 1.8, Z_ROD_P + 3.3, 3.4, 2.05, TRANSFER_REF_X, CY_CRANK, 20);
    // Wrist pin inside Crankrod 2 small-end bore (r=1.6 vs bore=2.05 -> 0.45 mm gap!)
    mTpRod.addCylinderZ(Z_ROD_P - 3.3, Z_ROD_P + 3.3, 1.6, 0, TRANSFER_REF_X, CY_CRANK, 16);
    // Side arms linking cheeks back to bridge block at +X (clear of Crankrod 2 boss r=3.8)
    mTpRod.addBox(TRANSFER_REF_X + 3.5, CY_CRANK - 2.6, Z_ROD_P - 3.3, TRANSFER_REF_X + 6.8, CY_CRANK + 2.6, Z_ROD_P - 1.8);
    mTpRod.addBox(TRANSFER_REF_X + 3.5, CY_CRANK - 2.6, Z_ROD_P + 1.8, TRANSFER_REF_X + 6.8, CY_CRANK + 2.6, Z_ROD_P + 3.3);
    // Vertical bridge linking clevis (+Z) to horizontal Transfer Piston Rod axis (z = 0)
    mTpRod.addBox(TRANSFER_REF_X + 4.4, CY_CRANK - 2.6, -2.2, TRANSFER_REF_X + 6.8, CY_CRANK + 2.6, Z_ROD_P + 3.3);
    parts.push({
      name: "Transfer Piston Rod (Item 28 — Steel, Mild)",
      mat: "steel",
      step: 5,
      explodeOffset: [30, 12, 0],
      mesh: mTpRod,
      dynamicGroup: "transferPiston",
    });
  }

  // ── STEP 6: Crankshaft, Eccentric, Rods & Support Linkages ────────────────
  // Main Cantilevered Crankshaft + Displacer Crank Web (supported by single Base Support 10)
  {
    const mShaft = new PbrMeshBuilder();
    // Rear main journal shaft ending at flywheel outer face (-30.0) through Base Support (-20..-12) to crank web (-9.5)
    mShaft.addCylinderZ(Z_FLYWHEEL_0, Z_WEB_D0, 3.4, 0, CX_D, CY_CRANK, 24);
    // Front main journal shaft stub past Eccentric Sheave (clear 0.1 mm seam!)
    mShaft.addCylinderZ(Z_ROD_P + 1.65, Z_ROD_P + 2.8, 3.4, 0, CX_D, CY_CRANK, 24);
    // Displacer crank web at Z_WEB_D0..Z_WEB_D1 (pointing +Y at local angle 0 = theta + π/2!)
    mShaft.addBarBetween(
      [CX_D, CY_CRANK, (Z_WEB_D0 + Z_WEB_D1) * 0.5],
      [CX_D, CY_CRANK + CRANK_R_DISPLACER, (Z_WEB_D0 + Z_WEB_D1) * 0.5],
      5.5,
      (Z_WEB_D1 - Z_WEB_D0) * 0.5,
    );
    // Displacer crankpin journal extending into Crankrod 1 hollow big-end bore (r=2.0 vs bore=2.45)
    mShaft.addCylinderZ(Z_WEB_D1 + 0.1, Z_ROD_D + 1.5, 2.0, 0, CX_D, CY_CRANK + CRANK_R_DISPLACER, 18);
    parts.push({
      name: "Crankshaft & Displacer Web (Stainless Steel)",
      mat: "chrome",
      step: 6,
      explodeOffset: [0, 30, -24],
      mesh: mShaft,
      dynamicGroup: "crankshaftD",
    });
  }

  // Item 12: Eccentric Sheave (Stainless Steel disc riding inside Crankrod 2 eccentric strap)
  {
    const mEcc = new PbrMeshBuilder();
    const eccR = 12.0;
    mEcc.addCylinderZ(Z_ROD_P - 1.55, Z_ROD_P + 1.55, eccR, 0, CX_D + CRANK_R_POWER, CY_CRANK, 36);
    parts.push({
      name: "Eccentric Sheave (Item 12 — Stainless Steel)",
      mat: "steel",
      step: 6,
      explodeOffset: [0, 30, 14],
      mesh: mEcc,
      dynamicGroup: "crankshaftP",
    });
  }

  // Item 14: Crankrod 1 (Copper — true hollow bores at both ends, pin-to-pin ROD_LEN_DISPLACER)
  {
    const mRod1 = new PbrMeshBuilder();
    addEyeBarY(mRod1, ROD_LEN_DISPLACER, 2.5, 1.4, 4.4, 2.45, 3.8, 1.95, 1.5, 0);
    parts.push({
      name: "Crankrod 1 (Item 14 — Copper)",
      mat: "copper",
      step: 6,
      explodeOffset: [-10, 36, -8],
      mesh: mRod1,
      dynamicGroup: "crankrod1",
    });

    // Item 16: Crankrod Bolt 1 (Brass, Soft Yellow) hex cap on outer face of big-end crankpin
    const mBolt1 = new PbrMeshBuilder();
    mBolt1.addHexBoltZ([0, 0, 1.65], 2.2, 1.6, 0, 1);
    parts.push({
      name: "Crankrod Bolt 1 (Item 16 — Brass, Soft Yellow)",
      mat: "brass",
      step: 6,
      explodeOffset: [-10, 36, -16],
      mesh: mBolt1,
      dynamicGroup: "crankrod1",
    });
  }

  // Item 15: Crankrod 2 (Copper — hollow eccentric strap big end riding around Eccentric Sheave!)
  {
    const mRod2 = new PbrMeshBuilder();
    addEccentricStrapRodY(mRod2, 14.45, 12.45, ROD_LEN_POWER, 2.4, 1.35, 3.8, 2.05, 1.4);
    parts.push({
      name: "Crankrod 2 (Item 15 — Copper)",
      mat: "copper",
      step: 6,
      explodeOffset: [12, 34, 16],
      mesh: mRod2,
      dynamicGroup: "crankrod2",
    });

    // Item 17: Crankrod Bolt 2 (Copper Alloy) hex cap seated cleanly on outer face of eccentric strap
    const mBolt2 = new PbrMeshBuilder();
    mBolt2.addHexBoltZ([0, 13.45, 1.55], 1.8, 1.5, 0, 1);
    parts.push({
      name: "Crankrod Bolt 2 (Item 17 — Copper Alloy)",
      mat: "bronze",
      step: 6,
      explodeOffset: [12, 34, 24],
      mesh: mBolt2,
      dynamicGroup: "crankrod2",
    });
  }

  // Item 7: Compact Support Link Holder (Stainless Steel U-bracket right at Cylinder Head level)
  {
    const m = new PbrMeshBuilder();
    // Rear & front side mounting tabs connecting Holder cheeks cleanly to Cylinder Head rim (clear of center link slot!)
    m.addBox(X_SUP_PIVOT + 1.8, HEAD_Y0 + 0.1, -5.4, -36.5, HEAD_Y1 - 0.1, -3.2);
    m.addBox(X_SUP_PIVOT + 1.8, HEAD_Y0 + 0.1, 0.2, -36.5, HEAD_Y1 - 0.1, 2.4);
    // Rear & front pivot cheeks with hollow bores around Support Link Stud (26)
    m.addCylinderZ(-5.4, -3.2, 3.6, 1.95, X_SUP_PIVOT, Y_SUP_PIVOT, 20);
    m.addCylinderZ(0.2, 2.4, 3.6, 1.95, X_SUP_PIVOT, Y_SUP_PIVOT, 20);
    // Lower tie bridge connecting both cheeks cleanly below Support Link boss (y <= 138.0 vs boss 138.8)
    m.addBox(X_SUP_PIVOT - 3.6, Y_SUP_PIVOT - 6.0, -5.4, X_SUP_PIVOT + 2.4, Y_SUP_PIVOT - 4.2, 2.4);
    parts.push({
      name: "Support Link Holder (Item 7 — Stainless Steel)",
      mat: "steel",
      step: 6,
      explodeOffset: [-26, 18, 0],
      mesh: m,
    });
  }

  // Item 26: Support Link Stud (Stainless Steel pivot pin inside Holder & Support Link bores)
  {
    const m = new PbrMeshBuilder();
    m.addCylinderZ(-5.6, 3.6, 1.5, 0, X_SUP_PIVOT, Y_SUP_PIVOT, 16);
    parts.push({
      name: "Support Link Stud (Item 26 — Stainless Steel)",
      mat: "chrome",
      step: 6,
      explodeOffset: [-30, 18, 0],
      mesh: m,
    });
  }

  // Item 38: Retaining Washer DIN 6799 - 2,3 (Open E-clip mounted on Support Link Stud 26!)
  {
    const m = new PbrMeshBuilder();
    addEClipZ(m, 2.6, 3.3, 3.3, 1.55, X_SUP_PIVOT, Y_SUP_PIVOT, 1.25, 18);
    parts.push({
      name: "Retaining Washer DIN 6799 - 2,3 (Item 38 — Steel, Mild)",
      mat: "steel",
      step: 7,
      explodeOffset: [-32, 18, 6],
      mesh: m,
    });
  }

  // Item 11: Vertical Perforated Support Link (Copper Alloy, 5 lightening holes per sheet-1 Sec A-A)
  {
    const m = new PbrMeshBuilder();
    addPerforatedLinkX(m, X_SUP_PIVOT, Y_SUP_PIVOT, SUP_ARM_LEN, 2.8, 1.15, 3.2, 1.95, Z_LINK_SUP, 5, 1.45);
    parts.push({
      name: "Support Link — 5-Hole Perforated (Item 11 — Copper Alloy)",
      mat: "bronze",
      step: 6,
      explodeOffset: [-26, 26, 0],
      mesh: m,
      dynamicGroup: "supportLink",
    });
  }

  // Item 24: Connecting Link ×2 (Copper straddle pair outside Crosshead cheeks)
  // Item 20: Link Bushings ×2 (Brass) & Item 25: Connection Link Stud (Steel)
  {
    const mLinks = new PbrMeshBuilder();
    // Rear link z = -7.0..-5.6, front link z = +2.6..+4.0 (0.6 mm outside Crosshead!)
    // Local Z is relative to Z_LINK_SUP = -1.5 -> [-5.5..-4.1] and [+4.1..+5.5]
    // True constant-length rigid eye-bars (pin-to-pin = CONN_LINK_LEN, hollow bores clear pins by 0.40 mm!)
    addEyeBarY(mLinks, CONN_LINK_LEN, 1.25, 0.7, 2.8, 1.85, 2.8, 1.9, 0.7, -4.8);
    addEyeBarY(mLinks, CONN_LINK_LEN, 1.25, 0.7, 2.8, 1.85, 2.8, 1.9, 0.7, 4.8);
    parts.push({
      name: "Connecting Link ×2 (Item 24 — Copper)",
      mat: "copper",
      step: 6,
      explodeOffset: [-22, 32, 0],
      mesh: mLinks,
      dynamicGroup: "connectingLink",
    });

    const mBush = new PbrMeshBuilder();
    // Twin hollow bushings flanking Support Link tip + central pin (r=1.45)
    mBush.addCylinderZ(Z_LINK_SUP - 3.8, Z_LINK_SUP - 1.4, 2.8, 1.9, X_SUP_PIVOT + SUP_ARM_LEN, Y_SUP_PIVOT, 16);
    mBush.addCylinderZ(Z_LINK_SUP + 1.4, Z_LINK_SUP + 3.8, 2.8, 1.9, X_SUP_PIVOT + SUP_ARM_LEN, Y_SUP_PIVOT, 16);
    mBush.addCylinderZ(-7.2, 4.2, 1.45, 0, X_SUP_PIVOT + SUP_ARM_LEN, Y_SUP_PIVOT, 16);
    parts.push({
      name: "Link Bushings ×2 & Stud (Items 20, 25)",
      mat: "brass",
      step: 6,
      explodeOffset: [-22, 34, 4],
      mesh: mBush,
      dynamicGroup: "supportLink",
    });
  }

  // ── STEP 7: 6-Hole Solid Disc Flywheel & DIN Fasteners (Items 13, 33–35, 39) ─
  // Item 13: Heavy Stainless Steel 6-Hole Solid Recessed Disc Flywheel (Ø74 mm, sheet-1.png)
  {
    const m = new PbrMeshBuilder();
    addSixHoleDiscFlywheelZ(
      m,
      Z_FLYWHEEL_0,
      Z_FLYWHEEL_1,
      37.0,
      30.0,
      9.0,
      19.5,
      6.0,
      Z_FLYWHEEL_0 + 2.0,
      Z_FLYWHEEL_1 - 2.0,
      CX_D,
      CY_CRANK,
    );
    parts.push({
      name: "Flywheel — 6-Hole Solid Disc Ø74 (Item 13 — Stainless Steel)",
      mat: "steel",
      step: 7,
      explodeOffset: [0, 28, -42],
      mesh: m,
      dynamicGroup: "crankshaftD",
    });
  }

  // Item 39: Countersunk Screw DIN 7991 M3×12 at flywheel hub center (alone per sheet-1.png!)
  {
    const m = new PbrMeshBuilder();
    m.addCylinderZ(Z_FLYWHEEL_0 - 1.6, Z_FLYWHEEL_0 - 0.1, 3.2, 0, CX_D, CY_CRANK, 16);
    parts.push({
      name: "Countersunk Screw DIN 7991 M3×12 (Item 39 — Steel, Mild)",
      mat: "steel",
      step: 7,
      explodeOffset: [0, 28, -50],
      mesh: m,
      dynamicGroup: "crankshaftD",
    });
  }

  // Items 33, 34, 35: DIN 84 M3×6, DIN 912 M3×8 (×14), DIN 912 M3×12 (×6) fasteners
  {
    const m = new PbrMeshBuilder();
    // 6× cap screws around Cylinder Head (6) (radius 22.2 mm clear of Base Support flange Z=-19.2..-11.8)
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const bx = CX_D + Math.cos(a) * 22.2;
      const bz = Math.sin(a) * 22.2;
      m.addHexBoltY([bx, HEAD_Y1, bz], 2.0, 2.6, 4.5, 1);
    }
    // 6× cap screws clamping 6-bolt Cylinder Cover (5) underside (sheet-3.png — flush heads, no piercing shank!)
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const bx = CX_D + Math.cos(a) * 20.2;
      const bz = Math.sin(a) * 20.2;
      m.addHexBoltY([bx, 99.75, bz], 1.85, 2.2, 0.0, -1);
    }
    // 4× DIN 84 M3×6 slotted cheese head screws seated DIRECTLY on Base Support (10) flange top (HEAD_Y1 + 4.6)
    const bsScrewY = HEAD_Y1 + 0.1 + 4.5; // exact top face of Base Support mounting flange (146.6 mm)
    m.addHexBoltY([-22.5, bsScrewY, -17.5], 1.4, 2.0, 3.6, 1);
    m.addHexBoltY([-22.5, bsScrewY, -13.5], 1.4, 2.0, 3.6, 1);
    m.addHexBoltY([-1.5, bsScrewY, -17.5], 1.4, 2.0, 3.6, 1);
    m.addHexBoltY([-1.5, bsScrewY, -13.5], 1.4, 2.0, 3.6, 1);
    // 4× cap screws on Transfer Cylinder (9) rear cap
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
      m.addHexBoltX([TCYL_X1 + 4.0, CY_CRANK + Math.cos(a) * 11.5, Math.sin(a) * 11.5], 2.0, 2.4, 4.0, 1);
    }
    parts.push({
      name: "DIN 84 / DIN 912 Fasteners (Items 33–35)",
      mat: "blackOxide",
      step: 7,
      explodeOffset: [0, 48, 0],
      mesh: m,
    });
  }

  return parts;
}

// ════════════════════════════════════════════════════════════════════════════
// 5. EXACT 90°-PHASED GAMMA STIRLING KINEMATICS (Pin-to-Pin 0.000 mm Closure)
// ════════════════════════════════════════════════════════════════════════════

function updateGom05Kinematics(thetaRad: number, _revBlend: number, _timeSec: number): DynamicTransformMap {
  // Power/Transfer piston crank at phase `thetaRad` (local +X points right at θ=0)
  const thP = thetaRad;
  // Displacer piston crank leads by EXACT +90° (π/2)
  const thD = thetaRad + Math.PI * 0.5;

  // Crankshaft rotations about (CX_D, CY_CRANK)
  const crankshaftD = mat4PivotRotZ(thetaRad, CX_D, CY_CRANK);
  const crankshaftP = mat4PivotRotZ(thetaRad, CX_D, CY_CRANK);

  // ── 1) Vertical Displacer Piston (phase = theta + π/2) ────────────────────
  // Local web points along +Y at angle 0, so at crankshaft rotation `thetaRad`:
  // pin angle = thetaRad + π/2 = thD!
  const dPinX = CX_D + CRANK_R_DISPLACER * Math.cos(thD);
  const dPinY = CY_CRANK + CRANK_R_DISPLACER * Math.sin(thD);
  const dxD = dPinX - CX_D;
  const yd = dPinY - Math.sqrt(Math.max(1e-4, ROD_LEN_DISPLACER * ROD_LEN_DISPLACER - dxD * dxD));

  const displacerPiston = mat4Translate(0, yd - DISPLACER_REF_Y, 0);
  // Rigid pin-to-pin transform (no scaling → perfectly round bearing eyes!)
  const crankrod1 = mat4RigidLinkXY(dPinX, dPinY, CX_D, yd, Z_ROD_D);

  // ── 2) Horizontal Transfer/Power Piston (phase = theta) ───────────────────
  // Local eccentric points along +X at angle 0, so at crankshaft rotation `thetaRad`:
  // pin angle = thetaRad = thP!
  const pPinX = CX_D + CRANK_R_POWER * Math.cos(thP);
  const pPinY = CY_CRANK + CRANK_R_POWER * Math.sin(thP);
  const dyP = pPinY - CY_CRANK;
  const xp = pPinX + Math.sqrt(Math.max(1e-4, ROD_LEN_POWER * ROD_LEN_POWER - dyP * dyP));

  const transferPiston = mat4Translate(xp - TRANSFER_REF_X, 0, 0);
  const crankrod2 = mat4RigidLinkXY(pPinX, pPinY, xp, CY_CRANK, Z_ROD_P);

  // ── 3) Rocking Support Link (11) & Connecting Link (24) ───────────────────
  // Exact 2-circle intersection: |T - O| = SUP_ARM_LEN AND |P - T| = CONN_LINK_LEN
  const vx = CX_D - X_SUP_PIVOT;
  const vy = yd - Y_SUP_PIVOT;
  const d2 = vx * vx + vy * vy;
  const d = Math.sqrt(Math.max(1e-6, d2));
  const a = (SUP_ARM_LEN * SUP_ARM_LEN - CONN_LINK_LEN * CONN_LINK_LEN + d2) / (2 * d);
  const h = Math.sqrt(Math.max(0, SUP_ARM_LEN * SUP_ARM_LEN - a * a));
  const mx = X_SUP_PIVOT + (a * vx) / d;
  const my = Y_SUP_PIVOT + (a * vy) / d;
  // Upper elbow (+h perp) keeps rocking lever cleanly clear above Support Link Holder bridge
  const tipX = mx + (h * -vy) / d;
  const tipY = my + (h * vx) / d;

  const linkAngle = Math.atan2(tipY - Y_SUP_PIVOT, tipX - X_SUP_PIVOT);
  const supportLink = mat4PivotRotZ(linkAngle, X_SUP_PIVOT, Y_SUP_PIVOT);
  // Pure rigid rotation + translation (colNorms = [1, 1, 1], ΔL = 0.000 mm!)
  const connectingLink = mat4RigidLinkXY(tipX, tipY, CX_D, yd, Z_LINK_SUP);

  return {
    crankshaftD,
    crankshaftP,
    crankrod1,
    crankrod2,
    displacerPiston,
    transferPiston,
    supportLink,
    connectingLink,
  };
}

// ════════════════════════════════════════════════════════════════════════════
// 6. EXPORTED PROCEDURAL MACHINE SPEC
// ════════════════════════════════════════════════════════════════════════════

export const GOM05_VERT_STIRLING_SPEC: ProceduralMachineSpec = {
  id: "gom05",
  name: "Động cơ Stirling đứng chụp thủy tinh (GOM 05)",
  nameEn: "Vertical Stirling Engine with Glass Dome (GOM 05)",
  centerMm: [4.0, 118.0, 0.0],
  baseYmm: 0.0,
  benchWidthMm: 280.0,
  benchDepthMm: 220.0,
  steps: GOM05_STEPS,
  presets: {
    iso: { yaw: 0.58, pitch: 0.34, dist: 3.40 },
    front: { yaw: 0.0, pitch: 0.10, dist: 3.25 },
    top: { yaw: 0.0, pitch: 1.32, dist: 3.45 },
    side: { yaw: Math.PI * 0.5, pitch: 0.12, dist: 3.25 },
  },
  defaultRpm: 165,
  maxRpm: 540,
  hasReverse: false,
  cutPlaneAxis: "z",
  cutPlaneDefault: 0.0,
  buildParts: buildGom05Parts,
  updateKinematics: updateGom05Kinematics,
};
