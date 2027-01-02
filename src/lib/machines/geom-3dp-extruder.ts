// Direct-Drive Dual-Gear 3D Printer Extruder (5:1 BMG / Voron Clockwork-style)
// Functional assembly: PETG-CF test stand & open-front body, 4× M3 brass heat-set inserts,
// NEMA 14 Ø36×20 pancake stepper + 10T brass pinion, 50T reduction spur gear (5:1),
// dual hobbed chrome drive gears, ASA tensioner thumb arm + knurled thumbscrew,
// anodized finned heatsink, titanium heatbreak, heater block, 0.4 mm brass nozzle,
// and animated 1.75 mm Signal Orange filament strand.
// Shared Core 9 WebGL2 PBR Procedural Specification (mm coordinates, bench top Y = 0).

import {
  mat4PivotRotZ,
  mat4Translate,
  PbrMeshBuilder,
  type DynamicTransformMap,
  type MachinePartDef,
  type ProceduralMachineSpec,
} from "../webgl-pbr-engine";

// ════════════════════════════════════════════════════════════════════════════
// 1. EXACT PARAMETRIC DIMENSIONS & CLEARANCE BUDGET (mm, Y-up, bench Y = 0)
// ════════════════════════════════════════════════════════════════════════════
// Every moving-vs-static and moving-vs-moving pair keeps >= 1.0 mm clearance.

const STAND_BASE_TOP = 9.0;

// Extruder main vertical axis (filament centerline)
const FIL_X = 0.0;
const FIL_Z = 13.75; // Mid-plane of dual hobbed drive gears (Z = 9.0..18.5)
const FIL_R = 0.875; // Ø1.75 mm filament
const FIL_RING_R = 1.02; // Subtle feed-indicator bead radius
const FIL_FEED_PITCH = 10.0; // Periodic downward motion travel (mm)

// Dual hobbed drive gears (front Z layer: 9.0..18.5)
const DRIVE_Y = 114.0;
const DRIVE_Z0 = 9.0;
const DRIVE_Z1 = 18.5;
const DRIVE_PITCH_R = 6.9;
const DRIVE_TEETH = 16;
const DRIVE_TOOTH_DEPTH = 1.35; // addendum = 0.60 -> rTip = 7.50 mm
const DRIVE_BORE_R = 3.35; // >= 1.10 mm radial clearance around Ø4.5 shaft/pin
const DRIVE_OFFSET_X = 9.65; // Gap to filament bead: 9.65 - 7.50 - 1.02 = 1.13 mm

// Left drive shaft (coaxial with 50T spur gear)
const LEFT_X = FIL_X - DRIVE_OFFSET_X; // -9.65
const RIGHT_X = FIL_X + DRIVE_OFFSET_X; // +9.65

// 50T reduction spur gear & 10T brass pinion (mid Z layer: 0.0..6.5)
const GEAR_Z0 = 0.0;
const GEAR_Z1 = 6.5;
const GEAR_TOOTH_DEPTH = 2.16; // Module m = 0.96 -> addendum = 0.96 mm

const G50_PITCH_R = 24.0; // rTip = 24.96 mm
const G50_TEETH = 50;
const G50_X = LEFT_X;
const G50_Y = DRIVE_Y;

const PIN_PITCH_R = 6.0; // rTip = 6.96 mm
const PIN_TEETH = 10;
const GEAR_CD = 33.2; // Center distance: 33.2 - (24.96 + 6.96) = 1.28 mm tip gap!
const PIN_ANGLE = (145 * Math.PI) / 180;
const PIN_X = G50_X + Math.cos(PIN_ANGLE) * GEAR_CD; // ~-36.85 mm
const PIN_Y = G50_Y + Math.sin(PIN_ANGLE) * GEAR_CD; // ~133.04 mm

// Extruder body back plate (Z = -11.5..-2.5, >= 2.5 mm behind gear plane)
const BODY_BACK_Z0 = -11.5;
const BODY_BACK_Z1 = -2.5;
const BODY_BOT_Y = 84.0;
const BODY_TOP_Y = 148.0;

