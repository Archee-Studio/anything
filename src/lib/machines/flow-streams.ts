// 3D Physical Fluid / Steam / Water / Air / Oil Flow Streamline Definitions
// Coordinates are in each machine's exact millimeter frame (matching geom-*.ts 1:1).

export type FlowKind =
  | "water"
  | "steam-in"
  | "steam-out"
  | "hot-air"
  | "cold-air"
  | "compressed-air"
  | "oil-splash";

export type FlowRegime = "laminar" | "transitional" | "turbulent";

export interface FlowPhysicsMetadata {
  /** Reynolds number Re = ρ·V·D_h / μ (dimensionless). */
  reynoldsNumber: number;
  /** Pipe/channel flow regime classified from Re thresholds (2300 / 4000). */
  regime: FlowRegime;
  /** Molecular Prandtl number Pr = c_p·μ / k. */
  prandtl: number;
  /** Wall-unit target y+ for boundary-layer resolution (McKeon scaling). */
  yPlusTarget: number;
  /** LES Smagorinsky constant C_s (populated for transitional/turbulent streams). */
  smagorinskyCs?: number;
  /** Subgrid-scale to molecular viscosity ratio ν_sgs / ν (Meneveau LES). */
  sgsViscosityRatio?: number;
  /** Characteristic bulk velocity V (m/s). */
  characteristicVelocityMs: number;
  /** Hydraulic diameter D_h (mm). */
  hydraulicDiameterMm: number;
}

export interface FlowStreamDef {
  id: string;
  kind: FlowKind;
  points: [number, number, number][];
  radiusMm: number;
  speedMul: number;
  phaseOffset?: number;
  oscillating?: boolean;
  particleCount?: number;
  physics?: FlowPhysicsMetadata;
}

export interface MachineFluidPhysicsSummary {
  machineId: string;
  fluidName: string;
  densityKgM3: number;
  dynamicViscosityPas: number;
  maxReynoldsNumber: number;
  dominantRegime: FlowRegime;
  prandtl: number;
  yPlusTarget: number;
  smagorinskyCs?: number;
  sgsViscosityRatio?: number;
  streamCount: number;
  streams: readonly FlowPhysicsMetadata[];
}

function computeFluidPhysics(
  rhoKgM3: number,
  muPas: number,
  velocityMs: number,
  hydraulicDiameterMm: number,
  prandtl: number,
  options?: { yPlusTarget?: number; smagorinskyCs?: number },
): FlowPhysicsMetadata {
  const dhM = hydraulicDiameterMm * 1e-3;
  const re = Math.round((rhoKgM3 * velocityMs * dhM) / muPas);
  const regime: FlowRegime = re < 2300 ? "laminar" : re < 4000 ? "transitional" : "turbulent";
  const yPlusTarget =
    options?.yPlusTarget ?? (regime === "turbulent" ? 1.0 : regime === "transitional" ? 0.9 : 0.75);
  const base: FlowPhysicsMetadata = {
    reynoldsNumber: re,
    regime,
    prandtl,
    yPlusTarget,
    characteristicVelocityMs: velocityMs,
    hydraulicDiameterMm,
  };
  if (regime !== "laminar") {
    const cs = options?.smagorinskyCs ?? (regime === "turbulent" ? 0.12 : 0.10);
    // Estimate ν_sgs / ν from LES Smagorinsky scaling with Re
    const sgsRatio = Number(Math.max(0.08, Math.min(28, (cs * cs) * Math.sqrt(re / 10) * 1.4)).toFixed(2));
    base.smagorinskyCs = cs;
    base.sgsViscosityRatio = sgsRatio;
  }
  return base;
}

export interface FlowKindStyle {
  /** Base RGB color in 0..1 linear-friendly display space. */
  color: [number, number, number];
  /** Faint continuous guide tube opacity. */
  ribbonAlpha: number;
  /** Animated packet peak brightness / opacity. */
  packetAlpha: number;
  /** Additive glow boost for emissive flow packets. */
  glow: number;
}

