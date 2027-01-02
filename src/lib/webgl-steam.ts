// Photorealistic, zero-dependency WebGL2 Linear-PBR 3D viewer for
// InventorWizard Project P0003: Vertical Steam Engine with Reverse Gear (anno 1830),
// reconstructed with exact slider-crank & Stephenson reverse-gear kinematics
// inside a realistic 3D industrial machine-shop workshop.

import {
  buildWorkshopParts,
  CORE9_BG_FS,
  CORE9_BG_VS,
  CORE9_IBL_GLSL,
  createThrottleController,
  invertMat4,
  loadCore9WorkshopEnv,
  type ThrottleState,
  type WorkshopMeshItem,
} from "./workshop-env";

export interface SteamAssemblyStepInfo {
  step: number;
  total: number;
  title: string;
  detail: string;
  titleEn: string;
  detailEn: string;
}

export const STEAM_ASSEMBLY_STEPS: readonly SteamAssemblyStepInfo[] = [
  {
    step: 1,
    total: 7,
    title: "Đặt đế gỗ sồi & biển tên đồng thau",
    detail: "Cố định đế gỗ sồi (000.041, 220×180×18 mm) trên bàn nguội và gắn biển tên đồng thau (000.042)",
    titleEn: "Mount Oak Stand & Brass Plaque",
    detailEn: "Seat the oiled oak stand (000.041, 220×180×18 mm) onto the workbench and pin the brass plaque (000.042)",
  },
  {
    step: 2,
    total: 7,
    title: "Lắp thân gang đúc, trụ dẫn & gối đồng",
    detail: "Định vị thân chữ A gang xám (000.001), trụ dẫn hướng (000.004) và cặp gối ổ đồng thau (000.002/003)",
    titleEn: "Install Cast-Iron Base & Brass Bearing Holders",
    detailEn: "Bolt down the tapered A-frame cast stand (000.001), guide column (000.004), and brass bearings (000.002/003)",
  },
  {
    step: 3,
    total: 7,
    title: "Ráp trục khuỷu, đĩa lệch tâm & bánh đà Ø82",
    detail: "Đặt trục khuỷu thép (001.000, tâm y=47.5 mm), 2 lệch tâm nhôm (000.037) và bánh đà 6 lỗ (000.016)",
    titleEn: "Fit Crankshaft, Eccentrics & Ø82 Flywheel",
    detailEn: "Seat steel crankshaft (001.000, y=47.5 mm), dual aluminum eccentrics (000.037), and Ø82 flywheel (000.016)",
  },
  {
    step: 4,
    total: 7,
    title: "Lắp thanh truyền đồng, đầu trượt & piston",
    detail: "Liên kết thanh truyền đồng thiếc (000.023, L=44 mm), đầu trượt đồng thau (000.020) và piston (000.017)",
    titleEn: "Assemble Connecting Rod, Crosshead & Piston",
    detailEn: "Couple tin-bronze conrod (000.023, L=44 mm), brass crosshead (000.020), steel rod, and piston (000.017)",
  },
  {
    step: 5,
    total: 7,
    title: "Hạ xi-lanh gang đúc & nắp đồng thau",
    detail: "Lắp xi-lanh gang (000.007, tâm y=146.5 mm), bạc lót đồng (000.006), nắp dưới (000.005) và cút nối (000.008)",
    titleEn: "Lower Cast-Iron Cylinder & Brass Covers",
    detailEn: "Seat cast-iron cylinder (000.007, y=146.5 mm), bronze ream (000.006), brass cover (000.005) & fitting (000.008)",
  },
  {
    step: 6,
    total: 7,
    title: "Lắp buồng hơi gang & van trượt đồng",
    detail: "Bắt buồng hơi (000.010), nắp buồng hơi (000.011) và căn chỉnh van trượt đồng thiếc (000.036)",
    titleEn: "Bolt Steam Chest & Bronze Slide Valve",
    detailEn: "Mount cast-iron steam chest (000.010), cover (000.011), and bronze slide valve (000.036)",
  },
  {
    step: 7,
    total: 7,
    title: "Lắp cơ cấu đảo chiều Stephenson & bu-lông DIN 912",
    detail: "Hoàn thiện cung trượt đồng đỏ (000.028), thanh kéo (000.029/030), cần gạt nhôm (000.034) và vít DIN 912",
    titleEn: "Mount Copper Stephenson Reverse Gear & Bolts",
    detailEn: "Complete curved copper link (000.028), rods (000.029/030), aluminum lever (000.034), PVC block & DIN 912 screws",
  },
];

export type SteamCameraPreset = "iso" | "front" | "top" | "side";

export interface SteamViewerHandle {
  setAssemblyProgress: (step: number) => void;
  getAssemblyProgress: () => number;
  setCameraPreset: (preset: SteamCameraPreset) => void;
  setRunning: (on: boolean) => void;
  setReverse: (rev: boolean) => void;
  setCutaway: (on: boolean) => void;
  setThrottle: (val: number | null) => void; // null = Auto Rev Cycle, 0..1 = manual throttle
  blipThrottle: () => void; // instant rev burst like twisting motorcycle throttle!
  resetView: () => void;
  dispose: () => void;
}

// ---------- Scene Normalization & Mechanical Constants (mm) ----------
const CENTER_X = 6;
const CENTER_Y = 82;
const CENTER_Z = 0;
const SCALE = 1 / 120;

const STAND_TOP_Y = 0;
const STAND_BOT_Y = -18;
const FLOOR_Y_MM = -225;

// Exact P0003 Vertical Steam Engine Kinematics (mm)
const CRANK_Y = 47.5; // Exact crankshaft center height from Base Cast drawing
const CRANK_R = 12.5; // Crank throw radius (25 mm stroke)
const CONROD_L = 44.0; // Connecting rod center-to-center length (clears crosshead & upper deck)
const PISTON_OFFSET = 55.0; // Crosshead wrist pin -> piston center (exact mid-stroke = 47.5 + 44 + 55 = 146.5 mm!)
const CYL_CENTER_Y = 146.5; // Exact 47.5 + 99 = 146.5 mm from drawing!
const CYL_BORE_R = 16.0; // Ø32 H7 mm cylinder bore (exact drawing spec)
const CYL_OUTER_R = 21.5;
const CYL_Y0 = 126.5; // Exact 40 mm height centered at 146.5 mm
const CYL_Y1 = 166.5;

const STEAM_CHEST_X = 34.0; // Side-mounted Steam Chest center X
const VALVE_Y0 = 146.5; // Slide valve neutral center Y
const ECC_R = 5.2; // Aluminum eccentric throw radius
// Non-intersecting Z-layer stack (front of engine, +Z outward, >= 1.2 mm clearance at every plane!):
//   Front bearing holder: +20.0..+39.0
//   Eccentric A (FWD) & Rod A: +40.4..+45.2 (center 42.8)
//   Copper Stephenson Link & PVC-U Block: +46.4..+50.8 (body 46.6..50.6, lugs 46.4..50.8, center 48.6)
//   Eccentric B (REV) & Rod B: +52.0..+56.8 (center 54.4)
//   Copper Drag Link & Lever Bellcrank Arm: +58.2..+60.6 (center 59.4)
//   Brass Quadrant Sector: +62.2..+64.7 (center 63.45)
//   Aluminum Reverse Gear Lever: +66.2..+69.2 (center 67.7)
const ECC_Z_FWD = 42.8; // Forward eccentric plane Z
const LINK_Z = 48.6; // Curved Stephenson link mid-plane Z
const ECC_Z_REV = 54.4; // Reverse eccentric plane Z
const DRAG_Z = 59.4; // Copper Drag Link & inner bellcrank arm plane Z
const QUAD_Z = 63.45; // Brass Quadrant sector mid-plane Z
const LEVER_Z = 67.7; // Aluminum Reverse Gear Lever mid-plane Z (outside quadrant!)
const LINK_Y_BASE = 96.0; // Curved Stephenson link neutral slot height
const LINK_ARC_R = 46.0; // Radius of curvature of Stephenson link
const LINK_HALF_SPAN = 18.0; // Half distance between forward/reverse eccentric pins on curved link
const LINK_LUG_LOCAL_Y = LINK_ARC_R - Math.sqrt(LINK_ARC_R * LINK_ARC_R - LINK_HALF_SPAN * LINK_HALF_SPAN);
const LINK_CHORD_L = 2 * LINK_HALF_SPAN; // Exact rigid pin-to-pin chord length of curved Stephenson link (36.0 mm)
const L_ECC_ROD_FWD = 53.3; // Fixed rigid center-to-center length of Forward Eccentric Rod (mm, ΔL = 0.000)
const L_ECC_ROD_REV = 77.4; // Fixed rigid center-to-center length of Reverse Eccentric Rod (mm, ΔL = 0.000)
const L_DRAG_LINK = 41.3; // Fixed rigid center-to-center length of Copper Drag Link (mm, ΔL = 0.000)
const LEVER_PIVOT_X = 76.0; // Reverse gear lever fulcrum X
const LEVER_PIVOT_Y = 38.0; // Reverse gear lever fulcrum Y
const LEVER_ARM_R = 28.0; // Bellcrank arm radius driving the Drag Link
/** Mechanical saturation hard-stop limit for the Stephenson reverse lever/link (deg / rad). */
export const STEPHENSON_LINK_MAX_DEG = 28.0;
const STEPHENSON_LINK_MAX_RAD = (STEPHENSON_LINK_MAX_DEG * Math.PI) / 180;

/** Symmetrically clamps Stephenson angle inside physical hard stops with soft-stop damping. */
function clampStephensonAngle(angleRad: number): number {
  if (!Number.isFinite(angleRad)) return 0;
  const maxRad = STEPHENSON_LINK_MAX_RAD;
  const softRad = maxRad * Math.tanh(angleRad / maxRad);
  return Math.max(-maxRad, Math.min(maxRad, softRad));
}

const FLYWHEEL_Z = -50.0; // Rear overhang flywheel plane Z (clears rear bearing boss at z=-38)
const FLYWHEEL_R = 41.0; // Ø82 mm exact drawing spec (clears oak stand top y=0)

// ---------- Camera Presets (Calibrated so entire engine + oak stand + bench fits cleanly in 520px viewport) ----------
const DEFAULT_LOOK = { x: 0.03, y: -0.02, z: 0.0 };

const CAMERA_PRESETS: Record<SteamCameraPreset, { yaw: number; pitch: number; dist: number; lookX?: number; lookY?: number; lookZ?: number }> = {
  iso: { yaw: 0.56, pitch: 0.24, dist: 5.55, lookX: DEFAULT_LOOK.x, lookY: DEFAULT_LOOK.y, lookZ: DEFAULT_LOOK.z },
  front: { yaw: 0.0, pitch: 0.04, dist: 4.95, lookX: 0.02, lookY: 0.02, lookZ: 0.0 },
  top: { yaw: 0.0, pitch: 1.38, dist: 4.95, lookX: 0.0, lookY: 0.0, lookZ: 0.0 },
  side: { yaw: 1.57, pitch: 0.05, dist: 5.05, lookX: 0.0, lookY: 0.02, lookZ: 0.0 },
};

// ---------- Authentic P0003 Material Palette (sRGB -> converted to Linear in FS_MAIN) ----------
// pattern: 0 = smooth, 1 = sand-cast micro-grain, 2 = lathe circumferential striations, 3 = machined brushed, 4 = oiled oak wood grain
interface MatDef {
  col: [number, number, number];
  metal: number;
  rough: number;
  pattern: number;
  cutTint?: [number, number, number];
}

const MAT = {
  oakStand: {
    col: [138 / 255, 92 / 255, 52 / 255],
    metal: 0.04,
    rough: 0.56,
    pattern: 4,
    cutTint: [110 / 255, 72 / 255, 40 / 255],
  },
  benchOak: {
    col: [148 / 255, 102 / 255, 62 / 255],
    metal: 0.04,
    rough: 0.62,
    pattern: 4,
    cutTint: [120 / 255, 82 / 255, 50 / 255],
  },
  benchSteel: {
    col: [32 / 255, 36 / 255, 42 / 255],
    metal: 0.60,
    rough: 0.52,
    pattern: 1,
    cutTint: [48 / 255, 52 / 255, 58 / 255],
  },
  brass: {
    col: [218 / 255, 172 / 255, 56 / 255],
    metal: 0.94,
    rough: 0.20,
    pattern: 2,
    cutTint: [198 / 255, 152 / 255, 46 / 255],
  },
  castIron: {
    col: [44 / 255, 50 / 255, 58 / 255],
    metal: 0.22,
    rough: 0.82,
    pattern: 1,
    cutTint: [112 / 255, 120 / 255, 130 / 255],
  },
  machinedSteel: {
    col: [204 / 255, 212 / 255, 220 / 255],
    metal: 0.90,
    rough: 0.20,
    pattern: 2,
    cutTint: [168 / 255, 176 / 255, 184 / 255],
  },
  bronze: {
    col: [194 / 255, 128 / 255, 70 / 255],
    metal: 0.90,
    rough: 0.23,
    pattern: 2,
    cutTint: [176 / 255, 114 / 255, 62 / 255],
  },
  copper: {
    col: [214 / 255, 114 / 255, 76 / 255],
    metal: 0.94,
    rough: 0.19,
    pattern: 3,
    cutTint: [192 / 255, 98 / 255, 64 / 255],
  },
  aluminum: {
    col: [210 / 255, 218 / 255, 228 / 255],
    metal: 0.91,
    rough: 0.22,
    pattern: 3,
    cutTint: [182 / 255, 190 / 255, 200 / 255],
  },
  chromeSteel: {
    col: [226 / 255, 232 / 255, 240 / 255],
    metal: 0.96,
    rough: 0.12,
    pattern: 2,
    cutTint: [194 / 255, 202 / 255, 210 / 255],
  },
  darkFastener: {
    col: [46 / 255, 52 / 255, 60 / 255],
    metal: 0.84,
    rough: 0.28,
    pattern: 0,
    cutTint: [68 / 255, 74 / 255, 84 / 255],
  },
  machineryGreen: {
    col: [78 / 255, 112 / 255, 71 / 255],
    metal: 0.14,
    rough: 0.56,
    pattern: 1,
    cutTint: [110 / 255, 128 / 255, 106 / 255],
  },
  flywheelRed: {
    col: [182 / 255, 26 / 255, 26 / 255],
    metal: 0.12,
    rough: 0.44,
    pattern: 1,
    cutTint: [158 / 255, 42 / 255, 42 / 255],
  },
  pvcBlack: {
    col: [52 / 255, 58 / 255, 66 / 255],
    metal: 0.03,
    rough: 0.60,
    pattern: 0,
    cutTint: [70 / 255, 76 / 255, 84 / 255],
  },
} satisfies Record<string, MatDef>;

// ---------- Linear Algebra Helpers ----------
type Vec3 = [number, number, number];

function mmToWorld(x: number, y: number, z: number): Vec3 {
  return [(x - CENTER_X) * SCALE, (y - CENTER_Y) * SCALE, (z - CENTER_Z) * SCALE];
}

