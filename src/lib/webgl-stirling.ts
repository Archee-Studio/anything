import {
  buildWorkshopParts,
  CORE9_BG_FS,
  CORE9_BG_VS,
  CORE9_IBL_GLSL,
  createThrottleController,
  invertMat4,
  loadCore9WorkshopEnv,
  type ThrottleState,
} from "./workshop-env";

// Photorealistic, zero-dependency WebGL2 Linear-PBR 3D viewer for the
// InventorWizard Horizontal Stirling Engine (Miniature Model Hot Air Engine),
// reconstructed from 06_Horizontal_Stirling_Motor/TRON_BO.pdf (stirling-p1.png, 37-item BOM)
// inside a real 3D industrial machine-shop workshop on a heavy-duty T-slot steel machinist bench,
// with exact 90-degree Gamma Stirling kinematics, motorcycle-style throttle/thermal revving,
// and cutaway section A-A (no fabricated spirit burner; matches 37-item BOM on stirling-p1.png).

export interface StirlingAssemblyStepInfo {
  step: number;
  total: number;
  title: string;
  detail: string;
  titleEn: string;
  detailEn: string;
}

export const STIRLING_ASSEMBLY_STEPS: readonly StirlingAssemblyStepInfo[] = [
  {
    step: 1,
    total: 7,
    title: "Đặt đế inox (1) & gioăng cao su (4, 5)",
    detail: "Cố định đế chữ nhật bo góc (1) trên mặt bàn gỗ xưởng cùng đệm kênh khí & đệm xi lanh cao su đen",
    titleEn: "Place stainless base (1) & rubber packings (4, 5)",
    detailEn: "Mount the rounded rectangular base plate (1) onto the oak bench with black elastomer packings (4, 5)",
  },
  {
    step: 2,
    total: 7,
    title: "Lắp trụ đứng (2) & xi lanh công suất đứng (3)",
    detail: "Dựng trụ đỡ kênh khí (2) và bắt xi lanh công suất đứng Ø26 (3) màu xanh ô-liu bằng 4 vít DIN 912 M6×16",
    titleEn: "Install standard column (2) & vertical power cylinder (3)",
    detailEn: "Erect the olive-green column (2) and bolt the vertical Ø26 power cylinder (3) with 4× DIN 912 M6×16",
  },
  {
    step: 3,
    total: 7,
    title: "Gá gối đồng (15), ổ bi SKF 618/5 (35) & giá đỡ (6)",
    detail: "Bắt giá đỡ xanh ô-liu (6), gối đỡ trục đồng thau vàng (15), ép ổ bi SKF 618/5 (35) & phe gài (36)",
    titleEn: "Fit brass bearing support (15), SKF 618/5 (35) & bracket (6)",
    detailEn: "Bolt bracket (6) and soft-yellow brass bearing housing (15), seat SKF 618/5 bearing (35) and circlip (36)",
  },
  {
    step: 4,
    total: 7,
    title: "Lắp trục khuỷu (24), đối trọng A/B (25, 26) & bánh đà (28)",
    detail: "Xuyên trục bánh đà (27), cụm trục khuỷu inox (24), đối trọng kép A/B và bánh đà đỏ 6 nan vành thép tiện",
    titleEn: "Mount crankshaft (24), counterweights (25, 26) & flywheel (28)",
    detailEn: "Install flywheelshaft (27), stainless crankshaft (24), twin counterweights A/B, and crimson/steel flywheel (28)",
  },
  {
    step: 5,
    total: 7,
    title: "Lắp pít-tông công suất (31) & thanh truyền đồng (33)",
    detail: "Đưa pít-tông thép tiện (31) vào xi lanh đứng và nối chốt pít-tông (32) với tay biên đồng đỏ (33)",
    titleEn: "Install power piston (31) & copper crankrod (33)",
    detailEn: "Insert the mirror-ground steel power piston (31) and link wrist pin (32) via the copper connecting rod (33)",
  },
  {
    step: 6,
    total: 7,
    title: "Lắp đầu chữ thập đồng (21), con trượt (23) & pít-tông trao đổi nhiệt (17–20)",
    detail: "Gá khối đầu chữ thập đồng vàng (21), con trượt PVC-U đen (23) và cụm pít-tông trao đổi nhiệt đồng đỏ (17–20)",
    titleEn: "Assemble brass crosshead (21), slide (23) & copper displacer (17–20)",
    detailEn: "Mount the brass crosshead (21), PVC-U slide block (23), and reciprocating copper displacer piston (17–20)",
  },
  {
    step: 7,
    total: 7,
    title: "Lắp xi lanh có cánh tản nhiệt (13), nắp đồng (12) & vít DIN 912",
    detail: "Khép xi lanh trao đổi nhiệt 7 cánh + bích dày Ø64 inox đen (13–14), nắp đồng vàng (12) và vít M6×25 (22)",
    titleEn: "Fit 7-fin blackened cylinder (13), brass cover (12) & DIN 912 bolts",
    detailEn: "Close the 7-fin + mounting flange Ø64 blackened stainless heat exchange cylinder (13–14), brass cover (12) and M6×25 screws (22)",
  },
];

export type StirlingCameraPreset = "iso" | "front" | "top" | "side";

export interface StirlingViewerHandle {
  setAssemblyProgress: (step: number) => void;
  getAssemblyProgress: () => number;
  setCameraPreset: (preset: StirlingCameraPreset) => void;
  setRunning: (on: boolean) => void;
  setCutaway: (on: boolean) => void;
  setThermalMap: (on: boolean) => void;
  setThrottle: (val: number | null) => void; // null = Auto Rev Cycle, 0..1 = manual burner heat/throttle
  blipThrottle: () => void; // flare burner & rev up!
  resetView: () => void;
  dispose: () => void;
}

// ---------- Scene Normalization (1 unit = 1 mm -> scaled) ----------
// Workbench top surface is at y = 0 mm (flush with Base (1) and Spirit Burner bottom).
const CENTER_X = -52;
const CENTER_Y = 58;
const CENTER_Z = -4;
const SCALE = 1 / 82;
const FLOOR_Y_MM = -220;

// ---------- Exact 90° Gamma Stirling Kinematics Constants (mm) ----------
const X_CRANK = 0.0;
const Y_CRANK = 74.0;
const R_CRANK = 11.5; // Half stroke -> exact 23 mm stroke for both pistons
const L_ROD = 40.0; // Connecting rod length (center-to-center)
// Check vertical power piston clearance:
//   TDC (theta = -PI/2): y_pin = 74 + 11.5 = 85.5 -> y_pow = 85.5 - 40 = 45.5 mm (piston top = 51.5, bore top = 53.0)
//   BDC (theta = +PI/2): y_pin = 74 - 11.5 = 62.5 -> y_pow = 62.5 - 40 = 22.5 mm (piston bot = 12.5, bore floor = 10.0)
// Horizontal displacer piston axis at y = 74.0 mm, x_disp(theta) = R_CRANK * cos(theta).
// Exact 90° phase lag: displacer leads power piston by 90°!

const DEFAULT_LOOK = { x: 0.02, y: 0.02, z: -0.02 };

const CAMERA_PRESETS: Record<
  StirlingCameraPreset,
  { yaw: number; pitch: number; dist: number; lookX?: number; lookY?: number; lookZ?: number }
> = {
  iso: { yaw: 0.56, pitch: 0.28, dist: 5.55, lookX: DEFAULT_LOOK.x, lookY: DEFAULT_LOOK.y, lookZ: DEFAULT_LOOK.z },
  front: { yaw: 0.0, pitch: 0.06, dist: 5.10, lookX: 0.0, lookY: 0.04, lookZ: 0.0 },
  top: { yaw: 0.0, pitch: 1.38, dist: 4.85, lookX: 0.0, lookY: 0.05, lookZ: -0.02 },
  side: { yaw: 1.57, pitch: 0.10, dist: 4.95, lookX: 0.02, lookY: 0.04, lookZ: -0.04 },
};

// ---------- Authentic InventorWizard Material Palette (sRGB -> Linear in FS_MAIN) ----------
// pattern: 0 = smooth, 1 = painted/cast grain, 2 = lathe-turned X, 3 = lathe-turned Y, 4 = brushed steel, 5 = oiled oak plank
interface MatDef {
  col: [number, number, number];
  metal: number;
  rough: number;
  pattern: number;
  cutTint?: [number, number, number];
  glow?: number; // thermal glow factor (0..1) applied at hot left tip when running
}

