// GOM 01: Vertical Twin Steam Engine with Reverse Gear (P0001)
// Faithful 2D→3D procedural WebGL2 PBR specification derived from:
//   - InventorWizard Sheet 1 (A1 Main Assembly, 1:2, 59 BOM items, 22.687 kg)
//   - Sheet 2 (Assembly Cylinder Piping Entry: 198 mm center span, 49 mm drop, 40.5 mm stub)
//   - Sheet 3 (Upper Cylinder Cover: Ø84 OD, Ø70 BCD × 8 bolts, Ø48 spigot, R24 dome)
//   - Sheet 4 (Reverse Gear Lever Link: 75 mm arm, Ø10 G8 bore, 54 mm boss)
//   - Sheet 5 (Steam Chest Slide Valve Rod: 124 mm total, 98 mm shoulder-to-clevis)
//
// Zero-collision X-layer separation table (crankshaft axis = X, motion plane = YZ):
//   Reverse Gear Lever (item 36)   : X = -146 .. -140  (mounted on left end of weigh-shaft)
//   Left Lever Link (item 37)      : X = -127.6 .. -122.4 (gap 1.2 mm to Drag Link)
//   Left Drag Link (item 38)       : X = -121.2 .. -116.8 (gap 4.1 mm to Eccentric A)
//   Left Eccentric A Fwd (item 9)  : X = -112.7 .. -108.3 (gap 6.3 mm to Link, bridged by cross-pin)
//   Left Stephenson Link (item 33) : X = -102 .. -96   (centered X = -99.0 mm)
//   Left Eccentric B Rev (item 9)  : X =  -89.7 .. -85.3 (gap 6.3 mm to Link, bridged by cross-pin)
//   Left Outer Bearing (item 4,7)  : X =  -76 .. -62   (gap 4.0 mm to Crank Web)
//   Left Crank Throw 0° (item 6)   : X =  -58 .. -30   (center X = -44.0 mm)
//   Center Bearing (item 5,8)      : X =  -18 .. +18   (gap 12.0 mm each side)
//   Right Crank Throw +90°         : X =  +30 .. +58   (center X = +44.0 mm)
//   Right Outer Bearing (item 4,7) : X =  +62 .. +76
//   Right Eccentric B Rev          : X =  +83 .. +92
//   Right Stephenson Link          : X =  +96 .. +102  (centered X = +99.0 mm)
//   Right Eccentric A Fwd          : X = +106 .. +115
//   Right Drag Link                : X = +117 .. +123
//   Right Lever Link               : X = +125 .. +131
//   Main Spoked Flywheel (item 35) : X = +138 .. +166  (gap 7.0 mm to Lever Link)
//
// Steam chest X-center span = (+99) - (-99) = 198.0 mm (exact match to Sheet 2).

import {
  mat4Identity,
  mat4Mul,
  mat4PivotRotX,
  mat4RotateX,
  mat4Translate,
  PbrMeshBuilder,
  type DynamicTransformMap,
  type MachinePartDef,
  type MachineStepSpec,
  type ProceduralMachineSpec,
  type Vec3,
} from "../webgl-pbr-engine";

// ── Master parametric dimensions (mm, Y-up) ──────────────────────────────────
const OAK_H = 30;
const BASE_TOP_Y = 50; // Base slab: Y = 30 .. 50 mm
const CRANK_Y = 102;   // Crankshaft centerline Y (mm)
const CRANK_Z = 0;
const CRANK_R = 22;    // Stroke = 44 mm
const CONROD_LEN = 96; // Pin-to-pin connecting rod length (lambda = 22/96 = 0.229)
const PROD_LEN = 98;   // Crosshead pin to piston center

const CYL_X_L = -44;
const CYL_X_R = 44;
const VALVE_X_L = -99; // Span = 198.0 mm (exact Sheet 2)
const VALVE_X_R = 99;

// Cylinder geometry (Y-coords)
const CYL_BOT_COVER_BOT = 248;
const CYL_BORE_BOT = 258;
const CYL_BORE_TOP = 334;
const CYL_UPPER_FLANGE_TOP = 342;
const PISTON_H = 20;   // At BDC (274): bot 264 (6 mm above 258). At TDC (318): top 328 (6 mm below 334).

// Steam chest geometry
const CHEST_BOT = 256;
const CHEST_TOP = 332;
const CHEST_CY = (CHEST_BOT + CHEST_TOP) * 0.5; // 294 mm

// Stephenson reverse gear parameters
const ECC_R = 11;              // Eccentric throw radius (valve stroke ≈ 14 mm full gear)
const ECC_ADVANCE = (108 * Math.PI) / 180; // 90° + 18° steam lap/lead advance
const ECC_ROD_LEN = 96;        // Rigid pin-to-pin eccentric rod length (ΔL = 0.000 mm)
const LINK_LEN = 52;           // Rigid chord length of Stephenson expansion link (pin B to pin A)
const LINK_ARC_S = -3.2;       // Curved link sagitta (concave toward crankshaft, bows up toward valve chest)
const DRAG_LINK_LEN = 40;      // Rigid drag link length (pin B to weigh-shaft lever tip W)
const WEIGH_Y = 154;           // Reverse gear weigh-shaft Y centerline
const WEIGH_Z = -60;           // Reverse gear weigh-shaft Z centerline (clear of crankshaft & link)
const WEIGH_MAX_ANG = 0.30;    // ±0.30 rad weigh-shaft swing for revBlend ∈ [-1, +1]
const DIE_Y_NOMINAL = 197;     // Midpoint of rigid die-block vertical travel
const LEVER_ARM_LEN = 44;      // Weigh-shaft lever link arm length (item 37, pointing +Y at neutral)
const WEIGH_BRK_X = 134;       // Symmetric ±X for weigh-shaft bearing brackets & bushings
const LEVER_LINK_X = 125;      // Symmetric ±X for lever links (item 37)
const DRAG_LINK_X = 119;       // Symmetric ±X for drag links (item 38)

// Pure rigid YZ-plane transform (translation + rotation around X, ZERO scaling: det=1, colNorms=[1,1,1]).
// Maps local (0, 0, 0) -> (x, y0, z0) and local (0, L, 0) along direction toward (x, y1, z1).
function mat4RigidLinkYZ(y0: number, z0: number, y1: number, z1: number, x = 0): Float32Array {
  const dy = y1 - y0;
  const dz = z1 - z0;
  // mat4RotateX(a) maps (0, 1, 0) -> (0, cos(a), sin(a))
  const angle = Math.atan2(dz, dy);
  return mat4Mul(mat4Translate(x, y0, z0), mat4RotateX(angle));
}

// Exact closed-form 2-circle intersection in the YZ plane
function intersectCirclesYZ(
  y1: number,
  z1: number,
  r1: number,
  y2: number,
  z2: number,
  r2: number,
  pickFirst: (aY: number, aZ: number, bY: number, bZ: number) => boolean,
): [number, number] {
  const dy = y2 - y1;
  const dz = z2 - z1;
  const d = Math.hypot(dy, dz) || 1e-6;
  const dClamped = Math.max(Math.abs(r1 - r2) + 1e-6, Math.min(r1 + r2 - 1e-6, d));
  const a = (r1 * r1 - r2 * r2 + dClamped * dClamped) / (2 * dClamped);
  const h = Math.sqrt(Math.max(0, r1 * r1 - a * a));
  const my = y1 + (a * dy) / d;
  const mz = z1 + (a * dz) / d;
  const py = -dz / d;
  const pz = dy / d;
  const ay = my + h * py;
  const az = mz + h * pz;
  const by = my - h * py;
  const bz = mz - h * pz;
  return pickFirst(ay, az, by, bz) ? [ay, az] : [by, bz];
}

// Solves twin-cylinder slider-crank + rigid constant-length Stephenson link closure for one bank
interface BankKinematics {
  pinY: number;
  pinZ: number;
  xhY: number;
  pistonY: number;
  eccAY: number;
  eccAZ: number;
  eccBY: number;
  eccBZ: number;
  linkPinAY: number;
  linkPinAZ: number;
  linkPinBY: number;
  linkPinBZ: number;
  dieY: number;
  valveY: number;
  wY: number;
  wZ: number;
}

