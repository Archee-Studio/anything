// Print-in-Place 4:1 Planetary Gearbox (NEMA 17 Compatible, FDM PETG-CF + PLA+)
// Exact 4:1 epicyclic tooth count: Z_s = 12, Z_p = 12 (x3), Z_r = 36 => i = 1 + Z_r/Z_s = 4:1
// Shared Core 9 WebGL2 PBR Procedural Specification (mm coordinates)
// All static-static, dynamic-static, and dynamic-dynamic clearances >= 0.8 mm for zero penetration.

import {
  mat4Mul,
  mat4RotateZ,
  mat4Translate,
  PbrMeshBuilder,
  type DynamicTransformMap,
  type MachinePartDef,
  type ProceduralMachineSpec,
  type Vec3,
} from "../webgl-pbr-engine";

// ════════════════════════════════════════════════════════════════════════════
// 1. EXACT 3D-PRINTED PLANETARY GEARBOX DIMENSIONS (mm)
// ════════════════════════════════════════════════════════════════════════════
// Gearbox axis lies horizontally along Z at (X = 0, Y = AXIS_Y).
// Bench top sits at Y = 0; PETG-CF base cradle rests flush on Y = 0.

const AXIS_Y = 58.0; // Housing bottom: 58 - 44 = 14 mm above bench (seated on cradle)

// Fixed Outer Ring Housing & Internal Ring Gear (Z_r = 36, PETG-CF)
const R_RING_OD = 44.0; // Ø88 mm outer diameter
const R_RING_ROOT = 37.0; // Ø74 mm internal root bore (7 mm solid wall)
const R_RING_TIP = 34.4; // 2.6 mm tall internal teeth
const Z_RING_HALF = 13.0; // 26 mm total axial length (-13..+13)
const Z_RING = 36;

// Sun Gear (Z_s = 12, PLA+ signal orange/copper)
const Z_SUN = 12;
const R_SUN_ROOT = 8.4; // 2.2 mm crisp tooth height
const R_SUN_TIP = 10.6;
const Z_SUN_HALF = 8.0; // 16 mm face width (-8..+8)

// 3× Planet Gears (Z_p = 12, PETG matte aluminum/steel)
const Z_PLANET = 12;
const R_PLANET_ROOT = 8.4; // Identical module/tooth depth to sun
const R_PLANET_TIP = 10.6;
const R_PLANET_BORE = 4.2; // Ø8.4 mm bore (1.0 mm radial gap around Ø6.4 pin)
const Z_PLANET_HALF = 7.5; // 15 mm face width (-7.5..+7.5)
const R_CARRIER = 22.2; // Sun-planet tip gap: 22.2 - (10.6 + 10.6) = 1.0 mm;
                        // Planet-ring tip gap: 34.4 - (22.2 + 10.6) = 1.6 mm

// Output Carrier Spider & Hex Shaft (+Z side)
const Z_SPIDER_0 = 9.5; // 2.0 mm axial gap to planets (+7.5), 1.5 mm to sun (+8.0)
const Z_SPIDER_1 = 14.5; // 5.0 mm thick spider plate
const R_PIN = 3.2; // Ø6.4 mm carrier pins (1.0 mm radial gap inside Ø8.4 planet bore)
const Z_PIN_BACK = -6.5; // Ends cleanly inside planet bore (-7.5..+7.5)
const R_HEX_OUTPUT = 6.9; // Ø12 mm across flats hex boss
const Z_OUTPUT_END = 32.5; // 18 mm forward output coupling protrusion

// Rear NEMA 17 Mounting Plate & 4× M3×16 DIN 912 Socket Head Bolts (-Z side)
const Z_PLATE_0 = -18.5; // 5.0 mm thick rear flange
const Z_PLATE_1 = -13.5; // 0.5 mm clean axial gap behind ring housing (-13.0)
const R_PLATE_BORE = 11.2; // Ø22.4 mm NEMA 17 pilot clearance bore (8.7 mm gap to Ø5 shaft)
const R_BOLT_BCD = 50.0; // 4 outer clamping ears at 45°, 135°, 225°, 315° (bolt clears Ø88 disk by >=3.7 mm)
const R_EAR_OUT = 6.2;
const R_EAR_BORE = 2.3; // Ø4.6 mm clearance hole (0.8 mm radial gap around M3 shank)
const R_BOLT_SHANK = 1.5; // M3 nominal radius
const R_BOLT_HEAD = 2.75; // DIN 912 M3 cap head Ø5.5 mm
const Z_BOLT_HEAD_0 = -21.8;
const Z_BOLT_TIP = -11.5; // Ends well behind cradle (-10.0) and planets (-7.5)

