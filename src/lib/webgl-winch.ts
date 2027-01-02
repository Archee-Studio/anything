// Photorealistic, zero-dependency WebGL2 Linear-PBR 3D viewer for the
// Tang Tời Kéo (ME2089 Winch Drum), reconstructed millimeter-accurate from ve.py,
// inside a real 3D industrial machine-shop workshop on a T-slot steel machinist bench,
// with edge fairlead pulley, dynamic winding wire rope, and physically exact 4:1 hoist block & 50 kg test load.

import {
  buildWorkshopParts,
  CORE9_BG_FS,
  CORE9_BG_VS,
  CORE9_IBL_GLSL,
  createThrottleController,
  invertMat4,
  loadCore9WorkshopEnv,
} from "./workshop-env";

const CORE9_ENV_ROT: [number, number] = [Math.cos(3.2), Math.sin(3.2)];

export interface WinchAssemblyStepInfo {
  step: number;
  total: number;
  title: string;
  detail: string;
  titleEn: string;
  detailEn: string;
}

export const WINCH_ASSEMBLY_STEPS: readonly WinchAssemblyStepInfo[] = [
  {
    step: 1,
    total: 7,
    title: "Đặt thân gang GX15-32 lên bàn nguội",
    detail: "Cố định thân hộp chữ U (x = 0..210 mm, rộng 96 mm) làm chuẩn lắp trên mặt bàn gỗ xưởng",
    titleEn: "Place GX15-32 cast-iron housing on workbench",
    detailEn: "Set the U-frame cast-iron housing (x = 0..210 mm, 96 mm wide) onto the oak bench as datum",
  },
  {
    step: 2,
    total: 7,
    title: "Ép ổ bi 6003-Z bên phải vào lỗ Ø35H7",
    detail: "Ép dọc trục ổ bi 6003-Z phải (17×35×10 mm) vào gối lỗ phải (x = 194..204 mm) chạm vai Ø29",
    titleEn: "Press right 6003-Z ball bearing into Ø35H7 bore",
    detailEn: "Press the right 6003-Z bearing (17×35×10 mm) into the right Ø35H7 bore (x = 194..204 mm) against Ø29 shoulder",
  },
  {
    step: 3,
    total: 7,
    title: "Lắp cụm Trục C45 + Then + Tang tời + Bạc cách",
    detail: "Ráp sẵn then bằng 5×5×20, tang tời kéo C45 (Ø140/Ø100×150) và bạc cách CT3 lên trục C45 L=234 mm",
    titleEn: "Sub-assemble C45 shaft + key + drum + CT3 spacer",
    detailEn: "Assemble the 5×5×20 key, C45 cable drum (Ø140/Ø100×150), and CT3 spacer onto the L=234 mm shaft",
  },
  {
    step: 4,
    total: 7,
    title: "Đưa cụm trục-tang vào thân & tì vào ổ bi phải",
    detail: "Hạ và luồn dọc trục cụm trục-tang vào trong lòng thân chữ U, định vị ngõng Ø17k6 vào ổ bi phải",
    titleEn: "Insert shaft-drum sub-assembly into housing & right bearing",
    detailEn: "Lower and seat the shaft-drum sub-assembly axially into the housing and right 6003-Z bearing",
  },
  {
    step: 5,
    total: 7,
    title: "Ép ổ bi 6003-Z bên trái lên ngõng Ø17k6",
    detail: "Ép ổ bi 6003-Z trái (x = 5..15 mm) từ phía trái chạm vai trục Ø24 và mặt bích lỗ Ø35H7",
    titleEn: "Press left 6003-Z bearing onto Ø17k6 journal",
    detailEn: "Press the left 6003-Z bearing (x = 5..15 mm) onto the Ø17k6 journal against the Ø24 shoulder",
  },
  {
    step: 6,
    total: 7,
    title: "Lắp nắp chặn ổ GX15-32 (khe hở 1 mm)",
    detail: "Gá nắp chặn ổ Ø70 (x = -6..5 mm), giữ đúng khe hở điều chỉnh 1 mm (x = -1..0) với mặt bích thân",
    titleEn: "Seat GX15-32 bearing cap (1 mm axial gap)",
    detailEn: "Seat the Ø70 retaining cap (x = -6..5 mm), maintaining the exact 1 mm axial gap (x = -1..0)",
  },
  {
    step: 7,
    total: 7,
    title: "Siết chéo 4 vít M5×20 & quấn cáp thép Ø6",
    detail: "Siết đối xứng 4 vít có vai M5×20 nhuộm đen trên vòng lỗ Ø50, luồn cáp Ø6 qua puli dẫn & palăng 4:1",
    titleEn: "Cross-torque 4× M5×20 bolts & spool Ø6 wire rope",
    detailEn: "Cross-torque 4 black-oxide M5×20 flange screws on Ø50 PCD, reeve Ø6 wire rope through edge fairlead & 4:1 hoist block",
  },
];

export type WinchCameraPreset = "iso" | "front" | "top" | "side";

export interface WinchViewerHandle {
  setAssemblyProgress: (step: number) => void;
  getAssemblyProgress: () => number;
  setCameraPreset: (preset: WinchCameraPreset) => void;
  setSpinning: (on: boolean) => void;
  setThrottle: (val: number | null) => void;
  blipThrottle: () => void;
  setSectionCut: (on: boolean) => void;
  setShowRope: (on: boolean) => void;
  resetView: () => void;
  dispose: () => void;
}

// ---------- Normalization & Scene Constants (1 unit = 1 mm -> scaled) ----------
const CENTER_X = 105;
const CENTER_Y = -20;
const CENTER_Z = 0;
const SCALE = 1 / 120;
const BASE_Y_MM = -115;
const FLOOR_Y_MM = -360;

// ---------- Winch Rope & 4:1 Hoist Block Physics Constants (mm) ----------
const R_BARREL = 50.0;
const R_ROPE = 3.0; // Ø6 mm 6x19 IWRC wire rope
const R_SPOOL = R_BARREL + R_ROPE; // 53.0 mm pitch radius on drum
const ROPE_X_START = 39.5; // mm (just inside left drum flange face x=36..39)
const ROPE_PITCH = 6.4; // mm (close-packed Ø6 wire rope with 0.4 mm clearance)
const MIN_TURNS = 4.4; // Paid out (load cleanly clears workshop floor at -360 mm)
const MAX_TURNS = 6.4; // Wound in (+2.0 full turns = 666 mm rope -> +166.5 mm lift, >= 22 mm clearance to upper block)
const DEFAULT_TURNS = 5.4; // Static startup state (mid-lift, full 50 kg weight clearly framed)

// Edge guide pulley (fixed to front of bench outside z = +118 mm, centered on active coil range 67.7..80.5 mm)
const GUIDE_X = 78.0; // Minimizes fleet angle to <= 4.1° across full MIN_TURNS..MAX_TURNS travel
const GUIDE_Y = 29.0; // Top tangent: 29 + 24 = +53.0 mm (matches R_SPOOL exactly!)
const GUIDE_Z = 145.0; // Front tangent exit: 145 + 24 = +169.0 mm (51 mm outside bench!)
const R_GUIDE = 24.0;
const RIG_DX = GUIDE_X - 105.0; // -27 mm offset keeping fairlead bracket & 4:1 hoist block aligned with GUIDE_X

// 4:1 Hoist Block twin sheaves (axis along X, all 4 strands in front of bench z = 141..169)
const SHEAVE_X1 = GUIDE_X - 8.0;
const SHEAVE_X2 = GUIDE_X + 8.0;
const SHEAVE_Z = 155.0; // Rear tangent 141 (23 mm outside bench), front tangent 169
const R_SHEAVE = 14.0;
const UPPER_SHEAVE_Y = -22.0; // Top rim at -4.5 mm (clears guide pulley bottom rim +0.5 mm by 5.0 mm!)
const BLOCK_Y_MIN = -256.0; // At MIN_TURNS = 4.4 (weight bottom -352 mm clears floor at -360 mm by 8.0 mm!)

// ---------- Camera Presets ----------
const DEFAULT_LOOK = { x: 0.04, y: -0.74, z: 0.34 };

const CAMERA_PRESETS: Record<WinchCameraPreset, { yaw: number; pitch: number; dist: number; lookY?: number; lookZ?: number }> = {
  iso: { yaw: 0.88, pitch: 0.22, dist: 7.25, lookY: DEFAULT_LOOK.y, lookZ: DEFAULT_LOOK.z },
  front: { yaw: 0.0, pitch: 0.05, dist: 6.45, lookY: -0.74, lookZ: 0.26 },
  top: { yaw: 0.0, pitch: 1.38, dist: 5.40, lookY: -0.10, lookZ: 0.32 },
  side: { yaw: 1.57, pitch: 0.05, dist: 6.40, lookY: -0.70, lookZ: 0.36 },
};

// ---------- Material Definition (Authentic sRGB Values — Converted to Linear in FS_MAIN) ----------
// pattern: 0 = smooth, 1 = sand-cast grain, 2 = lathe-turned circumferential, 3 = helical wire rope, 4 = machined brushed, 5 = oiled oak plank
interface MatDef {
  col: [number, number, number];
  metal: number;
  rough: number;
  pattern: number;
  cutTint?: [number, number, number];
}