const MAT = {
  oliveEnamel: {
    col: [74 / 255, 104 / 255, 62 / 255],
    metal: 0.24,
    rough: 0.54,
    pattern: 1,
    cutTint: [112 / 255, 134 / 255, 102 / 255],
  },
  machinedSteel: {
    col: [204 / 255, 212 / 255, 220 / 255],
    metal: 0.90,
    rough: 0.20,
    pattern: 4,
    cutTint: [170 / 255, 178 / 255, 186 / 255],
  },
  mirrorSteel: {
    col: [224 / 255, 230 / 255, 238 / 255],
    metal: 0.96,
    rough: 0.13,
    pattern: 2,
    cutTint: [192 / 255, 200 / 255, 208 / 255],
  },
  counterweightSteel: {
    col: [152 / 255, 160 / 255, 170 / 255],
    metal: 0.90,
    rough: 0.25,
    pattern: 4,
    cutTint: [132 / 255, 140 / 255, 150 / 255],
  },
  stainlessCold: {
    col: [188 / 255, 196 / 255, 206 / 255],
    metal: 0.92,
    rough: 0.22,
    pattern: 2,
    cutTint: [158 / 255, 166 / 255, 174 / 255],
  },
  stainlessHot: {
    col: [38 / 255, 42 / 255, 48 / 255],
    metal: 0.78,
    rough: 0.36,
    pattern: 2,
    cutTint: [92 / 255, 96 / 255, 102 / 255],
    glow: 1.0,
  },
  copper: {
    col: [216 / 255, 114 / 255, 76 / 255],
    metal: 0.94,
    rough: 0.19,
    pattern: 2,
    cutTint: [196 / 255, 98 / 255, 64 / 255],
  },
  brass: {
    col: [228 / 255, 174 / 255, 48 / 255],
    metal: 0.94,
    rough: 0.18,
    pattern: 3,
    cutTint: [204 / 255, 156 / 255, 44 / 255],
  },
  brassBurner: {
    col: [238 / 255, 178 / 255, 42 / 255],
    metal: 0.88,
    rough: 0.25,
    pattern: 3,
    cutTint: [212 / 255, 158 / 255, 40 / 255],
  },
  flywheelRed: {
    col: [148 / 255, 36 / 255, 38 / 255],
    metal: 0.28,
    rough: 0.42,
    pattern: 1,
    cutTint: [164 / 255, 62 / 255, 64 / 255],
  },
  flywheelRim: {
    col: [216 / 255, 222 / 255, 230 / 255],
    metal: 0.94,
    rough: 0.16,
    pattern: 2,
    cutTint: [188 / 255, 196 / 255, 204 / 255],
  },
  pvcSlide: {
    col: [46 / 255, 52 / 255, 60 / 255],
    metal: 0.03,
    rough: 0.62,
    pattern: 0,
    cutTint: [68 / 255, 74 / 255, 82 / 255],
  },
  rubber: {
    col: [24 / 255, 26 / 255, 30 / 255],
    metal: 0.02,
    rough: 0.85,
    pattern: 0,
    cutTint: [44 / 255, 46 / 255, 50 / 255],
  },
  boltBlack: {
    col: [28 / 255, 32 / 255, 38 / 255],
    metal: 0.82,
    rough: 0.30,
    pattern: 0,
    cutTint: [58 / 255, 64 / 255, 72 / 255],
  },
  chromeBearing: {
    col: [236 / 255, 240 / 255, 248 / 255],
    metal: 0.98,
    rough: 0.09,
    pattern: 0,
    cutTint: [204 / 255, 210 / 255, 218 / 255],
  },
  wickCotton: {
    col: [210 / 255, 202 / 255, 184 / 255],
    metal: 0.0,
    rough: 0.94,
    pattern: 1,
    cutTint: [180 / 255, 172 / 255, 156 / 255],
  },
  benchWood: {
    col: [148 / 255, 102 / 255, 62 / 255],
    metal: 0.04,
    rough: 0.62,
    pattern: 5,
    cutTint: [120 / 255, 82 / 255, 50 / 255],
  },
  benchSteel: {
    col: [32 / 255, 36 / 255, 42 / 255],
    metal: 0.60,
    rough: 0.52,
    pattern: 1,
    cutTint: [48 / 255, 52 / 255, 58 / 255],
  },
  wallPlaster: {
    col: [168 / 255, 174 / 255, 182 / 255],
    metal: 0.0,
    rough: 0.90,
    pattern: 1,
    cutTint: [168 / 255, 174 / 255, 182 / 255],
  },
} satisfies Record<string, MatDef>;

// ---------- Vector & Matrix Helpers ----------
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
      let sum = 0;
      for (let k = 0; k < 4; k++) sum += (a[k * 4 + i] ?? 0) * (b[j * 4 + k] ?? 0);
      o[j * 4 + i] = sum;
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

function mat4TranslateMM(x: number, y: number, z: number): Float32Array {
  return mat4Translate(x * SCALE, y * SCALE, z * SCALE);
}

/** Rotation around Z axis passing through mm (pxMm, pyMm, 0). */
function mat4RotZAtMM(angleRad: number, pxMm: number, pyMm: number): Float32Array {
  const cx = (pxMm - CENTER_X) * SCALE;
  const cy = (pyMm - CENTER_Y) * SCALE;
  const c = Math.cos(angleRad);
  const s = Math.sin(angleRad);
  const t1 = mat4Translate(cx, cy, 0);
  const r = mat4Identity();
  r[0] = c;
  r[1] = s;
  r[4] = -s;
  r[5] = c;
  const t2 = mat4Translate(-cx, -cy, 0);
  return mat4Mul(t1, mat4Mul(r, t2));
}

/** Build model matrix that maps local origin (0,0,0) in mm to (txMm, tyMm, tzMm) rotated by angleRad around Z. */
function mat4PlaceRotZMM(txMm: number, tyMm: number, tzMm: number, angleRad: number): Float32Array {
  const wx = (txMm - CENTER_X) * SCALE;
  const wy = (tyMm - CENTER_Y) * SCALE;
  const wz = (tzMm - CENTER_Z) * SCALE;
  const c = Math.cos(angleRad);
  const s = Math.sin(angleRad);
  const m = mat4Identity();
  m[0] = c;
  m[1] = s;
  m[4] = -s;
  m[5] = c;
  m[12] = wx;
  m[13] = wy;
  m[14] = wz;
  return m;
}