function sub3(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function cross3(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function norm3(a: Vec3): Vec3 {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}

function dot3(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function mat4Identity(): Float32Array {
  const m = new Float32Array(16);
  m[0] = 1;
  m[5] = 1;
  m[10] = 1;
  m[15] = 1;
  return m;
}

function mat4Mul(a: Float32Array, b: Float32Array): Float32Array {
  const o = new Float32Array(16);
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += (a[k * 4 + i] ?? 0) * (b[j * 4 + k] ?? 0);
      o[j * 4 + i] = s;
    }
  }
  return o;
}

function mat4Translate(x: number, y: number, z: number): Float32Array {
  const m = mat4Identity();
  m[12] = x;
  m[13] = y;
  m[14] = z;
  return m;
}

/** Rotation around Z axis in world space (positive angle rotates +X toward +Y). */
function mat4RotZ(angleRad: number): Float32Array {
  const c = Math.cos(angleRad);
  const s = Math.sin(angleRad);
  const m = mat4Identity();
  m[0] = c;
  m[1] = s;
  m[4] = -s;
  m[5] = c;
  return m;
}

/** Translate local mm origin (0,0,0) to target mm (tx,ty,tz) with rotation around Z. */
function mat4PoseZ(txMm: number, tyMm: number, tzMm: number, angleZ: number): Float32Array {
  const t = mat4Translate((txMm - CENTER_X) * SCALE, (tyMm - CENTER_Y) * SCALE, (tzMm - CENTER_Z) * SCALE);
  return mat4Mul(t, mat4RotZ(angleZ));
}

/** Rotate geometry defined in mm around Z axis passing through mm (px, py). */
function mat4RotZAtMM(angleRad: number, pxMm: number, pyMm: number): Float32Array {
  const cx = (pxMm - CENTER_X) * SCALE;
  const cy = (pyMm - CENTER_Y) * SCALE;
  return mat4Mul(mat4Translate(cx, cy, 0), mat4Mul(mat4RotZ(angleRad), mat4Translate(-cx, -cy, 0)));
}

/**
 * Rigidly place a constant-length rod mesh built along +Y from (0,0,0) to (0,L,0)
 * between two mm points in XY plane using PURE rotation + translation (ZERO scaling!).
 */
function mat4PlaceRodZMM(x0: number, y0: number, x1: number, y1: number, z: number): Float32Array {
  const dx = x1 - x0;
  const dy = y1 - y0;
  // Local +Y vector mapped to (dx, dy): angle = -atan2(dx, dy)
  const angle = -Math.atan2(dx, dy);
  return mat4PoseZ(x0, y0, z, angle);
}

/** Exact 2D circle-circle intersection for closed-form rigid linkage closure. */
function intersectCircles2D(
  x0: number,
  y0: number,
  r0: number,
  x1: number,
  y1: number,
  r1: number,
  pick: "upper" | "left",
): [number, number] {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const d = Math.hypot(dx, dy) || 1e-6;
  const clamped = Math.max(Math.abs(r0 - r1) + 1e-6, Math.min(r0 + r1 - 1e-6, d));
  const a = (r0 * r0 - r1 * r1 + clamped * clamped) / (2 * clamped);
  const h = Math.sqrt(Math.max(0, r0 * r0 - a * a));
  const ux = dx / d;
  const uy = dy / d;
  const xm = x0 + a * ux;
  const ym = y0 + a * uy;
  const rx = -uy * h;
  const ry = ux * h;
  const p1: [number, number] = [xm + rx, ym + ry];
  const p2: [number, number] = [xm - rx, ym - ry];
  if (pick === "upper") return p1[1] >= p2[1] ? p1 : p2;
  return p1[0] <= p2[0] ? p1 : p2;
}

function lookAt(e: Vec3, t: Vec3): Float32Array {
  const z = norm3(sub3(e, t));
  const x = norm3(cross3([0, 1, 0], z));
  const y = cross3(z, x);
  return new Float32Array([
    x[0], y[0], z[0], 0,
    x[1], y[1], z[1], 0,
    x[2], y[2], z[2], 0,
    -dot3(x, e), -dot3(y, e), -dot3(z, e), 1,
  ]);
}

function perspective(fov: number, aspect: number, near: number, far: number): Float32Array {
  const t = 1 / Math.tan(fov / 2);
  return new Float32Array([
    t / aspect, 0, 0, 0,
    0, t, 0, 0,
    0, 0, (far + near) / (near - far), -1,
    0, 0, (2 * far * near) / (near - far), 0,
  ]);
}

function ortho(r: number, near: number, far: number): Float32Array {
  return new Float32Array([
    1 / r, 0, 0, 0,
    0, 1 / r, 0, 0,
    0, 0, -2 / (far - near), 0,
    0, 0, -(far + near) / (far - near), 1,
  ]);
}

// ---------- Mesh Builder (Interleaved pos3 + normal3) ----------
class MeshBuilder {
  verts: number[] = [];
  idx: number[] = [];
  private localSpace: boolean;

  /** If localSpace=true, vertices are stored centered at (0,0,0) in scaled world units (no CENTER offset). */
  constructor(localSpace = false) {
    this.localSpace = localSpace;
  }

  private toW(p: Vec3): Vec3 {
    if (this.localSpace) return [p[0] * SCALE, p[1] * SCALE, p[2] * SCALE];
    return mmToWorld(p[0], p[1], p[2]);
  }

  addVert(p: Vec3, n: Vec3): number {
    const id = this.verts.length / 6;
    const wp = this.toW(p);
    const nn = norm3(n);
    this.verts.push(wp[0], wp[1], wp[2], nn[0], nn[1], nn[2]);
    return id;
  }

  addTri(a: Vec3, b: Vec3, c: Vec3, na?: Vec3, nb?: Vec3, nc?: Vec3): void {
    const fn = norm3(cross3(sub3(b, a), sub3(c, a)));
    const i0 = this.addVert(a, na ?? fn);
    const i1 = this.addVert(b, nb ?? fn);
    const i2 = this.addVert(c, nc ?? fn);
    this.idx.push(i0, i1, i2);
  }

  addQuad(a: Vec3, b: Vec3, c: Vec3, d: Vec3, na?: Vec3, nb?: Vec3, nc?: Vec3, nd?: Vec3): void {
    const fn = norm3(cross3(sub3(b, a), sub3(c, a)));
    const i0 = this.addVert(a, na ?? fn);
    const i1 = this.addVert(b, nb ?? fn);
    const i2 = this.addVert(c, nc ?? fn);
    const i3 = this.addVert(d, nd ?? fn);
    this.idx.push(i0, i1, i2, i0, i2, i3);
  }

  addBox(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): void {
    const p000: Vec3 = [x0, y0, z0];
    const p100: Vec3 = [x1, y0, z0];
    const p110: Vec3 = [x1, y1, z0];
    const p010: Vec3 = [x0, y1, z0];
    const p001: Vec3 = [x0, y0, z1];
    const p101: Vec3 = [x1, y0, z1];
    const p111: Vec3 = [x1, y1, z1];
    const p011: Vec3 = [x0, y1, z1];
    this.addQuad(p001, p101, p111, p011, [0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 0, 1]);
    this.addQuad(p100, p000, p010, p110, [0, 0, -1], [0, 0, -1], [0, 0, -1], [0, 0, -1]);
    this.addQuad(p011, p111, p110, p010, [0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0]);
    this.addQuad(p000, p100, p101, p001, [0, -1, 0], [0, -1, 0], [0, -1, 0], [0, -1, 0]);
    this.addQuad(p101, p100, p110, p111, [1, 0, 0], [1, 0, 0], [1, 0, 0], [1, 0, 0]);
    this.addQuad(p000, p001, p011, p010, [-1, 0, 0], [-1, 0, 0], [-1, 0, 0], [-1, 0, 0]);
  }

  /** Extrude a 2D XY polygon along Z from z0 to z1. */
  addExtrudeZ(poly: [number, number][], z0: number, z1: number): void {
    const n = poly.length;
    if (n < 3) return;
    // Fan triangulation for front/back faces (convex or star-shaped)
    let cx = 0;
    let cy = 0;
    for (const [x, y] of poly) {
      cx += x;
      cy += y;
    }
    cx /= n;
    cy /= n;
    for (let i = 0; i < n; i++) {
      const a = poly[i]!;
      const b = poly[(i + 1) % n]!;
      this.addTri([cx, cy, z1], [a[0], a[1], z1], [b[0], b[1], z1], [0, 0, 1], [0, 0, 1], [0, 0, 1]);
      this.addTri([cx, cy, z0], [b[0], b[1], z0], [a[0], a[1], z0], [0, 0, -1], [0, 0, -1], [0, 0, -1]);
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const len = Math.hypot(dx, dy) || 1;
      const sn: Vec3 = [dy / len, -dx / len, 0];
      this.addQuad([a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1], sn, sn, sn, sn);
    }
  }

  /** Cylinder along Y-axis from y0 to y1 centered at (cx, cz). */
  addCylinderY(
    y0: number,
    y1: number,
    r0: number,
    r1: number,
    cx: number,
    cz: number,
    segs = 32,
    cap = true,
  ): void {
    for (let s = 0; s < segs; s++) {
      const a0 = (s / segs) * Math.PI * 2;
      const a1 = ((s + 1) / segs) * Math.PI * 2;
      const c0 = Math.cos(a0);
      const s0 = Math.sin(a0);
      const c1 = Math.cos(a1);
      const s1 = Math.sin(a1);
      const n0: Vec3 = [c0, 0, s0];
      const n1: Vec3 = [c1, 0, s1];
      this.addQuad(
        [cx + r0 * c0, y0, cz + r0 * s0],
        [cx + r0 * c1, y0, cz + r0 * s1],
        [cx + r1 * c1, y1, cz + r1 * s1],
        [cx + r1 * c0, y1, cz + r1 * s0],
        n0, n1, n1, n0,
      );
      if (cap) {
        this.addTri([cx, y1, cz], [cx + r1 * c1, y1, cz + r1 * s1], [cx + r1 * c0, y1, cz + r1 * s0], [0, 1, 0], [0, 1, 0], [0, 1, 0]);
        this.addTri([cx, y0, cz], [cx + r0 * c0, y0, cz + r0 * s0], [cx + r0 * c1, y0, cz + r0 * s1], [0, -1, 0], [0, -1, 0], [0, -1, 0]);
      }
    }
  }

  /** Hollow tube along Y-axis (supports cutaway viewing interior bore!). */
  addTubeY(y0: number, y1: number, rIn: number, rOut: number, cx: number, cz: number, segs = 40): void {
    for (let s = 0; s < segs; s++) {
      const a0 = (s / segs) * Math.PI * 2;
      const a1 = ((s + 1) / segs) * Math.PI * 2;
      const c0 = Math.cos(a0);
      const s0 = Math.sin(a0);
      const c1 = Math.cos(a1);
      const s1 = Math.sin(a1);
      const nOut0: Vec3 = [c0, 0, s0];
      const nOut1: Vec3 = [c1, 0, s1];
      const nIn0: Vec3 = [-c0, 0, -s0];
      const nIn1: Vec3 = [-c1, 0, -s1];
      // Outer wall
      this.addQuad(
        [cx + rOut * c0, y0, cz + rOut * s0],
        [cx + rOut * c1, y0, cz + rOut * s1],
        [cx + rOut * c1, y1, cz + rOut * s1],
        [cx + rOut * c0, y1, cz + rOut * s0],
        nOut0, nOut1, nOut1, nOut0,
      );
      // Inner wall
      this.addQuad(
        [cx + rIn * c1, y0, cz + rIn * s1],
        [cx + rIn * c0, y0, cz + rIn * s0],
        [cx + rIn * c0, y1, cz + rIn * s0],
        [cx + rIn * c1, y1, cz + rIn * s1],
        nIn1, nIn0, nIn0, nIn1,
      );
      // Top ring
      this.addQuad(
        [cx + rIn * c0, y1, cz + rIn * s0],
        [cx + rOut * c0, y1, cz + rOut * s0],
        [cx + rOut * c1, y1, cz + rOut * s1],
        [cx + rIn * c1, y1, cz + rIn * s1],
        [0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0],
      );
      // Bottom ring
      this.addQuad(
        [cx + rOut * c0, y0, cz + rOut * s0],
        [cx + rIn * c0, y0, cz + rIn * s0],
        [cx + rIn * c1, y0, cz + rIn * s1],
        [cx + rOut * c1, y0, cz + rOut * s1],
        [0, -1, 0], [0, -1, 0], [0, -1, 0], [0, -1, 0],
      );
    }
  }

  /** Cylinder along Z-axis from z0 to z1 centered at (cx, cy). */
  addCylinderZ(z0: number, z1: number, r: number, cx: number, cy: number, segs = 32, cap = true): void {
    for (let s = 0; s < segs; s++) {
      const a0 = (s / segs) * Math.PI * 2;
      const a1 = ((s + 1) / segs) * Math.PI * 2;
      const c0 = Math.cos(a0);
      const s0 = Math.sin(a0);
      const c1 = Math.cos(a1);
      const s1 = Math.sin(a1);
      const n0: Vec3 = [c0, s0, 0];
      const n1: Vec3 = [c1, s1, 0];
      this.addQuad(
        [cx + r * c0, cy + r * s0, z0],
        [cx + r * c1, cy + r * s1, z0],
        [cx + r * c1, cy + r * s1, z1],
        [cx + r * c0, cy + r * s0, z1],
        n0, n1, n1, n0,
      );
      if (cap) {
        this.addTri([cx, cy, z1], [cx + r * c0, cy + r * s0, z1], [cx + r * c1, cy + r * s1, z1], [0, 0, 1], [0, 0, 1], [0, 0, 1]);
        this.addTri([cx, cy, z0], [cx + r * c1, cy + r * s1, z0], [cx + r * c0, cy + r * s0, z0], [0, 0, -1], [0, 0, -1], [0, 0, -1]);
      }
    }
  }

  /** Hollow ring along Z-axis from z0 to z1 centered at (cx, cy). */
  addRingZ(z0: number, z1: number, rIn: number, rOut: number, cx: number, cy: number, segs = 40): void {
    for (let s = 0; s < segs; s++) {
      const a0 = (s / segs) * Math.PI * 2;
      const a1 = ((s + 1) / segs) * Math.PI * 2;
      const c0 = Math.cos(a0);
      const s0 = Math.sin(a0);
      const c1 = Math.cos(a1);
      const s1 = Math.sin(a1);
      this.addQuad(
        [cx + rOut * c0, cy + rOut * s0, z0],
        [cx + rOut * c1, cy + rOut * s1, z0],
        [cx + rOut * c1, cy + rOut * s1, z1],
        [cx + rOut * c0, cy + rOut * s0, z1],
        [c0, s0, 0], [c1, s1, 0], [c1, s1, 0], [c0, s0, 0],
      );
      this.addQuad(
        [cx + rIn * c1, cy + rIn * s1, z0],
        [cx + rIn * c0, cy + rIn * s0, z0],
        [cx + rIn * c0, cy + rIn * s0, z1],
        [cx + rIn * c1, cy + rIn * s1, z1],
        [-c1, -s1, 0], [-c0, -s0, 0], [-c0, -s0, 0], [-c1, -s1, 0],
      );
      this.addQuad(
        [cx + rIn * c0, cy + rIn * s0, z1],
        [cx + rOut * c0, cy + rOut * s0, z1],
        [cx + rOut * c1, cy + rOut * s1, z1],
        [cx + rIn * c1, cy + rIn * s1, z1],
        [0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 0, 1],
      );
      this.addQuad(
        [cx + rOut * c0, cy + rOut * s0, z0],
        [cx + rIn * c0, cy + rIn * s0, z0],
        [cx + rIn * c1, cy + rIn * s1, z0],
        [cx + rOut * c1, cy + rOut * s1, z0],
        [0, 0, -1], [0, 0, -1], [0, 0, -1], [0, 0, -1],
      );
    }
  }

  /** Curved Stephenson link arc in XY plane spanning angles [a0, a1] with inner/outer radii. */
  addArcBarZ(
    cx: number,
    cy: number,
    rIn: number,
    rOut: number,
    a0: number,
    a1: number,
    z0: number,
    z1: number,
    segs = 20,
  ): void {
    for (let i = 0; i < segs; i++) {
      const t0 = a0 + ((a1 - a0) * i) / segs;
      const t1 = a0 + ((a1 - a0) * (i + 1)) / segs;
      const c0 = Math.cos(t0);
      const s0 = Math.sin(t0);
      const c1 = Math.cos(t1);
      const s1 = Math.sin(t1);
      this.addQuad(
        [cx + rOut * c0, cy + rOut * s0, z0],
        [cx + rOut * c1, cy + rOut * s1, z0],
        [cx + rOut * c1, cy + rOut * s1, z1],
        [cx + rOut * c0, cy + rOut * s0, z1],
        [c0, s0, 0], [c1, s1, 0], [c1, s1, 0], [c0, s0, 0],
      );
      this.addQuad(
        [cx + rIn * c1, cy + rIn * s1, z0],
        [cx + rIn * c0, cy + rIn * s0, z0],
        [cx + rIn * c0, cy + rIn * s0, z1],
        [cx + rIn * c1, cy + rIn * s1, z1],
        [-c1, -s1, 0], [-c0, -s0, 0], [-c0, -s0, 0], [-c1, -s1, 0],
      );
      this.addQuad(
        [cx + rIn * c0, cy + rIn * s0, z1],
        [cx + rOut * c0, cy + rOut * s0, z1],
        [cx + rOut * c1, cy + rOut * s1, z1],
        [cx + rIn * c1, cy + rIn * s1, z1],
        [0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 0, 1],
      );
      this.addQuad(
        [cx + rOut * c0, cy + rOut * s0, z0],
        [cx + rIn * c0, cy + rIn * s0, z0],
        [cx + rIn * c1, cy + rIn * s1, z0],
        [cx + rOut * c1, cy + rOut * s1, z0],
        [0, 0, -1], [0, 0, -1], [0, 0, -1], [0, 0, -1],
      );
      if (i === 0) {
        const tn: Vec3 = [s0, -c0, 0];
        this.addQuad(
          [cx + rIn * c0, cy + rIn * s0, z0],
          [cx + rOut * c0, cy + rOut * s0, z0],
          [cx + rOut * c0, cy + rOut * s0, z1],
          [cx + rIn * c0, cy + rIn * s0, z1],
          tn, tn, tn, tn,
        );
      }
      if (i === segs - 1) {
        const tn: Vec3 = [-s1, c1, 0];
        this.addQuad(
          [cx + rOut * c1, cy + rOut * s1, z0],
          [cx + rIn * c1, cy + rIn * s1, z0],
          [cx + rIn * c1, cy + rIn * s1, z1],
          [cx + rOut * c1, cy + rOut * s1, z1],
          tn, tn, tn, tn,
        );
      }
    }
  }

  /** Cylinder along X-axis from x0 to x1 centered at (cy, cz). */
  addCylinderX(x0: number, x1: number, r: number, cy: number, cz: number, segs = 24, cap = true): void {
    for (let s = 0; s < segs; s++) {
      const a0 = (s / segs) * Math.PI * 2;
      const a1 = ((s + 1) / segs) * Math.PI * 2;
      const c0 = Math.cos(a0);
      const s0 = Math.sin(a0);
      const c1 = Math.cos(a1);
      const s1 = Math.sin(a1);
      this.addQuad(
        [x0, cy + r * c0, cz + r * s0],
        [x1, cy + r * c0, cz + r * s0],
        [x1, cy + r * c1, cz + r * s1],
        [x0, cy + r * c1, cz + r * s1],
        [0, c0, s0], [0, c0, s0], [0, c1, s1], [0, c1, s1],
      );
      if (cap) {
        this.addTri([x1, cy, cz], [x1, cy + r * c0, cz + r * s0], [x1, cy + r * c1, cz + r * s1], [1, 0, 0], [1, 0, 0], [1, 0, 0]);
        this.addTri([x0, cy, cz], [x0, cy + r * c1, cz + r * s1], [x0, cy + r * c0, cz + r * s0], [-1, 0, 0], [-1, 0, 0], [-1, 0, 0]);
      }
    }
  }

  /** Hollow tube along X-axis from x0 to x1 centered at (cy, cz). */
  addTubeX(x0: number, x1: number, rIn: number, rOut: number, cy: number, cz: number, segs = 24): void {
    for (let s = 0; s < segs; s++) {
      const a0 = (s / segs) * Math.PI * 2;
      const a1 = ((s + 1) / segs) * Math.PI * 2;
      const c0 = Math.cos(a0);
      const s0 = Math.sin(a0);
      const c1 = Math.cos(a1);
      const s1 = Math.sin(a1);
      this.addQuad(
        [x0, cy + rOut * c0, cz + rOut * s0],
        [x1, cy + rOut * c0, cz + rOut * s0],
        [x1, cy + rOut * c1, cz + rOut * s1],
        [x0, cy + rOut * c1, cz + rOut * s1],
        [0, c0, s0], [0, c0, s0], [0, c1, s1], [0, c1, s1],
      );
      this.addQuad(
        [x1, cy + rIn * c0, cz + rIn * s0],
        [x0, cy + rIn * c0, cz + rIn * s0],
        [x0, cy + rIn * c1, cz + rIn * s1],
        [x1, cy + rIn * c1, cz + rIn * s1],
        [0, -c0, -s0], [0, -c0, -s0], [0, -c1, -s1], [0, -c1, -s1],
      );
      this.addQuad(
        [x1, cy + rIn * c0, cz + rIn * s0],
        [x1, cy + rOut * c0, cz + rOut * s0],
        [x1, cy + rOut * c1, cz + rOut * s1],
        [x1, cy + rIn * c1, cz + rIn * s1],
        [1, 0, 0], [1, 0, 0], [1, 0, 0], [1, 0, 0],
      );
      this.addQuad(
        [x0, cy + rOut * c0, cz + rOut * s0],
        [x0, cy + rIn * c0, cz + rIn * s0],
        [x0, cy + rIn * c1, cz + rIn * s1],
        [x0, cy + rOut * c1, cz + rOut * s1],
        [-1, 0, 0], [-1, 0, 0], [-1, 0, 0], [-1, 0, 0],
      );
    }
  }

  /** Hollow box frame with front/back cutaway friendly walls for Steam Chest. */
  addHollowBoxZ(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, wall: number): void {
    // Left wall (with port backing to cylinder)
    this.addBox(x0, y0, z0, x0 + wall, y1, z1);
    // Right wall
    this.addBox(x1 - wall, y0, z0, x1, y1, z1);
    // Top wall
    this.addBox(x0 + wall, y1 - wall, z0, x1 - wall, y1, z1);
    // Bottom wall
    this.addBox(x0 + wall, y0, z0, x1 - wall, y0 + wall, z1);
    // Rear wall (-Z)
    this.addBox(x0 + wall, y0 + wall, z0, x1 - wall, y1 - wall, z0 + wall);
    // Front wall (+Z) — clipped automatically when cutaway is active!
    this.addBox(x0 + wall, y0 + wall, z1 - wall, x1 - wall, y1 - wall, z1);
  }
}

// ---------- GPU Draw Item ----------
type DrawGroup =
  | "bench"
  | "oak_stand"
  | "base"
  | "crankshaft"
  | "flywheel"
  | "conrod"
  | "crosshead"
  | "piston"
  | "cylinder"
  | "steam_chest"
  | "slide_valve"
  | "ecc_fwd_strap"
  | "ecc_rev_strap"
  | "ecc_rod_fwd"
  | "ecc_rod_rev"
  | "stephenson_link"
  | "link_block"
  | "reverse_lever"
  | "drag_link"
  | "bolts";

interface DrawItem {
  vao: WebGLVertexArrayObject;
  vbo: WebGLBuffer;
  ebo: WebGLBuffer;
  count: number;
  mat: MatDef;
  group: DrawGroup;
  cuttable?: boolean;
  isEnv?: boolean;
  emissive?: boolean;
}

function uploadMesh(
  g: WebGL2RenderingContext,
  mb: MeshBuilder,
  mat: MatDef,
  group: DrawGroup,
  opts?: { cuttable?: boolean; isEnv?: boolean; emissive?: boolean },
): DrawItem {
  const vao = g.createVertexArray();
  const vbo = g.createBuffer();
  const ebo = g.createBuffer();
  if (!vao || !vbo || !ebo) throw new Error("Failed to allocate WebGL2 buffers");

  g.bindVertexArray(vao);
  g.bindBuffer(g.ARRAY_BUFFER, vbo);
  g.bufferData(g.ARRAY_BUFFER, new Float32Array(mb.verts), g.STATIC_DRAW);
  g.enableVertexAttribArray(0);
  g.vertexAttribPointer(0, 3, g.FLOAT, false, 24, 0);
  g.enableVertexAttribArray(1);
  g.vertexAttribPointer(1, 3, g.FLOAT, false, 24, 12);

  g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, ebo);
  g.bufferData(g.ELEMENT_ARRAY_BUFFER, new Uint32Array(mb.idx), g.STATIC_DRAW);
  g.bindVertexArray(null);

  return {
    vao,
    vbo,
    ebo,
    count: mb.idx.length,
    mat,
    group,
    cuttable: opts?.cuttable,
    isEnv: opts?.isEnv,
    emissive: opts?.emissive,
  };
}