const MAT = {
  castIron: {
    col: [50 / 255, 60 / 255, 72 / 255],
    metal: 0.16,
    rough: 0.84,
    pattern: 1,
    cutTint: [110 / 255, 118 / 255, 128 / 255],
  },
  castMachined: {
    col: [192 / 255, 200 / 255, 208 / 255],
    metal: 0.88,
    rough: 0.22,
    pattern: 4,
    cutTint: [164 / 255, 172 / 255, 180 / 255],
  },
  drumOuter: {
    col: [154 / 255, 163 / 255, 174 / 255],
    metal: 0.90,
    rough: 0.24,
    pattern: 2,
    cutTint: [148 / 255, 156 / 255, 166 / 255],
  },
  drumInner: {
    col: [64 / 255, 70 / 255, 78 / 255],
    metal: 0.68,
    rough: 0.48,
    pattern: 1,
    cutTint: [108 / 255, 114 / 255, 122 / 255],
  },
  shaftSteel: {
    col: [222 / 255, 229 / 255, 237 / 255],
    metal: 0.96,
    rough: 0.12,
    pattern: 2,
    cutTint: [190 / 255, 198 / 255, 206 / 255],
  },
  keySteel: {
    col: [46 / 255, 58 / 255, 74 / 255],
    metal: 0.88,
    rough: 0.24,
    pattern: 4,
    cutTint: [92 / 255, 102 / 255, 116 / 255],
  },
  bearingSteel: {
    col: [234 / 255, 239 / 255, 246 / 255],
    metal: 0.98,
    rough: 0.08,
    pattern: 0,
    cutTint: [198 / 255, 206 / 255, 214 / 255],
  },
  brassCage: {
    col: [212 / 255, 154 / 255, 36 / 255],
    metal: 0.92,
    rough: 0.22,
    pattern: 0,
    cutTint: [204 / 255, 148 / 255, 38 / 255],
  },
  zincShield: {
    col: [156 / 255, 158 / 255, 152 / 255],
    metal: 0.78,
    rough: 0.34,
    pattern: 2,
    cutTint: [150 / 255, 152 / 255, 146 / 255],
  },
  spacerSteel: {
    col: [134 / 255, 128 / 255, 118 / 255],
    metal: 0.84,
    rough: 0.34,
    pattern: 2,
    cutTint: [138 / 255, 132 / 255, 122 / 255],
  },
  boltBlack: {
    col: [24 / 255, 28 / 255, 34 / 255],
    metal: 0.84,
    rough: 0.28,
    pattern: 0,
    cutTint: [54 / 255, 60 / 255, 68 / 255],
  },
  wireRope: {
    col: [68 / 255, 74 / 255, 84 / 255],
    metal: 0.88,
    rough: 0.34,
    pattern: 3,
    cutTint: [84 / 255, 90 / 255, 98 / 255],
  },
  hookYellow: {
    col: [232 / 255, 144 / 255, 12 / 255],
    metal: 0.10,
    rough: 0.28,
    pattern: 0,
    cutTint: [210 / 255, 130 / 255, 14 / 255],
  },
  loadBlock: {
    col: [46 / 255, 52 / 255, 60 / 255],
    metal: 0.36,
    rough: 0.56,
    pattern: 1,
    cutTint: [68 / 255, 74 / 255, 82 / 255],
  },
  pulleySteel: {
    col: [118 / 255, 128 / 255, 140 / 255],
    metal: 0.90,
    rough: 0.20,
    pattern: 2,
    cutTint: [138 / 255, 146 / 255, 156 / 255],
  },
  benchWood: {
    col: [148 / 255, 102 / 255, 62 / 255],
    metal: 0.04,
    rough: 0.62,
    pattern: 5,
    cutTint: [120 / 255, 82 / 255, 50 / 255],
  },
  benchSteel: {
    col: [56 / 255, 62 / 255, 70 / 255],
    metal: 0.72,
    rough: 0.42,
    pattern: 1,
    cutTint: [74 / 255, 80 / 255, 88 / 255],
  },
  indexRed: {
    col: [198 / 255, 38 / 255, 32 / 255],
    metal: 0.08,
    rough: 0.34,
    pattern: 0,
    cutTint: [180 / 255, 36 / 255, 30 / 255],
  },
  darkRecess: {
    col: [18 / 255, 22 / 255, 26 / 255],
    metal: 0.45,
    rough: 0.72,
    pattern: 1,
    cutTint: [34 / 255, 38 / 255, 44 / 255],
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

/** Rotation around X axis passing through world point corresponding to mm (0, pyMm, pzMm). */
function mat4RotXAtMM(angleRad: number, pyMm: number, pzMm: number): Float32Array {
  const cy = (pyMm - CENTER_Y) * SCALE;
  const cz = (pzMm - CENTER_Z) * SCALE;
  const c = Math.cos(angleRad);
  const s = Math.sin(angleRad);
  const t1 = mat4Translate(0, cy, cz);
  const r = mat4Identity();
  r[5] = c;
  r[6] = s;
  r[9] = -s;
  r[10] = c;
  const t2 = mat4Translate(0, -cy, -cz);
  return mat4Mul(t1, mat4Mul(r, t2));
}

function mat4RotXAtShaft(angleRad: number): Float32Array {
  return mat4RotXAtMM(angleRad, 0, 0);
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

  addVert(p: Vec3, n: Vec3): number {
    const id = this.verts.length / 6;
    const wp = mmToWorld(p[0], p[1], p[2]);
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

  /** Revolved profile around X-axis passing through (0, cy, cz). */
  addLathe(
    profile: [number, number][],
    segs = 48,
    closed = false,
    flipWinding = false,
    cy = 0,
    cz = 0,
  ): void {
    const count = profile.length;
    if (count < 2) return;
    const segCount = closed ? count : count - 1;
    const cosT = new Array<number>(segs + 1);
    const sinT = new Array<number>(segs + 1);
    for (let s = 0; s <= segs; s++) {
      const a = (s / segs) * Math.PI * 2;
      cosT[s] = Math.cos(a);
      sinT[s] = Math.sin(a);
    }

    const segNormals: [number, number][] = [];
    for (let i = 0; i < segCount; i++) {
      const p0 = profile[i]!;
      const p1 = profile[(i + 1) % count]!;
      const dx = p1[0] - p0[0];
      const dr = p1[1] - p0[1];
      const len = Math.hypot(dx, dr) || 1;
      const nx = (flipWinding ? dr : -dr) / len;
      const nr = (flipWinding ? -dx : dx) / len;
      segNormals.push([nx, nr]);
    }

    for (let i = 0; i < segCount; i++) {
      const p0 = profile[i]!;
      const p1 = profile[(i + 1) % count]!;
      if (Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) < 1e-5) continue;

      const curN = segNormals[i]!;
      const prevN = segNormals[(i - 1 + segCount) % segCount]!;
      const nextN = segNormals[(i + 1) % segCount]!;

      const canSmooth0 = (closed || i > 0) && curN[0] * prevN[0] + curN[1] * prevN[1] > 0.65;
      const canSmooth1 = (closed || i < segCount - 1) && curN[0] * nextN[0] + curN[1] * nextN[1] > 0.65;

      const n0x = canSmooth0 ? (curN[0] + prevN[0]) * 0.5 : curN[0];
      const n0r = canSmooth0 ? (curN[1] + prevN[1]) * 0.5 : curN[1];
      const n0l = Math.hypot(n0x, n0r) || 1;
      const n1x = canSmooth1 ? (curN[0] + nextN[0]) * 0.5 : curN[0];
      const n1r = canSmooth1 ? (curN[1] + nextN[1]) * 0.5 : curN[1];
      const n1l = Math.hypot(n1x, n1r) || 1;

      for (let s = 0; s < segs; s++) {
        const c0 = cosT[s]!;
        const s0 = sinT[s]!;
        const c1 = cosT[s + 1]!;
        const s1 = sinT[s + 1]!;

        const a: Vec3 = [p0[0], cy + p0[1] * c0, cz + p0[1] * s0];
        const b: Vec3 = [p0[0], cy + p0[1] * c1, cz + p0[1] * s1];
        const c: Vec3 = [p1[0], cy + p1[1] * c1, cz + p1[1] * s1];
        const d: Vec3 = [p1[0], cy + p1[1] * c0, cz + p1[1] * s0];

        const na: Vec3 = [n0x / n0l, (n0r / n0l) * c0, (n0r / n0l) * s0];
        const nb: Vec3 = [n0x / n0l, (n0r / n0l) * c1, (n0r / n0l) * s1];
        const nc: Vec3 = [n1x / n1l, (n1r / n1l) * c1, (n1r / n1l) * s1];
        const nd: Vec3 = [n1x / n1l, (n1r / n1l) * c0, (n1r / n1l) * s0];

        if (flipWinding) {
          this.addQuad(a, d, c, b, na, nd, nc, nb);
        } else {
          this.addQuad(a, b, c, d, na, nb, nc, nd);
        }
      }
    }
  }

  /** Axis-aligned box in mm. */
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

  /** Extrude along X from x0..x1 using a 2D closed polygon in (y, z) plane. */
  addExtrudeX(
    x0: number,
    x1: number,
    poly: [number, number][],
    hole?: { cy: number; cz: number; r: number },
    caps = true,
  ): void {
    const n = poly.length;
    for (let i = 0; i < n; i++) {
      const p0 = poly[i]!;
      const p1 = poly[(i + 1) % n]!;
      const dy = p1[0] - p0[0];
      const dz = p1[1] - p0[1];
      const fn = norm3([0, dz, -dy]);
      this.addQuad(
        [x0, p0[0], p0[1]],
        [x0, p1[0], p1[1]],
        [x1, p1[0], p1[1]],
        [x1, p0[0], p0[1]],
        fn,
        fn,
        fn,
        fn,
      );
    }
    if (!caps) return;
    if (hole) {
      for (let i = 0; i < n; i++) {
        const p0 = poly[i]!;
        const p1 = poly[(i + 1) % n]!;
        const a0 = Math.atan2(p0[1] - hole.cz, p0[0] - hole.cy);
        const a1 = Math.atan2(p1[1] - hole.cz, p1[0] - hole.cy);
        const h0: [number, number] = [hole.cy + hole.r * Math.cos(a0), hole.cz + hole.r * Math.sin(a0)];
        const h1: [number, number] = [hole.cy + hole.r * Math.cos(a1), hole.cz + hole.r * Math.sin(a1)];
        this.addQuad(
          [x0, h0[0], h0[1]],
          [x0, h1[0], h1[1]],
          [x0, p1[0], p1[1]],
          [x0, p0[0], p0[1]],
          [-1, 0, 0],
          [-1, 0, 0],
          [-1, 0, 0],
          [-1, 0, 0],
        );
        this.addQuad(
          [x1, p0[0], p0[1]],
          [x1, p1[0], p1[1]],
          [x1, h1[0], h1[1]],
          [x1, h0[0], h0[1]],
          [1, 0, 0],
          [1, 0, 0],
          [1, 0, 0],
          [1, 0, 0],
        );
      }
    } else {
      let cy = 0;
      let cz = 0;
      for (const p of poly) {
        cy += p[0];
        cz += p[1];
      }
      cy /= n;
      cz /= n;
      for (let i = 0; i < n; i++) {
        const p0 = poly[i]!;
        const p1 = poly[(i + 1) % n]!;
        this.addTri([x0, cy, cz], [x0, p1[0], p1[1]], [x0, p0[0], p0[1]], [-1, 0, 0], [-1, 0, 0], [-1, 0, 0]);
        this.addTri([x1, cy, cz], [x1, p0[0], p0[1]], [x1, p1[0], p1[1]], [1, 0, 0], [1, 0, 0], [1, 0, 0]);
      }
    }
  }

  /** Hollow cylinder along X axis with optional offset center (cy, cz). */
  addCylinderX(
    x0: number,
    x1: number,
    rOut: number,
    rIn: number,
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

  /** Vertical cylinder along Y axis (centered at cx, cz from y0..y1). */
  addCylinderY(
    y0: number,
    y1: number,
    rOut: number,
    segs = 28,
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
        [cx + rOut * c1, y0, cz + rOut * s1],
        [cx + rOut * c1, y1, cz + rOut * s1],
        [cx + rOut * c0, y1, cz + rOut * s0],
        n0,
        n1,
        n1,
        n0,
      );
      if (caps) {
        this.addTri(
          [cx, y0, cz],
          [cx + rOut * c1, y0, cz + rOut * s1],
          [cx + rOut * c0, y0, cz + rOut * s0],
          [0, -1, 0],
          [0, -1, 0],
          [0, -1, 0],
        );
        this.addTri(
          [cx, y1, cz],
          [cx + rOut * c0, y1, cz + rOut * s0],
          [cx + rOut * c1, y1, cz + rOut * s1],
          [0, 1, 0],
          [0, 1, 0],
          [0, 1, 0],
        );
      }
    }
  }

  /** Horizontal cylinder along Z axis (for mounting bolts into front edge of bench). */
  addCylinderZ(z0: number, z1: number, rOut: number, segs = 12, cx = 0, cy = 0): void {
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

  /** UV sphere centered at (cx, cy, cz) with radius r. */
  addSphere(cx: number, cy: number, cz: number, r: number, latSegs = 14, lonSegs = 20): void {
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

        const v00: Vec3 = [cx + r * n00[0], cy + r * n00[1], cz + r * n00[2]];
        const v01: Vec3 = [cx + r * n01[0], cy + r * n01[1], cz + r * n01[2]];
        const v11: Vec3 = [cx + r * n11[0], cy + r * n11[1], cz + r * n11[2]];
        const v10: Vec3 = [cx + r * n10[0], cy + r * n10[1], cz + r * n10[2]];

        this.addQuad(v00, v01, v11, v10, n00, n01, n11, n10);
      }
    }
  }

  /** Grooved machined pulley sheave rotating around X-axis at (cx, cy, cz). */
  addGroovedSheaveX(
    cx: number,
    cy: number,
    cz: number,
    width: number,
    rPitch: number,
    rRim: number,
    rBore: number,
    segs = 36,
  ): void {
    const hw = width * 0.5;
    const rGroove = rPitch - R_ROPE;
    const profile: [number, number][] = [
      [cx - hw, rBore],
      [cx - hw, rRim],
      [cx - hw + 1.6, rRim],
      [cx - 2.6, rGroove + 1.1],
      [cx, rGroove],
      [cx + 2.6, rGroove + 1.1],
      [cx + hw - 1.6, rRim],
      [cx + hw, rRim],
      [cx + hw, rBore],
      [cx - hw, rBore],
    ];
    this.addLathe(profile, segs, false, false, cy, cz);
  }

  /** Sweep a circular cross-section of radius rTube along a 3D centerline curve. */
  addTube(pts: Vec3[], rTube: number, radialSegs = 12, capEnds = true): void {
    const n = pts.length;
    if (n < 2) return;
    let prevNormal: Vec3 = [0, 1, 0];
    const rings: { p: Vec3; n: Vec3 }[][] = [];

    for (let i = 0; i < n; i++) {
      const p = pts[i]!;
      const pPrev = pts[Math.max(0, i - 1)]!;
      const pNext = pts[Math.min(n - 1, i + 1)]!;
      const tang = norm3(sub3(pNext, pPrev));

      if (i === 0) {
        const ref: Vec3 = Math.abs(tang[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
        prevNormal = norm3(cross3(tang, ref));
      } else {
        const proj = dot3(prevNormal, tang);
        prevNormal = norm3([
          prevNormal[0] - tang[0] * proj,
          prevNormal[1] - tang[1] * proj,
          prevNormal[2] - tang[2] * proj,
        ]);
      }
      const binorm = norm3(cross3(tang, prevNormal));
      const ring: { p: Vec3; n: Vec3 }[] = [];
      for (let s = 0; s <= radialSegs; s++) {
        const a = (s / radialSegs) * Math.PI * 2;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const nn: Vec3 = [
          prevNormal[0] * ca + binorm[0] * sa,
          prevNormal[1] * ca + binorm[1] * sa,
          prevNormal[2] * ca + binorm[2] * sa,
        ];
        ring.push({
          p: [p[0] + nn[0] * rTube, p[1] + nn[1] * rTube, p[2] + nn[2] * rTube],
          n: nn,
        });
      }
      rings.push(ring);
    }

    for (let i = 0; i < n - 1; i++) {
      const r0 = rings[i]!;
      const r1 = rings[i + 1]!;
      for (let s = 0; s < radialSegs; s++) {
        this.addQuad(
          r0[s]!.p,
          r0[s + 1]!.p,
          r1[s + 1]!.p,
          r1[s]!.p,
          r0[s]!.n,
          r0[s + 1]!.n,
          r1[s + 1]!.n,
          r1[s]!.n,
        );
      }
    }

    if (capEnds) {
      const t0 = norm3(sub3(pts[0]!, pts[1]!));
      const rStart = rings[0]!;
      for (let s = 0; s < radialSegs; s++) {
        this.addTri(pts[0]!, rStart[s + 1]!.p, rStart[s]!.p, t0, t0, t0);
      }
      const t1 = norm3(sub3(pts[n - 1]!, pts[n - 2]!));
      const rEnd = rings[n - 1]!;
      for (let s = 0; s < radialSegs; s++) {
        this.addTri(pts[n - 1]!, rEnd[s]!.p, rEnd[s + 1]!.p, t1, t1, t1);
      }
    }
  }
}

function filletPts(cx: number, cy: number, r: number, a0Deg: number, a1Deg: number, n = 10): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const a = ((a0Deg + ((a1Deg - a0Deg) * i) / n) * Math.PI) / 180;
    out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return out;
}

// ---------- GPU Drawable ----------
interface DrawItem {
  vao: WebGLVertexArrayObject;
  vbo: WebGLBuffer;
  ebo: WebGLBuffer;
  count: number;
  mat: MatDef;
  isShieldFront?: boolean;
  isRope?: boolean;
  isEnv?: boolean;
  isEmissive?: boolean;
  group:
    | "bench"
    | "housing"
    | "bearingR"
    | "bearingR_balls"
    | "bearingR_inner"
    | "shaft"
    | "key"
    | "drum"
    | "spacer"
    | "bearingL"
    | "bearingL_balls"
    | "bearingL_inner"
    | "cap"
    | "bolt0"
    | "bolt1"
    | "bolt2"
    | "bolt3"
    | "guide_sheave"
    | "upper_sheave1"
    | "lower_block"
    | "lower_sheave1"
    | "lower_sheave2"
    | "dynamic_rope";
}

function uploadMesh(
  g: WebGL2RenderingContext,
  mb: MeshBuilder,
  mat: MatDef,
  group: DrawItem["group"],
  opts?: { isShieldFront?: boolean; isRope?: boolean; isEnv?: boolean; isEmissive?: boolean },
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
    isShieldFront: opts?.isShieldFront,
    isRope: opts?.isRope,
    isEnv: opts?.isEnv,
    isEmissive: opts?.isEmissive,
  };
}

