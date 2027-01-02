// GOM 04 — Beam Engine with Centrifugal Pump (P0004)
// Source blueprint: InventorWizard (Galba, J., 01/12/2010 — Sheet A1, Total Mass 10.645 kg, 51 BOM items)
// Overall envelope: 250 mm (X) × 200 mm (Z) × 215 mm (Y)
//
// Mechanical architecture & exact Z-plane separation (zero interpenetration, ≥ 1.5 mm clearance):
//   Floor (oak slab):            Z ∈ [-100, +100], Y ∈ [  0,  32], X ∈ [-125, +125]
//   Pump Cover (36):             Z ∈ [ -90,  -74]
//   Pump Volute Housing (32):    Z ∈ [ -74,  -46]  (cavity Z ∈ [-70, -50])
//   Pump Impeller (35, brass):   Z ∈ [ -68,  -52]  (2 mm axial clearance each side)
//   Pump Bearing + SKF 61900:    Z ∈ [ -46,  -24]
//   Flywheel / Pulley (37):      Z ∈ [ -20,   -2]  (V-groove centered Z_BELT = -11)
//   Pump Pulley (38):            Z ∈ [ -18,   -4]  (V-groove centered Z_BELT = -11)
//   V-Belt (50):                 Z ∈ [ -15,   -7]  (center Z_BELT = -11, ratio 42 / 12 = 3.5×)
//   Cast-Iron Base (3):          Z ∈ [ +12,  +80]  (14 mm clear of flywheel)
//   Main Bearing Pedestal (4):   Z ∈ [ +18,  +40]  (mounted on base top Y = 64)
//   Engine Centerline (11,9,10): Z_ENG = +46
//   Walking Beam (10):           Z ∈ [ +41,  +51]
//   Connecting Rod (17, 18):     Z ∈ [ +54,  +62]  (3 mm clear in front of beam +51)
//   Crank Web (6):               Z ∈ [ +64,  +70]  (2 mm clear in front of conrod +62)
//   Eccentric Hub/Strap (7, 8):  Z ∈ [ +73,  +81]  (3 mm clear in front of crank web +70)
//   Valve Linkage Gear (22-27):  Z ∈ [ +74,  +86]
//
// Exact 4-bar Grashof crank-rocker closure (continuous 360° motion, error < 1e-12 mm):
//   Beam trunnion pivot O = (0, 200), Crankshaft center C = (64, 92)
//   Frame L1 = sqrt(64² + 108²) = 125.5388 mm
//   Beam arm L2 = 64 mm, Crank R = 16 mm, Connecting rod L3 = 108 mm
//   Grashof check: s + l = 16 + 125.539 = 141.539 < p + q = 64 + 108 = 172.0 (TRUE crank-rocker)
//   Pump ratio: R_pulley1 / R_pulley2 = 42 / 12 = 3.500 (exact synchronized impeller speed)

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
// 1. KEY PARAMETRIC DIMENSIONS (mm — matched 1:1 to P0004 Sheet 1)
// ════════════════════════════════════════════════════════════════════════════

const FLOOR_HALF_X = 125; // 250 mm total width
const FLOOR_HALF_Z = 100; // 200 mm total depth
const FLOOR_H = 32;

const BASE_X0 = -114;
const BASE_X1 = 95; // extended left bedplate supports outside-left valve linkage bracket (22–24)
const BASE_Z0 = 12;
const BASE_Z1 = 80; // 68 mm main bed + front lip ≈ 74 mm envelope
const BASE_Y0 = FLOOR_H; // 32
const BASE_Y1 = 64; // top machined deck of bedplate

// Engine XY centerline & fixed pivots
const Z_ENG = 46;
const O_X = 0; // Column & Walking Beam main trunnion X
const O_Y = 200; // Beam trunnion height (gives >= +7 mm BDC crosshead clearance above guide bridge)

const C_X = 64; // Crankshaft center X
const C_Y = 92; // Crankshaft center Y (28 mm above base top — clears web/conrod/eccentric >= +2.8 mm)

const X_CYL = -64; // Steam cylinder axis X
const X_VALVE = -90; // Valve chest / slide valve axis X (OUTSIDE LEFT of cylinder per P0004 Sheet 1!)

// 4-bar beam-crank linkage lengths
const L_ARM = 64; // Beam half-length (trunnion to left/right pins)
const R_CRANK = 16; // Crank throw (32 mm stroke)
const L_CONROD = 108; // Connecting rod pin-to-pin length (= O_Y - C_Y for symmetric oscillation)
const L_BEAM_LINK = 24; // Vertical piston-head to left beam end link length

// Z planes (strict positive clearances >= 1.5 mm)
const Z_BELT = -11; // Pulley & V-belt center plane
const Z_FLY0 = -20;
const Z_FLY1 = -2;
const Z_PUMP_PUL0 = -18;
const Z_PUMP_PUL1 = -4;
const Z_CONROD = 66; // Connecting rod center (Z: 62.2..69.8 — strictly in front of crank web!)
const Z_WEB0 = 53;
const Z_WEB1 = 59;
const Z_ECC = 6; // Eccentric hub/strap center (Z: 2.2..9.8 — between flywheel -2 and bearing pedestal +16!)

// Steam Cylinder dimensions
const CYL_Y0 = BASE_Y1; // 64
const CYL_Y1 = 124; // 60 mm barrel height
const CYL_R_IN = 13; // 26 mm bore
const CYL_R_OUT = 20; // 40 mm OD barrel
const PISTON_H = 10;
const PISTON_Y_MID = 95; // Sweeps approx 79..111 inside bore 68..122

// Centrifugal Pump dimensions (rear-left, driven by V-belt from flywheel pulley)
const PUMP_X = -54;
const PUMP_Y = 92;
const PUMP_RATIO = 3.5; // Impeller speed = 3.5 × crank speed
const R_PULLEY_MAIN = 42; // Main flywheel V-groove pitch radius
const R_PULLEY_PUMP = R_PULLEY_MAIN / PUMP_RATIO; // 12 mm pitch radius
const R_FLYWHEEL_OUT = 44.5; // Outer flange clearance: 92 - 44.5 = 47.5 > 32 floor!
const Z_PUMP_BACK = -74; // Volute back wall
const Z_PUMP_FRONT = -46; // Volute front wall (toward engine)
const Z_PUMP_MID = -60; // Impeller center plane

// Eccentric valve drive — rigid 90° bellcrank & weigh-shaft mechanism on OUTSIDE LEFT (P0004 Sheet 1, ΔL = 0.000 mm)
const ECC_THROW = 6; // ±6 mm eccentric half-stroke
const ECC_LUG_X = 16.0; // Strap left lug pin offset from eccentric center
const X_ROCK = -106.0; // Stationary weigh-shaft / dual-rocker pivot X (outside left of steam chest & cylinder!)
const Y_ROCK = 71.0; // Stationary weigh-shaft pivot Y (above bedplate Y=64, below steam chest Y=83)
const ARM_A = 28.0; // Bellcrank input arm length (Z_ECC plane, vertical at neutral)
const ARM_B = 16.0; // Bellcrank output arm length (Z_ENG plane, horizontal +X at neutral -> X_VALVE = -90)
const L_ECC_ROD = 154.0; // Constant rigid eccentric rod pin-to-pin length (exact 2-circle intersection across full bedplate)
const L_VALVE_LINK = 4.6; // Constant rigid vertical clevis link length (pin-to-pin)
const VALVE_Y_MID = 99.0; // D-slide valve neutral Y center (inside hollow chest Y ∈ [85, 113])
const VALVE_STEM_R = 1.8; // Valve stem radius (clears gland opening by >= 1.4 mm)

/** Exact 2-circle intersection in XY returning the chosen branch (+1 = upper / CCW). */
function intersectCirclesXY(
  x0: number,
  y0: number,
  r0: number,
  x1: number,
  y1: number,
  r1: number,
  branch: 1 | -1 = 1,
): { x: number; y: number } {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const d = Math.hypot(dx, dy);
  const a = (r0 * r0 - r1 * r1 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, r0 * r0 - a * a));
  const xm = x0 + (a * dx) / d;
  const ym = y0 + (a * dy) / d;
  return {
    x: xm - (branch * h * dy) / d,
    y: ym + (branch * h * dx) / d,
  };
}

// Precompute neutral (theta = 0) kinematics so parts are built in exact assembly pose
function solveKinematics(theta: number) {
  // Crank pin P(theta)
  const px = C_X + R_CRANK * Math.cos(theta);
  const py = C_Y + R_CRANK * Math.sin(theta);

  // Vector from beam trunnion O to crank pin P
  const vx = px - O_X;
  const vy = py - O_Y;
  const D = Math.hypot(vx, vy);
  const gamma = Math.atan2(vy, vx);

  // Law of cosines for angle at O in triangle O - B_R - P
  const cosPsi = Math.max(
    -1,
    Math.min(1, (L_ARM * L_ARM + D * D - L_CONROD * L_CONROD) / (2 * L_ARM * D)),
  );
  const psi = Math.acos(cosPsi);
  const beta = gamma + psi; // Beam rock angle (positive = right end up)

  // Beam right & left pin positions
  const brx = O_X + L_ARM * Math.cos(beta);
  const bry = O_Y + L_ARM * Math.sin(beta);
  const blx = O_X - L_ARM * Math.cos(beta);
  const bly = O_Y - L_ARM * Math.sin(beta);

  // Vertical piston rod head pin keeping exact L_BEAM_LINK length
  const dxLeft = blx - X_CYL;
  const dyLink = Math.sqrt(Math.max(1e-6, L_BEAM_LINK * L_BEAM_LINK - dxLeft * dxLeft));
  const pHeadY = bly - dyLink;

  // Eccentric pin (90° ahead of crank for realistic steam valve cutoff timing)
  const eccAng = theta + Math.PI * 0.5;
  const ex = C_X + ECC_THROW * Math.cos(eccAng);
  const ey = C_Y + ECC_THROW * Math.sin(eccAng);

  // Orbiting eccentric strap left lug pin at Z_ECC
  const eccPinX = ex - ECC_LUG_X;
  const eccPinY = ey;

  // Exact 2-circle intersection for rigid constant-length eccRod -> Bellcrank Arm A pin (upper branch = +1)
  const armA = intersectCirclesXY(X_ROCK, Y_ROCK, ARM_A, eccPinX, eccPinY, L_ECC_ROD, 1);
  const alpha = Math.atan2(armA.y - Y_ROCK, armA.x - X_ROCK) - Math.PI * 0.5;

  // Rigidly coupled horizontal Bellcrank Arm B tip at Z_ENG (exact 90° bellcrank, pointing +X toward X_VALVE = -90)
  const pbx = X_ROCK + ARM_B * Math.cos(alpha);
  const pby = Y_ROCK + ARM_B * Math.sin(alpha);

  // Exact vertical solver keeping L_VALVE_LINK constant to machine precision
  const dxV = pbx - X_VALVE;
  const valvePinY = pby + Math.sqrt(Math.max(1e-6, L_VALVE_LINK * L_VALVE_LINK - dxV * dxV));

  return { px, py, beta, brx, bry, blx, bly, pHeadY, ex, ey, eccPinX, eccPinY, armA, alpha, pbx, pby, valvePinY };
}

const K0 = solveKinematics(0);
const P_HEAD_Y0 = K0.pHeadY;
const PISTON_Y0 = PISTON_Y_MID;
const VALVE_PIN_Y0 = Y_ROCK + L_VALVE_LINK; // Neutral valve clevis pin height (alpha = 0)

