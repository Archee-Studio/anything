import type { MachineProfile, MachineTabId } from "../data/machines";
import { escapeHtml } from "./html";

export type WorkspaceRoleId = "cad" | "cnc" | "cae" | "student";

export interface WorkspaceRoleMeta {
  id: WorkspaceRoleId;
  labelEn: string;
  labelVi: string;
  shortEn: string;
  shortVi: string;
  preferredTab: MachineTabId;
  hintEn: string;
  hintVi: string;
}

export const WORKSPACE_ROLES: readonly WorkspaceRoleMeta[] = [
  {
    id: "cad",
    labelEn: "CAD Designer",
    labelVi: "Kỹ sư Thiết kế CAD",
    shortEn: "CAD",
    shortVi: "CAD",
    preferredTab: "3d",
    hintEn: "Prioritizes 3D assembly, 2D drawings, tolerances, and spatial pins.",
    hintVi: "Ưu tiên lắp ráp 3D, bản vẽ 2D, dung sai và ghim không gian.",
  },
  {
    id: "cnc",
    labelEn: "CNC Shop / DFM",
    labelVi: "Xưởng CNC & DFM",
    shortEn: "CNC / DFM",
    shortVi: "CNC / DFM",
    preferredTab: "manufacturing",
    hintEn: "Prioritizes manufacturability, BOM CSV, STEP AP214, cost, and lead time.",
    hintVi: "Ưu tiên khả thi chế tạo, BOM CSV, STEP AP214, giá và tiến độ.",
  },
  {
    id: "cae",
    labelEn: "CAE & Anomaly AI",
    labelVi: "CAE & Anomaly AI",
    shortEn: "CAE & AI",
    shortVi: "CAE & AI",
    preferredTab: "sim",
    hintEn: "Prioritizes simulation, thermal FEA, anomaly UQ, and MATLAB/ROS2.",
    hintVi: "Ưu tiên mô phỏng, FEA nhiệt, bất định UQ và MATLAB/ROS2.",
  },
  {
    id: "student",
    labelEn: "Student / Exam",
    labelVi: "Sinh viên / Đồ án",
    shortEn: "Student",
    shortVi: "Sinh viên",
    preferredTab: "2d",
    hintEn: "Prioritizes 2D drawings, mechanism/TCVN 15, calculations, and rubric.",
    hintVi: "Ưu tiên bản vẽ 2D, nguyên lý/TCVN 15, tính toán và tiêu chí chấm.",
  },
] as const;

const STORAGE_KEY = "archee-role-v2";
const STYLE_ID = "archee-role-styles";
const VALID_ROLES = new Set<WorkspaceRoleId>(["cad", "cnc", "cae", "student"]);

function normalizeRole(value: unknown): WorkspaceRoleId {
  if (typeof value === "string" && VALID_ROLES.has(value as WorkspaceRoleId)) {
    return value as WorkspaceRoleId;
  }
  return "cad";
}

function getRoleMeta(role: WorkspaceRoleId): WorkspaceRoleMeta {
  return WORKSPACE_ROLES.find((r) => r.id === role) ?? WORKSPACE_ROLES[0]!;
}

export function readWorkspaceRole(): WorkspaceRoleId {
  try {
    if (typeof window === "undefined" || !window.localStorage) return "cad";
    return normalizeRole(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return "cad";
  }
}

export function writeWorkspaceRole(role: WorkspaceRoleId): void {
  const safeRole = normalizeRole(role);
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, safeRole);
    }
  } catch {
    // Ignore storage quota or restricted-mode errors.
  }
  try {
    if (typeof document !== "undefined" && document.body) {
      document.body.dataset.archeeRole = safeRole;
    }
  } catch {
    // Ignore DOM access errors in headless tests.
  }
}