function mapWorkshopPattern(p: number): number {
  // workshop-env: 0 smooth, 1 sand-cast/concrete, 2 lathe, 4 brushed/T-slot steel, 5 wood
  // FS_MAIN:      0 smooth, 1 sand-cast/concrete, 2 lathe, 3 brushed metal,        4 wood
  if (p === 4) return 3;
  if (p === 5) return 4;
  return p;
}

function appendWorkshopItem(mb: MeshBuilder, item: WorkshopMeshItem): void {
  const p = item.p;
  if (item.kind === "box") {
    mb.addBox(p[0]!, p[1]!, p[2]!, p[3]!, p[4]!, p[5]!);
  } else if (item.kind === "cylX") {
    const [x0, x1, rOut, rIn, cy, cz, segs] = [p[0]!, p[1]!, p[2]!, p[3]!, p[4]!, p[5]!, Math.max(8, Math.round(p[6] ?? 24))];
    if (rIn > 0) mb.addTubeX(x0, x1, rIn, rOut, cy, cz, segs);
    else mb.addCylinderX(x0, x1, rOut, cy, cz, segs, true);
  } else if (item.kind === "cylY") {
    const [y0, y1, rOut, rIn, cx, cz, segs] = [p[0]!, p[1]!, p[2]!, p[3]!, p[4]!, p[5]!, Math.max(8, Math.round(p[6] ?? 24))];
    if (rIn > 0) mb.addTubeY(y0, y1, rIn, rOut, cx, cz, segs);
    else mb.addCylinderY(y0, y1, rOut, rOut, cx, cz, segs, true);
  } else if (item.kind === "cylZ") {
    const [z0, z1, rOut, rIn, cx, cy, segs] = [p[0]!, p[1]!, p[2]!, p[3]!, p[4]!, p[5]!, Math.max(8, Math.round(p[6] ?? 24))];
    if (rIn > 0) mb.addRingZ(z0, z1, rIn, rOut, cx, cy, segs);
    else mb.addCylinderZ(z0, z1, rOut, cx, cy, segs, true);
  }
}

