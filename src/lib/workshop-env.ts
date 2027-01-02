// Shared Core 9 Photorealistic 360° HDR Machine-Shop Environment +
// Authentic Cast-Iron T-Slot Surface Plate + Motorcycle-Style Throttle/Inertia Dynamics Engine.
// Used across all WebGL2 PBR viewers: webgl-steam.ts, webgl-stirling.ts, webgl-winch.ts, webgl-gearbox.ts.

export interface WorkshopMeshItem {
  kind: "box" | "cylX" | "cylY" | "cylZ";
  // box:  [x0, y0, z0, x1, y1, z1]
  // cylX: [x0, x1, rOut, rIn, cy, cz, segs]
  // cylY: [y0, y1, rOut, rIn, cx, cz, segs]
  // cylZ: [z0, z1, rOut, rIn, cx, cy, segs]
  p: number[];
  mat: {
    col: [number, number, number]; // sRGB 0..1
    metal: number;
    rough: number;
    pattern: number; // 0 smooth, 1 sand-cast/concrete, 2 lathe, 4 brushed/T-slot steel, 5 wood
  };
  emissive?: boolean;
}

export interface WorkshopLayoutOpts {
  benchTopY: number;
  benchWidthX: number;
  benchDepthZ: number;
  benchCenterX: number;
  benchFrontZ: number;
  floorY: number;
  includeVise?: boolean;
  includeTools?: boolean;
}

// ════════════════════════════════════════════════════════════════════════════
// 1. CORE 9 PHOTOREALISTIC 360° HDR WORKSHOP IBL & BOX-PROJECTED BACKGROUND
// ════════════════════════════════════════════════════════════════════════════
export interface Core9EnvHandle {
  texture: WebGLTexture;
  isReady: () => boolean;
  dispose: () => void;
}

import { resolveMediaUrl } from "./media-url";

/** Loads /media/workshop-env.jpg (Core 9 log-HDR 360° workshop panorama) into a mipmapped WebGL2 texture. */
export function loadCore9WorkshopEnv(
  gl: WebGL2RenderingContext,
  onReady?: () => void,
): Core9EnvHandle {
  const texture = gl.createTexture();
  if (!texture) {
    throw new Error("Failed to create WebGL2 texture for Core 9 workshop environment.");
  }

  let ready = false;
  let disposed = false;

  // Initialize immediately with a 2x2 neutral dark-shop fallback pixel so rendering
  // never blocks or produces incomplete-texture warnings before the panorama decodes.
  const fallback = new Uint8Array([
    46, 50, 54, 255,
    56, 60, 64, 255,
    38, 42, 46, 255,
    50, 54, 58, 255,
  ]);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    2,
    2,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    fallback,
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);

  let img: HTMLImageElement | null = null;
  const envUrl = resolveMediaUrl("/media/workshop-env.jpg");
  if (typeof Image !== "undefined" && envUrl) {
    img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (disposed || !img) return;
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        img,
      );
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.generateMipmap(gl.TEXTURE_2D);
      ready = true;
      onReady?.();
    };
    img.onerror = () => {
      // Keep fallback texture silently so rendering remains valid.
    };
    img.src = envUrl;
  }

  return {
    texture,
    isReady: () => ready,
    dispose: () => {
      if (disposed) return;
      disposed = true;
      if (img) {
        img.onload = null;
        img.onerror = null;
        img = null;
      }
      gl.deleteTexture(texture);
    },
  };
}