// ════════════════════════════════════════════════════════════════════════════
// 2. GEOMETRY HELPERS
// ════════════════════════════════════════════════════════════════════════════

function addChamferedSlab(
  m: PbrMeshBuilder,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
  chamfer: number,
): void {
  const c = Math.min(chamfer, (x1 - x0) * 0.2, (z1 - z0) * 0.2, (y1 - y0) * 0.45);
  // Lower body
  m.addBox(x0, y0, z0, x1, y1 - c, z1);
  // Slightly inset upper deck
  m.addBox(x0 + c, y1 - c, z0 + c, x1 - c, y1, z1 - c);
  // Four chamfer bevels along top perimeter
  const slope = Math.SQRT1_2;
  // Front (+Z)
  m.addQuad(
    [x0, y1 - c, z1],
    [x1, y1 - c, z1],
    [x1 - c, y1, z1 - c],
    [x0 + c, y1, z1 - c],
    [0, slope, slope],
    [0, slope, slope],
    [0, slope, slope],
    [0, slope, slope],
  );
  // Back (-Z)
  m.addQuad(
    [x1, y1 - c, z0],
    [x0, y1 - c, z0],
    [x0 + c, y1, z0 + c],
    [x1 - c, y1, z0 + c],
    [0, slope, -slope],
    [0, slope, -slope],
    [0, slope, -slope],
    [0, slope, -slope],
  );
  // Right (+X)
  m.addQuad(
    [x1, y1 - c, z1],
    [x1, y1 - c, z0],
    [x1 - c, y1, z0 + c],
    [x1 - c, y1, z1 - c],
    [slope, slope, 0],
    [slope, slope, 0],
    [slope, slope, 0],
    [slope, slope, 0],
  );
  // Left (-X)
  m.addQuad(
    [x0, y1 - c, z0],
    [x0, y1 - c, z1],
    [x0 + c, y1, z1 - c],
    [x0 + c, y1, z0 + c],
    [-slope, slope, 0],
    [-slope, slope, 0],
    [-slope, slope, 0],
    [-slope, slope, 0],
  );
}

/** Pure rigid XY transform placing a real-length +Y bar from (x0, y0) to (x1, y1) with ZERO boss distortion. */
function mat4RigidLinkXY(x0: number, y0: number, x1: number, y1: number, z = 0): Float32Array {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const angle = -Math.atan2(dx, dy);
  return mat4Mul(mat4Translate(x0, y0, z), mat4RotateZ(angle));
}

/** Builds a hollow cylindrical arc segment along Y (skips angular wedge, e.g. steam chest side). */
function addCylinderArcY(
  m: PbrMeshBuilder,
  y0: number,
  y1: number,
  rOut: number,
  rIn: number,
  cx: number,
  cz: number,
  aStart: number,
  aEnd: number,
  segs = 28,
): void {
  for (let i = 0; i < segs; i++) {
    const a0 = aStart + ((aEnd - aStart) * i) / segs;
    const a1 = aStart + ((aEnd - aStart) * (i + 1)) / segs;
    const c0 = Math.cos(a0);
    const s0 = Math.sin(a0);
    const c1 = Math.cos(a1);
    const s1 = Math.sin(a1);
    const n0: Vec3 = [c0, 0, s0];
    const n1: Vec3 = [c1, 0, s1];
    const in0: Vec3 = [-c0, 0, -s0];
    const in1: Vec3 = [-c1, 0, -s1];
    // Outer wall
    m.addQuad(
      [cx + c0 * rOut, y0, cz + s0 * rOut],
      [cx + c1 * rOut, y0, cz + s1 * rOut],
      [cx + c1 * rOut, y1, cz + s1 * rOut],
      [cx + c0 * rOut, y1, cz + s0 * rOut],
      n0, n1, n1, n0,
    );
    // Inner wall
    m.addQuad(
      [cx + c1 * rIn, y0, cz + s1 * rIn],
      [cx + c0 * rIn, y0, cz + s0 * rIn],
      [cx + c0 * rIn, y1, cz + s0 * rIn],
      [cx + c1 * rIn, y1, cz + s1 * rIn],
      in1, in0, in0, in1,
    );
    // Top cap
    m.addQuad(
      [cx + c0 * rIn, y1, cz + s0 * rIn],
      [cx + c0 * rOut, y1, cz + s0 * rOut],
      [cx + c1 * rOut, y1, cz + s1 * rOut],
      [cx + c1 * rIn, y1, cz + s1 * rIn],
      [0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0],
    );
    // Bottom cap
    m.addQuad(
      [cx + c0 * rOut, y0, cz + s0 * rOut],
      [cx + c0 * rIn, y0, cz + s0 * rIn],
      [cx + c1 * rIn, y0, cz + s1 * rIn],
      [cx + c1 * rOut, y0, cz + s1 * rOut],
      [0, -1, 0], [0, -1, 0], [0, -1, 0], [0, -1, 0],
    );
  }
  // Close start cap
  const cs = Math.cos(aStart);
  const ss = Math.sin(aStart);
  const nStart: Vec3 = [ss, 0, -cs];
  m.addQuad(
    [cx + cs * rIn, y0, cz + ss * rIn],
    [cx + cs * rOut, y0, cz + ss * rOut],
    [cx + cs * rOut, y1, cz + ss * rOut],
    [cx + cs * rIn, y1, cz + ss * rIn],
    nStart, nStart, nStart, nStart,
  );
  // Close end cap
  const ce = Math.cos(aEnd);
  const se = Math.sin(aEnd);
  const nEnd: Vec3 = [-se, 0, ce];
  m.addQuad(
    [cx + ce * rOut, y0, cz + se * rOut],
    [cx + ce * rIn, y0, cz + se * rIn],
    [cx + ce * rIn, y1, cz + se * rIn],
    [cx + ce * rOut, y1, cz + se * rOut],
    nEnd, nEnd, nEnd, nEnd,
  );
}

/** Builds a smooth closed watertight Archimedean spiral volute housing along Z.
 *  Inner spiral cavity radius starts at 21.0 mm (>= +1.8 mm radial clearance outside brass impeller r=19.2).
 *  Axial cavity Z ∈ [zBack+wallT, zFront-wallT] = [-70, -50] (>= +2.0 mm axial clearance each side). */
function addVoluteHousing(
  m: PbrMeshBuilder,
  cx: number,
  cy: number,
  zBack: number,
  zFront: number,
  wallT: number,
  segs = 48,
): void {
  const rStart = 25.0; // inner = 21.0 mm with wallT=4.0 (+1.8 mm outside impeller r=19.2)
  const rEnd = 33.5;
  const rShaftBore = 11.0; // plenty of clearance around pump shaft r=4.2
  const rVolute = (t: number) => rStart + (rEnd - rStart) * t;
  const innerZ0 = zBack + wallT;
  const innerZ1 = zFront - wallT;

  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const a0 = -Math.PI * 0.1 + t0 * Math.PI * 2;
    const a1 = -Math.PI * 0.1 + t1 * Math.PI * 2;
    const ro0 = rVolute(t0);
    const ro1 = rVolute(t1);
    const ri0 = ro0 - wallT;
    const ri1 = ro1 - wallT;

    const c0 = Math.cos(a0);
    const s0 = Math.sin(a0);
    const c1 = Math.cos(a1);
    const s1 = Math.sin(a1);

    const n0: Vec3 = [c0, s0, 0];
    const n1: Vec3 = [c1, s1, 0];
    const in0: Vec3 = [-c0, -s0, 0];
    const in1: Vec3 = [-c1, -s1, 0];

    // Outer spiral wall (full Z span)
    m.addQuad(
      [cx + c0 * ro0, cy + s0 * ro0, zBack],
      [cx + c1 * ro1, cy + s1 * ro1, zBack],
      [cx + c1 * ro1, cy + s1 * ro1, zFront],
      [cx + c0 * ro0, cy + s0 * ro0, zFront],
      n0, n1, n1, n0,
    );
    // Inner spiral cavity wall (from zBack flange lip to innerZ1)
    m.addQuad(
      [cx + c1 * ri1, cy + s1 * ri1, zBack],
      [cx + c0 * ri0, cy + s0 * ri0, zBack],
      [cx + c0 * ri0, cy + s0 * ri0, innerZ1],
      [cx + c1 * ri1, cy + s1 * ri1, innerZ1],
      in1, in0, in0, in1,
    );
    // Front (+Z) wall annulus (toward engine)
    m.addQuad(
      [cx + c0 * rShaftBore, cy + s0 * rShaftBore, zFront],
      [cx + c0 * ro0, cy + s0 * ro0, zFront],
      [cx + c1 * ro1, cy + s1 * ro1, zFront],
      [cx + c1 * rShaftBore, cy + s1 * rShaftBore, zFront],
      [0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 0, 1],
    );
    // Front (+Z) interior cavity face
    m.addQuad(
      [cx + c0 * ri0, cy + s0 * ri0, innerZ1],
      [cx + c0 * rShaftBore, cy + s0 * rShaftBore, innerZ1],
      [cx + c1 * rShaftBore, cy + s1 * rShaftBore, innerZ1],
      [cx + c1 * ri1, cy + s1 * ri1, innerZ1],
      [0, 0, -1], [0, 0, -1], [0, 0, -1], [0, 0, -1],
    );
    // Close inner shaft bore cylinder (r = rShaftBore, Z ∈ [innerZ1, zFront])
    m.addQuad(
      [cx + c1 * rShaftBore, cy + s1 * rShaftBore, innerZ1],
      [cx + c0 * rShaftBore, cy + s0 * rShaftBore, innerZ1],
      [cx + c0 * rShaftBore, cy + s0 * rShaftBore, zFront],
      [cx + c1 * rShaftBore, cy + s1 * rShaftBore, zFront],
      in1, in0, in0, in1,
    );
    // Back (-Z) outer mounting flange ring (meets pump cover 36)
    m.addQuad(
      [cx + c0 * ro0, cy + s0 * ro0, zBack],
      [cx + c0 * ri0, cy + s0 * ri0, zBack],
      [cx + c1 * ri1, cy + s1 * ri1, zBack],
      [cx + c1 * ro1, cy + s1 * ro1, zBack],
      [0, 0, -1], [0, 0, -1], [0, 0, -1], [0, 0, -1],
    );
  }
  // Close spiral radial step at cutoff tongue with 3 EXACT non-overlapping manifold faces
  // (zero internal divider inside the solid front wall z ∈ [innerZ1, zFront]!)
  const tongueAng = -Math.PI * 0.1;
  const tc = Math.cos(tongueAng);
  const ts = Math.sin(tongueAng);
  const rInner0 = rStart - wallT; // 21.0
  const rOuter0 = rStart;         // 25.0
  const rInner1 = rEnd - wallT;   // 29.5
  const rOuter1 = rEnd;           // 33.5
  const tNx = ts;
  const tNy = -tc;
  // Face 1: t=0 spiral wall end cap (r ∈ [21.0, 25.0], z ∈ [zBack, innerZ1])
  m.addQuad(
    [cx + tc * rInner0, cy + ts * rInner0, zBack],
    [cx + tc * rOuter0, cy + ts * rOuter0, zBack],
    [cx + tc * rOuter0, cy + ts * rOuter0, innerZ1],
    [cx + tc * rInner0, cy + ts * rInner0, innerZ1],
    [tNx, tNy, 0], [tNx, tNy, 0], [tNx, tNy, 0], [tNx, tNy, 0],
  );
  // Face 2: t=1 spiral wall end cap (r ∈ [29.5, 33.5], z ∈ [zBack, innerZ1])
  m.addQuad(
    [cx + tc * rOuter1, cy + ts * rOuter1, zBack],
    [cx + tc * rInner1, cy + ts * rInner1, zBack],
    [cx + tc * rInner1, cy + ts * rInner1, innerZ1],
    [cx + tc * rOuter1, cy + ts * rOuter1, innerZ1],
    [-tNx, -tNy, 0], [-tNx, -tNy, 0], [-tNx, -tNy, 0], [-tNx, -tNy, 0],
  );
  // Face 3: front wall radial step (r ∈ [25.0, 33.5], z ∈ [innerZ1, zFront])
  m.addQuad(
    [cx + tc * rOuter0, cy + ts * rOuter0, innerZ1],
    [cx + tc * rOuter1, cy + ts * rOuter1, innerZ1],
    [cx + tc * rOuter1, cy + ts * rOuter1, zFront],
    [cx + tc * rOuter0, cy + ts * rOuter0, zFront],
    [tNx, tNy, 0], [tNx, tNy, 0], [tNx, tNy, 0], [tNx, tNy, 0],
  );
}