// ---------- Build Exact P0003 Steam Engine Geometry ----------
function buildSteamScene(g: WebGL2RenderingContext): DrawItem[] {
  const items: DrawItem[] = [];

  // 0) Real 3D Industrial Machine-Shop Workshop & Heavy-Duty T-Slot Steel Bench
  // benchTopY = STAND_BOT_Y (-18 mm) touches the exact bottom of Oak Stand (000.041)!
  {
    const wsParts = buildWorkshopParts({
      benchTopY: STAND_BOT_Y,
      benchWidthX: 520,
      benchDepthZ: 340,
      benchCenterX: 0,
      benchFrontZ: 170,
      floorY: FLOOR_Y_MM,
      includeVise: false,
      includeTools: false,
    });
    const buckets = new Map<string, { mb: MeshBuilder; mat: MatDef; emissive: boolean }>();
    for (const part of wsParts) {
      const m = part.mat;
      const mappedPat = mapWorkshopPattern(m.pattern);
      const em = Boolean(part.emissive);
      const key = `${m.col[0].toFixed(3)},${m.col[1].toFixed(3)},${m.col[2].toFixed(3)}|${m.metal.toFixed(2)}|${m.rough.toFixed(2)}|${mappedPat}|${em ? 1 : 0}`;
      let b = buckets.get(key);
      if (!b) {
        b = {
          mb: new MeshBuilder(),
          mat: {
            col: m.col,
            metal: m.metal,
            rough: m.rough,
            pattern: mappedPat,
            cutTint: m.col,
          },
          emissive: em,
        };
        buckets.set(key, b);
      }
      appendWorkshopItem(b.mb, part);
    }
    for (const b of buckets.values()) {
      if (b.mb.idx.length === 0) continue;
      items.push(uploadMesh(g, b.mb, b.mat, "bench", { isEnv: true, emissive: b.emissive }));
    }
  }

  // 1) Oak Stand (000.041, 220×180×18 mm) & Copper Base Plaque (000.042)
  {
    const oak = new MeshBuilder();
    const copper = new MeshBuilder();
    const brass = new MeshBuilder();
    const screws = new MeshBuilder();

    // Chamfered-style stepped oak stand
    oak.addBox(-110, STAND_BOT_Y, -90, 110, STAND_TOP_Y - 2.5, 90);
    oak.addBox(-107.5, STAND_TOP_Y - 2.5, -87.5, 107.5, STAND_TOP_Y, 87.5);

    // Copper Base Plaque (000.042, 110×14 mm) inset on TOP FRONT surface of oak stand
    // Clear of reverse lever stand (x=64..88, z=34..68) and corner hold-downs (x=±94, z=±74)
    copper.addBox(-55, STAND_TOP_Y - 0.5, 66, 55, STAND_TOP_Y + 1.2, 80);
    // 2 tiny brass rivets at plaque ends
    for (const rx of [-51, 51] as const) {
      brass.addCylinderY(STAND_TOP_Y + 1.1, STAND_TOP_Y + 1.9, 1.4, 1.4, rx, 73, 12, true);
    }

    // 4 steel wood-lag hold-down pads at stand corners
    for (const [bx, bz] of [
      [-94, -74],
      [94, -74],
      [-94, 74],
      [94, 74],
    ] as const) {
      screws.addCylinderY(STAND_TOP_Y, STAND_TOP_Y + 2.2, 4.2, 4.2, bx, bz, 12, true);
    }

    items.push(uploadMesh(g, oak, MAT.oakStand, "oak_stand", { isEnv: true }));
    items.push(uploadMesh(g, copper, MAT.copper, "oak_stand", { isEnv: true }));
    items.push(uploadMesh(g, brass, MAT.brass, "oak_stand", { isEnv: true }));
    items.push(uploadMesh(g, screws, MAT.darkFastener, "oak_stand", { isEnv: true }));
  }

  // 2) Cast-Iron Base (000.001, tapered A-frame), Column (000.004) & Brass Bearing Holders (000.002/003)
  {
    const cast = new MeshBuilder();
    const brass = new MeshBuilder();
    const mach = new MeshBuilder();
    const bolts = new MeshBuilder();

    // Base cast flanged foot resting cleanly on Oak Stand y=0
    cast.addBox(-58, 0, -40, 58, 9, 40);
    // Machined top flange rim of base foot
    mach.addBox(-56, 9, -38, 56, 11, 38);

    // Tapered A-frame cast iron twin pillars straddling crank cavity & clearing Slide Valve Rod at x=34.0
    const aFrameSide: [number, number][] = [
      [-36, 11],
      [-25, 11],
      [-19, 112],
      [-27, 112],
    ];
    const aFrameRight: [number, number][] = [
      [25, 11],
      [36, 11],
      [27, 112],
      [19, 112],
    ];
    cast.addExtrudeZ(aFrameSide, -32, 32);
    cast.addExtrudeZ(aFrameRight, -32, 32);

    // Front & rear main bearing bridge webs (leaves open center window for crankshaft throw!)
    cast.addBox(-34, 11, -36, 34, 48, -22);
    cast.addBox(-34, 11, 22, 34, 48, 36);

    // Cylindrical bearing saddles at crankshaft centerline y=47.5
    cast.addCylinderZ(-38, -21, 14.5, 0, CRANK_Y, 28, true);
    cast.addCylinderZ(21, 38, 14.5, 0, CRANK_Y, 28, true);

    // Upper A-frame Column crosshead deck supporting cylinder at y = 112..124 (clears Slide Valve Rod at x=34±2.2)
    cast.addBox(-29.5, 112, -26, 29.5, 120, 26);
    mach.addBox(-30.5, 120, -28, 30.5, 124, 28); // Machined mating flange face!

    // Twin vertical guide column bars (000.004) for Brass Crosshead (x = ±13.5..19.5, full stroke 72.5..110.5)
    cast.addBox(-19.5, 69, -8.5, -13.5, 112, 8.5);
    cast.addBox(13.5, 69, -8.5, 19.5, 112, 8.5);
    mach.addBox(-13.8, 70, -6.0, -12.6, 111.5, 6.0); // Machined slideway face L
    mach.addBox(12.6, 70, -6.0, 13.8, 111.5, 6.0); // Machined slideway face R

    // Brass Lower/Upper Base Bearing Holders (000.002/003)
    brass.addRingZ(-39, -20, 7.6, 12.2, 0, CRANK_Y, 28);
    brass.addRingZ(20, 39, 7.6, 12.2, 0, CRANK_Y, 28);
    // Authentic stepped rectangular brass bearing caps (000.003) per Upper Base Bearing Holder.pdf:
    // Lower flange 32×16 mm, stepped top 18×16 mm, 4 dark recessed screw heads & center countersunk Ø5->Ø3 oil-drip hole
    for (const bz of [-29.5, 29.5] as const) {
      brass.addBox(-16, CRANK_Y + 11.8, bz - 8.0, 16, CRANK_Y + 15.8, bz + 8.0);
      brass.addBox(-9, CRANK_Y + 15.8, bz - 8.0, 9, CRANK_Y + 19.2, bz + 8.0);
      // Countersunk Ø5->Ø3 dark oil-drip hole in center top of bearing cap
      bolts.addCylinderY(CRANK_Y + 18.6, CRANK_Y + 19.26, 1.5, 2.5, 0, bz, 16, true);
      // 4 dark recessed cap screw heads on flange shoulders
      for (const sx of [-12.5, 12.5] as const) {
        for (const sz of [-4.8, 4.8] as const) {
          bolts.addCylinderY(CRANK_Y + 15.8, CRANK_Y + 17.6, 1.65, 1.65, sx, bz + sz, 6, true);
        }
      }
    }

    // Copper Reverse Lever Ring (000.026) mounted cleanly to the A-frame Base Cast front/side via steel studs (000.025)
    // NO right oak stand pedestal! Bracket stays at z=25..35 behind all moving eccentrics/rods (ECC_Z_FWD=42.8±2.4).
    const copper = new MeshBuilder();
    // Side-mounted cast-iron cantilevered bracket bolted to right A-frame pillar (x=30..81, y=33..43, z=25..35)
    cast.addBox(30, 33, 25, 81.5, 43, 35);
    // Gusset web down to right corner of cast-iron flanged base foot (x=36..58, y=9..33, z=25..35)
    cast.addBox(36, 9, 25, 58, 33, 35);
    // Fulcrum bearing boss extending forward toward bellcrank plane (1.2 mm clear of DRAG_Z - 1.2 = 58.2)
    cast.addCylinderZ(25, 57.0, 6.2, LEVER_PIVOT_X, LEVER_PIVOT_Y, 18, true);
    // Rear cast-iron mounting web spanning behind moving rods to support the two ring stud bosses (56.9, 57.1) & (95.1, 57.1)
    cast.addExtrudeZ(
      [
        [LEVER_PIVOT_X - 4.0, LEVER_PIVOT_Y + 2.0],
        [LEVER_PIVOT_X + 4.0, LEVER_PIVOT_Y + 2.0],
        [95.1 + 3.2, 57.1],
        [95.1 - 3.2, 57.1],
      ],
      28,
      34,
    );
    cast.addExtrudeZ(
      [
        [LEVER_PIVOT_X - 4.0, LEVER_PIVOT_Y + 2.0],
        [LEVER_PIVOT_X + 4.0, LEVER_PIVOT_Y + 2.0],
        [56.9 + 3.2, 57.1],
        [56.9 - 3.2, 57.1],
      ],
      28,
      34,
    );
    // Steel studs (000.025) & hex nuts mounting Copper Reverse Lever Ring (000.026) cleanly on QUAD_Z (clear of all moving rods!)
    for (const [sx, sy] of [
      [56.9, 57.1],
      [95.1, 57.1],
    ] as const) {
      mach.addCylinderZ(27.0, QUAD_Z + 2.8, 2.2, sx, sy, 14, true);
      bolts.addCylinderZ(QUAD_Z + 1.25, QUAD_Z + 3.4, 3.6, sx, sy, 6, true);
      bolts.addCylinderZ(QUAD_Z - 3.2, QUAD_Z - 1.25, 3.4, sx, sy, 6, true);
    }
    // Slotted Copper Reverse Lever Ring (000.026) sitting cleanly at QUAD_Z ± 1.25 (never hit by outer lever!)
    copper.addArcBarZ(LEVER_PIVOT_X, LEVER_PIVOT_Y, 24, 30, Math.PI * 0.25, Math.PI * 0.75, QUAD_Z - 1.25, QUAD_Z + 1.25, 24);
    // Subtle notch teeth along quadrant outer rim
    for (let k = -2; k <= 2; k++) {
      const a = Math.PI * 0.5 + k * 0.20;
      const nx = LEVER_PIVOT_X + Math.cos(a) * 30.8;
      const ny = LEVER_PIVOT_Y + Math.sin(a) * 30.8;
      copper.addCylinderZ(QUAD_Z - 1.25, QUAD_Z + 1.25, 1.35, nx, ny, 8, true);
    }

    // 4× Base cast hold-down hex bolts
    for (const [bx, bz] of [
      [-49, -31],
      [49, -31],
      [-49, 31],
      [49, 31],
    ] as const) {
      bolts.addCylinderY(11, 16.5, 4.0, 4.0, bx, bz, 6, true);
    }

    items.push(uploadMesh(g, cast, MAT.castIron, "base"));
    items.push(uploadMesh(g, brass, MAT.brass, "base"));
    items.push(uploadMesh(g, copper, MAT.copper, "base"));
    items.push(uploadMesh(g, mach, MAT.machinedSteel, "base"));
    items.push(uploadMesh(g, bolts, MAT.darkFastener, "base"));
  }

  // 3) Crankshaft (001.000) + Dual Aluminum Eccentrics (000.037) — local origin at crankshaft axis (0, CRANK_Y, 0)
  {
    const steel = new MeshBuilder(true);
    const alu = new MeshBuilder(true);

    // Main crankshaft journal spanning from flywheel hub (z=-60) through bearings to front eccentric nose (z=+58)
    steel.addCylinderZ(-60, -10, 7.2, 0, 0, 28, true);
    steel.addCylinderZ(10, 58.0, 7.2, 0, 0, 28, true);

    // Forged crank webs & counterweights (offset toward -Y opposite crank pin at +Y!)
    const webPoly: [number, number][] = [
      [-11, -14],
      [11, -14],
      [8.5, CRANK_R + 5.5],
      [-8.5, CRANK_R + 5.5],
    ];
    steel.addExtrudeZ(webPoly, -13, -7);
    steel.addExtrudeZ(webPoly, 7, 13);

    // Crank pin at (0, +CRANK_R, z=-10..+10) — at theta=0, pin is at TDC (0, CRANK_Y + 12.5)!
    steel.addCylinderZ(-11, 11, 5.2, 0, CRANK_R, 24, true);

    // Two Aluminum-6061 Eccentric Sheaves (000.037) mounted at +90° (FWD: x=+ECC_R) and -90° (REV: x=-ECC_R)
    // Placed on clean non-overlapping planes outside the front brass bearing holder (+20..+39)
    alu.addCylinderZ(ECC_Z_FWD - 2.4, ECC_Z_FWD + 2.4, 11.2, ECC_R, 0, 28, true);
    alu.addCylinderZ(ECC_Z_REV - 2.4, ECC_Z_REV + 2.4, 11.2, -ECC_R, 0, 28, true);

    items.push(uploadMesh(g, steel, MAT.chromeSteel, "crankshaft"));
    items.push(uploadMesh(g, alu, MAT.aluminum, "crankshaft"));
  }

  // 4) Authentic 6-Hole Perforated Solid-Web Ø82 mm Flywheel (000.016, Flywheel.pdf exact spec)
  {
    const redWeb = new MeshBuilder(true);
    const mach = new MeshBuilder(true);

    const zWeb0 = FLYWHEEL_Z - 5.5;
    const zWeb1 = FLYWHEEL_Z + 5.5;
    const rHubOut = 11.0;
    const rRimIn = 32.0;
    const rSteelIn = 36.2;
    const pcdR = 21.0;
    const holeR = 7.0;

    // Crimson red hub (proud of web, 21 mm total width)
    redWeb.addRingZ(FLYWHEEL_Z - 10.5, FLYWHEEL_Z + 10.5, 7.2, rHubOut, 0, 0, 32);
    // Crimson red outer inner-rim ring
    redWeb.addRingZ(FLYWHEEL_Z - 9.5, FLYWHEEL_Z + 9.5, rRimIn, rSteelIn, 0, 0, 64);
    // Bright machined steel outer rim band (width 21 mm)
    mach.addRingZ(FLYWHEEL_Z - 10.5, FLYWHEEL_Z + 10.5, rSteelIn, FLYWHEEL_R, 0, 0, 64);

    // Ray-cast from local hole center (pcdR, 0) to convex 60° sector boundary
    // Bounded by r = rHubOut, r = rRimIn, and rays at ±π/6 from origin
    const rayToSectorBoundary = (dx: number, dy: number): [number, number] => {
      let bestT = Infinity;
      const tan30 = Math.tan(Math.PI / 6);

      // Side line y = +x * tan30 (for x >= 0)
      const denomTop = dy - dx * tan30;
      if (Math.abs(denomTop) > 1e-7) {
        const t = (pcdR * tan30) / denomTop;
        if (t > 0 && t < bestT) {
          const ix = pcdR + t * dx;
          const iy = t * dy;
          const ir = Math.hypot(ix, iy);
          if (ix >= 0 && ir >= rHubOut - 1e-4 && ir <= rRimIn + 1e-4) bestT = t;
        }
      }
      // Side line y = -x * tan30 (for x >= 0)
      const denomBot = dy + dx * tan30;
      if (Math.abs(denomBot) > 1e-7) {
        const t = (-pcdR * tan30) / denomBot;
        if (t > 0 && t < bestT) {
          const ix = pcdR + t * dx;
          const iy = t * dy;
          const ir = Math.hypot(ix, iy);
          if (ix >= 0 && ir >= rHubOut - 1e-4 && ir <= rRimIn + 1e-4) bestT = t;
        }
      }
      // Circle intersections: (pcdR + t*dx)^2 + (t*dy)^2 = R^2
      const b = 2 * pcdR * dx;
      for (const R of [rHubOut, rRimIn] as const) {
        const c = pcdR * pcdR - R * R;
        const disc = b * b - 4 * c;
        if (disc >= 0) {
          const sq = Math.sqrt(disc);
          for (const t of [(-b - sq) / 2, (-b + sq) / 2] as const) {
            if (t > 0 && t < bestT) {
              const ix = pcdR + t * dx;
              const iy = t * dy;
              if (ix >= 0 && Math.abs(iy) <= ix * tan30 + 1e-4) bestT = t;
            }
          }
        }
      }
      return [pcdR + bestT * dx, bestT * dy];
    };

    // Build sorted angle list including exact 4 sector corner angles for crisp manifold edges
    const baseAngles: number[] = [];
    const M = 28;
    for (let j = 0; j < M; j++) {
      baseAngles.push((j / M) * Math.PI * 2);
    }
    const cos30 = Math.cos(Math.PI / 6);
    const sin30 = Math.sin(Math.PI / 6);
    for (const R of [rHubOut, rRimIn] as const) {
      for (const sgn of [-1, 1] as const) {
        const a = Math.atan2(sgn * R * sin30, R * cos30 - pcdR);
        baseAngles.push(a < 0 ? a + Math.PI * 2 : a);
      }
    }
    baseAngles.sort((a, b) => a - b);
    const phis: number[] = [];
    for (const a of baseAngles) {
      if (phis.length === 0 || a - phis[phis.length - 1]! > 1e-4) phis.push(a);
    }
    if (phis.length > 1 && Math.PI * 2 - phis[phis.length - 1]! + phis[0]! < 1e-4) phis.pop();

    // Precompute local sector points
    const localH: [number, number][] = [];
    const localB: [number, number][] = [];
    const localHN: [number, number][] = [];
    for (const phi of phis) {
      const dx = Math.cos(phi);
      const dy = Math.sin(phi);
      localH.push([pcdR + holeR * dx, holeR * dy]);
      localB.push(rayToSectorBoundary(dx, dy));
      localHN.push([-dx, -dy]);
    }

    // Replicate 6 exact sectors rotated by 60° around Z (outward CCW normals, zero z-fighting!)
    const segCount = phis.length;
    for (let k = 0; k < 6; k++) {
      const ang = (k / 6) * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const rot = (x: number, y: number): [number, number] => [x * ca - y * sa, x * sa + y * ca];

      for (let j = 0; j < segCount; j++) {
        const jNext = (j + 1) % segCount;
        const h0 = rot(localH[j]![0], localH[j]![1]);
        const h1 = rot(localH[jNext]![0], localH[jNext]![1]);
        const b0 = rot(localB[j]![0], localB[j]![1]);
        const b1 = rot(localB[jNext]![0], localB[jNext]![1]);
        const n0 = rot(localHN[j]![0], localHN[j]![1]);
        const n1 = rot(localHN[jNext]![0], localHN[jNext]![1]);

        // Front web face (+Z)
        redWeb.addQuad(
          [h0[0], h0[1], zWeb1],
          [b0[0], b0[1], zWeb1],
          [b1[0], b1[1], zWeb1],
          [h1[0], h1[1], zWeb1],
          [0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 0, 1],
        );
        // Back web face (-Z)
        redWeb.addQuad(
          [h0[0], h0[1], zWeb0],
          [h1[0], h1[1], zWeb0],
          [b1[0], b1[1], zWeb0],
          [b0[0], b0[1], zWeb0],
          [0, 0, -1], [0, 0, -1], [0, 0, -1], [0, 0, -1],
        );
        // Inner circular hole wall (normal toward hole center)
        redWeb.addQuad(
          [h1[0], h1[1], zWeb0],
          [h0[0], h0[1], zWeb0],
          [h0[0], h0[1], zWeb1],
          [h1[0], h1[1], zWeb1],
          [n1[0], n1[1], 0], [n0[0], n0[1], 0], [n0[0], n0[1], 0], [n1[0], n1[1], 0],
        );
      }
    }

    items.push(uploadMesh(g, redWeb, MAT.flywheelRed, "flywheel"));
    items.push(uploadMesh(g, mach, MAT.machinedSteel, "flywheel"));
  }

  // 5) Bronze Connecting Rod (000.023, L = 56 mm, local origin at crank pin -> +Y = 1.0 unit!)
  {
    const brass = new MeshBuilder(true);
    // Shank tapers from bottom big-end (y=0) to top small-end (y=1.0). Scaled by CONROD_L in Y!
    // Build in normalized unit Y? Better: build exact mm height=CONROD_L so width stays constant mm!
    const rod = new MeshBuilder(true);
    const poly: [number, number][] = [
      [-5.2, 0],
      [5.2, 0],
      [3.2, CONROD_L],
      [-3.2, CONROD_L],
    ];
    rod.addExtrudeZ(poly, -3.5, 3.5);
    // Big-end bronze split bearing block
    rod.addRingZ(-5.8, 5.8, 5.2, 9.2, 0, 0, 24);
    // Small-end bronze wrist eye
    rod.addRingZ(-4.8, 4.8, 3.4, 6.4, 0, CONROD_L, 20);
    // Brass big-end cap bolts
    brass.addCylinderY(-11.5, 11.5, 1.8, 1.8, -7.8, 0, 10, true);
    brass.addCylinderY(-11.5, 11.5, 1.8, 1.8, 7.8, 0, 10, true);

    items.push(uploadMesh(g, rod, MAT.bronze, "conrod"));
    items.push(uploadMesh(g, brass, MAT.brass, "conrod"));
  }

  // 6) Brass Crosshead (000.020) — local origin at wrist pin (0, 0, 0)
  {
    const brass = new MeshBuilder(true);
    const steel = new MeshBuilder(true);
    brass.addBox(-12.5, -5.0, -6.5, 12.5, 5.0, 6.5);
    // Wrist pin
    steel.addCylinderZ(-8.2, 8.2, 3.3, 0, 0, 18, true);
    // Guide shoe flanges engaging column slideways (clears upper A-frame deck at TDC)
    brass.addBox(-13.0, -6.5, -5.0, -9.5, 6.5, 5.0);
    brass.addBox(9.5, -6.5, -5.0, 13.0, 6.5, 5.0);
    items.push(uploadMesh(g, brass, MAT.brass, "crosshead"));
    items.push(uploadMesh(g, steel, MAT.chromeSteel, "crosshead"));
  }

  // 7) Aluminum-6061 Piston (000.017) + Stainless Piston Rings (000.018) + Chrome Piston Rod (local origin at piston center!)
  {
    const pistonAlu = new MeshBuilder(true);
    const ring = new MeshBuilder(true);
    const rod = new MeshBuilder(true);

    // Piston crown (Ø31.4 mm in Ø32 H7 bore, height 9.8 mm: y = -5.0..+4.8 so top nut clears CYL_Y1=166.5 by 1.3 mm at TDC!)
    pistonAlu.addCylinderY(-5.0, 4.8, 15.7, 15.7, 0, 0, 36, true);
    // Two stainless-steel compression piston rings
    ring.addCylinderY(1.2, 2.6, 16.05, 16.05, 0, 0, 36, true);
    ring.addCylinderY(-2.6, -1.2, 16.05, 16.05, 0, 0, 36, true);
    // Mirror-ground Chrome Piston Rod reaching EXACTLY down to Crosshead wrist pin (y = -PISTON_OFFSET)
    rod.addCylinderY(-PISTON_OFFSET, -4.8, 3.6, 3.6, 0, 0, 20, true);
    // Top hex piston nut (top = 159.0 + 6.2 = 165.2 mm -> clears upper cylinder head CYL_Y1=166.5 by 1.3 mm at TDC!)
    rod.addCylinderY(4.8, 6.2, 5.0, 5.0, 0, 0, 6, true);

    items.push(uploadMesh(g, pistonAlu, MAT.aluminum, "piston"));
    items.push(uploadMesh(g, ring, MAT.chromeSteel, "piston"));
    items.push(uploadMesh(g, rod, MAT.chromeSteel, "piston"));
  }

  // 8) Machinery-Green Cylinder (000.007, cutaway-ready!) + Upper Cover (000.015) + Brass Lower Cover (000.005) + Bronze Ream (000.006) + Piping Connector (000.008)
  {
    const green = new MeshBuilder();
    const mach = new MeshBuilder();
    const brass = new MeshBuilder();
    const bronze = new MeshBuilder();
    const darkBore = new MeshBuilder();

    // Outer machinery-green cylinder jacket (cuttable!)
    green.addTubeY(CYL_Y0 + 3, CYL_Y1 - 3, CYL_BORE_R + 1.4, CYL_OUTER_R, 0, 0, 48);
    // Top & bottom cast flanges
    green.addTubeY(CYL_Y0, CYL_Y0 + 5, CYL_BORE_R, CYL_OUTER_R + 4.5, 0, 0, 48);
    green.addTubeY(CYL_Y1 - 5, CYL_Y1, CYL_BORE_R, CYL_OUTER_R + 4.5, 0, 0, 48);

    // Bright machined steel Cylinder bore liner interior (cuttable!)
    mach.addTubeY(CYL_Y0, CYL_Y1, CYL_BORE_R, CYL_BORE_R + 1.4, 0, 0, 48);

    // Authentic Upper Cylinder Cover (000.015, Machinery Green, Upper Cylinder Cover.pdf):
    // Ø52 flange (height 4.0 mm) + stepped concentric collar (r=16.5->14.5) + smooth spherical R15 dome cap (NO oil cup!)
    green.addCylinderY(CYL_Y1, CYL_Y1 + 4.0, CYL_OUTER_R + 4.5, CYL_OUTER_R + 4.5, 0, 0, 48, true);
    green.addCylinderY(CYL_Y1 + 4.0, CYL_Y1 + 6.8, 16.5, 14.5, 0, 0, 48, true);
    const domeRings = 6;
    const domeY0 = CYL_Y1 + 6.8;
    const domeH = 5.0; // curves smoothly up to CYL_Y1 + 11.8 mm
    const domeR = 14.5;
    for (let i = 0; i < domeRings; i++) {
      const a0 = (i / domeRings) * (Math.PI / 2);
      const a1 = ((i + 1) / domeRings) * (Math.PI / 2);
      const r0 = domeR * Math.cos(a0);
      const r1 = domeR * Math.cos(a1);
      const y0 = domeY0 + domeH * Math.sin(a0);
      const y1 = domeY0 + domeH * Math.sin(a1);
      green.addCylinderY(y0, y1, r0, r1, 0, 0, 48, i === domeRings - 1);
    }

    // Brass Lower Cylinder Cover & stuffing box gland (000.005)
    brass.addTubeY(CYL_Y0 - 4.0, CYL_Y0, 3.8, CYL_OUTER_R + 1.5, 0, 0, 40);
    brass.addTubeY(CYL_Y0 - 11.0, CYL_Y0 - 4.0, 3.8, 8.2, 0, 0, 24);
    // Bronze Lower Cylinder Ream (000.006)
    bronze.addTubeY(CYL_Y0 - 4.0, CYL_Y0 + 1.5, 3.7, 7.6, 0, 0, 24);

    // Horizontal port passage block connecting Cylinder to side Steam Chest (x = +18..+27)
    green.addBox(18.0, CYL_CENTER_Y - 17, -11.5, 27.0, CYL_CENTER_Y + 17, 11.5);

    // Brass Cylinder Piping Connector #1 (000.008, Exhaust Outlet on -X cylinder side):
    // Stepped M5 threaded ends + knurled/ribbed Ø8 collar + dark Ø3.5 hollow bore
    brass.addTubeX(-24.0, -21.0, 1.75, 2.5, CYL_CENTER_Y, 0, 20);
    for (let k = 0; k < 7; k++) {
      const rx0 = -24.0 - k * 1.0;
      const rx1 = rx0 - 1.0;
      const rr = k % 2 === 1 ? 4.35 : 3.9;
      brass.addTubeX(rx1, rx0, 1.75, rr, CYL_CENTER_Y, 0, 22);
    }
    brass.addTubeX(-34.0, -31.0, 1.75, 2.5, CYL_CENTER_Y, 0, 20);
    darkBore.addCylinderX(-21.8, -21.0, 1.74, CYL_CENTER_Y, 0, 16, true);

    items.push(uploadMesh(g, green, MAT.machineryGreen, "cylinder", { cuttable: true }));
    items.push(uploadMesh(g, mach, MAT.machinedSteel, "cylinder", { cuttable: true }));
    items.push(uploadMesh(g, brass, MAT.brass, "cylinder", { cuttable: true }));
    items.push(uploadMesh(g, bronze, MAT.bronze, "cylinder", { cuttable: true }));
    items.push(uploadMesh(g, darkBore, MAT.darkFastener, "cylinder", { cuttable: true }));
  }

  // 9) Machinery-Green Steam Chest (000.010, cutaway-ready!) & Cover (000.011) + Brass Gland (000.012) + Inlet Connector (000.008)
  {
    const green = new MeshBuilder();
    const mach = new MeshBuilder();
    const brass = new MeshBuilder();
    const dark = new MeshBuilder();

    // Hollow machinery-green steam chest body at x = +26..+43, y = 127..166, z = -15..+15
    green.addHollowBoxZ(26, 127, -15, 43, 166, 15, 3.0);
    // Machinery-green bolted outer cover plate (000.011) at x = +43..+47
    green.addBox(43, 125.5, -16.5, 47.2, 167.5, 16.5);
    // Bright machined flange seam face on steam chest
    mach.addBox(42.2, 126.2, -15.8, 43.2, 166.8, 15.8);

    // Authentic integral machinery-green blind domed upper valve-rod guide boss (Ø8×10 mm, NO brass top oil cup!)
    green.addCylinderY(166.0, 174.5, 4.0, 4.0, STEAM_CHEST_X, 0, 20, false);
    const bossRings = 4;
    for (let i = 0; i < bossRings; i++) {
      const a0 = (i / bossRings) * (Math.PI / 2);
      const a1 = ((i + 1) / bossRings) * (Math.PI / 2);
      const r0 = 4.0 * Math.cos(a0);
      const r1 = 4.0 * Math.cos(a1);
      const y0 = 174.5 + 2.0 * Math.sin(a0);
      const y1 = 174.5 + 2.0 * Math.sin(a1);
      green.addCylinderY(y0, y1, r0, r1, STEAM_CHEST_X, 0, 20, i === bossRings - 1);
    }

    // Authentic Brass Glands (000.012) at bottom of Steam Chest:
    // Oval flange (14×6×2 along Z, clean single convex polygon with zero z-fighting) + Ø8 hollow stuffing gland + 2 M2.5 screws
    brass.addTubeY(120.0, 125.0, 2.3, 4.0, STEAM_CHEST_X, 0, 18);
    {
      const oy0 = 125.0;
      const oy1 = 127.0;
      const halfZ = 4.0; // total length along Z = 4*2 + 3*2 = 14 mm
      const endR = 3.0; // width along X = 6 mm
      const ovalSegs = 20;
      const ovalPts: [number, number][] = [];
      for (let i = 0; i <= ovalSegs / 2; i++) {
        const a = (i / (ovalSegs / 2)) * Math.PI; // 0..π (+X to -X around +Z end)
        ovalPts.push([STEAM_CHEST_X + endR * Math.cos(a), halfZ + endR * Math.sin(a)]);
      }
      for (let i = 0; i <= ovalSegs / 2; i++) {
        const a = Math.PI + (i / (ovalSegs / 2)) * Math.PI; // π..2π (-X to +X around -Z end)
        ovalPts.push([STEAM_CHEST_X + endR * Math.cos(a), -halfZ + endR * Math.sin(a)]);
      }
      const nO = ovalPts.length;
      for (let i = 0; i < nO; i++) {
        const p0 = ovalPts[i]!;
        const p1 = ovalPts[(i + 1) % nO]!;
        const dx = p1[0] - p0[0];
        const dz = p1[1] - p0[1];
        const len = Math.hypot(dx, dz) || 1;
        const sn: Vec3 = [dz / len, 0, -dx / len];
        brass.addTri([STEAM_CHEST_X, oy1, 0], [p1[0], oy1, p1[1]], [p0[0], oy1, p0[1]], [0, 1, 0], [0, 1, 0], [0, 1, 0]);
        brass.addTri([STEAM_CHEST_X, oy0, 0], [p0[0], oy0, p0[1]], [p1[0], oy0, p1[1]], [0, -1, 0], [0, -1, 0], [0, -1, 0]);
        brass.addQuad([p1[0], oy0, p1[1]], [p0[0], oy0, p0[1]], [p0[0], oy1, p0[1]], [p1[0], oy1, p1[1]], sn, sn, sn, sn);
      }
    }
    // 2 small M2.5 screws securing the oval gland flange
    dark.addCylinderY(123.6, 125.0, 1.25, 1.25, STEAM_CHEST_X, -4.8, 6, true);
    dark.addCylinderY(123.6, 125.0, 1.25, 1.25, STEAM_CHEST_X, 4.8, 6, true);

    // Brass Cylinder Piping Connector #2 (000.008, Live Steam Inlet on -Z rear wall of Steam Chest):
    // Clear of cover bolts (+X) and cutaway plane (z > 0); knurled Ø8 collar + stepped M5 ends + dark Ø3.5 bore
    brass.addRingZ(-18.0, -15.0, 1.75, 2.5, STEAM_CHEST_X, CYL_CENTER_Y, 20);
    for (let k = 0; k < 7; k++) {
      const rz1 = -18.0 - k * 1.0;
      const rz0 = rz1 - 1.0;
      const rr = k % 2 === 1 ? 4.35 : 3.9;
      brass.addRingZ(rz0, rz1, 1.75, rr, STEAM_CHEST_X, CYL_CENTER_Y, 22);
    }
    brass.addRingZ(-28.0, -25.0, 1.75, 2.5, STEAM_CHEST_X, CYL_CENTER_Y, 20);
    dark.addCylinderZ(-15.8, -15.0, 1.74, STEAM_CHEST_X, CYL_CENTER_Y, 16, true);

    items.push(uploadMesh(g, green, MAT.machineryGreen, "steam_chest", { cuttable: true }));
    items.push(uploadMesh(g, mach, MAT.machinedSteel, "steam_chest", { cuttable: true }));
    items.push(uploadMesh(g, brass, MAT.brass, "steam_chest", { cuttable: true }));
    items.push(uploadMesh(g, dark, MAT.darkFastener, "steam_chest", { cuttable: true }));
  }

  // 10) Bronze Slide Valve (000.036) & Stainless Slide Valve Rod (local origin at valve center!)
  {
    const bronze = new MeshBuilder(true);
    const steel = new MeshBuilder(true);

    // D-slide valve body inside Steam Chest cavity (x = -4.2..+4.2, y = -9..+9, z = -8..+8)
    bronze.addBox(-4.2, -9.0, -8.5, 4.2, 9.0, 8.5);
    // Exhaust pocket recess visually represented with raised upper/lower lip lands
    bronze.addBox(-5.2, 3.8, -8.2, -3.5, 9.0, 8.2);
    bronze.addBox(-5.2, -9.0, -8.2, -3.5, -3.8, 8.2);
    // Chrome Slide Valve Rod reaching straight down to PVC-U Link Block at y = LINK_Y_BASE!
    const rodLen = VALVE_Y0 - LINK_Y_BASE;
    steel.addCylinderY(-rodLen, 8.0, 2.2, 2.2, 0, 0, 16, true);

    items.push(uploadMesh(g, bronze, MAT.bronze, "slide_valve"));
    items.push(uploadMesh(g, steel, MAT.chromeSteel, "slide_valve"));
  }

  // 11) Copper Stephenson Reverse Gear Components (strict non-intersecting Z-layers + steel pivot pins!)
  {
    // Forward & Reverse Eccentric Straps (steel rings riding directly around aluminum eccentrics, BOM Item 41!)
    const strapFwd = new MeshBuilder(true);
    strapFwd.addRingZ(-2.4, 2.4, 11.2, 13.8, 0, 0, 28);
    items.push(uploadMesh(g, strapFwd, MAT.machinedSteel, "ecc_fwd_strap"));

    const strapRev = new MeshBuilder(true);
    strapRev.addRingZ(-2.4, 2.4, 11.2, 13.8, 0, 0, 28);
    items.push(uploadMesh(g, strapRev, MAT.machinedSteel, "ecc_rev_strap"));

    // Rigid Constant-Length Steel Eccentric Rods (ΔL = 0.000 mm, starting at outer strap rim y=13.4 so sheave is never pierced!)
    const rodFwd = new MeshBuilder(true);
    rodFwd.addBox(-1.7, 13.4, -1.5, 1.7, L_ECC_ROD_FWD, 1.5);
    rodFwd.addCylinderZ(-1.5, 1.5, 2.8, 0, L_ECC_ROD_FWD, 14, true);
    items.push(uploadMesh(g, rodFwd, MAT.machinedSteel, "ecc_rod_fwd"));

    const rodRev = new MeshBuilder(true);
    rodRev.addBox(-1.7, 13.4, -1.5, 1.7, L_ECC_ROD_REV, 1.5);
    rodRev.addCylinderZ(-1.5, 1.5, 2.8, 0, L_ECC_ROD_REV, 14, true);
    items.push(uploadMesh(g, rodRev, MAT.machinedSteel, "ecc_rod_rev"));

    // Curved Slotted Copper Stephenson Reverse Gear Link (000.028) — local origin at center slot, plane z = LINK_Z!
    const link = new MeshBuilder(true);
    const linkPins = new MeshBuilder(true);
    const cy = LINK_ARC_R;
    link.addArcBarZ(0, cy, LINK_ARC_R - 5.2, LINK_ARC_R - 2.0, -Math.PI * 0.5 - 0.44, -Math.PI * 0.5 + 0.44, -2.0, 2.0, 24);
    link.addArcBarZ(0, cy, LINK_ARC_R + 2.0, LINK_ARC_R + 5.2, -Math.PI * 0.5 - 0.44, -Math.PI * 0.5 + 0.44, -2.0, 2.0, 24);
    // Left & right end pin bosses sitting cleanly on the exact arc
    link.addCylinderZ(-2.2, 2.2, 3.6, -LINK_HALF_SPAN, LINK_LUG_LOCAL_Y, 16, true);
    link.addCylinderZ(-2.2, 2.2, 3.6, LINK_HALF_SPAN, LINK_LUG_LOCAL_Y, 16, true);
    // Real steel clevis pins spanning exact planes (relative to LINK_Z = 46.5):
    // Left pin connects Rod A (ECC_Z_FWD = 42.8 -> -3.7) to Link (0)
    linkPins.addCylinderZ(ECC_Z_FWD - LINK_Z - 2.1, 2.8, 2.0, -LINK_HALF_SPAN, LINK_LUG_LOCAL_Y, 14, true);
    // Right pin connects Link (0), Rod B (ECC_Z_REV = 50.2 -> +3.7), and Drag Link (DRAG_Z = 55.2 -> +8.7)
    linkPins.addCylinderZ(-2.8, DRAG_Z - LINK_Z + 2.0, 2.0, LINK_HALF_SPAN, LINK_LUG_LOCAL_Y, 14, true);
    items.push(uploadMesh(g, link, MAT.copper, "stephenson_link"));
    items.push(uploadMesh(g, linkPins, MAT.chromeSteel, "stephenson_link"));

    // Matte Dark PVC-U Reverse Gear Link Block (000.031) riding strictly inside the curved slot (r = 44..48 mm, positive corner clearance!)
    const block = new MeshBuilder(true);
    block.addBox(-3.8, -1.65, -1.9, 3.8, 1.65, 1.9);
    // Steel drive pin connecting slide valve rod (z=0) straight to PVC-U block (z=LINK_Z) with capped nut
    const pin = new MeshBuilder(true);
    pin.addCylinderZ(-LINK_Z, 2.6, 2.0, 0, 0, 14, true);
    items.push(uploadMesh(g, block, MAT.pvcBlack, "link_block"));
    items.push(uploadMesh(g, pin, MAT.chromeSteel, "link_block"));

    // Stainless-Steel Reverse Gear Lever (000.032) — local origin at fulcrum (LEVER_PIVOT_X, LEVER_PIVOT_Y, 0)!
    // Built with ABSOLUTE Z offsets so every component stays on its exact non-intersecting plane:
    //   Inner bellcrank arm: z = DRAG_Z (59.4 ± 1.2)
    //   Fulcrum shaft:       z = 51.5 .. LEVER_Z + 2.6
    //   Outer steel lever:   z = LEVER_Z ± 1.5 (66.2 .. 69.2, clear OUTSIDE Copper Ring 62.2..64.7!)
    const leverSteel = new MeshBuilder(true);
    // Inner bellcrank arm rigidly on fulcrum driving Drag Link at z = DRAG_Z
    leverSteel.addBox(-2.6, -4.0, DRAG_Z - 1.2, 2.6, LEVER_ARM_R + 3.0, DRAG_Z + 1.2);
    // Steel clevis pin at exact bellcrank tip (0, LEVER_ARM_R, DRAG_Z)
    leverSteel.addCylinderZ(DRAG_Z - 2.0, DRAG_Z + 2.2, 2.0, 0, LEVER_ARM_R, 14, true);
    // Main fulcrum shaft bridging cast bracket, inner bellcrank arm, and outer stainless-steel lever
    leverSteel.addCylinderZ(51.5, LEVER_Z + 2.6, 3.6, 0, 0, 18, true);
    // Outer Stainless-Steel Reverse Lever (000.032) completely outside Copper Ring (no brass knob!)
    leverSteel.addBox(-2.8, -10.0, LEVER_Z - 1.5, 2.8, 58.0, LEVER_Z + 1.5);
    leverSteel.addCylinderZ(LEVER_Z - 1.5, LEVER_Z + 1.5, 2.8, 0, 58.0, 14, true);
    leverSteel.addCylinderZ(LEVER_Z - 2.0, LEVER_Z + 2.0, 5.4, 0, 0, 18, true);
    // Steel latch pawl reaching inward from outer lever cleanly above the notched Copper Ring outer rim (r = 30.2..33.2)
    leverSteel.addBox(-2.0, 30.6, QUAD_Z - 1.0, 2.0, 33.4, LEVER_Z + 1.2);
    items.push(uploadMesh(g, leverSteel, MAT.chromeSteel, "reverse_lever"));

    // Rigid Constant-Length Copper Drag Link (000.029) connecting exact Right Link Lug to exact Bellcrank Arm pin on DRAG_Z plane!
    const drag = new MeshBuilder(true);
    drag.addBox(-1.7, 0.0, -1.2, 1.7, L_DRAG_LINK, 1.2);
    drag.addCylinderZ(-1.2, 1.2, 2.7, 0, 0, 14, true);
    drag.addCylinderZ(-1.2, 1.2, 2.7, 0, L_DRAG_LINK, 14, true);
    items.push(uploadMesh(g, drag, MAT.copper, "drag_link"));
  }

  // 12) DIN 912 Cylinder Head Cap Screws & Steam Chest Fasteners
  {
    const bolts = new MeshBuilder();
    // 8× DIN 912 M3×8 cap screws seated cleanly on top of the 4.0 mm Upper Cylinder Cover flange
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const r = CYL_OUTER_R + 2.4;
      bolts.addCylinderY(CYL_Y1 + 4.0, CYL_Y1 + 7.2, 2.0, 2.0, r * Math.cos(a), r * Math.sin(a), 6, true);
    }
    // 6× Steam Chest cover bolts on right face (x = 47.2..49.8)
    for (const [by, bz] of [
      [130, -12],
      [146.5, -12],
      [163, -12],
      [130, 12],
      [146.5, 12],
      [163, 12],
    ] as const) {
      bolts.addCylinderX(47.0, 50.0, 2.1, by, bz, 6, true);
    }
    items.push(uploadMesh(g, bolts, MAT.darkFastener, "bolts"));
  }

  return items;
}