// NEMA 14 Round Pancake Stepper Motor (Ø36 × 20 mm, behind back plate)
const MOTOR_R = 18.0; // Ø36 mm
const MOTOR_FRONT_Z = -13.5; // 2.0 mm gap behind extruder rear wall (-11.5)
const MOTOR_BODY_Z0 = -28.5; // 15 mm black oxide body
const MOTOR_CAP_Z0 = -34.5; // 5 mm anodized alu cap (1.0 mm axial seam)
const MOTOR_CAP_Z1 = -29.5;

// Tensioner thumb arm (hinged cleanly on right side)
const ARM_PIVOT_X = 27.5;
const ARM_PIVOT_Y = 100.0;
const ARM_Z0 = 10.0;
const ARM_Z1 = 17.5;

// Hotend assembly (strictly axially separated >= 1.2 mm below body bottom 84.0)
const HEATSINK_Y0 = 56.6;
const HEATSINK_Y1 = 82.6; // 1.4 mm below body bottom (84.0)
const HEATBREAK_Y0 = 44.4;
const HEATBREAK_Y1 = 55.4; // 1.2 mm below heatsink
const HEATER_Y0 = 31.2;
const HEATER_Y1 = 43.2; // 1.2 mm below heatbreak
const NOZZLE_HEX_Y0 = 26.0;
const NOZZLE_HEX_Y1 = 30.0; // 1.2 mm below heater block
const NOZZLE_TIP_Y = 20.0; // Cleanly 20 mm above bench top (Y = 0)

// 4× M3×5×4 brass heat-set inserts on the front mounting bosses of the PETG-CF body (clear of ribs & gears)
const INSERT_POSITIONS: ReadonlyArray<[number, number]> = [
  [-34.5, 90.0],
  [24.5, 118.0],
  [-42.5, 143.0],
  [23.5, 142.0],
];

// ════════════════════════════════════════════════════════════════════════════
// 2. GEOMETRY HELPERS
// ════════════════════════════════════════════════════════════════════════════

function buildFilamentStrand(): PbrMeshBuilder {
  const m = new PbrMeshBuilder();
  // Core Ø1.75 mm strand: at dy = 0 spans Y = 96..176; at dy = -10 spans Y = 86..166
  // Clear of heatsink top (82.6) by >= 3.4 mm and clear of drive gears by >= 1.13 mm.
  m.addCylinderY(96.0, 176.0, FIL_R, 0, FIL_X, FIL_Z, 20);
  // Subtle periodic chamfered rings so downward extrusion feed is unmistakable
  for (let y = 100.0; y <= 170.0; y += FIL_FEED_PITCH) {
    m.addCylinderY(y, y + 1.2, FIL_RING_R, 0, FIL_X, FIL_Z, 20);
  }
  return m;
}