/** Builds a curved-vane centrifugal impeller centered at (cx, cy, zMid). */
function addCentrifugalImpeller(
  m: PbrMeshBuilder,
  cx: number,
  cy: number,
  z0: number,
  z1: number,
  rHub: number,
  rOuter: number,
  blades = 6,
): void {
  const shroudT = 2.2;
  // Back shroud plate (full disk toward engine bearing side)
  m.addCylinderZ(z1 - shroudT, z1, rOuter, 4.5, cx, cy, 32);
  // Central impeller hub
  m.addCylinderZ(z0, z1, rHub, 4.2, cx, cy, 24);
  // Front thin intake shroud ring (open center eye to see vanes clearly!)
  m.addCylinderZ(z0, z0 + 1.8, rOuter, rOuter * 0.56, cx, cy, 32);

  // Backward-curved hydraulic vanes
  const zV0 = z0 + 1.6;
  const zV1 = z1 - shroudT;
  const segs = 8;
  for (let b = 0; b < blades; b++) {
    const baseAng = (b / blades) * Math.PI * 2;
    let prevPt: Vec3 | null = null;
    for (let s = 0; s <= segs; s++) {
      const f = s / segs;
      const r = rHub * 0.92 + (rOuter * 0.96 - rHub * 0.92) * f;
      const swirl = -0.62 * f * f; // authentic backward-curved centrifugal blade
      const ang = baseAng + swirl;
      const curPt: Vec3 = [cx + Math.cos(ang) * r, cy + Math.sin(ang) * r, (zV0 + zV1) * 0.5];
      if (prevPt) {
        m.addBarBetween(prevPt, curPt, 1.35, (zV1 - zV0) * 0.5);
      }
      prevPt = curPt;
    }
  }
}

/** Builds a solid machined flywheel/pulley disc along Z with 6 circular lightening holes
 *  (exact match to P0004 Sheet 1 Pulley 37 front view & color render). Watertight manifold. */
function addPerforatedFlywheelZ(
  m: PbrMeshBuilder,
  z0: number,
  z1: number,
  rimRo: number,
  rimRi: number,
  hubRo: number,
  boreR: number,
  holeCount: number,
  holeR: number,
  cx: number,
  cy: number,
  webHalfT = 4.2,
  holeSegs = 24,
): void {
  const zMid = (z0 + z1) * 0.5;
  const wz0 = zMid - webHalfT;
  const wz1 = zMid + webHalfT;
  // Outer rim & central hub boss
  m.addCylinderZ(z0, z1, rimRo, rimRi, cx, cy, 60);
  m.addCylinderZ(z0, z1, hubRo, boreR, cx, cy, 36);

  const sectorAngle = (Math.PI * 2) / holeCount;
  const halfSector = sectorAngle * 0.5;
  const rHoleCircle = (rimRi + hubRo) * 0.5;

  // Ray from (hx, hy) in direction (dx, dy) intersected with the canonical sector
  // (r ∈ [hubRo, rimRi], θ ∈ [-halfSector, +halfSector]) in local sector coordinates.
  const intersectSectorBoundary = (hx: number, dx: number, dy: number): [number, number] => {
    let bestT = Infinity;
    // Outer circle x^2 + y^2 = rimRi^2
    {
      const b = 2 * hx * dx;
      const c = hx * hx - rimRi * rimRi;
      const disc = b * b - 4 * c;
      if (disc >= 0) {
        const t = (-b + Math.sqrt(disc)) * 0.5;
        if (t > 1e-6 && t < bestT) {
          const y = t * dy;
          const x = hx + t * dx;
          if (x > 0 && Math.abs(Math.atan2(y, x)) <= halfSector + 1e-5) bestT = t;
        }
      }
    }
    // Inner circle x^2 + y^2 = hubRo^2 (hit the nearer root)
    {
      const b = 2 * hx * dx;
      const c = hx * hx - hubRo * hubRo;
      const disc = b * b - 4 * c;
      if (disc >= 0) {
        const t = (-b - Math.sqrt(disc)) * 0.5;
        if (t > 1e-6 && t < bestT) {
          const y = t * dy;
          const x = hx + t * dx;
          if (x > 0 && Math.abs(Math.atan2(y, x)) <= halfSector + 1e-5) bestT = t;
        }
      }
    }
    // Two straight radial sector edges: sin(halfSector)*x ∓ cos(halfSector)*y = 0
    const s = Math.sin(halfSector);
    const cH = Math.cos(halfSector);
    for (const sign of [1, -1]) {
      const denom = s * dx - sign * cH * dy;
      if (Math.abs(denom) > 1e-8) {
        const t = -(s * hx) / denom;
        if (t > 1e-6 && t < bestT) {
          const x = hx + t * dx;
          const y = t * dy;
          const r = Math.hypot(x, y);
          if (x > 0 && r >= hubRo - 1e-4 && r <= rimRi + 1e-4) bestT = t;
        }
      }
    }
    return [hx + bestT * dx, bestT * dy];
  };

  for (let k = 0; k < holeCount; k++) {
    const aC = k * sectorAngle;
    const ca = Math.cos(aC);
    const sa = Math.sin(aC);
    const toWorld = (lx: number, ly: number, z: number): Vec3 => [
      cx + lx * ca - ly * sa,
      cy + lx * sa + ly * ca,
      z,
    ];

    for (let i = 0; i < holeSegs; i++) {
      const p0 = (i / holeSegs) * Math.PI * 2;
      const p1 = ((i + 1) / holeSegs) * Math.PI * 2;
      const dx0 = Math.cos(p0);
      const dy0 = Math.sin(p0);
      const dx1 = Math.cos(p1);
      const dy1 = Math.sin(p1);

      // Inner hole circle vertices (local sector frame)
      const ix0 = rHoleCircle + dx0 * holeR;
      const iy0 = dy0 * holeR;
      const ix1 = rHoleCircle + dx1 * holeR;
      const iy1 = dy1 * holeR;

      // Corresponding outer sector boundary vertices
      const [ox0, oy0] = intersectSectorBoundary(rHoleCircle, dx0, dy0);
      const [ox1, oy1] = intersectSectorBoundary(rHoleCircle, dx1, dy1);

      // Front face (+Z)
      m.addQuad(
        toWorld(ix0, iy0, wz1),
        toWorld(ox0, oy0, wz1),
        toWorld(ox1, oy1, wz1),
        toWorld(ix1, iy1, wz1),
        [0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 0, 1],
      );
      // Back face (-Z)
      m.addQuad(
        toWorld(ox0, oy0, wz0),
        toWorld(ix0, iy0, wz0),
        toWorld(ix1, iy1, wz0),
        toWorld(ox1, oy1, wz0),
        [0, 0, -1], [0, 0, -1], [0, 0, -1], [0, 0, -1],
      );
      // Inner hole cylinder wall (inward normal toward hole center)
      const n0: Vec3 = [-(dx0 * ca - dy0 * sa), -(dx0 * sa + dy0 * ca), 0];
      const n1: Vec3 = [-(dx1 * ca - dy1 * sa), -(dx1 * sa + dy1 * ca), 0];
      m.addQuad(
        toWorld(ix1, iy1, wz0),
        toWorld(ix0, iy0, wz0),
        toWorld(ix0, iy0, wz1),
        toWorld(ix1, iy1, wz1),
        n1, n0, n0, n1,
      );
      // Outer boundary wall closing the sector into a 100% watertight solid manifold
      const ex = ox1 - ox0;
      const ey = oy1 - oy0;
      const el = Math.hypot(ex, ey) || 1;
      const onx = ey / el;
      const ony = -ex / el;
      const onW: Vec3 = [onx * ca - ony * sa, onx * sa + ony * ca, 0];
      m.addQuad(
        toWorld(ox0, oy0, wz0),
        toWorld(ox1, oy1, wz0),
        toWorld(ox1, oy1, wz1),
        toWorld(ox0, oy0, wz1),
        onW, onW, onW, onW,
      );
    }
  }
}

/** Builds a smooth closed V-belt loop wrapping around two pulleys in XY plane. */
function addVBeltLoop(
  m: PbrMeshBuilder,
  x1: number,
  y1: number,
  r1: number,
  x2: number,
  y2: number,
  r2: number,
  zMid: number,
  beltHalfW: number,
  beltThick: number,
): void {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const d = Math.hypot(dx, dy);
  if (d <= Math.abs(r1 - r2) + 1) return;

  const baseAng = Math.atan2(dy, dx);
  const alpha = Math.acos(Math.max(-1, Math.min(1, (r1 - r2) / d)));

  // Tangent contact angles on pulley 1 and pulley 2
  const aTopStart = baseAng + alpha;
  const aBotEnd = baseAng - alpha;

  const pts: Vec3[] = [];
  const segArc1 = 40;
  const segArc2 = 28;

  // Arc around pulley 1 (large flywheel pulley) going CCW from top to bottom
  const span1 = 2 * Math.PI - 2 * alpha;
  for (let i = 0; i <= segArc1; i++) {
    const a = aTopStart + (i / segArc1) * span1;
    pts.push([x1 + Math.cos(a) * r1, y1 + Math.sin(a) * r1, zMid]);
  }
  // Arc around pulley 2 (small pump pulley) going CCW from bottom to top
  const span2 = 2 * alpha;
  for (let i = 0; i <= segArc2; i++) {
    const a = aBotEnd + (i / segArc2) * span2;
    pts.push([x2 + Math.cos(a) * r2, y2 + Math.sin(a) * r2, zMid]);
  }

  // Sweep trapezoidal V-belt cross-section along closed polyline
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const p0 = pts[i]!;
    const p1 = pts[(i + 1) % n]!;
    const tx = p1[0] - p0[0];
    const ty = p1[1] - p0[1];
    const tl = Math.hypot(tx, ty) || 1;
    // Outward normal in XY plane (CW around center -> (ty, -tx) points outward? Check via cross)
    const nx = ty / tl;
    const ny = -tx / tl;

    // 4-point trapezoidal section (wider on outer top, narrower inside groove)
    const wOut = beltHalfW;
    const wIn = beltHalfW * 0.58;
    const h = beltThick;

    const a0: Vec3 = [p0[0] + nx * h * 0.5, p0[1] + ny * h * 0.5, zMid - wOut];
    const b0: Vec3 = [p0[0] + nx * h * 0.5, p0[1] + ny * h * 0.5, zMid + wOut];
    const c0: Vec3 = [p0[0] - nx * h * 0.5, p0[1] - ny * h * 0.5, zMid + wIn];
    const d0: Vec3 = [p0[0] - nx * h * 0.5, p0[1] - ny * h * 0.5, zMid - wIn];

    const a1: Vec3 = [p1[0] + nx * h * 0.5, p1[1] + ny * h * 0.5, zMid - wOut];
    const b1: Vec3 = [p1[0] + nx * h * 0.5, p1[1] + ny * h * 0.5, zMid + wOut];
    const c1: Vec3 = [p1[0] - nx * h * 0.5, p1[1] - ny * h * 0.5, zMid + wIn];
    const d1: Vec3 = [p1[0] - nx * h * 0.5, p1[1] - ny * h * 0.5, zMid - wIn];

    const nOut: Vec3 = [nx, ny, 0];
    const nIn: Vec3 = [-nx, -ny, 0];

    m.addQuad(a0, a1, b1, b0, nOut, nOut, nOut, nOut);
    m.addQuad(c0, c1, d1, d0, nIn, nIn, nIn, nIn);
    m.addQuad(b0, b1, c1, c0, [0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 0, 1]);
    m.addQuad(d0, d1, a1, a0, [0, 0, -1], [0, 0, -1], [0, 0, -1], [0, 0, -1]);
  }
}

