// Shared Core 9 WebGL2 PBR Procedural Machine Engine
// Powers mechanical assemblies (GOM InventorWizard blueprints & ME Lab LMS exam models)
// with mathematically guaranteed outward-wound geometry, Karis Split-Sum BRDF,
// Khronos PBR Neutral tone mapping, 1024px PCF shadows, T-slot machinist table,
// and 360° HDR Workshop IBL.

import {
  FLOW_KIND_STYLE,
  getDefaultFlowVisible,
  getMachineFlowStreams,
  type FlowStreamDef,
} from "./machines/flow-streams";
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

// ════════════════════════════════════════════════════════════════════════════
// 1. PUBLIC TYPES & CALIBRATED CORE 9 PBR MATERIAL PALETTE
// ════════════════════════════════════════════════════════════════════════════

export type Vec3 = [number, number, number];

export type PbrMatKey =
  | "castIron"
  | "ral7031"
  | "ral3009"
  | "brass"
  | "brassBurner"
  | "bronze"
  | "copper"
  | "steel"
  | "chrome"
  | "alu"
  | "darkSteel"
  | "blackOxide"
  | "oak"
  | "glass"
  | "pvcu"
  | "rubber"
  | "oilRed"
  | "blueEnamel"
  | "machineryGreen";

export interface PbrMaterialDef {
  /** Base color in sRGB 0..1 (converted to linear in fragment shader). */
  col: Vec3;
  metal: number;
  rough: number;
  /** 0 smooth, 1 sand-cast micro-grain, 2 lathe striations, 3 brushed metal, 4 oiled oak wood, 5 glass/clear, 6 painted stipple */
  pattern: number;
  /** Optional cutaway interior hatch tint in sRGB 0..1. */
  cutTint?: Vec3;
  /** Optional alpha < 1 for transparent materials (e.g. sight glass). */
  alpha?: number;
}

export const PBR_MATERIALS: Record<PbrMatKey, PbrMaterialDef> = {
  castIron: {
    col: [52 / 255, 58 / 255, 65 / 255],
    metal: 0.24,
    rough: 0.78,
    pattern: 1,
    cutTint: [128 / 255, 134 / 255, 142 / 255],
  },
  ral7031: {
    // Blue-grey industrial enamel (matte-satin machine tool finish)
    col: [79 / 255, 97 / 255, 110 / 255],
    metal: 0.08,
    rough: 0.48,
    pattern: 6,
    cutTint: [126 / 255, 136 / 255, 146 / 255],
  },
  ral3009: {
    // Oxide red industrial primer/enamel
    col: [112 / 255, 52 / 255, 44 / 255],
    metal: 0.06,
    rough: 0.52,
    pattern: 6,
    cutTint: [152 / 255, 96 / 255, 86 / 255],
  },
  brass: {
    col: [222 / 255, 178 / 255, 64 / 255],
    metal: 0.95,
    rough: 0.21,
    pattern: 2,
    cutTint: [204 / 255, 158 / 255, 50 / 255],
  },
  brassBurner: {
    // Slightly aged satin-heated brass
    col: [188 / 255, 142 / 255, 62 / 255],
    metal: 0.90,
    rough: 0.34,
    pattern: 2,
    cutTint: [194 / 255, 146 / 255, 58 / 255],
  },
  bronze: {
    col: [196 / 255, 132 / 255, 72 / 255],
    metal: 0.92,
    rough: 0.24,
    pattern: 2,
    cutTint: [180 / 255, 116 / 255, 62 / 255],
  },
  copper: {
    col: [218 / 255, 118 / 255, 80 / 255],
    metal: 0.95,
    rough: 0.20,
    pattern: 3,
    cutTint: [198 / 255, 102 / 255, 68 / 255],
  },
  steel: {
    col: [204 / 255, 210 / 255, 218 / 255],
    metal: 0.90,
    rough: 0.22,
    pattern: 2,
    cutTint: [176 / 255, 182 / 255, 190 / 255],
  },
  chrome: {
    col: [228 / 255, 232 / 255, 238 / 255],
    metal: 0.98,
    rough: 0.11,
    pattern: 2,
    cutTint: [198 / 255, 204 / 255, 212 / 255],
  },
  alu: {
    col: [210 / 255, 216 / 255, 224 / 255],
    metal: 0.91,
    rough: 0.26,
    pattern: 3,
    cutTint: [184 / 255, 190 / 255, 198 / 255],
  },
  darkSteel: {
    col: [78 / 255, 84 / 255, 92 / 255],
    metal: 0.86,
    rough: 0.34,
    pattern: 2,
    cutTint: [122 / 255, 128 / 255, 136 / 255],
  },
  blackOxide: {
    col: [38 / 255, 42 / 255, 48 / 255],
    metal: 0.78,
    rough: 0.32,
    pattern: 0,
    cutTint: [78 / 255, 84 / 255, 92 / 255],
  },
  oak: {
    col: [138 / 255, 92 / 255, 52 / 255],
    metal: 0.02,
    rough: 0.62,
    pattern: 4,
    cutTint: [112 / 255, 74 / 255, 42 / 255],
  },
  glass: {
    col: [204 / 255, 224 / 255, 232 / 255],
    metal: 0.0,
    rough: 0.06,
    pattern: 5,
    cutTint: [186 / 255, 212 / 255, 224 / 255],
    alpha: 0.34,
  },
  pvcu: {
    col: [58 / 255, 64 / 255, 72 / 255],
    metal: 0.02,
    rough: 0.56,
    pattern: 0,
    cutTint: [82 / 255, 88 / 255, 96 / 255],
  },
  rubber: {
    col: [30 / 255, 32 / 255, 36 / 255],
    metal: 0.02,
    rough: 0.88,
    pattern: 0,
    cutTint: [54 / 255, 58 / 255, 64 / 255],
  },
  oilRed: {
    col: [178 / 255, 38 / 255, 32 / 255],
    metal: 0.08,
    rough: 0.34,
    pattern: 0,
    cutTint: [168 / 255, 68 / 255, 62 / 255],
  },
  blueEnamel: {
    col: [36 / 255, 88 / 255, 138 / 255],
    metal: 0.10,
    rough: 0.38,
    pattern: 6,
    cutTint: [78 / 255, 118 / 255, 158 / 255],
  },
  machineryGreen: {
    // Classic industrial olive/machinery green enamel (matching P0004 centrifugal pump)
    col: [78 / 255, 112 / 255, 58 / 255],
    metal: 0.08,
    rough: 0.46,
    pattern: 6,
    cutTint: [112 / 255, 140 / 255, 92 / 255],
  },
};

export interface MachinePartDef {
  name: string;
  mat: PbrMatKey;
  step: number;
  explodeOffset: Vec3;
  cuttable?: boolean;
  mesh: PbrMeshBuilder;
  dynamicGroup?: string;
  /** Optional explicit screw-in axis for threaded fasteners during assembly animation. */
  screwAxis?: "x" | "y" | "z";
}

export type DynamicTransformMap = Record<string, Float32Array>;

export interface MachineStepSpec {
  title: string;
  titleEn: string;
  detail: string;
  detailEn: string;
}

export type MachineCameraPreset = "iso" | "front" | "top" | "side";

export interface ProceduralMachineSpec {
  id: string;
  name: string;
  nameEn: string;
  scaleMmToWorld?: number;
  centerMm: Vec3;
  baseYmm: number;
  benchWidthMm: number;
  benchDepthMm: number;
  benchCenterXmm?: number;
  benchFrontZmm?: number;
  steps: readonly MachineStepSpec[];
  presets: Record<MachineCameraPreset, { yaw: number; pitch: number; dist: number }>;
  defaultRpm: number;
  maxRpm: number;
  hasReverse?: boolean;
  cutPlaneAxis?: "x" | "y" | "z";
  cutPlaneDefault?: number;
  buildParts: () => MachinePartDef[];
  updateKinematics: (thetaRad: number, revBlend: number, timeSec: number) => DynamicTransformMap;
}

export interface ProceduralViewerStatus {
  running: boolean;
  reverse: boolean;
  cutaway: boolean;
  cutawayPosMm: number;
  flowVisible: boolean;
  assemblyStep: number;
  totalSteps: number;
  rpm: number;
  throttle: number;
  autoCycle: boolean;
  thetaRad: number;
}

export interface PickedPartInfo {
  index: number;
  name: string;
  material: string;
  screenX: number;
  screenY: number;
}

export interface WebGLPbrOptions {
  onPartPick?: (part: PickedPartInfo | null) => void;
  /** Optional per-frame callback invoked after camera matrices update (e.g. for SE(3) 3D spatial pin projection). */
  onCameraFrame?: () => void;
}

export interface ProceduralViewerHandle {
  setAssemblyProgress: (step: number) => void;
  getAssemblyProgress: () => number;
  setCameraPreset: (preset: MachineCameraPreset) => void;
  setOrtho: (on: boolean) => void;
  setRunning: (on: boolean) => void;
  setReverse: (rev: boolean) => void;
  setCutaway: (on: boolean, posMm?: number) => void;
  setCutawayPos: (posMm: number) => void;
  setFlowVisible: (enabled: boolean) => void;
  getFlowVisible: () => boolean;
  setThrottle: (val: number | null) => void;
  triggerRev: () => void;
  blipThrottle: () => void;
  pickPartAtClientPoint: (clientX: number, clientY: number) => PickedPartInfo | null;
  /** Projects a 3D world-space anchor [x, y, z] through the live viewProj matrix into [0..1] normalized canvas coords. */
  projectWorldToNormScreen: (worldPos: [number, number, number]) => { xNorm: number; yNorm: number; visible: boolean };
  /** Unprojects [0..1] normalized canvas coords onto the picked part surface (or camera target plane fallback) in 3D world space. */
  unprojectNormScreenToWorld: (xNorm: number, yNorm: number) => [number, number, number];
  resetView: () => void;
  dispose: () => void;
}

// ════════════════════════════════════════════════════════════════════════════
// 2. LINEAR ALGEBRA & 4×4 COLUMN-MAJOR MATRIX HELPERS (mm space)
// ════════════════════════════════════════════════════════════════════════════

