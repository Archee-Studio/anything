import type { MachineProfile } from "../data/machines";
import { escapeHtml } from "./html";

export type ArclWorkbenchKind =
  | "gearbox"
  | "coupling"
  | "winch"
  | "planetary3dp"
  | "extruder3dp"
  | "generic";

export interface ArclPreset {
  id: string;
  labelVi: string;
  labelEn: string;
  tone: "normal" | "heavy" | "overload";
  autoScale: boolean;
  values: Record<string, number | string>;
}

export interface ArclMetricCard {
  labelVi: string;
  labelEn: string;
  value: string;
  sub: string;
  status: "neutral" | "pass" | "warn" | "fail";
}

export interface ArclDiffLine {
  kind: "same" | "removed" | "added";
  text: string;
}

export interface ArclComputedState {
  kind: ArclWorkbenchKind;
  is2dOnly: boolean;
  values: Record<string, number | string>;
  autoScale: boolean;
  metrics: ArclMetricCard[];
  status: "pass" | "warn" | "fail";
  statusLabelVi: string;
  statusLabelEn: string;
  deltaPillsVi: string[];
  deltaPillsEn: string[];
  svgMarkup: string;
  diffLines: ArclDiffLine[];
}

const SINGLE_VIEW_2D_ONLY_SLUGS = new Set([
  "de2-hk241-gearbox",
  "me2089-no01-bearing",
  "hk251-worm-shaft",
]);

const STUDIO_URL = "https://studio.archee.studio";
const STYLE_ID = "archee-arcl-wb-styles";

const ISO_MODULES = [1.5, 2.0, 2.25, 2.5, 2.75, 3.0, 3.5, 4.0, 4.5, 5.0, 6.0, 8.0];

function snapIsoModule(raw: number): number {
  let best = ISO_MODULES[0] ?? 2.5;
  let bestDist = Math.abs(raw - best);
  for (const m of ISO_MODULES) {
    const d = Math.abs(raw - m);
    if (d < bestDist) {
      best = m;
      bestDist = d;
    }
  }
  return best;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function num(v: number | string | undefined, fallback: number): number {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string") {
    const parsed = Number.parseFloat(v);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function sanitizeIdent(slug: string): string {
  const cleaned = slug.replaceAll(/[^a-zA-Z0-9_]/g, "_").replace(/^_+|_+$/g, "");
  return cleaned.length > 0 ? cleaned : "machine";
}

function resolveKind(slug: string): ArclWorkbenchKind {
  if (slug === "hop-giam-toc-2-cap") return "gearbox";
  if (slug === "me2090-tuan44-coupling") return "coupling";
  if (slug === "tang-toi-keo-de3") return "winch";
  if (slug === "planetary-gearbox-3dp") return "planetary3dp";
  if (slug === "voron-extruder-3dp") return "extruder3dp";
  return "generic";
}

function parseEnvelope(envelope: string): [number, number, number] {
  const matches = envelope.match(/\d+(?:\.\d+)?/g);
  if (!matches || matches.length < 3) return [240, 180, 160];
  return [
    Math.max(40, Number.parseFloat(matches[0] ?? "240")),
    Math.max(40, Number.parseFloat(matches[1] ?? "180")),
    Math.max(40, Number.parseFloat(matches[2] ?? "160")),
  ];
}

function buildPresets(profile: MachineProfile, kind: ArclWorkbenchKind): ArclPreset[] {
  if (kind === "gearbox") {
    return [
      {
        id: "7kw",
        labelVi: "7 kW",
        labelEn: "7 kW",
        tone: "normal",
        autoScale: true,
        values: {
          power_kW: 7.0,
          n1_rpm: 1440,
          ratio_u: 16.0,
          eta: 0.94,
          a_w_mm: 135,
          b_w_mm: 42,
          m_n_mm: 2.5,
          d3_mm: 45,
          z1: 21,
          z2: 84,
          z3: 21,
          z4: 84,
          material: "42CrMo4",
        },
      },
      {
        id: "11kw",
        labelVi: "11 kW",
        labelEn: "11 kW",
        tone: "normal",
        autoScale: true,
        values: {
          power_kW: 11.0,
          n1_rpm: 1440,
          ratio_u: 16.0,
          eta: 0.94,
          a_w_mm: 157,
          b_w_mm: 49,
          m_n_mm: 3.0,
          d3_mm: 52,
          z1: 21,
          z2: 84,
          z3: 21,
          z4: 84,
          material: "42CrMo4",
        },
      },
      {
        id: "15kw",
        labelVi: "15 kW",
        labelEn: "15 kW",
        tone: "heavy",
        autoScale: true,
        values: {
          power_kW: 15.0,
          n1_rpm: 1440,
          ratio_u: 16.0,
          eta: 0.94,
          a_w_mm: 174,
          b_w_mm: 54,
          m_n_mm: 3.5,
          d3_mm: 58,
          z1: 21,
          z2: 84,
          z3: 21,
          z4: 84,
          material: "42CrMo4",
        },
      },
      {
        id: "22kw",
        labelVi: "22 kW (Overload)",
        labelEn: "22 kW (Overload)",
        tone: "overload",
        autoScale: false,
        values: {
          power_kW: 22.0,
          n1_rpm: 1440,
          ratio_u: 16.0,
          eta: 0.94,
          a_w_mm: 157,
          b_w_mm: 49,
          m_n_mm: 3.0,
          d3_mm: 52,
          z1: 21,
          z2: 84,
          z3: 21,
          z4: 84,
          material: "42CrMo4",
        },
      },
    ];
  }

  if (kind === "coupling") {
    return [
      {
        id: "d40",
        labelVi: "Ø40 · 250 N·m",
        labelEn: "Ø40 · 250 N·m",
        tone: "normal",
        autoScale: true,
        values: {
          torque_Nm: 250,
          shaft_d_mm: 40,
          flange_D_mm: 145,
          bolt_circle_D0_mm: 105,
          bolt_count: 6,
          bolt_d_mm: 10,
          hub_len_mm: 68,
          material: "C45",
        },
      },
      {
        id: "d50",
        labelVi: "Ø50 · 520 N·m",
        labelEn: "Ø50 · 520 N·m",
        tone: "heavy",
        autoScale: true,
        values: {
          torque_Nm: 520,
          shaft_d_mm: 50,
          flange_D_mm: 175,
          bolt_circle_D0_mm: 130,
          bolt_count: 6,
          bolt_d_mm: 12,
          hub_len_mm: 84,
          material: "C45",
        },
      },
      {
        id: "d60",
        labelVi: "Ø60 · 950 N·m",
        labelEn: "Ø60 · 950 N·m",
        tone: "overload",
        autoScale: false,
        values: {
          torque_Nm: 950,
          shaft_d_mm: 60,
          flange_D_mm: 165,
          bolt_circle_D0_mm: 122,
          bolt_count: 6,
          bolt_d_mm: 10,
          hub_len_mm: 82,
          material: "C45",
        },
      },
    ];
  }

  if (kind === "winch") {
    return [
      {
        id: "50kg",
        labelVi: "50 kg",
        labelEn: "50 kg",
        tone: "normal",
        autoScale: true,
        values: {
          load_kg: 50,
          drum_D_mm: 110,
          drum_len_mm: 140,
          rope_d_mm: 6.0,
          ratio_u: 12.0,
          eta: 0.88,
          material: "C45",
        },
      },
      {
        id: "100kg",
        labelVi: "100 kg",
        labelEn: "100 kg",
        tone: "heavy",
        autoScale: true,
        values: {
          load_kg: 100,
          drum_D_mm: 138,
          drum_len_mm: 172,
          rope_d_mm: 8.0,
          ratio_u: 12.0,
          eta: 0.88,
          material: "C45",
        },
      },
      {
        id: "180kg",
        labelVi: "180 kg",
        labelEn: "180 kg",
        tone: "overload",
        autoScale: false,
        values: {
          load_kg: 180,
          drum_D_mm: 110,
          drum_len_mm: 140,
          rope_d_mm: 6.0,
          ratio_u: 12.0,
          eta: 0.88,
          material: "C45",
        },
      },
    ];
  }

  if (kind === "planetary3dp") {
    return [
      {
        id: "m20",
        labelVi: "m=2.0 · 4:1 (Standard)",
        labelEn: "m=2.0 · 4:1 (Standard)",
        tone: "normal",
        autoScale: true,
        values: {
          module_mm: 2.0,
          z_sun: 12,
          z_planet: 12,
          z_ring: 36,
          clearance_mm: 0.25,
          layer_mm: 0.2,
          infill_pct: 35,
          material: "PETG-CF",
        },
      },
      {
        id: "m15",
        labelVi: "m=1.5 · Compact",
        labelEn: "m=1.5 · Compact",
        tone: "normal",
        autoScale: true,
        values: {
          module_mm: 1.5,
          z_sun: 12,
          z_planet: 12,
          z_ring: 36,
          clearance_mm: 0.24,
          layer_mm: 0.16,
          infill_pct: 35,
          material: "PETG-CF",
        },
      },
      {
        id: "m25",
        labelVi: "m=2.5 · High-Torque",
        labelEn: "m=2.5 · High-Torque",
        tone: "heavy",
        autoScale: true,
        values: {
          module_mm: 2.5,
          z_sun: 12,
          z_planet: 12,
          z_ring: 36,
          clearance_mm: 0.28,
          layer_mm: 0.2,
          infill_pct: 50,
          material: "PETG-CF",
        },
      },
      {
        id: "fused",
        labelVi: "0.10 mm gap (Fused · FAIL)",
        labelEn: "0.10 mm gap (Fused · FAIL)",
        tone: "overload",
        autoScale: false,
        values: {
          module_mm: 2.0,
          z_sun: 12,
          z_planet: 12,
          z_ring: 36,
          clearance_mm: 0.1,
          layer_mm: 0.2,
          infill_pct: 35,
          material: "PETG-CF",
        },
      },
    ];
  }

  if (kind === "extruder3dp") {
    return [
      {
        id: "pla12",
        labelVi: "1.75 mm PLA · 12 mm³/s",
        labelEn: "1.75 mm PLA · 12 mm³/s",
        tone: "normal",
        autoScale: true,
        values: {
          filament_mm: 1.75,
          nozzle_mm: 0.4,
          gear_ratio: 5.0,
          flow_mm3_s: 12,
          material: "PLA",
        },
      },
      {
        id: "petgcf18",
        labelVi: "1.75 mm PETG-CF · 18 mm³/s",
        labelEn: "1.75 mm PETG-CF · 18 mm³/s",
        tone: "heavy",
        autoScale: true,
        values: {
          filament_mm: 1.75,
          nozzle_mm: 0.4,
          gear_ratio: 5.0,
          flow_mm3_s: 18,
          material: "PETG-CF",
        },
      },
      {
        id: "skip36",
        labelVi: "High-Flow · 36 mm³/s (Skip · FAIL)",
        labelEn: "High-Flow · 36 mm³/s (Skip · FAIL)",
        tone: "overload",
        autoScale: false,
        values: {
          filament_mm: 1.75,
          nozzle_mm: 0.4,
          gear_ratio: 5.0,
          flow_mm3_s: 36,
          material: "ASA",
        },
      },
    ];
  }

  const [envL, envW, envH] = parseEnvelope(profile.envelope);
  const baseMass = Math.max(0.5, profile.massKg);
  const is2dOnly = SINGLE_VIEW_2D_ONLY_SLUGS.has(profile.slug);

  const scaleEnv = (loadFactor: number, scale: boolean) => {
    const f = scale ? Math.cbrt(loadFactor) : 1;
    return {
      load_factor: Number(loadFactor.toFixed(2)),
      length_mm: Math.round(envL * f),
      width_mm: Math.round(envW * f),
      height_mm: Math.round(envH * f),
      base_mass_kg: Number(baseMass.toFixed(2)),
      geometry_mode: is2dOnly ? "2D_ONLY_NO_GUESSED_3D" : "FULL_3D_PARAMETRIC",
    };
  };

  return [
    {
      id: "base",
      labelVi: "Baseline 1.0×",
      labelEn: "Baseline 1.0×",
      tone: "normal",
      autoScale: true,
      values: scaleEnv(1.0, true),
    },
    {
      id: "heavy",
      labelVi: "Heavy 1.5×",
      labelEn: "Heavy 1.5×",
      tone: "heavy",
      autoScale: true,
      values: scaleEnv(1.5, true),
    },
    {
      id: "overload",
      labelVi: "Overload 2.2×",
      labelEn: "Overload 2.2×",
      tone: "overload",
      autoScale: false,
      values: scaleEnv(2.2, false),
    },
  ];
}

function formatArclText(
  profile: MachineProfile,
  kind: ArclWorkbenchKind,
  values: Record<string, number | string>,
): string {
  const ident = sanitizeIdent(profile.slug);
  const is2dOnly = SINGLE_VIEW_2D_ONLY_SLUGS.has(profile.slug);
  const lines: string[] = [];

  lines.push(`// Archee Arc-Lang (.arcl) — ${profile.owner}/${profile.slug}`);
  if (is2dOnly) {
    lines.push(`// Honesty lock: single-view exam drawing (no guessed 3D depth)`);
  }
  lines.push(`machine ${ident} {`);

  if (kind === "gearbox") {
    lines.push(`  power_kW      = ${num(values.power_kW, 7.0).toFixed(1)}`);
    lines.push(`  n1_rpm        = ${Math.round(num(values.n1_rpm, 1440))}`);
    lines.push(`  ratio_u       = ${num(values.ratio_u, 16.0).toFixed(1)}`);
    lines.push(`  eta           = ${num(values.eta, 0.94).toFixed(2)}`);
    lines.push(`  a_w_mm        = ${Math.round(num(values.a_w_mm, 135))}`);
    lines.push(`  b_w_mm        = ${Math.round(num(values.b_w_mm, 42))}`);
    lines.push(`  m_n_mm        = ${num(values.m_n_mm, 2.5).toFixed(2)}`);
    lines.push(`  d3_mm         = ${Math.round(num(values.d3_mm, 45))}`);
    lines.push(`  z1            = ${Math.round(num(values.z1, 21))}`);
    lines.push(`  z2            = ${Math.round(num(values.z2, 84))}`);
    lines.push(`  z3            = ${Math.round(num(values.z3, 21))}`);
    lines.push(`  z4            = ${Math.round(num(values.z4, 84))}`);
    lines.push(`  material      = "${String(values.material ?? "42CrMo4")}"`);
    lines.push(`  standard      = "ISO 6336"`);
    lines.push(`  geometry_mode = "FULL_3D_PARAMETRIC"`);
  } else if (kind === "coupling") {
    lines.push(`  torque_Nm         = ${Math.round(num(values.torque_Nm, 250))}`);
    lines.push(`  shaft_d_mm        = ${Math.round(num(values.shaft_d_mm, 40))}`);
    lines.push(`  flange_D_mm       = ${Math.round(num(values.flange_D_mm, 145))}`);
    lines.push(`  bolt_circle_D0_mm = ${Math.round(num(values.bolt_circle_D0_mm, 105))}`);
    lines.push(`  bolt_count        = ${Math.round(num(values.bolt_count, 6))}`);
    lines.push(`  bolt_d_mm         = ${Math.round(num(values.bolt_d_mm, 10))}`);
    lines.push(`  hub_len_mm        = ${Math.round(num(values.hub_len_mm, 68))}`);
    lines.push(`  material          = "${String(values.material ?? "C45")}"`);
    lines.push(`  geometry_mode     = "FULL_3D_PARAMETRIC"`);
  } else if (kind === "winch") {
    lines.push(`  load_kg       = ${Math.round(num(values.load_kg, 50))}`);
    lines.push(`  drum_D_mm     = ${Math.round(num(values.drum_D_mm, 110))}`);
    lines.push(`  drum_len_mm   = ${Math.round(num(values.drum_len_mm, 140))}`);
    lines.push(`  rope_d_mm     = ${num(values.rope_d_mm, 6.0).toFixed(1)}`);
    lines.push(`  ratio_u       = ${num(values.ratio_u, 12.0).toFixed(1)}`);
    lines.push(`  eta           = ${num(values.eta, 0.88).toFixed(2)}`);
    lines.push(`  material      = "${String(values.material ?? "C45")}"`);
    lines.push(`  geometry_mode = "FULL_3D_PARAMETRIC"`);
  } else if (kind === "planetary3dp") {
    lines.push(`  module_mm     = ${num(values.module_mm, 2.0).toFixed(2)}`);
    lines.push(`  z_sun         = ${Math.round(num(values.z_sun, 12))}`);
    lines.push(`  z_planet      = ${Math.round(num(values.z_planet, 12))}`);
    lines.push(`  z_ring        = ${Math.round(num(values.z_ring, 36))}`);
    lines.push(`  clearance_mm  = ${num(values.clearance_mm, 0.25).toFixed(2)}`);
    lines.push(`  layer_mm      = ${num(values.layer_mm, 0.2).toFixed(2)}`);
    lines.push(`  infill_pct    = ${Math.round(num(values.infill_pct, 35))}`);
    lines.push(`  material      = "${String(values.material ?? "PETG-CF")}"`);
    lines.push(`  process       = "FDM_PRINT_IN_PLACE"`);
    lines.push(`  geometry_mode = "FULL_3D_PARAMETRIC"`);
  } else if (kind === "extruder3dp") {
    lines.push(`  filament_mm   = ${num(values.filament_mm, 1.75).toFixed(2)}`);
    lines.push(`  nozzle_mm     = ${num(values.nozzle_mm, 0.4).toFixed(2)}`);
    lines.push(`  gear_ratio    = ${num(values.gear_ratio, 5.0).toFixed(1)}`);
    lines.push(`  flow_mm3_s    = ${num(values.flow_mm3_s, 12).toFixed(1)}`);
    lines.push(`  material      = "${String(values.material ?? "ASA")}"`);
    lines.push(`  process       = "FDM_DIRECT_DRIVE"`);
    lines.push(`  geometry_mode = "FULL_3D_PARAMETRIC"`);
  } else {
    const [envL, envW, envH] = parseEnvelope(profile.envelope);
    lines.push(`  load_factor   = ${num(values.load_factor, 1.0).toFixed(2)}`);
    lines.push(`  length_mm     = ${Math.round(num(values.length_mm, envL))}`);
    lines.push(`  width_mm      = ${Math.round(num(values.width_mm, envW))}`);
    lines.push(`  height_mm     = ${Math.round(num(values.height_mm, envH))}`);
    lines.push(`  base_mass_kg  = ${num(values.base_mass_kg, profile.massKg).toFixed(2)}`);
    lines.push(
      `  geometry_mode = "${String(values.geometry_mode ?? (is2dOnly ? "2D_ONLY_NO_GUESSED_3D" : "FULL_3D_PARAMETRIC"))}"`,
    );
  }

  lines.push(`}`);
  return lines.join("\n");
}

function parseArclText(source: string, fallback: Record<string, number | string>): Record<string, number | string> {
  const out: Record<string, number | string> = { ...fallback };
  const lines = source.split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.replace(/\/\/.*$/, "").trim();
    const match = line.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*=\s*(.+)$/);
    if (!match) continue;
    const key = match[1];
    const rhs = match[2];
    if (!key || !rhs) continue;
    const val = rhs.trim().replace(/[,;]+$/, "");
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      out[key] = val.slice(1, -1);
      continue;
    }
    const parsed = Number.parseFloat(val);
    if (Number.isFinite(parsed)) {
      out[key] = parsed;
    }
  }
  return out;
}