// Base Cradle (PETG-CF seated flush on Y = 0)
const R_CRADLE_BORE = 44.8; // +0.8 mm radial clearance around Ø88 housing
const Z_CRADLE_HALF = 10.0; // 20 mm wide saddle (-10..+10), 1.5 mm gap from bolt tips (-11.5)

// ════════════════════════════════════════════════════════════════════════════
// 2. CUSTOM OUTWARD-WOUND MESH HELPERS (Star-Shaped & Annular Profiles)
// ════════════════════════════════════════════════════════════════════════════

function addCustomExternalGearZ(
  m: PbrMeshBuilder,
  z0: number,
  z1: number,
  teeth: number,
  rRoot: number,
  rTip: number,
  boreR = 0,
): void {
  const step = (2 * Math.PI) / teeth;
  const pts: [number, number][] = [];
  for (let i = 0; i < teeth; i++) {
    const base = i * step;
    const rMid = (rRoot + rTip) * 0.5;
    // Crisp 6-point involute-style tooth profile
    pts.push(
      [Math.cos(base) * rRoot, Math.sin(base) * rRoot],
      [Math.cos(base + step * 0.14) * rRoot, Math.sin(base + step * 0.14) * rRoot],
      [Math.cos(base + step * 0.23) * rMid, Math.sin(base + step * 0.23) * rMid],
      [Math.cos(base + step * 0.30) * rTip, Math.sin(base + step * 0.30) * rTip],
      [Math.cos(base + step * 0.44) * rTip, Math.sin(base + step * 0.44) * rTip],
      [Math.cos(base + step * 0.51) * rMid, Math.sin(base + step * 0.51) * rMid],
      [Math.cos(base + step * 0.60) * rRoot, Math.sin(base + step * 0.60) * rRoot],
    );
  }
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i]!;
    const b = pts[(i + 1) % n]!;
    const du = b[0] - a[0];
    const dv = b[1] - a[1];
    const len = Math.hypot(du, dv) || 1;
    const sn: Vec3 = [dv / len, -du / len, 0];

    m.addQuad([a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1], sn, sn, sn, sn);

    if (boreR > 1e-4) {
      const angA = Math.atan2(a[1], a[0]);
      const angB = Math.atan2(b[1], b[0]);
      const iax = Math.cos(angA) * boreR;
      const iay = Math.sin(angA) * boreR;
      const ibx = Math.cos(angB) * boreR;
      const iby = Math.sin(angB) * boreR;

      m.addQuad([iax, iay, z1], [a[0], a[1], z1], [b[0], b[1], z1], [ibx, iby, z1], [0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 0, 1]);
      m.addQuad([a[0], a[1], z0], [iax, iay, z0], [ibx, iby, z0], [b[0], b[1], z0], [0, 0, -1], [0, 0, -1], [0, 0, -1], [0, 0, -1]);
      const inA: Vec3 = [-Math.cos(angA), -Math.sin(angA), 0];
      const inB: Vec3 = [-Math.cos(angB), -Math.sin(angB), 0];
      m.addQuad([ibx, iby, z0], [iax, iay, z0], [iax, iay, z1], [ibx, iby, z1], inB, inA, inA, inB);
    } else {
      m.addTri([0, 0, z1], [a[0], a[1], z1], [b[0], b[1], z1], [0, 0, 1], [0, 0, 1], [0, 0, 1]);
      m.addTri([0, 0, z0], [b[0], b[1], z0], [a[0], a[1], z0], [0, 0, -1], [0, 0, -1], [0, 0, -1]);
    }
  }
}

