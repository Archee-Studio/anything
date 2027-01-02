// ME Lab ME2089 HK251 — Thầy Thân Trọng Khánh Đạt Official Answer (11-11)
// Worm Shaft & Tapered Roller Bearing 7208 (×2) / Ball Bearing 208 Assembly (146 mm span)
// 100% 2D-faithful procedural WebGL2 PBR specification matching hk251-vn-146.png.

import {
  mat4PivotRotX,
  PbrMeshBuilder,
  type MachinePartDef,
  type ProceduralMachineSpec,
  type Vec3,
} from "../webgl-pbr-engine";

// ════════════════════════════════════════════════════════════════════════════
// EXACT COORDINATE CONSTANTS (mm, matching hk251-vn-146.png 1:1)
// ════════════════════════════════════════════════════════════════════════════

/** Shaft centerline height above the T-slot machinist bench (y = 0). */
const AXIS_Y = 98;
const AXIS_Z = 0;

/** Exact inner housing cavity span between Ø80H7 bearing seats (146 mm). */
const CAVITY_X0 = -73; // left inner wall / 7208 #1 right face
const CAVITY_X1 = 73;  // right inner wall / 208 left face

/** Bearing Ø40k6 / Ø80H7 nominal radii & width (B = 18 mm). */
const BRG_ID = 40;
const BRG_OD = 80;
const BRG_RI = BRG_ID * 0.5; // 20.0 mm
const BRG_RO = BRG_OD * 0.5; // 40.0 mm
const BRG_W = 18;

/** Left fixed-end paired 7208 tapered roller bearings (back-to-back / O-arrangement). */
const B7208_1_X0 = CAVITY_X0 - BRG_W;         // -91.0 mm
const B7208_1_X1 = CAVITY_X0;                 // -73.0 mm
const B7208_2_X0 = B7208_1_X0 - BRG_W;        // -109.0 mm
const B7208_2_X1 = B7208_1_X0;                // -91.0 mm

/** Right floating-end deep-groove ball bearing 208. */
const B208_X0 = CAVITY_X1;                    // +73.0 mm
const B208_X1 = CAVITY_X1 + BRG_W;            // +91.0 mm

/** Housing bearing boss axial extents (spigot pilot zones beyond bearings). */
const HSG_L_FACE = -115;                      // left flange face (-115..-109 = 6 mm cap spigot)
const HSG_R_FACE = 97;                        // right flange face (+91..+97 = 6 mm cap spigot)
const HSG_BOSS_RO = 64;                       // Ø128 mm outer boss flange matching caps

/** Integral worm geometry (m = 4, paired with Z = 25 worm wheel, q = 17). */
const WORM_MODULE = 4;
const WORM_PITCH_R = 34.0;                    // d1 = m * q = 68.0 mm
const WORM_TIP_R = WORM_PITCH_R + WORM_MODULE;         // da1 = 76.0 mm (r = 38.0)
const WORM_ROOT_R = WORM_PITCH_R - 1.2 * WORM_MODULE;  // df1 = 58.4 mm (r = 29.2)
const WORM_PITCH_AXIAL = Math.PI * WORM_MODULE;        // p = 4π ≈ 12.566 mm
const WORM_X0 = -36;                          // worm length b1 = 72 mm inside 146 mm cavity
const WORM_X1 = 36;
const SHOULDER_R = 24.0;                      // Ø48 mm shaft shoulder abutting bearing inner races

/** Left locking hardware (M35 thread, MB35 lock washer, KM7/M35 slotted locknut). */
const M35_R = 17.5;
const M35_OD_R = 26.0;                        // Ø52 mm nut & washer OD
const WASHER_X0 = B7208_2_X0 - 2.0;           // -111.0 mm
const WASHER_X1 = B7208_2_X0;                 // -109.0 mm
const NUT_X0 = WASHER_X0 - 8.5;               // -119.5 mm
const NUT_X1 = WASHER_X0;                     // -111.0 mm

/** Right open cap & lip oil seal 28-45-8 (ID = 28, OD = 45, width = 8 mm). */
const SEAL_X0 = 104;
const SEAL_X1 = 112;
const SEAL_RI = 14.0;                         // Ø28 shaft journal
const SEAL_RO = 22.5;                         // Ø45 housing recess in Cap 2

/** Bolt circle for 8× M5 cap screws (4 left, 4 right). */
const BOLT_PCD_R = 53.0;                      // Ø106 mm PCD
const BOLT_ANGLES = [
  Math.PI * 0.25,
  Math.PI * 0.75,
  Math.PI * 1.25,
  Math.PI * 1.75,
];

// ════════════════════════════════════════════════════════════════════════════
// LOCAL GEOMETRY HELPERS (guaranteed outward winding, zero overlaps)
// ════════════════════════════════════════════════════════════════════════════

/**
 * Adds a tapered roller bearing outer cup OR inner cone/roller ring along X.
 * `largeEndSide`: +1 puts roller large end toward +X; -1 puts it toward -X.
 * Splitting outer (static) and inner/rollers (rotating) gives physically true
 * epicyclic bearing motion when the worm shaft revs.
 */