/** Build model matrix that maps local origin (0,0,0) in mm to (txMm, tyMm, tzMm) with scale (sx, sy, sz). */
function mat4PlaceScaleMM(txMm: number, tyMm: number, tzMm: number, sx: number, sy: number, sz: number): Float32Array {
  const wx = (txMm - CENTER_X) * SCALE;
  const wy = (tyMm - CENTER_Y) * SCALE;
  const wz = (tzMm - CENTER_Z) * SCALE;
  const m = mat4Identity();
  m[0] = sx;
  m[5] = sy;
  m[10] = sz;
  m[12] = wx;
  m[13] = wy;
  m[14] = wz;
  return m;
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

  constructor(localSpace = false) {
    this.localSpace = localSpace;
  }

  private toWorld(p: Vec3): Vec3 {
    return this.localSpace ? [p[0] * SCALE, p[1] * SCALE, p[2] * SCALE] : mmToWorld(p[0], p[1], p[2]);
  }

  addVert(p: Vec3, n: Vec3): number {
    const id = this.verts.length / 6;
    const wp = this.toWorld(p);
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
    this.addQuad(p100, p110, p111, p101, [1, 0, 0], [1, 0, 0], [1, 0, 0], [1, 0, 0]);
    this.addQuad(p001, p011, p010, p000, [-1, 0, 0], [-1, 0, 0], [-1, 0, 0], [-1, 0, 0]);
    this.addQuad(p010, p011, p111, p110, [0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0]);
    this.addQuad(p001, p000, p100, p101, [0, -1, 0], [0, -1, 0], [0, -1, 0], [0, -1, 0]);
    this.addQuad(p001, p101, p111, p011, [0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 0, 1]);
    this.addQuad(p100, p000, p010, p110, [0, 0, -1], [0, 0, -1], [0, 0, -1], [0, 0, -1]);
  }

  /** Extrude a 2D closed polygon in (x, y) plane along Z from z0..z1. */
  addExtrudeZ(z0: number, z1: number, poly: [number, number][], caps = true): void {
    const n = poly.length;
    if (n < 3) return;
    let cx = 0;
    let cy = 0;
    for (const p of poly) {
      cx += p[0];
      cy += p[1];
    }
    cx /= n;
    cy /= n;
    for (let i = 0; i < n; i++) {
      const p0 = poly[i]!;
      const p1 = poly[(i + 1) % n]!;
      const dx = p1[0] - p0[0];
      const dy = p1[1] - p0[1];
      const fn = norm3([dy, -dx, 0]);
      this.addQuad(
        [p0[0], p0[1], z0],
        [p1[0], p1[1], z0],
        [p1[0], p1[1], z1],
        [p0[0], p0[1], z1],
        fn,
        fn,
        fn,
        fn,
      );
      if (caps) {
        this.addTri([cx, cy, z0], [p1[0], p1[1], z0], [p0[0], p0[1], z0], [0, 0, -1], [0, 0, -1], [0, 0, -1]);
        this.addTri([cx, cy, z1], [p0[0], p0[1], z1], [p1[0], p1[1], z1], [0, 0, 1], [0, 0, 1], [0, 0, 1]);
      }
    }
  }

  /** Extrude a 2D closed polygon in (x, z) plane along Y from y0..y1 (rounded plates, base, flanges). */
  addExtrudeY(y0: number, y1: number, poly: [number, number][], caps = true): void {
    const n = poly.length;
    if (n < 3) return;
    let cx = 0;
    let cz = 0;
    for (const p of poly) {
      cx += p[0];
      cz += p[1];
    }
    cx /= n;
    cz /= n;
    for (let i = 0; i < n; i++) {
      const p0 = poly[i]!;
      const p1 = poly[(i + 1) % n]!;
      const dx = p1[0] - p0[0];
      const dz = p1[1] - p0[1];
      const fn = norm3([-dz, 0, dx]);
      this.addQuad(
        [p0[0], y0, p0[1]],
        [p0[0], y1, p0[1]],
        [p1[0], y1, p1[1]],
        [p1[0], y0, p1[1]],
        fn,
        fn,
        fn,
        fn,
      );
      if (caps) {
        this.addTri([cx, y0, cz], [p0[0], y0, p0[1]], [p1[0], y0, p1[1]], [0, -1, 0], [0, -1, 0], [0, -1, 0]);
        this.addTri([cx, y1, cz], [p1[0], y1, p1[1]], [p0[0], y1, p0[1]], [0, 1, 0], [0, 1, 0], [0, 1, 0]);
      }
    }
  }

  /** Hollow or solid cylinder along X axis. */
  addCylinderX(
    x0: number,
    x1: number,
    rOut: number,
    rIn = 0,
    segs = 36,
    cy = 0,
    cz = 0,
    caps = true,
  ): void {
    for (let s = 0; s < segs; s++) {
      const a0 = (s / segs) * Math.PI * 2;
      const a1 = ((s + 1) / segs) * Math.PI * 2;
      const c0 = Math.cos(a0);
      const s0 = Math.sin(a0);
      const c1 = Math.cos(a1);
      const s1 = Math.sin(a1);
      const n0: Vec3 = [0, c0, s0];
      const n1: Vec3 = [0, c1, s1];
      this.addQuad(
        [x0, cy + rOut * c0, cz + rOut * s0],
        [x0, cy + rOut * c1, cz + rOut * s1],
        [x1, cy + rOut * c1, cz + rOut * s1],
        [x1, cy + rOut * c0, cz + rOut * s0],
        n0,
        n1,
        n1,
        n0,
      );
      if (rIn > 0.01) {
        const ni0: Vec3 = [0, -c0, -s0];
        const ni1: Vec3 = [0, -c1, -s1];
        this.addQuad(
          [x1, cy + rIn * c0, cz + rIn * s0],
          [x1, cy + rIn * c1, cz + rIn * s1],
          [x0, cy + rIn * c1, cz + rIn * s1],
          [x0, cy + rIn * c0, cz + rIn * s0],
          ni0,
          ni1,
          ni1,
          ni0,
        );
      }
      if (caps) {
        if (rIn > 0.01) {
          this.addQuad(
            [x0, cy + rIn * c0, cz + rIn * s0],
            [x0, cy + rIn * c1, cz + rIn * s1],
            [x0, cy + rOut * c1, cz + rOut * s1],
            [x0, cy + rOut * c0, cz + rOut * s0],
            [-1, 0, 0],
            [-1, 0, 0],
            [-1, 0, 0],
            [-1, 0, 0],
          );
          this.addQuad(
            [x1, cy + rOut * c0, cz + rOut * s0],
            [x1, cy + rOut * c1, cz + rOut * s1],
            [x1, cy + rIn * c1, cz + rIn * s1],
            [x1, cy + rIn * c0, cz + rIn * s0],
            [1, 0, 0],
            [1, 0, 0],
            [1, 0, 0],
            [1, 0, 0],
          );
        } else {
          this.addTri(
            [x0, cy, cz],
            [x0, cy + rOut * c1, cz + rOut * s1],
            [x0, cy + rOut * c0, cz + rOut * s0],
            [-1, 0, 0],
            [-1, 0, 0],
            [-1, 0, 0],
          );
          this.addTri(
            [x1, cy, cz],
            [x1, cy + rOut * c0, cz + rOut * s0],
            [x1, cy + rOut * c1, cz + rOut * s1],
            [1, 0, 0],
            [1, 0, 0],
            [1, 0, 0],
          );
        }
      }
    }
  }

  /** Hollow or solid cylinder along Y axis. */
  addCylinderY(
    y0: number,
    y1: number,
    rOut: number,
    rIn = 0,
    segs = 36,
    cx = 0,
    cz = 0,
    caps = true,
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
        [cx + rOut * c0, y0, cz + rOut * s0],
        [cx + rOut * c0, y1, cz + rOut * s0],
        [cx + rOut * c1, y1, cz + rOut * s1],
        [cx + rOut * c1, y0, cz + rOut * s1],
        n0,
        n0,
        n1,
        n1,
      );
      if (rIn > 0.01) {
        const ni0: Vec3 = [-c0, 0, -s0];
        const ni1: Vec3 = [-c1, 0, -s1];
        this.addQuad(
          [cx + rIn * c0, y1, cz + rIn * s0],
          [cx + rIn * c0, y0, cz + rIn * s0],
          [cx + rIn * c1, y0, cz + rIn * s1],
          [cx + rIn * c1, y1, cz + rIn * s1],
          ni0,
          ni0,
          ni1,
          ni1,
        );
      }
      if (caps) {
        if (rIn > 0.01) {
          this.addQuad(
            [cx + rOut * c0, y0, cz + rOut * s0],
            [cx + rIn * c0, y0, cz + rIn * s0],
            [cx + rIn * c1, y0, cz + rIn * s1],
            [cx + rOut * c1, y0, cz + rOut * s1],
            [0, -1, 0],
            [0, -1, 0],
            [0, -1, 0],
            [0, -1, 0],
          );
          this.addQuad(
            [cx + rIn * c0, y1, cz + rIn * s0],
            [cx + rOut * c0, y1, cz + rOut * s0],
            [cx + rOut * c1, y1, cz + rOut * s1],
            [cx + rIn * c1, y1, cz + rIn * s1],
            [0, 1, 0],
            [0, 1, 0],
            [0, 1, 0],
            [0, 1, 0],
          );
        } else {
          this.addTri(
            [cx, y0, cz],
            [cx + rOut * c0, y0, cz + rOut * s0],
            [cx + rOut * c1, y0, cz + rOut * s1],
            [0, -1, 0],
            [0, -1, 0],
            [0, -1, 0],
          );
          this.addTri(
            [cx, y1, cz],
            [cx + rOut * c1, y1, cz + rOut * s1],
            [cx + rOut * c0, y1, cz + rOut * s0],
            [0, 1, 0],
            [0, 1, 0],
            [0, 1, 0],
          );
        }
      }
    }
  }

  /** Hollow or solid cylinder along Z axis. */
  addCylinderZ(
    z0: number,
    z1: number,
    rOut: number,
    rIn = 0,
    segs = 32,
    cx = 0,
    cy = 0,
    caps = true,
  ): void {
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
        [cx + rOut * c0, cy + rOut * s0, z0],
        [cx + rOut * c0, cy + rOut * s0, z1],
        [cx + rOut * c1, cy + rOut * s1, z1],
        [cx + rOut * c1, cy + rOut * s1, z0],
        n0,
        n0,
        n1,
        n1,
      );
      if (rIn > 0.01) {
        const ni0: Vec3 = [-c0, -s0, 0];
        const ni1: Vec3 = [-c1, -s1, 0];
        this.addQuad(
          [cx + rIn * c0, cy + rIn * s0, z1],
          [cx + rIn * c0, cy + rIn * s0, z0],
          [cx + rIn * c1, cy + rIn * s1, z0],
          [cx + rIn * c1, cy + rIn * s1, z1],
          ni0,
          ni0,
          ni1,
          ni1,
        );
      }
      if (caps) {
        if (rIn > 0.01) {
          this.addQuad(
            [cx + rIn * c0, cy + rIn * s0, z0],
            [cx + rOut * c0, cy + rOut * s0, z0],
            [cx + rOut * c1, cy + rOut * s1, z0],
            [cx + rIn * c1, cy + rIn * s1, z0],
            [0, 0, -1],
            [0, 0, -1],
            [0, 0, -1],
            [0, 0, -1],
          );
          this.addQuad(
            [cx + rOut * c0, cy + rOut * s0, z1],
            [cx + rIn * c0, cy + rIn * s0, z1],
            [cx + rIn * c1, cy + rIn * s1, z1],
            [cx + rOut * c1, cy + rOut * s1, z1],
            [0, 0, 1],
            [0, 0, 1],
            [0, 0, 1],
            [0, 0, 1],
          );
        } else {
          this.addTri(
            [cx, cy, z0],
            [cx + rOut * c0, cy + rOut * s0, z0],
            [cx + rOut * c1, cy + rOut * s1, z0],
            [0, 0, -1],
            [0, 0, -1],
            [0, 0, -1],
          );
          this.addTri(
            [cx, cy, z1],
            [cx + rOut * c1, cy + rOut * s1, z1],
            [cx + rOut * c0, cy + rOut * s0, z1],
            [0, 0, 1],
            [0, 0, 1],
            [0, 0, 1],
          );
        }
      }
    }
  }

  /** Cone/frustum along Y axis (for spirit burner shoulder & flame). */
  addFrustumY(y0: number, y1: number, r0: number, r1: number, segs = 28, cx = 0, cz = 0, caps = true): void {
    const dy = y1 - y0;
    const dr = r0 - r1;
    const len = Math.hypot(dy, dr) || 1;
    const ny = dr / len;
    const nr = dy / len;
    for (let s = 0; s < segs; s++) {
      const a0 = (s / segs) * Math.PI * 2;
      const a1 = ((s + 1) / segs) * Math.PI * 2;
      const c0 = Math.cos(a0);
      const s0 = Math.sin(a0);
      const c1 = Math.cos(a1);
      const s1 = Math.sin(a1);
      const n0: Vec3 = [nr * c0, ny, nr * s0];
      const n1: Vec3 = [nr * c1, ny, nr * s1];
      this.addQuad(
        [cx + r0 * c0, y0, cz + r0 * s0],
        [cx + r1 * c0, y1, cz + r1 * s0],
        [cx + r1 * c1, y1, cz + r1 * s1],
        [cx + r0 * c1, y0, cz + r0 * s1],
        n0,
        n0,
        n1,
        n1,
      );
      if (caps && r0 > 0.05) {
        this.addTri(
          [cx, y0, cz],
          [cx + r0 * c0, y0, cz + r0 * s0],
          [cx + r0 * c1, y0, cz + r0 * s1],
          [0, -1, 0],
          [0, -1, 0],
          [0, -1, 0],
        );
      }
      if (caps && r1 > 0.05) {
        this.addTri(
          [cx, y1, cz],
          [cx + r1 * c1, y1, cz + r1 * s1],
          [cx + r1 * c0, y1, cz + r1 * s0],
          [0, 1, 0],
          [0, 1, 0],
          [0, 1, 0],
        );
      }
    }
  }

  /** UV sphere for SKF 618/5 bearing balls & domed tips. */
  addSphere(cx: number, cy: number, cz: number, r: number, latSegs = 12, lonSegs = 18): void {
    for (let i = 0; i < latSegs; i++) {
      const t0 = (i / latSegs) * Math.PI;
      const t1 = ((i + 1) / latSegs) * Math.PI;
      const st0 = Math.sin(t0);
      const ct0 = Math.cos(t0);
      const st1 = Math.sin(t1);
      const ct1 = Math.cos(t1);
      for (let j = 0; j < lonSegs; j++) {
        const p0 = (j / lonSegs) * Math.PI * 2;
        const p1 = ((j + 1) / lonSegs) * Math.PI * 2;
        const cp0 = Math.cos(p0);
        const sp0 = Math.sin(p0);
        const cp1 = Math.cos(p1);
        const sp1 = Math.sin(p1);
        const n00: Vec3 = [ct0, st0 * cp0, st0 * sp0];
        const n01: Vec3 = [ct0, st0 * cp1, st0 * sp1];
        const n11: Vec3 = [ct1, st1 * cp1, st1 * sp1];
        const n10: Vec3 = [ct1, st1 * cp0, st1 * sp0];
        this.addQuad(
          [cx + r * n00[0], cy + r * n00[1], cz + r * n00[2]],
          [cx + r * n01[0], cy + r * n01[1], cz + r * n01[2]],
          [cx + r * n11[0], cy + r * n11[1], cz + r * n11[2]],
          [cx + r * n10[0], cy + r * n10[1], cz + r * n10[2]],
          n00,
          n01,
          n11,
          n10,
        );
      }
    }
  }

  /** DIN 912 socket head cap screw along Y (pointing down). */
  addSocketScrewY(cx: number, yTop: number, cz: number, rHead: number, hHead: number, rShank: number, hShank: number): void {
    this.addCylinderY(yTop - hHead, yTop, rHead, 0, 18, cx, cz, true);
    this.addCylinderY(yTop - hHead - 0.15, yTop + 0.08, rHead * 0.56, 0, 6, cx, cz, true);
    if (hShank > 0) this.addCylinderY(yTop - hHead - hShank, yTop - hHead, rShank, 0, 12, cx, cz, false);
  }

  /** DIN 912 socket head cap screw along X (pointing left). */
  addSocketScrewX(xHeadRight: number, cy: number, cz: number, rHead: number, hHead: number): void {
    this.addCylinderX(xHeadRight - hHead, xHeadRight, rHead, 0, 18, cy, cz, true);
    this.addCylinderX(xHeadRight - 0.1, xHeadRight + 0.08, rHead * 0.56, 0, 6, cy, cz, true);
  }

  /** DIN 912 socket head cap screw along Z (pointing +Z). */
  addSocketScrewZ(cx: number, cy: number, zFront: number, rHead: number, hHead: number): void {
    this.addCylinderZ(zFront - hHead, zFront, rHead, 0, 18, cx, cy, true);
    this.addCylinderZ(zFront - 0.1, zFront + 0.08, rHead * 0.56, 0, 6, cx, cy, true);
  }
}

