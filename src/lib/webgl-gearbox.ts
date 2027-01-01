import { readUiLang } from "./real-media";
import {
  buildWorkshopParts,
  CORE9_BG_FS,
  CORE9_BG_VS,
  CORE9_IBL_GLSL,
  invertMat4,
  loadCore9WorkshopEnv,
} from "./workshop-env";

const CORE9_ENV_ROT: [number, number] = [Math.cos(3.2), Math.sin(3.2)];

// Interactive PBR WebGL2 viewer for real Arc binary 3D assemblies (173-part gearbox)

interface MeshPart {
  o: number;
  n: number;
  i: number;
  t: number;
  w: number;
  m: number;
  mn: [number, number, number];
  s: number;
  v?: WebGLVertexArrayObject | null;
}

interface RawAssemblyJson {
  lo: [number, number, number];
  hi: [number, number, number];
  mt: [number, number, number, number, number, number, string?][];
  ms: MeshPart[][];
  nd: [string, number, number[]][];
}

interface PreparedNode {
  ten: string;
  m: number;
  M: Float32Array;
  tam: [number, number, number];
  no: [number, number, number];
  g: number;
  screwAxis: [number, number, number] | null;
  localAxis: [number, number, number];
  approachDist: number;
  threadDist: number;
}

interface PreparedAssembly {
  lo: [number, number, number];
  hi: [number, number, number];
  c: [number, number, number];
  mt: [number, number, number, number, number, number, string?][];
  mtPat: number[];
  ms: MeshPart[][];
  nd: PreparedNode[];
}

export interface AssemblyStepInfo {
  step: number;
  total: number;
  title: string;
  detail: string;
  titleEn: string;
  detailEn: string;
}

export const ASSEMBLY_STEPS: readonly AssemblyStepInfo[] = [
  {
    step: 1,
    total: 8,
    title: "Đặt thân dưới vỏ hộp",
    detail: "Cố định thân hộp dưới làm chuẩn lắp lên bàn gá T-slot",
    titleEn: "Mount lower housing base",
    detailEn: "Secure the cast lower housing onto the T-slot assembly table as the primary datum",
  },
  {
    step: 2,
    total: 8,
    title: "Cẩu hạ cụm Trục vào I (đã ráp sẵn)",
    detail: "Trục I + then + bánh răng z₁ + vòng chắn + 2 ổ bi ráp sẵn ngoài bàn nguội, cẩu hạ cả cụm từ trên xuống (+Y)",
    titleEn: "Bench-assemble & crane-lower Input Shaft I",
    detailEn: "Press key, pinion z₁, oil rings & 2 bearings onto Shaft I at bench height, then crane-lower as one unit (+Y)",
  },
  {
    step: 3,
    total: 8,
    title: "Cẩu hạ cụm Trục trung gian II (đã ráp sẵn)",
    detail: "Trục II + then + bánh răng z₂ + vòng chắn + 2 ổ bi ráp sẵn thành 1 khối, cẩu hạ từ trên xuống (+Y) ăn khớp z₁",
    titleEn: "Bench-assemble & crane-lower Intermediate Shaft II",
    detailEn: "Press key, gear z₂, oil rings & 2 bearings onto Shaft II at bench height, then crane-lower (+Y) to mesh with z₁",
  },
  {
    step: 4,
    total: 8,
    title: "Cẩu hạ cụm Trục ra III (đã ráp sẵn)",
    detail: "Trục III + then + bánh răng z₄ + vòng chắn + 2 ổ bi ráp sẵn thành 1 khối, cẩu hạ từ trên xuống (+Y) đồng trục với trục I",
    titleEn: "Bench-assemble & crane-lower Output Shaft III",
    detailEn: "Press key, bull gear z₄, oil rings & 2 bearings onto Shaft III at bench height, then crane-lower (+Y) coaxial with Shaft I",
  },
  {
    step: 5,
    total: 8,
    title: "Lắp gối đỡ trung gian & gu-rông giữ ổ",
    detail: "Đặt ống lót, vành chặn, úp nắp gối đỡ giữa lên 2 ổ trong (+Y) và siết chặt gu-rông, đai ốc định vị",
    titleEn: "Install intermediate bearing cap & studs",
    detailEn: "Seat spacer sleeve, axial stop & upper centre bearing cap (+Y) over inner bearings and secure with studs, washers & nuts",
  },
  {
    step: 6,
    total: 8,
    title: "Úp nắp trên vỏ hộp",
    detail: "Bôi keo mặt phân đôi, hạ thẳng đứng nắp hộp trên (+Y) khớp chốt định vị",
    titleEn: "Lower upper housing cover",
    detailEn: "Apply split-plane sealant and lower the upper housing vertically (+Y) onto the locating dowel pins",
  },
  {
    step: 7,
    total: 8,
    title: "Lắp 4 nắp ổ (2 thủng + 2 kín) & phớt",
    detail: "Ép 2 nắp ổ thủng, 2 nắp ổ kín, 4 gioăng & 2 phớt chắn dầu từ hai bên dọc phương trục (±Z)",
    titleEn: "Install 4 bearing caps (2 open + 2 closed) & seals",
    detailEn: "Slide 2 open bearing caps, 2 closed caps, 4 gaskets & 2 lip seals axially from outside along both ends (±Z)",
  },
  {
    step: 8,
    total: 8,
    title: "Siết bu lông bích, vít nắp ổ & phụ kiện",
    detail: "Siết đối xứng bu lông bích, vít nắp ổ (±Z), cửa thăm, nút thông hơi (+Y), nút tháo dầu & que thăm (-X)",
    titleEn: "Torque flange bolts, cap screws & accessories",
    detailEn: "Cross-torque flange bolts, cap screws (±Z), inspection cover, breather (+Y), drain plug & dipstick (-X)",
  },
];

export type CameraPreset = "iso" | "front" | "top" | "side";

export interface WebGLAssemblyStatus {
  visibleParts: number;
  totalParts: number;
  step: number;
  totalSteps: number;
  stepTitle: string;
  axisLegend: string;
}

export const CAMERA_PRESETS: Record<CameraPreset, { yaw: number; pitch: number; dist: number; label: string; labelEn: string }> = {
  iso: { yaw: 0.68, pitch: 0.30, dist: 2.04, label: "ISO", labelEn: "ISO" },
  front: { yaw: 0, pitch: 0.03, dist: 1.85, label: "Trước", labelEn: "Front" },
  top: { yaw: 0, pitch: 1.38, dist: 2.07, label: "Bằng", labelEn: "Top" },
  side: { yaw: 1.57, pitch: 0.03, dist: 1.85, label: "Cạnh", labelEn: "Side" },
};

const AXIS_LEGEND = "+Y đứng · ±Z tâm trục";
const AXIS_LEGEND_EN = "+Y up · ±Z shaft axis";

export interface WebGLAssemblyHandle {
  /** 0 = lắp hoàn chỉnh (bước 8/8), 1 = tháo hoàn toàn theo thứ tự ngược 8→1 */
  setExplode: (amount: number) => void;
  /** 0..8 = tiến độ lắp thực tế từ thân hộp (1) tới siết bu lông (8) */
  setAssemblyProgress: (progress: number) => void;
  getAssemblyProgress: () => number;
  /** Chuyển mượt góc nhìn CAD tiêu chuẩn: iso, front, top, side */
  setCameraPreset: (preset: CameraPreset) => void;
  /** Số chi tiết đang lắp, bước hiện tại và chú giải trục */
  getStatus: () => WebGLAssemblyStatus;
  resetView: () => void;
  dispose: () => void;
}

// Thứ tự lắp thực tế ngoài xưởng (không xuyên vật thể):
// Thân dưới -> ráp sẵn & cẩu hạ Trục I, II, III -> úp nắp gối đỡ giữa -> úp nắp hộp trên -> 4 nắp ổ (±Z) -> bu lông, vít & phụ kiện
const GROUPS: readonly [RegExp, number][] = [
  [/^box\.base$/, 0],
  [/^fast\.(?!open\.)|^pinion_fast\b/, 1],
  [/^mid\.(?!shut_)|^gear_fast\b/, 2],
  [/^slow\.(?!open\.)|^gear_slow\b/, 3],
  [/^box\.centre\./, 4],
  [/^box\.lid$/, 5],
  [/open\.|shut_/, 6],
];

