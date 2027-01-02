// GOM 02: Dual Horizontal Steam Engine for Factory Layout (P0001-000.000 / P0002)
// Source: InventorWizard — Galba, J. (15/01/2012), Sheet A2, Scale 1:2, Total Mass 9.906 kg
// Faithful 3D Core 9 WebGL2 PBR specification matching all 30 BOM parts & blueprint dimensions:
//   - Twin horizontal cylinder centerline spacing: 66 mm + 66 mm = 132 mm (Z = ±66 mm)
//   - Crankshaft-to-cylinder centerline distance: 240 mm (X_CRANK = -120, X_CYL = +120 mm)
//   - Crankshaft height above cast-iron bedplate deck: 43 mm (Y_BED_TOP = 42, Y_SHAFT = 85 mm)
//   - Central 6-spoked flywheel in recessed cast-iron pit (R_out = 68 mm, clears oak base at Y = 12 mm)
//   - Exact 90° phase offset between Engine 1 (+Z) and Engine 2 (-Z) for self-starting twin operation
//   - Exact pin-to-pin kinematic closure across 0..360° (conrods, pistons, crossheads, eccentrics, valve forks)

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
// 1. BLUEPRINT GEOMETRY CONSTANTS (mm space, 1:1 from P0001-000.000)
// ════════════════════════════════════════════════════════════════════════════

const Y_BENCH = 0;
const Y_OAK_TOP = 12;          // Heavy oiled oak factory plinth (Y = 0..12 mm)
const Y_BED_TOP = 42;          // Top surface of cast-iron main bedplate (Y = 12..42 mm)
const Y_SHAFT = Y_BED_TOP + 43; // Exact 43 mm shaft height from Section A-A (85 mm)

const X_CRANK = -120;          // Crankshaft centerline X
const X_CYL = 120;             // Cylinder mid-plane X (exact 240 mm from X_CRANK)

// Z axial layout (symmetric about central flywheel at Z = 0)
const Z_FW = 0;
const Z_FW_HALF_W = 11;        // Flywheel width = 22 mm (Z = -11..+11 mm)
const Z_PIT_HALF_W = 23;       // Flywheel pit opening (12 mm air gap each side!)
const Z_BRG = 36;              // Main bearing pedestals (Z = ±26..±46 mm)
const Z_CRANK_WEB = 56.5;      // Overhung crank webs (Z = ±53..±60 mm; 6 mm clear of bearing bush)
const Z_ENG = 66;              // Engine centerlines: exact 66 mm + 66 mm = 132 mm spacing!
const Z_ECC = 97;              // Outboard eccentric & steam chest valve plane (clears cylinder flange!)

// Flywheel dimensions (proportionally scaled to Section A-A)
const FW_R_OUT = 68;           // Bottom at Y = 85 - 68 = 17 mm -> 5 mm clear above oak plinth!
const FW_R_IN = 58;
const FW_HUB_R = 16;
const FW_BORE_R = 7.5;
const SHAFT_R = 7;

// Kinematic linkage dimensions (exact pin-to-pin closure!)
const R_CRANK = 22;            // Crank throw (44 mm stroke)
const L_CONROD = 118;          // Connecting rod center-to-center length (L/R = 5.36)
const L_PISTON_ROD = 122;      // Crosshead pin to piston center (mid-stroke piston at X = +120 mm)
const R_ECC = 6.5;             // Eccentric throw (13 mm slide-valve travel)
const L_ECC_ROD = 152;         // Eccentric pin to valve fork pin

// Mid-stroke crosshead X = -120 + sqrt(118² - 22²/2) ≈ -2 mm
const X_CH_MIN = X_CRANK - R_CRANK + L_CONROD; // -24 mm (BDC)
const X_CH_MAX = X_CRANK + R_CRANK + L_CONROD; // +20 mm (TDC)
const X_GUIDE_0 = -36;         // Crosshead guide outer frame (-36..+44 mm; clears conrod swing!)
const X_GUIDE_1 = 44;

// Cylinder envelope along X
const X_CYL_BORE_0 = 82;       // Inner bore spans +82..+158 mm (piston extremes: 89..151 mm)
const X_CYL_BORE_1 = 158;
const X_CYL_FRONT = 70;        // Front flange & stuffing box (+70..+82 mm)
const X_CYL_REAR = 170;        // Rear cover & bolt ring (+158..+170 mm)
const CYL_R_OUT = 19.5;
const CYL_R_IN = 14.5;
const CYL_FLANGE_R = 23.0;

// Pipe rack & manifold X
const X_RACK_1 = 184;
const X_RACK_2 = 200;
const Y_PIPE_IN = Y_SHAFT + 18;
const Y_PIPE_EX = Y_SHAFT - 10;

// ════════════════════════════════════════════════════════════════════════════
// 2. KINEMATIC SOLVER (Exact Pin-to-Pin Closure for Both Engines)
// ════════════════════════════════════════════════════════════════════════════

function solveEngine(theta: number): {
  crankX: number;
  crankY: number;
  chX: number;
  pistonX: number;
  eccX: number;
  eccY: number;
  forkX: number;
  valveDx: number;
} {
  // Crankpin position
  const crankX = X_CRANK + R_CRANK * Math.cos(theta);
  const crankY = Y_SHAFT + R_CRANK * Math.sin(theta);

  // Horizontal crosshead sliding on Y = Y_SHAFT
  const dy = crankY - Y_SHAFT;
  const chX = crankX + Math.sqrt(Math.max(1e-4, L_CONROD * L_CONROD - dy * dy));
  const pistonX = chX + L_PISTON_ROD;

  // Eccentric sheave (90° ahead of crank for authentic slide-valve timing)
  const phi = theta + Math.PI * 0.5;
  const eccX = X_CRANK + R_ECC * Math.cos(phi);
  const eccY = Y_SHAFT + R_ECC * Math.sin(phi);

  // Valve fork sliding horizontally on Y = Y_SHAFT
  const edy = eccY - Y_SHAFT;
  const forkX = eccX + Math.sqrt(Math.max(1e-4, L_ECC_ROD * L_ECC_ROD - edy * edy));
  const forkMid = X_CRANK + L_ECC_ROD;
  const valveDx = forkX - forkMid;

  return { crankX, crankY, chX, pistonX, eccX, eccY, forkX, valveDx };
}

// ════════════════════════════════════════════════════════════════════════════
// 3. HELPER GEOMETRY BUILDERS
// ════════════════════════════════════════════════════════════════════════════