// ---------- Shaders (Linear-Space PBR + Workshop IBL + ACES Tone Map + 1024×1024 PCF Shadows) ----------
const VS_MAIN = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNorm;
uniform mat4 uModel, uVP, uLightVP;
out vec3 vWorld;
out vec3 vNorm;
out vec3 vLocal;
out vec4 vLightPos;
void main() {
  vLocal = aPos;
  vec4 wp = uModel * vec4(aPos, 1.0);
  vWorld = wp.xyz;
  vNorm = normalize(mat3(uModel) * aNorm);
  vLightPos = uLightVP * wp;
  gl_Position = uVP * wp;
}`;

const FS_MAIN = `#version 300 es
precision highp float;
in vec3 vWorld;
in vec3 vNorm;
in vec3 vLocal;
in vec4 vLightPos;
uniform vec3 uEye;
uniform vec3 uCol;
uniform vec3 uCutTint;
uniform float uMetal;
uniform float uRough;
uniform float uPattern;
uniform float uCutaway;
uniform float uEmissive;
uniform vec2 uEnvRot;
uniform highp sampler2DShadow uShadow;
uniform sampler2D uEnv;
out vec4 outColor;

${CORE9_IBL_GLSL}

float hash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float noise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
        mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
        mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
    f.z
  );
}