function ensureRoleStyles(): void {
  if (typeof document === "undefined") return;
  if (document.getElementById(STYLE_ID)) return;

  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `
    .arole-bar {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      padding: 3px;
      border-radius: 999px;
      border: 1px solid var(--hair);
      background: var(--surface-elev, var(--surface));
      max-width: 100%;
      overflow-x: auto;
      scrollbar-width: none;
    }
    .arole-bar::-webkit-scrollbar {
      display: none;
    }
    .arole-btn {
      appearance: none;
      border: 1px solid transparent;
      background: transparent;
      color: var(--muted);
      border-radius: 999px;
      padding: 4px 10px;
      font: 600 11.5px/1.2 var(--sans, inherit);
      white-space: nowrap;
      cursor: pointer;
      transition: background 0.14s ease, color 0.14s ease, border-color 0.14s ease;
    }
    .arole-btn:hover {
      color: var(--fg);
      background: var(--hover-quiet, rgba(128, 128, 128, 0.1));
    }
    .arole-btn.is-active {
      color: var(--primary);
      background: var(--tint);
      border-color: var(--primary);
    }
    .arole-btn:focus-visible {
      outline: 2px solid var(--focus-ring, var(--primary));
      outline-offset: 1px;
    }
    .arole-banner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
      padding: 7px 12px;
      border-radius: var(--radius-sm, 6px);
      border: 1px solid var(--hair);
      background: var(--surface);
      color: var(--fg);
      font: 400 12px/1.35 var(--sans, inherit);
    }
    .arole-banner-lead {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      min-width: 0;
    }
    .arole-banner-tag {
      display: inline-flex;
      align-items: center;
      padding: 2px 7px;
      border-radius: 999px;
      background: var(--tint);
      color: var(--primary);
      border: 1px solid var(--hair);
      font: 600 11px/1.2 var(--mono, monospace);
      white-space: nowrap;
      flex-shrink: 0;
    }
    .arole-banner-text {
      color: var(--muted);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .arole-banner-metrics {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
      font: 500 11.5px/1.2 var(--mono, monospace);
      color: var(--fg);
    }
    .arole-banner-metrics span {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      white-space: nowrap;
    }
    .arole-banner-metrics strong {
      color: var(--primary);
      font-weight: 600;
    }
    .arole-banner-sep {
      color: var(--hair);
    }
  `;
  document.head.appendChild(style);
}

export function renderRoleSwitcherHtml(
  activeRole: WorkspaceRoleId,
  lang: "vi" | "en",
): string {
  ensureRoleStyles();
  const safeActive = normalizeRole(activeRole);
  const vi = lang === "vi";

  const buttons = WORKSPACE_ROLES.map((role) => {
    const isActive = role.id === safeActive;
    const label = vi ? role.shortVi : role.shortEn;
    const fullLabel = vi ? role.labelVi : role.labelEn;
    const hint = vi ? role.hintVi : role.hintEn;
    return `<button type="button" class="arole-btn${isActive ? " is-active" : ""}" data-archee-role-btn="${escapeHtml(role.id)}" aria-pressed="${isActive ? "true" : "false"}" title="${escapeHtml(`${fullLabel} — ${hint}`)}">${escapeHtml(label)}</button>`;
  }).join("");

  const ariaLabel = vi ? "Chuyển vai trò không gian làm việc" : "Switch workspace role";
  return `<div class="arole-bar" role="group" aria-label="${escapeHtml(ariaLabel)}">${buttons}</div>`;
}

function detectStandardBadge(profile: MachineProfile): string {
  const haystack = [
    profile.law?.badge ?? "",
    profile.law?.lawRef ?? "",
    profile.title,
    profile.summary,
    ...profile.tags,
    ...(profile.principle?.specs ?? []).flat(),
  ].join(" ");

  if (/TCVN\s*15/i.test(haystack)) return "TCVN 15";
  if (/TCVN/i.test(haystack)) return "TCVN";
  if (/ISO\s*6336/i.test(haystack)) return "ISO 6336";
  if (/ISO\s*286/i.test(haystack)) return "ISO 286";
  if (/ISO\s*281/i.test(haystack)) return "ISO 281";
  if (/DIN\s*912/i.test(haystack)) return "DIN 912";
  if (/\bDIN\b/i.test(haystack)) return "DIN";
  return "ISO 128";
}

function hasStepFormat(profile: MachineProfile): boolean {
  const haystack = `${profile.sourceFormat} ${profile.tags.join(" ")}`.toLowerCase();
  return haystack.includes("step") || haystack.includes("stp") || haystack.includes("ap214") || haystack.includes("ap242");
}