function mat4RigidLinkXY(x0: number, y0: number, x1: number, y1: number, z = 0): Float32Array {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const angle = -Math.atan2(dx, dy);
  return mat4Mul(mat4Translate(x0, y0, z), mat4RotateZ(angle));
}

function addRigidBarY(
  mesh: PbrMeshBuilder,
  halfW: number,
  halfT: number,
  bossR: number,
  bossHalfT: number,
  y0: number,
  y1: number,
): void {
  // True constant-length mm-space bar strictly within Y = [y0, y1] (NO unit scaling!).
  mesh.addBox(-halfW, y0, -halfT, halfW, y1, halfT);
  if (bossR > 0 && bossHalfT > 0) {
    // Subtle chamfered web rib strictly inside [y0, y1]
    const span = y1 - y0;
    mesh.addBox(-halfW * 0.55, y0 + span * 0.14, -halfT * 1.12, halfW * 0.55, y0 + span * 0.86, halfT * 1.12);
  }
}

function addBoltCircleX(
  mesh: PbrMeshBuilder,
  x: number,
  cy: number,
  cz: number,
  pcdR: number,
  count: number,
  boltR: number,
  headH: number,
  dir: 1 | -1,
): void {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.PI / count;
    mesh.addHexBoltX([x, cy + Math.cos(a) * pcdR, cz + Math.sin(a) * pcdR], boltR, headH, 0, dir);
  }
}

function buildMainBearingHousing(mesh: PbrMeshBuilder, zCenter: number): void {
  const z0 = zCenter - 10;
  const z1 = zCenter + 10;
  // Base flange bolted to cast-iron bedplate (Y = 42..50 mm)
  mesh.addBox(X_CRANK - 26, Y_BED_TOP, z0 - 2, X_CRANK + 26, Y_BED_TOP + 8, z1 + 2);
  // Lower pedestal column stopping strictly below the bearing saddle outer rim (clear of shaft bore!)
  mesh.addBox(X_CRANK - 16, Y_BED_TOP + 8, z0, X_CRANK + 16, Y_SHAFT - 16, z1);
  // Split left/right pedestal cheeks flanking the bearing bore up to Y_SHAFT
  mesh.addBox(X_CRANK - 16, Y_SHAFT - 16, z0, X_CRANK - 11.2, Y_SHAFT, z1);
  mesh.addBox(X_CRANK + 11.2, Y_SHAFT - 16, z0, X_CRANK + 16, Y_SHAFT, z1);
  // Split bearing saddle ring (hollow bore R = 11.0 mm around brass bushing R = 10.4 mm!)
  mesh.addCylinderZ(z0, z1, 16, 11.0, X_CRANK, Y_SHAFT, 28);
  // Upper bearing cap side bolting ears flanking the bearing bore
  mesh.addBox(X_CRANK - 20, Y_SHAFT + 1.5, z0, X_CRANK - 11.2, Y_SHAFT + 10, z1);
  mesh.addBox(X_CRANK + 11.2, Y_SHAFT + 1.5, z0, X_CRANK + 20, Y_SHAFT + 10, z1);
  // Upper bearing cap bridge sitting cleanly above the saddle ring
  mesh.addBox(X_CRANK - 14, Y_SHAFT + 11.5, z0 + 1, X_CRANK + 14, Y_SHAFT + 16, z1 - 1);
  // Chamfered buttress ribs fore/aft
  mesh.addBox(X_CRANK - 22, Y_BED_TOP + 8, zCenter - 3, X_CRANK - 16, Y_BED_TOP + 22, zCenter + 3);
  mesh.addBox(X_CRANK + 16, Y_BED_TOP + 8, zCenter - 3, X_CRANK + 22, Y_BED_TOP + 22, zCenter + 3);
}

function buildCrossheadContainer(mesh: PbrMeshBuilder, zCenter: number): void {
  const hw = 14.5; // Half width along Z for bedplate mounting foot
  const z0 = zCenter - hw;
  const z1 = zCenter + hw;
  // Front & rear bedplate mounting pads
  mesh.addBox(X_GUIDE_0 - 2, Y_BED_TOP, z0, X_GUIDE_0 + 10, Y_BED_TOP + 8, z1);
  mesh.addBox(X_GUIDE_1 - 10, Y_BED_TOP, z0, X_GUIDE_1 + 2, Y_BED_TOP + 8, z1);
  // Front & rear vertical pedestal legs lifting flange rings to Y_SHAFT
  mesh.addBox(X_GUIDE_0, Y_BED_TOP + 8, zCenter - 11, X_GUIDE_0 + 7, Y_SHAFT - 16.5, zCenter + 11);
  mesh.addBox(X_GUIDE_1 - 7, Y_BED_TOP + 8, zCenter - 11, X_GUIDE_1, Y_SHAFT - 16.5, zCenter + 11);
  // Front flange ring (rIn = 14.0 clears crosshead corner radius 12.32 mm & conrod swing!)
  mesh.addCylinderX(X_GUIDE_0, X_GUIDE_0 + 7, 18.5, 14.0, Y_SHAFT, zCenter, 32);
  // Rear flange ring (rIn = 8.5 clears chrome piston rod R = 4.4 mm)
  mesh.addCylinderX(X_GUIDE_1 - 7, X_GUIDE_1, 18.5, 8.5, Y_SHAFT, zCenter, 32);
  // Open upper & lower cylindrical tie-rod guide bars anchoring into flange rings (r = hypot(12, 10) = 15.62 mm!)
  for (const dy of [-12.0, 12.0]) {
    for (const dz of [-10.0, 10.0]) {
      mesh.addCylinderX(X_GUIDE_0 + 6.5, X_GUIDE_1 - 6.5, 2.2, 0, Y_SHAFT + dy, zCenter + dz, 16);
    }
  }
  // Connecting neck web struts joining rear flange ring to cylinder front flange (X = +44..+70)
  mesh.addBox(X_GUIDE_1, Y_BED_TOP, zCenter - 14, X_CYL_FRONT, Y_BED_TOP + 10, zCenter + 14);
  mesh.addCylinderX(X_GUIDE_1, X_CYL_FRONT, 14, 9.5, Y_SHAFT, zCenter, 24);
}