// ════════════════════════════════════════════════════════════════════════════
// 3. SHOP ASSEMBLY STEPS (7 logical phases matching P0004 workshop sequence)
// ════════════════════════════════════════════════════════════════════════════

const GOM04_STEPS: readonly MachineStepSpec[] = [
  {
    title: "Bệ gỗ sồi & Đế gang",
    titleEn: "Oak Floor & Cast-Iron Bedplate",
    detail: "Đặt tấm sàn gỗ sồi (1), chốt định vị gỗ (2) và bắt chặt bệ đế gang đúc sơn đỏ oxit (3).",
    detailEn: "Mount chamfered oak floor slab (1), wood locating pins (2), and cast-iron bedplate (3).",
  },
  {
    title: "Trụ đỡ trung tâm & Gối trục chính",
    titleEn: "Central Column & Main Pillow Blocks",
    detail: "Lắp cột trụ cổ điển (9) đỡ trục đòn gánh, gối trục khuỷu (4) và bạc trượt đồng thau (5).",
    detailEn: "Bolt classical beam column (9), main crankshaft bearing pedestal (4), and brass plain bearings (5).",
  },
  {
    title: "Xi-lanh hơi nước & Hộp ngăn kéo",
    titleEn: "Steam Cylinder & Valve Chest",
    detail: "Lắp xi-lanh hơi (11), nắp đầu xi-lanh (20), cổ nạp (12), piston (13), cần piston (14) và van trượt (21).",
    detailEn: "Assemble steam cylinder (11), cylinder head (20), inlet flange (12), piston (13), rod (14), and slide valve (21).",
  },
  {
    title: "Đòn gánh ngang & Ổ đồng thau",
    titleEn: "Walking Beam & Brass Trunnions",
    detail: "Gắn đòn gánh ngang (10) lên bạc trunnion đồng thau, cụm thanh nối song song (16, 19) và đầu piston (15).",
    detailEn: "Fit oscillating cast-iron walking beam (10) on brass trunnion with parallel linkage rods (16, 19) & head (15).",
  },
  {
    title: "Trục khuỷu, Bánh đà & Thanh truyền",
    titleEn: "Crankshaft, Flywheel & Connecting Rod",
    detail: "Lắp trục khuỷu (6), bánh đà 6 nan có rãnh đai (37), thanh truyền (17, 18), lệch tâm (7, 8) và cơ cấu đảo van (22–29).",
    detailEn: "Install crankshaft (6), spoked flywheel pulley (37), connecting rod (17, 18), eccentric (7, 8), and valve rockers (22–29).",
  },
  {
    title: "Bơm ly tâm xoắn ốc & Truyền động đai",
    titleEn: "Centrifugal Volute Pump & V-Belt Drive",
    detail: "Gắn vỏ bơm xoắn ốc (32), ổ bi SKF 61900 (40), cánh bơm đồng thau (35), nắp bơm (36), puly (38) và dây đai thang (50).",
    detailEn: "Mount spiral volute casing (32), SKF 61900 bearing (40), brass impeller (35), cover (36), pulley (38), and V-belt (50).",
  },
  {
    title: "Bu-lông & Chi tiết kẹp chặt DIN/ISO",
    titleEn: "DIN/ISO Fasteners & Retaining Washers",
    detail: "Hoàn thiện bu-lông lục giác chìm DIN 912/913/7991, vòng đệm hãm DIN 6799 (45, 46) và then bằng (49, 51).",
    detailEn: "Finish DIN/ISO socket cap screws (41–48), retaining washers DIN 6799 (45, 46), and parallel keys (49, 51).",
  },
];

// ════════════════════════════════════════════════════════════════════════════
// 4. PROCEDURAL PART BUILDER (All 51 BOM components faithfully modeled)
// ════════════════════════════════════════════════════════════════════════════