function sub3(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function add3(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

function scale3(a: Vec3, s: number): Vec3 {
  return [a[0] * s, a[1] * s, a[2] * s];
}

function cross3(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function dot3(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function norm3(a: Vec3): Vec3 {
  const l = Math.hypot(a[0], a[1], a[2]);
  return l > 1e-10 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 1, 0];
}

export function mat4Identity(): Float32Array {
  const m = new Float32Array(16);
  m[0] = 1;
  m[5] = 1;
  m[10] = 1;
  m[15] = 1;
  return m;
}

export function mat4Mul(a: Float32Array, b: Float32Array): Float32Array {
  const o = new Float32Array(16);
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      let s = 0;
      for (let k = 0; k < 4; k++) {
        s += (a[k * 4 + i] ?? 0) * (b[j * 4 + k] ?? 0);
      }
      o[j * 4 + i] = s;
    }
  }
  return o;
}

export function mat4Translate(x: number, y: number, z: number): Float32Array {
  const m = mat4Identity();
  m[12] = x;
  m[13] = y;
  m[14] = z;
  return m;
}

export function mat4Scale(sx: number, sy: number, sz: number): Float32Array {
  const m = mat4Identity();
  m[0] = sx;
  m[5] = sy;
  m[10] = sz;
  return m;
}

export function mat4RotateX(angleRad: number): Float32Array {
  const c = Math.cos(angleRad);
  const s = Math.sin(angleRad);
  const m = mat4Identity();
  m[5] = c;
  m[6] = s;
  m[9] = -s;
  m[10] = c;
  return m;
}

export function mat4RotateY(angleRad: number): Float32Array {
  const c = Math.cos(angleRad);
  const s = Math.sin(angleRad);
  const m = mat4Identity();
  m[0] = c;
  m[2] = -s;
  m[8] = s;
  m[10] = c;
  return m;
}

export function mat4RotateZ(angleRad: number): Float32Array {
  const c = Math.cos(angleRad);
  const s = Math.sin(angleRad);
  const m = mat4Identity();
  m[0] = c;
  m[1] = s;
  m[4] = -s;
  m[5] = c;
  return m;
}

export function mat4PivotRotX(angleRad: number, py: number, pz: number): Float32Array {
  return mat4Mul(
    mat4Translate(0, py, pz),
    mat4Mul(mat4RotateX(angleRad), mat4Translate(0, -py, -pz)),
  );
}

export function mat4PivotRotY(angleRad: number, px: number, pz: number): Float32Array {
  return mat4Mul(
    mat4Translate(px, 0, pz),
    mat4Mul(mat4RotateY(angleRad), mat4Translate(-px, 0, -pz)),
  );
}

export function mat4PivotRotZ(angleRad: number, px: number, py: number): Float32Array {
  return mat4Mul(
    mat4Translate(px, py, 0),
    mat4Mul(mat4RotateZ(angleRad), mat4Translate(-px, -py, 0)),
  );
}

/**
 * Maps a unit bar built along +Y from (0,0,0) to (0,1,0) so it connects
 * pin (x0, y0, z) directly to pin (x1, y1, z) in mm space.
 */
export function mat4LinkXY(x0: number, y0: number, x1: number, y1: number, z = 0): Float32Array {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const angle = -Math.atan2(dx, dy);
  return mat4Mul(
    mat4Translate(x0, y0, z),
    mat4Mul(mat4RotateZ(angle), mat4Scale(1, len, 1)),
  );
}

function lookAt(e: Vec3, t: Vec3): Float32Array {
  const z = norm3(sub3(e, t));
  const upRef: Vec3 = Math.abs(z[1]) > 0.99 ? [0, 0, -1] : [0, 1, 0];
  const x = norm3(cross3(upRef, z));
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

export function mat4Ortho(
  left: number,
  right: number,
  bottom: number,
  top: number,
  near: number,
  far: number,
): Float32Array {
  const rl = right - left;
  const tb = top - bottom;
  const fn = far - near;
  return new Float32Array([
    2 / rl, 0, 0, 0,
    0, 2 / tb, 0, 0,
    0, 0, -2 / fn, 0,
    -(right + left) / rl, -(top + bottom) / tb, -(far + near) / fn, 1,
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

// ════════════════════════════════════════════════════════════════════════════
// 3. PBR MESH BUILDER (Mathematically Enforced Outward CCW Winding in mm)
// ════════════════════════════════════════════════════════════════════════════

export class PbrMeshBuilder {
  /** Interleaved [px, py, pz, nx, ny, nz, ...] in mm coordinates. */
  verts: number[] = [];
  idx: number[] = [];

  private pushVert(p: Vec3, n: Vec3): number {
    const id = this.verts.length / 6;
    const nn = norm3(n);
    this.verts.push(p[0], p[1], p[2], nn[0], nn[1], nn[2]);
    return id;
  }

  /**
   * Adds a triangle with mathematically verified CCW outward winding:
   * if geometric cross(b-a, c-a) opposes the expected outward normal,
   * swaps b and c automatically so gl_FrontFacing is guaranteed true.
   */
  addTri(a: Vec3, b: Vec3, c: Vec3, na?: Vec3, nb?: Vec3, nc?: Vec3): void {
    const g = cross3(sub3(b, a), sub3(c, a));
    const gLen = Math.hypot(g[0], g[1], g[2]);
    if (gLen < 1e-11) return;
    const gn: Vec3 = [g[0] / gLen, g[1] / gLen, g[2] / gLen];

    let pB = b;
    let pC = c;
    let nA = na ?? gn;
    let nB = nb ?? gn;
    let nC = nc ?? gn;

    if (na || nb || nc) {
      const avg = add3(add3(nA, nB), nC);
      if (dot3(g, avg) < 0) {
        pB = c;
        pC = b;
        const tmp = nB;
        nB = nC;
        nC = tmp;
      }
    }

    const i0 = this.pushVert(a, nA);
    const i1 = this.pushVert(pB, nB);
    const i2 = this.pushVert(pC, nC);
    this.idx.push(i0, i1, i2);
  }

  /** Adds an outward-wound quad split along (a,b,c) and (a,c,d). */
  addQuad(a: Vec3, b: Vec3, c: Vec3, d: Vec3, na?: Vec3, nb?: Vec3, nc?: Vec3, nd?: Vec3): void {
    const g = cross3(sub3(b, a), sub3(c, a));
    const g2 = cross3(sub3(c, a), sub3(d, a));
    const gSum = add3(g, g2);
    const gLen = Math.hypot(gSum[0], gSum[1], gSum[2]);
    if (gLen < 1e-11) return;
    const gn: Vec3 = [gSum[0] / gLen, gSum[1] / gLen, gSum[2] / gLen];

    const nA = na ?? gn;
    const nB = nb ?? gn;
    const nC = nc ?? gn;
    const nD = nd ?? gn;
    const avg = add3(add3(nA, nB), add3(nC, nD));

    if ((na || nb || nc || nd) && dot3(gSum, avg) < 0) {
      const i0 = this.pushVert(a, nA);
      const i1 = this.pushVert(d, nD);
      const i2 = this.pushVert(c, nC);
      const i3 = this.pushVert(b, nB);
      this.idx.push(i0, i1, i2, i0, i2, i3);
    } else {
      const i0 = this.pushVert(a, nA);
      const i1 = this.pushVert(b, nB);
      const i2 = this.pushVert(c, nC);
      const i3 = this.pushVert(d, nD);
      this.idx.push(i0, i1, i2, i0, i2, i3);
    }
  }

  addBox(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): void {
    const lx0 = Math.min(x0, x1);
    const lx1 = Math.max(x0, x1);
    const ly0 = Math.min(y0, y1);
    const ly1 = Math.max(y0, y1);
    const lz0 = Math.min(z0, z1);
    const lz1 = Math.max(z0, z1);
    if (lx1 - lx0 < 1e-6 || ly1 - ly0 < 1e-6 || lz1 - lz0 < 1e-6) return;

    const p000: Vec3 = [lx0, ly0, lz0];
    const p100: Vec3 = [lx1, ly0, lz0];
    const p110: Vec3 = [lx1, ly1, lz0];
    const p010: Vec3 = [lx0, ly1, lz0];
    const p001: Vec3 = [lx0, ly0, lz1];
    const p101: Vec3 = [lx1, ly0, lz1];
    const p111: Vec3 = [lx1, ly1, lz1];
    const p011: Vec3 = [lx0, ly1, lz1];

    // +Z front
    this.addQuad(p001, p101, p111, p011, [0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 0, 1]);
    // -Z back
    this.addQuad(p100, p000, p010, p110, [0, 0, -1], [0, 0, -1], [0, 0, -1], [0, 0, -1]);
    // +Y top
    this.addQuad(p011, p111, p110, p010, [0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0]);
    // -Y bottom
    this.addQuad(p000, p100, p101, p001, [0, -1, 0], [0, -1, 0], [0, -1, 0], [0, -1, 0]);
    // +X right
    this.addQuad(p101, p100, p110, p111, [1, 0, 0], [1, 0, 0], [1, 0, 0], [1, 0, 0]);
    // -X left
    this.addQuad(p000, p001, p011, p010, [-1, 0, 0], [-1, 0, 0], [-1, 0, 0], [-1, 0, 0]);
  }

  /** Solid or hollow cylinder along X axis. */
  addCylinderX(
    x0: number,
    x1: number,
    rOut: number,
    rIn = 0,
    cy = 0,
    cz = 0,
    segs = 32,
  ): void {
    const aX = Math.min(x0, x1);
    const bX = Math.max(x0, x1);
    if (bX - aX < 1e-6 || rOut <= 1e-6) return;
    const inner = Math.max(0, Math.min(rIn, rOut - 1e-4));
    const nSeg = Math.max(6, Math.round(segs));

    for (let s = 0; s < nSeg; s++) {
      const a0 = (s / nSeg) * Math.PI * 2;
      const a1 = ((s + 1) / nSeg) * Math.PI * 2;
      const c0 = Math.cos(a0);
      const s0 = Math.sin(a0);
      const c1 = Math.cos(a1);
      const s1 = Math.sin(a1);
      const n0: Vec3 = [0, c0, s0];
      const n1: Vec3 = [0, c1, s1];

      // Outer wall
      this.addQuad(
        [aX, cy + rOut * c0, cz + rOut * s0],
        [bX, cy + rOut * c0, cz + rOut * s0],
        [bX, cy + rOut * c1, cz + rOut * s1],
        [aX, cy + rOut * c1, cz + rOut * s1],
        n0, n0, n1, n1,
      );

      if (inner > 1e-5) {
        // Inner wall
        this.addQuad(
          [bX, cy + inner * c0, cz + inner * s0],
          [aX, cy + inner * c0, cz + inner * s0],
          [aX, cy + inner * c1, cz + inner * s1],
          [bX, cy + inner * c1, cz + inner * s1],
          [0, -c0, -s0], [0, -c0, -s0], [0, -c1, -s1], [0, -c1, -s1],
        );
        // +X annular ring
        this.addQuad(
          [bX, cy + inner * c0, cz + inner * s0],
          [bX, cy + rOut * c0, cz + rOut * s0],
          [bX, cy + rOut * c1, cz + rOut * s1],
          [bX, cy + inner * c1, cz + inner * s1],
          [1, 0, 0], [1, 0, 0], [1, 0, 0], [1, 0, 0],
        );
        // -X annular ring
        this.addQuad(
          [aX, cy + rOut * c0, cz + rOut * s0],
          [aX, cy + inner * c0, cz + inner * s0],
          [aX, cy + inner * c1, cz + inner * s1],
          [aX, cy + rOut * c1, cz + rOut * s1],
          [-1, 0, 0], [-1, 0, 0], [-1, 0, 0], [-1, 0, 0],
        );
      } else {
        // Solid caps
        this.addTri(
          [bX, cy, cz],
          [bX, cy + rOut * c0, cz + rOut * s0],
          [bX, cy + rOut * c1, cz + rOut * s1],
          [1, 0, 0], [1, 0, 0], [1, 0, 0],
        );
        this.addTri(
          [aX, cy, cz],
          [aX, cy + rOut * c1, cz + rOut * s1],
          [aX, cy + rOut * c0, cz + rOut * s0],
          [-1, 0, 0], [-1, 0, 0], [-1, 0, 0],
        );
      }
    }
  }

  /** Solid or hollow cylinder along Y axis. */
  addCylinderY(
    y0: number,
    y1: number,
    rOut: number,
    rIn = 0,
    cx = 0,
    cz = 0,
    segs = 32,
  ): void {
    const aY = Math.min(y0, y1);
    const bY = Math.max(y0, y1);
    if (bY - aY < 1e-6 || rOut <= 1e-6) return;
    const inner = Math.max(0, Math.min(rIn, rOut - 1e-4));
    const nSeg = Math.max(6, Math.round(segs));

    for (let s = 0; s < nSeg; s++) {
      const a0 = (s / nSeg) * Math.PI * 2;
      const a1 = ((s + 1) / nSeg) * Math.PI * 2;
      const c0 = Math.cos(a0);
      const s0 = Math.sin(a0);
      const c1 = Math.cos(a1);
      const s1 = Math.sin(a1);
      const n0: Vec3 = [c0, 0, s0];
      const n1: Vec3 = [c1, 0, s1];

      // Outer wall
      this.addQuad(
        [cx + rOut * c0, aY, cz + rOut * s0],
        [cx + rOut * c1, aY, cz + rOut * s1],
        [cx + rOut * c1, bY, cz + rOut * s1],
        [cx + rOut * c0, bY, cz + rOut * s0],
        n0, n1, n1, n0,
      );

      if (inner > 1e-5) {
        // Inner wall
        this.addQuad(
          [cx + inner * c1, aY, cz + inner * s1],
          [cx + inner * c0, aY, cz + inner * s0],
          [cx + inner * c0, bY, cz + inner * s0],
          [cx + inner * c1, bY, cz + inner * s1],
          [-c1, 0, -s1], [-c0, 0, -s0], [-c0, 0, -s0], [-c1, 0, -s1],
        );
        // +Y top ring
        this.addQuad(
          [cx + inner * c0, bY, cz + inner * s0],
          [cx + rOut * c0, bY, cz + rOut * s0],
          [cx + rOut * c1, bY, cz + rOut * s1],
          [cx + inner * c1, bY, cz + inner * s1],
          [0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0],
        );
        // -Y bottom ring
        this.addQuad(
          [cx + rOut * c0, aY, cz + rOut * s0],
          [cx + inner * c0, aY, cz + inner * s0],
          [cx + inner * c1, aY, cz + inner * s1],
          [cx + rOut * c1, aY, cz + rOut * s1],
          [0, -1, 0], [0, -1, 0], [0, -1, 0], [0, -1, 0],
        );
      } else {
        this.addTri(
          [cx, bY, cz],
          [cx + rOut * c1, bY, cz + rOut * s1],
          [cx + rOut * c0, bY, cz + rOut * s0],
          [0, 1, 0], [0, 1, 0], [0, 1, 0],
        );
        this.addTri(
          [cx, aY, cz],
          [cx + rOut * c0, aY, cz + rOut * s0],
          [cx + rOut * c1, aY, cz + rOut * s1],
          [0, -1, 0], [0, -1, 0], [0, -1, 0],
        );
      }
    }
  }

  /** Solid or hollow cylinder along Z axis. */
  addCylinderZ(
    z0: number,
    z1: number,
    rOut: number,
    rIn = 0,
    cx = 0,
    cy = 0,
    segs = 32,
  ): void {
    const aZ = Math.min(z0, z1);
    const bZ = Math.max(z0, z1);
    if (bZ - aZ < 1e-6 || rOut <= 1e-6) return;
    const inner = Math.max(0, Math.min(rIn, rOut - 1e-4));
    const nSeg = Math.max(6, Math.round(segs));

    for (let s = 0; s < nSeg; s++) {
      const a0 = (s / nSeg) * Math.PI * 2;
      const a1 = ((s + 1) / nSeg) * Math.PI * 2;
      const c0 = Math.cos(a0);
      const s0 = Math.sin(a0);
      const c1 = Math.cos(a1);
      const s1 = Math.sin(a1);
      const n0: Vec3 = [c0, s0, 0];
      const n1: Vec3 = [c1, s1, 0];

      // Outer wall
      this.addQuad(
        [cx + rOut * c0, cy + rOut * s0, aZ],
        [cx + rOut * c1, cy + rOut * s1, aZ],
        [cx + rOut * c1, cy + rOut * s1, bZ],
        [cx + rOut * c0, cy + rOut * s0, bZ],
        n0, n1, n1, n0,
      );

      if (inner > 1e-5) {
        // Inner wall
        this.addQuad(
          [cx + inner * c1, cy + inner * s1, aZ],
          [cx + inner * c0, cy + inner * s0, aZ],
          [cx + inner * c0, cy + inner * s0, bZ],
          [cx + inner * c1, cy + inner * s1, bZ],
          [-c1, -s1, 0], [-c0, -s0, 0], [-c0, -s0, 0], [-c1, -s1, 0],
        );
        // +Z front ring
        this.addQuad(
          [cx + inner * c0, cy + inner * s0, bZ],
          [cx + rOut * c0, cy + rOut * s0, bZ],
          [cx + rOut * c1, cy + rOut * s1, bZ],
          [cx + inner * c1, cy + inner * s1, bZ],
          [0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 0, 1],
        );
        // -Z back ring
        this.addQuad(
          [cx + rOut * c0, cy + rOut * s0, aZ],
          [cx + inner * c0, cy + inner * s0, aZ],
          [cx + inner * c1, cy + inner * s1, aZ],
          [cx + rOut * c1, cy + rOut * s1, aZ],
          [0, 0, -1], [0, 0, -1], [0, 0, -1], [0, 0, -1],
        );
      } else {
        this.addTri(
          [cx, cy, bZ],
          [cx + rOut * c0, cy + rOut * s0, bZ],
          [cx + rOut * c1, cy + rOut * s1, bZ],
          [0, 0, 1], [0, 0, 1], [0, 0, 1],
        );
        this.addTri(
          [cx, cy, aZ],
          [cx + rOut * c1, cy + rOut * s1, aZ],
          [cx + rOut * c0, cy + rOut * s0, aZ],
          [0, 0, -1], [0, 0, -1], [0, 0, -1],
        );
      }
    }
  }

  /** Tapered frustum / cone along Y axis from (y0, r0) to (y1, r1). */
  addFrustumY(
    y0: number,
    y1: number,
    r0: number,
    r1: number,
    cx = 0,
    cz = 0,
    segs = 32,
  ): void {
    const aY = y0 <= y1 ? y0 : y1;
    const bY = y0 <= y1 ? y1 : y0;
    const ra = y0 <= y1 ? Math.max(0, r0) : Math.max(0, r1);
    const rb = y0 <= y1 ? Math.max(0, r1) : Math.max(0, r0);
    const dy = bY - aY;
    if (dy < 1e-6 || (ra <= 1e-6 && rb <= 1e-6)) return;

    const slope = (ra - rb) / dy;
    const nyRaw = slope;
    const invLen = 1 / Math.hypot(1, nyRaw);
    const nr = invLen;
    const ny = nyRaw * invLen;
    const nSeg = Math.max(6, Math.round(segs));

    for (let s = 0; s < nSeg; s++) {
      const a0 = (s / nSeg) * Math.PI * 2;
      const a1 = ((s + 1) / nSeg) * Math.PI * 2;
      const c0 = Math.cos(a0);
      const s0 = Math.sin(a0);
      const c1 = Math.cos(a1);
      const s1 = Math.sin(a1);
      const n0: Vec3 = [c0 * nr, ny, s0 * nr];
      const n1: Vec3 = [c1 * nr, ny, s1 * nr];

      if (ra > 1e-5 && rb > 1e-5) {
        this.addQuad(
          [cx + ra * c0, aY, cz + ra * s0],
          [cx + ra * c1, aY, cz + ra * s1],
          [cx + rb * c1, bY, cz + rb * s1],
          [cx + rb * c0, bY, cz + rb * s0],
          n0, n1, n1, n0,
        );
      } else if (rb <= 1e-5) {
        this.addTri(
          [cx + ra * c0, aY, cz + ra * s0],
          [cx + ra * c1, aY, cz + ra * s1],
          [cx, bY, cz],
          n0, n1, [0, 1, 0],
        );
      } else {
        this.addTri(
          [cx, aY, cz],
          [cx + rb * c1, bY, cz + rb * s1],
          [cx + rb * c0, bY, cz + rb * s0],
          [0, -1, 0], n1, n0,
        );
      }

      if (rb > 1e-5) {
        this.addTri(
          [cx, bY, cz],
          [cx + rb * c1, bY, cz + rb * s1],
          [cx + rb * c0, bY, cz + rb * s0],
          [0, 1, 0], [0, 1, 0], [0, 1, 0],
        );
      }
      if (ra > 1e-5) {
        this.addTri(
          [cx, aY, cz],
          [cx + ra * c0, aY, cz + ra * s0],
          [cx + ra * c1, aY, cz + ra * s1],
          [0, -1, 0], [0, -1, 0], [0, -1, 0],
        );
      }
    }
  }

  /** Tapered frustum / cone along X axis from (x0, r0) to (x1, r1). */
  addFrustumX(
    x0: number,
    x1: number,
    r0: number,
    r1: number,
    cy = 0,
    cz = 0,
    segs = 32,
  ): void {
    const aX = x0 <= x1 ? x0 : x1;
    const bX = x0 <= x1 ? x1 : x0;
    const ra = x0 <= x1 ? Math.max(0, r0) : Math.max(0, r1);
    const rb = x0 <= x1 ? Math.max(0, r1) : Math.max(0, r0);
    const dx = bX - aX;
    if (dx < 1e-6 || (ra <= 1e-6 && rb <= 1e-6)) return;

    const slope = (ra - rb) / dx;
    const invLen = 1 / Math.hypot(1, slope);
    const nx = slope * invLen;
    const nr = invLen;
    const nSeg = Math.max(6, Math.round(segs));

    for (let s = 0; s < nSeg; s++) {
      const a0 = (s / nSeg) * Math.PI * 2;
      const a1 = ((s + 1) / nSeg) * Math.PI * 2;
      const c0 = Math.cos(a0);
      const s0 = Math.sin(a0);
      const c1 = Math.cos(a1);
      const s1 = Math.sin(a1);
      const n0: Vec3 = [nx, c0 * nr, s0 * nr];
      const n1: Vec3 = [nx, c1 * nr, s1 * nr];

      if (ra > 1e-5 && rb > 1e-5) {
        this.addQuad(
          [aX, cy + ra * c0, cz + ra * s0],
          [bX, cy + rb * c0, cz + rb * s0],
          [bX, cy + rb * c1, cz + rb * s1],
          [aX, cy + ra * c1, cz + ra * s1],
          n0, n0, n1, n1,
        );
      } else if (rb <= 1e-5) {
        this.addTri(
          [aX, cy + ra * c0, cz + ra * s0],
          [bX, cy, cz],
          [aX, cy + ra * c1, cz + ra * s1],
          n0, [1, 0, 0], n1,
        );
      } else {
        this.addTri(
          [aX, cy, cz],
          [bX, cy + rb * c0, cz + rb * s0],
          [bX, cy + rb * c1, cz + rb * s1],
          [-1, 0, 0], n0, n1,
        );
      }

      if (rb > 1e-5) {
        this.addTri(
          [bX, cy, cz],
          [bX, cy + rb * c0, cz + rb * s0],
          [bX, cy + rb * c1, cz + rb * s1],
          [1, 0, 0], [1, 0, 0], [1, 0, 0],
        );
      }
      if (ra > 1e-5) {
        this.addTri(
          [aX, cy, cz],
          [aX, cy + ra * c1, cz + ra * s1],
          [aX, cy + ra * c0, cz + ra * s0],
          [-1, 0, 0], [-1, 0, 0], [-1, 0, 0],
        );
      }
    }
  }

  /** Extrude a closed 2D ring/annulus profile along Z with verified outward normals. */
  private addGearRingPoints(
    profile: [number, number][],
    axis: "z" | "x",
    p0: number,
    p1: number,
    boreR: number,
    cA: number,
    cB: number,
  ): void {
    const lo = Math.min(p0, p1);
    const hi = Math.max(p0, p1);
    const n = profile.length;
    if (n < 6 || hi - lo < 1e-6) return;

    const toPt = (u: number, v: number, w: number): Vec3 =>
      axis === "z" ? [cA + u, cB + v, w] : [w, cA + u, cB + v];

    const nHi: Vec3 = axis === "z" ? [0, 0, 1] : [1, 0, 0];
    const nLo: Vec3 = axis === "z" ? [0, 0, -1] : [-1, 0, 0];

    for (let i = 0; i < n; i++) {
      const a = profile[i]!;
      const b = profile[(i + 1) % n]!;

      // Side tooth/root face
      const du = b[0] - a[0];
      const dv = b[1] - a[1];
      const len = Math.hypot(du, dv) || 1;
      const sideN: Vec3 =
        axis === "z"
          ? [dv / len, -du / len, 0]
          : [0, dv / len, -du / len];
      this.addQuad(
        toPt(a[0], a[1], lo),
        toPt(b[0], b[1], lo),
        toPt(b[0], b[1], hi),
        toPt(a[0], a[1], hi),
        sideN, sideN, sideN, sideN,
      );

      if (boreR > 1e-4) {
        const angA = Math.atan2(a[1], a[0]);
        const angB = Math.atan2(b[1], b[0]);
        const ia0 = Math.cos(angA) * boreR;
        const ia1 = Math.sin(angA) * boreR;
        const ib0 = Math.cos(angB) * boreR;
        const ib1 = Math.sin(angB) * boreR;

        // Front/right annular face
        this.addQuad(
          toPt(ia0, ia1, hi),
          toPt(a[0], a[1], hi),
          toPt(b[0], b[1], hi),
          toPt(ib0, ib1, hi),
          nHi, nHi, nHi, nHi,
        );
        // Back/left annular face
        this.addQuad(
          toPt(a[0], a[1], lo),
          toPt(ia0, ia1, lo),
          toPt(ib0, ib1, lo),
          toPt(b[0], b[1], lo),
          nLo, nLo, nLo, nLo,
        );
        // Bore inner wall
        const inA: Vec3 =
          axis === "z"
            ? [-Math.cos(angA), -Math.sin(angA), 0]
            : [0, -Math.cos(angA), -Math.sin(angA)];
        const inB: Vec3 =
          axis === "z"
            ? [-Math.cos(angB), -Math.sin(angB), 0]
            : [0, -Math.cos(angB), -Math.sin(angB)];
        this.addQuad(
          toPt(ib0, ib1, lo),
          toPt(ia0, ia1, lo),
          toPt(ia0, ia1, hi),
          toPt(ib0, ib1, hi),
          inB, inA, inA, inB,
        );
      } else {
        this.addTri(toPt(0, 0, hi), toPt(a[0], a[1], hi), toPt(b[0], b[1], hi), nHi, nHi, nHi);
        this.addTri(toPt(0, 0, lo), toPt(b[0], b[1], lo), toPt(a[0], a[1], lo), nLo, nLo, nLo);
      }
    }
  }

  private buildInvoluteProfile(pitchR: number, teeth: number, toothDepth?: number): [number, number][] {
    const z = Math.max(6, Math.round(teeth));
    const mod = (2 * pitchR) / z;
    const totalDepth = toothDepth ?? mod * 2.25;
    const addendum = totalDepth * (1.0 / 2.25);
    const dedendum = totalDepth * (1.25 / 2.25);
    const rRoot = Math.max(0.5, pitchR - dedendum);
    const rTip = pitchR + addendum;
    const step = (2 * Math.PI) / z;

    const pts: [number, number][] = [];
    for (let i = 0; i < z; i++) {
      const base = i * step;
      // Authentic involute-style 6-point tooth profile (root -> flank -> pitch -> tip -> flank -> root)
      const a0 = base;
      const a1 = base + step * 0.14;
      const a2 = base + step * 0.22;
      const a3 = base + step * 0.31;
      const a4 = base + step * 0.43;
      const a5 = base + step * 0.52;
      const a6 = base + step * 0.60;
      const rMid = pitchR + addendum * 0.08;
      pts.push(
        [Math.cos(a0) * rRoot, Math.sin(a0) * rRoot],
        [Math.cos(a1) * rRoot, Math.sin(a1) * rRoot],
        [Math.cos(a2) * rMid, Math.sin(a2) * rMid],
        [Math.cos(a3) * rTip, Math.sin(a3) * rTip],
        [Math.cos(a4) * rTip, Math.sin(a4) * rTip],
        [Math.cos(a5) * rMid, Math.sin(a5) * rMid],
        [Math.cos(a6) * rRoot, Math.sin(a6) * rRoot],
      );
    }
    return pts;
  }

  /** Involute-style spur gear centered on Z axis. */
  addSpurGearZ(
    z0: number,
    z1: number,
    pitchR: number,
    teeth: number,
    boreR = 0,
    cx = 0,
    cy = 0,
    toothDepth?: number,
  ): void {
    const profile = this.buildInvoluteProfile(pitchR, teeth, toothDepth);
    this.addGearRingPoints(profile, "z", z0, z1, boreR, cx, cy);
  }

  /** Involute-style spur gear centered on X axis. */
  addSpurGearX(
    x0: number,
    x1: number,
    pitchR: number,
    teeth: number,
    boreR = 0,
    cy = 0,
    cz = 0,
    toothDepth?: number,
  ): void {
    const profile = this.buildInvoluteProfile(pitchR, teeth, toothDepth);
    this.addGearRingPoints(profile, "x", x0, x1, boreR, cy, cz);
  }

  /** Real helical worm screw along X axis with trapezoidal thread profile. */
  addWormScrewX(
    x0: number,
    x1: number,
    rootR: number,
    tipR: number,
    pitch: number,
    starts = 1,
    cy = 0,
    cz = 0,
    segs = 28,
  ): void {
    const aX = Math.min(x0, x1);
    const bX = Math.max(x0, x1);
    const len = bX - aX;
    if (len < 1e-4 || rootR <= 0 || tipR <= rootR || pitch <= 1e-4) return;

    const lead = pitch * Math.max(1, Math.round(starts));
    const nSeg = Math.max(16, Math.round(segs));
    const axialSteps = Math.max(12, Math.ceil((len / pitch) * 14));

    // Solid root shaft cylinder for clean watertight core
    this.addCylinderX(aX, bX, rootR, 0, cy, cz, nSeg);

    const threadR = (x: number, ang: number): number => {
      const phase = ((x - aX) / lead - ang / (Math.PI * 2)) * Math.max(1, Math.round(starts));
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
      for (let ia = 0; ia <= nSeg; ia++) {
        const ang = (ia / nSeg) * Math.PI * 2;
        const r = threadR(x, ang);
        row.push([x, cy + Math.cos(ang) * r, cz + Math.sin(ang) * r]);
      }
      grid.push(row);
    }

    for (let ix = 0; ix < axialSteps; ix++) {
      const r0 = grid[ix]!;
      const r1 = grid[ix + 1]!;
      for (let ia = 0; ia < nSeg; ia++) {
        const p00 = r0[ia]!;
        const p10 = r1[ia]!;
        const p11 = r1[ia + 1]!;
        const p01 = r0[ia + 1]!;
        const fn = norm3(cross3(sub3(p10, p00), sub3(p11, p00)));
        this.addQuad(p00, p10, p11, p01, fn, fn, fn, fn);
      }
    }
  }

  /** Spoked flywheel centered on Z axis. */
  addSpokedFlywheelZ(
    z0: number,
    z1: number,
    rimRo: number,
    rimRi: number,
    hubRo: number,
    boreR: number,
    spokes = 6,
    cx = 0,
    cy = 0,
  ): void {
    const aZ = Math.min(z0, z1);
    const bZ = Math.max(z0, z1);
    const width = bZ - aZ;
    if (width < 1e-4) return;
    const midZ = (aZ + bZ) * 0.5;
    const spokeThickZ = width * 0.48;
    const spokeW = Math.max(width * 0.42, (rimRo - hubRo) * 0.16);

    // Outer heavy rim
    this.addCylinderZ(aZ, bZ, rimRo, rimRi, cx, cy, 48);
    // Central hub boss (slightly wider than spoke web)
    this.addCylinderZ(aZ, bZ, hubRo, boreR, cx, cy, 32);

    const nSpokes = Math.max(3, Math.round(spokes));
    const rStart = Math.max(boreR + 0.5, hubRo * 0.85);
    const rEnd = rimRi + (rimRo - rimRi) * 0.15;
    for (let i = 0; i < nSpokes; i++) {
      const ang = (i / nSpokes) * Math.PI * 2;
      const p0: Vec3 = [cx + Math.cos(ang) * rStart, cy + Math.sin(ang) * rStart, midZ];
      const p1: Vec3 = [cx + Math.cos(ang) * rEnd, cy + Math.sin(ang) * rEnd, midZ];
      this.addBarBetween(p0, p1, spokeW * 0.5, spokeThickZ * 0.5);
    }
  }

  /** Spoked flywheel centered on X axis. */
  addSpokedFlywheelX(
    x0: number,
    x1: number,
    rimRo: number,
    rimRi: number,
    hubRo: number,
    boreR: number,
    spokes = 6,
    cy = 0,
    cz = 0,
  ): void {
    const aX = Math.min(x0, x1);
    const bX = Math.max(x0, x1);
    const width = bX - aX;
    if (width < 1e-4) return;
    const midX = (aX + bX) * 0.5;
    const spokeThickX = width * 0.48;
    const spokeW = Math.max(width * 0.42, (rimRo - hubRo) * 0.16);

    // Outer rim
    this.addCylinderX(aX, bX, rimRo, rimRi, cy, cz, 48);
    // Central hub
    this.addCylinderX(aX, bX, hubRo, boreR, cy, cz, 32);

    const nSpokes = Math.max(3, Math.round(spokes));
    const rStart = Math.max(boreR + 0.5, hubRo * 0.85);
    const rEnd = rimRi + (rimRo - rimRi) * 0.15;
    for (let i = 0; i < nSpokes; i++) {
      const ang = (i / nSpokes) * Math.PI * 2;
      const p0: Vec3 = [midX, cy + Math.cos(ang) * rStart, cz + Math.sin(ang) * rStart];
      const p1: Vec3 = [midX, cy + Math.cos(ang) * rEnd, cz + Math.sin(ang) * rEnd];
      this.addBarBetween(p0, p1, spokeW * 0.5, spokeThickX * 0.5);
    }
  }

  /** Helper UV sphere for ball bearing rolling elements. */
  private addSphere(cx: number, cy: number, cz: number, r: number, stacks = 8, slices = 10): void {
    if (r <= 1e-5) return;
    for (let i = 0; i < stacks; i++) {
      const phi0 = (i / stacks) * Math.PI - Math.PI * 0.5;
      const phi1 = ((i + 1) / stacks) * Math.PI - Math.PI * 0.5;
      const cp0 = Math.cos(phi0);
      const sp0 = Math.sin(phi0);
      const cp1 = Math.cos(phi1);
      const sp1 = Math.sin(phi1);

      for (let j = 0; j < slices; j++) {
        const th0 = (j / slices) * Math.PI * 2;
        const th1 = ((j + 1) / slices) * Math.PI * 2;
        const ct0 = Math.cos(th0);
        const st0 = Math.sin(th0);
        const ct1 = Math.cos(th1);
        const st1 = Math.sin(th1);

        const n00: Vec3 = [cp0 * ct0, sp0, cp0 * st0];
        const n10: Vec3 = [cp0 * ct1, sp0, cp0 * st1];
        const n11: Vec3 = [cp1 * ct1, sp1, cp1 * st1];
        const n01: Vec3 = [cp1 * ct0, sp1, cp1 * st0];

        const p00: Vec3 = [cx + n00[0] * r, cy + n00[1] * r, cz + n00[2] * r];
        const p10: Vec3 = [cx + n10[0] * r, cy + n10[1] * r, cz + n10[2] * r];
        const p11: Vec3 = [cx + n11[0] * r, cy + n11[1] * r, cz + n11[2] * r];
        const p01: Vec3 = [cx + n01[0] * r, cy + n01[1] * r, cz + n01[2] * r];

        this.addQuad(p00, p10, p11, p01, n00, n10, n11, n01);
      }
    }
  }

  /** Deep-groove ball bearing along X axis: outer race, inner race, retainer ring + visible balls. */
  addBallBearingX(
    x0: number,
    x1: number,
    id: number,
    od: number,
    balls = 10,
    cy = 0,
    cz = 0,
  ): void {
    const aX = Math.min(x0, x1);
    const bX = Math.max(x0, x1);
    const width = bX - aX;
    const rIn = id * 0.5;
    const rOut = od * 0.5;
    if (width < 1e-4 || rOut <= rIn + 0.5) return;

    const midX = (aX + bX) * 0.5;
    const radial = rOut - rIn;
    const rPitch = (rIn + rOut) * 0.5;
    const innerRaceRo = rIn + radial * 0.28;
    const outerRaceRi = rOut - radial * 0.28;
    const ballR = Math.min(radial * 0.26, width * 0.38);

    // Inner & outer races
    this.addCylinderX(aX, bX, innerRaceRo, rIn, cy, cz, 32);
    this.addCylinderX(aX, bX, rOut, outerRaceRi, cy, cz, 32);
    // Retainer / cage ring flanking balls
    this.addCylinderX(midX - width * 0.14, midX + width * 0.14, rPitch + ballR * 0.35, rPitch - ballR * 0.35, cy, cz, 24);

    const nBalls = Math.max(6, Math.round(balls));
    for (let i = 0; i < nBalls; i++) {
      const ang = (i / nBalls) * Math.PI * 2;
      this.addSphere(midX, cy + Math.cos(ang) * rPitch, cz + Math.sin(ang) * rPitch, ballR, 7, 10);
    }
  }

  /** Tapered roller bearing along X axis: outer cup, inner cone, cage + angled rollers. */
  addTaperedBearingX(
    x0: number,
    x1: number,
    id: number,
    od: number,
    rollers = 12,
    cy = 0,
    cz = 0,
  ): void {
    const aX = Math.min(x0, x1);
    const bX = Math.max(x0, x1);
    const width = bX - aX;
    const rIn = id * 0.5;
    const rOut = od * 0.5;
    if (width < 1e-4 || rOut <= rIn + 0.5) return;

    const radial = rOut - rIn;
    const rPitch = (rIn + rOut) * 0.5;
    const innerRaceRo = rIn + radial * 0.26;
    const outerRaceRi = rOut - radial * 0.26;
    const rollerR = Math.min(radial * 0.22, width * 0.28);

    // Inner cone & outer cup races
    this.addCylinderX(aX, bX, innerRaceRo, rIn, cy, cz, 32);
    this.addCylinderX(aX, bX, rOut, outerRaceRi, cy, cz, 32);
    // End thrust ribs
    this.addCylinderX(aX, aX + width * 0.16, rPitch + rollerR * 0.5, rIn, cy, cz, 28);
    this.addCylinderX(bX - width * 0.12, bX, rOut, rPitch - rollerR * 0.5, cy, cz, 28);

    // Angled rollers positioned along the pitch circle
    const nRollers = Math.max(6, Math.round(rollers));
    const rx0 = aX + width * 0.18;
    const rx1 = bX - width * 0.14;
    for (let i = 0; i < nRollers; i++) {
      const ang = (i / nRollers) * Math.PI * 2;
      const c = Math.cos(ang);
      const s = Math.sin(ang);
      const rA = rPitch - width * 0.08;
      const rB = rPitch + width * 0.08;
      const p0: Vec3 = [rx0, cy + c * rA, cz + s * rA];
      const p1: Vec3 = [rx1, cy + c * rB, cz + s * rB];
      this.addTubeSegment(p0, p1, rollerR, 8, true);
    }
  }

  /** Extrude a hexagonal prism along an arbitrary cardinal axis. */
  private addHexPrism(
    axis: "x" | "y" | "z",
    p0: number,
    p1: number,
    radius: number,
    cA: number,
    cB: number,
  ): void {
    const lo = Math.min(p0, p1);
    const hi = Math.max(p0, p1);
    if (hi - lo < 1e-5 || radius <= 1e-5) return;

    const toPt = (u: number, v: number, w: number): Vec3 =>
      axis === "z" ? [cA + u, cB + v, w] : axis === "x" ? [w, cA + u, cB + v] : [cA + u, w, cB + v];
    const nHi: Vec3 = axis === "z" ? [0, 0, 1] : axis === "x" ? [1, 0, 0] : [0, 1, 0];
    const nLo: Vec3 = axis === "z" ? [0, 0, -1] : axis === "x" ? [-1, 0, 0] : [0, -1, 0];

    for (let i = 0; i < 6; i++) {
      const a0 = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const a1 = ((i + 1) / 6) * Math.PI * 2 + Math.PI / 6;
      const u0 = Math.cos(a0) * radius;
      const v0 = Math.sin(a0) * radius;
      const u1 = Math.cos(a1) * radius;
      const v1 = Math.sin(a1) * radius;
      const du = u1 - u0;
      const dv = v1 - v0;
      const len = Math.hypot(du, dv) || 1;
      const sn: Vec3 =
        axis === "z"
          ? [dv / len, -du / len, 0]
          : axis === "x"
          ? [0, dv / len, -du / len]
          : [dv / len, 0, -du / len];

      this.addQuad(
        toPt(u0, v0, lo),
        toPt(u1, v1, lo),
        toPt(u1, v1, hi),
        toPt(u0, v0, hi),
        sn, sn, sn, sn,
      );
      this.addTri(toPt(0, 0, hi), toPt(u0, v0, hi), toPt(u1, v1, hi), nHi, nHi, nHi);
      this.addTri(toPt(0, 0, lo), toPt(u1, v1, lo), toPt(u0, v0, lo), nLo, nLo, nLo);
    }
  }

  /**
   * True 3D helical ISO 60° V-thread rod along an arbitrary cardinal axis (`x`, `y`, or `z`).
   * Uses a helix-aligned sheared quad grid for razor-crisp spiral ridges at low triangle count.
   */
  private addThreadedRodAxis(
    axis: "x" | "y" | "z",
    p0: number,
    p1: number,
    crestR: number,
    cA: number,
    cB: number,
    segs = 12,
  ): void {
    const lo = Math.min(p0, p1);
    const hi = Math.max(p0, p1);
    const len = hi - lo;
    if (len < 1e-4 || crestR <= 1e-4) return;

    const pitch = Math.max(0.7, Math.min(2.0, crestR * 0.42));
    const rootR = crestR * 0.80;
    const nSeg = Math.max(12, Math.round(segs));

    const toPt = (u: number, v: number, w: number): Vec3 =>
      axis === "z" ? [cA + u, cB + v, w] : axis === "x" ? [w, cA + u, cB + v] : [cA + u, w, cB + v];
    const nHi: Vec3 = axis === "z" ? [0, 0, 1] : axis === "x" ? [1, 0, 0] : [0, 1, 0];
    const nLo: Vec3 = axis === "z" ? [0, 0, -1] : axis === "x" ? [-1, 0, 0] : [0, -1, 0];

    // Right-handed helix sign: (Y, Z, X) and (X, Y, Z) are right-handed; (X, Z, Y) is mirrored.
    const handSign = axis === "y" ? -1 : 1;

    // Build half-pitch rings alternating root (even) -> crest (odd) -> root (even)
    const halfSteps = Math.max(4, Math.ceil((len / pitch) * 2) + 2);
    const startH = -2;
    const rings: Vec3[][] = [];

    for (let ih = startH; ih <= halfSteps; ih++) {
      const isCrest = (Math.abs(ih) & 1) === 1;
      const r = isCrest ? crestR : rootR;
      const row: Vec3[] = [];
      for (let s = 0; s <= nSeg; s++) {
        const frac = s / nSeg;
        const ang = frac * Math.PI * 2;
        const wRaw = lo + (ih * 0.5 + handSign * frac) * pitch;
        const w = Math.max(lo, Math.min(hi, wRaw));
        row.push(toPt(Math.cos(ang) * r, Math.sin(ang) * r, w));
      }
      rings.push(row);
    }

    // Watertight root-radius end caps
    for (let s = 0; s < nSeg; s++) {
      const a0 = (s / nSeg) * Math.PI * 2;
      const a1 = ((s + 1) / nSeg) * Math.PI * 2;
      const u0 = Math.cos(a0) * rootR;
      const v0 = Math.sin(a0) * rootR;
      const u1 = Math.cos(a1) * rootR;
      const v1 = Math.sin(a1) * rootR;
      this.addTri(toPt(0, 0, hi), toPt(u0, v0, hi), toPt(u1, v1, hi), nHi, nHi, nHi);
      this.addTri(toPt(0, 0, lo), toPt(u1, v1, lo), toPt(u0, v0, lo), nLo, nLo, nLo);
    }

    // Connect helical V-flank quads with verified outward normals
    for (let ih = 0; ih < rings.length - 1; ih++) {
      const r0 = rings[ih]!;
      const r1 = rings[ih + 1]!;
      for (let s = 0; s < nSeg; s++) {
        const p00 = r0[s]!;
        const p01 = r0[s + 1]!;
        const p11 = r1[s + 1]!;
        const p10 = r1[s]!;

        const g = cross3(sub3(p01, p00), sub3(p10, p00));
        const gLen = Math.hypot(g[0], g[1], g[2]);
        if (gLen < 1e-10) continue;
        let fn: Vec3 = [g[0] / gLen, g[1] / gLen, g[2] / gLen];

        // Ensure normal points radially outward from the rod axis
        const mx = (p00[0] + p01[0] + p10[0] + p11[0]) * 0.25;
        const my = (p00[1] + p01[1] + p10[1] + p11[1]) * 0.25;
        const mz = (p00[2] + p01[2] + p10[2] + p11[2]) * 0.25;
        const rad: Vec3 =
          axis === "x"
            ? [0, my - cA, mz - cB]
            : axis === "y"
            ? [mx - cA, 0, mz - cB]
            : [mx - cA, my - cB, 0];
        if (dot3(fn, rad) < 0) {
          fn = [-fn[0], -fn[1], -fn[2]];
        }
        this.addQuad(p00, p01, p11, p10, fn, fn, fn, fn);
      }
    }
  }

  /** Real 3D helical ISO V-threaded rod along X axis. */
  addThreadedRodX(x0: number, x1: number, crestR: number, cy = 0, cz = 0, segs = 12): void {
    this.addThreadedRodAxis("x", x0, x1, crestR, cy, cz, segs);
  }

  /** Real 3D helical ISO V-threaded rod along Y axis. */
  addThreadedRodY(y0: number, y1: number, crestR: number, cx = 0, cz = 0, segs = 12): void {
    this.addThreadedRodAxis("y", y0, y1, crestR, cx, cz, segs);
  }

  /** Real 3D helical ISO V-threaded rod along Z axis. */
  addThreadedRodZ(z0: number, z1: number, crestR: number, cx = 0, cy = 0, segs = 12): void {
    this.addThreadedRodAxis("z", z0, z1, crestR, cx, cy, segs);
  }

  /** Hex bolt along X axis seated at `pos = [x, y, z]`. `dir = +1` puts head on +X side. */
  addHexBoltX(pos: Vec3, radius: number, headH: number, shankLen: number, dir: 1 | -1 = 1): void {
    const [x, y, z] = pos;
    const shankR = radius * 0.56;
    const smoothLen = shankLen * 0.25;
    if (dir > 0) {
      this.addHexPrism("x", x, x + headH, radius, y, z);
      if (shankLen > 0) {
        if (smoothLen > 1e-4) this.addCylinderX(x - smoothLen, x, shankR, 0, y, z, 12);
        this.addThreadedRodAxis("x", x - shankLen, x - smoothLen, shankR, y, z, 12);
      }
    } else {
      this.addHexPrism("x", x - headH, x, radius, y, z);
      if (shankLen > 0) {
        if (smoothLen > 1e-4) this.addCylinderX(x, x + smoothLen, shankR, 0, y, z, 12);
        this.addThreadedRodAxis("x", x + smoothLen, x + shankLen, shankR, y, z, 12);
      }
    }
  }

  /** Hex bolt along Y axis seated at `pos = [x, y, z]`. `dir = +1` puts head on +Y side. */
  addHexBoltY(pos: Vec3, radius: number, headH: number, shankLen: number, dir: 1 | -1 = 1): void {
    const [x, y, z] = pos;
    const shankR = radius * 0.56;
    const smoothLen = shankLen * 0.25;
    if (dir > 0) {
      this.addHexPrism("y", y, y + headH, radius, x, z);
      if (shankLen > 0) {
        if (smoothLen > 1e-4) this.addCylinderY(y - smoothLen, y, shankR, 0, x, z, 12);
        this.addThreadedRodAxis("y", y - shankLen, y - smoothLen, shankR, x, z, 12);
      }
    } else {
      this.addHexPrism("y", y - headH, y, radius, x, z);
      if (shankLen > 0) {
        if (smoothLen > 1e-4) this.addCylinderY(y, y + smoothLen, shankR, 0, x, z, 12);
        this.addThreadedRodAxis("y", y + smoothLen, y + shankLen, shankR, x, z, 12);
      }
    }
  }

  /** Hex bolt along Z axis seated at `pos = [x, y, z]`. `dir = +1` puts head on +Z side. */
  addHexBoltZ(pos: Vec3, radius: number, headH: number, shankLen: number, dir: 1 | -1 = 1): void {
    const [x, y, z] = pos;
    const shankR = radius * 0.56;
    const smoothLen = shankLen * 0.25;
    if (dir > 0) {
      this.addHexPrism("z", z, z + headH, radius, x, y);
      if (shankLen > 0) {
        if (smoothLen > 1e-4) this.addCylinderZ(z - smoothLen, z, shankR, 0, x, y, 12);
        this.addThreadedRodAxis("z", z - shankLen, z - smoothLen, shankR, x, y, 12);
      }
    } else {
      this.addHexPrism("z", z - headH, z, radius, x, y);
      if (shankLen > 0) {
        if (smoothLen > 1e-4) this.addCylinderZ(z, z + smoothLen, shankR, 0, x, y, 12);
        this.addThreadedRodAxis("z", z + smoothLen, z + shankLen, shankR, x, y, 12);
      }
    }
  }

  /**
   * Oriented 3D connecting rod / link bar between p0 and p1 with rounded ends
   * and optional raised clevis bosses.
   */
  addBarBetween(
    p0: Vec3,
    p1: Vec3,
    halfW: number,
    halfT: number,
    opts?: { bosses?: boolean; bossR?: number; bossHalfT?: number },
  ): void {
    const dVec = sub3(p1, p0);
    const len = Math.hypot(dVec[0], dVec[1], dVec[2]);
    if (len < 1e-4) return;
    const fwd = scale3(dVec, 1 / len);

    // Choose stable thickness axis (prefer Z for XY planar linkages)
    const ref: Vec3 = Math.abs(fwd[2]) < 0.9 ? [0, 0, 1] : [0, 1, 0];
    const side = norm3(cross3(ref, fwd));
    const thick = norm3(cross3(fwd, side));

    const segs = 12;
    const ring0: Vec3[] = [];
    const ring1: Vec3[] = [];

    // Build rounded stadium profile in (fwd, side) plane centered at p0 and p1
    for (let i = 0; i <= segs; i++) {
      const a = Math.PI * 0.5 + (i / segs) * Math.PI;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const offset = add3(scale3(fwd, ca * halfW), scale3(side, sa * halfW));
      const basePt = add3(p0, offset);
      ring0.push(add3(basePt, scale3(thick, -halfT)));
      ring1.push(add3(basePt, scale3(thick, halfT)));
    }
    for (let i = 0; i <= segs; i++) {
      const a = -Math.PI * 0.5 + (i / segs) * Math.PI;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const offset = add3(scale3(fwd, ca * halfW), scale3(side, sa * halfW));
      const basePt = add3(p1, offset);
      ring0.push(add3(basePt, scale3(thick, -halfT)));
      ring1.push(add3(basePt, scale3(thick, halfT)));
    }

    const mid0 = scale3(add3(p0, p1), 0.5);
    const c0 = add3(mid0, scale3(thick, -halfT));
    const c1 = add3(mid0, scale3(thick, halfT));
    const nPos = thick;
    const nNeg = scale3(thick, -1);

    const n = ring0.length;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const a0 = ring0[i]!;
      const b0 = ring0[j]!;
      const a1 = ring1[i]!;
      const b1 = ring1[j]!;
      const edge = sub3(b0, a0);
      const sideN = norm3(cross3(edge, thick));
      this.addQuad(a0, b0, b1, a1, sideN, sideN, sideN, sideN);
      this.addTri(c1, a1, b1, nPos, nPos, nPos);
      this.addTri(c0, b0, a0, nNeg, nNeg, nNeg);
    }

    if (opts?.bosses) {
      const br = opts.bossR ?? halfW * 1.18;
      const bt = opts.bossHalfT ?? halfT * 1.35;
      this.addTubeSegment(add3(p0, scale3(thick, -bt)), add3(p0, scale3(thick, bt)), br, 16, true);
      this.addTubeSegment(add3(p1, scale3(thick, -bt)), add3(p1, scale3(thick, bt)), br, 16, true);
    }
  }

  private addTubeSegment(p0: Vec3, p1: Vec3, radius: number, segs: number, cap = true): void {
    const dir = sub3(p1, p0);
    const len = Math.hypot(dir[0], dir[1], dir[2]);
    if (len < 1e-5 || radius <= 1e-5) return;
    const t = scale3(dir, 1 / len);
    const upRef: Vec3 = Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const u = norm3(cross3(upRef, t));
    const v = cross3(t, u);

    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const c0 = Math.cos(a0);
      const s0 = Math.sin(a0);
      const c1 = Math.cos(a1);
      const s1 = Math.sin(a1);
      const n0 = add3(scale3(u, c0), scale3(v, s0));
      const n1 = add3(scale3(u, c1), scale3(v, s1));
      const b0 = add3(p0, scale3(n0, radius));
      const b1 = add3(p0, scale3(n1, radius));
      const e0 = add3(p1, scale3(n0, radius));
      const e1 = add3(p1, scale3(n1, radius));
      this.addQuad(b0, b1, e1, e0, n0, n1, n1, n0);
      if (cap) {
        this.addTri(p1, e0, e1, t, t, t);
        this.addTri(p0, b1, b0, scale3(t, -1), scale3(t, -1), scale3(t, -1));
      }
    }
  }

  /** Smooth piping / curved exhaust / steam manifold along a 3D polyline using parallel transport frames. */
  addTubePath(pts: Vec3[], radius: number, radialSegs = 12): void {
    if (pts.length < 2 || radius <= 1e-5) return;
    const rSegs = Math.max(6, Math.round(radialSegs));

    // Compute smooth tangents at each vertex
    const tangents: Vec3[] = [];
    for (let i = 0; i < pts.length; i++) {
      if (i === 0) {
        tangents.push(norm3(sub3(pts[1]!, pts[0]!)));
      } else if (i === pts.length - 1) {
        tangents.push(norm3(sub3(pts[i]!, pts[i - 1]!)));
      } else {
        const t0 = norm3(sub3(pts[i]!, pts[i - 1]!));
        const t1 = norm3(sub3(pts[i + 1]!, pts[i]!));
        const sum = add3(t0, t1);
        tangents.push(Math.hypot(sum[0], sum[1], sum[2]) > 1e-5 ? norm3(sum) : t0);
      }
    }

    // Parallel-transport frame avoids sudden twist flips around vertical bends
    const rings: Vec3[][] = [];
    const normals: Vec3[][] = [];
    const t0 = tangents[0]!;
    const ref: Vec3 = Math.abs(t0[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    let nAxis = norm3(cross3(ref, t0));
    let bAxis = norm3(cross3(t0, nAxis));

    for (let i = 0; i < pts.length; i++) {
      const ti = tangents[i]!;
      if (i > 0) {
        // Project previous normal perpendicular to new tangent
        const proj = dot3(nAxis, ti);
        const cand = sub3(nAxis, scale3(ti, proj));
        if (Math.hypot(cand[0], cand[1], cand[2]) > 1e-5) {
          nAxis = norm3(cand);
          bAxis = norm3(cross3(ti, nAxis));
        }
      }
      const p = pts[i]!;
      const ring: Vec3[] = [];
      const rNorm: Vec3[] = [];
      for (let s = 0; s < rSegs; s++) {
        const a = (s / rSegs) * Math.PI * 2;
        const n = add3(scale3(nAxis, Math.cos(a)), scale3(bAxis, Math.sin(a)));
        rNorm.push(n);
        ring.push(add3(p, scale3(n, radius)));
      }
      rings.push(ring);
      normals.push(rNorm);
    }

    for (let i = 0; i < pts.length - 1; i++) {
      const rA = rings[i]!;
      const rB = rings[i + 1]!;
      const nA = normals[i]!;
      const nB = normals[i + 1]!;
      for (let s = 0; s < rSegs; s++) {
        const s1 = (s + 1) % rSegs;
        this.addQuad(rA[s]!, rA[s1]!, rB[s1]!, rB[s]!, nA[s], nA[s1], nB[s1], nB[s]);
      }
    }

    // End caps
    const startP = pts[0]!;
    const endP = pts[pts.length - 1]!;
    const startN = scale3(tangents[0]!, -1);
    const endN = tangents[tangents.length - 1]!;
    const rStart = rings[0]!;
    const rEnd = rings[rings.length - 1]!;
    for (let s = 0; s < rSegs; s++) {
      const s1 = (s + 1) % rSegs;
      this.addTri(startP, rStart[s1]!, rStart[s]!, startN, startN, startN);
      this.addTri(endP, rEnd[s]!, rEnd[s1]!, endN, endN, endN);
    }
  }
}

// ════════════════════════════════════════════════════════════════════════════
// 4. CORE 9 PBR SHADERS (Karis Split-Sum BRDF + Khronos PBR Neutral)
// ════════════════════════════════════════════════════════════════════════════

const VS_MAIN = /* glsl */ `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNorm;
uniform mat4 uModel;
uniform mat4 uVP;
uniform mat4 uLightVP;
out vec3 vWorld;
out vec3 vLocal;
out vec3 vNorm;
out vec4 vLightPos;

void main() {
  vec4 wPos = uModel * vec4(aPos, 1.0);
  vWorld = wPos.xyz;
  vLocal = aPos;
  mat3 nMat = mat3(uModel);
  vNorm = normalize(nMat * aNorm);
  vLightPos = uLightVP * wPos;
  gl_Position = uVP * wPos;
}
`;

const FS_MAIN = /* glsl */ `#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 vWorld;
in vec3 vLocal;
in vec3 vNorm;
in vec4 vLightPos;

uniform sampler2DShadow uShadow;
uniform sampler2D uEnv;
uniform vec2 uEnvRot;
uniform vec3 uEye;
uniform vec3 uCol;
uniform vec3 uCutTint;
uniform float uMetal;
uniform float uRough;
uniform float uPattern;
uniform float uAlpha;
uniform float uCutaway;
uniform float uCutAxis; // 0 = x, 1 = y, 2 = z
uniform float uCutPos;  // mm coordinate along cut axis
uniform float uIsBench;
uniform float uIsThreaded;
uniform float uHighlight;
uniform vec3 uScrewAxis;
out vec4 outColor;

${CORE9_IBL_GLSL}

float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

float noise3(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash31(i + vec3(0,0,0)), hash31(i + vec3(1,0,0)), f.x),
        mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x),
        mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x), f.y),
    f.z
  );
}

float sampleShadow() {
  vec3 p = vLightPos.xyz / max(vLightPos.w, 1e-5) * 0.5 + 0.5;
  if (p.x < 0.0 || p.y < 0.0 || p.x > 1.0 || p.y > 1.0 || p.z > 1.0) return 1.0;
  float s = 0.0;
  float texel = 1.15 / 1024.0;
  for (int i = -1; i <= 1; i++) {
    for (int j = -1; j <= 1; j++) {
      s += texture(uShadow, vec3(p.xy + vec2(i, j) * texel, p.z - 0.0022));
    }
  }
  return s / 9.0;
}

// Karis analytical Split-Sum BRDF approximation (UE4 mobile / Core 9 standard)
vec2 envBRDFApprox(float roughness, float NoV) {
  const vec4 c0 = vec4(-1.0, -0.0275, -0.572, 0.022);
  const vec4 c1 = vec4(1.0, 0.0425, 1.04, -0.04);
  vec4 r = roughness * c0 + c1;
  float a004 = min(r.x * r.x, exp2(-9.28 * NoV)) * r.x + r.y;
  return vec2(-1.04, 1.04) * a004 + r.zw;
}

// Khronos PBR Neutral Tone Mapper (preserves true brass/paint hues without ACES yellow shift)
vec3 pbrNeutralToneMap(vec3 color) {
  const float startCompression = 0.8 - 0.04;
  const float desaturation = 0.15;
  float x = min(color.r, min(color.g, color.b));
  float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
  color -= offset;
  float peak = max(color.r, max(color.g, color.b));
  if (peak < startCompression) return max(color, vec3(0.0));
  float d = 1.0 - startCompression;
  float newPeak = 1.0 - d * d / (peak + d - startCompression);
  color *= newPeak / max(peak, 1e-5);
  float g = 1.0 - 1.0 / (desaturation * (peak - newPeak) + 1.0);
  return mix(color, vec3(newPeak), g);
}

void main() {
  if (uCutaway > 0.5) {
    float coord = uCutAxis < 0.5 ? vLocal.x : (uCutAxis < 1.5 ? vLocal.y : vLocal.z);
    if (coord > uCutPos) discard;
  }

  vec3 n = normalize(vNorm);
  vec3 v = normalize(uEye - vWorld);

  vec3 baseCol = pow(max(uCol, vec3(0.001)), vec3(2.2));
  vec3 cutLin = pow(max(uCutTint, vec3(0.001)), vec3(2.2));
  float rough = clamp(uRough, 0.04, 0.98);
  float metal = clamp(uMetal, 0.0, 1.0);

  // Subtle scale-normalized local coordinates (vLocal is in mm)
  vec3 pS = vLocal * 0.008;

  if (uPattern > 0.5 && uPattern < 1.5) {
    // Sand-cast iron micro-grain
    float g1 = noise3(pS * 95.0);
    float g2 = noise3(pS * 240.0);
    float g3 = noise3(pS * 410.0);
    float grain = g1 * 0.50 + g2 * 0.32 + g3 * 0.18;
    baseCol *= 0.84 + grain * 0.32;
    rough = clamp(rough + (grain - 0.5) * 0.14, 0.46, 0.94);
    n = normalize(n + vec3(g1 - 0.5, g2 - 0.5, g3 - 0.5) * 0.14);
  } else if (uPattern > 1.5 && uPattern < 2.5) {
    // Lathe-turned circumferential sheen
    float turn = sin(vLocal.y * 5.2 + vLocal.x * 1.4) * 0.5 + 0.5;
    float fine = noise3(pS * 180.0);
    baseCol *= 0.93 + turn * 0.09 + (fine - 0.5) * 0.05;
    rough = clamp(rough + (turn - 0.5) * 0.04, 0.08, 0.52);
  } else if (uPattern > 2.5 && uPattern < 3.5) {
    // Brushed CNC metal
    float br = noise3(vec3(pS.x * 220.0, pS.y * 26.0, pS.z * 26.0));
    baseCol *= 0.93 + br * 0.14;
    rough = clamp(rough + (br - 0.5) * 0.05, 0.12, 0.42);
  } else if (uPattern > 3.5 && uPattern < 4.5) {
    // Ground T-slot steel or oiled oak wood grain
    if (uIsBench > 0.5) {
      float gr = noise3(vec3(pS.x * 16.0, pS.y * 120.0, pS.z * 260.0));
      baseCol *= 0.91 + gr * 0.16;
      rough = clamp(rough + (gr - 0.5) * 0.07, 0.18, 0.68);
    } else {
      float plank = floor(pS.z * 6.0);
      float grainWave = sin(pS.x * 58.0 + sin(pS.z * 24.0 + plank * 2.7) * 1.8);
      float wNoise = noise3(vec3(pS.x * 22.0, pS.y * 8.0, pS.z * 90.0));
      baseCol *= 0.86 + 0.15 * grainWave + 0.10 * wNoise;
      rough = clamp(rough + (wNoise - 0.5) * 0.12, 0.44, 0.86);
    }
  } else if (uPattern > 5.5) {
    // Painted matte-satin enamel micro-stipple (RAL7031 / RAL3009 / Blue Enamel)
    float st = noise3(pS * 185.0);
    baseCol *= 0.94 + st * 0.12;
    rough = clamp(rough + (st - 0.5) * 0.07, 0.32, 0.72);
    n = normalize(n + vec3(st - 0.5, noise3(pS * 190.0 + 7.1) - 0.5, 0.0) * 0.045);
  }

  // Subtle radial thread-groove sheen on ISO V-thread flanks (preserves crisp crests & dark roots)
  if (uIsThreaded > 0.5) {
    float axialDot = abs(dot(n, normalize(uScrewAxis)));
    float flankBand = smoothstep(0.18, 0.48, axialDot) * (1.0 - smoothstep(0.84, 0.96, axialDot));
    float groovePos = dot(vLocal, normalize(uScrewAxis));
    float microThread = sin(groovePos * 4.8) * 0.5 + 0.5;
    baseCol *= mix(1.0, 0.72 + microThread * 0.42, flankBand * 0.65);
    rough = clamp(rough - flankBand * 0.06 + flankBand * (1.0 - microThread) * 0.12, 0.08, 0.72);
  }

  // Two-sided lighting + hatched cutaway interior section faces
  if (!gl_FrontFacing) {
    n = -n;
    if (uCutaway > 0.5) {
      vec2 hc = uCutAxis < 0.5 ? vLocal.yz : (uCutAxis < 1.5 ? vLocal.xz : vLocal.xy);
      float hatch = smoothstep(0.42, 0.58, sin((hc.x + hc.y) * 1.15) * 0.5 + 0.5);
      baseCol = mix(cutLin * 0.78, cutLin * 1.22, hatch * 0.36);
      rough = 0.46;
      metal = clamp(metal * 0.60, 0.10, 0.65);
    }
  }

  float nv = max(dot(n, v), 0.001);
  vec3 r = reflect(-v, n);

  // Key directional light (warm overhead shop bay light matching Core 9 HDR)
  vec3 L = normalize(vec3(0.48, 0.88, 0.56));
  vec3 h = normalize(L + v);
  float nl = max(dot(n, L), 0.0);
  float nh = max(dot(n, h), 0.0);
  float vh = max(dot(v, h), 0.0);
  float sh = sampleShadow();

  // Conductor-preserving Fresnel F0 & F90 (brass gleams golden yellow, zero plastic glare!)
  vec3 F0 = mix(vec3(0.04), baseCol, metal);
  vec3 F90 = mix(vec3(1.0), baseCol, metal * 0.65 + 0.0);
  float fresnel5 = pow(clamp(1.0 - vh, 0.0, 1.0), 5.0);
  vec3 Fdir = F0 + (F90 - F0) * fresnel5;

  // GGX normal distribution + Smith height-correlated visibility
  float a = rough * rough;
  float a2 = a * a;
  float denom = nh * nh * (a2 - 1.0) + 1.0;
  float D = a2 / (3.14159265 * denom * denom + 1e-5);
  float k = ((rough + 1.0) * (rough + 1.0)) / 8.0;
  float Gv = nv / (nv * (1.0 - k) + k);
  float Gl = nl / (nl * (1.0 - k) + k);
  float G = Gv * Gl;
  vec3 specDir = (D * G * Fdir) / max(4.0 * nv * nl, 1e-4) * nl * sh * vec3(2.10, 2.02, 1.92);

  // Core 9 HDR Split-Sum IBL diffuse + specular
  vec3 irr = sampleCore9Irr(uEnv, n, uEnvRot);
  vec3 envSpec = sampleCore9Env(uEnv, r, rough, uEnvRot);
  vec2 brdf = envBRDFApprox(rough, nv);
  vec3 kS = F0 + (max(vec3(1.0 - rough), F0) - F0) * pow(1.0 - nv, 5.0);
  vec3 kD = (vec3(1.0) - kS) * (1.0 - metal);

  vec3 diffuse = baseCol * kD * (irr * 0.68 + nl * sh * vec3(1.65, 1.58, 1.48) / 3.14159265);
  vec3 specEnv = envSpec * (F0 * brdf.x + F90 * brdf.y) * (0.76 + 0.24 * sh);

  // Rim fill for glass transparency
  float outAlpha = uAlpha;
  if (uPattern > 4.5 && uPattern < 5.5) {
    float rim = pow(1.0 - nv, 2.8);
    outAlpha = clamp(uAlpha + rim * 0.42, 0.12, 0.90);
    specEnv *= 1.15;
  }

  vec3 col = diffuse + specEnv + specDir;
  if (uHighlight > 0.01) {
    float rim = pow(1.0 - nv, 2.2);
    col += vec3(0.20, 0.62, 1.0) * (0.09 + 0.42 * rim) * uHighlight;
  }
  col = pbrNeutralToneMap(col);
  col = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2));
  outColor = vec4(col, outAlpha);
}
`;

const VS_DEPTH = /* glsl */ `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
uniform mat4 uModel;
uniform mat4 uLightVP;
out vec3 vLocal;
void main() {
  vLocal = aPos;
  gl_Position = uLightVP * uModel * vec4(aPos, 1.0);
}
`;

const FS_DEPTH = /* glsl */ `#version 300 es
precision highp float;
in vec3 vLocal;
uniform float uCutaway;
uniform float uCutAxis;
uniform float uCutPos;
void main() {
  if (uCutaway > 0.5) {
    float coord = uCutAxis < 0.5 ? vLocal.x : (uCutAxis < 1.5 ? vLocal.y : vLocal.z);
    if (coord > uCutPos) discard;
  }
}
`;

// Translucent Ansys/SolidWorks CFD velocity streamline shader (slim filaments + micro-dashes)
const VS_FLOW = /* glsl */ `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNorm;
uniform mat4 uModel;
uniform mat4 uLocalModel;
uniform mat4 uVP;
out vec3 vWorld;
out vec3 vLocal;
out vec3 vNorm;
void main() {
  vec4 wPos = uModel * vec4(aPos, 1.0);
  vWorld = wPos.xyz;
  vLocal = (uLocalModel * vec4(aPos, 1.0)).xyz;
  vNorm = normalize(mat3(uModel) * aNorm);
  gl_Position = uVP * wPos;
}
`;

const FS_FLOW = /* glsl */ `#version 300 es
precision highp float;
in vec3 vWorld;
in vec3 vLocal;
in vec3 vNorm;
uniform vec3 uEye;
uniform vec3 uColor;
uniform float uAlpha;
uniform float uGlow;
uniform float uCutaway;
uniform float uCutAxis;
uniform float uCutPos;
out vec4 outColor;
void main() {
  if (uCutaway > 0.5) {
    float coord = uCutAxis < 0.5 ? vLocal.x : (uCutAxis < 1.5 ? vLocal.y : vLocal.z);
    if (coord > uCutPos) discard;
  }
  vec3 n = normalize(vNorm);
  vec3 v = normalize(uEye - vWorld);
  float nv = abs(dot(n, v));
  float shade = 0.62 + 0.38 * nv;
  vec3 col = uColor * shade * uGlow;
  float a = clamp(uAlpha * (0.58 + 0.42 * nv), 0.0, 0.72);
  outColor = vec4(col, a);
}
`;

// ── 3D Flow Spline & Teardrop Packet Helpers ─────────────────────────────────

interface FlowSample {
  pos: Vec3;
  tan: Vec3;
  s: number;
}

interface GpuFlowStream {
  def: FlowStreamDef;
  samples: FlowSample[];
  totalLen: number;
  ribbon: { vao: WebGLVertexArrayObject; vbo: WebGLBuffer; ebo: WebGLBuffer; count: number } | null;
}

function sampleFlowSpline(points: [number, number, number][], segsPerSpan = 8): { samples: FlowSample[]; totalLen: number } {
  if (points.length < 2) {
    return { samples: [], totalLen: 0 };
  }
  const raw: Vec3[] = [];
  if (points.length === 2) {
    const a = points[0]!;
    const b = points[1]!;
    const steps = Math.max(4, segsPerSpan);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      raw.push([
        a[0] + (b[0] - a[0]) * t,
        a[1] + (b[1] - a[1]) * t,
        a[2] + (b[2] - a[2]) * t,
      ]);
    }
  } else {
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[Math.max(0, i - 1)]!;
      const p1 = points[i]!;
      const p2 = points[i + 1]!;
      const p3 = points[Math.min(points.length - 1, i + 2)]!;
      const start = i === 0 ? 0 : 1;
      for (let k = start; k <= segsPerSpan; k++) {
        const t = k / segsPerSpan;
        const t2 = t * t;
        const t3 = t2 * t;
        const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
        const y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
        const z = 0.5 * ((2 * p1[2]) + (-p0[2] + p2[2]) * t + (2 * p0[2] - 5 * p1[2] + 4 * p2[2] - p3[2]) * t2 + (-p0[2] + 3 * p1[2] - 3 * p2[2] + p3[2]) * t3);
        raw.push([x, y, z]);
      }
    }
  }

  const samples: FlowSample[] = [];
  let accum = 0;
  for (let i = 0; i < raw.length; i++) {
    if (i > 0) {
      const d = sub3(raw[i]!, raw[i - 1]!);
      accum += Math.hypot(d[0], d[1], d[2]);
    }
    const prev = raw[Math.max(0, i - 1)]!;
    const next = raw[Math.min(raw.length - 1, i + 1)]!;
    samples.push({
      pos: raw[i]!,
      tan: norm3(sub3(next, prev)),
      s: accum,
    });
  }
  return { samples, totalLen: accum };
}

function evalFlowAt(samples: FlowSample[], totalLen: number, uRaw: number): { pos: Vec3; tan: Vec3 } {
  const u = Math.max(0, Math.min(1, uRaw));
  const targetS = u * totalLen;
  let lo = 0;
  let hi = samples.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if ((samples[mid]?.s ?? 0) <= targetS) lo = mid;
    else hi = mid;
  }
  const a = samples[lo]!;
  const b = samples[hi]!;
  const span = b.s - a.s;
  const t = span > 1e-5 ? (targetS - a.s) / span : 0;
  return {
    pos: [
      a.pos[0] + (b.pos[0] - a.pos[0]) * t,
      a.pos[1] + (b.pos[1] - a.pos[1]) * t,
      a.pos[2] + (b.pos[2] - a.pos[2]) * t,
    ],
    tan: norm3([
      a.tan[0] + (b.tan[0] - a.tan[0]) * t,
      a.tan[1] + (b.tan[1] - a.tan[1]) * t,
      a.tan[2] + (b.tan[2] - a.tan[2]) * t,
    ]),
  };
}

/** Slim Ansys/SolidWorks CFD micro-stream dash oriented along +Z (tail -2.6, subtle tapered nose +2.0, max radius 0.40). */
function buildFlowTeardropMesh(): PbrMeshBuilder {
  const m = new PbrMeshBuilder();
  const zVals = [-2.6, -1.6, 0.2, 0.9, 0.95, 2.05];
  const rVals = [0.05, 0.22, 0.24, 0.24, 0.44, 0.03];
  const segs = 10;
  for (let i = 0; i < zVals.length - 1; i++) {
    const z0 = zVals[i]!;
    const z1 = zVals[i + 1]!;
    const r0 = rVals[i]!;
    const r1 = rVals[i + 1]!;
    const dz = z1 - z0;
    const dr = r1 - r0;
    const nLen = Math.hypot(dz, dr) || 1;
    const nr = dz / nLen;
    const nz = -dr / nLen;
    for (let s = 0; s < segs; s++) {
      const a0 = (s / segs) * Math.PI * 2;
      const a1 = ((s + 1) / segs) * Math.PI * 2;
      const c0 = Math.cos(a0);
      const s0 = Math.sin(a0);
      const c1 = Math.cos(a1);
      const s1 = Math.sin(a1);
      const n0: Vec3 = [c0 * nr, s0 * nr, nz];
      const n1: Vec3 = [c1 * nr, s1 * nr, nz];
      m.addQuad(
        [c0 * r0, s0 * r0, z0],
        [c1 * r0, s1 * r0, z0],
        [c1 * r1, s1 * r1, z1],
        [c0 * r1, s0 * r1, z1],
        n0, n1, n1, n0,
      );
    }
  }
  return m;
}

/** Builds a column-major matrix mapping local +Z onto dir, scaled by (r, r, lenScale), at pos. */
function mat4FlowPacket(pos: Vec3, dir: Vec3, r: number, lenScale: number): Float32Array {
  const f = norm3(dir);
  const ref: Vec3 = Math.abs(f[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const u = norm3(cross3(ref, f));
  const v = cross3(f, u);
  return new Float32Array([
    u[0] * r, u[1] * r, u[2] * r, 0,
    v[0] * r, v[1] * r, v[2] * r, 0,
    f[0] * lenScale, f[1] * lenScale, f[2] * lenScale, 0,
    pos[0], pos[1], pos[2], 1,
  ]);
}

// ════════════════════════════════════════════════════════════════════════════
// 5. GPU COMPILATION & WORKSHOP BENCH CONVERSION
// ════════════════════════════════════════════════════════════════════════════

interface GpuDrawItem {
  name: string;
  vao: WebGLVertexArrayObject;
  vbo: WebGLBuffer;
  ebo: WebGLBuffer;
  count: number;
  mat: PbrMaterialDef;
  matKey: string;
  partIndex: number;
  step: number;
  explodeOffset: Vec3;
  cuttable: boolean;
  dynamicGroup?: string;
  isBench: boolean;
  isGlass: boolean;
  screwAxis?: "x" | "y" | "z";
  centroid: Vec3;
  localMin: Vec3;
  localMax: Vec3;
}

const FASTENER_NAME_RE =
  /bolt|screw|nut|stud|plug|vent|bu.?l[oô]ng|v[ií]t|[dđ]ai.?[oô]c|gu.?r[oô]ng/i;

function computeMeshBoundsAndCenter(verts: number[]): { min: Vec3; max: Vec3; center: Vec3 } {
  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < verts.length; i += 6) {
    const x = verts[i]!;
    const y = verts[i + 1]!;
    const z = verts[i + 2]!;
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (z < minZ) minZ = z;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
    if (z > maxZ) maxZ = z;
  }
  if (!Number.isFinite(minX)) {
    return { min: [0, 0, 0], max: [0, 0, 0], center: [0, 0, 0] };
  }
  return {
    min: [minX, minY, minZ],
    max: [maxX, maxY, maxZ],
    center: [(minX + maxX) * 0.5, (minY + maxY) * 0.5, (minZ + maxZ) * 0.5],
  };
}

function detectScrewAxis(part: MachinePartDef): "x" | "y" | "z" | undefined {
  if (part.screwAxis) return part.screwAxis;
  if (!FASTENER_NAME_RE.test(part.name)) return undefined;
  const ax = Math.abs(part.explodeOffset[0]);
  const ay = Math.abs(part.explodeOffset[1]);
  const az = Math.abs(part.explodeOffset[2]);
  if (ax < 1e-4 && ay < 1e-4 && az < 1e-4) return undefined;
  if (ax >= ay && ax >= az) return "x";
  if (ay >= ax && ay >= az) return "y";
  return "z";
}

/**
 * Splits a multi-fastener mesh into individual per-bolt connected components via
 * position-welded Union-Find over triangles so every bolt spins around its own centerline.
 */
function splitMeshComponents(mesh: PbrMeshBuilder): PbrMeshBuilder[] {
  const verts = mesh.verts;
  const idx = mesh.idx;
  const nTri = Math.floor(idx.length / 3);
  if (nTri < 2) return [mesh];

  const parent = new Int32Array(nTri);
  for (let i = 0; i < nTri; i++) parent[i] = i;

  const find = (x: number): number => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]!]!;
      x = parent[x]!;
    }
    return x;
  };
  const union = (a: number, b: number): void => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[ra] = rb;
  };

  // Weld vertices at 0.05 mm quantization so hex head + smooth shank + V-threads join into 1 bolt
  const posToTri = new Map<string, number>();
  const q = 20;
  for (let t = 0; t < nTri; t++) {
    for (let k = 0; k < 3; k++) {
      const vi = idx[t * 3 + k]! * 6;
      const key = `${Math.round(verts[vi]! * q)},${Math.round(verts[vi + 1]! * q)},${Math.round(verts[vi + 2]! * q)}`;
      const prev = posToTri.get(key);
      if (prev === undefined) {
        posToTri.set(key, t);
      } else {
        union(prev, t);
      }
    }
  }

  const groups = new Map<number, number[]>();
  for (let t = 0; t < nTri; t++) {
    const r = find(t);
    let list = groups.get(r);
    if (!list) {
      list = [];
      groups.set(r, list);
    }
    list.push(t);
  }

  if (groups.size <= 1) return [mesh];

  const out: PbrMeshBuilder[] = [];
  for (const tris of groups.values()) {
    const sub = new PbrMeshBuilder();
    const remap = new Map<number, number>();
    for (const t of tris) {
      for (let k = 0; k < 3; k++) {
        const oldVi = idx[t * 3 + k]!;
        let newVi = remap.get(oldVi);
        if (newVi === undefined) {
          newVi = sub.verts.length / 6;
          remap.set(oldVi, newVi);
          const b = oldVi * 6;
          sub.verts.push(
            verts[b]!,
            verts[b + 1]!,
            verts[b + 2]!,
            verts[b + 3]!,
            verts[b + 4]!,
            verts[b + 5]!,
          );
        }
        sub.idx.push(newVi);
      }
    }
    if (sub.idx.length > 0) out.push(sub);
  }
  return out.length > 0 ? out : [mesh];
}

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