function buildCylinderBody(mesh: PbrMeshBuilder, zCenter: number, sideSign: 1 | -1): void {
  // Base pedestal mounting cylinder solidly onto cast-iron bedplate
  mesh.addBox(X_CYL_FRONT + 4, Y_BED_TOP, zCenter - 22, X_CYL_REAR - 6, Y_BED_TOP + 14, zCenter + 22);
  mesh.addBox(X_CYL_FRONT + 10, Y_BED_TOP + 14, zCenter - 16, X_CYL_REAR - 12, Y_SHAFT - 16, zCenter + 16);

  // Main hollow horizontal steam cylinder barrel (outer R = 25, inner bore R = 18)
  mesh.addCylinderX(X_CYL_BORE_0, X_CYL_BORE_1, CYL_R_OUT, CYL_R_IN, Y_SHAFT, zCenter, 36);
  // Heavy front & rear bolting flanges
  mesh.addCylinderX(X_CYL_BORE_0 - 6, X_CYL_BORE_0, CYL_FLANGE_R, CYL_R_IN, Y_SHAFT, zCenter, 36);
  mesh.addCylinderX(X_CYL_BORE_1, X_CYL_BORE_1 + 6, CYL_FLANGE_R, CYL_R_IN, Y_SHAFT, zCenter, 36);

  // Steam port bridge connecting cylinder outer wall to outboard steam chest (clears bore & chest!)
  const zBridge0 = sideSign > 0 ? zCenter + CYL_R_OUT : -Z_ECC + 7.1;
  const zBridge1 = sideSign > 0 ? Z_ECC - 7.1 : zCenter - CYL_R_OUT;
  mesh.addBox(X_CYL - 24, Y_SHAFT - 11, zBridge0, X_CYL + 24, Y_SHAFT + 11, zBridge1);
}

function buildSteamChest(mesh: PbrMeshBuilder, zCenter: number, sideSign: 1 | -1): void {
  const zValve = sideSign * Z_ECC;
  const z0 = zValve - 6.5;
  const z1 = zValve + 6.5;
  // Hollow valve chest rectangular body flanking the cylinder (X = +92..+148 mm; inner bore clears valve rod!)
  // Side walls (inner & outer Z)
  mesh.addBox(X_CYL - 28, Y_SHAFT - 15, z0, X_CYL + 28, Y_SHAFT + 15, z0 + 2.5);
  mesh.addBox(X_CYL - 28, Y_SHAFT - 15, z1 - 2.5, X_CYL + 28, Y_SHAFT + 15, z1);
  // Top & bottom walls
  mesh.addBox(X_CYL - 28, Y_SHAFT + 6.5, z0 + 2.5, X_CYL + 28, Y_SHAFT + 15, z1 - 2.5);
  mesh.addBox(X_CYL - 28, Y_SHAFT - 15, z0 + 2.5, X_CYL + 28, Y_SHAFT - 6.5, z1 - 2.5);
  // Solid rear (+X) end wall (clears valve rod max X = 110.5 mm)
  mesh.addBox(X_CYL + 20, Y_SHAFT - 6.5, z0 + 2.5, X_CYL + 28, Y_SHAFT + 6.5, z1 - 2.5);
  // Front (-X) end wall with valve-rod clearance opening (Y_SHAFT ± 4.0)
  mesh.addBox(X_CYL - 28, Y_SHAFT + 4.0, z0 + 2.5, X_CYL - 24, Y_SHAFT + 6.5, z1 - 2.5);
  mesh.addBox(X_CYL - 28, Y_SHAFT - 6.5, z0 + 2.5, X_CYL - 24, Y_SHAFT - 4.0, z1 - 2.5);
  // End boss for valve rod stuffing box (-X side, hollow around R = 2.5 mm valve rod)
  mesh.addCylinderX(X_CYL - 34, X_CYL - 28, 6.4, 3.6, Y_SHAFT, zValve, 20);
}

function buildCrankArm(mesh: PbrMeshBuilder, zWebCenter: number, zPinSign: 1 | -1, phaseRad: number): void {
  const c = Math.cos(phaseRad);
  const s = Math.sin(phaseRad);
  const p1: Vec3 = [X_CRANK + R_CRANK * c, Y_SHAFT + R_CRANK * s, zWebCenter];
  // Heavy counterweighted teardrop inner crank arm (Item 10)
  const pTail: Vec3 = [X_CRANK - 12 * c, Y_SHAFT - 12 * s, zWebCenter];
  mesh.addBarBetween(pTail, p1, 10, 3.5);
  // Hub boss around crankshaft (strictly clear of connecting rod big-end!)
  mesh.addCylinderZ(zWebCenter - 3.8, zWebCenter + 3.8, 12.5, SHAFT_R, X_CRANK, Y_SHAFT, 24);
  // Outer return crank web bridging crankpin back to outer eccentric shaft stub (true cranked throw!)
  const zOuterWeb = zWebCenter + zPinSign * 19.0; // ±75.5 mm (±72.0..±79.0 mm)
  const pOuterEnd: Vec3 = [X_CRANK + R_CRANK * c, Y_SHAFT + R_CRANK * s, zOuterWeb];
  const pOuterTail: Vec3 = [X_CRANK - 10 * c, Y_SHAFT - 10 * s, zOuterWeb];
  mesh.addBarBetween(pOuterTail, pOuterEnd, 9, 3.5);
  mesh.addCylinderZ(zOuterWeb - 3.5, zOuterWeb + 3.5, 11.5, SHAFT_R, X_CRANK, Y_SHAFT, 22);
  // Crankpin spanning cleanly from inner web through connecting rod big-end to outer return web
  const pinZ0 = zPinSign > 0 ? zWebCenter - 3.5 : zOuterWeb - 3.5;
  const pinZ1 = zPinSign > 0 ? zOuterWeb + 3.5 : zWebCenter + 3.5;
  mesh.addCylinderZ(pinZ0, pinZ1, 4.6, 0, p1[0], p1[1], 20);
}

// ════════════════════════════════════════════════════════════════════════════
// 4. ASSEMBLY STEPS (7 Logical Shop Steps)
// ════════════════════════════════════════════════════════════════════════════