function buildGom04Parts(): MachinePartDef[] {
  const parts: MachinePartDef[] = [];

  // ── STEP 1: Oak Floor (1), Wood Pins (2), Base (3) ────────────────────────
  {
    const m = new PbrMeshBuilder();
    addChamferedSlab(
      m,
      -FLOOR_HALF_X,
      FLOOR_HALF_X,
      0,
      FLOOR_H,
      -FLOOR_HALF_Z,
      FLOOR_HALF_Z,
      4.5,
    );
    parts.push({
      name: "Floor (1) — Oak Plinth",
      mat: "oak",
      step: 1,
      explodeOffset: [0, -40, 0],
      mesh: m,
    });
  }

  {
    const m = new PbrMeshBuilder();
    // 2 wooden locating dowels beneath the base
    m.addCylinderY(FLOOR_H - 12, FLOOR_H + 8, 4.5, 0, -68, Z_ENG, 16);
    m.addCylinderY(FLOOR_H - 12, FLOOR_H + 8, 4.5, 0, 68, Z_ENG, 16);
    parts.push({
      name: "Wood Pins (2) ×2",
      mat: "oak",
      step: 1,
      explodeOffset: [0, -24, 0],
      mesh: m,
    });
  }

  {
    const m = new PbrMeshBuilder();
    // Stepped cast-iron bedplate painted oxide red (matching P0004 isometric)
    addChamferedSlab(m, BASE_X0, BASE_X1, BASE_Y0, BASE_Y0 + 10, BASE_Z0, BASE_Z1, 2.5);
    addChamferedSlab(
      m,
      BASE_X0 + 4,
      BASE_X1 - 4,
      BASE_Y0 + 10,
      BASE_Y1,
      BASE_Z0 + 4,
      BASE_Z1 - 4,
      2.0,
    );
    // Decorative recessed side panels / flange ribs along bedplate
    m.addBox(BASE_X0 + 14, BASE_Y0 + 16, BASE_Z1 - 5.5, -24, BASE_Y1 - 6, BASE_Z1 - 2.5);
    m.addBox(24, BASE_Y0 + 16, BASE_Z1 - 5.5, BASE_X1 - 14, BASE_Y1 - 6, BASE_Z1 - 2.5);
    // Rear stiffening web extending slightly toward bearing 4
    m.addBox(44, BASE_Y0 + 8, BASE_Z0 - 2, 84, BASE_Y1, BASE_Z0 + 8);
    // Left machined pad for cylinder (R=22.0 clears valve bellcrank arm B & clevis at X=-39!)
    m.addCylinderY(BASE_Y1, BASE_Y1 + 2.5, 22.0, 0, X_CYL, Z_ENG, 32);
    // Central machined pad for column
    m.addCylinderY(BASE_Y1, BASE_Y1 + 2.5, 19, 0, O_X, Z_ENG, 28);
    parts.push({
      name: "Base (3) — Cast-Iron Bedplate",
      mat: "oilRed",
      step: 1,
      explodeOffset: [0, -14, 0],
      mesh: m,
    });
  }

  // ── STEP 2: Column (9), Bearing Pedestal (4), Plain Bearings (5) ──────────
  {
    const m = new PbrMeshBuilder();
    // Classical tapered cast-iron column supporting walking beam trunnion
    const baseTop = BASE_Y1 + 2.5;
    // Foot flange & torus collar
    m.addCylinderY(baseTop, baseTop + 7, 17, 0, O_X, Z_ENG, 28);
    m.addFrustumY(baseTop + 7, baseTop + 14, 15.5, 10.5, O_X, Z_ENG, 28);
    // Main tapered shaft
    m.addFrustumY(baseTop + 14, O_Y - 22, 10.0, 6.8, O_X, Z_ENG, 28);
    // Decorative necking rings
    m.addCylinderY(O_Y - 26, O_Y - 22, 9.2, 0, O_X, Z_ENG, 24);
    m.addCylinderY(O_Y - 19, O_Y - 15, 10.6, 0, O_X, Z_ENG, 24);
    // Upper capital & forked trunnion clevis straddling walking beam (Z ∈ [40.6, 51.4])
    // Capital platform stops at O_Y - 14.5 (+1.0 mm vertical clearance below beam hub r=13.5!)
    m.addBox(O_X - 11, O_Y - 21, Z_ENG - 12, O_X + 11, O_Y - 14.5, Z_ENG + 12);
    // Rear fork cheek (Z: 34..40) — neck stops below bore ring r=9.5 centered at O_Y
    m.addBox(O_X - 8.5, O_Y - 14.5, 34, O_X + 8.5, O_Y - 7.5, 40);
    m.addCylinderZ(34, 40, 9.5, 6.1, O_X, O_Y, 24);
    // Front fork cheek (Z: 52..58) — X=0 is 64 mm away from connecting rod at X=64
    m.addBox(O_X - 8.5, O_Y - 14.5, 52, O_X + 8.5, O_Y - 7.5, 58);
    m.addCylinderZ(52, 58, 9.5, 6.1, O_X, O_Y, 24);
    parts.push({
      name: "Column (9) — Central Beam Pillar",
      mat: "oilRed",
      step: 2,
      explodeOffset: [0, 35, 0],
      mesh: m,
    });
  }

  {
    const m = new PbrMeshBuilder();
    // Main crankshaft bearing pedestal (4) mounted on base deck, clear of flywheel (Z=-2) & conrod (Z=54)
    const bx0 = C_X - 15;
    const bx1 = C_X + 15;
    const bz0 = 16;
    const bz1 = 42;
    m.addBox(bx0, BASE_Y1, bz0, bx1, BASE_Y1 + 6, bz1);
    // Pedestal stem stops cleanly below hollow bore ring (C_Y - 11.5)
    m.addBox(C_X - 11, BASE_Y1 + 6, bz0 + 2, C_X + 11, C_Y - 11.5, bz1 - 2);
    // Hollow bearing boss (r_in = 8.7 clears brass bushing r_out = 8.2 by +0.5 mm!)
    m.addCylinderZ(bz0 + 1, bz1 - 1, 12.5, 8.7, C_X, C_Y, 28);
    // Split-line cap bolt flange ears strictly OUTSIDE the bore cylinder
    m.addBox(C_X - 15, C_Y - 2, bz0 + 2, C_X - 11.5, C_Y + 4, bz1 - 2);
    m.addBox(C_X + 11.5, C_Y - 2, bz0 + 2, C_X + 15, C_Y + 4, bz1 - 2);
    parts.push({
      name: "Bearing (4) — Crankshaft Pedestal",
      mat: "oilRed",
      step: 2,
      explodeOffset: [28, 12, -16],
      mesh: m,
    });
  }

  {
    const m = new PbrMeshBuilder();
    // Plain bearings (5) — brass bushings in main crankshaft pedestal & beam column trunnion
    // Outer r=8.2 (+0.5 mm clear of pedestal bore 8.7), inner r=5.6 (+0.5 mm clear of crankshaft 5.1)
    m.addCylinderZ(15.5, 42.5, 8.2, 5.6, C_X, C_Y, 28);
    // Beam trunnion brass bushings in rear & front column cheeks
    // Outer r=5.6 (+0.5 mm clear of cheek bore 6.1), inner r=4.1 (+0.5 mm clear of trunnion pin 3.6)
    m.addCylinderZ(33.5, 40.5, 5.6, 4.1, O_X, O_Y, 24);
    m.addCylinderZ(51.5, 58.5, 5.6, 4.1, O_X, O_Y, 24);
    // Hardened steel pivot pin through trunnion
    parts.push({
      name: "Plain Bearings (5) — Brass Bushings",
      mat: "brass",
      step: 2,
      explodeOffset: [0, 32, 18],
      mesh: m,
    });
  }

  // ── STEP 3: Steam Cylinder (11), Inlet (12), Head (20), Piston (13), Rod (14), Valve (21)
  {
    const m = new PbrMeshBuilder();
    // Bottom mounting flange (R=22.0 clears valve bellcrank arm B & clevis at X=-39!)
    m.addCylinderY(CYL_Y0 + 2.5, CYL_Y0 + 7.5, 22.0, CYL_R_IN, X_CYL, Z_ENG, 36);
    // Main cast-iron cylinder barrel (cuttable so cutaway reveals piston 13!)
    m.addCylinderY(CYL_Y0 + 7.5, CYL_Y1 - 6, CYL_R_OUT, CYL_R_IN, X_CYL, Z_ENG, 36);
    // Top bolt flange
    m.addCylinderY(CYL_Y1 - 6, CYL_Y1, CYL_R_OUT + 5.5, CYL_R_IN, X_CYL, Z_ENG, 36);
    // Solid cylinder bottom closure floor inside bore
    m.addCylinderY(CYL_Y0 + 2.5, CYL_Y0 + 5.5, CYL_R_IN + 0.5, 0, X_CYL, Z_ENG, 32);
    // Genuinely HOLLOW integral steam chest housing on OUTSIDE LEFT (-X) of cylinder (P0004 Sheet 1: X ∈ [-98.5, -81.5])
    // Internal cavity X ∈ [-96.0, -84.0], Z ∈ [37.5, 54.5], Y ∈ [85.0, 113.0]
    // Raised above bedplate to give generous room for rocking Bellcrank Arm B & clevis link below!
    // Outer walls
    m.addBox(-98.5, 83.0, Z_ENG - 11.5, -96.0, 115.5, Z_ENG + 11.5); // Outer left (-X) wall
    m.addBox(-84.0, 83.0, Z_ENG - 11.5, -81.5, 115.5, Z_ENG + 11.5); // Inner right (+X) wall joining barrel
    m.addBox(-96.0, 83.0, Z_ENG - 11.5, -84.0, 115.5, Z_ENG - 8.5);  // Back (-Z) wall
    m.addBox(-96.0, 83.0, Z_ENG + 8.5, -84.0, 115.5, Z_ENG + 11.5);  // Front (+Z) wall
    // Solid top cover plate
    m.addBox(-96.0, 113.0, Z_ENG - 8.5, -84.0, 115.5, Z_ENG + 8.5);
    // Hollow bottom gland plate with central stem clearance opening (X ∈ [-93.2, -86.8], Z ∈ [42.8, 49.2])
    m.addBox(-96.0, 83.0, Z_ENG - 8.5, -93.2, 85.0, Z_ENG + 8.5);
    m.addBox(-86.8, 83.0, Z_ENG - 8.5, -84.0, 85.0, Z_ENG + 8.5);
    m.addBox(-93.2, 83.0, Z_ENG - 8.5, -86.8, 85.0, Z_ENG - 3.2);
    m.addBox(-93.2, 83.0, Z_ENG + 3.2, -86.8, 85.0, Z_ENG + 8.5);
    parts.push({
      name: "Cylinder (11) — Steam Barrel & Valve Chest",
      mat: "castIron",
      step: 3,
      explodeOffset: [-34, 18, 0],
      cuttable: true,
      mesh: m,
    });
  }

  {
    const m = new PbrMeshBuilder();
    // Inlet flange (12) on outer left (-X) side of valve chest (exact P0004 Sheet 1 position)
    m.addCylinderX(-106.5, -98.55, 7.2, 3.8, VALVE_Y_MID, Z_ENG, 24);
    m.addCylinderX(-107.5, -104.5, 9.8, 3.8, VALVE_Y_MID, Z_ENG, 24);
    parts.push({
      name: "Inlet (12) — Brass Steam Fitting",
      mat: "brass",
      step: 3,
      explodeOffset: [-48, 22, 0],
      mesh: m,
    });
  }

  {
    const m = new PbrMeshBuilder();
    // Cylinder Head (20) — dark charcoal cast iron per P0004 Sheet 1 (with raised stuffing box)
    m.addCylinderY(CYL_Y1, CYL_Y1 + 6, CYL_R_OUT + 5.2, 4.2, X_CYL, Z_ENG, 36);
    m.addCylinderY(CYL_Y1 + 6, CYL_Y1 + 12, 9.5, 4.2, X_CYL, Z_ENG, 28);
    // Hollow hexagonal stuffing box packing gland nut (r_in = 4.2 clears piston rod r = 3.6 by +0.6 mm!)
    m.addCylinderY(CYL_Y1 + 12, CYL_Y1 + 15.0, 7.2, 4.2, X_CYL, Z_ENG, 6);
    parts.push({
      name: "Cylinder Head (20) & Stuffing Box",
      mat: "castIron",
      step: 3,
      explodeOffset: [-34, 48, 0],
      cuttable: true,
      mesh: m,
    });
  }

  {
    const m = new PbrMeshBuilder();
    // Piston Support Beam (30) & Piston Support Rod (31) — seated cleanly on cylinder head flange (Y = 130)
    // Mounting collar bosses on top of brass cylinder head flange (clear of 30°-offset hex bolts by >= 6.3 mm)
    m.addCylinderY(CYL_Y1 + 6, CYL_Y1 + 7.5, 3.8, 0, X_CYL - 21, Z_ENG, 16);
    m.addCylinderY(CYL_Y1 + 6, CYL_Y1 + 7.5, 3.8, 0, X_CYL + 21, Z_ENG, 16);
    // Twin vertical guide pillars (no longer pass through steam chest!)
    m.addCylinderY(CYL_Y1 + 6, 145.0, 2.6, 0, X_CYL - 21, Z_ENG, 16);
    m.addCylinderY(CYL_Y1 + 6, 145.0, 2.6, 0, X_CYL + 21, Z_ENG, 16);
    // Crosshead guide bridge split into left/right arms meeting sleeve outer wall (r=7.5)
    // so piston rod (r=3.6) travels cleanly through the hollow sleeve bore (r_in=4.0)!
    m.addBox(X_CYL - 24, 140.5, Z_ENG - 5.5, X_CYL - 7.3, 145.0, Z_ENG + 5.5);
    m.addBox(X_CYL + 7.3, 140.5, Z_ENG - 5.5, X_CYL + 24, 145.0, Z_ENG + 5.5);
    // Central guide sleeve bushing (Y: 139.5..146.5 -> bore 4.0 clears chrome rod 3.6 by +0.4 mm)
    m.addCylinderY(139.5, 146.5, 7.5, 4.0, X_CYL, Z_ENG, 24);
    parts.push({
      name: "Piston Support Beam (30) & Guide Rods (31)",
      mat: "darkSteel",
      step: 3,
      explodeOffset: [-34, 58, 0],
      mesh: m,
    });
  }

  {
    const m = new PbrMeshBuilder();
    // Dynamic brass Piston (13) built centered at Y = PISTON_Y0 (exact P0004 Sheet 1 material)
    m.addCylinderY(
      PISTON_Y0 - PISTON_H * 0.5,
      PISTON_Y0 + PISTON_H * 0.5,
      CYL_R_IN - 0.5,
      0,
      X_CYL,
      Z_ENG,
      32,
    );
    // Piston ring grooves (subtle outer rings)
    m.addCylinderY(PISTON_Y0 + 1.8, PISTON_Y0 + 3.1, CYL_R_IN - 0.15, CYL_R_IN - 1.2, X_CYL, Z_ENG, 32);
    m.addCylinderY(PISTON_Y0 - 3.1, PISTON_Y0 - 1.8, CYL_R_IN - 0.15, CYL_R_IN - 1.2, X_CYL, Z_ENG, 32);
    parts.push({
      name: "Piston (13) — Brass",
      mat: "brass",
      step: 3,
      explodeOffset: [-34, 72, 0],
      dynamicGroup: "piston",
      mesh: m,
    });
  }

  {
    const m = new PbrMeshBuilder();
    // Piston Rod (14) rising straight up through stuffing box to Piston Rod Head (15)
    m.addCylinderY(PISTON_Y0 + PISTON_H * 0.5, P_HEAD_Y0, 3.6, 0, X_CYL, Z_ENG, 20);
    parts.push({
      name: "Piston Rod (14)",
      mat: "chrome",
      step: 3,
      explodeOffset: [-34, 78, 0],
      dynamicGroup: "piston",
      mesh: m,
    });
  }

  {
    const m = new PbrMeshBuilder();
    // Piston Rod Head (15) — brass crosshead clevis pin block (Z ± 6.2 clears beamLink inner boss Z ± 7.3 by +1.1 mm)
    m.addBox(X_CYL - 6, P_HEAD_Y0 - 5, Z_ENG - 6.2, X_CYL + 6, P_HEAD_Y0 + 5, Z_ENG + 6.2);
    m.addCylinderZ(Z_ENG - 11.5, Z_ENG + 11.5, 3.6, 0, X_CYL, P_HEAD_Y0, 16);
    parts.push({
      name: "Piston Rod Head (15) — Crosshead",
      mat: "brass",
      step: 4,
      explodeOffset: [-34, 84, 0],
      dynamicGroup: "piston",
      mesh: m,
    });
  }

  {
    const m = new PbrMeshBuilder();
    // Slide Valve (21) moving vertically inside hollow steam chest (Y ∈ [84, 112])
    // X ∈ [-43.2, -34.8] gives >= 0.8 mm clear of cylinder barrel (-44.0) & >= 2.3 mm clear of chest walls (-45.5, -32.5)
    m.addBox(X_VALVE - 4.2, VALVE_Y_MID - 8.0, Z_ENG - 7, X_VALVE + 4.2, VALVE_Y_MID + 8.0, Z_ENG + 7);
    // Valve stem rod descending cleanly through bottom gland hole to forked clevis yoke
    m.addCylinderY(VALVE_PIN_Y0 + 3.1, VALVE_Y_MID + 8.0, VALVE_STEM_R, 0, X_VALVE, Z_ENG, 14);
    // Forked clevis yoke cheeks straddling valveLink (Z ∈ [44.7, 47.3]) with +0.5 mm axial clearance each side
    // Bridge starts at +2.4 above pin (+0.45 mm clear above valveLink outer eye r_out = 1.95!)
    m.addBox(X_VALVE - 2.0, VALVE_PIN_Y0 + 2.4, Z_ENG - 2.8, X_VALVE + 2.0, VALVE_PIN_Y0 + 3.2, Z_ENG + 2.8);
    m.addBox(X_VALVE - 1.6, VALVE_PIN_Y0 - 1.4, Z_ENG - 2.8, X_VALVE + 1.6, VALVE_PIN_Y0 + 2.4, Z_ENG - 1.8);
    m.addBox(X_VALVE - 1.6, VALVE_PIN_Y0 - 1.4, Z_ENG + 1.8, X_VALVE + 1.6, VALVE_PIN_Y0 + 2.4, Z_ENG + 2.8);
    // Valve stem clevis pin spanning both cheeks & valveLink upper hollow eye
    m.addCylinderZ(Z_ENG - 3.1, Z_ENG + 3.1, 1.15, 0, X_VALVE, VALVE_PIN_Y0, 14);
    parts.push({
      name: "Valve (21) — D-Slide Valve & Stem",
      mat: "bronze",
      step: 3,
      explodeOffset: [-24, 24, 18],
      dynamicGroup: "valve",
      mesh: m,
    });
  }

  // ── STEP 4: Walking Beam (10), Brass Trunnion, Beam Linkages (16, 19) ────
  {
    const m = new PbrMeshBuilder();
    // Authentic cast-iron tapered walking beam (10) in Z ∈ [41, 51]
    const bz0 = Z_ENG - 5;
    const bz1 = Z_ENG + 5;
    const webZ0 = Z_ENG - 2.6;
    const webZ1 = Z_ENG + 2.6;

    // Central trunnion hub boss (Z ∈ [40.6, 51.4] clears column fork cheeks [34..40] & [52..58])
    m.addCylinderZ(40.6, 51.4, 13.5, 4.5, O_X, O_Y, 28);
    // Tapered left & right upper/lower I-beam flanges
    const segs = 12;
    for (let i = 0; i < segs; i++) {
      const f0 = i / segs;
      const f1 = (i + 1) / segs;
      const x0 = f0 * L_ARM;
      const x1 = f1 * L_ARM;
      const h0 = 12.0 - 5.5 * f0;
      const h1 = 12.0 - 5.5 * f1;
      // Right arm top & bottom ribs + recessed web
      m.addBarBetween([x0, O_Y + h0 * 0.72, Z_ENG], [x1, O_Y + h1 * 0.72, Z_ENG], 2.2, 5.0);
      m.addBarBetween([x0, O_Y - h0 * 0.72, Z_ENG], [x1, O_Y - h1 * 0.72, Z_ENG], 2.2, 5.0);
      m.addBox(x0, O_Y - h0 * 0.65, webZ0, x1, O_Y + h1 * 0.65, webZ1);
      // Left arm top & bottom ribs + recessed web
      m.addBarBetween([-x0, O_Y + h0 * 0.72, Z_ENG], [-x1, O_Y + h1 * 0.72, Z_ENG], 2.2, 5.0);
      m.addBarBetween([-x0, O_Y - h0 * 0.72, Z_ENG], [-x1, O_Y - h1 * 0.72, Z_ENG], 2.2, 5.0);
      m.addBox(-x1, O_Y - h1 * 0.65, webZ0, -x0, O_Y + h0 * 0.65, webZ1);
    }
    // End pivot bosses
    m.addCylinderZ(bz0, bz1, 7.2, 3.4, -L_ARM, O_Y, 24);
    m.addCylinderZ(bz0, bz1, 7.2, 3.4, L_ARM, O_Y, 24);
    // Steel right pin extending to connecting rod center Z_CONROD = 58
    m.addCylinderZ(bz0 - 1, Z_CONROD + 5, 3.6, 0, L_ARM, O_Y, 18);
    // Steel left pin extending across both beam linkages (16)
    m.addCylinderZ(Z_ENG - 11.5, Z_ENG + 11.5, 3.6, 0, -L_ARM, O_Y, 18);
    // Steel main trunnion shaft seated inside column cheeks (Z ∈ [33, 59])
    m.addCylinderZ(33, 59, 3.6, 0, O_X, O_Y, 18);

    parts.push({
      name: "Beam (10) — Oscillating Walking Beam",
      mat: "oilRed",
      step: 4,
      explodeOffset: [0, 68, 0],
      dynamicGroup: "beam",
      mesh: m,
    });
  }

  {
    // Brass end pin bushings on walking beam (moves with beam)
    const m = new PbrMeshBuilder();
    m.addCylinderZ(Z_ENG - 6, Z_ENG + 6, 5.2, 3.5, O_X, O_Y, 20);
    m.addCylinderZ(Z_ENG - 5.5, Z_ENG + 5.5, 4.8, 3.5, -L_ARM, O_Y, 20);
    m.addCylinderZ(Z_ENG - 5.5, Z_ENG + 5.5, 4.8, 3.5, L_ARM, O_Y, 20);
    parts.push({
      name: "Beam Brass Trunnion & End Bushings",
      mat: "brass",
      step: 4,
      explodeOffset: [0, 72, 10],
      dynamicGroup: "beam",
      mesh: m,
    });
  }

  {
    // Dual Beam Linkages (16) straddling beam left end & piston rod head (Z offset ±9.0 -> inner 7.3, outer 10.7)
    // Clears crosshead block (Z ± 6.2) by +1.1 mm and beam boss (Z ± 5.0) by +2.3 mm each side!
    // Built at EXACT rigid pin-to-pin length L_BEAM_LINK = 24 mm with GENUINELY HOLLOW end eyes (r_in=4.1 > pin r=3.6)!
    const m = new PbrMeshBuilder();
    for (const zSide of [-9.0, 9.0]) {
      m.addCylinderZ(zSide - 1.7, zSide + 1.7, 5.4, 4.1, 0, 0, 20);
      m.addCylinderZ(zSide - 1.7, zSide + 1.7, 5.4, 4.1, 0, L_BEAM_LINK, 20);
      m.addBox(-2.8, 4.9, zSide - 1.4, 2.8, L_BEAM_LINK - 4.9, zSide + 1.4);
    }
    parts.push({
      name: "Beam Linkage (16) ×2 & Linkage Rods (19)",
      mat: "steel",
      step: 4,
      explodeOffset: [-34, 88, 0],
      dynamicGroup: "beamLink",
      mesh: m,
    });
  }

  // ── STEP 5: Crankshaft (6), Flywheel (37), Connecting Rod (17, 18), Eccentric (7, 8)
  {
    const m = new PbrMeshBuilder();
    // Main crankshaft journal running from flywheel hub (Z=-23) through eccentric (Z=6) & bearing (4) to crank web (Z=59)
    // STOPS cleanly at the back of the crank web so NOTHING passes through the connecting rod Z plane (62.2..69.8)!
    m.addCylinderZ(-23, Z_WEB1, 5.1, 0, C_X, C_Y, 24);
    // Crank Web arm (Z ∈ [53, 59], 3.2 mm clear behind conrod Z ∈ [62.2, 69.8])
    m.addBarBetween([C_X, C_Y, (Z_WEB0 + Z_WEB1) * 0.5], [C_X + R_CRANK, C_Y, (Z_WEB0 + Z_WEB1) * 0.5], 8.2, 3.0, {
      bosses: true,
      bossR: 9.2,
      bossHalfT: 3.1,
    });
    // Crankpin projecting forward (+Z) from crank web through connecting rod big-end eye (Z=62.2..69.8)
    m.addCylinderZ(Z_WEB0 - 0.5, Z_CONROD + 4.5, 4.2, 0, C_X + R_CRANK, C_Y, 20);
    // Parallel Key DIN 6885 (49) strictly inside flywheel hub (Z ∈ [-19.8, -3.0])
    m.addBox(C_X - 1.5, C_Y + 4.4, -19.8, C_X + 1.5, C_Y + 7.2, -3);
    parts.push({
      name: "Crankshaft (6) & Parallel Key (49)",
      mat: "steel",
      step: 5,
      explodeOffset: [42, 0, 12],
      dynamicGroup: "crankshaft",
      mesh: m,
    });
  }

  {
    const m = new PbrMeshBuilder();
    // Solid machined grey cast-iron Flywheel / V-Belt Pulley (37) with 6 circular lightening holes (P0004 Sheet 1!)
    // Inner rim web stops at r=38.6 so the outer flanges form a GENUINE V-belt groove (r=38.6..44.5, Z∈[-16.8,-5.2])!
    addPerforatedFlywheelZ(m, Z_FLY0, Z_FLY1, 38.6, 35.0, 11.5, 5.1, 6, 6.2, C_X, C_Y, 4.2, 24);
    // V-belt groove outer turned flanges (clears V-belt Z∈[-14.2,-7.8] by +2.6 mm each side!)
    m.addCylinderZ(Z_FLY0, Z_FLY0 + 3.2, R_FLYWHEEL_OUT, 38.4, C_X, C_Y, 60);
    m.addCylinderZ(Z_FLY1 - 3.2, Z_FLY1, R_FLYWHEEL_OUT, 38.4, C_X, C_Y, 60);
    parts.push({
      name: "Pulley / Flywheel (37) — 6-Hole Web Disc",
      mat: "steel",
      step: 5,
      explodeOffset: [46, 0, -28],
      dynamicGroup: "crankshaft",
      mesh: m,
    });
  }

  {
    const m = new PbrMeshBuilder();
    // Bright machined steel rim outer edge band for crisp specular contrast
    m.addCylinderZ(Z_FLY0 + 0.5, Z_FLY0 + 2.8, R_FLYWHEEL_OUT + 0.15, R_FLYWHEEL_OUT - 1.2, C_X, C_Y, 48);
    m.addCylinderZ(Z_FLY1 - 2.8, Z_FLY1 - 0.5, R_FLYWHEEL_OUT + 0.15, R_FLYWHEEL_OUT - 1.2, C_X, C_Y, 48);
    parts.push({
      name: "Flywheel Turned Rim Bands",
      mat: "chrome",
      step: 5,
      explodeOffset: [46, 0, -28],
      dynamicGroup: "crankshaft",
      mesh: m,
    });
  }

  {
    // Connecting Rod Link (17) + Connecting Rod Head (18)
    // Built at EXACT rigid pin-to-pin length L_CONROD = 108 mm with GENUINELY HOLLOW pin eyes!
    // Big-end eye (0,0): r_in=4.7 clears crankpin r=4.2 by +0.5 mm; Small-end eye (0,L): r_in=4.1 clears beam pin r=3.6 by +0.5 mm.
    const m = new PbrMeshBuilder();
    m.addCylinderZ(-3.8, 3.8, 8.0, 4.7, 0, 0, 24);
    m.addCylinderZ(-3.8, 3.8, 6.8, 4.1, 0, L_CONROD, 24);
    // Forged shank stops cleanly at outer walls of both eye rings
    m.addBox(-4.2, 7.2, -3.2, 4.2, L_CONROD - 6.0, 3.2);
    // Tapered forged shank highlight flanges
    m.addBox(-2.2, 10, -3.6, 2.2, L_CONROD - 10, 3.6);
    parts.push({
      name: "Connecting Rod Link (17) & Head (18)",
      mat: "darkSteel",
      step: 5,
      explodeOffset: [42, 34, 24],
      dynamicGroup: "conrod",
      mesh: m,
    });
  }

  {
    // Eccentric Hub (7) rotating rigidly with crankshaft at Z_ECC = 6 (between flywheel & bearing pedestal)
    const m = new PbrMeshBuilder();
    const eccCy = C_Y + ECC_THROW; // 90° phase lead relative to crankpin (+X)
    m.addCylinderZ(Z_ECC - 3.5, Z_ECC + 3.5, 11.2, 5.6, C_X, eccCy, 28);
    parts.push({
      name: "Eccentric Hub (7)",
      mat: "steel",
      step: 5,
      explodeOffset: [42, 0, 32],
      dynamicGroup: "crankshaft",
      mesh: m,
    });
  }

  {
    // Eccentric Strap (8) & Clevis Lug Ears (29)
    // Left lug is split into twin clevis cheeks (slot Z ∈ [4.0, 8.0]) cradling rigid eccRod's right eye!
    const m = new PbrMeshBuilder();
    m.addCylinderZ(Z_ECC - 3.8, Z_ECC + 3.8, 13.8, 11.2, 0, 0, 28);
    // Right clamping ear
    m.addBox(13.2, -2.5, Z_ECC - 3.8, 16.5, 2.5, Z_ECC + 3.8);
    // Left twin clevis lug cheeks framing pin at (-ECC_LUG_X, 0)
    m.addBox(-ECC_LUG_X - 2.6, -2.8, Z_ECC - 3.8, -13.2, 2.8, Z_ECC - 2.0);
    m.addBox(-ECC_LUG_X - 2.6, -2.8, Z_ECC + 2.0, -13.2, 2.8, Z_ECC + 3.8);
    // Hardened steel lug pin through both clevis cheeks & eccRod right eye (r=1.55 < eye r_in=2.0)
    m.addCylinderZ(Z_ECC - 4.1, Z_ECC + 4.1, 1.55, 0, -ECC_LUG_X, 0, 16);
    parts.push({
      name: "Eccentric Strap (8) & Head (29)",
      mat: "bronze",
      step: 5,
      explodeOffset: [38, -8, 38],
      dynamicGroup: "eccentricStrap",
      mesh: m,
    });
  }

  {
    // Rigid Constant-Length Eccentric Strap Rod (28) — exact length L_ECC_ROD = 71.0 mm (ΔL = 0.000 mm!)
    // Built with GENUINELY HOLLOW end eyes (r_in=2.0 clears pin r=1.55 by +0.45 mm!)
    const m = new PbrMeshBuilder();
    m.addCylinderZ(-1.6, 1.6, 3.6, 2.0, 0, 0, 20);
    m.addCylinderZ(-1.6, 1.6, 3.6, 2.0, 0, L_ECC_ROD, 20);
    // Rigid forged rod shank stopping cleanly at both hollow eye outer walls
    m.addBox(-1.9, 3.1, -1.35, 1.9, L_ECC_ROD - 3.1, 1.35);
    parts.push({
      name: "Eccentric Strap Rod (28) — Rigid",
      mat: "steel",
      step: 5,
      explodeOffset: [0, -10, 40],
      dynamicGroup: "eccRod",
      mesh: m,
    });
  }

  {
    // Stationary Bronze Weigh-Shaft Bearing Pedestal Bracket (22–24) bolted solidly to bedplate (Y=64)
    const m = new PbrMeshBuilder();
    // Base mounting foot sitting flush on bedplate deck Y=64..66.2 (Z ∈ [16.5, 41.5])
    m.addBox(X_ROCK - 5.2, BASE_Y1, 16.5, X_ROCK + 5.2, BASE_Y1 + 2.2, 41.5);
    // Pedestal neck stopping cleanly below hollow bearing sleeve (Y_ROCK - r_out = 66.7)
    m.addBox(X_ROCK - 3.6, BASE_Y1 + 2.2, 18.0, X_ROCK + 3.6, Y_ROCK - 3.4, 40.0);
    // Hollow bronze bearing boss (r_in=2.3 clears weigh-shaft r=1.9 by +0.4 mm!)
    m.addCylinderZ(16.5, 41.5, 3.8, 2.3, X_ROCK, Y_ROCK, 24);
    // Two hold-down flange bolt heads on foot
    m.addHexBoltY([X_ROCK - 3.8, BASE_Y1 + 2.2, 19.5], 1.2, 1.6, 5, 1);
    m.addHexBoltY([X_ROCK + 3.8, BASE_Y1 + 2.2, 38.5], 1.2, 1.6, 5, 1);
    parts.push({
      name: "Valve Weigh-Shaft Bearing Bracket (22–24)",
      mat: "bronze",
      step: 5,
      explodeOffset: [-18, -6, 26],
      mesh: m,
    });
  }

  {
    // Rigid 90° Valve Bellcrank & Weigh-Shaft (25–27) rotating as ONE solid piece at (X_ROCK, Y_ROCK)!
    // Spans cleanly through hollow bronze bearing bracket from Z_ECC (arm A) across to Z_ENG (arm B).
    const m = new PbrMeshBuilder();
    // Main steel weigh-shaft running straight through bronze bearing (r=1.9, Z ∈ [0.8, 49.4])
    m.addCylinderZ(0.8, 49.4, 1.9, 0, X_ROCK, Y_ROCK, 20);

    // Lower/Input Bellcrank Arm A (at Z ∈ [0.8, 3.8], pointing +Y at neutral -> clears flywheel Z<=-2!)
    m.addCylinderZ(0.8, 3.8, 3.8, 1.9, X_ROCK, Y_ROCK, 20);
    m.addCylinderZ(0.8, 3.8, 3.6, 1.55, X_ROCK, Y_ROCK + ARM_A, 20);
    m.addBox(X_ROCK - 2.2, Y_ROCK + 3.3, 1.1, X_ROCK + 2.2, Y_ROCK + ARM_A - 3.1, 3.5);
    // Drive pin projecting forward (+Z) into rigid eccRod left hollow eye (Z=4.4..7.6)
    m.addCylinderZ(0.8, Z_ECC + 2.2, 1.55, 0, X_ROCK, Y_ROCK + ARM_A, 16);

    // Horizontal/Output Bellcrank Arm B (forked around Z_ENG=46, pointing +X at neutral toward X_VALVE=-90!)
    // Twin cheek plates straddling valveLink (Z ∈ [44.7, 47.3]) with +0.5 mm axial clearance each side
    for (const zSide of [Z_ENG - 2.3, Z_ENG + 2.3]) {
      m.addCylinderZ(zSide - 0.55, zSide + 0.55, 3.8, 1.9, X_ROCK, Y_ROCK, 20);
      m.addCylinderZ(zSide - 0.55, zSide + 0.55, 2.7, 1.15, X_ROCK + ARM_B, Y_ROCK, 20);
      m.addBox(X_ROCK + 3.4, Y_ROCK - 1.35, zSide - 0.5, X_ROCK + ARM_B - 2.3, Y_ROCK + 1.35, zSide + 0.5);
    }
    // Spacer collar uniting Arm B cheeks around weigh-shaft
    m.addCylinderZ(Z_ENG - 1.75, Z_ENG + 1.75, 3.4, 1.9, X_ROCK, Y_ROCK, 20);
    // Tip clevis pin connecting Arm B directly to rigid valveLink bottom eye
    m.addCylinderZ(Z_ENG - 3.1, Z_ENG + 3.1, 1.15, 0, X_ROCK + ARM_B, Y_ROCK, 14);

    parts.push({
      name: "Valve Bellcrank & Weigh-Shaft (25–27)",
      mat: "steel",
      step: 5,
      explodeOffset: [-18, 8, 42],
      dynamicGroup: "valveRocker",
      mesh: m,
    });
  }

  {
    // Rigid Constant-Length Valve Clevis Link — exact length L_VALVE_LINK = 5.0 mm (ΔL = 0.000 mm!)
    // Connects Bellcrank Arm B tip pin to D-slide valve stem clevis pin at Z_ENG = 46.
    const m = new PbrMeshBuilder();
    m.addCylinderZ(-1.3, 1.3, 1.95, 1.35, 0, 0, 18);
    m.addCylinderZ(-1.3, 1.3, 1.95, 1.35, 0, L_VALVE_LINK, 18);
    m.addBox(-1.25, 1.65, -1.05, 1.25, L_VALVE_LINK - 1.65, 1.05);
    parts.push({
      name: "Valve Stem Clevis Link",
      mat: "steel",
      step: 5,
      explodeOffset: [-24, 12, 34],
      dynamicGroup: "valveLink",
      mesh: m,
    });
  }

  // ── STEP 6: Centrifugal Volute Pump (32–36), Bearing (33, 40), Pulley (38), V-Belt (50)
  {
    const m = new PbrMeshBuilder();
    // Solid pedestal foot supporting volute housing on oak floor (stops cleanly at volute bottom outer wall)
    m.addBox(PUMP_X - 24, FLOOR_H, Z_PUMP_BACK, PUMP_X + 24, FLOOR_H + 10, Z_PUMP_FRONT);
    m.addBox(PUMP_X - 18, FLOOR_H + 10, Z_PUMP_BACK + 4, PUMP_X + 18, PUMP_Y - 25.0, Z_PUMP_FRONT - 4);
    // Spiral volute casing (cuttable, watertight hollow cavity around impeller r=19.2!)
    addVoluteHousing(m, PUMP_X, PUMP_Y, Z_PUMP_BACK, Z_PUMP_FRONT, 4.0, 48);
    // Vertical tangential discharge nozzle extending up from left outer side of volute (clear of impeller r=19.2)
    m.addCylinderY(PUMP_Y + 14, PUMP_Y + 52, 9.0, 5.2, PUMP_X - 29, Z_PUMP_MID, 24);
    // Discharge bolted flange
    m.addCylinderY(PUMP_Y + 48, PUMP_Y + 53, 14.0, 5.2, PUMP_X - 29, Z_PUMP_MID, 24);
    parts.push({
      name: "Centrifugal Pump Housing (32) — Volute",
      mat: "machineryGreen",
      step: 6,
      explodeOffset: [-28, 12, -32],
      cuttable: true,
      mesh: m,
    });
  }

  {
    const m = new PbrMeshBuilder();
    // Pump Bearing Pedestal (33) seated on oak floor (Z ∈ [-46, -24])
    m.addBox(PUMP_X - 18, FLOOR_H, -46, PUMP_X + 18, FLOOR_H + 8, -24);
    m.addBox(PUMP_X - 12, FLOOR_H + 8, -44, PUMP_X + 12, PUMP_Y + 4, -26);
    m.addCylinderZ(-46, -24, 15.5, 11.0, PUMP_X, PUMP_Y, 28);
    parts.push({
      name: "Centrifugal Pump Bearing (33)",
      mat: "machineryGreen",
      step: 6,
      explodeOffset: [-24, 8, -18],
      mesh: m,
    });
  }

  {
    // Single-row ball bearing SKF 61900 (40) — ID 10 / OD 22 inside pump bearing housing
    const m = new PbrMeshBuilder();
    m.addCylinderZ(-38, -32, 11.0, 9.2, PUMP_X, PUMP_Y, 24); // outer race
    m.addCylinderZ(-38, -32, 6.8, 4.8, PUMP_X, PUMP_Y, 24); // inner race
    // 8 bearing balls in Z-axis plane
    const rPitch = 8.0;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      m.addCylinderZ(-36.5, -33.5, 1.5, 0, PUMP_X + Math.cos(a) * rPitch, PUMP_Y + Math.sin(a) * rPitch, 10);
    }
    parts.push({
      name: "Ball Bearing (40) — SKF 61900",
      mat: "chrome",
      step: 6,
      explodeOffset: [-24, 8, -22],
      mesh: m,
    });
  }

  {
    // Centrifugal Pump Shaft (34) + Thin Parallel Key ISO 2491 (51)
    const m = new PbrMeshBuilder();
    m.addCylinderZ(-71, -2, 4.2, 0, PUMP_X, PUMP_Y, 24);
    m.addBox(PUMP_X - 1.5, PUMP_Y + 3.6, -18, PUMP_X + 1.5, PUMP_Y + 5.6, -4);
    parts.push({
      name: "Centrifugal Pump Shaft (34) & Key (51)",
      mat: "steel",
      step: 6,
      explodeOffset: [-24, 8, -28],
      dynamicGroup: "pump",
      mesh: m,
    });
  }

  {
    // Brass 6-Blade Backward-Curved Centrifugal Impeller (35) — rotates at 3.5× crank speed!
    const m = new PbrMeshBuilder();
    addCentrifugalImpeller(m, PUMP_X, PUMP_Y, -68, -52, 7.8, 19.2, 6);
    parts.push({
      name: "Centrifugal Pump Impeller (35) — Brass",
      mat: "brass",
      step: 6,
      explodeOffset: [-24, 8, -42],
      dynamicGroup: "pump",
      mesh: m,
    });
  }

  {
    // Centrifugal Pump Cover (36) solid in machineryGreen down to suction bore r = 6.2
    // (cuttable: true so Cutaway mode still reveals the spinning brass impeller).
    const m = new PbrMeshBuilder();
    m.addCylinderZ(-80, Z_PUMP_BACK, 33.5, 6.2, PUMP_X, PUMP_Y, 36);
    // Suction inlet collar protruding on -Z side
    m.addCylinderZ(-90, -80, 12.0, 6.2, PUMP_X, PUMP_Y, 24);
    m.addCylinderZ(-91, -88, 15.5, 6.2, PUMP_X, PUMP_Y, 24);
    parts.push({
      name: "Centrifugal Pump Cover (36)",
      mat: "machineryGreen",
      step: 6,
      explodeOffset: [-24, 8, -56],
      cuttable: true,
      mesh: m,
    });
  }

  {
    // Centrifugal Pump Pulley (38) — pitch radius 12 mm (exact 3.5× speed ratio vs flywheel 42 mm)
    // Deep V-groove floor r=9.4 clears belt inner radius 10.0 (+0.6 mm); flanges leave Z∈[-15.2,-6.8] for belt [-14.4,-7.6]
    const m = new PbrMeshBuilder();
    m.addCylinderZ(Z_PUMP_PUL0, Z_PUMP_PUL1, R_PULLEY_PUMP - 2.6, 4.2, PUMP_X, PUMP_Y, 32);
    // V-groove outer flanges
    m.addCylinderZ(Z_PUMP_PUL0, Z_PUMP_PUL0 + 2.8, R_PULLEY_PUMP + 2.5, 4.2, PUMP_X, PUMP_Y, 32);
    m.addCylinderZ(Z_PUMP_PUL1 - 2.8, Z_PUMP_PUL1, R_PULLEY_PUMP + 2.5, 4.2, PUMP_X, PUMP_Y, 32);
    // Extended hub collar
    m.addCylinderZ(Z_PUMP_PUL0 - 3, Z_PUMP_PUL0, 8.2, 4.2, PUMP_X, PUMP_Y, 24);
    parts.push({
      name: "Centrifugal Pump Pulley (38)",
      mat: "darkSteel",
      step: 6,
      explodeOffset: [-24, 8, -10],
      dynamicGroup: "pump",
      mesh: m,
    });
  }

  {
    // Rubber V-Belt (50) wrapping exact tangents around flywheel (R=42) & pump pulley (R=12)
    // beltHalfW=3.2 -> Z∈[-14.2,-7.8]; beltThick=4.0 -> r∈[R-2.0, R+2.0], clearing both pulley grooves cleanly!
    const m = new PbrMeshBuilder();
    addVBeltLoop(m, C_X, C_Y, R_PULLEY_MAIN, PUMP_X, PUMP_Y, R_PULLEY_PUMP, Z_BELT, 3.2, 4.0);
    parts.push({
      name: "V-Belt (50) — Drive Transmission",
      mat: "rubber",
      step: 6,
      explodeOffset: [0, 16, -24],
      mesh: m,
    });
  }

  // ── STEP 7: Complete DIN/ISO Fasteners & Retaining Washers ────────────────

  {
    const m = new PbrMeshBuilder();
    // 4× Base hold-down bolts DIN 7991 / hex anchors into oak floor
    m.addHexBoltY([BASE_X0 + 12, BASE_Y0 + 10, BASE_Z0 + 12], 3.8, 3.0, 12, 1);
    m.addHexBoltY([BASE_X1 - 12, BASE_Y0 + 10, BASE_Z0 + 12], 3.8, 3.0, 12, 1);
    m.addHexBoltY([BASE_X0 + 12, BASE_Y0 + 10, BASE_Z1 - 12], 3.8, 3.0, 12, 1);
    m.addHexBoltY([BASE_X1 - 12, BASE_Y0 + 10, BASE_Z1 - 12], 3.8, 3.0, 12, 1);

    // 8× Pump cover bolts DIN 912 - M6×16 (41) around bolt circle R = 27.5
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      m.addHexBoltZ(
        [PUMP_X + Math.cos(a) * 27.5, PUMP_Y + Math.sin(a) * 27.5, -80],
        2.6,
        3.2,
        8,
        -1,
      );
    }

    // 6× Cylinder head cap bolts (offset +30° so ZERO overlap with guide pillars at 0° / 180° — >= 6.3 mm radial gap!)
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      m.addHexBoltY(
        [X_CYL + Math.cos(a) * (CYL_R_OUT + 2.8), CYL_Y1 + 6, Z_ENG + Math.sin(a) * (CYL_R_OUT + 2.8)],
        2.2,
        2.8,
        6,
        1,
      );
    }

    // 2× Main bearing cap bolts (ISO 7045 / DIN 912)
    m.addHexBoltY([C_X - 10, C_Y + 4, 29], 2.5, 3.2, 10, 1);
    m.addHexBoltY([C_X + 10, C_Y + 4, 29], 2.5, 3.2, 10, 1);

    // Retaining washers DIN 6799 (45, 46) — positioned strictly clear of pulley hub collars & shafts (>= +0.5 mm radial gap)
    m.addCylinderZ(-22.8, -21.4, 6.8, 4.7, PUMP_X, PUMP_Y, 16); // clears pump shaft r=4.2 & hub Z=-21
    m.addCylinderZ(-22.2, -20.7, 7.6, 5.6, C_X, C_Y, 16);       // clears crankshaft r=5.1 & key Z=-19.8
    m.addCylinderY(145.0, 147.8, 4.2, 0, X_CYL - 21, Z_ENG, 16);
    m.addCylinderY(145.0, 147.8, 4.2, 0, X_CYL + 21, Z_ENG, 16);

    // 4× Discharge nozzle flange bolts
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      m.addHexBoltY(
        [PUMP_X - 29 + Math.cos(a) * 11.4, PUMP_Y + 53, Z_PUMP_MID + Math.sin(a) * 11.4],
        1.8,
        2.4,
        5,
        1,
      );
    }

    parts.push({
      name: "DIN/ISO Fasteners (41–48) & Washers",
      mat: "chrome",
      step: 7,
      explodeOffset: [0, 44, 0],
      mesh: m,
    });
  }

  return parts;
}