/** Exact Core 9 GLSL helper functions: decodeCore9Hdr, sampleCore9Env(uEnv, dir, rough, rot), sampleCore9Irr(uEnv, n, rot). */
export const CORE9_IBL_GLSL = /* glsl */ `
vec3 decodeCore9Hdr(vec3 c) {
  return (exp2(clamp(c, 0.0, 1.0) * 8.2) - 1.0) / 8.0;
}

vec2 core9EqUv(vec3 d, vec2 rot) {
  vec3 r = d;
  r.xz = mat2(rot.x, -rot.y, rot.y, rot.x) * r.xz;
  float len = max(length(r), 1e-5);
  r /= len;
  return vec2(
    atan(r.x, r.z) / 6.2831853 + 0.5,
    0.5 - asin(clamp(r.y, -1.0, 1.0)) / 3.14159265
  );
}

vec3 sampleCore9Env(sampler2D uEnv, vec3 d, float rough, vec2 rot) {
  vec3 nn = normalize(d);
  float r2 = rough * rough;
  float lod = clamp(rough * 7.8 + r2 * 1.4, 0.0, 8.0);
  float spread = r2 * 0.55;
  vec3 refUp = abs(nn.y) < 0.96 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t = normalize(cross(refUp, nn));
  vec3 b = cross(nn, t);
  vec3 s0 = decodeCore9Hdr(textureLod(uEnv, core9EqUv(nn, rot), lod).rgb);
  vec3 s1 = decodeCore9Hdr(textureLod(uEnv, core9EqUv(normalize(nn + t * spread), rot), lod).rgb);
  vec3 s2 = decodeCore9Hdr(textureLod(uEnv, core9EqUv(normalize(nn - t * spread), rot), lod).rgb);
  vec3 s3 = decodeCore9Hdr(textureLod(uEnv, core9EqUv(normalize(nn + b * spread), rot), lod).rgb);
  vec3 s4 = decodeCore9Hdr(textureLod(uEnv, core9EqUv(normalize(nn - b * spread), rot), lod).rgb);
  vec3 avg = s0 * 0.28 + (s1 + s2 + s3 + s4) * 0.18;
  float cap = mix(7.5, 2.0, clamp(rough * 1.2, 0.0, 1.0));
  return min(avg, vec3(cap)) * 0.82;
}

vec3 sampleCore9Irr(sampler2D uEnv, vec3 n, vec2 rot) {
  vec3 nn = normalize(n);
  vec3 refUp = abs(nn.y) < 0.96 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t = normalize(cross(refUp, nn));
  vec3 b = cross(nn, t);
  const float lod = 6.5;
  vec3 s0 = decodeCore9Hdr(textureLod(uEnv, core9EqUv(normalize(nn + t * 0.42), rot), lod).rgb);
  vec3 s1 = decodeCore9Hdr(textureLod(uEnv, core9EqUv(normalize(nn - t * 0.42), rot), lod).rgb);
  vec3 s2 = decodeCore9Hdr(textureLod(uEnv, core9EqUv(normalize(nn + b * 0.42), rot), lod).rgb);
  vec3 s3 = decodeCore9Hdr(textureLod(uEnv, core9EqUv(normalize(nn - b * 0.42 + vec3(0.0, 0.25, 0.0)), rot), lod).rgb);
  vec3 avg = (s0 + s1 + s2 + s3) * 0.25;
  vec3 skyBounce = decodeCore9Hdr(textureLod(uEnv, core9EqUv(vec3(0.0, 1.0, 0.0), rot), lod).rgb);
  return min(mix(avg, skyBounce, 0.12), vec3(4.5)) * 0.78;
}
`;

/** Full-screen box-projected 360° DSLR-bokeh workshop background shaders (VS & FS) matching Core 9 view2.js. */
export const CORE9_BG_VS = /* glsl */ `#version 300 es
out vec2 vClip;
void main() {
  vClip = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  gl_Position = vec4(vClip, 0.99999, 1.0);
}
`;

export const CORE9_BG_FS = /* glsl */ `#version 300 es
precision highp float;
in vec2 vClip;
uniform mat4 uInvVP;
uniform vec3 uEye;
uniform vec2 uEnvRot;
uniform float uBlur;
uniform sampler2D uEnv;
out vec4 fragColor;

${CORE9_IBL_GLSL}

vec3 core9Aces(vec3 x) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

void main() {
  vec4 farW = uInvVP * vec4(vClip, 1.0, 1.0);
  vec3 d = normalize(farW.xyz / max(abs(farW.w), 1e-6) * sign(farW.w >= 0.0 ? 1.0 : -1.0) - uEye);

  // Rotate camera eye & ray direction into the 30m x 18m x 7.6m Core 9 hall frame
  mat2 rotM = mat2(uEnvRot.x, -uEnvRot.y, uEnvRot.y, uEnvRot.x);
  vec3 D = d;
  D.xz = rotM * D.xz;
  vec3 e = uEye + vec3(0.0, 1.15, 0.0);
  e.xz = rotM * e.xz;

  // Keep ray origin cleanly inside the factory hall box to avoid inverted hits when zoomed far out
  vec3 lo = vec3(-15.0, 0.0, -9.0);
  vec3 hi = vec3(15.0, 7.6, 9.0);
  e = clamp(e, lo + vec3(0.15), hi - vec3(0.15));

  // Safe component-wise reciprocal for axis-aligned views
  vec3 sD = vec3(
    abs(D.x) < 1e-5 ? (D.x >= 0.0 ? 1e-5 : -1e-5) : D.x,
    abs(D.y) < 1e-5 ? (D.y >= 0.0 ? 1e-5 : -1e-5) : D.y,
    abs(D.z) < 1e-5 ? (D.z >= 0.0 ? 1e-5 : -1e-5) : D.z
  );
  vec3 tHit = max((lo - e) / sD, (hi - e) / sD);
  float tMin = min(tHit.x, min(tHit.y, tHit.z));
  vec3 p = normalize(e + sD * tMin - vec3(0.0, 1.25, 0.0));
  vec2 uv = vec2(
    atan(p.x, p.z) / 6.2831853 + 0.5,
    0.5 - asin(clamp(p.y, -1.0, 1.0)) / 3.14159265
  );

  // 8-tap golden-angle DSLR bokeh blur matching Core 9 view2.js
  float blur = uBlur > 0.0 ? uBlur : 0.0028;
  float lod = 2.4;
  vec3 accum = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    float g = float(i) * 2.3999632;
    float r = sqrt((float(i) + 0.5) / 8.0) * blur;
    vec2 tapUv = uv + vec2(cos(g) * 0.5, sin(g)) * r;
    accum += decodeCore9Hdr(textureLod(uEnv, tapUv, lod).rgb);
  }
  vec3 c = (accum / 8.0) * 1.12;

  // Subtle photographic vignette
  float dist = length(vClip);
  c *= 1.0 - 0.14 * smoothstep(0.68, 1.48, dist);

  // ACES filmic tone map + sRGB gamma 1/2.2
  c = core9Aces(c);
  c = pow(max(c, vec3(0.0)), vec3(1.0 / 2.2));
  fragColor = vec4(c, 1.0);
}
`;