export const FLOW_KIND_STYLE: Record<FlowKind, FlowKindStyle> = {
  // Muted Ansys Fluent / SolidWorks Flow Simulation engineering palette (alpha <= 0.65, zero neon bloom)
  water: {
    color: [0.16, 0.56, 0.86],
    ribbonAlpha: 0.26,
    packetAlpha: 0.62,
    glow: 0.96,
  },
  "steam-in": {
    color: [0.88, 0.84, 0.76],
    ribbonAlpha: 0.22,
    packetAlpha: 0.54,
    glow: 0.94,
  },
  "steam-out": {
    color: [0.76, 0.82, 0.88],
    ribbonAlpha: 0.16,
    packetAlpha: 0.44,
    glow: 0.88,
  },
  "hot-air": {
    color: [0.92, 0.40, 0.22],
    ribbonAlpha: 0.24,
    packetAlpha: 0.60,
    glow: 0.98,
  },
  "cold-air": {
    color: [0.24, 0.62, 0.88],
    ribbonAlpha: 0.24,
    packetAlpha: 0.58,
    glow: 0.95,
  },
  "compressed-air": {
    color: [0.22, 0.72, 0.76],
    ribbonAlpha: 0.24,
    packetAlpha: 0.58,
    glow: 0.95,
  },
  "oil-splash": {
    color: [0.86, 0.60, 0.20],
    ribbonAlpha: 0.22,
    packetAlpha: 0.56,
    glow: 0.92,
  },
};

// ── Helper generators ────────────────────────────────────────────────────────

function makeCirclePointsX(
  cx: number,
  cy: number,
  cz: number,
  r: number,
  segs = 20,
  startAng = 0,
  sweepAng = Math.PI * 2,
): [number, number, number][] {
  const pts: [number, number, number][] = [];
  for (let i = 0; i <= segs; i++) {
    const a = startAng + (i / segs) * sweepAng;
    pts.push([cx, cy + Math.cos(a) * r, cz + Math.sin(a) * r]);
  }
  return pts;
}

function makeCirclePointsZ(
  cx: number,
  cy: number,
  cz: number,
  r: number,
  segs = 20,
  startAng = 0,
  sweepAng = Math.PI * 2,
): [number, number, number][] {
  const pts: [number, number, number][] = [];
  for (let i = 0; i <= segs; i++) {
    const a = startAng + (i / segs) * sweepAng;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, cz]);
  }
  return pts;
}

function makeArchimedeanSpiralZ(
  cx: number,
  cy: number,
  cz: number,
  rStart: number,
  rEnd: number,
  startAng: number,
  sweepAng: number,
  steps = 22,
): [number, number, number][] {
  const pts: [number, number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const r = rStart + (rEnd - rStart) * t;
    const a = startAng + sweepAng * t;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, cz]);
  }
  return pts;
}

// ── Per-machine exact flow definitions (mm frame) ────────────────────────────