function solveBank(phi: number, revBlend: number): BankKinematics {
  // Crankpin on YZ circle
  const pinY = CRANK_Y + CRANK_R * Math.cos(phi);
  const pinZ = CRANK_Z + CRANK_R * Math.sin(phi);

  // Exact slider-crank crosshead pin Y (strictly along Z = 0)
  const xhY = pinY + Math.sqrt(Math.max(1e-4, CONROD_LEN * CONROD_LEN - pinZ * pinZ));
  const pistonY = xhY + PROD_LEN;

  // Double eccentrics (±108° advance from crankpin)
  const phiA = phi + ECC_ADVANCE; // Forward eccentric (+Z pin side)
  const phiB = phi - ECC_ADVANCE; // Reverse eccentric (-Z pin side)
  const eccAY = CRANK_Y + ECC_R * Math.cos(phiA);
  const eccAZ = CRANK_Z + ECC_R * Math.sin(phiA);
  const eccBY = CRANK_Y + ECC_R * Math.cos(phiB);
  const eccBZ = CRANK_Z + ECC_R * Math.sin(phiB);

  // Weigh-shaft lever arm tip W(revBlend) — local arm points +Y at neutral (revBlend = 0)
  const weighAngle = -revBlend * WEIGH_MAX_ANG;
  const wY = WEIGH_Y + Math.cos(weighAngle) * LEVER_ARM_LEN;
  const wZ = WEIGH_Z + Math.sin(weighAngle) * LEVER_ARM_LEN;

  // Closed-form rigid Stephenson linkage (ΔL = 0.000 mm across ALL 360° × revBlend ∈ [-1, +1]):
  // 1. Rear link pin P_B = upper intersection of rigid eccRod B (ECC_ROD_LEN) & rigid dragLink (DRAG_LINK_LEN)
  const [linkPinBY, linkPinBZ] = intersectCirclesYZ(
    eccBY, eccBZ, ECC_ROD_LEN,
    wY, wZ, DRAG_LINK_LEN,
    (ay, _az, by, _bz) => ay >= by,
  );

  // 2. Forward link pin P_A = forward (+Z) intersection of rigid eccRod A (ECC_ROD_LEN) & rigid link (LINK_LEN)
  const [linkPinAY, linkPinAZ] = intersectCirclesYZ(
    eccAY, eccAZ, ECC_ROD_LEN,
    linkPinBY, linkPinBZ, LINK_LEN,
    (_ay, az, _by, bz) => az >= bz,
  );

  // 3. Die block rides cleanly inside the curved Stephenson link slot near stationary Z = 0
  const spanZ = linkPinAZ - linkPinBZ || 1;
  const t = Math.max(0, Math.min(1, (0 - linkPinBZ) / spanZ));
  const uDie = 2 * t - 1;
  const zArcDie = LINK_ARC_S * (1 - uDie * uDie);
  const linkChord = Math.hypot(linkPinAY - linkPinBY, linkPinAZ - linkPinBZ) || 1;
  const sinLink = (linkPinAZ - linkPinBZ) / linkChord;
  const dieY = linkPinBY + t * (linkPinAY - linkPinBY) - sinLink * zArcDie;

  // Valve rod spans straight up to D-slide valve centered at CHEST_CY
  const valveY = CHEST_CY + (dieY - DIE_Y_NOMINAL);

  return {
    pinY,
    pinZ,
    xhY,
    pistonY,
    eccAY,
    eccAZ,
    eccBY,
    eccBZ,
    linkPinAY,
    linkPinAZ,
    linkPinBY,
    linkPinBZ,
    dieY,
    valveY,
    wY,
    wZ,
  };
}

// Helper: add a flanged hex bolt ring along Y axis
function addBoltRingY(m: PbrMeshBuilder, cx: number, y: number, cz: number, bcdR: number, count: number, r: number, h: number): void {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    m.addHexBoltY([cx + Math.cos(a) * bcdR, y, cz + Math.sin(a) * bcdR], r, h, 0, 1);
  }
}

// Helper: add a flanged hex bolt ring along X axis
function addBoltRingX(m: PbrMeshBuilder, x: number, cy: number, cz: number, bcdR: number, count: number, r: number, h: number, dir: 1 | -1): void {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    m.addHexBoltX([x, cy + Math.cos(a) * bcdR, cz + Math.sin(a) * bcdR], r, h, 0, dir);
  }
}

// ── 7 Logical Shop Assembly Steps ────────────────────────────────────────────
const STEPS: readonly MachineStepSpec[] = [
  {
    title: "Đế gỗ sồi & biển đồng",
    titleEn: "Oak Plinth & Copper Plaque",
    detail: "Đế gỗ sồi vát cạnh dày 30 mm kèm biển tên đồng gắn 4 đinh tán góc trước.",
    detailEn: "Beveled 30 mm oak plinth with riveted copper base plaque.",
  },
  {
    title: "Bệ gang, gối trục đồng & khung chữ A",
    titleEn: "Cast Base, Brass Bearings & A-Frames",
    detail: "Bệ gang dày 20 mm, 3 gối trục đồng thau có vú mỡ và 2 khung cột chữ A dẫn hướng con trượt.",
    detailEn: "20 mm cast base, 3 split brass pillow blocks with lubricators, and twin A-frame standards.",
  },
  {
    title: "Trục khuỷu đôi 90° & bánh đà nan hoa",
    titleEn: "Twin 90° Crankshaft & Flywheel",
    detail: "Trục khuỷu thép lệch pha 90° tự khởi động và bánh đà gang 6 nan hoa Ø136 mm.",
    detailEn: "90°-offset twin crankshaft for self-starting and 6-spoke Ø136 mm cast iron flywheel.",
  },
  {
    title: "Xi-lanh đôi, pít-tông đồng & con trượt",
    titleEn: "Twin Cylinders, Bronze Pistons & Crossheads",
    detail: "Hai xi-lanh gang nắp vòm R24 (8 bu-lông Ø70 BCD), pít-tông đồng thanh kèm xéc-măng và con trượt đồng thau.",
    detailEn: "Twin cast iron cylinders with R24 domed covers, tin bronze pistons with rings, and brass crossheads.",
  },
  {
    title: "Hộp van trượt & lệch tâm kép",
    titleEn: "Valve Chests, Slide Valves & Eccentrics",
    detail: "Hai hộp van biên cách nhau 198 mm, van trượt đồng thanh và 4 bánh lệch tâm thép + vòng đồng thau.",
    detailEn: "Twin outer valve chests (198 mm span), bronze D-slide valves, and double eccentric assemblies.",
  },
  {
    title: "Cơ cấu đảo chiều Stephenson & cần đảo chiều thép",
    titleEn: "Stephenson Reverse Gear & Steel Lever",
    detail: "Thanh trượt cong đồng đỏ có chốt nối ngang xuyên tâm, tay kéo và cần đảo chiều thép gắn trực tiếp trên trục đảo chiều.",
    detailEn: "Curved copper expansion links with steel cross-pins, drag links, weigh-shaft, and steel reverse lever.",
  },
  {
    title: "Đường ống gom hơi đồng & bu-lông bôi trơn",
    titleEn: "Copper Steam Manifolds & Fasteners",
    detail: "Ống gom hơi vào (phía trước) & xả (phía sau) bằng đồng uốn mượt nối 2 hộp van qua bích đồng thau.",
    detailEn: "Swept copper entry/exit steam collector manifolds with brass glanse flanges and DIN fasteners.",
  },
];