function buildDiffLines(baseText: string, currentText: string): ArclDiffLine[] {
  const baseLines = baseText.split(/\r?\n/);
  const currLines = currentText.split(/\r?\n/);
  const maxLen = Math.max(baseLines.length, currLines.length);
  const diff: ArclDiffLine[] = [];
  for (let i = 0; i < maxLen; i += 1) {
    const b = baseLines[i] ?? "";
    const c = currLines[i] ?? "";
    if (b !== c) {
      if (b.length > 0) diff.push({ kind: "removed", text: b });
      if (c.length > 0) diff.push({ kind: "added", text: c });
    }
  }
  return diff;
}

function computeGearboxSvg(
  aw: number,
  bw: number,
  d3: number,
  sigmaH: number,
  powerKw: number,
  isFail: boolean,
  z1: number,
  z2: number,
  z3: number,
  z4: number,
  lang: "vi" | "en",
): string {
  // Visual scale centered on the 7 -> 22 kW range so growth is unmistakable.
  const scale = clamp((aw / 135) * 1.0, 0.72, 1.48);
  const bwPx = clamp(18 * (bw / 42), 12, 34);
  const gear1R = 16 * scale;
  const gear2R = 46 * scale;
  const gear3R = 18 * scale;
  const gear4R = 50 * scale;
  const shaftR = clamp(5.5 * (d3 / 45), 4, 10);

  const cx = 195;
  const cy = 104;
  const housingW = clamp(148 + (aw - 135) * 1.35, 130, 248);
  const housingH = clamp(106 + (aw - 135) * 0.72, 96, 146);
  const hx = cx - housingW / 2;
  const hy = cy - housingH / 2;

  const awLineY = hy + housingH + 18;
  const shaft1X = cx - housingW * 0.25;
  const shaft2X = cx;
  const shaft3X = cx + housingW * 0.25;
  const stageOffset = clamp((aw / 135) * 24, 20, 34);

  const stressColor = isFail ? "var(--danger)" : sigmaH > 505 ? "var(--warn)" : "var(--success)";
  const accent = isFail ? "var(--danger)" : "var(--primary)";
  const statusTag = isFail
    ? "OVERLOAD"
    : "PASS";

  return `
    <svg class="awb-svg" viewBox="0 0 390 276" role="img" aria-label="Gearbox parametric cross-section">
      <defs>
        <pattern id="awb-grid" width="18" height="18" patternUnits="userSpaceOnUse">
          <path d="M 18 0 L 0 0 0 18" fill="none" stroke="var(--hair)" stroke-width="0.7" />
        </pattern>
        <marker id="awb-arrow" viewBox="0 0 8 8" refX="4" refY="4" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M 0 1 L 8 4 L 0 7 z" fill="${accent}" />
        </marker>
      </defs>
      <rect width="390" height="276" fill="url(#awb-grid)" />

      <!-- Top status strip -->
      <text x="14" y="20" class="awb-svg-title">${escapeHtml(lang === "vi" ? "MẶT CẮT HỘP GIẢM TỐC 2 CẤP" : "2-STAGE GEARBOX SECTION")}</text>
      <text x="376" y="20" text-anchor="end" class="awb-svg-badge" fill="${stressColor}">${escapeHtml(statusTag)} · ${Math.round(sigmaH)} MPa</text>

      <!-- Outer cast housing -->
      <rect x="${hx.toFixed(1)}" y="${hy.toFixed(1)}" width="${housingW.toFixed(1)}" height="${housingH.toFixed(1)}" rx="10"
        fill="var(--surface)" fill-opacity="0.78" stroke="${isFail ? "var(--danger)" : "var(--fg)"}" stroke-width="1.6" stroke-dasharray="${isFail ? "6 3" : "none"}" />

      <!-- Centerline -->
      <line x1="${(hx - 24).toFixed(1)}" y1="${cy}" x2="${(hx + housingW + 24).toFixed(1)}" y2="${cy}"
        stroke="var(--muted)" stroke-width="0.9" stroke-dasharray="10 4 2 4" />

      <!-- Input shaft (left) -->
      <rect x="${(hx - 26).toFixed(1)}" y="${(cy - shaftR * 0.72).toFixed(1)}" width="${(stageOffset + 42).toFixed(1)}" height="${(shaftR * 1.44).toFixed(1)}" rx="2"
        fill="var(--surface-elev)" stroke="var(--fg)" stroke-width="1.1" />

      <!-- Output shaft (right) -->
      <rect x="${(shaft3X - 18).toFixed(1)}" y="${(cy - shaftR).toFixed(1)}" width="${(hx + housingW + 28 - (shaft3X - 18)).toFixed(1)}" height="${(shaftR * 2).toFixed(1)}" rx="2"
        fill="var(--surface-elev)" stroke="${accent}" stroke-width="1.3" />

      <!-- Intermediate shaft (lower axis visual hint) -->
      <rect x="${(shaft1X - 10).toFixed(1)}" y="${(cy + stageOffset - 3.5).toFixed(1)}" width="${(shaft3X - shaft1X + 20).toFixed(1)}" height="7" rx="2"
        fill="var(--surface-elev)" stroke="var(--muted)" stroke-width="1" />

      <!-- Stage 1 gears (z1, z2) -->
      <rect x="${(shaft1X - bwPx / 2).toFixed(1)}" y="${(cy - gear1R).toFixed(1)}" width="${bwPx.toFixed(1)}" height="${(gear1R * 2).toFixed(1)}" rx="2"
        fill="${accent}" fill-opacity="0.22" stroke="${accent}" stroke-width="1.3" />
      <rect x="${(shaft1X - bwPx / 2).toFixed(1)}" y="${(cy + stageOffset - gear2R * 0.56).toFixed(1)}" width="${bwPx.toFixed(1)}" height="${(gear2R * 1.12).toFixed(1)}" rx="2"
        fill="var(--tint)" stroke="var(--fg)" stroke-width="1.2" />

      <!-- Stage 2 gears (z3, z4) -->
      <rect x="${(shaft2X + bwPx * 0.4).toFixed(1)}" y="${(cy + stageOffset - gear3R * 0.85).toFixed(1)}" width="${bwPx.toFixed(1)}" height="${(gear3R * 1.7).toFixed(1)}" rx="2"
        fill="var(--tint)" stroke="var(--fg)" stroke-width="1.2" />
      <rect x="${(shaft2X + bwPx * 0.4).toFixed(1)}" y="${(cy - gear4R * 0.72).toFixed(1)}" width="${(bwPx * 1.08).toFixed(1)}" height="${(gear4R * 1.44).toFixed(1)}" rx="2"
        fill="${accent}" fill-opacity="0.22" stroke="${accent}" stroke-width="1.3" />

      <!-- Gear tooth labels -->
      <text x="${shaft1X.toFixed(1)}" y="${(cy - gear1R - 6).toFixed(1)}" text-anchor="middle" class="awb-svg-dim">z1=${Math.round(z1)}</text>
      <text x="${shaft1X.toFixed(1)}" y="${(cy + stageOffset + gear2R * 0.56 + 11).toFixed(1)}" text-anchor="middle" class="awb-svg-dim">z2=${Math.round(z2)}</text>
      <text x="${(shaft2X + bwPx * 0.94).toFixed(1)}" y="${(cy + stageOffset + gear3R * 0.85 + 11).toFixed(1)}" text-anchor="middle" class="awb-svg-dim">z3=${Math.round(z3)}</text>
      <text x="${(shaft2X + bwPx * 0.94).toFixed(1)}" y="${(cy - gear4R * 0.72 - 6).toFixed(1)}" text-anchor="middle" class="awb-svg-dim">z4=${Math.round(z4)}</text>

      <!-- Dimension: center distance a_w -->
      <line x1="${hx.toFixed(1)}" y1="${awLineY.toFixed(1)}" x2="${(hx + housingW).toFixed(1)}" y2="${awLineY.toFixed(1)}"
        stroke="${accent}" stroke-width="1.2" marker-start="url(#awb-arrow)" marker-end="url(#awb-arrow)" />
      <line x1="${hx.toFixed(1)}" y1="${(hy + housingH + 4).toFixed(1)}" x2="${hx.toFixed(1)}" y2="${(awLineY + 7).toFixed(1)}" stroke="var(--muted)" stroke-width="0.8" />
      <line x1="${(hx + housingW).toFixed(1)}" y1="${(hy + housingH + 4).toFixed(1)}" x2="${(hx + housingW).toFixed(1)}" y2="${(awLineY + 7).toFixed(1)}" stroke="var(--muted)" stroke-width="0.8" />
      <text x="${cx}" y="${(awLineY + 15).toFixed(1)}" text-anchor="middle" class="awb-svg-dim-strong" fill="${accent}">
        a_w = ${Math.round(aw)} mm · b_w = ${Math.round(bw)} mm · P = ${powerKw.toFixed(1)} kW
      </text>

      <!-- Output shaft diameter callout -->
      <text x="${(hx + housingW + 26).toFixed(1)}" y="${(cy - shaftR - 6).toFixed(1)}" text-anchor="end" class="awb-svg-dim-strong" fill="var(--fg)">Ød3=${Math.round(d3)}</text>

      <!-- Stress bar at bottom -->
      <rect x="26" y="256" width="338" height="6" rx="3" fill="var(--surface-elev)" />
      <rect x="26" y="256" width="${clamp((sigmaH / 700) * 338, 12, 338).toFixed(1)}" height="6" rx="3" fill="${stressColor}" />
      <line x1="${(26 + (560 / 700) * 338).toFixed(1)}" y1="252" x2="${(26 + (560 / 700) * 338).toFixed(1)}" y2="265" stroke="var(--danger)" stroke-width="1.3" />
      <text x="${(26 + (560 / 700) * 338).toFixed(1)}" y="248" text-anchor="middle" class="awb-svg-dim" fill="var(--danger)">560 MPa</text>
    </svg>
  `;
}