const FLOW_STREAMS_BY_ID: Record<string, readonly FlowStreamDef[]> = {
  // GOM 04 — Beam Engine with Centrifugal Pump (P0004)
  // Hollow volute fluid cavity: center (-54, 92, -60), r ∈ [19.4, 21.0..28.5], Z ∈ [-70, -50]
  // Open pipe mouths verified clear of solid walls (0 wall-piercing points).
  gom04: [
    // Ambient water suction entering open suction nozzle mouth (-Z front)
    {
      id: "gom04-water-suction",
      kind: "water",
      points: [
        [-54, 62, -118],
        [-54, 70, -112],
        [-54, 76, -106],
      ],
      radiusMm: 2.0,
      speedMul: 1.8,
      particleCount: 5,
      physics: computeFluidPhysics(997, 8.9e-4, 0.65, 10, 6.13, { yPlusTarget: 1.0, smagorinskyCs: 0.12 }),
    },
    // Outer spiral streamline strictly inside hollow volute cavity (clear of impeller r=19.2 & inner wall)
    {
      id: "gom04-water-volute-a",
      kind: "water",
      points: makeArchimedeanSpiralZ(-54, 92, -60, 19.8, 22.8, -Math.PI * 0.05, Math.PI * 1.15, 22),
      radiusMm: 1.4,
      speedMul: 3.5,
      phaseOffset: 0,
      particleCount: 7,
      physics: computeFluidPhysics(997, 8.9e-4, 1.45, 8, 6.13, { yPlusTarget: 1.0, smagorinskyCs: 0.12 }),
    },
    // Secondary staggered volute cavity streamline (opposite side of impeller)
    {
      id: "gom04-water-volute-b",
      kind: "water",
      points: makeArchimedeanSpiralZ(-54, 92, -60, 21.0, 24.4, Math.PI * 0.85, Math.PI * 0.95, 20),
      radiusMm: 1.3,
      speedMul: 3.5,
      phaseOffset: Math.PI,
      particleCount: 6,
      physics: computeFluidPhysics(997, 8.9e-4, 1.35, 8, 6.13, { yPlusTarget: 1.0, smagorinskyCs: 0.12 }),
    },
    // Water discharge jet exiting open horizontal mouth of copper discharge pipe (-X)
    {
      id: "gom04-water-discharge",
      kind: "water",
      points: [
        [-121, 166, -60],
        [-138, 165, -60],
        [-156, 158, -60],
        [-170, 144, -60],
      ],
      radiusMm: 1.9,
      speedMul: 3.5,
      particleCount: 6,
      physics: computeFluidPhysics(997, 8.9e-4, 1.85, 8, 6.13, { yPlusTarget: 1.0, smagorinskyCs: 0.12 }),
    },
    // Live steam intake entering open copper steam supply mouth (no flame on steam engine)
    {
      id: "gom04-steam-in",
      kind: "steam-in",
      points: [
        [-110, 42, -2],
        [-110, 42, 10],
        [-110, 42, 19],
      ],
      radiusMm: 1.8,
      speedMul: 1.5,
      particleCount: 4,
      physics: computeFluidPhysics(2.16, 1.38e-5, 4.2, 6, 1.02, { yPlusTarget: 0.9, smagorinskyCs: 0.10 }),
    },
    // Soft exhaust steam mist dispersing cleanly upward/outward (+X clear of pump volute)
    {
      id: "gom04-steam-out",
      kind: "steam-out",
      points: [
        [-39, 52, -10],
        [-33, 52, -20],
        [-22, 58, -32],
        [-14, 70, -42],
      ],
      radiusMm: 2.0,
      speedMul: 1.1,
      phaseOffset: Math.PI * 0.5,
      particleCount: 5,
      physics: computeFluidPhysics(2.16, 1.38e-5, 2.8, 8, 1.02, { yPlusTarget: 0.9, smagorinskyCs: 0.10 }),
    },
  ],

  // GOM 01 — Vertical Twin Steam Engine with Reverse Gear (P0001)
  // Open front intake flange (Z > 86) & open rear exhaust collector (Z < -86)
  gom01: [
    {
      id: "gom01-steam-in-L",
      kind: "steam-in",
      points: [
        [-12, 294, 122],
        [-6, 294, 106],
        [-2, 294, 92],
      ],
      radiusMm: 2.2,
      speedMul: 1.4,
      phaseOffset: 0,
      particleCount: 4,
      physics: computeFluidPhysics(2.16, 1.38e-5, 5.4, 7, 1.02, { yPlusTarget: 1.0, smagorinskyCs: 0.12 }),
    },
    {
      id: "gom01-steam-in-R",
      kind: "steam-in",
      points: [
        [12, 294, 122],
        [6, 294, 106],
        [2, 294, 92],
      ],
      radiusMm: 2.2,
      speedMul: 1.4,
      phaseOffset: Math.PI * 0.5,
      particleCount: 4,
      physics: computeFluidPhysics(2.16, 1.38e-5, 5.4, 7, 1.02, { yPlusTarget: 1.0, smagorinskyCs: 0.12 }),
    },
    {
      id: "gom01-steam-out-L",
      kind: "steam-out",
      points: [
        [-2, 294, -92],
        [-8, 298, -108],
        [-18, 306, -126],
      ],
      radiusMm: 2.2,
      speedMul: 1.1,
      phaseOffset: Math.PI * 0.5,
      particleCount: 4,
      physics: computeFluidPhysics(2.16, 1.38e-5, 3.2, 8, 1.02, { yPlusTarget: 1.0, smagorinskyCs: 0.12 }),
    },
    {
      id: "gom01-steam-out-R",
      kind: "steam-out",
      points: [
        [2, 294, -92],
        [8, 298, -108],
        [18, 306, -126],
      ],
      radiusMm: 2.2,
      speedMul: 1.1,
      phaseOffset: Math.PI,
      particleCount: 4,
      physics: computeFluidPhysics(2.16, 1.38e-5, 3.2, 8, 1.02, { yPlusTarget: 1.0, smagorinskyCs: 0.12 }),
    },
  ],

  // GOM 02 — Dual Horizontal Factory Steam Engine (P0002)
  // Open live-steam header intake (X > 222) & exhaust discharge (X > 228)
  gom02: [
    {
      id: "gom02-steam-in-1",
      kind: "steam-in",
      points: [
        [258, 129, 14],
        [240, 129, 16],
        [222, 129, 18],
      ],
      radiusMm: 2.0,
      speedMul: 1.5,
      phaseOffset: 0,
      particleCount: 4,
      physics: computeFluidPhysics(2.16, 1.38e-5, 6.0, 6, 1.02, { yPlusTarget: 1.0, smagorinskyCs: 0.12 }),
    },
    {
      id: "gom02-steam-in-2",
      kind: "steam-in",
      points: [
        [258, 129, 22],
        [240, 129, 20],
        [222, 129, 18],
      ],
      radiusMm: 2.0,
      speedMul: 1.5,
      phaseOffset: Math.PI * 0.5,
      particleCount: 4,
      physics: computeFluidPhysics(2.16, 1.38e-5, 6.0, 6, 1.02, { yPlusTarget: 1.0, smagorinskyCs: 0.12 }),
    },
    {
      id: "gom02-steam-out-1",
      kind: "steam-out",
      points: [
        [228, 75, 16],
        [248, 77, 13],
        [268, 82, 8],
      ],
      radiusMm: 2.1,
      speedMul: 1.15,
      phaseOffset: Math.PI * 0.5,
      particleCount: 4,
      physics: computeFluidPhysics(2.16, 1.38e-5, 3.4, 7, 1.02, { yPlusTarget: 0.9, smagorinskyCs: 0.10 }),
    },
    {
      id: "gom02-steam-out-2",
      kind: "steam-out",
      points: [
        [228, 75, 20],
        [248, 77, 23],
        [268, 82, 28],
      ],
      radiusMm: 2.1,
      speedMul: 1.15,
      phaseOffset: Math.PI,
      particleCount: 4,
      physics: computeFluidPhysics(2.16, 1.38e-5, 3.4, 7, 1.02, { yPlusTarget: 0.9, smagorinskyCs: 0.10 }),
    },
  ],

  // GOM 05 — Vertical Stirling Engine with Glass Dome (P0005)
  // Oscillating air strictly inside double concentric borosilicate glass heater dome (0 solid metal hits)
  gom05: [
    // Oscillating hot air rising around displacer inside glass heater dome (front-right)
    {
      id: "gom05-hot-air-a",
      kind: "hot-air",
      points: [
        [-12, 56, 0],
        [-4, 62, 5],
        [-2, 78, 7],
        [-2, 96, 6],
        [-6, 114, 4],
        [-12, 129, 0],
      ],
      radiusMm: 1.3,
      speedMul: 1.0,
      phaseOffset: 0,
      oscillating: true,
      particleCount: 5,
      physics: computeFluidPhysics(0.706, 2.67e-5, 1.8, 5.2, 0.68, { yPlusTarget: 0.75 }),
    },
    // Oscillating hot air rising around displacer (rear-left)
    {
      id: "gom05-hot-air-b",
      kind: "hot-air",
      points: [
        [-12, 56, 0],
        [-20, 62, -5],
        [-22, 78, -7],
        [-22, 96, -6],
        [-18, 114, -4],
        [-12, 129, 0],
      ],
      radiusMm: 1.3,
      speedMul: 1.0,
      phaseOffset: 0.25,
      oscillating: true,
      particleCount: 5,
      physics: computeFluidPhysics(0.706, 2.67e-5, 1.8, 5.2, 0.68, { yPlusTarget: 0.75 }),
    },
    // Oscillating cold-return air pulsing inside concentric glass dome annular gap (r=13.9, between 12.6 & 15.2)
    {
      id: "gom05-cold-air-duct",
      kind: "cold-air",
      points: [
        [-12 + 13.9, 100, 0],
        [-12 + 13.9, 86, 0],
        [-12 + 13.9, 72, 0],
      ],
      radiusMm: 1.1,
      speedMul: 1.0,
      phaseOffset: Math.PI * 0.5,
      oscillating: true,
      particleCount: 4,
      physics: computeFluidPhysics(1.103, 1.95e-5, 2.2, 2.6, 0.70, { yPlusTarget: 0.75 }),
    },
  ],

  // GOM 07 — 6-Cylinder Radial Pneumatic Star Engine (P0007)
  // Rear compressed-air inlet entering open Parker hose barb + 6 radial exhaust streams outside heads
  gom07: [
    // Main compressed-air feeder entering open rear hose barb mouth (Z < -82)
    {
      id: "gom07-air-inlet",
      kind: "compressed-air",
      points: [
        [0, 132, -118],
        [0, 132, -100],
        [0, 132, -83],
      ],
      radiusMm: 2.0,
      speedMul: 2.2,
      phaseOffset: 0,
      particleCount: 4,
      physics: computeFluidPhysics(5.85, 1.85e-5, 7.5, 6, 0.71, { yPlusTarget: 1.0, smagorinskyCs: 0.14 }),
    },
    ...Array.from({ length: 6 }, (_, i): FlowStreamDef => {
      const phi = (i * Math.PI) / 3;
      const c = Math.cos(phi);
      const s = Math.sin(phi);
      const p = (r: number, z: number): [number, number, number] => [r * c, 132 + r * s, z];
      return {
        id: `gom07-air-cyl-${i + 1}`,
        kind: "compressed-air",
        points: [
          p(108, -14.0),
          p(118, -12.0),
          p(130, -8.0),
        ],
        radiusMm: 1.5,
        speedMul: 2.0,
        phaseOffset: (i * Math.PI) / 3,
        particleCount: 4,
        physics: computeFluidPhysics(5.85, 1.85e-5, 5.2, 4, 0.71, { yPlusTarget: 1.0, smagorinskyCs: 0.12 }),
      };
    }),
  ],

  // GOM 08 — Manual Toggle Clamp (dry mechanism, zero fluid flow)
  gom08: [],
};