// ── Build All Procedural Geometry ────────────────────────────────────────────
function buildParts(): MachinePartDef[] {
  const parts: MachinePartDef[] = [];

  // ── STEP 1: Oak Plinth (item 1) & Copper Base Plaque (item 2) ──────────────
  const oakPlinth = new PbrMeshBuilder();
  // Stepped bevel profile matching Sheet 1 A-A & 3D render
  oakPlinth.addBox(-192, 0, -124, 192, 23, 124);
  oakPlinth.addBox(-186, 23, -118, 186, 27, 118);
  oakPlinth.addBox(-180, 27, -112, 180, OAK_H, 112);
  // Subtle recessed underside shadow feet at corners
  for (const fx of [-165, 165]) {
    for (const fz of [-98, 98]) {
      oakPlinth.addCylinderY(0, 2, 10, 0, fx, fz, 12);
    }
  }
  parts.push({
    name: "Oak Plinth Stand (Item 1)",
    mat: "oak",
    step: 1,
    explodeOffset: [0, -28, 0],
    mesh: oakPlinth,
  });

  const plaque = new PbrMeshBuilder();
  // Seated cleanly on oak plinth left (-X) margin matching Sheet 1 top view & 3D render
  plaque.addBox(-178.5, OAK_H, -34, -160.5, OAK_H + 2.8, 34);
  parts.push({
    name: "Copper Base Plaque (Item 2)",
    mat: "copper",
    step: 1,
    explodeOffset: [-24, -14, 0],
    mesh: plaque,
  });

  const plaqueRivets = new PbrMeshBuilder();
  for (const rx of [-174.5, -164.5]) {
    for (const rz of [-29, 29]) {
      plaqueRivets.addCylinderY(OAK_H + 2.8, OAK_H + 4.4, 2.0, 0, rx, rz, 10);
    }
  }
  parts.push({
    name: "Plaque Brass Rivets",
    mat: "brass",
    step: 1,
    explodeOffset: [-28, -10, 0],
    mesh: plaqueRivets,
  });

  // ── STEP 2: Cast Base (item 3), Brass Bearings (4,5,7,8), A-Frame Standards (17)
  const basePlate = new PbrMeshBuilder();
  // Main slab terminates cleanly at X = +128 so flywheel (X=+138..+166) hangs beside it
  basePlate.addBox(-158, OAK_H, -88, 128, BASE_TOP_Y, 88);
  // Corner hold-down bosses
  for (const bx of [-136, 116]) {
    for (const bz of [-76, 76]) {
      basePlate.addCylinderY(BASE_TOP_Y, BASE_TOP_Y + 3, 10, 0, bx, bz, 16);
    }
  }
  // Raised machined bearing seat pads along X
  for (const bx of [-69, 0, 69]) {
    basePlate.addBox(bx - 12, BASE_TOP_Y, -34, bx + 12, BASE_TOP_Y + 12, 34);
  }
  // Rear weigh-shaft bearing brackets (left & right), stopped flush beneath bushing OD (WEIGH_Y - 8.5)
  for (const wx of [-WEIGH_BRK_X, WEIGH_BRK_X]) {
    basePlate.addBox(wx - 3.5, BASE_TOP_Y, WEIGH_Z - 9, wx + 3.5, WEIGH_Y - 8.5, WEIGH_Z + 9);
  }
  parts.push({
    name: "Cast Iron Base Plate & Pedestals (Item 3)",
    mat: "castIron",
    step: 2,
    explodeOffset: [0, -10, 0],
    mesh: basePlate,
  });

  // Base plate anchor cap nuts & bolts (items 44, 48, 53, 58)
  const baseBolts = new PbrMeshBuilder();
  for (const bx of [-136, 116]) {
    for (const bz of [-76, 76]) {
      baseBolts.addCylinderY(BASE_TOP_Y + 3, BASE_TOP_Y + 5, 7.5, 0, bx, bz, 12);
      baseBolts.addHexBoltY([bx, BASE_TOP_Y + 5, bz], 6.2, 6.5, 0, 1);
    }
  }
  parts.push({
    name: "Base Hold-Down Studs & Domed Nuts (Items 48, 53, 58)",
    mat: "steel",
    step: 2,
    explodeOffset: [0, 16, 0],
    mesh: baseBolts,
  });

  // 3× Soft Yellow Brass main bearing blocks (items 4, 5, 7, 8)
  const brassBearings = new PbrMeshBuilder();
  const bearingSpecs: [number, number][] = [
    [-76, -62], // Left outer
    [-18, 18],  // Center (wider)
    [62, 76],   // Right outer
  ];
  for (const [x0, x1] of bearingSpecs) {
    const midX = (x0 + x1) * 0.5;
    // Hollow lower cradle (leaves genuine bore clearance r=8.4 around r=7.8 shaft)
    brassBearings.addBox(x0, BASE_TOP_Y + 12, -26, x1, CRANK_Y - 8.4, 26);
    brassBearings.addBox(x0, CRANK_Y - 8.4, -26, x1, CRANK_Y, -8.4);
    brassBearings.addBox(x0, CRANK_Y - 8.4, 8.4, x1, CRANK_Y, 26);
    // Hollow upper split cap cheeks + rounded arch over shaft (rIn=8.4 > 7.8+0.4)
    brassBearings.addBox(x0, CRANK_Y + 1.0, -24, x1, CRANK_Y + 11, -8.4);
    brassBearings.addBox(x0, CRANK_Y + 1.0, 8.4, x1, CRANK_Y + 11, 24);
    brassBearings.addCylinderX(x0, x1, 16, 8.4, CRANK_Y, 0, 24);
    // Oil cup boss on top center (flush at arch OD Y=118)
    brassBearings.addCylinderY(CRANK_Y + 16, CRANK_Y + 23, 5.5, 2.2, midX, 0, 14);
    // Flanged cap ear bolts (2 per side)
    for (const bz of [-18, 18]) {
      brassBearings.addHexBoltY([midX, CRANK_Y + 11, bz], 3.8, 4.5, 16, 1);
    }
  }
  // Weigh-shaft brass bushings (hollow bore rIn=4.9 > shaft r=4.4+0.4, seated flush on bracket)
  for (const wx of [-WEIGH_BRK_X, WEIGH_BRK_X]) {
    brassBearings.addCylinderX(wx - 4.0, wx + 4.0, 8.5, 4.9, WEIGH_Y, WEIGH_Z, 18);
  }
  // Lubricating nipples (item 59)
  for (const mx of [-69, 0, 69]) {
    brassBearings.addFrustumY(CRANK_Y + 23, CRANK_Y + 29, 4.8, 2.5, mx, 0, 12);
  }
  parts.push({
    name: "Brass Main Bearings & Lubricators (Items 4, 5, 7, 8, 59)",
    mat: "brass",
    step: 2,
    explodeOffset: [0, 8, 0],
    mesh: brassBearings,
  });

  // Twin Welded/Cast Iron A-Frame Standards (item 17)
  const standards = new PbrMeshBuilder();
  for (const cx of [CYL_X_L, CYL_X_R]) {
    // Base mounting feet bolted outside crank path (Z = ±40..±72)
    for (const sgn of [-1, 1]) {
      const zIn = sgn * 36;
      const zOut = sgn * 68;
      // Foot flange
      standards.addBox(cx - 24, BASE_TOP_Y, Math.min(zIn, zOut), cx + 24, BASE_TOP_Y + 10, Math.max(zIn, zOut));
      // Tapered A-frame leg (4 stacked segments converging smoothly from ±52 to ±23)
      const legSteps = 6;
      for (let i = 0; i < legSteps; i++) {
        const t0 = i / legSteps;
        const t1 = (i + 1) / legSteps;
        const y0 = BASE_TOP_Y + 10 + t0 * (CYL_BOT_COVER_BOT - BASE_TOP_Y - 10);
        const y1 = BASE_TOP_Y + 10 + t1 * (CYL_BOT_COVER_BOT - BASE_TOP_Y - 10);
        const z0 = sgn * (52 - t0 * 28);
        const z1 = sgn * (52 - t1 * 28);
        const zCenter = (z0 + z1) * 0.5;
        const halfZ = 8.5 - t0 * 1.5;
        const halfX = 16 - t0 * 2;
        standards.addBox(cx - halfX, y0, zCenter - halfZ, cx + halfX, y1, zCenter + halfZ);
      }
      // Machined vertical crosshead guideway rail facing inside toward crosshead (gap to slipper Z=±14)
      standards.addBox(cx - 11, 152, sgn * 17, cx + 11, 236, sgn * 24);
      // Lower stiffening flange tying leg to crosshead guideway
      standards.addBox(cx - 13, 150, Math.min(sgn * 22, sgn * 38), cx + 13, 160, Math.max(sgn * 22, sgn * 38));
    }
    // Heavy upper deck ring supporting lower cylinder cover (rIn=17 clears hex packnut r=15.5)
    standards.addCylinderY(CYL_BOT_COVER_BOT - 12, CYL_BOT_COVER_BOT, 42, 17, cx, 0, 32);
  }
  // Valve rod guide brackets cantilevered strictly outside cylinder deck ring (|X| = 85..89) to guide boss at X = ±99
  for (const vx of [VALVE_X_L, VALVE_X_R]) {
    const sgn = vx < 0 ? -1 : 1;
    const deckEdgeX = (vx < 0 ? CYL_X_L : CYL_X_R) + sgn * 41.5;
    const bossInnerX = vx - sgn * 10.2;
    const xMin = Math.min(deckEdgeX, bossInnerX);
    const xMax = Math.max(deckEdgeX, bossInnerX);
    // Bracket arm & hollow valve rod guide boss (Y = 232..244, flush below brass packnut at Y = 244)
    standards.addBox(xMin, 236, -8, xMax, 244, 8);
    standards.addCylinderY(232, 244, 10.5, 4.0, vx, 0, 18);
  }
  parts.push({
    name: "A-Frame Standards — Machinery Green (Item 17)",
    mat: "machineryGreen",
    step: 2,
    explodeOffset: [0, 30, 0],
    mesh: standards,
  });

  // ── STEP 3: Twin 90° Crankshaft (item 6) & Spoked Cast Iron Flywheel (item 35)
  const crankMesh = new PbrMeshBuilder();
  // Main shaft journal split into 3 segments so crank throw pockets (-58..-30, +30..+58) stay open for connecting rods!
  crankMesh.addCylinderX(-132, -58, 7.8, 0, CRANK_Y, CRANK_Z, 28);
  crankMesh.addCylinderX(-30, 30, 7.8, 0, CRANK_Y, CRANK_Z, 28);
  crankMesh.addCylinderX(58, 172, 7.8, 0, CRANK_Y, CRANK_Z, 28);
  // Left crank throw (phase = 0° -> pin at +Y), exact X-thickness webs via addBox
  for (const [w0, w1] of [[-58, -53], [-35, -30]] as [number, number][]) {
    crankMesh.addBox(w0, CRANK_Y - 12, CRANK_Z - 10, w1, CRANK_Y + CRANK_R + 10, CRANK_Z + 10);
  }
  crankMesh.addCylinderX(-53, -35, 7.2, 0, CRANK_Y + CRANK_R, CRANK_Z, 20);
  // Right crank throw (phase = +90° -> pin at +Z), exact X-thickness webs via addBox
  for (const [w0, w1] of [[30, 35], [53, 58]] as [number, number][]) {
    crankMesh.addBox(w0, CRANK_Y - 10, CRANK_Z - 12, w1, CRANK_Y + 10, CRANK_Z + CRANK_R + 10);
  }
  crankMesh.addCylinderX(35, 53, 7.2, 0, CRANK_Y, CRANK_Z + CRANK_R, 20);
  // Double eccentric steel sheaves (4 sheaves total, strictly separated X-planes!)
  const eccSheaveData: [number, number, number, number][] = [
    // [x0, x1, crankPhase, eccSign (+1=fwd, -1=rev)]
    [-115, -106, 0, 1],                  // Left Ecc A (Fwd)
    [-92, -83, 0, -1],                   // Left Ecc B (Rev)
    [83, 92, Math.PI * 0.5, -1],         // Right Ecc B (Rev)
    [106, 115, Math.PI * 0.5, 1],        // Right Ecc A (Fwd)
  ];
  for (const [x0, x1, basePhi, sgn] of eccSheaveData) {
    const phiE = basePhi + sgn * ECC_ADVANCE;
    const ey = CRANK_Y + ECC_R * Math.cos(phiE);
    const ez = CRANK_Z + ECC_R * Math.sin(phiE);
    crankMesh.addCylinderX(x0 + 1.0, x1 - 1.0, 19.6, 7.8, ey, ez, 28);
  }
  parts.push({
    name: "Twin 90° Crankshaft & Eccentric Sheaves (Items 6, 9)",
    mat: "steel",
    step: 3,
    explodeOffset: [0, 14, 0],
    dynamicGroup: "crankshaft",
    mesh: crankMesh,
  });

  // Main Spoked Cast Iron Flywheel (item 35, X = +138..+166, OD Ø136 -> R=68, bottom Y=34 -> 4mm clear above oak!)
  const flywheelMesh = new PbrMeshBuilder();
  flywheelMesh.addSpokedFlywheelX(138, 166, 68, 54, 19, 7.8, 6, CRANK_Y, CRANK_Z);
  // Machined hub end collars
  flywheelMesh.addCylinderX(135, 139, 17, 7.8, CRANK_Y, CRANK_Z, 24);
  flywheelMesh.addCylinderX(165, 169, 17, 7.8, CRANK_Y, CRANK_Z, 24);
  parts.push({
    name: "Steel 6-Spoke Flywheel Ø136 (Item 35)",
    mat: "steel",
    step: 3,
    explodeOffset: [42, 0, 0],
    dynamicGroup: "crankshaft",
    mesh: flywheelMesh,
  });

  // Steel flywheel rim trim band for sharp metallic specular highlight
  const flywheelRim = new PbrMeshBuilder();
  flywheelRim.addCylinderX(140, 164, 68.4, 66.8, CRANK_Y, CRANK_Z, 48);
  parts.push({
    name: "Flywheel Machined Rim Band",
    mat: "steel",
    step: 3,
    explodeOffset: [42, 0, 0],
    dynamicGroup: "crankshaft",
    mesh: flywheelRim,
  });

  // ── STEP 4: Twin Cylinders (20,21), Covers (19,26), Pistons (22,23), Crossheads (14), Conrods (12,13)
  const cylinders = new PbrMeshBuilder();
  for (const cx of [CYL_X_L, CYL_X_R]) {
    // Hollow cast cylinder barrel (ID Ø48, OD Ø68 -> 10 mm wall)
    cylinders.addCylinderY(CYL_BORE_BOT, CYL_BORE_TOP, 34, 24, cx, 0, 36);
    // Lower flange (OD Ø80, seated flush on brass lower cover at Y = CYL_BORE_BOT = 258)
    cylinders.addCylinderY(CYL_BORE_BOT, CYL_BORE_BOT + 8, 40, 24, cx, 0, 36);
    // Upper flange (OD Ø82)
    cylinders.addCylinderY(CYL_BORE_TOP - 8, CYL_BORE_TOP, 41, 24, cx, 0, 36);
    // Outer cooling/casting reinforcement rib mid-barrel
    cylinders.addCylinderY(290, 302, 36, 33.5, cx, 0, 36);
    // Transfer boss joining cylinder barrel cleanly to outer steam chest
    const chestX = cx < 0 ? VALVE_X_L : VALVE_X_R;
    const xA = Math.min(cx + (cx < 0 ? -26 : 26), chestX + (cx < 0 ? 14 : -14));
    const xB = Math.max(cx + (cx < 0 ? -26 : 26), chestX + (cx < 0 ? 14 : -14));
    cylinders.addBox(xA, 271, -22, xB, 320, 22);
    // Upper Cylinder Cover (item 26, Sheet 3 exact geometry: Ø84 OD, 8 mm flange, R24 dome)
    cylinders.addCylinderY(CYL_BORE_TOP, CYL_UPPER_FLANGE_TOP, 42, 0, cx, 0, 36);
    // Stepped domed crown (smooth 4-ring frustum approximation of R24 dome)
    cylinders.addFrustumY(CYL_UPPER_FLANGE_TOP, CYL_UPPER_FLANGE_TOP + 3.5, 25, 21, cx, 0, 32);
    cylinders.addFrustumY(CYL_UPPER_FLANGE_TOP + 3.5, CYL_UPPER_FLANGE_TOP + 7.0, 21, 13, cx, 0, 32);
    cylinders.addFrustumY(CYL_UPPER_FLANGE_TOP + 7.0, CYL_UPPER_FLANGE_TOP + 9.5, 13, 4, cx, 0, 28);
  }
  parts.push({
    name: "Twin Cylinders & R24 Covers — Machinery Green (Items 20, 21, 26)",
    mat: "machineryGreen",
    step: 4,
    explodeOffset: [0, 52, 0],
    cuttable: true,
    mesh: cylinders,
  });

  // 8× Hex bolts per Upper Cylinder Cover (Ø70 BCD, Sheet 3 exact!)
  const cylBolts = new PbrMeshBuilder();
  for (const cx of [CYL_X_L, CYL_X_R]) {
    addBoltRingY(cylBolts, cx, CYL_UPPER_FLANGE_TOP, 0, 35, 8, 3.2, 4.2);
    // Lower flange bolts placed outside barrel OD (34 mm) on Ø74 BCD
    addBoltRingY(cylBolts, cx, CYL_BORE_BOT + 8, 0, 37.2, 8, 2.5, 4.0);
  }
  parts.push({
    name: "Cylinder Cover Cap Screws (Item 51, DIN 912)",
    mat: "darkSteel",
    step: 4,
    explodeOffset: [0, 74, 0],
    mesh: cylBolts,
  });

  // Lower brass cylinder covers & gland packnuts (items 18, 19)
  const lowerBrassGlands = new PbrMeshBuilder();
  for (const cx of [CYL_X_L, CYL_X_R]) {
    lowerBrassGlands.addCylinderY(CYL_BOT_COVER_BOT, CYL_BORE_BOT, 40, 5.2, cx, 0, 32);
    lowerBrassGlands.addCylinderY(236, CYL_BOT_COVER_BOT, 13.5, 5.2, cx, 0, 24);
    lowerBrassGlands.addCylinderY(239, 244, 15.5, 13.0, cx, 0, 6); // Hex nut grip
  }
  parts.push({
    name: "Brass Lower Cylinder Covers & Packnuts (Items 18, 19)",
    mat: "brass",
    step: 4,
    explodeOffset: [0, 28, 0],
    cuttable: true,
    mesh: lowerBrassGlands,
  });

  // Rubber packing seals (item 25)
  const rubberSeals = new PbrMeshBuilder();
  for (const cx of [CYL_X_L, CYL_X_R]) {
    rubberSeals.addCylinderY(246, 250, 10.5, 5.0, cx, 0, 20);
  }
  parts.push({
    name: "Cylinder Gland Packing Seals (Item 25)",
    mat: "rubber",
    step: 4,
    explodeOffset: [0, 24, 0],
    mesh: rubberSeals,
  });

  // Dynamic Tin Bronze Pistons + Steel Rings + Chrome Piston Rods + Brass Crossheads + Connecting Rods
  for (const side of ["L", "R"] as const) {
    const cx = side === "L" ? CYL_X_L : CYL_X_R;

    // Piston (built centered at Y = 0, translated by pistonY)
    const piston = new PbrMeshBuilder();
    piston.addCylinderY(-PISTON_H * 0.5, PISTON_H * 0.5, 23.6, 0, cx, 0, 32);
    piston.addCylinderY(PISTON_H * 0.5, PISTON_H * 0.5 + 3.5, 7.5, 0, cx, 0, 18); // Crown retaining nut boss
    parts.push({
      name: `Steel Steam Piston ${side} (Item 22)`,
      mat: "steel",
      step: 4,
      explodeOffset: [0, 64, 0],
      dynamicGroup: `piston_${side}`,
      mesh: piston,
    });

    // 2× Steel Piston Rings (item 23)
    const rings = new PbrMeshBuilder();
    rings.addCylinderY(-5.5, -3.0, 24.0, 21.5, cx, 0, 32);
    rings.addCylinderY(3.0, 5.5, 24.0, 21.5, cx, 0, 32);
    parts.push({
      name: `Piston Compression Rings ${side} (Item 23)`,
      mat: "steel",
      step: 4,
      explodeOffset: [0, 64, 0],
      dynamicGroup: `piston_${side}`,
      mesh: rings,
    });

    // Chrome Piston Rod (built relative to crosshead pin Y=0 up to bottom face of piston)
    const pRod = new PbrMeshBuilder();
    pRod.addCylinderY(0, PROD_LEN - PISTON_H * 0.5, 4.8, 0, cx, 0, 20);
    parts.push({
      name: `Polished Piston Rod ${side} (Item 24)`,
      mat: "chrome",
      step: 4,
      explodeOffset: [0, 48, 0],
      dynamicGroup: `crosshead_${side}`,
      mesh: pRod,
    });

    // Brass Crosshead Slipper (item 14, width Z = ±14 mm clears guideway at ±17 mm)
    const xh = new PbrMeshBuilder();
    xh.addBox(cx - 11, -9.5, -14, cx + 11, 9.5, 14);
    xh.addCylinderX(cx - 13, cx + 13, 6.2, 0, 0, 0, 18); // Wrist pin boss
    parts.push({
      name: `Brass Crosshead Slipper ${side} (Item 14)`,
      mat: "brass",
      step: 4,
      explodeOffset: [0, 36, 0],
      dynamicGroup: `crosshead_${side}`,
      mesh: xh,
    });

    // Connecting Rod shank (true rigid 96 mm length, pure rotation+translation via mat4RigidLinkYZ)
    const rodShank = new PbrMeshBuilder();
    rodShank.addBox(-4.2, 11.9, -4.6, 4.2, CONROD_LEN - 11.6, 4.6);
    parts.push({
      name: `Connecting Rod Shank ${side} (Item 13)`,
      mat: "steel",
      step: 4,
      explodeOffset: [0, 22, 0],
      dynamicGroup: `conrod_${side}`,
      mesh: rodShank,
    });

    // Hollow Brass Big-End Strap & Bearing Cap (item 12, rotates rigidly with conrod, rIn=7.7 clears crankpin r=7.2)
    const bigEnd = new PbrMeshBuilder();
    bigEnd.addCylinderX(-6.5, 6.5, 11.8, 7.7, 0, 0, 24);
    // Split cap bolting lugs strictly clear of main shaft (14.2 mm) & A-frame foot (14.0 mm)
    bigEnd.addBox(-6.0, -3.2, 11.2, 6.0, 3.2, 13.0);
    bigEnd.addBox(-6.0, -3.2, -13.0, 6.0, 3.2, -11.2);
    parts.push({
      name: `Brass Big-End Bearing ${side} (Item 12)`,
      mat: "brass",
      step: 4,
      explodeOffset: [0, 16, 0],
      dynamicGroup: `conrod_${side}`,
      mesh: bigEnd,
    });
  }

  // ── STEP 5: Steam Chests (28,39), Valve Plates (27), Slide Valves (30), Eccentrics (9,10)
  const steamChests = new PbrMeshBuilder();
  for (const vx of [VALVE_X_L, VALVE_X_R]) {
    // Hollow rectangular valve chest shell (open side facing outward sealed by bolted cover)
    const sgn = vx < 0 ? -1 : 1;
    // Inner valve face wall
    steamChests.addBox(vx - sgn * 14, CHEST_BOT, -24, vx - sgn * 9, CHEST_TOP, 24);
    // Top wall & hollow bottom wall (clear ±4.0 mm opening for r=3.0 slide valve rod)
    steamChests.addBox(vx - 14, CHEST_TOP - 6, -24, vx + 14, CHEST_TOP, 24);
    steamChests.addBox(vx - 14, CHEST_BOT, 4.0, vx + 14, CHEST_BOT + 6, 24);
    steamChests.addBox(vx - 14, CHEST_BOT, -24, vx + 14, CHEST_BOT + 6, -4.0);
    steamChests.addBox(vx - 14, CHEST_BOT, -4.0, vx - 4.0, CHEST_BOT + 6, 4.0);
    steamChests.addBox(vx + 4.0, CHEST_BOT, -4.0, vx + 14, CHEST_BOT + 6, 4.0);
    // Front & rear walls
    steamChests.addBox(vx - 14, CHEST_BOT, 18, vx + 14, CHEST_TOP, 24);
    steamChests.addBox(vx - 14, CHEST_BOT, -24, vx + 14, CHEST_TOP, -18);
    // Outer Steam Chest Cover (item 39)
    steamChests.addBox(vx + sgn * 12, CHEST_BOT - 3, -27, vx + sgn * 17, CHEST_TOP + 3, 27);
  }
  parts.push({
    name: "Steam Chests & Covers — Machinery Green (Items 28, 39)",
    mat: "machineryGreen",
    step: 5,
    explodeOffset: [0, 44, 0],
    cuttable: true,
    mesh: steamChests,
  });

  // Steam Chest Cover Bolts (item 52)
  const chestBolts = new PbrMeshBuilder();
  for (const vx of [VALVE_X_L, VALVE_X_R]) {
    const sgn = vx < 0 ? -1 : 1;
    const bx = vx + sgn * 17;
    for (const by of [CHEST_BOT + 2, CHEST_BOT + 26, CHEST_TOP - 26, CHEST_TOP - 2]) {
      for (const bz of [-21, 21]) {
        chestBolts.addHexBoltX([bx, by, bz], 2.8, 3.6, 0, sgn);
      }
    }
  }
  parts.push({
    name: "Steam Chest Cover Screws (Item 52)",
    mat: "darkSteel",
    step: 5,
    explodeOffset: [0, 48, 0],
    mesh: chestBolts,
  });

  // Brass Valve Packnuts & Valve Plates (items 27, 29)
  const valveBrass = new PbrMeshBuilder();
  for (const vx of [VALVE_X_L, VALVE_X_R]) {
    const sgn = vx < 0 ? -1 : 1;
    // Packnut seated flush between A-frame valve rod guide (Y=244) and steam chest bottom (Y=256)
    valveBrass.addCylinderY(CHEST_BOT - 12, CHEST_BOT, 9.5, 3.6, vx, 0, 20);
    valveBrass.addCylinderY(CHEST_BOT - 9, CHEST_BOT - 4, 11.2, 9.0, vx, 0, 6);
    // Valve plate seated strictly inside chest cavity clear of inner wall (±9.0) & slide valve (±5.8)
    const pA = vx - sgn * 8.6;
    const pB = vx - sgn * 6.2;
    valveBrass.addBox(Math.min(pA, pB), CHEST_BOT + 8, -16, Math.max(pA, pB), CHEST_TOP - 8, 16);
  }
  parts.push({
    name: "Brass Valve Plates & Packnuts (Items 27, 29)",
    mat: "brass",
    step: 5,
    explodeOffset: [0, 32, 0],
    mesh: valveBrass,
  });

  // Dynamic Slide Valves, Valve Rods, Eccentric Straps & Eccentric Rods
  for (const side of ["L", "R"] as const) {
    const vx = side === "L" ? VALVE_X_L : VALVE_X_R;
    const xEccA = side === "L" ? -110.5 : 110.5;
    const xEccB = side === "L" ? -87.5 : 87.5;

    // Bronze D-Slide Valve (item 30, clears valve plate at ±6.2)
    const slideValve = new PbrMeshBuilder();
    slideValve.addBox(vx - 5.8, -15, -12, vx + 5.8, 15, 12);
    parts.push({
      name: `Steel Slide Valve ${side} (Item 30)`,
      mat: "steel",
      step: 5,
      explodeOffset: [side === "L" ? -28 : 28, 38, 0],
      dynamicGroup: `valve_${side}`,
      mesh: slideValve,
    });

    // Chrome Slide Valve Rod (item 32) with forked clevis straddling Stephenson link in X
    const vRod = new PbrMeshBuilder();
    // Die block pin riding cleanly inside Stephenson link slot gap (±2.8 mm) at tilt up to ±36°
    vRod.addCylinderX(vx - 2.6, vx + 2.6, 2.0, 0, 0, 0, 14);
    // Forked clevis cheek plates straddling outside link X-faces (±3.0 mm -> 0.8 mm gap each side)
    vRod.addBox(vx - 5.2, -2.5, -2.6, vx - 3.8, 17.5, 2.6);
    vRod.addBox(vx + 3.8, -2.5, -2.6, vx + 5.2, 17.5, 2.6);
    // Upper yoke bridge strictly above top Stephenson rail (~7.7 mm tilted margin)
    vRod.addBox(vx - 5.2, 14.0, -3.2, vx + 5.2, 18.0, 3.2);
    // Vertical chrome valve rod extending from yoke bridge up to bottom face of slide valve
    vRod.addCylinderY(18.0, CHEST_CY - DIE_Y_NOMINAL - 15, 3.0, 0, vx, 0, 16);
    parts.push({
      name: `Slide Valve Rod ${side} (Item 32)`,
      mat: "chrome",
      step: 5,
      explodeOffset: [side === "L" ? -24 : 24, 24, 0],
      dynamicGroup: `valverod_${side}`,
      mesh: vRod,
    });

    // Brass Eccentric Straps (centered at local (0,0,0), translated to eccentric sheave center)
    for (const [tag, xPos] of [["A", xEccA], ["B", xEccB]] as const) {
      const strap = new PbrMeshBuilder();
      strap.addCylinderX(xPos - 4.0, xPos + 4.0, 24.5, 20.2, 0, 0, 28);
      // Ear clamping lugs strictly outside strap OD
      strap.addBox(xPos - 3.8, -3.5, 24.0, xPos + 3.8, 3.5, 29);
      strap.addBox(xPos - 3.8, -3.5, -29, xPos + 3.8, 3.5, -24.0);
      parts.push({
        name: `Brass Eccentric Strap ${side}-${tag} (Item 9)`,
        mat: "brass",
        step: 5,
        explodeOffset: [side === "L" ? -20 : 20, 0, 0],
        dynamicGroup: `eccstrap_${side}_${tag}`,
        mesh: strap,
      });

      // Steel Eccentric Rod (true rigid 96 mm length with hollow clevis eye mating cross-pin)
      const eccRod = new PbrMeshBuilder();
      // Lower flange foot seated just outside eccentric strap OD (r=24.5 mm)
      eccRod.addBox(-3.6, 24.7, -4.8, 3.6, 28.8, 4.8);
      // Shank extending flush to hollow clevis eye OD (ECC_ROD_LEN - 4.4)
      eccRod.addBox(-2.2, 28.8, -2.6, 2.2, ECC_ROD_LEN - 4.4, 2.6);
      // Hollow clevis eye centered at pin (0, ECC_ROD_LEN, 0); bore rIn=2.3 clears r=1.8 steel pin
      eccRod.addCylinderX(-2.2, 2.2, 4.4, 2.3, ECC_ROD_LEN, 0, 16);
      parts.push({
        name: `Eccentric Rod ${side}-${tag} (Item 10)`,
        mat: "steel",
        step: 5,
        explodeOffset: [side === "L" ? -20 : 20, 12, 0],
        dynamicGroup: `eccrod_${side}_${tag}`,
        mesh: eccRod,
      });
    }
  }

  // ── STEP 6: Stephenson Reverse Gear (33,34,36,37,38) & Cross-Pins ───────────
  const weighCrossPins = new PbrMeshBuilder();
  for (const side of ["L", "R"] as const) {
    const sgn = side === "L" ? -1 : 1;
    const vx = side === "L" ? VALVE_X_L : VALVE_X_R;
    const xLeverLink = side === "L" ? -LEVER_LINK_X : LEVER_LINK_X;

    // Rigid Curved Copper Stephenson Expansion Link (item 33, exact constant chord LINK_LEN = 52 mm)
    const linkMesh = new PbrMeshBuilder();
    const arcSegs = 10;
    const slotHalf = 3.2;
    const railThick = 3.4;
    for (let i = 0; i < arcSegs; i++) {
      const t0 = i / arcSegs;
      const t1 = (i + 1) / arcSegs;
      const tm = (t0 + t1) * 0.5;
      const um = 2 * tm - 1;
      const zOff = LINK_ARC_S * (1 - um * um);
      const y0 = t0 * LINK_LEN;
      const y1 = t1 * LINK_LEN;
      // Lower (-Z) and upper (+Z) curved arc rails leaving a clear curved slot for the die block
      linkMesh.addBox(-2.8, y0, zOff - slotHalf - railThick, 2.8, y1, zOff - slotHalf);
      linkMesh.addBox(-2.8, y0, zOff + slotHalf, 2.8, y1, zOff + slotHalf + railThick);
    }
    // End cross bridges tying both curved rails rigidly at Pin B (y=0) and Pin A (y=LINK_LEN)
    linkMesh.addBox(-3.0, -4.0, -6.6, 3.0, 1.5, 6.6);
    linkMesh.addBox(-3.0, LINK_LEN - 1.5, -6.6, 3.0, LINK_LEN + 4.0, 6.6);
    parts.push({
      name: `Copper Stephenson Link ${side} (Item 33)`,
      mat: "copper",
      step: 6,
      explodeOffset: [side === "L" ? -34 : 34, 18, 0],
      dynamicGroup: `stephlink_${side}`,
      mesh: linkMesh,
    });

    // Steel X-axis cross-pins bridging eccRod_A, eccRod_B & draglink into stephlink
    const linkPins = new PbrMeshBuilder();
    // Pin A (y = LINK_LEN): bridges stephlink (±99) outer face (±3.0) through hollow eccRod_A (±110.5)
    const pinAStart = Math.min(sgn * 3.1, sgn * 14.7);
    const pinAEnd = Math.max(sgn * 3.1, sgn * 14.7);
    linkPins.addCylinderX(pinAStart, pinAEnd, 1.8, 0, LINK_LEN, 0, 14);
    const headAStart = Math.min(sgn * 13.8, sgn * 14.8);
    const headAEnd = Math.max(sgn * 13.8, sgn * 14.8);
    linkPins.addCylinderX(headAStart, headAEnd, 2.8, 0, LINK_LEN, 0, 14);
    // Pin B outer (y = 0): bridges stephlink (±99) outer face (±3.0) through hollow draglink (±119)
    const pinBOutStart = Math.min(sgn * 3.1, sgn * 23.2);
    const pinBOutEnd = Math.max(sgn * 3.1, sgn * 23.2);
    linkPins.addCylinderX(pinBOutStart, pinBOutEnd, 1.8, 0, 0, 0, 14);
    const headBOutStart = Math.min(sgn * 22.3, sgn * 23.3);
    const headBOutEnd = Math.max(sgn * 22.3, sgn * 23.3);
    linkPins.addCylinderX(headBOutStart, headBOutEnd, 2.8, 0, 0, 0, 14);
    // Pin B inner (y = 0): bridges stephlink (±99) inner face (∓3.0) through hollow eccRod_B (±87.5)
    const pinBInStart = Math.min(-sgn * 3.1, -sgn * 14.7);
    const pinBInEnd = Math.max(-sgn * 3.1, -sgn * 14.7);
    linkPins.addCylinderX(pinBInStart, pinBInEnd, 1.8, 0, 0, 0, 14);
    const headBInStart = Math.min(-sgn * 13.8, -sgn * 14.8);
    const headBInEnd = Math.max(-sgn * 13.8, -sgn * 14.8);
    linkPins.addCylinderX(headBInStart, headBInEnd, 2.8, 0, 0, 0, 14);
    parts.push({
      name: `Stephenson Link Steel Cross-Pins ${side}`,
      mat: "steel",
      step: 6,
      explodeOffset: [side === "L" ? -34 : 34, 18, 0],
      dynamicGroup: `stephlink_${side}`,
      mesh: linkPins,
    });

    // Rigid Copper Drag Link (item 38, exact constant length DRAG_LINK_LEN = 40 mm, hollow pin eyes)
    const dragMesh = new PbrMeshBuilder();
    dragMesh.addBox(-2.0, 4.2, -2.6, 2.0, DRAG_LINK_LEN - 4.2, 2.6);
    dragMesh.addCylinderX(-2.2, 2.2, 4.2, 2.3, 0, 0, 16);
    dragMesh.addCylinderX(-2.2, 2.2, 4.2, 2.3, DRAG_LINK_LEN, 0, 16);
    parts.push({
      name: `Reverse Gear Drag Link ${side} (Item 38)`,
      mat: "copper",
      step: 6,
      explodeOffset: [side === "L" ? -38 : 38, 12, -16],
      dynamicGroup: `draglink_${side}`,
      mesh: dragMesh,
    });

    // Reverse Gear Lever Link (item 37, pointing +Y at neutral, hollow shaft boss & hollow pin eye)
    const levLinkMesh = new PbrMeshBuilder();
    levLinkMesh.addBox(xLeverLink - 2.2, WEIGH_Y + 7.2, WEIGH_Z - 4.6, xLeverLink + 2.2, WEIGH_Y + LEVER_ARM_LEN - 5.8, WEIGH_Z + 4.6);
    levLinkMesh.addCylinderX(xLeverLink - 2.6, xLeverLink + 2.6, 7.2, 4.6, WEIGH_Y, WEIGH_Z, 18);
    levLinkMesh.addCylinderX(xLeverLink - 2.6, xLeverLink + 2.6, 5.8, 2.3, WEIGH_Y + LEVER_ARM_LEN, WEIGH_Z, 16);
    parts.push({
      name: `Reverse Gear Lever Link ${side} (Item 37)`,
      mat: "bronze",
      step: 6,
      explodeOffset: [side === "L" ? -44 : 44, 12, -24],
      dynamicGroup: "weighshaft",
      mesh: levLinkMesh,
    });

    // Steel X-axis cross-pin W bridging levLink (±125) through hollow dragLink tip (±119)
    const pinW0 = Math.min(xLeverLink + sgn * 3.6, sgn * 115.8);
    const pinW1 = Math.max(xLeverLink + sgn * 3.6, sgn * 115.8);
    weighCrossPins.addCylinderX(pinW0, pinW1, 1.8, 0, WEIGH_Y + LEVER_ARM_LEN, WEIGH_Z, 14);
    const headW0 = Math.min(xLeverLink + sgn * 2.7, xLeverLink + sgn * 3.7);
    const headW1 = Math.max(xLeverLink + sgn * 2.7, xLeverLink + sgn * 3.7);
    weighCrossPins.addCylinderX(headW0, headW1, 2.8, 0, WEIGH_Y + LEVER_ARM_LEN, WEIGH_Z, 14);
    const capW0 = Math.min(sgn * 115.7, sgn * 116.7);
    const capW1 = Math.max(sgn * 115.7, sgn * 116.7);
    weighCrossPins.addCylinderX(capW0, capW1, 2.8, 0, WEIGH_Y + LEVER_ARM_LEN, WEIGH_Z, 14);
  }

  parts.push({
    name: "Weigh-Shaft Lever Cross-Pins",
    mat: "steel",
    step: 6,
    explodeOffset: [0, 12, -24],
    dynamicGroup: "weighshaft",
    mesh: weighCrossPins,
  });

  // Reverse Gear Weigh-Shaft Rod (item 34, spanning entire width behind cylinders!)
  const weighShaft = new PbrMeshBuilder();
  weighShaft.addCylinderX(-146, WEIGH_BRK_X + 4.5, 4.4, 0, WEIGH_Y, WEIGH_Z, 18);
  parts.push({
    name: "Reverse Gear Weigh-Shaft Rod (Item 34)",
    mat: "steel",
    step: 6,
    explodeOffset: [0, 14, -36],
    dynamicGroup: "weighshaft",
    mesh: weighShaft,
  });

  // All-Steel Reverse Gear Lever (item 36) mounted directly on left end of weigh-shaft at X = -142
  const revLever = new PbrMeshBuilder();
  revLever.addCylinderX(-145.6, -139.6, 8.2, 4.6, WEIGH_Y, WEIGH_Z, 18);
  revLever.addBox(-144.6, WEIGH_Y + 8.3, WEIGH_Z - 4.4, -140.6, WEIGH_Y + 96, WEIGH_Z + 4.4);
  revLever.addCylinderY(WEIGH_Y + 96, WEIGH_Y + 118, 5.2, 0, -142.6, WEIGH_Z, 16);
  parts.push({
    name: "Reverse Gear Lever (Item 36)",
    mat: "steel",
    step: 6,
    explodeOffset: [-52, 8, -28],
    dynamicGroup: "weighshaft",
    mesh: revLever,
  });

  // ── STEP 7: Copper Steam Entry/Exit Collector Piping (Items 40, 41, 42) ──────
  // Sheet 2 exact dimensions: 198 mm center-to-center span between valve chests!
  const entryPipe = new PbrMeshBuilder();
  // Front Steam Inlet Manifold (+Z = +56 mm), split cleanly to terminate flush at collector block X = ±14
  entryPipe.addTubePath(
    [
      [VALVE_X_L, CHEST_CY, 24],
      [VALVE_X_L, CHEST_CY, 46],
      [VALVE_X_L + 10, CHEST_CY, 56],
      [-14, CHEST_CY, 56],
    ],
    6.5,
    14,
  );
  entryPipe.addTubePath(
    [
      [14, CHEST_CY, 56],
      [VALVE_X_R - 10, CHEST_CY, 56],
      [VALVE_X_R, CHEST_CY, 46],
      [VALVE_X_R, CHEST_CY, 24],
    ],
    6.5,
    14,
  );
  // Central Steam Inlet stub extending outward from collector block face (+Z = 68..84)
  entryPipe.addTubePath([[0, CHEST_CY, 68], [0, CHEST_CY, 84]], 7.5, 16);

  // Rear Steam Exhaust Manifold (-Z = -56 mm), split cleanly at collector block X = ±14
  entryPipe.addTubePath(
    [
      [VALVE_X_L, CHEST_CY, -24],
      [VALVE_X_L, CHEST_CY, -46],
      [VALVE_X_L + 10, CHEST_CY, -56],
      [-14, CHEST_CY, -56],
    ],
    7.0,
    14,
  );
  entryPipe.addTubePath(
    [
      [14, CHEST_CY, -56],
      [VALVE_X_R - 10, CHEST_CY, -56],
      [VALVE_X_R, CHEST_CY, -46],
      [VALVE_X_R, CHEST_CY, -24],
    ],
    7.0,
    14,
  );
  // Central Steam Exhaust stub extending backward from collector block face (-Z = -68..-84)
  entryPipe.addTubePath([[0, CHEST_CY, -68], [0, CHEST_CY, -84]], 8.0, 16);
  parts.push({
    name: "Copper Steam Entry & Exit Manifolds (Items 40, 41)",
    mat: "copper",
    step: 7,
    explodeOffset: [0, 32, 0],
    mesh: entryPipe,
  });

  // Brass Glanse Flanges, Pipe Connectors & Central Collector T-Blocks (Sheet 2 exact)
  const pipeFlanges = new PbrMeshBuilder();
  for (const vx of [VALVE_X_L, VALVE_X_R]) {
    for (const sgn of [-1, 1]) {
      const boreR = sgn > 0 ? 7.0 : 7.5; // +0.5 mm clearance over copper pipe OD
      // Port flange seated flush against steam chest face (Z = ±24), clears outer cover overhang at ±111
      pipeFlanges.addCylinderZ(sgn * 24, sgn * 31, 11.4, boreR, vx, CHEST_CY, 22);
      // Union gland nut
      pipeFlanges.addCylinderZ(sgn * 31, sgn * 38, 9.6, boreR, vx, CHEST_CY, 6);
    }
  }
  // Central collector T-junction blocks (inlet + exhaust)
  for (const sgn of [-1, 1]) {
    const stubBoreR = sgn > 0 ? 8.0 : 8.5; // +0.5 mm clearance over stub OD
    pipeFlanges.addBox(-14, CHEST_CY - 12, sgn * 56 - 12, 14, CHEST_CY + 12, sgn * 56 + 12);
    // Outer threaded union flange (hollow bore around central stub)
    pipeFlanges.addCylinderZ(sgn * 74, sgn * 84, 13.5, stubBoreR, 0, CHEST_CY, 20);
    // Top cap nut on collector block
    pipeFlanges.addCylinderY(CHEST_CY + 12, CHEST_CY + 20, 8.5, 0, 0, sgn * 56, 6);
  }
  parts.push({
    name: "Brass Piping Glanse Flanges & Collectors (Item 42)",
    mat: "brass",
    step: 7,
    explodeOffset: [0, 38, 0],
    mesh: pipeFlanges,
  });

  // Small brass accent bolts on collector flanges
  const pipeBolts = new PbrMeshBuilder();
  for (const sgn of [-1, 1]) {
    addBoltRingX(pipeBolts, -14, CHEST_CY, sgn * 56, 10, 4, 2.2, 3.0, -1);
    addBoltRingX(pipeBolts, 14, CHEST_CY, sgn * 56, 10, 4, 2.2, 3.0, 1);
  }
  parts.push({
    name: "Manifold Collector Bolts (Item 55)",
    mat: "darkSteel",
    step: 7,
    explodeOffset: [0, 44, 0],
    mesh: pipeBolts,
  });

  return parts;
}