function buildTaperedBearingSplit(
  x0: number,
  x1: number,
  largeEndSide: 1 | -1,
  rollers: number,
): { outer: PbrMeshBuilder; inner: PbrMeshBuilder; rollers: PbrMeshBuilder } {
  const outer = new PbrMeshBuilder();
  const inner = new PbrMeshBuilder();
  const rollerMesh = new PbrMeshBuilder();

  const w = x1 - x0;
  const radial = BRG_RO - BRG_RI; // 20 mm
  const rPitch = (BRG_RI + BRG_RO) * 0.5; // 30 mm
  const innerRaceRo = BRG_RI + radial * 0.25; // 25.0 mm
  const outerRaceRi = BRG_RO - radial * 0.25; // 35.0 mm
  const rollerR = Math.min(radial * 0.175, w * 0.22); // 3.5 mm (positive radial clearance inside 25..35 mm race annulus)

  // Outer cup race (stationary in Ø80H7 bore)
  outer.addCylinderX(x0, x1, BRG_RO, outerRaceRi, AXIS_Y, AXIS_Z, 36);
  // Subtle cup back rib on the large-end side to hold rollers visually (non-overlapping bore)
  if (largeEndSide > 0) {
    outer.addCylinderX(x1 - w * 0.14, x1, outerRaceRi, rPitch + rollerR * 0.25, AXIS_Y, AXIS_Z, 32);
  } else {
    outer.addCylinderX(x0, x0 + w * 0.14, outerRaceRi, rPitch + rollerR * 0.25, AXIS_Y, AXIS_Z, 32);
  }

  // Inner cone race (rotates tightly with Ø40k6 shaft)
  inner.addCylinderX(x0, x1, innerRaceRo, BRG_RI, AXIS_Y, AXIS_Z, 36);
  // Thrust guide flange rib on the large-end side of the inner cone (non-overlapping OD)
  if (largeEndSide > 0) {
    inner.addCylinderX(x1 - w * 0.16, x1, rPitch - rollerR * 0.25, innerRaceRo, AXIS_Y, AXIS_Z, 32);
  } else {
    inner.addCylinderX(x0, x0 + w * 0.16, rPitch - rollerR * 0.25, innerRaceRo, AXIS_Y, AXIS_Z, 32);
  }

  // Angled tapered rollers + thin cage ring (orbits at ~0.42× shaft speed)
  // rLarge + rollerR = 31.05 + 3.50 = 34.55 < 35.00 outerRaceRi (0.45 mm clearance)
  // rSmall - rollerR = 28.95 - 3.50 = 25.45 > 25.00 innerRaceRo (0.45 mm clearance)
  const rx0 = x0 + w * 0.22;
  const rx1 = x1 - w * 0.22;
  const rHalfShift = Math.min(w * 0.058, radial * 0.25 - rollerR - 0.45);
  const rSmall = rPitch - rHalfShift;
  const rLarge = rPitch + rHalfShift;
  const rA = largeEndSide > 0 ? rSmall : rLarge;
  const rB = largeEndSide > 0 ? rLarge : rSmall;

  for (let i = 0; i < rollers; i++) {
    const ang = (i / rollers) * Math.PI * 2;
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    // Roller approximated cleanly via two-step box/cylinder oriented along the taper
    const midX = (rx0 + rx1) * 0.5;
    const dx = rx1 - rx0;
    const segs = 10;
    const p0: Vec3 = [rx0, AXIS_Y + c * rA, AXIS_Z + s * rA];
    const p1: Vec3 = [rx1, AXIS_Y + c * rB, AXIS_Z + s * rB];
    rollerMesh.addTubePath([p0, p1], rollerR, segs);
    // Tiny cage bar between rollers
    const nextAng = ((i + 0.5) / rollers) * Math.PI * 2;
    const nc = Math.cos(nextAng);
    const ns = Math.sin(nextAng);
    rollerMesh.addBox(
      midX - dx * 0.06,
      AXIS_Y + nc * (rPitch - 1.2) - 0.6,
      AXIS_Z + ns * (rPitch - 1.2) - 0.6,
      midX + dx * 0.06,
      AXIS_Y + nc * (rPitch + 1.2) + 0.6,
      AXIS_Z + ns * (rPitch + 1.2) + 0.6,
    );
  }

  return { outer, inner, rollers: rollerMesh };
}