export function getRoleQuickBannerHtml(
  role: WorkspaceRoleId,
  profile: MachineProfile,
  lang: "vi" | "en",
): string {
  ensureRoleStyles();
  const safeRole = normalizeRole(role);
  const meta = getRoleMeta(safeRole);
  const vi = lang === "vi";

  const bomCount = profile.bom?.length ?? 0;
  const machinedCount = (profile.bom ?? []).filter((b) => b.source === "Gia công").length;
  const calcCount = profile.calculations?.length ?? 0;
  const passCalcs = (profile.calculations ?? []).filter((c) => c.status === "pass").length;
  const warnCalcs = calcCount - passCalcs;
  const specCount = profile.principle?.specs?.length ?? 0;
  const primaryMode = profile.manufacturing?.modes?.[0];
  const massText = Number.isFinite(profile.massKg) && profile.massKg > 0 ? `${profile.massKg} kg` : "—";
  const costText = profile.estCostM || "—";

  let leadText = "";
  let metrics: string[] = [];

  switch (safeRole) {
    case "cad": {
      const views = [
        profile.tabs.includes("3d") ? "3D" : null,
        profile.tabs.includes("2d") ? "2D" : null,
      ]
        .filter(Boolean)
        .join("+");
      leadText = vi
        ? "Góc nhìn thiết kế: hình học, dung sai & ghim không gian"
        : "Design focus: geometry, tolerances & spatial pins";
      metrics = [
        `${vi ? "Bao" : "Env"} <strong>${escapeHtml(profile.envelope || "—")}</strong>`,
        `${vi ? "Nguồn" : "Source"} <strong>${escapeHtml(profile.sourceFormat || "CAD")}</strong>`,
        `${vi ? "Chi tiết" : "Parts"} <strong>${bomCount}</strong>`,
        `${vi ? "Bản vẽ" : "Views"} <strong>${escapeHtml(views || "3D")}</strong>`,
      ];
      break;
    }
    case "cnc": {
      const leadDays = primaryMode ? `${primaryMode.leadDays}${vi ? " ngày" : "d"}` : "—";
      const stepLabel = hasStepFormat(profile) ? "STEP OK" : vi ? "Xuất STEP" : "STEP Gen";
      leadText = vi
        ? `Góc nhìn gia công: ${primaryMode?.method || "DFM & báo giá xưởng"}`
        : `Shop focus: ${primaryMode?.method || "DFM & workshop quote"}`;
      metrics = [
        `${vi ? "Khối lượng" : "Mass"} <strong>${escapeHtml(massText)}</strong>`,
        `${vi ? "Ước tính" : "Est."} <strong>${escapeHtml(costText)}</strong>`,
        `BOM <strong>${bomCount}</strong> (${machinedCount} ${vi ? "GC" : "CNC"})`,
        `${vi ? "Tiến độ" : "Lead"} <strong>${escapeHtml(leadDays)}</strong>`,
        `<strong>${escapeHtml(stepLabel)}</strong>`,
      ];
      break;
    }
    case "cae": {
      const simReady = profile.tabs.includes("sim") ? (vi ? "Sẵn sàng" : "Ready") : vi ? "Cơ bản" : "Basic";
      const aiLabel = profile.ai?.runtime || (profile.control?.loopHz ? `${profile.control.loopHz}` : "UQ / FEA");
      leadText = vi
        ? "Góc nhìn mô phỏng: bền, nhiệt FEA, bất định UQ & MATLAB/ROS2"
        : "Analysis focus: stress, thermal FEA, anomaly UQ & MATLAB/ROS2";
      metrics = [
        `${vi ? "Kiểm tra" : "Checks"} <strong>${passCalcs}/${calcCount}</strong>${warnCalcs > 0 ? ` (${warnCalcs} ⚠)` : ""}`,
        `Sim <strong>${escapeHtml(simReady)}</strong>`,
        `AI/Ctrl <strong>${escapeHtml(aiLabel)}</strong>`,
        `${vi ? "Khối lượng" : "Mass"} <strong>${escapeHtml(massText)}</strong>`,
      ];
      break;
    }
    case "student": {
      const stdBadge = detectStandardBadge(profile);
      const buildsCount = profile.realBuilds?.length ?? 0;
      leadText = vi
        ? "Góc nhìn đồ án: bản vẽ 2D, nguyên lý, công thức & tiêu chí chấm"
        : "Study focus: 2D drawings, mechanism, formulas & rubric";
      metrics = [
        `${vi ? "Chuẩn" : "Std"} <strong>${escapeHtml(stdBadge)}</strong>`,
        `${vi ? "Thông số" : "Specs"} <strong>${specCount}</strong>`,
        `${vi ? "Công thức" : "Calcs"} <strong>${calcCount}</strong>`,
        `${vi ? "Mẫu thực" : "Builds"} <strong>${buildsCount}</strong>`,
      ];
      break;
    }
  }

  const tagLabel = vi ? meta.shortVi : meta.shortEn;
  const metricsHtml = metrics
    .map((m) => `<span>${m}</span>`)
    .join(`<span class="arole-banner-sep" aria-hidden="true">|</span>`);

  return `<div class="arole-banner" data-role-banner="${escapeHtml(safeRole)}" role="status">
  <div class="arole-banner-lead">
    <span class="arole-banner-tag">${escapeHtml(tagLabel)}</span>
    <span class="arole-banner-text">${escapeHtml(leadText)}</span>
  </div>
  <div class="arole-banner-metrics">${metricsHtml}</div>
</div>`;
}