function buildExtruderBody(): PbrMeshBuilder {
  const m = new PbrMeshBuilder();

  // Rear structural back plate with open front inspection window for gears
  // Lower solid band (under motor shaft axis)
  m.addBox(-46.0, BODY_BOT_Y, BODY_BACK_Z0, 29.0, 121.0, BODY_BACK_Z1);
  // Upper-right band (clear of motor shaft at PIN_X, PIN_Y)
  m.addBox(-24.0, 121.0, BODY_BACK_Z0, 29.0, BODY_TOP_Y, BODY_BACK_Z1);
  // Upper-left frame flanking motor shaft bore
  m.addBox(-46.0, 121.0, BODY_BACK_Z0, -41.5, BODY_TOP_Y, BODY_BACK_Z1);
  // Top strip above motor shaft bore (Y >= 138.0 clears PIN_Y=133.04 + r=2.5 by >= 2.4 mm)
  m.addBox(-41.5, 138.5, BODY_BACK_Z0, -24.0, BODY_TOP_Y, BODY_BACK_Z1);
  // Bottom strip below motor shaft bore (Y <= 127.5 clears PIN_Y=133.04 - r=2.2 by >= 3.3 mm)
  m.addBox(-41.5, 121.0, BODY_BACK_Z0, -24.0, 127.5, BODY_BACK_Z1);

  // Horizontal bottom hotend deck split cleanly around the central filament bore (|X| >= 5.6 mm)
  m.addBox(-22.0, BODY_BOT_Y, -2.5, -5.8, BODY_BOT_Y + 4.0, 22.0);
  m.addBox(5.8, BODY_BOT_Y, -2.5, 22.0, BODY_BOT_Y + 4.0, 22.0);
  // Central filament exit collar ring under deck (hollow bore r = 2.6 mm, >= 1.58 mm clear of Ø2.04 filament beads)
  m.addCylinderY(BODY_BOT_Y, BODY_BOT_Y + 5.5, 5.5, 2.6, FIL_X, FIL_Z, 24);

  // Top filament entry arch split cleanly around central filament bore + hollow funnel collar (rIn = 2.6 mm)
  m.addBox(-16.0, BODY_TOP_Y - 5.0, -2.5, -6.2, BODY_TOP_Y, 21.0);
  m.addBox(6.2, BODY_TOP_Y - 5.0, -2.5, 16.0, BODY_TOP_Y, 21.0);
  m.addCylinderY(BODY_TOP_Y - 4.5, BODY_TOP_Y + 6.0, 6.0, 2.6, FIL_X, FIL_Z, 24);
  m.addCylinderY(BODY_TOP_Y + 6.0, BODY_TOP_Y + 9.0, 4.8, 2.6, FIL_X, FIL_Z, 24);

  // Left & right narrow structural ribs (framing the open inspection window, clear of insert bosses)
  m.addBox(-46.0, BODY_BOT_Y, -2.5, -40.5, BODY_BOT_Y + 26.0, 18.0);
  m.addBox(17.5, BODY_BOT_Y, -2.5, 25.0, BODY_BOT_Y + 12.0, 18.0);

  // Front corner bosses hosting the 4× M3 brass heat-set inserts
  for (const [bx, by] of INSERT_POSITIONS) {
    m.addCylinderZ(BODY_BACK_Z1, BODY_BACK_Z1 + 3.2, 4.2, 2.75, bx, by, 20);
  }

  // Static idler pivot stub pin (starts strictly in front of 50T gear Z = 6.5 -> Z = 8.2..20.0, zero overlap with 50T!)
  m.addCylinderZ(GEAR_Z1 + 1.8, DRIVE_Z1 + 1.5, 2.2, 0, RIGHT_X, DRIVE_Y, 20);
  // Front idler bridge tab linking the idler pin cleanly to the right body column
  m.addBox(RIGHT_X + 2.4, DRIVE_Y - 3.2, DRIVE_Z1 + 0.5, 24.5, DRIVE_Y + 3.2, DRIVE_Z1 + 3.0);

  // Static rear mounting spacer tabs linking body to stand pillars (rear side Z = -18..-11.5)
  m.addBox(-45.5, BODY_BOT_Y + 2.0, -18.0, -39.5, BODY_BOT_Y + 18.0, BODY_BACK_Z0);
  m.addBox(23.0, BODY_BOT_Y + 2.0, -18.0, 29.0, BODY_BOT_Y + 18.0, BODY_BACK_Z0);

  return m;
}

function buildTestStand(): PbrMeshBuilder {
  const m = new PbrMeshBuilder();
  // Wide stable flat base plate seated exactly at Y = 0..9.0
  m.addBox(-62.0, 0.0, -40.0, 46.0, STAND_BASE_TOP, 30.0);
  // Subtle front chamfered lip accents on base plate
  m.addBox(-60.0, STAND_BASE_TOP, -38.0, 44.0, STAND_BASE_TOP + 1.5, -34.0);
  // Twin rear vertical support pillars (strictly behind gear plane at Z = -30..-18)
  // Left pillar stops at Y = 102.0 -> 13 mm below NEMA 14 motor bottom (115.04)
  m.addBox(-48.0, STAND_BASE_TOP, -30.0, -38.0, 102.0, -18.0);
  // Right pillar supports upper right corner of back plate
  m.addBox(22.0, STAND_BASE_TOP, -30.0, 32.0, 134.0, -18.0);
  // Cross brace behind body (clear of hotend & gears)
  m.addBox(-38.0, 18.0, -30.0, 22.0, 28.0, -22.0);
  // Stiffening rear gusset ribs at base
  m.addBox(-45.5, STAND_BASE_TOP, -38.0, -40.5, 34.0, -30.0);
  m.addBox(24.5, STAND_BASE_TOP, -38.0, 29.5, 34.0, -30.0);
  return m;
}