function addInternalRingGearZ(
  m: PbrMeshBuilder,
  z0: number,
  z1: number,
  teeth: number,
  rOuter: number,
  rRoot: number,
  rTip: number,
  cy: number,
): void {
  const step = (2 * Math.PI) / teeth;
  const pts: [number, number][] = [];
  for (let i = 0; i < teeth; i++) {
    const base = i * step;
    const rMid = (rRoot + rTip) * 0.5;
    pts.push(
      [Math.cos(base) * rRoot, Math.sin(base) * rRoot],
      [Math.cos(base + step * 0.14) * rRoot, Math.sin(base + step * 0.14) * rRoot],
      [Math.cos(base + step * 0.23) * rMid, Math.sin(base + step * 0.23) * rMid],
      [Math.cos(base + step * 0.30) * rTip, Math.sin(base + step * 0.30) * rTip],
      [Math.cos(base + step * 0.44) * rTip, Math.sin(base + step * 0.44) * rTip],
      [Math.cos(base + step * 0.51) * rMid, Math.sin(base + step * 0.51) * rMid],
      [Math.cos(base + step * 0.60) * rRoot, Math.sin(base + step * 0.60) * rRoot],
    );
  }
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i]!;
    const b = pts[(i + 1) % n]!;
    const angA = Math.atan2(a[1], a[0]);
    const angB = Math.atan2(b[1], b[0]);
    const oax = Math.cos(angA) * rOuter;
    const oay = cy + Math.sin(angA) * rOuter;
    const obx = Math.cos(angB) * rOuter;
    const oby = cy + Math.sin(angB) * rOuter;
    const iax = a[0];
    const iay = cy + a[1];
    const ibx = b[0];
    const iby = cy + b[1];

    // Inner tooth wall (faces inward)
    const du = b[0] - a[0];
    const dv = b[1] - a[1];
    const len = Math.hypot(du, dv) || 1;
    const inN: Vec3 = [-dv / len, du / len, 0];
    m.addQuad([ibx, iby, z0], [iax, iay, z0], [iax, iay, z1], [ibx, iby, z1], inN, inN, inN, inN);

    // Outer cylindrical wall (faces outward)
    const outA: Vec3 = [Math.cos(angA), Math.sin(angA), 0];
    const outB: Vec3 = [Math.cos(angB), Math.sin(angB), 0];
    m.addQuad([oax, oay, z0], [obx, oby, z0], [obx, oby, z1], [oax, oay, z1], outA, outB, outB, outA);

    // Front (+Z) & rear (-Z) annular rings
    m.addQuad([iax, iay, z1], [oax, oay, z1], [obx, oby, z1], [ibx, iby, z1], [0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 0, 1]);
    m.addQuad([oax, oay, z0], [iax, iay, z0], [ibx, iby, z0], [obx, oby, z0], [0, 0, -1], [0, 0, -1], [0, 0, -1], [0, 0, -1]);
  }
}

function addHexPrismZ(m: PbrMeshBuilder, z0: number, z1: number, radius: number, cx = 0, cy = 0): void {
  const segs = 6;
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    const x0 = cx + Math.cos(a0) * radius;
    const y0 = cy + Math.sin(a0) * radius;
    const x1 = cx + Math.cos(a1) * radius;
    const y1 = cy + Math.sin(a1) * radius;
    const am = (a0 + a1) * 0.5;
    const fn: Vec3 = [Math.cos(am), Math.sin(am), 0];
    m.addQuad([x0, y0, z0], [x1, y1, z0], [x1, y1, z1], [x0, y0, z1], fn, fn, fn, fn);
    m.addTri([cx, cy, z1], [x0, y0, z1], [x1, y1, z1], [0, 0, 1], [0, 0, 1], [0, 0, 1]);
    m.addTri([cx, cy, z0], [x1, y1, z0], [x0, y0, z0], [0, 0, -1], [0, 0, -1], [0, 0, -1]);
  }
}