function computeCouplingSvg(
  dShaft: number,
  dFlange: number,
  d0: number,
  boltCount: number,
  boltD: number,
  tauBolt: number,
  isFail: boolean,
  lang: "vi" | "en",
): string {
  const cx = 195;
  const cy = 126;
  const pxPerMm = 0.72;
  const rFlange = clamp((dFlange / 2) * pxPerMm, 44, 78);
  const rBoltCircle = clamp((d0 / 2) * pxPerMm, 30, rFlange - 11);
  const rShaft = clamp((dShaft / 2) * pxPerMm, 12, rBoltCircle - 10);
  const rBolt = clamp((boltD / 2) * pxPerMm * 1.4, 3.2, 6.8);
  const stressColor = isFail ? "var(--danger)" : tauBolt > 80 ? "var(--warn)" : "var(--success)";
  const accent = isFail ? "var(--danger)" : "var(--primary)";

  const bolts: string[] = [];
  const count = Math.max(3, Math.min(12, Math.round(boltCount)));
  for (let i = 0; i < count; i += 1) {
    const angle = (Math.PI * 2 * i) / count - Math.PI / 2;
    const bx = cx + Math.cos(angle) * rBoltCircle;
    const by = cy + Math.sin(angle) * rBoltCircle;
    bolts.push(
      `<circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="${rBolt.toFixed(1)}" fill="${accent}" fill-opacity="0.28" stroke="${accent}" stroke-width="1.3" />`,
    );
  }

  return `
    <svg class="awb-svg" viewBox="0 0 390 250" role="img" aria-label="Flanged coupling parametric cross-section">
      <defs>
        <pattern id="awb-grid-c" width="18" height="18" patternUnits="userSpaceOnUse">
          <path d="M 18 0 L 0 0 0 18" fill="none" stroke="var(--hair)" stroke-width="0.7" />
        </pattern>
      </defs>
      <rect width="390" height="250" fill="url(#awb-grid-c)" />
      <text x="14" y="20" class="awb-svg-title">${escapeHtml(lang === "vi" ? "MẶT BÍCH KHỚP NỐI TRỤC ĐĨA" : "FLANGED COUPLING END VIEW")}</text>
      <text x="376" y="20" text-anchor="end" class="awb-svg-badge" fill="${stressColor}">${isFail ? "OVERLOAD" : "PASS"} · ${tauBolt.toFixed(0)} MPa</text>

      <!-- Outer flange -->
      <circle cx="${cx}" cy="${cy}" r="${rFlange.toFixed(1)}" fill="var(--surface)" fill-opacity="0.82" stroke="${isFail ? "var(--danger)" : "var(--fg)"}" stroke-width="1.6" />
      <!-- Bolt circle D0 -->
      <circle cx="${cx}" cy="${cy}" r="${rBoltCircle.toFixed(1)}" fill="none" stroke="var(--muted)" stroke-width="1" stroke-dasharray="6 3" />
      ${bolts.join("\n      ")}
      <!-- Shaft bore + keyway -->
      <circle cx="${cx}" cy="${cy}" r="${rShaft.toFixed(1)}" fill="var(--surface-elev)" stroke="${accent}" stroke-width="1.5" />
      <rect x="${(cx - 4).toFixed(1)}" y="${(cy - rShaft - 3.5).toFixed(1)}" width="8" height="6" fill="var(--surface)" stroke="${accent}" stroke-width="1.1" />
      <!-- Centerlines -->
      <line x1="${(cx - rFlange - 18).toFixed(1)}" y1="${cy}" x2="${(cx + rFlange + 18).toFixed(1)}" y2="${cy}" stroke="var(--muted)" stroke-width="0.7" stroke-dasharray="8 3 2 3" />
      <line x1="${cx}" y1="${(cy - rFlange - 14).toFixed(1)}" x2="${cx}" y2="${(cy + rFlange + 14).toFixed(1)}" stroke="var(--muted)" stroke-width="0.7" stroke-dasharray="8 3 2 3" />

      <text x="${cx}" y="232" text-anchor="middle" class="awb-svg-dim-strong" fill="${accent}">
        ØD = ${Math.round(dFlange)} mm · ØD0 = ${Math.round(d0)} mm · Ød = ${Math.round(dShaft)} mm · ${count}× M${Math.round(boltD)}
      </text>
    </svg>
  `;
}

function computeWinchSvg(
  loadKg: number,
  drumD: number,
  drumLen: number,
  ropeD: number,
  safetyFactor: number,
  isFail: boolean,
  lang: "vi" | "en",
): string {
  const cx = 175;
  const cy = 96;
  const rDrum = clamp(drumD * 0.28, 26, 48);
  const wDrum = clamp(drumLen * 0.56, 62, 118);
  const accent = isFail ? "var(--danger)" : "var(--primary)";
  const statusColor = isFail ? "var(--danger)" : safetyFactor < 4.0 ? "var(--warn)" : "var(--success)";
  const coils = clamp(Math.round(wDrum / Math.max(4.5, ropeD * 0.85)), 7, 18);

  const coilLines: string[] = [];
  for (let i = 0; i < coils; i += 1) {
    const x = cx - wDrum / 2 + 4 + (i / Math.max(1, coils - 1)) * (wDrum - 8);
    coilLines.push(
      `<line x1="${x.toFixed(1)}" y1="${(cy - rDrum).toFixed(1)}" x2="${x.toFixed(1)}" y2="${(cy + rDrum).toFixed(1)}" stroke="var(--muted)" stroke-width="1" />`,
    );
  }

  return `
    <svg class="awb-svg" viewBox="0 0 390 250" role="img" aria-label="Winch drum parametric cross-section">
      <defs>
        <pattern id="awb-grid-w" width="18" height="18" patternUnits="userSpaceOnUse">
          <path d="M 18 0 L 0 0 0 18" fill="none" stroke="var(--hair)" stroke-width="0.7" />
        </pattern>
      </defs>
      <rect width="390" height="250" fill="url(#awb-grid-w)" />
      <text x="14" y="20" class="awb-svg-title">${escapeHtml(lang === "vi" ? "TRỐNG TỜI & CÁP TẢI THAM SỐ" : "PARAMETRIC WINCH DRUM & CABLE")}</text>
      <text x="376" y="20" text-anchor="end" class="awb-svg-badge" fill="${statusColor}">${isFail ? "FAIL" : "PASS"} · S=${safetyFactor.toFixed(1)}</text>

      <!-- Drum flanges & body -->
      <rect x="${(cx - wDrum / 2 - 8).toFixed(1)}" y="${(cy - rDrum - 9).toFixed(1)}" width="8" height="${(rDrum * 2 + 18).toFixed(1)}" rx="2" fill="var(--surface-elev)" stroke="var(--fg)" stroke-width="1.2" />
      <rect x="${(cx + wDrum / 2).toFixed(1)}" y="${(cy - rDrum - 9).toFixed(1)}" width="8" height="${(rDrum * 2 + 18).toFixed(1)}" rx="2" fill="var(--surface-elev)" stroke="var(--fg)" stroke-width="1.2" />
      <rect x="${(cx - wDrum / 2).toFixed(1)}" y="${(cy - rDrum).toFixed(1)}" width="${wDrum.toFixed(1)}" height="${(rDrum * 2).toFixed(1)}" fill="var(--surface)" stroke="${accent}" stroke-width="1.5" />
      ${coilLines.join("\n      ")}

      <!-- Cable going down to load -->
      <line x1="${(cx + wDrum / 2 - 6).toFixed(1)}" y1="${(cy + rDrum).toFixed(1)}" x2="${(cx + wDrum / 2 - 6).toFixed(1)}" y2="178" stroke="${accent}" stroke-width="${clamp(ropeD * 0.42, 2.0, 5.2).toFixed(1)}" />
      <rect x="${(cx + wDrum / 2 - 34).toFixed(1)}" y="178" width="56" height="32" rx="4" fill="${isFail ? "var(--danger-bg)" : "var(--tint)"}" stroke="${accent}" stroke-width="1.4" />
      <text x="${(cx + wDrum / 2 - 6).toFixed(1)}" y="198" text-anchor="middle" class="awb-svg-dim-strong" fill="${accent}">${Math.round(loadKg)} kg</text>

      <text x="${cx}" y="234" text-anchor="middle" class="awb-svg-dim-strong" fill="var(--fg)">
        ØD = ${Math.round(drumD)} mm · L = ${Math.round(drumLen)} mm · cáp Ø${ropeD.toFixed(1)} mm
      </text>
    </svg>
  `;
}