float sampleShadow() {
  vec3 p = vLightPos.xyz / vLightPos.w * 0.5 + 0.5;
  if (p.x < 0.0 || p.y < 0.0 || p.x > 1.0 || p.y > 1.0) return 1.0;
  float s = 0.0;
  for (int i = -1; i <= 1; i++) {
    for (int j = -1; j <= 1; j++) {
      s += texture(uShadow, vec3(p.xy + vec2(i, j) * 1.25 / 1024.0, p.z - 0.0020));
    }
  }
  return s / 9.0;
}

void main() {
  if (uCutaway > 0.5 && vLocal.z > 0.001) discard;

  if (uEmissive > 0.5) {
    vec3 emCol = pow(max(uCol, vec3(0.001)), vec3(2.2)) * 1.65;
    emCol = (emCol * (2.51 * emCol + 0.03)) / (emCol * (2.43 * emCol + 0.59) + 0.14);
    emCol = pow(clamp(emCol, 0.0, 1.0), vec3(1.0 / 2.2));
    outColor = vec4(emCol, 1.0);
    return;
  }

  vec3 n = normalize(vNorm);
  vec3 v = normalize(uEye - vWorld);

  // Convert sRGB material color to linear lighting space
  vec3 baseCol = pow(max(uCol, vec3(0.001)), vec3(2.2));
  vec3 cutLin = pow(max(uCutTint, vec3(0.001)), vec3(2.2));
  float rough = uRough;
  float metal = uMetal;

  if (uPattern > 0.5 && uPattern < 1.5) {
    // Sand-cast iron micro-grain
    float g1 = noise(vLocal * 105.0);
    float g2 = noise(vLocal * 260.0);
    float g3 = noise(vLocal * 420.0);
    float grain = g1 * 0.50 + g2 * 0.32 + g3 * 0.18;
    baseCol *= 0.80 + grain * 0.40;
    rough = clamp(rough + (grain - 0.5) * 0.18, 0.48, 0.96);
    n = normalize(n + vec3(g1 - 0.5, g2 - 0.5, g3 - 0.5) * 0.20);
  } else if (uPattern > 1.5 && uPattern < 2.5) {
    // Lathe-turned circumferential striations
    float turn = sin(vLocal.y * 620.0 + vLocal.z * 180.0) * 0.5 + 0.5;
    float fine = noise(vLocal * 180.0);
    baseCol *= 0.91 + turn * 0.11 + (fine - 0.5) * 0.07;
    rough = clamp(rough + (turn - 0.5) * 0.05, 0.08, 0.55);
  } else if (uPattern > 2.5 && uPattern < 3.5) {
    // CNC brushed copper/aluminum sheen
    float br = noise(vec3(vLocal.x * 240.0, vLocal.y * 28.0, vLocal.z * 28.0));
    baseCol *= 0.92 + br * 0.16;
    rough = clamp(rough + (br - 0.5) * 0.06, 0.12, 0.42);
  } else if (uPattern > 3.5) {
    // Warm oiled oak wood plank grain
    float plankId = floor(vLocal.z * 5.0);
    float seam = smoothstep(0.025, 0.0, min(fract(vLocal.z * 5.0), 1.0 - fract(vLocal.z * 5.0)));
    float grainWave = sin(vLocal.x * 54.0 + sin(vLocal.z * 22.0 + plankId * 2.7) * 1.8);
    float woodNoise = noise(vec3(vLocal.x * 20.0, vLocal.y * 8.0, vLocal.z * 85.0));
    float toneShift = 0.86 + 0.26 * fract(sin(plankId * 43.17) * 43758.5453);
    baseCol *= toneShift * (0.86 + 0.16 * grainWave + 0.12 * woodNoise);
    baseCol *= (1.0 - seam * 0.38);
    rough = clamp(rough + (woodNoise - 0.5) * 0.14 + seam * 0.16, 0.40, 0.88);
  }

  if (!gl_FrontFacing) {
    n = -n;
    if (uCutaway > 0.5) {
      float hatch = smoothstep(0.42, 0.58, sin((vLocal.x + vLocal.y) * 130.0) * 0.5 + 0.5);
      baseCol = mix(cutLin * 0.82, cutLin * 1.18, hatch * 0.32);
      rough = 0.42;
      metal = clamp(metal * 0.65, 0.15, 0.72);
    }
  }

  vec3 L = normalize(vec3(0.48, 0.90, 0.58));
  float sh = sampleShadow();
  float nl = max(dot(n, L), 0.0);
  vec3 h = normalize(L + v);
  float nv = max(dot(n, v), 0.001);
  float nh = max(dot(n, h), 0.0);

  vec3 F0 = mix(vec3(0.04), baseCol, metal);
  vec3 F = F0 + (max(vec3(1.0 - rough), F0) - F0) * pow(1.0 - nv, 5.0);
  float a = rough * rough;
  float a2 = a * a;
  float denom = nh * nh * (a2 - 1.0) + 1.0;
  float D = a2 / (3.1415926 * denom * denom + 1e-4);

  vec3 r = reflect(-v, n);
  vec3 irr = sampleCore9Irr(uEnv, n, uEnvRot);
  vec3 envSpec = sampleCore9Env(uEnv, r, rough, uEnvRot);
  vec3 diffuse = baseCol * (1.0 - metal) * (irr * 0.45 + nl * sh * vec3(1.85, 1.80, 1.72));
  vec3 specEnv = F * envSpec * (0.72 + 0.28 * sh);
  vec3 specDir = F * min(D, 24.0) * nl * sh * 0.40;
  vec3 col = diffuse + specEnv + specDir;

  // ACES filmic tone map + sRGB gamma
  col = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14);
  col = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2));
  outColor = vec4(col, 1.0);
}`;

const VS_DEPTH = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
uniform mat4 uModel, uLightVP;
out vec3 vLocal;
void main() {
  vLocal = aPos;
  gl_Position = uLightVP * uModel * vec4(aPos, 1.0);
}`;

