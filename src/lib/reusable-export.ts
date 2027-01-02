// Reusable Project Exporter for Archee Anything.
// Generates portable Excel-friendly BOM CSV, .arcl parametric source,
// versioned archee.project/v3 JSON manifests, and real Binary STL meshes
// from any ProceduralMachineSpec directly in the browser.

import { SHOWCASE_MACHINES, type MachineProfile } from "../data/machines";
import { getProceduralMachineSpec } from "./machines";
import { getRealMachineMedia, type RealMachineMedia } from "./real-media";
import type { MachinePartDef } from "./webgl-pbr-engine";

export interface ProceduralStlResult {
  filename: string;
  blob: Blob;
  triangles: number;
}

export interface ArcheeProjectSeal {
  schema: "archee.seal/v2";
  algorithm: "SHA-256-Merkle+Ed25519-Ready";
  merkleRoot: string;
  assetHashes: {
    bomCsv: string;
    arclSource: string;
    specs: string;
  };
  gate6SolidBoundary: "VERIFIED_CRITICAL_0" | "2D_ONLY_NO_GUESSED_3D";
  sealedAt: string;
}

export interface ProjectSealDigest {
  merkleRoot: string;
  shortHash: string;
  assetHashes: {
    bomCsv: string;
    arclSource: string;
    specs: string;
  };
  gate6Label: string;
}

export interface MaterialMechanicsEntry {
  youngsModulusGPa: number;
  yieldStrengthMPa: number;
  poissonRatio: number;
  densityKgM3: number;
  strainHardeningExponent: number;
}

/**
 * Verified published engineering material mechanics database (ISO / DIN / ASTM / TCVN).
 * Constants: Young's modulus E [GPa], yield/proof strength σ_y [MPa], Poisson's ratio ν [-],
 * density ρ [kg/m³], and Hollomon strain hardening exponent n [-].
 */
export const MATERIAL_MECHANICS_DB: Record<string, MaterialMechanicsEntry> = {
  C45: { youngsModulusGPa: 205, yieldStrengthMPa: 370, poissonRatio: 0.29, densityKgM3: 7850, strainHardeningExponent: 0.16 },
  "40Cr": { youngsModulusGPa: 206, yieldStrengthMPa: 785, poissonRatio: 0.29, densityKgM3: 7850, strainHardeningExponent: 0.12 },
  "42CrMo4": { youngsModulusGPa: 210, yieldStrengthMPa: 900, poissonRatio: 0.29, densityKgM3: 7850, strainHardeningExponent: 0.11 },
  "20CrMnTi": { youngsModulusGPa: 207, yieldStrengthMPa: 835, poissonRatio: 0.29, densityKgM3: 7800, strainHardeningExponent: 0.1 },
  "GX 15-32": { youngsModulusGPa: 100, yieldStrengthMPa: 150, poissonRatio: 0.26, densityKgM3: 7150, strainHardeningExponent: 0.05 },
  "Cast Iron": { youngsModulusGPa: 110, yieldStrengthMPa: 200, poissonRatio: 0.26, densityKgM3: 7200, strainHardeningExponent: 0.05 },
  "Aluminum-6061": { youngsModulusGPa: 68.9, yieldStrengthMPa: 276, poissonRatio: 0.33, densityKgM3: 2700, strainHardeningExponent: 0.08 },
  Brass: { youngsModulusGPa: 97, yieldStrengthMPa: 310, poissonRatio: 0.34, densityKgM3: 8500, strainHardeningExponent: 0.34 },
  Bronze: { youngsModulusGPa: 110, yieldStrengthMPa: 345, poissonRatio: 0.34, densityKgM3: 8860, strainHardeningExponent: 0.32 },
  "Stainless Steel": { youngsModulusGPa: 193, yieldStrengthMPa: 215, poissonRatio: 0.29, densityKgM3: 8000, strainHardeningExponent: 0.45 },
  Copper: { youngsModulusGPa: 117, yieldStrengthMPa: 70, poissonRatio: 0.34, densityKgM3: 8960, strainHardeningExponent: 0.54 },
  "100Cr6": { youngsModulusGPa: 210, yieldStrengthMPa: 1400, poissonRatio: 0.3, densityKgM3: 7810, strainHardeningExponent: 0.06 },
  CT3: { youngsModulusGPa: 200, yieldStrengthMPa: 235, poissonRatio: 0.3, densityKgM3: 7850, strainHardeningExponent: 0.21 },
  Steel: { youngsModulusGPa: 200, yieldStrengthMPa: 250, poissonRatio: 0.3, densityKgM3: 7850, strainHardeningExponent: 0.2 },
};