function computePlanetary3dpSvg(
  dSun: number,
  dPlanet: number,
  dRing: number,
  outerOd: number,
  clearanceMm: number,
  ratio: number,
  isFail: boolean,
  lang: "vi" | "en",
): string {
  const cx = 195;
  const cy = 122;
  const pxPerMm = clamp(82 / Math.max(40, outerOd / 2), 0.9, 2.35);
  const rOuter = clamp((outerOd / 2) * pxPerMm, 58, 86);
  const rRing = clamp((dRing / 2) * pxPerMm, 44, rOuter - 8);
  const rSun = clamp((dSun / 2) * pxPerMm, 12, rRing * 0.42);
  const rPlanet = clamp((dPlanet / 2) * pxPerMm, 12, (rRing - rSun) / 2);
  const rOrbit = rSun + rPlanet;
  const gapPx = clamp(clearanceMm * 14, 1.2, 5.5);

  const accent = isFail ? "var(--danger)" : "var(--primary)";
  const statusColor = isFail ? "var(--danger)" : clearanceMm < 0.22 ? "var(--warn)" : "var(--success)";

  const planets: string[] = [];
  for (let i = 0; i < 3; i += 1) {
    const angle = (Math.PI * 2 * i) / 3 - Math.PI / 2;
    const px = cx + Math.cos(angle) * rOrbit;
    const py = cy + Math.sin(angle) * rOrbit;
    planets.push(
      `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${Math.max(8, rPlanet - gapPx * 0.5).toFixed(1)}" fill="var(--tint)" stroke="${isFail ? "var(--danger)" : "var(--fg)"}" stroke-width="1.35" stroke-dasharray="${isFail ? "3 2" : "none"}" />
      <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${Math.max(3, rPlanet * 0.28).toFixed(1)}" fill="var(--surface-elev)" stroke="var(--muted)" stroke-width="1" />`,
    );
  }

  return `
    <svg class="awb-svg" viewBox="0 0 390 258" role="img" aria-label="3D printed planetary gearbox cross-section">
      <defs>
        <pattern id="awb-grid-p3" width="18" height="18" patternUnits="userSpaceOnUse">
          <path d="M 18 0 L 0 0 0 18" fill="none" stroke="var(--hair)" stroke-width="0.7" />
        </pattern>
      </defs>
      <rect width="390" height="258" fill="url(#awb-grid-p3)" />
      <text x="14" y="20" class="awb-svg-title">${escapeHtml(lang === "vi" ? "HỘP GIẢM TỐC HÀNH TINH IN 3D (FDM)" : "FDM PLANETARY GEARBOX SECTION")}</text>
      <text x="376" y="20" text-anchor="end" class="awb-svg-badge" fill="${statusColor}">${isFail ? "FAIL · FUSED" : "PASS"} · u=${ratio.toFixed(1)}:1</text>

      <!-- Outer ring housing -->
      <circle cx="${cx}" cy="${cy}" r="${rOuter.toFixed(1)}" fill="var(--surface)" fill-opacity="0.88" stroke="${isFail ? "var(--danger)" : "var(--fg)"}" stroke-width="1.6" />
      <!-- Internal ring pitch circle -->
      <circle cx="${cx}" cy="${cy}" r="${rRing.toFixed(1)}" fill="none" stroke="${accent}" stroke-width="1.35" stroke-dasharray="5 3" />
      <!-- Planet carrier orbit -->
      <circle cx="${cx}" cy="${cy}" r="${rOrbit.toFixed(1)}" fill="none" stroke="var(--muted)" stroke-width="0.8" stroke-dasharray="6 4" />
      <!-- 3 Planets -->
      ${planets.join("\n      ")}
      <!-- Sun gear -->
      <circle cx="${cx}" cy="${cy}" r="${Math.max(8, rSun - gapPx * 0.45).toFixed(1)}" fill="${accent}" fill-opacity="0.22" stroke="${accent}" stroke-width="1.5" />
      <circle cx="${cx}" cy="${cy}" r="${Math.max(3.5, rSun * 0.34).toFixed(1)}" fill="var(--surface-elev)" stroke="var(--fg)" stroke-width="1" />

      <!-- Side callouts (well clear of outer ring) -->
      <text x="14" y="108" class="awb-svg-dim" fill="var(--muted)">Ød_s = ${dSun.toFixed(0)} mm</text>
      <text x="14" y="124" class="awb-svg-dim" fill="var(--muted)">Ød_p = ${dPlanet.toFixed(0)} mm</text>
      <text x="14" y="140" class="awb-svg-dim" fill="${accent}">Ød_r = ${dRing.toFixed(0)} mm</text>

      <text x="376" y="114" text-anchor="end" class="awb-svg-dim" fill="${statusColor}">gap = ${clearanceMm.toFixed(2)} mm</text>
      <text x="376" y="130" text-anchor="end" class="awb-svg-dim" fill="var(--muted)">min 0.18 mm</text>

      <!-- Bottom dimension summary -->
      <text x="${cx}" y="230" text-anchor="middle" class="awb-svg-dim-strong" fill="${accent}">
        OD = ${outerOd.toFixed(0)} mm · Ød_r = ${dRing.toFixed(0)} mm · Ød_s = ${dSun.toFixed(0)} mm · gap ${clearanceMm.toFixed(2)} mm
      </text>
      <rect x="26" y="241" width="338" height="6" rx="3" fill="var(--surface-elev)" />
      <rect x="26" y="241" width="${clamp((clearanceMm / 0.4) * 338, 12, 338).toFixed(1)}" height="6" rx="3" fill="${statusColor}" />
      <line x1="${(26 + (0.18 / 0.4) * 338).toFixed(1)}" y1="237" x2="${(26 + (0.18 / 0.4) * 338).toFixed(1)}" y2="250" stroke="var(--danger)" stroke-width="1.3" />
    </svg>
  `;
}

function computeExtruder3dpSvg(
  filamentMm: number,
  nozzleMm: number,
  gearRatio: number,
  flowMm3s: number,
  meltLimit: number,
  pushForceN: number,
  isFail: boolean,
  lang: "vi" | "en",
): string {
  const accent = isFail ? "var(--danger)" : "var(--primary)";
  const statusColor = isFail ? "var(--danger)" : flowMm3s > meltLimit * 0.85 ? "var(--warn)" : "var(--success)";
  const filW = clamp(filamentMm * 2.8, 3.6, 8.5);
  const cx = 195;
  const gLeftX = cx - 22 - filW * 0.5;
  const gRightX = cx + 22 + filW * 0.5;
  const gY = 82;

  const fins = [132, 144, 156, 168, 180]
    .map(
      (y) =>
        `<rect x="${cx - 26}" y="${y}" width="52" height="5" rx="1.5" fill="var(--surface-elev)" stroke="var(--fg)" stroke-width="1" />`,
    )
    .join("\n      ");

  return `
    <svg class="awb-svg" viewBox="0 0 390 258" role="img" aria-label="Dual-gear 3D printer extruder schematic">
      <defs>
        <pattern id="awb-grid-e3" width="18" height="18" patternUnits="userSpaceOnUse">
          <path d="M 18 0 L 0 0 0 18" fill="none" stroke="var(--hair)" stroke-width="0.7" />
        </pattern>
      </defs>
      <rect width="390" height="258" fill="url(#awb-grid-e3)" />
      <text x="14" y="20" class="awb-svg-title">${escapeHtml(lang === "vi" ? "CỤM ĐÙN SỢI BÁNH RĂNG KÉP (DIRECT-DRIVE)" : "DUAL-GEAR DIRECT-DRIVE EXTRUDER")}</text>
      <text x="376" y="20" text-anchor="end" class="awb-svg-badge" fill="${statusColor}">${isFail ? "OVERLOAD · SKIP" : "PASS"} · ${flowMm3s.toFixed(0)} mm³/s</text>

      <!-- Filament strand -->
      <rect x="${(cx - filW / 2).toFixed(1)}" y="34" width="${filW.toFixed(1)}" height="164" fill="${accent}" fill-opacity="0.78" />

      <!-- Dual hobbed drive gears -->
      <circle cx="${gLeftX.toFixed(1)}" cy="${gY}" r="21" fill="var(--tint)" stroke="${isFail ? "var(--danger)" : "var(--fg)"}" stroke-width="1.5" />
      <circle cx="${gLeftX.toFixed(1)}" cy="${gY}" r="7" fill="var(--surface-elev)" stroke="var(--muted)" stroke-width="1.1" />
      <circle cx="${gRightX.toFixed(1)}" cy="${gY}" r="21" fill="var(--tint)" stroke="${isFail ? "var(--danger)" : "var(--fg)"}" stroke-width="1.5" />
      <circle cx="${gRightX.toFixed(1)}" cy="${gY}" r="7" fill="var(--surface-elev)" stroke="var(--muted)" stroke-width="1.1" />

      <!-- Guide collar -->
      <rect x="${cx - 18}" y="114" width="36" height="12" rx="2" fill="var(--surface)" stroke="var(--fg)" stroke-width="1.1" />

      <!-- Aluminum finned heatsink -->
      <rect x="${cx - 8}" y="126" width="16" height="62" fill="var(--surface)" stroke="var(--muted)" stroke-width="1" />
      ${fins}

      <!-- Heater block + brass conical nozzle -->
      <rect x="${cx - 18}" y="191" width="36" height="18" rx="2" fill="var(--surface-elev)" stroke="var(--fg)" stroke-width="1.2" />
      <polygon points="${cx - 10},209 ${cx + 10},209 ${cx + 2.6},224 ${cx - 2.6},224" fill="${isFail ? "var(--danger)" : "#c99a3a"}" stroke="var(--fg)" stroke-width="1.1" />

      <!-- Left / right telemetry callouts (zero overlap) -->
      <text x="14" y="76" class="awb-svg-dim" fill="var(--muted)">Ratio ${gearRatio.toFixed(1)}:1</text>
      <text x="14" y="92" class="awb-svg-dim-strong" fill="var(--fg)">F = ${pushForceN.toFixed(0)} N</text>
      <text x="14" y="158" class="awb-svg-dim" fill="var(--muted)">Heatsink</text>
      <text x="14" y="204" class="awb-svg-dim" fill="var(--muted)">Nozzle Ø${nozzleMm.toFixed(2)}</text>

      <text x="376" y="76" text-anchor="end" class="awb-svg-dim" fill="var(--muted)">Filament Ø${filamentMm.toFixed(2)}</text>
      <text x="376" y="92" text-anchor="end" class="awb-svg-dim-strong" fill="${statusColor}">${flowMm3s.toFixed(1)} / ${meltLimit.toFixed(0)} mm³/s</text>
      <text x="376" y="204" text-anchor="end" class="awb-svg-dim" fill="${statusColor}">${isFail ? "HOTEND LIMIT" : "FLOW OK"}</text>

      <!-- Volumetric flow bar -->
      <rect x="26" y="241" width="338" height="6" rx="3" fill="var(--surface-elev)" />
      <rect x="26" y="241" width="${clamp((flowMm3s / 40) * 338, 10, 338).toFixed(1)}" height="6" rx="3" fill="${statusColor}" />
      <line x1="${(26 + (meltLimit / 40) * 338).toFixed(1)}" y1="237" x2="${(26 + (meltLimit / 40) * 338).toFixed(1)}" y2="250" stroke="var(--danger)" stroke-width="1.3" />
    </svg>
  `;
}