function roundedRectPoly(x0: number, y0: number, x1: number, y1: number, r: number, cornerSegs = 6): [number, number][] {
  const rr = Math.min(r, (x1 - x0) * 0.45, (y1 - y0) * 0.45);
  const corners: [number, number, number, number][] = [
    [x1 - rr, y1 - rr, 0, 90],
    [x0 + rr, y1 - rr, 90, 180],
    [x0 + rr, y0 + rr, 180, 270],
    [x1 - rr, y0 + rr, 270, 360],
  ];
  const pts: [number, number][] = [];
  for (const [cx, cy, a0, a1] of corners) {
    for (let i = 0; i <= cornerSegs; i++) {
      const a = ((a0 + ((a1 - a0) * i) / cornerSegs) * Math.PI) / 180;
      pts.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]);
    }
  }
  return pts;
}

function counterweightPoly(rCounter: number, rPin: number, lobeHalfDeg = 72): [number, number][] {
  // Local coords around (0, 0) crank axis; crank pin is along (+rPin, 0), counterweight lobe along (-rCounter, 0).
  const pts: [number, number][] = [];
  const steps = 16;
  for (let i = 0; i <= steps; i++) {
    const a = ((180 - lobeHalfDeg + (2 * lobeHalfDeg * i) / steps) * Math.PI) / 180;
    pts.push([rCounter * Math.cos(a), rCounter * Math.sin(a)]);
  }
  // Smooth taper to crank pin boss
  for (let i = 0; i <= 10; i++) {
    const a = ((-90 + (180 * i) / 10) * Math.PI) / 180;
    pts.push([R_CRANK + rPin * Math.cos(a), rPin * Math.sin(a)]);
  }
  return pts;
}

function flywheelSectorAngles(): number[] {
  const rInner = 14.5;
  const rOuter = 40.0;
  const rPCD = 30.0;
  const halfSec = Math.PI / 6; // ±30°
  const samples = 24;
  const angles: number[] = [];
  for (let i = 0; i < samples; i++) {
    angles.push((i / samples) * Math.PI * 2);
  }
  const corners: [number, number][] = [
    [rOuter * Math.cos(-halfSec), rOuter * Math.sin(-halfSec)],
    [rOuter * Math.cos(halfSec), rOuter * Math.sin(halfSec)],
    [rInner * Math.cos(halfSec), rInner * Math.sin(halfSec)],
    [rInner * Math.cos(-halfSec), rInner * Math.sin(-halfSec)],
  ];
  for (const [cx, cy] of corners) {
    let a = Math.atan2(cy, cx - rPCD);
    if (a < 0) a += Math.PI * 2;
    angles.push(a);
  }
  angles.sort((a, b) => a - b);
  // Deduplicate very close angles
  const dedup: number[] = [];
  for (const a of angles) {
    if (dedup.length === 0 || Math.abs(a - dedup[dedup.length - 1]!) > 1e-4) {
      dedup.push(a);
    }
  }
  if (dedup.length > 1 && Math.abs(dedup[0]! + Math.PI * 2 - dedup[dedup.length - 1]!) <= 1e-4) {
    dedup.pop();
  }
  return dedup;
}

/** Exact ray-sector intersection from hole center (rPCD, 0) in local sector frame. */
function flywheelSectorBound(phi: number, rInner: number, rOuter: number, rPCD: number): [number, number] {
  const dx = Math.cos(phi);
  const dy = Math.sin(phi);
  const tan30 = Math.tan(Math.PI / 6);
  let bestT = Infinity;

  // Circle r = rOuter: (rPCD + t*dx)^2 + (t*dy)^2 = rOuter^2
  {
    const b = 2 * rPCD * dx;
    const c = rPCD * rPCD - rOuter * rOuter;
    const disc = b * b - 4 * c;
    if (disc >= 0) {
      const t = (-b + Math.sqrt(disc)) * 0.5;
      if (t > 1e-5 && t < bestT) bestT = t;
    }
  }
  // Circle r = rInner (only the closer intersection along the ray when hitting inner arc)
  {
    const b = 2 * rPCD * dx;
    const c = rPCD * rPCD - rInner * rInner;
    const disc = b * b - 4 * c;
    if (disc >= 0) {
      const sq = Math.sqrt(disc);
      const t1 = (-b - sq) * 0.5;
      const t2 = (-b + sq) * 0.5;
      if (t1 > 1e-5 && t1 < bestT) bestT = t1;
      else if (t2 > 1e-5 && t2 < bestT) bestT = t2;
    }
  }
  // Upper sector ray y = +tan30 * x
  {
    const denom = dy - tan30 * dx;
    if (Math.abs(denom) > 1e-7) {
      const t = (tan30 * rPCD) / denom;
      if (t > 1e-5 && t < bestT) {
        const px = rPCD + t * dx;
        if (px > 0) bestT = t;
      }
    }
  }
  // Lower sector ray y = -tan30 * x
  {
    const denom = dy + tan30 * dx;
    if (Math.abs(denom) > 1e-7) {
      const t = (-tan30 * rPCD) / denom;
      if (t > 1e-5 && t < bestT) {
        const px = rPCD + t * dx;
        if (px > 0) bestT = t;
      }
    }
  }
  return [rPCD + bestT * dx, bestT * dy];
}

/** Add a closed-manifold recessed Ø80 crimson flywheel web with 6× Ø15 circular holes on Ø60 PCD. */
function addFlywheelRecessedWeb(mb: MeshBuilder, z0: number, z1: number): void {
  const rInner = 14.5;
  const rOuter = 40.0;
  const rPCD = 30.0;
  const rHole = 7.5;
  const phis = flywheelSectorAngles();
  const n = phis.length;

  for (let sec = 0; sec < 6; sec++) {
    const aSec = (sec / 6) * Math.PI * 2;
    const cs = Math.cos(aSec);
    const sn = Math.sin(aSec);
    const rot = (lx: number, ly: number, z: number): Vec3 => [
      lx * cs - ly * sn,
      lx * sn + ly * cs,
      z,
    ];

    for (let i = 0; i < n; i++) {
      const p0 = phis[i]!;
      const p1 = phis[(i + 1) % n]!;

      const hx0 = rPCD + rHole * Math.cos(p0);
      const hy0 = rHole * Math.sin(p0);
      const hx1 = rPCD + rHole * Math.cos(p1);
      const hy1 = rHole * Math.sin(p1);

      const [bx0, by0] = flywheelSectorBound(p0, rInner, rOuter, rPCD);
      const [bx1, by1] = flywheelSectorBound(p1, rInner, rOuter, rPCD);

      // Front face (z = z1, outward CCW normal +Z)
      mb.addQuad(
        rot(hx0, hy0, z1),
        rot(bx0, by0, z1),
        rot(bx1, by1, z1),
        rot(hx1, hy1, z1),
        [0, 0, 1],
        [0, 0, 1],
        [0, 0, 1],
        [0, 0, 1],
      );
      // Back face (z = z0, outward CCW normal -Z)
      mb.addQuad(
        rot(hx0, hy0, z0),
        rot(hx1, hy1, z0),
        rot(bx1, by1, z0),
        rot(bx0, by0, z0),
        [0, 0, -1],
        [0, 0, -1],
        [0, 0, -1],
        [0, 0, -1],
      );
      // Hole inner wall (normal pointing inward toward hole center, outward CCW)
      const n0 = rot(-Math.cos(p0), -Math.sin(p0), 0);
      const n1 = rot(-Math.cos(p1), -Math.sin(p1), 0);
      mb.addQuad(
        rot(hx0, hy0, z0),
        rot(hx0, hy0, z1),
        rot(hx1, hy1, z1),
        rot(hx1, hy1, z0),
        n0,
        n0,
        n1,
        n1,
      );
    }
  }
}

/** Add a flat machined steel plate in the (Y, Z) plane extruded along X (x0..x1) with a centered circular through-bore. */
function addHoletPlateX(
  mb: MeshBuilder,
  x0: number,
  x1: number,
  yMin: number,
  yMax: number,
  zMin: number,
  zMax: number,
  cy: number,
  cz: number,
  rBore: number,
  segs = 32,
): void {
  const outerCorners: [number, number][] = [
    [yMax, zMax],
    [yMin, zMax],
    [yMin, zMin],
    [yMax, zMin],
  ];
  const phis: number[] = [];
  for (let i = 0; i < segs; i++) phis.push((i / segs) * Math.PI * 2);
  for (const [oy, oz] of outerCorners) {
    let a = Math.atan2(oz - cz, oy - cy);
    if (a < 0) a += Math.PI * 2;
    phis.push(a);
  }
  phis.sort((a, b) => a - b);
  const angles: number[] = [];
  for (const a of phis) {
    if (angles.length === 0 || Math.abs(a - angles[angles.length - 1]!) > 1e-4) angles.push(a);
  }
  if (angles.length > 1 && Math.abs(angles[0]! + Math.PI * 2 - angles[angles.length - 1]!) <= 1e-4) {
    angles.pop();
  }

  const bound = (phi: number): [number, number] => {
    const dy = Math.cos(phi);
    const dz = Math.sin(phi);
    let bestT = Infinity;
    if (Math.abs(dy) > 1e-7) {
      const t = dy > 0 ? (yMax - cy) / dy : (yMin - cy) / dy;
      if (t > 0 && t < bestT) bestT = t;
    }
    if (Math.abs(dz) > 1e-7) {
      const t = dz > 0 ? (zMax - cz) / dz : (zMin - cz) / dz;
      if (t > 0 && t < bestT) bestT = t;
    }
    return [cy + bestT * dy, cz + bestT * dz];
  };

  const n = angles.length;
  for (let i = 0; i < n; i++) {
    const a0 = angles[i]!;
    const a1 = angles[(i + 1) % n]!;
    const iy0 = cy + rBore * Math.cos(a0);
    const iz0 = cz + rBore * Math.sin(a0);
    const iy1 = cy + rHoleSafe(rBore) * Math.cos(a1);
    const iz1 = cz + rHoleSafe(rBore) * Math.sin(a1);
    const [oy0, oz0] = bound(a0);
    const [oy1, oz1] = bound(a1);

    // +X face
    mb.addQuad([x1, iy0, iz0], [x1, oy0, oz0], [x1, oy1, oz1], [x1, iy1, iz1], [1, 0, 0], [1, 0, 0], [1, 0, 0], [1, 0, 0]);
    // -X face
    mb.addQuad([x0, iy0, iz0], [x0, iy1, iz1], [x0, oy1, oz1], [x0, oy0, oz0], [-1, 0, 0], [-1, 0, 0], [-1, 0, 0], [-1, 0, 0]);
    // Inner bore wall (normals inward toward axis)
    const n0: Vec3 = [0, -Math.cos(a0), -Math.sin(a0)];
    const n1: Vec3 = [0, -Math.cos(a1), -Math.sin(a1)];
    mb.addQuad([x0, iy0, iz0], [x1, iy0, iz0], [x1, iy1, iz1], [x0, iy1, iz1], n0, n0, n1, n1);
    // Outer wall
    const dOutY = oy1 - oy0;
    const dOutZ = oz1 - oz0;
    const on = norm3([0, dOutZ, -dOutY]);
    mb.addQuad([x0, oy0, oz0], [x0, oy1, oz1], [x1, oy1, oz1], [x1, oy0, oz0], on, on, on, on);
  }
}