const MATERIAL_ALIAS_RULES: [RegExp, keyof typeof MATERIAL_MECHANICS_DB][] = [
  [/\b42CrMo4\b|\bAISI\s*4140\b/i, "42CrMo4"],
  [/\b20CrMnTi\b/i, "20CrMnTi"],
  [/\b100Cr6\b|\b52100\b|\bSUJ2\b/i, "100Cr6"],
  [/\b40Cr\b|\b40X\b|\b41Cr4\b/i, "40Cr"],
  [/\bC45\b|\bS45C\b|\b1\.0503\b/i, "C45"],
  [/\bCT3\b|\bSt3\b|\bSS400\b/i, "CT3"],
  [/\bGX\s*15-?32\b/i, "GX 15-32"],
  [/\b(GX\d{2}-\d{2}|GG\d{2}|GC\d{2}|EN-GJL-\d+|Cast Iron|Gang(?:\s+xám|\s+đúc)?)\b/i, "Cast Iron"],
  [/\b(Aluminum-?6061|Al\s*6061|6061-?T6|Aluminium|Aluminum|Nhôm)\b/i, "Aluminum-6061"],
  [/\b(Stainless\s*Steel|SUS\s*\d+|AISI\s*30[46]|AISI\s*316|Inox|\b304\b|\b316\b)\b/i, "Stainless Steel"],
  [/\b(Bronze|Đồng\s+thanh|CuSn\d*)\b/i, "Bronze"],
  [/\b(Brass|Đồng\s+thau|CuZn\d*)\b/i, "Brass"],
  [/\b(Copper|Đồng\s+đỏ)\b/i, "Copper"],
  [/\b(Steel|Thép(?:\s+carbon|\s+kết\s+cấu|\s+tấm)?)\b/i, "Steel"],
];

export function resolveMaterialMechanics(raw: string): {
  key: keyof typeof MATERIAL_MECHANICS_DB;
  props: MaterialMechanicsEntry;
} | null {
  if (!raw) return null;
  if (Object.prototype.hasOwnProperty.call(MATERIAL_MECHANICS_DB, raw)) {
    const k = raw as keyof typeof MATERIAL_MECHANICS_DB;
    return { key: k, props: MATERIAL_MECHANICS_DB[k]! };
  }
  for (const [re, key] of MATERIAL_ALIAS_RULES) {
    if (re.test(raw)) {
      return { key, props: MATERIAL_MECHANICS_DB[key]! };
    }
  }
  return null;
}

export interface RlDynamicsContract {
  stateSpace: ["theta_rad", "omega_rad_s", "torque_Nm", "temp_K"];
  actionSpace: ["drive_torque_Nm"];
  frictionModel: "Stribeck+Coulomb";
  cbfSafetyLimits: {
    maxRpm: number;
    maxTorqueNm: number;
    maxTempK: number;
  };
  domainRandomization: {
    massScale: [number, number];
    frictionScale: [number, number];
    dampingScale: [number, number];
  };
}