const STEPS: readonly MachineStepSpec[] = [
  {
    title: "Bệ gỗ sồi & Đế gang nhà máy",
    titleEn: "Oak Foundation & Cast-Iron Bedplate",
    detail: "Đặt bệ gỗ sồi tẩm dầu, lắp bệ gang có hố bánh đà trung tâm và bu-lông neo móng.",
    detailEn: "Set oiled oak plinth, mount cast-iron bedplate with central flywheel pit and anchor bolts.",
  },
  {
    title: "Gối trục chính & Khung trượt chữ thập",
    titleEn: "Main Pillow Blocks & Crosshead Guides",
    detail: "Định vị hai gối trục chính lót bạc đồng, khung dẫn hướng hở hông và bệ đỡ xi-lanh.",
    detailEn: "Align twin brass-bushed pillow blocks, open-sided crosshead guides, and cylinder pedestals.",
  },
  {
    title: "Trục khuỷu, Bánh đà & Lệch tâm 90°",
    titleEn: "Crankshaft, Central Flywheel & Eccentrics",
    detail: "Lắp trục khuỷu thép không gỉ, bánh đà 6 nan trung tâm, hai má khuỷu lệch pha 90° và cam lệch tâm.",
    detailEn: "Install stainless crankshaft, 6-spoked flywheel, 90° offset crank arms, and brass eccentrics.",
  },
  {
    title: "Cặp xi-lanh hơi & Buồng phân phối",
    titleEn: "Twin Cylinders & Steam Chests",
    detail: "Bắt chặt hai xi-lanh ngang khoảng cách 132 mm, nắp trước/sau, hộp chèn đồng và buồng van.",
    detailEn: "Bolt twin horizontal cylinders at 132 mm spacing with end covers, brass glands, and valve chests.",
  },
  {
    title: "Piston, Con trượt & Thanh truyền",
    titleEn: "Pistons, Crossheads & Connecting Rods",
    detail: "Lắp piston, cần piston mạ crôm, con trượt đồng và thanh truyền khép kín pin-to-pin.",
    detailEn: "Fit pistons, chrome rods, brass crossheads, and pin-to-pin connecting rods with big-end caps.",
  },
  {
    title: "Cơ cấu van lệch tâm & Cần lắc",
    titleEn: "Eccentric Straps & Rocker Valve Gear",
    detail: "Lắp vòng đai lệch tâm, thanh kéo, gối đỡ cần lắc bằng đồng và ty van trượt ngang.",
    detailEn: "Assemble eccentric straps, rods, brass rocker bearings, valve forks, and horizontal slide-valve rods.",
  },
  {
    title: "Đường ống hơi đồng & Giá đỡ ống",
    titleEn: "Copper Steam Piping & Pipe Racks",
    detail: "Dựng 3 giá đỡ ống thép, ống góp hơi vào/ra bằng đồng và rắc-co M6×0.5.",
    detailEn: "Install 3 steel pipe racks, copper inlet/exhaust manifolds, and M6×0.5 brass unions.",
  },
];

// ════════════════════════════════════════════════════════════════════════════
// 5. MAIN MACHINE SPECIFICATION
// ════════════════════════════════════════════════════════════════════════════

