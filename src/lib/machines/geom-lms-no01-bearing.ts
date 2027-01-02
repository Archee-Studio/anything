// ME Lab ME2089 HK242 — Đề No.01 (17/05/2025)
// Shaft, Deep-Groove Ball Bearing 206 & Spur Gear (m=4, Z=25) Pillow-Block Assembly
// Exact 1:1 millimeter coordinates derived from D:/De5_PA1/GiaiDe_ME2089_No01/nguon/ve.py
// Coordinate frame:
//   X = shaft axis (+X toward gear & M14 locknut)
//   Y = vertical axis (base foot bottom flush on bench at y = -76 mm)
//   Z = front/back axis (+Z toward viewer; cutPlaneAxis = "z" at z = 0 reveals exact exam cross-section)

import {
  mat4Identity,
  mat4PivotRotX,
  PbrMeshBuilder,
  type DynamicTransformMap,
  type MachinePartDef,
  type ProceduralMachineSpec,
  type Vec3,
} from "../webgl-pbr-engine";

// ── Geometry helpers (mm space, outward CCW winding) ─────────────────────────

/** 2D circular arc points in [x, r] plane from angle a0Deg to a1Deg. */
function arcXR(cx: number, cr: number, rad: number, a0Deg: number, a1Deg: number, n = 8): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const a = ((a0Deg + ((a1Deg - a0Deg) * i) / n) * Math.PI) / 180;
    pts.push([cx + rad * Math.cos(a), cr + rad * Math.sin(a)]);
  }
  return pts;
}

/**
 * Revolves a closed 2D cross-section polygon `[x, r][]` (wound CCW in the (X, R) half-plane)
 * around the X axis. Each edge uses exact analytical outward surface normals verified
 * automatically by PbrMeshBuilder.addQuad.
 */
function addLatheX(
  mesh: PbrMeshBuilder,
  profile: [number, number][],
  segs = 48,
  cy = 0,
  cz = 0,
): void {
  const nPts = profile.length;
  if (nPts < 3) return;
  const nSeg = Math.max(12, Math.round(segs));

  // Compute signed area in (x, r) plane to determine outward normal orientation
  let signedArea = 0;
  for (let i = 0; i < nPts; i++) {
    const a = profile[i]!;
    const b = profile[(i + 1) % nPts]!;
    signedArea += a[0] * b[1] - b[0] * a[1];
  }
  const sign = signedArea >= 0 ? 1 : -1;

  for (let i = 0; i < nPts; i++) {
    const [x0, r0] = profile[i]!;
    const [x1, r1] = profile[(i + 1) % nPts]!;
    const dx = x1 - x0;
    const dr = r1 - r0;
    const segLen = Math.hypot(dx, dr);
    if (segLen < 1e-5) continue;

    // Outward 2D normal in (x, r) plane: for CCW polygon, right-hand normal is (dr, -dx)
    const nx = (sign * dr) / segLen;
    const nr = (sign * -dx) / segLen;

    for (let s = 0; s < nSeg; s++) {
      const a0 = (s / nSeg) * Math.PI * 2;
      const a1 = ((s + 1) / nSeg) * Math.PI * 2;
      const c0 = Math.cos(a0);
      const s0 = Math.sin(a0);
      const c1 = Math.cos(a1);
      const s1 = Math.sin(a1);

      const n0: Vec3 = [nx, nr * c0, nr * s0];
      const n1: Vec3 = [nx, nr * c1, nr * s1];

      const p00: Vec3 = [x0, cy + r0 * c0, cz + r0 * s0];
      const p10: Vec3 = [x1, cy + r1 * c0, cz + r1 * s0];
      const p11: Vec3 = [x1, cy + r1 * c1, cz + r1 * s1];
      const p01: Vec3 = [x0, cy + r0 * c1, cz + r0 * s1];

      if (r0 < 1e-4 && r1 < 1e-4) continue;
      if (r0 < 1e-4) {
        mesh.addTri(p00, p10, p11, n0, n0, n1);
      } else if (r1 < 1e-4) {
        mesh.addTri(p00, p10, p01, n0, n1, n1);
      } else {
        mesh.addQuad(p00, p10, p11, p01, n0, n0, n1, n1);
      }
    }
  }
}