function buildBrassInserts(): PbrMeshBuilder {
  const m = new PbrMeshBuilder();
  // 4× M3×5×4 knurled brass heat-set inserts seated cleanly inside boss bores (rOut = 2.6, bore = 1.6)
  for (const [bx, by] of INSERT_POSITIONS) {
    m.addCylinderZ(BODY_BACK_Z1 + 0.4, BODY_BACK_Z1 + 3.6, 2.6, 1.55, bx, by, 18);
  }
  return m;
}

function buildNema14Motor(): { body: PbrMeshBuilder; cap: PbrMeshBuilder; bolts: PbrMeshBuilder } {
  const body = new PbrMeshBuilder();
  body.addCylinderZ(MOTOR_BODY_Z0, MOTOR_FRONT_Z, MOTOR_R, 0, PIN_X, PIN_Y, 36);
  // Front centering pilot ring (clears rear wall by 0.8 mm)
  body.addCylinderZ(MOTOR_FRONT_Z, MOTOR_FRONT_Z + 1.0, 11.0, 3.6, PIN_X, PIN_Y, 28);

  const cap = new PbrMeshBuilder();
  cap.addCylinderZ(MOTOR_CAP_Z0, MOTOR_CAP_Z1, MOTOR_R - 0.5, 0, PIN_X, PIN_Y, 36);
  // Subtle JST connector housing on top-left rim of rear cap
  cap.addBox(PIN_X - 5.5, PIN_Y + MOTOR_R - 1.5, MOTOR_CAP_Z0 + 0.5, PIN_X + 5.5, PIN_Y + MOTOR_R + 2.8, MOTOR_CAP_Z1 - 0.5);

  const bolts = new PbrMeshBuilder();
  // 2× M3 flange mounting bolts flanking the Ø36 pancake motor with clean radial clearance
  bolts.addHexBoltZ([PIN_X - 15.5, PIN_Y - 15.5, MOTOR_FRONT_Z - 0.1], 2.6, 2.2, 1.9, -1);
  bolts.addHexBoltZ([PIN_X + 15.5, PIN_Y + 15.5, MOTOR_FRONT_Z - 0.1], 2.6, 2.2, 1.9, -1);

  return { body, cap, bolts };
}

function buildPinion10T(): PbrMeshBuilder {
  const m = new PbrMeshBuilder();
  // Motor shaft (steel-colored in brass pinion assembly for simplicity or separate shaft)
  m.addCylinderZ(MOTOR_FRONT_Z + 1.2, GEAR_Z1 + 1.2, 2.2, 0, PIN_X, PIN_Y, 20);
  // 10T brass spur pinion (pitchR = 6.0, toothDepth = 2.16 -> rTip = 6.96)
  m.addSpurGearZ(GEAR_Z0, GEAR_Z1, PIN_PITCH_R, PIN_TEETH, 2.2, PIN_X, PIN_Y, GEAR_TOOTH_DEPTH);
  // Front collar hub boss
  m.addCylinderZ(GEAR_Z1, GEAR_Z1 + 1.2, 3.8, 2.2, PIN_X, PIN_Y, 20);
  return m;
}