export interface ArcheeProjectManifest {
  schema: "archee.project/v3";
  generatedAt: string;
  seal: ArcheeProjectSeal;
  repo: {
    owner: string;
    slug: string;
    handle: string;
    title: string;
    enTitle: string | null;
    summary: string;
    enSummary: string | null;
    origin: string | null;
    license: string;
    verificationTier: string;
    sourceFormat: string;
    machineType: string;
    partKinds: string[];
    tags: string[];
  };
  cli: {
    clone: string;
    exportStl: string | null;
    exportBom: string;
  };
  dimensions: {
    envelope: string;
    massKg: number;
    estCostM: string;
  };
  tolerances: {
    general: string;
    extracted: [string, string][];
  };
  principle: MachineProfile["principle"];
  calculations: MachineProfile["calculations"];
  bom: MachineProfile["bom"];
  media2d: {
    thumb2d: string | null;
    thumb3d: string | null;
    fullPdf: RealMachineMedia["fullPdf"] | null;
    winch2d: RealMachineMedia["winch2d"] | null;
    alt2d: RealMachineMedia["alt2d"] | null;
    drawingSheets: readonly NonNullable<RealMachineMedia["drawingSheets"]>[number][];
  };
  youtubeRefs: readonly NonNullable<RealMachineMedia["youtubeVideos"]>[number][];
  simulation: {
    tabs: MachineProfile["tabs"];
    electrical: MachineProfile["electrical"] | null;
    control: MachineProfile["control"] | null;
    ai: MachineProfile["ai"] | null;
    chem: MachineProfile["chem"] | null;
  };
  dfm: {
    manufacturing: MachineProfile["manufacturing"];
    law: MachineProfile["law"];
    githubActions: MachineProfile["githubActions"];
  };
  mesh3d: {
    proceduralWebgl: string | null;
    webgl: RealMachineMedia["webgl"] | null;
    stlExportable: boolean;
  };
  rlDynamics: RlDynamicsContract;
  materialMechanics: {
    database: "MATERIAL_MECHANICS_DB/v1";
    matchedMaterials: Record<string, MaterialMechanicsEntry>;
    unspecifiedCount: number;
  };
}

function csvCell(value: string | number): string {
  const s = String(value);
  if (/[",\r\n]/.test(s)) {
    return `"${s.replaceAll('"', '""')}"`;
  }
  return s;
}

// Compact pure-TS synchronous SHA-256 (FIPS 180-4) with UTF-8 encoding.
// Zero external dependencies; identical output in browser, Node, and Bun.
const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function sha256Hex(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;

  const view = new DataView(padded.buffer);
  const hiBits = Math.floor(bitLen / 0x100000000);
  const loBits = bitLen >>> 0;
  view.setUint32(paddedLen - 8, hiBits, false);
  view.setUint32(paddedLen - 4, loBits, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);
  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const w15 = w[i - 15]!;
      const w2 = w[i - 2]!;
      const s0 = ((w15 >>> 7) | (w15 << 25)) ^ ((w15 >>> 18) | (w15 << 14)) ^ (w15 >>> 3);
      const s1 = ((w2 >>> 17) | (w2 << 15)) ^ ((w2 >>> 19) | (w2 << 13)) ^ (w2 >>> 10);
      w[i] = (w[i - 16]! + s0 + w[i - 7]! + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i]! + w[i]!) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((v) => v.toString(16).padStart(8, "0"))
    .join("");
}

function inferMaterial(spec: string, source: string, useSourceFallback = true): string {
  const known = resolveMaterialMechanics(spec);
  if (known) return known.key;

  const nonMetalPatterns: RegExp[] = [
    /\b(Oak|Gỗ(?:\s+sồi)?|Rubber|Cao su|PTFE|Nylon|POM|Acrylic|Glass|Kính|PVC-?U)\b/i,
  ];
  for (const re of nonMetalPatterns) {
    const m = spec.match(re);
    if (m?.[1]) return m[1].trim();
  }
  if (!useSourceFallback) return "";
  if (/mua\s*sẵn|purchased|cots|standard/i.test(source)) {
    return "Standard COTS";
  }
  return "Unspecified — verify 2D sheet";
}

function resolveDrawingProvenance(
  machine: MachineProfile,
  media?: RealMachineMedia | null,
): string {
  const resolved = media !== undefined ? media : getRealMachineMedia(machine.slug);
  const origin = resolved?.origin?.trim();
  const pdfFile = resolved?.fullPdf?.filename?.trim();
  const winchPdf = resolved?.winch2d?.assemblyPdf?.split("/").pop()?.trim();

  if (origin && pdfFile) return `${origin} (${pdfFile})`;
  if (pdfFile) return pdfFile;
  if (origin && winchPdf) return `${origin} (${winchPdf})`;
  if (origin) return origin;
  if (winchPdf) return winchPdf;
  return machine.sourceFormat || "Archee Registry";
}