/** Helper to invert a 4x4 column-major matrix (Float32Array) for uInvVP in CORE9_BG_FS. */
export function invertMat4(m: Float32Array): Float32Array {
  const a = Array.from(m);
  const inv = [
    1, 0, 0, 0,
    0, 1, 0, 0,
    0, 0, 1, 0,
    0, 0, 0, 1,
  ];
  const get = (mat: number[], r: number, c: number) => mat[c * 4 + r] ?? 0;
  const set = (mat: number[], r: number, c: number, v: number) => {
    mat[c * 4 + r] = v;
  };

  for (let i = 0; i < 4; i++) {
    let pivot = i;
    let maxAbs = Math.abs(get(a, i, i));
    for (let r = i + 1; r < 4; r++) {
      const val = Math.abs(get(a, r, i));
      if (val > maxAbs) {
        maxAbs = val;
        pivot = r;
      }
    }
    if (maxAbs < 1e-12) {
      return new Float32Array([
        1, 0, 0, 0,
        0, 1, 0, 0,
        0, 0, 1, 0,
        0, 0, 0, 1,
      ]);
    }
    if (pivot !== i) {
      for (let c = 0; c < 4; c++) {
        const ta = get(a, i, c);
        set(a, i, c, get(a, pivot, c));
        set(a, pivot, c, ta);
        const ti = get(inv, i, c);
        set(inv, i, c, get(inv, pivot, c));
        set(inv, pivot, c, ti);
      }
    }
    const diag = get(a, i, i);
    for (let c = 0; c < 4; c++) {
      set(a, i, c, get(a, i, c) / diag);
      set(inv, i, c, get(inv, i, c) / diag);
    }
    for (let r = 0; r < 4; r++) {
      if (r === i) continue;
      const factor = get(a, r, i);
      for (let c = 0; c < 4; c++) {
        set(a, r, c, get(a, r, c) - factor * get(a, i, c));
        set(inv, r, c, get(inv, r, c) - factor * get(inv, i, c));
      }
    }
  }
  return new Float32Array(inv);
}

// ════════════════════════════════════════════════════════════════════════════
// 2. AUTHENTIC CORE 9 CAST-IRON T-SLOT SURFACE TABLE
// ════════════════════════════════════════════════════════════════════════════
type WorkshopMat = WorkshopMeshItem["mat"];

// Ground cast-iron surface plate lands (matching Core 9 sau.jpg & xuong/s6.png)
const MAT_GROUND_IRON_TOP: WorkshopMat = {
  col: [148 / 255, 146 / 255, 142 / 255],
  metal: 0.88,
  rough: 0.44,
  pattern: 4,
};
// Deep dark-iron recessed T-slot pockets & undercut walls
const MAT_TSLOT_POCKET: WorkshopMat = {
  col: [28 / 255, 31 / 255, 35 / 255],
  metal: 0.80,
  rough: 0.58,
  pattern: 4,
};
// Machined chamfered dark cast-iron table skirt / apron
const MAT_CAST_SKIRT: WorkshopMat = {
  col: [54 / 255, 62 / 255, 70 / 255],
  metal: 0.72,
  rough: 0.56,
  pattern: 1,
};
// Heavy steel box-section table legs & cross-braces
const MAT_TABLE_LEG: WorkshopMat = {
  col: [44 / 255, 50 / 255, 58 / 255],
  metal: 0.68,
  rough: 0.58,
  pattern: 1,
};
const MAT_CHROME: WorkshopMat = {
  col: [212 / 255, 218 / 255, 224 / 255],
  metal: 0.96,
  rough: 0.14,
  pattern: 2,
};
const MAT_BRASS: WorkshopMat = {
  col: [198 / 255, 158 / 255, 68 / 255],
  metal: 0.92,
  rough: 0.24,
  pattern: 2,
};
const MAT_ALUMINUM: WorkshopMat = {
  col: [188 / 255, 194 / 255, 200 / 255],
  metal: 0.88,
  rough: 0.28,
  pattern: 4,
};
const MAT_DARK_STEEL: WorkshopMat = {
  col: [46 / 255, 52 / 255, 60 / 255],
  metal: 0.76,
  rough: 0.46,
  pattern: 4,
};
const MAT_VISE_BLUE: WorkshopMat = {
  col: [36 / 255, 84 / 255, 132 / 255],
  metal: 0.42,
  rough: 0.48,
  pattern: 1,
};
const MAT_VISE_JAW: WorkshopMat = {
  col: [86 / 255, 92 / 255, 100 / 255],
  metal: 0.84,
  rough: 0.36,
  pattern: 4,
};
const MAT_OIL_RED: WorkshopMat = {
  col: [178 / 255, 38 / 255, 32 / 255],
  metal: 0.42,
  rough: 0.30,
  pattern: 0,
};
const MAT_RUBBER: WorkshopMat = {
  col: [28 / 255, 30 / 255, 34 / 255],
  metal: 0.05,
  rough: 0.88,
  pattern: 0,
};