function buildGear50T(): PbrMeshBuilder {
  const m = new PbrMeshBuilder();
  // 50T black-oxide reduction spur gear (pitchR = 24.0, toothDepth = 2.16 -> rTip = 24.96)
  m.addSpurGearZ(GEAR_Z0, GEAR_Z1, G50_PITCH_R, G50_TEETH, 8.2, G50_X, G50_Y, GEAR_TOOTH_DEPTH);
  // Recessed web plate inside gear rim (creates authentic lightweight Voron/BMG look)
  m.addCylinderZ(GEAR_Z0 + 1.2, GEAR_Z1 - 1.2, 20.5, 8.2, G50_X, G50_Y, 36);
  // Central hub ring + 4 radial spokes for unmistakable rotation cue
  m.addCylinderZ(GEAR_Z0, GEAR_Z1, 8.2, 2.5, G50_X, G50_Y, 24);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    m.addBarBetween(
      [G50_X + ca * 8.2, G50_Y + sa * 8.2, (GEAR_Z0 + GEAR_Z1) * 0.5],
      [G50_X + ca * 20.0, G50_Y + sa * 20.0, (GEAR_Z0 + GEAR_Z1) * 0.5],
      2.2,
      2.8,
    );
  }
  // Drive shaft extending straight forward to the left hobbed drive gear
  m.addCylinderZ(GEAR_Z0 - 1.0, DRIVE_Z1 + 2.0, 2.5, 0, G50_X, G50_Y, 20);
  return m;
}

function buildHobbedDriveGear(cx: number, cy: number): PbrMeshBuilder {
  const m = new PbrMeshBuilder();
  // Hobbed dual-drive gear (16 fine teeth, pitchR = 6.9, rTip = 7.50)
  m.addSpurGearZ(DRIVE_Z0, DRIVE_Z1, DRIVE_PITCH_R, DRIVE_TEETH, DRIVE_BORE_R, cx, cy, DRIVE_TOOTH_DEPTH);
  // Stepped collar bands front & back for machined precision look
  m.addCylinderZ(DRIVE_Z0 - 0.6, DRIVE_Z0, 6.2, DRIVE_BORE_R, cx, cy, 24);
  m.addCylinderZ(DRIVE_Z1, DRIVE_Z1 + 0.6, 6.2, DRIVE_BORE_R, cx, cy, 24);
  return m;
}

function buildTensionerArm(): { arm: PbrMeshBuilder; thumbscrew: PbrMeshBuilder } {
  const arm = new PbrMeshBuilder();
  // Hinged pivot boss on the right side (clear of right drive gear tip 17.15 by > 5 mm)
  arm.addCylinderZ(ARM_Z0, ARM_Z1, 4.8, 2.0, ARM_PIVOT_X, ARM_PIVOT_Y, 24);
  // Main lever arm rising cleanly alongside the idler gear
  arm.addBarBetween([ARM_PIVOT_X, ARM_PIVOT_Y + 2.0, (ARM_Z0 + ARM_Z1) * 0.5], [ARM_PIVOT_X + 3.0, 144.0, (ARM_Z0 + ARM_Z1) * 0.5], 4.2, 3.6);
  // Flared ergonomic ASA thumb tab at top right
  arm.addBox(ARM_PIVOT_X + 1.0, 141.0, ARM_Z0 - 0.8, ARM_PIVOT_X + 15.0, 148.5, ARM_Z1 + 0.8);

  const thumbscrew = new PbrMeshBuilder();
  // Horizontal knurled steel tensioner thumbscrew exiting right side of the arm
  const sx = ARM_PIVOT_X + 9.2;
  const sy = 132.5;
  thumbscrew.addCylinderX(ARM_PIVOT_X + 7.5, sx + 8.5, 2.2, 0, sy, FIL_Z, 16);
  thumbscrew.addCylinderX(sx + 8.5, sx + 14.5, 5.8, 0, sy, FIL_Z, 24);
  // Outer knurled rim collar detail
  thumbscrew.addSpurGearX(sx + 9.0, sx + 14.0, 6.0, 18, 0, sy, FIL_Z, 0.7);
  // Small spring guide collar facing inward (clear of arm face)
  thumbscrew.addCylinderX(ARM_PIVOT_X + 7.2, ARM_PIVOT_X + 8.2, 4.0, 2.2, sy, FIL_Z, 20);

  return { arm, thumbscrew };
}