// ---------- Dynamic Single-Piece Rope Buffer Writer ----------
const ROPE_RADIAL_SEGS = 14;
const ROPE_MAX_PTS = 420;
const ROPE_MAX_VERTS = ROPE_MAX_PTS * (ROPE_RADIAL_SEGS + 1) + 2;
const ROPE_MAX_IDX = (ROPE_MAX_PTS - 1) * ROPE_RADIAL_SEGS * 6 + ROPE_RADIAL_SEGS * 6;

interface DynamicRopeHandle {
  item: DrawItem;
  update: (turns: number) => void;
}

function createDynamicRope(g: WebGL2RenderingContext): DynamicRopeHandle {
  const vao = g.createVertexArray();
  const vbo = g.createBuffer();
  const ebo = g.createBuffer();
  if (!vao || !vbo || !ebo) throw new Error("Failed to allocate dynamic rope buffers");

  const vertData = new Float32Array(ROPE_MAX_VERTS * 6);
  const idxData = new Uint32Array(ROPE_MAX_IDX);

  g.bindVertexArray(vao);
  g.bindBuffer(g.ARRAY_BUFFER, vbo);
  g.bufferData(g.ARRAY_BUFFER, vertData.byteLength, g.DYNAMIC_DRAW);
  g.enableVertexAttribArray(0);
  g.vertexAttribPointer(0, 3, g.FLOAT, false, 24, 0);
  g.enableVertexAttribArray(1);
  g.vertexAttribPointer(1, 3, g.FLOAT, false, 24, 12);

  g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, ebo);
  g.bufferData(g.ELEMENT_ARRAY_BUFFER, idxData.byteLength, g.DYNAMIC_DRAW);
  g.bindVertexArray(null);

  const item: DrawItem = {
    vao,
    vbo,
    ebo,
    count: 0,
    mat: MAT.wireRope,
    group: "dynamic_rope",
    isRope: true,
  };

  let lastTurns = -999;

  const update = (turns: number): void => {
    const tClamped = Math.max(MIN_TURNS, Math.min(MAX_TURNS, turns));
    if (Math.abs(tClamped - lastTurns) < 1e-4) return;
    lastTurns = tClamped;

    // Exact physical state
    const ropeWoundMm = (tClamped - MIN_TURNS) * (2 * Math.PI * R_SPOOL);
    const deltaH = ropeWoundMm / 4.0;
    const yBlock = BLOCK_Y_MIN + deltaH;

    const pts: Vec3[] = [];

    // 1) Helical coils on drum barrel (t = 0 -> tClamped), locked to drum surface!
    // phi(t) = PI/2 + (tClamped - t) * 2PI
    // At t = tClamped: phi = PI/2 -> (x_tan, +53.0, 0) exiting along exact helical tangent!
    const stepsPerTurn = 36;
    const totalCoilSteps = Math.max(24, Math.round(tClamped * stepsPerTurn));
    for (let i = 0; i <= totalCoilSteps; i++) {
      const t = (i / totalCoilSteps) * tClamped;
      const phi = Math.PI / 2 + (tClamped - t) * Math.PI * 2;
      pts.push([
        ROPE_X_START + t * ROPE_PITCH,
        R_SPOOL * Math.sin(phi),
        R_SPOOL * Math.cos(phi),
      ]);
    }

    // 2) Exact C1 Cubic Hermite spline from drum coil exit tangent to guide pulley top groove
    // Exact helical derivative at t = tClamped: dP/dt = (ROPE_PITCH, 0, 2*PI*R_SPOOL)
    const xTan = ROPE_X_START + tClamped * ROPE_PITCH;
    const p0x = xTan;
    const p0z = 0.0;
    const p1x = GUIDE_X;
    const p1z = GUIDE_Z;
    const spanLen = Math.hypot(p1x - p0x, p1z - p0z);
    const t0 = norm3([ROPE_PITCH, 0, 2 * Math.PI * R_SPOOL]);
    const tScale = 0.42 * spanLen;
    const m0x = t0[0] * tScale;
    const m0z = t0[2] * tScale;
    const m1x = 0.0;
    const m1z = tScale; // T1 = (0, 0, 1) matches guide pulley top groove exactly

    const hermiteSegs = 16;
    for (let i = 1; i <= hermiteSegs; i++) {
      const u = i / hermiteSegs;
      const u2 = u * u;
      const u3 = u2 * u;
      const h00 = 2 * u3 - 3 * u2 + 1;
      const h10 = u3 - 2 * u2 + u;
      const h01 = -2 * u3 + 3 * u2;
      const h11 = u3 - u2;
      pts.push([
        h00 * p0x + h10 * m0x + h01 * p1x + h11 * m1x,
        R_SPOOL, // Strictly y = R_SPOOL, z >= 0 -> never clips into drum cylinder
        Math.max(0.0, h00 * p0z + h10 * m0z + h01 * p1z + h11 * m1z),
      ]);
    }

    // 3) 90° wrap around edge guide pulley centered at (78, +29, +145), R = 24 mm
    const guideArcSegs = 12;
    for (let i = 1; i <= guideArcSegs; i++) {
      const a = (i / guideArcSegs) * (Math.PI / 2); // 0 (top: +Y) -> PI/2 (front: +Z)
      pts.push([
        GUIDE_X,
        GUIDE_Y + R_GUIDE * Math.cos(a),
        GUIDE_Z + R_GUIDE * Math.sin(a),
      ]);
    }

    // 4) 4:1 Hoist Block reeving (single centered upper transfer sheave at GUIDE_X=78 + dead-end anchor pin)
    const zFront = SHEAVE_Z + R_SHEAVE; // 169 mm
    const zRear = SHEAVE_Z - R_SHEAVE; // 141 mm

    // Strand 1: guide pulley front exit (78, 29, 169) -> straight lead to lower sheave 1 front (70, yBlock, 169)
    pts.push([GUIDE_X - 2.0, (GUIDE_Y + UPPER_SHEAVE_Y + R_SHEAVE) * 0.5, zFront]);
    pts.push([SHEAVE_X1 + (GUIDE_X - SHEAVE_X1) * 0.45, (GUIDE_Y + yBlock) * 0.5, zFront]);
    pts.push([SHEAVE_X1, yBlock, zFront]);

    // Wrap 180° under Lower Sheave 1 (pure in-plane at x=70, center: y=yBlock, z=155, R=14)
    const wrapSegs = 10;
    for (let i = 1; i <= wrapSegs; i++) {
      const a = (i / wrapSegs) * Math.PI; // 0 (front +Z) -> PI/2 (bottom -Y) -> PI (rear -Z)
      pts.push([
        SHEAVE_X1,
        yBlock - R_SHEAVE * Math.sin(a),
        SHEAVE_Z + R_SHEAVE * Math.cos(a),
      ]);
    }

    // Strand 2: straight rear lead from Lower Sheave 1 (70, yBlock, 141) -> centered Upper Sheave (78, -22, 141)
    pts.push([(SHEAVE_X1 + GUIDE_X) * 0.5, (yBlock + UPPER_SHEAVE_Y) * 0.5, zRear]);
    pts.push([GUIDE_X, UPPER_SHEAVE_Y, zRear]);

    // Wrap 180° over single centered Upper Transfer Sheave (pure in-plane at x=GUIDE_X=78, ZERO sideways jump!)
    for (let i = 1; i <= wrapSegs; i++) {
      const a = (i / wrapSegs) * Math.PI; // 0 (rear -Z) -> PI/2 (top +Y) -> PI (front +Z)
      pts.push([
        GUIDE_X,
        UPPER_SHEAVE_Y + R_SHEAVE * Math.sin(a),
        SHEAVE_Z - R_SHEAVE * Math.cos(a),
      ]);
    }

    // Strand 3: straight front lead from centered Upper Sheave (78, -22, 169) -> Lower Sheave 2 (86, yBlock, 169)
    pts.push([(GUIDE_X + SHEAVE_X2) * 0.5, (UPPER_SHEAVE_Y + yBlock) * 0.5, zFront]);
    pts.push([SHEAVE_X2, yBlock, zFront]);

    // Wrap 180° under Lower Sheave 2 (pure in-plane at x=86, center: y=yBlock, z=155, R=14)
    for (let i = 1; i <= wrapSegs; i++) {
      const a = (i / wrapSegs) * Math.PI;
      pts.push([
        SHEAVE_X2,
        yBlock - R_SHEAVE * Math.sin(a),
        SHEAVE_Z + R_SHEAVE * Math.cos(a),
      ]);
    }

    // Strand 4: straight UP rear-right (86, yBlock..anchor, 141) to fixed dead-end anchor pin!
    pts.push([SHEAVE_X2, (yBlock + UPPER_SHEAVE_Y - 22.0) * 0.5, zRear]);
    pts.push([SHEAVE_X2, UPPER_SHEAVE_Y - 22.0, zRear]);

    const n = Math.min(pts.length, ROPE_MAX_PTS);
    let vOff = 0;
    let prevN: Vec3 = [0, 1, 0];

    // Write tube rings using parallel transport frame
    for (let i = 0; i < n; i++) {
      const p = pts[i]!;
      const pPrev = pts[Math.max(0, i - 1)]!;
      const pNext = pts[Math.min(n - 1, i + 1)]!;
      const tang = norm3(sub3(pNext, pPrev));

      if (i === 0) {
        const ref: Vec3 = Math.abs(tang[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
        prevN = norm3(cross3(tang, ref));
      } else {
        const proj = dot3(prevN, tang);
        const nx = prevN[0] - tang[0] * proj;
        const ny = prevN[1] - tang[1] * proj;
        const nz = prevN[2] - tang[2] * proj;
        const len = Math.hypot(nx, ny, nz);
        if (len > 1e-4) {
          prevN = [nx / len, ny / len, nz / len];
        }
      }
      const binorm = norm3(cross3(tang, prevN));
      for (let s = 0; s <= ROPE_RADIAL_SEGS; s++) {
        const a = (s / ROPE_RADIAL_SEGS) * Math.PI * 2;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const nnx = prevN[0] * ca + binorm[0] * sa;
        const nny = prevN[1] * ca + binorm[1] * sa;
        const nnz = prevN[2] * ca + binorm[2] * sa;
        const wp = mmToWorld(p[0] + nnx * R_ROPE, p[1] + nny * R_ROPE, p[2] + nnz * R_ROPE);
        vertData[vOff++] = wp[0];
        vertData[vOff++] = wp[1];
        vertData[vOff++] = wp[2];
        vertData[vOff++] = nnx;
        vertData[vOff++] = nny;
        vertData[vOff++] = nnz;
      }
    }

    // Write indices for tube quads
    let iOff = 0;
    const stride = ROPE_RADIAL_SEGS + 1;
    for (let i = 0; i < n - 1; i++) {
      const r0 = i * stride;
      const r1 = (i + 1) * stride;
      for (let s = 0; s < ROPE_RADIAL_SEGS; s++) {
        idxData[iOff++] = r0 + s;
        idxData[iOff++] = r0 + s + 1;
        idxData[iOff++] = r1 + s + 1;
        idxData[iOff++] = r0 + s;
        idxData[iOff++] = r1 + s + 1;
        idxData[iOff++] = r1 + s;
      }
    }

    // End cap vertices
    const startCapId = n * stride;
    const endCapId = startCapId + 1;
    const pStart = pts[0]!;
    const pEnd = pts[n - 1]!;
    const tStart = norm3(sub3(pStart, pts[1]!));
    const tEnd = norm3(sub3(pEnd, pts[n - 2]!));
    const wpS = mmToWorld(pStart[0], pStart[1], pStart[2]);
    vertData[vOff++] = wpS[0];
    vertData[vOff++] = wpS[1];
    vertData[vOff++] = wpS[2];
    vertData[vOff++] = tStart[0];
    vertData[vOff++] = tStart[1];
    vertData[vOff++] = tStart[2];
    const wpE = mmToWorld(pEnd[0], pEnd[1], pEnd[2]);
    vertData[vOff++] = wpE[0];
    vertData[vOff++] = wpE[1];
    vertData[vOff++] = wpE[2];
    vertData[vOff++] = tEnd[0];
    vertData[vOff++] = tEnd[1];
    vertData[vOff++] = tEnd[2];

    const lastRing = (n - 1) * stride;
    for (let s = 0; s < ROPE_RADIAL_SEGS; s++) {
      idxData[iOff++] = startCapId;
      idxData[iOff++] = s + 1;
      idxData[iOff++] = s;
      idxData[iOff++] = endCapId;
      idxData[iOff++] = lastRing + s;
      idxData[iOff++] = lastRing + s + 1;
    }

    g.bindBuffer(g.ARRAY_BUFFER, vbo);
    g.bufferSubData(g.ARRAY_BUFFER, 0, vertData.subarray(0, vOff));
    g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, ebo);
    g.bufferSubData(g.ELEMENT_ARRAY_BUFFER, 0, idxData.subarray(0, iOff));
    item.count = iOff;
  };

  update(DEFAULT_TURNS);
  return { item, update };
}

