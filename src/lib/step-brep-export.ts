// Pure-TS ISO 10303-21 STEP AP214 (AUTOMOTIVE_DESIGN) Multi-Part Assembly Exporter.
// Generates parseable B-Rep assembly files strictly from verified ProceduralMachineSpec
// meshes & BOM metadata. Detects cylindrical/revolved parts and emits analytic
// CYLINDRICAL_SURFACE, CIRCLE, and exact quadratic rational B_SPLINE_CURVE_WITH_KNOTS
// (NURBS circle arc) representations with planar caps.
// Refuses 2D-only single-view exams (zero guessed 3D).

import type { MachineProfile } from "../data/machines";
import { verifyMeshManifold } from "./exporters";
import { getProceduralMachineSpec } from "./machines";
import { getRealMachineMedia } from "./real-media";
import { canExportStl } from "./reusable-export";
import type { MachinePartDef } from "./webgl-pbr-engine";

export interface StepExportResult {
  filename: string;
  content: string;
  entityCount: number;
  partCount: number;
  nurbsPartsCount: number;
  totalVolumeMm3: number;
  watertightAll: boolean;
}

interface Bounds3 {
  minX: number;
  minY: number;
  minZ: number;
  maxX: number;
  maxY: number;
  maxZ: number;
}

interface PartMeshMetrics {
  signedVolumeMm3: number;
  volumeMm3: number;
  surfaceAreaMm2: number;
  centerOfMass: [number, number, number];
  watertight: boolean;
  outwardNormalsOk: boolean;
  boundaryEdgeCount: number;
  triangleCount: number;
}

interface DetectedCylinder {
  axis: "x" | "y" | "z";
  center: [number, number, number]; // center of the bottom cap
  radiusMm: number;
  heightMm: number;
  radialCv: number;
}

const MIN_SOLID_EXTENT_MM = 0.01;
const SQRT1_2 = 0.7071067812; // cos(45 deg) = exact degree-2 rational NURBS quarter-circle weight

const REVOLVED_NAME_RE =
  /shaft|gear|flywheel|drum|cylind|piston|bearing|bolt|nut|pin|collar|hub|pulley|wheel|pipe|tube|sleeve|bushing|flange|roller|ring|washer|crank|cam|rod|spindle|rotor|disc|disk|cap|plug|screw|stud|rivet|truc|banh\s*rang|banh\s*da|tang|xi\s*lanh|pittong|o\s*lan|bu\s*long|chot|vong\s*dem|bac|buly|ong|con\s*lan|dia|nap/i;

function stepStr(raw: string): string {
  // Keep STEP entity strings strictly printable ASCII with escaped single quotes
  const ascii = raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\x20-\x7e]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return `'${ascii.replace(/'/g, "''")}'`;
}

function fmtNum(n: number): string {
  if (!Number.isFinite(n)) return "0.0";
  const rounded = Math.round(n * 10000) / 10000;
  const s = rounded.toString();
  return s.includes(".") || s.includes("e") || s.includes("E") ? s : `${s}.`;
}

function computePartBoundsMm(part: MachinePartDef): Bounds3 {
  const verts = part.mesh.verts;
  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;

  for (let i = 0; i + 2 < verts.length; i += 6) {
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
    return {
      minX: 0,
      minY: 0,
      minZ: 0,
      maxX: MIN_SOLID_EXTENT_MM,
      maxY: MIN_SOLID_EXTENT_MM,
      maxZ: MIN_SOLID_EXTENT_MM,
    };
  }

  if (maxX - minX < MIN_SOLID_EXTENT_MM) {
    const mid = (minX + maxX) * 0.5;
    minX = mid - MIN_SOLID_EXTENT_MM * 0.5;
    maxX = mid + MIN_SOLID_EXTENT_MM * 0.5;
  }
  if (maxY - minY < MIN_SOLID_EXTENT_MM) {
    const mid = (minY + maxY) * 0.5;
    minY = mid - MIN_SOLID_EXTENT_MM * 0.5;
    maxY = mid + MIN_SOLID_EXTENT_MM * 0.5;
  }
  if (maxZ - minZ < MIN_SOLID_EXTENT_MM) {
    const mid = (minZ + maxZ) * 0.5;
    minZ = mid - MIN_SOLID_EXTENT_MM * 0.5;
    maxZ = mid + MIN_SOLID_EXTENT_MM * 0.5;
  }

  return { minX, minY, minZ, maxX, maxY, maxZ };
}

/**
 * Computes exact signed volume (divergence theorem), surface area, center of mass,
 * and Euler-Poincare half-edge watertightness from a part's interleaved PBR mesh.
 */