function computeGenericSvg(
  lengthMm: number,
  widthMm: number,
  heightMm: number,
  loadFactor: number,
  isFail: boolean,
  is2dOnly: boolean,
  lang: "vi" | "en",
): string {
  const maxDim = Math.max(lengthMm, heightMm, 100);
  const scale = 156 / maxDim;
  const wPx = clamp(lengthMm * scale * clamp(Math.cbrt(loadFactor) * 0.92, 0.85, 1.15), 88, 220);
  const hPx = clamp(heightMm * scale * clamp(Math.cbrt(loadFactor) * 0.92, 0.85, 1.15), 62, 134);
  const x = 195 - wPx / 2;
  const y = 118 - hPx / 2;
  const accent = isFail ? "var(--danger)" : "var(--primary)";

  return `
    <svg class="awb-svg" viewBox="0 0 390 250" role="img" aria-label="Parametric envelope projection">
      <defs>
        <pattern id="awb-grid-g" width="18" height="18" patternUnits="userSpaceOnUse">
          <path d="M 18 0 L 0 0 0 18" fill="none" stroke="var(--hair)" stroke-width="0.7" />
        </pattern>
      </defs>
      <rect width="390" height="250" fill="url(#awb-grid-g)" />
      <text x="14" y="20" class="awb-svg-title">${escapeHtml(is2dOnly ? (lang === "vi" ? "KHÓA HÌNH CHIẾU 2D (THIẾU CHIỀU SÂU)" : "2D-ONLY LOCK (NO GUESSED 3D)") : lang === "vi" ? "BAO HÌNH THAM SỐ (L × W × H)" : "PARAMETRIC ENVELOPE (L × W × H)")}</text>
      <text x="376" y="20" text-anchor="end" class="awb-svg-badge" fill="${accent}">${is2dOnly ? "2D_ONLY" : `${loadFactor.toFixed(2)}× LOAD`}</text>

      <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${wPx.toFixed(1)}" height="${hPx.toFixed(1)}" rx="6"
        fill="var(--surface)" fill-opacity="0.82" stroke="${accent}" stroke-width="1.6" stroke-dasharray="${is2dOnly ? "6 3" : "none"}" />
      <circle cx="195" cy="118" r="${Math.min(wPx, hPx) * 0.24}" fill="var(--tint)" stroke="var(--fg)" stroke-width="1.1" />
      <line x1="${(x - 16).toFixed(1)}" y1="118" x2="${(x + wPx + 16).toFixed(1)}" y2="118" stroke="var(--muted)" stroke-width="0.8" stroke-dasharray="8 3 2 3" />

      <text x="195" y="${(y + hPx + 22).toFixed(1)}" text-anchor="middle" class="awb-svg-dim-strong" fill="${accent}">
        ${Math.round(lengthMm)} × ${Math.round(widthMm)} × ${Math.round(heightMm)} mm
      </text>
      <text x="195" y="234" text-anchor="middle" class="awb-svg-dim" fill="var(--muted)">
        ${escapeHtml(is2dOnly ? (lang === "vi" ? "Trung thực: chỉ 1 hình chiếu gốc — không bịa chiều sâu 3D" : "Honest mode: single-view exam — no guessed 3D depth") : lang === "vi" ? "Tự động co giãn bao hình theo hệ số tải" : "Auto-scaling bounding envelope by load factor")}
      </text>
    </svg>
  `;
}