function groupOf(name: string): number {
  for (const [re, idx] of GROUPS) {
    if (re.test(name)) return /screw/.test(name) ? 7 : idx;
  }
  return 7;
}

function hash01(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

// Material surface pattern ID for GLSL shader:
// 0 = smooth (rubber / black oxide / zinc plated / painted default)
// 1 = sand-cast micro-grain (RAL 7031 blue-grey cast iron housing & raw cast iron)
// 2 = fine circumferential brushed sheen (steel machined / ground / copper machined / cast iron machined)
// 3 = oiled butcher-block oak workbench planks
// 4 = powder-coated dark bench steel
// All 50 individual threaded fasteners in gearbox-7kw.json
const THREADED_RE = /(?:screw|bolt|nut|stud|plug|vent|jack|tall#\d|short#\d)/i;
const SCREW_TURNS = 5;
const SCREW_APPROACH_END = 0.35;

function applyScrewTransform(
  m: Float32Array,
  pivot: [number, number, number],
  axis: [number, number, number],
  theta: number,
  dist: number,
): void {
  const [px, py, pz] = pivot;
  const [kx, ky, kz] = axis;
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  const t = 1 - c;
  const r00 = t * kx * kx + c;
  const r01 = t * kx * ky - s * kz;
  const r02 = t * kx * kz + s * ky;
  const r10 = t * kx * ky + s * kz;
  const r11 = t * ky * ky + c;
  const r12 = t * ky * kz - s * kx;
  const r20 = t * kx * kz - s * ky;
  const r21 = t * ky * kz + s * kx;
  const r22 = t * kz * kz + c;

  for (let col = 0; col < 3; col++) {
    const o = col * 4;
    const bx = m[o] ?? 0;
    const by = m[o + 1] ?? 0;
    const bz = m[o + 2] ?? 0;
    m[o] = r00 * bx + r01 * by + r02 * bz;
    m[o + 1] = r10 * bx + r11 * by + r12 * bz;
    m[o + 2] = r20 * bx + r21 * by + r22 * bz;
  }

  const dx = (m[12] ?? 0) - px;
  const dy = (m[13] ?? 0) - py;
  const dz = (m[14] ?? 0) - pz;
  m[12] = px + kx * dist + r00 * dx + r01 * dy + r02 * dz;
  m[13] = py + ky * dist + r10 * dx + r11 * dy + r12 * dz;
  m[14] = pz + kz * dist + r20 * dx + r21 * dy + r22 * dz;
}

function applyHelicalScrewIn(m: Float32Array, nd: PreparedNode, local: number): void {
  if (!nd.screwAxis) return;
  const u = Math.max(0, Math.min(1, local));
  let dist: number;
  let theta: number;
  if (u < SCREW_APPROACH_END) {
    const remain = 1 - u / SCREW_APPROACH_END;
    dist = nd.threadDist + (nd.approachDist - nd.threadDist) * (remain * remain);
    theta = SCREW_TURNS * 2 * Math.PI;
  } else {
    const engage = (u - SCREW_APPROACH_END) / (1 - SCREW_APPROACH_END);
    dist = nd.threadDist * (1 - engage);
    // Right-hand-rule tightening: advancing along -axis rotates clockwise looking down -axis,
    // so angle around +axis decreases from +5*2π to 0 exact seated at u = 1.0
    theta = SCREW_TURNS * 2 * Math.PI * (1 - engage);
  }
  applyScrewTransform(m, nd.tam, nd.screwAxis, theta, dist);
}

// 5 = procedural ISO metric helical thread-ridge shading for bolts/studs/screws/nuts/plugs
function patternForMaterial(
  mt: [number, number, number, number, number, number, string?],
  index: number,
): number {
  const name = (mt[6] ?? "").toLowerCase();
  if (name) {
    if (name.includes("ral 7031") || name === "cast iron") return 1;
    if (
      name.includes("steel machined") ||
      name.includes("ground") ||
      name.includes("copper machined") ||
      name.includes("cast iron machined") ||
      name === "machined"
    ) {
      return 2;
    }
    return 0;
  }
  if (index === 1 || index === 13) return 1;
  if (index === 2 || index === 6 || index === 7 || index === 10 || index === 11 || index === 12) return 2;
  return 0;
}

function srgbToLinear(c: number): number {
  return Math.pow(Math.max(0.001, c), 2.2);
}

interface BenchPart {
  vao: WebGLVertexArrayObject;
  vbo: WebGLBuffer;
  ebo: WebGLBuffer;
  count: number;
  col: [number, number, number];
  metal: number;
  rough: number;
  pattern: number;
  emissive?: boolean;
}

class BoxMeshBuilder {
  verts: number[] = [];
  idx: number[] = [];

  addQuad(
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    d: [number, number, number],
    n: [number, number, number],
  ): void {
    const base = this.verts.length / 6;
    for (const p of [a, b, c, d]) {
      this.verts.push(p[0], p[1], p[2], n[0], n[1], n[2]);
    }
    this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  addQuadSmooth(
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    d: [number, number, number],
    na: [number, number, number],
    nb: [number, number, number],
    nc: [number, number, number],
    nd: [number, number, number],
  ): void {
    const base = this.verts.length / 6;
    this.verts.push(a[0], a[1], a[2], na[0], na[1], na[2]);
    this.verts.push(b[0], b[1], b[2], nb[0], nb[1], nb[2]);
    this.verts.push(c[0], c[1], c[2], nc[0], nc[1], nc[2]);
    this.verts.push(d[0], d[1], d[2], nd[0], nd[1], nd[2]);
    this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  addTri(
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    n: [number, number, number],
  ): void {
    const base = this.verts.length / 6;
    for (const p of [a, b, c]) {
      this.verts.push(p[0], p[1], p[2], n[0], n[1], n[2]);
    }
    this.idx.push(base, base + 1, base + 2);
  }

  addBox(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): void {
    this.addQuad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [1, 0, 0]);
    this.addQuad([x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [x0, y0, z0], [-1, 0, 0]);
    this.addQuad([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [0, 1, 0]);
    this.addQuad([x0, y0, z1], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [0, -1, 0]);
    this.addQuad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]);
    this.addQuad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1]);
  }

  addCylinderX(x0: number, x1: number, rOut: number, rIn: number, cy: number, cz: number, segs = 20): void {
    for (let s = 0; s < segs; s++) {
      const a0 = (s / segs) * Math.PI * 2;
      const a1 = ((s + 1) / segs) * Math.PI * 2;
      const c0 = Math.cos(a0);
      const s0 = Math.sin(a0);
      const c1 = Math.cos(a1);
      const s1 = Math.sin(a1);
      this.addQuadSmooth(
        [x0, cy + rOut * c0, cz + rOut * s0],
        [x0, cy + rOut * c1, cz + rOut * s1],
        [x1, cy + rOut * c1, cz + rOut * s1],
        [x1, cy + rOut * c0, cz + rOut * s0],
        [0, c0, s0],
        [0, c1, s1],
        [0, c1, s1],
        [0, c0, s0],
      );
      if (rIn > 1e-4) {
        this.addQuadSmooth(
          [x1, cy + rIn * c0, cz + rIn * s0],
          [x1, cy + rIn * c1, cz + rIn * s1],
          [x0, cy + rIn * c1, cz + rIn * s1],
          [x0, cy + rIn * c0, cz + rIn * s0],
          [0, -c0, -s0],
          [0, -c1, -s1],
          [0, -c1, -s1],
          [0, -c0, -s0],
        );
        this.addQuad(
          [x0, cy + rIn * c0, cz + rIn * s0],
          [x0, cy + rIn * c1, cz + rIn * s1],
          [x0, cy + rOut * c1, cz + rOut * s1],
          [x0, cy + rOut * c0, cz + rOut * s0],
          [-1, 0, 0],
        );
        this.addQuad(
          [x1, cy + rOut * c0, cz + rOut * s0],
          [x1, cy + rOut * c1, cz + rOut * s1],
          [x1, cy + rIn * c1, cz + rIn * s1],
          [x1, cy + rIn * c0, cz + rIn * s0],
          [1, 0, 0],
        );
      } else {
        this.addTri([x0, cy, cz], [x0, cy + rOut * c1, cz + rOut * s1], [x0, cy + rOut * c0, cz + rOut * s0], [-1, 0, 0]);
        this.addTri([x1, cy, cz], [x1, cy + rOut * c0, cz + rOut * s0], [x1, cy + rOut * c1, cz + rOut * s1], [1, 0, 0]);
      }
    }
  }

  addCylinderY(y0: number, y1: number, rOut: number, rIn: number, cx: number, cz: number, segs = 20): void {
    for (let s = 0; s < segs; s++) {
      const a0 = (s / segs) * Math.PI * 2;
      const a1 = ((s + 1) / segs) * Math.PI * 2;
      const c0 = Math.cos(a0);
      const s0 = Math.sin(a0);
      const c1 = Math.cos(a1);
      const s1 = Math.sin(a1);
      this.addQuadSmooth(
        [cx + rOut * c0, y0, cz + rOut * s0],
        [cx + rOut * c1, y0, cz + rOut * s1],
        [cx + rOut * c1, y1, cz + rOut * s1],
        [cx + rOut * c0, y1, cz + rOut * s0],
        [c0, 0, s0],
        [c1, 0, s1],
        [c1, 0, s1],
        [c0, 0, s0],
      );
      if (rIn > 1e-4) {
        this.addQuadSmooth(
          [cx + rIn * c1, y0, cz + rIn * s1],
          [cx + rIn * c0, y0, cz + rIn * s0],
          [cx + rIn * c0, y1, cz + rIn * s0],
          [cx + rIn * c1, y1, cz + rIn * s1],
          [-c1, 0, -s1],
          [-c0, 0, -s0],
          [-c0, 0, -s0],
          [-c1, 0, -s1],
        );
        this.addQuad(
          [cx + rIn * c0, y0, cz + rIn * s0],
          [cx + rOut * c0, y0, cz + rOut * s0],
          [cx + rOut * c1, y0, cz + rOut * s1],
          [cx + rIn * c1, y0, cz + rIn * s1],
          [0, -1, 0],
        );
        this.addQuad(
          [cx + rIn * c0, y1, cz + rIn * s0],
          [cx + rIn * c1, y1, cz + rIn * s1],
          [cx + rOut * c1, y1, cz + rOut * s1],
          [cx + rOut * c0, y1, cz + rOut * s0],
          [0, 1, 0],
        );
      } else {
        this.addTri([cx, y0, cz], [cx + rOut * c1, y0, cz + rOut * s1], [cx + rOut * c0, y0, cz + rOut * s0], [0, -1, 0]);
        this.addTri([cx, y1, cz], [cx + rOut * c0, y1, cz + rOut * s0], [cx + rOut * c1, y1, cz + rOut * s1], [0, 1, 0]);
      }
    }
  }

  addCylinderZ(z0: number, z1: number, rOut: number, rIn: number, cx: number, cy: number, segs = 16): void {
    for (let s = 0; s < segs; s++) {
      const a0 = (s / segs) * Math.PI * 2;
      const a1 = ((s + 1) / segs) * Math.PI * 2;
      const c0 = Math.cos(a0);
      const s0 = Math.sin(a0);
      const c1 = Math.cos(a1);
      const s1 = Math.sin(a1);
      this.addQuadSmooth(
        [cx + rOut * c0, cy + rOut * s0, z0],
        [cx + rOut * c0, cy + rOut * s0, z1],
        [cx + rOut * c1, cy + rOut * s1, z1],
        [cx + rOut * c1, cy + rOut * s1, z0],
        [c0, s0, 0],
        [c0, s0, 0],
        [c1, s1, 0],
        [c1, s1, 0],
      );
      if (rIn > 1e-4) {
        this.addQuadSmooth(
          [cx + rIn * c1, cy + rIn * s1, z0],
          [cx + rIn * c1, cy + rIn * s1, z1],
          [cx + rIn * c0, cy + rIn * s0, z1],
          [cx + rIn * c0, cy + rIn * s0, z0],
          [-c1, -s1, 0],
          [-c1, -s1, 0],
          [-c0, -s0, 0],
          [-c0, -s0, 0],
        );
        this.addQuad(
          [cx + rIn * c0, cy + rIn * s0, z0],
          [cx + rIn * c1, cy + rIn * s1, z0],
          [cx + rOut * c1, cy + rOut * s1, z0],
          [cx + rOut * c0, cy + rOut * s0, z0],
          [0, 0, -1],
        );
        this.addQuad(
          [cx + rIn * c0, cy + rIn * s0, z1],
          [cx + rOut * c0, cy + rOut * s0, z1],
          [cx + rOut * c1, cy + rOut * s1, z1],
          [cx + rIn * c1, cy + rIn * s1, z1],
          [0, 0, 1],
        );
      } else {
        this.addTri([cx, cy, z0], [cx + rOut * c0, cy + rOut * s0, z0], [cx + rOut * c1, cy + rOut * s1, z0], [0, 0, -1]);
        this.addTri([cx, cy, z1], [cx + rOut * c1, cy + rOut * s1, z1], [cx + rOut * c0, cy + rOut * s0, z1], [0, 0, 1]);
      }
    }
  }
}

function uploadBenchPart(
  g: WebGL2RenderingContext,
  mb: BoxMeshBuilder,
  colSrgb: [number, number, number],
  metal: number,
  rough: number,
  pattern: number,
  emissive?: boolean,
): BenchPart {
  const vao = g.createVertexArray()!;
  g.bindVertexArray(vao);
  const vbo = g.createBuffer()!;
  g.bindBuffer(g.ARRAY_BUFFER, vbo);
  g.bufferData(g.ARRAY_BUFFER, new Float32Array(mb.verts), g.STATIC_DRAW);
  g.enableVertexAttribArray(0);
  g.vertexAttribPointer(0, 3, g.FLOAT, false, 24, 0);
  g.enableVertexAttribArray(1);
  g.vertexAttribPointer(1, 3, g.FLOAT, false, 24, 12);
  const ebo = g.createBuffer()!;
  g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, ebo);
  g.bufferData(g.ELEMENT_ARRAY_BUFFER, new Uint16Array(mb.idx), g.STATIC_DRAW);
  g.bindVertexArray(null);
  return {
    vao,
    vbo,
    ebo,
    count: mb.idx.length,
    col: [srgbToLinear(colSrgb[0]), srgbToLinear(colSrgb[1]), srgbToLinear(colSrgb[2])],
    metal,
    rough,
    pattern,
    emissive,
  };
}