function computePartMeshMetrics(part: MachinePartDef): PartMeshMetrics {
  const verts = part.mesh.verts;
  const idx = part.mesh.idx;
  const vertCount = Math.floor(verts.length / 6);
  const packed = new Float64Array(vertCount * 3);
  for (let i = 0; i < vertCount; i++) {
    packed[i * 3] = verts[i * 6]!;
    packed[i * 3 + 1] = verts[i * 6 + 1]!;
    packed[i * 3 + 2] = verts[i * 6 + 2]!;
  }

  const manifold = verifyMeshManifold(Array.from(packed), idx);

  const refX = vertCount > 0 ? packed[0]! : 0;
  const refY = vertCount > 0 ? packed[1]! : 0;
  const refZ = vertCount > 0 ? packed[2]! : 0;

  let surfaceAreaMm2 = 0;
  let volSum6 = 0;
  let comVolX = 0;
  let comVolY = 0;
  let comVolZ = 0;
  let comAreaX = 0;
  let comAreaY = 0;
  let comAreaZ = 0;

  const triCount = Math.floor(idx.length / 3);
  for (let t = 0; t < triCount; t++) {
    const i0 = idx[t * 3]! * 3;
    const i1 = idx[t * 3 + 1]! * 3;
    const i2 = idx[t * 3 + 2]! * 3;
    if (i0 + 2 >= packed.length || i1 + 2 >= packed.length || i2 + 2 >= packed.length) {
      continue;
    }
    const x0 = packed[i0]!;
    const y0 = packed[i0 + 1]!;
    const z0 = packed[i0 + 2]!;
    const x1 = packed[i1]!;
    const y1 = packed[i1 + 1]!;
    const z1 = packed[i1 + 2]!;
    const x2 = packed[i2]!;
    const y2 = packed[i2 + 1]!;
    const z2 = packed[i2 + 2]!;

    // Triangle area via cross product
    const e1x = x1 - x0;
    const e1y = y1 - y0;
    const e1z = z1 - z0;
    const e2x = x2 - x0;
    const e2y = y2 - y0;
    const e2z = z2 - z0;
    const cx = e1y * e2z - e1z * e2y;
    const cy = e1z * e2x - e1x * e2z;
    const cz = e1x * e2y - e1y * e2x;
    const area = 0.5 * Math.hypot(cx, cy, cz);
    surfaceAreaMm2 += area;

    comAreaX += area * ((x0 + x1 + x2) / 3);
    comAreaY += area * ((y0 + y1 + y2) / 3);
    comAreaZ += area * ((z0 + z1 + z2) / 3);

    // Signed tetrahedron volume relative to ref
    const ax = x0 - refX;
    const ay = y0 - refY;
    const az = z0 - refZ;
    const bx = x1 - refX;
    const by = y1 - refY;
    const bz = z1 - refZ;
    const dx = x2 - refX;
    const dy = y2 - refY;
    const dz = z2 - refZ;
    const v6 =
      ax * (by * dz - bz * dy) +
      ay * (bz * dx - bx * dz) +
      az * (bx * dy - by * dx);
    volSum6 += v6;
    comVolX += v6 * ((x0 + x1 + x2 + refX) * 0.25);
    comVolY += v6 * ((y0 + y1 + y2 + refY) * 0.25);
    comVolZ += v6 * ((z0 + z1 + z2 + refZ) * 0.25);
  }

  let centerOfMass: [number, number, number] = [0, 0, 0];
  if (Math.abs(volSum6) > 1e-6) {
    centerOfMass = [comVolX / volSum6, comVolY / volSum6, comVolZ / volSum6];
  } else if (surfaceAreaMm2 > 1e-6) {
    centerOfMass = [
      comAreaX / surfaceAreaMm2,
      comAreaY / surfaceAreaMm2,
      comAreaZ / surfaceAreaMm2,
    ];
  }

  return {
    signedVolumeMm3: manifold.signedVolumeMm3,
    volumeMm3: Math.abs(manifold.signedVolumeMm3),
    surfaceAreaMm2,
    centerOfMass,
    watertight: manifold.watertight,
    outwardNormalsOk: manifold.outwardNormalsOk,
    boundaryEdgeCount: manifold.boundaryEdgeCount,
    triangleCount: manifold.triangleCount,
  };
}

/**
 * Inspects a part's mesh vertex distribution to detect revolved / cylindrical parts
 * (compact radial variance around a principal axis X, Y, or Z with circular cross-section).
 */