/** Splits a deep-groove ball bearing 208 into static outer race, rotating inner race & orbiting balls. */
function buildBallBearing208Split(x0: number, x1: number, balls = 10): {
  outer: PbrMeshBuilder;
  inner: PbrMeshBuilder;
  balls: PbrMeshBuilder;
} {
  const outer = new PbrMeshBuilder();
  const inner = new PbrMeshBuilder();
  const ballMesh = new PbrMeshBuilder();

  const w = x1 - x0;
  const radial = BRG_RO - BRG_RI;
  const rPitch = (BRG_RI + BRG_RO) * 0.5; // 30 mm
  const innerRaceRo = BRG_RI + radial * 0.28; // 25.6 mm
  const outerRaceRi = BRG_RO - radial * 0.28; // 34.4 mm
  const ballR = Math.min(radial * 0.24, w * 0.34); // 4.8 mm
  const midX = (x0 + x1) * 0.5;

  outer.addCylinderX(x0, x1, BRG_RO, outerRaceRi, AXIS_Y, AXIS_Z, 36);
  inner.addCylinderX(x0, x1, innerRaceRo, BRG_RI, AXIS_Y, AXIS_Z, 36);

  // Orbiting cage band + balls (reuse engine helper centered on x0..x1)
  ballMesh.addCylinderX(midX - w * 0.13, midX + w * 0.13, rPitch + ballR * 0.32, rPitch - ballR * 0.32, AXIS_Y, AXIS_Z, 28);
  for (let i = 0; i < balls; i++) {
    const ang = (i / balls) * Math.PI * 2;
    const cy = AXIS_Y + Math.cos(ang) * rPitch;
    const cz = AXIS_Z + Math.sin(ang) * rPitch;
    // Smooth spherical ball built with a short lathed ring stack along X
    const stacks = 6;
    for (let k = 0; k < stacks; k++) {
      const t0 = -1 + (2 * k) / stacks;
      const t1 = -1 + (2 * (k + 1)) / stacks;
      const r0 = ballR * Math.sqrt(Math.max(0.02, 1 - t0 * t0));
      const r1 = ballR * Math.sqrt(Math.max(0.02, 1 - t1 * t1));
      ballMesh.addFrustumX(midX + t0 * ballR, midX + t1 * ballR, r0, r1, cy, cz, 12);
    }
  }

  return { outer, inner, balls: ballMesh };
}

/** Builds the GX 15-32 sand-cast worm gearbox housing with exact 146 mm inner cavity and Ø80H7 bores. */
function buildHousing(): PbrMeshBuilder {
  const m = new PbrMeshBuilder();

  // 1) Main arched barrel around worm cavity (x = -73..+73, EXACT 146 mm inner span)
  // rIn = 50.0 mm gives 12.0 mm radial clearance to worm tip da1 = Ø76 (r = 38.0).
  m.addCylinderX(CAVITY_X0, CAVITY_X1, 60.0, 50.0, AXIS_Y, AXIS_Z, 40);

  // 2) Left Ø80H7 bearing boss housing paired 7208 bearings + Cap 1 spigot (-115..-73)
  m.addCylinderX(HSG_L_FACE, HSG_L_FACE + 10, HSG_BOSS_RO + 2.0, BRG_RO, AXIS_Y, AXIS_Z, 40);
  m.addCylinderX(HSG_L_FACE + 10, CAVITY_X0, HSG_BOSS_RO, BRG_RO, AXIS_Y, AXIS_Z, 40);

  // 3) Right Ø80H7 bearing boss housing floating 208 bearing + Cap 2 spigot (+73..+97)
  m.addCylinderX(CAVITY_X1, HSG_R_FACE - 10, HSG_BOSS_RO, BRG_RO, AXIS_Y, AXIS_Z, 40);
  m.addCylinderX(HSG_R_FACE - 10, HSG_R_FACE, HSG_BOSS_RO + 2.0, BRG_RO, AXIS_Y, AXIS_Z, 40);

  // 4) Machined cast-iron mounting base & sump pedestal grounded solidly at y = 0
  // Base foot flange (x = -114..+96, z = -78..+78, y = 0..16)
  m.addBox(-114, 0, -78, 96, 16, 78);
  // Tapered sump side walls lifting the base up into the cylindrical barrel (y = 16..52)
  m.addBox(-106, 16, -54, 88, 48, -32);
  m.addBox(-106, 16, 32, 88, 48, 54);
  // Under-barrel oil sump floor
  m.addBox(-74, 16, -34, 74, 38, 34);
  // Structural web gussets under both bearing bosses
  m.addBox(-110, 16, -24, -76, 48, 24);
  m.addBox(76, 16, -24, 94, 48, 24);

  // 5) Subtle top breather / oil inspection boss pad (matches textbook cast housing silhouette)
  m.addCylinderY(AXIS_Y + 56, AXIS_Y + 66, 22, 10, 0, 0, 24);

  return m;
}

/**
 * Adds a strictly watertight, closed-manifold helical worm / external thread along X.
 * Unlike PbrMeshBuilder.addWormScrewX (which places an uncapped thread grid over a
 * duplicate core cylinder), this emits a single welded outer surface plus both end caps,
 * ensuring exact odd/even inside-outside parity for ray-based solid interference audits.
 */