function evaluateState(
  profile: MachineProfile,
  kind: ArclWorkbenchKind,
  rawText: string,
  basePreset: ArclPreset,
  autoScale: boolean,
  lang: "vi" | "en",
): ArclComputedState {
  const is2dOnly = SINGLE_VIEW_2D_ONLY_SLUGS.has(profile.slug);
  const parsed = parseArclText(rawText, basePreset.values);
  const values: Record<string, number | string> = { ...parsed };
  const baseText = formatArclText(profile, kind, basePreset.values);

  if (kind === "gearbox") {
    const pKw = Math.max(0.5, num(values.power_kW, 7.0));
    const n1 = Math.max(100, num(values.n1_rpm, 1440));
    const u = Math.max(2, num(values.ratio_u, 16.0));
    const eta = clamp(num(values.eta, 0.94), 0.7, 0.99);
    const scaleRatio = Math.cbrt(pKw / 7.0);

    let aw = num(values.a_w_mm, 135);
    let bw = num(values.b_w_mm, 42);
    let mn = num(values.m_n_mm, 2.5);
    let d3 = num(values.d3_mm, 45);

    if (autoScale) {
      aw = Math.round(135 * scaleRatio);
      bw = Math.round(42 * scaleRatio);
      mn = snapIsoModule(2.5 * scaleRatio);
      d3 = Math.round(45 * scaleRatio);
      values.a_w_mm = aw;
      values.b_w_mm = bw;
      values.m_n_mm = mn;
      values.d3_mm = d3;
    }

    const t1 = (9550 * pKw) / n1;
    const t3 = t1 * u * eta;

    // Simplified ISO 6336 stress anchored at 7 kW / a_w=135 / b_w=42 / m_n=2.5 (42CrMo4)
    const u1 = Math.sqrt(u);
    const d1 = (2 * aw) / (u1 + 1);
    const ft = (2000 * t1) / Math.max(10, d1);
    const d1Base = (2 * 135) / (Math.sqrt(16) + 1);
    const ftBase = (2000 * ((9550 * 7.0) / 1440)) / d1Base;

    const sigmaH = 472 * Math.sqrt((ft / ftBase) * (42 / Math.max(10, bw)) * (d1Base / Math.max(10, d1)));
    const sigmaF = 164 * (ft / ftBase) * (42 / Math.max(10, bw)) * (2.5 / Math.max(0.8, mn));
    const massKg = autoScale ? 78 * Math.pow(pKw / 7.0, 0.68) : 78 * Math.pow(aw / 135, 2.04);
    const costM = 6.2 * Math.pow(massKg / 78, 0.92);

    const hFail = sigmaH > 560;
    const fFail = sigmaF > 215;
    const isFail = hFail || fFail;
    const isWarn = !isFail && (sigmaH > 505 || sigmaF > 190);
    const status = isFail ? "fail" : isWarn ? "warn" : "pass";

    const dAw = aw - 135;
    const dMass = massKg - 78;
    const sign = (n: number) => (n >= 0 ? `+${Math.round(n)}` : `${Math.round(n)}`);

    return {
      kind,
      is2dOnly: false,
      values,
      autoScale,
      status,
      statusLabelVi: isFail ? "ISO 6336 FAIL" : isWarn ? "CẬN GIỚI HẠN" : "ISO 6336 PASS",
      statusLabelEn: isFail ? "ISO 6336 FAIL" : isWarn ? "NEAR LIMIT" : "ISO 6336 PASS",
      deltaPillsVi: [
        `Δa_w ${sign(dAw)} mm`,
        `ΔMass ${sign(dMass)} kg`,
      ],
      deltaPillsEn: [
        `Δa_w ${sign(dAw)} mm`,
        `ΔMass ${sign(dMass)} kg`,
      ],
      metrics: [
        {
          labelVi: "Mô-men T1 / T3",
          labelEn: "Torque T1 / T3",
          value: `${t3.toFixed(0)} N·m`,
          sub: `T1 = ${t1.toFixed(1)} N·m`,
          status: "neutral",
        },
        {
          labelVi: "Khoảng cách trục a_w",
          labelEn: "Center distance a_w",
          value: `${Math.round(aw)} mm`,
          sub: `m_n = ${mn.toFixed(2)} mm`,
          status: "neutral",
        },
        {
          labelVi: "Trục ra Ød3",
          labelEn: "Output shaft Ød3",
          value: `Ø${Math.round(d3)} mm`,
          sub: `b_w = ${Math.round(bw)} mm`,
          status: "neutral",
        },
        {
          labelVi: "Ứng suất tiếp xúc σH",
          labelEn: "Contact stress σH",
          value: `${Math.round(sigmaH)} MPa`,
          sub: hFail ? "Limit 560 MPa · FAIL" : "Limit 560 MPa (42CrMo4)",
          status: hFail ? "fail" : sigmaH > 505 ? "warn" : "pass",
        },
        {
          labelVi: "Ứng suất uốn σF",
          labelEn: "Bending stress σF",
          value: `${Math.round(sigmaF)} MPa`,
          sub: fFail ? "Limit 215 MPa · FAIL" : "Limit 215 MPa",
          status: fFail ? "fail" : sigmaF > 190 ? "warn" : "pass",
        },
        {
          labelVi: "Khối lượng / Giá ước tính",
          labelEn: "Mass / Est. cost",
          value: `${Math.round(massKg)} kg`,
          sub: `~${costM.toFixed(1)}M VND`,
          status: "neutral",
        },
      ],
      svgMarkup: computeGearboxSvg(
        aw,
        bw,
        d3,
        sigmaH,
        pKw,
        isFail,
        num(values.z1, 21),
        num(values.z2, 84),
        num(values.z3, 21),
        num(values.z4, 84),
        lang,
      ),
      diffLines: buildDiffLines(baseText, rawText),
    };
  }

  if (kind === "coupling") {
    const torque = Math.max(20, num(values.torque_Nm, 250));
    let dShaft = Math.max(15, num(values.shaft_d_mm, 40));
    let dFlange = Math.max(dShaft + 30, num(values.flange_D_mm, 145));
    let d0 = Math.max(dShaft + 18, num(values.bolt_circle_D0_mm, 105));
    let boltCount = Math.max(3, Math.round(num(values.bolt_count, 6)));
    let boltD = Math.max(6, num(values.bolt_d_mm, 10));

    if (autoScale) {
      const f = Math.cbrt(torque / 250);
      dShaft = Math.round(40 * f);
      dFlange = Math.round(145 * f);
      d0 = Math.round(105 * f);
      boltD = Math.round(10 * Math.sqrt(f));
      values.shaft_d_mm = dShaft;
      values.flange_D_mm = dFlange;
      values.bolt_circle_D0_mm = d0;
      values.bolt_d_mm = boltD;
    }

    const boltArea = (Math.PI * boltD * boltD) / 4;
    const shearForce = (2000 * torque) / (d0 * boltCount);
    const tauBolt = shearForce / boltArea;
    const tauShaft = (16 * 1000 * torque) / (Math.PI * Math.pow(dShaft, 3));
    const massKg = 14.2 * Math.pow(dFlange / 145, 2.5);
    const costM = 1.45 * Math.pow(massKg / 14.2, 0.85);

    const isFail = tauBolt > 95 || tauShaft > 80;
    const isWarn = !isFail && (tauBolt > 78 || tauShaft > 65);
    const status = isFail ? "fail" : isWarn ? "warn" : "pass";

    return {
      kind,
      is2dOnly: false,
      values,
      autoScale,
      status,
      statusLabelVi: isFail ? "QUÁ TẢI BU-LÔNG" : isWarn ? "CẬN GIỚI HẠN" : "ĐẠT BỀN",
      statusLabelEn: isFail ? "BOLT OVERLOAD" : isWarn ? "NEAR LIMIT" : "PASS",
      deltaPillsVi: [
        `ΔT ${torque - 250 >= 0 ? "+" : ""}${Math.round(torque - 250)} N·m`,
        `ΔØd ${dShaft - 40 >= 0 ? "+" : ""}${Math.round(dShaft - 40)} mm`,
        isFail ? "SHEAR FAIL" : "SHEAR PASS",
      ],
      deltaPillsEn: [
        `ΔT ${torque - 250 >= 0 ? "+" : ""}${Math.round(torque - 250)} N·m`,
        `ΔØd ${dShaft - 40 >= 0 ? "+" : ""}${Math.round(dShaft - 40)} mm`,
        isFail ? "SHEAR FAIL" : "SHEAR PASS",
      ],
      metrics: [
        { labelVi: "Mô-men xoắn T", labelEn: "Torque T", value: `${Math.round(torque)} N·m`, sub: `${boltCount}× M${Math.round(boltD)}`, status: "neutral" },
        { labelVi: "Đường kính trục Ød", labelEn: "Shaft bore Ød", value: `Ø${Math.round(dShaft)} mm`, sub: `ØD = ${Math.round(dFlange)} mm`, status: "neutral" },
        { labelVi: "Vòng chia ØD0", labelEn: "Bolt circle ØD0", value: `Ø${Math.round(d0)} mm`, sub: "PCD flange", status: "neutral" },
        { labelVi: "Cắt bu-lông τ_b", labelEn: "Bolt shear τ_b", value: `${tauBolt.toFixed(1)} MPa`, sub: tauBolt > 95 ? "Limit 95 MPa · FAIL" : "Limit 95 MPa", status: tauBolt > 95 ? "fail" : tauBolt > 78 ? "warn" : "pass" },
        { labelVi: "Xoắn trục τ_s", labelEn: "Shaft torsion τ_s", value: `${tauShaft.toFixed(1)} MPa`, sub: "Limit 80 MPa (C45)", status: tauShaft > 80 ? "fail" : tauShaft > 65 ? "warn" : "pass" },
        { labelVi: "Khối lượng / Giá", labelEn: "Mass / Est. cost", value: `${massKg.toFixed(1)} kg`, sub: `~${costM.toFixed(2)}M VND`, status: "neutral" },
      ],
      svgMarkup: computeCouplingSvg(dShaft, dFlange, d0, boltCount, boltD, tauBolt, isFail, lang),
      diffLines: buildDiffLines(baseText, rawText),
    };
  }

  if (kind === "winch") {
    const loadKg = Math.max(5, num(values.load_kg, 50));
    let drumD = Math.max(50, num(values.drum_D_mm, 110));
    let drumLen = Math.max(60, num(values.drum_len_mm, 140));
    let ropeD = Math.max(3, num(values.rope_d_mm, 6.0));
    const ratio = Math.max(2, num(values.ratio_u, 12));
    const eta = clamp(num(values.eta, 0.88), 0.65, 0.99);

    if (autoScale) {
      const f = Math.cbrt(loadKg / 50);
      drumD = Math.round(110 * f);
      drumLen = Math.round(140 * f);
      ropeD = Number((6.0 * Math.sqrt(loadKg / 50)).toFixed(1));
      values.drum_D_mm = drumD;
      values.drum_len_mm = drumLen;
      values.rope_d_mm = ropeD;
    }

    const forceN = loadKg * 9.81;
    const drumTorque = (forceN * (drumD / 2)) / 1000;
    const motorTorque = drumTorque / (ratio * eta);
    const ropeBreakN = 630 * ropeD * ropeD; // 6×19 wire rope estimate
    const sf = ropeBreakN / forceN;
    const massKg = 11.8 * Math.pow(drumD / 110, 2.1);
    const costM = 1.9 * Math.pow(massKg / 11.8, 0.88);
    const isFail = sf < 3.5;
    const isWarn = !isFail && sf < 4.5;

    return {
      kind,
      is2dOnly: false,
      values,
      autoScale,
      status: isFail ? "fail" : isWarn ? "warn" : "pass",
      statusLabelVi: isFail ? "HỆ SỐ AN TOÀN THẤP" : isWarn ? "CẬN GIỚI HẠN" : "CÁP ĐẠT AN TOÀN",
      statusLabelEn: isFail ? "LOW SAFETY FACTOR" : isWarn ? "NEAR LIMIT" : "SAFE",
      deltaPillsVi: [
        `ΔLoad ${loadKg - 50 >= 0 ? "+" : ""}${Math.round(loadKg - 50)} kg`,
        `ΔØD ${drumD - 110 >= 0 ? "+" : ""}${Math.round(drumD - 110)} mm`,
        isFail ? "SF FAIL" : "SF PASS",
      ],
      deltaPillsEn: [
        `ΔLoad ${loadKg - 50 >= 0 ? "+" : ""}${Math.round(loadKg - 50)} kg`,
        `ΔØD ${drumD - 110 >= 0 ? "+" : ""}${Math.round(drumD - 110)} mm`,
        isFail ? "SF FAIL" : "SF PASS",
      ],
      metrics: [
        { labelVi: "Lực căng cáp F", labelEn: "Cable tension F", value: `${forceN.toFixed(0)} N`, sub: `m = ${Math.round(loadKg)} kg`, status: "neutral" },
        { labelVi: "Mô-men trống T_d", labelEn: "Drum torque T_d", value: `${drumTorque.toFixed(1)} N·m`, sub: `Motor ${motorTorque.toFixed(1)} N·m`, status: "neutral" },
        { labelVi: "Đường kính cáp", labelEn: "Rope diameter", value: `Ø${ropeD.toFixed(1)} mm`, sub: `ØD = ${Math.round(drumD)} mm`, status: "neutral" },
        { labelVi: "Hệ số an toàn SF", labelEn: "Safety factor SF", value: `${sf.toFixed(2)}×`, sub: isFail ? "Min 3.5× · FAIL" : "Min 3.5× (TCVN)", status: isFail ? "fail" : isWarn ? "warn" : "pass" },
        { labelVi: "Chiều dài trống L", labelEn: "Drum length L", value: `${Math.round(drumLen)} mm`, sub: `u = ${ratio.toFixed(1)}`, status: "neutral" },
        { labelVi: "Khối lượng / Giá", labelEn: "Mass / Est. cost", value: `${massKg.toFixed(1)} kg`, sub: `~${costM.toFixed(2)}M VND`, status: "neutral" },
      ],
      svgMarkup: computeWinchSvg(loadKg, drumD, drumLen, ropeD, sf, isFail, lang),
      diffLines: buildDiffLines(baseText, rawText),
    };
  }

  if (kind === "planetary3dp") {
    const m = clamp(num(values.module_mm, 2.0), 1.0, 4.0);
    const zSun = Math.max(8, Math.round(num(values.z_sun, 12)));
    const zPlanet = Math.max(8, Math.round(num(values.z_planet, 12)));
    const zRing = Math.max(24, Math.round(num(values.z_ring, 36)));
    const clearanceMm = clamp(num(values.clearance_mm, 0.25), 0.04, 0.8);
    const layerMm = clamp(num(values.layer_mm, 0.2), 0.08, 0.32);
    const infillPct = clamp(Math.round(num(values.infill_pct, 35)), 10, 100);
    const material = String(values.material ?? "PETG-CF");

    const ratio = 1 + zRing / zSun;
    const dSun = m * zSun;
    const dPlanet = m * zPlanet;
    const dRing = m * zRing;
    const outerOd = dRing + 2 * (m * 2.5 + 4);
    const meshOk = zSun + 2 * zPlanet === zRing;

    // Calibrated at m=2.0, zRing=36, infill=35%, layer=0.20 => ~48 g, ~102 min
    const volScale = Math.pow(outerOd / 90, 2.15) * (0.68 + 0.32 * (infillPct / 35));
    const massG = 48 * volScale;
    const printMin = 102 * volScale * Math.pow(0.2 / layerMm, 0.72);
    const hrs = Math.floor(printMin / 60);
    const mins = Math.round(printMin % 60);

    // Simplified FDM tooth safety factor anchored at m=2.0, PETG-CF
    const matFactor = material.toUpperCase().includes("CF") ? 1.15 : material.toUpperCase().includes("PA") ? 1.25 : 0.92;
    const toothSafety = 2.4 * (m / 2.0) * matFactor * (0.75 + 0.25 * (infillPct / 35));

    const gapFail = clearanceMm < 0.18;
    const isFail = gapFail || !meshOk || toothSafety < 1.2;
    const isWarn = !isFail && (clearanceMm < 0.22 || toothSafety < 1.6);
    const status = isFail ? "fail" : isWarn ? "warn" : "pass";

    return {
      kind,
      is2dOnly: false,
      values,
      autoScale,
      status,
      statusLabelVi: gapFail ? "KẸT / DÍNH RĂNG (FAIL)" : !meshOk ? "LỖI Z_s+2Z_p≠Z_r" : isFail ? "RĂNG YẾU (FAIL)" : isWarn ? "CẬN GIỚI HẠN" : "PRINT-IN-PLACE PASS",
      statusLabelEn: gapFail ? "FUSED GAP · FAIL" : !meshOk ? "MESH MISMATCH" : isFail ? "TOOTH FAIL" : isWarn ? "NEAR LIMIT" : "PRINT-IN-PLACE PASS",
      deltaPillsVi: [
        `u=${ratio.toFixed(1)}:1`,
        `gap ${clearanceMm.toFixed(2)} mm`,
        isFail ? "FAIL" : "PASS",
      ],
      deltaPillsEn: [
        `u=${ratio.toFixed(1)}:1`,
        `gap ${clearanceMm.toFixed(2)} mm`,
        isFail ? "FAIL" : "PASS",
      ],
      metrics: [
        { labelVi: "Tỷ số truyền u", labelEn: "Gear ratio u", value: `${ratio.toFixed(2)}:1`, sub: `1 + ${zRing}/${zSun}`, status: meshOk ? "neutral" : "fail" },
        { labelVi: "Đường kính ngoài OD", labelEn: "Outer OD", value: `${outerOd.toFixed(0)} mm`, sub: `Ød_r=${dRing.toFixed(0)} · Ød_s=${dSun.toFixed(0)}`, status: "neutral" },
        { labelVi: "Khe hở in (XY gap)", labelEn: "Print clearance", value: `${clearanceMm.toFixed(2)} mm`, sub: gapFail ? "Min 0.18 mm · FAIL" : "Min 0.18 mm (0.4 nozzle)", status: gapFail ? "fail" : clearanceMm < 0.22 ? "warn" : "pass" },
        { labelVi: "Khối lượng sợi", labelEn: "Filament mass", value: `${Math.round(massG)} g`, sub: `${material} · ${infillPct}%`, status: "neutral" },
        { labelVi: "Thời gian in", labelEn: "Print time", value: `${hrs}h${String(mins).padStart(2, "0")}m`, sub: `${Math.round(printMin)} min · ${layerMm.toFixed(2)} mm`, status: "neutral" },
        { labelVi: "An toàn răng (SF)", labelEn: "Tooth safety (SF)", value: `${toothSafety.toFixed(2)}×`, sub: toothSafety < 1.2 ? "Min 1.20× · FAIL" : "Min 1.20× FDM", status: toothSafety < 1.2 ? "fail" : toothSafety < 1.6 ? "warn" : "pass" },
      ],
      svgMarkup: computePlanetary3dpSvg(dSun, dPlanet, dRing, outerOd, clearanceMm, ratio, isFail, lang),
      diffLines: buildDiffLines(baseText, rawText),
    };
  }

  if (kind === "extruder3dp") {
    const filamentMm = clamp(num(values.filament_mm, 1.75), 1.5, 3.0);
    const nozzleMm = clamp(num(values.nozzle_mm, 0.4), 0.2, 1.2);
    const gearRatio = clamp(num(values.gear_ratio, 5.0), 1.0, 10.0);
    const flowMm3s = clamp(num(values.flow_mm3_s, 12), 1.0, 60.0);
    const material = String(values.material ?? "ASA");

    const matMeltBase = material.toUpperCase().includes("PLA") ? 24 : material.toUpperCase().includes("PETG") ? 21 : 22;
    const meltLimit = matMeltBase * Math.pow(nozzleMm / 0.4, 0.75);
    const filArea = (Math.PI * filamentMm * filamentMm) / 4;
    const filSpeedMmS = flowMm3s / filArea;
    const lineW = nozzleMm * 1.1;
    const printSpeedMmS = flowMm3s / (lineW * 0.2);
    const pushForceN = 48 * (gearRatio / 5.0);
    const eSteps = 690 * (gearRatio / 5.0);
    const utilization = flowMm3s / Math.max(1, meltLimit);

    const isFail = flowMm3s > meltLimit;
    const isWarn = !isFail && utilization > 0.85;
    const status = isFail ? "fail" : isWarn ? "warn" : "pass";

    return {
      kind,
      is2dOnly: false,
      values,
      autoScale,
      status,
      statusLabelVi: isFail ? "VƯỢT GIỚI HẠN NÓNG CHẢY" : isWarn ? "CẬN GIỚI HẠN FLOW" : "FLOW ĐẠT",
      statusLabelEn: isFail ? "HOTEND SKIP · FAIL" : isWarn ? "NEAR MELT LIMIT" : "FLOW PASS",
      deltaPillsVi: [
        `${flowMm3s.toFixed(1)} mm³/s`,
        `F=${pushForceN.toFixed(0)} N`,
        isFail ? "OVERLOAD" : "PASS",
      ],
      deltaPillsEn: [
        `${flowMm3s.toFixed(1)} mm³/s`,
        `F=${pushForceN.toFixed(0)} N`,
        isFail ? "OVERLOAD" : "PASS",
      ],
      metrics: [
        { labelVi: "Lưu lượng thể tích", labelEn: "Volumetric flow", value: `${flowMm3s.toFixed(1)} mm³/s`, sub: isFail ? `Max ${meltLimit.toFixed(0)} · FAIL` : `Max ${meltLimit.toFixed(0)} (${material})`, status: isFail ? "fail" : isWarn ? "warn" : "pass" },
        { labelVi: "Lực đẩy sợi", labelEn: "Push force", value: `${pushForceN.toFixed(0)} N`, sub: `Ratio ${gearRatio.toFixed(1)}:1`, status: "neutral" },
        { labelVi: "Tốc độ cấp sợi", labelEn: "Filament feed", value: `${filSpeedMmS.toFixed(1)} mm/s`, sub: `Ø${filamentMm.toFixed(2)} mm`, status: "neutral" },
        { labelVi: "Tốc độ in ước tính", labelEn: "Est. print speed", value: `${Math.round(printSpeedMmS)} mm/s`, sub: `0.20 × ${lineW.toFixed(2)} mm`, status: "neutral" },
        { labelVi: "E-steps", labelEn: "E-steps", value: `${Math.round(eSteps)}`, sub: "steps/mm (1/16)", status: "neutral" },
        { labelVi: "Tải hotend", labelEn: "Hotend load", value: `${Math.round(utilization * 100)}%`, sub: isFail ? "OVERLOAD / SKIP" : `Nozzle Ø${nozzleMm.toFixed(2)} mm`, status: isFail ? "fail" : isWarn ? "warn" : "pass" },
      ],
      svgMarkup: computeExtruder3dpSvg(filamentMm, nozzleMm, gearRatio, flowMm3s, meltLimit, pushForceN, isFail, lang),
      diffLines: buildDiffLines(baseText, rawText),
    };
  }

  // Generic machine (11 remaining machines, honest 2D_ONLY_NO_GUESSED_3D for 3 single-view exams)
  const [envL, envW, envH] = parseEnvelope(profile.envelope);
  const loadFactor = clamp(num(values.load_factor, 1.0), 0.3, 4.0);
  const baseMass = Math.max(0.5, num(values.base_mass_kg, profile.massKg));

  let lengthMm = num(values.length_mm, envL);
  let widthMm = num(values.width_mm, envW);
  let heightMm = num(values.height_mm, envH);
  if (autoScale) {
    const f = Math.cbrt(loadFactor);
    lengthMm = Math.round(envL * f);
    widthMm = Math.round(envW * f);
    heightMm = Math.round(envH * f);
    values.length_mm = lengthMm;
    values.width_mm = widthMm;
    values.height_mm = heightMm;
  }

  const volRatio = (lengthMm * widthMm * heightMm) / Math.max(1, envL * envW * envH);
  const estMass = baseMass * Math.pow(volRatio, 0.72);
  const stressRatio = loadFactor / Math.max(0.25, volRatio);
  const isFail = stressRatio > 1.75;
  const isWarn = !isFail && stressRatio > 1.25;
  const costM = Math.max(0.4, estMass * 0.085);

  return {
    kind,
    is2dOnly,
    values,
    autoScale,
    status: isFail ? "fail" : isWarn ? "warn" : "pass",
    statusLabelVi: is2dOnly ? "CHỈ 2D (KHÓA 3D)" : isFail ? "VƯỢT TẢI THIẾT KẾ" : isWarn ? "CẬN GIỚI HẠN" : "ĐẠT TẢI",
    statusLabelEn: is2dOnly ? "2D_ONLY LOCK" : isFail ? "OVERLOAD" : isWarn ? "NEAR LIMIT" : "PASS",
    deltaPillsVi: [
      `Tải ${loadFactor.toFixed(2)}×`,
      `ΔMass ${estMass - baseMass >= 0 ? "+" : ""}${(estMass - baseMass).toFixed(1)} kg`,
      isFail ? "FAIL" : "PASS",
    ],
    deltaPillsEn: [
      `Load ${loadFactor.toFixed(2)}×`,
      `ΔMass ${estMass - baseMass >= 0 ? "+" : ""}${(estMass - baseMass).toFixed(1)} kg`,
      isFail ? "FAIL" : "PASS",
    ],
    metrics: [
      { labelVi: "Hệ số tải", labelEn: "Load factor", value: `${loadFactor.toFixed(2)}×`, sub: "vs baseline 1.0×", status: "neutral" },
      { labelVi: "Bao hình (L×W×H)", labelEn: "Envelope (L×W×H)", value: `${Math.round(lengthMm)}×${Math.round(widthMm)}`, sub: `H = ${Math.round(heightMm)} mm`, status: "neutral" },
      { labelVi: "Chế độ hình học", labelEn: "Geometry mode", value: is2dOnly ? "2D_ONLY" : "3D_PARAM", sub: is2dOnly ? "No guessed 3D" : "Full envelope", status: is2dOnly ? "warn" : "pass" },
      { labelVi: "Chỉ số ứng suất", labelEn: "Stress index", value: `${(stressRatio * 100).toFixed(0)}%`, sub: isFail ? "Limit 175% · FAIL" : "Limit 175%", status: isFail ? "fail" : isWarn ? "warn" : "pass" },
      { labelVi: "Khối lượng ước tính", labelEn: "Est. mass", value: `${estMass.toFixed(1)} kg`, sub: `Base ${baseMass.toFixed(1)} kg`, status: "neutral" },
      { labelVi: "Chi phí ước tính", labelEn: "Est. cost", value: `~${costM.toFixed(1)}M`, sub: "VND (tham khảo)", status: "neutral" },
    ],
    svgMarkup: computeGenericSvg(lengthMm, widthMm, heightMm, loadFactor, isFail, is2dOnly, lang),
    diffLines: buildDiffLines(baseText, rawText),
  };
}