function buildHotendAssembly(): {
  heatsink: PbrMeshBuilder;
  heatbreak: PbrMeshBuilder;
  heaterBlock: PbrMeshBuilder;
  nozzle: PbrMeshBuilder;
} {
  // 1. Anodized aluminum finned heatsink (5 clean cooling fins)
  const heatsink = new PbrMeshBuilder();
  heatsink.addCylinderY(HEATSINK_Y0, HEATSINK_Y1, 4.8, 1.5, FIL_X, FIL_Z, 28);
  const finCount = 5;
  const finThick = 1.9;
  const finStep = 5.4;
  const finStart = HEATSINK_Y0 + 1.2;
  for (let i = 0; i < finCount; i++) {
    const fy0 = finStart + i * finStep;
    heatsink.addCylinderY(fy0, fy0 + finThick, 11.4, 4.8, FIL_X, FIL_Z, 32);
  }

  // 2. Titanium / stainless heatbreak throat (axially separated 1.2 mm)
  const heatbreak = new PbrMeshBuilder();
  heatbreak.addCylinderY(HEATBREAK_Y0, HEATBREAK_Y1, 2.6, 1.2, FIL_X, FIL_Z, 24);
  heatbreak.addCylinderY(HEATBREAK_Y0 + 2.0, HEATBREAK_Y1 - 2.0, 3.3, 2.6, FIL_X, FIL_Z, 24);

  // 3. Aluminum heater block (compact V6 / Bambu-style rectangle)
  const heaterBlock = new PbrMeshBuilder();
  heaterBlock.addBox(FIL_X - 8.5, HEATER_Y0, FIL_Z - 9.0, FIL_X + 12.5, HEATER_Y1, FIL_Z + 8.0);
  // Subtle cartridge heater boss emerging on the right side
  heaterBlock.addCylinderX(FIL_X + 12.5, FIL_X + 14.5, 3.2, 0, HEATER_Y0 + 4.5, FIL_Z + 1.5, 20);

  // 4. Brass 0.4 mm V6/Bambu-style conical nozzle pointing cleanly down above bench
  const nozzle = new PbrMeshBuilder();
  // Hex wrench shoulder
  nozzle.addCylinderY(NOZZLE_HEX_Y0, NOZZLE_HEX_Y1, 4.6, 0, FIL_X, FIL_Z, 6);
  // Conical brass nozzle tip tapering cleanly to Ø0.8 flat (0.4 mm orifice)
  nozzle.addFrustumY(NOZZLE_TIP_Y, NOZZLE_HEX_Y0, 0.45, 3.6, FIL_X, FIL_Z, 24);

  return { heatsink, heatbreak, heaterBlock, nozzle };
}

// ════════════════════════════════════════════════════════════════════════════
// 3. PROCEDURAL MACHINE SPEC EXPORT
// ════════════════════════════════════════════════════════════════════════════