// ── Exact Dynamic Kinematics Update ──────────────────────────────────────────
function updateKinematics(thetaRad: number, revBlend: number): DynamicTransformMap {
  const rb = Math.max(-1, Math.min(1, revBlend));
  const L = solveBank(thetaRad, rb);
  const R = solveBank(thetaRad + Math.PI * 0.5, rb);

  // Weigh-shaft (with integrated reverse gear lever) tilts smoothly with revBlend ∈ [-1, +1]
  const weighAngle = -rb * WEIGH_MAX_ANG;

  return {
    crankshaft: mat4PivotRotX(thetaRad, CRANK_Y, CRANK_Z),

    // Left bank (0°)
    piston_L: mat4Translate(0, L.pistonY, 0),
    crosshead_L: mat4Translate(0, L.xhY, 0),
    conrod_L: mat4RigidLinkYZ(L.pinY, L.pinZ, L.xhY, 0, CYL_X_L),
    valve_L: mat4Translate(0, L.valveY, 0),
    valverod_L: mat4Translate(0, L.dieY, 0),
    eccstrap_L_A: mat4Translate(0, L.eccAY, L.eccAZ),
    eccstrap_L_B: mat4Translate(0, L.eccBY, L.eccBZ),
    eccrod_L_A: mat4RigidLinkYZ(L.eccAY, L.eccAZ, L.linkPinAY, L.linkPinAZ, -110.5),
    eccrod_L_B: mat4RigidLinkYZ(L.eccBY, L.eccBZ, L.linkPinBY, L.linkPinBZ, -87.5),
    stephlink_L: mat4RigidLinkYZ(L.linkPinBY, L.linkPinBZ, L.linkPinAY, L.linkPinAZ, VALVE_X_L),
    draglink_L: mat4RigidLinkYZ(L.linkPinBY, L.linkPinBZ, L.wY, L.wZ, -DRAG_LINK_X),

    // Right bank (+90° phase offset)
    piston_R: mat4Translate(0, R.pistonY, 0),
    crosshead_R: mat4Translate(0, R.xhY, 0),
    conrod_R: mat4RigidLinkYZ(R.pinY, R.pinZ, R.xhY, 0, CYL_X_R),
    valve_R: mat4Translate(0, R.valveY, 0),
    valverod_R: mat4Translate(0, R.dieY, 0),
    eccstrap_R_A: mat4Translate(0, R.eccAY, R.eccAZ),
    eccstrap_R_B: mat4Translate(0, R.eccBY, R.eccBZ),
    eccrod_R_A: mat4RigidLinkYZ(R.eccAY, R.eccAZ, R.linkPinAY, R.linkPinAZ, 110.5),
    eccrod_R_B: mat4RigidLinkYZ(R.eccBY, R.eccBZ, R.linkPinBY, R.linkPinBZ, 87.5),
    stephlink_R: mat4RigidLinkYZ(R.linkPinBY, R.linkPinBZ, R.linkPinAY, R.linkPinAZ, VALVE_X_R),
    draglink_R: mat4RigidLinkYZ(R.linkPinBY, R.linkPinBZ, R.wY, R.wZ, DRAG_LINK_X),

    // Shared weigh-shaft & mounted reverse lever
    weighshaft: mat4PivotRotX(weighAngle, WEIGH_Y, WEIGH_Z),
    _identity: mat4Identity(),
  };
}

// ── Public Export ────────────────────────────────────────────────────────────
export const GOM01_TWIN_STEAM_SPEC: ProceduralMachineSpec = {
  id: "gom01",
  name: "Động cơ hơi nước hai xi-lanh đứng có đảo chiều (P0001)",
  nameEn: "Vertical Twin Steam Engine with Reverse Gear (P0001)",
  centerMm: [-4, 185, 0],
  baseYmm: 0,
  benchWidthMm: 540,
  benchDepthMm: 380,
  steps: STEPS,
  presets: {
    iso: { yaw: -0.62, pitch: 0.42, dist: 3.15 },
    front: { yaw: 0.0, pitch: 0.14, dist: 2.85 },
    top: { yaw: 0.0, pitch: 1.38, dist: 3.3 },
    side: { yaw: -1.56, pitch: 0.16, dist: 2.95 },
  },
  defaultRpm: 88,
  maxRpm: 240,
  hasReverse: true,
  cutPlaneAxis: "z",
  cutPlaneDefault: 0,
  buildParts,
  updateKinematics,
};