function pushBox(
  out: WorkshopMeshItem[],
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  mat: WorkshopMat,
  emissive = false,
): void {
  const item: WorkshopMeshItem = {
    kind: "box",
    p: [
      Math.min(x0, x1),
      Math.min(y0, y1),
      Math.min(z0, z1),
      Math.max(x0, x1),
      Math.max(y0, y1),
      Math.max(z0, z1),
    ],
    mat,
  };
  if (emissive) item.emissive = true;
  out.push(item);
}

function pushCylX(
  out: WorkshopMeshItem[],
  x0: number,
  x1: number,
  rOut: number,
  rIn: number,
  cy: number,
  cz: number,
  segs: number,
  mat: WorkshopMat,
  emissive = false,
): void {
  const item: WorkshopMeshItem = {
    kind: "cylX",
    p: [Math.min(x0, x1), Math.max(x0, x1), rOut, rIn, cy, cz, segs],
    mat,
  };
  if (emissive) item.emissive = true;
  out.push(item);
}

function pushCylY(
  out: WorkshopMeshItem[],
  y0: number,
  y1: number,
  rOut: number,
  rIn: number,
  cx: number,
  cz: number,
  segs: number,
  mat: WorkshopMat,
  emissive = false,
): void {
  const item: WorkshopMeshItem = {
    kind: "cylY",
    p: [Math.min(y0, y1), Math.max(y0, y1), rOut, rIn, cx, cz, segs],
    mat,
  };
  if (emissive) item.emissive = true;
  out.push(item);
}

function pushCylZ(
  out: WorkshopMeshItem[],
  z0: number,
  z1: number,
  rOut: number,
  rIn: number,
  cx: number,
  cy: number,
  segs: number,
  mat: WorkshopMat,
  emissive = false,
): void {
  const item: WorkshopMeshItem = {
    kind: "cylZ",
    p: [Math.min(z0, z1), Math.max(z0, z1), rOut, rIn, cx, cy, segs],
    mat,
  };
  if (emissive) item.emissive = true;
  out.push(item);
}

/**
 * Builds the authentic Core 9 Cast-Iron T-Slot Machinist Surface Table (matching sau.jpg & xuong/s6.png).
 * Crude boxy room walls/floor/beams are intentionally omitted because CORE9_BG_FS renders
 * the real raytraced 360° HDR workshop panorama around the bench.
 * `benchFrontZ` is kept exact so hanging winch pulleys & loads clear the front edge cleanly.
 */