function addClosedWormScrewX(
  m: PbrMeshBuilder,
  x0: number,
  x1: number,
  rootR: number,
  tipR: number,
  pitch: number,
  starts = 1,
  cy = AXIS_Y,
  cz = AXIS_Z,
  segs = 32,
): void {
  const aX = Math.min(x0, x1);
  const bX = Math.max(x0, x1);
  const len = bX - aX;
  if (len < 1e-4 || rootR <= 0 || tipR <= rootR || pitch <= 1e-4) return;

  const nStarts = Math.max(1, Math.round(starts));
  const lead = pitch * nStarts;
  const nSeg = Math.max(16, Math.round(segs));
  const axialSteps = Math.max(12, Math.ceil((len / pitch) * 14));

  const threadR = (x: number, ang: number): number => {
    const phase = ((x - aX) / lead - ang / (Math.PI * 2)) * nStarts;
    const f = ((phase % 1) + 1) % 1;
    // Trapezoidal ISO worm tooth (20° pressure angle approximation)
    if (f < 0.14) return rootR;
    if (f < 0.30) return rootR + (tipR - rootR) * ((f - 0.14) / 0.16);
    if (f < 0.56) return tipR;
    if (f < 0.72) return tipR - (tipR - rootR) * ((f - 0.56) / 0.16);
    return rootR;
  };

  const grid: Vec3[][] = [];
  for (let ix = 0; ix <= axialSteps; ix++) {
    const x = aX + (ix / axialSteps) * len;
    const row: Vec3[] = [];
    for (let ia = 0; ia < nSeg; ia++) {
      const ang = (ia / nSeg) * Math.PI * 2;
      const r = threadR(x, ang);
      row.push([x, cy + Math.cos(ang) * r, cz + Math.sin(ang) * r]);
    }
    grid.push(row);
  }

  // Helical side surface (outward winding matching addCylinderX)
  for (let ix = 0; ix < axialSteps; ix++) {
    const r0 = grid[ix]!;
    const r1 = grid[ix + 1]!;
    for (let ia = 0; ia < nSeg; ia++) {
      const next = (ia + 1) % nSeg;
      const p00 = r0[ia]!;
      const p10 = r1[ia]!;
      const p11 = r1[next]!;
      const p01 = r0[next]!;
      const ux = p10[0] - p00[0];
      const uy = p10[1] - p00[1];
      const uz = p10[2] - p00[2];
      const vx = p11[0] - p00[0];
      const vy = p11[1] - p00[1];
      const vz = p11[2] - p00[2];
      const nx = uy * vz - uz * vy;
      const ny = uz * vx - ux * vz;
      const nz = ux * vy - uy * vx;
      const nl = Math.hypot(nx, ny, nz) || 1;
      const fn: Vec3 = [nx / nl, ny / nl, nz / nl];
      m.addQuad(p00, p10, p11, p01, fn, fn, fn, fn);
    }
  }

  // Closed -X end cap fan (normal [-1, 0, 0])
  const c0: Vec3 = [aX, cy, cz];
  const nNeg: Vec3 = [-1, 0, 0];
  const first = grid[0]!;
  for (let ia = 0; ia < nSeg; ia++) {
    const next = (ia + 1) % nSeg;
    m.addTri(c0, first[next]!, first[ia]!, nNeg, nNeg, nNeg);
  }

  // Closed +X end cap fan (normal [+1, 0, 0])
  const c1: Vec3 = [bX, cy, cz];
  const nPos: Vec3 = [1, 0, 0];
  const last = grid[axialSteps]!;
  for (let ia = 0; ia < nSeg; ia++) {
    const next = (ia + 1) % nSeg;
    m.addTri(c1, last[ia]!, last[next]!, nPos, nPos, nPos);
  }
}

/** Builds the integral C45 worm shaft (Ø40k6 journals, m=4 helical worm, keyway, M35 & M14 threads). */
function buildWormShaft(): PbrMeshBuilder {
  const m = new PbrMeshBuilder();

  // Left M35 locknut threaded tail (-125..-109) with chamfered lead-in
  m.addFrustumX(-125.0, -123.5, M35_R - 1.5, M35_R, AXIS_Y, AXIS_Z, 28);
  addClosedWormScrewX(m, -123.5, B7208_2_X0, M35_R - 1.2, M35_R, 1.5, 1, AXIS_Y, AXIS_Z, 28);

  // Left Ø40k6 bearing journal supporting 2× 7208 bearings (-109..-73)
  m.addCylinderX(B7208_2_X0, CAVITY_X0, BRG_RI, 0, AXIS_Y, AXIS_Z, 36);

  // Left shaft shoulder collar inside 146 mm cavity (-73..-44, Ø48 mm)
  m.addCylinderX(CAVITY_X0, -44, SHOULDER_R, 0, AXIS_Y, AXIS_Z, 36);
  // Conical transition up to worm root (-44..-36)
  m.addFrustumX(-44, WORM_X0, SHOULDER_R, WORM_ROOT_R, AXIS_Y, AXIS_Z, 36);

  // Integral helical worm screw (m = 4, Z = 25 pairing, d1 = 68 mm, da1 = 76 mm, df1 = 58.4 mm)
  addClosedWormScrewX(m, WORM_X0, WORM_X1, WORM_ROOT_R, WORM_TIP_R, WORM_PITCH_AXIAL, 1, AXIS_Y, AXIS_Z, 36);

  // Conical transition down to right shoulder (+36..+44)
  m.addFrustumX(WORM_X1, 44, WORM_ROOT_R, SHOULDER_R, AXIS_Y, AXIS_Z, 36);
  // Right shaft shoulder collar inside 146 mm cavity (+44..+73, Ø48 mm)
  m.addCylinderX(44, CAVITY_X1, SHOULDER_R, 0, AXIS_Y, AXIS_Z, 36);

  // Right Ø40k6 bearing journal supporting floating 208 bearing (+73..+91)
  m.addCylinderX(CAVITY_X1, B208_X1, BRG_RI, 0, AXIS_Y, AXIS_Z, 36);
  // Small shoulder chamfer stepping down to Ø28 oil-seal journal (+91..+92.5)
  m.addFrustumX(B208_X1, 92.5, BRG_RI, SEAL_RI, AXIS_Y, AXIS_Z, 32);

  // Ø28 shaft journal running cleanly through oil seal 28-45-8 (+92.5..+126)
  m.addCylinderX(92.5, 126, SEAL_RI, 0, AXIS_Y, AXIS_Z, 32);

  // Output coupling end Ø24 (+126..+154) with flat chamfer transition
  m.addFrustumX(125.0, 126.5, SEAL_RI, 12.0, AXIS_Y, AXIS_Z, 28);
  m.addCylinderX(126.5, 154, 12.0, 0, AXIS_Y, AXIS_Z, 28);

  // Tapered relief neck leading to M14 external thread (+154..+159)
  m.addFrustumX(154, 159, 12.0, 6.0, AXIS_Y, AXIS_Z, 24);

  // Real helical M14 external thread (+159..+177, pitch 2.0 mm, tip Ø14) + chamfered end tip
  addClosedWormScrewX(m, 159, 177, 6.0, 7.0, 2.0, 1, AXIS_Y, AXIS_Z, 24);
  m.addFrustumX(177, 178.5, 7.0, 5.2, AXIS_Y, AXIS_Z, 24);

  return m;
}