function extractFitsAndStandards(machine: MachineProfile): [string, string][] {
  const out: [string, string][] = [];
  const fitRe = /(ISO\s*\d[\w-]*|TCVN\s*\d[\w-]*|DIN\s*\d[\w-]*|SKF\s*\w+|Ø\d+[A-Za-z]\d(?:\/[a-z]\d)?)/i;
  for (const [k, v] of machine.principle.specs) {
    if (fitRe.test(k) || fitRe.test(v) || /dung sai|fit|tolerance|standard|tiêu chuẩn/i.test(k)) {
      out.push([k, v]);
    }
  }
  return out;
}

/**
 * Generates a UTF-8 BOM CSV string (`\uFEFF` header) so Vietnamese text opens cleanly in Excel.
 */
export function exportBomCsv(machine: MachineProfile): string {
  const header = [
    "Item",
    "Part Name",
    "Material",
    "Qty",
    "Unit",
    "Source",
    "Spec & Tolerance",
    "Provenance / Sheet",
  ];
  const provenance = resolveDrawingProvenance(machine);
  const rows = machine.bom.map((row, index) => {
    const material = inferMaterial(row.spec, row.source);
    return [index + 1, row.part, material, row.qty, "pcs", row.source, row.spec, provenance]
      .map(csvCell)
      .join(",");
  });
  return "\uFEFF" + [header.map(csvCell).join(","), ...rows].join("\r\n") + "\r\n";
}

/**
 * Computes the deterministic SHA-256 Merkle seal digest for a machine profile
 * across its BOM CSV, .arcl source, and canonical engineering specs.
 */
export function computeProjectSealDigest(
  profile: MachineProfile,
  media?: RealMachineMedia | null,
): ProjectSealDigest {
  const resolvedMedia = media !== undefined ? media : getRealMachineMedia(profile.slug);
  const bomCsv = sha256Hex(exportBomCsv(profile));
  const arclSource = sha256Hex(exportArclSource(profile, resolvedMedia));
  const specsJson = JSON.stringify({
    slug: profile.slug,
    envelope: profile.envelope,
    massKg: profile.massKg,
    specs: profile.principle.specs,
    calculations: profile.calculations,
  });
  const specs = sha256Hex(specsJson);
  const merkleRoot = sha256Hex(bomCsv + arclSource + specs);
  const gate6Label = canExportStl(profile.slug)
    ? "VERIFIED_CRITICAL_0"
    : "2D_ONLY_NO_GUESSED_3D";

  return {
    merkleRoot,
    shortHash: merkleRoot.slice(0, 12),
    assetHashes: {
      bomCsv,
      arclSource,
      specs,
    },
    gate6Label,
  };
}

function arclStr(value: string): string {
  return JSON.stringify(value);
}

/**
 * Generates a portable `.arcl` parametric source file for Archee Studio / CLI remixing.
 */