/** Add a smooth UV sphere for ball bearing 206 rolling elements. */
function addSphere(mesh: PbrMeshBuilder, cx: number, cy: number, cz: number, r: number, stacks = 10, slices = 14): void {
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
      const n00: Vec3 = [cp0 * Math.cos(th0), sp0, cp0 * Math.sin(th0)];
      const n10: Vec3 = [cp0 * Math.cos(th1), sp0, cp0 * Math.sin(th1)];
      const n11: Vec3 = [cp1 * Math.cos(th1), sp1, cp1 * Math.sin(th1)];
      const n01: Vec3 = [cp1 * Math.cos(th0), sp1, cp1 * Math.sin(th0)];
      mesh.addQuad(
        [cx + n00[0] * r, cy + n00[1] * r, cz + n00[2] * r],
        [cx + n10[0] * r, cy + n10[1] * r, cz + n10[2] * r],
        [cx + n11[0] * r, cy + n11[1] * r, cz + n11[2] * r],
        [cx + n01[0] * r, cy + n01[1] * r, cz + n01[2] * r],
        n00, n10, n11, n01,
      );
    }
  }
}

/** Add a torus ring around the X axis (used for the oil-seal garter spring). */
function addTorusX(
  mesh: PbrMeshBuilder,
  cx: number,
  majorR: number,
  minorR: number,
  uSegs = 40,
  vSegs = 12,
): void {
  for (let i = 0; i < uSegs; i++) {
    const u0 = (i / uSegs) * Math.PI * 2;
    const u1 = ((i + 1) / uSegs) * Math.PI * 2;
    const cu0 = Math.cos(u0);
    const su0 = Math.sin(u0);
    const cu1 = Math.cos(u1);
    const su1 = Math.sin(u1);
    for (let j = 0; j < vSegs; j++) {
      const v0 = (j / vSegs) * Math.PI * 2;
      const v1 = ((j + 1) / vSegs) * Math.PI * 2;
      const cv0 = Math.cos(v0);
      const sv0 = Math.sin(v0);
      const cv1 = Math.cos(v1);
      const sv1 = Math.sin(v1);

      const pt = (cu: number, su: number, cv: number, sv: number): Vec3 => {
        const rr = majorR + minorR * cv;
        return [cx + minorR * sv, rr * cu, rr * su];
      };
      const nrm = (cu: number, su: number, cv: number, sv: number): Vec3 => [sv, cv * cu, cv * su];

      mesh.addQuad(
        pt(cu0, su0, cv0, sv0),
        pt(cu1, su1, cv0, sv0),
        pt(cu1, su1, cv1, sv1),
        pt(cu0, su0, cv1, sv1),
        nrm(cu0, su0, cv0, sv0),
        nrm(cu1, su1, cv0, sv0),
        nrm(cu1, su1, cv1, sv1),
        nrm(cu0, su0, cv1, sv1),
      );
    }
  }
}