// ---------- Build Exact Millimeter-Accurate Geometry ----------
function buildWinchScene(g: WebGL2RenderingContext): { items: DrawItem[]; dynamicRope: DynamicRopeHandle } {
  const items: DrawItem[] = [];

  // 0) Real 3D Industrial Machine-Shop Workshop + T-Slot Steel Machinist Bench + Edge Fairlead Guide Pulley Rig
  {
    const shopParts = buildWorkshopParts({
      benchTopY: BASE_Y_MM,
      benchWidthX: 460,
      benchDepthZ: 250,
      benchCenterX: CENTER_X,
      benchFrontZ: 118,
      floorY: -360,
      includeVise: false,
      includeTools: false,
    });
    for (const part of shopParts) {
      const mb = new MeshBuilder();
      if (part.kind === "box") {
        mb.addBox(part.p[0]!, part.p[1]!, part.p[2]!, part.p[3]!, part.p[4]!, part.p[5]!);
      } else if (part.kind === "cylX") {
        mb.addCylinderX(part.p[0]!, part.p[1]!, part.p[2]!, part.p[3]!, part.p[6] || 20, part.p[4]!, part.p[5]!, true);
      } else if (part.kind === "cylY") {
        mb.addCylinderY(part.p[0]!, part.p[1]!, part.p[2]!, part.p[6] || 20, part.p[4]!, part.p[5]!, true);
      } else if (part.kind === "cylZ") {
        mb.addCylinderZ(part.p[0]!, part.p[1]!, part.p[2]!, part.p[6] || 16, part.p[4]!, part.p[5]!);
      }
      if (mb.idx.length > 0) {
        items.push(
          uploadMesh(
            g,
            mb,
            {
              col: part.mat.col,
              metal: part.mat.metal,
              rough: part.mat.rough,
              pattern: part.mat.pattern,
              cutTint: part.mat.col,
            },
            "bench",
            { isEnv: true, isEmissive: part.emissive },
          ),
        );
      }
    }

    const benchSteel = new MeshBuilder();
    const benchMach = new MeshBuilder();

    // Subtle mounting flange bolt heads securing the bench to the winch base hole (x=105, z=0)
    benchMach.addCylinderY(-95, -92.5, 12.5, 24, 105, 0, true);
    benchSteel.addCylinderY(-92.5, -83.5, 10.2, 6, 105, 0, true);

    // Edge Fairlead Guide Pulley Bracket bolted onto front of bench edge (centered on GUIDE_X = 78.0 mm)
    // Mounting plate on front face of bench
    benchSteel.addBox(76 + RIG_DX, -139, 118, 134 + RIG_DX, -108, 124);
    // Small top anchor lip bolted to bench top
    benchSteel.addBox(76 + RIG_DX, BASE_Y_MM, 98, 134 + RIG_DX, -108, 124);
    // 4× M8 mounting bolt heads on top lip & front face
    for (const bx of [84 + RIG_DX, 126 + RIG_DX]) {
      benchMach.addCylinderY(-108, -102, 4.2, 6, bx, 108, true);
      benchMach.addCylinderZ(124, 129, 4.2, 6, bx, -126);
    }

    // Twin outer side cheek plates cradling BOTH the guide pulley (x=69..87, y=29, z=145)
    // AND the upper fixed twin sheaves (x=65.2..74.8 & 81.2..90.8, y=-22, z=155) with ZERO overlap!
    for (const [x0, x1] of [
      [85 + RIG_DX, 91 + RIG_DX], // x = 58..64 (1.2 mm clear of sheave 1 left face x=65.2)
      [119 + RIG_DX, 125 + RIG_DX], // x = 92..98 (1.2 mm clear of sheave 2 right face x=90.8)
    ] as const) {
      // Base arm rising cleanly behind upper sheaves (z=122..134 clears upper sheave rear rim z=137.5 by 3.5 mm!)
      benchSteel.addBox(x0, -139, 122, x1, 44, 134);
      // Side cheek plate reaching forward to carry both guide pulley axle & upper sheave axle
      benchSteel.addBox(x0, -34, 134, x1, 44, 162);
    }
    // Extended rear ear on outer right cheek to anchor the dead-end rope pin at (86, -44, 141)
    benchSteel.addBox(119 + RIG_DX, -51, 134, 125 + RIG_DX, -34, 148);
    // Lower bridge cross-bar tying the twin cheeks together behind the pulley (below upper sheave)
    benchSteel.addBox(91 + RIG_DX, -122, 122, 119 + RIG_DX, -96, 134);

    // Bright machined steel axle pin for edge guide pulley at (GUIDE_X, +29, +145)
    benchMach.addCylinderX(83 + RIG_DX, 127 + RIG_DX, 5.0, 0, 20, GUIDE_Y, GUIDE_Z, true);
    // Bright machined steel axle pin for centered upper transfer sheave at (GUIDE_X, -22, +155)
    benchMach.addCylinderX(83 + RIG_DX, 127 + RIG_DX, 4.0, 0, 20, UPPER_SHEAVE_Y, SHEAVE_Z, true);
    // Dead-end rope anchor pin fixed cleanly below right side at (SHEAVE_X2=86, -44, 141)
    benchMach.addCylinderX(107 + RIG_DX, 126 + RIG_DX, 3.6, 0, 16, UPPER_SHEAVE_Y - 22.0, SHEAVE_Z - R_SHEAVE, true);
    benchSteel.addCylinderX(109 + RIG_DX, 117 + RIG_DX, 5.2, 0, 16, UPPER_SHEAVE_Y - 22.0, SHEAVE_Z - R_SHEAVE, true);

    items.push(uploadMesh(g, benchSteel, MAT.benchSteel, "bench", { isEnv: true }));
    items.push(uploadMesh(g, benchMach, MAT.castMachined, "bench", { isEnv: true }));
  }

  // Rotating Edge Guide Pulley Sheave (R_pitch = 24 mm, R_rim = 29 mm, centered at (105, +29, +145))
  {
    const pulleyBody = new MeshBuilder();
    const pulleyRim = new MeshBuilder();
    pulleyBody.addGroovedSheaveX(GUIDE_X, GUIDE_Y, GUIDE_Z, 18.0, R_GUIDE, 28.5, 5.0, 40);
    // Subtle bright machined spoke/hub & 4 lightening holes effect via offset raised steel pins (makes rotation unmistakable!)
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      pulleyRim.addCylinderX(
        GUIDE_X - 9.4,
        GUIDE_X + 9.4,
        2.4,
        0,
        10,
        GUIDE_Y + 13.0 * Math.cos(a),
        GUIDE_Z + 13.0 * Math.sin(a),
        true,
      );
    }
    pulleyRim.addCylinderX(GUIDE_X - 9.2, GUIDE_X + 9.2, 7.5, 5.0, 24, GUIDE_Y, GUIDE_Z, true);
    items.push(uploadMesh(g, pulleyBody, MAT.pulleySteel, "guide_sheave", { isEnv: true }));
    items.push(uploadMesh(g, pulleyRim, MAT.castMachined, "guide_sheave", { isEnv: true }));
  }

  // Single Centered Upper Transfer Sheave (axis X, centered at GUIDE_X=78, y=-22, z=+155)
  // Every visible sheave carries taut wire rope in-plane & rotates at its exact kinematic speed!
  {
    const uSheave = new MeshBuilder();
    const uSheavePin = new MeshBuilder();
    uSheave.addGroovedSheaveX(GUIDE_X, UPPER_SHEAVE_Y, SHEAVE_Z, 9.6, R_SHEAVE, 17.5, 4.0, 32);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      uSheavePin.addCylinderX(GUIDE_X - 5.1, GUIDE_X + 5.1, 1.8, 0, 8, UPPER_SHEAVE_Y + 9 * Math.cos(a), SHEAVE_Z + 9 * Math.sin(a), true);
    }
    items.push(uploadMesh(g, uSheave, MAT.pulleySteel, "upper_sheave1", { isEnv: true }));
    items.push(uploadMesh(g, uSheavePin, MAT.castMachined, "upper_sheave1", { isEnv: true }));
  }

  // Moving Lower Twin-Sheave Pulley Block + Forged Yellow Clevis Hook + 50 kg Test Weight
  // Built in local mm centered at y_block = BLOCK_Y_MIN; translated by +deltaH vertically!
  {
    const yb = BLOCK_Y_MIN;
    const blockSteel = new MeshBuilder();
    const blockMach = new MeshBuilder();
    const hookYellow = new MeshBuilder();
    const weightDark = new MeshBuilder();

    // Twin steel cheek plates & divider around the 2 moving sheaves
    blockSteel.addBox(86 + RIG_DX, yb - 20, SHEAVE_Z - 19, 91 + RIG_DX, yb + 18, SHEAVE_Z + 19);
    blockSteel.addBox(102.5 + RIG_DX, yb - 20, SHEAVE_Z - 19, 107.5 + RIG_DX, yb + 18, SHEAVE_Z + 19);
    blockSteel.addBox(119 + RIG_DX, yb - 20, SHEAVE_Z - 19, 124 + RIG_DX, yb + 18, SHEAVE_Z + 19);
    // Bottom yoke bridge & machined pin
    blockSteel.addBox(86 + RIG_DX, yb - 26, SHEAVE_Z - 14, 124 + RIG_DX, yb - 16, SHEAVE_Z + 14);
    blockMach.addCylinderX(83 + RIG_DX, 127 + RIG_DX, 4.0, 0, 18, yb, SHEAVE_Z, true);
    blockMach.addCylinderX(83 + RIG_DX, 127 + RIG_DX, 3.5, 0, 14, yb - 21, SHEAVE_Z, true);

    // Forged Safety-Yellow Clevis Hook hanging from yoke pin (y = yb - 26 -> yb - 58)
    const hookPts: Vec3[] = [
      [GUIDE_X, yb - 24, SHEAVE_Z],
      [GUIDE_X, yb - 32, SHEAVE_Z],
      [GUIDE_X, yb - 38, SHEAVE_Z - 4],
      [GUIDE_X, yb - 45, SHEAVE_Z - 9],
      [GUIDE_X, yb - 51, SHEAVE_Z - 6],
      [GUIDE_X, yb - 54, SHEAVE_Z + 1],
      [GUIDE_X, yb - 50, SHEAVE_Z + 9],
      [GUIDE_X, yb - 43, SHEAVE_Z + 11],
      [GUIDE_X, yb - 36, SHEAVE_Z + 8],
    ];
    hookYellow.addTube(hookPts, 3.8, 12, true);
    hookYellow.addSphere(GUIDE_X, yb - 26, SHEAVE_Z, 5.8, 10, 14);

    // Steel safety latch across hook throat
    blockMach.addTube(
      [
        [GUIDE_X, yb - 31, SHEAVE_Z + 3],
        [GUIDE_X, yb - 37, SHEAVE_Z + 8.5],
      ],
      1.3,
      8,
      true,
    );

    // 50 kg Cast-Steel Test Weight hanging cleanly inside hook bowl (y = yb - 96 .. yb - 54)
    // Steel lifting eye ring resting inside the bottom of the hook saddle (y = yb - 50)
    const eyePts: Vec3[] = [];
    for (let i = 0; i <= 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      eyePts.push([GUIDE_X + 6.5 * Math.cos(a), yb - 52 + 6.5 * Math.sin(a), SHEAVE_Z + 1]);
    }
    blockMach.addTube(eyePts, 2.2, 8, false);
    // Lifting neck collar connecting eye to weight body
    weightDark.addCylinderY(yb - 61, yb - 56, 8.5, 18, GUIDE_X, SHEAVE_Z + 1, true);
    // Main cast-steel 50 kg cylindrical test weight with chamfered shoulders
    weightDark.addCylinderY(yb - 96, yb - 61, 21.0, 28, GUIDE_X, SHEAVE_Z + 1, true);
    // Safety-yellow painted top identification band on weight
    hookYellow.addCylinderY(yb - 66, yb - 60.5, 21.4, 28, GUIDE_X, SHEAVE_Z + 1, true);

    items.push(uploadMesh(g, blockSteel, MAT.benchSteel, "lower_block", { isEnv: true }));
    items.push(uploadMesh(g, blockMach, MAT.castMachined, "lower_block", { isEnv: true }));
    items.push(uploadMesh(g, hookYellow, MAT.hookYellow, "lower_block", { isEnv: true }));
    items.push(uploadMesh(g, weightDark, MAT.loadBlock, "lower_block", { isEnv: true }));

    // Moving Lower Sheaves 1 & 2 (each rotates independently at its exact physical angular velocity!)
    const lSh1 = new MeshBuilder();
    const lSh1Pin = new MeshBuilder();
    lSh1.addGroovedSheaveX(SHEAVE_X1, yb, SHEAVE_Z, 9.6, R_SHEAVE, 17.5, 4.0, 32);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      lSh1Pin.addCylinderX(SHEAVE_X1 - 5.1, SHEAVE_X1 + 5.1, 1.8, 0, 8, yb + 9 * Math.cos(a), SHEAVE_Z + 9 * Math.sin(a), true);
    }
    items.push(uploadMesh(g, lSh1, MAT.pulleySteel, "lower_sheave1", { isEnv: true }));
    items.push(uploadMesh(g, lSh1Pin, MAT.castMachined, "lower_sheave1", { isEnv: true }));

    const lSh2 = new MeshBuilder();
    const lSh2Pin = new MeshBuilder();
    lSh2.addGroovedSheaveX(SHEAVE_X2, yb, SHEAVE_Z, 9.6, R_SHEAVE, 17.5, 4.0, 32);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      lSh2Pin.addCylinderX(SHEAVE_X2 - 5.1, SHEAVE_X2 + 5.1, 1.8, 0, 8, yb + 9 * Math.cos(a), SHEAVE_Z + 9 * Math.sin(a), true);
    }
    items.push(uploadMesh(g, lSh2, MAT.pulleySteel, "lower_sheave2", { isEnv: true }));
    items.push(uploadMesh(g, lSh2Pin, MAT.castMachined, "lower_sheave2", { isEnv: true }));
  }

  // 1) Part 3 — Thân (GX15-32 Cast Iron U-Frame Housing)
  {
    const baseCast = new MeshBuilder();
    const baseMach = new MeshBuilder();

    const wallPoly: [number, number][] = [];
    for (let i = 0; i <= 24; i++) {
      const a = Math.PI - (Math.PI * i) / 24;
      wallPoly.push([35 * Math.sin(a), 35 * Math.cos(a)]);
    }
    wallPoly.unshift([-95, -48], [-55, -48], [-25, -35]);
    wallPoly.push([-25, 35], [-55, 48], [-95, 48]);

    // Left wall x=0..20 with hollow Ø35H7 bore (r=17.5)
    baseCast.addExtrudeX(0, 20, wallPoly, { cy: 0, cz: 0, r: 17.5 }, false);
    const nW = wallPoly.length;
    for (let i = 0; i < nW; i++) {
      const p0 = wallPoly[i]!;
      const p1 = wallPoly[(i + 1) % nW]!;
      const a0 = Math.atan2(p0[1], p0[0]);
      const a1 = Math.atan2(p1[1], p1[0]);
      const h0: [number, number] = [17.5 * Math.cos(a0), 17.5 * Math.sin(a0)];
      const h1: [number, number] = [17.5 * Math.cos(a1), 17.5 * Math.sin(a1)];
      baseCast.addQuad([20, p0[0], p0[1]], [20, p1[0], p1[1]], [20, h1[0], h1[1]], [20, h0[0], h0[1]], [1, 0, 0], [1, 0, 0], [1, 0, 0], [1, 0, 0]);
      baseMach.addQuad([0, h0[0], h0[1]], [0, h1[0], h1[1]], [0, p1[0], p1[1]], [0, p0[0], p0[1]], [-1, 0, 0], [-1, 0, 0], [-1, 0, 0], [-1, 0, 0]);
    }
    baseMach.addCylinderX(0, 20, 17.52, 17.5, 48, 0, 0, false);

    // Right wall x=190..210 with stepped Ø35H7 (190..205) + Ø29 (205..210)
    baseCast.addExtrudeX(190, 210, wallPoly, { cy: 0, cz: 0, r: 17.5 }, false);
    for (let i = 0; i < nW; i++) {
      const p0 = wallPoly[i]!;
      const p1 = wallPoly[(i + 1) % nW]!;
      const a0 = Math.atan2(p0[1], p0[0]);
      const a1 = Math.atan2(p1[1], p1[0]);
      const h17_0: [number, number] = [17.5 * Math.cos(a0), 17.5 * Math.sin(a0)];
      const h17_1: [number, number] = [17.5 * Math.cos(a1), 17.5 * Math.sin(a1)];
      const h14_0: [number, number] = [14.5 * Math.cos(a0), 14.5 * Math.sin(a0)];
      const h14_1: [number, number] = [14.5 * Math.cos(a1), 14.5 * Math.sin(a1)];
      baseCast.addQuad([190, h17_0[0], h17_0[1]], [190, h17_1[0], h17_1[1]], [190, p1[0], p1[1]], [190, p0[0], p0[1]], [-1, 0, 0], [-1, 0, 0], [-1, 0, 0], [-1, 0, 0]);
      baseCast.addQuad([210, p0[0], p0[1]], [210, p1[0], p1[1]], [210, h14_1[0], h14_1[1]], [210, h14_0[0], h14_0[1]], [1, 0, 0], [1, 0, 0], [1, 0, 0], [1, 0, 0]);
    }
    baseMach.addLathe(
      [
        [190, 17.5],
        [205, 17.5],
        [205, 14.5],
        [210, 14.5],
      ],
      48,
      false,
      true,
    );

    // Base plate x=0..210, y=-115..-95, z=-48..+48 with Ø14 mounting hole at (105, 0)
    const hx = 105;
    const hr = 7;
    baseCast.addBox(0, -115, -48, hx - hr, -95, 48);
    baseCast.addBox(hx + hr, -115, -48, 210, -95, 48);
    baseCast.addBox(hx - hr, -115, -48, hx + hr, -95, -hr);
    baseCast.addBox(hx - hr, -115, hr, hx + hr, -95, 48);
    const segsH = 24;
    for (let i = 0; i < segsH; i++) {
      const a0 = (i / segsH) * Math.PI * 2;
      const a1 = ((i + 1) / segsH) * Math.PI * 2;
      const px0 = hx + hr * Math.cos(a0);
      const pz0 = hr * Math.sin(a0);
      const px1 = hx + hr * Math.cos(a1);
      const pz1 = hr * Math.sin(a1);
      const bx0 = hx + Math.sign(Math.cos((a0 + a1) * 0.5)) * hr;
      const bz0 = Math.sign(Math.sin((a0 + a1) * 0.5)) * hr;
      baseMach.addQuad(
        [px0, -115, pz0],
        [px0, -95, pz0],
        [px1, -95, pz1],
        [px1, -115, pz1],
        [-Math.cos(a0), 0, -Math.sin(a0)],
        [-Math.cos(a0), 0, -Math.sin(a0)],
        [-Math.cos(a1), 0, -Math.sin(a1)],
        [-Math.cos(a1), 0, -Math.sin(a1)],
      );
      baseCast.addTri([px0, -95, pz0], [px1, -95, pz1], [bx0, -95, bz0], [0, 1, 0], [0, 1, 0], [0, 1, 0]);
      baseMach.addTri([px1, -115, pz1], [px0, -115, pz0], [bx0, -115, bz0], [0, -1, 0], [0, -1, 0], [0, -1, 0]);
    }
    baseMach.addBox(0.5, -115.1, -47.5, 209.5, -115.0, 47.5);

    // Inside strengthening ribs
    for (const [xA, xB, dir] of [[20, 34, 1], [190, 176, -1]] as const) {
      for (const rz of [-40, 40]) {
        const y0 = -95;
        const y1 = -76;
        baseCast.addTri([xA, y0, rz - 4], [xB, y0, rz - 4], [xA, y1, rz - 4], [0, 0, -1], [0, 0, -1], [0, 0, -1]);
        baseCast.addTri([xB, y0, rz + 4], [xA, y0, rz + 4], [xA, y1, rz + 4], [0, 0, 1], [0, 0, 1], [0, 0, 1]);
        const nSl: Vec3 = [dir * 19, 14, 0];
        baseCast.addQuad([xA, y1, rz - 4], [xB, y0, rz - 4], [xB, y0, rz + 4], [xA, y1, rz + 4], nSl, nSl, nSl, nSl);
      }
    }

    const darkHoles = new MeshBuilder();
    for (const [by, bz] of [[25, 0], [-25, 0], [0, 25], [0, -25]] as const) {
      darkHoles.addCylinderX(-0.08, 18, 2.5, 0.2, 16, by, bz, true);
    }

    items.push(uploadMesh(g, baseCast, MAT.castIron, "housing"));
    items.push(uploadMesh(g, baseMach, MAT.castMachined, "housing"));
    items.push(uploadMesh(g, darkHoles, MAT.darkRecess, "housing"));
  }

  // 2) Part 2 — Nắp chặn ổ (GX15-32 Bearing Retaining Cap, 1 mm gap x=-1..0)
  {
    const capOuter = new MeshBuilder();
    const capMach = new MeshBuilder();
    capOuter.addLathe(
      [
        [-6, 0],
        [-6, 35],
        [-1, 35],
        [-1, 17.5],
      ],
      48,
      false,
      false,
    );
    capMach.addLathe(
      [
        [-1, 17.5],
        [5, 17.5],
        [5, 14.5],
        [2, 14.5],
        ...filletPts(2, 11.5, 3, 90, 180, 10).slice(1),
        [-1, 0],
      ],
      48,
      false,
      false,
    );

    const capHoles = new MeshBuilder();
    for (const [by, bz] of [[25, 0], [-25, 0], [0, 25], [0, -25]] as const) {
      capHoles.addCylinderX(-6.05, -5.9, 3.2, 2.5, 16, by, bz, true);
    }

    items.push(uploadMesh(g, capOuter, MAT.castIron, "cap"));
    items.push(uploadMesh(g, capMach, MAT.castMachined, "cap"));
    items.push(uploadMesh(g, capHoles, MAT.darkRecess, "cap"));
  }

  // 3) Part 5 — Trục (C45 Ground Carbon Steel Shaft, L=234 mm: x=5..239)
  {
    const shaft = new MeshBuilder();
    const shaftProfile: [number, number][] = [
      [5, 0],
      [5, 6.5],
      [7, 8.5],
      [15, 8.5],
      [15, 12],
      [29, 12],
      [29, 10],
      [59, 10],
      [59, 8],
      [149, 8],
      [149, 10],
      [177, 10],
      [177, 8.5],
      [204, 8.5],
      [204, 7.5],
      [237, 7.5],
      [239, 5.5],
      [239, 0],
    ];
    shaft.addLathe(shaftProfile, 48, false, false);
    items.push(uploadMesh(g, shaft, MAT.shaftSteel, "shaft"));

    const keyseats = new MeshBuilder();
    keyseats.addBox(33, 7.0, -2.5, 53, 10.12, 2.5);
    keyseats.addBox(219, 4.5, -2.5, 239.02, 7.62, 2.5);
    items.push(uploadMesh(g, keyseats, MAT.darkRecess, "shaft"));
  }

  // 4) Part 4 — Then bằng 5×5×20 (TCVN 2261, Hardened C45 Steel)
  {
    const key = new MeshBuilder();
    key.addBox(33, 7.0, -2.5, 53, 12.0, 2.5);
    items.push(uploadMesh(g, key, MAT.keySteel, "key"));
  }

  // 5) Part 6 — Tang tời kéo (C45 CNC-Turned Cable Drum + Cable Anchor Lug + Red Timing Index Stripe)
  {
    const drumOuter = new MeshBuilder();
    const drumInner = new MeshBuilder();
    const anchorLug = new MeshBuilder();
    const timingStripe = new MeshBuilder();

    const outerRaw: [number, number][] = [
      [0, 10],
      [0, 66.5],
      ...filletPts(3.5, 66.5, 3.5, 180, 0, 14).slice(1),
      [7, 53],
      ...filletPts(10, 53, 3, 180, 270, 8).slice(1),
      [140, 50],
      ...filletPts(140, 53, 3, 270, 360, 8).slice(1),
      [143, 66.5],
      ...filletPts(146.5, 66.5, 3.5, 180, 0, 14).slice(1),
      [150, 10],
    ];
    drumOuter.addLathe(
      outerRaw.map(([u, r]) => [29 + u, r]),
      56,
      false,
      false,
    );

    const innerRaw: [number, number][] = [
      [150, 10],
      [120, 10],
      [120, 22.5],
      [140, 22.5],
      ...filletPts(140, 25.5, 3, 270, 360, 8).slice(1),
      [143, 40],
      ...filletPts(140, 40, 3, 0, 90, 8).slice(1),
      [10, 43],
      ...filletPts(10, 40, 3, 90, 180, 8).slice(1),
      [7, 25.5],
      ...filletPts(10, 25.5, 3, 180, 270, 8).slice(1),
      [30, 22.5],
      [30, 10],
      [0, 10],
    ];
    drumInner.addLathe(
      innerRaw.map(([u, r]) => [29 + u, r]),
      56,
      false,
      false,
    );

    // Machined cable anchor lug bolted to left inner flange face (x = 38.5, y = +53.0, z = 0)
    // Stays 100% locked to the rope start point under spinAngle = -drumTurns * 2π!
    anchorLug.addBox(35.8, 49.0, -5.2, 41.2, 57.5, 5.2);
    anchorLug.addCylinderX(36.0, 42.2, 3.6, 0, 12, 53.0, 0, true);

    // Subtle industrial red timing index stripe on left flange rim (makes drum rotation crystal clear!)
    const segsS = 6;
    const rS = 70.18;
    for (let i = 0; i < segsS; i++) {
      const a0 = -0.18 + (i / segsS) * 0.36;
      const a1 = -0.18 + ((i + 1) / segsS) * 0.36;
      const y0 = rS * Math.cos(a0);
      const z0 = rS * Math.sin(a0);
      const y1 = rS * Math.cos(a1);
      const z1 = rS * Math.sin(a1);
      const n0: Vec3 = [0, Math.cos(a0), Math.sin(a0)];
      const n1: Vec3 = [0, Math.cos(a1), Math.sin(a1)];
      timingStripe.addQuad([30.2, y0, z0], [30.2, y1, z1], [34.8, y1, z1], [34.8, y0, z0], n0, n1, n1, n0);
    }

    items.push(uploadMesh(g, drumOuter, MAT.drumOuter, "drum"));
    items.push(uploadMesh(g, drumInner, MAT.drumInner, "drum"));
    items.push(uploadMesh(g, anchorLug, MAT.boltBlack, "drum"));
    items.push(uploadMesh(g, timingStripe, MAT.indexRed, "drum"));
  }

  // 6) Part 7 — 2× Ổ bi 6003-Z (17×35×10 mm at x=5..15 and x=194..204)
  for (const [x0, grpBase] of [
    [194, "bearingR"],
    [5, "bearingL"],
  ] as const) {
    const br = 3.3;
    const rp = 13.0;
    const aDeg = (Math.asin(1.5 / br) * 180) / Math.PI;
    const dx = Math.sqrt(br * br - 1.5 * 1.5);

    const outerRace = new MeshBuilder();
    const outerProf: [number, number][] = [
      [x0, 14.5],
      [x0 + 5 - dx, 14.5],
      ...filletPts(x0 + 5, rp, br, 180 - aDeg, aDeg, 12).slice(1),
      [x0 + 10, 14.5],
      [x0 + 10, 17.5],
      [x0, 17.5],
    ];
    outerRace.addLathe(outerProf, 48, true, true);
    items.push(uploadMesh(g, outerRace, MAT.bearingSteel, grpBase));

    const innerRace = new MeshBuilder();
    const innerProf: [number, number][] = [
      [x0, 8.5],
      [x0 + 10, 8.5],
      [x0 + 10, 11.5],
      [x0 + 5 + dx, 11.5],
      ...filletPts(x0 + 5, rp, br, 360 - aDeg, 180 + aDeg, 12).slice(1),
      [x0, 11.5],
    ];
    innerRace.addLathe(innerProf, 48, true, true);
    items.push(
      uploadMesh(
        g,
        innerRace,
        MAT.bearingSteel,
        grpBase === "bearingR" ? "bearingR_inner" : "bearingL_inner",
      ),
    );

    const balls = new MeshBuilder();
    const cage = new MeshBuilder();
    for (let i = 0; i < 10; i++) {
      const th = (i / 10) * Math.PI * 2;
      balls.addSphere(x0 + 5, rp * Math.cos(th), rp * Math.sin(th), br, 12, 16);
    }
    cage.addCylinderX(x0 + 1.4, x0 + 2.4, 13.5, 12.4, 36, 0, 0, true);
    cage.addCylinderX(x0 + 7.6, x0 + 8.6, 13.5, 12.4, 36, 0, 0, true);
    for (let i = 0; i < 10; i++) {
      const th = ((i + 0.5) / 10) * Math.PI * 2;
      const by = rp * Math.cos(th);
      const bz = rp * Math.sin(th);
      cage.addCylinderX(x0 + 2.0, x0 + 8.0, 0.75, 0.0, 8, by, bz, false);
    }
    items.push(
      uploadMesh(
        g,
        balls,
        MAT.bearingSteel,
        grpBase === "bearingR" ? "bearingR_balls" : "bearingL_balls",
      ),
    );
    items.push(
      uploadMesh(
        g,
        cage,
        MAT.brassCage,
        grpBase === "bearingR" ? "bearingR_balls" : "bearingL_balls",
      ),
    );

    const shieldBack = new MeshBuilder();
    shieldBack.addCylinderX(x0 + 9.0, x0 + 9.5, 14.45, 11.55, 36, 0, 0, true);
    items.push(uploadMesh(g, shieldBack, MAT.zincShield, grpBase));

    const shieldFront = new MeshBuilder();
    shieldFront.addCylinderX(x0 + 0.5, x0 + 1.0, 14.45, 11.55, 36, 0, 0, true);
    items.push(uploadMesh(g, shieldFront, MAT.zincShield, grpBase, { isShieldFront: true }));
  }

  // 7) Part 8 — Bạc cách (CT3 Turned Steel Spacer, Ø17/Ø24 × 15 at x=179..194)
  {
    const sp = new MeshBuilder();
    sp.addCylinderX(179, 194, 12.0, 8.5, 42, 0, 0, true);
    items.push(uploadMesh(g, sp, MAT.spacerSteel, "spacer"));
  }

  // 8) Part 1 — 4× Vít có vai M5×20 (Black-Oxide CT3 Hex Flange Bolts)
  const boltPos: [number, number, DrawItem["group"]][] = [
    [0, 25, "bolt0"],
    [0, -25, "bolt1"],
    [25, 0, "bolt2"],
    [-25, 0, "bolt3"],
  ];
  for (const [by, bz, bGrp] of boltPos) {
    const bolt = new MeshBuilder();
    bolt.addCylinderX(-6, 13.5, 2.5, 0, 16, by, bz, true);
    bolt.addCylinderX(13.5, 14.0, 2.0, 0, 16, by, bz, true);
    bolt.addCylinderX(-7.2, -6.0, 5.75, 0, 24, by, bz, true);
    bolt.addCylinderX(-11.0, -7.2, 4.6, 0, 6, by, bz, true);
    items.push(uploadMesh(g, bolt, MAT.boltBlack, bGrp));
  }

  // 9) Dynamic Real-Time Single-Piece Ø6 mm Wire Rope (VBO/EBO updated via bufferSubData)
  const dynamicRope = createDynamicRope(g);
  items.push(dynamicRope.item);

  return { items, dynamicRope };
}