function renderRightPaneInner(state: ArclComputedState, lang: "vi" | "en"): string {
  const statusClass =
    state.status === "fail" ? "is-fail" : state.status === "warn" ? "is-warn" : "is-pass";
  const pills = lang === "vi" ? state.deltaPillsVi : state.deltaPillsEn;
  const statusLabel = lang === "vi" ? state.statusLabelVi : state.statusLabelEn;

  const cardsHtml = state.metrics
    .map(
      (m) => `
      <div class="awb-metric ${m.status !== "neutral" ? `is-${m.status}` : ""}">
        <span class="awb-metric-label">${escapeHtml(lang === "vi" ? m.labelVi : m.labelEn)}</span>
        <strong class="awb-metric-value">${escapeHtml(m.value)}</strong>
        <span class="awb-metric-sub">${escapeHtml(m.sub)}</span>
      </div>`,
    )
    .join("");

  const diffHtml =
    state.diffLines.length === 0
      ? `<div class="awb-diff-empty">${escapeHtml(lang === "vi" ? "Đang ở cấu hình gốc (0 dòng thay đổi). Bấm preset hoặc sửa số trong .arcl để xem lan truyền." : "At baseline (0 changed lines). Click a preset or edit values in .arcl to see live propagation.")}</div>`
      : state.diffLines
          .slice(0, 10)
          .map(
            (d) =>
              `<div class="awb-diff-line is-${d.kind}">${d.kind === "removed" ? "− " : "+ "}${escapeHtml(d.text.trim())}</div>`,
          )
          .join("");

  return `
    <div class="awb-svg-frame ${statusClass}">
      ${state.svgMarkup}
    </div>
    <div class="awb-metrics-grid">${cardsHtml}</div>
    <div class="awb-diff-strip">
      <div class="awb-diff-head">
        <span class="awb-diff-title">${escapeHtml(lang === "vi" ? "Diff tham số trực tiếp" : "Live parameter diff")}</span>
        <div class="awb-delta-pills">
          ${pills.map((p) => `<span class="awb-delta-pill ${p.includes("FAIL") ? "is-fail" : "is-neutral"}">${escapeHtml(p)}</span>`).join("")}
          <span class="awb-status-badge ${statusClass}">${escapeHtml(statusLabel)}</span>
        </div>
      </div>
      <div class="awb-diff-body">${diffHtml}</div>
    </div>
  `;
}