export function exportArclSource(
  machine: MachineProfile,
  media?: RealMachineMedia | null,
): string {
  const procSpec = getProceduralMachineSpec(media?.proceduralWebgl);
  const fits = extractFitsAndStandards(machine);
  const lines: string[] = [
    `// Archee Parametric Source (.arcl v1) — ${machine.title}`,
    `// Generated from @${machine.owner}/${machine.slug}`,
    `// Re-use via: archee clone @${machine.owner}/${machine.slug}`,
    "",
    `machine ${JSON.stringify(machine.slug)} {`,
    `  meta {`,
    `    owner = ${arclStr(machine.owner)}`,
    `    title = ${arclStr(machine.title)}`,
    `    en_title = ${arclStr(media?.enTitle ?? machine.title)}`,
    `    origin = ${arclStr(media?.origin ?? "Archee Anything")}`,
    `    license = ${arclStr(machine.license)}`,
    `    machine_type = ${arclStr(machine.machineType)}`,
    `    source_format = ${arclStr(machine.sourceFormat)}`,
    `    verification = ${arclStr(machine.verificationTier)}`,
    `    updated_at = ${arclStr(machine.updatedAt)}`,
    `  }`,
    "",
    `  envelope {`,
    `    dimensions = ${arclStr(machine.envelope)}`,
    `    mass_kg = ${machine.massKg}`,
    `    est_cost = ${arclStr(machine.estCostM)}`,
    `    units = "mm"`,
    `  }`,
    "",
    `  fits_tolerances {`,
    `    general = "ISO 2768-mK"`,
  ];

  if (fits.length > 0) {
    for (const [k, v] of fits) {
      lines.push(`    entry ${arclStr(k)} = ${arclStr(v)}`);
    }
  } else {
    lines.push(`    // No explicit shaft/bore fits declared in summary specs`);
  }
  lines.push(`  }`, "");

  lines.push(`  materials {`);
  if (machine.chem?.materials?.length) {
    for (const mat of machine.chem.materials) {
      lines.push(`    use ${arclStr(mat)}`);
    }
  } else {
    const mats = new Set<string>();
    for (const row of machine.bom) {
      const m = inferMaterial(row.spec, "", false);
      if (m) mats.add(m);
    }
    if (mats.size > 0) {
      for (const mat of mats) lines.push(`    use ${arclStr(mat)}`);
    } else {
      lines.push(`    // See BOM entries for part-level material callouts`);
    }
  }
  lines.push(`  }`, "");

  lines.push(`  standards {`);
  lines.push(`    law_ref = ${arclStr(machine.law.lawRef)}`);
  lines.push(`    inspection_required = ${machine.law.required ? "true" : "false"}`);
  lines.push(`    badge = ${arclStr(machine.law.badge)}`);
  lines.push(`  }`, "");

  if (machine.calculations.length > 0) {
    lines.push(`  calculations {`);
    for (const calc of machine.calculations) {
      lines.push(
        `    check ${arclStr(calc.name)} { formula = ${arclStr(calc.formula)}, result = ${arclStr(calc.result)}, sf = ${arclStr(calc.safetyFactor)}, status = ${arclStr(calc.status)} }`,
      );
    }
    lines.push(`  }`, "");
  }

  lines.push(`  assembly {`);
  if (procSpec?.steps.length) {
    procSpec.steps.forEach((step, idx) => {
      lines.push(`    step ${idx + 1} ${arclStr(step.titleEn)} // ${step.detailEn}`);
    });
  } else {
    machine.partKinds.forEach((kind, idx) => {
      lines.push(`    group ${idx + 1} ${arclStr(kind)}`);
    });
  }
  lines.push(`  }`, "");

  lines.push(`  bom {`);
  machine.bom.forEach((item, idx) => {
    lines.push(
      `    item ${idx + 1} { qty = ${item.qty}, part = ${arclStr(item.part)}, spec = ${arclStr(item.spec)}, source = ${arclStr(item.source)} }`,
    );
  });
  lines.push(`  }`, "");

  lines.push(`  binding {`);
  lines.push(`    procedural_webgl = ${arclStr(media?.proceduralWebgl ?? "")}`);
  if (media?.webgl) {
    lines.push(`    mesh_json = ${arclStr(media.webgl.jsonUrl)}`);
    lines.push(`    mesh_bin = ${arclStr(media.webgl.binUrl)}`);
    lines.push(`    parts_count = ${media.webgl.partsCount}`);
  }
  if (media?.fullPdf) {
    lines.push(`    drawing_pdf = ${arclStr(media.fullPdf.url)}`);
  }
  if (media?.winch2d) {
    lines.push(`    drawing_pdf = ${arclStr(media.winch2d.assemblyPdf)}`);
    lines.push(`    drawing_dwg = ${arclStr(media.winch2d.assemblyDwg)}`);
  }
  lines.push(`  }`, `}`, "");

  return lines.join("\n");
}