export function buildWorkshopParts(opts: WorkshopLayoutOpts): WorkshopMeshItem[] {
  const out: WorkshopMeshItem[] = [];

  const W = Math.max(opts.benchWidthX, 120);
  const D = Math.max(opts.benchDepthZ, 80);
  const cx = opts.benchCenterX;
  const fz = opts.benchFrontZ;
  const bz = fz - D;
  const xL = cx - W * 0.5;
  const xR = cx + W * 0.5;
  const topY = opts.benchTopY;
  const floorY = opts.floorY;
  const H = Math.max(topY - floorY, W * 0.42);
  const includeVise = opts.includeVise === true;
  const includeTools = opts.includeTools === true;

  // ── 1. Thick Ground Cast-Iron Surface Plate with 5 True Stepped T-Slots ───
  const plateT = Math.max(W * 0.052, 18);
  const neckDepth = plateT * 0.24;     // narrow upper neck opening
  const pocketDepth = plateT * 0.30;   // wider recessed T-pocket below neck
  const plateBotY = topY - plateT;
  const pocketBotY = topY - neckDepth - pocketDepth;
  const neckBotY = topY - neckDepth;
  const pocketFloorPad = Math.max(pocketDepth * 0.08, 0.35);

  // Layer 1: solid lower cast-iron base plate beneath all T-pockets
  pushBox(out, xL, plateBotY, bz, xR, pocketBotY, fz, MAT_CAST_SKIRT);

  // 5 longitudinal stepped T-slots running along X (6 ground cast-iron top lands)
  const slotCount = 5;
  const slotMarginZ = D * 0.115;
  const slotSpanZ = D - slotMarginZ * 2;
  const slotStepZ = slotSpanZ / (slotCount - 1);
  const neckW = Math.min(Math.max(D * 0.026, W * 0.011), slotStepZ * 0.24);
  const pocketW = Math.min(neckW * 1.95, slotStepZ * 0.46);

  const slotCentersZ: number[] = [];
  for (let i = 0; i < slotCount; i++) {
    slotCentersZ.push(bz + slotMarginZ + i * slotStepZ);
  }

  // Layer 2 (pocketBotY .. neckBotY): dark cast-iron ribs between wider pockets
  // + thin recessed dark-iron pocket floor strips (zero Z-fighting with Layer 1).
  let curPZ = bz;
  for (let i = 0; i < slotCount; i++) {
    const scz = slotCentersZ[i] ?? bz;
    const pZ0 = scz - pocketW * 0.5;
    const pZ1 = scz + pocketW * 0.5;
    // Solid rib before this pocket
    if (pZ0 > curPZ) {
      pushBox(out, xL, pocketBotY, curPZ, xR, neckBotY, pZ0, MAT_CAST_SKIRT);
    }
    // Dark recessed T-pocket floor strip
    pushBox(out, xL, pocketBotY, pZ0, xR, pocketBotY + pocketFloorPad, pZ1, MAT_TSLOT_POCKET);
    curPZ = pZ1;
  }
  // Final solid front rib of Layer 2
  if (fz > curPZ) {
    pushBox(out, xL, pocketBotY, curPZ, xR, neckBotY, fz, MAT_CAST_SKIRT);
  }

  // Layer 3 (neckBotY .. topY): 6 ground cast-iron top lands split by the 5 narrow necks
  let curNZ = bz;
  for (let i = 0; i < slotCount; i++) {
    const scz = slotCentersZ[i] ?? bz;
    const nZ0 = scz - neckW * 0.5;
    const nZ1 = scz + neckW * 0.5;
    // Ground top land before this T-slot neck
    if (nZ0 > curNZ) {
      pushBox(out, xL, neckBotY, curNZ, xR, topY, nZ0, MAT_GROUND_IRON_TOP);
    }
    // Dark inner shadow wall lines just below the neck lip for razor-sharp depth separation
    const lipLineT = Math.max(neckW * 0.14, 0.5);
    pushBox(out, xL, neckBotY, nZ0, xR, neckBotY + neckDepth * 0.30, nZ0 + lipLineT, MAT_TSLOT_POCKET);
    pushBox(out, xL, neckBotY, nZ1 - lipLineT, xR, neckBotY + neckDepth * 0.30, nZ1, MAT_TSLOT_POCKET);
    curNZ = nZ1;
  }
  // Final front ground cast-iron top land (flush with exact benchFrontZ)
  if (fz > curNZ) {
    pushBox(out, xL, neckBotY, curNZ, xR, topY, fz, MAT_GROUND_IRON_TOP);
  }

  // Machined chamfered lower bevel strip around bottom edge of surface plate (flush inside [xL..xR, bz..fz])
  const bevelH = Math.max(plateT * 0.16, 2.5);
  const bevelInset = Math.max(W * 0.008, 2);
  pushBox(
    out,
    xL + bevelInset,
    plateBotY - bevelH,
    bz + bevelInset,
    xR - bevelInset,
    plateBotY,
    fz - bevelInset,
    MAT_TSLOT_POCKET,
  );

  // ── 2. Heavy Machined Cast-Iron Table Skirt / Apron ───────────────────────
  const apronInset = Math.max(W * 0.032, 10);
  const apronThick = Math.max(W * 0.030, 9);
  const apronH = plateT * 1.45;
  const apronTopY = plateBotY - bevelH;
  const apronBotY = apronTopY - apronH;
  const axL = xL + apronInset;
  const axR = xR - apronInset;
  const azB = bz + apronInset;
  const azF = fz - apronInset;

  // Perimeter box-girder skirt
  pushBox(out, axL, apronBotY, azF - apronThick, axR, apronTopY, azF, MAT_CAST_SKIRT); // front
  pushBox(out, axL, apronBotY, azB, axR, apronTopY, azB + apronThick, MAT_CAST_SKIRT); // back
  pushBox(out, axL, apronBotY, azB + apronThick, axL + apronThick, apronTopY, azF - apronThick, MAT_CAST_SKIRT); // left
  pushBox(out, axR - apronThick, apronBotY, azB + apronThick, axR, apronTopY, azF - apronThick, MAT_CAST_SKIRT); // right

  // Stepped lower cast-iron apron flange lip
  const lipH = apronH * 0.18;
  const lipOut = Math.max(apronThick * 0.22, 2);
  pushBox(out, axL - lipOut, apronBotY, azF - apronThick, axR + lipOut, apronBotY + lipH, azF + lipOut, MAT_TABLE_LEG);
  pushBox(out, axL - lipOut, apronBotY, azB - lipOut, axR + lipOut, apronBotY + lipH, azB + apronThick, MAT_TABLE_LEG);
  pushBox(out, axL - lipOut, apronBotY, azB + apronThick, axL + apronThick, apronBotY + lipH, azF - apronThick, MAT_TABLE_LEG);
  pushBox(out, axR - apronThick, apronBotY, azB + apronThick, axR + lipOut, apronBotY + lipH, azF - apronThick, MAT_TABLE_LEG);

  // ── 3. Heavy Steel Box-Section Legs, Cross-Braces & Leveling Feet ─────────
  const legW = Math.max(W * 0.056, 16);
  const footH = Math.max(H * 0.032, 5);
  const footR = legW * 0.72;
  const legTopY = apronBotY;
  const legBotY = floorY + footH;
  const legInsetX = apronInset + W * 0.014;
  const legInsetZ = apronInset + D * 0.025;

  const legXs: [number, number] = [xL + legInsetX, xR - legInsetX - legW];
  const legZs: [number, number] = [bz + legInsetZ, fz - legInsetZ - legW];

  for (const lx of legXs) {
    for (const lz of legZs) {
      const lcx = lx + legW * 0.5;
      const lcz = lz + legW * 0.5;
      // Rubber isolation pad resting flush on floorY
      pushCylY(out, floorY, floorY + footH * 0.52, footR, 0, lcx, lcz, 12, MAT_RUBBER);
      // Machined steel leveling collar
      pushCylY(out, floorY + footH * 0.52, legBotY, footR * 0.78, 0, lcx, lcz, 12, MAT_DARK_STEEL);
      // Heavy box-section leg column
      pushBox(out, lx, legBotY, lz, lx + legW, legTopY, lz + legW, MAT_TABLE_LEG);
      // Top mounting gusset collar
      const gPad = legW * 0.14;
      pushBox(
        out,
        lx - gPad,
        legTopY - legW * 0.45,
        lz - gPad,
        lx + legW + gPad,
        legTopY,
        lz + legW + gPad,
        MAT_CAST_SKIRT,
      );
    }
  }

  // Structural lower cross-braces tying all 4 legs together
  const braceY0 = floorY + H * 0.22;
  const braceH = Math.max(legW * 0.62, 10);
  const braceT = Math.max(legW * 0.42, 7);
  const braceY1 = braceY0 + braceH;
  const bXInnerL = legXs[0] + legW;
  const bXInnerR = legXs[1];
  const bZInnerB = legZs[0] + legW;
  const bZInnerF = legZs[1];
  const legMidZ0 = legZs[0] + (legW - braceT) * 0.5;
  const legMidZ1 = legZs[1] + (legW - braceT) * 0.5;
  const legMidX0 = legXs[0] + (legW - braceT) * 0.5;
  const legMidX1 = legXs[1] + (legW - braceT) * 0.5;

  // Rear & side horizontal stretchers
  pushBox(out, bXInnerL, braceY0, legMidZ0, bXInnerR, braceY1, legMidZ0 + braceT, MAT_CAST_SKIRT);
  pushBox(out, legMidX0, braceY0, bZInnerB, legMidX0 + braceT, braceY1, bZInnerF, MAT_CAST_SKIRT);
  pushBox(out, legMidX1, braceY0, bZInnerB, legMidX1 + braceT, braceY1, bZInnerF, MAT_CAST_SKIRT);
  // Center recessed front stretcher (set back safely behind benchFrontZ)
  pushBox(out, bXInnerL, braceY0, legMidZ1, bXInnerR, braceY1, legMidZ1 + braceT, MAT_CAST_SKIRT);

  // ── 4. Optional Bench Vise (only when explicitly requested) ───────────────
  if (includeVise) {
    const s = W * 0.001;
    const vx = xL + W * 0.095;
    const vz = bz + D * 0.175;
    const baseR = 46 * s;
    const baseH = 12 * s;
    pushCylY(out, topY, topY + baseH, baseR, 0, vx, vz, 16, MAT_VISE_BLUE);
    pushCylY(out, topY + baseH, topY + baseH + 8 * s, 5.5 * s, 0, vx - baseR * 0.72, vz, 8, MAT_CHROME);
    pushCylY(out, topY + baseH, topY + baseH + 8 * s, 5.5 * s, 0, vx + baseR * 0.72, vz, 8, MAT_CHROME);
    const bodyY0 = topY + baseH;
    const bodyH = 44 * s;
    pushBox(out, vx - 28 * s, bodyY0, vz - 36 * s, vx + 28 * s, bodyY0 + bodyH, vz + 8 * s, MAT_VISE_BLUE);
    pushBox(out, vx - 22 * s, bodyY0 + bodyH, vz - 34 * s, vx + 22 * s, bodyY0 + bodyH + 5 * s, vz - 12 * s, MAT_VISE_JAW);
    const jawTopY = bodyY0 + bodyH + 34 * s;
    pushBox(out, vx - 34 * s, bodyY0 + bodyH * 0.65, vz - 8 * s, vx + 34 * s, jawTopY, vz + 12 * s, MAT_VISE_BLUE);
    pushBox(out, vx - 33 * s, jawTopY - 22 * s, vz + 12 * s, vx + 33 * s, jawTopY - 2 * s, vz + 17 * s, MAT_VISE_JAW);
    const movZ = vz + 38 * s;
    pushBox(out, vx - 14 * s, bodyY0 + 8 * s, vz + 8 * s, vx + 14 * s, bodyY0 + 30 * s, movZ + 22 * s, MAT_VISE_JAW);
    pushBox(out, vx - 34 * s, bodyY0 + 22 * s, movZ, vx + 34 * s, jawTopY, movZ + 20 * s, MAT_VISE_BLUE);
    pushBox(out, vx - 33 * s, jawTopY - 22 * s, movZ - 5 * s, vx + 33 * s, jawTopY - 2 * s, movZ, MAT_VISE_JAW);
    const screwY = bodyY0 + 34 * s;
    pushCylZ(out, movZ + 20 * s, movZ + 38 * s, 11 * s, 0, vx, screwY, 12, MAT_CHROME);
    pushCylX(out, vx - 56 * s, vx + 56 * s, 4.2 * s, 0, screwY, movZ + 31 * s, 10, MAT_CHROME);
    pushCylX(out, vx - 60 * s, vx - 54 * s, 7.2 * s, 0, screwY, movZ + 31 * s, 10, MAT_CHROME);
    pushCylX(out, vx + 54 * s, vx + 60 * s, 7.2 * s, 0, screwY, movZ + 31 * s, 10, MAT_CHROME);
  }

  // ── 5. Optional Small Workshop Props (only when explicitly requested) ─────
  if (includeTools) {
    const s = W * 0.001;
    const ox = xR - W * 0.085;
    const oz = bz + D * 0.165;
    pushCylY(out, topY, topY + 4 * s, 26 * s, 0, ox, oz, 16, MAT_DARK_STEEL);
    pushCylY(out, topY + 4 * s, topY + 44 * s, 24 * s, 0, ox, oz, 16, MAT_OIL_RED);
    pushCylY(out, topY + 44 * s, topY + 54 * s, 18 * s, 0, ox, oz, 14, MAT_OIL_RED);
    pushCylY(out, topY + 54 * s, topY + 62 * s, 9.5 * s, 0, ox, oz, 12, MAT_BRASS);
    pushCylY(out, topY + 62 * s, topY + 96 * s, 3.6 * s, 0, ox, oz, 10, MAT_BRASS);
    pushCylY(out, topY + 96 * s, topY + 114 * s, 2.2 * s, 0, ox, oz, 8, MAT_BRASS);
    pushBox(out, ox + 20 * s, topY + 18 * s, oz - 3 * s, ox + 34 * s, topY + 42 * s, oz + 3 * s, MAT_BRASS);
    pushBox(out, ox + 8 * s, topY + 42 * s, oz - 2.5 * s, ox + 34 * s, topY + 47 * s, oz + 2.5 * s, MAT_BRASS);

    const trX0 = xR - W * 0.255;
    const trX1 = xR - W * 0.135;
    const trZ0 = bz + D * 0.095;
    const trZ1 = bz + D * 0.235;
    const trFloorT = 3.5 * s;
    const trWallH = 12 * s;
    const trWallT = 3.2 * s;
    pushBox(out, trX0, topY, trZ0, trX1, topY + trFloorT, trZ1, MAT_ALUMINUM);
    pushBox(out, trX0, topY + trFloorT, trZ0, trX1, topY + trWallH, trZ0 + trWallT, MAT_ALUMINUM);
    pushBox(out, trX0, topY + trFloorT, trZ1 - trWallT, trX1, topY + trWallH, trZ1, MAT_ALUMINUM);
    pushBox(out, trX0, topY + trFloorT, trZ0 + trWallT, trX0 + trWallT, topY + trWallH, trZ1 - trWallT, MAT_ALUMINUM);
    pushBox(out, trX1 - trWallT, topY + trFloorT, trZ0 + trWallT, trX1, topY + trWallH, trZ1 - trWallT, MAT_ALUMINUM);
    const calZ = (trZ0 + trZ1) * 0.5;
    pushBox(out, trX0 + 10 * s, topY + trFloorT, calZ - 4.5 * s, trX1 - 12 * s, topY + trFloorT + 3.2 * s, calZ + 4.5 * s, MAT_CHROME);
    pushBox(out, trX0 + 16 * s, topY + trFloorT, calZ - 16 * s, trX0 + 24 * s, topY + trFloorT + 4.2 * s, calZ + 14 * s, MAT_CHROME);
    pushBox(out, trX0 + 36 * s, topY + trFloorT, calZ - 16 * s, trX0 + 46 * s, topY + trFloorT + 4.5 * s, calZ + 14 * s, MAT_DARK_STEEL);
  }

  return out;
}