function injectStyles(): void {
  if (typeof document === "undefined") return;
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `
    .awb-root {
      display: grid;
      gap: 12px;
      border: 1px solid var(--hair);
      border-radius: 10px;
      background: var(--surface);
      padding: 14px;
      color: var(--fg);
      font-family: var(--sans);
    }
    .awb-header {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding-bottom: 10px;
      border-bottom: 1px solid var(--hair);
    }
    .awb-title-group {
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
    }
    .awb-file-pill {
      font: 600 12px/1 var(--mono);
      padding: 5px 8px;
      border-radius: 6px;
      background: var(--surface-elev);
      border: 1px solid var(--hair);
      color: var(--fg);
    }
    .awb-sub {
      font: 500 12px/1.3 var(--sans);
      color: var(--muted);
    }
    .awb-actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
    }
    .awb-btn {
      appearance: none;
      border: 1px solid var(--hair);
      background: var(--bg);
      color: var(--fg);
      border-radius: 6px;
      padding: 5px 10px;
      font: 500 12px/1.2 var(--sans);
      cursor: pointer;
      text-decoration: none;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      transition: border-color 120ms ease, background 120ms ease;
    }
    .awb-btn:hover {
      border-color: var(--primary);
      background: var(--tint);
    }
    .awb-btn-primary {
      background: var(--primary);
      border-color: var(--primary);
      color: #ffffff;
    }
    .awb-btn-primary:hover {
      background: var(--primary-hover);
      border-color: var(--primary-hover);
    }
    .awb-presets {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
    }
    .awb-preset {
      appearance: none;
      border: 1px solid var(--hair);
      background: var(--bg);
      color: var(--fg);
      border-radius: 999px;
      padding: 4px 10px;
      font: 500 11.5px/1.2 var(--mono);
      cursor: pointer;
      transition: all 120ms ease;
    }
    .awb-preset:hover {
      border-color: var(--primary);
      color: var(--primary);
    }
    .awb-preset.is-active {
      background: var(--tint);
      border-color: var(--primary);
      color: var(--primary);
    }
    .awb-preset.is-overload.is-active,
    .awb-preset.is-overload:hover {
      background: var(--danger-bg);
      border-color: var(--danger);
      color: var(--danger);
    }
    .awb-grid {
      display: grid;
      grid-template-columns: minmax(290px, 0.92fr) minmax(340px, 1.08fr);
      gap: 12px;
      align-items: stretch;
    }
    @media (max-width: 900px) {
      .awb-grid {
        grid-template-columns: 1fr;
      }
    }
    .awb-left,
    .awb-right {
      display: flex;
      flex-direction: column;
      gap: 10px;
      min-width: 0;
    }
    .awb-pane-head {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 8px;
      font: 500 11.5px/1.2 var(--sans);
      color: var(--muted);
    }
    .awb-toggle {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font: 500 11.5px/1.2 var(--sans);
      color: var(--fg);
      cursor: pointer;
      user-select: none;
    }
    .awb-toggle input {
      accent-color: var(--primary);
      margin: 0;
    }
    .awb-editor {
      width: 100%;
      flex: 1 1 auto;
      min-height: 315px;
      resize: vertical;
      border: 1px solid var(--hair);
      border-radius: 8px;
      background: var(--viewport-bg);
      color: var(--fg);
      padding: 12px 14px;
      font: 400 12.5px/1.55 var(--mono);
      tab-size: 2;
      outline: none;
    }
    .awb-editor:focus {
      border-color: var(--primary);
      box-shadow: 0 0 0 2px var(--tint);
    }
    .awb-svg-frame {
      border: 1px solid var(--hair);
      border-radius: 8px;
      background: var(--viewport-bg);
      overflow: hidden;
    }
    .awb-svg-frame.is-fail {
      border-color: var(--danger);
    }
    .awb-svg {
      display: block;
      width: 100%;
      height: auto;
    }
    .awb-svg-title {
      font: 600 9.5px/1 var(--mono);
      fill: var(--muted);
      letter-spacing: 0.04em;
    }
    .awb-svg-badge {
      font: 600 10px/1 var(--mono);
    }
    .awb-svg-dim {
      font: 500 9.5px/1 var(--mono);
      fill: var(--muted);
    }
    .awb-svg-dim-strong {
      font: 600 10.5px/1 var(--mono);
    }
    .awb-metrics-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 8px;
    }
    @media (max-width: 560px) {
      .awb-metrics-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
    .awb-metric {
      border: 1px solid var(--hair);
      border-radius: 7px;
      background: var(--bg);
      padding: 8px 10px;
      display: grid;
      gap: 2px;
      font-variant-numeric: tabular-nums;
    }
    .awb-metric.is-pass {
      border-color: color-mix(in srgb, var(--success) 45%, var(--hair));
      background: var(--success-bg);
    }
    .awb-metric.is-warn {
      border-color: color-mix(in srgb, var(--warn) 45%, var(--hair));
      background: var(--warn-bg);
    }
    .awb-metric.is-fail {
      border-color: var(--danger);
      background: var(--danger-bg);
    }
    .awb-metric-label {
      font: 500 10.5px/1.2 var(--sans);
      color: var(--muted);
    }
    .awb-metric-value {
      font: 600 14.5px/1.2 var(--mono);
      color: var(--fg);
    }
    .awb-metric.is-fail .awb-metric-value {
      color: var(--danger);
    }
    .awb-metric-sub {
      font: 500 10.5px/1.2 var(--mono);
      color: var(--muted);
    }
    .awb-diff-strip {
      border: 1px solid var(--hair);
      border-radius: 8px;
      background: var(--bg);
      overflow: hidden;
    }
    .awb-diff-head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 7px 10px;
      border-bottom: 1px solid var(--hair);
      background: var(--surface-elev);
    }
    .awb-diff-title {
      font: 600 11px/1.2 var(--sans);
      color: var(--fg);
    }
    .awb-delta-pills {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 5px;
    }
    .awb-delta-pill {
      font: 500 10.5px/1 var(--mono);
      padding: 3px 6px;
      border-radius: 4px;
      border: 1px solid var(--hair);
      background: var(--surface);
      color: var(--fg);
    }
    .awb-delta-pill.is-fail {
      background: var(--danger-bg);
      border-color: var(--danger);
      color: var(--danger);
    }
    .awb-status-badge {
      font: 600 10.5px/1 var(--mono);
      padding: 3px 7px;
      border-radius: 4px;
    }
    .awb-status-badge.is-pass {
      background: var(--success-bg);
      color: var(--success);
    }
    .awb-status-badge.is-warn {
      background: var(--warn-bg);
      color: var(--warn);
    }
    .awb-status-badge.is-fail {
      background: var(--danger-bg);
      color: var(--danger);
    }
    .awb-diff-body {
      padding: 8px 10px;
      font: 400 11.5px/1.45 var(--mono);
      display: grid;
      gap: 2px;
      max-height: 112px;
      overflow-y: auto;
    }
    .awb-diff-empty {
      color: var(--muted);
      font-family: var(--sans);
      font-size: 11.5px;
    }
    .awb-diff-line {
      padding: 1px 6px;
      border-radius: 3px;
      white-space: pre-wrap;
      word-break: break-word;
    }
    .awb-diff-line.is-removed {
      background: var(--danger-bg);
      color: var(--danger);
    }
    .awb-diff-line.is-added {
      background: var(--success-bg);
      color: var(--success);
    }
    .awb-footer {
      font: 400 11px/1.4 var(--sans);
      color: var(--muted);
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 8px;
      padding-top: 6px;
      border-top: 1px solid var(--hair);
    }
  `;
  document.head.appendChild(style);
}

export function renderArclWorkbenchHtml(profile: MachineProfile, lang: "vi" | "en"): string {
  injectStyles();
  const kind = resolveKind(profile.slug);
  const presets = buildPresets(profile, kind);
  const basePreset = presets[0];
  if (!basePreset) return "";
  const baseText = formatArclText(profile, kind, basePreset.values);
  const state = evaluateState(profile, kind, baseText, basePreset, true, lang);

  const presetsHtml = presets
    .map(
      (p, idx) => `
      <button type="button" class="awb-preset ${p.tone === "overload" ? "is-overload" : ""} ${idx === 0 ? "is-active" : ""}" data-awb-preset="${escapeHtml(p.id)}">
        ${escapeHtml(lang === "vi" ? p.labelVi : p.labelEn)}
      </button>`,
    )
    .join("");

  const footerNote =
    lang === "vi"
      ? "Bộ giải tham số cục bộ · B-Rep đầy đủ trong Studio"
      : "Client parametric solver · Full B-Rep in Studio";

  return `
    <section class="awb-root" data-awb-root="${escapeHtml(profile.slug)}" data-awb-lang="${lang}">
      <div class="awb-header">
        <div class="awb-title-group">
          <span class="awb-file-pill">${escapeHtml(profile.slug)}.arcl</span>
        </div>
        <div class="awb-actions">
          <button type="button" class="awb-btn" data-awb-action="reset">${lang === "vi" ? "Đặt lại" : "Reset"}</button>
          <button type="button" class="awb-btn" data-awb-action="copy">${lang === "vi" ? "Sao chép" : "Copy"}</button>
          <button type="button" class="awb-btn" data-awb-action="download">↓ .arcl</button>
          <a class="awb-btn awb-btn-primary" href="${STUDIO_URL}" target="_blank" rel="noopener noreferrer">${lang === "vi" ? "Mở trong Studio ↗" : "Open in Studio ↗"}</a>
        </div>
      </div>

      <div class="awb-presets" role="group" aria-label="${escapeHtml(lang === "vi" ? "Kịch bản nhanh" : "Scenario presets")}">
        ${presetsHtml}
      </div>

      <div class="awb-grid">
        <div class="awb-left">
          <div class="awb-pane-head">
            <label class="awb-toggle">
              <input type="checkbox" data-awb-autoscale checked />
              <span>${lang === "vi" ? "Auto-scale geometry" : "Auto-scale geometry"}</span>
            </label>
          </div>
          <textarea class="awb-editor" data-awb-editor spellcheck="false" aria-label="${escapeHtml(profile.slug)}.arcl">${escapeHtml(baseText)}</textarea>
        </div>

        <div class="awb-right" data-awb-output>
          ${renderRightPaneInner(state, lang)}
        </div>
      </div>

      <div class="awb-footer">
        <span>${escapeHtml(footerNote)}</span>
        <span class="awb-mono">${escapeHtml(profile.sourceFormat)} · ${escapeHtml(profile.envelope)}</span>
      </div>
    </section>
  `;
}

export function bindArclWorkbench(
  container: HTMLElement,
  profile: MachineProfile,
  lang: "vi" | "en",
): void {
  injectStyles();
  const root = container.querySelector<HTMLElement>("[data-awb-root]");
  if (!root || root.dataset.awbBound === "true") return;
  root.dataset.awbBound = "true";

  const editor = root.querySelector<HTMLTextAreaElement>("[data-awb-editor]");
  const output = root.querySelector<HTMLElement>("[data-awb-output]");
  const autoScaleInput = root.querySelector<HTMLInputElement>("[data-awb-autoscale]");
  const presetBtns = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-awb-preset]"));
  const resetBtn = root.querySelector<HTMLButtonElement>('[data-awb-action="reset"]');
  const copyBtn = root.querySelector<HTMLButtonElement>('[data-awb-action="copy"]');
  const downloadBtn = root.querySelector<HTMLButtonElement>('[data-awb-action="download"]');

  if (!editor || !output || !autoScaleInput) return;

  const kind = resolveKind(profile.slug);
  const presets = buildPresets(profile, kind);
  const basePreset = presets[0];
  if (!basePreset) return;

  const syncUi = (rewriteEditorFromScaledValues: boolean) => {
    const state = evaluateState(
      profile,
      kind,
      editor.value,
      basePreset,
      autoScaleInput.checked,
      lang,
    );
    if (rewriteEditorFromScaledValues) {
      editor.value = formatArclText(profile, kind, state.values);
    }
    output.innerHTML = renderRightPaneInner(state, lang);
  };

  for (const btn of presetBtns) {
    btn.addEventListener("click", () => {
      const id = btn.dataset.awbPreset;
      const preset = presets.find((p) => p.id === id);
      if (!preset) return;
      for (const other of presetBtns) {
        other.classList.toggle("is-active", other === btn);
      }
      autoScaleInput.checked = preset.autoScale;
      editor.value = formatArclText(profile, kind, preset.values);
      syncUi(false);
    });
  }

  editor.addEventListener("input", () => {
    for (const btn of presetBtns) {
      btn.classList.remove("is-active");
    }
    syncUi(false);
  });

  autoScaleInput.addEventListener("change", () => {
    syncUi(autoScaleInput.checked);
  });

  resetBtn?.addEventListener("click", () => {
    autoScaleInput.checked = basePreset.autoScale;
    editor.value = formatArclText(profile, kind, basePreset.values);
    for (const btn of presetBtns) {
      btn.classList.toggle("is-active", btn.dataset.awbPreset === basePreset.id);
    }
    syncUi(false);
  });

  copyBtn?.addEventListener("click", () => {
    const text = editor.value;
    const prev = copyBtn.textContent;
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(text).then(() => {
        copyBtn.textContent = lang === "vi" ? "Đã chép" : "Copied";
        window.setTimeout(() => {
          copyBtn.textContent = prev;
        }, 1200);
      });
    }
  });

  downloadBtn?.addEventListener("click", () => {
    const blob = new Blob([editor.value], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${profile.slug}.arcl`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 500);
  });
}