function addOrientedBarZ(
  m: PbrMeshBuilder,
  z0: number,
  z1: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  halfW: number,
): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = (-dy / len) * halfW;
  const ny = (dx / len) * halfW;

  const p0: Vec3 = [x0 + nx, y0 + ny, z0];
  const p1: Vec3 = [x1 + nx, y1 + ny, z0];
  const p2: Vec3 = [x1 - nx, y1 - ny, z0];
  const p3: Vec3 = [x0 - nx, y0 - ny, z0];
  const q0: Vec3 = [x0 + nx, y0 + ny, z1];
  const q1: Vec3 = [x1 + nx, y1 + ny, z1];
  const q2: Vec3 = [x1 - nx, y1 - ny, z1];
  const q3: Vec3 = [x0 - nx, y0 - ny, z1];

  m.addQuad(q0, q1, q2, q3, [0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 0, 1]);
  m.addQuad(p3, p2, p1, p0, [0, 0, -1], [0, 0, -1], [0, 0, -1], [0, 0, -1]);
  m.addQuad(p0, p1, q1, q0, [-dy / len, dx / len, 0], [-dy / len, dx / len, 0], [-dy / len, dx / len, 0], [-dy / len, dx / len, 0]);
  m.addQuad(p2, p3, q3, q2, [dy / len, -dx / len, 0], [dy / len, -dx / len, 0], [dy / len, -dx / len, 0], [dy / len, -dx / len, 0]);
  m.addQuad(p1, p2, q2, q1, [dx / len, dy / len, 0], [dx / len, dy / len, 0], [dx / len, dy / len, 0], [dx / len, dy / len, 0]);
  m.addQuad(p3, p0, q0, q3, [-dx / len, -dy / len, 0], [-dx / len, -dy / len, 0], [-dx / len, -dy / len, 0], [-dx / len, -dy / len, 0]);
}

// ════════════════════════════════════════════════════════════════════════════
// 3. PROCEDURAL PART BUILDER (5 Clean Assembly Steps)
// ════════════════════════════════════════════════════════════════════════════