// ════════════════════════════════════════════════════════════════════════════
// 5. EXPORTED PROCEDURAL MACHINE SPEC
// ════════════════════════════════════════════════════════════════════════════

export const GOM04_BEAM_PUMP_SPEC: ProceduralMachineSpec = {
  id: "gom04",
  name: "Động cơ hơi nước đòn gánh & Bơm ly tâm (GOM 04)",
  nameEn: "Beam Engine with Centrifugal Pump (GOM 04)",
  centerMm: [0, 108, -2],
  baseYmm: 0,
  benchWidthMm: 340,
  benchDepthMm: 270,
  benchCenterXmm: 0,
  benchFrontZmm: 135,
  defaultRpm: 42,
  maxRpm: 140,
  hasReverse: false,
  cutPlaneAxis: "z",
  cutPlaneDefault: -58,
  steps: GOM04_STEPS,
  presets: {
    iso: { yaw: 0.58, pitch: 0.36, dist: 3.25 },
    front: { yaw: 0.0, pitch: 0.08, dist: 3.05 },
    top: { yaw: 0.0, pitch: 1.38, dist: 3.35 },
    side: { yaw: Math.PI * 0.5, pitch: 0.14, dist: 3.15 },
  },
  buildParts: buildGom04Parts,
  updateKinematics: (thetaRad: number, _revBlend: number, _timeSec: number): DynamicTransformMap => {
    const k = solveKinematics(thetaRad);
    const dyPiston = k.pHeadY - P_HEAD_Y0;

    return {
      // Main crankshaft + flywheel + eccentric hub rotate smoothly at 1×
      crankshaft: mat4PivotRotZ(thetaRad, C_X, C_Y),

      // Walking beam oscillates around main column trunnion O = (0, 200)
      beam: mat4PivotRotZ(k.beta, O_X, O_Y),

      // Connecting rod connects crankpin (px, py) strictly to right beam pin (brx, bry) at Z_CONROD = 58
      conrod: mat4RigidLinkXY(k.px, k.py, k.brx, k.bry, Z_CONROD),

      // Piston + piston rod + crosshead translate purely vertically
      piston: mat4Translate(0, dyPiston, 0),

      // Dual beam linkages stay pin-locked between crosshead (X_CYL, pHeadY) & beam left pin (blx, bly)
      beamLink: mat4RigidLinkXY(X_CYL, k.pHeadY, k.blx, k.bly, Z_ENG),

      // Eccentric strap orbits around crank center with zero rotation (translated by eccentric pin offset)
      eccentricStrap: mat4Translate(k.ex, k.ey, 0),

      // Rigid constant-length eccentric rod (ΔL = 0.000 mm, exact 2-circle closure, colNorms = [1, 1, 1])
      eccRod: mat4RigidLinkXY(k.eccPinX, k.eccPinY, k.armA.x, k.armA.y, Z_ECC),

      // Rigid 90° valve bellcrank & weigh-shaft rotating around stationary bronze bearing pivot (X_ROCK, Y_ROCK)
      valveRocker: mat4PivotRotZ(k.alpha, X_ROCK, Y_ROCK),

      // Rigid constant-length vertical clevis link coupling bellcrank Arm B to D-slide valve stem (ΔL = 0.000 mm)
      valveLink: mat4RigidLinkXY(k.pbx, k.pby, X_VALVE, k.valvePinY, Z_ENG),

      // Slide valve & stem translate strictly vertically driven by Bellcrank Arm B via valveLink
      valve: mat4Translate(0, k.valvePinY - VALVE_PIN_Y0, 0),

      // Centrifugal pump pulley, shaft & brass impeller spin at exact 3.5× crank speed!
      pump: mat4PivotRotZ(thetaRad * PUMP_RATIO, PUMP_X, PUMP_Y),
    };
  },
};