// ---------- Shaders (True Linear-Space WebGL2 PBR + High-Contrast Machine-Shop IBL) ----------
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
uniform float uEmissive;
uniform highp sampler2DShadow uShadow;
uniform sampler2D uEnv;
uniform vec2 uEnvRot;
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
  if (uSectionCut > 0.5 && vLocal.z > 0.001) {
    discard;
  }

  vec3 n = normalize(vNorm);
  vec3 v = normalize(uEye - vWorld);

  // CRITICAL: Convert sRGB material palette to linear lighting space FIRST!
  vec3 baseCol = pow(max(uCol, vec3(0.001)), vec3(2.2));
  vec3 cutLin = pow(max(uCutTint, vec3(0.001)), vec3(2.2));
  float rough = uRough;
  float metal = uMetal;

  // Procedural authentic workshop material micro-detail
  if (uPattern > 0.5 && uPattern < 1.5) {
    // GX15-32 sand-cast iron micro-grain normal perturbation
    float g1 = noise(vLocal * 105.0);
    float g2 = noise(vLocal * 260.0);
    float g3 = noise(vLocal * 420.0);
    float grain = g1 * 0.50 + g2 * 0.32 + g3 * 0.18;
    baseCol *= 0.80 + grain * 0.40;
    rough = clamp(rough + (grain - 0.5) * 0.18, 0.48, 0.96);
    vec3 bump = vec3(g1 - 0.5, g2 - 0.5, g3 - 0.5) * 0.22;
    n = normalize(n + bump);
  } else if (uPattern > 1.5 && uPattern < 2.5) {
    // Crisp circumferential CNC lathe-turning striations along X
    float turn = sin(vLocal.x * 680.0) * 0.5 + 0.5;
    float fine = noise(vec3(vLocal.x * 200.0, atan(vLocal.z, vLocal.y) * 16.0, 1.0));
    baseCol *= 0.90 + turn * 0.12 + (fine - 0.5) * 0.08;
    rough = clamp(rough + (turn - 0.5) * 0.06, 0.08, 0.60);
  } else if (uPattern > 2.5 && uPattern < 3.5) {
    // Helical 6-strand greased steel wire rope specular ridges (never white!)
    float ang = atan(vLocal.y, vLocal.z);
    float strand = sin(vLocal.x * 340.0 + vLocal.y * 280.0 + vLocal.z * 280.0 + ang * 6.0) * 0.5 + 0.5;
    float ridge = pow(strand, 1.4);
    baseCol *= 0.46 + ridge * 0.86;
    rough = clamp(mix(0.46, 0.22, ridge), 0.18, 0.65);
  } else if (uPattern > 3.5 && uPattern < 4.5) {
    // Brushed machined steel face
    float br = noise(vec3(vLocal.x * 240.0, vLocal.y * 24.0, vLocal.z * 24.0));
    baseCol *= 0.92 + br * 0.16;
    rough = clamp(rough + (br - 0.5) * 0.07, 0.12, 0.46);
  } else if (uPattern > 4.5) {
    // Oiled butcher-block oak workbench planks
    float plankId = floor(vLocal.z * 6.0);
    float seam = smoothstep(0.028, 0.0, min(fract(vLocal.z * 6.0), 1.0 - fract(vLocal.z * 6.0)));
    float grainWave = sin(vLocal.x * 58.0 + sin(vLocal.z * 24.0 + plankId * 2.7) * 1.9);
    float woodNoise = noise(vec3(vLocal.x * 22.0, vLocal.y * 8.0, vLocal.z * 90.0));
    float toneShift = 0.84 + 0.30 * fract(sin(plankId * 43.17) * 43758.5453);
    baseCol *= toneShift * (0.86 + 0.16 * grainWave + 0.12 * woodNoise);
    baseCol *= (1.0 - seam * 0.42);
    rough = clamp(rough + (woodNoise - 0.5) * 0.16 + seam * 0.18, 0.42, 0.90);
  }

  // Interior solid cross-section hatching when Half-Section Cut is active
  if (!gl_FrontFacing) {
    n = -n;
    if (uSectionCut > 0.5) {
      float hatch = smoothstep(0.42, 0.58, sin((vLocal.x + vLocal.y) * 120.0) * 0.5 + 0.5);
      baseCol = mix(cutLin * 0.82, cutLin * 1.15, hatch * 0.30);
      rough = 0.44;
      metal = clamp(metal * 0.65, 0.15, 0.72);
    }
  }

  vec3 L = normalize(vec3(0.48, 0.92, 0.55));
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
  vec3 diffuse = baseCol * (1.0 - metal) * (irr * 0.85 + nl * sh * vec3(2.05, 1.98, 1.88));
  vec3 specEnv = F * envSpec * (0.74 + 0.26 * sh);
  vec3 specDir = F * min(D, 22.0) * nl * sh * 0.38;
  vec3 col = diffuse + specEnv + specDir;
  if (uEmissive > 0.5) {
    col = baseCol * 1.45;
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
  if (uSectionCut > 0.5 && vLocal.z > 0.001) discard;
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
export function mountWinchWebGLViewer(
  canvas: HTMLCanvasElement,
  onStatus?: (msg: string) => void,
): WinchViewerHandle {
  let disposed = false;
  let assemblyStep = 7;
  let spinning = false;
  let sectionCut = false;
  let showRope = true;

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

  // Dynamic winding physics: 2-DOF elastic cable-drum dynamics + C1 acceleration clamp
  // J_d * θ̈ = τ_drive - R * T_cable - b_visc * θ̇ - τ_Stribeck(θ̇), |α| <= α_max
  const WINCH_DRUM_INERTIA_J = 0.085; // kg·m² (drum + shaft + reflected gearing)
  const WINCH_DRUM_RADIUS_M = R_SPOOL * 1e-3; // 0.053 m pitch radius
  const WINCH_ROPE_E_EFF = 105e9; // Pa (6×19 IWRC wire rope effective modulus)
  const WINCH_ROPE_AREA_M2 = Math.PI * (R_ROPE * 1e-3) * (R_ROPE * 1e-3) * 0.52; // metallic fill factor 0.52
  const WINCH_ROPE_MIN_LEN_M = 0.25; // m (avoids stiffness singularity)
  const WINCH_LOAD_MASS_KG = 50.0; // 50 kg test load on 4:1 hoist tackle
  const WINCH_GRAVITY = 9.81; // m/s²
  const WINCH_STATIC_TENSION_N = (WINCH_LOAD_MASS_KG * WINCH_GRAVITY) / 4.0; // ~122.6 N
  const WINCH_EFF_LOAD_MASS_KG = WINCH_LOAD_MASS_KG / 16.0; // 4:1 tackle reflected mass (m / 4²)
  const WINCH_VISC_B = 0.35; // N·m·s/rad
  const WINCH_STRIBECK_TC = 0.55; // N·m Coulomb torque
  const WINCH_STRIBECK_TS = 0.85; // N·m static torque
  const WINCH_STRIBECK_WS = 0.35; // rad/s Stribeck velocity
  const WINCH_ROPE_DAMP_C = 185.0; // N·s/m Kelvin–Voigt cable damping
  const WINCH_ALPHA_MAX = 18.0; // rad/s² C1 angular acceleration clamp

  const throttle = createThrottleController({
    idleRpm: 16,
    maxRpm: 88,
    inertiaSec: 0.72,
    pulseAmp: 0.14,
    pulseHarmonic: 2,
    autoCycleSec: 6.5,
  });
  let throttleRpm = 0;
  let throttlePct = 0;
  let throttleOmega = 0;
  let drumOmegaRadS = 0;
  let drumAlphaRadS2 = 0;
  let ropeElongM = WINCH_STATIC_TENSION_N / ((WINCH_ROPE_E_EFF * WINCH_ROPE_AREA_M2) / 0.85);
  let ropeLoadLineVelMs = 0;
  let cableTensionN = WINCH_STATIC_TENSION_N;
  let drumTurns = DEFAULT_TURNS;
  let spinDir: 1 | -1 = 1; // +1 = winding in (coils grow, load rises), -1 = paying out
  let endPauseSec = 0;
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
        assemblyStep = Math.max(0, Math.min(7, s));
      },
      getAssemblyProgress: () => assemblyStep,
      setCameraPreset: () => {},
      setSpinning: () => {},
      setThrottle: () => {},
      blipThrottle: () => {},
      setSectionCut: () => {},
      setShowRope: () => {},
      resetView: () => {},
      dispose: () => {},
    };
  }

  const gl = g;
  const mainProg = compileProgram(gl, VS_MAIN, FS_MAIN);
  const depthProg = compileProgram(gl, VS_DEPTH, FS_DEPTH);
  const bgProg = compileProgram(gl, CORE9_BG_VS, CORE9_BG_FS);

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

  const { items: drawItems, dynamicRope } = buildWinchScene(gl);

  const easeRemain = (local: number): number => {
    const r = 1 - Math.max(0, Math.min(1, local));
    return r * r;
  };

  const getGroupTransform = (group: DrawItem["group"]): Float32Array | null => {
    const p = assemblyStep;
    // EXACT lockstep rotation with the wound coils on the drum!
    const spinAngle = -drumTurns * Math.PI * 2;
    const ropeWoundMm = (drumTurns - MIN_TURNS) * (2 * Math.PI * R_SPOOL);
    const deltaH = ropeWoundMm / 4.0;
    const yBlock = BLOCK_Y_MIN + deltaH;

    const rotShaft = mat4RotXAtShaft(spinAngle);
    const rotBalls = mat4RotXAtShaft(spinAngle * 0.42);
    const pulleyAngle = -ropeWoundMm / R_GUIDE;

    switch (group) {
      case "bench":
        return mat4Identity();

      case "guide_sheave":
        return mat4RotXAtMM(pulleyAngle, GUIDE_Y, GUIDE_Z);

      case "upper_sheave1":
        return mat4RotXAtMM((ropeWoundMm * 0.5) / R_SHEAVE, UPPER_SHEAVE_Y, SHEAVE_Z);

      case "lower_block":
        if (!showRope || p <= 6.45) return null;
        return mat4Translate(0, deltaH * SCALE, 0);

      case "lower_sheave1":
        if (!showRope || p <= 6.45) return null;
        return mat4Mul(
          mat4Translate(0, deltaH * SCALE, 0),
          mat4RotXAtMM((-ropeWoundMm * 0.75) / R_SHEAVE, BLOCK_Y_MIN, SHEAVE_Z),
        );

      case "lower_sheave2":
        if (!showRope || p <= 6.45) return null;
        return mat4Mul(
          mat4Translate(0, deltaH * SCALE, 0),
          mat4RotXAtMM((-ropeWoundMm * 0.25) / R_SHEAVE, BLOCK_Y_MIN, SHEAVE_Z),
        );

      case "dynamic_rope":
        if (!showRope || p <= 6.45) return null;
        // Rope vertex positions are already computed in exact live world coordinates!
        return mat4Identity();

      case "housing":
        return mat4Identity();

      case "bearingR": {
        if (p <= 1.001) return null;
        return mat4Translate(easeRemain(p - 1) * 0.85, 0, 0);
      }
      case "bearingR_inner": {
        if (p <= 1.001) return null;
        return mat4Mul(mat4Translate(easeRemain(p - 1) * 0.85, 0, 0), rotShaft);
      }
      case "bearingR_balls": {
        if (p <= 1.001) return null;
        return mat4Mul(mat4Translate(easeRemain(p - 1) * 0.85, 0, 0), rotBalls);
      }

      case "shaft": {
        if (p <= 2.001) return null;
        const lift = p < 3 ? 0.52 : easeRemain(p - 3) * 0.52;
        const slideX = p < 3 ? 0 : -easeRemain(p - 3) * 0.30;
        return mat4Mul(mat4Translate(slideX, lift, 0), rotShaft);
      }
      case "key": {
        if (p <= 2.001) return null;
        const lift = p < 3 ? 0.52 + easeRemain(p - 2) * 0.28 : easeRemain(p - 3) * 0.52;
        const slideX = p < 3 ? 0 : -easeRemain(p - 3) * 0.30;
        return mat4Mul(mat4Translate(slideX, lift, 0), rotShaft);
      }
      case "drum": {
        if (p <= 2.001) return null;
        const lift = p < 3 ? 0.52 : easeRemain(p - 3) * 0.52;
        const subX = p < 3 ? easeRemain(p - 2) * 0.55 : -easeRemain(p - 3) * 0.30;
        return mat4Mul(mat4Translate(subX, lift, 0), rotShaft);
      }
      case "spacer": {
        if (p <= 2.001) return null;
        const lift = p < 3 ? 0.52 : easeRemain(p - 3) * 0.52;
        const subX = p < 3 ? easeRemain(p - 2) * 0.85 : -easeRemain(p - 3) * 0.30;
        return mat4Mul(mat4Translate(subX, lift, 0), rotShaft);
      }

      case "bearingL": {
        if (p <= 4.001) return null;
        return mat4Translate(-easeRemain(p - 4) * 0.85, 0, 0);
      }
      case "bearingL_inner": {
        if (p <= 4.001) return null;
        return mat4Mul(mat4Translate(-easeRemain(p - 4) * 0.85, 0, 0), rotShaft);
      }
      case "bearingL_balls": {
        if (p <= 4.001) return null;
        return mat4Mul(mat4Translate(-easeRemain(p - 4) * 0.85, 0, 0), rotBalls);
      }

      case "cap": {
        if (p <= 5.001) return null;
        return mat4Translate(-easeRemain(p - 5) * 0.92, 0, 0);
      }

      case "bolt0":
      case "bolt1":
      case "bolt2":
      case "bolt3": {
        if (p <= 6.001) return null;
        const order = group === "bolt0" ? 0 : group === "bolt1" ? 0.14 : group === "bolt2" ? 0.28 : 0.42;
        const local = Math.max(0, Math.min(1, (p - 6 - order) / 0.45));
        if (local <= 0.001) return null;
        const by = group === "bolt2" ? 25 : group === "bolt3" ? -25 : 0;
        const bz = group === "bolt0" ? 25 : group === "bolt1" ? -25 : 0;
        return mat4Mul(
          mat4Translate(-easeRemain(local) * 0.72, 0, 0),
          mat4RotXAtMM((1 - local) * 5 * 2 * Math.PI, by, bz),
        );
      }
    }
  };

  const emitStatus = (): void => {
    const idx = Math.max(0, Math.min(WINCH_ASSEMBLY_STEPS.length - 1, Math.ceil(assemblyStep) - 1));
    const info = WINCH_ASSEMBLY_STEPS[idx] ?? WINCH_ASSEMBLY_STEPS[6]!;
    const ropeWoundMm = Math.round((drumTurns - MIN_TURNS) * (2 * Math.PI * R_SPOOL));
    const loadLiftMm = Math.round(ropeWoundMm / 4.0);
    const mode = sectionCut ? " · Cắt 1/2" : "";
    if (assemblyStep >= 6.5 && showRope) {
      const rpmLabel = Math.abs(throttleRpm) >= 0.5 ? ` · ${Math.round(Math.abs(throttleRpm))} RPM` : "";
      const thrLabel = spinning || Math.abs(throttleOmega) > 0.05 ? ` · ${Math.round(throttlePct * 100)}%` : "";
      const tensionLabel = ` · Tension: ${Math.round(cableTensionN)} N · δx: ${(ropeElongM * 1000).toFixed(2)} mm`;
      onStatus?.(
        `WebGL2 PBR · ${drumTurns.toFixed(1)} turns · ΔL +${ropeWoundMm} mm · Load +${loadLiftMm} mm (4:1)${rpmLabel}${thrLabel}${tensionLabel}${mode}`,
      );
    } else {
      onStatus?.(`WebGL2 PBR · Bước ${info.step}/${info.total}: ${info.title}${mode}`);
    }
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

    // Update dynamic rope vertex/index buffers only when drumTurns changes
    if (showRope && assemblyStep > 6.45) {
      dynamicRope.update(drumTurns);
    }

    const target: Vec3 = [panX, panY, panZ];
    const eye: Vec3 = [
      target[0] + Math.sin(yaw) * Math.cos(pitch) * dist,
      target[1] + Math.sin(pitch) * dist,
      target[2] + Math.cos(yaw) * Math.cos(pitch) * dist,
    ];
    const vp = mat4Mul(perspective(0.56, w / h, 0.05, 42), lookAt(eye, target));
    const lightVP = mat4Mul(ortho(3.2, 0.1, 12.0), lookAt([1.9, 3.6, 2.5], [0.0, -0.5, 0.25]));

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
      if (item.count === 0 || item.isEmissive) continue;
      if (sectionCut && item.isShieldFront) continue;
      const m = getGroupTransform(item.group);
      if (!m) continue;
      gl.uniformMatrix4fv(depthProg.u.uModel ?? null, false, m);
      gl.uniform1f(depthProg.u.uSectionCut ?? null, sectionCut && !item.isRope && !item.isEnv ? 1.0 : 0.0);
      gl.bindVertexArray(item.vao);
      gl.drawElements(gl.TRIANGLES, item.count, gl.UNSIGNED_INT, 0);
    }

    // 2) Main pass
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // Real 360° blurred HDR Core 9 machine-shop workshop backdrop
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.useProgram(bgProg.p);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, core9Env.texture);
    gl.uniform1i(bgProg.u.uEnv ?? null, 1);
    gl.uniformMatrix4fv(bgProg.u.uInvVP ?? null, false, invertMat4(vp));
    gl.uniform3fv(bgProg.u.uEye ?? null, eye);
    gl.uniform2fv(bgProg.u.uEnvRot ?? null, CORE9_ENV_ROT);
    gl.uniform1f(bgProg.u.uBlur ?? null, 0.0026);
    gl.bindVertexArray(null);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, shadowTex);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, core9Env.texture);
    gl.useProgram(mainProg.p);
    gl.uniform1i(mainProg.u.uShadow ?? null, 0);
    gl.uniform1i(mainProg.u.uEnv ?? null, 1);
    gl.uniform2fv(mainProg.u.uEnvRot ?? null, CORE9_ENV_ROT);
    gl.uniformMatrix4fv(mainProg.u.uVP ?? null, false, vp);
    gl.uniformMatrix4fv(mainProg.u.uLightVP ?? null, false, lightVP);
    gl.uniform3fv(mainProg.u.uEye ?? null, eye);

    for (const item of drawItems) {
      if (item.count === 0) continue;
      if (sectionCut && item.isShieldFront) continue;
      const m = getGroupTransform(item.group);
      if (!m) continue;
      gl.uniformMatrix4fv(mainProg.u.uModel ?? null, false, m);
      gl.uniform3fv(mainProg.u.uCol ?? null, item.mat.col);
      gl.uniform3fv(mainProg.u.uCutTint ?? null, item.mat.cutTint ?? item.mat.col);
      gl.uniform1f(mainProg.u.uMetal ?? null, item.mat.metal);
      gl.uniform1f(mainProg.u.uRough ?? null, item.mat.rough);
      gl.uniform1f(mainProg.u.uPattern ?? null, item.mat.pattern);
      gl.uniform1f(mainProg.u.uSectionCut ?? null, sectionCut && !item.isRope && !item.isEnv ? 1.0 : 0.0);
      gl.uniform1f(mainProg.u.uEmissive ?? null, item.isEmissive ? 1.0 : 0.0);
      gl.bindVertexArray(item.vao);
      gl.drawElements(gl.TRIANGLES, item.count, gl.UNSIGNED_INT, 0);
    }
    gl.bindVertexArray(null);
  };

  const tick = (nowMs: number): void => {
    rafId = 0;
    if (disposed || !isVisible || !isPageVisible) return;
    const dt = lastFrameMs > 0 ? Math.min(0.15, (nowMs - lastFrameMs) / 1000) : 0.016;
    lastFrameMs = nowMs;

    const stepCableDrumDynamics = (omegaCmdRadS: number, stepDt: number): void => {
      const subSteps = 4;
      const h = Math.max(1e-4, stepDt / subSteps);
      for (let s = 0; s < subSteps; s++) {
        const freeLenM = Math.max(
          WINCH_ROPE_MIN_LEN_M,
          0.38 + (MAX_TURNS - drumTurns) * (2 * Math.PI * WINCH_DRUM_RADIUS_M),
        );
        const kCable = (WINCH_ROPE_E_EFF * WINCH_ROPE_AREA_M2) / freeLenM;

        // Drive torque tracking commanded angular speed + static load feed-forward
        const tauDrive =
          3.2 * (omegaCmdRadS - drumOmegaRadS) +
          WINCH_DRUM_RADIUS_M * WINCH_STATIC_TENSION_N +
          WINCH_VISC_B * omegaCmdRadS;

        // Stribeck friction torque τ_Stribeck(ω)
        const wRatio = Math.abs(drumOmegaRadS) / WINCH_STRIBECK_WS;
        const tauStribeck =
          (WINCH_STRIBECK_TC +
            (WINCH_STRIBECK_TS - WINCH_STRIBECK_TC) * Math.exp(-wRatio * wRatio)) *
          Math.tanh(drumOmegaRadS * 8.0);

        // Drum rotational dynamics with C1 angular acceleration clamp (|α| <= α_max)
        const rawAlpha =
          (tauDrive -
            WINCH_DRUM_RADIUS_M * cableTensionN -
            WINCH_VISC_B * drumOmegaRadS -
            tauStribeck) /
          WINCH_DRUM_INERTIA_J;
        drumAlphaRadS2 = Math.max(-WINCH_ALPHA_MAX, Math.min(WINCH_ALPHA_MAX, rawAlpha));
        drumOmegaRadS += drumAlphaRadS2 * h;

        // Unconditionally stable backward-Euler step for Kelvin–Voigt elastic cable & 4:1 reflected load
        const vDrumLine = drumOmegaRadS * WINCH_DRUM_RADIUS_M;
        const kEff = WINCH_ROPE_DAMP_C + h * kCable;
        const mOverH = WINCH_EFF_LOAD_MASS_KG / h;
        const vLoadNext =
          (mOverH * ropeLoadLineVelMs +
            kEff * vDrumLine +
            kCable * ropeElongM -
            WINCH_STATIC_TENSION_N) /
          (mOverH + kEff);
        ropeElongM = Math.max(0, ropeElongM + h * (vDrumLine - vLoadNext));
        const dxDot = vDrumLine - vLoadNext;
        ropeLoadLineVelMs = vLoadNext;
        cableTensionN = Math.max(0, kCable * ropeElongM + WINCH_ROPE_DAMP_C * dxDot);
      }
    };

    const coasting = spinning || Math.abs(throttleOmega) > 0.02 || Math.abs(drumOmegaRadS) > 0.02;
    if (coasting) {
      if (endPauseSec > 0) {
        // Electromagnetic brake holds drum stationary for 0.35 s before reversing
        throttle.setRunning(false);
        const st = throttle.step(dt, -drumTurns * Math.PI * 2);
        stepCableDrumDynamics(0, dt);
        throttleRpm = (drumOmegaRadS * 60) / (Math.PI * 2);
        throttlePct = st.throttle;
        throttleOmega = st.omegaRadS;
        endPauseSec = Math.max(0, endPauseSec - dt);
        if (endPauseSec === 0 && spinning) {
          throttle.setTargetDirection(spinDir);
          throttle.setRunning(true);
        }
      } else {
        // Soft-stop braking factor when approaching MIN_TURNS or MAX_TURNS
        const distToEnd = spinDir > 0 ? MAX_TURNS - drumTurns : drumTurns - MIN_TURNS;
        const softRamp = Math.max(0.18, Math.min(1.0, distToEnd / 0.28));
        throttle.setTargetDirection(spinDir);
        const st = throttle.step(dt, -drumTurns * Math.PI * 2);
        const omegaCmd = st.omegaRadS * softRamp;
        stepCableDrumDynamics(omegaCmd, dt);
        throttleRpm = (drumOmegaRadS * 60) / (Math.PI * 2);
        throttlePct = st.throttle;
        throttleOmega = omegaCmd;

        const dTurns = (drumOmegaRadS / (Math.PI * 2)) * dt;
        drumTurns += dTurns;
        if (drumTurns >= MAX_TURNS) {
          drumTurns = MAX_TURNS;
          drumOmegaRadS = 0;
          spinDir = -1;
          endPauseSec = 0.35;
          throttle.setRunning(false);
        } else if (drumTurns <= MIN_TURNS) {
          drumTurns = MIN_TURNS;
          drumOmegaRadS = 0;
          spinDir = 1;
          endPauseSec = 0.35;
          throttle.setRunning(false);
        }
      }
      if (nowMs - lastStatusMs > 120) {
        lastStatusMs = nowMs;
        emitStatus();
      }
    } else if (Math.abs(throttleOmega) !== 0 || Math.abs(drumOmegaRadS) > 0) {
      stepCableDrumDynamics(0, dt);
      throttleRpm = 0;
      throttleOmega = 0;
      drumOmegaRadS = 0;
      drumAlphaRadS2 = 0;
      throttlePct = 0;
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
    if ((camAnimating || spinning || Math.abs(throttleOmega) > 0.02) && !disposed) {
      rafId = requestAnimationFrame(tick);
    }
  };

  const scheduleDraw = (): void => {
    if (rafId || disposed || !isVisible || !isPageVisible) return;
    rafId = requestAnimationFrame(tick);
  };

  const core9Env = loadCore9WorkshopEnv(gl, () => scheduleDraw());

  const applyCameraPreset = (preset: WinchCameraPreset): void => {
    const cfg = CAMERA_PRESETS[preset];
    targetYaw = cfg.yaw;
    targetPitch = cfg.pitch;
    targetDist = cfg.dist;
    targetPanX = 0;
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
    dist = Math.max(1.25, Math.min(10.5, dist * (1 + ev.deltaY * 0.001)));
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
    setSpinning: (on: boolean) => {
      spinning = on;
      endPauseSec = 0;
      throttle.setTargetDirection(spinDir);
      throttle.setRunning(on);
      lastFrameMs = 0;
      if (on || Math.abs(throttleOmega) > 0.02) scheduleDraw();
      emitStatus();
    },
    setThrottle: (val: number | null) => {
      throttle.setManualThrottle(val);
      if (spinning || Math.abs(throttleOmega) > 0.02) scheduleDraw();
      emitStatus();
    },
    blipThrottle: () => {
      if (!spinning) {
        spinning = true;
        throttle.setTargetDirection(spinDir);
        throttle.setRunning(true);
      }
      throttle.blip();
      lastFrameMs = 0;
      scheduleDraw();
      emitStatus();
    },
    setSectionCut: (on: boolean) => {
      sectionCut = on;
      emitStatus();
      scheduleDraw();
    },
    setShowRope: (on: boolean) => {
      showRope = on;
      emitStatus();
      scheduleDraw();
    },
    resetView: () => {
      assemblyStep = 7;
      spinning = false;
      sectionCut = false;
      drumTurns = DEFAULT_TURNS;
      spinDir = 1;
      endPauseSec = 0;
      throttle.reset();
      throttleRpm = 0;
      throttlePct = 0;
      throttleOmega = 0;
      drumOmegaRadS = 0;
      drumAlphaRadS2 = 0;
      ropeElongM = WINCH_STATIC_TENSION_N / ((WINCH_ROPE_E_EFF * WINCH_ROPE_AREA_M2) / 0.85);
      ropeLoadLineVelMs = 0;
      cableTensionN = WINCH_STATIC_TENSION_N;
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