function buildParts(): MachinePartDef[] {
  const parts: MachinePartDef[] = [];

  // ── STEP 1: Base Cradle & Fixed Ring Housing (PETG-CF) ────────────────────
  const cradle = new PbrMeshBuilder();
  // Flat base plate seated flush on bench Y = 0
  cradle.addBox(-56.0, 0.0, -Z_CRADLE_HALF - 4.0, 56.0, 8.0, Z_CRADLE_HALF + 4.0);
  // Subtle left/right printed mounting feet risers
  cradle.addBox(-52.0, 8.0, -Z_CRADLE_HALF, -42.0, 14.0, Z_CRADLE_HALF);
  cradle.addBox(42.0, 8.0, -Z_CRADLE_HALF, 52.0, 14.0, Z_CRADLE_HALF);
  // Concave saddle arc cradling bottom half of Ø88 housing with +0.8 mm clearance
  const arcSegs = 28;
  const rOuterSaddle = 52.0;
  for (let i = 0; i < arcSegs; i++) {
    const t0 = Math.PI + 0.16 + (i / arcSegs) * (Math.PI - 0.32);
    const t1 = Math.PI + 0.16 + ((i + 1) / arcSegs) * (Math.PI - 0.32);
    const ix0 = Math.cos(t0) * R_CRADLE_BORE;
    const iy0 = AXIS_Y + Math.sin(t0) * R_CRADLE_BORE;
    const ix1 = Math.cos(t1) * R_CRADLE_BORE;
    const iy1 = AXIS_Y + Math.sin(t1) * R_CRADLE_BORE;
    const ox0 = Math.cos(t0) * rOuterSaddle;
    const oy0 = Math.max(8.0, AXIS_Y + Math.sin(t0) * rOuterSaddle);
    const ox1 = Math.cos(t1) * rOuterSaddle;
    const oy1 = Math.max(8.0, AXIS_Y + Math.sin(t1) * rOuterSaddle);

    cradle.addQuad([ix0, iy0, Z_CRADLE_HALF], [ox0, oy0, Z_CRADLE_HALF], [ox1, oy1, Z_CRADLE_HALF], [ix1, iy1, Z_CRADLE_HALF], [0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 0, 1]);
    cradle.addQuad([ox0, oy0, -Z_CRADLE_HALF], [ix0, iy0, -Z_CRADLE_HALF], [ix1, iy1, -Z_CRADLE_HALF], [ox1, oy1, -Z_CRADLE_HALF], [0, 0, -1], [0, 0, -1], [0, 0, -1], [0, 0, -1]);
    cradle.addQuad([ix1, iy1, -Z_CRADLE_HALF], [ix0, iy0, -Z_CRADLE_HALF], [ix0, iy0, Z_CRADLE_HALF], [ix1, iy1, Z_CRADLE_HALF]);
    cradle.addQuad([ox0, oy0, -Z_CRADLE_HALF], [ox1, oy1, -Z_CRADLE_HALF], [ox1, oy1, Z_CRADLE_HALF], [ox0, oy0, Z_CRADLE_HALF]);
  }
  parts.push({
    name: "base_cradle_petgcf",
    mat: "blackOxide",
    step: 1,
    explodeOffset: [0, -28, 0],
    cuttable: false,
    mesh: cradle,
  });

  // Outer ring housing with 36 internal teeth (PETG-CF matte charcoal)
  const ringHousing = new PbrMeshBuilder();
  addInternalRingGearZ(
    ringHousing,
    -Z_RING_HALF,
    Z_RING_HALF,
    Z_RING,
    R_RING_OD,
    R_RING_ROOT,
    R_RING_TIP,
    AXIS_Y,
  );
  parts.push({
    name: "ring_housing_z36",
    mat: "castIron",
    step: 1,
    explodeOffset: [0, 0, 0],
    cuttable: true,
    mesh: ringHousing,
  });

  // Rear NEMA 17 adapter plate + 4 corner clamping ears
  const rearPlate = new PbrMeshBuilder();
  rearPlate.addCylinderZ(Z_PLATE_0, Z_PLATE_1, R_RING_OD, R_PLATE_BORE, 0, AXIS_Y, 48);
  for (let i = 0; i < 4; i++) {
    const ang = ((i * 90 + 45) * Math.PI) / 180;
    const ex = Math.cos(ang) * R_BOLT_BCD;
    const ey = AXIS_Y + Math.sin(ang) * R_BOLT_BCD;
    // Printed ear boss with clean Ø4.6 mm clearance bore for M3 bolt
    rearPlate.addCylinderZ(Z_PLATE_0, Z_PLATE_1, R_EAR_OUT, R_EAR_BORE, ex, ey, 20);
  }
  parts.push({
    name: "nema17_rear_plate",
    mat: "darkSteel",
    step: 1,
    explodeOffset: [0, 0, -45],
    cuttable: true,
    mesh: rearPlate,
  });

  // ── STEP 2: Sun Gear (Z_s = 12) & Input Shaft + Manual Knurled Knob ────────
  const sunMesh = new PbrMeshBuilder();
  addCustomExternalGearZ(sunMesh, -Z_SUN_HALF, Z_SUN_HALF, Z_SUN, R_SUN_ROOT, R_SUN_TIP, 0);
  // Rear shoulder collar & Ø5 mm input shaft extending rearward
  sunMesh.addCylinderZ(-11.5, -Z_SUN_HALF, 5.2, 0, 0, 0, 24);
  sunMesh.addCylinderZ(-31.0, -11.5, 2.5, 0, 0, 0, 24);
  parts.push({
    name: "sun_gear_z12_pla_plus",
    mat: "copper",
    step: 2,
    explodeOffset: [0, 0, -68],
    cuttable: true,
    dynamicGroup: "sun",
    mesh: sunMesh,
  });

  const knobMesh = new PbrMeshBuilder();
  knobMesh.addCylinderZ(-39.0, -31.0, 10.5, 0, 0, 0, 32);
  // 12 crisp axial knurl ribs around test knob
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2;
    knobMesh.addCylinderZ(-38.6, -31.4, 1.35, 0, Math.cos(ang) * 10.5, Math.sin(ang) * 10.5, 8);
  }
  parts.push({
    name: "manual_input_knob",
    mat: "oilRed",
    step: 2,
    explodeOffset: [0, 0, -96],
    cuttable: false,
    dynamicGroup: "sun",
    mesh: knobMesh,
  });

  // ── STEP 3: 3× Planet Gears (Z_p = 12, 120° phase) ─────────────────────────
  for (let k = 0; k < 3; k++) {
    const pMesh = new PbrMeshBuilder();
    addCustomExternalGearZ(
      pMesh,
      -Z_PLANET_HALF,
      Z_PLANET_HALF,
      Z_PLANET,
      R_PLANET_ROOT,
      R_PLANET_TIP,
      R_PLANET_BORE,
    );
    const explodeAng = (k * 2 * Math.PI) / 3;
    parts.push({
      name: `planet_gear_${k + 1}_z12`,
      mat: "alu",
      step: 3,
      explodeOffset: [Math.cos(explodeAng) * 24, Math.sin(explodeAng) * 24, 42],
      cuttable: true,
      dynamicGroup: `planet${k}`,
      mesh: pMesh,
    });
  }

  // ── STEP 4: Output Carrier Spider, 3 Pins & Hex Output Shaft ──────────────
  const carrierSpider = new PbrMeshBuilder();
  carrierSpider.addCylinderZ(Z_SPIDER_0, Z_SPIDER_1, 12.0, 0, 0, 0, 32);
  for (let k = 0; k < 3; k++) {
    const ang = (k * 2 * Math.PI) / 3;
    const px = Math.cos(ang) * R_CARRIER;
    const py = Math.sin(ang) * R_CARRIER;
    addOrientedBarZ(carrierSpider, Z_SPIDER_0, Z_SPIDER_1, 0, 0, px, py, 5.2);
    carrierSpider.addCylinderZ(Z_SPIDER_0, Z_SPIDER_1, 6.2, 0, px, py, 24);
  }
  parts.push({
    name: "output_carrier_spider",
    mat: "blackOxide",
    step: 4,
    explodeOffset: [0, 0, 74],
    cuttable: true,
    dynamicGroup: "carrier",
    mesh: carrierSpider,
  });

  const carrierPinsAndHex = new PbrMeshBuilder();
  for (let k = 0; k < 3; k++) {
    const ang = (k * 2 * Math.PI) / 3;
    carrierPinsAndHex.addCylinderZ(
      Z_PIN_BACK,
      Z_SPIDER_0,
      R_PIN,
      0,
      Math.cos(ang) * R_CARRIER,
      Math.sin(ang) * R_CARRIER,
      20,
    );
  }
  // Flanged shoulder & Ø12 mm across-flats hex output boss
  carrierPinsAndHex.addCylinderZ(Z_SPIDER_1, Z_SPIDER_1 + 3.0, 9.5, 0, 0, 0, 28);
  addHexPrismZ(carrierPinsAndHex, Z_SPIDER_1 + 3.0, Z_OUTPUT_END, R_HEX_OUTPUT, 0, 0);
  parts.push({
    name: "carrier_pins_and_hex_output",
    mat: "steel",
    step: 4,
    explodeOffset: [0, 0, 98],
    cuttable: true,
    dynamicGroup: "carrier",
    mesh: carrierPinsAndHex,
  });

  // ── STEP 5: 4× M3×16 DIN 912 Socket Head Bolts ────────────────────────────
  const m3Bolts = new PbrMeshBuilder();
  for (let i = 0; i < 4; i++) {
    const ang = ((i * 90 + 45) * Math.PI) / 180;
    const ex = Math.cos(ang) * R_BOLT_BCD;
    const ey = AXIS_Y + Math.sin(ang) * R_BOLT_BCD;
    m3Bolts.addCylinderZ(Z_BOLT_HEAD_0, Z_PLATE_0, R_BOLT_HEAD, 0, ex, ey, 20);
    m3Bolts.addCylinderZ(Z_PLATE_0, Z_BOLT_TIP, R_BOLT_SHANK, 0, ex, ey, 14);
  }
  parts.push({
    name: "bolts_m3x16_din912_x4",
    mat: "chrome",
    step: 5,
    explodeOffset: [0, 0, -118],
    cuttable: false,
    screwAxis: "z",
    mesh: m3Bolts,
  });

  return parts;
}