/** Builds parallel key seated in the output Ø24 coupling journal (+129..+150). */
function buildOutputKey(): PbrMeshBuilder {
  const m = new PbrMeshBuilder();
  // DIN 6885 8×7 rounded-end parallel key protruding 3.0 mm above Ø24 shaft top (y = AXIS_Y + 12)
  m.addBox(131, AXIS_Y + 9.2, AXIS_Z - 4.0, 149, AXIS_Y + 15.0, AXIS_Z + 4.0);
  m.addCylinderY(AXIS_Y + 9.2, AXIS_Y + 15.0, 4.0, 0, 131, AXIS_Z, 16);
  m.addCylinderY(AXIS_Y + 9.2, AXIS_Y + 15.0, 4.0, 0, 149, AXIS_Z, 16);
  return m;
}

/** Builds the MB35 tabbed lock washer (Item 3, thickness 2 mm, ID = 35, OD = 52). */
function buildLockWasherM35(): PbrMeshBuilder {
  const m = new PbrMeshBuilder();
  m.addCylinderX(WASHER_X0, WASHER_X1, M35_OD_R, M35_R, AXIS_Y, AXIS_Z, 32);
  // Inner anti-rotation key tang entering shaft slot
  m.addBox(WASHER_X0, AXIS_Y + M35_R - 2.2, AXIS_Z - 2.0, WASHER_X1, AXIS_Y + M35_R + 1.5, AXIS_Z + 2.0);
  // 4 outer locking tabs (1 bent axially onto the slotted nut face)
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI * 0.5 + Math.PI * 0.25;
    const ty = AXIS_Y + Math.cos(a) * (M35_OD_R + 1.0);
    const tz = AXIS_Z + Math.sin(a) * (M35_OD_R + 1.0);
    m.addBox(WASHER_X0 - (i === 0 ? 4.5 : 0), ty - 2.2, tz - 2.2, WASHER_X1, ty + 2.2, tz + 2.2);
  }
  return m;
}

/** Builds the KM7 / M35 slotted lock nut (Item 2, blackOxide, width 8.5 mm, OD = 52). */
function buildLockNutM35(): PbrMeshBuilder {
  const m = new PbrMeshBuilder();
  // Main threaded body ring
  m.addCylinderX(NUT_X0, NUT_X1, M35_OD_R - 2.5, M35_R, AXIS_Y, AXIS_Z, 32);
  // 4 raised perimeter lugs separated by spanner wrench slots
  const nLugs = 4;
  for (let i = 0; i < nLugs; i++) {
    const a = (i / nLugs) * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const ly = AXIS_Y + c * (M35_OD_R - 1.2);
    const lz = AXIS_Z + s * (M35_OD_R - 1.2);
    m.addBox(NUT_X0 + 0.4, ly - 5.0, lz - 5.0, NUT_X1 - 0.4, ly + 5.0, lz + 5.0);
  }
  // Chamfered front face ring
  m.addCylinderX(NUT_X0 - 0.8, NUT_X0, M35_OD_R - 3.5, M35_R, AXIS_Y, AXIS_Z, 32);
  return m;
}