function buildWorkbench(
  g: WebGL2RenderingContext,
  cx: number,
  yTop: number,
  cz: number,
  floorY: number,
  widthX: number,
  depthZ: number,
): BenchPart[] {
  // buildWorkshopParts operates in millimeters (its min-thickness clamps are in mm);
  // convert gearbox meter coordinates -> mm, then scale returned geometry back to meters.
  const MM = 1000;
  const S = 1 / MM;
  const shopParts = buildWorkshopParts({
    benchTopY: yTop * MM,
    benchWidthX: widthX * MM,
    benchDepthZ: depthZ * MM,
    benchCenterX: cx * MM,
    benchFrontZ: (cz + depthZ * 0.5) * MM,
    floorY: floorY * MM,
    includeVise: false,
    includeTools: false,
  });

  const parts: BenchPart[] = [];
  for (const sp of shopParts) {
    const mb = new BoxMeshBuilder();
    if (sp.kind === "box") {
      mb.addBox(
        sp.p[0]! * S, sp.p[1]! * S, sp.p[2]! * S,
        sp.p[3]! * S, sp.p[4]! * S, sp.p[5]! * S,
      );
    } else if (sp.kind === "cylX") {
      mb.addCylinderX(
        sp.p[0]! * S, sp.p[1]! * S, sp.p[2]! * S,
        sp.p[3]! * S, sp.p[4]! * S, sp.p[5]! * S, sp.p[6] || 20,
      );
    } else if (sp.kind === "cylY") {
      mb.addCylinderY(
        sp.p[0]! * S, sp.p[1]! * S, sp.p[2]! * S,
        sp.p[3]! * S, sp.p[4]! * S, sp.p[5]! * S, sp.p[6] || 20,
      );
    } else if (sp.kind === "cylZ") {
      mb.addCylinderZ(
        sp.p[0]! * S, sp.p[1]! * S, sp.p[2]! * S,
        sp.p[3]! * S, sp.p[4]! * S, sp.p[5]! * S, sp.p[6] || 16,
      );
    }
    if (mb.idx.length > 0) {
      parts.push(
        uploadBenchPart(g, mb, sp.mat.col, sp.mat.metal, sp.mat.rough, sp.mat.pattern, sp.emissive),
      );
    }
  }
  return parts;
}

const VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 q;
layout(location=1) in vec3 n;
uniform mat4 M, VP, L;
uniform vec3 mn, uThreadAxis;
uniform float sc;
out vec3 w, N, vLocal, vLocalN, vThreadAxisW;
out vec4 l;
void main() {
  vec3 lp = mn + q * sc;
  vec4 p = M * vec4(lp, 1.0);
  w = p.xyz;
  N = mat3(M) * n;
  vLocal = lp;
  vLocalN = n;
  vThreadAxisW = mat3(M) * uThreadAxis;
  l = L * p;
  gl_Position = VP * p;
}`;

const FS = `#version 300 es
precision highp float;
in vec3 w, N, vLocal, vLocalN, vThreadAxisW;
in vec4 l;
uniform vec3 eye, col, uThreadAxis;
uniform float kim, nham, uThread;
uniform int uPattern;
uniform float uEmissive;
uniform float uTable;
uniform float uBenchTopY;
uniform highp sampler2DShadow bd;
uniform sampler2D uEnv;
uniform vec2 uEnvRot;
out vec4 o;

${CORE9_IBL_GLSL}

vec3 neutral(vec3 c) {
  float x = min(c.r, min(c.g, c.b));
  float f = x < 0.08 ? x - 6.25 * x * x : 0.04;
  c -= f;
  float p = max(c.r, max(c.g, c.b));
  if (p < 0.76) return c;
  float d = 0.24;
  float np = 1.0 - d * d / (p + d - 0.76);
  c *= np / p;
  return mix(c, vec3(np), 1.0 - 1.0 / (0.15 * (p - np) + 1.0));
}

float hash3(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float noise3(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash3(i + vec3(0,0,0)), hash3(i + vec3(1,0,0)), f.x),
        mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
        mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y),
    f.z
  );
}

float bong() {
  vec3 p = l.xyz / l.w * 0.5 + 0.5;
  if (p.x < 0.0 || p.y < 0.0 || p.x > 1.0 || p.y > 1.0) return 1.0;
  float s = 0.0;
  for (int i = -1; i <= 1; i++)
    for (int j = -1; j <= 1; j++)
      s += texture(bd, vec3(p.xy + vec2(i, j) * 1.15 / 1024.0, p.z - 0.0020));
  return s / 9.0;
}