export const GOM02_FACTORY_STEAM_SPEC: ProceduralMachineSpec = {
  id: "gom02",
  name: "Động cơ hơi nước đôi nhà máy (GOM 02)",
  nameEn: "Dual Horizontal Steam Engine for Factory Layout (P0002)",
  scaleMmToWorld: 0.0085,
  centerMm: [16, 76, 0],
  baseYmm: Y_BENCH,
  benchWidthMm: 470,
  benchDepthMm: 290,
  benchCenterXmm: 18,
  benchFrontZmm: 145,
  defaultRpm: 58,
  maxRpm: 160,
  hasReverse: false,
  cutPlaneAxis: "z",
  cutPlaneDefault: 66,
  steps: STEPS,
  presets: {
    iso: { yaw: 0.72, pitch: 0.40, dist: 4.35 },
    front: { yaw: 0.0, pitch: 0.14, dist: 4.15 },
    top: { yaw: 0.0, pitch: 1.44, dist: 4.55 },
    side: { yaw: Math.PI * 0.5, pitch: 0.16, dist: 3.60 },
  },

  buildParts(): MachinePartDef[] {
    const parts: MachinePartDef[] = [];

    // ── STEP 0: Oak Foundation & Cast-Iron Bedplate ─────────────────────────
    const oakBase = new PbrMeshBuilder();
    // Main heavy oiled oak plinth (Y = 0..12 mm, solidly grounded on bench)
    oakBase.addBox(-208, Y_BENCH, -122, 224, Y_OAK_TOP, 122);
    // Slight stepped decorative lower bevel lip
    oakBase.addBox(-214, Y_BENCH, -128, 230, 5, 128);
    parts.push({
      name: "Oak Factory Foundation Plinth",
      mat: "oak",
      step: 1,
      explodeOffset: [0, -28, 0],
      mesh: oakBase,
    });

    const castBed = new PbrMeshBuilder();
    // Left (+Z) and Right (-Z) cast-iron bedplate platforms flanking the central flywheel pit!
    castBed.addBox(-192, Y_OAK_TOP, Z_PIT_HALF_W, 178, Y_BED_TOP, 108);
    castBed.addBox(-192, Y_OAK_TOP, -108, 178, Y_BED_TOP, -Z_PIT_HALF_W);
    // End bridge rails connecting both sides fore (-X) and aft (+X) outside flywheel sweep
    castBed.addBox(-198, Y_OAK_TOP, -Z_PIT_HALF_W, -182, Y_BED_TOP - 4, Z_PIT_HALF_W);
    castBed.addBox(48, Y_OAK_TOP, -Z_PIT_HALF_W, 178, Y_BED_TOP, Z_PIT_HALF_W);
    // Subtle flywheel pit rim coping
    castBed.addBox(-182, Y_OAK_TOP, -Z_PIT_HALF_W, -172, Y_OAK_TOP + 6, Z_PIT_HALF_W);
    castBed.addBox(42, Y_OAK_TOP, -Z_PIT_HALF_W, 48, Y_OAK_TOP + 6, Z_PIT_HALF_W);
    // Rear pipe rack deck plate
    castBed.addBox(178, Y_OAK_TOP, -108, 214, Y_OAK_TOP + 12, 108);
    // Corner cast mounting ears
    for (const [bx, bz] of [
      [-186, 114], [170, 114], [-186, -114], [170, -114],
      [-6, 114], [-6, -114],
    ] as [number, number][]) {
      castBed.addCylinderY(Y_OAK_TOP, Y_OAK_TOP + 10, 8, 0, bx, bz, 16);
    }
    parts.push({
      name: "Cast-Iron Main Bedplate with Flywheel Pit",
      mat: "castIron",
      step: 1,
      explodeOffset: [0, -12, 0],
      mesh: castBed,
    });

    // Bedplate anchor bolts & brass nameplate plaque
    const bedBolts = new PbrMeshBuilder();
    for (const [bx, bz] of [
      [-186, 114], [170, 114], [-186, -114], [170, -114],
      [-6, 114], [-6, -114],
    ] as [number, number][]) {
      bedBolts.addHexBoltY([bx, Y_OAK_TOP + 10, bz], 4.2, 3.6, 0, 1);
    }
    parts.push({
      name: "Foundation Anchor Bolts (Steel)",
      mat: "steel",
      step: 1,
      explodeOffset: [0, -18, 0],
      mesh: bedBolts,
    });

    // ── STEP 1: Engine Frames, Main Pillow Blocks & Crosshead Guides ────────
    const pillowBlocks = new PbrMeshBuilder();
    buildMainBearingHousing(pillowBlocks, Z_BRG);
    buildMainBearingHousing(pillowBlocks, -Z_BRG);
    parts.push({
      name: "Main Bearing Pillow Blocks (Item 5)",
      mat: "oilRed",
      step: 2,
      explodeOffset: [0, 18, 0],
      mesh: pillowBlocks,
    });

    const bearingBrass = new PbrMeshBuilder();
    for (const zS of [1, -1] as const) {
      const zC = zS * Z_BRG;
      // Brass split journal bushing protruding 1 mm each side for realism (clears shaft R=7.0 & saddle R=11.0!)
      bearingBrass.addCylinderZ(zC - 11, zC + 11, 10.4, SHAFT_R + 0.6, X_CRANK, Y_SHAFT, 28);
    }
    parts.push({
      name: "Main Bearing Bushings (Brass)",
      mat: "brass",
      step: 2,
      explodeOffset: [0, 26, 0],
      mesh: bearingBrass,
    });

    const bearingBolts = new PbrMeshBuilder();
    for (const zS of [1, -1] as const) {
      const zC = zS * Z_BRG;
      for (const dx of [-16, 16]) {
        bearingBolts.addHexBoltY([X_CRANK + dx, Y_SHAFT + 10, zC], 3.2, 3.2, 0, 1);
      }
      for (const dx of [-21, 21]) {
        bearingBolts.addHexBoltY([X_CRANK + dx, Y_BED_TOP + 8, zC], 3.2, 3.0, 0, 1);
      }
    }
    parts.push({
      name: "Bearing Cap Studs & Domed Nuts (Items 27/30)",
      mat: "chrome",
      step: 2,
      explodeOffset: [0, 32, 0],
      mesh: bearingBolts,
    });

    const guideFrames = new PbrMeshBuilder();
    buildCrossheadContainer(guideFrames, Z_ENG);
    buildCrossheadContainer(guideFrames, -Z_ENG);
    parts.push({
      name: "Crosshead Guide Containers (Item 2)",
      mat: "oilRed",
      step: 2,
      explodeOffset: [0, 16, 0],
      cuttable: true,
      mesh: guideFrames,
    });

    // ── STEP 2: Main Crankshaft, Central Flywheel, Crank Arms & Eccentrics ──
    const crankGroup = new PbrMeshBuilder();
    // Main central stainless steel crankshaft (ends at inner crank webs Z = ±53 mm so crank throws are open!)
    crankGroup.addCylinderZ(-53, 53, SHAFT_R, 0, X_CRANK, Y_SHAFT, 28);
    // Outer eccentric shaft stubs emerging from outer return crank webs (Z = ±79 mm)
    crankGroup.addCylinderZ(79, 108, SHAFT_R, 0, X_CRANK, Y_SHAFT, 28);
    crankGroup.addCylinderZ(-108, -79, SHAFT_R, 0, X_CRANK, Y_SHAFT, 28);
    // Shaft collar rings flanking main bearings
    crankGroup.addCylinderZ(Z_FW_HALF_W + 1, Z_FW_HALF_W + 5, 10.5, SHAFT_R, X_CRANK, Y_SHAFT, 24);
    crankGroup.addCylinderZ(-Z_FW_HALF_W - 5, -Z_FW_HALF_W - 1, 10.5, SHAFT_R, X_CRANK, Y_SHAFT, 24);
    // Keyed twin double-webbed crank arms (exact 90° twin offset!)
    buildCrankArm(crankGroup, Z_CRANK_WEB, 1, 0);
    buildCrankArm(crankGroup, -Z_CRANK_WEB, -1, Math.PI * 0.5);
    parts.push({
      name: "Crankshaft & 90° Crank Arms (Items 6/10)",
      mat: "steel",
      step: 3,
      explodeOffset: [-30, 34, 0],
      dynamicGroup: "crankshaft",
      mesh: crankGroup,
    });

    // Central 6-spoked Flywheel (Item 7) — oil-red painted web/spokes + turned steel outer rim!
    const fwWeb = new PbrMeshBuilder();
    fwWeb.addSpokedFlywheelZ(-Z_FW_HALF_W + 1, Z_FW_HALF_W - 1, FW_R_IN + 3, FW_R_IN - 2, FW_HUB_R, FW_BORE_R, 6, X_CRANK, Y_SHAFT);
    parts.push({
      name: "Central Flywheel Spokes & Hub (Item 7, Oil Red)",
      mat: "oilRed",
      step: 3,
      explodeOffset: [-30, 48, 0],
      dynamicGroup: "crankshaft",
      mesh: fwWeb,
    });

    const fwRim = new PbrMeshBuilder();
    fwRim.addCylinderZ(-Z_FW_HALF_W, Z_FW_HALF_W, FW_R_OUT, FW_R_IN + 1, X_CRANK, Y_SHAFT, 56);
    parts.push({
      name: "Central Flywheel Machined Rim (Item 7, Stainless Steel)",
      mat: "steel",
      step: 3,
      explodeOffset: [-30, 48, 0],
      dynamicGroup: "crankshaft",
      mesh: fwRim,
    });

    // Twin Brass Eccentric Sheaves (Item 8) rotating with crankshaft at Z = ±88 mm (90° ahead of crank!)
    const eccSheaves = new PbrMeshBuilder();
    for (const [zS, theta0] of [[1, 0], [-1, Math.PI * 0.5]] as const) {
      const phi0 = theta0 + Math.PI * 0.5;
      const ex = X_CRANK + R_ECC * Math.cos(phi0);
      const ey = Y_SHAFT + R_ECC * Math.sin(phi0);
      const zC = zS * Z_ECC;
      eccSheaves.addCylinderZ(zC - 4, zC + 4, 14.5, 0, ex, ey, 28);
      // Flanking shaft hub bosses strictly clear of eccentric strap Z span (zC ± 3.6 mm)
      eccSheaves.addCylinderZ(zC - 6.0, zC - 4.3, 10.2, SHAFT_R, X_CRANK, Y_SHAFT, 22);
      eccSheaves.addCylinderZ(zC + 4.3, zC + 6.0, 10.2, SHAFT_R, X_CRANK, Y_SHAFT, 22);
    }
    parts.push({
      name: "Twin Brass Eccentric Sheaves (Item 8)",
      mat: "brass",
      step: 3,
      explodeOffset: [-30, 34, 0],
      dynamicGroup: "crankshaft",
      mesh: eccSheaves,
    });

    // ── STEP 3: Twin Cylinders & Valve Chests ───────────────────────────────
    const cylBodies = new PbrMeshBuilder();
    buildCylinderBody(cylBodies, Z_ENG, 1);
    buildCylinderBody(cylBodies, -Z_ENG, -1);
    parts.push({
      name: "Twin Horizontal Cylinder Barrels (Item 1)",
      mat: "oilRed",
      step: 4,
      explodeOffset: [32, 22, 0],
      cuttable: true,
      mesh: cylBodies,
    });

    const cylCovers = new PbrMeshBuilder();
    for (const zS of [1, -1] as const) {
      const zC = zS * Z_ENG;
      // Front bolted cover ring (with piston rod bore R = 5.5)
      cylCovers.addCylinderX(X_CYL_FRONT, X_CYL_BORE_0 - 6, CYL_FLANGE_R, 5.5, Y_SHAFT, zC, 36);
      // Rear solid domed cylinder cover
      cylCovers.addCylinderX(X_CYL_BORE_1 + 6, X_CYL_REAR, CYL_FLANGE_R, 0, Y_SHAFT, zC, 36);
      cylCovers.addFrustumX(X_CYL_REAR, X_CYL_REAR + 6, 18, 13, Y_SHAFT, zC, 32);
      // Side steam chest housing
      buildSteamChest(cylCovers, zC, zS);
    }
    parts.push({
      name: "Cylinder End Covers & Steam Chests (Item 1)",
      mat: "oilRed",
      step: 4,
      explodeOffset: [42, 24, 0],
      cuttable: true,
      mesh: cylCovers,
    });

    const cylTrim = new PbrMeshBuilder();
    for (const zS of [1, -1] as const) {
      const zC = zS * Z_ENG;
      const zV = zS * Z_ECC;
      // Front stuffing box gland nut (brass, clears R=4.4 chrome rod!)
      cylTrim.addCylinderX(X_CYL_FRONT - 7, X_CYL_FRONT, 8.8, 5.1, Y_SHAFT, zC, 6);
      // Valve chest stuffing box gland nut (brass, clears R=2.5 valve rod!)
      cylTrim.addCylinderX(X_CYL - 39, X_CYL - 34, 6.2, 3.2, Y_SHAFT, zV, 6);
      // Cylinder cover bolt circles (front & rear)
      addBoltCircleX(cylTrim, X_CYL_REAR, Y_SHAFT, zC, 20.5, 8, 2.0, 2.4, 1);
      addBoltCircleX(cylTrim, X_CYL_FRONT, Y_SHAFT, zC, 20.5, 8, 2.0, 2.4, -1);
    }
    parts.push({
      name: "Brass Stuffing Glands & Cap Bolts (Items 15/27)",
      mat: "brass",
      step: 4,
      explodeOffset: [46, 30, 0],
      mesh: cylTrim,
    });

    // ── STEP 4: Reciprocating Pistons, Crossheads & Connecting Rods ─────────
    for (const [idx, zS] of [[1, 1], [2, -1]] as const) {
      const zC = zS * Z_ENG;

      // Crosshead clevis block (forked on -X side so connecting rod swings cleanly inside!)
      const crosshead = new PbrMeshBuilder();
      // Upper & lower slipper plates (inner faces Y_SHAFT ± 6.6 mm)
      crosshead.addBox(-11, Y_SHAFT - 9.2, zC - 8.2, 11, Y_SHAFT - 6.6, zC + 8.2);
      crosshead.addBox(-11, Y_SHAFT + 6.6, zC - 8.2, 11, Y_SHAFT + 9.2, zC + 8.2);
      // Solid front (+X) block connecting to chrome piston rod
      crosshead.addBox(4.8, Y_SHAFT - 6.6, zC - 8.2, 11, Y_SHAFT + 6.6, zC + 8.2);
      // Side clevis cheek plates flanking connecting rod (slot zC ± 4.0 mm) with wrist-pin clearance hole (±3.0 mm)
      for (const [zc0, zc1] of [[zC - 8.2, zC - 4.0], [zC + 4.0, zC + 8.2]] as [number, number][]) {
        crosshead.addBox(-11, Y_SHAFT - 6.6, zc0, -3.0, Y_SHAFT + 6.6, zc1);
        crosshead.addBox(3.0, Y_SHAFT - 6.6, zc0, 4.8, Y_SHAFT + 6.6, zc1);
        crosshead.addBox(-3.0, Y_SHAFT - 6.6, zc0, 3.0, Y_SHAFT - 3.0, zc1);
        crosshead.addBox(-3.0, Y_SHAFT + 3.0, zc0, 3.0, Y_SHAFT + 6.6, zc1);
      }
      // Coaxial hollow wrist-pin bosses protruding outside cheek plates (rIn = 3.0 clears steel pin R = 2.5!)
      crosshead.addCylinderZ(zC - 9.5, zC - 4.0, 5.4, 3.0, 0, Y_SHAFT, 20);
      crosshead.addCylinderZ(zC + 4.0, zC + 9.5, 5.4, 3.0, 0, Y_SHAFT, 20);
      parts.push({
        name: `Crosshead Block #${idx} (Item 11, Brass)`,
        mat: "brass",
        step: 5,
        explodeOffset: [0, 38, zS * 16],
        dynamicGroup: `ch${idx}`,
        mesh: crosshead,
      });

      // Steel wrist pin spanning cleanly through crosshead bosses and connecting rod small-end eye
      const wristPin = new PbrMeshBuilder();
      wristPin.addCylinderZ(zC - 9.5, zC + 9.5, 2.5, 0, 0, Y_SHAFT, 18);
      parts.push({
        name: `Crosshead Wrist Pin #${idx} (Steel)`,
        mat: "steel",
        step: 5,
        explodeOffset: [0, 38, zS * 22],
        dynamicGroup: `ch${idx}`,
        mesh: wristPin,
      });

      const pistonAsm = new PbrMeshBuilder();
      // Gleaming chrome piston rod from crosshead (+11) to piston center (L_PISTON_ROD)
      pistonAsm.addCylinderX(11, L_PISTON_ROD - 6, 4.4, 0, Y_SHAFT, zC, 22);
      // Machined steel piston head inside cylinder bore (R = 13.8 mm for crisp 0.7 mm bore fit!)
      pistonAsm.addCylinderX(L_PISTON_ROD - 9, L_PISTON_ROD + 9, 13.8, 0, Y_SHAFT, zC, 32);
      parts.push({
        name: `Piston & Chrome Rod #${idx} (Item 1 Sub-asm)`,
        mat: "chrome",
        step: 5,
        explodeOffset: [18, 38, zS * 16],
        dynamicGroup: `ch${idx}`,
        mesh: pistonAsm,
      });

      // True constant-length mm connecting rod with hollow big-end & small-end eyes (zero air gap, zero penetration!)
      const conrodBar = new PbrMeshBuilder();
      // Hollow big-end eye wrapping brass bigEnd (rOut = 8.6) with 0.4 mm radial clearance
      conrodBar.addCylinderZ(-3.2, 3.2, 11.4, 9.0, 0, 0, 24);
      // Hollow small-end eye wrapping steel wristPin (rOut = 2.5) with 0.4 mm radial clearance
      conrodBar.addCylinderZ(-3.2, 3.2, 4.4, 2.9, 0, L_CONROD, 20);
      // Connecting rod shank joining both hollow eye walls cleanly
      addRigidBarY(conrodBar, 2.2, 3.0, 4, 3.2, 10.2, L_CONROD - 3.5);
      parts.push({
        name: `Connecting Rod #${idx} (Item 3, Steel)`,
        mat: "steel",
        step: 5,
        explodeOffset: [-10, 44, zS * 20],
        dynamicGroup: `conrod${idx}`,
        mesh: conrodBar,
      });

      // Brass big-end bearing journal block riding on crankpin (R_in = 5.3 mm clears R = 4.6 mm pin!)
      const bigEnd = new PbrMeshBuilder();
      bigEnd.addCylinderZ(zC - 4.5, zC + 4.5, 8.6, 5.3, 0, 0, 24);
      parts.push({
        name: `Connecting Rod Big-End Cap #${idx} (Brass)`,
        mat: "brass",
        step: 5,
        explodeOffset: [-14, 44, zS * 20],
        dynamicGroup: `bigEnd${idx}`,
        mesh: bigEnd,
      });
    }

    // ── STEP 5: Eccentric Straps, Valve Rods & Rocker Bearings ──────────────
    const rockerBrgs = new PbrMeshBuilder();
    for (const zS of [1, -1] as const) {
      const zV = zS * Z_ECC;
      // Stationary brass valve-rod guide bearing at X = +50..+64 mm (clears fork max X = +46.5 mm by 3.5 mm!)
      rockerBrgs.addBox(50, Y_BED_TOP, zV - 5.8, 64, Y_SHAFT - 6.5, zV + 5.8);
      rockerBrgs.addCylinderX(50, 64, 6.8, 3.2, Y_SHAFT, zV, 20);
      // Tie-plate anchoring guide bracket to main bedplate (clear of crosshead neck foot pad!)
      const zTie0 = zS > 0 ? Z_ENG + 16.2 : zV - 5.8;
      const zTie1 = zS > 0 ? zV + 5.8 : -Z_ENG - 16.2;
      rockerBrgs.addBox(48, Y_BED_TOP, zTie0, 66, Y_BED_TOP + 10, zTie1);
    }
    parts.push({
      name: "Rocker Bearings & Guide Studs (Items 12/13, Brass)",
      mat: "brass",
      step: 6,
      explodeOffset: [0, 26, 0],
      mesh: rockerBrgs,
    });

    for (const [idx, zS] of [[1, 1], [2, -1]] as const) {
      const zV = zS * Z_ECC;

      // Steel eccentric strap clamping the rotating brass eccentric sheave
      const eccStrap = new PbrMeshBuilder();
      eccStrap.addCylinderZ(zV - 3.6, zV + 3.6, 18.5, 15.2, 0, 0, 28);
      eccStrap.addBox(-4, -22, zV - 3.6, 4, -18, zV + 3.6);
      eccStrap.addBox(-4, 18, zV - 3.6, 4, 22, zV + 3.6);
      parts.push({
        name: `Eccentric Strap #${idx} (Item 9, Steel)`,
        mat: "darkSteel",
        step: 6,
        explodeOffset: [-18, 30, zS * 24],
        dynamicGroup: `eccStrap${idx}`,
        mesh: eccStrap,
      });

      // Eccentric rod with saddle foot mating eccStrap & hollow small-end eye mating valveFork pin!
      const eccRod = new PbrMeshBuilder();
      // Saddle flange seated flush outside eccStrap outer rim (rOut = 18.5 mm, 0.3 mm clearance)
      eccRod.addBox(-4.2, 18.8, -2.6, 4.2, 21.5, 2.6);
      // Hollow small-end eye wrapping valveFork pin (R = 2.4 mm) with 0.4 mm radial clearance
      eccRod.addCylinderZ(-2.0, 2.0, 4.6, 2.8, 0, L_ECC_ROD, 20);
      // Eccentric rod bar connecting saddle flange to small-end eye wall cleanly
      addRigidBarY(eccRod, 2.2, 1.8, 0, 0, 20.5, L_ECC_ROD - 3.6);
      parts.push({
        name: `Eccentric Rod #${idx} (Item 9)`,
        mat: "steel",
        step: 6,
        explodeOffset: [-6, 32, zS * 24],
        dynamicGroup: `eccRod${idx}`,
        mesh: eccRod,
      });

      // Brass clevis valve fork + pin + sliding horizontal valve rod entering steam chest
      const valveFork = new PbrMeshBuilder();
      valveFork.addCylinderZ(zV - 5.2, zV + 5.2, 2.4, 0, 0, Y_SHAFT, 16);
      valveFork.addBox(-3.2, Y_SHAFT - 4.2, zV - 5.2, 5.2, Y_SHAFT + 4.2, zV - 3.0);
      valveFork.addBox(-3.2, Y_SHAFT - 4.2, zV + 3.0, 5.2, Y_SHAFT + 4.2, zV + 5.2);
      valveFork.addBox(5.2, Y_SHAFT - 4.2, zV - 5.2, 8.2, Y_SHAFT + 4.2, zV + 5.2);
      valveFork.addCylinderX(8.2, 72, 2.5, 0, Y_SHAFT, zV, 16);
      parts.push({
        name: `Valve Fork & Slide Valve Rod #${idx} (Item 14, Brass)`,
        mat: "brass",
        step: 6,
        explodeOffset: [10, 32, zS * 24],
        dynamicGroup: `valve${idx}`,
        mesh: valveFork,
      });
    }

    // ── STEP 6: Copper Steam Collector Piping & Steel Pipe Racks ────────────
    const pipeRacks = new PbrMeshBuilder();
    for (const zR of [-Z_ENG, 0, Z_ENG]) {
      // 3 Steel PipeRacks (Item 20) matching blueprint Section A-A (open around pipe bores!)
      pipeRacks.addBox(X_RACK_1 - 5, Y_OAK_TOP + 12, zR - 5, X_RACK_2 + 5, Y_PIPE_EX - 7.5, zR + 5);
      pipeRacks.addBox(X_RACK_1 + 4, Y_PIPE_EX + 7.5, zR - 4, X_RACK_2 - 4, Y_PIPE_IN - 7.5, zR + 4);
      pipeRacks.addCylinderZ(zR - 5.5, zR + 5.5, 8.2, 4.8, X_RACK_1 + 8, Y_PIPE_EX, 20);
      pipeRacks.addCylinderZ(zR - 5.5, zR + 5.5, 8.2, 4.8, X_RACK_1 + 8, Y_PIPE_IN, 20);
    }
    parts.push({
      name: "Steel Pipe Racks ×3 (Item 20)",
      mat: "darkSteel",
      step: 7,
      explodeOffset: [26, 20, 0],
      mesh: pipeRacks,
    });

    // Live Steam Entry Manifold (Item 18, Copper) — simple horizontal header across 3 pipe racks
    const steamEntry = new PbrMeshBuilder();
    const zV1 = Z_ECC;
    const zV2 = -Z_ECC;
    // Header running along Z across the 3 pipe racks
    steamEntry.addTubePath(
      [
        [X_RACK_1 + 8, Y_PIPE_IN, zV2 - 2],
        [X_RACK_1 + 8, Y_PIPE_IN, zV1 + 2],
      ],
      3.8,
      16,
    );
    // Twin curved copper branches into top of each steam chest (vertical drop flush above union nut!)
    for (const zV of [zV1, zV2]) {
      steamEntry.addTubePath(
        [
          [X_RACK_1 + 8, Y_PIPE_IN, zV],
          [X_CYL + 34, Y_PIPE_IN, zV],
          [X_CYL + 18, Y_SHAFT + 26, zV],
          [X_CYL + 10, Y_SHAFT + 26, zV],
          [X_CYL + 10, Y_SHAFT + 21.2, zV],
        ],
        3.4,
        14,
      );
    }
    parts.push({
      name: "Copper SteamPipe Entry Manifold (Item 18)",
      mat: "copper",
      step: 7,
      explodeOffset: [24, 34, 0],
      mesh: steamEntry,
    });

    // Exhaust Exit Manifold (Item 17, Copper) — simple horizontal header across 3 pipe racks
    const steamExit = new PbrMeshBuilder();
    steamExit.addTubePath(
      [
        [X_RACK_1 + 8, Y_PIPE_EX, zV2 - 2],
        [X_RACK_1 + 8, Y_PIPE_EX, zV1 + 2],
      ],
      4.0,
      16,
    );
    // Twin branches exiting rear of each steam chest (terminating flush behind exhaust union nut!)
    for (const zV of [zV1, zV2]) {
      steamExit.addTubePath(
        [
          [X_RACK_1 + 8, Y_PIPE_EX, zV],
          [X_CYL + 44, Y_PIPE_EX, zV],
          [X_CYL + 38, Y_SHAFT - 10, zV],
          [X_CYL + 34.7, Y_SHAFT - 10, zV],
        ],
        3.6,
        14,
      );
    }
    parts.push({
      name: "Copper SteamPipe Exit Manifold (Item 17)",
      mat: "copper",
      step: 7,
      explodeOffset: [28, 22, 0],
      mesh: steamExit,
    });

    // Brass M6×0.5 Union Connectors (Items 15/16)
    const fittings = new PbrMeshBuilder();
    for (const zV of [zV1, zV2]) {
      // Inlet union nut seated flush above steam chest top (Y_SHAFT + 15.0)
      fittings.addCylinderY(Y_SHAFT + 15.6, Y_SHAFT + 20.6, 5.4, 0, X_CYL + 10, zV, 6);
      // Exhaust union nut seated flush behind steam chest rear wall (X_CYL + 28.0)
      fittings.addCylinderX(X_CYL + 28.6, X_CYL + 34.1, 5.6, 0, Y_SHAFT - 10, zV, 6);
    }
    parts.push({
      name: "Brass Piping Connectors M6×0.5 (Items 15/16)",
      mat: "brass",
      step: 7,
      explodeOffset: [26, 38, 0],
      mesh: fittings,
    });

    return parts;
  },

  updateKinematics(thetaRad: number): DynamicTransformMap {
    const e1 = solveEngine(thetaRad);
    const e2 = solveEngine(thetaRad + Math.PI * 0.5);

    const crankshaft = mat4PivotRotZ(thetaRad, X_CRANK, Y_SHAFT);

    // Engine 1 (+Z = +66 mm, Valve Plane = +88 mm)
    const ch1 = mat4Translate(e1.chX, 0, 0);
    const conrod1 = mat4RigidLinkXY(e1.crankX, e1.crankY, e1.chX, Y_SHAFT, Z_ENG);
    const bigEnd1 = mat4Mul(mat4Translate(e1.crankX, e1.crankY, 0), mat4RotateZ(0));
    const eccStrap1 = mat4Translate(e1.eccX, e1.eccY, 0);
    const eccRod1 = mat4RigidLinkXY(e1.eccX, e1.eccY, e1.forkX, Y_SHAFT, Z_ECC);
    const valve1 = mat4Translate(e1.forkX, 0, 0);

    // Engine 2 (-Z = -66 mm, Valve Plane = -88 mm, exact 90° phase offset)
    const ch2 = mat4Translate(e2.chX, 0, 0);
    const conrod2 = mat4RigidLinkXY(e2.crankX, e2.crankY, e2.chX, Y_SHAFT, -Z_ENG);
    const bigEnd2 = mat4Translate(e2.crankX, e2.crankY, 0);
    const eccStrap2 = mat4Translate(e2.eccX, e2.eccY, 0);
    const eccRod2 = mat4RigidLinkXY(e2.eccX, e2.eccY, e2.forkX, Y_SHAFT, -Z_ECC);
    const valve2 = mat4Translate(e2.forkX, 0, 0);

    return {
      crankshaft,
      ch1,
      conrod1,
      bigEnd1,
      eccStrap1,
      eccRod1,
      valve1,
      ch2,
      conrod2,
      bigEnd2,
      eccStrap2,
      eccRod2,
      valve2,
    };
  },
};

export { X_CH_MAX, X_CH_MIN, mat4Identity };