// Analytical fluid physics summaries for fluid machines (including those without 3D overlay coordinates).
// Non-fluid machines (gom08, tuan44, winch-de3) intentionally return null / empty streams.
const FLUID_SUMMARY_META: Record<
  string,
  {
    canonicalId: string;
    fluidName: string;
    densityKgM3: number;
    dynamicViscosityPas: number;
    prandtl: number;
    fallbackStreams?: readonly FlowPhysicsMetadata[];
  }
> = {
  gom04: {
    canonicalId: "gom04",
    fluidName: "Clean Water (volute) & Saturated Steam 145 °C",
    densityKgM3: 997,
    dynamicViscosityPas: 8.9e-4,
    prandtl: 6.13,
  },
  "beam-engine-pump-p0004": {
    canonicalId: "gom04",
    fluidName: "Clean Water (volute) & Saturated Steam 145 °C",
    densityKgM3: 997,
    dynamicViscosityPas: 8.9e-4,
    prandtl: 6.13,
  },
  gom01: {
    canonicalId: "gom01",
    fluidName: "Saturated Steam 145 °C (0.45 MPa)",
    densityKgM3: 2.16,
    dynamicViscosityPas: 1.38e-5,
    prandtl: 1.02,
  },
  "twin-steam-engine-p0001": {
    canonicalId: "gom01",
    fluidName: "Saturated Steam 145 °C (0.45 MPa)",
    densityKgM3: 2.16,
    dynamicViscosityPas: 1.38e-5,
    prandtl: 1.02,
  },
  gom02: {
    canonicalId: "gom02",
    fluidName: "Dry Steam / ISO VG 100 Mist (~140 °C)",
    densityKgM3: 2.16,
    dynamicViscosityPas: 1.38e-5,
    prandtl: 1.02,
  },
  "factory-twin-steam-p0002": {
    canonicalId: "gom02",
    fluidName: "Dry Steam / ISO VG 100 Mist (~140 °C)",
    densityKgM3: 2.16,
    dynamicViscosityPas: 1.38e-5,
    prandtl: 1.02,
  },
  gom05: {
    canonicalId: "gom05",
    fluidName: "Sealed Dry Air (Borosilicate Glass Dome)",
    densityKgM3: 0.706,
    dynamicViscosityPas: 2.67e-5,
    prandtl: 0.68,
  },
  "vertical-stirling-p0005": {
    canonicalId: "gom05",
    fluidName: "Sealed Dry Air (Borosilicate Glass Dome)",
    densityKgM3: 0.706,
    dynamicViscosityPas: 2.67e-5,
    prandtl: 0.68,
  },
  gom07: {
    canonicalId: "gom07",
    fluidName: "Compressed Air (0.40 MPa, 25 °C)",
    densityKgM3: 5.85,
    dynamicViscosityPas: 1.85e-5,
    prandtl: 0.71,
  },
  "radial-pneumatic-p0007": {
    canonicalId: "gom07",
    fluidName: "Compressed Air (0.40 MPa, 25 °C)",
    densityKgM3: 5.85,
    dynamicViscosityPas: 1.85e-5,
    prandtl: 0.71,
  },
  "steam-engine-p0003": {
    canonicalId: "steam-engine-p0003",
    fluidName: "Saturated Steam 145 °C (D-Slide Valve)",
    densityKgM3: 2.16,
    dynamicViscosityPas: 1.38e-5,
    prandtl: 1.02,
    fallbackStreams: [
      computeFluidPhysics(2.16, 1.38e-5, 4.8, 5, 1.02, { yPlusTarget: 0.9, smagorinskyCs: 0.10 }),
      computeFluidPhysics(2.16, 1.38e-5, 2.9, 6, 1.02, { yPlusTarget: 0.85 }),
    ],
  },
  "stirling-engine-p0006": {
    canonicalId: "stirling-engine-p0006",
    fluidName: "Sealed Dry Air (90° Gamma Regenerator)",
    densityKgM3: 0.706,
    dynamicViscosityPas: 2.67e-5,
    prandtl: 0.68,
    fallbackStreams: [
      computeFluidPhysics(0.706, 2.67e-5, 2.6, 3.0, 0.68, { yPlusTarget: 0.75 }),
      computeFluidPhysics(1.103, 1.95e-5, 2.1, 3.0, 0.70, { yPlusTarget: 0.75 }),
    ],
  },
  "hop-giam-toc-2-cap": {
    canonicalId: "hop-giam-toc-2-cap",
    fluidName: "ISO VG 220 Industrial Gear Oil (58.4 °C)",
    densityKgM3: 865,
    dynamicViscosityPas: 0.082,
    prandtl: 1120,
    fallbackStreams: [
      computeFluidPhysics(865, 0.082, 1.9, 18, 1120, { yPlusTarget: 0.7 }),
    ],
  },
};