/** Add a split spring lock washer along the X axis with a visible diagonal gap. */
function addSplitWasherX(
  mesh: PbrMeshBuilder,
  x0: number,
  x1: number,
  rIn: number,
  rOut: number,
  cy = 0,
  cz = 0,
  segs = 32,
): void {
  const gapRad = 0.24;
  const startA = gapRad * 0.5;
  const spanA = Math.PI * 2 - gapRad;

  for (let i = 0; i < segs; i++) {
    const a0 = startA + (i / segs) * spanA;
    const a1 = startA + ((i + 1) / segs) * spanA;
    const c0 = Math.cos(a0);
    const s0 = Math.sin(a0);
    const c1 = Math.cos(a1);
    const s1 = Math.sin(a1);

    // Subtle helical spring pitch across the split
    const t0 = i / segs - 0.5;
    const t1 = (i + 1) / segs - 0.5;
    const shift = Math.min(0.45, (x1 - x0) * 0.22);
    const x0a = x0 + t0 * shift;
    const x1a = x1 + t0 * shift;
    const x0b = x0 + t1 * shift;
    const x1b = x1 + t1 * shift;

    // Outer wall
    mesh.addQuad(
      [x0a, cy + rOut * c0, cz + rOut * s0],
      [x1a, cy + rOut * c0, cz + rOut * s0],
      [x1b, cy + rOut * c1, cz + rOut * s1],
      [x0b, cy + rOut * c1, cz + rOut * s1],
      [0, c0, s0], [0, c0, s0], [0, c1, s1], [0, c1, s1],
    );
    // Inner wall
    mesh.addQuad(
      [x1a, cy + rIn * c0, cz + rIn * s0],
      [x0a, cy + rIn * c0, cz + rIn * s0],
      [x0b, cy + rIn * c1, cz + rIn * s1],
      [x1b, cy + rIn * c1, cz + rIn * s1],
      [0, -c0, -s0], [0, -c0, -s0], [0, -c1, -s1], [0, -c1, -s1],
    );
    // +X face
    mesh.addQuad(
      [x1a, cy + rIn * c0, cz + rIn * s0],
      [x1a, cy + rOut * c0, cz + rOut * s0],
      [x1b, cy + rOut * c1, cz + rOut * s1],
      [x1b, cy + rIn * c1, cz + rIn * s1],
      [1, 0, 0], [1, 0, 0], [1, 0, 0], [1, 0, 0],
    );
    // -X face
    mesh.addQuad(
      [x0a, cy + rOut * c0, cz + rOut * s0],
      [x0a, cy + rIn * c0, cz + rIn * s0],
      [x0b, cy + rIn * c1, cz + rIn * s1],
      [x0b, cy + rOut * c1, cz + rOut * s1],
      [-1, 0, 0], [-1, 0, 0], [-1, 0, 0], [-1, 0, 0],
    );

    if (i === 0) {
      mesh.addQuad(
        [x0a, cy + rIn * c0, cz + rIn * s0],
        [x0a, cy + rOut * c0, cz + rOut * s0],
        [x1a, cy + rOut * c0, cz + rOut * s0],
        [x1a, cy + rIn * c0, cz + rIn * s0],
        [0, s0, -c0], [0, s0, -c0], [0, s0, -c0], [0, s0, -c0],
      );
    }
    if (i === segs - 1) {
      mesh.addQuad(
        [x1b, cy + rIn * c1, cz + rIn * s1],
        [x1b, cy + rOut * c1, cz + rOut * s1],
        [x0b, cy + rOut * c1, cz + rOut * s1],
        [x0b, cy + rIn * c1, cz + rIn * s1],
        [0, -s1, c1], [0, -s1, c1], [0, -s1, c1], [0, -s1, c1],
      );
    }
  }
}

/** Add a hollow chamfered hexagonal nut along the X axis (matches ve.py part 10 M14). */
function addChamferedHexNutX(
  mesh: PbrMeshBuilder,
  x0: number,
  x1: number,
  rCorner: number,
  rBore: number,
  chamfer = 1.5,
): void {
  const flatR = rCorner * Math.cos(Math.PI / 6);
  const segs = 6;
  const cx0 = x0 + chamfer;
  const cx1 = x1 - chamfer;

  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2 + Math.PI / 6;
    const a1 = ((i + 1) / segs) * Math.PI * 2 + Math.PI / 6;
    const y0 = Math.cos(a0) * rCorner;
    const z0 = Math.sin(a0) * rCorner;
    const y1 = Math.cos(a1) * rCorner;
    const z1 = Math.sin(a1) * rCorner;

    const my = (y0 + y1) * 0.5;
    const mz = (z0 + z1) * 0.5;
    const ml = Math.hypot(my, mz) || 1;
    const fn: Vec3 = [0, my / ml, mz / ml];

    // Inner chamfered radii at x0 and x1
    const rScale = flatR / rCorner;
    const cy0 = y0 * rScale;
    const cz0 = z0 * rScale;
    const cy1 = y1 * rScale;
    const cz1 = z1 * rScale;

    // Flat hex wrench face
    mesh.addQuad([cx0, y0, z0], [cx1, y0, z0], [cx1, y1, z1], [cx0, y1, z1], fn, fn, fn, fn);
    // Left chamfer bevel (-X)
    const nL: Vec3 = [-0.65, (my / ml) * 0.76, (mz / ml) * 0.76];
    mesh.addQuad([x0, cy0, cz0], [cx0, y0, z0], [cx0, y1, z1], [x0, cy1, cz1], nL, nL, nL, nL);
    // Right chamfer bevel (+X)
    const nR: Vec3 = [0.65, (my / ml) * 0.76, (mz / ml) * 0.76];
    mesh.addQuad([cx1, y0, z0], [x1, cy0, cz0], [x1, cy1, cz1], [cx1, y1, z1], nR, nR, nR, nR);

    // End annular faces down to threaded bore
    const by0 = Math.cos(a0) * rBore;
    const bz0 = Math.sin(a0) * rBore;
    const by1 = Math.cos(a1) * rBore;
    const bz1 = Math.sin(a1) * rBore;
    mesh.addQuad([x1, by0, bz0], [x1, cy0, cz0], [x1, cy1, cz1], [x1, by1, bz1], [1, 0, 0], [1, 0, 0], [1, 0, 0], [1, 0, 0]);
    mesh.addQuad([x0, cy0, cz0], [x0, by0, bz0], [x0, by1, bz1], [x0, cy1, cz1], [-1, 0, 0], [-1, 0, 0], [-1, 0, 0], [-1, 0, 0]);
  }
  // Threaded bore cylinder
  mesh.addCylinderX(x0, x1, rBore + 0.1, rBore - 0.1, 0, 0, 24);
}