void main() {
  vec3 n = normalize(N);
  vec3 v = normalize(eye - w);
  if (dot(n, v) < 0.0) n = -n;

  // Material colors in gearbox-7kw.json are ALREADY linear (do NOT apply pow(col, 2.2))
  vec3 baseCol = col;
  float rough = nham;
  float metal = kim;

  if (uPattern == 1) {
    // Subtle industrial sand-cast orange-peel (RAL 7031 blue-grey cast housing & cast iron)
    float g1 = noise3(w * 240.0);
    float g2 = noise3(w * 360.0);
    float g3 = noise3(w * 480.0);
    float grain = g1 * 0.45 + g2 * 0.35 + g3 * 0.20;
    baseCol *= 0.94 + grain * 0.12;
    rough = clamp(rough + (grain - 0.5) * 0.08, 0.42, 0.88);
    vec3 bump = vec3(g1 - 0.5, g2 - 0.5, g3 - 0.5) * 0.045;
    n = normalize(n + bump);
  } else if (uPattern == 2) {
    // Fine circumferential brushed sheen (steel machined / ground / copper machined / cast iron machined)
    float turn = sin(w.z * 580.0 + w.x * 110.0) * 0.5 + 0.5;
    float fine = noise3(vec3(w.z * 180.0, w.x * 65.0, w.y * 65.0));
    baseCol *= 0.90 + turn * 0.11 + (fine - 0.5) * 0.08;
    rough = clamp(rough + (turn - 0.5) * 0.05, 0.08, 0.42);
  } else if (uPattern == 3) {
    // Oiled butcher-block oak workbench planks
    float plankId = floor(w.z * 14.0);
    float pf = fract(w.z * 14.0);
    float seam = smoothstep(0.032, 0.0, min(pf, 1.0 - pf));
    float grainWave = sin(w.x * 46.0 + sin(w.z * 28.0 + plankId * 2.7) * 1.8);
    float woodNoise = noise3(vec3(w.x * 20.0, w.y * 10.0, w.z * 82.0));
    float toneShift = 0.85 + 0.28 * fract(sin(plankId * 43.17) * 43758.5453);
    baseCol *= toneShift * (0.86 + 0.15 * grainWave + 0.11 * woodNoise);
    baseCol *= (1.0 - seam * 0.42);
    rough = clamp(rough + (woodNoise - 0.5) * 0.14 + seam * 0.18, 0.42, 0.90);
  } else if (uPattern == 4) {
    // Precision brushed ground cast-iron / T-slot surface plate
    float brX = noise3(vec3(w.x * 16.0, w.y * 80.0, w.z * 210.0));
    float brZ = noise3(vec3(w.x * 190.0, w.y * 80.0, w.z * 22.0));
    float sheen = brX * 0.65 + brZ * 0.35;
    baseCol *= 0.88 + sheen * 0.24;
    rough = clamp(rough + (sheen - 0.5) * 0.10, 0.18, 0.58);
  } else if (uPattern == 5 || uThread > 0.5) {
    // Procedural ISO metric helical thread-ridge shading (rotates with fastener in local space)
    vec3 ax = normalize(uThreadAxis);
    float h = dot(vLocal, ax);
    vec3 rad = vLocal - ax * h;
    vec3 upRef = abs(ax.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
    vec3 t1 = normalize(cross(ax, upRef));
    vec3 t2 = cross(ax, t1);
    float ang = atan(dot(rad, t2), dot(rad, t1));
    // Single-start right-hand metric helix (pitch ~ 1.5 mm)
    float phase = (h / 0.0015) - (ang / 6.2831853);
    float groove = sin(phase * 6.2831853);
    float crest = cos(phase * 6.2831853);
    // Apply only to cylindrical side walls; keep flat bolt/nut faces clean
    vec3 nLoc = normalize(vLocalN);
    float sideMask = smoothstep(0.42, 0.12, abs(dot(nLoc, ax)));
    float ridge = groove * sideMask;
    baseCol *= 1.0 + ridge * 0.16;
    rough = clamp(rough - ridge * 0.08 + (1.0 - abs(groove)) * 0.04 * sideMask, 0.14, 0.68);
    // Tilt normal along world-space fastener axis to catch specular highlights across thread flanks
    vec3 axWorld = normalize(vThreadAxisW);
    float slope = crest * sideMask * 0.22;
    n = normalize(n + axWorld * slope);
  }

  vec3 L = normalize(vec3(0.45, 0.95, 0.5));
  float s = bong();
  float nl = max(dot(n, L), 0.0);
  float nv = clamp(dot(n, v), 0.03, 1.0);
  vec3 r = reflect(-v, n);
  r = normalize(mix(r, n, rough * rough * 0.35));
  vec3 F0 = mix(vec3(0.045), baseCol, metal);
  vec4 kr = rough * vec4(-1.0, -0.0275, -0.572, 0.022) + vec4(1.0, 0.0425, 1.04, -0.04);
  float a4 = min(kr.x * kr.x, exp2(-9.28 * nv)) * kr.x + kr.y;
  vec2 ab = vec2(-1.04, 1.04) * a4 + kr.zw;
  vec3 F = F0 * ab.x + ab.y;
  float a = rough * rough;
  vec3 h = normalize(L + v);
  float nh = max(dot(n, h), 0.0);
  float D = a * a / (3.1415926 * pow(nh * nh * (a * a - 1.0) + 1.0, 2.0) + 1e-4);

  vec3 irr = sampleCore9Irr(uEnv, n, uEnvRot);
  vec3 envSpec = sampleCore9Env(uEnv, r, rough, uEnvRot);
  vec3 benchAmb = sampleCore9Irr(uEnv, vec3(0.0, 1.0, 0.0), uEnvRot);
  // Below the horizon a face sees dark bench bounce instead of bright sky
  float dn = smoothstep(0.06, -0.22, r.y) * (1.0 - uTable) * smoothstep(0.75, 0.0, w.y - uBenchTopY);
  envSpec = mix(envSpec, benchAmb * vec3(0.23, 0.225, 0.215), dn * 0.85);
  float bn = smoothstep(0.2, -0.9, n.y) * (1.0 - uTable);
  irr = mix(irr, benchAmb * 0.25, bn * 0.70);

  vec3 c = baseCol * (1.0 - metal) * (irr * 0.88 + nl * s * vec3(0.78, 0.75, 0.71))
         + F * envSpec * (0.72 + 0.28 * s)
         + F * min(D, 12.0) * nl * s * (0.04 + 0.14 * metal);
  if (uEmissive > 0.5) {
    c = baseCol * 1.45;
  }
  c = neutral(c);
  c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
  o = vec4(c, 1.0);
}`;

const VD = `#version 300 es
precision highp float;
layout(location=0) in vec3 q;
uniform mat4 M, L;
uniform vec3 mn;
uniform float sc;
void main() { gl_Position = L * M * vec4(mn + q * sc, 1.0); }`;

const FD = `#version 300 es
precision highp float;
void main() {}`;

function mul4(a: Float32Array, b: Float32Array): Float32Array {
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

function sub3(a: number[], b: number[]): [number, number, number] {
  return [(a[0] ?? 0) - (b[0] ?? 0), (a[1] ?? 0) - (b[1] ?? 0), (a[2] ?? 0) - (b[2] ?? 0)];
}

function cross3(a: number[], b: number[]): [number, number, number] {
  return [
    (a[1] ?? 0) * (b[2] ?? 0) - (a[2] ?? 0) * (b[1] ?? 0),
    (a[2] ?? 0) * (b[0] ?? 0) - (a[0] ?? 0) * (b[2] ?? 0),
    (a[0] ?? 0) * (b[1] ?? 0) - (a[1] ?? 0) * (b[0] ?? 0),
  ];
}

function norm3(a: [number, number, number]): [number, number, number] {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}

function dot3(a: number[], b: number[]): number {
  return (a[0] ?? 0) * (b[0] ?? 0) + (a[1] ?? 0) * (b[1] ?? 0) + (a[2] ?? 0) * (b[2] ?? 0);
}

function lookAt(e: [number, number, number], t: [number, number, number]): Float32Array {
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
  }
  g.linkProgram(p);
  const u: Record<string, WebGLUniformLocation | null> = {};
  const count = g.getProgramParameter(p, g.ACTIVE_UNIFORMS) as number;
  for (let i = 0; i < count; i++) {
    const info = g.getActiveUniform(p, i);
    if (info) u[info.name] = g.getUniformLocation(p, info.name);
  }
  return { p, u };
}

export function mountWebGLAssemblyViewer(
  canvas: HTMLCanvasElement,
  jsonUrl: string,
  binUrl: string,
  onStatus?: (text: string) => void,
  onStateChange?: (state: WebGLAssemblyStatus) => void,
): WebGLAssemblyHandle {
  let disposed = false;
  let yaw = CAMERA_PRESETS.iso.yaw;
  let pitch = CAMERA_PRESETS.iso.pitch;
  let dist = CAMERA_PRESETS.iso.dist;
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
  // assemblyProgress: 8.0 = lắp hoàn chỉnh, 0.0 = đã tháo theo thứ tự ngược 8→1
  let assemblyProgress = 8.0;
  let dragging = false;
  let panning = false;
  let lastX = 0;
  let lastY = 0;
  let assembly: PreparedAssembly | null = null;
  let rafId = 0;
  let isVisible = true;
  let isPageVisible = typeof document !== "undefined" ? !document.hidden : true;

  const computeStatus = (): WebGLAssemblyStatus => {
    const isEn = readUiLang() === "en";
    const totalParts = assembly?.nd.length ?? 173;
    const visibleParts = assembly
      ? assembly.nd.reduce((acc, nd) => acc + (assemblyProgress - nd.g > 0.001 ? 1 : 0), 0)
      : totalParts;
    const step = Math.max(1, Math.min(8, Math.ceil(assemblyProgress)));
    const info = ASSEMBLY_STEPS[step - 1] ?? ASSEMBLY_STEPS[7]!;
    return {
      visibleParts,
      totalParts,
      step,
      totalSteps: info.total,
      stepTitle: isEn ? info.titleEn : info.title,
      axisLegend: isEn ? AXIS_LEGEND_EN : AXIS_LEGEND,
    };
  };

  const emitStatus = (): void => {
    if (!assembly) return;
    const isEn = readUiLang() === "en";
    const st = computeStatus();
    onStateChange?.(st);
    onStatus?.(
      isEn
        ? `WebGL2 PBR · ${st.visibleParts}/${st.totalParts} parts · Step ${st.step}/${st.totalSteps} · ${st.axisLegend}`
        : `WebGL2 PBR · ${st.visibleParts}/${st.totalParts} chi tiết · Bước ${st.step}/${st.totalSteps} · ${st.axisLegend}`,
    );
  };

  const g = canvas.getContext("webgl2", {
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  if (!g) {
    onStatus?.(
      readUiLang() === "en"
        ? "WebGL2 is not supported by this browser"
        : "Trình duyệt không hỗ trợ WebGL2",
    );
    return {
      setExplode: () => {},
      setAssemblyProgress: () => {},
      getAssemblyProgress: () => 8,
      setCameraPreset: () => {},
      getStatus: computeStatus,
      resetView: () => {},
      dispose: () => {},
    };
  }

  const mainProg = compileProgram(g, VS, FS);
  const depthProg = compileProgram(g, VD, FD);
  const bgProg = compileProgram(g, CORE9_BG_VS, CORE9_BG_FS);
  const identityMat = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  let benchParts: BenchPart[] = [];
  const shadowTex = g.createTexture();
  g.bindTexture(g.TEXTURE_2D, shadowTex);
  g.texStorage2D(g.TEXTURE_2D, 1, g.DEPTH_COMPONENT24, 1024, 1024);
  g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR);
  g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR);
  g.texParameteri(g.TEXTURE_2D, g.TEXTURE_COMPARE_MODE, g.COMPARE_REF_TO_TEXTURE);
  g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE);
  g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);

  const shadowFb = g.createFramebuffer();
  g.bindFramebuffer(g.FRAMEBUFFER, shadowFb);
  g.framebufferTexture2D(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.TEXTURE_2D, shadowTex, 0);
  g.bindFramebuffer(g.FRAMEBUFFER, null);

  const draw = (): void => {
    if (disposed || !assembly || !isVisible || !isPageVisible) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(320, Math.round(canvas.clientWidth * dpr));
    const h = Math.max(200, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }

    const baseT = assembly.c;
    const t: [number, number, number] = [baseT[0] + panX, baseT[1] + panY, baseT[2] + panZ];
    const eye: [number, number, number] = [
      t[0] + Math.sin(yaw) * Math.cos(pitch) * dist,
      t[1] + Math.sin(pitch) * dist,
      t[2] + Math.cos(yaw) * Math.cos(pitch) * dist,
    ];
    const lightMat = mul4(ortho(1.18, 0.05, 5.5), lookAt([baseT[0] + 1.1, baseT[1] + 2.2, baseT[2] + 1.3], baseT));
    const vpMat = mul4(perspective(0.48, w / h, 0.04, 24), lookAt(eye, t));

    const matrices: (Float32Array | null)[] = assembly.nd.map((nd) => {
      // Group g in 0..7 is installed during [g, g + 1]
      const local = assemblyProgress - nd.g;
      if (local <= 0.001) return null; // chưa tới bước lắp chi tiết này
      const m = new Float32Array(nd.M);
      if (local < 0.999) {
        // Trượt đúng phương lắp vật lý thực tế (Y = thẳng đứng, Z = phương đường tâm trục)
        const remain = 1 - Math.max(0, Math.min(1, local));
        const ease = remain * remain;
        const signZ = /^fast\.|_fast\b|_back\b/.test(nd.ten)
          ? -1
          : /^slow\.|_slow\b|_front\b/.test(nd.ten)
            ? 1
            : nd.tam[2] < assembly!.c[2]
              ? -1
              : 1;

        if (nd.g === 0) {
          // Bước 1: Thân dưới vỏ hộp cố định trên bàn gá T-slot
        } else if (nd.g === 1 || nd.g === 2 || nd.g === 3) {
          // Bước 2, 3, 4 — 2 pha rõ rệt:
          // Pha A (local 0..0.55): Ráp bánh răng, then, vòng chắn & 2 ổ bi từ đúng đầu hở của trục ở độ cao bàn nguội (+Y)
          // Pha B (local 0.55..1.0): Cẩu hạ nguyên cụm trục đã ráp hoàn chỉnh thẳng đứng (+Y -> 0) vào gối ổ thân dưới
          const liftH = nd.g === 1 ? 0.48 : nd.g === 2 ? 0.54 : 0.50;
          const benchRemain = local < 0.55 ? 1 - local / 0.55 : 0;
          const benchEase = benchRemain * benchRemain;
          const dropRemain = local < 0.55 ? 1 : 1 - (local - 0.55) / 0.45;
          const dropEase = dropRemain * dropRemain;

          m[13] = (m[13] ?? 0) + liftH * dropEase;
          if (benchEase > 0.0001) {
            if (/\.key|end_key/.test(nd.ten)) {
              // Đóng then từ trên xuống vào rãnh then trục
              m[13] = (m[13] ?? 0) + benchEase * 0.09;
            } else if (/pinion_fast|gear_fast|gear_slow/.test(nd.ten)) {
              // Ép bánh răng trượt dọc phương trục từ đầu -Z vào vai trục
              m[14] = (m[14] ?? 0) - benchEase * 0.24;
            } else if (!/\.shaft$/.test(nd.ten)) {
              // Ép vòng chắn dầu & 2 ổ bi từ đúng 2 đầu tự do của từng trục (không xuyên bánh răng)
              const endSign =
                /^fast\.(inner|guard)|^mid\.(ball_front|ring_front)|^slow\.(outer|ring)/.test(nd.ten)
                  ? 1
                  : -1;
              m[14] = (m[14] ?? 0) + endSign * benchEase * 0.36;
            }
          }
        } else if (nd.g === 4) {
          // Bước 5: Ống lót, vành chặn, nắp gối đỡ trung gian & gu-rông giữ ổ hạ thẳng đứng (+Y) sau khi đã đặt đủ 3 cụm trục
          if (nd.screwAxis) {
            applyHelicalScrewIn(m, nd, local);
          } else {
            m[13] = (m[13] ?? 0) + ease * 0.44;
          }
        } else if (nd.g === 5) {
          // Bước 6: Nắp trên vỏ hộp: hạ thẳng đứng theo trục +Y xuống mặt phân đôi
          m[13] = (m[13] ?? 0) + ease * 0.72;
        } else if (nd.g === 6) {
          // Bước 7: 4 nắp ổ (2 thủng + 2 kín), gioăng & phớt chắn dầu: trượt thẳng dọc phương trục ±Z từ 2 mặt ngoài
          m[14] = (m[14] ?? 0) + signZ * ease * 0.64;
        } else {
          // Bước 8: Vít nắp ổ (±Z); nút tháo dầu (-X); đai ốc dưới bích (-Y); bu lông bích, cửa thăm & nút thông hơi (+Y)
          // Tất cả chi tiết có ren thực hiện xoay xoắn ốc 5 vòng theo quy tắc bàn tay phải quanh đúng tâm trục riêng
          if (nd.screwAxis) {
            applyHelicalScrewIn(m, nd, local);
          } else if (/^box\.ring$/.test(nd.ten)) {
            m[12] = (m[12] ?? 0) - ease * 0.42;
          } else if (/^box\.stick$/.test(nd.ten)) {
            m[12] = (m[12] ?? 0) - ease * 0.36;
            m[13] = (m[13] ?? 0) + ease * 0.24;
          } else if (/lock/.test(nd.ten) && nd.tam[1] < assembly!.c[1]) {
            m[13] = (m[13] ?? 0) - ease * 0.34;
          } else {
            m[13] = (m[13] ?? 0) + ease * 0.54;
          }
        }
      }
      return m;
    });

    const renderPass = (
      prog: { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> },
      withMat: boolean,
    ): void => {
      if (!assembly) return;
      for (let idx = 0; idx < assembly.nd.length; idx++) {
        const nd = assembly.nd[idx];
        const mat = matrices[idx];
        if (!nd || !mat) continue;
        g.uniformMatrix4fv(prog.u.M ?? null, false, mat);
        const parts = assembly.ms[nd.m] ?? [];
        for (const part of parts) {
          g.uniform3fv(prog.u.mn ?? null, part.mn);
          g.uniform1f(prog.u.sc ?? null, part.s);
          if (withMat) {
            const mt = assembly.mt[part.m] ?? [0.62, 0.65, 0.7, 1, 0.85, 0.38];
            g.uniform3f(prog.u.col ?? null, mt[0], mt[1], mt[2]);
            g.uniform1f(prog.u.kim ?? null, mt[4]);
            g.uniform1f(prog.u.nham ?? null, Math.max(0.10, mt[5]));
            const isThreaded = nd.screwAxis !== null;
            g.uniform1i(prog.u.uPattern ?? null, isThreaded ? 5 : (assembly.mtPat[part.m] ?? 0));
            g.uniform1f(prog.u.uThread ?? null, isThreaded ? 1.0 : 0.0);
            g.uniform3fv(prog.u.uThreadAxis ?? null, nd.localAxis);
          }
          g.bindVertexArray(part.v ?? null);
          g.drawElements(
            g.TRIANGLES,
            part.t * 3,
            part.w === 2 ? g.UNSIGNED_SHORT : g.UNSIGNED_INT,
            0,
          );
        }
      }
    };

    g.enable(g.DEPTH_TEST);
    g.disable(g.BLEND);
    g.bindFramebuffer(g.FRAMEBUFFER, shadowFb);
    g.viewport(0, 0, 1024, 1024);
    g.clear(g.DEPTH_BUFFER_BIT);
    g.useProgram(depthProg.p);
    g.uniformMatrix4fv(depthProg.u.L ?? null, false, lightMat);
    renderPass(depthProg, false);
    // Cast shadows from the 3D workbench slab & steel legs onto the concrete floor
    g.uniformMatrix4fv(depthProg.u.M ?? null, false, identityMat);
    g.uniform3f(depthProg.u.mn ?? null, 0, 0, 0);
    g.uniform1f(depthProg.u.sc ?? null, 1);
    for (const bp of benchParts) {
      if (bp.emissive) continue;
      g.bindVertexArray(bp.vao);
      g.drawElements(g.TRIANGLES, bp.count, g.UNSIGNED_SHORT, 0);
    }

    g.bindFramebuffer(g.FRAMEBUFFER, null);
    g.viewport(0, 0, w, h);
    g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);

    // 1. Real 360° blurred HDR Core 9 machine-shop workshop backdrop
    g.disable(g.DEPTH_TEST);
    g.depthMask(false);
    g.useProgram(bgProg.p);
    g.activeTexture(g.TEXTURE1);
    g.bindTexture(g.TEXTURE_2D, core9Env.texture);
    g.uniform1i(bgProg.u.uEnv ?? null, 1);
    g.uniformMatrix4fv(bgProg.u.uInvVP ?? null, false, invertMat4(vpMat));
    g.uniform3fv(bgProg.u.uEye ?? null, eye);
    g.uniform2fv(bgProg.u.uEnvRot ?? null, CORE9_ENV_ROT);
    g.uniform1f(bgProg.u.uBlur ?? null, 0.0026);
    g.bindVertexArray(null);
    g.drawArrays(g.TRIANGLE_STRIP, 0, 4);

    // 2. Core 9 Cast-Iron T-Slot Surface Table underneath the gearbox base
    g.enable(g.DEPTH_TEST);
    g.depthMask(true);
    g.activeTexture(g.TEXTURE0);
    g.bindTexture(g.TEXTURE_2D, shadowTex);
    g.activeTexture(g.TEXTURE1);
    g.bindTexture(g.TEXTURE_2D, core9Env.texture);
    g.useProgram(mainProg.p);
    g.uniform1i(mainProg.u.bd ?? null, 0);
    g.uniform1i(mainProg.u.uEnv ?? null, 1);
    g.uniform2fv(mainProg.u.uEnvRot ?? null, CORE9_ENV_ROT);
    g.uniformMatrix4fv(mainProg.u.VP ?? null, false, vpMat);
    g.uniformMatrix4fv(mainProg.u.L ?? null, false, lightMat);
    g.uniform3fv(mainProg.u.eye ?? null, eye);
    g.uniformMatrix4fv(mainProg.u.M ?? null, false, identityMat);
    g.uniform3f(mainProg.u.mn ?? null, 0, 0, 0);
    g.uniform1f(mainProg.u.sc ?? null, 1);
    g.uniform1f(mainProg.u.uTable ?? null, 1.0);
    g.uniform1f(mainProg.u.uBenchTopY ?? null, assembly.lo[1] - 0.0005);
    for (const bp of benchParts) {
      g.uniform3f(mainProg.u.col ?? null, bp.col[0], bp.col[1], bp.col[2]);
      g.uniform1f(mainProg.u.kim ?? null, bp.metal);
      g.uniform1f(mainProg.u.nham ?? null, bp.rough);
      g.uniform1i(mainProg.u.uPattern ?? null, bp.pattern);
      g.uniform1f(mainProg.u.uThread ?? null, 0.0);
      g.uniform3f(mainProg.u.uThreadAxis ?? null, 0, 1, 0);
      g.uniform1f(mainProg.u.uEmissive ?? null, bp.emissive ? 1.0 : 0.0);
      g.bindVertexArray(bp.vao);
      g.drawElements(g.TRIANGLES, bp.count, g.UNSIGNED_SHORT, 0);
    }

    // 3. 173-part 2-stage coaxial helical gearbox assembly
    g.uniform1f(mainProg.u.uTable ?? null, 0.0);
    g.uniform1f(mainProg.u.uEmissive ?? null, 0.0);
    renderPass(mainProg, true);
    g.bindVertexArray(null);
  };

  const core9Env = loadCore9WorkshopEnv(g, () => scheduleDraw());

  const scheduleDraw = (): void => {
    if (rafId || disposed || !isVisible || !isPageVisible) return;
    rafId = requestAnimationFrame(() => {
      rafId = 0;
      if (disposed || !isVisible || !isPageVisible) return;
      if (camAnimating) {
        const k = 0.22;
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
      if (camAnimating && !disposed) scheduleDraw();
    });
  };

  const applyCameraPreset = (preset: CameraPreset): void => {
    const cfg = CAMERA_PRESETS[preset];
    targetYaw = cfg.yaw;
    targetPitch = cfg.pitch;
    targetDist = cfg.dist;
    targetPanX = 0;
    targetPanY = 0;
    targetPanZ = 0;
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
      const scale = dist * 0.0016;
      const forward = norm3([
        Math.sin(yaw) * Math.cos(pitch),
        Math.sin(pitch),
        Math.cos(yaw) * Math.cos(pitch),
      ]);
      const right = norm3(cross3([0, 1, 0], forward));
      const up = cross3(forward, right);
      panX -= (right[0] * dx - up[0] * dy) * scale;
      panY -= (right[1] * dx - up[1] * dy) * scale;
      panZ -= (right[2] * dx - up[2] * dy) * scale;
      targetPanX = panX;
      targetPanY = panY;
      targetPanZ = panZ;
    } else {
      yaw -= dx * 0.008;
      pitch = Math.max(-1.4, Math.min(1.42, pitch + dy * 0.007));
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
    dist = Math.max(0.75, Math.min(5.2, dist * (1 + ev.deltaY * 0.001)));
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
      scheduleDraw();
    }
  };
  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", onVisibilityChange);
  }

  onStatus?.(
    readUiLang() === "en"
      ? "Loading 3D PBR mesh (173 Arc parts)..."
      : "Đang tải lưới 3D thật (173 chi tiết Arc)...",
  );
  void Promise.all([
    fetch(jsonUrl).then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json() as Promise<RawAssemblyJson>;
    }),
    fetch(binUrl).then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.arrayBuffer();
    }),
  ])
    .then(([raw, buf]) => {
      if (disposed) return;
      for (const meshList of raw.ms) {
        for (const p of meshList) {
          p.v = g.createVertexArray();
          g.bindVertexArray(p.v);
          const q = new Uint16Array(buf, p.o, p.n * 3);
          const k = new Int8Array(buf, p.o + p.n * 6, p.n * 3);
          const interleaved = new ArrayBuffer(p.n * 12);
          const u16 = new Uint16Array(interleaved);
          const i8 = new Int8Array(interleaved);
          for (let i = 0; i < p.n; i++) {
            u16[i * 6] = q[i * 3] ?? 0;
            u16[i * 6 + 1] = q[i * 3 + 1] ?? 0;
            u16[i * 6 + 2] = q[i * 3 + 2] ?? 0;
            i8[i * 12 + 8] = k[i * 3] ?? 0;
            i8[i * 12 + 9] = k[i * 3 + 1] ?? 0;
            i8[i * 12 + 10] = k[i * 3 + 2] ?? 0;
          }
          const vbo = g.createBuffer();
          g.bindBuffer(g.ARRAY_BUFFER, vbo);
          g.bufferData(g.ARRAY_BUFFER, interleaved, g.STATIC_DRAW);
          g.enableVertexAttribArray(0);
          g.vertexAttribPointer(0, 4, g.UNSIGNED_SHORT, false, 12, 0);
          g.enableVertexAttribArray(1);
          g.vertexAttribPointer(1, 4, g.BYTE, true, 12, 8);
          const ebo = g.createBuffer();
          g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, ebo);
          g.bufferData(g.ELEMENT_ARRAY_BUFFER, new Uint8Array(buf, p.i, p.t * 3 * p.w), g.STATIC_DRAW);
        }
      }
      g.bindVertexArray(null);

      const c: [number, number, number] = [
        (raw.lo[0] + raw.hi[0]) / 2,
        (raw.lo[1] + raw.hi[1]) / 2,
        (raw.lo[2] + raw.hi[2]) / 2,
      ];
      const nd: PreparedNode[] = raw.nd.map(([ten, m, M], i) => {
        const lo = [9, 9, 9];
        const hi = [-9, -9, -9];
        for (const p of raw.ms[m] ?? []) {
          const s = p.s * 65535;
          const x0 = p.mn[0], y0 = p.mn[1], z0 = p.mn[2];
          const x1 = x0 + s, y1 = y0 + s, z1 = z0 + s;
          for (let ci = 0; ci < 8; ci++) {
            const cx = (ci & 1) ? x1 : x0;
            const cy = (ci & 2) ? y1 : y0;
            const cz = (ci & 4) ? z1 : z0;
            for (let axis = 0; axis < 3; axis++) {
              const v =
                (M[axis] ?? 0) * cx +
                (M[4 + axis] ?? 0) * cy +
                (M[8 + axis] ?? 0) * cz +
                (M[12 + axis] ?? 0);
              lo[axis] = Math.min(lo[axis] ?? 9, v);
              hi[axis] = Math.max(hi[axis] ?? -9, v);
            }
          }
        }
        const tam: [number, number, number] = [
          ((lo[0] ?? 0) + (hi[0] ?? 0)) / 2,
          ((lo[1] ?? 0) + (hi[1] ?? 0)) / 2,
          ((lo[2] ?? 0) + (hi[2] ?? 0)) / 2,
        ];
        const dx = tam[0] - c[0];
        const dy = tam[1] - c[1];
        const dz = tam[2] - c[2];
        const len = Math.hypot(dx, dy, dz) || 1;
        const no: [number, number, number] = [
          (dx / len) * (0.35 + 0.5 * hash01(i)) + (hash01(i * 3) - 0.5) * 0.4,
          (dy / len) * (0.35 + 0.5 * hash01(i)) + 0.12,
          (dz / len) * (0.35 + 0.5 * hash01(i)) + (hash01(i * 3 + 2) - 0.5) * 0.4,
        ];
        const cleanName = ten.replace(/^hop\.box\./, "");
        const gIdx = groupOf(cleanName);
        const isThreaded = THREADED_RE.test(cleanName);

        let finalTam = tam;
        let screwAxis: [number, number, number] | null = null;
        let localAxis: [number, number, number] = [0, 1, 0];
        let approachDist = 0.54;
        let threadDist = 0.028;

        if (isThreaded) {
          // Compute exact world vertex bounding-box center so long bolts/studs never orbit off-axis
          const vlo = [9, 9, 9];
          const vhi = [-9, -9, -9];
          let hasVerts = false;
          for (const p of raw.ms[m] ?? []) {
            const q = new Uint16Array(buf, p.o, p.n * 3);
            const mn0 = p.mn[0], mn1 = p.mn[1], mn2 = p.mn[2], s = p.s;
            for (let vi = 0; vi < p.n; vi++) {
              const lx = mn0 + (q[vi * 3] ?? 0) * s;
              const ly = mn1 + (q[vi * 3 + 1] ?? 0) * s;
              const lz = mn2 + (q[vi * 3 + 2] ?? 0) * s;
              const wx = (M[0] ?? 0) * lx + (M[4] ?? 0) * ly + (M[8] ?? 0) * lz + (M[12] ?? 0);
              const wy = (M[1] ?? 0) * lx + (M[5] ?? 0) * ly + (M[9] ?? 0) * lz + (M[13] ?? 0);
              const wz = (M[2] ?? 0) * lx + (M[6] ?? 0) * ly + (M[10] ?? 0) * lz + (M[14] ?? 0);
              if (wx < vlo[0]!) vlo[0] = wx;
              if (wy < vlo[1]!) vlo[1] = wy;
              if (wz < vlo[2]!) vlo[2] = wz;
              if (wx > vhi[0]!) vhi[0] = wx;
              if (wy > vhi[1]!) vhi[1] = wy;
              if (wz > vhi[2]!) vhi[2] = wz;
              hasVerts = true;
            }
          }
          if (hasVerts) {
            finalTam = [
              ((vlo[0] ?? 0) + (vhi[0] ?? 0)) / 2,
              ((vlo[1] ?? 0) + (vhi[1] ?? 0)) / 2,
              ((vlo[2] ?? 0) + (vhi[2] ?? 0)) / 2,
            ];
          }

          // Assign exact physical screw axis from fastener role & position
          if (/open|shut/.test(cleanName)) {
            const signZ = /^fast\.|_fast\b|_back\b/.test(cleanName)
              ? -1
              : /^slow\.|_slow\b|_front\b/.test(cleanName)
                ? 1
                : finalTam[2] < c[2]
                  ? -1
                  : 1;
            screwAxis = [0, 0, signZ];
            approachDist = 0.74;
            threadDist = 0.026;
          } else if (/^box\.plug$/.test(cleanName)) {
            screwAxis = [-1, 0, 0];
            approachDist = 0.42;
            threadDist = 0.022;
          } else if (/nut/.test(cleanName) && finalTam[1] < c[1]) {
            screwAxis = [0, -1, 0];
            approachDist = 0.34;
            threadDist = 0.022;
          } else {
            screwAxis = [0, 1, 0];
            approachDist = gIdx === 4 ? 0.44 : 0.54;
            threadDist = /^box\.tall#/.test(cleanName) ? 0.042 : /^box\.short#/.test(cleanName) ? 0.032 : 0.024;
          }

          // Transform world screw axis into local mesh space (M_3x3^T * worldAxis)
          const [ax, ay, az] = screwAxis;
          localAxis = norm3([
            (M[0] ?? 0) * ax + (M[1] ?? 0) * ay + (M[2] ?? 0) * az,
            (M[4] ?? 0) * ax + (M[5] ?? 0) * ay + (M[6] ?? 0) * az,
            (M[8] ?? 0) * ax + (M[9] ?? 0) * ay + (M[10] ?? 0) * az,
          ]);
        }

        return {
          ten: cleanName,
          m,
          M: new Float32Array(M),
          tam: finalTam,
          no,
          g: gIdx,
          screwAxis,
          localAxis,
          approachDist,
          threadDist,
        };
      });

      const mtPat = raw.mt.map((mt, idx) => patternForMaterial(mt, idx));
      const footX = raw.hi[0] - raw.lo[0];
      const footZ = raw.hi[2] - raw.lo[2];
      const benchW = Math.max(footX * 2.1, 1.24);
      const benchD = Math.max(footZ * 1.9, 1.20);
      benchParts = buildWorkbench(g, c[0], raw.lo[1] - 0.0005, c[2], raw.lo[1] - 0.78, benchW, benchD);

      assembly = { lo: raw.lo, hi: raw.hi, c, mt: raw.mt, mtPat, ms: raw.ms, nd };
      emitStatus();
      scheduleDraw();
    })
    .catch(() => {
      if (!disposed) {
        onStatus?.(
          readUiLang() === "en"
            ? "Failed to load binary 3D mesh"
            : "Không tải được lưới 3D nhị phân",
        );
      }
    });

  return {
    setExplode: (amount: number) => {
      const clamped = Math.max(0, Math.min(1, amount));
      assemblyProgress = 8 - clamped * 7; // 0 => bước 8/8 (lắp đủ), 1 => bước 1/8 (chỉ còn thân dưới)
      emitStatus();
      scheduleDraw();
    },
    setAssemblyProgress: (progress: number) => {
      assemblyProgress = Math.max(0.2, Math.min(8, progress));
      emitStatus();
      scheduleDraw();
    },
    getAssemblyProgress: () => assemblyProgress,
    setCameraPreset: applyCameraPreset,
    getStatus: computeStatus,
    resetView: () => {
      assemblyProgress = 8;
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
      for (const bp of benchParts) {
        g.deleteVertexArray(bp.vao);
        g.deleteBuffer(bp.vbo);
        g.deleteBuffer(bp.ebo);
      }
      benchParts = [];
      core9Env.dispose();
      g.deleteFramebuffer(shadowFb);
      g.deleteTexture(shadowTex);
      g.deleteProgram(mainProg.p);
      g.deleteProgram(depthProg.p);
      g.deleteProgram(bgProg.p);
    },
  };
}