const FS_DEPTH = `#version 300 es
precision highp float;
in vec3 vLocal;
uniform float uCutaway;
void main() {
  if (uCutaway > 0.5 && vLocal.z > 0.001) discard;
}`;

const ENV_ROT_RAD = 3.2;
const ENV_ROT_COS = Math.cos(ENV_ROT_RAD);
const ENV_ROT_SIN = Math.sin(ENV_ROT_RAD);

function compileProgram(
  g: WebGL2RenderingContext,
  vsSrc: string,
  fsSrc: string,
): { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> } {
  const p = g.createProgram();
  if (!p) throw new Error("WebGL2 program creation failed");
  for (const [type, src] of [
    [g.VERTEX_SHADER, vsSrc],
    [g.FRAGMENT_SHADER, fsSrc],
  ] as const) {
    const sh = g.createShader(type);
    if (!sh) throw new Error("WebGL2 shader creation failed");
    g.shaderSource(sh, src);
    g.compileShader(sh);
    if (!g.getShaderParameter(sh, g.COMPILE_STATUS)) {
      throw new Error(g.getShaderInfoLog(sh) ?? "Shader compile error");
    }
    g.attachShader(p, sh);
    g.deleteShader(sh);
  }
  g.linkProgram(p);
  if (!g.getProgramParameter(p, g.LINK_STATUS)) {
    throw new Error(g.getProgramInfoLog(p) ?? "Program link error");
  }
  const u: Record<string, WebGLUniformLocation | null> = {};
  const count = g.getProgramParameter(p, g.ACTIVE_UNIFORMS) as number;
  for (let i = 0; i < count; i++) {
    const info = g.getActiveUniform(p, i);
    if (info) u[info.name] = g.getUniformLocation(p, info.name);
  }
  return { p, u };
}