// ── Exact M5×14 Bolt Circle Positions (3× @ 120°, bottom bolt at y = -38.5) ──
const M5_PCD_R = 38.5;
const M5_ANGLES_RAD = [-Math.PI / 2, Math.PI / 6, (5 * Math.PI) / 6] as const;

// ── Part Builders (exact ve.py millimeter dimensions) ────────────────────────

function buildParts(): MachinePartDef[] {
  const parts: MachinePartDef[] = [];

  // 1. Cast-iron pillow-block housing (Gối đỡ, GX 15-32)
  // ve.py: bore Ø62H7 (r=31) at x=-10..31, rear relief r=34 at x=-30..-12 with R2 fillet,
  // outer barrel R=49, mounting foot base down to y=-76 flush on bench.
  const housing = new PbrMeshBuilder();
  const housingProfile: [number, number][] = [
    [-30, 34],
    [-12, 34],
    ...arcXR(-12, 32, 2, 90, 0, 8).slice(1),
    [-10, 31],
    [31, 31],
    [31, 48.2],
    [30.2, 49],
    [-29.2, 49],
    [-30, 48.2],
  ];
  addLatheX(housing, housingProfile, 56);

  // Rear cast backplate rim enclosing the left end cleanly at x=-30..-26 (leaves shaft Ø35 opening clear)
  housing.addCylinderX(-30, -26, 34.4, 21.0, 0, 0, 40);

  // Symmetrical pillow-block mounting foot & buttress ribs (base flush at y = -76)
  // ve.py foot front face at x = 11, curved R10 fillet meeting barrel at (21, -49)
  housing.addBox(-30, -76, -80, 11, -62, 80); // Main flat mounting foot plate
  housing.addBox(-30, -62, -46, 11, -44, 46); // Central vertical pedestal neck merging into R49 barrel
  // Side gusset ribs bracing the R49 barrel down to the wide mounting foot
  housing.addBox(-24, -62, -62, 6, -48, -44);
  housing.addBox(-24, -62, 44, 6, -48, 62);
  // Subtle rounded end fillet steps along the front/back of the foot
  housing.addCylinderY(-76, -62, 10, 0, -20, -72, 16);
  housing.addCylinderY(-76, -62, 10, 0, -20, 72, 16);
  housing.addCylinderY(-76, -62, 10, 0, 1, -72, 16);
  housing.addCylinderY(-76, -62, 10, 0, 1, 72, 16);

  // Hold-down mounting bosses on the foot wings (z = ±64, x = -9.5)
  const footBoltPos: [number, number][] = [
    [-9.5, -64],
    [-9.5, 64],
  ];
  for (const [bx, bz] of footBoltPos) {
    housing.addCylinderY(-62, -59, 12.5, 5.5, bx, bz, 20);
  }

  parts.push({
    name: "pillow_block_housing",
    mat: "castIron",
    step: 1,
    explodeOffset: [0, 0, 0],
    cuttable: true,
    mesh: housing,
  });

  // Base hold-down hex bolts (2× M10 securing pillow block to workshop bench)
  const anchorBolts = new PbrMeshBuilder();
  for (const [bx, bz] of footBoltPos) {
    anchorBolts.addHexBoltY([bx, -59, bz], 8.5, 6.4, 17, 1);
  }
  parts.push({
    name: "foot_anchor_bolts",
    mat: "blackOxide",
    step: 1,
    explodeOffset: [0, -18, 0],
    cuttable: false,
    mesh: anchorBolts,
  });

  // 2a. Deep-groove Ball Bearing 206 — Outer Race (static, cuttable)
  // ve.py: x=0..16, OD=62 (r=31), raceway bore r=26, ball groove centered at (8, 23) with R=4.6
  const brgOuter = new PbrMeshBuilder();
  const bx = 8;
  const bc = 23;
  const br = 4.6;
  const aGroove = (Math.asin(3 / br) * 180) / Math.PI;
  const dx = Math.sqrt(br * br - 9);
  const outerProfile: [number, number][] = [
    [0, 26],
    [bx - dx, 26],
    ...arcXR(bx, bc, br, 180 - aGroove, aGroove, 12).slice(1),
    [16, 26],
    [16, 30],
    [15, 31],
    [1, 31],
    [0, 30],
  ];
  addLatheX(brgOuter, outerProfile, 56);
  parts.push({
    name: "bearing_206_outer_race",
    mat: "chrome",
    step: 2,
    explodeOffset: [-34, 0, 0],
    cuttable: true,
    mesh: brgOuter,
  });

  // 2b. Deep-groove Ball Bearing 206 — Inner Race (rotates 1× with shaft, cuttable)
  const brgInner = new PbrMeshBuilder();
  const innerProfile: [number, number][] = [
    [0, 20],
    [bx - dx, 20],
    ...arcXR(bx, bc, br, 180 + aGroove, 360 - aGroove, 12).slice(1),
    [16, 20],
    [16, 16],
    [15, 15],
    [1, 15],
    [0, 16],
  ];
  addLatheX(brgInner, innerProfile, 56);
  parts.push({
    name: "bearing_206_inner_race",
    mat: "chrome",
    step: 2,
    explodeOffset: [-34, 0, 0],
    cuttable: true,
    dynamicGroup: "shaftRot",
    mesh: brgInner,
  });

  // 2c. Deep-groove Ball Bearing 206 — Brass Cage (rotates 0.5×, cuttable)
  const brgCage = new PbrMeshBuilder();
  brgCage.addCylinderX(bx - 5.2, bx - 3.6, bc + 1.4, bc - 1.4, 0, 0, 40);
  brgCage.addCylinderX(bx + 3.6, bx + 5.2, bc + 1.4, bc - 1.4, 0, 0, 40);
  parts.push({
    name: "bearing_206_cage",
    mat: "brass",
    step: 2,
    explodeOffset: [-34, 0, 0],
    cuttable: true,
    dynamicGroup: "bearingCageRot",
    mesh: brgCage,
  });

  // 2d. Deep-groove Ball Bearing 206 — 9 Steel Balls (rotate 0.5×, whole spheres)
  const brgBalls = new PbrMeshBuilder();
  const nBalls = 9;
  for (let i = 0; i < nBalls; i++) {
    const ang = (i / nBalls) * Math.PI * 2;
    addSphere(brgBalls, bx, Math.cos(ang) * bc, Math.sin(ang) * bc, br - 0.05, 10, 14);
  }
  parts.push({
    name: "bearing_206_balls",
    mat: "chrome",
    step: 2,
    explodeOffset: [-34, 0, 0],
    cuttable: false,
    dynamicGroup: "bearingCageRot",
    mesh: brgBalls,
  });

  // 5. Stepped C45 Steel Shaft (Trục, C45 — không cắt dọc, cuttable: false)
  // ve.py: Ø35 (-20..0) → Ø30k6 (0..16) → Ø28 (16..52) → Ø20k6 (52..79) → relief Ø11.2 (80..82) → M14 (82..102) → chamfer (102..103.5)
  const shaft = new PbrMeshBuilder();
  const shaftProfile: [number, number][] = [
    [-20, 0],
    [-20, 16.5],
    [-19, 17.5],
    [0, 17.5],
    [0, 15.0],
    [16, 15.0],
    [16, 14.0],
    [52, 14.0],
    [52, 10.0],
    [79, 10.0],
    [80, 9.0],
    [80, 5.6],
    [82, 5.6],
    [82, 7.0],
    // Subtle M14 machined thread groove profile (pitch = 2.0 mm, x=83..101)
    [83, 6.2],
    [84, 7.0],
    [85, 6.2],
    [86, 7.0],
    [87, 6.2],
    [88, 7.0],
    [89, 6.2],
    [90, 7.0],
    [91, 6.2],
    [92, 7.0],
    [93, 6.2],
    [94, 7.0],
    [95, 6.2],
    [96, 7.0],
    [97, 6.2],
    [98, 7.0],
    [99, 6.2],
    [100, 7.0],
    [101, 6.2],
    [102, 7.0],
    [103.5, 5.5],
    [103.5, 0],
  ];
  addLatheX(shaft, shaftProfile, 48);
  parts.push({
    name: "stepped_shaft_c45",
    mat: "steel",
    step: 2,
    explodeOffset: [-52, 0, 0],
    cuttable: false,
    dynamicGroup: "shaftRot",
    mesh: shaft,
  });

  // 3. Lip Oil Seal 28×45×8 (Vòng phớt 28×45×8, Cao su — open lip facing -X toward bearing 206!)
  // Exact 11-point ve.py profile
  const seal = new PbrMeshBuilder();
  const sealProfile: [number, number][] = [
    [31, 22.5],
    [39, 22.5],
    [39, 17.6],
    [35.6, 16.0],
    [34, 14.0],
    [32.4, 14.0],
    [32.4, 16.1],
    [34.6, 16.1],
    [37, 19.0],
    [37, 21.0],
    [31, 21.0],
  ];
  addLatheX(seal, sealProfile, 48);
  parts.push({
    name: "oil_seal_28x45x8",
    mat: "rubber",
    step: 3,
    explodeOffset: [42, 0, 0],
    cuttable: true,
    mesh: seal,
  });

  // Garter spring inside oil seal (ve.py: center (33.7, 17.05), wire radius 0.95)
  const garterSpring = new PbrMeshBuilder();
  addTorusX(garterSpring, 33.7, 17.05, 0.95, 44, 12);
  parts.push({
    name: "oil_seal_garter_spring",
    mat: "chrome",
    step: 3,
    explodeOffset: [42, 0, 0],
    cuttable: true,
    mesh: garterSpring,
  });

  // 4. Flanged Bearing Cap (Nắp ổ, CT3)
  // ve.py: spigot x=16..31 (Ø62), flange x=31..39 (Ø92), seal pocket Ø45×8 (x=31..39), shaft clearance Ø28.5 (x=24..31)
  const cap = new PbrMeshBuilder();
  const capProfile: [number, number][] = [
    [16, 26],
    [16, 31],
    [31, 31],
    [31, 45.4],
    [31.6, 46],
    [38.4, 46],
    [39, 45.4],
    [39, 22.5],
    [31, 22.5],
    [31, 14.25],
    [24, 14.25],
    [24, 21],
    ...arcXR(19, 21, 5, 0, 90, 10).slice(1),
  ];
  addLatheX(cap, capProfile, 56);
  parts.push({
    name: "bearing_cap_flanged",
    mat: "ral7031",
    step: 3,
    explodeOffset: [62, 0, 0],
    cuttable: true,
    mesh: cap,
  });

  // 11. 3× Cap Screws M5×14 (Vít M5×14, CT3 — PCD Ø77 / R=38.5 at -90°, +30°, +150°)
  const capScrews = new PbrMeshBuilder();
  for (const ang of M5_ANGLES_RAD) {
    const sy = Math.cos(ang) * M5_PCD_R;
    const sz = Math.sin(ang) * M5_PCD_R;
    capScrews.addHexBoltX([40.2, sy, sz], 4.6, 3.5, 14.0, 1);
  }
  parts.push({
    name: "m5x14_cap_screws",
    mat: "blackOxide",
    step: 4,
    explodeOffset: [92, 0, 0],
    cuttable: false,
    mesh: capScrews,
  });

  // 12. 3× Spring Lock Washers 5 (Vòng đệm vênh 5, 65G)
  const capWashers = new PbrMeshBuilder();
  for (const ang of M5_ANGLES_RAD) {
    const sy = Math.cos(ang) * M5_PCD_R;
    const sz = Math.sin(ang) * M5_PCD_R;
    addSplitWasherX(capWashers, 39.0, 40.2, 2.6, 4.4, sy, sz, 20);
  }
  parts.push({
    name: "m5_spring_washers",
    mat: "darkSteel",
    step: 4,
    explodeOffset: [80, 0, 0],
    cuttable: false,
    mesh: capWashers,
  });

  // 6. Parallel Key 6×6×22 (Then bằng 6×6×22, TCVN 2261, C45)
  // ve.py: x=55..77, y=6.5..12.5, z=-3..+3 (top clearance 0.3 mm inside Ø20 hub keyway r=12.8)
  const key = new PbrMeshBuilder();
  key.addBox(55, 6.5, -3.0, 77, 12.5, 3.0);
  parts.push({
    name: "parallel_key_6x6x22",
    mat: "chrome",
    step: 5,
    explodeOffset: [110, 26, 0],
    cuttable: false,
    dynamicGroup: "shaftRot",
    mesh: key,
  });

  // 7. Spur Gear m=4, Z=25 (Bánh răng trụ m=4, Z=25, C45)
  // ve.py: d=100 (r=50), da=108 (r=54), df=90 (r=45), b=30 (x=52..82), hub Ø36, web thickness 10 mm (x=62..72)
  const gear = new PbrMeshBuilder();
  // Real 25-tooth involute outer rim (root r=45, pitch r=50, tip r=54)
  gear.addSpurGearX(52, 82, 50, 25, 45, 0, 0, 9.0);
  // Turned inner body: chamfered Ø20H7 bore, Ø36 hub, recessed 10 mm web with R3 fillets, rim under teeth
  const gearBodyProfile: [number, number][] = [
    [52, 12.0],
    [54, 10.0],
    [80, 10.0],
    [82, 12.0],
    [82, 18.0],
    [75, 18.0],
    ...arcXR(75, 21, 3, 270, 180, 6).slice(1),
    [72, 34.0],
    ...arcXR(75, 34, 3, 180, 90, 6).slice(1),
    [82, 37.0],
    [82, 45.2],
    [52, 45.2],
    [52, 37.0],
    [59, 37.0],
    ...arcXR(59, 34, 3, 90, 0, 6).slice(1),
    [62, 21.0],
    ...arcXR(59, 21, 3, 0, -90, 6).slice(1),
    [52, 18.0],
  ];
  addLatheX(gear, gearBodyProfile, 60);
  parts.push({
    name: "spur_gear_m4_z25",
    mat: "steel",
    step: 5,
    explodeOffset: [122, 0, 0],
    cuttable: true,
    dynamicGroup: "shaftRot",
    mesh: gear,
  });

  // 8. Flat Washer 14 (Vòng đệm phẳng 14, CT3 — x=82..84.5, OD=32, ID=14.5)
  const flatWasher14 = new PbrMeshBuilder();
  flatWasher14.addCylinderX(82, 84.5, 16.0, 7.25, 0, 0, 36);
  parts.push({
    name: "flat_washer_14",
    mat: "chrome",
    step: 6,
    explodeOffset: [148, 0, 0],
    cuttable: false,
    dynamicGroup: "shaftRot",
    mesh: flatWasher14,
  });

  // 9. Spring Lock Washer 14 (Vòng đệm vênh 14, 65G — x=84.5..86.5, OD=25, ID=14.5)
  const springWasher14 = new PbrMeshBuilder();
  addSplitWasherX(springWasher14, 84.5, 86.5, 7.25, 12.5, 0, 0, 36);
  parts.push({
    name: "spring_washer_14",
    mat: "darkSteel",
    step: 6,
    explodeOffset: [164, 0, 0],
    cuttable: false,
    dynamicGroup: "shaftRot",
    mesh: springWasher14,
  });

  // 10. Hex Locknut M14 (Đai ốc M14, CT3 — x=86.5..98.5, across corners Ø28)
  const nutM14 = new PbrMeshBuilder();
  addChamferedHexNutX(nutM14, 86.5, 98.5, 14.0, 6.2, 1.5);
  parts.push({
    name: "hex_locknut_m14",
    mat: "blackOxide",
    step: 6,
    explodeOffset: [184, 0, 0],
    cuttable: false,
    dynamicGroup: "shaftRot",
    mesh: nutM14,
  });

  return parts;
}