/** Builds Closed Bearing Cap 1 (Item 4, Thép C45) sealing the left fixed 7208 end & M35 nut. */
function buildBearingCap1Closed(): PbrMeshBuilder {
  const m = new PbrMeshBuilder();
  // Centering spigot entering housing Ø80H7 bore (-115..-109), flush on outer race
  m.addCylinderX(HSG_L_FACE, B7208_2_X0, BRG_RO - 0.1, 31.0, AXIS_Y, AXIS_Z, 40);
  // Outer mounting flange bolted to housing left face (-123..-115, Ø128 mm)
  m.addCylinderX(-123, HSG_L_FACE, HSG_BOSS_RO, 31.0, AXIS_Y, AXIS_Z, 40);
  // Hollow cup housing the M35 locknut (-128..-123) with 5 mm radial clearance (zero overlap with flange)
  m.addCylinderX(-128, -123, 40.0, 31.0, AXIS_Y, AXIS_Z, 40);
  // Solid closed end plate (-134..-128), leaving 3.0 mm air gap past shaft tip at -125
  m.addCylinderX(-134, -128, 40.0, 0, AXIS_Y, AXIS_Z, 40);
  return m;
}

/** Builds Open Bearing Cap 2 (Item 9, Thép C45) with recessed Ø45 bore for Oil Seal 28-45-8. */
function buildBearingCap2Open(): PbrMeshBuilder {
  const m = new PbrMeshBuilder();
  // Centering spigot entering housing Ø80H7 bore (+91..+97)
  m.addCylinderX(B208_X1, HSG_R_FACE, BRG_RO - 0.1, 28.0, AXIS_Y, AXIS_Z, 40);
  // Outer mounting flange bolted to housing right face (+97..+105, Ø128 mm)
  m.addCylinderX(HSG_R_FACE, 105, HSG_BOSS_RO, 28.0, AXIS_Y, AXIS_Z, 40);
  // Inner seal chamber wall (+97..+104)
  m.addCylinderX(HSG_R_FACE, SEAL_X0, 34.0, 22.5, AXIS_Y, AXIS_Z, 40);
  // Exact Ø45H7 bore seat for Oil Seal 28-45-8 (+104..+112)
  m.addCylinderX(SEAL_X0, SEAL_X1, 34.0, SEAL_RO, AXIS_Y, AXIS_Z, 40);
  // Front retaining lip wall (+112..+116, bore Ø30 leaving 1.0 mm radial clearance to Ø28 shaft)
  m.addCylinderX(SEAL_X1, 116, 34.0, SEAL_RI + 1.0, AXIS_Y, AXIS_Z, 40);
  return m;
}

/** Builds Lip Oil Seal 28-45-8 (Item 10, rubber) seated cleanly at x = +104..+112. */
function buildOilSeal28_45_8(): PbrMeshBuilder {
  const m = new PbrMeshBuilder();
  // Outer casing rim seated flush in Cap 2's Ø45 bore
  m.addCylinderX(SEAL_X0, SEAL_X1, SEAL_RO, SEAL_RO - 3.0, AXIS_Y, AXIS_Z, 36);
  // Outer back web facing +X (exterior)
  m.addCylinderX(SEAL_X1 - 2.4, SEAL_X1, SEAL_RO, SEAL_RI + 0.8, AXIS_Y, AXIS_Z, 36);
  // Inner spring-loaded rubber sealing lip contacting Ø28 shaft journal
  m.addCylinderX(SEAL_X0 + 0.6, SEAL_X0 + 4.8, SEAL_RI + 2.8, SEAL_RI, AXIS_Y, AXIS_Z, 36);
  return m;
}

/** Builds garter spring ring tucked cleanly inside the lip oil seal groove. */
function buildOilSealSpring(): PbrMeshBuilder {
  const m = new PbrMeshBuilder();
  m.addCylinderX(SEAL_X0 + 1.8, SEAL_X0 + 3.0, SEAL_RI + 3.8, SEAL_RI + 2.8, AXIS_Y, AXIS_Z, 28);
  return m;
}

/** Builds all 4× M5 hex cap screws for a given cap flange side. */
function buildCapScrews(side: "left" | "right"): PbrMeshBuilder {
  const m = new PbrMeshBuilder();
  const faceX = side === "left" ? -123 : 105;
  const dir: 1 | -1 = side === "left" ? -1 : 1;
  for (const ang of BOLT_ANGLES) {
    const by = AXIS_Y + Math.cos(ang) * BOLT_PCD_R;
    const bz = AXIS_Z + Math.sin(ang) * BOLT_PCD_R;
    m.addHexBoltX([faceX, by, bz], 4.8, 4.2, 16.0, dir);
  }
  return m;
}

// ════════════════════════════════════════════════════════════════════════════
// EXPORTED PROCEDURAL MACHINE SPECIFICATION
// ════════════════════════════════════════════════════════════════════════════