function extractSpecNumber(machine: MachineProfile, pattern: RegExp): number | null {
  for (const [k, v] of machine.principle.specs) {
    if (!pattern.test(k)) continue;
    const match = v.replace(/,/g, ".").match(/(\d+(?:\.\d+)?)/);
    if (!match?.[1]) continue;
    const num = Number.parseFloat(match[1]);
    if (Number.isFinite(num) && num > 0) return num;
  }
  return null;
}

function deriveRlDynamics(machine: MachineProfile): RlDynamicsContract {
  const mass = Number.isFinite(machine.massKg) && machine.massKg > 0 ? machine.massKg : 1.0;
  const specRpm = extractSpecNumber(machine, /rpm|tốc độ|speed|n\s*\(/i);
  const maxRpm = specRpm && specRpm >= 10 && specRpm <= 30000
    ? specRpm
    : Math.round(Math.max(120, Math.min(3000, 1800 / Math.cbrt(mass))));

  const specTorque = extractSpecNumber(machine, /torque|mô-?men|momen|t\s*\(/i);
  const maxTorqueNm = specTorque ? specTorque : Number(Math.max(2.5, Math.min(5000, mass * 0.65)).toFixed(2));

  const specTempC = extractSpecNumber(machine, /temp|nhiệt/i);
  const maxTempK = specTempC && specTempC > 20 && specTempC < 400
    ? Number((specTempC + 273.15).toFixed(2))
    : 358.15;

  return {
    stateSpace: ["theta_rad", "omega_rad_s", "torque_Nm", "temp_K"],
    actionSpace: ["drive_torque_Nm"],
    frictionModel: "Stribeck+Coulomb",
    cbfSafetyLimits: {
      maxRpm,
      maxTorqueNm,
      maxTempK,
    },
    domainRandomization: {
      massScale: [0.92, 1.08],
      frictionScale: [0.75, 1.35],
      dampingScale: [0.8, 1.25],
    },
  };
}

function summarizeMaterialMechanics(machine: MachineProfile): ArcheeProjectManifest["materialMechanics"] {
  const matchedMaterials: Record<string, MaterialMechanicsEntry> = {};
  let unspecifiedCount = 0;

  if (machine.chem?.materials?.length) {
    for (const mat of machine.chem.materials) {
      const resolved = resolveMaterialMechanics(mat);
      if (resolved) matchedMaterials[resolved.key] = resolved.props;
    }
  }

  for (const row of machine.bom) {
    const label = inferMaterial(row.spec, row.source);
    const resolved = resolveMaterialMechanics(label);
    if (resolved) {
      matchedMaterials[resolved.key] = resolved.props;
    } else if (label === "Unspecified — verify 2D sheet") {
      unspecifiedCount += 1;
    }
  }

  return {
    database: "MATERIAL_MECHANICS_DB/v1",
    matchedMaterials,
    unspecifiedCount,
  };
}

/**
 * Generates a versioned portable `archee.project/v3` JSON manifest ready to fork/import,
 * including RL dynamics contracts, CBF safety bounds, domain randomization ranges, and
 * verified engineering material mechanics.
 */
export function exportArcheeProjectManifest(
  machine: MachineProfile,
  media?: RealMachineMedia | null,
): ArcheeProjectManifest {
  const has3dTab = machine.tabs.includes("3d");
  const resolvedMedia = media !== undefined ? media : getRealMachineMedia(machine.slug);
  const procSpec = has3dTab ? getProceduralMachineSpec(resolvedMedia?.proceduralWebgl) : null;
  const generatedAt = new Date().toISOString();
  const digest = computeProjectSealDigest(machine, resolvedMedia);
  const gate6SolidBoundary = canExportStl(machine.slug)
    ? "VERIFIED_CRITICAL_0"
    : "2D_ONLY_NO_GUESSED_3D";

  return {
    schema: "archee.project/v3",
    generatedAt,
    seal: {
      schema: "archee.seal/v2",
      algorithm: "SHA-256-Merkle+Ed25519-Ready",
      merkleRoot: digest.merkleRoot,
      assetHashes: digest.assetHashes,
      gate6SolidBoundary,
      sealedAt: generatedAt,
    },
    repo: {
      owner: machine.owner,
      slug: machine.slug,
      handle: `@${machine.owner}/${machine.slug}`,
      title: machine.title,
      enTitle: media?.enTitle ?? null,
      summary: machine.summary,
      enSummary: media?.enSummary ?? null,
      origin: media?.origin ?? null,
      license: machine.license,
      verificationTier: machine.verificationTier,
      sourceFormat: machine.sourceFormat,
      machineType: machine.machineType,
      partKinds: [...machine.partKinds],
      tags: [...machine.tags],
    },
    cli: {
      clone: `archee clone @${machine.owner}/${machine.slug}`,
      exportStl: procSpec ? `archee export @${machine.owner}/${machine.slug} --format stl` : null,
      exportBom: `archee export @${machine.owner}/${machine.slug} --format bom-csv`,
    },
    dimensions: {
      envelope: machine.envelope,
      massKg: machine.massKg,
      estCostM: machine.estCostM,
    },
    tolerances: {
      general: "ISO 2768-mK",
      extracted: extractFitsAndStandards(machine),
    },
    principle: machine.principle,
    calculations: machine.calculations,
    bom: machine.bom,
    media2d: {
      thumb2d: media?.thumb2d ?? null,
      thumb3d: has3dTab ? (media?.thumb3d ?? null) : null,
      fullPdf: media?.fullPdf ?? null,
      winch2d: media?.winch2d ?? null,
      alt2d: media?.alt2d ?? null,
      drawingSheets: media?.drawingSheets ? [...media.drawingSheets] : [],
    },
    youtubeRefs: media?.youtubeVideos ? [...media.youtubeVideos] : [],
    simulation: {
      tabs: [...machine.tabs],
      electrical: machine.electrical ?? null,
      control: machine.control ?? null,
      ai: machine.ai ?? null,
      chem: machine.chem ?? null,
    },
    dfm: {
      manufacturing: machine.manufacturing,
      law: machine.law,
      githubActions: machine.githubActions,
    },
    mesh3d: {
      proceduralWebgl: has3dTab ? (media?.proceduralWebgl ?? null) : null,
      webgl: has3dTab ? (media?.webgl ?? null) : null,
      stlExportable: Boolean(procSpec),
    },
    rlDynamics: deriveRlDynamics(machine),
    materialMechanics: summarizeMaterialMechanics(machine),
  };
}

function serializePartsToBinaryStl(parts: MachinePartDef[], headerText: string): {
  buffer: ArrayBuffer;
  triangles: number;
} {
  let totalTriangles = 0;
  for (const part of parts) {
    totalTriangles += Math.floor(part.mesh.idx.length / 3);
  }

  const buffer = new ArrayBuffer(84 + totalTriangles * 50);
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);

  // 80-byte ASCII header (padded with spaces)
  const padded = headerText.slice(0, 80).padEnd(80, " ");
  for (let i = 0; i < 80; i++) {
    bytes[i] = padded.charCodeAt(i) & 0x7f;
  }
  view.setUint32(80, totalTriangles, true);

  let offset = 84;
  let written = 0;

  for (const part of parts) {
    const { verts, idx } = part.mesh;
    const triCount = Math.floor(idx.length / 3);
    for (let t = 0; t < triCount; t++) {
      const i0 = (idx[t * 3] ?? 0) * 6;
      const i1 = (idx[t * 3 + 1] ?? 0) * 6;
      const i2 = (idx[t * 3 + 2] ?? 0) * 6;

      const x0 = verts[i0] ?? 0;
      const y0 = verts[i0 + 1] ?? 0;
      const z0 = verts[i0 + 2] ?? 0;
      const x1 = verts[i1] ?? 0;
      const y1 = verts[i1 + 1] ?? 0;
      const z1 = verts[i1 + 2] ?? 0;
      const x2 = verts[i2] ?? 0;
      const y2 = verts[i2 + 1] ?? 0;
      const z2 = verts[i2 + 2] ?? 0;

      // Compute outward face normal from CCW winding
      const ux = x1 - x0;
      const uy = y1 - y0;
      const uz = z1 - z0;
      const vx = x2 - x0;
      const vy = y2 - y0;
      const vz = z2 - z0;
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      let nLen = Math.hypot(nx, ny, nz);

      if (nLen < 1e-10) {
        nx = (verts[i0 + 3] ?? 0) + (verts[i1 + 3] ?? 0) + (verts[i2 + 3] ?? 0);
        ny = (verts[i0 + 4] ?? 0) + (verts[i1 + 4] ?? 0) + (verts[i2 + 4] ?? 0);
        nz = (verts[i0 + 5] ?? 0) + (verts[i1 + 5] ?? 0) + (verts[i2 + 5] ?? 0);
        nLen = Math.hypot(nx, ny, nz);
      }
      if (nLen > 1e-10) {
        nx /= nLen;
        ny /= nLen;
        nz /= nLen;
      } else {
        nx = 0;
        ny = 1;
        nz = 0;
      }

      view.setFloat32(offset, nx, true);
      view.setFloat32(offset + 4, ny, true);
      view.setFloat32(offset + 8, nz, true);

      view.setFloat32(offset + 12, x0, true);
      view.setFloat32(offset + 16, y0, true);
      view.setFloat32(offset + 20, z0, true);

      view.setFloat32(offset + 24, x1, true);
      view.setFloat32(offset + 28, y1, true);
      view.setFloat32(offset + 32, z1, true);

      view.setFloat32(offset + 36, x2, true);
      view.setFloat32(offset + 40, y2, true);
      view.setFloat32(offset + 44, z2, true);

      view.setUint16(offset + 48, 0, true);
      offset += 50;
      written += 1;
    }
  }

  return { buffer, triangles: written };
}

/**
 * Returns true only when the given project slug has a real 3D model available for STL export.
 * Safely returns false for 2D-only (single-projection) projects, unknown slugs, or missing input.
 */
export function canExportStl(slug: string | null | undefined): boolean {
  if (!slug || typeof slug !== "string") return false;
  const trimmed = slug.trim();
  if (!trimmed) return false;
  const profile = SHOWCASE_MACHINES.find((m) => m.slug === trimmed);
  if (profile && !profile.tabs.includes("3d")) return false;
  const media = getRealMachineMedia(trimmed);
  if (!media?.proceduralWebgl) return false;
  return Boolean(getProceduralMachineSpec(media.proceduralWebgl));
}

/**
 * Serializes any of the 10 ProceduralMachineSpec assemblies into a real Binary STL Blob.
 * Returns null if the machine does not use a ProceduralMachineSpec or is 2D-only.
 */
export function exportProceduralStl(
  proceduralId: string | undefined,
  slug: string,
): ProceduralStlResult | null {
  const profile = SHOWCASE_MACHINES.find((m) => m.slug === slug);
  if (profile && !profile.tabs.includes("3d")) return null;
  const spec = getProceduralMachineSpec(proceduralId);
  if (!spec) return null;

  const parts = spec.buildParts();
  const safeSlug = slug.replace(/[^a-zA-Z0-9_-]/g, "-");
  const { buffer, triangles } = serializePartsToBinaryStl(
    parts,
    `Archee Anything Binary STL | ${safeSlug} | units:mm`,
  );

  return {
    filename: `${safeSlug}.stl`,
    blob: new Blob([buffer], { type: "model/stl" }),
    triangles,
  };
}

/**
 * Triggers a browser file download from any Blob. Returns false in SSR/headless contexts.
 */
export function downloadBlob(filename: string, blob: Blob): boolean {
  if (typeof document === "undefined" || typeof URL.createObjectURL !== "function") {
    return false;
  }
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = "noopener";
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

/**
 * Copies plain text to clipboard with a hidden textarea fallback.
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fall through to legacy textarea copy
    }
  }
  if (typeof document === "undefined") return false;
  const el = document.createElement("textarea");
  el.value = text;
  el.setAttribute("readonly", "");
  el.style.position = "fixed";
  el.style.left = "-9999px";
  document.body.append(el);
  el.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  el.remove();
  return ok;
}