// Keep helper exported so callers can verify available kinds/streams
export function getMachineFlowStreams(specId: string): readonly FlowStreamDef[] {
  return FLOW_STREAMS_BY_ID[specId] ?? [];
}

/** Returns physically computed boundary-layer & LES turbulence metadata for fluid machines, or null for non-fluid machines. */
export function getMachineFluidPhysicsSummary(machineId: string): MachineFluidPhysicsSummary | null {
  const meta = FLUID_SUMMARY_META[machineId];
  if (!meta) return null;
  const activeStreams = FLOW_STREAMS_BY_ID[meta.canonicalId] ?? [];
  const physicsList: FlowPhysicsMetadata[] =
    activeStreams.length > 0
      ? activeStreams.map((s) => s.physics).filter((p): p is FlowPhysicsMetadata => Boolean(p))
      : [...(meta.fallbackStreams ?? [])];
  if (physicsList.length === 0) return null;

  let maxRe = 0;
  let dominant: FlowPhysicsMetadata = physicsList[0]!;
  for (const p of physicsList) {
    if (p.reynoldsNumber > maxRe) {
      maxRe = p.reynoldsNumber;
      dominant = p;
    }
  }
  return {
    machineId: meta.canonicalId,
    fluidName: meta.fluidName,
    densityKgM3: meta.densityKgM3,
    dynamicViscosityPas: meta.dynamicViscosityPas,
    maxReynoldsNumber: maxRe,
    dominantRegime: dominant.regime,
    prandtl: dominant.prandtl,
    yPlusTarget: dominant.yPlusTarget,
    ...(dominant.smagorinskyCs !== undefined ? { smagorinskyCs: dominant.smagorinskyCs } : {}),
    ...(dominant.sgsViscosityRatio !== undefined ? { sgsViscosityRatio: dominant.sgsViscosityRatio } : {}),
    streamCount: activeStreams.length,
    streams: physicsList,
  };
}

/** ALL machines default OFF on initial load so every view opens as pure workshop photography. */
export function getDefaultFlowVisible(_specId: string): boolean {
  return false;
}