function detectCylindricalPart(part: MachinePartDef, bounds: Bounds3): DetectedCylinder | null {
  const verts = part.mesh.verts;
  const vertCount = Math.floor(verts.length / 6);
  if (vertCount < 12) return null;

  const dx = bounds.maxX - bounds.minX;
  const dy = bounds.maxY - bounds.minY;
  const dz = bounds.maxZ - bounds.minZ;
  const cx = (bounds.minX + bounds.maxX) * 0.5;
  const cy = (bounds.minY + bounds.maxY) * 0.5;
  const cz = (bounds.minZ + bounds.maxZ) * 0.5;

  const nameHint = REVOLVED_NAME_RE.test(part.name);
  const axes: ("x" | "y" | "z")[] = ["x", "y", "z"];
  let best: DetectedCylinder | null = null;

  for (const axis of axes) {
    const du = axis === "x" ? dy : dx;
    const dv = axis === "z" ? dy : dz;
    const heightMm = axis === "x" ? dx : axis === "y" ? dy : dz;
    const maxDim = Math.max(du, dv);
    const minDim = Math.min(du, dv);
    if (heightMm < MIN_SOLID_EXTENT_MM || maxDim < MIN_SOLID_EXTENT_MM) continue;

    // Cross-section must be nearly square/circular (not a flat elongated bar)
    const aspect = minDim / maxDim;
    if (aspect < (nameHint ? 0.72 : 0.85)) continue;

    const cu = axis === "x" ? cy : cx;
    const cv = axis === "z" ? cy : cz;

    const radii: number[] = [];
    let maxR = 0;
    const sectors = new Uint8Array(12);

    for (let i = 0; i < vertCount; i++) {
      const x = verts[i * 6]!;
      const y = verts[i * 6 + 1]!;
      const z = verts[i * 6 + 2]!;
      const u = (axis === "x" ? y : x) - cu;
      const v = (axis === "z" ? y : z) - cv;
      const r = Math.hypot(u, v);
      if (r > maxR) maxR = r;
      radii.push(r);
      if (r > 0.25 * maxDim * 0.5) {
        let ang = Math.atan2(v, u);
        if (ang < 0) ang += Math.PI * 2;
        const bin = Math.min(11, Math.floor((ang / (Math.PI * 2)) * 12));
        sectors[bin] = 1;
      }
    }

    if (maxR < MIN_SOLID_EXTENT_MM * 0.5) continue;

    let occupiedSectors = 0;
    for (let b = 0; b < 12; b++) occupiedSectors += sectors[b]!;
    const minSectors = nameHint ? 6 : 8;
    if (occupiedSectors < minSectors) continue;

    // Evaluate radial compactness on the outer rim band (ignores center cap / bore vertices)
    const rimThreshold = maxR * (nameHint ? 0.6 : 0.65);
    let rimCount = 0;
    let rimSum = 0;
    const rimRadii: number[] = [];
    for (let i = 0; i < radii.length; i++) {
      const r = radii[i]!;
      if (r >= rimThreshold) {
        rimCount += 1;
        rimSum += r;
        rimRadii.push(r);
      }
    }
    if (rimCount < 8) continue;

    const rMean = rimSum / rimCount;
    if (rMean <= MIN_SOLID_EXTENT_MM * 0.25) continue;
    let varSum = 0;
    for (let i = 0; i < rimRadii.length; i++) {
      const d = rimRadii[i]! - rMean;
      varSum += d * d;
    }
    const rStd = Math.sqrt(varSum / rimCount);
    const radialCv = rStd / rMean;

    const maxCv = nameHint ? 0.2 : 0.08;
    if (radialCv > maxCv) continue;

    // Reject square boxes with densely sampled edges when there is no name hint
    if (!nameHint && maxR / rMean > 1.15) continue;

    const center: [number, number, number] =
      axis === "x"
        ? [bounds.minX, cy, cz]
        : axis === "y"
          ? [cx, bounds.minY, cz]
          : [cx, cy, bounds.minZ];

    if (
      !best ||
      radialCv < best.radialCv - 1e-4 ||
      (Math.abs(radialCv - best.radialCv) <= 1e-4 && heightMm > best.heightMm)
    ) {
      best = { axis, center, radiusMm: rMean, heightMm, radialCv };
    }
  }

  return best;
}

class StepBuilder {
  private nextId = 1;
  private lines: string[] = [];

  add(entity: string): number {
    const id = this.nextId++;
    this.lines.push(`#${id}=${entity};`);
    return id;
  }

  get entityCount(): number {
    return this.nextId - 1;
  }

  get body(): string {
    return this.lines.join("\n");
  }
}

function addAxis2Placement3d(
  b: StepBuilder,
  label: string,
  origin: [number, number, number],
  axis: [number, number, number],
  refDir: [number, number, number],
): number {
  const pt = b.add(
    `CARTESIAN_POINT(${stepStr(label)},(${fmtNum(origin[0])},${fmtNum(origin[1])},${fmtNum(origin[2])}))`,
  );
  const zDir = b.add(
    `DIRECTION(${stepStr(label)},(${fmtNum(axis[0])},${fmtNum(axis[1])},${fmtNum(axis[2])}))`,
  );
  const xDir = b.add(
    `DIRECTION(${stepStr(label)},(${fmtNum(refDir[0])},${fmtNum(refDir[1])},${fmtNum(refDir[2])}))`,
  );
  return b.add(`AXIS2_PLACEMENT_3D(${stepStr(label)},#${pt},#${zDir},#${xDir})`);
}

function addDescriptiveProperty(
  b: StepBuilder,
  targetShapeId: number,
  name: string,
  description: string,
  geomCtxId: number,
): void {
  const itemId = b.add(`DESCRIPTIVE_REPRESENTATION_ITEM(${stepStr(name)},${stepStr(description)})`);
  const repId = b.add(`REPRESENTATION(${stepStr(name)},(#${itemId}),#${geomCtxId})`);
  const propId = b.add(`PROPERTY_DEFINITION(${stepStr(name)},${stepStr(description)},#${targetShapeId})`);
  b.add(`PROPERTY_DEFINITION_REPRESENTATION(#${propId},#${repId})`);
}