function rHoleSafe(r: number): number {
  return r;
}

// ---------- GPU Drawable ----------
type GroupName =
  | "bench"
  | "base"
  | "packings"
  | "column"
  | "power_cyl"
  | "support_bracket"
  | "bearing_support"
  | "bearing_skf"
  | "crank_rot"
  | "flywheel"
  | "power_piston"
  | "crank_rod"
  | "crosshead"
  | "slide_block"
  | "displacer"
  | "heat_cyl_cold"
  | "heat_cyl_hot"
  | "cyl_cover"
  | "bolts_heat";

interface DrawItem {
  vao: WebGLVertexArrayObject;
  vbo: WebGLBuffer;
  ebo: WebGLBuffer;
  count: number;
  mat: MatDef;
  group: GroupName;
  canCut: boolean;
  isEnv?: boolean;
  emissive?: boolean;
}

function uploadMesh(
  g: WebGL2RenderingContext,
  mb: MeshBuilder,
  mat: MatDef,
  group: GroupName,
  opts?: { canCut?: boolean; isEnv?: boolean; emissive?: boolean },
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
    canCut: opts?.canCut ?? false,
    isEnv: opts?.isEnv,
    emissive: opts?.emissive,
  };
}

// ---------- Build Complete Stirling Engine + Machine-Shop Workshop Scene ----------
function buildStirlingScene(g: WebGL2RenderingContext): { items: DrawItem[] } {
  const items: DrawItem[] = [];

  // --- Shared 3D Industrial Machine-Shop Workshop + T-Slot Steel Machinist Bench ---
  // benchTopY = 0 aligns flush with Base (1) bottom (y = 0 mm).
  {
    const workshopParts = buildWorkshopParts({
      benchTopY: 0,
      benchWidthX: 520,
      benchDepthZ: 340,
      benchCenterX: -20,
      benchFrontZ: 170,
      floorY: FLOOR_Y_MM,
      includeVise: false,
      includeTools: false,
    });
    for (const wp of workshopParts) {
      const mb = new MeshBuilder();
      const p = wp.p;
      if (wp.kind === "box") {
        mb.addBox(p[0]!, p[1]!, p[2]!, p[3]!, p[4]!, p[5]!);
      } else if (wp.kind === "cylX") {
        mb.addCylinderX(p[0]!, p[1]!, p[2]!, p[3]!, p[6] ?? 24, p[4]!, p[5]!, true);
      } else if (wp.kind === "cylY") {
        mb.addCylinderY(p[0]!, p[1]!, p[2]!, p[3]!, p[6] ?? 24, p[4]!, p[5]!, true);
      } else if (wp.kind === "cylZ") {
        mb.addCylinderZ(p[0]!, p[1]!, p[2]!, p[3]!, p[6] ?? 24, p[4]!, p[5]!, true);
      }
      const matDef: MatDef = {
        col: wp.mat.col,
        metal: wp.mat.metal,
        rough: wp.mat.rough,
        pattern: wp.mat.pattern,
        cutTint: wp.mat.col,
      };
      items.push(uploadMesh(g, mb, matDef, "bench", { isEnv: true, emissive: wp.emissive }));
    }
  }

  // --- Step 1: Base (1, clean olive-green rounded rectangular plate — no fabricated datum pad or corner bolts) ---
  {
    const base = new MeshBuilder();
    base.addExtrudeY(0, 10, roundedRectPoly(-58, -40, 44, 40, 9, 6));
    items.push(uploadMesh(g, base, MAT.oliveEnamel, "base"));

    // Rubber packings (4, 5)
    const pack = new MeshBuilder();
    pack.addCylinderY(9.8, 10.6, 26.8, 13.0, 36, 0, 0, true); // Circular Cylinder packing (5)
    pack.addCylinderY(10.0, 11.0, 5.6, 2.8, 18, -43, 0, true); // Air channel packing lower (4)
    items.push(uploadMesh(g, pack, MAT.rubber, "packings"));
  }

  // --- Step 2: Standard Column (2) & Vertical Power Cylinder (3) ---
  {
    const col = new MeshBuilder();
    // Standard (2) lower column rising cleanly from base (y = 10.0) up to heat-cylinder centerline
    col.addBox(-46.0, 10.0, -28.0, -38.0, 46.0, 28.0);
    // Standard (2) upper mounting plate extending vertically past Y_CRANK + 28 mm (y = 102.5 mm)
    // with a clean circular through-bore centered on the displacer shaft axis (Y_CRANK = 74, Z = 0)
    addHoletPlateX(col, -46.0, -38.0, 46.0, Y_CRANK + 28.5, -28.0, 28.0, Y_CRANK, 0, 5.6, 36);
    // 4 bolt bosses on Standard (2) matching heat-cylinder cover screws (22) at 45°/135°/225°/315°
    for (let i = 0; i < 4; i++) {
      const a = ((45 + i * 90) * Math.PI) / 180;
      const by = Y_CRANK + 22.0 * Math.cos(a);
      const bz = 22.0 * Math.sin(a);
      col.addCylinderX(-46.6, -37.4, 5.2, 2.8, 18, by, bz, true);
    }
    // Air channel bridge from column base directly into bottom of vertical power cylinder
    col.addBox(-46.0, 10.0, -9.0, -12.0, 21.0, 9.0);
    // Column base foot flange
    col.addBox(-52.0, 10.0, -26.0, -34.0, 15.0, 26.0);
    // Vertical Power Cylinder (3) outer barrel + CIRCULAR bottom mounting flange
    col.addCylinderY(10.0, 16.0, 26.5, 13.0, 42, 0, 0, true);
    col.addCylinderY(16.0, 49.5, 18.8, 13.2, 42, 0, 0, true);
    items.push(uploadMesh(g, col, MAT.oliveEnamel, "column", { canCut: true }));

    // Bright machined steel top collar, honed bore liner & spring washers (10) on vertical Power Cylinder (3)
    const powMach = new MeshBuilder();
    powMach.addCylinderY(49.5, 53.0, 19.6, 13.0, 42, 0, 0, true);
    powMach.addCylinderY(10.0, 49.5, 13.4, 12.95, 42, 0, 0, false);
    // 4× Spring washers (10) under circular Power Cylinder flange bolts at 0°/90°/180°/270°
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const bx = 22.2 * Math.cos(a);
      const bz = 22.2 * Math.sin(a);
      powMach.addCylinderY(16.0, 17.2, 4.6, 2.7, 18, bx, bz, true);
    }
    items.push(uploadMesh(g, powMach, MAT.machinedSteel, "power_cyl", { canCut: true }));

    // 4× DIN 912 M6×16 cap screws (11) at 0°/90°/180°/270° & DIN 913 plug (30)
    const bolts = new MeshBuilder();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const bx = 22.2 * Math.cos(a);
      const bz = 22.2 * Math.sin(a);
      bolts.addSocketScrewY(bx, 22.4, bz, 3.6, 5.2, 0, 0);
    }
    bolts.addSocketScrewX(-46.8, 15.5, 0, 3.6, 2.2); // DIN 913 plug screw (30)
    items.push(uploadMesh(g, bolts, MAT.boltBlack, "power_cyl"));
  }

  // --- Step 3: Horizontal Cantilevered Support Bracket (6), Brass Bearing Support (15), SKF 618/5 (35) & Circlip (36) ---
  {
    const sup = new MeshBuilder();
    // Horizontal cantilevered olive-green bracket bolted to Standard (2) at crank height (y = 74 mm),
    // clearing counterweights (z >= -15.5), brass cover (r=25.5), and flywheel (z <= -39.5)!
    sup.addBox(-46.0, 63.0, -32.0, -16.5, 85.0, -24.0);
    // Rear mounting flange bolted directly onto Standard (2)'s -Z edge (z = -28)
    sup.addBox(-46.5, 58.0, -33.0, -37.5, 90.0, -23.0);
    // Horizontal stiffening rib along cantilevered arm
    sup.addBox(-38.0, 71.0, -34.0, -16.5, 77.0, -31.8);
    items.push(uploadMesh(g, sup, MAT.oliveEnamel, "support_bracket"));

    // 2× DIN 912 bolts clamping cantilevered bracket (6) to Standard (2)
    const supBolts = new MeshBuilder();
    for (const by of [62.0, 86.0]) {
      supBolts.addSocketScrewZ(-42.0, by, -34.8, 2.6, 2.0);
    }
    items.push(uploadMesh(g, supBolts, MAT.boltBlack, "support_bracket"));

    // Brass Bearing Support (15) — soft yellow brass
    const brgSup = new MeshBuilder();
    brgSup.addCylinderZ(-36, -20, 15.5, 9.5, 36, 0, Y_CRANK, true);
    brgSup.addBox(-17, 63, -33, 17, 85, -24);
    items.push(uploadMesh(g, brgSup, MAT.brass, "bearing_support"));

    // 4× DIN 912 M4×12 cap screws (16)
    const brgBolts = new MeshBuilder();
    for (const bx of [-12.5, 12.5]) {
      for (const by of [67.0, 81.0]) {
        brgBolts.addSocketScrewZ(bx, by, -35.8, 2.6, 2.6);
      }
    }
    items.push(uploadMesh(g, brgBolts, MAT.boltBlack, "bearing_support"));

    // SKF 618/5 Ball Bearing (35) — chrome steel rings + balls
    const skf = new MeshBuilder();
    skf.addCylinderZ(-35, -25, 9.5, 7.6, 32, 0, Y_CRANK, true);
    skf.addCylinderZ(-35, -25, 5.4, 3.8, 28, 0, Y_CRANK, true);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      skf.addSphere(6.5 * Math.cos(a), Y_CRANK + 6.5 * Math.sin(a), -30, 1.35, 8, 12);
    }
    items.push(uploadMesh(g, skf, MAT.chromeBearing, "bearing_skf"));

    // Circlip (36) — dark spring-steel snap ring retaining shaft/bearing at rear face
    const clip = new MeshBuilder();
    const clipSegs = 28;
    const rOutClip = 5.4;
    const rInClip = 3.7;
    const zClip0 = -36.1;
    const zClip1 = -35.2;
    for (let s = 0; s < clipSegs; s++) {
      const a0 = 0.28 + (s / clipSegs) * (Math.PI * 2 - 0.56);
      const a1 = 0.28 + ((s + 1) / clipSegs) * (Math.PI * 2 - 0.56);
      const c0 = Math.cos(a0);
      const s0 = Math.sin(a0);
      const c1 = Math.cos(a1);
      const s1 = Math.sin(a1);
      const n0: Vec3 = [c0, s0, 0];
      const n1: Vec3 = [c1, s1, 0];
      clip.addQuad(
        [rOutClip * c0, Y_CRANK + rOutClip * s0, zClip0],
        [rOutClip * c0, Y_CRANK + rOutClip * s0, zClip1],
        [rOutClip * c1, Y_CRANK + rOutClip * s1, zClip1],
        [rOutClip * c1, Y_CRANK + rOutClip * s1, zClip0],
        n0, n0, n1, n1,
      );
      clip.addQuad(
        [rInClip * c0, Y_CRANK + rInClip * s0, zClip1],
        [rInClip * c0, Y_CRANK + rInClip * s0, zClip0],
        [rInClip * c1, Y_CRANK + rInClip * s1, zClip0],
        [rInClip * c1, Y_CRANK + rInClip * s1, zClip1],
        [-c0, -s0, 0], [-c0, -s0, 0], [-c1, -s1, 0], [-c1, -s1, 0],
      );
      clip.addQuad(
        [rOutClip * c0, Y_CRANK + rOutClip * s0, zClip0],
        [rInClip * c0, Y_CRANK + rInClip * s0, zClip0],
        [rInClip * c1, Y_CRANK + rInClip * s1, zClip0],
        [rOutClip * c1, Y_CRANK + rOutClip * s1, zClip0],
        [0, 0, -1], [0, 0, -1], [0, 0, -1], [0, 0, -1],
      );
      clip.addQuad(
        [rInClip * c0, Y_CRANK + rInClip * s0, zClip1],
        [rOutClip * c0, Y_CRANK + rOutClip * s0, zClip1],
        [rOutClip * c1, Y_CRANK + rOutClip * s1, zClip1],
        [rInClip * c1, Y_CRANK + rInClip * s1, zClip1],
        [0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 0, 1],
      );
    }
    items.push(uploadMesh(g, clip, MAT.boltBlack, "bearing_skf"));
  }

  // --- Step 4: Crankshaft (24), Flywheelshaft (27), Counterweights A/B (25, 26), Flywheel (28) ---
  {
    // Local space centered at crank axis (0, Y_CRANK, 0) so mat4PlaceRotZMM rotates cleanly!
    const cw = new MeshBuilder(true);
    const poly = counterweightPoly(22.0, 6.2, 68);
    // Counterweight B (25, rear) & Counterweight A (26, front)
    cw.addExtrudeZ(-15.5, -7.8, poly, true);
    cw.addExtrudeZ(7.8, 15.5, poly, true);
    items.push(uploadMesh(g, cw, MAT.counterweightSteel, "crank_rot"));

    const crankPin = new MeshBuilder(true);
    // Main shaft & Flywheelshaft (27) extending back through SKF bearing into Ø110×20 flywheel hub
    crankPin.addCylinderZ(-62.0, -14.5, 3.8, 0, 24, 0, 0, true);
    // Front stub shaft (24)
    crankPin.addCylinderZ(14.5, 21.0, 3.8, 0, 24, 0, 0, true);
    // Crank pin spanning both counterweights at local (+R_CRANK, 0)
    crankPin.addCylinderZ(-15.8, 15.8, 3.6, 0, 24, R_CRANK, 0, true);
    items.push(uploadMesh(g, crankPin, MAT.mirrorSteel, "crank_rot"));

    // Flywheel (28) — Ø110 × 20 mm CNC-turned steel outer rim + closed-manifold recessed Ø80 crimson web
    // containing 6× Ø15 circular lightening holes on Ø60 PCD (zero z-fighting, outward CCW normals!)
    const fwRed = new MeshBuilder(true);
    fwRed.addCylinderZ(-58.5, -40.5, 14.5, 3.8, 36, 0, 0, true); // Central crimson hub
    addFlywheelRecessedWeb(fwRed, -53.5, -45.5); // Recessed Ø80 web with 6× Ø15 holes on Ø60 PCD
    items.push(uploadMesh(g, fwRed, MAT.flywheelRed, "flywheel"));

    const fwRim = new MeshBuilder(true);
    fwRim.addCylinderZ(-59.5, -39.5, 55.0, 40.0, 64, 0, 0, true); // Ø110 × 20 mm machined steel rim
    // Polished front hub nut & washer (clears Bearing Support at z = -36.0)
    fwRim.addCylinderZ(-39.5, -37.2, 7.2, 3.8, 24, 0, 0, true);
    items.push(uploadMesh(g, fwRim, MAT.flywheelRim, "flywheel"));

    // Set screws (29) locking flywheel hub & counterweight onto shaft
    const setScrews = new MeshBuilder(true);
    setScrews.addSocketScrewX(14.8, 0, -49.5, 2.1, 2.0); // Flywheel hub set screw (29)
    setScrews.addSocketScrewX(-12.8, 0, -49.5, 2.1, 2.0); // Counterweight/opposite hub set screw (29)
    items.push(uploadMesh(g, setScrews, MAT.boltBlack, "flywheel"));
  }

  // --- Step 5: Vertical Power Piston (31) & Copper Crankrod (33) ---
  {
    // Local origin = wrist pin (0, 0, 0)
    const piston = new MeshBuilder(true);
    piston.addCylinderY(-10.0, 6.0, 12.85, 0, 40, 0, 0, true);
    // Machined piston ring grooves
    piston.addCylinderY(2.2, 3.2, 12.95, 12.2, 40, 0, 0, true);
    piston.addCylinderY(-0.5, 0.5, 12.95, 12.2, 40, 0, 0, true);
    // Piston Pin (32)
    piston.addCylinderZ(-11.2, 11.2, 3.2, 0, 20, 0, 0, true);
    items.push(uploadMesh(g, piston, MAT.mirrorSteel, "power_piston"));

    // Copper Crankrod (33) in local space: big end at (0, 0), small end at (0, -L_ROD)
    const rod = new MeshBuilder(true);
    // Big end eye (z = -6.8..-0.6)
    rod.addCylinderZ(-6.8, -0.6, 7.2, 3.6, 28, 0, 0, true);
    // Small end eye at (0, -L_ROD)
    rod.addCylinderZ(-6.2, -1.2, 5.6, 3.1, 24, 0, -L_ROD, true);
    // Sculpted tapered connecting rod web
    const webPoly: [number, number][] = [
      [-4.2, 0],
      [-2.8, -L_ROD],
      [2.8, -L_ROD],
      [4.2, 0],
    ];
    rod.addExtrudeZ(-5.6, -1.8, webPoly, true);
    items.push(uploadMesh(g, rod, MAT.copper, "crank_rod"));
  }

  // --- Step 6: Brass Crosshead (21), PVC-U Slide (23), Copper Displacer Piston (17–20, Ø35 mm) ---
  {
    // Crosshead local origin = (0, 0, 0) at crank axis height Y_CRANK when x_disp = 0
    const ch = new MeshBuilder(true);
    // Vertical slotted yoke frame capturing the PVC-U slide vertically (stroke ±11.5 mm, slide ±4.8 mm -> ±16.3 mm)
    ch.addBox(-8.2, -20.0, 0.6, -4.4, 20.0, 6.8);
    ch.addBox(4.4, -20.0, 0.6, 8.2, 20.0, 6.8);
    ch.addBox(-8.2, 17.0, 0.6, 8.2, 20.0, 6.8);
    ch.addBox(-8.2, -20.0, 0.6, 8.2, -17.0, 6.8);
    // Stepped transition collar seamlessly joining yoke frame (z = 0.6..6.8) to centered neck boss (z = 0)
    ch.addBox(-10.6, -6.4, -3.6, -8.2, 6.4, 6.8);
    // Horizontal neck boss cleanly centered on displacer axis (cy = 0, cz = 0), clearing cover bushing at LDC
    ch.addCylinderX(-19.0, -8.2, 5.6, 0, 24, 0, 0, true);
    items.push(uploadMesh(g, ch, MAT.brass, "crosshead"));

    // PVC-U Slide block (23) — slides vertically inside Crosshead slot! Local origin = crank pin!
    const slide = new MeshBuilder(true);
    slide.addBox(-4.35, -4.8, 0.8, 4.35, 4.8, 6.6);
    items.push(uploadMesh(g, slide, MAT.pvcSlide, "slide_block"));

    // Copper Displacer Piston (17–20: Tube, Exhaust, Shaft, Head) — scaled to Ø35 mm (rOut = 17.5 mm)
    const disp = new MeshBuilder(true);
    // Long copper/steel shaft (19) continuously linking crosshead (-19) into displacer (-80)
    disp.addCylinderX(-82.0, -18.0, 2.9, 0, 20, 0, 0, true);
    // Displacer Exhaust Hub (18)
    disp.addCylinderX(-86.0, -79.0, 16.8, 0, 36, 0, 0, true);
    // Thin-wall copper displacer tube (17) — Ø35 mm
    disp.addCylinderX(-131.0, -86.0, 17.5, 15.6, 42, 0, 0, true);
    // Displacer Head cap (20) — Ø35 mm
    disp.addCylinderX(-134.5, -130.5, 17.5, 0, 38, 0, 0, true);
    items.push(uploadMesh(g, disp, MAT.copper, "displacer"));
  }

  // --- Step 7: Finned Blackened Stainless Heat Exchange Cylinder (13), Cylinderhead (14), Brass Cover (12), Bolts ---
  {
    // Cold right half (13, x = -99..-46 mm) — UNIFORM blackened stainless steel with 7 cooling fins (Ø64) + 1 thicker bolted mounting flange!
    const cold = new MeshBuilder();
    cold.addCylinderX(-99.0, -46.0, 21.5, 19.0, 48, Y_CRANK, 0, true);
    const finCount = 7;
    for (let i = 0; i < finCount; i++) {
      const fx = -96.5 + i * 6.4;
      cold.addCylinderX(fx, fx + 2.0, 32.0, 21.4, 48, Y_CRANK, 0, true);
    }
    // 1 thicker bolted mounting flange against Standard (2) at x = -46.0
    cold.addCylinderX(-51.5, -46.0, 28.0, 21.4, 48, Y_CRANK, 0, true);
    items.push(uploadMesh(g, cold, MAT.stainlessHot, "heat_cyl_cold", { canCut: true }));

    // Hot left half (14, x = -155.5..-99 mm) — uniform dark blackened stainless steel with subtle thermal glow!
    const hot = new MeshBuilder();
    hot.addCylinderX(-151.0, -99.0, 21.6, 19.0, 48, Y_CRANK, 0, true);
    hot.addCylinderX(-154.5, -151.0, 21.8, 0, 48, Y_CRANK, 0, true); // End cap face
    // Chamfered tip lip
    hot.addCylinderX(-155.5, -154.5, 19.5, 0, 40, Y_CRANK, 0, true);
    items.push(uploadMesh(g, hot, MAT.stainlessHot, "heat_cyl_hot", { canCut: true }));

    // Brass Cylinder Cover (12) bolted cleanly to RIGHT face of Standard (2) (x = -38.0..-33.5)
    const cover = new MeshBuilder();
    cover.addCylinderX(-38.0, -33.5, 25.5, 3.2, 42, Y_CRANK, 0, true);
    cover.addCylinderX(-33.5, -31.5, 8.8, 3.1, 28, Y_CRANK, 0, true); // Shaft guide bushing boss (clears crosshead at -30.5)
    items.push(uploadMesh(g, cover, MAT.brass, "cyl_cover", { canCut: true }));

    // 4× Spring washers (10) & 4× DIN 912 M6×25 cap screws (22) fastening Brass Cover
    const hWash = new MeshBuilder();
    const hBolts = new MeshBuilder();
    for (let i = 0; i < 4; i++) {
      const a = ((45 + i * 90) * Math.PI) / 180;
      const by = Y_CRANK + 22.0 * Math.cos(a);
      const bz = 22.0 * Math.sin(a);
      hWash.addCylinderX(-33.5, -32.4, 4.6, 2.7, 18, by, bz, true);
      hBolts.addSocketScrewX(-28.4, by, bz, 3.6, 4.0);
    }
    items.push(uploadMesh(g, hWash, MAT.machinedSteel, "bolts_heat"));
    items.push(uploadMesh(g, hBolts, MAT.boltBlack, "bolts_heat"));
  }

  return { items };
}