// ---------- Main Exported Mount Function ----------
export function mountSteamWebGLViewer(
  canvas: HTMLCanvasElement,
  onStatus?: (msg: string) => void,
): SteamViewerHandle {
  let disposed = false;
  let assemblyStep = 7;
  let running = true;
  let reverse = false;
  let cutaway = false;

  // Dynamic kinematics & discrete-time PID governor + Stribeck friction model
  let theta = 0.65; // Starting crank angle (~37° so rod & crank look dynamic on load)
  let revBlend = 1.0; // +1 = Forward, -1 = Reverse (smoothly animated!)
  const PID_KP = 0.048;
  const PID_KI = 0.032;
  const PID_KD = 0.0045;
  const PID_I_LIMIT = 1.0;
  const STEAM_FLYWHEEL_J = 0.012; // kg·m² equivalent crank + Ø82 flywheel inertia
  const STEAM_MAX_TORQUE = 1.85; // N·m peak steam admission torque
  const STEAM_STRIBECK_TC = 0.065; // N·m Coulomb friction
  const STEAM_STRIBECK_TS = 0.115; // N·m static breakaway friction
  const STEAM_STRIBECK_WS = 1.8; // rad/s Stribeck velocity
  const STEAM_VISC_B = 0.016; // N·m·s/rad viscous damping
  let pidIntegral = 0;
  let pidPrevError = 0;
  let govOmegaRadS = 0;
  let steamAdmission = 0;

  const throttle = createThrottleController({
    idleRpm: 45,
    maxRpm: 420,
    inertiaSec: 0.90,
    pulseAmp: 0.22,
    pulseHarmonic: 2,
    autoCycleSec: 7.5,
  });
  throttle.setRunning(running);
  throttle.setTargetDirection(reverse ? -1 : 1);
  let lastThrottleState: ThrottleState = {
    rpm: 0,
    omegaRadS: 0,
    throttle: 0,
    autoCycle: true,
  };

  let yaw = CAMERA_PRESETS.iso.yaw;
  let pitch = CAMERA_PRESETS.iso.pitch;
  let dist = CAMERA_PRESETS.iso.dist;
  let targetYaw = yaw;
  let targetPitch = pitch;
  let targetDist = dist;
  let panX = DEFAULT_LOOK.x;
  let panY = DEFAULT_LOOK.y;
  let panZ = DEFAULT_LOOK.z;
  let targetPanX = panX;
  let targetPanY = panY;
  let targetPanZ = panZ;
  let camAnimating = false;

  let lastFrameMs = 0;
  let lastStatusMs = 0;
  let dragging = false;
  let panning = false;
  let lastX = 0;
  let lastY = 0;
  let rafId = 0;
  let isVisible = true;
  let isPageVisible = typeof document !== "undefined" ? !document.hidden : true;

  let g: WebGL2RenderingContext | null = null;
  try {
    g = canvas.getContext("webgl2", {
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
  } catch {
    g = null;
  }

  if (!g) {
    onStatus?.("WebGL2 không khả dụng trên trình duyệt này");
    return {
      setAssemblyProgress: (s) => { assemblyStep = Math.max(0.2, Math.min(7, s)); },
      getAssemblyProgress: () => assemblyStep,
      setCameraPreset: () => {},
      setRunning: (on) => { running = on; },
      setReverse: (rev) => { reverse = rev; },
      setCutaway: (on) => { cutaway = on; },
      setThrottle: () => {},
      blipThrottle: () => {},
      resetView: () => {},
      dispose: () => {},
    };
  }

  const gl = g;
  const mainProg = compileProgram(gl, VS_MAIN, FS_MAIN);
  const depthProg = compileProgram(gl, VS_DEPTH, FS_DEPTH);
  const bgProg = compileProgram(gl, CORE9_BG_VS, CORE9_BG_FS);
  const core9Env = loadCore9WorkshopEnv(gl, () => scheduleDraw());

  const shadowTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, shadowTex);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, 1024, 1024);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const shadowFb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowTex, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  const drawItems = buildSteamScene(gl);

  const easeRemain = (local: number): number => {
    const r = 1 - Math.max(0, Math.min(1, local));
    return r * r;
  };

  // Compute exact slider-crank & Stephenson reverse gear transforms every frame
  const getGroupTransform = (group: DrawGroup): Float32Array | null => {
    const p = assemblyStep;

    // 1) Exact Slider-Crank Kinematics (zero floating or penetration!)
    const xCrank = CRANK_R * Math.sin(theta);
    const yCrank = CRANK_Y + CRANK_R * Math.cos(theta);
    const yCross = yCrank + Math.sqrt(Math.max(0, CONROD_L * CONROD_L - xCrank * xCrank));
    const yPiston = yCross + PISTON_OFFSET;

    // 2) Exact Dual Aluminum Eccentric Centers (+90° FWD / -90° REV)
    const xEccFwd = ECC_R * Math.cos(theta);
    const yEccFwd = CRANK_Y - ECC_R * Math.sin(theta);
    const xEccRev = -ECC_R * Math.cos(theta);
    const yEccRev = CRANK_Y + ECC_R * Math.sin(theta);

    // 3) Aluminum Reverse Lever pivoting cleanly outside Brass Quadrant + inner bellcrank arm on DRAG_Z
    //    Enforce mechanical saturation limits (±STEPHENSON_LINK_MAX_DEG = ±28° with soft-stop damping)
    const leverAngle = clampStephensonAngle(revBlend * 0.38); // ±21.8° nominal, hard-capped at ±28°
    const leverArmX = LEVER_PIVOT_X - Math.sin(leverAngle) * LEVER_ARM_R;
    const leverArmY = LEVER_PIVOT_Y + Math.cos(leverAngle) * LEVER_ARM_R;

    // 4) EXACT Rigid Stephenson Reverse Gear 2-Circle Closure (ZERO rod length scaling, ΔL = 0.000 mm!)
    //    - Circle(E_rev, L_ECC_ROD_REV) ∩ Circle(leverArm, L_DRAG_LINK) -> exact right link pin P_rev
    //    - Circle(E_fwd, L_ECC_ROD_FWD) ∩ Circle(P_rev, LINK_CHORD_L)   -> exact left link pin P_fwd
    //    - Vertical line x = STEAM_CHEST_X ∩ Link arc circle            -> exact PVC-U block & slide valve height
    const [linkPinRevX, linkPinRevY] = intersectCircles2D(
      xEccRev,
      yEccRev,
      L_ECC_ROD_REV,
      leverArmX,
      leverArmY,
      L_DRAG_LINK,
      "upper",
    );
    const [linkPinFwdX, linkPinFwdY] = intersectCircles2D(
      xEccFwd,
      yEccFwd,
      L_ECC_ROD_FWD,
      linkPinRevX,
      linkPinRevY,
      LINK_CHORD_L,
      "left",
    );
    const linkPhi = clampStephensonAngle(
      Math.atan2(linkPinRevY - linkPinFwdY, linkPinRevX - linkPinFwdX),
    );
    const linkMidX = 0.5 * (linkPinFwdX + linkPinRevX);
    const linkMidY = 0.5 * (linkPinFwdY + linkPinRevY);
    const linkCenterX = linkMidX + Math.sin(linkPhi) * LINK_LUG_LOCAL_Y;
    const linkCenterY = linkMidY - Math.cos(linkPhi) * LINK_LUG_LOCAL_Y;
    const arcCenterX = linkCenterX - Math.sin(linkPhi) * LINK_ARC_R;
    const arcCenterY = linkCenterY + Math.cos(linkPhi) * LINK_ARC_R;
    const dxBlock = STEAM_CHEST_X - arcCenterX;
    const yBlock = arcCenterY - Math.sqrt(Math.max(1, LINK_ARC_R * LINK_ARC_R - dxBlock * dxBlock));
    const yValve = yBlock + (VALVE_Y0 - LINK_Y_BASE);
    // Tangent angle of the curved slot at the PVC-U block center so the block rides smoothly inside the slot
    const blockSlotAngle = Math.atan2(yBlock - arcCenterY, STEAM_CHEST_X - arcCenterX) + Math.PI * 0.5;

    // Positive rotation around Z takes (0, +1, 0) -> (-sin(a), +cos(a), 0)
    // Our crank pin is built at local (0, +CRANK_R), so rotating by -theta places it at (+sin(theta)*R, +cos(theta)*R)!
    const crankRotAngle = -theta;

    switch (group) {
      case "bench":
      case "oak_stand":
        return mat4Identity();

      case "base": {
        if (p <= 1.001) return null;
        return mat4Translate(0, easeRemain(p - 1) * 0.72, 0);
      }

      case "crankshaft": {
        if (p <= 2.001) return null;
        return mat4Mul(
          mat4Translate(0, 0, easeRemain(p - 2) * 0.85),
          mat4PoseZ(0, CRANK_Y, 0, crankRotAngle),
        );
      }

      case "flywheel": {
        if (p <= 2.001) return null;
        return mat4Mul(
          mat4Translate(0, 0, -easeRemain(p - 2) * 0.90),
          mat4PoseZ(0, CRANK_Y, 0, crankRotAngle),
        );
      }

      case "conrod": {
        if (p <= 3.001) return null;
        const dx = 0 - xCrank;
        const dy = yCross - yCrank;
        const rodAngle = -Math.atan2(dx, dy);
        return mat4Mul(
          mat4Translate(0, easeRemain(p - 3) * 0.65, 0),
          mat4PoseZ(xCrank, yCrank, 0, rodAngle),
        );
      }

      case "crosshead": {
        if (p <= 3.001) return null;
        return mat4Mul(
          mat4Translate(0, easeRemain(p - 3) * 0.78, 0),
          mat4PoseZ(0, yCross, 0, 0),
        );
      }

      case "piston": {
        if (p <= 3.001) return null;
        return mat4Mul(
          mat4Translate(0, easeRemain(p - 3) * 0.92, 0),
          mat4PoseZ(0, yPiston, 0, 0),
        );
      }

      case "cylinder": {
        if (p <= 4.001) return null;
        return mat4Translate(0, easeRemain(p - 4) * 0.92, 0);
      }

      case "steam_chest": {
        if (p <= 5.001) return null;
        return mat4Translate(easeRemain(p - 5) * 0.78, 0, 0);
      }

      case "slide_valve": {
        if (p <= 5.001) return null;
        return mat4Mul(
          mat4Translate(easeRemain(p - 5) * 0.56, 0, 0),
          mat4PoseZ(STEAM_CHEST_X, yValve, 0, 0),
        );
      }

      case "ecc_fwd_strap": {
        if (p <= 6.001) return null;
        return mat4Mul(
          mat4Translate(0, 0, easeRemain(p - 6) * 0.72),
          mat4PoseZ(xEccFwd, yEccFwd, ECC_Z_FWD, 0),
        );
      }

      case "ecc_rev_strap": {
        if (p <= 6.001) return null;
        return mat4Mul(
          mat4Translate(0, 0, easeRemain(p - 6) * 0.72),
          mat4PoseZ(xEccRev, yEccRev, ECC_Z_REV, 0),
        );
      }

      case "ecc_rod_fwd": {
        if (p <= 6.001) return null;
        return mat4Mul(
          mat4Translate(0, 0, easeRemain(p - 6) * 0.72),
          mat4PlaceRodZMM(xEccFwd, yEccFwd, linkPinFwdX, linkPinFwdY, ECC_Z_FWD),
        );
      }

      case "ecc_rod_rev": {
        if (p <= 6.001) return null;
        return mat4Mul(
          mat4Translate(0, 0, easeRemain(p - 6) * 0.72),
          mat4PlaceRodZMM(xEccRev, yEccRev, linkPinRevX, linkPinRevY, ECC_Z_REV),
        );
      }

      case "stephenson_link": {
        if (p <= 6.001) return null;
        return mat4Mul(
          mat4Translate(0, 0, easeRemain(p - 6) * 0.72),
          mat4PoseZ(linkCenterX, linkCenterY, LINK_Z, linkPhi),
        );
      }

      case "link_block": {
        if (p <= 6.001) return null;
        return mat4Mul(
          mat4Translate(0, 0, easeRemain(p - 6) * 0.60),
          mat4PoseZ(STEAM_CHEST_X, yBlock, LINK_Z, blockSlotAngle),
        );
      }

      case "reverse_lever": {
        if (p <= 6.001) return null;
        return mat4Mul(
          mat4Translate(easeRemain(p - 6) * 0.65, 0, 0),
          mat4PoseZ(LEVER_PIVOT_X, LEVER_PIVOT_Y, 0, leverAngle),
        );
      }

      case "drag_link": {
        if (p <= 6.001) return null;
        return mat4Mul(
          mat4Translate(0, 0, easeRemain(p - 6) * 0.72),
          mat4PlaceRodZMM(linkPinRevX, linkPinRevY, leverArmX, leverArmY, DRAG_Z),
        );
      }

      case "bolts": {
        if (p <= 6.001) return null;
        return mat4Translate(0, easeRemain(p - 6) * 0.45, 0);
      }
    }
  };

  const emitStatus = (): void => {
    const idx = Math.max(0, Math.min(STEAM_ASSEMBLY_STEPS.length - 1, Math.ceil(assemblyStep) - 1));
    const info = STEAM_ASSEMBLY_STEPS[idx] ?? STEAM_ASSEMBLY_STEPS[6]!;
    const dirLabel = reverse ? "REVERSE ◀" : "FORWARD ▶";
    const rpm = Math.round(Math.abs(lastThrottleState.rpm));
    const thrPct = Math.round(Math.max(0, Math.min(1, lastThrottleState.throttle)) * 100);
    const cutLabel = cutaway ? " · Cutaway" : "";
    onStatus?.(`WebGL2 PBR · ${dirLabel} · ${rpm} RPM · Throttle ${thrPct}% · Step ${info.step}/${info.total}${cutLabel}`);
  };

  const draw = (): void => {
    if (disposed || !isVisible || !isPageVisible) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(320, Math.round(canvas.clientWidth * dpr));
    const h = Math.max(200, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }

    const target: Vec3 = [panX, panY, panZ];
    const eye: Vec3 = [
      target[0] + Math.sin(yaw) * Math.cos(pitch) * dist,
      target[1] + Math.sin(pitch) * dist,
      target[2] + Math.cos(yaw) * Math.cos(pitch) * dist,
    ];
    const vp = mat4Mul(perspective(0.54, w / h, 0.05, 60), lookAt(eye, target));
    const lightVP = mat4Mul(ortho(3.1, 0.1, 12.0), lookAt([2.1, 3.9, 2.8], [0.0, -0.2, 0.0]));

    // 1) Shadow map pass (skip emissive clerestory windows / LED lights)
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFb);
    gl.viewport(0, 0, 1024, 1024);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(depthProg.p);
    gl.uniformMatrix4fv(depthProg.u.uLightVP ?? null, false, lightVP);
    for (const item of drawItems) {
      if (item.emissive) continue;
      const m = getGroupTransform(item.group);
      if (!m) continue;
      gl.uniformMatrix4fv(depthProg.u.uModel ?? null, false, m);
      gl.uniform1f(depthProg.u.uCutaway ?? null, cutaway && item.cuttable ? 1.0 : 0.0);
      gl.bindVertexArray(item.vao);
      gl.drawElements(gl.TRIANGLES, item.count, gl.UNSIGNED_INT, 0);
    }

    // 2) Main pass
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(bgProg.p);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, core9Env.texture);
    gl.uniform1i(bgProg.u.uEnv ?? null, 1);
    gl.uniformMatrix4fv(bgProg.u.uInvVP ?? null, false, invertMat4(vp));
    gl.uniform3fv(bgProg.u.uEye ?? null, eye);
    gl.uniform2f(bgProg.u.uEnvRot ?? null, ENV_ROT_COS, ENV_ROT_SIN);
    gl.uniform1f(bgProg.u.uBlur ?? null, 0.0028);
    gl.bindVertexArray(null);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    gl.enable(gl.DEPTH_TEST);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, shadowTex);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, core9Env.texture);
    gl.useProgram(mainProg.p);
    gl.uniform1i(mainProg.u.uShadow ?? null, 0);
    gl.uniform1i(mainProg.u.uEnv ?? null, 1);
    gl.uniform2f(mainProg.u.uEnvRot ?? null, ENV_ROT_COS, ENV_ROT_SIN);
    gl.uniformMatrix4fv(mainProg.u.uVP ?? null, false, vp);
    gl.uniformMatrix4fv(mainProg.u.uLightVP ?? null, false, lightVP);
    gl.uniform3fv(mainProg.u.uEye ?? null, eye);

    for (const item of drawItems) {
      const m = getGroupTransform(item.group);
      if (!m) continue;
      gl.uniformMatrix4fv(mainProg.u.uModel ?? null, false, m);
      gl.uniform3fv(mainProg.u.uCol ?? null, item.mat.col);
      gl.uniform3fv(mainProg.u.uCutTint ?? null, item.mat.cutTint ?? item.mat.col);
      gl.uniform1f(mainProg.u.uMetal ?? null, item.mat.metal);
      gl.uniform1f(mainProg.u.uRough ?? null, item.mat.rough);
      gl.uniform1f(mainProg.u.uPattern ?? null, item.mat.pattern);
      gl.uniform1f(mainProg.u.uCutaway ?? null, cutaway && item.cuttable ? 1.0 : 0.0);
      gl.uniform1f(mainProg.u.uEmissive ?? null, item.emissive ? 1.0 : 0.0);
      gl.bindVertexArray(item.vao);
      gl.drawElements(gl.TRIANGLES, item.count, gl.UNSIGNED_INT, 0);
    }
    gl.bindVertexArray(null);
  };

  const tick = (nowMs: number): void => {
    rafId = 0;
    if (disposed || !isVisible || !isPageVisible) return;
    const dt = lastFrameMs > 0 ? Math.min(0.1, (nowMs - lastFrameMs) / 1000) : 0.016;
    lastFrameMs = nowMs;

    // Smoothly pivot the Aluminum Reverse Lever & shift the curved Copper Stephenson Link
    const targetRev = reverse ? -1.0 : 1.0;
    let revMoving = false;
    if (Math.abs(targetRev - revBlend) > 0.004) {
      revBlend += (targetRev - revBlend) * Math.min(1, dt * 8.5);
      revMoving = true;
    } else {
      revBlend = targetRev;
    }

    const tState = throttle.step(dt, theta);
    const targetOmega = tState.omegaRadS;

    // Discrete-time PID speed governor with conditional anti-windup clamping
    const pidErr = targetOmega - govOmegaRadS;
    const pidDeriv = dt > 1e-4 ? (pidErr - pidPrevError) / dt : 0;
    pidPrevError = pidErr;
    const candidateI = Math.max(-PID_I_LIMIT, Math.min(PID_I_LIMIT, pidIntegral + pidErr * dt));
    const uUnclamped = PID_KP * pidErr + PID_KI * candidateI + PID_KD * pidDeriv;
    const saturatedHigh = uUnclamped > 1.0 && pidErr > 0;
    const saturatedLow = uUnclamped < -1.0 && pidErr < 0;
    if (!saturatedHigh && !saturatedLow) {
      pidIntegral = candidateI;
    }
    steamAdmission = Math.max(-1.0, Math.min(1.0, PID_KP * pidErr + PID_KI * pidIntegral + PID_KD * pidDeriv));

    // Stribeck friction torque: τ_c + (τ_s - τ_c)·exp(-(ω/ω_s)²) + b·ω
    const wRatio = Math.abs(govOmegaRadS) / STEAM_STRIBECK_WS;
    const tauStribeck =
      (STEAM_STRIBECK_TC +
        (STEAM_STRIBECK_TS - STEAM_STRIBECK_TC) * Math.exp(-wRatio * wRatio)) *
        Math.tanh(govOmegaRadS * 6.0) +
      STEAM_VISC_B * govOmegaRadS;

    const tauSteam = steamAdmission * STEAM_MAX_TORQUE;
    const govAlpha = (tauSteam - tauStribeck) / STEAM_FLYWHEEL_J;
    govOmegaRadS += govAlpha * dt;
    if (!running && Math.abs(targetOmega) < 0.05 && Math.abs(govOmegaRadS) < 0.08) {
      govOmegaRadS *= Math.exp(-dt * 6.0);
    }

    const govRpm = (govOmegaRadS * 60) / (Math.PI * 2);
    lastThrottleState = {
      ...tState,
      rpm: govRpm,
      omegaRadS: govOmegaRadS,
    };
    theta += govOmegaRadS * dt;
    const coasting = Math.abs(govOmegaRadS) >= 0.02 || Math.abs(targetOmega) >= 0.02;
    if ((running || coasting) && nowMs - lastStatusMs > 120) {
      lastStatusMs = nowMs;
      emitStatus();
    }

    if (camAnimating) {
      const k = 0.20;
      yaw += (targetYaw - yaw) * k;
      pitch += (targetPitch - pitch) * k;
      dist += (targetDist - dist) * k;
      panX += (targetPanX - panX) * k;
      panY += (targetPanY - panY) * k;
      panZ += (targetPanZ - panZ) * k;
      const done =
        Math.abs(targetYaw - yaw) < 0.002 &&
        Math.abs(targetPitch - pitch) < 0.002 &&
        Math.abs(targetDist - dist) < 0.002 &&
        Math.abs(targetPanX - panX) < 0.001 &&
        Math.abs(targetPanY - panY) < 0.001 &&
        Math.abs(targetPanZ - panZ) < 0.001;
      if (done) {
        yaw = targetYaw;
        pitch = targetPitch;
        dist = targetDist;
        panX = targetPanX;
        panY = targetPanY;
        panZ = targetPanZ;
        camAnimating = false;
      }
    }

    draw();
    if ((running || coasting || camAnimating || revMoving) && !disposed) {
      rafId = requestAnimationFrame(tick);
    }
  };

  const scheduleDraw = (): void => {
    if (rafId || disposed || !isVisible || !isPageVisible) return;
    rafId = requestAnimationFrame(tick);
  };

  const applyCameraPreset = (preset: SteamCameraPreset): void => {
    const cfg = CAMERA_PRESETS[preset];
    targetYaw = cfg.yaw;
    targetPitch = cfg.pitch;
    targetDist = cfg.dist;
    targetPanX = cfg.lookX ?? DEFAULT_LOOK.x;
    targetPanY = cfg.lookY ?? DEFAULT_LOOK.y;
    targetPanZ = cfg.lookZ ?? DEFAULT_LOOK.z;
    camAnimating = true;
    scheduleDraw();
  };

  const onPointerDown = (ev: PointerEvent): void => {
    if (ev.button === 1) ev.preventDefault();
    dragging = true;
    panning = ev.shiftKey || ev.button === 1 || ev.button === 2;
    camAnimating = false;
    targetYaw = yaw;
    targetPitch = pitch;
    targetDist = dist;
    targetPanX = panX;
    targetPanY = panY;
    targetPanZ = panZ;
    lastX = ev.clientX;
    lastY = ev.clientY;
    canvas.setPointerCapture(ev.pointerId);
  };

  const onPointerMove = (ev: PointerEvent): void => {
    if (!dragging) return;
    const dx = ev.clientX - lastX;
    const dy = ev.clientY - lastY;
    lastX = ev.clientX;
    lastY = ev.clientY;
    if (panning) {
      const s = dist * 0.0014;
      const fwd = norm3([
        Math.sin(yaw) * Math.cos(pitch),
        Math.sin(pitch),
        Math.cos(yaw) * Math.cos(pitch),
      ]);
      const right = norm3(cross3([0, 1, 0], fwd));
      const up = cross3(fwd, right);
      panX -= (right[0] * dx - up[0] * dy) * s;
      panY -= (right[1] * dx - up[1] * dy) * s;
      panZ -= (right[2] * dx - up[2] * dy) * s;
      targetPanX = panX;
      targetPanY = panY;
      targetPanZ = panZ;
    } else {
      yaw -= dx * 0.008;
      pitch = Math.max(-1.25, Math.min(1.42, pitch + dy * 0.007));
      targetYaw = yaw;
      targetPitch = pitch;
    }
    scheduleDraw();
  };

  const onPointerUp = (): void => {
    dragging = false;
    panning = false;
  };

  const onWheel = (ev: WheelEvent): void => {
    ev.preventDefault();
    camAnimating = false;
    dist = Math.max(1.25, Math.min(12.0, dist * (1 + ev.deltaY * 0.001)));
    targetDist = dist;
    scheduleDraw();
  };

  const onContextMenu = (ev: MouseEvent): void => {
    ev.preventDefault();
  };

  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerUp);
  canvas.addEventListener("wheel", onWheel, { passive: false });
  canvas.addEventListener("contextmenu", onContextMenu);

  let visibilityObserver: IntersectionObserver | null = null;
  if (typeof IntersectionObserver !== "undefined") {
    visibilityObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        const nextVisible = entry ? entry.isIntersecting : true;
        if (nextVisible === isVisible) return;
        isVisible = nextVisible;
        if (isVisible && isPageVisible) {
          lastFrameMs = 0;
          scheduleDraw();
        }
      },
      { threshold: 0.01 },
    );
    visibilityObserver.observe(canvas);
  }
  const onVisibilityChange = (): void => {
    isPageVisible = typeof document !== "undefined" ? !document.hidden : true;
    if (isPageVisible && isVisible) {
      lastFrameMs = 0;
      scheduleDraw();
    }
  };
  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", onVisibilityChange);
  }

  emitStatus();
  scheduleDraw();

  return {
    setAssemblyProgress: (step: number) => {
      assemblyStep = Math.max(0.2, Math.min(7, step));
      emitStatus();
      scheduleDraw();
    },
    getAssemblyProgress: () => assemblyStep,
    setCameraPreset: applyCameraPreset,
    setRunning: (on: boolean) => {
      running = on;
      throttle.setRunning(on);
      lastFrameMs = 0;
      scheduleDraw();
      emitStatus();
    },
    setReverse: (rev: boolean) => {
      reverse = rev;
      throttle.setTargetDirection(rev ? -1 : 1);
      lastFrameMs = 0;
      scheduleDraw();
      emitStatus();
    },
    setCutaway: (on: boolean) => {
      cutaway = on;
      emitStatus();
      scheduleDraw();
    },
    setThrottle: (val: number | null) => {
      throttle.setManualThrottle(val);
      lastFrameMs = 0;
      scheduleDraw();
      emitStatus();
    },
    blipThrottle: () => {
      throttle.blip();
      lastFrameMs = 0;
      scheduleDraw();
      emitStatus();
    },
    resetView: () => {
      assemblyStep = 7;
      running = true;
      reverse = false;
      cutaway = false;
      throttle.reset();
      throttle.setRunning(true);
      throttle.setTargetDirection(1);
      pidIntegral = 0;
      pidPrevError = 0;
      govOmegaRadS = 0;
      steamAdmission = 0;
      lastFrameMs = 0;
      emitStatus();
      applyCameraPreset("iso");
    },
    dispose: () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (visibilityObserver) {
        visibilityObserver.disconnect();
        visibilityObserver = null;
      }
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", onVisibilityChange);
      }
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerUp);
      canvas.removeEventListener("wheel", onWheel);
      canvas.removeEventListener("contextmenu", onContextMenu);
      for (const item of drawItems) {
        gl.deleteVertexArray(item.vao);
        gl.deleteBuffer(item.vbo);
        gl.deleteBuffer(item.ebo);
      }
      core9Env.dispose();
      gl.deleteFramebuffer(shadowFb);
      gl.deleteTexture(shadowTex);
      gl.deleteProgram(mainProg.p);
      gl.deleteProgram(depthProg.p);
      gl.deleteProgram(bgProg.p);
    },
  };
}