/**
 * Emits an exact quadratic rational NURBS semicircular arc (2 spans of 90 deg,
 * degree 2, 5 control points, weights [1, sqrt(2)/2, 1, sqrt(2)/2, 1],
 * knot multiplicities [3, 2, 3], knots [0, 0.5, 1]) in ISO 10303-21 syntax.
 */
function addRationalNurbsSemicircle(
  b: StepBuilder,
  label: string,
  pts: [
    [number, number, number],
    [number, number, number],
    [number, number, number],
    [number, number, number],
    [number, number, number],
  ],
): number {
  const cpIds = pts.map((p, i) =>
    b.add(`CARTESIAN_POINT(${stepStr(`${label}_CP${i}`)},(${fmtNum(p[0])},${fmtNum(p[1])},${fmtNum(p[2])}))`),
  );
  const cpList = cpIds.map((id) => `#${id}`).join(",");
  return b.add(
    `(BOUNDED_CURVE()B_SPLINE_CURVE(2,(${cpList}),.UNSPECIFIED.,.F.,.F.)B_SPLINE_CURVE_WITH_KNOTS((3,2,3),(0.,0.5,1.),.UNSPECIFIED.)CURVE()GEOMETRIC_REPRESENTATION_ITEM()RATIONAL_B_SPLINE_CURVE((1.,${SQRT1_2},1.,${SQRT1_2},1.))REPRESENTATION_ITEM(${stepStr(label)}))`,
  );
}

/**
 * Emits a watertight analytic cylindrical MANIFOLD_SOLID_BREP using:
 * - CYLINDRICAL_SURFACE (2 cylindrical half-faces)
 * - CIRCLE (analytic rim references)
 * - Exact quadratic rational B_SPLINE_CURVE_WITH_KNOTS (4 NURBS semicircular arcs)
 * - Top & bottom PLANE caps
 * Topology check: V=4, E=6, F=4 -> V-E+F = 2 (each edge used exactly once .T. and once .F.).
 */