export const EXTRUDER_3DP_SPEC: ProceduralMachineSpec = {
  id: "3dp-extruder",
  name: "Đầu Đùn Nhựa 3D Direct-Drive 5:1",
  nameEn: "Direct-Drive Dual-Gear 3D Printer Extruder (5:1)",
  centerMm: [-8, 86, -4],
  baseYmm: 0,
  benchWidthMm: 165,
  benchDepthMm: 120,
  benchCenterXmm: -8,
  benchFrontZmm: 54,
  defaultRpm: 36,
  maxRpm: 120,
  hasReverse: true,
  cutPlaneAxis: "z",
  cutPlaneDefault: 13.75,
  presets: {
    iso: { yaw: 0.48, pitch: 0.24, dist: 2.95 },
    front: { yaw: 0.0, pitch: 0.08, dist: 2.80 },
    top: { yaw: 0.0, pitch: 1.32, dist: 3.10 },
    side: { yaw: Math.PI / 2, pitch: 0.12, dist: 2.90 },
  },
  steps: [
    {
      title: "Chân đế & Thân chính PETG-CF",
      titleEn: "Test Stand & PETG-CF Main Body",
      detail: "Lắp thân chính PETG-CF mở mặt trước lên chân đế kiểm thử trên mặt bàn Y = 0.",
      detailEn: "Seat the open-front PETG-CF extruder body onto the upright test stand at Y = 0.",
    },
    {
      title: "Cấy 4 Ốc Đồng M3 Heat-Set",
      titleEn: "Press 4× M3 Brass Heat-Set Inserts",
      detail: "Ép nhiệt 4 ống lót ren đồng M3×5×4 vào các gờ bắt mặt trước thân đùn.",
      detailEn: "Heat-set four M3×5×4 brass threaded inserts into the front mounting bosses.",
    },
    {
      title: "Mô-tơ NEMA 14 Pancake & Nhông 10T",
      titleEn: "NEMA 14 Pancake Stepper & 10T Pinion",
      detail: "Gắn mô-tơ tròn Ø36×20 phía sau thân với 2 bu-lông M3 và nhông đồng 10 răng.",
      detailEn: "Mount the Ø36×20 NEMA 14 motor to the rear with 2× M3 bolts and the 10T brass pinion.",
    },
    {
      title: "Bánh răng 50T & Cặp bánh răng đẩy sợi",
      titleEn: "50T Spur Gear & Dual Hobbed Drive Gears",
      detail: "Lắp bánh răng giảm tốc 50T (tỷ số 5:1) đồng trục bánh răng đẩy trái và bánh răng tỳ phải.",
      detailEn: "Install the 50T reduction gear (5:1) coaxially with the left hobbed gear and right idler.",
    },
    {
      title: "Tay ép nhựa ASA & Núm vặn thép",
      titleEn: "ASA Tensioner Arm & Knurled Thumbscrew",
      detail: "Lắp tay đòn ép sợi ASA đỏ cam có bản lề phải cùng vít chỉnh lực ép khía nhám.",
      detailEn: "Hinge the matte red ASA tensioner lever on the right with its knurled steel thumbscrew.",
    },
    {
      title: "Cụm Hotend, Đầu phun 0.4 mm & Sợi 1.75 mm",
      titleEn: "Finned Hotend, 0.4 mm Nozzle & 1.75 mm Filament",
      detail: "Hoàn thiện tản nhiệt 5 cánh, cổ titanium, khối gia nhiệt, béc đồng 0.4 mm và sợi nhựa cam.",
      detailEn: "Complete the 5-fin heatsink, titanium heatbreak, heater block, 0.4 mm brass nozzle & filament.",
    },
  ],
  buildParts(): MachinePartDef[] {
    const motor = buildNema14Motor();
    const tensioner = buildTensionerArm();
    const hotend = buildHotendAssembly();

    return [
      // Step 1: Test Stand & PETG-CF Body (dark matte polymer)
      {
        name: "Chân đế kiểm thử (PETG-CF)",
        mat: "pvcu",
        step: 1,
        explodeOffset: [0, -30, 0],
        cuttable: false,
        mesh: buildTestStand(),
      },
      {
        name: "Thân chính máy đùn (PETG-CF)",
        mat: "pvcu",
        step: 1,
        explodeOffset: [0, 0, -18],
        cuttable: true,
        mesh: buildExtruderBody(),
      },

      // Step 2: 4× Brass M3×5×4 Heat-Set Inserts
      {
        name: "4× Ốc cấy nhiệt đồng M3×5×4",
        mat: "brass",
        step: 2,
        explodeOffset: [0, 0, 22],
        cuttable: false,
        mesh: buildBrassInserts(),
      },

      // Step 3: NEMA 14 Pancake Stepper + 2× M3 Bolts + 10T Brass Pinion
      {
        name: "Thân mô-tơ NEMA 14 Ø36×20",
        mat: "blackOxide",
        step: 3,
        explodeOffset: [-18, 0, -40],
        cuttable: false,
        mesh: motor.body,
      },
      {
        name: "Nắp sau nhôm NEMA 14",
        mat: "alu",
        step: 3,
        explodeOffset: [-18, 0, -56],
        cuttable: false,
        mesh: motor.cap,
      },
      {
        name: "2× Bu-lông M3 bắt mô-tơ",
        mat: "steel",
        step: 3,
        explodeOffset: [-18, 0, -28],
        screwAxis: "z",
        cuttable: false,
        mesh: motor.bolts,
      },
      {
        name: "Nhông đồng chủ động 10T",
        mat: "brass",
        step: 3,
        explodeOffset: [-14, 0, 20],
        cuttable: false,
        dynamicGroup: "pinion_10t",
        mesh: buildPinion10T(),
      },

      // Step 4: 50T Spur Gear + Dual Hobbed Drive Gears
      {
        name: "Bánh răng giảm tốc 50T (5:1)",
        mat: "blackOxide",
        step: 4,
        explodeOffset: [0, 0, 32],
        cuttable: false,
        dynamicGroup: "gear_50t",
        mesh: buildGear50T(),
      },
      {
        name: "Bánh răng đẩy sợi trái (Thép mạ)",
        mat: "chrome",
        step: 4,
        explodeOffset: [-10, 0, 48],
        cuttable: false,
        dynamicGroup: "drive_left",
        mesh: buildHobbedDriveGear(LEFT_X, DRIVE_Y),
      },
      {
        name: "Bánh răng đẩy sợi phải (Thép mạ)",
        mat: "chrome",
        step: 4,
        explodeOffset: [10, 0, 48],
        cuttable: false,
        dynamicGroup: "drive_right",
        mesh: buildHobbedDriveGear(RIGHT_X, DRIVE_Y),
      },

      // Step 5: ASA Tensioner Arm + Knurled Thumbscrew
      {
        name: "Tay ép sợi ASA đỏ cam",
        mat: "oilRed",
        step: 5,
        explodeOffset: [32, 0, 24],
        cuttable: false,
        mesh: tensioner.arm,
      },
      {
        name: "Núm vặn chỉnh lực ép khía nhám",
        mat: "chrome",
        step: 5,
        explodeOffset: [52, 0, 24],
        screwAxis: "x",
        cuttable: false,
        mesh: tensioner.thumbscrew,
      },

      // Step 6: Hotend Assembly + 1.75 mm Filament
      {
        name: "Tản nhiệt nhôm 5 cánh",
        mat: "alu",
        step: 6,
        explodeOffset: [0, -18, 0],
        cuttable: false,
        mesh: hotend.heatsink,
      },
      {
        name: "Cổ nhiệt Titanium (Heatbreak)",
        mat: "steel",
        step: 6,
        explodeOffset: [0, -32, 0],
        cuttable: false,
        mesh: hotend.heatbreak,
      },
      {
        name: "Khối gia nhiệt nhôm (Heater Block)",
        mat: "alu",
        step: 6,
        explodeOffset: [0, -46, 0],
        cuttable: false,
        mesh: hotend.heaterBlock,
      },
      {
        name: "Đầu phun đồng 0.4 mm (Nozzle)",
        mat: "brass",
        step: 6,
        explodeOffset: [0, -60, 0],
        cuttable: false,
        mesh: hotend.nozzle,
      },
      {
        name: "Sợi nhựa in 1.75 mm (Signal Orange)",
        mat: "oilRed",
        step: 6,
        explodeOffset: [0, 42, 0],
        cuttable: false,
        dynamicGroup: "filament_strand",
        mesh: buildFilamentStrand(),
      },
    ];
  },
  updateKinematics(thetaRad: number): DynamicTransformMap {
    const pinionAngle = thetaRad;
    const gear50Angle = -thetaRad * 0.20; // Authentic 5:1 reduction (10T -> 50T)
    const driveRightAngle = thetaRad * 0.20; // Counter-rotating idler gear

    // Modular periodic downward feed of the 1.75 mm filament strand (zero penetration)
    const tau = Math.PI * 2;
    const phase = ((thetaRad % tau) + tau) % tau;
    const feedDy = -(phase / tau) * FIL_FEED_PITCH;

    return {
      pinion_10t: mat4PivotRotZ(pinionAngle, PIN_X, PIN_Y),
      gear_50t: mat4PivotRotZ(gear50Angle, G50_X, G50_Y),
      drive_left: mat4PivotRotZ(gear50Angle, LEFT_X, DRIVE_Y),
      drive_right: mat4PivotRotZ(driveRightAngle, RIGHT_X, DRIVE_Y),
      filament_strand: mat4Translate(0, feedDy, 0),
    };
  },
};