// ── Exported ProceduralMachineSpec ───────────────────────────────────────────

export const LMS_NO01_BEARING_SPEC: ProceduralMachineSpec = {
  id: "lms-no01-bearing",
  name: "Cụm Trục – Ổ Bi 206 – Bánh Răng m=4, Z=25 (ME2089 Đề No.01)",
  nameEn: "Shaft, Bearing 206 & Spur Gear (m=4, Z=25) Pillow-Block Assembly",
  centerMm: [34, -8, 0],
  baseYmm: -76,
  benchWidthMm: 300,
  benchDepthMm: 220,
  benchCenterXmm: 36,
  scaleMmToWorld: 0.0115,
  defaultRpm: 120,
  maxRpm: 420,
  hasReverse: true,
  cutPlaneAxis: "z",
  cutPlaneDefault: 0,
  presets: {
    iso: { yaw: 0.62, pitch: 0.34, dist: 3.15 },
    front: { yaw: 0.0, pitch: 0.04, dist: 3.05 },
    top: { yaw: 0.0, pitch: 1.38, dist: 3.25 },
    side: { yaw: Math.PI / 2, pitch: 0.08, dist: 3.05 },
  },
  steps: [
    {
      title: "Gối đỡ gang GX 15-32 & Bu-lông chân đế",
      titleEn: "Cast-Iron Pillow-Block Housing",
      detail: "Cố định gối đỡ GX 15-32 (lỗ Ø62H7, vai sau R2, chân đế y=-76) lên bàn máy bằng 2 bu-lông M10.",
      detailEn: "Mount GX 15-32 housing (Ø62H7 bore, R2 shoulder fillet, base y=-76) onto T-slot bench with two M10 bolts.",
    },
    {
      title: "Trục bậc C45 & Ổ bi đỡ một dãy 206",
      titleEn: "Stepped Shaft & Bearing 206 (30×62×16)",
      detail: "Ép ổ bi 206 (30×62×16, 9 viên bi thép, vòng cách đồng) vào ngõng trục Ø30k6 tỳ sát vai Ø35 rồi lắp vào lỗ Ø62H7.",
      detailEn: "Press deep-groove bearing 206 (30×62×16, 9 balls, brass cage) onto Ø30k6 journal against Ø35 shoulder and seat into Ø62H7 bore.",
    },
    {
      title: "Vòng phớt 28×45×8 & Nắp ổ bích",
      titleEn: "Oil Seal 28×45×8 & Flanged Bearing Cap",
      detail: "Lắp vòng phớt cao su có lò xo vòng (môi hở hướng vào ổ bi -X) vào hốc Ø45×8 của nắp ổ bích rồi ép mặt bích sát x=31.",
      detailEn: "Seat lip oil seal 28×45×8 with garter spring facing inward (-X) into cap pocket Ø45×8; press spigot flush to housing face x=31.",
    },
    {
      title: "Vít M5×14 & Vòng đệm vênh 5 (3 bộ)",
      titleEn: "3× M5×14 Cap Screws & Spring Washers",
      detail: "Xiết chặt 3 vít M5×14 kèm đệm vênh 5 theo vòng lỗ chia 120° trên PCD Ø77 (một vít ở đáy y=-38.5).",
      detailEn: "Tighten three M5×14 screws with split spring washers equally spaced 120° on PCD Ø77 (bottom screw at y=-38.5).",
    },
    {
      title: "Then bằng 6×6×22 & Bánh răng trụ m=4, Z=25",
      titleEn: "Parallel Key 6×6×22 & Spur Gear (m=4, Z=25)",
      detail: "Đặt then bằng 6×6×22 (TCVN 2261) vào rãnh trục Ø20k6, lồng bánh răng trụ m=4, Z=25 (d=100, da=108, b=30, khe hở đỉnh then 0.3 mm).",
      detailEn: "Fit TCVN 2261 key 6×6×22 into Ø20k6 seat and slide on spur gear m=4, Z=25 (d=100, da=108, b=30, 0.3 mm top clearance).",
    },
    {
      title: "Vòng đệm phẳng, Đệm vênh & Đai ốc M14",
      titleEn: "Washers & M14 Hex Locknut",
      detail: "Lồng đệm phẳng 14 (Ø32×2.5), đệm vênh 14 và xiết đai ốc lục giác M14 hãm dọc trục bánh răng (khe kẹp 3 mm so với bậc Ø20).",
      detailEn: "Install flat washer 14 (Ø32×2.5), spring lock washer 14, and torque M14 hex locknut clamping gear hub axially.",
    },
  ],
  buildParts,
  updateKinematics(thetaRad: number): DynamicTransformMap {
    return {
      shaftRot: mat4PivotRotX(thetaRad, 0, 0),
      // Epicyclic cage/ball angular velocity for deep-groove ball bearing (outer race fixed):
      // ω_cage ≈ 0.5 * ω_inner * (1 - d_ball / d_pitch) ≈ 0.4 * ω, standard textbook approx 0.5×
      bearingCageRot: mat4PivotRotX(thetaRad * 0.5, 0, 0),
      static: mat4Identity(),
    };
  },
};