function addCylindricalNurbsManifoldSolidBrep(
  b: StepBuilder,
  partName: string,
  cyl: DetectedCylinder,
): number {
  const { axis, center, radiusMm: r, heightMm: h } = cyl;

  // Orthonormal basis (u, v, w) where w is the cylinder axis
  const w: [number, number, number] =
    axis === "x" ? [1, 0, 0] : axis === "y" ? [0, 1, 0] : [0, 0, 1];
  const u: [number, number, number] =
    axis === "x" ? [0, 1, 0] : axis === "y" ? [0, 0, 1] : [1, 0, 0];
  const v: [number, number, number] =
    axis === "x" ? [0, 0, 1] : axis === "y" ? [1, 0, 0] : [0, 1, 0];

  const pt = (cu: number, cv: number, cw: number): [number, number, number] => [
    center[0] + u[0] * cu + v[0] * cv + w[0] * cw,
    center[1] + u[1] * cu + v[1] * cv + w[1] * cw,
    center[2] + u[2] * cu + v[2] * cv + w[2] * cw,
  ];

  const topOrigin = pt(0, 0, h);
  const botFrame = addAxis2Placement3d(b, `${partName}_BotFrame`, center, w, u);
  const topFrame = addAxis2Placement3d(b, `${partName}_TopFrame`, topOrigin, w, u);

  // Analytic surface & circle entities
  const cylSurface = b.add(`CYLINDRICAL_SURFACE(${stepStr(`${partName}_Cyl`)},#${botFrame},${fmtNum(r)})`);
  const botPlane = b.add(`PLANE(${stepStr(`${partName}_BotPlane`)},#${botFrame})`);
  const topPlane = b.add(`PLANE(${stepStr(`${partName}_TopPlane`)},#${topFrame})`);
  b.add(`CIRCLE(${stepStr(`${partName}_BotCircle`)},#${botFrame},${fmtNum(r)})`);
  b.add(`CIRCLE(${stepStr(`${partName}_TopCircle`)},#${topFrame},${fmtNum(r)})`);

  // 4 vertices at (+r,0) and (-r,0) on bottom (cw=0) and top (cw=h)
  const bot0Pt = pt(r, 0, 0);
  const bot1Pt = pt(-r, 0, 0);
  const top0Pt = pt(r, 0, h);
  const top1Pt = pt(-r, 0, h);

  const vBot0 = b.add(`VERTEX_POINT('VB0',#${b.add(`CARTESIAN_POINT('',(${fmtNum(bot0Pt[0])},${fmtNum(bot0Pt[1])},${fmtNum(bot0Pt[2])}))`)})`);
  const vBot1 = b.add(`VERTEX_POINT('VB1',#${b.add(`CARTESIAN_POINT('',(${fmtNum(bot1Pt[0])},${fmtNum(bot1Pt[1])},${fmtNum(bot1Pt[2])}))`)})`);
  const vTop0 = b.add(`VERTEX_POINT('VT0',#${b.add(`CARTESIAN_POINT('',(${fmtNum(top0Pt[0])},${fmtNum(top0Pt[1])},${fmtNum(top0Pt[2])}))`)})`);
  const vTop1 = b.add(`VERTEX_POINT('VT1',#${b.add(`CARTESIAN_POINT('',(${fmtNum(top1Pt[0])},${fmtNum(top1Pt[1])},${fmtNum(top1Pt[2])}))`)})`);

  // 4 exact quadratic rational NURBS semicircular arcs
  const arcBotFront = addRationalNurbsSemicircle(b, "NURBS_BotFront", [
    pt(r, 0, 0),
    pt(r, r, 0),
    pt(0, r, 0),
    pt(-r, r, 0),
    pt(-r, 0, 0),
  ]);
  const arcBotBack = addRationalNurbsSemicircle(b, "NURBS_BotBack", [
    pt(-r, 0, 0),
    pt(-r, -r, 0),
    pt(0, -r, 0),
    pt(r, -r, 0),
    pt(r, 0, 0),
  ]);
  const arcTopFront = addRationalNurbsSemicircle(b, "NURBS_TopFront", [
    pt(r, 0, h),
    pt(r, r, h),
    pt(0, r, h),
    pt(-r, r, h),
    pt(-r, 0, h),
  ]);
  const arcTopBack = addRationalNurbsSemicircle(b, "NURBS_TopBack", [
    pt(-r, 0, h),
    pt(-r, -r, h),
    pt(0, -r, h),
    pt(r, -r, h),
    pt(r, 0, h),
  ]);

  // 2 longitudinal seam lines
  const wDir = b.add(`DIRECTION('',(${fmtNum(w[0])},${fmtNum(w[1])},${fmtNum(w[2])}))`);
  const seamVec = b.add(`VECTOR('',#${wDir},${fmtNum(h)})`);
  const seamLine0 = b.add(`LINE('Seam0',#${b.add(`CARTESIAN_POINT('',(${fmtNum(bot0Pt[0])},${fmtNum(bot0Pt[1])},${fmtNum(bot0Pt[2])}))`)},#${seamVec})`);
  const seamLine1 = b.add(`LINE('Seam1',#${b.add(`CARTESIAN_POINT('',(${fmtNum(bot1Pt[0])},${fmtNum(bot1Pt[1])},${fmtNum(bot1Pt[2])}))`)},#${seamVec})`);

  // 6 edge curves
  const e0 = b.add(`EDGE_CURVE('E_BotFront',#${vBot0},#${vBot1},#${arcBotFront},.T.)`);
  const e1 = b.add(`EDGE_CURVE('E_BotBack',#${vBot1},#${vBot0},#${arcBotBack},.T.)`);
  const e2 = b.add(`EDGE_CURVE('E_TopFront',#${vTop0},#${vTop1},#${arcTopFront},.T.)`);
  const e3 = b.add(`EDGE_CURVE('E_TopBack',#${vTop1},#${vTop0},#${arcTopBack},.T.)`);
  const e4 = b.add(`EDGE_CURVE('E_Seam0',#${vBot0},#${vTop0},#${seamLine0},.T.)`);
  const e5 = b.add(`EDGE_CURVE('E_Seam1',#${vBot1},#${vTop1},#${seamLine1},.T.)`);

  const addFace = (
    label: string,
    surfaceId: number,
    sameSense: boolean,
    loop: [number, boolean][],
  ): number => {
    const oriented = loop.map(([eid, sense]) =>
      b.add(`ORIENTED_EDGE('',*,*,#${eid},${sense ? ".T." : ".F."})`),
    );
    const loopId = b.add(`EDGE_LOOP('',(${oriented.map((id) => `#${id}`).join(",")}))`);
    const boundId = b.add(`FACE_OUTER_BOUND('',#${loopId},.T.)`);
    return b.add(`ADVANCED_FACE(${stepStr(label)},(#${boundId}),#${surfaceId},${sameSense ? ".T." : ".F."})`);
  };

  // Every edge paired exactly once .T. and once .F. (Euler V-E+F = 4-6+4 = 2)
  const fBot = addFace("BottomCap", botPlane, false, [
    [e1, false],
    [e0, false],
  ]);
  const fTop = addFace("TopCap", topPlane, true, [
    [e2, true],
    [e3, true],
  ]);
  const fCylFront = addFace("CylFront", cylSurface, true, [
    [e0, true],
    [e5, true],
    [e2, false],
    [e4, false],
  ]);
  const fCylBack = addFace("CylBack", cylSurface, true, [
    [e1, true],
    [e4, true],
    [e3, false],
    [e5, false],
  ]);

  const shellId = b.add(
    `CLOSED_SHELL(${stepStr(partName)},(#${fBot},#${fTop},#${fCylFront},#${fCylBack}))`,
  );
  return b.add(`MANIFOLD_SOLID_BREP(${stepStr(partName)},#${shellId})`);
}

/**
 * Emits a watertight 6-face rectangular MANIFOLD_SOLID_BREP derived strictly
 * from a part's exact mesh bounding box in millimeters.
 */
function addBoxManifoldSolidBrep(b: StepBuilder, partName: string, bounds: Bounds3): number {
  const { minX, minY, minZ, maxX, maxY, maxZ } = bounds;
  const corners: [number, number, number][] = [
    [minX, minY, minZ], // 0
    [maxX, minY, minZ], // 1
    [maxX, maxY, minZ], // 2
    [minX, maxY, minZ], // 3
    [minX, minY, maxZ], // 4
    [maxX, minY, maxZ], // 5
    [maxX, maxY, maxZ], // 6
    [minX, maxY, maxZ], // 7
  ];

  const vtxIds = corners.map((c, idx) => {
    const pt = b.add(`CARTESIAN_POINT('',(${fmtNum(c[0])},${fmtNum(c[1])},${fmtNum(c[2])}))`);
    return b.add(`VERTEX_POINT('V${idx}',#${pt})`);
  });

  // 12 directed edges between corner indices
  const edgeDefs: [number, number][] = [
    [0, 1], // 0 bottom front
    [1, 2], // 1 bottom right
    [2, 3], // 2 bottom back
    [3, 0], // 3 bottom left
    [4, 5], // 4 top front
    [5, 6], // 5 top right
    [6, 7], // 6 top back
    [7, 4], // 7 top left
    [0, 4], // 8 vertical 0-4
    [1, 5], // 9 vertical 1-5
    [2, 6], // 10 vertical 2-6
    [3, 7], // 11 vertical 3-7
  ];

  const edgeIds = edgeDefs.map(([i0, i1], idx) => {
    const p0 = corners[i0]!;
    const p1 = corners[i1]!;
    const dx = p1[0] - p0[0];
    const dy = p1[1] - p0[1];
    const dz = p1[2] - p0[2];
    const len = Math.hypot(dx, dy, dz) || 1;
    const dir = b.add(`DIRECTION('',(${fmtNum(dx / len)},${fmtNum(dy / len)},${fmtNum(dz / len)}))`);
    const vec = b.add(`VECTOR('',#${dir},${fmtNum(len)})`);
    const lp = b.add(`CARTESIAN_POINT('',(${fmtNum(p0[0])},${fmtNum(p0[1])},${fmtNum(p0[2])}))`);
    const line = b.add(`LINE('',#${lp},#${vec})`);
    return b.add(`EDGE_CURVE('E${idx}',#${vtxIds[i0]!},#${vtxIds[i1]!},#${line},.T.)`);
  });

  // 6 outward-oriented faces: [edgeIndex, sameSense]
  const faces: {
    label: string;
    origin: [number, number, number];
    normal: [number, number, number];
    refDir: [number, number, number];
    loop: [number, boolean][];
  }[] = [
    {
      label: "Bottom",
      origin: [minX, minY, minZ],
      normal: [0, 0, -1],
      refDir: [1, 0, 0],
      loop: [
        [3, false],
        [2, false],
        [1, false],
        [0, false],
      ],
    },
    {
      label: "Top",
      origin: [minX, minY, maxZ],
      normal: [0, 0, 1],
      refDir: [1, 0, 0],
      loop: [
        [4, true],
        [5, true],
        [6, true],
        [7, true],
      ],
    },
    {
      label: "Front",
      origin: [minX, minY, minZ],
      normal: [0, -1, 0],
      refDir: [1, 0, 0],
      loop: [
        [0, true],
        [9, true],
        [4, false],
        [8, false],
      ],
    },
    {
      label: "Back",
      origin: [maxX, maxY, minZ],
      normal: [0, 1, 0],
      refDir: [-1, 0, 0],
      loop: [
        [2, true],
        [11, true],
        [6, false],
        [10, false],
      ],
    },
    {
      label: "Left",
      origin: [minX, maxY, minZ],
      normal: [-1, 0, 0],
      refDir: [0, -1, 0],
      loop: [
        [3, true],
        [8, true],
        [7, false],
        [11, false],
      ],
    },
    {
      label: "Right",
      origin: [maxX, minY, minZ],
      normal: [1, 0, 0],
      refDir: [0, 1, 0],
      loop: [
        [1, true],
        [10, true],
        [5, false],
        [9, false],
      ],
    },
  ];

  const faceIds = faces.map((f) => {
    const oriented = f.loop.map(([edgeIdx, sense]) =>
      b.add(`ORIENTED_EDGE('',*,*,#${edgeIds[edgeIdx]!},${sense ? ".T." : ".F."})`),
    );
    const loopId = b.add(`EDGE_LOOP('',(${oriented.map((id) => `#${id}`).join(",")}))`);
    const boundId = b.add(`FACE_OUTER_BOUND('',#${loopId},.T.)`);
    const axId = addAxis2Placement3d(b, f.label, f.origin, f.normal, f.refDir);
    const planeId = b.add(`PLANE('',#${axId})`);
    return b.add(`ADVANCED_FACE(${stepStr(f.label)},(#${boundId}),#${planeId},.T.)`);
  });

  const shellId = b.add(`CLOSED_SHELL(${stepStr(partName)},(${faceIds.map((id) => `#${id}`).join(",")}))`);
  return b.add(`MANIFOLD_SOLID_BREP(${stepStr(partName)},#${shellId})`);
}

/**
 * Returns true only for machines with verified multi-view 3D geometry.
 * Strictly returns false for all 2D-Only single-view exams via `canExportStl`.
 */
export function canExportStep(slug: string): boolean {
  return canExportStl(slug);
}

/**
 * Generates a parseable ISO 10303-21 STEP AP214 (`AUTOMOTIVE_DESIGN`) multi-part
 * assembly file from a verified ProceduralMachineSpec. Returns null for 2D-Only
 * exams or unknown slugs (zero guessed geometry).
 */
export function generateProceduralStepAp214(profile: MachineProfile): StepExportResult | null {
  if (!canExportStep(profile.slug)) return null;
  const media = getRealMachineMedia(profile.slug);
  const spec = getProceduralMachineSpec(media?.proceduralWebgl);
  if (!spec) return null;

  const parts = spec.buildParts();
  const safeSlug = profile.slug.replace(/[^a-zA-Z0-9_-]/g, "-");
  const filename = `${safeSlug}.step`;
  const timestamp = new Date().toISOString().replace(/\.\d{3}Z$/, "");

  const b = new StepBuilder();

  // Application & mechanical context
  const appCtx = b.add(`APPLICATION_CONTEXT('core data for automotive mechanical design processes')`);
  b.add(`APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2000,#${appCtx})`);
  const prodCtx = b.add(`PRODUCT_CONTEXT('',#${appCtx},'mechanical')`);
  const designCtx = b.add(`PRODUCT_DEFINITION_CONTEXT('part definition',#${appCtx},'design')`);

  // SI mm / radian / steradian geometric representation context
  const lenUnit = b.add(`(LENGTH_UNIT()NAMED_UNIT(*)SI_UNIT(.MILLI.,.METRE.))`);
  const angUnit = b.add(`(NAMED_UNIT(*)PLANE_ANGLE_UNIT()SI_UNIT($,.RADIAN.))`);
  const solidAngUnit = b.add(`(NAMED_UNIT(*)SI_UNIT($,.STERADIAN.)SOLID_ANGLE_UNIT())`);
  const uncertainty = b.add(
    `UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-04),#${lenUnit},'distance_accuracy_value','confusion accuracy')`,
  );
  const geomCtx = b.add(
    `(GEOMETRIC_REPRESENTATION_CONTEXT(3)GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((#${uncertainty}))GLOBAL_UNIT_ASSIGNED_CONTEXT((#${lenUnit},#${angUnit},#${solidAngUnit}))REPRESENTATION_CONTEXT('Context #1','3D Context with UNIT and UNCERTAINTY'))`,
  );

  // Top-level assembly product & shape representation
  const asmProd = b.add(
    `PRODUCT(${stepStr(profile.slug)},${stepStr(profile.title)},${stepStr(`Archee AP214 Assembly - ${spec.nameEn}`)},(#${prodCtx}))`,
  );
  const asmForm = b.add(`PRODUCT_DEFINITION_FORMATION('1',${stepStr(profile.sourceFormat)},#${asmProd})`);
  const asmDef = b.add(`PRODUCT_DEFINITION('design',${stepStr(profile.slug)},#${asmForm},#${designCtx})`);
  const asmProdShape = b.add(`PRODUCT_DEFINITION_SHAPE('',${stepStr(profile.title)},#${asmDef})`);
  const asmOrigin = addAxis2Placement3d(b, "AssemblyOrigin", [0, 0, 0], [0, 0, 1], [1, 0, 0]);
  const asmShapeRep = b.add(`SHAPE_REPRESENTATION(${stepStr(profile.slug)},(#${asmOrigin}),#${geomCtx})`);
  b.add(`SHAPE_DEFINITION_REPRESENTATION(#${asmProdShape},#${asmShapeRep})`);

  const bomLabels = new Set(profile.bom.map((row) => row.part));

  let nurbsPartsCount = 0;
  let totalVolumeMm3 = 0;
  let watertightAll = parts.length > 0;

  parts.forEach((part, idx) => {
    const partIdCode = `${safeSlug}-P${String(idx + 1).padStart(3, "0")}`;
    const desc = bomLabels.has(part.name)
      ? `${part.name} [${part.mat}, BOM-linked]`
      : `${part.name} [${part.mat}]`;

    const prod = b.add(`PRODUCT(${stepStr(partIdCode)},${stepStr(part.name)},${stepStr(desc)},(#${prodCtx}))`);
    const form = b.add(`PRODUCT_DEFINITION_FORMATION('1',${stepStr(part.mat)},#${prod})`);
    const def = b.add(`PRODUCT_DEFINITION('design',${stepStr(partIdCode)},#${form},#${designCtx})`);
    const prodShape = b.add(`PRODUCT_DEFINITION_SHAPE('',${stepStr(part.name)},#${def})`);

    const bounds = computePartBoundsMm(part);
    const metrics = computePartMeshMetrics(part);
    totalVolumeMm3 += metrics.volumeMm3;
    if (!metrics.watertight) {
      watertightAll = false;
    }

    const cyl = detectCylindricalPart(part, bounds);
    let solidId: number;
    let reprKind: string;
    if (cyl) {
      nurbsPartsCount += 1;
      solidId = addCylindricalNurbsManifoldSolidBrep(b, part.name, cyl);
      reprKind = `analytic_cylinder_nurbs axis=${cyl.axis} r=${fmtNum(cyl.radiusMm)}mm h=${fmtNum(cyl.heightMm)}mm cv=${fmtNum(cyl.radialCv)}`;
    } else {
      solidId = addBoxManifoldSolidBrep(b, part.name, bounds);
      reprKind = "prismatic_box_brep";
    }

    // Embed physical & Euler-Poincare manifold metadata as DESCRIPTIVE_REPRESENTATION_ITEM
    addDescriptiveProperty(
      b,
      prodShape,
      "volume_mm3",
      `${fmtNum(metrics.volumeMm3)} (signed=${fmtNum(metrics.signedVolumeMm3)})`,
      geomCtx,
    );
    addDescriptiveProperty(
      b,
      prodShape,
      "surface_area_mm2",
      fmtNum(metrics.surfaceAreaMm2),
      geomCtx,
    );
    addDescriptiveProperty(
      b,
      prodShape,
      "center_of_mass_mm",
      `(${fmtNum(metrics.centerOfMass[0])},${fmtNum(metrics.centerOfMass[1])},${fmtNum(metrics.centerOfMass[2])})`,
      geomCtx,
    );
    addDescriptiveProperty(
      b,
      prodShape,
      "manifold_status",
      `watertight=${metrics.watertight}; outward_normals=${metrics.outwardNormalsOk}; boundary_edges=${metrics.boundaryEdgeCount}; triangles=${metrics.triangleCount}; repr=${reprKind}`,
      geomCtx,
    );

    const partOrigin = addAxis2Placement3d(b, `${partIdCode}-Origin`, [0, 0, 0], [0, 0, 1], [1, 0, 0]);
    const partShapeRep = b.add(`SHAPE_REPRESENTATION(${stepStr(part.name)},(#${partOrigin}),#${geomCtx})`);
    const advBrepRep = b.add(
      `ADVANCED_BREP_SHAPE_REPRESENTATION(${stepStr(part.name)},(#${solidId},#${partOrigin}),#${geomCtx})`,
    );
    b.add(`SHAPE_DEFINITION_REPRESENTATION(#${prodShape},#${partShapeRep})`);
    b.add(`SHAPE_REPRESENTATION_RELATIONSHIP('None',${stepStr(part.name)},#${partShapeRep},#${advBrepRep})`);

    // Link part into top-level assembly via NEXT_ASSEMBLY_USAGE_OCCURRENCE
    const usage = b.add(
      `NEXT_ASSEMBLY_USAGE_OCCURRENCE(${stepStr(partIdCode)},${stepStr(part.name)},'',#${asmDef},#${def},$)`,
    );
    const usageShape = b.add(`PRODUCT_DEFINITION_SHAPE('',${stepStr(partIdCode)},#${usage})`);
    const xform = b.add(`ITEM_DEFINED_TRANSFORMATION('','',#${partOrigin},#${asmOrigin})`);
    const rel = b.add(
      `(REPRESENTATION_RELATIONSHIP('','',#${partShapeRep},#${asmShapeRep})REPRESENTATION_RELATIONSHIP_WITH_TRANSFORMATION(#${xform})SHAPE_REPRESENTATION_RELATIONSHIP())`,
    );
    b.add(`CONTEXT_DEPENDENT_SHAPE_REPRESENTATION(#${rel},#${usageShape})`);
  });

  // Top-level assembly summary descriptive metadata
  addDescriptiveProperty(
    b,
    asmProdShape,
    "assembly_summary",
    `parts=${parts.length}; nurbs_cylindrical_parts=${nurbsPartsCount}; total_volume_mm3=${fmtNum(totalVolumeMm3)}; watertight_all=${watertightAll}`,
    geomCtx,
  );

  const header = [
    "ISO-10303-21;",
    "HEADER;",
    `FILE_DESCRIPTION(('Archee Anything Multi-Part B-Rep Assembly (${parts.length} parts, ${nurbsPartsCount} NURBS/cylindrical, units: mm, watertight_all=${watertightAll})'),'2;1');`,
    `FILE_NAME(${stepStr(filename)},${stepStr(timestamp)},('Archee Anything'),('Archee Engineering'),'archee-step-brep-export/v2-nurbs','Archee AP214 Generator','');`,
    "FILE_SCHEMA(('AUTOMOTIVE_DESIGN'));",
    "ENDSEC;",
    "DATA;",
  ].join("\n");

  const content = `${header}\n${b.body}\nENDSEC;\nEND-ISO-10303-21;\n`;

  return {
    filename,
    content,
    entityCount: b.entityCount,
    partCount: parts.length,
    nurbsPartsCount,
    totalVolumeMm3,
    watertightAll,
  };
}