function uploadMesh(
  gl: WebGL2RenderingContext,
  mesh: PbrMeshBuilder,
): { vao: WebGLVertexArrayObject; vbo: WebGLBuffer; ebo: WebGLBuffer; count: number } | null {
  if (mesh.idx.length === 0 || mesh.verts.length === 0) return null;
  const vao = gl.createVertexArray();
  const vbo = gl.createBuffer();
  const ebo = gl.createBuffer();
  if (!vao || !vbo || !ebo) {
    if (vao) gl.deleteVertexArray(vao);
    if (vbo) gl.deleteBuffer(vbo);
    if (ebo) gl.deleteBuffer(ebo);
    return null;
  }

  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mesh.verts), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ebo);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(mesh.idx), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
  gl.bindVertexArray(null);

  return { vao, vbo, ebo, count: mesh.idx.length };
}

function buildBenchDrawItems(
  gl: WebGL2RenderingContext,
  spec: ProceduralMachineSpec,
): GpuDrawItem[] {
  const benchItems: WorkshopMeshItem[] = buildWorkshopParts({
    benchTopY: spec.baseYmm,
    benchWidthX: spec.benchWidthMm,
    benchDepthZ: spec.benchDepthMm,
    benchCenterX: spec.benchCenterXmm ?? spec.centerMm[0],
    benchFrontZ: spec.benchFrontZmm ?? (spec.centerMm[2] + spec.benchDepthMm * 0.5),
    floorY: spec.baseYmm - Math.max(spec.benchWidthMm * 0.65, 220),
    includeVise: false,
    includeTools: false,
  });

  // Batch workshop primitives by material signature to minimize WebGL draw calls
  const buckets = new Map<string, { mat: PbrMaterialDef; mesh: PbrMeshBuilder }>();
  for (const item of benchItems) {
    const key = `${item.mat.col.join(",")}|${item.mat.metal}|${item.mat.rough}|${item.mat.pattern}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        mat: {
          col: item.mat.col,
          metal: item.mat.metal,
          rough: item.mat.rough,
          pattern: item.mat.pattern,
        },
        mesh: new PbrMeshBuilder(),
      };
      buckets.set(key, bucket);
    }
    const p = item.p;
    if (item.kind === "box") {
      bucket.mesh.addBox(p[0]!, p[1]!, p[2]!, p[3]!, p[4]!, p[5]!);
    } else if (item.kind === "cylX") {
      bucket.mesh.addCylinderX(p[0]!, p[1]!, p[2]!, p[3]!, p[4]!, p[5]!, p[6] ?? 16);
    } else if (item.kind === "cylY") {
      bucket.mesh.addCylinderY(p[0]!, p[1]!, p[2]!, p[3]!, p[4]!, p[5]!, p[6] ?? 16);
    } else if (item.kind === "cylZ") {
      bucket.mesh.addCylinderZ(p[0]!, p[1]!, p[2]!, p[3]!, p[4]!, p[5]!, p[6] ?? 16);
    }
  }

  const out: GpuDrawItem[] = [];
  let idx = 0;
  for (const bucket of buckets.values()) {
    const gpu = uploadMesh(gl, bucket.mesh);
    if (!gpu) continue;
    out.push({
      name: `workshop_bench_${idx++}`,
      ...gpu,
      mat: bucket.mat,
      matKey: "bench",
      partIndex: -1,
      step: 0,
      explodeOffset: [0, 0, 0],
      cuttable: false,
      isBench: true,
      isGlass: false,
      centroid: [0, 0, 0],
      localMin: [0, 0, 0],
      localMax: [0, 0, 0],
    });
  }
  return out;
}

// ════════════════════════════════════════════════════════════════════════════
// 6. MAIN EXPORTED MOUNT FUNCTION
// ════════════════════════════════════════════════════════════════════════════

export function mountProceduralPbrViewer(
  canvas: HTMLCanvasElement,
  spec: ProceduralMachineSpec,
  onStatus?: (text: string) => void,
  onStateChange?: (state: ProceduralViewerStatus) => void,
  options?: WebGLPbrOptions,
): ProceduralViewerHandle {
  const totalSteps = Math.max(1, spec.steps.length);
  const scale = spec.scaleMmToWorld ?? 1 / Math.max(spec.benchWidthMm * 0.45, 80);
  const mmToWorldMat = mat4Mul(
    mat4Scale(scale, scale, scale),
    mat4Translate(-spec.centerMm[0], -spec.centerMm[1], -spec.centerMm[2]),
  );
  const cutAxisNum =
    spec.cutPlaneAxis === "x" ? 0.0 : spec.cutPlaneAxis === "y" ? 1.0 : 2.0;

  let disposed = false;
  let assemblyStep = totalSteps;
  let running = true;
  let reverse = false;
  let cutaway = false;
  let cutawayPosMm = spec.cutPlaneDefault ?? 0;
  let flowVisible = getDefaultFlowVisible(spec.id);

  let theta = 0.0;
  let revBlend = 1.0;
  let simTimeSec = 0.0;

  const throttle = createThrottleController({
    idleRpm: Math.max(10, spec.defaultRpm * 0.35),
    maxRpm: Math.max(spec.defaultRpm, spec.maxRpm),
    inertiaSec: 0.75,
    pulseAmp: 0.14,
    pulseHarmonic: 2,
    autoCycleSec: 8.0,
  });
  throttle.setRunning(running);
  throttle.setTargetDirection(1);
  let lastThrottleState: ThrottleState = {
    rpm: 0,
    omegaRadS: 0,
    throttle: 0,
    autoCycle: true,
  };

  let yaw = spec.presets.iso.yaw;
  let pitch = spec.presets.iso.pitch;
  let dist = spec.presets.iso.dist;
  let targetYaw = yaw;
  let targetPitch = pitch;
  let targetDist = dist;
  let panX = 0;
  let panY = 0;
  let panZ = 0;
  let targetPanX = 0;
  let targetPanY = 0;
  let targetPanZ = 0;
  let camAnimating = false;
  let orthoMode = false;

  let lastFrameMs = 0;
  let lastStatusMs = 0;
  let rafId = 0;
  let isVisible = true;
  let isPageVisible = typeof document !== "undefined" ? !document.hidden : true;
  let pickedDrawIdx = -1;
  let hoveredDrawIdx = -1;
  let pointerDownPos: { x: number; y: number; pointerId: number } | null = null;
  let pointerMaxMove = 0;
  let lastVP: Float32Array | null = null;
  let lastInvVP: Float32Array | null = null;
  let lastDynMap: DynamicTransformMap | null = null;

  // Pointer & touch gesture tracking
  const pointers = new Map<number, { x: number; y: number }>();
  let panning = false;
  let lastPinchDist = 0;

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
    const noop: ProceduralViewerHandle = {
      setAssemblyProgress: (s) => {
        assemblyStep = Math.max(0, Math.min(totalSteps, s));
      },
      getAssemblyProgress: () => assemblyStep,
      setCameraPreset: () => {},
      setOrtho: (on) => {
        orthoMode = on;
      },
      setRunning: (on) => {
        running = on;
      },
      setReverse: (rev) => {
        reverse = spec.hasReverse ? rev : false;
      },
      setCutaway: (on, posMm) => {
        cutaway = on;
        if (posMm !== undefined) cutawayPosMm = posMm;
      },
      setCutawayPos: (posMm) => {
        cutawayPosMm = posMm;
      },
      setFlowVisible: (enabled) => {
        flowVisible = enabled;
      },
      getFlowVisible: () => flowVisible,
      setThrottle: () => {},
      triggerRev: () => {},
      blipThrottle: () => {},
      pickPartAtClientPoint: () => null,
      projectWorldToNormScreen: () => ({ xNorm: 0.5, yNorm: 0.5, visible: false }),
      unprojectNormScreenToWorld: () => [0, 0, 0],
      resetView: () => {},
      dispose: () => {},
    };
    return noop;
  }

  const gl = g;
  const mainProg = compileProgram(gl, VS_MAIN, FS_MAIN);
  const depthProg = compileProgram(gl, VS_DEPTH, FS_DEPTH);
  const bgProg = compileProgram(gl, CORE9_BG_VS, CORE9_BG_FS);
  const flowProg = compileProgram(gl, VS_FLOW, FS_FLOW);
  const core9Env = loadCore9WorkshopEnv(gl, () => scheduleDraw());

  // Build GPU flow streamlines & shared 3D teardrop packet mesh
  const flowDefs = getMachineFlowStreams(spec.id);
  const flowStreams: GpuFlowStream[] = [];
  const identityMat4 = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  for (const def of flowDefs) {
    const { samples, totalLen } = sampleFlowSpline(def.points, 8);
    if (samples.length < 2 || totalLen < 1e-3) continue;
    const tube = new PbrMeshBuilder();
    const slimRibbonR = Math.max(0.35, Math.min(1.1, def.radiusMm * 0.45));
    tube.addTubePath(
      samples.map((s) => s.pos),
      slimRibbonR,
      8,
    );
    flowStreams.push({
      def,
      samples,
      totalLen,
      ribbon: uploadMesh(gl, tube),
    });
  }
  const packetGpu = flowStreams.length > 0 ? uploadMesh(gl, buildFlowTeardropMesh()) : null;

  // 1024×1024 PCF Depth Shadow Map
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

  // Build bench + machine parts
  const drawItems: GpuDrawItem[] = buildBenchDrawItems(gl, spec);
  const parts = spec.buildParts();
  for (let partIdx = 0; partIdx < parts.length; partIdx++) {
    const part = parts[partIdx]!;
    const matDef = PBR_MATERIALS[part.mat];
    const screwAxis = detectScrewAxis(part);
    const isGlass = part.mat === "glass" || (matDef.alpha ?? 1) < 0.99;

    // For threaded fasteners spanning multiple bolts, split into per-bolt connected components
    // so every bolt rotates individually around its own centerline as it screws in.
    let subMeshes: PbrMeshBuilder[] = [part.mesh];
    if (screwAxis && !part.dynamicGroup) {
      const { min, max } = computeMeshBoundsAndCenter(part.mesh.verts);
      const sx = max[0] - min[0];
      const sy = max[1] - min[1];
      const sz = max[2] - min[2];
      const axialSpan = screwAxis === "x" ? sx : screwAxis === "y" ? sy : sz;
      const transSpan =
        screwAxis === "x" ? Math.max(sy, sz) : screwAxis === "y" ? Math.max(sx, sz) : Math.max(sx, sy);
      if (transSpan > 36 || transSpan > axialSpan * 4.5) {
        subMeshes = splitMeshComponents(part.mesh);
      }
    }

    for (let si = 0; si < subMeshes.length; si++) {
      const subMesh = subMeshes[si]!;
      const gpu = uploadMesh(gl, subMesh);
      if (!gpu) continue;
      const { min, max, center } = computeMeshBoundsAndCenter(subMesh.verts);
      drawItems.push({
        name: subMeshes.length > 1 ? `${part.name}#${si}` : part.name,
        ...gpu,
        mat: matDef,
        matKey: part.mat,
        partIndex: partIdx,
        step: part.step,
        explodeOffset: part.explodeOffset,
        cuttable: part.cuttable !== false,
        dynamicGroup: part.dynamicGroup,
        isBench: false,
        isGlass,
        screwAxis,
        centroid: center,
        localMin: min,
        localMax: max,
      });
    }
  }

  const opaqueItems = drawItems.filter((it) => !it.isGlass);
  const glassItems = drawItems.filter((it) => it.isGlass);

  const easeRemain = (local: number): number => {
    const r = 1 - Math.max(0, Math.min(1, local));
    return r * r;
  };

  const getItemModelMatrix = (item: GpuDrawItem, dynMap: DynamicTransformMap): Float32Array | null => {
    if (item.isBench) return mmToWorldMat;
    const sIdx = Math.max(1, item.step);
    const localProgress = assemblyStep - (sIdx - 1);
    if (localProgress <= 0.001) return null;

    const dynMat = item.dynamicGroup ? dynMap[item.dynamicGroup] : undefined;
    let ex = 0;
    let ey = 0;
    let ez = 0;
    let spinAngle = 0;

    if (item.screwAxis && localProgress < 1.0) {
      // Two-phase physical helical screw-in engagement:
      // Phase 1 (0.00..0.35): approach smoothly along explodeOffset from 1.0 to 0.35
      // Phase 2 (0.35..1.00): advance linearly 0.35 -> 0.0 while rotating 5 full turns clockwise
      let frac: number;
      if (localProgress < 0.35) {
        const u = localProgress / 0.35;
        frac = 1.0 - 0.65 * (1.0 - (1.0 - u) * (1.0 - u));
      } else {
        const u = Math.min(1.0, (localProgress - 0.35) / 0.65);
        frac = 0.35 * (1.0 - u);
        const axisVal =
          item.screwAxis === "x"
            ? item.explodeOffset[0]
            : item.screwAxis === "y"
            ? item.explodeOffset[1]
            : item.explodeOffset[2];
        const dirSign = axisVal >= 0 ? 1 : -1;
        // Right-hand rule: clockwise tightening advancing opposite to explodeOffset
        spinAngle = -dirSign * u * 5.0 * Math.PI * 2;
      }
      ex = item.explodeOffset[0] * frac;
      ey = item.explodeOffset[1] * frac;
      ez = item.explodeOffset[2] * frac;
    } else {
      const e = easeRemain(localProgress);
      ex = item.explodeOffset[0] * e;
      ey = item.explodeOffset[1] * e;
      ez = item.explodeOffset[2] * e;
    }

    let m = mmToWorldMat;
    if (ex !== 0 || ey !== 0 || ez !== 0) {
      m = mat4Mul(m, mat4Translate(ex, ey, ez));
    }
    if (dynMat) {
      m = mat4Mul(m, dynMat);
    }
    if (spinAngle !== 0 && item.screwAxis) {
      const [cx, cy, cz] = item.centroid;
      if (item.screwAxis === "x") {
        m = mat4Mul(m, mat4PivotRotX(spinAngle, cy, cz));
      } else if (item.screwAxis === "y") {
        m = mat4Mul(m, mat4PivotRotY(spinAngle, cx, cz));
      } else {
        m = mat4Mul(m, mat4PivotRotZ(spinAngle, cx, cy));
      }
    }
    return m;
  };

  const emitStatus = (): void => {
    const idx = Math.max(0, Math.min(totalSteps - 1, Math.ceil(assemblyStep) - 1));
    const stepNum = idx + 1;
    const rpm = Math.round(Math.abs(lastThrottleState.rpm));
    const thrPct = Math.round(Math.max(0, Math.min(1, lastThrottleState.throttle)) * 100);
    const dirLabel = spec.hasReverse ? (reverse ? "REV ◀ · " : "FWD ▶ · ") : "";
    const cutLabel = cutaway ? " · Cutaway" : "";
    onStatus?.(`${spec.nameEn} · ${dirLabel}${rpm} RPM · Throttle ${thrPct}% · Step ${stepNum}/${totalSteps}${cutLabel}`);
    onStateChange?.({
      running,
      reverse,
      cutaway,
      cutawayPosMm,
      flowVisible,
      assemblyStep,
      totalSteps,
      rpm,
      throttle: lastThrottleState.throttle,
      autoCycle: lastThrottleState.autoCycle,
      thetaRad: theta,
    });
  };

  const drawItemIndex = new Map<GpuDrawItem, number>();
  for (let i = 0; i < drawItems.length; i++) {
    drawItemIndex.set(drawItems[i]!, i);
  }

  const transformPoint = (m: Float32Array, p: Vec3): Vec3 => {
    const x = p[0];
    const y = p[1];
    const z = p[2];
    const w = (m[3] ?? 0) * x + (m[7] ?? 0) * y + (m[11] ?? 0) * z + (m[15] ?? 1);
    const invW = Math.abs(w) > 1e-8 ? 1 / w : 1;
    return [
      ((m[0] ?? 0) * x + (m[4] ?? 0) * y + (m[8] ?? 0) * z + (m[12] ?? 0)) * invW,
      ((m[1] ?? 0) * x + (m[5] ?? 0) * y + (m[9] ?? 0) * z + (m[13] ?? 0)) * invW,
      ((m[2] ?? 0) * x + (m[6] ?? 0) * y + (m[10] ?? 0) * z + (m[14] ?? 0)) * invW,
    ];
  };

  const transformDir = (m: Float32Array, d: Vec3): Vec3 => [
    (m[0] ?? 0) * d[0] + (m[4] ?? 0) * d[1] + (m[8] ?? 0) * d[2],
    (m[1] ?? 0) * d[0] + (m[5] ?? 0) * d[1] + (m[9] ?? 0) * d[2],
    (m[2] ?? 0) * d[0] + (m[6] ?? 0) * d[1] + (m[10] ?? 0) * d[2],
  ];

  const rayIntersectAABB = (origin: Vec3, dir: Vec3, bMin: Vec3, bMax: Vec3): number => {
    let tMin = -Infinity;
    let tMax = Infinity;
    for (let a = 0; a < 3; a++) {
      const o = origin[a]!;
      const d = dir[a]!;
      const lo = bMin[a]!;
      const hi = bMax[a]!;
      if (Math.abs(d) < 1e-8) {
        if (o < lo || o > hi) return -1;
      } else {
        const inv = 1 / d;
        let t1 = (lo - o) * inv;
        let t2 = (hi - o) * inv;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
        }
        if (t1 > tMin) tMin = t1;
        if (t2 < tMax) tMax = t2;
        if (tMin > tMax) return -1;
      }
    }
    return tMax >= 0 ? (tMin >= 0 ? tMin : tMax) : -1;
  };

  const computeCurrentVP = (): Float32Array => {
    const cw = Math.max(1, canvas.clientWidth);
    const ch = Math.max(1, canvas.clientHeight);
    const aspect = cw / ch;
    const target: Vec3 = [panX, panY, panZ];
    const eye: Vec3 = [
      target[0] + Math.sin(yaw) * Math.cos(pitch) * dist,
      target[1] + Math.sin(pitch) * dist,
      target[2] + Math.cos(yaw) * Math.cos(pitch) * dist,
    ];
    const proj = orthoMode
      ? (() => {
          const halfH = dist * Math.tan(((32 * Math.PI) / 180) * 0.5);
          const halfW = halfH * aspect;
          return mat4Ortho(-halfW, halfW, -halfH, halfH, 0.05, 60);
        })()
      : perspective(0.54, aspect, 0.05, 80);
    return mat4Mul(proj, lookAt(eye, target));
  };

  const raycastItemAtClientPoint = (clientX: number, clientY: number): number => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return -1;
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = 1 - ((clientY - rect.top) / rect.height) * 2;
    const vpMat = lastVP ?? computeCurrentVP();
    const invVP = invertMat4(vpMat);
    const pNear = transformPoint(invVP, [ndcX, ndcY, -1]);
    const pFar = transformPoint(invVP, [ndcX, ndcY, 1]);
    const rayDir = norm3(sub3(pFar, pNear));
    const dynMap = lastDynMap ?? spec.updateKinematics(theta, revBlend, simTimeSec);

    let bestIdx = -1;
    let bestT = Infinity;
    for (let i = 0; i < drawItems.length; i++) {
      const item = drawItems[i]!;
      if (item.isBench) continue;
      const m = getItemModelMatrix(item, dynMap);
      if (!m) continue;
      const invM = invertMat4(m);
      const localOrigin = transformPoint(invM, pNear);
      const localDir = transformDir(invM, rayDir);
      const tLocal = rayIntersectAABB(localOrigin, localDir, item.localMin, item.localMax);
      if (tLocal < 0) continue;
      const localHit: Vec3 = [
        localOrigin[0] + localDir[0] * tLocal,
        localOrigin[1] + localDir[1] * tLocal,
        localOrigin[2] + localDir[2] * tLocal,
      ];
      const worldHit = transformPoint(m, localHit);
      const tWorld = dot3(sub3(worldHit, pNear), rayDir);
      if (tWorld > 0 && tWorld < bestT) {
        bestT = tWorld;
        bestIdx = i;
      }
    }
    return bestIdx;
  };

  const makePickedPartInfo = (idx: number, clientX: number, clientY: number): PickedPartInfo | null => {
    const item = drawItems[idx];
    if (!item || item.isBench) return null;
    const rect = canvas.getBoundingClientRect();
    return {
      index: item.partIndex,
      name: item.name,
      material: item.matKey,
      screenX: clientX - rect.left,
      screenY: clientY - rect.top,
    };
  };

  const pickPartAtClientPoint = (clientX: number, clientY: number): PickedPartInfo | null => {
    const idx = raycastItemAtClientPoint(clientX, clientY);
    if (idx < 0) return null;
    return makePickedPartInfo(idx, clientX, clientY);
  };

  const projectWorldToNormScreen = (
    worldPos: [number, number, number],
  ): { xNorm: number; yNorm: number; visible: boolean } => {
    const vp = lastVP ?? computeCurrentVP();
    const x = worldPos[0];
    const y = worldPos[1];
    const z = worldPos[2];
    const clipX = (vp[0] ?? 0) * x + (vp[4] ?? 0) * y + (vp[8] ?? 0) * z + (vp[12] ?? 0);
    const clipY = (vp[1] ?? 0) * x + (vp[5] ?? 0) * y + (vp[9] ?? 0) * z + (vp[13] ?? 0);
    const clipZ = (vp[2] ?? 0) * x + (vp[6] ?? 0) * y + (vp[10] ?? 0) * z + (vp[14] ?? 0);
    const clipW = (vp[3] ?? 0) * x + (vp[7] ?? 0) * y + (vp[11] ?? 0) * z + (vp[15] ?? 0);
    if (clipW <= 1e-5) {
      return { xNorm: 0.5, yNorm: 0.5, visible: false };
    }
    const ndcX = clipX / clipW;
    const ndcY = clipY / clipW;
    const ndcZ = clipZ / clipW;
    const xNorm = ndcX * 0.5 + 0.5;
    const yNorm = 0.5 - ndcY * 0.5;
    const visible =
      ndcZ >= -1.0 &&
      ndcZ <= 1.0 &&
      xNorm >= -0.05 &&
      xNorm <= 1.05 &&
      yNorm >= -0.05 &&
      yNorm <= 1.05;
    return { xNorm, yNorm, visible };
  };

  const unprojectNormScreenToWorld = (xNorm: number, yNorm: number): [number, number, number] => {
    const ndcX = xNorm * 2 - 1;
    const ndcY = 1 - yNorm * 2;
    const vpMat = lastVP ?? computeCurrentVP();
    const invVP = lastInvVP ?? invertMat4(vpMat);
    const pNear = transformPoint(invVP, [ndcX, ndcY, -1]);
    const pFar = transformPoint(invVP, [ndcX, ndcY, 1]);
    const rayDir = norm3(sub3(pFar, pNear));
    const dynMap = lastDynMap ?? spec.updateKinematics(theta, revBlend, simTimeSec);

    let bestT = Infinity;
    let bestWorldHit: Vec3 | null = null;
    for (let i = 0; i < drawItems.length; i++) {
      const item = drawItems[i]!;
      if (item.isBench) continue;
      const m = getItemModelMatrix(item, dynMap);
      if (!m) continue;
      const invM = invertMat4(m);
      const localOrigin = transformPoint(invM, pNear);
      const localDir = transformDir(invM, rayDir);
      const tLocal = rayIntersectAABB(localOrigin, localDir, item.localMin, item.localMax);
      if (tLocal < 0) continue;
      const localHit: Vec3 = [
        localOrigin[0] + localDir[0] * tLocal,
        localOrigin[1] + localDir[1] * tLocal,
        localOrigin[2] + localDir[2] * tLocal,
      ];
      const worldHit = transformPoint(m, localHit);
      const tWorld = dot3(sub3(worldHit, pNear), rayDir);
      if (tWorld > 0 && tWorld < bestT) {
        bestT = tWorld;
        bestWorldHit = worldHit;
      }
    }
    if (bestWorldHit) return bestWorldHit;

    // Fallback: intersect ray with plane through camera target orthogonal to camera view vector
    const targetPt: Vec3 = [panX, panY, panZ];
    const planeN = norm3([
      Math.sin(yaw) * Math.cos(pitch),
      Math.sin(pitch),
      Math.cos(yaw) * Math.cos(pitch),
    ]);
    const denom = dot3(rayDir, planeN);
    if (Math.abs(denom) > 1e-6) {
      const tPlane = dot3(sub3(targetPt, pNear), planeN) / denom;
      if (tPlane > 0) {
        return [
          pNear[0] + rayDir[0] * tPlane,
          pNear[1] + rayDir[1] * tPlane,
          pNear[2] + rayDir[2] * tPlane,
        ];
      }
    }
    return targetPt;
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

    const dynMap = spec.updateKinematics(theta, revBlend, simTimeSec);
    lastDynMap = dynMap;
    const target: Vec3 = [panX, panY, panZ];
    const eye: Vec3 = [
      target[0] + Math.sin(yaw) * Math.cos(pitch) * dist,
      target[1] + Math.sin(pitch) * dist,
      target[2] + Math.cos(yaw) * Math.cos(pitch) * dist,
    ];
    const aspect = w / h;
    const proj = orthoMode
      ? (() => {
          const halfH = dist * Math.tan(((32 * Math.PI) / 180) * 0.5);
          const halfW = halfH * aspect;
          return mat4Ortho(-halfW, halfW, -halfH, halfH, 0.05, 60);
        })()
      : perspective(0.54, aspect, 0.05, 80);
    const vp = mat4Mul(proj, lookAt(eye, target));
    lastVP = vp;
    lastInvVP = invertMat4(vp);
    options?.onCameraFrame?.();
    const shadowHalf = Math.max(2.6, Math.min(6.0, spec.benchWidthMm * scale * 0.95));
    const lightVP = mat4Mul(
      ortho(shadowHalf, 0.1, 18.0),
      lookAt([2.8, 5.2, 3.6], [0.0, -0.2, 0.0]),
    );

    // 1) Shadow depth pass (opaque only)
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFb);
    gl.viewport(0, 0, 1024, 1024);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(depthProg.p);
    gl.uniformMatrix4fv(depthProg.u.uLightVP ?? null, false, lightVP);
    gl.uniform1f(depthProg.u.uCutAxis ?? null, cutAxisNum);
    gl.uniform1f(depthProg.u.uCutPos ?? null, cutawayPosMm);

    for (const item of opaqueItems) {
      const m = getItemModelMatrix(item, dynMap);
      if (!m) continue;
      gl.uniformMatrix4fv(depthProg.u.uModel ?? null, false, m);
      gl.uniform1f(depthProg.u.uCutaway ?? null, cutaway && item.cuttable ? 1.0 : 0.0);
      gl.bindVertexArray(item.vao);
      gl.drawElements(gl.TRIANGLES, item.count, gl.UNSIGNED_INT, 0);
    }

    // 2) Core 9 360° HDR Workshop background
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

    // 3) Main PBR pass (opaque)
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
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
    gl.uniform1f(mainProg.u.uCutAxis ?? null, cutAxisNum);
    gl.uniform1f(mainProg.u.uCutPos ?? null, cutawayPosMm);

    const drawItem = (item: GpuDrawItem): void => {
      const m = getItemModelMatrix(item, dynMap);
      if (!m) return;
      gl.uniformMatrix4fv(mainProg.u.uModel ?? null, false, m);
      gl.uniform3fv(mainProg.u.uCol ?? null, item.mat.col);
      gl.uniform3fv(mainProg.u.uCutTint ?? null, item.mat.cutTint ?? item.mat.col);
      gl.uniform1f(mainProg.u.uMetal ?? null, item.mat.metal);
      gl.uniform1f(mainProg.u.uRough ?? null, item.mat.rough);
      gl.uniform1f(mainProg.u.uPattern ?? null, item.mat.pattern);
      gl.uniform1f(mainProg.u.uAlpha ?? null, item.mat.alpha ?? 1.0);
      gl.uniform1f(mainProg.u.uCutaway ?? null, cutaway && item.cuttable ? 1.0 : 0.0);
      gl.uniform1f(mainProg.u.uIsBench ?? null, item.isBench ? 1.0 : 0.0);
      gl.uniform1f(mainProg.u.uIsThreaded ?? null, item.screwAxis ? 1.0 : 0.0);
      const itemIdx = drawItemIndex.get(item) ?? -1;
      const hl = itemIdx >= 0 && itemIdx === pickedDrawIdx ? 1.0 : itemIdx >= 0 && itemIdx === hoveredDrawIdx ? 0.35 : 0.0;
      gl.uniform1f(mainProg.u.uHighlight ?? null, hl);
      if (item.screwAxis === "x") {
        gl.uniform3f(mainProg.u.uScrewAxis ?? null, 1.0, 0.0, 0.0);
      } else if (item.screwAxis === "y") {
        gl.uniform3f(mainProg.u.uScrewAxis ?? null, 0.0, 1.0, 0.0);
      } else {
        gl.uniform3f(mainProg.u.uScrewAxis ?? null, 0.0, 0.0, 1.0);
      }
      gl.bindVertexArray(item.vao);
      gl.drawElements(gl.TRIANGLES, item.count, gl.UNSIGNED_INT, 0);
    };

    for (const item of opaqueItems) drawItem(item);

    // 4) Transparent glass pass (depth test ON, depth write OFF)
    if (glassItems.length > 0) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      for (const item of glassItems) drawItem(item);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    // 5) Engineering-grade Ansys/SolidWorks CFD velocity streamline pass
    // Depth-test ON, depth-write OFF, cutaway-clipped, translucent muted palette (no neon bloom).
    if (flowVisible && flowStreams.length > 0 && assemblyStep >= totalSteps - 0.15) {
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(flowProg.p);
      gl.uniformMatrix4fv(flowProg.u.uVP ?? null, false, vp);
      gl.uniform3fv(flowProg.u.uEye ?? null, eye);
      gl.uniform1f(flowProg.u.uCutaway ?? null, cutaway ? 1.0 : 0.0);
      gl.uniform1f(flowProg.u.uCutAxis ?? null, cutAxisNum);
      gl.uniform1f(flowProg.u.uCutPos ?? null, cutawayPosMm);

      // 5a) Ultra-slim translucent streamline filaments
      gl.uniformMatrix4fv(flowProg.u.uModel ?? null, false, mmToWorldMat);
      gl.uniformMatrix4fv(flowProg.u.uLocalModel ?? null, false, identityMat4);
      for (const fs of flowStreams) {
        if (!fs.ribbon) continue;
        const st = FLOW_KIND_STYLE[fs.def.kind];
        gl.uniform3fv(flowProg.u.uColor ?? null, st.color);
        gl.uniform1f(flowProg.u.uAlpha ?? null, Math.min(0.65, st.ribbonAlpha));
        gl.uniform1f(flowProg.u.uGlow ?? null, 0.9);
        gl.bindVertexArray(fs.ribbon.vao);
        gl.drawElements(gl.TRIANGLES, fs.ribbon.count, gl.UNSIGNED_INT, 0);
      }

      // 5b) Subtle slim CFD velocity micro-dashes synced to thetaRad * speedMul
      if (packetGpu) {
        gl.bindVertexArray(packetGpu.vao);
        const invTwoPi = 1 / (Math.PI * 2);
        for (const fs of flowStreams) {
          const st = FLOW_KIND_STYLE[fs.def.kind];
          const count = Math.max(2, fs.def.particleCount ?? 6);
          const phase = fs.def.phaseOffset ?? 0;
          const speed = fs.def.speedMul;
          const rMm = Math.max(0.45, Math.min(1.15, fs.def.radiusMm * 0.45));
          const lenMm = Math.max(1.4, Math.min(3.4, fs.def.radiusMm * 1.15));
          gl.uniform3fv(flowProg.u.uColor ?? null, st.color);
          gl.uniform1f(flowProg.u.uGlow ?? null, Math.min(1.0, st.glow));

          for (let i = 0; i < count; i++) {
            let u: number;
            let dirSign = 1;
            let envFade = 1;

            if (fs.def.oscillating) {
              const oscPhase = theta * speed + phase + (i / count) * Math.PI * 2 * 0.28;
              const s = Math.sin(oscPhase);
              const c = Math.cos(oscPhase);
              u = 0.5 + 0.44 * s;
              dirSign = c >= 0 ? 1 : -1;
              envFade = 0.5 + 0.5 * Math.abs(c);
            } else {
              const raw = i / count + (theta * speed + phase) * invTwoPi;
              u = raw - Math.floor(raw);
              // Soft fade-in / fade-out at open pipe ends
              envFade = Math.min(1, Math.min(u, 1 - u) * 6.5);
            }

            const sample = evalFlowAt(fs.samples, fs.totalLen, u);
            const dir: Vec3 = dirSign >= 0
              ? sample.tan
              : [-sample.tan[0], -sample.tan[1], -sample.tan[2]];
            const mLocal = mat4FlowPacket(sample.pos, dir, rMm, lenMm);
            const mWorld = mat4Mul(mmToWorldMat, mLocal);
            gl.uniformMatrix4fv(flowProg.u.uModel ?? null, false, mWorld);
            gl.uniformMatrix4fv(flowProg.u.uLocalModel ?? null, false, mLocal);
            gl.uniform1f(flowProg.u.uAlpha ?? null, Math.min(0.65, st.packetAlpha * envFade));
            gl.drawElements(gl.TRIANGLES, packetGpu.count, gl.UNSIGNED_INT, 0);
          }
        }
      }

      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    gl.bindVertexArray(null);
  };

  const tick = (nowMs: number): void => {
    rafId = 0;
    if (disposed || !isVisible || !isPageVisible) return;
    const dt = lastFrameMs > 0 ? Math.min(0.1, (nowMs - lastFrameMs) / 1000) : 0.016;
    lastFrameMs = nowMs;
    simTimeSec += dt;

    const targetRev = spec.hasReverse && reverse ? -1.0 : 1.0;
    let revMoving = false;
    if (Math.abs(targetRev - revBlend) > 0.004) {
      revBlend += (targetRev - revBlend) * Math.min(1, dt * 8.5);
      revMoving = true;
    } else {
      revBlend = targetRev;
    }

    const tState = throttle.step(dt, theta);
    lastThrottleState = tState;
    theta += tState.omegaRadS * dt;
    const coasting = Math.abs(tState.omegaRadS) >= 0.02;

    if ((running || coasting) && nowMs - lastStatusMs > 120) {
      lastStatusMs = nowMs;
      emitStatus();
    }

    if (camAnimating) {
      const k = 0.2;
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

  const applyCameraPreset = (preset: MachineCameraPreset): void => {
    const cfg = spec.presets[preset];
    targetYaw = cfg.yaw;
    targetPitch = cfg.pitch;
    targetDist = cfg.dist;
    targetPanX = 0;
    targetPanY = 0;
    targetPanZ = 0;
    orthoMode = preset === "front" || preset === "top" || preset === "side";
    camAnimating = true;
    scheduleDraw();
  };

  const getPinchDist = (): number => {
    const pts = Array.from(pointers.values());
    if (pts.length < 2) return 0;
    return Math.hypot(pts[1]!.x - pts[0]!.x, pts[1]!.y - pts[0]!.y);
  };

  const onPointerDown = (ev: PointerEvent): void => {
    if (ev.button === 1) ev.preventDefault();
    pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (ev.button === 0 && pointers.size === 1) {
      pointerDownPos = { x: ev.clientX, y: ev.clientY, pointerId: ev.pointerId };
      pointerMaxMove = 0;
    } else {
      pointerDownPos = null;
    }
    panning = ev.shiftKey || ev.button === 1 || ev.button === 2;
    camAnimating = false;
    targetYaw = yaw;
    targetPitch = pitch;
    targetDist = dist;
    targetPanX = panX;
    targetPanY = panY;
    targetPanZ = panZ;
    if (pointers.size === 2) {
      lastPinchDist = getPinchDist();
    }
    canvas.setPointerCapture(ev.pointerId);
  };

  const onPointerMove = (ev: PointerEvent): void => {
    const prev = pointers.get(ev.pointerId);
    if (!prev) {
      // Hover part-picking when no drag button is held
      if (pointers.size === 0 && ev.pointerType === "mouse") {
        const hitIdx = raycastItemAtClientPoint(ev.clientX, ev.clientY);
        if (hitIdx !== hoveredDrawIdx) {
          hoveredDrawIdx = hitIdx;
          canvas.style.cursor = hitIdx >= 0 ? "pointer" : "";
          scheduleDraw();
        }
      }
      return;
    }
    if (pointerDownPos && ev.pointerId === pointerDownPos.pointerId) {
      const moved = Math.hypot(ev.clientX - pointerDownPos.x, ev.clientY - pointerDownPos.y);
      if (moved > pointerMaxMove) pointerMaxMove = moved;
    }
    const dx = ev.clientX - prev.x;
    const dy = ev.clientY - prev.y;
    pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });

    if (pointers.size === 2) {
      const pDist = getPinchDist();
      if (lastPinchDist > 0 && pDist > 0) {
        dist = Math.max(0.8, Math.min(20.0, dist * (lastPinchDist / pDist)));
        targetDist = dist;
      }
      lastPinchDist = pDist;
      scheduleDraw();
      return;
    }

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

  const onPointerUp = (ev: PointerEvent): void => {
    const wasClick =
      ev.type === "pointerup" &&
      ev.button === 0 &&
      pointerDownPos !== null &&
      ev.pointerId === pointerDownPos.pointerId &&
      pointerMaxMove < 4;
    if (pointerDownPos && ev.pointerId === pointerDownPos.pointerId) {
      pointerDownPos = null;
      pointerMaxMove = 0;
    }
    pointers.delete(ev.pointerId);
    if (pointers.size < 2) lastPinchDist = 0;
    if (pointers.size === 0) panning = false;
    if (wasClick) {
      const hitIdx = raycastItemAtClientPoint(ev.clientX, ev.clientY);
      pickedDrawIdx = hitIdx;
      const info = hitIdx >= 0 ? makePickedPartInfo(hitIdx, ev.clientX, ev.clientY) : null;
      options?.onPartPick?.(info);
      scheduleDraw();
    }
  };

  const onWheel = (ev: WheelEvent): void => {
    ev.preventDefault();
    camAnimating = false;
    dist = Math.max(0.8, Math.min(20.0, dist * (1 + ev.deltaY * 0.001)));
    targetDist = dist;
    scheduleDraw();
  };

  const onContextMenu = (ev: MouseEvent): void => {
    ev.preventDefault();
  };

  const resetViewFn = (): void => {
    assemblyStep = totalSteps;
    running = true;
    reverse = false;
    cutaway = false;
    cutawayPosMm = spec.cutPlaneDefault ?? 0;
    flowVisible = getDefaultFlowVisible(spec.id);
    orthoMode = false;
    throttle.reset();
    throttle.setRunning(true);
    throttle.setTargetDirection(1);
    lastFrameMs = 0;
    emitStatus();
    applyCameraPreset("iso");
  };

  const onKeyDown = (ev: KeyboardEvent): void => {
    const tgt = ev.target as HTMLElement | null;
    if (tgt) {
      const tag = tgt.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || tgt.isContentEditable) {
        return;
      }
    }
    if (ev.metaKey || ev.ctrlKey || ev.altKey) return;

    const k = ev.key;
    if (k === " " || ev.code === "Space") {
      ev.preventDefault();
      running = !running;
      throttle.setRunning(running);
      lastFrameMs = 0;
      scheduleDraw();
      emitStatus();
    } else if (k === "r" || k === "R") {
      ev.preventDefault();
      resetViewFn();
    } else if (k === "1") {
      applyCameraPreset("iso");
    } else if (k === "2") {
      applyCameraPreset("front");
    } else if (k === "3") {
      applyCameraPreset("top");
    } else if (k === "4") {
      applyCameraPreset("side");
    } else if (k === "c" || k === "C") {
      cutaway = !cutaway;
      emitStatus();
      scheduleDraw();
    } else if (k === "o" || k === "O") {
      orthoMode = !orthoMode;
      scheduleDraw();
    }
  };

  canvas.style.touchAction = "none";
  if (canvas.tabIndex < 0) canvas.tabIndex = 0;
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerUp);
  canvas.addEventListener("wheel", onWheel, { passive: false });
  canvas.addEventListener("contextmenu", onContextMenu);
  canvas.addEventListener("keydown", onKeyDown);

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
      assemblyStep = Math.max(0, Math.min(totalSteps, step));
      emitStatus();
      scheduleDraw();
    },
    getAssemblyProgress: () => assemblyStep,
    setCameraPreset: applyCameraPreset,
    setOrtho: (on: boolean) => {
      orthoMode = on;
      scheduleDraw();
    },
    setRunning: (on: boolean) => {
      running = on;
      throttle.setRunning(on);
      lastFrameMs = 0;
      scheduleDraw();
      emitStatus();
    },
    setReverse: (rev: boolean) => {
      if (!spec.hasReverse) return;
      reverse = rev;
      throttle.setTargetDirection(rev ? -1 : 1);
      lastFrameMs = 0;
      scheduleDraw();
      emitStatus();
    },
    setCutaway: (on: boolean, posMm?: number) => {
      cutaway = on;
      if (posMm !== undefined) cutawayPosMm = posMm;
      emitStatus();
      scheduleDraw();
    },
    setCutawayPos: (posMm: number) => {
      cutawayPosMm = posMm;
      emitStatus();
      scheduleDraw();
    },
    setFlowVisible: (enabled: boolean) => {
      flowVisible = enabled;
      emitStatus();
      scheduleDraw();
    },
    getFlowVisible: () => flowVisible,
    setThrottle: (val: number | null) => {
      throttle.setManualThrottle(val);
      lastFrameMs = 0;
      scheduleDraw();
      emitStatus();
    },
    triggerRev: () => {
      throttle.blip();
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
    pickPartAtClientPoint,
    projectWorldToNormScreen,
    unprojectNormScreenToWorld,
    resetView: resetViewFn,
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
      canvas.removeEventListener("keydown", onKeyDown);
      for (const item of drawItems) {
        gl.deleteVertexArray(item.vao);
        gl.deleteBuffer(item.vbo);
        gl.deleteBuffer(item.ebo);
      }
      for (const fs of flowStreams) {
        if (fs.ribbon) {
          gl.deleteVertexArray(fs.ribbon.vao);
          gl.deleteBuffer(fs.ribbon.vbo);
          gl.deleteBuffer(fs.ribbon.ebo);
        }
      }
      if (packetGpu) {
        gl.deleteVertexArray(packetGpu.vao);
        gl.deleteBuffer(packetGpu.vbo);
        gl.deleteBuffer(packetGpu.ebo);
      }
      core9Env.dispose();
      gl.deleteFramebuffer(shadowFb);
      gl.deleteTexture(shadowTex);
      gl.deleteProgram(mainProg.p);
      gl.deleteProgram(depthProg.p);
      gl.deleteProgram(bgProg.p);
      gl.deleteProgram(flowProg.p);
    },
  };
}