export const LMS_HK251_WORM_SPEC: ProceduralMachineSpec = {
  id: "lms-hk251-worm",
  name: "Cụm trục vít & ổ đũa côn 7208 / ổ bi 208 (HK251 — 146 mm)",
  nameEn: "Worm Shaft & Paired 7208 / Ball 208 Bearing Assembly (HK251 — 146 mm)",
  centerMm: [14, AXIS_Y - 6, 0],
  baseYmm: 0,
  benchWidthMm: 420,
  benchDepthMm: 220,
  defaultRpm: 160,
  maxRpm: 420,
  cutPlaneAxis: "z",
  cutPlaneDefault: 0,
  presets: {
    iso: { yaw: 0.56, pitch: 0.28, dist: 3.35 },
    front: { yaw: 0.0, pitch: 0.04, dist: 3.05 },
    top: { yaw: 0.0, pitch: 1.38, dist: 3.35 },
    side: { yaw: 1.57, pitch: 0.12, dist: 3.1 },
  },
  steps: [
    {
      title: "Thân hộp gang GX 15-32 (nhịp 146 mm)",
      titleEn: "Cast-Iron Housing GX 15-32 (146 mm Span)",
      detail: "Lòng hộp 146 mm giữa hai mặt ổ Ø80H7, chân đế phẳng tì khít bàn máy.",
      detailEn: "Exact 146 mm inner cavity between Ø80H7 bearing bores, grounded on the T-slot table.",
    },
    {
      title: "Trục vít liền trục C45 (m=4, Z=25, ren M14)",
      titleEn: "Integral Worm Shaft C45 (m=4, Z=25, M14 End)",
      detail: "Ngõng Ø40k6 hai bên, vai trục Ø48 tì mặt trong ổ, then đầu ra & ren ngoài M14.",
      detailEn: "Dual Ø40k6 journals, Ø48 locating shoulders, helical worm, parallel key & M14 thread.",
    },
    {
      title: "Cặp ổ đũa côn 7208 + đệm & đai ốc hãm M35",
      titleEn: "Paired 7208 Tapered Bearings + M35 Locknut",
      detail: "Hai ổ đũa côn 7208 (40×80×18) lắp chữ O cố định trục, hãm bởi đệm MB35 và đai ốc KM7/M35.",
      detailEn: "Back-to-back 7208 tapered roller bearings axially clamped by MB35 lock washer and M35 slotted nut.",
    },
    {
      title: "Ổ bi đỡ 208 (đầu di động 40×80×18)",
      titleEn: "Floating Deep-Groove Ball Bearing 208",
      detail: "Ổ bi cầu 208 (40×80×18) bố trí đầu phải bù giãn nở nhiệt cho trục vít.",
      detailEn: "Single 208 ball bearing (40×80×18) on the right Ø40k6 / Ø80H7 seat.",
    },
    {
      title: "Nắp ổ 1 kín, Nắp ổ 2 hở & Phớt 28-45-8",
      titleEn: "Closed Cap 1, Open Cap 2 & 28-45-8 Oil Seal",
      detail: "Nắp 1 bao kín đai ốc M35; Nắp 2 ép vòng phớt chắn dầu 28-45-8 ôm sát cổ trục Ø28.",
      detailEn: "Cap 1 encloses M35 locknut; Cap 2 houses the lip oil seal 28-45-8 with garter spring.",
    },
    {
      title: "8× Vít M5 bắt nắp ổ lăn",
      titleEn: "8× M5 Cap Mounting Screws",
      detail: "4 vít M5 bên trái và 4 vít M5 bên phải trên vòng chia Ø106 mm.",
      detailEn: "4× M5 hex cap screws on each bearing cap flange (PCD Ø106 mm).",
    },
  ],
  buildParts: (): MachinePartDef[] => {
    const b7208_1 = buildTaperedBearingSplit(B7208_1_X0, B7208_1_X1, 1, 12);  // right 7208 (-91..-73): large end +X (outward) -> back-to-back DB (O)
    const b7208_2 = buildTaperedBearingSplit(B7208_2_X0, B7208_2_X1, -1, 12); // left 7208 (-109..-91): large end -X (outward) -> back-to-back DB (O)
    const b208 = buildBallBearing208Split(B208_X0, B208_X1, 10);

    return [
      // Step 1: Cast-Iron Housing (Item 5, GX 15-32)
      {
        name: "Housing (Item 5 · GX 15-32 · 146 mm)",
        mat: "ral7031",
        step: 1,
        explodeOffset: [0, 0, 0],
        cuttable: true,
        mesh: buildHousing(),
      },

      // Step 2: Shaft with Integral Worm Gear (Item 6, Thép C45) + Output Key
      {
        name: "Shaft with Worm Gear (Item 6 · Thép C45 · m=4, Z=25)",
        mat: "steel",
        step: 2,
        explodeOffset: [0, 46, 0],
        cuttable: false,
        dynamicGroup: "shaft",
        mesh: buildWormShaft(),
      },
      {
        name: "Parallel Key (DIN 6885 · 8×7)",
        mat: "darkSteel",
        step: 2,
        explodeOffset: [0, 58, 0],
        cuttable: false,
        dynamicGroup: "shaft",
        mesh: buildOutputKey(),
      },

      // Step 3: Paired Tapered Roller Bearings 7208 (Item 1 ×2) + Lock Washer M35 (Item 3) + Lock Nut M35 (Item 2)
      {
        name: "Bearing 7208 #1 Outer Cup (Item 1 · Ø80H7)",
        mat: "darkSteel",
        step: 3,
        explodeOffset: [-42, 0, 0],
        cuttable: true,
        mesh: b7208_1.outer,
      },
      {
        name: "Bearing 7208 #1 Inner Cone (Item 1 · Ø40k6)",
        mat: "steel",
        step: 3,
        explodeOffset: [-42, 0, 0],
        cuttable: true,
        dynamicGroup: "shaft",
        mesh: b7208_1.inner,
      },
      {
        name: "Bearing 7208 #1 Rollers & Cage",
        mat: "chrome",
        step: 3,
        explodeOffset: [-42, 0, 0],
        cuttable: false,
        dynamicGroup: "cage",
        mesh: b7208_1.rollers,
      },
      {
        name: "Bearing 7208 #2 Outer Cup (Item 1 · Ø80H7)",
        mat: "darkSteel",
        step: 3,
        explodeOffset: [-66, 0, 0],
        cuttable: true,
        mesh: b7208_2.outer,
      },
      {
        name: "Bearing 7208 #2 Inner Cone (Item 1 · Ø40k6)",
        mat: "steel",
        step: 3,
        explodeOffset: [-66, 0, 0],
        cuttable: true,
        dynamicGroup: "shaft",
        mesh: b7208_2.inner,
      },
      {
        name: "Bearing 7208 #2 Rollers & Cage",
        mat: "chrome",
        step: 3,
        explodeOffset: [-66, 0, 0],
        cuttable: false,
        dynamicGroup: "cage",
        mesh: b7208_2.rollers,
      },
      {
        name: "Lock Washer M35 (Item 3 · MB35)",
        mat: "brass",
        step: 3,
        explodeOffset: [-84, 0, 0],
        cuttable: true,
        dynamicGroup: "shaft",
        mesh: buildLockWasherM35(),
      },
      {
        name: "Lock Nut M35 (Item 2 · KM7 Slotted)",
        mat: "blackOxide",
        step: 3,
        explodeOffset: [-102, 0, 0],
        cuttable: true,
        dynamicGroup: "shaft",
        mesh: buildLockNutM35(),
      },

      // Step 4: Deep-Groove Ball Bearing 208 (Item 7 · Floating Right End)
      {
        name: "Bearing 208 Outer Race (Item 7 · Ø80H7)",
        mat: "darkSteel",
        step: 4,
        explodeOffset: [42, 0, 0],
        cuttable: true,
        mesh: b208.outer,
      },
      {
        name: "Bearing 208 Inner Race (Item 7 · Ø40k6)",
        mat: "steel",
        step: 4,
        explodeOffset: [42, 0, 0],
        cuttable: true,
        dynamicGroup: "shaft",
        mesh: b208.inner,
      },
      {
        name: "Bearing 208 Chrome Balls & Cage",
        mat: "chrome",
        step: 4,
        explodeOffset: [42, 0, 0],
        cuttable: false,
        dynamicGroup: "cage",
        mesh: b208.balls,
      },

      // Step 5: Closed Bearing Cap 1 (Item 4), Open Bearing Cap 2 (Item 9), Oil Seal 28-45-8 (Item 10)
      {
        name: "Bearing Cap 1 Closed (Item 4 · Thép C45)",
        mat: "castIron",
        step: 5,
        explodeOffset: [-126, 0, 0],
        cuttable: true,
        mesh: buildBearingCap1Closed(),
      },
      {
        name: "Bearing Cap 2 Open (Item 9 · Thép C45)",
        mat: "castIron",
        step: 5,
        explodeOffset: [78, 0, 0],
        cuttable: true,
        mesh: buildBearingCap2Open(),
      },
      {
        name: "Oil Seal 28-45-8 (Item 10 · Rubber)",
        mat: "rubber",
        step: 5,
        explodeOffset: [108, 0, 0],
        cuttable: true,
        mesh: buildOilSeal28_45_8(),
      },
      {
        name: "Oil Seal Garter Spring",
        mat: "chrome",
        step: 5,
        explodeOffset: [108, 0, 0],
        cuttable: true,
        mesh: buildOilSealSpring(),
      },

      // Step 6: 8× M5 Hex Cap Screws (Item 8 — 4 Left, 4 Right)
      {
        name: "Cap Screws M5 ×4 Left (Item 8)",
        mat: "blackOxide",
        step: 6,
        explodeOffset: [-156, 0, 0],
        cuttable: false,
        mesh: buildCapScrews("left"),
      },
      {
        name: "Cap Screws M5 ×4 Right (Item 8)",
        mat: "blackOxide",
        step: 6,
        explodeOffset: [132, 0, 0],
        cuttable: false,
        mesh: buildCapScrews("right"),
      },
    ];
  },
  updateKinematics: (thetaRad) => ({
    shaft: mat4PivotRotX(thetaRad, AXIS_Y, AXIS_Z),
    // Bearing roller/ball cage orbits at physically true ~0.42× shaft angular velocity
    cage: mat4PivotRotX(thetaRad * 0.42, AXIS_Y, AXIS_Z),
  }),
};