// ---------- Shaders (True Linear-Space WebGL2 PBR + Machine-Shop IBL) ----------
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
uniform float uSectionCut;
uniform float uHeatGlow;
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
  if (uSectionCut > 0.5 && vLocal.z > 0.045) {
    discard;
  }

  vec3 n = normalize(vNorm);
  vec3 v = normalize(uEye - vWorld);

  vec3 baseCol = pow(max(uCol, vec3(0.001)), vec3(2.2));
  vec3 cutLin = pow(max(uCutTint, vec3(0.001)), vec3(2.2));
  float rough = uRough;
  float metal = uMetal;

  if (uPattern > 0.5 && uPattern < 1.5) {
    // Painted cast/mild steel enamel micro-grain
    float g1 = noise(vLocal * 115.0);
    float g2 = noise(vLocal * 280.0);
    float grain = g1 * 0.62 + g2 * 0.38;
    baseCol *= 0.86 + grain * 0.28;
    rough = clamp(rough + (grain - 0.5) * 0.14, 0.32, 0.90);
    n = normalize(n + vec3(g1 - 0.5, g2 - 0.5, g1 - g2) * 0.12);
  } else if (uPattern > 1.5 && uPattern < 2.5) {
    // Circumferential CNC lathe turning along X
    float turn = sin(vLocal.x * 580.0) * 0.5 + 0.5;
    baseCol *= 0.92 + turn * 0.12;
    rough = clamp(rough + (turn - 0.5) * 0.05, 0.08, 0.50);
  } else if (uPattern > 2.5 && uPattern < 3.5) {
    // Circumferential CNC lathe turning along Y (spirit burner)
    float turn = sin(vLocal.y * 540.0) * 0.5 + 0.5;
    baseCol *= 0.93 + turn * 0.11;
    rough = clamp(rough + (turn - 0.5) * 0.05, 0.09, 0.45);
  } else if (uPattern > 3.5 && uPattern < 4.5) {
    // Brushed machined steel
    float br = noise(vec3(vLocal.x * 220.0, vLocal.y * 32.0, vLocal.z * 32.0));
    baseCol *= 0.92 + br * 0.15;
    rough = clamp(rough + (br - 0.5) * 0.06, 0.12, 0.44);
  } else if (uPattern > 4.5) {
    // Oiled butcher-block oak workbench planks
    float plankId = floor(vLocal.z * 5.0);
    float seam = smoothstep(0.025, 0.0, min(fract(vLocal.z * 5.0), 1.0 - fract(vLocal.z * 5.0)));
    float grainWave = sin(vLocal.x * 54.0 + sin(vLocal.z * 22.0 + plankId * 2.7) * 1.9);
    float woodNoise = noise(vec3(vLocal.x * 20.0, vLocal.y * 8.0, vLocal.z * 85.0));
    float toneShift = 0.85 + 0.28 * fract(sin(plankId * 43.17) * 43758.5453);
    baseCol *= toneShift * (0.86 + 0.15 * grainWave + 0.11 * woodNoise);
    baseCol *= (1.0 - seam * 0.40);
    rough = clamp(rough + (woodNoise - 0.5) * 0.16 + seam * 0.16, 0.42, 0.88);
  }

  if (!gl_FrontFacing) {
    n = -n;
    if (uSectionCut > 0.5) {
      float hatch = smoothstep(0.40, 0.60, sin((vLocal.x + vLocal.y) * 130.0) * 0.5 + 0.5);
      baseCol = mix(cutLin * 0.80, cutLin * 1.18, hatch * 0.34);
      rough = 0.42;
      metal = clamp(metal * 0.65, 0.18, 0.72);
    }
  }

  vec3 L = normalize(vec3(0.46, 0.90, 0.58));
  float sh = sampleShadow();
  float nl = max(dot(n, L), 0.0);
  vec3 h = normalize(L + v);
  float nv = max(dot(n, v), 0.001);
  float nh = max(dot(n, h), 0.0);

  vec3 F0 = mix(vec3(0.04), baseCol, metal);
  // Keep conductor grazing Fresnel tinted warm instead of washing out to neutral grey-white
  vec3 F90 = mix(vec3(max(0.04, 1.0 - rough)), mix(baseCol, vec3(1.0), 0.25), metal);
  vec3 F = F0 + (max(F90, F0) - F0) * pow(1.0 - nv, 5.0);
  float a = rough * rough;
  float a2 = a * a;
  float denom = nh * nh * (a2 - 1.0) + 1.0;
  float D = a2 / (3.1415926 * denom * denom + 1e-4);

  vec3 r = reflect(-v, n);
  vec3 irr = sampleCore9Irr(uEnv, n, uEnvRot);
  vec3 envSpec = sampleCore9Env(uEnv, r, rough, uEnvRot);
  vec3 diffuse = baseCol * (1.0 - metal) * (irr * 0.45 + nl * sh * vec3(1.85, 1.80, 1.72));
  vec3 specEnv = F * envSpec * (0.72 + 0.28 * sh);
  vec3 specDir = F * min(D, 22.0) * nl * sh * 0.38;
  vec3 col = diffuse + specEnv + specDir;

  // Soft emissive glow for factory clerestory windows and overhead LED high-bay fixtures
  if (uEmissive > 0.5) {
    col = baseCol * 1.55;
  }

  // True scientific axial Thermal FEA Colormap (T_C = 320 K -> T_H = 620 K) when enabled;
  // zero fake orange steel glow below the Draper point (525 C) in default optical 3D mode.
  if (uHeatGlow > 0.5) {
    float xMm = vLocal.x * 82.0 - 52.0;
    float t = clamp((-46.0 - xMm) / 102.0, 0.0, 1.0);
    vec3 c0 = pow(vec3(0.145, 0.388, 0.922), vec3(2.2)); // #2563eb cold (320 K)
    vec3 c1 = pow(vec3(0.133, 0.773, 0.369), vec3(2.2)); // #22c55e
    vec3 c2 = pow(vec3(0.918, 0.702, 0.031), vec3(2.2)); // #eab308
    vec3 c3 = pow(vec3(0.976, 0.451, 0.086), vec3(2.2)); // #f97316
    vec3 c4 = pow(vec3(0.863, 0.149, 0.149), vec3(2.2)); // #dc2626 hot (620 K)
    vec3 feaCol = t < 0.25
      ? mix(c0, c1, t * 4.0)
      : t < 0.50
      ? mix(c1, c2, (t - 0.25) * 4.0)
      : t < 0.75
      ? mix(c2, c3, (t - 0.50) * 4.0)
      : mix(c3, c4, (t - 0.75) * 4.0);
    float shade = 0.28 + 0.72 * clamp(nl * sh * 0.95 + (irr.r + irr.g + irr.b) * 0.14, 0.0, 1.35);
    col = mix(col, feaCol * shade + specDir * 0.35, 0.86);
  }

  // ACES filmic tone map + sRGB gamma 1/2.2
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
uniform float uSectionCut;
void main() {
  if (uSectionCut > 0.5 && vLocal.z > 0.045) discard;
}`;

const ENV_ROT_RAD = 3.2;
const ENV_ROT_COS = Math.cos(ENV_ROT_RAD);
const ENV_ROT_SIN = Math.sin(ENV_ROT_RAD);

const VS_FLOOR = `#version 300 es
precision highp float;
uniform mat4 uVP, uLightVP;
uniform float uY, uR;
out vec4 vLightPos;
out vec2 vUv;
out vec2 vWorldXZ;
void main() {
  vec2 p = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0;
  vUv = p;
  vec4 wp = vec4(p.x * uR, uY, p.y * uR, 1.0);
  vWorldXZ = wp.xz;
  vLightPos = uLightVP * wp;
  gl_Position = uVP * wp;
}`;

const FS_FLOOR = `#version 300 es
precision highp float;
in vec4 vLightPos;
in vec2 vUv;
in vec2 vWorldXZ;
uniform highp sampler2DShadow uShadow;
out vec4 outColor;
void main() {
  vec2 grid = abs(fract(vWorldXZ * 1.4 - 0.5) - 0.5) / max(fwidth(vWorldXZ * 1.4), vec2(0.001));
  float gridLine = 1.0 - min(min(grid.x, grid.y), 1.0);
  vec3 baseCol = vec3(0.65, 0.68, 0.72) - vec3(0.045) * gridLine;
  vec3 p = vLightPos.xyz / vLightPos.w * 0.5 + 0.5;
  float sh = 1.0;
  if (p.x > 0.0 && p.y > 0.0 && p.x < 1.0 && p.y < 1.0) {
    float s = 0.0;
    for (int i = -2; i <= 2; i++) {
      for (int j = -2; j <= 2; j++) {
        s += texture(uShadow, vec3(p.xy + vec2(i, j) * 1.45 / 1024.0, p.z - 0.0018));
      }
    }
    sh = mix(0.56, 1.0, s / 25.0);
  }
  float d = length(vUv);
  outColor = vec4(baseCol * sh, smoothstep(1.02, 0.52, d));
}`;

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
export function mountStirlingWebGLViewer(
  canvas: HTMLCanvasElement,
  onStatus?: (msg: string) => void,
): StirlingViewerHandle {
  let disposed = false;
  let assemblyStep = 7;
  let running = true;
  let cutaway = false;
  let thermalMapOn = false;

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

  // Live crankshaft physics & motorcycle-style throttle/thermal revving state
  const throttleCtrl = createThrottleController({
    idleRpm: 65,
    maxRpm: 540,
    inertiaSec: 1.05,
    pulseAmp: 0.18,
    pulseHarmonic: 1,
    autoCycleSec: 8.0,
  });
  throttleCtrl.setRunning(running);
  let throttleState: ThrottleState = {
    rpm: 0,
    omegaRadS: 0,
    throttle: 0,
    autoCycle: true,
  };
  let crankTheta = 0.55; // radians
  let simTime = 0;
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
      setAssemblyProgress: (s) => {
        assemblyStep = Math.max(0.2, Math.min(7, s));
      },
      getAssemblyProgress: () => assemblyStep,
      setCameraPreset: () => {},
      setRunning: () => {},
      setCutaway: () => {},
      setThermalMap: () => {},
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

  const { items: drawItems } = buildStirlingScene(gl);

  const easeRemain = (local: number): number => {
    const r = 1 - Math.max(0, Math.min(1, local));
    return r * r;
  };

  const getGroupTransform = (group: GroupName): Float32Array | null => {
    const p = assemblyStep;

    // Exact 90° Gamma Stirling kinematics at crank angle crankTheta:
    const pinX = X_CRANK + R_CRANK * Math.cos(crankTheta);
    const pinY = Y_CRANK - R_CRANK * Math.sin(crankTheta);
    // Horizontal displacer driven via brass crosshead & PVC-U slide: pure horizontal motion!
    const xDisp = R_CRANK * Math.cos(crankTheta);
    // Vertical power piston driven via copper crankrod (L_ROD = 40 mm): exact 90° lag!
    const dxRod = X_CRANK - pinX;
    const dyRod = -Math.sqrt(Math.max(1e-4, L_ROD * L_ROD - dxRod * dxRod));
    const yPow = pinY + dyRod;
    // Crankrod rotation angle around +Z so local (0, -L_ROD) aligns exactly with (dxRod, dyRod)!
    const rodAngle = Math.atan2(-pinX, -dyRod);

    switch (group) {
      case "bench":
        return mat4Identity();
      case "base":
      case "packings":
        return mat4TranslateMM(0, easeRemain(p) * 35, 0);
      case "column":
      case "power_cyl":
        if (p <= 1.001) return null;
        return mat4TranslateMM(0, easeRemain(p - 1) * 58, 0);
      case "support_bracket":
      case "bearing_support":
      case "bearing_skf":
        if (p <= 2.001) return null;
        return mat4TranslateMM(0, easeRemain(p - 2) * 32, -easeRemain(p - 2) * 52);
      case "crank_rot":
      case "flywheel": {
        if (p <= 3.001) return null;
        const slideZ = easeRemain(p - 3) * (group === "flywheel" ? -68 : 42);
        return mat4Mul(mat4TranslateMM(0, 0, slideZ), mat4PlaceRotZMM(X_CRANK, Y_CRANK, 0, -crankTheta));
      }
      case "power_piston": {
        if (p <= 4.001) return null;
        const lift = easeRemain(p - 4) * 55;
        return mat4PlaceRotZMM(X_CRANK, yPow + lift, 0, 0);
      }
      case "crank_rod": {
        if (p <= 4.001) return null;
        const lift = easeRemain(p - 4) * 55;
        return mat4PlaceRotZMM(pinX, pinY + lift, 0, rodAngle);
      }
      case "crosshead":
      case "displacer": {
        if (p <= 5.001) return null;
        const slideX = -easeRemain(p - 5) * 65;
        return mat4PlaceRotZMM(xDisp + slideX, Y_CRANK, 0, 0);
      }
      case "slide_block": {
        if (p <= 5.001) return null;
        const slideX = -easeRemain(p - 5) * 65;
        return mat4PlaceRotZMM(pinX + slideX, pinY, 0, 0);
      }
      case "heat_cyl_cold":
      case "heat_cyl_hot":
      case "cyl_cover":
      case "bolts_heat": {
        if (p <= 6.001) return null;
        const slideX = group === "cyl_cover" || group === "bolts_heat" ? easeRemain(p - 6) * 44 : -easeRemain(p - 6) * 72;
        return mat4TranslateMM(slideX, 0, 0);
      }
    }
  };

  const emitStatus = (): void => {
    const idx = Math.max(0, Math.min(STIRLING_ASSEMBLY_STEPS.length - 1, Math.ceil(assemblyStep) - 1));
    const info = STIRLING_ASSEMBLY_STEPS[idx] ?? STIRLING_ASSEMBLY_STEPS[6]!;
    const rpm = Math.round(Math.abs(throttleState.rpm));
    const heatPct = Math.round(Math.max(0, Math.min(1, throttleState.throttle)) * 100);
    const mode = `${cutaway ? " · Cắt A-A" : ""}${thermalMapOn ? " · Thermal FEA" : ""}`;
    onStatus?.(`WebGL2 PBR · 90° Gamma · ${rpm} RPM · Heat ${heatPct}% · Step ${info.step}/${info.total}${mode}`);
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
    const vp = mat4Mul(perspective(0.54, w / h, 0.05, 64), lookAt(eye, target));
    const lightVP = mat4Mul(ortho(3.4, 0.1, 14.0), lookAt([1.8, 3.8, 2.6], [0.0, -0.2, 0.0]));

    // 1) Shadow map pass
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
      gl.uniform1f(depthProg.u.uSectionCut ?? null, cutaway && item.canCut ? 1.0 : 0.0);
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

    const uHeatVal = thermalMapOn ? 1.0 : 0.0;

    for (const item of drawItems) {
      const m = getGroupTransform(item.group);
      if (!m) continue;
      gl.uniformMatrix4fv(mainProg.u.uModel ?? null, false, m);
      gl.uniform3fv(mainProg.u.uCol ?? null, item.mat.col);
      gl.uniform3fv(mainProg.u.uCutTint ?? null, item.mat.cutTint ?? item.mat.col);
      gl.uniform1f(mainProg.u.uMetal ?? null, item.mat.metal);
      gl.uniform1f(mainProg.u.uRough ?? null, item.mat.rough);
      gl.uniform1f(mainProg.u.uPattern ?? null, item.mat.pattern);
      gl.uniform1f(mainProg.u.uSectionCut ?? null, cutaway && item.canCut ? 1.0 : 0.0);
      gl.uniform1f(mainProg.u.uHeatGlow ?? null, item.mat.glow ? uHeatVal : 0.0);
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

    throttleState = throttleCtrl.step(dt, crankTheta);
    const activeMotion = running || Math.abs(throttleState.omegaRadS) > 0.02;
    if (activeMotion) {
      simTime += dt;
      // Scale angular velocity visually so 65..540 RPM reads crisply without strobing
      crankTheta = (crankTheta + dt * throttleState.omegaRadS * 0.16) % (Math.PI * 2);
      if (nowMs - lastStatusMs > 120) {
        lastStatusMs = nowMs;
        emitStatus();
      }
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
    if ((camAnimating || activeMotion) && !disposed) {
      rafId = requestAnimationFrame(tick);
    }
  };

  const scheduleDraw = (): void => {
    if (rafId || disposed || !isVisible || !isPageVisible) return;
    rafId = requestAnimationFrame(tick);
  };

  const applyCameraPreset = (preset: StirlingCameraPreset): void => {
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
    dist = Math.max(1.35, Math.min(8.8, dist * (1 + ev.deltaY * 0.001)));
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
      throttleCtrl.setRunning(on);
      lastFrameMs = 0;
      emitStatus();
      scheduleDraw();
    },
    setCutaway: (on: boolean) => {
      cutaway = on;
      emitStatus();
      scheduleDraw();
    },
    setThermalMap: (on: boolean) => {
      thermalMapOn = on;
      emitStatus();
      scheduleDraw();
    },
    setThrottle: (val: number | null) => {
      throttleCtrl.setManualThrottle(val);
      emitStatus();
      scheduleDraw();
    },
    blipThrottle: () => {
      throttleCtrl.blip();
      if (!running) {
        running = true;
        throttleCtrl.setRunning(true);
      }
      lastFrameMs = 0;
      emitStatus();
      scheduleDraw();
    },
    resetView: () => {
      assemblyStep = 7;
      running = true;
      cutaway = false;
      thermalMapOn = false;
      throttleCtrl.reset();
      throttleCtrl.setRunning(true);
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