// ════════════════════════════════════════════════════════════════════════════
// 4. EXPORTED SPECIFICATION (4:1 Print-in-Place Planetary Gearbox)
// ════════════════════════════════════════════════════════════════════════════

export const PLANETARY_3DP_SPEC: ProceduralMachineSpec = {
  id: "3dp-planetary",
  name: "Hộp số hành tinh 4:1 In 3D (NEMA 17 · PETG-CF)",
  nameEn: "Print-in-Place 4:1 Planetary Gearbox (NEMA 17 · PETG-CF)",
  scaleMmToWorld: 1 / 75,
  centerMm: [0, AXIS_Y, 0],
  baseYmm: 0,
  benchWidthMm: 220,
  benchDepthMm: 160,
  benchCenterXmm: 0,
  benchFrontZmm: 80,
  defaultRpm: 36,
  maxRpm: 140,
  hasReverse: true,
  cutPlaneAxis: "z",
  cutPlaneDefault: 0,
  presets: {
    iso: { yaw: 0.48, pitch: 0.30, dist: 2.35 },
    front: { yaw: 0.0, pitch: 0.04, dist: 2.05 },
    top: { yaw: 0.0, pitch: 1.40, dist: 2.45 },
    side: { yaw: Math.PI / 2, pitch: 0.08, dist: 2.25 },
  },
  steps: [
    {
      title: "Chân đế PETG-CF & Vành răng trong Z=36 (Ø88)",
      titleEn: "PETG-CF Base Cradle & Z=36 Ring Housing (Ø88)",
      detail: "Đặt chân đế PETG-CF phẳng trên bàn Y=0, gá vỏ vành răng trong Ø88 mm (36 răng trong) và bích sau chuẩn NEMA 17 có 4 tai bắt ốc.",
      detailEn: "Seat the PETG-CF cradle flush at Y=0, mount the Ø88 mm fixed ring housing (36 internal teeth) and rear NEMA 17 plate with 4 corner ears.",
    },
    {
      title: "Bánh răng mặt trời Z=12 & Trục vào Ø5 (PLA+)",
      titleEn: "Z=12 Sun Gear & Ø5 Input Shaft (PLA+)",
      detail: "Lắp bánh răng mặt trời 12 răng (PLA+ cam), trục dẫn Ø5 mm thò ra phía sau cùng núm vặn tay có khía nhám.",
      detailEn: "Install the 12-tooth PLA+ sun gear, Ø5 mm rear input shaft, and 12-rib knurled manual test knob.",
    },
    {
      title: "3× Bánh răng hành tinh Z=12 (lệch pha 120°)",
      titleEn: "3× Z=12 Planet Gears (120° Phase)",
      detail: "Đặt 3 bánh răng hành tinh 12 răng (PETG màu nhôm) trên quỹ đạo R=22,2 mm với khe hở đầu răng dương ≥ 1,0 mm cả phía mặt trời và vành ngoài.",
      detailEn: "Place three 12-tooth planet gears on R=22.2 mm orbit radius with positive >=1.0 mm tip clearance to both sun gear and ring teeth.",
    },
    {
      title: "Cần mang đầu ra (tỉ số 4:1) & Trục lục giác Ø12",
      titleEn: "4:1 Output Carrier Spider & Ø12 Hex Shaft",
      detail: "Lắp cụm cần mang 3 chấu PETG-CF với 3 chốt thép Ø6,4 mm (hở 1,0 mm trong lỗ Ø8,4 mm) và đầu nối lục giác Ø12 mm quay chậm 4:1.",
      detailEn: "Attach the 3-spoke PETG-CF spider carrier with three Ø6.4 mm steel pins (1.0 mm gap in Ø8.4 bores) and Ø12 mm hex output boss rotating at 1/4 sun speed.",
    },
    {
      title: "4× Bulông lục giác chìm M3×16 DIN 912",
      titleEn: "4× M3×16 DIN 912 Socket Head Bolts",
      detail: "Siết 4 bulông thép M3×16 qua 4 tai bắt bích sau chuẩn NEMA 17 cố định cụm hộp số hành tinh.",
      detailEn: "Fasten four chrome M3×16 socket head cap screws through the 4 corner ears on the rear NEMA 17 mounting plate.",
    },
  ],
  buildParts,
  updateKinematics: (thetaRad: number): DynamicTransformMap => {
    const thetaC = thetaRad * 0.25; // Exact 4:1 reduction: Z_s / (Z_s + Z_r) = 12 / 48
    const center = mat4Translate(0, AXIS_Y, 0);
    const rotCarrier = mat4RotateZ(thetaC);
    const planetSpinLocal = mat4RotateZ(-0.75 * thetaRad); // Relative spin inside carrier frame

    const transforms: DynamicTransformMap = {
      sun: mat4Mul(center, mat4RotateZ(thetaRad)),
      carrier: mat4Mul(center, rotCarrier),
    };

    for (let k = 0; k < 3; k++) {
      const ang = (k * 2 * Math.PI) / 3;
      const toPlanet = mat4Translate(Math.cos(ang) * R_CARRIER, Math.sin(ang) * R_CARRIER, 0);
      transforms[`planet${k}`] = mat4Mul(center, mat4Mul(rotCarrier, mat4Mul(toPlanet, planetSpinLocal)));
    }

    return transforms;
  },
};