// ════════════════════════════════════════════════════════════════════════════
// 3. MOTORCYCLE-STYLE THROTTLE / FLYWHEEL INERTIA DYNAMICS ENGINE
// ════════════════════════════════════════════════════════════════════════════
export interface ThrottleState {
  rpm: number;
  omegaRadS: number;
  throttle: number;
  autoCycle: boolean;
}

export interface ThrottleController {
  setRunning: (on: boolean) => void;
  setTargetDirection: (dir: 1 | -1) => void;
  setManualThrottle: (val: number | null) => void;
  blip: () => void;
  step: (dt: number, crankAngleRad: number) => ThrottleState;
  reset: () => void;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Evaluates the organic motorcycle-style revving throttle profile over u in [0, 1).
 * - 0.00–0.18: smooth warm-up rev (0.22 -> 0.58)
 * - 0.18–0.34: hard motorcycle throttle blip (0.58 -> 0.96)
 * - 0.34–0.52: throttle roll-off (0.96 -> 0.16)
 * - 0.52–0.66: low idle chug (0.16)
 * - 0.66–0.86: double-blip rev (0.16 -> 0.88 -> 0.35 -> 1.00)
 * - 0.86–1.00: smooth roll-off back toward idle (1.00 -> 0.22)
 */
function sampleAutoThrottle(u: number): number {
  const p = ((u % 1) + 1) % 1;
  if (p < 0.18) {
    return 0.22 + (0.58 - 0.22) * smoothstep(0.0, 0.18, p);
  }
  if (p < 0.34) {
    const t = clamp01((p - 0.18) / (0.34 - 0.18));
    // Fast snappy ease-out twist
    const eased = 1 - Math.pow(1 - t, 2.4);
    return 0.58 + (0.96 - 0.58) * eased;
  }
  if (p < 0.52) {
    return 0.96 + (0.16 - 0.96) * smoothstep(0.34, 0.52, p);
  }
  if (p < 0.66) {
    return 0.16;
  }
  if (p < 0.73) {
    const t = clamp01((p - 0.66) / (0.73 - 0.66));
    const eased = 1 - Math.pow(1 - t, 2.5);
    return 0.16 + (0.88 - 0.16) * eased;
  }
  if (p < 0.79) {
    return 0.88 + (0.35 - 0.88) * smoothstep(0.73, 0.79, p);
  }
  if (p < 0.86) {
    const t = clamp01((p - 0.79) / (0.86 - 0.79));
    const eased = 1 - Math.pow(1 - t, 2.6);
    return 0.35 + (1.00 - 0.35) * eased;
  }
  return 1.00 + (0.22 - 1.00) * smoothstep(0.86, 1.0, p);
}

export function createThrottleController(opts: {
  idleRpm: number;
  maxRpm: number;
  inertiaSec?: number;
  pulseAmp?: number;
  pulseHarmonic?: number;
  autoCycleSec?: number;
}): ThrottleController {
  const idleRpm = Math.max(0, opts.idleRpm);
  const maxRpm = Math.max(idleRpm + 1, opts.maxRpm);
  const inertiaSec = Math.max(0.12, opts.inertiaSec ?? 1.15);
  const pulseAmp = Math.max(0, Math.min(0.45, opts.pulseAmp ?? 0.08));
  const pulseHarmonic = opts.pulseHarmonic ?? 1;
  const autoCycleSec = Math.max(1.5, opts.autoCycleSec ?? 7.5);

  const rpmToOmega = (rpm: number): number => (rpm * Math.PI) / 30;
  const omegaToRpm = (w: number): number => (Math.abs(w) * 30) / Math.PI;

  let running = true;
  let targetDir: 1 | -1 = 1;
  let manualThrottle: number | null = null;
  let cycleTime = 0;
  let blipRemaining = 0;
  let currentThrottle = 0.22;
  let baseOmega = rpmToOmega(idleRpm + (maxRpm - idleRpm) * 0.22);

  return {
    setRunning(on: boolean): void {
      running = on;
    },

    setTargetDirection(dir: 1 | -1): void {
      targetDir = dir;
    },

    setManualThrottle(val: number | null): void {
      manualThrottle = val === null ? null : clamp01(val);
    },

    blip(): void {
      blipRemaining = 1.1;
    },

    step(dt: number, crankAngleRad: number): ThrottleState {
      const clampedDt = Math.max(0, Math.min(dt, 0.1));
      const autoCycle = manualThrottle === null;

      if (running && autoCycle && blipRemaining <= 0) {
        cycleTime = (cycleTime + clampedDt) % autoCycleSec;
      }

      if (blipRemaining > 0) {
        blipRemaining = Math.max(0, blipRemaining - clampedDt);
      }

      const isBlipping = blipRemaining > 0;
      let effThrottle: number;
      if (isBlipping) {
        effThrottle = 1.0;
      } else if (!running) {
        effThrottle = 0.0;
      } else if (manualThrottle !== null) {
        effThrottle = manualThrottle;
      } else {
        effThrottle = sampleAutoThrottle(cycleTime / autoCycleSec);
      }
      currentThrottle = effThrottle;

      const targetRpm =
        running || isBlipping
          ? idleRpm + (maxRpm - idleRpm) * effThrottle
          : 0;
      const targetOmega = targetDir * rpmToOmega(targetRpm);

      // Spool-up is snappy; coast-down & direction braking carry heavy flywheel momentum.
      const acceleratingSameDir =
        targetOmega * baseOmega >= 0 && Math.abs(targetOmega) > Math.abs(baseOmega);
      const tau = acceleratingSameDir
        ? Math.max(0.05, inertiaSec * 0.55)
        : Math.max(0.08, inertiaSec * 1.35);

      if (clampedDt > 0) {
        const alpha = 1 - Math.exp(-clampedDt / tau);
        baseOmega += (targetOmega - baseOmega) * alpha;
      }

      // Snap tiny residual creep to zero when paused & no blip active
      if (!running && !isBlipping && Math.abs(baseOmega) < 0.005) {
        baseOmega = 0;
      }

      // Cyclic piston torque pulses — strongest at low RPM/throttle so the idle chug feels alive.
      const pulseWeight = Math.max(0.2, 1.0 - 0.65 * effThrottle);
      const pulse = Math.sin(crankAngleRad * pulseHarmonic) * pulseAmp * pulseWeight;
      const instantOmega = Math.abs(baseOmega) > 0.01
        ? baseOmega * Math.max(0.35, 1 + pulse)
        : baseOmega;

      return {
        rpm: omegaToRpm(instantOmega),
        omegaRadS: instantOmega,
        throttle: currentThrottle,
        autoCycle,
      };
    },

    reset(): void {
      cycleTime = 0;
      blipRemaining = 0;
      manualThrottle = null;
      currentThrottle = running ? 0.22 : 0;
      baseOmega = running ? targetDir * rpmToOmega(idleRpm + (maxRpm - idleRpm) * 0.22) : 0;
    },
  };
}
