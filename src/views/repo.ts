import "./repo-styles.css";
import {
  MACHINE_TAB_LABELS,
  renderMachineBlueprintSvg,
  resolveMachineProfileForRepo,
  type MachineProfile,
  type MachineTabId,
  type ManufacturingMode,
} from "../data/machines";
import type { AnythingRepositoryCard, AnythingRepositoryView } from "../lib/commons-api";
import type { GeometryViewport } from "../lib/geometry-seam";
import { mountCaeWorkbench, renderCaeWorkbenchHtml } from "../lib/cae-simulation";
import { bindArclWorkbench, renderArclWorkbenchHtml } from "../lib/arcl-live-workbench";
import { escapeHtml } from "../lib/html";
import { ghIcon } from "../lib/github-icons";
import { resolveMediaUrl } from "../lib/media-url";
import { renderAvatarHtml } from "../lib/users";
import { mountKinematicDiagram, renderKinematicContainerHtml } from "../lib/kinematic-diagram";
import { GEARBOX_DETAIL_SHEETS, WINCH_DETAIL_SHEETS } from "../lib/part-drawings";
import type { Preview3DController } from "../lib/preview3d";
import { formatCostM, formatDrawingTag, getRealMachineMedia, readUiLang } from "../lib/real-media";
import {
  canExportStl,
  computeProjectSealDigest,
  copyTextToClipboard,
  downloadBlob,
  exportArcheeProjectManifest,
  exportArclSource,
  exportBomCsv,
  exportProceduralStl,
} from "../lib/reusable-export";
import { canExportStep, generateProceduralStepAp214 } from "../lib/step-brep-export";
import { openKnowledgeGraphDrawer, renderKnowledgePillsHtml } from "../lib/knowledge-graph";
import { getSpatialPins, mountSpatialPinOverlay } from "../lib/spatial-pins";
import {
  openUniversalIntakeDrawer,
  renderUnifiedSourcesMiniStripHtml,
} from "../lib/universal-intake";
import {
  WORKSPACE_ROLES,
  getRoleQuickBannerHtml,
  readWorkspaceRole,
  renderRoleSwitcherHtml,
  writeWorkspaceRole,
  type WorkspaceRoleId,
} from "../lib/workspace-roles";
import { repoTabPath } from "../lib/routes";
import { ASSEMBLY_STEPS, mountWebGLAssemblyViewer, type CameraPreset } from "../lib/webgl-gearbox";
import {
  WINCH_ASSEMBLY_STEPS,
  mountWinchWebGLViewer,
  type WinchCameraPreset,
} from "../lib/webgl-winch";
import {
  STEAM_ASSEMBLY_STEPS,
  mountSteamWebGLViewer,
  type SteamCameraPreset,
} from "../lib/webgl-steam";
import { getProceduralMachineSpec } from "../lib/machines";
import { getDefaultFlowVisible, getMachineFlowStreams } from "../lib/machines/flow-streams";
import { getSavedAttachmentsCount, openAttachDrawer } from "../lib/attach-modal";
import {
  bindPhysicsLensesInteractive,
  bindSimulationLensTabs,
  renderMaterialsHeatPanelHtml,
  renderPhysicsStackBarHtml,
  renderSimulationLensesHtml,
  type PhysicsLensId,
} from "../lib/physics-lenses";
import {
  mountProceduralPbrViewer,
  type MachineCameraPreset,
  type PickedPartInfo,
} from "../lib/webgl-pbr-engine";
import {
  STIRLING_ASSEMBLY_STEPS,
  mountStirlingWebGLViewer,
  type StirlingCameraPreset,
} from "../lib/webgl-stirling";
import type { CatalogPart, ParametricParams, RepoTab } from "../types";
import {
  bindCollabWorkspace,
  bindCommentsSection,
  getCollabCounts,
  renderActionsWorkspace,
  renderCommentsSection,
  renderIssuesWorkspace,
  renderPullRequestsWorkspace,
  renderReleasesWorkspace,
  type CollabSection,
} from "./repo-collab";

export interface RepoViewContext {
  owner: string;
  slug: string;
  part: CatalogPart;
  card: AnythingRepositoryCard | null;
  detail: AnythingRepositoryView | null;
  tab: RepoTab;
  params: ParametricParams;
  apiBase: string;
  preview3d: Preview3DController | null;
  viewport2d: GeometryViewport | null;
  onTabChange: (tab: RepoTab) => void;
  onParamsChange: (next: ParametricParams) => void;
}

/** One chapter of the TikTok-style walkthrough player. */
export interface WalkthroughChapter {
  id: string;
  label: string;
  tab: MachineTabId;
  caption: string;
  stats: [string, string][];
  svg: "2d" | "3d";
}

export const WALKTHROUGH_CHAPTER_MS = 4500;

/** Timers, listeners and other resources owned by the current repo view. */
const viewCleanups = new Set<() => void>();

function runViewCleanups(): void {
  for (const cleanup of viewCleanups) {
    try {
      cleanup();
    } catch {
      // a failing cleanup must not keep the others from running
    }
  }
  viewCleanups.clear();
}

export function disposeRepoView(ctx: Pick<RepoViewContext, "preview3d" | "viewport2d">): void {
  runViewCleanups();
  ctx.preview3d?.dispose();
  ctx.preview3d = null;
  ctx.viewport2d?.dispose();
  ctx.viewport2d = null;
}

const h = (value: string | number): string => escapeHtml(String(value));

const CHEVRON_LEFT_SVG = `<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" style="display:block"><path d="M10 3L5 8l5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const CHEVRON_RIGHT_SVG = `<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" style="display:block"><path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

let svgInstance = 0;

/** Blueprint SVGs reuse ids (patterns/gradients); give every inline copy its own ids. */
function uniqueSvg(svg: string): string {
  svgInstance += 1;
  const suffix = `rv${svgInstance}`;
  const ids = new Set<string>();
  for (const match of svg.matchAll(/\sid="([^"]+)"/g)) {
    if (match[1]) ids.add(match[1]);
  }
  let out = svg;
  for (const id of ids) {
    out = out
      .replaceAll(`id="${id}"`, `id="${id}-${suffix}"`)
      .replaceAll(`url(#${id})`, `url(#${id}-${suffix})`)
      .replaceAll(`href="#${id}"`, `href="#${id}-${suffix}"`);
  }
  return out;
}

function blueprint(profile: MachineProfile, mode: "2d" | "3d"): string {
  const media = getRealMachineMedia(profile.slug);
  const src = mode === "2d" ? (media?.thumb2d ?? media?.thumb3d) : (media?.thumb3d ?? media?.thumb2d);
  if (src) {
    return `<img src="${src}" alt="${h(profile.title)}" style="width:100%;height:100%;object-fit:contain;display:block" />`;
  }
  return uniqueSvg(renderMachineBlueprintSvg(profile.slug, profile.machineType, mode));
}

function statusPill(status: "pass" | "warn", lang: "vi" | "en" = readUiLang()): string {
  if (lang === "en") {
    return status === "pass"
      ? '<span class="rv-status rv-status--pass">✓ Pass</span>'
      : '<span class="rv-status rv-status--warn">! Review</span>';
  }
  return status === "pass"
    ? '<span class="rv-status rv-status--pass">✓ Đạt</span>'
    : '<span class="rv-status rv-status--warn">! Cần xem</span>';
}

const MACHINE_TAB_LABELS_EN: Record<MachineTabId, string> = {
  overview: "Overview",
  code: "Code (.arcl)",
  principle: "Mechanism",
  calc: "Design & Calc",
  "2d": "2D Drawings",
  "3d": "3D",
  sim: "Simulation",
  electrical: "Electrical & Signals",
  control: "Controls & Code",
  ai: "AI & ML",
  chem: "Materials & Heat",
  manufacturing: "Manufacturing",
  video: "Video Review",
};

function tabLabel(tab: MachineTabId, lang: "vi" | "en", hasFlow = false): string {
  if (tab === "3d" && hasFlow) {
    return lang === "en" ? "3D & Flow" : "3D & Dòng chảy";
  }
  return lang === "en" ? MACHINE_TAB_LABELS_EN[tab] : MACHINE_TAB_LABELS[tab];
}

function machineHasFlowStreams(slug: string): boolean {
  const procId = getRealMachineMedia(slug)?.proceduralWebgl;
  return Boolean(procId && getDefaultFlowVisible(procId));
}

const VALID_COLLAB_SECTIONS = new Set<CollabSection>([
  "machine",
  "issues",
  "pulls",
  "actions",
  "releases",
]);

function initialSection(): CollabSection {
  if (typeof window !== "undefined") {
    const q = new URLSearchParams(window.location.search).get("section");
    if (q && VALID_COLLAB_SECTIONS.has(q as CollabSection)) return q as CollabSection;
  }
  return "machine";
}

function renderCollabSectionHtml(
  section: CollabSection,
  profile: MachineProfile,
): string {
  switch (section) {
    case "machine":
      return "";
    case "issues":
      return renderIssuesWorkspace(profile);
    case "pulls":
      return renderPullRequestsWorkspace(profile);
    case "actions":
      return renderActionsWorkspace(profile);
    case "releases":
      return renderReleasesWorkspace(profile, 'data-action="download-bundle"');
    default:
      return "";
  }
}

export function resolveInitialTab(profile: MachineProfile, tab: RepoTab): MachineTabId {
  const fallback2dOrOverview = (): MachineTabId =>
    profile.tabs.includes("2d") ? "2d" : (profile.tabs.includes("overview") ? "overview" : (profile.tabs[0] ?? "overview"));

  if (typeof window !== "undefined") {
    const q = new URLSearchParams(window.location.search).get("tab");
    if (q === "3d" && !profile.tabs.includes("3d")) {
      return fallback2dOrOverview();
    }
    if (q && profile.tabs.includes(q as MachineTabId)) return q as MachineTabId;
  }
  if (tab === "3d" && !profile.tabs.includes("3d")) {
    return fallback2dOrOverview();
  }
  const wanted: MachineTabId =
    tab === "3d" || tab === "2d" ? tab : tab === "specs" ? "calc" : "overview";
  return profile.tabs.includes(wanted) ? wanted : (profile.tabs[0] ?? "overview");
}

function initialTab(profile: MachineProfile, tab: RepoTab): MachineTabId {
  return resolveInitialTab(profile, tab);
}

function recommendedMode(profile: MachineProfile): ManufacturingMode | undefined {
  return profile.manufacturing.modes[0];
}

function findMode(profile: MachineProfile, modeId: string | null | undefined): ManufacturingMode | undefined {
  return profile.manufacturing.modes.find((mode) => mode.id === modeId) ?? recommendedMode(profile);
}

/** Chapters of the walkthrough, limited to what this machine actually has. */
export function buildWalkthroughChapters(profile: MachineProfile, lang: "vi" | "en" = readUiLang()): WalkthroughChapter[] {
  const isEn = lang === "en";
  const chapters: WalkthroughChapter[] = [];
  const has = (tab: MachineTabId): boolean => profile.tabs.includes(tab);
  if (has("principle")) {
    chapters.push({
      id: "principle",
      label: tabLabel("principle", lang),
      tab: "principle",
      caption: profile.principle.summary,
      stats: profile.principle.specs.slice(0, 3),
      svg: has("3d") ? "3d" : "2d",
    });
  }
  if (has("2d")) {
    chapters.push({
      id: "2d",
      label: tabLabel("2d", lang),
      tab: "2d",
      caption: isEn
        ? "Shop-ready 2D drawings with centerlines, overall envelope dimensions, and ISO general tolerances."
        : "Bản vẽ 2D có đường tâm, kích thước bao và dung sai chung để xưởng đọc trực tiếp.",
      stats: [
        [isEn ? "Envelope" : "Kích thước bao", profile.envelope],
        [isEn ? "Mass" : "Khối lượng", `${profile.massKg} kg`],
        [isEn ? "General tolerance" : "Dung sai chung", "ISO 2768-mK"],
      ],
      svg: "2d",
    });
  }
  if (has("3d")) {
    chapters.push({
      id: "3d",
      label: tabLabel("3d", lang),
      tab: "3d",
      caption: isEn
        ? `3D assembly sub-groups: ${profile.partKinds.join(", ")}.`
        : `Mô hình 3D các cụm: ${profile.partKinds.join(", ")}.`,
      stats: [
        [isEn ? "Machine type" : "Hệ máy", formatMachineType(profile.machineType, lang)],
        [isEn ? "Part groups" : "Số nhóm chi tiết", String(profile.partKinds.length)],
        [isEn ? "Envelope" : "Kích thước bao", profile.envelope],
      ],
      svg: "3d",
    });
  }
  if (has("sim")) {
    chapters.push({
      id: "sim",
      label: tabLabel("sim", lang),
      tab: "sim",
      caption:
        profile.calculations[0]?.name ??
        (isEn
          ? "Simulate load and motion before releasing to fabrication."
          : "Mô phỏng tải và chuyển động trước khi đặt gia công."),
      stats: profile.calculations
        .slice(0, 3)
        .map((calc): [string, string] => [
          calc.name,
          `${calc.safetyFactor} · ${calc.status === "pass" ? (isEn ? "pass" : "đạt") : (isEn ? "review" : "cần xem")}`,
        ]),
      svg: "3d",
    });
  }
  if (has("electrical") && profile.electrical) {
    chapters.push({
      id: "electrical",
      label: tabLabel("electrical", lang),
      tab: "electrical",
      caption: profile.electrical.keyComponents.slice(0, 2).join(" · "),
      stats: [
        [isEn ? "Voltage" : "Điện áp", profile.electrical.voltage],
        [isEn ? "Controller" : "Bộ điều khiển", profile.electrical.controller],
        ["PCB", profile.electrical.pcbLayers],
      ],
      svg: "2d",
    });
  }
  const mode = recommendedMode(profile);
  if (has("manufacturing") && mode) {
    chapters.push({
      id: "manufacturing",
      label: tabLabel("manufacturing", lang),
      tab: "manufacturing",
      caption: mode.method,
      stats: [
        [isEn ? "Option" : "Phương án", mode.label],
        [isEn ? "Est. cost" : "Chi phí ước tính", formatCostM(mode.costM, lang)],
        [isEn ? "Lead time" : "Thời gian", isEn ? `${mode.leadDays} days` : `${mode.leadDays} ngày`],
      ],
      svg: "2d",
    });
  }
  const firstBuild = profile.realBuilds[0];
  chapters.push({
    id: "realbuild",
    label: isEn ? "Verified Real Builds" : "Sao làm thật ngoài xưởng",
    tab: has("manufacturing") ? "manufacturing" : (profile.tabs[0] ?? "overview"),
    caption: firstBuild
      ? `“${firstBuild.note}” — ${firstBuild.maker}`
      : isEn
        ? "No verified builds submitted yet. Be the first workshop to share build photos."
        : "Chưa có ai báo cáo đã làm thật. Hãy là người đầu tiên gửi ảnh từ xưởng.",
    stats: firstBuild
      ? [
          [isEn ? "Real builds" : "Sao làm thật", `★ ${profile.realBuildStars}`],
          [isEn ? "Location" : "Nơi làm", firstBuild.location],
          [isEn ? "Actual cost" : "Chi phí thực tế", formatCostM(firstBuild.actualCostM, lang)],
        ]
      : [[isEn ? "Real builds" : "Sao làm thật", `★ ${profile.realBuildStars}`]],
    svg: has("3d") ? "3d" : "2d",
  });
  return chapters;
}

/** Method/cost/time/DFM/law block for one manufacturing mode. */
export function renderManufacturingModePanel(
  profile: MachineProfile,
  mode: ManufacturingMode,
  lang: "vi" | "en" = readUiLang(),
): string {
  const isEn = lang === "en";
  const checks = mode.checks
    .map(
      (check) =>
        `<li class="rv-check rv-check--${check.status}">${statusPill(check.status, lang)}<code>${h(check.code)}</code><span>${h(check.text)}</span></li>`,
    )
    .join("");
  const law = profile.law.checklist.map((item) => `<li>${h(item)}</li>`).join("");
  return `<div class="rv-mode-panel" data-mode-id="${h(mode.id)}">
    <div class="rv-kpis">
      <div class="rv-kpi"><span>${isEn ? "Estimated cost" : "Chi phí ước tính"}</span><strong>${h(formatCostM(mode.costM, lang))}</strong></div>
      <div class="rv-kpi"><span>${isEn ? "Lead time" : "Thời gian dự kiến"}</span><strong>${h(mode.leadDays)} ${isEn ? "days" : "ngày"}</strong></div>
      <div class="rv-kpi"><span>${isEn ? "Shop requirement" : "Yêu cầu xưởng"}</span><strong class="rv-kpi-sm">${h(mode.requirement)}</strong></div>
    </div>
    <h4>${isEn ? "Machining Method" : "Phương pháp gia công"}</h4><p>${h(mode.method)}</p>
    <div class="rv-proscons"><div class="rv-pro"><h4>${isEn ? "Advantages" : "Ưu điểm"}</h4><p>${h(mode.pros)}</p></div><div class="rv-con"><h4>${isEn ? "Trade-off" : "Đánh đổi"}</h4><p>${h(mode.tradeoff)}</p></div></div>
    <h4>${isEn ? "DFM / Clearance Checks" : "Danh sách kiểm tra DFM / va chạm"}</h4><ul class="rv-checks">${checks}</ul>
    <h4>${isEn ? "Compliance & Inspection" : "Luật kiểm định"} ${profile.law.required ? `<span class="rv-law-pill">${isEn ? "Required" : "Bắt buộc"}</span>` : ""}</h4>
    <p class="rv-muted">${h(profile.law.lawRef)}</p><ul class="rv-list">${law}</ul>
  </div>`;
}

/** Manufacturing release bundle (BOM + checks + chosen mode) offered as a download. */
export function buildReleaseBundle(
  profile: MachineProfile,
  mode: ManufacturingMode | undefined,
  version: string | null = null,
): Record<string, unknown> {
  return {
    format: "archee-anything/release-bundle@1",
    generated_at: new Date().toISOString(),
    repo: {
      owner: profile.owner,
      slug: profile.slug,
      title: profile.title,
      license: profile.license,
      version,
    },
    envelope: profile.envelope,
    mass_kg: profile.massKg,
    manufacturing_mode: mode ?? null,
    bom: profile.bom,
    checks: {
      dfm: mode?.checks ?? [],
      actions: profile.githubActions,
      calculations: profile.calculations,
    },
    law: profile.law,
    workshops: profile.manufacturing.workshops,
    note: "Gói tóm tắt sinh từ hồ sơ máy để gửi xưởng báo giá. Chưa kèm tệp STEP/DXF lưu trữ.",
  };
}

function answerQuestion(profile: MachineProfile, question: string, lang: "vi" | "en" = readUiLang()): string {
  const isEn = lang === "en";
  const q = question.toLowerCase().trim();
  if (!q) return isEn ? "Enter a question about this machine." : "Hãy nhập câu hỏi về cỗ máy này.";
  const words = q.split(/\s+/).filter((word) => word.length > 2);
  let best: { score: number; a: string } | null = null;
  for (const item of profile.qaSuggestions) {
    const target = item.q.toLowerCase();
    const score = words.filter((word) => target.includes(word)).length;
    if (score > 0 && (!best || score > best.score)) best = { score, a: item.a };
  }
  if (best && best.score >= 2) return best.a;
  const mode = recommendedMode(profile);
  if (/giá|chi phí|tiền|cost|price/.test(q)) {
    return isEn
      ? `Estimated cost ${formatCostM(profile.estCostM, lang)}. Recommended option: ${mode?.label ?? "—"} (${mode?.costM ? formatCostM(mode.costM, lang) : "—"}, ~${mode?.leadDays ?? "?"} days). Open the Manufacturability tab to compare options.`
      : `Chi phí ước tính ${formatCostM(profile.estCostM, lang)}. Phương án khuyên dùng: ${mode?.label ?? "—"} (${mode?.costM ? formatCostM(mode.costM, lang) : "—"}, ~${mode?.leadDays ?? "?"} ngày). Mở tab Khả thi chế tạo để so các phương án.`;
  }
  if (/luật|kiểm định|pháp|an toàn|law|compliance|safety/.test(q)) {
    return `${profile.law.badge}. ${profile.law.summary} (${profile.law.lawRef})`;
  }
  if (/điện|pcb|mạch|nguồn|voltage|power|electric/.test(q) && profile.electrical) {
    return isEn
      ? `Voltage ${profile.electrical.voltage}; controller ${profile.electrical.controller}; PCB ${profile.electrical.pcbLayers}.`
      : `Điện áp ${profile.electrical.voltage}; bộ điều khiển ${profile.electrical.controller}; PCB ${profile.electrical.pcbLayers}.`;
  }
  if (/xưởng|gia công|chế tạo|làm|shop|workshop|manufactur/.test(q)) {
    const shops = profile.manufacturing.workshops.map((shop) => `${shop.name} (${shop.area})`).join("; ");
    return isEn
      ? `${profile.manufacturing.modes.length} manufacturing options available. Nearby verified shops: ${shops || "none listed"}. Generate a quote bundle to request real pricing.`
      : `Có thể làm theo ${profile.manufacturing.modes.length} phương án. Xưởng gần bạn: ${shops || "chưa có"}. Gửi gói báo giá để nhận giá xưởng thật.`;
  }
  if (best) return best.a;
  return isEn
    ? `${profile.title}: ${profile.principle.summary} Envelope ${profile.envelope}, mass ${profile.massKg} kg.`
    : `${profile.title}: ${profile.principle.summary} Kích thước bao ${profile.envelope}, khối lượng ${profile.massKg} kg.`;
}

function downloadText(filename: string, text: string, type: string): boolean {
  if (typeof document === "undefined" || typeof URL.createObjectURL !== "function") return false;
  const url = URL.createObjectURL(new Blob([text], { type }));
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

/* ───────────────────────── pane renderers ───────────────────────── */

function specTable(rows: [string, string][]): string {
  return `<table class="rv-table"><tbody>${rows
    .map(([key, value]) => `<tr><th>${h(key)}</th><td>${h(value)}</td></tr>`)
    .join("")}</tbody></table>`;
}

function card(title: string, body: string, extraClass = ""): string {
  return `<section class="rv-card ${extraClass}"><h3>${title}</h3>${body}</section>`;
}

const TOUR_ORDER: readonly MachineTabId[] = [
  "principle",
  "calc",
  "2d",
  "3d",
  "sim",
  "electrical",
  "manufacturing",
];

function tourTabsFor(profile: MachineProfile): MachineTabId[] {
  return TOUR_ORDER.filter((t) => profile.tabs.includes(t));
}

function renderReuseExportPanel(
  profile: MachineProfile,
  lang: "vi" | "en",
  hasStoredSource = true,
): string {
  const isEn = lang === "en";
  const media = getRealMachineMedia(profile.slug);
  const has3d = profile.tabs.includes("3d");
  const hasReal3d = Boolean(media?.webgl);
  const procSpec = has3d ? getProceduralMachineSpec(media?.proceduralWebgl) : null;
  const allowStl = has3d && Boolean(procSpec || hasReal3d) && canExportStl(profile.slug);
  const cliCmd = `archee clone @${profile.owner}/${profile.slug}`;
  const drawingLinks: string[] = [];

  if (media?.fullPdf) {
    drawingLinks.push(
      `<a class="rv-pill rv-pill--dl-pdf" download="${h(media.fullPdf.filename)}" href="${h(media.fullPdf.url)}">↓ ${isEn ? `2D PDF (${media.fullPdf.pages}p)` : `Bản vẽ PDF (${media.fullPdf.pages} trang)`}</a>`,
    );
  }
  if (media?.winch2d) {
    drawingLinks.push(
      `<a class="rv-pill rv-pill--dl-pdf" download="${h(profile.slug)}-A3.pdf" href="${h(media.winch2d.assemblyPdf)}">↓ 2D A3 PDF</a>`,
      `<a class="rv-pill rv-pill--dl-dxf" download="${h(profile.slug)}-A3.dwg" href="${h(media.winch2d.assemblyDwg)}">↓ 2D A3 DWG</a>`,
    );
  }
  const pngSheetUrl = media?.drawingSheets?.[0]?.imgUrl ?? media?.thumb2d;
  if (pngSheetUrl && /\.(?:png|webp|jpg|jpeg)(?:[?#]|$)/i.test(pngSheetUrl) && !has3d) {
    drawingLinks.push(
      `<a class="rv-pill rv-pill--dl-pdf" download="${h(profile.slug)}-2d.png" href="${h(pngSheetUrl)}">↓ ${isEn ? "2D PNG" : "Bản vẽ 2D PNG"}</a>`,
    );
  }
  if (profile.slug === "hop-giam-toc-2-cap") {
    const repPdf = resolveMediaUrl("/media/docs/thuyet-minh-chuong-1-7.pdf");
    const a0Dxf = resolveMediaUrl("/media/drawings/hop-giam-toc-A0.dxf");
    if (repPdf) {
      drawingLinks.push(
        `<a class="rv-pill rv-pill--dl-pdf" download="thuyet-minh-chuong-1-7.pdf" href="${h(repPdf)}">↓ ${isEn ? "Report PDF" : "Thuyết minh PDF"}</a>`,
      );
    }
    if (a0Dxf) {
      drawingLinks.push(
        `<a class="rv-pill rv-pill--dl-dxf" download="hop-giam-toc-A0.dxf" href="${h(a0Dxf)}">↓ 2D A0 DXF</a>`,
      );
    }
  }

  // Never render 3D .STL or STEP AP214 download for 2D-only projects or projects without a real 3D mesh
  const stlBtn = allowStl
    ? `<button type="button" class="rv-pill rv-pill--accent" data-rv-action="export-stl">↓ 3D Mesh (.STL)</button>`
    : has3d
      ? `<button type="button" class="rv-pill" disabled title="${isEn ? "Binary STL export is currently available for procedural PBR assemblies" : "Xuất STL nhị phân hiện hỗ trợ cho các cụm máy PBR tham số"}">3D Mesh (.STL · N/A)</button>`
      : "";
  const stepBtn = canExportStep(profile.slug)
    ? `<button type="button" class="rv-pill rv-pill--step" data-rv-action="export-step" data-rv-export-step>↓ STEP AP214</button>`
    : "";

  return `<section class="rv-card rv-export-panel" data-rv-export-panel hidden aria-label="${isEn ? "Reuse & Export Pack" : "Gói tái sử dụng & xuất tệp"}" style="background:var(--rv-surface);border:1px solid var(--rv-border);border-radius:var(--rv-radius);padding:12px 14px;gap:10px;box-shadow:0 8px 24px rgba(0,0,0,0.16)">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
      <strong style="font-size:13.5px;color:var(--rv-fg)">${isEn ? "Reuse & Export Pack" : "Gói tái sử dụng & xuất tệp"} · <code style="font-family:var(--mono);font-size:12px;color:var(--rv-muted)">archee.project/v1</code></strong>
      <button type="button" class="rv-pill" data-rv-action="export-close" aria-label="${isEn ? "Close export pack" : "Đóng gói xuất tệp"}">✕ ${isEn ? "Close" : "Đóng"}</button>
    </div>
    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;background:var(--rv-surface-subtle);border:1px solid var(--rv-border);border-radius:var(--rv-radius-sm, 6px);padding:6px 10px">
      <span class="rv-muted" style="font-size:11.5px;font-weight:600;text-transform:uppercase;letter-spacing:0.04em">CLI</span>
      <code style="font-family:var(--mono);font-size:12.5px;color:var(--rv-fg);flex:1;min-width:180px;user-select:all">${h(cliCmd)}</code>
      <button type="button" class="rv-pill" data-rv-action="export-copy-cli">⧉ ${isEn ? "Copy" : "Sao chép"}</button>
    </div>
    <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center">
      ${stlBtn}
      ${stepBtn}
      <button type="button" class="rv-pill" data-rv-action="export-bom-csv">↓ ${isEn ? "Full BOM (.CSV Excel)" : "BOM đầy đủ (.CSV Excel)"}</button>
      ${hasStoredSource ? `<button type="button" class="rv-pill" data-rv-action="export-arcl">↓ ${isEn ? "Parametric Source (.arcl)" : "Mã tham số (.arcl)"}</button>` : ""}
      <button type="button" class="rv-pill" data-rv-action="export-manifest">↓ ${isEn ? "Portable Project (.archee.json)" : "Dự án di động (.archee.json)"}</button>
      <button type="button" class="rv-pill" data-rv-action="export-bundle">↓ ${isEn ? "Shop Quote JSON" : "JSON báo giá xưởng"}</button>
      ${drawingLinks.join("")}
    </div>
    <div data-rv-export-status class="rv-muted" role="status" aria-live="polite" style="font-size:12px"></div>
  </section>`;
}

function renderShortClipPanel(
  profile: MachineProfile,
  chapters: WalkthroughChapter[],
  lang: "vi" | "en",
): string {
  const isEn = lang === "en";
  const media = getRealMachineMedia(profile.slug);
  const displayTitle = isEn && media?.enTitle ? media.enTitle : profile.title;
  const displaySummary = isEn && media?.enSummary ? media.enSummary : profile.summary;
  const videoSrc = media?.videoUrl ?? media?.realVideos?.[0]?.url ?? "";
  const isGif = Boolean(!videoSrc && media?.thumb3d && /\.gif(?:[?#]|$)/i.test(media.thumb3d));
  const caption = media?.realVideos?.[0]?.note ?? displaySummary;

  let bodyHtml = "";
  if (videoSrc) {
    const posterAttr = media?.thumb3d && !/\.gif(?:[?#]|$)/i.test(media.thumb3d) ? ` poster="${h(media.thumb3d)}"` : "";
    bodyHtml = `<div style="background:#050709;border:1px solid var(--rv-border);border-radius:var(--rv-radius-sm, 6px);overflow:hidden">
      <video data-rv-clip-video src="${h(videoSrc)}"${posterAttr} controls autoplay muted playsinline preload="metadata" style="width:100%;max-height:360px;display:block;object-fit:contain"></video>
    </div>
    <p class="rv-muted" style="margin:8px 0 0;font-size:12px">${h(caption)}</p>`;
  } else if (isGif && media?.thumb3d) {
    bodyHtml = `<div style="background:#050709;border:1px solid var(--rv-border);border-radius:var(--rv-radius-sm, 6px);overflow:hidden">
      <img src="${h(media.thumb3d)}" alt="${h(displayTitle)}" style="width:100%;max-height:360px;display:block;object-fit:contain" />
    </div>
    <p class="rv-muted" style="margin:8px 0 0;font-size:12px">${h(media.assetBadge ?? caption)}</p>`;
  } else {
    const first = chapters[0];
    const dots = chapters
      .map(
        (chapter, index) =>
          `<button type="button" class="rv-pill${index === 0 ? " rv-pill--accent" : ""}" data-rv-clip-dot="${index}" aria-label="${h(chapter.label)}" aria-pressed="${index === 0 ? "true" : "false"}" style="min-height:24px;padding:2px 8px;font-size:11px">${index + 1}. ${h(chapter.label)}</button>`,
      )
      .join("");
    bodyHtml = `<div data-rv-clip-reel style="display:grid;gap:10px">
      <div class="rv-player-stage" data-rv-clip-stage style="min-height:220px;border:1px solid var(--rv-border);border-radius:var(--rv-radius-sm, 6px);overflow:hidden;background:#050709">${first ? renderChapterStage(profile, first, 0, chapters.length) : ""}</div>
      <div style="display:flex;flex-wrap:wrap;gap:6px" aria-label="${isEn ? "Clip preview chapters" : "Các chương xem trước clip"}">${dots}</div>
    </div>`;
  }

  return `<section class="rv-clip-box" data-rv-clip-panel hidden aria-label="${isEn ? "25s Project Clip" : "Clip dự án 25 giây"}" style="background:var(--rv-surface);border:1px solid var(--rv-border);border-radius:var(--rv-radius);padding:12px 14px;box-shadow:0 8px 24px rgba(0,0,0,0.18)">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:10px">
      <strong style="font-size:13.5px;color:var(--rv-fg);display:inline-flex;align-items:center;gap:6px">
        <span aria-hidden="true" style="color:var(--primary)">▶</span> ${isEn ? "25s Project Clip" : "Clip dự án 25 giây"} · ${h(displayTitle)}
      </strong>
      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
        <button type="button" class="rv-pill rv-pill--accent" data-rv-action="clip-to-tour">${isEn ? "Live Tab Walkthrough →" : "Xem lần lượt các tab →"}</button>
        <button type="button" class="rv-pill" data-rv-action="clip-close" aria-label="${isEn ? "Close clip preview" : "Đóng xem trước clip"}">✕ ${isEn ? "Close" : "Đóng"}</button>
      </div>
    </div>
    ${bodyHtml}
  </section>`;
}

function renderOverviewTourCard(profile: MachineProfile, lang: "vi" | "en"): string {
  const isEn = lang === "en";
  const has3d = profile.tabs.includes("3d");
  const steps = tourTabsFor(profile);
  const pills = steps
    .map(
      (tab, i) =>
        `<button type="button" class="rv-pill" data-rv-tour-jump="${i}">${i + 1}. ${h(tabLabel(tab, lang))}</button>`,
    )
    .join("");

  if (!has3d) {
    const media = getRealMachineMedia(profile.slug);
    const previewSrc = media?.drawingSheets?.[0]?.imgUrl ?? media?.thumb2d ?? media?.winch2d?.assemblyPng;
    const previewHtml = previewSrc
      ? `<div style="margin-bottom:12px;border:1px solid var(--rv-border);border-radius:var(--rv-radius-sm, 6px);overflow:hidden;background:#ffffff;padding:8px">
          <img src="${h(previewSrc)}" alt="${h(profile.title)}" style="width:100%;max-height:360px;object-fit:contain;display:block" loading="lazy" />
        </div>`
      : `<div style="margin-bottom:12px;border:1px solid var(--rv-border);border-radius:var(--rv-radius-sm, 6px);overflow:hidden;background:var(--rv-surface-subtle);min-height:180px;display:grid;place-items:center">${blueprint(profile, "2d")}</div>`;
    const honestyNote = isEn
      ? "3D model omitted — source blueprint is a single projection / broken section view (no guessed 3D geometry)."
      : "Không dựng 3D — bản vẽ gốc chỉ có 1 hình chiếu / hình cắt cục bộ (Archee không tự đoán khối 3D).";
    return `<section class="rv-card rv-tour-hero rv-tour-hero--2d-only" data-rv-2d-only-hero>
      ${previewHtml}
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
          ${profile.tabs.includes("2d") ? `<button type="button" class="btn btn-primary" data-rv-jump-tab="2d" style="display:inline-flex;align-items:center;gap:8px;padding:8px 14px;font-weight:600">📐 ${isEn ? "Open 2D Drawings →" : "Mở bản vẽ 2D →"}</button>` : ""}
          <button type="button" class="btn btn-sm" data-rv-action="tour-start" style="display:inline-flex;align-items:center;gap:6px;padding:7px 12px;font-weight:600">
            <span aria-hidden="true">▶</span> ${isEn ? "Run Overview" : "Chạy tổng quan"}
          </button>
        </div>
      </div>
      <p style="margin:10px 0 0;font-size:12.5px;line-height:1.45;color:var(--rv-muted)">${h(honestyNote)}</p>
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:10px">${pills}</div>
    </section>`;
  }

  return `<section class="rv-card rv-tour-hero">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
      <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
        <button type="button" class="btn btn-primary" data-rv-action="tour-start" style="display:inline-flex;align-items:center;gap:8px;padding:8px 14px;font-weight:600">
          <span aria-hidden="true" style="font-size:14px">▶</span> ${isEn ? "Run Overview" : "Chạy tổng quan"}
        </button>
        ${(() => {
          const walkUrl = resolveMediaUrl("/media/GitHub_PCB_Archee_Blood_Video.html");
          return walkUrl
            ? `<a class="btn btn-sm" href="${h(walkUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-flex;align-items:center;gap:6px;padding:7px 12px;font-weight:600;text-decoration:none"><span aria-hidden="true">▶</span> ${isEn ? "Walkthrough" : "Video giới thiệu"}</a>`
            : "";
        })()}
      </div>
    </div>
    <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:10px">${pills}</div>
  </section>`;
}

function renderYouTubePosterFacade(
  videoId: string,
  title: string,
  author: string,
  url: string,
  lang: "vi" | "en",
): string {
  const isEn = lang === "en";
  const thumbUrl = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
  return `<div class="rv-yt-stage" data-rv-yt-stage data-rv-yt-video-id="${h(videoId)}" data-rv-yt-title="${h(title)}">
    <button type="button" class="rv-yt-poster" data-rv-yt-play-embed="${h(videoId)}" aria-label="${h(isEn ? `Play ${title} on YouTube` : `Phát ${title} trên YouTube`)}">
      <img class="rv-yt-thumb" data-rv-yt-thumb src="${h(thumbUrl)}" alt="${h(title)}" loading="lazy" />
      <span class="rv-yt-scrim" aria-hidden="true"></span>
      <span class="rv-yt-play-btn" aria-hidden="true">
        <span class="rv-yt-play-icon">▶</span>
        <span>${isEn ? "Play on YouTube" : "Phát trên YouTube"}</span>
      </span>
      <span class="rv-yt-meta">
        <strong data-rv-yt-meta-title>${h(title)}</strong>
        <span data-rv-yt-meta-author>${h(author)}</span>
      </span>
    </button>
    <a class="rv-yt-open-badge" data-rv-yt-open-link href="${h(url)}" target="_blank" rel="noopener noreferrer">${isEn ? "Open on YouTube ↗" : "Mở trên YouTube ↗"}</a>
  </div>`;
}

function renderYouTubeOverviewCard(profile: MachineProfile, lang: "vi" | "en"): string {
  const media = getRealMachineMedia(profile.slug);
  const ytVideos = media?.youtubeVideos;
  if (!ytVideos?.length) return "";
  const isEn = lang === "en";
  const first = ytVideos[0]!;
  const pills = ytVideos
    .map((v, i) => {
      const role = isEn ? v.roleEn : v.role;
      const title = isEn ? v.titleEn : v.title;
      return `<button type="button" class="rv-pill${i === 0 ? " rv-pill--accent" : ""}" aria-pressed="${i === 0 ? "true" : "false"}" data-rv-yt-id="${h(v.videoId)}" data-rv-yt-url="${h(v.url)}" data-rv-yt-title="${h(title)}" data-rv-yt-author="${h(v.author)}" data-rv-yt-note="${h(`${title} — ${v.author} (${role})`)}">▶ ${h(role)}</button>`;
    })
    .join("");
  const firstTitle = isEn ? first.titleEn : first.title;
  const firstRole = isEn ? first.roleEn : first.role;
  return `<section class="rv-card" data-rv-yt-box style="margin-bottom:14px">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:10px">
      <h3 style="margin:0">${isEn ? "Real-World Visual Reference (YouTube) — What This Machine Does" : "Video tham chiếu thực tế (YouTube) — Nguyên lý & gia công"}</h3>
      <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
        <a class="rv-pill" data-rv-yt-link href="${h(first.url)}" target="_blank" rel="noopener noreferrer">${isEn ? "Open on YouTube ↗" : "Mở trên YouTube ↗"}</a>
        ${profile.tabs.includes("video") ? `<button type="button" class="rv-pill" data-rv-jump-tab="video">${isEn ? "Video Review →" : "Mở Video Review →"}</button>` : ""}
      </div>
    </div>
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">${pills}</div>
    ${renderYouTubePosterFacade(first.videoId, firstTitle, first.author, first.url, lang)}
    <p class="rv-muted" data-rv-yt-caption style="margin:8px 0 0;font-size:12px">${h(`${firstTitle} — ${first.author} (${firstRole})`)}</p>
  </section>`;
}

function renderOverview(profile: MachineProfile, repo: AnythingRepositoryView, lang: "vi" | "en"): string {
  const isEn = lang === "en";
  const revisions = repo.revisions
    .map(
      (revision) =>
        `<tr><td>${h(revision.version)}</td><td>${h(revision.created_at)}</td><td>${revision.size_bytes} ${isEn ? "bytes" : "byte"}</td></tr>`,
    )
    .join("");
  const issues = [
    ...profile.calculations
      .filter((calc) => calc.status === "warn")
      .map((calc) => `<li><span class="rv-issue-pin">📌 ${h(calc.safetyFactor)}</span>${h(calc.name)} — ${h(calc.result)}</li>`),
    ...profile.manufacturing.modes.flatMap((mode) =>
      mode.checks
        .filter((check) => check.status === "warn")
        .map((check) => `<li><span class="rv-issue-pin">📌 ${h(check.code)}</span>${h(check.text)}</li>`),
    ),
  ];
  const [modeA, modeB] = profile.manufacturing.modes;
  const headerMedia = getRealMachineMedia(profile.slug);
  const readmeText = isEn
    ? (headerMedia?.enSummary || profile.summary)
    : (repo.readme || profile.summary);
  const compare =
    modeA && modeB
      ? `<table class="rv-table rv-compare"><thead><tr><th></th><th>${h(modeA.label)}</th><th>${h(modeB.label)}</th></tr></thead><tbody>
        <tr><th>${isEn ? "Cost" : "Chi phí"}</th><td>${h(formatCostM(modeA.costM, lang))}</td><td>${h(formatCostM(modeB.costM, lang))}</td></tr>
        <tr><th>${isEn ? "Lead Time" : "Thời gian"}</th><td>${h(modeA.leadDays)} ${isEn ? "days" : "ngày"}</td><td>${h(modeB.leadDays)} ${isEn ? "days" : "ngày"}</td></tr>
        <tr><th>${isEn ? "Trade-off" : "Đánh đổi"}</th><td>${h(modeA.tradeoff)}</td><td>${h(modeB.tradeoff)}</td></tr></tbody></table>`
      : `<p class="rv-muted">${isEn ? "Single manufacturing option available." : "Chỉ có một phương án chế tạo."}</p>`;
  return `${renderOverviewTourCard(profile, lang)}${renderYouTubeOverviewCard(profile, lang)}${card(
    "README",
    `<p class="rv-readme">${h(readmeText)}</p>
     <p class="rv-note">${isEn ? "Hosted source CAD archives and preview snapshots are not attached to this record yet." : "Tệp nguồn và ảnh xem trước thiết kế hiện chưa khả dụng."}</p>
     <div class="rv-tags">${profile.tags.map((tag) => `<span>#${h(tag)}</span>`).join("")}</div>`,
  )}
  <div class="rv-grid2">
    ${card(isEn ? "Pinned Issues" : "Issue ghim chi tiết", issues.length ? `<ul class="rv-issues">${issues.join("")}</ul>` : `<p class="rv-muted">${isEn ? "No warning issues." : "Không có issue cảnh báo."}</p>`)}
    ${card(isEn ? "PR Comparison (2 Options)" : "PR so sánh 2 bản", compare)}
  </div>
  ${card(
    isEn ? "Revision History" : "Lịch sử phiên bản",
    revisions
      ? `<table class="rv-table"><thead><tr><th>${isEn ? "Version" : "Phiên bản"}</th><th>${isEn ? "Date" : "Ngày"}</th><th>${isEn ? "Size" : "Dung lượng"}</th></tr></thead><tbody>${revisions}</tbody></table>`
      : `<p>${isEn ? "No revisions yet." : "Chưa có phiên bản nào."}</p>`,
  )}
  ${renderCommentsSection(profile)}`;
}

function renderPrinciple(profile: MachineProfile, lang: "vi" | "en"): string {
  const isEn = lang === "en";
  return `<div class="rv-principle-stack">
    <div class="rv-principle-diagram">${renderKinematicContainerHtml(profile.slug)}</div>
    <div class="rv-principle-meta">
      ${card(isEn ? "Mechanism Summary" : "Nguyên lý hoạt động", `<p>${h(profile.principle.summary)}</p>`)}
      ${card(isEn ? "Key Specifications" : "Thông số chính", specTable(profile.principle.specs))}
    </div>
  </div>`;
}

const DESIGN_REPORT_CHAPTERS: readonly [string, string][] = [
  ["Ch.1", "Motor & Kinematics"],
  ["Ch.2", "Gear Design (ISO 6336)"],
  ["Ch.3", "Shafts & Keys"],
  ["Ch.4", "Bearings L₁₀h"],
  ["Ch.5", "Housing & Fasteners"],
  ["Ch.6", "Lubrication"],
  ["Ch.7", "Fits & Tolerances"],
];

function renderDesignReportCard(profile: MachineProfile, lang: "vi" | "en"): string {
  const isEn = lang === "en";
  const media = getRealMachineMedia(profile.slug);
  if (media?.fullPdf) {
    const { url, filename, pages, label, labelEn } = media.fullPdf;
    const isSteam = profile.slug === "steam-engine-p0003";
    const isStirling = profile.slug === "stirling-engine-p0006";
    const chipsData: readonly [string, string][] = isSteam
      ? [
          ["Project", "InventorWizard P0003 · 1830"],
          ["Kinematics", "Slider-Crank r=12.5 · L=56 mm"],
          ["Reverse Gear", "Stephenson Dual Eccentric ±90°"],
        ]
      : isStirling
        ? [
            ["Project", "InventorWizard P0006 · 90° Gamma"],
            ["Stroke", "23 mm (r=11.5 mm) · 7-Fin Ø64"],
            ["BOM", "37 items · SKF 618/5 · DIN 912"],
          ]
        : [
            ["Package", `${pages} pages`],
            ["Envelope", profile.envelope],
            ["Mass", `${profile.massKg} kg`],
          ];
    const chips = chipsData
      .map(([k, v]) => `<span class="rv-report-ch"><code>${h(k)}</code> ${h(v)}</span>`)
      .join("");
    return `<section class="rv-card rv-report-card">
      <div class="rv-report-head">
        <div>
          <h3>${isEn ? `Complete Blueprint Package · ${h(labelEn)}` : `Trọn bộ hồ sơ bản vẽ · ${h(label)}`}</h3>
        </div>
        <div class="rv-report-actions">
          <a class="rv-pill rv-pill--dl-pdf" download="${h(filename)}" href="${h(url)}">↓ ${isEn ? `Download Full PDF (${pages} pages)` : `Tải PDF đầy đủ (${pages} trang)`}</a>
          <a class="rv-pill" href="${h(url)}" target="_blank" rel="noopener noreferrer">${isEn ? "Open PDF ↗" : "Mở PDF ↗"}</a>
        </div>
      </div>
      <div class="rv-report-toc" aria-label="Blueprint package summary">${chips}</div>
      <iframe data-pdf-src="${h(url)}#view=FitH" src="about:blank" title="${h(isEn ? labelEn : label)} PDF" class="rv-pdf-frame" loading="lazy"></iframe>
    </section>`;
  }
  if (profile.slug === "tang-toi-keo-de3") {
    const pdfUrl = resolveMediaUrl("/media/winch/tang-toi-keo-A3.pdf");
    const dwgUrl = resolveMediaUrl("/media/winch/tang-toi-keo-A3.dwg");
    if (!pdfUrl || !dwgUrl) {
      return card(
        isEn ? "2D Package (ME2089 · A3)" : "Bản vẽ nguồn 2D (ME2089 · A3)",
        `<p class="rv-muted">${isEn ? "External media storage not configured." : "Chưa cấu hình kho media ngoài."}</p>`,
      );
    }
    const chips = ([
      ["Axial Chain", "5+10+14+150+15+10 = 204 mm"],
      ["Cap Clearance", "1 mm cap clearance"],
      ["TCVN Fits", "Ø35H7 · Ø20H7/k6 · Ø17k6"],
    ] as const)
      .map(([k, v]) => `<span class="rv-report-ch"><code>${h(k)}</code> ${h(v)}</span>`)
      .join("");
    return `<section class="rv-card rv-report-card">
      <div class="rv-report-head">
        <div>
          <h3>${isEn ? "Source 2D Engineering Package (ME2089 · A3 TCVN)" : "Hồ sơ bản vẽ nguồn 2D (ME2089 · A3 TCVN)"}</h3>
        </div>
        <div class="rv-report-actions">
          <a class="rv-pill rv-pill--dl-pdf" download="tang-toi-keo-A3.pdf" href="${pdfUrl}">↓ Download A3 PDF</a>
          <a class="rv-pill rv-pill--dl-dxf" download="tang-toi-keo-A3.dwg" href="${dwgUrl}">↓ Download A3 DWG</a>
          <a class="rv-pill" href="${pdfUrl}" target="_blank" rel="noopener noreferrer">Open PDF ↗</a>
        </div>
      </div>
      <div class="rv-report-toc" aria-label="Axial tolerance-chain summary">${chips}</div>
      <iframe data-pdf-src="${pdfUrl}#view=FitH" src="about:blank" title="Winch Drum A3 TCVN Drawing PDF" class="rv-pdf-frame" loading="lazy"></iframe>
    </section>`;
  }
  if (profile.slug !== "hop-giam-toc-2-cap") {
    return card(
      isEn ? "Engineering Design Report" : "Engineering Design Report · Thuyết minh thiết kế",
      `<p class="rv-muted">${isEn ? "No PDF/DOCX attached yet." : "Chưa đính kèm tệp Thuyết minh PDF/DOCX."}</p>`,
    );
  }
  const pdfUrl = resolveMediaUrl("/media/docs/thuyet-minh-chuong-1-7.pdf");
  const docxUrl = resolveMediaUrl("/media/docs/thuyet-minh-chuong-1-7.docx");
  if (!pdfUrl || !docxUrl) {
    return card(
      isEn ? "Design Report" : "Thuyết minh thiết kế",
      `<p class="rv-muted">${isEn ? "External media storage not configured." : "Chưa cấu hình kho media ngoài."}</p>`,
    );
  }
  const tocHtml = DESIGN_REPORT_CHAPTERS.map(
    ([num, title]) => `<span class="rv-report-ch"><code>${h(num)}</code> ${h(title)}</span>`,
  ).join("");
  return `<section class="rv-card rv-report-card">
    <div class="rv-report-head">
      <div>
        <h3>${isEn ? "Engineering Design Report (Ch. 1–7 · ISO 6336)" : "Thuyết minh thiết kế (Ch. 1–7 · ISO 6336)"}</h3>
      </div>
      <div class="rv-report-actions">
        <a class="rv-pill rv-pill--dl-pdf" download="thuyet-minh-chuong-1-7.pdf" href="${pdfUrl}">↓ Download PDF (3.5 MB)</a>
        <a class="rv-pill rv-pill--dl-dxf" download="thuyet-minh-chuong-1-7.docx" href="${docxUrl}">↓ Download DOCX (1.5 MB)</a>
        <a class="rv-pill" href="${pdfUrl}" target="_blank" rel="noopener noreferrer">Open PDF in New Tab ↗</a>
      </div>
    </div>
    <div class="rv-report-toc" aria-label="Design Report Chapters 1 to 7">${tocHtml}</div>
    <iframe data-pdf-src="${pdfUrl}#view=FitH" src="about:blank" title="Engineering Design Report PDF" class="rv-pdf-frame" loading="lazy"></iframe>
  </section>`;
}

function renderCalc(profile: MachineProfile, lang: "vi" | "en"): string {
  const isEn = lang === "en";
  const rows = profile.calculations
    .map(
      (calc) =>
        `<tr><td>${h(calc.name)}</td><td><code>${h(calc.formula)}</code></td><td>${h(calc.result)}</td><td><strong>${h(calc.safetyFactor)}</strong></td><td>${statusPill(calc.status, lang)}</td></tr>`,
    )
    .join("");
  return `${card(
    isEn ? "Calculations & Safety Factors" : "Tính toán & hệ số an toàn",
    `<table class="rv-table"><thead><tr><th>${isEn ? "Item" : "Hạng mục"}</th><th>${isEn ? "Formula" : "Công thức"}</th><th>${isEn ? "Result" : "Kết quả"}</th><th>${isEn ? "Factor" : "Hệ số"}</th><th>${isEn ? "Status" : "Trạng thái"}</th></tr></thead><tbody>${rows}</tbody></table>`,
  )}${renderDesignReportCard(profile, lang)}`;
}

interface DetailSheetMeta {
  title: string;
  sizeLabel: string;
  shortTag: string;
}

const DETAIL_SHEET_META: Readonly<Record<string, DetailSheetMeta>> = {
  "detail-gear-z4": {
    title: "Sheet 02 · Output Gear z₄=63 (A3)",
    sizeLabel: "A3 · 42CrMo4 · Scale 1:1",
    shortTag: "SVG",
  },
  "detail-shaft-3": {
    title: "Sheet 03 · Output Shaft III (A3)",
    sizeLabel: "A3 · C45 · Scale 1:2",
    shortTag: "SVG",
  },
  "detail-housing": {
    title: "Sheet 04 · Lower Housing GX15-32 (A2)",
    sizeLabel: "A2 · GX15-32 · Scale 1:2",
    shortTag: "SVG",
  },
};

function winchDrumParameterRows(lang: "vi" | "en"): [string, string][] {
  const isEn = lang === "en";
  return [
    [isEn ? "Envelope" : "Kích thước bao", "250 × 140 × 185 mm"],
    [isEn ? "Mass" : "Khối lượng", "11.8 kg"],
    [isEn ? "Drum / Flange" : "Tang / Bích", "Ø100 / Ø140 × 150 mm"],
    [isEn ? "Shaft & Fits" : "Trục & Dung sai lắp", "L=234 · Ø35H7 · Ø20H7/k6 · Ø17k6"],
    [isEn ? "Key & Bearings" : "Then & Ổ lăn", "5×5×20 TCVN 2261 · 2× 6003-Z"],
    [isEn ? "Hoist Rig" : "Cơ cấu cáp nâng", "Ø6 mm 6×19 IWRC · 4:1 Pulley Block"],
  ];
}

function steamEngineParameterRows(lang: "vi" | "en"): [string, string][] {
  const isEn = lang === "en";
  return [
    [isEn ? "Project / Era" : "Dự án / Niên đại", "InventorWizard P0003 · anno 1830"],
    [isEn ? "Oak Stand" : "Đế gỗ sồi", "220 × 180 × 18 mm (000.041)"],
    [isEn ? "Crank Axis / Stroke" : "Tâm trục / Hành trình", "y = 47.5 mm · r = 12.5 · S = 25 mm"],
    [isEn ? "Connecting Rod" : "Thanh truyền", "L = 56 mm · Soft Tin Bronze (000.023)"],
    [isEn ? "Flywheel" : "Bánh đà", "Ø94 mm 6-spoke Cast Iron (000.016)"],
    [isEn ? "Valve Gear" : "Cơ cấu đảo chiều", "Stephenson Copper Link ±90° (000.028)"],
  ];
}

function stirlingEngineParameterRows(lang: "vi" | "en"): [string, string][] {
  const isEn = lang === "en";
  return [
    [isEn ? "Architecture" : "Cấu hình động cơ", "90° Gamma-type Hot Air Stirling"],
    [isEn ? "Crank / Stroke" : "Trục khuỷu / Hành trình", "y = 72 mm · r = 11.5 · S = 23 mm"],
    [isEn ? "Heat Exchanger" : "Ống trao đổi nhiệt", "7-Fin Blackened Stainless (13)"],
    [isEn ? "Displacer / Power" : "Piston đẩy / Lực", "Copper Horizontal · Steel Vertical"],
    [isEn ? "Flywheel & Bearing" : "Bánh đà & Ổ bi", "Crimson 6-Spoke (28) · SKF 618/5 (35)"],
    [isEn ? "Heat Source" : "Nguồn nhiệt", isEn ? "External Heat Source (Not in 37-Item BOM)" : "Nguồn nhiệt ngoài (không nằm trong BOM 37 ct)"],
  ];
}

function renderCad(profile: MachineProfile, mode: "2d" | "3d", params: ParametricParams, lang: "vi" | "en"): string {
  const isEn = lang === "en";
  const media = getRealMachineMedia(profile.slug);
  const paramRows = Object.entries(params as unknown as Record<string, unknown>)
    .filter(([, value]) => typeof value === "number" || typeof value === "string")
    .map(([key, value]): [string, string] => [key, String(value)]);
  const envelopeLabel = isEn ? "Envelope" : "Kích thước bao";
  const massLabel = isEn ? "Mass" : "Khối lượng";
  const isWinchDrum = profile.slug === "tang-toi-keo-de3";
  const isSteam = profile.slug === "steam-engine-p0003";
  const isStirling = profile.slug === "stirling-engine-p0006";
  const resolvedParamRows: [string, string][] = isWinchDrum
    ? winchDrumParameterRows(lang)
    : isSteam
      ? steamEngineParameterRows(lang)
      : isStirling
        ? stirlingEngineParameterRows(lang)
        : [[envelopeLabel, profile.envelope], [massLabel, `${profile.massKg} kg`], ...paramRows];

  const procSpec = mode === "3d" ? getProceduralMachineSpec(media?.proceduralWebgl) : null;
  const openPinsCount = (target: "2d" | "3d"): number =>
    getSpatialPins(profile.slug, target).filter((p) => !p.resolved).length;
  const renderPinToggleBtn = (target: "2d" | "3d"): string => {
    const count = openPinsCount(target);
    const attr = target === "2d" ? "data-rv-pins-2d" : "data-rv-pins-3d";
    const label = isEn
      ? `Toggle spatial review pins (${count} open)`
      : `Bật/tắt ghim kỹ thuật (${count} chưa xử lý)`;
    return `<button type="button" class="rv-pill rv-pin-toggle" ${attr} aria-pressed="false" title="${h(label)}">📍 Pins (<span data-rv-pins-count="${target}">${count}</span>)</button>`;
  };
  if (mode === "3d" && procSpec) {
    const totalSteps = Math.max(1, procSpec.steps.length);
    const lastStep = procSpec.steps[totalSteps - 1];
    const sliderMax = totalSteps * 10;
    const revBtnHtml = procSpec.hasReverse
      ? `<button type="button" class="rv-pill" data-rv-proc-rev aria-pressed="false">${isEn ? "⇄ Reverse" : "⇄ Đảo chiều"}</button>`
      : "";
    const isRigidCoupling = procSpec.id === "me2090-tuan44-coupling" || profile.slug === "me2090-tuan44-coupling";
    const throttleControlsHtml = isRigidCoupling
      ? ""
      : `<button type="button" class="rv-pill" data-rv-proc-rev-blip title="Blip throttle like a motorcycle / Vù ga">${isEn ? "⚡ Rev" : "⚡ Vù ga"}</button>
        <label class="rv-pill" style="display:inline-flex;align-items:center;gap:5px" title="${isEn ? "Throttle / Tay ga" : "Auto Ga / Throttle"}">
          <span>${isEn ? "Throttle" : "Auto Ga"}</span>
          <input type="range" min="0" max="100" value="70" data-rv-proc-throttle aria-label="${isEn ? "Throttle" : "Auto Ga"}" style="width:72px;accent-color:var(--primary)" />
        </label>
        <button type="button" class="rv-pill rv-pill--accent" data-rv-proc-throttle-auto aria-pressed="true" title="${isEn ? "Auto motorcycle rev cycle / Tự động vù ga" : "Tự động vù ga / Auto rev cycle"}">Auto</button>`;
    const hasProcFlow = getMachineFlowStreams(procSpec.id).length > 0;
    const flowDefaultOn = hasProcFlow && getDefaultFlowVisible(procSpec.id);
    const flowBtnHtml = hasProcFlow
      ? `<button type="button" class="rv-pill${flowDefaultOn ? " rv-pill--accent" : ""}" data-rv-proc-flow aria-pressed="${String(flowDefaultOn)}" title="${isEn ? "Toggle 3D fluid / steam / air / oil flow streamlines" : "Bật/tắt dòng chảy 3D"}">${isEn ? "💧 Flow" : "💧 Dòng chảy"}</button>`
      : "";
    return `<div class="rv-cad" data-rv-cad="3d">
      <div class="rv-cad-tools">
        <button type="button" class="rv-pill rv-pill--accent" data-rv-proc-play>${isEn ? `▶ Play 1→${totalSteps}` : `▶ Chạy lắp 1→${totalSteps}`}</button>
        <label class="rv-pill" style="display:inline-flex;align-items:center;gap:5px">
          <span>${isEn ? "Assembly" : "Lắp"}</span>
          <input type="range" min="10" max="${sliderMax}" value="${sliderMax}" data-rv-proc-explode style="width:86px;accent-color:var(--primary)" />
          <strong data-rv-proc-step style="font-variant-numeric:tabular-nums">${totalSteps}/${totalSteps}</strong>
        </label>
        <button type="button" class="rv-pill" data-rv-proc-prev aria-label="${isEn ? "Disassemble 1 step" : "Tháo 1 bước"}" style="display:inline-flex;align-items:center;justify-content:center">${CHEVRON_LEFT_SVG}</button>
        <button type="button" class="rv-pill" data-rv-proc-next aria-label="${isEn ? "Assemble 1 step" : "Lắp 1 bước"}" style="display:inline-flex;align-items:center;justify-content:center">${CHEVRON_RIGHT_SVG}</button>
        <span class="rv-cad-sep" aria-hidden="true"></span>
        <button type="button" class="rv-pill rv-pill--accent" data-rv-proc-run aria-pressed="true">${isEn ? "❚❚ Pause" : "❚❚ Dừng"}</button>
        ${throttleControlsHtml}
        ${revBtnHtml}
        <button type="button" class="rv-pill" data-rv-proc-cut aria-pressed="false">${isEn ? "✂ Cutaway" : "✂ Mặt cắt"}</button>
        ${flowBtnHtml}
        <span class="rv-cad-sep" aria-hidden="true"></span>
        <button type="button" class="rv-pill" data-rv-proc-preset="iso" aria-pressed="true">ISO</button>
        <button type="button" class="rv-pill" data-rv-proc-preset="front" aria-pressed="false">${isEn ? "Front" : "Mặt đứng"}</button>
        <button type="button" class="rv-pill" data-rv-proc-preset="top" aria-pressed="false">${isEn ? "Top" : "Mặt bằng"}</button>
        <button type="button" class="rv-pill" data-rv-proc-preset="side" aria-pressed="false">${isEn ? "Side" : "Mặt cạnh"}</button>
        <button type="button" class="rv-pill" data-rv-proc-ortho aria-pressed="false" title="${isEn ? "Toggle orthographic projection" : "Bật/tắt phép chiếu trực giao"}">Ortho</button>
        ${renderPinToggleBtn("3d")}
        <button type="button" class="rv-pill" data-rv-proc-reset>Reset</button>
      </div>
      <div class="rv-cad-canvas" style="position:relative;cursor:grab">
        <canvas data-rv-webgl-proc="1" style="width:100%;height:100%;display:block"></canvas>
        <div class="rv-picked-chip" data-rv-picked-chip hidden role="status" aria-live="polite"></div>
      </div>
      <span class="rv-cad-badge" data-rv-proc-status>${isEn ? `Loading WebGL2 PBR ${h(procSpec.nameEn)}...` : `Đang tải WebGL2 PBR ${h(procSpec.name)}...`}</span>
    </div>
    <div class="rv-cad-feedback" data-rv-proc-caption role="status" aria-live="polite">${isEn ? `Step ${totalSteps}/${totalSteps} · ${h(lastStep?.titleEn ?? "Final assembly")}` : `Bước ${totalSteps}/${totalSteps} · ${h(lastStep?.title ?? "Hoàn thiện lắp ráp")}`}</div>
    ${card(
      isEn ? `${h(procSpec.nameEn)} Parameters` : `Thông số ${h(procSpec.name)}`,
      specTable(resolvedParamRows),
    )}`;
  }

  if (mode === "3d" && media?.proceduralWebgl === "steam-p0003") {
    return `<div class="rv-cad" data-rv-cad="3d">
      <div class="rv-cad-tools">
        <button type="button" class="rv-pill rv-pill--accent" data-rv-steam-play>${isEn ? "▶ Play 1→7" : "▶ Chạy lắp 1→7"}</button>
        <label class="rv-pill" style="display:inline-flex;align-items:center;gap:5px">
          <span>${isEn ? "Assembly" : "Lắp"}</span>
          <input type="range" min="10" max="70" value="70" data-rv-steam-explode style="width:86px;accent-color:var(--primary)" />
          <strong data-rv-steam-step style="font-variant-numeric:tabular-nums">7/7</strong>
        </label>
        <button type="button" class="rv-pill" data-rv-steam-prev aria-label="${isEn ? "Disassemble 1 step" : "Tháo 1 bước"}" style="display:inline-flex;align-items:center;justify-content:center">${CHEVRON_LEFT_SVG}</button>
        <button type="button" class="rv-pill" data-rv-steam-next aria-label="${isEn ? "Assemble 1 step" : "Lắp 1 bước"}" style="display:inline-flex;align-items:center;justify-content:center">${CHEVRON_RIGHT_SVG}</button>
        <span class="rv-cad-sep" aria-hidden="true"></span>
        <button type="button" class="rv-pill" data-rv-steam-run aria-pressed="false">${isEn ? "▶ Run Steam" : "▶ Chạy hơi"}</button>
        <button type="button" class="rv-pill" data-rv-steam-rev-blip title="Blip throttle like a motorcycle / Vù ga">${isEn ? "⚡ Rev" : "⚡ Vù ga"}</button>
        <label class="rv-pill" style="display:inline-flex;align-items:center;gap:5px" title="${isEn ? "Throttle / Tay ga" : "Auto Ga / Throttle"}">
          <span>${isEn ? "Throttle" : "Auto Ga"}</span>
          <input type="range" min="0" max="100" value="70" data-rv-steam-throttle aria-label="${isEn ? "Throttle" : "Auto Ga"}" style="width:72px;accent-color:var(--primary)" />
        </label>
        <button type="button" class="rv-pill rv-pill--accent" data-rv-steam-throttle-auto aria-pressed="true" title="${isEn ? "Auto motorcycle rev cycle / Tự động vù ga" : "Tự động vù ga / Auto rev cycle"}">Auto</button>
        <button type="button" class="rv-pill" data-rv-steam-rev aria-pressed="false">${isEn ? "⇄ Reverse" : "⇄ Đảo chiều"}</button>
        <button type="button" class="rv-pill" data-rv-steam-cut aria-pressed="false">${isEn ? "✂ Cutaway" : "✂ Mặt cắt"}</button>
        <span class="rv-cad-sep" aria-hidden="true"></span>
        <button type="button" class="rv-pill" data-rv-steam-preset="iso" aria-pressed="true">ISO</button>
        <button type="button" class="rv-pill" data-rv-steam-preset="front" aria-pressed="false">${isEn ? "Front" : "Mặt đứng"}</button>
        <button type="button" class="rv-pill" data-rv-steam-preset="top" aria-pressed="false">${isEn ? "Top" : "Mặt bằng"}</button>
        <button type="button" class="rv-pill" data-rv-steam-preset="side" aria-pressed="false">${isEn ? "Side" : "Mặt cạnh"}</button>
        ${renderPinToggleBtn("3d")}
        <button type="button" class="rv-pill" data-rv-steam-reset>Reset</button>
      </div>
      <div class="rv-cad-canvas" style="position:relative;cursor:grab">
        <canvas data-rv-webgl-steam="1" style="width:100%;height:100%;display:block"></canvas>
      </div>
      <span class="rv-cad-badge" data-rv-steam-status>${isEn ? "Loading WebGL2 PBR Steam Engine P0003..." : "Đang tải WebGL2 PBR Động cơ hơi nước P0003..."}</span>
    </div>
    <div class="rv-cad-feedback" data-rv-steam-caption role="status" aria-live="polite">${isEn ? `Step 7/7 · ${STEAM_ASSEMBLY_STEPS[STEAM_ASSEMBLY_STEPS.length - 1]?.titleEn ?? "Final assembly"}` : `Bước 7/7 · ${STEAM_ASSEMBLY_STEPS[STEAM_ASSEMBLY_STEPS.length - 1]?.title ?? "Hoàn thiện lắp ráp"}`}</div>
    ${card(
      isEn ? "InventorWizard P0003 Material Legend" : "Bảng vật liệu InventorWizard P0003 (PBR)",
      `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(195px,1fr));gap:8px;font-size:12px">
        <div style="display:flex;align-items:center;gap:8px;padding:7px 9px;border:1px solid var(--rv-border);border-radius:6px"><span style="width:14px;height:14px;border-radius:3px;background:rgb(44,50,58);border:1px solid rgba(255,255,255,0.2);flex:none"></span><div><strong>Cast Iron</strong><div class="rv-muted">Base 000.001 · Cyl 000.007 · Flywheel</div></div></div>
        <div style="display:flex;align-items:center;gap:8px;padding:7px 9px;border:1px solid var(--rv-border);border-radius:6px"><span style="width:14px;height:14px;border-radius:3px;background:rgb(218,172,56);border:1px solid rgba(0,0,0,0.2);flex:none"></span><div><strong>Soft Yellow Brass</strong><div class="rv-muted">Plaque · Covers · Crosshead 000.020</div></div></div>
        <div style="display:flex;align-items:center;gap:8px;padding:7px 9px;border:1px solid var(--rv-border);border-radius:6px"><span style="width:14px;height:14px;border-radius:3px;background:rgb(194,128,70);border:1px solid rgba(0,0,0,0.2);flex:none"></span><div><strong>Soft Tin Bronze</strong><div class="rv-muted">Piston · Con-rods · Slide valve</div></div></div>
        <div style="display:flex;align-items:center;gap:8px;padding:7px 9px;border:1px solid var(--rv-border);border-radius:6px"><span style="width:14px;height:14px;border-radius:3px;background:rgb(214,114,76);border:1px solid rgba(0,0,0,0.2);flex:none"></span><div><strong>Pure Copper</strong><div class="rv-muted">Stephenson reverse link 000.028</div></div></div>
        <div style="display:flex;align-items:center;gap:8px;padding:7px 9px;border:1px solid var(--rv-border);border-radius:6px"><span style="width:14px;height:14px;border-radius:3px;background:rgb(210,218,228);border:1px solid rgba(0,0,0,0.2);flex:none"></span><div><strong>Aluminum-6061</strong><div class="rv-muted">Reverse lever · Twin eccentrics</div></div></div>
        <div style="display:flex;align-items:center;gap:8px;padding:7px 9px;border:1px solid var(--rv-border);border-radius:6px"><span style="width:14px;height:14px;border-radius:3px;background:rgb(226,232,240);border:1px solid rgba(0,0,0,0.2);flex:none"></span><div><strong>Stainless Steel</strong><div class="rv-muted">Crankshaft · Rods · DIN 912 bolts</div></div></div>
        <div style="display:flex;align-items:center;gap:8px;padding:7px 9px;border:1px solid var(--rv-border);border-radius:6px"><span style="width:14px;height:14px;border-radius:3px;background:rgb(52,58,66);border:1px solid rgba(255,255,255,0.2);flex:none"></span><div><strong>PVC-U</strong><div class="rv-muted">Reverse link block 000.031</div></div></div>
        <div style="display:flex;align-items:center;gap:8px;padding:7px 9px;border:1px solid var(--rv-border);border-radius:6px"><span style="width:14px;height:14px;border-radius:3px;background:rgb(138,92,52);border:1px solid rgba(0,0,0,0.2);flex:none"></span><div><strong>Oak Wood</strong><div class="rv-muted">Oiled base stand 000.041</div></div></div>
      </div>`,
    )}
    ${card(
      isEn ? "Steam Engine P0003 Parameters" : "Thông số động cơ hơi nước P0003",
      specTable(resolvedParamRows),
    )}`;
  }

  if (mode === "3d" && media?.proceduralWebgl === "stirling-p0006") {
    return `<div class="rv-cad" data-rv-cad="3d">
      <div class="rv-cad-tools">
        <button type="button" class="rv-pill rv-pill--accent" data-rv-stir-play>${isEn ? "▶ Play 1→7" : "▶ Chạy lắp 1→7"}</button>
        <label class="rv-pill" style="display:inline-flex;align-items:center;gap:5px">
          <span>${isEn ? "Assembly" : "Lắp"}</span>
          <input type="range" min="10" max="70" value="70" data-rv-stir-explode style="width:86px;accent-color:var(--primary)" />
          <strong data-rv-stir-step style="font-variant-numeric:tabular-nums">7/7</strong>
        </label>
        <button type="button" class="rv-pill" data-rv-stir-prev aria-label="${isEn ? "Disassemble 1 step" : "Tháo 1 bước"}" style="display:inline-flex;align-items:center;justify-content:center">${CHEVRON_LEFT_SVG}</button>
        <button type="button" class="rv-pill" data-rv-stir-next aria-label="${isEn ? "Assemble 1 step" : "Lắp 1 bước"}" style="display:inline-flex;align-items:center;justify-content:center">${CHEVRON_RIGHT_SVG}</button>
        <span class="rv-cad-sep" aria-hidden="true"></span>
        <button type="button" class="rv-pill" data-rv-stir-run aria-pressed="false">${isEn ? "▶ Run Engine" : "▶ Chạy động cơ"}</button>
        <button type="button" class="rv-pill" data-rv-stir-rev-blip title="Blip throttle like a motorcycle / Vù ga">${isEn ? "⚡ Rev" : "⚡ Vù ga"}</button>
        <label class="rv-pill" style="display:inline-flex;align-items:center;gap:5px" title="${isEn ? "Throttle / Tay ga" : "Auto Ga / Throttle"}">
          <span>${isEn ? "Throttle" : "Auto Ga"}</span>
          <input type="range" min="0" max="100" value="70" data-rv-stir-throttle aria-label="${isEn ? "Throttle" : "Auto Ga"}" style="width:72px;accent-color:var(--primary)" />
        </label>
        <button type="button" class="rv-pill rv-pill--accent" data-rv-stir-throttle-auto aria-pressed="true" title="${isEn ? "Auto motorcycle rev cycle / Tự động vù ga" : "Tự động vù ga / Auto rev cycle"}">Auto</button>
        <button type="button" class="rv-pill" data-rv-stir-cut aria-pressed="false">${isEn ? "✂ Cutaway" : "✂ Mặt cắt"}</button>
        <button type="button" class="rv-pill" data-rv-stirling-thermal aria-pressed="false" title="${isEn ? "Toggle thermal temperature map (320 K → 620 K)" : "Bật/tắt bản đồ nhiệt (320 K → 620 K)"}">${isEn ? "🌡 Thermal" : "🌡 Nhiệt"}</button>
        <span class="rv-cad-sep" aria-hidden="true"></span>
        <button type="button" class="rv-pill" data-rv-stir-preset="iso" aria-pressed="true">ISO</button>
        <button type="button" class="rv-pill" data-rv-stir-preset="front" aria-pressed="false">${isEn ? "Front" : "Mặt đứng"}</button>
        <button type="button" class="rv-pill" data-rv-stir-preset="top" aria-pressed="false">${isEn ? "Top" : "Mặt bằng"}</button>
        <button type="button" class="rv-pill" data-rv-stir-preset="side" aria-pressed="false">${isEn ? "Side" : "Mặt cạnh"}</button>
        ${renderPinToggleBtn("3d")}
        <button type="button" class="rv-pill" data-rv-stir-reset>Reset</button>
      </div>
      <div class="rv-cad-canvas" style="position:relative;cursor:grab">
        <canvas data-rv-webgl-stirling="1" style="width:100%;height:100%;display:block"></canvas>
        <div class="rv-thermal-legend" data-rv-stirling-thermal-legend hidden style="position:absolute;right:12px;bottom:12px;display:none;align-items:center;gap:6px;padding:5px 9px;border-radius:6px;background:rgba(10,14,22,0.82);border:1px solid rgba(255,255,255,0.16);color:#eef2f7;font-size:11px;font-variant-numeric:tabular-nums;pointer-events:none;z-index:2">
          <span>320 K</span>
          <span aria-hidden="true" style="width:76px;height:8px;border-radius:4px;background:linear-gradient(90deg,#1d4ed8 0%,#06b6d4 28%,#eab308 62%,#f97316 82%,#ef4444 100%)"></span>
          <span>620 K</span>
        </div>
      </div>
      <span class="rv-cad-badge" data-rv-stir-status>${isEn ? "Loading WebGL2 PBR Stirling Engine P0006..." : "Đang tải WebGL2 PBR Động cơ Stirling P0006..."}</span>
    </div>
    <div class="rv-cad-feedback" data-rv-stir-caption role="status" aria-live="polite">${isEn ? `Step 7/7 · ${STIRLING_ASSEMBLY_STEPS[STIRLING_ASSEMBLY_STEPS.length - 1]?.titleEn ?? "Final assembly"}` : `Bước 7/7 · ${STIRLING_ASSEMBLY_STEPS[STIRLING_ASSEMBLY_STEPS.length - 1]?.title ?? "Hoàn thiện lắp ráp"}`}</div>
    ${card(
      isEn ? "InventorWizard Stirling Material Legend" : "Bảng vật liệu InventorWizard Stirling (PBR)",
      `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(195px,1fr));gap:8px;font-size:12px">
        <div style="display:flex;align-items:center;gap:8px;padding:7px 9px;border:1px solid var(--rv-border);border-radius:6px"><span style="width:14px;height:14px;border-radius:3px;background:rgb(74,104,62);border:1px solid rgba(255,255,255,0.2);flex:none"></span><div><strong>Olive-Enamel Mild Steel</strong><div class="rv-muted">Base (1) · Column (2) · Cyl (3)</div></div></div>
        <div style="display:flex;align-items:center;gap:8px;padding:7px 9px;border:1px solid var(--rv-border);border-radius:6px"><span style="width:14px;height:14px;border-radius:3px;background:rgb(48,52,58);border:1px solid rgba(0,0,0,0.2);flex:none"></span><div><strong>7-Fin Blackened Stainless</strong><div class="rv-muted">Heat exchanger (13) · Head (14)</div></div></div>
        <div style="display:flex;align-items:center;gap:8px;padding:7px 9px;border:1px solid var(--rv-border);border-radius:6px"><span style="width:14px;height:14px;border-radius:3px;background:rgb(216,114,76);border:1px solid rgba(0,0,0,0.2);flex:none"></span><div><strong>Pure Copper</strong><div class="rv-muted">Displacer (17–20) · Crankrod (33)</div></div></div>
        <div style="display:flex;align-items:center;gap:8px;padding:7px 9px;border:1px solid var(--rv-border);border-radius:6px"><span style="width:14px;height:14px;border-radius:3px;background:rgb(220,174,56);border:1px solid rgba(0,0,0,0.2);flex:none"></span><div><strong>Soft Yellow Brass</strong><div class="rv-muted">Cover (12) · Support (15) · Crosshead</div></div></div>
        <div style="display:flex;align-items:center;gap:8px;padding:7px 9px;border:1px solid var(--rv-border);border-radius:6px"><span style="width:14px;height:14px;border-radius:3px;background:linear-gradient(135deg,rgb(148,36,38) 55%,rgb(216,222,230) 45%);border:1px solid rgba(0,0,0,0.2);flex:none"></span><div><strong>Crimson/Steel Flywheel</strong><div class="rv-muted">6-spoke hub (28) · Turned rim</div></div></div>
        <div style="display:flex;align-items:center;gap:8px;padding:7px 9px;border:1px solid var(--rv-border);border-radius:6px"><span style="width:14px;height:14px;border-radius:3px;background:linear-gradient(135deg,rgb(46,52,60) 50%,rgb(24,26,30) 50%);border:1px solid rgba(255,255,255,0.2);flex:none"></span><div><strong>PVC-U &amp; Rubber</strong><div class="rv-muted">Slide (23) · Packings (4, 5)</div></div></div>
      </div>`,
    )}
    ${card(
      isEn ? "Stirling Engine P0006 Parameters" : "Thông số động cơ Stirling P0006",
      specTable(resolvedParamRows),
    )}`;
  }

  if (mode === "3d" && media?.proceduralWebgl === "winch-de3") {
    return `<div class="rv-cad" data-rv-cad="3d">
      <div class="rv-cad-tools">
        <button type="button" class="rv-pill rv-pill--accent" data-rv-winch-play>${isEn ? "▶ Play 1→7" : "▶ Chạy lắp 1→7"}</button>
        <label class="rv-pill" style="display:inline-flex;align-items:center;gap:5px">
          <span>${isEn ? "Assembly" : "Lắp"}</span>
          <input type="range" min="10" max="70" value="70" data-rv-winch-explode style="width:86px;accent-color:var(--primary)" />
          <strong data-rv-winch-step style="font-variant-numeric:tabular-nums">7/7</strong>
        </label>
        <button type="button" class="rv-pill" data-rv-winch-prev aria-label="${isEn ? "Disassemble 1 step" : "Tháo 1 bước"}" style="display:inline-flex;align-items:center;justify-content:center">${CHEVRON_LEFT_SVG}</button>
        <button type="button" class="rv-pill" data-rv-winch-next aria-label="${isEn ? "Assemble 1 step" : "Lắp 1 bước"}" style="display:inline-flex;align-items:center;justify-content:center">${CHEVRON_RIGHT_SVG}</button>
        <span class="rv-cad-sep" aria-hidden="true"></span>
        <button type="button" class="rv-pill" data-rv-winch-spin aria-pressed="false">${isEn ? "▶ Spin / Hoist" : "▶ Quay / Nâng cáp"}</button>
        <button type="button" class="rv-pill" data-rv-winch-rev-blip title="Blip throttle like a motorcycle / Vù ga">${isEn ? "⚡ Rev" : "⚡ Vù ga"}</button>
        <label class="rv-pill" style="display:inline-flex;align-items:center;gap:5px" title="${isEn ? "Throttle / Tay ga" : "Auto Ga / Throttle"}">
          <span>${isEn ? "Throttle" : "Auto Ga"}</span>
          <input type="range" min="0" max="100" value="70" data-rv-winch-throttle aria-label="${isEn ? "Throttle" : "Auto Ga"}" style="width:72px;accent-color:var(--primary)" />
        </label>
        <button type="button" class="rv-pill rv-pill--accent" data-rv-winch-throttle-auto aria-pressed="true" title="${isEn ? "Auto motorcycle rev cycle / Tự động vù ga" : "Tự động vù ga / Auto rev cycle"}">Auto</button>
        <button type="button" class="rv-pill" data-rv-winch-cut aria-pressed="false">${isEn ? "✂ Half Section" : "✂ Mặt cắt 1/2"}</button>
        <button type="button" class="rv-pill rv-pill--accent" data-rv-winch-rope aria-pressed="true">${isEn ? "Wire Rope" : "Dây cáp"}</button>
        <span class="rv-cad-sep" aria-hidden="true"></span>
        <button type="button" class="rv-pill" data-rv-winch-preset="iso" aria-pressed="true">ISO</button>
        <button type="button" class="rv-pill" data-rv-winch-preset="front" aria-pressed="false">${isEn ? "Front" : "Mặt đứng"}</button>
        <button type="button" class="rv-pill" data-rv-winch-preset="top" aria-pressed="false">${isEn ? "Top" : "Mặt bằng"}</button>
        <button type="button" class="rv-pill" data-rv-winch-preset="side" aria-pressed="false">${isEn ? "Side" : "Mặt cạnh"}</button>
        ${renderPinToggleBtn("3d")}
        <button type="button" class="rv-pill" data-rv-winch-reset>Reset</button>
      </div>
      <div class="rv-cad-canvas" style="position:relative;cursor:grab">
        <canvas data-rv-webgl-winch="1" style="width:100%;height:100%;display:block"></canvas>
      </div>
      <span class="rv-cad-badge" data-rv-winch-status>${isEn ? "Loading WebGL2 PBR Winch Drum (8 exact parts)..." : "Đang tải WebGL2 PBR Tang Tời Kéo (8 chi tiết thật)..."}</span>
    </div>
    <div class="rv-cad-feedback" data-rv-winch-caption role="status" aria-live="polite">${isEn ? `Step 7/7 · ${WINCH_ASSEMBLY_STEPS[WINCH_ASSEMBLY_STEPS.length - 1]?.titleEn ?? "Final assembly"}` : `Bước 7/7 · ${WINCH_ASSEMBLY_STEPS[WINCH_ASSEMBLY_STEPS.length - 1]?.title ?? "Hoàn thiện lắp ráp"}`}</div>
    ${card(
      isEn ? "Material & Realism Legend" : "Bảng vật liệu & Bề mặt thực tế (PBR)",
      `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px;font-size:12px">
        <div style="display:flex;align-items:center;gap:8px;padding:7px 9px;border:1px solid var(--rv-border);border-radius:6px"><span style="width:14px;height:14px;border-radius:3px;background:rgb(74,82,90);border:1px solid rgba(255,255,255,0.2);flex:none"></span><div><strong>GX15-32 Cast Iron</strong><div class="rv-muted">Housing &amp; cap · sand-cast grain</div></div></div>
        <div style="display:flex;align-items:center;gap:8px;padding:7px 9px;border:1px solid var(--rv-border);border-radius:6px"><span style="width:14px;height:14px;border-radius:3px;background:rgb(214,221,229);border:1px solid rgba(0,0,0,0.2);flex:none"></span><div><strong>C45 Ground Shaft</strong><div class="rv-muted">L=234 · Ø17k6/Ø20k6 Ra 0.8</div></div></div>
        <div style="display:flex;align-items:center;gap:8px;padding:7px 9px;border:1px solid var(--rv-border);border-radius:6px"><span style="width:14px;height:14px;border-radius:3px;background:rgb(184,192,200);border:1px solid rgba(0,0,0,0.2);flex:none"></span><div><strong>C45 Turned Drum</strong><div class="rv-muted">Ø140/Ø100×150 · CNC lathe</div></div></div>
        <div style="display:flex;align-items:center;gap:8px;padding:7px 9px;border:1px solid var(--rv-border);border-radius:6px"><span style="width:14px;height:14px;border-radius:3px;background:linear-gradient(135deg,rgb(228,233,240) 50%,rgb(198,162,78) 50%);border:1px solid rgba(0,0,0,0.2);flex:none"></span><div><strong>100Cr6 + Brass Cage 6003-Z</strong><div class="rv-muted">2× ball bearings · zinc Z-shield</div></div></div>
        <div style="display:flex;align-items:center;gap:8px;padding:7px 9px;border:1px solid var(--rv-border);border-radius:6px"><span style="width:14px;height:14px;border-radius:3px;background:linear-gradient(135deg,rgb(154,158,163) 50%,rgb(42,47,54) 50%);border:1px solid rgba(0,0,0,0.2);flex:none"></span><div><strong>CT3 Spacer &amp; Black-Oxide M5×20</strong><div class="rv-muted">Ø17/Ø24×15 · 4× hex flange bolts</div></div></div>
      </div>`,
    )}
    ${card(
      isEn ? "Winch Drum Parameters" : "Thông số tang tời kéo",
      specTable(resolvedParamRows),
    )}`;
  }

  if (mode === "3d" && media?.webgl) {
    return `<div class="rv-cad" data-rv-cad="3d">
      <div class="rv-cad-tools">
        <button type="button" class="rv-pill rv-pill--accent" data-rv-asm-play>${isEn ? "▶ Play 1→8" : "▶ Chạy lắp 1→8"}</button>
        <label class="rv-pill" style="display:inline-flex;align-items:center;gap:6px">
          <span>${isEn ? "Assembly Sequence" : "Trình tự lắp"}</span>
          <input type="range" min="10" max="80" value="80" data-rv-explode style="width:110px;accent-color:var(--primary)" />
          <strong data-rv-asm-step style="font-variant-numeric:tabular-nums">8/8</strong>
        </label>
        <button type="button" class="rv-pill" data-rv-asm-prev aria-label="${isEn ? "Disassemble 1 step" : "Tháo 1 bước"}" style="display:inline-flex;align-items:center;gap:4px">${CHEVRON_LEFT_SVG}<span>${isEn ? "Disassemble" : "Tháo"}</span></button>
        <button type="button" class="rv-pill" data-rv-asm-next aria-label="${isEn ? "Assemble 1 step" : "Lắp 1 bước"}" style="display:inline-flex;align-items:center;gap:4px"><span>${isEn ? "Assemble" : "Lắp"}</span>${CHEVRON_RIGHT_SVG}</button>
        <span class="rv-cad-sep" aria-hidden="true"></span>
        <button type="button" class="rv-pill" data-rv-preset="iso" aria-pressed="true">${isEn ? "ISO" : "Iso"}</button>
        <button type="button" class="rv-pill" data-rv-preset="front" aria-pressed="false">${isEn ? "Front" : "Mặt đứng"}</button>
        <button type="button" class="rv-pill" data-rv-preset="top" aria-pressed="false">${isEn ? "Top" : "Mặt bằng"}</button>
        <button type="button" class="rv-pill" data-rv-preset="side" aria-pressed="false">${isEn ? "Side" : "Mặt cạnh"}</button>
        ${renderPinToggleBtn("3d")}
        <button type="button" class="rv-pill" data-rv-reset-3d>Reset</button>
      </div>
      <div class="rv-cad-canvas" style="position:relative;cursor:grab">
        <canvas data-rv-webgl="1" style="width:100%;height:100%;display:block"></canvas>
      </div>
      <span class="rv-cad-badge" data-rv-webgl-status>${isEn ? `Loading WebGL2 PBR (${media.webgl.partsCount} real parts)...` : `Đang tải WebGL2 PBR (${media.webgl.partsCount} chi tiết thật)...`}</span>
    </div>
    <div class="rv-cad-feedback" data-rv-asm-caption role="status" aria-live="polite">${isEn ? "Step 8/8 · Flange bolts & accessories" : "Bước 8/8 · Siết bu lông & hoàn thiện"}</div>
    ${card(
      isEn ? "Arc Parametric Properties" : "Tham số thật từ Arc",
      `${specTable([[envelopeLabel, profile.envelope], [massLabel, `${profile.massKg} kg`], ...paramRows])}`,
    )}`;
  }

  if (mode === "3d" && media?.videoUrl) {
    return `<div class="rv-cad" data-rv-cad="3d">
      <div class="rv-cad-canvas" style="background:#050709">
        <video src="${media.videoUrl}" poster="${media.thumb3d ?? ""}" controls autoplay muted loop playsinline style="width:100%;height:100%;object-fit:contain;display:block"></video>
      </div>
      <span class="rv-cad-badge">${isEn ? "Real 3D Render" : "3D Render thật"} · ${h(media.assetBadge ?? "MP4")}</span>
    </div>
    ${card(isEn ? "Parameters" : "Tham số", specTable([[envelopeLabel, profile.envelope], [massLabel, `${profile.massKg} kg`], ...paramRows]))}`;
  }

  if (mode === "2d" && media?.drawingSheets?.length) {
    const firstSheet = media.drawingSheets[0]!;
    const fullPdf = media.fullPdf;
    const isLabOrigin = /ME Lab|ME2089|ME2090|Bách Khoa/i.test(media.origin || profile.title);
    const sheetGroupTitle = isLabOrigin
      ? (isEn ? "ME Lab Engineering Drawing Sheets" : "Bản vẽ Kỹ thuật ĐHBK")
      : (isEn ? "InventorWizard Blueprint Sheets" : "Bộ bản vẽ gốc");
    const sheetsSummary = isLabOrigin
      ? (isEn ? `${media.drawingSheets.length} ME Lab engineering drawing sheets` : `${media.drawingSheets.length} tờ bản vẽ kỹ thuật ĐHBK`)
      : (isEn ? `${media.drawingSheets.length} authentic InventorWizard sheets` : `${media.drawingSheets.length} tờ bản vẽ gốc InventorWizard`);
    const sheetButtonsHtml = media.drawingSheets
      .map((s, idx) => {
        return `<button type="button" class="rv-sheet-item${idx === 0 ? " is-active" : ""}" aria-pressed="${idx === 0 ? "true" : "false"}" data-rv-2d-src="${h(s.imgUrl)}" data-rv-2d-light="1" data-rv-dl-pdf="${h(s.pdfUrl)}" data-rv-dl-pdf-name="${h(s.pdfName)}" data-rv-sheet-badge="2D · ${h(s.title)} · ${h(s.sub)}">
          <span class="rv-sheet-item-title">${h(s.title)}</span>
          <span class="rv-sheet-item-sub"><span>${h(s.sub)}</span><span class="rv-sheet-tag rv-sheet-tag--pdf">${h(formatDrawingTag(s.tag, lang))}</span></span>
        </button>`;
      })
      .join("");
    const fullPdfBtn = fullPdf
      ? `<a class="rv-pill rv-pill--dl-pdf" download="${h(fullPdf.filename)}" href="${h(fullPdf.url)}">↓ Full PDF (${fullPdf.pages === 1 ? "1 page" : `${fullPdf.pages} pages`})</a>`
      : `<a class="rv-pill rv-pill--dl-pdf" download="${h(firstSheet.pdfName)}" href="${h(firstSheet.pdfUrl)}">↓ PDF</a>`;
    const dwgBtn = media.winch2d?.assemblyDwg
      ? `<a class="rv-pill rv-pill--dl-dxf" download="${h(profile.slug)}.dwg" href="${h(media.winch2d.assemblyDwg)}">↓ DWG</a>`
      : "";
    return `<div class="rv-cad rv-cad--package rv-cad--paper" data-rv-cad="2d">
      <div class="rv-cad-tools">
        <button type="button" class="rv-pill" data-rv-action="zoom-out" aria-label="${isEn ? "Zoom out" : "Thu nhỏ"}">Zoom −</button>
        <span class="rv-pill rv-zoom-label" data-rv-zoom-label aria-live="polite" style="font-variant-numeric:tabular-nums">100%</span>
        <button type="button" class="rv-pill" data-rv-action="zoom-in" aria-label="${isEn ? "Zoom in" : "Phóng to"}">Zoom +</button>
        <button type="button" class="rv-pill" data-rv-action="zoom-reset" aria-label="${isEn ? "Fit drawing to 100%" : "Đưa bản vẽ về 100%"}">${isEn ? "Fit" : "Fit 100%"}</button>
        <span class="rv-cad-sep" aria-hidden="true"></span>
        <button type="button" class="rv-pill" data-rv-2d-paper aria-pressed="true" title="Switch between white drafting paper and dark AutoCAD background">Paper</button>
        ${renderPinToggleBtn("2d")}
        <div class="rv-dl-group" data-rv-dl-actions>
          ${fullPdfBtn}
          ${dwgBtn}
          <button type="button" class="rv-pill rv-pill--dl-pdf" data-rv-print-pdf>${isEn ? "Print / PDF" : "Print / Save PDF"}</button>
        </div>
      </div>
      <div class="rv-cad-package-body">
        <aside class="rv-sheet-browser" aria-label="Drawing Package Browser">
          <div class="rv-sheet-group">
            <div class="rv-sheet-group-title">${sheetGroupTitle}</div>
            ${sheetButtonsHtml}
          </div>
        </aside>
        <div class="rv-cad-canvas" style="position:relative;cursor:grab;overflow:hidden"><div class="rv-cad-svg" data-rv-zoom="1" data-rv-pan-x="0" data-rv-pan-y="0"><img src="${h(firstSheet.imgUrl)}" alt="${h(firstSheet.title)}" draggable="false" style="width:100%;height:100%;object-fit:contain;display:block;background:#ffffff;padding:4px" /></div></div>
      </div>
      <span class="rv-cad-badge">2D · ${h(firstSheet.title)} · ${h(firstSheet.sub)}</span>
    </div>
    <div class="rv-cad-feedback" data-rv-cad-feedback role="status" aria-live="polite">${sheetsSummary}${fullPdf ? ` · ${fullPdf.pages === 1 ? "1-page PDF" : `${fullPdf.pages}-page PDF`}` : ""}</div>
    ${card(
      isEn ? (isSteam ? "Steam Engine P0003 Parameters" : isStirling ? "Stirling Engine P0006 Parameters" : "Parameters") : isSteam ? "Thông số động cơ hơi nước P0003" : isStirling ? "Thông số động cơ Stirling P0006" : "Tham số",
      specTable(resolvedParamRows),
    )}`;
  }

  if (mode === "2d" && media?.winch2d) {
    const { assemblyPng, assemblyPdf, assemblyDwg } = media.winch2d;
    const detailRows = WINCH_DETAIL_SHEETS.map((s) => {
      return `<button type="button" class="rv-sheet-item" aria-pressed="false" data-rv-detail-sheet="${h(s.id)}" data-rv-dl-inline-svg-id="${h(s.id)}" data-rv-sheet-badge="2D · ${h(s.label)} · ${h(s.material)} · Scale ${h(s.scale)}">
        <span class="rv-sheet-item-title">${h(s.label)}</span>
        <span class="rv-sheet-item-sub"><span>${h(s.material)} · Scale ${h(s.scale)}</span><span class="rv-sheet-tag">SVG</span></span>
      </button>`;
    }).join("");

    return `<div class="rv-cad rv-cad--package rv-cad--paper" data-rv-cad="2d">
      <div class="rv-cad-tools">
        <button type="button" class="rv-pill" data-rv-action="zoom-out" aria-label="${isEn ? "Zoom out" : "Thu nhỏ"}">Zoom −</button>
        <span class="rv-pill rv-zoom-label" data-rv-zoom-label aria-live="polite" style="font-variant-numeric:tabular-nums">100%</span>
        <button type="button" class="rv-pill" data-rv-action="zoom-in" aria-label="${isEn ? "Zoom in" : "Phóng to"}">Zoom +</button>
        <button type="button" class="rv-pill" data-rv-action="zoom-reset" aria-label="${isEn ? "Fit drawing to 100%" : "Đưa bản vẽ về 100%"}">${isEn ? "Fit" : "Fit 100%"}</button>
        <span class="rv-cad-sep" aria-hidden="true"></span>
        <button type="button" class="rv-pill" data-rv-2d-paper aria-pressed="true" title="Switch between white drafting paper and dark AutoCAD background">Paper</button>
        <button type="button" class="rv-pill" data-rv-action="toggle-lines" aria-pressed="false">${isEn ? "Lineweights" : "Lớp nét"}</button>
        <button type="button" class="rv-pill" data-rv-action="toggle-grid" aria-pressed="true">Grid</button>
        ${renderPinToggleBtn("2d")}
        <div class="rv-dl-group" data-rv-dl-actions>
          <a class="rv-pill rv-pill--dl-pdf" download="tang-toi-keo-A3.pdf" href="${h(assemblyPdf)}">↓ PDF</a>
          <a class="rv-pill rv-pill--dl-dxf" download="tang-toi-keo-A3.dwg" href="${h(assemblyDwg)}">↓ DWG</a>
          <button type="button" class="rv-pill rv-pill--dl-pdf" data-rv-print-pdf>${isEn ? "Print / PDF" : "Print / Save PDF"}</button>
        </div>
      </div>
      <div class="rv-cad-package-body">
        <aside class="rv-sheet-browser" aria-label="Drawing Package Browser">
          <div class="rv-sheet-group">
            <div class="rv-sheet-group-title">${isEn ? "Assembly Drawings" : "Assembly Drawings · Bản vẽ lắp"}</div>
            <button type="button" class="rv-sheet-item is-active" aria-pressed="true" data-rv-2d-src="${h(assemblyPng)}" data-rv-2d-light="1" data-rv-dl-pdf="${h(assemblyPdf)}" data-rv-dl-pdf-name="tang-toi-keo-A3.pdf" data-rv-dl-dwg="${h(assemblyDwg)}" data-rv-dl-dwg-name="tang-toi-keo-A3.dwg" data-rv-sheet-badge="2D · Assembly A3 (ME2089 · TCVN) · Verified PDF + DWG">
              <span class="rv-sheet-item-title">A3 Assembly (TCVN)</span>
              <span class="rv-sheet-item-sub"><span>Main assembly · 8 parts</span><span class="rv-sheet-badges"><span class="rv-sheet-tag rv-sheet-tag--pdf">PDF</span><span class="rv-sheet-tag rv-sheet-tag--real">DWG</span></span></span>
            </button>
          </div>
          <div class="rv-sheet-group">
            <div class="rv-sheet-group-title">${isEn ? "Manufacturing Detail Drawings" : "Manufacturing Detail Drawings · Bản vẽ chế tạo chi tiết"}</div>
            ${detailRows}
          </div>
        </aside>
        <div class="rv-cad-canvas"><div class="rv-cad-svg" data-rv-zoom="1"><img src="${h(assemblyPng)}" alt="${h(profile.title)}" style="width:100%;height:100%;object-fit:contain;display:block;background:#ffffff;padding:4px" /></div></div>
      </div>
      <span class="rv-cad-badge">2D · Assembly A3 (ME2089 · TCVN) · Verified PDF + DWG</span>
    </div>
    <div class="rv-cad-feedback" data-rv-cad-feedback role="status" aria-live="polite">${isEn ? "1× A3 assembly (PDF + DWG) · 3× detail sheets (Drum, Shaft, Housing & Cap)" : "1 bản vẽ lắp A3 (PDF + DWG) · 3 bản vẽ chi tiết (Tang, Trục, Thân & Nắp)"}</div>
    ${card(
      isEn ? "Winch Drum Parameters" : "Thông số tang tời kéo",
      specTable(resolvedParamRows),
    )}`;
  }

  if (mode === "2d" && media?.alt2d) {
    const a0Url = media.thumb2d ?? resolveMediaUrl("/media/a0.webp") ?? "";
    const assemblyDxf = resolveMediaUrl("/media/drawings/hop-giam-toc-A0.dxf") ?? "";
    const realDetailPng = resolveMediaUrl("/media/drawings/banh-rang-z2-A3.png") ?? "";
    const realDetailPdf = resolveMediaUrl("/media/drawings/banh-rang-z2-A3.pdf") ?? "";
    const realDetailDxf = resolveMediaUrl("/media/drawings/banh-rang-z2-A3.dxf") ?? "";
    const detailRows = GEARBOX_DETAIL_SHEETS.map((s) => {
      const meta = DETAIL_SHEET_META[s.id];
      const title = meta?.title ?? s.label;
      const sub = meta?.sizeLabel ?? `${s.material} · ${s.scale}`;
      return `<button type="button" class="rv-sheet-item" aria-pressed="false" data-rv-detail-sheet="${h(s.id)}" data-rv-dl-inline-svg-id="${h(s.id)}" data-rv-sheet-badge="2D · ${h(title)} · ${h(s.material)} · Scale ${h(s.scale)}">
        <span class="rv-sheet-item-title">${h(title)}</span>
        <span class="rv-sheet-item-sub"><span>${h(sub)}</span><span class="rv-sheet-tag">SVG</span></span>
      </button>`;
    }).join("");

    return `<div class="rv-cad rv-cad--package rv-cad--paper" data-rv-cad="2d">
      <div class="rv-cad-tools">
        <button type="button" class="rv-pill" data-rv-action="zoom-out" aria-label="${isEn ? "Zoom out" : "Thu nhỏ"}">Zoom −</button>
        <span class="rv-pill rv-zoom-label" data-rv-zoom-label aria-live="polite" style="font-variant-numeric:tabular-nums">100%</span>
        <button type="button" class="rv-pill" data-rv-action="zoom-in" aria-label="${isEn ? "Zoom in" : "Phóng to"}">Zoom +</button>
        <button type="button" class="rv-pill" data-rv-action="zoom-reset" aria-label="${isEn ? "Fit drawing to 100%" : "Đưa bản vẽ về 100%"}">${isEn ? "Fit" : "Fit 100%"}</button>
        <span class="rv-cad-sep" aria-hidden="true"></span>
        <button type="button" class="rv-pill" data-rv-2d-paper aria-pressed="true" title="Switch between white drafting paper and dark AutoCAD background">Paper</button>
        <button type="button" class="rv-pill" data-rv-action="toggle-lines" aria-pressed="false">${isEn ? "Lineweights" : "Lớp nét"}</button>
        <button type="button" class="rv-pill" data-rv-action="toggle-grid" aria-pressed="true">Grid</button>
        ${renderPinToggleBtn("2d")}
        <div class="rv-dl-group" data-rv-dl-actions>
          <a class="rv-pill rv-pill--dl-svg" download="hop-giam-toc-7kw.svg" href="${h(media.alt2d.urlA)}">↓ SVG</a>
          <a class="rv-pill rv-pill--dl-dxf" download="hop-giam-toc-A0.dxf" href="${assemblyDxf}">↓ DXF</a>
          <button type="button" class="rv-pill rv-pill--dl-pdf" data-rv-print-pdf>${isEn ? "Print / PDF" : "Print / Save PDF"}</button>
        </div>
      </div>
      <div class="rv-cad-package-body">
        <aside class="rv-sheet-browser" aria-label="Drawing Package Browser">
          <div class="rv-sheet-group">
            <div class="rv-sheet-group-title">${isEn ? "Assembly Drawings" : "Assembly Drawings · Bản vẽ lắp"}</div>
            <button type="button" class="rv-sheet-item is-active" aria-pressed="true" data-rv-2d-src="${h(a0Url)}" data-rv-dl-dxf="${assemblyDxf}" data-rv-dl-dxf-name="hop-giam-toc-A0.dxf" data-rv-sheet-badge="2D · Assembly A0 (TCVN · Parametric/Constraint Pipeline) · Real 2.2 MB DXF">
              <span class="rv-sheet-item-title">A0 Assembly (TCVN)</span>
              <span class="rv-sheet-item-sub"><span>Main assembly · 126 parts</span><span class="rv-sheet-tag rv-sheet-tag--real">DXF</span></span>
            </button>
            <button type="button" class="rv-sheet-item" aria-pressed="false" data-rv-2d-src="${h(media.alt2d.urlA)}" data-rv-dl-svg="${h(media.alt2d.urlA)}" data-rv-dl-svg-name="hop-giam-toc-7kw.svg" data-rv-sheet-badge="2D · Arc 0.1.0 Raw HLR 7 kW (Pre-Core 1–5 projection)">
              <span class="rv-sheet-item-title">7 kW (Arc HLR)</span>
              <span class="rv-sheet-item-sub"><span>588 mm · Raw projection</span><span class="rv-sheet-tag">SVG</span></span>
            </button>
            <button type="button" class="rv-sheet-item" aria-pressed="false" data-rv-2d-src="${h(media.alt2d.urlB)}" data-rv-dl-svg="${h(media.alt2d.urlB)}" data-rv-dl-svg-name="hop-giam-toc-15kw.svg" data-rv-sheet-badge="2D · Arc 0.1.0 Raw HLR 15 kW (Pre-Core 1–5 projection)">
              <span class="rv-sheet-item-title">15 kW (Arc HLR)</span>
              <span class="rv-sheet-item-sub"><span>722 mm · Raw projection</span><span class="rv-sheet-tag">SVG</span></span>
            </button>
          </div>
          <div class="rv-sheet-group">
            <div class="rv-sheet-group-title">${isEn ? "Manufacturing Detail Drawings" : "Manufacturing Detail Drawings · Bản vẽ chế tạo chi tiết"}</div>
            <button type="button" class="rv-sheet-item" aria-pressed="false" data-rv-detail-sheet="real-gear-z2-a3" data-rv-detail-img="${realDetailPng}" data-rv-dl-pdf="${realDetailPdf}" data-rv-dl-pdf-name="banh-rang-z2-A3.pdf" data-rv-dl-dxf="${realDetailDxf}" data-rv-dl-dxf-name="banh-rang-z2-A3.dxf" data-rv-sheet-badge="2D · Sheet 01 · Helical Gear z₂ (A3 Real) · Verified PDF + DXF">
              <span class="rv-sheet-item-title">Sheet 01 · Helical Gear z₂ (A3 Real)</span>
              <span class="rv-sheet-item-sub"><span>Driven gear · Real CAD</span><span class="rv-sheet-badges"><span class="rv-sheet-tag rv-sheet-tag--pdf">PDF</span><span class="rv-sheet-tag rv-sheet-tag--real">DXF</span></span></span>
            </button>
            ${detailRows}
          </div>
        </aside>
        <div class="rv-cad-canvas"><div class="rv-cad-svg" data-rv-zoom="1"><img class="rv-dxf-raster" src="${h(a0Url)}" alt="${h(profile.title)}" style="width:100%;height:100%;object-fit:contain;display:block" /></div></div>
      </div>
      <span class="rv-cad-badge">2D · Assembly A0 (TCVN · Parametric/Constraint Pipeline) · Real 2.2 MB DXF</span>
    </div>
    <div class="rv-cad-feedback" data-rv-cad-feedback role="status" aria-live="polite">${isEn ? "1× A0 assembly (DXF) · 4× detail sheets (Sheet 01: PDF + DXF)" : "1 bản vẽ lắp A0 (DXF) · 4 bản vẽ chi tiết (Sheet 01: PDF + DXF)"}</div>
    ${card(
      isEn ? "Parameters" : "Tham số",
      specTable([[envelopeLabel, profile.envelope], [massLabel, `${profile.massKg} kg`], ...paramRows]),
    )}`;
  }

  return `<div class="rv-cad${mode === "2d" ? " rv-cad--paper" : ""}" data-rv-cad="${mode}">
    <div class="rv-cad-tools">
      <button type="button" class="rv-pill" data-rv-action="zoom-out" aria-label="${isEn ? "Zoom out" : "Thu nhỏ"}">Zoom −</button>
      <span class="rv-pill rv-zoom-label" data-rv-zoom-label aria-live="polite" style="font-variant-numeric:tabular-nums">100%</span>
      <button type="button" class="rv-pill" data-rv-action="zoom-in" aria-label="${isEn ? "Zoom in" : "Phóng to"}">Zoom +</button>
      <button type="button" class="rv-pill" data-rv-action="zoom-reset" aria-label="${isEn ? "Fit drawing to 100%" : "Đưa bản vẽ về 100%"}">${isEn ? "Fit" : "Fit 100%"}</button>
      ${mode === "2d" ? '<button type="button" class="rv-pill" data-rv-2d-paper aria-pressed="true" title="Switch between white drafting paper and dark AutoCAD background">Paper</button>' : ""}
      <button type="button" class="rv-pill" data-rv-action="toggle-lines" aria-pressed="false">${isEn ? "Lineweights" : "Lớp nét"}</button>
      <button type="button" class="rv-pill" data-rv-action="toggle-grid" aria-pressed="true">Grid</button>
      ${renderPinToggleBtn(mode)}
      <button type="button" class="rv-pill rv-pill--accent" data-rv-action="export-cad">${isEn ? "Export" : "Xuất"} ${mode === "2d" ? "DXF" : "STEP"}</button>
    </div>
    <div class="rv-cad-canvas" style="position:relative"><div class="rv-cad-svg" data-rv-zoom="1">${blueprint(profile, mode)}</div></div>
    <span class="rv-cad-badge">${mode === "2d" ? "2D · TCVN / ISO 2768-mK" : "3D · ISO"} · ${h(media?.assetBadge ?? (isEn ? "generated preview" : "sơ đồ minh họa"))}</span>
  </div>
  <div class="rv-cad-feedback" data-rv-cad-feedback role="status" aria-live="polite"></div>
  ${card(
    isEn ? (isWinchDrum ? "Winch Drum Parameters" : "Parameters") : isWinchDrum ? "Thông số tang tời kéo" : "Tham số",
    specTable(resolvedParamRows),
  )}`;
}

function renderSim(profile: MachineProfile, lang: "vi" | "en"): string {
  return `<div class="rv-sim-lenses">${renderSimulationLensesHtml(profile.slug, lang)}</div>${renderCaeWorkbenchHtml(profile)}`;
}

function renderElectrical(profile: MachineProfile, lang: "vi" | "en"): string {
  const isEn = lang === "en";
  const e = profile.electrical;
  if (!e) return card(isEn ? "Electrical & PCB" : "Điện & PCB", `<p class="rv-muted">${isEn ? "No electrical data attached." : "Chưa có dữ liệu điện."}</p>`);
  return `<div class="rv-split">${card(
    isEn ? "Electrical & PCB" : "Điện & PCB",
    `${specTable([[isEn ? "Voltage" : "Điện áp", e.voltage], [isEn ? "Controller" : "Bộ điều khiển", e.controller], ["PCB", e.pcbLayers]])}
     <h4>${isEn ? "Key Components" : "Linh kiện chính"}</h4><ul class="rv-list">${e.keyComponents.map((c) => `<li>${h(c)}</li>`).join("")}</ul>`,
  )}<div class="rv-svg-preview">${blueprint(profile, "2d")}</div></div>`;
}

function renderControl(profile: MachineProfile, lang: "vi" | "en"): string {
  const isEn = lang === "en";
  const c = profile.control;
  return card(
    isEn ? "Control" : "Điều khiển",
    c
      ? specTable([[isEn ? "Architecture" : "Kiến trúc", c.architecture], [isEn ? "Loop frequency" : "Tần số vòng", c.loopHz], ["Firmware", c.firmware]])
      : `<p class="rv-muted">${isEn ? "No control data attached." : "Chưa có dữ liệu điều khiển."}</p>`,
  );
}

function renderAi(profile: MachineProfile, lang: "vi" | "en"): string {
  const isEn = lang === "en";
  const a = profile.ai;
  return card(
    "AI",
    a
      ? specTable([[isEn ? "Model" : "Mô hình", a.model], ["Runtime", a.runtime], [isEn ? "Task" : "Nhiệm vụ", a.task]])
      : `<p class="rv-muted">${isEn ? "No AI data attached." : "Chưa có dữ liệu AI."}</p>`,
  );
}

function renderChem(profile: MachineProfile, lang: "vi" | "en"): string {
  const isEn = lang === "en";
  const c = profile.chem;
  return card(
    isEn ? "Chem & Materials" : "Hóa & Vật liệu",
    c
      ? `${specTable([[isEn ? "Media" : "Môi chất", c.media]])}<h4>${isEn ? "Materials" : "Vật liệu"}</h4><ul class="rv-list">${c.materials.map((m) => `<li>${h(m)}</li>`).join("")}</ul><p>${h(c.notes)}</p>`
      : `<p class="rv-muted">${isEn ? "No chemical & materials data attached." : "Chưa có dữ liệu hóa & vật liệu."}</p>`,
  );
}

function formatMachineType(type: string, lang: "vi" | "en"): string {
  const map: Record<string, [string, string]> = {
    propulsion: ["Động lực", "Propulsion"],
    drives: ["Truyền động", "Drives"],
    heavy: ["Máy nặng", "Heavy Machinery"],
    manufacturing: ["Chế tạo", "Manufacturing"],
    robotics: ["Rô-bốt", "Robotics"],
    energy: ["Năng lượng", "Energy"],
    turbomachinery: ["Máy thủy lực / tua-bin", "Turbomachinery"],
  };
  const hit = map[type.toLowerCase()];
  return hit ? (lang === "en" ? hit[1] : hit[0]) : type;
}

function renderBomRows(profile: MachineProfile, lang: "vi" | "en" = readUiLang()): string {
  const isEn = lang === "en";
  return profile.bom
    .map((item) => {
      const sourceLabel = isEn
        ? item.source === "Gia công"
          ? "Machined"
          : item.source === "Mua sẵn"
            ? "COTS"
            : item.source
        : item.source;
      return `<tr data-bom-source="${h(item.source)}"><td>${h(item.qty)}</td><td>${h(item.part)}</td><td>${h(item.spec)}</td><td><span class="rv-src">${h(sourceLabel)}</span></td></tr>`;
    })
    .join("");
}

interface FabricationOpCard {
  id: string;
  step: string;
  titleEn: string;
  titleVi: string;
  material: string;
  flow: string;
  machine: string;
  tolerance: string;
  estHours: string;
  fixture: string;
  cuttingParams: string;
  gauge: string;
  gcodeSnippet: string;
  ops: readonly [string, string, string][];
}

const GEARBOX_FAB_CARDS: readonly FabricationOpCard[] = [
  {
    id: "fab-gears",
    step: "01",
    titleEn: "Helical Gears z₁–z₄",
    titleVi: "Bánh răng nghiêng z₁–z₄ (40Cr)",
    material: "40Cr Steel",
    flow: "Blank Turning → Gear Hobbing → Induction Hardening 48–52 HRC → Bore & Keyway Broaching",
    machine: "CNC Lathe + Hobber",
    tolerance: "ISO 7 / Ra 1.6",
    estHours: "3.5 hrs",
    fixture: "3-jaw soft chuck → expanding mandrel between centers",
    cuttingParams: "Vc = 85 m/min · fn = 0.22 mm/rev · Hob module mn = 2.5–3.5 mm · β = 14.5°",
    gauge: "Base tangent micrometer (W), CMM tooth profile ISO 1328-7, Rockwell HRC tester",
    gcodeSnippet: "O1001 (HELICAL-GEAR-Z2-BLANK)\nG96 S180 M03\nG71 U2.0 R0.5\nG71 P10 Q20 U0.3 W0.1 F0.22\nN10 G00 X192.0 Z2.0\nG01 Z-48.0 F0.18\nN20 X198.0",
    ops: [
      ["OP-10", "Blank Turning", "Face & OD Ø196h7, bore datum Ø50H7 (CNC Lathe)"],
      ["OP-20", "Gear Hobbing", "Helical tooth cutting β=14.5°, leave 0.15 mm flank stock"],
      ["OP-30", "Induction Hardening", "48–52 HRC tooth flank, temper 200°C / 2 hrs"],
      ["OP-40", "Bore & Keyway Broaching", "Finish bore H7 + DIN 6885 keyway JS9"],
    ],
  },
  {
    id: "fab-shafts",
    step: "02",
    titleEn: "Input/Mid/Output Shafts I–III",
    titleVi: "Trục I–III (Thép C45)",
    material: "C45 Steel",
    flow: "Saw Cut → Face & Center → CNC Stepped Turning → DIN 6885 Keyway Milling → Cylindrical Grinding k6",
    machine: "CNC Lathe + 3-Axis Mill",
    tolerance: "Ø40k6 / Ra 0.8",
    estHours: "2.8 hrs",
    fixture: "Hydraulic chuck + live tailstock center → V-block vise for keyways",
    cuttingParams: "Vc = 140 m/min (CNMG) · Grinding allowance +0.25 mm · Coolant flood 6%",
    gauge: "Digital micrometer Ø40k6 (+0.002/+0.018), dial indicator runout ≤0.015 mm",
    gcodeSnippet: "O2004 (SHAFT-III-STEPPED)\nG50 S2200\nG96 S160 M03\nG00 X44.0 Z2.0\nG01 Z-112.0 F0.16\nG01 X52.0 F0.12\nM05",
    ops: [
      ["OP-10", "Saw Cut & Face/Center", "Cut billet +5 mm, center drill DIN 332 both ends"],
      ["OP-20", "CNC Stepped Turning", "Rough & semi-finish journals + bearing shoulders"],
      ["OP-30", "DIN 6885 Keyway Milling", "3-axis end-mill slotting, width N9"],
      ["OP-40", "Cylindrical Grinding k6", "Finish bearing journals to Ø40k6, Ra 0.8"],
    ],
  },
  {
    id: "fab-housing",
    step: "03",
    titleEn: "Split Housing Base & Lid",
    titleVi: "Vỏ hộp giảm tốc nửa dưới & nắp (GX15-32 / Hàn)",
    material: "GX15-32 / Welded",
    flow: "Sand Casting / Weldment → Stress-Relief Anneal → Split-Plane Milling → Coaxial Line-Boring H7",
    machine: "3-Axis VMC + Line Borer",
    tolerance: "H7 coaxial ±0.02",
    estHours: "6.0 hrs",
    fixture: "Box fixture with toe clamps on VMC table + dowel pin alignment",
    cuttingParams: "Face mill Ø100 mm (Vc = 110 m/min, fz = 0.14) · Boring bar Ra 1.6",
    gauge: "Bore dial gauge H7, CMM center-distance a = 160±0.02 mm, granite flat check",
    gcodeSnippet: "O3012 (HOUSING-SPLIT-PLANE)\nG54 G90 G17\nT01 M06 (FACE MILL D100)\nS350 M03\nG00 X-60.0 Y120.0 Z5.0\nG01 Z0.0 F120\nG01 X560.0 F280",
    ops: [
      ["OP-10", "Casting / Stress-Relief", "GX15-32 casting or S235 weldment, anneal 550°C"],
      ["OP-20", "Split-Plane Milling", "Face flange flatness ≤0.03 mm, drill dowel pins"],
      ["OP-30", "Bolt Together & Datum", "Torque M12 split bolts 68 N·m before boring"],
      ["OP-40", "Coaxial Line-Boring H7", "Finish bearing bores in one setup (±0.02 mm)"],
    ],
  },
  {
    id: "fab-caps",
    step: "04",
    titleEn: "Bearing Caps, Seals & Fasteners",
    titleVi: "Nắp ổ lăn, phớt chắn dầu & chi tiết tiêu chuẩn",
    material: "GX15-32 / NBR / 8.8",
    flow: "CNC Turning Caps → O-Ring Groove → Deburr & Wash",
    machine: "CNC Lathe",
    tolerance: "H8 / Ra 1.6",
    estHours: "1.2 hrs",
    fixture: "3-jaw self-centering chuck with step jaws",
    cuttingParams: "Vc = 120 m/min · Grooving insert 2.5 mm, fn = 0.08 mm/rev",
    gauge: "Pin gauge / caliper for O-ring gland, visual burr & wash check",
    gcodeSnippet: "O4008 (BEARING-CAP-D80)\nG96 S150 M03\nG00 X84.0 Z2.0\nG01 Z-18.0 F0.15\nG00 X56.0\nG01 Z-22.0 F0.08",
    ops: [
      ["OP-10", "CNC Turning Caps", "Face, pilot OD, through/blind bores H8"],
      ["OP-20", "O-Ring Groove & PCD", "Cut seal groove + drill M8 mounting bolt circle"],
      ["OP-30", "Deburr & Wash", "Chamfer edges 0.5×45°, ultrasonic clean, oil coat"],
    ],
  },
];

function genericFabCards(profile: MachineProfile): FabricationOpCard[] {
  const kinds = profile.partKinds.length ? profile.partKinds : ["Frame", "Drive", "Fasteners"];
  return [
    {
      id: "fab-primary",
      step: "01",
      titleEn: `Primary Structure (${kinds[0] ?? "Frame"})`,
      titleVi: "Kết cấu chính — gia công trước khi lắp",
      material: profile.chem?.materials[0] ?? "Structural Steel / Al 6061",
      flow: "Stock Cut → Datum Milling → Hole Pattern → Deburr & Finish",
      machine: profile.manufacturing.modes[0]?.requirement ?? "3-Axis CNC Mill",
      tolerance: "ISO 2768-mK",
      estHours: "2.5 hrs",
      fixture: "Modular vise & parallel blocks",
      cuttingParams: "Standard carbide tooling · flood coolant",
      gauge: "Digital caliper, squareness block, surface check",
      gcodeSnippet: "O0101 (PRIMARY-DATUM)\nG54 G90 G17\nG00 Z5.0\nG01 Z-1.0 F180",
      ops: [
        ["OP-10", "Stock Prep", `Cut to envelope (${profile.envelope})`],
        ["OP-20", "Datum & Holes", "Mill reference faces and mounting bolt pattern"],
        ["OP-30", "Deburr & QC", "Break sharp edges and inspect critical fits"],
      ],
    },
    {
      id: "fab-motion",
      step: "02",
      titleEn: `Motion & Drive (${kinds[1] ?? "Shafts / Actuators"})`,
      titleVi: "Cụm truyền động & chi tiết quay",
      material: "C45 / 40Cr Alloy",
      flow: "Blank Turning → Keyway / Spline → Finish Grind → Runout Check",
      machine: "CNC Lathe + Mill",
      tolerance: "k6 / H7 fit",
      estHours: "2.0 hrs",
      fixture: "3-jaw chuck + tailstock center",
      cuttingParams: "Vc = 120–140 m/min · fn = 0.18 mm/rev",
      gauge: "Micrometer & dial indicator TIR ≤ 0.02 mm",
      gcodeSnippet: "O0202 (DRIVE-JOURNAL)\nG96 S150 M03\nG00 Z2.0\nG01 Z-40.0 F0.15",
      ops: [
        ["OP-10", "Turning", "Turn stepped diameters leaving grind stock"],
        ["OP-20", "Keyway / Slots", "Mill torque-transmission features"],
        ["OP-30", "Finish & QC", "Verify concentricity before assembly"],
      ],
    },
    {
      id: "fab-finish",
      step: "03",
      titleEn: "Sub-assemblies, Seals & Hardware",
      titleVi: "Chi tiết phụ, đệm kín & tiêu chuẩn",
      material: "Standard BOM + Elastomers",
      flow: "Turn / Laser Cut → Clean → Kit by Assembly Step",
      machine: "Bench / Laser / Lathe",
      tolerance: "ISO 2768-m",
      estHours: "1.0 hrs",
      fixture: "Soft jaws / assembly kitting tray",
      cuttingParams: "Light finish pass · degrease before kitting",
      gauge: "Go/No-Go thread check & BOM count verification",
      gcodeSnippet: "O0303 (SUB-KIT-CHECK)\n(VERIFY BOM COUNT BEFORE FINAL ASSEMBLY)",
      ops: [
        ["OP-10", "Machining / Prep", "Produce caps, brackets, and spacers"],
        ["OP-20", "Wash & Coat", "Clean chips and apply anti-corrosion film"],
        ["OP-30", "Kit for Assembly", "Group parts by step for Video / 3D assembly"],
      ],
    },
  ];
}

const WINCH_FAB_CARDS: readonly FabricationOpCard[] = [
  {
    id: "winch-fab-housing",
    step: "01",
    titleEn: "Cast Iron Housing & Cap (GX15-32)",
    titleVi: "Thân chữ U & Nắp chặn ổ (GX15-32)",
    material: "GX15-32 Cast Iron",
    flow: "Sand Casting → Stress-Relief Anneal → Base & Wall Face Milling → Coaxial Bore Ø35H7 + Ø29 → Cap Spigot Turning",
    machine: "3-Axis VMC + CNC Lathe",
    tolerance: "Ø35H7 / ±0.02",
    estHours: "3.2 hrs",
    fixture: "Box angle plate with toe clamps on VMC; 3-jaw chuck for Ø70 cap",
    cuttingParams: "Face mill Ø63 (Vc = 95 m/min, fz = 0.12) · Finish boring bar Ra 1.6",
    gauge: "Bore dial gauge Ø35H7 (+0.025/0), vernier depth for Ø29 shoulder, 4× M5 PCD check",
    gcodeSnippet: "O5101 (WINCH-HOUSING-BORE-D35H7)\nG54 G90 G17\nT02 M06 (BORING BAR D35)\nS680 M03\nG00 X0.0 Y0.0 Z5.0\nG85 Z-24.0 R2.0 F45\nG80 M05",
    ops: [
      ["OP-10", "Cast & Anneal", "GX15-32 U-frame + cap blank, stress-relief 540°C"],
      ["OP-20", "Face Base & Mounting", "Mill base datum y=-115, drill Ø14 anchor hole"],
      ["OP-30", "Coaxial Line-Boring", "Bore left Ø35H7, right Ø35H7 + Ø29 shoulder in 1 setup"],
      ["OP-40", "Bearing Cap Turning", "Turn Ø70×5 flange + Ø35×6 spigot, drill 4× Ø5.5 on Ø50 PCD"],
    ],
  },
  {
    id: "winch-fab-drum",
    step: "02",
    titleEn: "Winch Drum (C45 CNC Turning + Keyway)",
    titleVi: "Tang tời kéo Ø140/Ø100 (C45 Tiện CNC + Xọc then)",
    material: "C45 Steel",
    flow: "Billet Saw Cut → CNC Rough/Finish OD Ø140/Ø100 → Hollow Bore Ø86 & Hub Ø20H7 → Keyway Slotting 5×2.8",
    machine: "CNC Lathe + Slotter",
    tolerance: "Ø20H7 / Ra 1.6",
    estHours: "2.4 hrs",
    fixture: "3-jaw hydraulic chuck with soft jaws + tailstock live center",
    cuttingParams: "Vc = 135 m/min (CNMG) · Groove/radius R3.5 · Bore finish fn = 0.09 mm/rev",
    gauge: "Plug gauge Ø20H7 (+0.021/0), caliper Ø140/Ø100, keyway depth gauge",
    gcodeSnippet: "O5202 (WINCH-DRUM-C45-OD)\nG50 S1800\nG96 S135 M03\nG00 X144.0 Z2.0\nG01 X140.0 Z0.0 F0.2\nG01 Z-7.0 F0.18\nG01 X100.0 F0.14",
    ops: [
      ["OP-10", "OD & Flanges", "Turn twin Ø140 flanges (7 mm, R3.5) and Ø100 barrel"],
      ["OP-20", "Cavity & Hub Bore", "Machine Ø86 hollow relief & twin Ø45 hubs"],
      ["OP-30", "Finish Bore Ø20H7", "Precision bore to H7 for k6 shaft press-fit"],
      ["OP-40", "Keyway 5 mm N9", "Slotting machine cut 5×2.8 keyway in left hub"],
    ],
  },
  {
    id: "winch-fab-shaft",
    step: "03",
    titleEn: "Stepped Shaft (C45 Turning & Grinding)",
    titleVi: "Trục tang tời L=234 (C45 Tiện & Mài cổ ổ)",
    material: "C45 Steel (HB 220–250)",
    flow: "Cut L=240 → Face & Center → CNC Stepped Turning → Mill 2× Keyseats 5×20 → Cylindrical Grind Ø17k6/Ø20k6",
    machine: "CNC Lathe + Cylindrical Grinder",
    tolerance: "Ø17k6 / Ra 0.8",
    estHours: "2.0 hrs",
    fixture: "Between dead centers with lathe dog; V-block vise for keyseats",
    cuttingParams: "Vc = 145 m/min · Grinding stock +0.20 mm · Traverse feed 0.4 m/min",
    gauge: "Micrometer Ø17k6 (+0.001/+0.012) & Ø20k6 (+0.002/+0.015), TIR ≤ 0.015 mm",
    gcodeSnippet: "O5303 (WINCH-SHAFT-L234)\nG50 S2400\nG96 S150 M03\nG00 X22.0 Z2.0\nG01 X17.0 Z0.0 F0.15\nG01 Z-10.0 F0.12\nG01 X24.0 Z-10.0",
    ops: [
      ["OP-10", "Prep & Centers", "Face to L=234 mm, DIN 332 center drill both ends"],
      ["OP-20", "Stepped Turning", "Turn Ø17/Ø24/Ø20/Ø16/Ø20/Ø17/Ø15 + 2×45° chamfers"],
      ["OP-30", "Keyseat Milling", "3-axis Ø5 end-mill cut 5×20×3 keyseats (drum & input)"],
      ["OP-40", "Journal Grinding", "Grind bearing seats Ø17k6 and drum fit Ø20k6, Ra 0.8"],
    ],
  },
  {
    id: "winch-fab-assembly",
    step: "04",
    titleEn: "CT3 Spacer + 6003-Z Press-Fit & Spool Test",
    titleVi: "Bạc cách CT3, ép ổ bi 6003-Z & chạy thử cáp",
    material: "CT3 / 100Cr6 / 8.8",
    flow: "Turn Spacer Ø17/Ø24×15 → Arbor Press 6003-Z Bearings → Insert Shaft/Drum → Torque 4× M5×20 → Spool Ø6 Rope",
    machine: "CNC Lathe + Arbor Press",
    tolerance: "1.0 mm cap gap",
    estHours: "1.1 hrs",
    fixture: "Soft brass drift sleeves for bearing inner/outer race pressing",
    cuttingParams: "Press force ≤ 3.5 kN on inner race · Bolt torque M5 = 5.5 N·m (cross pattern)",
    gauge: "Feeler gauge 1.0 mm at cap gap, axial float check, 500 N pull test",
    gcodeSnippet: "O5404 (SPACER-CT3-D24-D17)\nG96 S140 M03\nG00 X26.0 Z2.0\nG01 X24.0 Z-15.0 F0.14\nG00 X17.0 Z2.0\nG01 Z-16.0 F0.12",
    ops: [
      ["OP-10", "Turn CT3 Spacer", "Part off Ø17H8/Ø24 × 15 mm, deburr faces"],
      ["OP-20", "Press 2× 6003-Z", "Seat right bearing in Ø35H7, left bearing on Ø17k6"],
      ["OP-30", "Axial Fit & Cap", "Confirm 204 vs 205 mm chain, torque 4× M5×20 black-oxide"],
      ["OP-40", "Rope Spool Test", "Spool Ø6 wire rope, verify smooth rotation & no rub"],
    ],
  },
];

const STEAM_FAB_CARDS: readonly FabricationOpCard[] = [
  {
    id: "steam-fab-base",
    step: "01",
    titleEn: "Base Cast Iron & Oak Stand (000.001 / 000.041)",
    titleVi: "Bệ gang chữ A & Đế gỗ sồi (000.001 / 000.041)",
    material: "Cast Iron / Oak Wood",
    flow: "Sand Cast A-Frame → Stress-Relief → Mill Base & Column Pads → Bore Bearing Seats → Finish Oak Stand",
    machine: "3-Axis VMC + Wood Router",
    tolerance: "±0.03 mm / Ra 1.6",
    estHours: "3.0 hrs",
    fixture: "Angle plate fixture on VMC table; vacuum clamps for oak plinth",
    cuttingParams: "Face mill Ø63 (Vc = 90 m/min) · Oak router 12,000 rpm chamfer 2×45°",
    gauge: "Height gauge y = 47.5 mm crank centerline, straightedge flatness check",
    gcodeSnippet: "O6101 (STEAM-BASE-CAST-PAD)\nG54 G90 G17\nS480 M03\nG00 X-40.0 Y0.0 Z5.0\nG01 Z0.0 F140\nG01 X120.0 F220",
    ops: [
      ["OP-10", "Cast & Anneal", "A-frame cast iron blank (000.001), stress-relief 540°C"],
      ["OP-20", "Mill Mounting Pads", "Face bottom flange & bearing holder seats coaxial"],
      ["OP-30", "Oak Stand Plinth", "Cut 220×180×18 mm oak base (000.041), sand & oil coat"],
    ],
  },
  {
    id: "steam-fab-cyl",
    step: "02",
    titleEn: "Cylinder & Brass Covers (000.007 / 000.005)",
    titleVi: "Xy-lanh gang & Nắp đồng thau (000.007 / 000.005)",
    material: "Cast Iron / Soft Yellow Brass",
    flow: "Turn & Hone Cylinder Bore → Mill Steam Port Face → Turn Brass Covers & Rod Gland → Drill DIN 912 PCD",
    machine: "CNC Lathe + Hone + Mill",
    tolerance: "H7 Bore / Ra 0.4",
    estHours: "2.8 hrs",
    fixture: "4-jaw chuck for cast cylinder; soft jaws for brass covers",
    cuttingParams: "Bore finish Vc = 110 m/min · Brass turning Vc = 180 m/min, dry/mist",
    gauge: "Dial bore gauge H7, pressure check port tightness",
    gcodeSnippet: "O6202 (STEAM-CYL-BORE-HONING)\nG96 S110 M03\nG00 X24.0 Z2.0\nG01 Z-42.0 F0.08\nG00 X23.0 Z2.0",
    ops: [
      ["OP-10", "Cylinder Bore", "Finish internal cast-iron bore to H7, hone Ra 0.4"],
      ["OP-20", "Steam Chest Face", "Mill flat mating face for slide valve chest (000.010)"],
      ["OP-30", "Brass Covers & Gland", "Turn lower/upper brass covers (000.005) & rod bore"],
    ],
  },
  {
    id: "steam-fab-link",
    step: "03",
    titleEn: "Copper Stephenson Reverse Link (000.028)",
    titleVi: "Cơ cấu đảo chiều Stephenson bằng đồng đỏ (000.028)",
    material: "Pure Copper / PVC-U / Al-6061",
    flow: "CNC Mill Curved Arc Slot → Deburr & Polish → Machine PVC-U Link Block → Anodize/Brush Aluminum Lever",
    machine: "3-Axis CNC Mill",
    tolerance: "±0.02 mm slot",
    estHours: "2.2 hrs",
    fixture: "Sacrificial aluminum sub-plate with dowel alignment pins",
    cuttingParams: "Ø3 carbide end-mill (Vc = 160 m/min, fz = 0.03) · neat mist coolant",
    gauge: "Pin gauge slot width check, smooth sweep test with PVC-U block (000.031)",
    gcodeSnippet: "O6303 (STEPHENSON-LINK-SLOT)\nG54 G90 G17\nT03 M06 (EM D3.0)\nS6500 M03\nG03 X22.0 Y8.0 R68.0 F180",
    ops: [
      ["OP-10", "Curved Slot Milling", "Cut circular arc slot in pure copper plate (000.028)"],
      ["OP-20", "PVC-U Link Block", "Machine sliding block (000.031) for low-friction travel"],
      ["OP-30", "Eccentrics & Lever", "CNC machine twin Al-6061 eccentrics (000.037) & lever (000.034)"],
    ],
  },
  {
    id: "steam-fab-crank",
    step: "04",
    titleEn: "Crankshaft & Ø94 Flywheel (001.000 / 000.016)",
    titleVi: "Trục khuỷu thép & Bánh đà 6 nan Ø94 (001.000 / 000.016)",
    material: "Stainless Steel / Cast Iron",
    flow: "Turn Crankshaft & Eccentric Seats → Turn Ø94 Flywheel Rim → Press & Pin Hub → Dynamic Spin Balance",
    machine: "CNC Lathe + Keyseater",
    tolerance: "Ø94 / TIR ≤ 0.02",
    estHours: "2.5 hrs",
    fixture: "Between centers for crankshaft; mandrel for flywheel rim turning",
    cuttingParams: "Steel Vc = 135 m/min · Cast iron rim finish fn = 0.10 mm/rev",
    gauge: "V-block dial indicator runout check, static knife-edge flywheel balance",
    gcodeSnippet: "O6404 (FLYWHEEL-RIM-D94)\nG96 S125 M03\nG00 X96.0 Z2.0\nG01 X94.0 Z0.0 F0.12\nG01 Z-16.0 F0.10",
    ops: [
      ["OP-10", "Crankshaft Assembly", "Finish ground pins at r = 12.5 mm for 25 mm stroke"],
      ["OP-20", "Flywheel Turning", "Turn bright outer rim Ø94 on 6-spoke cast-iron wheel"],
      ["OP-30", "Balance & Test Run", "Check valve timing ±90° and hand-spin clearance"],
    ],
  },
];

const STIRLING_FAB_CARDS: readonly FabricationOpCard[] = [
  {
    id: "stir-fab-fin",
    step: "01",
    titleEn: "7-Fin Blackened Stainless Heat Exchanger (13 / 14)",
    titleVi: "Ống trao đổi nhiệt 9 cánh thép không gỉ (13 / 14)",
    material: "Stainless Steel 304",
    flow: "Deep Bore Hollow Barrel → Single-Point Grooving 9× Ø64 Fins → Turn Hot Cap (14) → Deburr & Polish",
    machine: "CNC Lathe",
    tolerance: "Ø64 / ±0.03 mm",
    estHours: "3.1 hrs",
    fixture: "3-jaw hydraulic chuck + live center support",
    cuttingParams: "Vc = 95 m/min (PVD carbide) · Grooving tool 2.0 mm, fn = 0.05 mm/rev",
    gauge: "Micrometer fin thickness, internal bore gauge concentricity",
    gcodeSnippet: "O7101 (STIRLING-9FIN-GROOVE)\nG96 S95 M03\nG75 R0.5\nG75 X34.0 Z-54.0 P3000 Q4500 F0.05",
    ops: [
      ["OP-10", "Barrel & Bore", "Turn OD Ø64 blank and finish internal sliding bore"],
      ["OP-20", "9× Cooling Fins", "Cut 9 crisp radial cooling fins on cold right half"],
      ["OP-30", "Cylinderhead Cap", "Turn domed hot-end cap (14) for alcohol burner flame"],
    ],
  },
  {
    id: "stir-fab-disp",
    step: "02",
    titleEn: "Copper Displacer & Crankrod (17–20 / 33)",
    titleVi: "Piston đẩy đồng đỏ & Thanh truyền (17–20 / 33)",
    material: "Pure Copper",
    flow: "Thin-Wall Turn Displacer Tube → Braze End Heads → Turn Displacer Shaft → Mill Copper Crankrod (33)",
    machine: "CNC Lathe + 3-Axis Mill",
    tolerance: "±0.02 mm concentric",
    estHours: "2.4 hrs",
    fixture: "Expanding mandrel for thin copper tube; pinned jig for crankrod",
    cuttingParams: "Vc = 180 m/min sharp positive-rake HSS/carbide · light doc 0.25 mm",
    gauge: "Analytical balance mass check, micrometer radial gap ≥ 0.5 mm",
    gcodeSnippet: "O7202 (COPPER-CRANKROD-33)\nG54 G90 G17\nS4200 M03\nG00 X0.0 Y0.0 Z5.0\nG81 Z-6.0 R2.0 F80\nG80",
    ops: [
      ["OP-10", "Displacer Shell", "Machine lightweight copper tube & end caps (17–20)"],
      ["OP-20", "Pushrod & Seal", "Finish ground rod through brass cover bushing (12)"],
      ["OP-30", "Copper Crankrod", "Mill center-to-center L = 42 mm linkage (33)"],
    ],
  },
  {
    id: "stir-fab-cyl",
    step: "03",
    titleEn: "Vertical Power Cylinder & Olive Frame (1–3 / 6)",
    titleVi: "Xy-lanh lực đứng & Khung sơn xanh ô-liu (1–3 / 6)",
    material: "Mild Steel (Olive Enamel)",
    flow: "Cut Base & Column → Mill Flat Mating Pads → Bore Vertical Cylinder (3) → Enamel Paint & Cure",
    machine: "3-Axis VMC + Honing",
    tolerance: "H7 verticality",
    estHours: "2.9 hrs",
    fixture: "Precision angle vise; mask bores before enamel spraying",
    cuttingParams: "Face mill Ø50 (Vc = 120 m/min) · Bore hone Ra 0.4 for low friction",
    gauge: "Squareness check 90° ±0.02 mm relative to base (1)",
    gcodeSnippet: "O7303 (STIRLING-POWER-CYL)\nG54 G90 G17\nS850 M03\nG85 Z-44.0 R2.0 F50\nG80 M05",
    ops: [
      ["OP-10", "Base & Column", "Machine stainless base (1) and olive-enamel column (2)"],
      ["OP-20", "Power Cylinder", "Bore & hone vertical cylinder (3) for steel piston (31)"],
      ["OP-30", "Enamel Coat", "Spray industrial olive-green enamel; leave flanges bright"],
    ],
  },
  {
    id: "stir-fab-fly",
    step: "04",
    titleEn: "Crimson Flywheel & SKF 618/5 Assembly (28 / 35)",
    titleVi: "Bánh đà đỏ 6 nan & Lắp ổ bi SKF 618/5 (28 / 35)",
    material: "Steel (Crimson Enamel) / SKF",
    flow: "Turn Flywheel Rim & 6 Spokes → Paint Hub Crimson → Press SKF 618/5 → Check 90° Gamma Phase Timing",
    machine: "CNC Lathe + Arbor Press",
    tolerance: "90° phase / low drag",
    estHours: "1.8 hrs",
    fixture: "Soft brass press sleeves for thin-section SKF 618/5 bearing",
    cuttingParams: "Finish OD rim Vc = 150 m/min, fn = 0.08 mm/rev for mirror sheen",
    gauge: "Finger-spin coastdown test ≥ 18 sec, dial indicator face runout ≤ 0.02 mm",
    gcodeSnippet: "O7404 (STIRLING-FLYWHEEL-28)\nG96 S150 M03\nG00 X78.0 Z2.0\nG01 X76.0 Z0.0 F0.10\nG01 Z-12.0 F0.08",
    ops: [
      ["OP-10", "Flywheel Rim", "Turn bright outer rim; crimson enamel on hub & 6 spokes"],
      ["OP-20", "Bearing & Support", "Seat SKF 618/5 (35) in brass support (15) cleanly"],
      ["OP-30", "Phase & Burner Test", "Verify 90° lead of displacer; test with brass alcohol burner"],
    ],
  },
];

function renderFabricationPipeline(profile: MachineProfile, lang: "vi" | "en"): string {
  const isGearbox = profile.slug === "hop-giam-toc-2-cap";
  const isWinch = profile.slug === "tang-toi-keo-de3";
  const isSteam = profile.slug === "steam-engine-p0003";
  const isStirling = profile.slug === "stirling-engine-p0006";
  const cards = isGearbox
    ? GEARBOX_FAB_CARDS
    : isWinch
      ? WINCH_FAB_CARDS
      : isSteam
        ? STEAM_FAB_CARDS
        : isStirling
          ? STIRLING_FAB_CARDS
          : genericFabCards(profile);
  const cardsHtml = cards
    .map((op) => {
      const opsRows = op.ops
        .map(
          ([code, name, detail]) =>
            `<tr><td><code>${h(code)}</code></td><td><strong>${h(name)}</strong></td><td>${h(detail)}</td></tr>`,
        )
        .join("");
      return `<article class="rv-fab-card" data-rv-fab-card="${h(op.id)}">
        <button type="button" class="rv-fab-trigger" data-rv-fab-toggle="${h(op.id)}" aria-expanded="false" aria-controls="panel-${h(op.id)}">
          <div class="rv-fab-top">
            <span class="rv-fab-step">${h(op.step)}</span>
            <div class="rv-fab-head">
              <strong>${h(op.titleEn)}</strong>
              ${lang === "en" ? "" : `<span class="rv-fab-sub">${h(op.titleVi)}</span>`}
            </div>
            <span class="rv-fab-est">${h(op.estHours)}</span>
          </div>
          <p class="rv-fab-flow">${h(op.flow)}</p>
          <div class="rv-fab-meta">
            <span class="rv-fab-tag">${h(op.machine)}</span>
            <span class="rv-fab-tag rv-fab-tag--tol">${h(op.tolerance)}</span>
            <span class="rv-fab-more">${lang === "en" ? "Operation Sheet & G-Code ▾" : "Phiếu công nghệ & G-Code ▾"}</span>
          </div>
        </button>
        <div class="rv-fab-sheet" id="panel-${h(op.id)}" data-rv-fab-sheet="${h(op.id)}" hidden>
          <div class="rv-fab-sheet-grid">
            <div>
              <h5>${lang === "en" ? "Machining Operations" : "Các nguyên công"}</h5>
              <table class="rv-table rv-fab-table"><tbody>${opsRows}</tbody></table>
            </div>
            <div class="rv-fab-specs">
              <div><span>${lang === "en" ? "Fixture" : "Đồ gá"}</span><p>${h(op.fixture)}</p></div>
              <div><span>${lang === "en" ? "Cutting Parameters" : "Chế độ cắt"}</span><p>${h(op.cuttingParams)}</p></div>
              <div><span>${lang === "en" ? "Inspection Gauge" : "Dụng cụ kiểm tra"}</span><p>${h(op.gauge)}</p></div>
            </div>
          </div>
          <div class="rv-fab-gcode">
            <span>${lang === "en" ? "Setup / G-Code Preview" : "Mẫu G-Code / Thiết lập CNC"}</span>
            <pre><code>${h(op.gcodeSnippet)}</code></pre>
          </div>
        </div>
      </article>`;
    })
    .join("");
  const heading =
    lang === "en"
      ? 'Part-by-Part Fabrication Flow'
      : 'Quy trình chế tạo từng chi tiết <span class="rv-card-sub">Part-by-Part Fabrication Flow — trước khi lắp ráp</span>';
  const lead =
    lang === "en"
      ? "Click any card for Operation Sheet, fixture, cutting params & G-Code."
      : "Bấm thẻ để xem phiếu công nghệ, đồ gá, chế độ cắt & G-Code.";
  return card(
    heading,
    `<p class="rv-muted">${lead}</p>
     <div class="rv-fab-grid">${cardsHtml}</div>`,
    "rv-card--fab",
  );
}

function renderBuiltProofSection(profile: MachineProfile, lang: "vi" | "en"): string {
  const isGearbox = profile.slug === "hop-giam-toc-2-cap";
  const isWinch = profile.slug === "tang-toi-keo-de3";
  const isSteam = profile.slug === "steam-engine-p0003";
  const isStirling = profile.slug === "stirling-engine-p0006";
  const media = getRealMachineMedia(profile.slug);
  const firstYt = media?.youtubeVideos?.[0];
  const starsCount = isGearbox ? Math.max(profile.realBuildStars, 47) : profile.realBuildStars;
  const heading =
    lang === "en"
      ? `Built in Real Life <span class="rv-real-badge">★ ${h(starsCount)} Verified Builds</span>`
      : `Làm thật ngoài xưởng <span class="rv-real-badge">★ ${h(starsCount)} Verified Builds</span> <span class="rv-card-sub">Built in Real Life → Chuyển sang Lắp ráp</span>`;

  const visuals = isGearbox
    ? (() => {
        const clipUrl = resolveMediaUrl("/media/hop-so-xuong.mp4");
        const a0Img = resolveMediaUrl("/media/a0.webp");
        const gearPng = resolveMediaUrl("/media/drawings/banh-rang-z2-A3.png");
        if (!clipUrl && !a0Img && !gearPng) {
          return `<div class="rv-proof-grid"><figure class="rv-proof-tile">${renderMachineBlueprintSvg(profile.slug, profile.machineType, "2d")}<figcaption><strong>A0 Assembly</strong><span>${h(profile.envelope)} · ${profile.bom.length} parts</span></figcaption></figure></div>`;
        }
        return `<div class="rv-proof-grid">
          ${clipUrl ? `<figure class="rv-proof-tile rv-proof-tile--video"><video src="${h(clipUrl)}"${a0Img ? ` poster="${h(a0Img)}"` : ""} controls muted playsinline preload="metadata" class="rv-proof-media"></video><figcaption><strong>Workshop Run-in Clip</strong><span>No-load test</span></figcaption></figure>` : ""}
          ${a0Img ? `<figure class="rv-proof-tile"><img src="${h(a0Img)}" alt="A0 assembly drawing verification" loading="lazy" class="rv-proof-media rv-proof-media--img" /><figcaption><strong>A0 Assembly Sheet</strong><span>126 parts</span></figcaption></figure>` : ""}
          ${gearPng ? `<figure class="rv-proof-tile"><img src="${h(gearPng)}" alt="Helical gear z2 A3 detail drawing" loading="lazy" class="rv-proof-media rv-proof-media--img rv-proof-media--light" /><figcaption><strong>Gear z₂ Detail (A3)</strong><span>ISO 7 / 40Cr</span></figcaption></figure>` : ""}
        </div>`;
      })()
    : isWinch
      ? `<div class="rv-proof-grid">
          ${(() => {
            const winchPng = resolveMediaUrl("/media/winch/tang-toi-keo-A3.png");
            return winchPng
              ? `<figure class="rv-proof-tile"><img src="${h(winchPng)}" alt="Tang Toi Keo A3 TCVN assembly drawing" loading="lazy" class="rv-proof-media rv-proof-media--img rv-proof-media--light" /><figcaption><strong>A3 Assembly Sheet (TCVN)</strong><span>ME2089 · 8 parts</span></figcaption></figure>`
              : `<figure class="rv-proof-tile">${renderMachineBlueprintSvg(profile.slug, profile.machineType, "2d")}<figcaption><strong>A3 Assembly Sheet (TCVN)</strong><span>ME2089 · 8 parts</span></figcaption></figure>`;
          })()}
          <figure class="rv-proof-tile rv-proof-tile--video">
            ${renderYouTubePosterFacade(
              "p_W8ftGFnbQ",
              lang === "en" ? "Hoist Drum CNC/Lathe Machining in Shop" : "Tiện gia công tang tời kéo thép ngoài xưởng",
              "Watch Wes Work",
              "https://www.youtube.com/watch?v=p_W8ftGFnbQ",
              lang,
            )}
            <figcaption style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
              <div><strong>Hoist Drum Machining</strong><span>Watch Wes Work</span></div>
              <a class="rv-pill" href="https://www.youtube.com/watch?v=p_W8ftGFnbQ" target="_blank" rel="noopener noreferrer">${lang === "en" ? "YouTube ↗" : "YouTube ↗"}</a>
            </figcaption>
          </figure>
        </div>`
      : isSteam || isStirling
        ? `<div class="rv-proof-grid">
            ${(() => {
              const sheetUrl = resolveMediaUrl(
                isSteam ? "/media/steam/steam-P0003-assembly.png" : "/media/stirling/stirling-p1.png",
              );
              return sheetUrl
                ? `<figure class="rv-proof-tile"><img src="${h(sheetUrl)}" alt="${h(profile.title)}" loading="lazy" class="rv-proof-media rv-proof-media--img rv-proof-media--light" /><figcaption><strong>${isSteam ? "P0003 Assembly" : "A2 Assembly (P0006)"}</strong><span>${isSteam ? "InventorWizard 1830" : "37-item BOM"}</span></figcaption></figure>`
                : `<figure class="rv-proof-tile">${renderMachineBlueprintSvg(profile.slug, profile.machineType, "2d")}<figcaption><strong>${isSteam ? "P0003 Assembly" : "A2 Assembly (P0006)"}</strong></figcaption></figure>`;
            })()}
            ${
              firstYt
                ? `<figure class="rv-proof-tile rv-proof-tile--video">
                    ${renderYouTubePosterFacade(
                      firstYt.videoId,
                      lang === "en" ? firstYt.titleEn : firstYt.title,
                      firstYt.author,
                      firstYt.url,
                      lang,
                    )}
                    <figcaption style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
                      <div><strong>${h(lang === "en" ? firstYt.roleEn : firstYt.role)}</strong><span>${h(firstYt.author)}</span></div>
                      <a class="rv-pill" href="${h(firstYt.url)}" target="_blank" rel="noopener noreferrer">${lang === "en" ? "Open on YouTube ↗" : "Mở trên YouTube ↗"}</a>
                    </figcaption>
                  </figure>`
                : ""
            }
          </div>`
        : `<div class="rv-proof-grid">
        ${profile.tabs.includes("3d") ? `<figure class="rv-proof-tile">
          <div class="rv-proof-media rv-proof-media--svg">${blueprint(profile, "3d")}</div>
          <figcaption><strong>3D Verification</strong><span>${h(profile.envelope)} · ${h(profile.massKg)} kg</span></figcaption>
        </figure>` : ""}
        <figure class="rv-proof-tile">
          <div class="rv-proof-media rv-proof-media--svg">${blueprint(profile, "2d")}</div>
          <figcaption><strong>2D Workshop Reference</strong><span>ISO 2768-mK</span></figcaption>
        </figure>
      </div>`;

  const logHtml = isGearbox
    ? `<div class="rv-proof-log">
        <span class="rv-verified-pill">✓ Verified Build</span>
        <strong>Xưởng Cơ khí Thủ Đức</strong>
        <span class="rv-proof-log-meta">13.8M VND · 6 days · Passed 15-min no-load run-in at 58°C</span>
      </div>`
    : profile.realBuilds.length
      ? `<div class="rv-proof-log">
          <span class="rv-verified-pill">✓ Verified Build</span>
          <strong>${h(profile.realBuilds[0]!.maker)}</strong>
          <span class="rv-proof-log-meta">${h(formatCostM(profile.realBuilds[0]!.actualCostM, lang))} · ${h(profile.realBuilds[0]!.location)} · ${h(profile.realBuilds[0]!.note)}</span>
        </div>`
      : `<div class="rv-proof-log"><span class="rv-muted">${lang === "en" ? "No verified workshop build log submitted yet — be the first to share build photos and machining notes." : "Chưa có báo cáo làm thật từ xưởng — hãy là người đầu tiên gửi ảnh &amp; nhật ký gia công."}</span></div>`;

  const handoffText =
    lang === "en"
      ? "Parts passed QC → jump to Video Review or 3D Assembly."
      : "Đủ chi tiết đạt QC → chuyển sang Video Review hoặc 3D Assembly.";

  const hasHandoff = profile.tabs.includes("3d") || profile.tabs.includes("video");
  const handoffHtml = hasHandoff
    ? `<div class="rv-handoff">
       <div class="rv-handoff-copy">
         <strong>${lang === "en" ? "Ready for Final Assembly?" : "Chuyển sang bước Lắp ráp tổng thành"}</strong>
         <p class="rv-muted">${handoffText}</p>
       </div>
       <div class="rv-handoff-actions">
         ${profile.tabs.includes("video") ? `<button type="button" class="btn btn-sm rv-btn-play" data-rv-jump-tab="video">${lang === "en" ? "Watch Assembly Video (Video Review)" : "Xem video lắp ráp (Video Review)"}</button>` : ""}
         ${profile.tabs.includes("3d") ? `<button type="button" class="btn btn-sm rv-btn-handoff" data-rv-jump-tab="3d">${lang === "en" ? "Open 3D Assembly" : "Mở lắp ráp 3D"}</button>` : ""}
       </div>
     </div>`
    : "";

  return card(
    heading,
    `${visuals}
     ${logHtml}
     ${handoffHtml}`,
    "rv-card--proof",
  );
}

function renderProcessCoverageStrip(profile: MachineProfile, lang: "vi" | "en"): string {
  const isEn = lang === "en";
  const corpus = [
    ...profile.manufacturing.modes.map((m) => `${m.label} ${m.requirement} ${m.method}`),
    ...profile.manufacturing.workshops.map((w) => w.machines),
    ...profile.bom.map((b) => `${b.part} ${b.spec}`),
  ]
    .join(" ")
    .toLowerCase();

  const methods: readonly { id: string; labelEn: string; labelVi: string; active: boolean }[] = [
    {
      id: "cnc",
      labelEn: "CNC Machining",
      labelVi: "Gia công CNC",
      active: /cnc|phay|tiện|doa|milling|turning|hob/.test(corpus),
    },
    {
      id: "cast",
      labelEn: "Sand Casting",
      labelVi: "Đúc khuôn cát",
      active: /đúc|khuôn cát|cast|gx15|mẫu gỗ/.test(corpus),
    },
    {
      id: "weld",
      labelEn: "Welding",
      labelVi: "Hàn kết cấu",
      active: /hàn|tig|mig|co2|weld/.test(corpus),
    },
    {
      id: "3dp",
      labelEn: "3D Printing",
      labelVi: "In 3D",
      active: /in 3d|fdm|sla|sls|petg|3d print/.test(corpus),
    },
    {
      id: "heat",
      labelEn: "Heat Treatment & Surface",
      labelVi: "Nhiệt luyện & Xử lý bề mặt",
      active: /nhiệt luyện|tôi|thấm|ủ|anot|sơn|thụ động|hrc|heat|anneal|harden/.test(corpus),
    },
  ];

  const pills = methods
    .map(
      (m) =>
        `<span class="rv-process-pill${m.active ? " is-active" : ""}" data-rv-process="${m.id}" aria-label="${h(isEn ? m.labelEn : m.labelVi)}">${m.active ? "✓" : "○"} ${h(isEn ? m.labelEn : m.labelVi)}</span>`,
    )
    .join("");

  return `<section class="rv-card rv-process-strip" aria-label="${isEn ? "Manufacturing Feasibility & Real-World Built Proof" : "Khả thi chế tạo & Bằng chứng làm thật"}">
    <div class="rv-process-head">
      <strong>${isEn ? "Manufacturing Feasibility + Real-World Built Proof" : "Khả thi chế tạo + Bằng chứng làm thật ngoài xưởng"}</strong>
      <span class="rv-muted">${isEn ? "Verified physical processes applicable to this machine" : "Các phương pháp gia công vật lý áp dụng cho cỗ máy này"}</span>
    </div>
    <div class="rv-process-pills">${pills}</div>
  </section>`;
}

function renderManufacturing(
  profile: MachineProfile,
  mode: ManufacturingMode | undefined,
  lang: "vi" | "en" = readUiLang(),
): string {
  const isEn = lang === "en";
  const switcher = profile.manufacturing.modes
    .map(
      (m) =>
        `<button type="button" class="rv-mode${m.id === mode?.id ? " is-active" : ""}" data-rv-mode="${h(m.id)}" aria-pressed="${m.id === mode?.id}">${h(m.label)}</button>`,
    )
    .join("");
  const shops = profile.manufacturing.workshops
    .map(
      (shop) =>
        `<li class="rv-shop"><strong>${h(shop.name)}</strong><span>${h(shop.area)}</span><small>${h(shop.machines)}</small><em>${h(shop.note)}</em></li>`,
    )
    .join("");
  const bomFilters: readonly [string, string][] = isEn
    ? [["Tất cả", "All"], ["Gia công", "Machined"], ["Mua sẵn", "COTS"], ["PCB", "PCB"]]
    : [["Tất cả", "Tất cả"], ["Gia công", "Gia công"], ["Mua sẵn", "Mua sẵn"], ["PCB", "PCB"]];
  const chips = bomFilters
    .map(
      ([value, label], index) =>
        `<button type="button" class="rv-chip${index === 0 ? " is-active" : ""}" data-rv-bom-filter="${h(value)}">${h(label)}</button>`,
    )
    .join("");
  return `${renderProcessCoverageStrip(profile, lang)}
  <div class="rv-mfg-subnav" role="group" aria-label="${isEn ? "Manufacturing view" : "Chế độ xem chế tạo"}">
    <button type="button" class="rv-pill rv-pill--accent" data-rv-mfg-sub="dfm" aria-pressed="true">⚙ ${isEn ? "DFM & Shop Cost" : "Chế tạo & Xưởng"}</button>
    <button type="button" class="rv-pill" data-rv-mfg-sub="materials" aria-pressed="false">🧪 ${isEn ? "Materials & Heat" : "Vật liệu & Nhiệt luyện"}</button>
  </div>
  <div class="rv-mfg-section" data-rv-mfg-panel="dfm">${card(
    isEn ? "Shop Capability" : "Năng lực xưởng",
    `<div class="rv-modes" role="group" aria-label="${isEn ? "Shop Capability" : "Năng lực xưởng"}">${switcher}</div>
     <div data-rv-mode-panel>${mode ? renderManufacturingModePanel(profile, mode, lang) : `<p class="rv-muted">${isEn ? "No manufacturing options available." : "Chưa có phương án chế tạo."}</p>`}</div>`,
    "rv-card--feature",
  )}
  ${renderFabricationPipeline(profile, lang)}
  ${renderBuiltProofSection(profile, lang)}
  ${card(
    isEn ? "Nearby Verified Workshops" : "Xưởng có thật gần bạn",
    `<ul class="rv-shops">${shops}</ul>
     <button type="button" class="btn btn-sm rv-btn-accent" data-rv-action="quote">${isEn ? "Request Quote Bundle" : "Tạo gói yêu cầu báo giá"}</button>
     <div data-rv-quote-feedback role="status" aria-live="polite" class="rv-muted"></div>`,
  )}
  ${card(
    isEn ? "Bill of Materials (BOM)" : "Bảng vật tư (BOM)",
    `<div class="rv-chips">${chips}</div>
     <table class="rv-table"><thead><tr><th>${isEn ? "Qty" : "SL"}</th><th>${isEn ? "Part" : "Chi tiết"}</th><th>${isEn ? "Specification" : "Quy cách"}</th><th>${isEn ? "Source" : "Nguồn"}</th></tr></thead><tbody data-rv-bom>${renderBomRows(profile, lang)}</tbody></table>`,
  )}</div>
  <div class="rv-mfg-section rv-mfg-materials" data-rv-mfg-panel="materials" hidden>${renderMaterialsHeatPanelHtml(profile.slug, lang)}</div>`;
}

function renderChapterStage(profile: MachineProfile, chapter: WalkthroughChapter, index: number, total: number): string {
  const stats = chapter.stats
    .map(([key, value]) => `<div class="rv-stat"><span>${h(key)}</span><strong>${h(value)}</strong></div>`)
    .join("");
  return `<div class="rv-stage-visual rv-scan">${blueprint(profile, chapter.svg)}</div>
    <div class="rv-stage-caption">
      <span class="rv-stage-step">${index + 1}/${total} · ${h(chapter.label)}</span>
      <p>${h(chapter.caption)}</p>
      <div class="rv-stats">${stats}</div>
    </div>`;
}

function renderVideo(profile: MachineProfile, chapters: WalkthroughChapter[], lang: "vi" | "en" = readUiLang()): string {
  const isEn = lang === "en";
  const first = chapters[0];
  const bars = chapters
    .map(
      (chapter, index) =>
        `<button type="button" class="rv-bar" data-rv-chapter="${index}" aria-label="${isEn ? "Chapter" : "Chương"} ${index + 1}: ${h(chapter.label)}"><span class="rv-bar-fill"></span></button>`,
    )
    .join("");
  const videos = profile.videos
    .map(
      (video) => `<article class="rv-video">
        <div class="rv-video-thumb"><span>▶</span><small>${h(video.duration)}</small></div>
        <div><span class="rv-video-kind">${h(video.kind)}</span><h4>${h(video.title)}</h4><p class="rv-muted">${h(video.author)} · ${h(video.summary)}</p>
        <ol class="rv-chapters">${video.chapters
          .map(([time, label]) => `<li><button type="button" class="rv-chapter-link" data-rv-action="video-chapter" data-rv-time="${h(time)}"><code>${h(time)}</code> ${h(label)}</button></li>`)
          .join("")}</ol></div>
      </article>`,
    )
    .join("");
  const media = getRealMachineMedia(profile.slug);
  const ytVideos = media?.youtubeVideos ?? [];
  const ytTheater = ytVideos.length
    ? `<section class="rv-card" data-rv-yt-box style="margin-bottom:14px">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:10px">
          <h3 style="margin:0">▶ ${isEn ? "YouTube Real-World Reference Theater" : "Rạp video tham chiếu thực tế (YouTube)"}</h3>
          <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
            ${ytVideos
              .map((v, i) => {
                const role = isEn ? v.roleEn : v.role;
                const title = isEn ? v.titleEn : v.title;
                return `<button type="button" class="rv-pill${i === 0 ? " rv-pill--accent" : ""}" aria-pressed="${i === 0 ? "true" : "false"}" data-rv-yt-id="${h(v.videoId)}" data-rv-yt-url="${h(v.url)}" data-rv-yt-title="${h(title)}" data-rv-yt-author="${h(v.author)}" data-rv-yt-note="${h(`${title} — ${v.author} (${role})`)}">▶ ${h(role)}</button>`;
              })
              .join("")}
            <a class="rv-pill" data-rv-yt-link href="${h(ytVideos[0]!.url)}" target="_blank" rel="noopener noreferrer">${isEn ? "Open on YouTube ↗" : "Mở trên YouTube ↗"}</a>
          </div>
        </div>
        ${renderYouTubePosterFacade(
          ytVideos[0]!.videoId,
          isEn ? ytVideos[0]!.titleEn : ytVideos[0]!.title,
          ytVideos[0]!.author,
          ytVideos[0]!.url,
          lang,
        )}
        <p class="rv-muted" data-rv-yt-caption style="margin:8px 0 0;font-size:12px">${h(`${isEn ? ytVideos[0]!.titleEn : ytVideos[0]!.title} — ${ytVideos[0]!.author} (${isEn ? ytVideos[0]!.roleEn : ytVideos[0]!.role})`)}</p>
      </section>`
    : "";
  const realClips = media?.realVideos ?? [];
  const realTheater = realClips.length
    ? `<section class="rv-card" style="margin-bottom:14px">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:10px">
          <h3 style="margin:0">★ ${isEn ? `Real Build Proof (${h(profile.realBuildStars)}) · 3D Assembly &amp; Workshop Clips` : `Bằng chứng làm thật (${h(profile.realBuildStars)}) · Video lắp ghép &amp; nhà xưởng 3D`}</h3>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            ${realClips
              .map(
                (clip, i) =>
                  `<button type="button" class="rv-pill${i === 0 ? " rv-pill--accent" : ""}" aria-pressed="${i === 0 ? "true" : "false"}" data-rv-real-vid="${h(clip.url)}" data-rv-real-note="${h(clip.note)}">▶ ${h(clip.label)}</button>`,
              )
              .join("")}
          </div>
        </div>
        <div style="background:#050a14;border:1px solid var(--hair);border-radius:var(--radius-sm);overflow:hidden">
          <video data-rv-real-player src="${h(realClips[0]!.url)}" controls playsinline muted loop style="width:100%;max-height:460px;display:block;object-fit:contain"></video>
        </div>
        <p class="rv-muted" data-rv-real-caption style="margin:8px 0 0;font-size:12px">${h(realClips[0]!.note)}</p>
      </section>`
    : "";
  const tourSteps = tourTabsFor(profile);
  const fullReviewPills = tourSteps
    .map(
      (tab, i) =>
        `<button type="button" class="rv-pill" data-rv-tour-jump="${i}">${i + 1}. ${h(tabLabel(tab, lang))}</button>`,
    )
    .join("");
  const fullWalkthroughCard = `<section class="rv-card rv-tour-hero" style="margin-bottom:14px">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
      <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
        <button type="button" class="btn btn-primary" data-rv-action="tour-start" style="display:inline-flex;align-items:center;gap:8px;padding:8px 14px;font-weight:600">
          <span aria-hidden="true" style="font-size:14px">▶</span> ${h(isEn ? "Play Full Project Review" : "Chạy Video Review qua toàn bộ mục")}
        </button>
      </div>
    </div>
    <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:10px" aria-label="${h(isEn ? "Full project review chapters" : "Các chương review dự án")}">${fullReviewPills}</div>
  </section>`;
  return `${fullWalkthroughCard}${ytTheater}${realTheater}<div class="rv-video-layout">
    <div class="rv-player" data-rv-player data-playing="false">
      <div class="rv-bars">${bars}</div>
      <div class="rv-player-head"><strong>@${h(profile.owner)}</strong><span>${h(profile.title)}</span></div>
      <div class="rv-player-stage" data-rv-stage>${first ? renderChapterStage(profile, first, 0, chapters.length) : ""}</div>
      <button type="button" class="rv-bigplay" data-rv-action="play" aria-label="${isEn ? "Play" : "Phát"}">▶</button>
      <div class="rv-rail-actions">
        <button type="button" data-rv-action="star-real"><span>★</span><small>${isEn ? "Real builds" : "Làm thật"} ${h(profile.realBuildStars)}</small></button>
        <button type="button" data-rv-action="fork-proxy"><span>⑂</span><small>Fork</small></button>
        <button type="button" data-rv-action="release"><span>↓</span><small>${isEn ? "Bundle" : "Gói xưởng"}</small></button>
        <button type="button" data-rv-action="open-chapter-tab"><span>↗</span><small>${isEn ? "Open tab" : "Mở tab này"}</small></button>
      </div>
      <div class="rv-player-controls">
        <button type="button" class="rv-ctl" data-rv-action="prev">${isEn ? "← Prev" : "← Trước"}</button>
        <button type="button" class="rv-ctl rv-ctl--play" data-rv-action="play" aria-label="${isEn ? "Play" : "Phát"}">▶</button>
        <button type="button" class="rv-ctl" data-rv-action="next">${isEn ? "Next →" : "Tiếp →"}</button>
      </div>
    </div>
    <div class="rv-videos"><h3>${isEn ? "Community Videos" : "Video từ cộng đồng"}</h3>${videos || `<p class="rv-muted">${isEn ? "No videos yet." : "Chưa có video."}</p>`}<div data-rv-video-feedback class="rv-muted" role="status" aria-live="polite"></div></div>
  </div>`;
}

function renderPane(
  tab: MachineTabId,
  profile: MachineProfile,
  repo: AnythingRepositoryView,
  ctx: RepoViewContext,
  mode: ManufacturingMode | undefined,
  chapters: WalkthroughChapter[],
  lang: "vi" | "en",
): string {
  switch (tab) {
    case "overview":
      return renderOverview(profile, repo, lang);
    case "code":
      return renderArclWorkbenchHtml(profile, lang);
    case "principle":
      return renderPrinciple(profile, lang);
    case "calc":
      return renderCalc(profile, lang);
    case "2d":
    case "3d":
      return renderCad(profile, tab, ctx.params, lang);
    case "sim":
      return renderSim(profile, lang);
    case "electrical":
      return renderElectrical(profile, lang);
    case "control":
      return renderControl(profile, lang);
    case "ai":
      return renderAi(profile, lang);
    case "chem":
      return renderChem(profile, lang);
    case "manufacturing":
      return renderManufacturing(profile, mode, lang);
    case "video":
      return renderVideo(profile, chapters, lang);
  }
}

function renderRail(profile: MachineProfile, lang: "vi" | "en"): string {
  const isEn = lang === "en";
  const actions = profile.githubActions
    .map((action) => `<li>${statusPill(action.status, lang)}<div><strong>${h(action.name)}</strong><small>${h(action.detail)}</small></div></li>`)
    .join("");
  const builds = profile.realBuilds
    .map(
      (build) =>
        `<li><strong>${h(build.maker)}</strong>${build.verifiedShop ? ` <span class="rv-verified">${isEn ? "✓ verified shop" : "✓ xưởng xác thực"}</span>` : ""}<small>${h(build.location)} · ${h(build.date)} · ${h(formatCostM(build.actualCostM, lang))} · ${"★".repeat(Math.max(0, Math.min(5, Math.round(build.rating))))}</small><p>${h(build.note)}</p></li>`,
    )
    .join("");
  const suggestions = profile.qaSuggestions
    .map((item, index) => `<button type="button" class="rv-chip" data-rv-qa="${index}">${h(item.q)}</button>`)
    .join("");
  const attachCount = getSavedAttachmentsCount(profile.slug);
  const attachBadgeHtml = attachCount > 0
    ? ` <span class="rv-attach-count" data-rv-attach-count style="display:inline-flex;align-items:center;justify-content:center;min-width:18px;height:18px;padding:0 5px;border-radius:999px;background:var(--primary);color:#fff;font-size:10px;font-weight:700;margin-left:4px">${attachCount}</span>`
    : "";
  const kgPillsHtml = renderKnowledgePillsHtml(profile.slug, lang);
  const kgBlockHtml = kgPillsHtml
    ? `<div class="rv-rail-kg"><span class="rv-rail-kg-title">${isEn ? "KNOWLEDGE GRAPH" : "ĐỒ THỊ TRI THỨC"}</span>${kgPillsHtml}</div>`
    : "";
  const checksPass = profile.githubActions.filter((a) => a.status === "pass").length;
  const checksTotal = profile.githubActions.length;
  const lawTag = profile.law.required ? (isEn ? " · Inspection" : " · Kiểm định") : "";
  return `<aside class="rv-rail" aria-label="${isEn ? "Quick overview" : "Tổng quan nhanh"}">
    <section class="rv-railcard rv-railcard--sources">
      <div data-rv-unified-sources-host>${renderUnifiedSourcesMiniStripHtml(profile.slug, lang)}</div>
    </section>
    <section class="rv-railcard rv-railcard--specs"><h3>${isEn ? "Key Specs" : "Thông số chính"}</h3>${specTable([
      [isEn ? "Envelope" : "Kích thước bao", profile.envelope],
      [isEn ? "Mass" : "Khối lượng", `${profile.massKg} kg`],
      [isEn ? "Est. Cost" : "Chi phí ước tính", formatCostM(profile.estCostM, lang)],
      [isEn ? "Type" : "Hệ máy", formatMachineType(profile.machineType, lang)],
    ])}</section>
    <section class="rv-railcard rv-railcard--stack phys-stack-rail"><h3>${isEn ? "Physics & Knowledge Graph" : "Vật lý & Tri thức"}</h3>
      <div class="rv-rail-stack-bar">${renderPhysicsStackBarHtml(profile.slug, lang)}</div>
      ${kgBlockHtml}
      <button type="button" class="rv-rail-attach-link phys-attach-btn" data-rv-action="open-attach">+ ${isEn ? "Attach MATLAB / ROS2&nbsp;→" : "Gắn MATLAB / ROS2&nbsp;→"}${attachBadgeHtml}</button>
    </section>
    <details class="rv-rail-details">
      <summary>✓ ${isEn ? "Verified Checks &amp; Compliance" : "Kiểm định &amp; Tự kiểm"} <span class="rv-rail-summary-meta">${checksPass}/${checksTotal}${lawTag}</span> <span class="rv-rail-caret" aria-hidden="true">▾</span></summary>
      <div class="rv-rail-details-body">
        <div class="rv-rail-subblock">
          <h4>${isEn ? "Automated Checks (Actions)" : "Actions tự kiểm"}</h4>
          <ul class="rv-actions">${actions}</ul>
        </div>
        <div class="rv-rail-subblock${profile.law.required ? " rv-railcard--law" : ""}">
          <h4>${isEn ? "Compliance & Inspection" : "Luật kiểm định"}</h4>
          <span class="rv-law-badge${profile.law.required ? " is-required" : ""}">${h(profile.law.badge)}</span>
          <p class="rv-muted">${h(profile.law.lawRef)}</p>
          <p>${h(profile.law.summary)}</p>
        </div>
      </div>
    </details>
    <details class="rv-rail-details">
      <summary>${isEn ? "Real Builds &amp; Ask Archee" : "Làm thật &amp; Hỏi Archee"} <span class="rv-real">★ ${h(profile.realBuildStars)}</span> <span class="rv-rail-caret" aria-hidden="true">▾</span></summary>
      <div class="rv-rail-details-body">
        ${builds ? `<ul class="rv-builds">${builds}</ul>` : `<p class="rv-muted">${isEn ? "No verified builds submitted yet." : "Chưa có báo cáo làm thật."}</p>`}
        <section class="rv-qa">
          <div class="rv-qa-answer" data-rv-qa-answer role="status" aria-live="polite"></div>
          <div class="rv-chips">${suggestions}</div>
          <form class="rv-qa-form" data-rv-qa-form><input type="text" name="q" placeholder="${isEn ? "Ask Archee about this machine..." : "Hỏi Archee về cỗ máy này..."}" aria-label="${isEn ? "Ask Archee about this machine" : "Hỏi Archee về cỗ máy này"}" /><button type="submit" class="btn btn-sm">${isEn ? "Ask" : "Hỏi"}</button></form>
        </section>
      </div>
    </details>
  </aside>`;
}

export function renderRepoView(main: HTMLElement, ctx: RepoViewContext): void {
  disposeRepoView(ctx);
  const repo = ctx.detail;
  const lang = readUiLang();
  const isEn = lang === "en";
  if (!repo) {
    main.innerHTML = `<div class="empty-state" role="status">${isEn ? "Loading repository…" : "Đang tải kho thiết kế…"}</div>`;
    return;
  }
  const profile = resolveMachineProfileForRepo(repo);
  const headerMedia = getRealMachineMedia(profile.slug);
  const sealDigest = computeProjectSealDigest(profile, headerMedia);
  const sealTooltip = `${isEn ? "Merkle Root" : "Gốc Merkle"}: ${sealDigest.merkleRoot} · ${sealDigest.gate6Label}`;
  let activeRole: WorkspaceRoleId = readWorkspaceRole();
  const displayTitle = isEn && headerMedia?.enTitle ? headerMedia.enTitle : repo.title;
  const displaySummary = isEn && headerMedia?.enSummary ? headerMedia.enSummary : repo.summary;
  const chapters = buildWalkthroughChapters(profile, lang);
  let activeSection: CollabSection = initialSection();
  let activeTab = initialTab(profile, ctx.tab);
  let mode = recommendedMode(profile);

  const collabCounts = getCollabCounts(profile.slug, profile);
  const sectionItems: Array<{
    id: CollabSection;
    label: string;
    iconHtml?: string;
    badgeHtml?: string;
  }> = [
    { id: "machine", label: lang === "en" ? "Machine" : "Cỗ máy", iconHtml: ghIcon("code", 14) },
    {
      id: "issues",
      label: "Issues",
      iconHtml: ghIcon("issueOpen", 14),
      badgeHtml: `<span class="repo-section-count${collabCounts.issues > 0 ? " repo-section-count--open" : ""}">${collabCounts.issues}</span>`,
    },
    {
      id: "pulls",
      label: "Pull Requests",
      iconHtml: ghIcon("prOpen", 14),
      badgeHtml: `<span class="repo-section-count">${collabCounts.prs}</span>`,
    },
    {
      id: "actions",
      label: "Actions",
      badgeHtml: `<span class="repo-section-count repo-section-count--pass"><span class="repo-section-dot" aria-hidden="true"></span>✓ ${collabCounts.checksPass}/${collabCounts.checksTotal}</span>`,
    },
    {
      id: "releases",
      label: "Releases",
      badgeHtml: `<span class="repo-section-count repo-section-count--tag">${h(collabCounts.releaseTag)}</span>`,
    },
  ];

  const sectionButtons = sectionItems
    .map(
      (item) =>
        `<button type="button" role="tab" class="repo-section-tab${item.id === activeSection ? " is-active" : ""}" data-rv-section="${item.id}" aria-selected="${item.id === activeSection}">${item.iconHtml ?? ""}<span>${h(item.label)}</span>${item.badgeHtml ?? ""}</button>`,
    )
    .join("");

  const hasFlow = machineHasFlowStreams(profile.slug);
  const tabButtons = profile.tabs
    .map((tab) => {
      const label = tabLabel(tab, lang, hasFlow);
      const icon = tab === "video" ? "▶ " : "";
      return `<button type="button" role="tab" class="rv-tab rv-tab--${tab}${tab === activeTab ? " is-active" : ""}" data-rv-tab="${tab}" aria-selected="${tab === activeTab}">${icon}${h(label)}</button>`;
    })
    .join("");
  const panes = profile.tabs
    .map(
      (tab) =>
        `<section class="rv-pane" role="tabpanel" data-rv-pane="${tab}" aria-label="${h(tabLabel(tab, lang, hasFlow))}"${tab === activeTab ? "" : " hidden"}>${renderPane(tab, profile, repo, ctx, mode, chapters, lang)}</section>`,
    )
    .join("");
  const initialCollabHtml =
    activeSection === "machine" ? "" : renderCollabSectionHtml(activeSection, profile);

  const has3dCap = profile.tabs.includes("3d");
  const modeMetaLabel = has3dCap
    ? (canExportStep(profile.slug) ? "3D · STEP" : "3D")
    : (isEn ? "2D-Only" : "Chỉ 2D");
  const modeMetaTitle = has3dCap
    ? (canExportStep(profile.slug) ? (isEn ? "Interactive 3D assembly with STEP AP214 export" : "Mô hình 3D tương tác, hỗ trợ xuất STEP AP214") : (isEn ? "Interactive 3D assembly" : "Mô hình 3D tương tác"))
    : (isEn ? "This drawing has only 1 projection / broken section view (no guessed 3D geometry)." : "Bản vẽ gốc chỉ có 1 hình chiếu / hình cắt cục bộ (không tự đoán khối 3D).");
  const builtMetaLabel = profile.realBuildStars > 0
    ? `✓ ${isEn ? "Built" : "Đã làm thật"}`
    : (isEn ? "○ Digital" : "○ Thiết kế số");

  main.innerHTML = `<div class="rv-root">
    <div class="repo-crumb"><a href="/explore" data-nav="explore">${lang === "en" ? "← Explore" : "← Khám phá"}</a><span>/</span><span class="repo-owner-inline">${renderAvatarHtml(repo.owner, "xs")}<span>@${h(repo.owner)}</span></span><span>/</span><strong>${h(repo.slug)}</strong></div>
    <section class="repo-header rv-header"><div class="rv-header-main">
      <h1>${h(displayTitle)}</h1><p class="repo-desc">${h(displaySummary)}</p>
      <div class="rv-meta-whisper" aria-label="${isEn ? "Project metadata" : "Thông tin dự án"}">
        <span class="rv-meta-item${!has3dCap ? " rv-pill-2d-only" : ""}" title="${h(modeMetaTitle)}">${h(modeMetaLabel)}</span>
        <span class="rv-meta-sep" aria-hidden="true">·</span>
        <span class="rv-meta-item rv-meta-item--built" title="${profile.realBuildStars > 0 ? (lang === "en" ? "Verified physical builds completed" : "Đã gia công & lắp chạy thật") : (lang === "en" ? "Digital design only" : "Mới ở mức thiết kế số")}">${h(builtMetaLabel)}</span>
        <span class="rv-meta-sep" aria-hidden="true">·</span>
        <span class="rv-meta-item rv-seal-pill" data-rv-seal-pill title="${h(sealTooltip)}">🔒 Seal ${h(sealDigest.shortHash)}</span>
        <span class="rv-meta-sep" aria-hidden="true">·</span>
        <span class="rv-meta-item">${h(repo.license)}</span>
        ${profile.law.required ? `<span class="rv-meta-sep" aria-hidden="true">·</span><span class="rv-meta-item rv-pill-law" title="${h(profile.law.lawRef)}">⚠ ${lang === "en" ? "Inspection" : "Kiểm định"}</span>` : ""}
      </div></div>
      <div class="repo-header-actions">
        ${renderRoleSwitcherHtml(activeRole, lang)}
        <button type="button" class="btn btn-sm rv-btn-unify" data-rv-action="open-intake" title="${isEn ? "Unify scattered links (GrabCAD, GitHub, YouTube, Paper, MATLAB) into this project" : "Gom các link lẻ tẻ trên internet (GrabCAD, GitHub, YouTube, Paper, MATLAB) vào dự án này"}">+ ${isEn ? "Unify Link" : "Gom link"}</button>
        <button type="button" class="btn btn-sm" data-action="fork" title="${lang === "en" ? "Copy this machine into your workspace to modify parameters and regenerate drawings" : "Lấy bản thiết kế này về dự án của bạn để đổi kích thước, công suất và xuất lại bản vẽ"}">⑂ ${lang === "en" ? "Copy &amp; Customize" : "Lấy về sửa tiếp"}</button>
        <button type="button" class="btn btn-sm" data-rv-action="release" aria-expanded="false" title="${headerMedia ? (lang === "en" ? `Open Reuse & Export Pack: ${profile.tabs.includes("3d") ? "3D STL, " : ""}BOM CSV, .arcl source, .archee.json, and 2D PDF/DWG` : `Mở Gói tái sử dụng & xuất tệp: ${profile.tabs.includes("3d") ? "3D STL, " : ""}BOM CSV, mã .arcl, .archee.json & bản vẽ 2D`) : (lang === "en" ? "Open Reuse & Export Pack: BOM CSV, project manifest & shop quote" : "Mở Gói tái sử dụng & xuất tệp: BOM CSV, manifest dự án & báo giá xưởng")}">↓ ${lang === "en" ? "Pack" : "Gói tệp"}</button>
      </div></section>
    <div data-rv-role-banner-host class="rv-role-banner-host" hidden>${getRoleQuickBannerHtml(activeRole, profile, lang)}</div>
    <div data-role="fork-feedback" role="status" aria-live="polite"></div>
    <div data-rv-release-feedback class="rv-muted" role="status" aria-live="polite"></div>
    ${renderReuseExportPanel(profile, lang, Boolean(headerMedia))}
    <nav class="repo-section-nav" role="tablist" aria-label="${lang === "en" ? "Repository sections" : "Các khu vực của kho thiết kế"}">${sectionButtons}</nav>
    <div class="rv-section-panel" data-rv-section-panel="machine"${activeSection === "machine" ? "" : " hidden"}>
      ${renderShortClipPanel(profile, chapters, lang)}
      <div class="rv-tour-bar" data-rv-tour-bar hidden>
        <strong data-rv-tour-label style="font-family:var(--mono);color:var(--primary)">▶ Tour 1/6</strong>
        <span class="rv-muted" data-rv-tour-desc style="flex:1;min-width:140px">${isEn ? "Stepping through engineering tabs — pause anytime to inspect" : "Đang chạy qua từng mục thực tế — bấm dừng để thao tác trực tiếp"}</span>
        <button type="button" class="rv-pill" data-rv-action="tour-prev">${isEn ? "← Prev" : "← Trước"}</button>
        <button type="button" class="rv-pill rv-pill--accent" data-rv-action="tour-toggle">${isEn ? "❚❚ Pause" : "❚❚ Tạm dừng"}</button>
        <button type="button" class="rv-pill" data-rv-action="tour-next">${isEn ? "Next →" : "Tiếp →"}</button>
        <button type="button" class="rv-pill" data-rv-action="tour-stop">${isEn ? "✕ Close" : "✕ Thoát"}</button>
      </div>
      <nav class="rv-tabs" role="tablist" aria-label="${isEn ? "Machine tabs" : "Các tab cỗ máy"}">
        <button type="button" class="rv-tab-play" data-rv-action="clip-open" aria-label="${isEn ? `Play 25s project clip for ${profile.title}` : `Xem clip ngắn 25 giây giới thiệu ${profile.title}`}" title="${isEn ? `Play 25s Project Clip · ${profile.title}` : `Xem clip 25s · ${profile.title}`}">▶</button>
        ${tabButtons}
      </nav>
      <div class="rv-layout"><div class="rv-stage">${panes}</div>${renderRail(profile, lang)}</div>
    </div>
    <div class="rv-section-panel rv-collab-host" data-rv-section-panel="collab"${activeSection === "machine" ? " hidden" : ""}>${initialCollabHtml}</div>
  </div>`;

  bindFork(main, ctx);
  if (typeof main.addEventListener !== "function" || typeof main.querySelectorAll !== "function") return;
  viewCleanups.add(bindCommentsSection(main, profile));

  const q = <T extends Element = HTMLElement>(selector: string): T | null => main.querySelector<T>(selector);
  const qa = <T extends Element = HTMLElement>(selector: string): T[] => Array.from(main.querySelectorAll<T>(selector));

  /* ---------- short review clip overlay ---------- */
  const clipPanel = q<HTMLElement>("[data-rv-clip-panel]");
  const clipVideo = q<HTMLVideoElement>("[data-rv-clip-video]");
  const clipStage = q<HTMLElement>("[data-rv-clip-stage]");
  let clipReelIndex = 0;
  let clipReelTimer: ReturnType<typeof setInterval> | null = null;

  const stopClipReel = (): void => {
    if (clipReelTimer !== null) {
      clearInterval(clipReelTimer);
      clipReelTimer = null;
    }
  };
  viewCleanups.add(stopClipReel);

  const showClipChapter = (index: number): void => {
    if (!clipStage || chapters.length === 0) return;
    clipReelIndex = ((index % chapters.length) + chapters.length) % chapters.length;
    const chapter = chapters[clipReelIndex];
    if (!chapter) return;
    clipStage.innerHTML = renderChapterStage(profile, chapter, clipReelIndex, chapters.length);
    for (const dot of qa<HTMLButtonElement>("[data-rv-clip-dot]")) {
      const on = Number(dot.dataset.rvClipDot) === clipReelIndex;
      dot.classList.toggle("rv-pill--accent", on);
      dot.setAttribute("aria-pressed", String(on));
    }
  };

  const closeClip = (): void => {
    stopClipReel();
    if (clipVideo) {
      try {
        clipVideo.pause();
      } catch {
        // ignore pause errors in mock environments
      }
    }
    if (clipPanel) clipPanel.hidden = true;
  };

  const openClip = (): void => {
    if (activeSection !== "machine") setSection("machine");
    stopTour();
    if (clipPanel) clipPanel.hidden = false;
    if (clipVideo) {
      try {
        clipVideo.currentTime = 0;
        void clipVideo.play?.().catch(() => {});
      } catch {
        // ignore play errors in mock environments
      }
    } else if (clipStage && chapters.length > 1) {
      stopClipReel();
      showClipChapter(clipReelIndex);
      clipReelTimer = setInterval(() => {
        if (!main.isConnected || !clipPanel || clipPanel.hidden) {
          stopClipReel();
          return;
        }
        showClipChapter(clipReelIndex + 1);
      }, 3500);
    }
  };

  // Prevent hidden video from playing silently on initial render.
  if (clipPanel?.hidden && clipVideo) {
    try {
      clipVideo.pause();
    } catch {
      // ignore
    }
  }

  /* ---------- sections (2-tier GitHub-style collab shell) ---------- */
  let collabDispose: (() => void) | null = null;
  const disposeCollab = (): void => {
    if (collabDispose) {
      try {
        collabDispose();
      } catch {
        // ignore cleanup errors
      }
      collabDispose = null;
    }
  };
  viewCleanups.add(disposeCollab);

  const machinePanel = q<HTMLElement>('[data-rv-section-panel="machine"]');
  const collabPanel = q<HTMLElement>('[data-rv-section-panel="collab"]');

  if (activeSection !== "machine" && collabPanel) {
    collabDispose = bindCollabWorkspace(main, profile);
  }

  const setSection = (section: CollabSection): void => {
    if (!VALID_COLLAB_SECTIONS.has(section)) return;
    activeSection = section;
    for (const button of qa<HTMLButtonElement>("[data-rv-section]")) {
      const on = button.dataset.rvSection === section;
      button.classList.toggle("is-active", on);
      button.setAttribute("aria-selected", String(on));
    }
    disposeCollab();
    if (section === "machine") {
      if (collabPanel) {
        collabPanel.hidden = true;
        collabPanel.innerHTML = "";
      }
      if (machinePanel) machinePanel.hidden = false;
    } else {
      closeClip();
      pause();
      if (machinePanel) machinePanel.hidden = true;
      if (collabPanel) {
        collabPanel.innerHTML = renderCollabSectionHtml(section, profile);
        collabPanel.hidden = false;
        collabDispose = bindCollabWorkspace(main, profile);
      }
    }
    if (typeof window !== "undefined" && typeof window.history?.replaceState === "function" && window.location) {
      try {
        const url = new URL(window.location.href);
        url.searchParams.set("section", section);
        if (section === "machine") {
          url.searchParams.set("tab", activeTab);
        } else {
          url.searchParams.delete("tab");
        }
        window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
      } catch {
        // ignore invalid mock URLs in non-browser tests
      }
    }
  };

  /* ---------- tabs ---------- */
  const syncPdfFrames = (tab: MachineTabId): void => {
    const isCalcActive = tab === "calc";
    for (const iframe of qa<HTMLIFrameElement>(".rv-pdf-frame")) {
      const targetSrc = iframe.dataset.pdfSrc ?? "";
      if (isCalcActive) {
        if (targetSrc && iframe.getAttribute("src") !== targetSrc) iframe.setAttribute("src", targetSrc);
        iframe.style.display = "block";
      } else {
        if (iframe.getAttribute("src") !== "about:blank") iframe.setAttribute("src", "about:blank");
        iframe.style.display = "none";
      }
    }
  };
  syncPdfFrames(activeTab);

  const setTab = (tab: MachineTabId): void => {
    if (!profile.tabs.includes(tab)) return;
    if (activeSection !== "machine") setSection("machine");
    activeTab = tab;
    for (const button of qa<HTMLButtonElement>("[data-rv-tab]")) {
      const on = button.dataset.rvTab === tab;
      button.classList.toggle("is-active", on);
      button.setAttribute("aria-selected", String(on));
    }
    for (const pane of qa("[data-rv-pane]")) pane.hidden = pane.dataset.rvPane !== tab;
    syncPdfFrames(tab);
    if (tab !== "video") pause();
    if (typeof window !== "undefined" && typeof window.history?.replaceState === "function" && window.location) {
      try {
        const url = new URL(window.location.href);
        url.searchParams.set("tab", tab);
        window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
      } catch {
        // ignore invalid mock URLs in non-browser tests
      }
    }
  };

  /* ---------- walkthrough player ---------- */
  let chapterIndex = 0;
  let elapsed = 0;
  let playing = false;
  let timer: ReturnType<typeof setInterval> | null = null;
  let lastTick = 0;
  const player = q("[data-rv-player]");

  const paintBars = (): void => {
    qa("[data-rv-chapter] .rv-bar-fill").forEach((fill, index) => {
      const ratio = index < chapterIndex ? 1 : index > chapterIndex ? 0 : Math.min(1, elapsed / WALKTHROUGH_CHAPTER_MS);
      fill.style.width = `${(ratio * 100).toFixed(1)}%`;
    });
  };
  const paintPlayState = (): void => {
    player?.setAttribute("data-playing", String(playing));
    for (const button of qa<HTMLButtonElement>('[data-rv-player] [data-rv-action="play"]')) {
      button.textContent = playing ? "❚❚" : "▶";
      button.setAttribute("aria-label", playing ? (isEn ? "Pause" : "Tạm dừng") : (isEn ? "Play" : "Phát"));
    }
  };
  const showChapter = (index: number): void => {
    const chapter = chapters[index];
    const stage = q("[data-rv-stage]");
    if (!chapter || !stage) return;
    chapterIndex = index;
    elapsed = 0;
    stage.innerHTML = renderChapterStage(profile, chapter, index, chapters.length);
    paintBars();
  };
  const stopTimer = (): void => {
    if (timer !== null) clearInterval(timer);
    timer = null;
  };
  viewCleanups.add(stopTimer);
  const tick = (): void => {
    if (!main.isConnected) {
      stopTimer();
      return;
    }
    const now = performance.now();
    elapsed += now - lastTick;
    lastTick = now;
    if (elapsed >= WALKTHROUGH_CHAPTER_MS) {
      if (chapterIndex < chapters.length - 1) {
        showChapter(chapterIndex + 1);
      } else {
        elapsed = WALKTHROUGH_CHAPTER_MS;
        pause();
      }
    }
    paintBars();
  };
  function play(): void {
    if (chapters.length === 0) return;
    if (chapterIndex === chapters.length - 1 && elapsed >= WALKTHROUGH_CHAPTER_MS) showChapter(0);
    playing = true;
    lastTick = performance.now();
    stopTimer();
    timer = setInterval(tick, 50);
    paintPlayState();
  }
  function pause(): void {
    playing = false;
    stopTimer();
    paintPlayState();
  }
  paintBars();

  /* ---------- manufacturing ---------- */
  const setMode = (modeId: string): void => {
    const next = findMode(profile, modeId);
    const panel = q("[data-rv-mode-panel]");
    if (!next || !panel) return;
    mode = next;
    panel.innerHTML = renderManufacturingModePanel(profile, next, lang);
    for (const button of qa<HTMLButtonElement>("[data-rv-mode]")) {
      const on = button.dataset.rvMode === next.id;
      button.classList.toggle("is-active", on);
      button.setAttribute("aria-pressed", String(on));
    }
  };
  const setBomFilter = (filter: string): void => {
    for (const chip of qa<HTMLButtonElement>("[data-rv-bom-filter]")) chip.classList.toggle("is-active", chip.dataset.rvBomFilter === filter);
    for (const row of qa<HTMLTableRowElement>("[data-bom-source]")) row.hidden = filter !== "Tất cả" && row.dataset.bomSource !== filter;
  };
  const exportPanel = q<HTMLElement>("[data-rv-export-panel]");
  const exportStatus = q<HTMLElement>("[data-rv-export-status]");
  const exportToggleBtn = q<HTMLButtonElement>('[data-rv-action="release"]');
  const setExportPanelOpen = (open: boolean): void => {
    if (!exportPanel) return;
    exportPanel.hidden = !open;
    exportToggleBtn?.setAttribute("aria-expanded", String(open));
  };
  const setExportFeedback = (msg: string): void => {
    if (exportStatus) exportStatus.textContent = msg;
    const feedback = q("[data-rv-release-feedback]");
    if (feedback) feedback.textContent = msg;
  };
  const release = (): void => {
    const bundle = buildReleaseBundle(profile, mode, repo.version);
    const ok = downloadText(`${profile.slug}-goi-dua-xuong.json`, JSON.stringify(bundle, null, 2), "application/json");
    setExportFeedback(
      ok
        ? isEn
          ? `Downloaded release bundle (${mode?.label ?? "default option"}, ${profile.bom.length} BOM lines).`
          : `Đã tải gói đưa xưởng (${mode?.label ?? "phương án mặc định"}, ${profile.bom.length} dòng BOM).`
        : isEn
          ? "File download is not supported by this browser."
          : "Trình duyệt không hỗ trợ tải tệp.",
    );
  };
  const quote = (): void => {
    const feedback = q("[data-rv-quote-feedback]");
    const request = {
      format: "archee-anything/quote-request@1",
      repo: `${profile.owner}/${profile.slug}`,
      title: profile.title,
      mode: mode ? { id: mode.id, label: mode.label, requirement: mode.requirement, lead_days: mode.leadDays } : null,
      envelope: profile.envelope,
      bom: profile.bom,
      workshops: profile.manufacturing.workshops.map((shop) => shop.name),
      created_at: new Date().toISOString(),
    };
    const ok = downloadText(`${profile.slug}-yeu-cau-bao-gia.json`, JSON.stringify(request, null, 2), "application/json");
    if (feedback) {
      feedback.textContent = ok
        ? isEn
          ? "Quote request bundle generated. Share this file with a workshop to receive real pricing."
          : "Đã tạo gói yêu cầu báo giá. Gửi tệp này cho xưởng để nhận giá thật."
        : isEn
          ? "File download is not supported by this browser."
          : "Trình duyệt không hỗ trợ tải tệp.";
    }
  };

  /* ---------- CAD ---------- */
  const applyCadZoom = (cad: Element, zoom: number, panX?: number, panY?: number): void => {
    const svgBox = cad.querySelector<HTMLElement>(".rv-cad-svg");
    if (!svgBox) return;
    const clamped = Math.max(0.5, Math.min(6, zoom));
    const px = panX !== undefined ? panX : Number(svgBox.dataset.rvPanX ?? "0") || 0;
    const py = panY !== undefined ? panY : Number(svgBox.dataset.rvPanY ?? "0") || 0;
    svgBox.dataset.rvZoom = clamped.toFixed(3);
    svgBox.dataset.rvPanX = px.toFixed(1);
    svgBox.dataset.rvPanY = py.toFixed(1);
    svgBox.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) scale(${clamped.toFixed(3)})`;
    const zoomLabel = cad.querySelector<HTMLElement>("[data-rv-zoom-label]");
    if (zoomLabel) zoomLabel.textContent = `${Math.round(clamped * 100)}%`;
  };

  const cadAction = (action: string, target: HTMLElement): void => {
    const cad = target.closest<HTMLElement>("[data-rv-cad]");
    if (!cad) return;
    const svgBox = cad.querySelector<HTMLElement>(".rv-cad-svg");
    if (action === "zoom-in" || action === "zoom-out" || action === "zoom-reset") {
      if (!svgBox) return;
      if (action === "zoom-reset") {
        applyCadZoom(cad, 1, 0, 0);
      } else {
        const current = Number(svgBox.dataset.rvZoom ?? "1");
        const next = current * (action === "zoom-in" ? 1.25 : 0.8);
        applyCadZoom(cad, next);
      }
    } else if (action === "toggle-grid") {
      const off = cad.classList.toggle("rv-cad--nogrid");
      target.setAttribute("aria-pressed", String(!off));
    } else if (action === "toggle-lines") {
      const on = cad.classList.toggle("rv-cad--lines");
      target.setAttribute("aria-pressed", String(on));
    } else if (action === "export-cad") {
      const kind = cad.dataset.rvCad === "2d" ? "2d" : "3d";
      const feedback = cad.nextElementSibling instanceof HTMLElement ? cad.nextElementSibling : null;
      const ok = downloadText(
        `${profile.slug}-${kind}-minh-hoa.svg`,
        renderMachineBlueprintSvg(profile.slug, profile.machineType, kind),
        "image/svg+xml",
      );
      if (feedback) {
        feedback.textContent = ok
          ? isEn
            ? `No raw ${kind === "2d" ? "DXF" : "STEP"} archive is attached to this repo yet. Downloaded generated SVG preview instead.`
            : `Kho này chưa lưu tệp ${kind === "2d" ? "DXF" : "STEP"}. Đã tải sơ đồ SVG minh họa thay thế.`
          : isEn
            ? "File download is not supported by this browser."
            : "Trình duyệt không hỗ trợ tải tệp.";
      }
    }
  };

  /* ---------- Q&A ---------- */
  const answer = (text: string): void => {
    const box = q("[data-rv-qa-answer]");
    if (box) box.innerHTML = `<strong>Archee:</strong> ${h(text)}`;
  };

  const tourSteps = tourTabsFor(profile);
  let tourIndex = 0;
  let tourActive = false;
  let tourPaused = false;
  let tourTimer: ReturnType<typeof setTimeout> | null = null;
  const tourBar = q<HTMLElement>("[data-rv-tour-bar]");
  const tourLabel = q<HTMLElement>("[data-rv-tour-label]");
  const tourDesc = q<HTMLElement>("[data-rv-tour-desc]");
  const tourToggleBtn = q<HTMLButtonElement>('[data-rv-action="tour-toggle"]');

  const clearTourTimer = (): void => {
    if (tourTimer !== null) {
      clearTimeout(tourTimer);
      tourTimer = null;
    }
  };

  const stopTour = (): void => {
    clearTourTimer();
    tourActive = false;
    tourPaused = false;
    if (tourBar) tourBar.hidden = true;
  };

  const goTourStep = (index: number): void => {
    if (tourSteps.length === 0) return;
    clearTourTimer();
    tourIndex = ((index % tourSteps.length) + tourSteps.length) % tourSteps.length;
    tourActive = true;
    const targetTab = tourSteps[tourIndex]!;
    setTab(targetTab);
    if (tourBar) tourBar.hidden = false;
    if (tourLabel) {
      const elapsedSec = tourSteps
        .slice(0, tourIndex)
        .reduce((sum, t) => sum + (t === "3d" ? 6 : 4), 0);
      const totalSec = tourSteps.reduce((sum, t) => sum + (t === "3d" ? 6 : 4), 0);
      const fmt = (sec: number): string => `0:${String(sec).padStart(2, "0")}`;
      tourLabel.textContent = `▶ ${fmt(elapsedSec)} / ${fmt(totalSec)} · ${tabLabel(targetTab, lang)}`;
    }
    if (tourDesc) {
      tourDesc.textContent =
        targetTab === "3d"
          ? isEn
            ? "Playing real-world 3D assembly sequence 1→8..."
            : "Đang tự chạy trình tự lắp ráp 3D thực tế 1→8..."
          : targetTab === "principle"
            ? isEn
              ? "TCVN 15 kinematic diagram running at actual gear ratio"
              : "Sơ đồ động TCVN 15 đang chạy theo tỉ số truyền thực"
            : isEn
              ? "Pause anytime to zoom, inspect, or interact directly"
              : "Tạm dừng bất cứ lúc nào để zoom/đo/tương tác trực tiếp";
    }
    if (tourToggleBtn) tourToggleBtn.textContent = tourPaused ? (isEn ? "▶ Resume" : "▶ Tiếp tục") : (isEn ? "❚❚ Pause" : "❚❚ Tạm dừng");

    if (targetTab === "3d") {
      const asmPlay = q<HTMLButtonElement>("[data-rv-asm-play]");
      if (asmPlay && asmPlay.textContent?.includes("▶")) {
        asmPlay.click();
      }
    }

    if (!tourPaused) {
      const durationMs = targetTab === "3d" ? 6500 : 4200;
      tourTimer = setTimeout(() => {
        if (!tourActive || tourPaused) return;
        if (tourIndex + 1 >= tourSteps.length) {
          stopTour();
        } else {
          goTourStep(tourIndex + 1);
        }
      }, durationMs);
    }
  };
  viewCleanups.add(clearTourTimer);

  const onClick = (event: Event): void => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const sectionButton = target.closest<HTMLElement>("[data-rv-section]");
    if (sectionButton?.dataset.rvSection) {
      setSection(sectionButton.dataset.rvSection as CollabSection);
      return;
    }
    const roleBtn = target.closest<HTMLButtonElement>("[data-archee-role-btn]");
    if (roleBtn?.dataset.archeeRoleBtn) {
      const nextRole = roleBtn.dataset.archeeRoleBtn as WorkspaceRoleId;
      activeRole = nextRole;
      writeWorkspaceRole(nextRole);
      for (const btn of qa<HTMLButtonElement>("[data-archee-role-btn]")) {
        const on = btn.dataset.archeeRoleBtn === nextRole;
        btn.classList.toggle("is-active", on);
        btn.setAttribute("aria-pressed", String(on));
      }
      const bannerHost = q<HTMLElement>("[data-rv-role-banner-host]");
      if (bannerHost) {
        bannerHost.innerHTML = getRoleQuickBannerHtml(nextRole, profile, lang);
        bannerHost.hidden = false;
      }
      const roleMeta = WORKSPACE_ROLES.find((r) => r.id === nextRole);
      if (roleMeta && profile.tabs.includes(roleMeta.preferredTab)) {
        setTab(roleMeta.preferredTab);
      }
      return;
    }
    const kgBtn = target.closest<HTMLElement>("[data-kg-entity]");
    if (kgBtn?.dataset.kgEntity) {
      openKnowledgeGraphDrawer(kgBtn.dataset.kgEntity, profile.slug, lang, (href) => {
        if (typeof window !== "undefined") {
          window.history.pushState({}, "", href);
          window.dispatchEvent(new PopStateEvent("popstate"));
        }
      });
      return;
    }
    if (target.closest('[data-action="download-bundle"]')) {
      release();
      return;
    }
    const tabButton = target.closest<HTMLElement>("[data-rv-tab]");
    if (tabButton?.dataset.rvTab) {
      setTab(tabButton.dataset.rvTab as MachineTabId);
      return;
    }
    const resolveFallbackTab = (wanted: MachineTabId): MachineTabId => {
      if (profile.tabs.includes(wanted)) return wanted;
      const fallbacks: Partial<Record<MachineTabId, MachineTabId[]>> = {
        sim: ["calc", "3d", "manufacturing", "overview"],
        calc: ["principle", "3d", "manufacturing", "overview"],
        video: ["3d", "principle", "overview"],
        chem: ["manufacturing", "calc", "overview"],
        ai: ["sim", "calc", "3d", "overview"],
        control: ["electrical", "sim", "overview"],
        electrical: ["principle", "calc", "overview"],
        "2d": ["3d", "principle", "overview"],
        "3d": ["2d", "principle", "overview"],
        principle: ["overview", "3d", "calc"],
        manufacturing: ["calc", "3d", "overview"],
      };
      for (const candidate of fallbacks[wanted] ?? []) {
        if (profile.tabs.includes(candidate)) return candidate;
      }
      return profile.tabs[0] ?? "overview";
    };
    const jumpLensBtn = target.closest<HTMLElement>("[data-jump-lens]");
    if (jumpLensBtn?.dataset.jumpLens) {
      const lens = jumpLensBtn.dataset.jumpLens as PhysicsLensId;
      if (profile.tabs.includes("sim")) {
        setTab("sim");
        const simPane = main.querySelector<HTMLElement>('[data-rv-pane="sim"]');
        const lensBtn = simPane?.querySelector<HTMLButtonElement>(`[data-phys-lens="${lens}"]`);
        lensBtn?.click();
        simPane?.scrollIntoView?.({ behavior: "smooth", block: "start" });
      } else {
        const fallbackTab = resolveFallbackTab("sim");
        setTab(fallbackTab);
        main.querySelector(`[data-rv-pane="${fallbackTab}"]`)?.scrollIntoView?.({ behavior: "smooth", block: "start" });
      }
      return;
    }
    const mfgSubBtn = target.closest<HTMLButtonElement>("[data-rv-mfg-sub]");
    if (mfgSubBtn?.dataset.rvMfgSub) {
      const chosen = mfgSubBtn.dataset.rvMfgSub;
      if (!profile.tabs.includes("manufacturing")) {
        const fallbackTab = resolveFallbackTab("manufacturing");
        setTab(fallbackTab);
        main.querySelector(`[data-rv-pane="${fallbackTab}"]`)?.scrollIntoView?.({ behavior: "smooth", block: "start" });
        return;
      }
      const mfgPane = main.querySelector<HTMLElement>('[data-rv-pane="manufacturing"]');
      if (mfgPane) {
        const subButtons = [...mfgPane.querySelectorAll<HTMLButtonElement>("[data-rv-mfg-sub]")];
        for (const btn of subButtons) {
          const on = btn.dataset.rvMfgSub === chosen;
          btn.classList.toggle("rv-pill--accent", on);
          btn.setAttribute("aria-pressed", String(on));
        }
        const dfmPanel = mfgPane.querySelector<HTMLElement>('[data-rv-mfg-panel="dfm"]');
        const matPanel = mfgPane.querySelector<HTMLElement>('[data-rv-mfg-panel="materials"]');
        if (chosen === "materials") {
          if (dfmPanel) dfmPanel.hidden = true;
          if (matPanel) matPanel.hidden = false;
        } else {
          if (dfmPanel) dfmPanel.hidden = false;
          if (matPanel) matPanel.hidden = true;
        }
      }
      return;
    }
    const jumpTabBtn = target.closest<HTMLElement>("[data-rv-jump-tab]");
    if (jumpTabBtn?.dataset.rvJumpTab) {
      const nextTab = resolveFallbackTab(jumpTabBtn.dataset.rvJumpTab as MachineTabId);
      setTab(nextTab);
      main.querySelector(`[data-rv-pane="${nextTab}"]`)?.scrollIntoView?.({ behavior: "smooth", block: "start" });
      return;
    }
    const fabToggle = target.closest<HTMLElement>("[data-rv-fab-toggle]");
    if (fabToggle?.dataset.rvFabToggle) {
      const fabId = fabToggle.dataset.rvFabToggle;
      const cardEl = fabToggle.closest<HTMLElement>("[data-rv-fab-card]");
      const sheetEl = main.querySelector<HTMLElement>(`[data-rv-fab-sheet="${fabId}"]`);
      if (sheetEl) {
        const opening = Boolean(sheetEl.hidden);
        sheetEl.hidden = !opening;
        fabToggle.setAttribute("aria-expanded", String(opening));
        cardEl?.classList.toggle("is-open", opening);
      }
      return;
    }
    const paperToggle = target.closest<HTMLButtonElement>("[data-rv-2d-paper]");
    if (paperToggle) {
      const cad = paperToggle.closest<HTMLElement>("[data-rv-cad]");
      if (cad) {
        const isPaper = cad.classList.toggle("rv-cad--paper");
        cad.classList.toggle("rv-cad--dark-invert", !isPaper);
        paperToggle.setAttribute("aria-pressed", String(isPaper));
        paperToggle.textContent = isPaper ? "Paper" : "CAD Dark";
      }
      return;
    }
    const modeButton = target.closest<HTMLElement>("[data-rv-mode]");
    if (modeButton?.dataset.rvMode) {
      setMode(modeButton.dataset.rvMode);
      return;
    }
    const chip = target.closest<HTMLElement>("[data-rv-bom-filter]");
    if (chip?.dataset.rvBomFilter) {
      setBomFilter(chip.dataset.rvBomFilter);
      return;
    }
    const qaButton = target.closest<HTMLElement>("[data-rv-qa]");
    if (qaButton?.dataset.rvQa) {
      const item = profile.qaSuggestions[Number(qaButton.dataset.rvQa)];
      if (item) answer(item.a);
      return;
    }
    const bar = target.closest<HTMLElement>("[data-rv-chapter]");
    if (bar?.dataset.rvChapter) {
      showChapter(Number(bar.dataset.rvChapter));
      if (playing) lastTick = performance.now();
      return;
    }
    const clipDot = target.closest<HTMLElement>("[data-rv-clip-dot]");
    if (clipDot?.dataset.rvClipDot) {
      showClipChapter(Number(clipDot.dataset.rvClipDot));
      return;
    }
    const tourJump = target.closest<HTMLElement>("[data-rv-tour-jump]");
    if (tourJump?.dataset.rvTourJump) {
      closeClip();
      tourPaused = false;
      goTourStep(Number(tourJump.dataset.rvTourJump));
      return;
    }
    if (target.closest("[data-archee-intake-open]")) {
      openUniversalIntakeDrawer({
        slug: profile.slug,
        machineTitle: profile.title,
        lang,
        onChanged: () => {
          const stripHost = q<HTMLElement>("[data-rv-unified-sources-host]");
          if (stripHost) {
            stripHost.innerHTML = renderUnifiedSourcesMiniStripHtml(profile.slug, lang);
          }
        },
      });
      return;
    }
    const actionEl = target.closest<HTMLElement>("[data-rv-action]");
    const action = actionEl?.dataset.rvAction;
    if (!actionEl || !action) return;
    switch (action) {
      case "open-intake":
        openUniversalIntakeDrawer({
          slug: profile.slug,
          machineTitle: profile.title,
          lang,
          onChanged: () => {
            const stripHost = q<HTMLElement>("[data-rv-unified-sources-host]");
            if (stripHost) {
              stripHost.innerHTML = renderUnifiedSourcesMiniStripHtml(profile.slug, lang);
            }
          },
        });
        break;
      case "open-attach":
        openAttachDrawer(profile, lang);
        break;
      case "clip-open":
        if (clipPanel && !clipPanel.hidden) closeClip();
        else openClip();
        break;
      case "clip-close":
        closeClip();
        break;
      case "clip-to-tour":
        closeClip();
        tourPaused = false;
        goTourStep(0);
        break;
      case "tour-start":
        closeClip();
        tourPaused = false;
        goTourStep(0);
        break;
      case "tour-toggle":
        tourPaused = !tourPaused;
        if (tourPaused) {
          clearTourTimer();
          if (tourToggleBtn) tourToggleBtn.textContent = isEn ? "▶ Resume" : "▶ Tiếp tục";
        } else {
          goTourStep(tourIndex);
        }
        break;
      case "tour-prev":
        goTourStep(Math.max(0, tourIndex - 1));
        break;
      case "tour-next":
        goTourStep(Math.min(tourSteps.length - 1, tourIndex + 1));
        break;
      case "tour-stop":
        stopTour();
        break;
      case "watch":
        setTab("video");
        showChapter(0);
        play();
        player?.scrollIntoView?.({ behavior: "smooth", block: "nearest" });
        break;
      case "play":
        if (playing) pause();
        else play();
        break;
      case "prev":
        showChapter(Math.max(0, chapterIndex - 1));
        if (playing) lastTick = performance.now();
        break;
      case "next":
        showChapter(Math.min(chapters.length - 1, chapterIndex + 1));
        if (playing) lastTick = performance.now();
        break;
      case "open-chapter-tab": {
        const chapter = chapters[chapterIndex];
        if (chapter) setTab(chapter.tab);
        break;
      }
      case "fork-proxy":
        q<HTMLButtonElement>('[data-action="fork"]')?.click();
        break;
      case "star-real":
        pause();
        setTab(profile.tabs.includes("manufacturing") ? "manufacturing" : activeTab);
        answer(
          profile.realBuilds.length
            ? isEn
              ? `${profile.realBuildStars} verified builds reported for this machine. See details in the right rail.`
              : `${profile.realBuildStars} người đã làm thật cỗ máy này. Xem danh sách ở cột bên phải.`
            : isEn
              ? "No verified builds reported yet. Download the release bundle and be the first."
              : "Chưa có ai báo cáo đã làm thật. Tải gói đưa xưởng và trở thành người đầu tiên.",
        );
        break;
      case "release":
        setExportPanelOpen(Boolean(exportPanel?.hidden));
        break;
      case "export-close":
        setExportPanelOpen(false);
        break;
      case "export-bundle":
        release();
        break;
      case "export-stl": {
        if (!profile.tabs.includes("3d") || !canExportStl(profile.slug)) {
          setExportFeedback(
            isEn
              ? "STL export is unavailable for 2D-only (single-projection) projects."
              : "Không xuất STL cho dự án chỉ có bản vẽ 2D (1 hình chiếu).",
          );
          break;
        }
        const media = getRealMachineMedia(profile.slug);
        const result = exportProceduralStl(media?.proceduralWebgl, profile.slug);
        if (!result) {
          setExportFeedback(
            isEn
              ? "Binary STL export is only available for procedural PBR assemblies."
              : "Xuất STL nhị phân chỉ khả dụng cho các cụm máy PBR tham số.",
          );
          break;
        }
        const ok = downloadBlob(result.filename, result.blob);
        setExportFeedback(
          ok
            ? isEn
              ? `Downloaded ${result.filename} (${result.triangles.toLocaleString()} triangles, Binary STL mm).`
              : `Đã tải ${result.filename} (${result.triangles.toLocaleString()} tam giác, Binary STL mm).`
            : isEn
              ? "File download is not supported by this browser."
              : "Trình duyệt không hỗ trợ tải tệp.",
        );
        break;
      }
      case "export-step": {
        if (!canExportStep(profile.slug)) {
          setExportFeedback(
            isEn
              ? "STEP AP214 export is unavailable for 2D-only (single-projection) projects."
              : "Không xuất STEP AP214 cho dự án chỉ có bản vẽ 2D (1 hình chiếu).",
          );
          break;
        }
        const stepResult = generateProceduralStepAp214(profile);
        if (!stepResult) {
          setExportFeedback(
            isEn
              ? "STEP AP214 export is only available for verified procedural 3D assemblies."
              : "Xuất STEP AP214 chỉ khả dụng cho các cụm 3D tham số đã xác thực.",
          );
          break;
        }
        const ok = downloadBlob(
          stepResult.filename,
          new Blob([stepResult.content], { type: "application/step;charset=utf-8" }),
        );
        setExportFeedback(
          ok
            ? isEn
              ? `Downloaded ${stepResult.filename} (${stepResult.partCount} parts, ${stepResult.entityCount} entities, ISO 10303-21 AP214).`
              : `Đã tải ${stepResult.filename} (${stepResult.partCount} chi tiết, ${stepResult.entityCount} thực thể, ISO 10303-21 AP214).`
            : isEn
              ? "File download is not supported by this browser."
              : "Trình duyệt không hỗ trợ tải tệp.",
        );
        break;
      }
      case "export-bom-csv": {
        const csv = exportBomCsv(profile);
        const ok = downloadText(`${profile.slug}-bom.csv`, csv, "text/csv;charset=utf-8");
        setExportFeedback(
          ok
            ? isEn
              ? `Downloaded ${profile.slug}-bom.csv (${profile.bom.length} items, UTF-8 BOM for Excel).`
              : `Đã tải ${profile.slug}-bom.csv (${profile.bom.length} mục, UTF-8 BOM cho Excel).`
            : isEn
              ? "File download is not supported by this browser."
              : "Trình duyệt không hỗ trợ tải tệp.",
        );
        break;
      }
      case "export-arcl": {
        const media = getRealMachineMedia(profile.slug);
        const arcl = exportArclSource(profile, media);
        const ok = downloadText(`${profile.slug}.arcl`, arcl, "text/plain;charset=utf-8");
        setExportFeedback(
          ok
            ? isEn
              ? `Downloaded parametric source ${profile.slug}.arcl.`
              : `Đã tải mã nguồn tham số ${profile.slug}.arcl.`
            : isEn
              ? "File download is not supported by this browser."
              : "Trình duyệt không hỗ trợ tải tệp.",
        );
        break;
      }
      case "export-manifest": {
        const media = getRealMachineMedia(profile.slug);
        const manifest = exportArcheeProjectManifest(profile, media);
        const ok = downloadText(
          `${profile.slug}.archee.json`,
          JSON.stringify(manifest, null, 2),
          "application/json",
        );
        setExportFeedback(
          ok
            ? isEn
              ? `Downloaded portable manifest ${profile.slug}.archee.json (archee.project/v1).`
              : `Đã tải gói dự án di động ${profile.slug}.archee.json (archee.project/v1).`
            : isEn
              ? "File download is not supported by this browser."
              : "Trình duyệt không hỗ trợ tải tệp.",
        );
        break;
      }
      case "export-copy-cli": {
        const cliCmd = `archee clone @${profile.owner}/${profile.slug}`;
        void copyTextToClipboard(cliCmd).then((ok) => {
          setExportFeedback(
            ok
              ? isEn
                ? `Copied CLI command: ${cliCmd}`
                : `Đã sao chép lệnh CLI: ${cliCmd}`
              : isEn
                ? `Select and copy manually: ${cliCmd}`
                : `Vui lòng sao chép thủ công: ${cliCmd}`,
          );
        });
        break;
      }
      case "quote":
        quote();
        break;
      case "video-chapter": {
        const feedback = q("[data-rv-video-feedback]");
        if (feedback) {
          feedback.textContent = isEn
            ? `Source video is not hosted in this repository yet; chapter ${actionEl.dataset.rvTime ?? ""} is summarized in the walkthrough player above.`
            : `Video gốc chưa được lưu trong kho; chương ${actionEl.dataset.rvTime ?? ""} được tóm tắt ở trình phát phía trên.`;
        }
        setTab("video");
        showChapter(0);
        play();
        break;
      }
      default:
        cadAction(action, actionEl);
    }
  };
  const onSubmit = (event: Event): void => {
    const form = event.target instanceof HTMLFormElement ? event.target : null;
    if (!form?.matches("[data-rv-qa-form]")) return;
    event.preventDefault();
    const input = form.elements.namedItem("q");
    const text = input instanceof HTMLInputElement ? input.value : "";
    answer(answerQuestion(profile, text));
  };
  let toggle3dPlay: (() => void) | null = null;
  const onKeyDown = (event: KeyboardEvent): void => {
    const target = event.target instanceof HTMLElement ? event.target : null;
    if (target && (target.matches("input, textarea, select") || target.isContentEditable)) return;
    if (event.key === "Escape") {
      if (clipPanel && !clipPanel.hidden) {
        event.preventDefault();
        closeClip();
        return;
      }
      if (tourActive) {
        event.preventDefault();
        stopTour();
      }
      return;
    }
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      const inTabs = Boolean(target?.closest(".rv-tabs"));
      if (event.altKey || inTabs) {
        const idx = profile.tabs.indexOf(activeTab);
        if (idx >= 0) {
          event.preventDefault();
          const dir = event.key === "ArrowRight" ? 1 : -1;
          const nextTab = profile.tabs[(idx + dir + profile.tabs.length) % profile.tabs.length];
          if (nextTab) {
            setTab(nextTab);
            if (inTabs) q<HTMLButtonElement>(`[data-rv-tab="${nextTab}"]`)?.focus();
          }
        }
      }
      return;
    }
    if ((event.key === " " || event.code === "Space") && activeTab === "3d" && toggle3dPlay) {
      if (target?.closest("button, a")) return;
      event.preventDefault();
      toggle3dPlay();
    }
  };
  main.addEventListener("click", onClick);
  main.addEventListener("submit", onSubmit);
  const keyTarget: EventTarget = typeof document !== "undefined" ? document : main;
  keyTarget.addEventListener("keydown", onKeyDown as EventListener);
  viewCleanups.add(() => {
    main.removeEventListener("click", onClick);
    main.removeEventListener("submit", onSubmit);
    keyTarget.removeEventListener("keydown", onKeyDown as EventListener);
  });

  // Mount interactive TCVN 15 kinematic diagram on Mechanism tab
  const kinRoot = main.querySelector<HTMLElement>("[data-rv-kin-slug]");
  if (kinRoot) {
    const kinHandle = mountKinematicDiagram(kinRoot, profile.slug);
    viewCleanups.add(() => kinHandle.dispose());
  }

  // Mount interactive Text-to-Machine (.arcl) Live Split Workbench on Code tab
  const codePaneEl = main.querySelector<HTMLElement>('[data-rv-pane="code"]');
  if (codePaneEl) {
    bindArclWorkbench(codePaneEl, profile, lang);
  }

  // Mount interactive Multi-Physics 4-lens switcher & Anomaly/UQ workbench on Simulation tab
  const simPaneEl = main.querySelector<HTMLElement>('[data-rv-pane="sim"]');
  if (simPaneEl) {
    bindSimulationLensTabs(simPaneEl);
    bindPhysicsLensesInteractive(simPaneEl, profile, lang);
  }

  // Mount interactive CAE Multi-Physics Simulation Workbench on Simulation tab
  const caeRoot = main.querySelector<HTMLElement>("[data-cae-root]");
  if (caeRoot) {
    const disposeCae = mountCaeWorkbench(caeRoot, profile);
    viewCleanups.add(disposeCae);
  }

  // Mount real WebGL2 PBR 3D viewer when available (e.g. 126-part Arc gearbox)
  const realMedia = getRealMachineMedia(profile.slug);
  const webglCanvas = main.querySelector<HTMLCanvasElement>('[data-rv-webgl="1"]');
  if (webglCanvas && realMedia?.webgl) {
    const statusEl = main.querySelector<HTMLElement>("[data-rv-webgl-status]");
    const handle = mountWebGLAssemblyViewer(
      webglCanvas,
      realMedia.webgl.jsonUrl,
      realMedia.webgl.binUrl,
      (msg) => {
        if (statusEl) statusEl.textContent = msg;
      },
    );
    const explodeInput = main.querySelector<HTMLInputElement>("[data-rv-explode]");
    const stepReadout = main.querySelector<HTMLElement>("[data-rv-asm-step]");
    const captionEl = main.querySelector<HTMLElement>("[data-rv-asm-caption]");
    const playBtn = main.querySelector<HTMLButtonElement>("[data-rv-asm-play]");
    const prevBtn = main.querySelector<HTMLButtonElement>("[data-rv-asm-prev]");
    const nextBtn = main.querySelector<HTMLButtonElement>("[data-rv-asm-next]");
    let asmTimer: ReturnType<typeof setInterval> | null = null;

    const stopAsm = (): void => {
      if (asmTimer !== null) {
        clearInterval(asmTimer);
        asmTimer = null;
      }
      if (playBtn) playBtn.textContent = isEn ? "▶ Play 1→8" : "▶ Chạy lắp 1→8";
    };

    const applyProgress = (prog: number): void => {
      const clamped = Math.max(1, Math.min(8, prog));
      handle.setAssemblyProgress(clamped);
      if (explodeInput) explodeInput.value = String(Math.round(clamped * 10));
      const idx = Math.max(0, Math.min(ASSEMBLY_STEPS.length - 1, Math.ceil(clamped) - 1));
      const info = ASSEMBLY_STEPS[idx];
      if (stepReadout && info) stepReadout.textContent = `${info.step}/${info.total}`;
      if (captionEl && info) {
        captionEl.textContent = isEn
          ? `Step ${info.step}/${info.total} · ${info.titleEn} — ${info.detailEn}`
          : `Bước ${info.step}/${info.total} · ${info.title} — ${info.detail}`;
      }
    };

    const onExplode = (): void => {
      stopAsm();
      applyProgress((Number(explodeInput?.value ?? 80) || 80) / 10);
    };
    const onPlay = (): void => {
      if (asmTimer !== null) {
        stopAsm();
        return;
      }
      let cur = handle.getAssemblyProgress() >= 7.95 ? 1.0 : handle.getAssemblyProgress();
      applyProgress(cur);
      if (playBtn) playBtn.textContent = isEn ? "❚❚ Pause" : "❚❚ Dừng";
      asmTimer = setInterval(() => {
        cur += 0.08;
        if (cur >= 8.0) {
          applyProgress(8.0);
          stopAsm();
        } else {
          applyProgress(cur);
        }
      }, 45);
    };
    const onPrev = (): void => {
      stopAsm();
      applyProgress(Math.max(1, Math.ceil(handle.getAssemblyProgress()) - 1));
    };
    const onNext = (): void => {
      stopAsm();
      applyProgress(Math.min(8, Math.floor(handle.getAssemblyProgress()) + 1));
    };
    const resetBtn = main.querySelector<HTMLButtonElement>("[data-rv-reset-3d]");
    const presetButtons = [...main.querySelectorAll<HTMLButtonElement>("[data-rv-preset]")];
    const setActivePresetBtn = (preset: CameraPreset): void => {
      for (const btn of presetButtons) {
        btn.setAttribute("aria-pressed", String(btn.dataset.rvPreset === preset));
      }
    };
    const presetListeners: Array<[HTMLButtonElement, () => void]> = [];
    for (const btn of presetButtons) {
      const preset = btn.dataset.rvPreset as CameraPreset | undefined;
      if (!preset) continue;
      const onPreset = (): void => {
        handle.setCameraPreset(preset);
        setActivePresetBtn(preset);
      };
      btn.addEventListener("click", onPreset);
      presetListeners.push([btn, onPreset]);
    }
    const onReset = (): void => {
      stopAsm();
      handle.resetView();
      setActivePresetBtn("iso");
      applyProgress(8.0);
    };
    toggle3dPlay = onPlay;
    explodeInput?.addEventListener("input", onExplode);
    playBtn?.addEventListener("click", onPlay);
    prevBtn?.addEventListener("click", onPrev);
    nextBtn?.addEventListener("click", onNext);
    resetBtn?.addEventListener("click", onReset);
    viewCleanups.add(() => {
      toggle3dPlay = null;
      stopAsm();
      explodeInput?.removeEventListener("input", onExplode);
      playBtn?.removeEventListener("click", onPlay);
      prevBtn?.removeEventListener("click", onPrev);
      nextBtn?.removeEventListener("click", onNext);
      resetBtn?.removeEventListener("click", onReset);
      for (const [btn, fn] of presetListeners) btn.removeEventListener("click", fn);
      handle.dispose();
    });
  }

  // Mount real procedural WebGL2 PBR Winch Drum viewer when available
  const winchCanvas = main.querySelector<HTMLCanvasElement>('[data-rv-webgl-winch="1"]');
  if (winchCanvas && realMedia?.proceduralWebgl === "winch-de3") {
    const statusEl = main.querySelector<HTMLElement>("[data-rv-winch-status]");
    const handle = mountWinchWebGLViewer(winchCanvas, (msg) => {
      if (statusEl) statusEl.textContent = msg;
    });
    const explodeInput = main.querySelector<HTMLInputElement>("[data-rv-winch-explode]");
    const stepReadout = main.querySelector<HTMLElement>("[data-rv-winch-step]");
    const captionEl = main.querySelector<HTMLElement>("[data-rv-winch-caption]");
    const playBtn = main.querySelector<HTMLButtonElement>("[data-rv-winch-play]");
    const prevBtn = main.querySelector<HTMLButtonElement>("[data-rv-winch-prev]");
    const nextBtn = main.querySelector<HTMLButtonElement>("[data-rv-winch-next]");
    const spinBtn = main.querySelector<HTMLButtonElement>("[data-rv-winch-spin]");
    const revBlipBtn = main.querySelector<HTMLButtonElement>("[data-rv-winch-rev-blip]");
    const throttleInput = main.querySelector<HTMLInputElement>("[data-rv-winch-throttle]");
    const throttleAutoBtn = main.querySelector<HTMLButtonElement>("[data-rv-winch-throttle-auto]");
    const cutBtn = main.querySelector<HTMLButtonElement>("[data-rv-winch-cut]");
    const ropeBtn = main.querySelector<HTMLButtonElement>("[data-rv-winch-rope]");
    const resetBtn = main.querySelector<HTMLButtonElement>("[data-rv-winch-reset]");
    const presetButtons = [...main.querySelectorAll<HTMLButtonElement>("[data-rv-winch-preset]")];
    let asmTimer: ReturnType<typeof setInterval> | null = null;
    let spinning = false;
    let autoThrottle = true;
    let sectionCut = false;
    let showRope = true;

    const stopAsm = (): void => {
      if (asmTimer !== null) {
        clearInterval(asmTimer);
        asmTimer = null;
      }
      if (playBtn) playBtn.textContent = isEn ? "▶ Play 1→7" : "▶ Chạy lắp 1→7";
    };

    const applyProgress = (prog: number): void => {
      const clamped = Math.max(1, Math.min(7, prog));
      handle.setAssemblyProgress(clamped);
      if (explodeInput) explodeInput.value = String(Math.round(clamped * 10));
      const idx = Math.max(0, Math.min(WINCH_ASSEMBLY_STEPS.length - 1, Math.ceil(clamped) - 1));
      const info = WINCH_ASSEMBLY_STEPS[idx];
      if (stepReadout && info) stepReadout.textContent = `${info.step}/${info.total}`;
      if (captionEl && info) {
        captionEl.textContent = isEn
          ? `Step ${info.step}/${info.total} · ${info.titleEn} — ${info.detailEn}`
          : `Bước ${info.step}/${info.total} · ${info.title} — ${info.detail}`;
      }
    };

    const setActivePresetBtn = (preset: WinchCameraPreset): void => {
      for (const btn of presetButtons) {
        btn.setAttribute("aria-pressed", String(btn.dataset.rvWinchPreset === preset));
      }
    };

    const onExplode = (): void => {
      stopAsm();
      applyProgress((Number(explodeInput?.value ?? 70) || 70) / 10);
    };
    const onPlay = (): void => {
      if (asmTimer !== null) {
        stopAsm();
        return;
      }
      let cur = handle.getAssemblyProgress() >= 6.95 ? 1.0 : handle.getAssemblyProgress();
      applyProgress(cur);
      if (playBtn) playBtn.textContent = isEn ? "❚❚ Pause" : "❚❚ Dừng";
      asmTimer = setInterval(() => {
        cur += 0.08;
        if (cur >= 7.0) {
          applyProgress(7.0);
          stopAsm();
        } else {
          applyProgress(cur);
        }
      }, 45);
    };
    const onPrev = (): void => {
      stopAsm();
      applyProgress(Math.max(1, Math.ceil(handle.getAssemblyProgress()) - 1));
    };
    const onNext = (): void => {
      stopAsm();
      applyProgress(Math.min(7, Math.floor(handle.getAssemblyProgress()) + 1));
    };
    const onSpin = (): void => {
      spinning = !spinning;
      handle.setSpinning(spinning);
      spinBtn?.setAttribute("aria-pressed", String(spinning));
      spinBtn?.classList.toggle("rv-pill--accent", spinning);
      if (spinBtn) {
        spinBtn.textContent = spinning
          ? isEn
            ? "❚❚ Stop Spin"
            : "❚❚ Dừng quay"
          : isEn
            ? "▶ Spin / Hoist"
            : "▶ Quay / Nâng cáp";
      }
    };
    const onRevBlip = (): void => {
      if (!spinning) onSpin();
      handle.blipThrottle();
    };
    const onThrottleInput = (): void => {
      autoThrottle = false;
      throttleAutoBtn?.setAttribute("aria-pressed", "false");
      throttleAutoBtn?.classList.remove("rv-pill--accent");
      const raw = Math.max(0, Math.min(100, Number(throttleInput?.value ?? 70) || 0));
      handle.setThrottle(raw / 100);
    };
    const onThrottleAuto = (): void => {
      autoThrottle = !autoThrottle;
      throttleAutoBtn?.setAttribute("aria-pressed", String(autoThrottle));
      throttleAutoBtn?.classList.toggle("rv-pill--accent", autoThrottle);
      if (autoThrottle) {
        handle.setThrottle(null);
      } else {
        const raw = Math.max(0, Math.min(100, Number(throttleInput?.value ?? 70) || 0));
        handle.setThrottle(raw / 100);
      }
    };
    const onCut = (): void => {
      sectionCut = !sectionCut;
      handle.setSectionCut(sectionCut);
      cutBtn?.setAttribute("aria-pressed", String(sectionCut));
      cutBtn?.classList.toggle("rv-pill--accent", sectionCut);
    };
    const onRope = (): void => {
      showRope = !showRope;
      handle.setShowRope(showRope);
      ropeBtn?.setAttribute("aria-pressed", String(showRope));
      ropeBtn?.classList.toggle("rv-pill--accent", showRope);
    };
    const presetListeners: Array<[HTMLButtonElement, () => void]> = [];
    for (const btn of presetButtons) {
      const preset = btn.dataset.rvWinchPreset as WinchCameraPreset | undefined;
      if (!preset) continue;
      const onPreset = (): void => {
        handle.setCameraPreset(preset);
        setActivePresetBtn(preset);
      };
      btn.addEventListener("click", onPreset);
      presetListeners.push([btn, onPreset]);
    }
    const onReset = (): void => {
      stopAsm();
      spinning = false;
      autoThrottle = true;
      sectionCut = false;
      showRope = true;
      handle.setSpinning(false);
      handle.setThrottle(null);
      handle.setSectionCut(false);
      handle.setShowRope(true);
      spinBtn?.setAttribute("aria-pressed", "false");
      spinBtn?.classList.remove("rv-pill--accent");
      if (spinBtn) spinBtn.textContent = isEn ? "▶ Spin / Hoist" : "▶ Quay / Nâng cáp";
      if (throttleInput) throttleInput.value = "70";
      throttleAutoBtn?.setAttribute("aria-pressed", "true");
      throttleAutoBtn?.classList.add("rv-pill--accent");
      cutBtn?.setAttribute("aria-pressed", "false");
      cutBtn?.classList.remove("rv-pill--accent");
      ropeBtn?.setAttribute("aria-pressed", "true");
      ropeBtn?.classList.add("rv-pill--accent");
      handle.resetView();
      setActivePresetBtn("iso");
      applyProgress(7.0);
    };

    toggle3dPlay = onPlay;
    explodeInput?.addEventListener("input", onExplode);
    playBtn?.addEventListener("click", onPlay);
    prevBtn?.addEventListener("click", onPrev);
    nextBtn?.addEventListener("click", onNext);
    spinBtn?.addEventListener("click", onSpin);
    revBlipBtn?.addEventListener("click", onRevBlip);
    throttleInput?.addEventListener("input", onThrottleInput);
    throttleAutoBtn?.addEventListener("click", onThrottleAuto);
    cutBtn?.addEventListener("click", onCut);
    ropeBtn?.addEventListener("click", onRope);
    resetBtn?.addEventListener("click", onReset);
    viewCleanups.add(() => {
      if (toggle3dPlay === onPlay) toggle3dPlay = null;
      stopAsm();
      explodeInput?.removeEventListener("input", onExplode);
      playBtn?.removeEventListener("click", onPlay);
      prevBtn?.removeEventListener("click", onPrev);
      nextBtn?.removeEventListener("click", onNext);
      spinBtn?.removeEventListener("click", onSpin);
      revBlipBtn?.removeEventListener("click", onRevBlip);
      throttleInput?.removeEventListener("input", onThrottleInput);
      throttleAutoBtn?.removeEventListener("click", onThrottleAuto);
      cutBtn?.removeEventListener("click", onCut);
      ropeBtn?.removeEventListener("click", onRope);
      resetBtn?.removeEventListener("click", onReset);
      for (const [btn, fn] of presetListeners) btn.removeEventListener("click", fn);
      handle.dispose();
    });
  }

  // Mount Spatial Review Pins overlays on 2D & 3D canvases
  type PinOverlayHandle = ReturnType<typeof mountSpatialPinOverlay>;
  const wireSpatialPins = (target: "2d" | "3d"): PinOverlayHandle | null => {
    const cadEl = main.querySelector<HTMLElement>(`.rv-cad[data-rv-cad="${target}"]`);
    const container = cadEl?.querySelector<HTMLElement>(".rv-cad-canvas");
    const toggleBtn = cadEl?.querySelector<HTMLButtonElement>(
      target === "2d" ? "[data-rv-pins-2d]" : "[data-rv-pins-3d]",
    );
    const countEl = toggleBtn?.querySelector<HTMLElement>(`[data-rv-pins-count="${target}"]`);
    if (!container) return null;
    let pinsActive = false;
    const overlayHandle = mountSpatialPinOverlay(container, {
      slug: profile.slug,
      target,
      lang,
      active: false,
      onCountChange: (openCount) => {
        if (countEl) countEl.textContent = String(openCount);
      },
    });
    const onTogglePins = (): void => {
      pinsActive = !pinsActive;
      overlayHandle.setActive(pinsActive);
      toggleBtn?.setAttribute("aria-pressed", String(pinsActive));
      toggleBtn?.classList.toggle("rv-pill--accent", pinsActive);
    };
    toggleBtn?.addEventListener("click", onTogglePins);
    viewCleanups.add(() => {
      toggleBtn?.removeEventListener("click", onTogglePins);
      overlayHandle.dispose();
    });
    return overlayHandle;
  };
  wireSpatialPins("2d");
  const pins3dOverlay = wireSpatialPins("3d");
  let syncPins3d: (() => void) | null = null;

  // Mount shared Core 9 WebGL2 PBR procedural viewer for all 10 new machines
  const procCanvas = main.querySelector<HTMLCanvasElement>('[data-rv-webgl-proc="1"]');
  const procSpec = getProceduralMachineSpec(realMedia?.proceduralWebgl);
  if (procCanvas && procSpec) {
    const totalSteps = Math.max(1, procSpec.steps.length);
    const statusEl = main.querySelector<HTMLElement>("[data-rv-proc-status]");
    const pickedChip = main.querySelector<HTMLElement>("[data-rv-picked-chip]");
    const handlePartPick = (part: PickedPartInfo | null): void => {
      if (pickedChip) {
        if (part) {
          pickedChip.textContent = `${isEn ? "Picked" : "Đã chọn"}: ${part.name} · ${part.material}`;
          pickedChip.hidden = false;
        } else {
          pickedChip.textContent = "";
          pickedChip.hidden = true;
        }
      }
      const needle = part?.name.trim().toLowerCase() ?? "";
      const needleTokens = needle
        .split(/[^a-z0-9]+/i)
        .filter((t) => t.length >= 3);
      for (const row of qa<HTMLTableRowElement>("[data-rv-bom] tr")) {
        row.classList.remove("is-picked-bom");
        if (!part) continue;
        const rowText = (row.textContent ?? "").toLowerCase();
        const matched =
          (needle.length >= 3 && rowText.includes(needle)) ||
          (needleTokens.length > 0 && needleTokens.some((tok) => rowText.includes(tok)));
        if (matched) {
          row.classList.add("is-picked-bom");
        }
      }
    };
    const handle = mountProceduralPbrViewer(
      procCanvas,
      procSpec,
      (msg) => {
        if (statusEl) statusEl.textContent = msg;
      },
      undefined,
      {
        onPartPick: handlePartPick,
        onCameraFrame: () => syncPins3d?.(),
      },
    );
    if (pins3dOverlay && typeof (pins3dOverlay as { sync3D?: unknown }).sync3D === "function") {
      syncPins3d = () => {
        (
          pins3dOverlay as {
            sync3D?: (
              projectWorldToNorm: (p: [number, number, number]) => {
                xNorm: number;
                yNorm: number;
                visible: boolean;
              },
              unprojectNormToWorld?: (xNorm: number, yNorm: number) => [number, number, number],
            ) => void;
          }
        ).sync3D?.(handle.projectWorldToNormScreen, handle.unprojectNormScreenToWorld);
      };
      syncPins3d();
      viewCleanups.add(() => {
        syncPins3d = null;
      });
    }
    const explodeInput = main.querySelector<HTMLInputElement>("[data-rv-proc-explode]");
    const stepReadout = main.querySelector<HTMLElement>("[data-rv-proc-step]");
    const captionEl = main.querySelector<HTMLElement>("[data-rv-proc-caption]");
    const playBtn = main.querySelector<HTMLButtonElement>("[data-rv-proc-play]");
    const prevBtn = main.querySelector<HTMLButtonElement>("[data-rv-proc-prev]");
    const nextBtn = main.querySelector<HTMLButtonElement>("[data-rv-proc-next]");
    const runBtn = main.querySelector<HTMLButtonElement>("[data-rv-proc-run]");
    const revBlipBtn = main.querySelector<HTMLButtonElement>("[data-rv-proc-rev-blip]");
    const throttleInput = main.querySelector<HTMLInputElement>("[data-rv-proc-throttle]");
    const throttleAutoBtn = main.querySelector<HTMLButtonElement>("[data-rv-proc-throttle-auto]");
    const revBtn = main.querySelector<HTMLButtonElement>("[data-rv-proc-rev]");
    const cutBtn = main.querySelector<HTMLButtonElement>("[data-rv-proc-cut]");
    const flowBtn = main.querySelector<HTMLButtonElement>("[data-rv-proc-flow]");
    const orthoBtn = main.querySelector<HTMLButtonElement>("[data-rv-proc-ortho]");
    const resetBtn = main.querySelector<HTMLButtonElement>("[data-rv-proc-reset]");
    const presetButtons = [...main.querySelectorAll<HTMLButtonElement>("[data-rv-proc-preset]")];
    let asmTimer: ReturnType<typeof setInterval> | null = null;
    let running = true;
    let autoThrottle = true;
    let reversed = false;
    let cutaway = false;
    let flowOn = handle.getFlowVisible();
    let orthoOn = false;

    const setOrthoUi = (on: boolean): void => {
      orthoOn = on;
      handle.setOrtho(on);
      orthoBtn?.setAttribute("aria-pressed", String(on));
      orthoBtn?.classList.toggle("rv-pill--accent", on);
    };

    const stopAsm = (): void => {
      if (asmTimer !== null) {
        clearInterval(asmTimer);
        asmTimer = null;
      }
      if (playBtn) playBtn.textContent = isEn ? `▶ Play 1→${totalSteps}` : `▶ Chạy lắp 1→${totalSteps}`;
    };

    const applyProgress = (prog: number): void => {
      const clamped = Math.max(1, Math.min(totalSteps, prog));
      handle.setAssemblyProgress(clamped);
      if (explodeInput) explodeInput.value = String(Math.round(clamped * 10));
      const idx = Math.max(0, Math.min(totalSteps - 1, Math.ceil(clamped) - 1));
      const info = procSpec.steps[idx];
      if (stepReadout) stepReadout.textContent = `${idx + 1}/${totalSteps}`;
      if (captionEl && info) {
        captionEl.textContent = isEn
          ? `Step ${idx + 1}/${totalSteps} · ${info.titleEn} — ${info.detailEn}`
          : `Bước ${idx + 1}/${totalSteps} · ${info.title} — ${info.detail}`;
      }
    };

    const setActivePresetBtn = (preset: MachineCameraPreset): void => {
      for (const btn of presetButtons) {
        btn.setAttribute("aria-pressed", String(btn.dataset.rvProcPreset === preset));
      }
    };

    const onExplode = (): void => {
      stopAsm();
      applyProgress((Number(explodeInput?.value ?? totalSteps * 10) || totalSteps * 10) / 10);
    };
    const onPlay = (): void => {
      if (asmTimer !== null) {
        stopAsm();
        return;
      }
      let cur = handle.getAssemblyProgress() >= totalSteps - 0.05 ? 1.0 : handle.getAssemblyProgress();
      applyProgress(cur);
      if (playBtn) playBtn.textContent = isEn ? "❚❚ Pause" : "❚❚ Dừng";
      asmTimer = setInterval(() => {
        cur += 0.08;
        if (cur >= totalSteps) {
          applyProgress(totalSteps);
          stopAsm();
        } else {
          applyProgress(cur);
        }
      }, 45);
    };
    const onPrev = (): void => {
      stopAsm();
      applyProgress(Math.max(1, Math.ceil(handle.getAssemblyProgress()) - 1));
    };
    const onNext = (): void => {
      stopAsm();
      applyProgress(Math.min(totalSteps, Math.floor(handle.getAssemblyProgress()) + 1));
    };
    const onRun = (): void => {
      running = !running;
      handle.setRunning(running);
      runBtn?.setAttribute("aria-pressed", String(running));
      runBtn?.classList.toggle("rv-pill--accent", running);
      if (runBtn) {
        runBtn.textContent = running
          ? isEn ? "❚❚ Pause" : "❚❚ Dừng"
          : isEn ? "▶ Run" : "▶ Chạy";
      }
    };
    const onRevBlip = (): void => {
      if (!running) onRun();
      handle.blipThrottle();
    };
    const onThrottleInput = (): void => {
      autoThrottle = false;
      throttleAutoBtn?.setAttribute("aria-pressed", "false");
      throttleAutoBtn?.classList.remove("rv-pill--accent");
      const raw = Math.max(0, Math.min(100, Number(throttleInput?.value ?? 70) || 0));
      handle.setThrottle(raw / 100);
    };
    const onThrottleAuto = (): void => {
      autoThrottle = !autoThrottle;
      throttleAutoBtn?.setAttribute("aria-pressed", String(autoThrottle));
      throttleAutoBtn?.classList.toggle("rv-pill--accent", autoThrottle);
      if (autoThrottle) {
        handle.setThrottle(null);
      } else {
        const raw = Math.max(0, Math.min(100, Number(throttleInput?.value ?? 70) || 0));
        handle.setThrottle(raw / 100);
      }
    };
    const onRev = (): void => {
      if (!procSpec.hasReverse) return;
      reversed = !reversed;
      handle.setReverse(reversed);
      revBtn?.setAttribute("aria-pressed", String(reversed));
      revBtn?.classList.toggle("rv-pill--accent", reversed);
    };
    const onCut = (): void => {
      cutaway = !cutaway;
      handle.setCutaway(cutaway);
      cutBtn?.setAttribute("aria-pressed", String(cutaway));
      cutBtn?.classList.toggle("rv-pill--accent", cutaway);
    };
    const onFlow = (): void => {
      flowOn = !flowOn;
      handle.setFlowVisible(flowOn);
      flowBtn?.setAttribute("aria-pressed", String(flowOn));
      flowBtn?.classList.toggle("rv-pill--accent", flowOn);
    };
    const onOrtho = (): void => {
      setOrthoUi(!orthoOn);
    };
    const presetListeners: Array<[HTMLButtonElement, () => void]> = [];
    for (const btn of presetButtons) {
      const preset = btn.dataset.rvProcPreset as MachineCameraPreset | undefined;
      if (!preset) continue;
      const onPreset = (): void => {
        handle.setCameraPreset(preset);
        setActivePresetBtn(preset);
        setOrthoUi(preset === "front" || preset === "top" || preset === "side");
      };
      btn.addEventListener("click", onPreset);
      presetListeners.push([btn, onPreset]);
    }
    const onReset = (): void => {
      stopAsm();
      running = true;
      autoThrottle = true;
      reversed = false;
      cutaway = false;
      handle.resetView();
      setOrthoUi(false);
      flowOn = handle.getFlowVisible();
      flowBtn?.setAttribute("aria-pressed", String(flowOn));
      flowBtn?.classList.toggle("rv-pill--accent", flowOn);
      runBtn?.setAttribute("aria-pressed", "true");
      runBtn?.classList.add("rv-pill--accent");
      if (runBtn) runBtn.textContent = isEn ? "❚❚ Pause" : "❚❚ Dừng";
      if (throttleInput) throttleInput.value = "70";
      throttleAutoBtn?.setAttribute("aria-pressed", "true");
      throttleAutoBtn?.classList.add("rv-pill--accent");
      revBtn?.setAttribute("aria-pressed", "false");
      revBtn?.classList.remove("rv-pill--accent");
      cutBtn?.setAttribute("aria-pressed", "false");
      cutBtn?.classList.remove("rv-pill--accent");
      setActivePresetBtn("iso");
      applyProgress(totalSteps);
    };

    toggle3dPlay = onPlay;
    explodeInput?.addEventListener("input", onExplode);
    playBtn?.addEventListener("click", onPlay);
    prevBtn?.addEventListener("click", onPrev);
    nextBtn?.addEventListener("click", onNext);
    runBtn?.addEventListener("click", onRun);
    revBlipBtn?.addEventListener("click", onRevBlip);
    throttleInput?.addEventListener("input", onThrottleInput);
    throttleAutoBtn?.addEventListener("click", onThrottleAuto);
    revBtn?.addEventListener("click", onRev);
    cutBtn?.addEventListener("click", onCut);
    flowBtn?.addEventListener("click", onFlow);
    orthoBtn?.addEventListener("click", onOrtho);
    resetBtn?.addEventListener("click", onReset);
    viewCleanups.add(() => {
      if (toggle3dPlay === onPlay) toggle3dPlay = null;
      stopAsm();
      explodeInput?.removeEventListener("input", onExplode);
      playBtn?.removeEventListener("click", onPlay);
      prevBtn?.removeEventListener("click", onPrev);
      nextBtn?.removeEventListener("click", onNext);
      runBtn?.removeEventListener("click", onRun);
      revBlipBtn?.removeEventListener("click", onRevBlip);
      throttleInput?.removeEventListener("input", onThrottleInput);
      throttleAutoBtn?.removeEventListener("click", onThrottleAuto);
      revBtn?.removeEventListener("click", onRev);
      cutBtn?.removeEventListener("click", onCut);
      flowBtn?.removeEventListener("click", onFlow);
      orthoBtn?.removeEventListener("click", onOrtho);
      resetBtn?.removeEventListener("click", onReset);
      for (const [btn, fn] of presetListeners) btn.removeEventListener("click", fn);
      handle.dispose();
    });
  }

  // Mount real procedural WebGL2 PBR Steam Engine P0003 viewer when available
  const steamCanvas = main.querySelector<HTMLCanvasElement>('[data-rv-webgl-steam="1"]');
  if (steamCanvas && realMedia?.proceduralWebgl === "steam-p0003") {
    const statusEl = main.querySelector<HTMLElement>("[data-rv-steam-status]");
    const handle = mountSteamWebGLViewer(steamCanvas, (msg) => {
      if (statusEl) statusEl.textContent = msg;
    });
    const explodeInput = main.querySelector<HTMLInputElement>("[data-rv-steam-explode]");
    const stepReadout = main.querySelector<HTMLElement>("[data-rv-steam-step]");
    const captionEl = main.querySelector<HTMLElement>("[data-rv-steam-caption]");
    const playBtn = main.querySelector<HTMLButtonElement>("[data-rv-steam-play]");
    const prevBtn = main.querySelector<HTMLButtonElement>("[data-rv-steam-prev]");
    const nextBtn = main.querySelector<HTMLButtonElement>("[data-rv-steam-next]");
    const runBtn = main.querySelector<HTMLButtonElement>("[data-rv-steam-run]");
    const revBlipBtn = main.querySelector<HTMLButtonElement>("[data-rv-steam-rev-blip]");
    const throttleInput = main.querySelector<HTMLInputElement>("[data-rv-steam-throttle]");
    const throttleAutoBtn = main.querySelector<HTMLButtonElement>("[data-rv-steam-throttle-auto]");
    const revBtn = main.querySelector<HTMLButtonElement>("[data-rv-steam-rev]");
    const cutBtn = main.querySelector<HTMLButtonElement>("[data-rv-steam-cut]");
    const resetBtn = main.querySelector<HTMLButtonElement>("[data-rv-steam-reset]");
    const presetButtons = [...main.querySelectorAll<HTMLButtonElement>("[data-rv-steam-preset]")];
    let asmTimer: ReturnType<typeof setInterval> | null = null;
    let running = false;
    let autoThrottle = true;
    let reversed = false;
    let cutaway = false;

    const stopAsm = (): void => {
      if (asmTimer !== null) {
        clearInterval(asmTimer);
        asmTimer = null;
      }
      if (playBtn) playBtn.textContent = isEn ? "▶ Play 1→7" : "▶ Chạy lắp 1→7";
    };

    const applyProgress = (prog: number): void => {
      const clamped = Math.max(1, Math.min(7, prog));
      handle.setAssemblyProgress(clamped);
      if (explodeInput) explodeInput.value = String(Math.round(clamped * 10));
      const idx = Math.max(0, Math.min(STEAM_ASSEMBLY_STEPS.length - 1, Math.ceil(clamped) - 1));
      const info = STEAM_ASSEMBLY_STEPS[idx];
      if (stepReadout && info) stepReadout.textContent = `${info.step}/${info.total}`;
      if (captionEl && info) {
        captionEl.textContent = isEn
          ? `Step ${info.step}/${info.total} · ${info.titleEn} — ${info.detailEn}`
          : `Bước ${info.step}/${info.total} · ${info.title} — ${info.detail}`;
      }
    };

    const setActivePresetBtn = (preset: SteamCameraPreset): void => {
      for (const btn of presetButtons) {
        btn.setAttribute("aria-pressed", String(btn.dataset.rvSteamPreset === preset));
      }
    };

    const onExplode = (): void => {
      stopAsm();
      applyProgress((Number(explodeInput?.value ?? 70) || 70) / 10);
    };
    const onPlay = (): void => {
      if (asmTimer !== null) {
        stopAsm();
        return;
      }
      let cur = handle.getAssemblyProgress() >= 6.95 ? 1.0 : handle.getAssemblyProgress();
      applyProgress(cur);
      if (playBtn) playBtn.textContent = isEn ? "❚❚ Pause" : "❚❚ Dừng";
      asmTimer = setInterval(() => {
        cur += 0.08;
        if (cur >= 7.0) {
          applyProgress(7.0);
          stopAsm();
        } else {
          applyProgress(cur);
        }
      }, 45);
    };
    const onPrev = (): void => {
      stopAsm();
      applyProgress(Math.max(1, Math.ceil(handle.getAssemblyProgress()) - 1));
    };
    const onNext = (): void => {
      stopAsm();
      applyProgress(Math.min(7, Math.floor(handle.getAssemblyProgress()) + 1));
    };
    const onRun = (): void => {
      running = !running;
      handle.setRunning(running);
      runBtn?.setAttribute("aria-pressed", String(running));
      runBtn?.classList.toggle("rv-pill--accent", running);
      if (runBtn) {
        runBtn.textContent = running
          ? isEn ? "❚❚ Stop Steam" : "❚❚ Dừng hơi"
          : isEn ? "▶ Run Steam" : "▶ Chạy hơi";
      }
    };
    const onRevBlip = (): void => {
      if (!running) onRun();
      handle.blipThrottle();
    };
    const onThrottleInput = (): void => {
      autoThrottle = false;
      throttleAutoBtn?.setAttribute("aria-pressed", "false");
      throttleAutoBtn?.classList.remove("rv-pill--accent");
      const raw = Math.max(0, Math.min(100, Number(throttleInput?.value ?? 70) || 0));
      handle.setThrottle(raw / 100);
    };
    const onThrottleAuto = (): void => {
      autoThrottle = !autoThrottle;
      throttleAutoBtn?.setAttribute("aria-pressed", String(autoThrottle));
      throttleAutoBtn?.classList.toggle("rv-pill--accent", autoThrottle);
      if (autoThrottle) {
        handle.setThrottle(null);
      } else {
        const raw = Math.max(0, Math.min(100, Number(throttleInput?.value ?? 70) || 0));
        handle.setThrottle(raw / 100);
      }
    };
    const onRev = (): void => {
      reversed = !reversed;
      handle.setReverse(reversed);
      revBtn?.setAttribute("aria-pressed", String(reversed));
      revBtn?.classList.toggle("rv-pill--accent", reversed);
    };
    const onCut = (): void => {
      cutaway = !cutaway;
      handle.setCutaway(cutaway);
      cutBtn?.setAttribute("aria-pressed", String(cutaway));
      cutBtn?.classList.toggle("rv-pill--accent", cutaway);
    };
    const presetListeners: Array<[HTMLButtonElement, () => void]> = [];
    for (const btn of presetButtons) {
      const preset = btn.dataset.rvSteamPreset as SteamCameraPreset | undefined;
      if (!preset) continue;
      const onPreset = (): void => {
        handle.setCameraPreset(preset);
        setActivePresetBtn(preset);
      };
      btn.addEventListener("click", onPreset);
      presetListeners.push([btn, onPreset]);
    }
    const onReset = (): void => {
      stopAsm();
      running = false;
      autoThrottle = true;
      reversed = false;
      cutaway = false;
      handle.setRunning(false);
      handle.setThrottle(null);
      handle.setReverse(false);
      handle.setCutaway(false);
      runBtn?.setAttribute("aria-pressed", "false");
      runBtn?.classList.remove("rv-pill--accent");
      if (runBtn) runBtn.textContent = isEn ? "▶ Run Steam" : "▶ Chạy hơi";
      if (throttleInput) throttleInput.value = "70";
      throttleAutoBtn?.setAttribute("aria-pressed", "true");
      throttleAutoBtn?.classList.add("rv-pill--accent");
      revBtn?.setAttribute("aria-pressed", "false");
      revBtn?.classList.remove("rv-pill--accent");
      cutBtn?.setAttribute("aria-pressed", "false");
      cutBtn?.classList.remove("rv-pill--accent");
      handle.resetView();
      setActivePresetBtn("iso");
      applyProgress(7.0);
    };

    toggle3dPlay = onPlay;
    explodeInput?.addEventListener("input", onExplode);
    playBtn?.addEventListener("click", onPlay);
    prevBtn?.addEventListener("click", onPrev);
    nextBtn?.addEventListener("click", onNext);
    runBtn?.addEventListener("click", onRun);
    revBlipBtn?.addEventListener("click", onRevBlip);
    throttleInput?.addEventListener("input", onThrottleInput);
    throttleAutoBtn?.addEventListener("click", onThrottleAuto);
    revBtn?.addEventListener("click", onRev);
    cutBtn?.addEventListener("click", onCut);
    resetBtn?.addEventListener("click", onReset);
    viewCleanups.add(() => {
      if (toggle3dPlay === onPlay) toggle3dPlay = null;
      stopAsm();
      explodeInput?.removeEventListener("input", onExplode);
      playBtn?.removeEventListener("click", onPlay);
      prevBtn?.removeEventListener("click", onPrev);
      nextBtn?.removeEventListener("click", onNext);
      runBtn?.removeEventListener("click", onRun);
      revBlipBtn?.removeEventListener("click", onRevBlip);
      throttleInput?.removeEventListener("input", onThrottleInput);
      throttleAutoBtn?.removeEventListener("click", onThrottleAuto);
      revBtn?.removeEventListener("click", onRev);
      cutBtn?.removeEventListener("click", onCut);
      resetBtn?.removeEventListener("click", onReset);
      for (const [btn, fn] of presetListeners) btn.removeEventListener("click", fn);
      handle.dispose();
    });
  }

  // Mount real procedural WebGL2 PBR Stirling Engine P0006 viewer when available
  const stirCanvas = main.querySelector<HTMLCanvasElement>('[data-rv-webgl-stirling="1"]');
  if (stirCanvas && realMedia?.proceduralWebgl === "stirling-p0006") {
    const statusEl = main.querySelector<HTMLElement>("[data-rv-stir-status]");
    const handle = mountStirlingWebGLViewer(stirCanvas, (msg) => {
      if (statusEl) statusEl.textContent = msg;
    });
    const explodeInput = main.querySelector<HTMLInputElement>("[data-rv-stir-explode]");
    const stepReadout = main.querySelector<HTMLElement>("[data-rv-stir-step]");
    const captionEl = main.querySelector<HTMLElement>("[data-rv-stir-caption]");
    const playBtn = main.querySelector<HTMLButtonElement>("[data-rv-stir-play]");
    const prevBtn = main.querySelector<HTMLButtonElement>("[data-rv-stir-prev]");
    const nextBtn = main.querySelector<HTMLButtonElement>("[data-rv-stir-next]");
    const runBtn = main.querySelector<HTMLButtonElement>("[data-rv-stir-run]");
    const revBlipBtn = main.querySelector<HTMLButtonElement>("[data-rv-stir-rev-blip]");
    const throttleInput = main.querySelector<HTMLInputElement>("[data-rv-stir-throttle]");
    const throttleAutoBtn = main.querySelector<HTMLButtonElement>("[data-rv-stir-throttle-auto]");
    const cutBtn = main.querySelector<HTMLButtonElement>("[data-rv-stir-cut]");
    const thermalBtn = main.querySelector<HTMLButtonElement>("[data-rv-stirling-thermal]");
    const thermalLegend = main.querySelector<HTMLElement>("[data-rv-stirling-thermal-legend]");
    const resetBtn = main.querySelector<HTMLButtonElement>("[data-rv-stir-reset]");
    const presetButtons = [...main.querySelectorAll<HTMLButtonElement>("[data-rv-stir-preset]")];
    let asmTimer: ReturnType<typeof setInterval> | null = null;
    let running = false;
    let autoThrottle = true;
    let cutaway = false;
    let thermalOn = false;

    const setThermalUi = (on: boolean): void => {
      thermalOn = on;
      handle.setThermalMap(on);
      thermalBtn?.setAttribute("aria-pressed", String(on));
      thermalBtn?.classList.toggle("rv-pill--accent", on);
      if (thermalLegend) {
        thermalLegend.hidden = !on;
        thermalLegend.style.display = on ? "flex" : "none";
      }
    };

    const stopAsm = (): void => {
      if (asmTimer !== null) {
        clearInterval(asmTimer);
        asmTimer = null;
      }
      if (playBtn) playBtn.textContent = isEn ? "▶ Play 1→7" : "▶ Chạy lắp 1→7";
    };

    const applyProgress = (prog: number): void => {
      const clamped = Math.max(1, Math.min(7, prog));
      handle.setAssemblyProgress(clamped);
      if (explodeInput) explodeInput.value = String(Math.round(clamped * 10));
      const idx = Math.max(0, Math.min(STIRLING_ASSEMBLY_STEPS.length - 1, Math.ceil(clamped) - 1));
      const info = STIRLING_ASSEMBLY_STEPS[idx];
      if (stepReadout && info) stepReadout.textContent = `${info.step}/${info.total}`;
      if (captionEl && info) {
        captionEl.textContent = isEn
          ? `Step ${info.step}/${info.total} · ${info.titleEn} — ${info.detailEn}`
          : `Bước ${info.step}/${info.total} · ${info.title} — ${info.detail}`;
      }
    };

    const setActivePresetBtn = (preset: StirlingCameraPreset): void => {
      for (const btn of presetButtons) {
        btn.setAttribute("aria-pressed", String(btn.dataset.rvStirPreset === preset));
      }
    };

    const onExplode = (): void => {
      stopAsm();
      applyProgress((Number(explodeInput?.value ?? 70) || 70) / 10);
    };
    const onPlay = (): void => {
      if (asmTimer !== null) {
        stopAsm();
        return;
      }
      let cur = handle.getAssemblyProgress() >= 6.95 ? 1.0 : handle.getAssemblyProgress();
      applyProgress(cur);
      if (playBtn) playBtn.textContent = isEn ? "❚❚ Pause" : "❚❚ Dừng";
      asmTimer = setInterval(() => {
        cur += 0.08;
        if (cur >= 7.0) {
          applyProgress(7.0);
          stopAsm();
        } else {
          applyProgress(cur);
        }
      }, 45);
    };
    const onPrev = (): void => {
      stopAsm();
      applyProgress(Math.max(1, Math.ceil(handle.getAssemblyProgress()) - 1));
    };
    const onNext = (): void => {
      stopAsm();
      applyProgress(Math.min(7, Math.floor(handle.getAssemblyProgress()) + 1));
    };
    const onRun = (): void => {
      running = !running;
      handle.setRunning(running);
      runBtn?.setAttribute("aria-pressed", String(running));
      runBtn?.classList.toggle("rv-pill--accent", running);
      if (runBtn) {
        runBtn.textContent = running
          ? isEn ? "❚❚ Stop Engine" : "❚❚ Dừng máy"
          : isEn ? "▶ Run Engine" : "▶ Chạy động cơ";
      }
    };
    const onRevBlip = (): void => {
      if (!running) onRun();
      handle.blipThrottle();
    };
    const onThrottleInput = (): void => {
      autoThrottle = false;
      throttleAutoBtn?.setAttribute("aria-pressed", "false");
      throttleAutoBtn?.classList.remove("rv-pill--accent");
      const raw = Math.max(0, Math.min(100, Number(throttleInput?.value ?? 70) || 0));
      handle.setThrottle(raw / 100);
    };
    const onThrottleAuto = (): void => {
      autoThrottle = !autoThrottle;
      throttleAutoBtn?.setAttribute("aria-pressed", String(autoThrottle));
      throttleAutoBtn?.classList.toggle("rv-pill--accent", autoThrottle);
      if (autoThrottle) {
        handle.setThrottle(null);
      } else {
        const raw = Math.max(0, Math.min(100, Number(throttleInput?.value ?? 70) || 0));
        handle.setThrottle(raw / 100);
      }
    };
    const onCut = (): void => {
      cutaway = !cutaway;
      handle.setCutaway(cutaway);
      cutBtn?.setAttribute("aria-pressed", String(cutaway));
      cutBtn?.classList.toggle("rv-pill--accent", cutaway);
    };
    const onThermal = (): void => {
      setThermalUi(!thermalOn);
    };
    const presetListeners: Array<[HTMLButtonElement, () => void]> = [];
    for (const btn of presetButtons) {
      const preset = btn.dataset.rvStirPreset as StirlingCameraPreset | undefined;
      if (!preset) continue;
      const onPreset = (): void => {
        handle.setCameraPreset(preset);
        setActivePresetBtn(preset);
      };
      btn.addEventListener("click", onPreset);
      presetListeners.push([btn, onPreset]);
    }
    const onReset = (): void => {
      stopAsm();
      running = false;
      autoThrottle = true;
      cutaway = false;
      handle.setRunning(false);
      handle.setThrottle(null);
      handle.setCutaway(false);
      setThermalUi(false);
      runBtn?.setAttribute("aria-pressed", "false");
      runBtn?.classList.remove("rv-pill--accent");
      if (runBtn) runBtn.textContent = isEn ? "▶ Run Engine" : "▶ Chạy động cơ";
      if (throttleInput) throttleInput.value = "70";
      throttleAutoBtn?.setAttribute("aria-pressed", "true");
      throttleAutoBtn?.classList.add("rv-pill--accent");
      cutBtn?.setAttribute("aria-pressed", "false");
      cutBtn?.classList.remove("rv-pill--accent");
      handle.resetView();
      setActivePresetBtn("iso");
      applyProgress(7.0);
    };

    toggle3dPlay = onPlay;
    explodeInput?.addEventListener("input", onExplode);
    playBtn?.addEventListener("click", onPlay);
    prevBtn?.addEventListener("click", onPrev);
    nextBtn?.addEventListener("click", onNext);
    runBtn?.addEventListener("click", onRun);
    revBlipBtn?.addEventListener("click", onRevBlip);
    throttleInput?.addEventListener("input", onThrottleInput);
    throttleAutoBtn?.addEventListener("click", onThrottleAuto);
    cutBtn?.addEventListener("click", onCut);
    thermalBtn?.addEventListener("click", onThermal);
    resetBtn?.addEventListener("click", onReset);
    viewCleanups.add(() => {
      if (toggle3dPlay === onPlay) toggle3dPlay = null;
      stopAsm();
      explodeInput?.removeEventListener("input", onExplode);
      playBtn?.removeEventListener("click", onPlay);
      prevBtn?.removeEventListener("click", onPrev);
      nextBtn?.removeEventListener("click", onNext);
      runBtn?.removeEventListener("click", onRun);
      revBlipBtn?.removeEventListener("click", onRevBlip);
      throttleInput?.removeEventListener("input", onThrottleInput);
      throttleAutoBtn?.removeEventListener("click", onThrottleAuto);
      cutBtn?.removeEventListener("click", onCut);
      thermalBtn?.removeEventListener("click", onThermal);
      resetBtn?.removeEventListener("click", onReset);
      for (const [btn, fn] of presetListeners) btn.removeEventListener("click", fn);
      handle.dispose();
    });
  }

  // Wire YouTube poster facade click-to-embed (Overview, Manufacturing, Video Review)
  const mountYouTubeIframe = (stage: HTMLElement, videoId: string, title: string): void => {
    stage.dataset.rvYtVideoId = videoId;
    stage.dataset.rvYtTitle = title;
    stage.innerHTML = `<iframe data-rv-yt-player src="https://www.youtube.com/embed/${h(videoId)}?autoplay=1&rel=0" title="${h(title)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
  };

  for (const ytStage of [...main.querySelectorAll<HTMLElement>("[data-rv-yt-stage]")]) {
    const onPlayPoster = (event: Event): void => {
      const target = event.target instanceof Element ? event.target : null;
      const playBtn = target?.closest<HTMLButtonElement>("[data-rv-yt-play-embed]");
      if (!playBtn) return;
      const videoId = playBtn.getAttribute("data-rv-yt-play-embed") ?? ytStage.dataset.rvYtVideoId;
      const title = ytStage.dataset.rvYtTitle ?? "YouTube video";
      if (videoId) mountYouTubeIframe(ytStage, videoId, title);
    };
    ytStage.addEventListener("click", onPlayPoster);
    viewCleanups.add(() => ytStage.removeEventListener("click", onPlayPoster));
  }

  // Wire YouTube real-world reference switchers (Overview + Video Review)
  for (const ytBox of [...main.querySelectorAll<HTMLElement>("[data-rv-yt-box]")]) {
    const ytButtons = [...ytBox.querySelectorAll<HTMLButtonElement>("[data-rv-yt-id]")];
    const ytStage = ytBox.querySelector<HTMLElement>("[data-rv-yt-stage]");
    const ytLink = ytBox.querySelector<HTMLAnchorElement>("[data-rv-yt-link]");
    const ytCaption = ytBox.querySelector<HTMLElement>("[data-rv-yt-caption]");
    for (const btn of ytButtons) {
      const onSwitchYt = (): void => {
        const videoId = btn.getAttribute("data-rv-yt-id");
        const url = btn.getAttribute("data-rv-yt-url");
        const title = btn.getAttribute("data-rv-yt-title") ?? "";
        const author = btn.getAttribute("data-rv-yt-author") ?? "";
        const note = btn.getAttribute("data-rv-yt-note");
        if (ytStage && videoId) {
          const activeIframe = ytStage.querySelector<HTMLIFrameElement>("[data-rv-yt-player]");
          if (activeIframe) {
            activeIframe.src = `https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0`;
            if (title) activeIframe.title = title;
            ytStage.dataset.rvYtVideoId = videoId;
            if (title) ytStage.dataset.rvYtTitle = title;
          } else {
            ytStage.dataset.rvYtVideoId = videoId;
            if (title) ytStage.dataset.rvYtTitle = title;
            const posterBtn = ytStage.querySelector<HTMLButtonElement>("[data-rv-yt-play-embed]");
            const thumbImg = ytStage.querySelector<HTMLImageElement>("[data-rv-yt-thumb]");
            const metaTitle = ytStage.querySelector<HTMLElement>("[data-rv-yt-meta-title]");
            const metaAuthor = ytStage.querySelector<HTMLElement>("[data-rv-yt-meta-author]");
            const openLink = ytStage.querySelector<HTMLAnchorElement>("[data-rv-yt-open-link]");
            if (posterBtn) {
              posterBtn.setAttribute("data-rv-yt-play-embed", videoId);
              if (title) posterBtn.setAttribute("aria-label", isEn ? `Play ${title} on YouTube` : `Phát ${title} trên YouTube`);
            }
            if (thumbImg) {
              thumbImg.src = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
              if (title) thumbImg.alt = title;
            }
            if (metaTitle && title) metaTitle.textContent = title;
            if (metaAuthor && author) metaAuthor.textContent = author;
            if (openLink && url) openLink.href = url;
          }
        }
        if (ytLink && url) ytLink.href = url;
        if (ytCaption && note) ytCaption.textContent = note;
        for (const other of ytButtons) {
          const on = other === btn;
          other.setAttribute("aria-pressed", String(on));
          other.classList.toggle("rv-pill--accent", on);
        }
      };
      btn.addEventListener("click", onSwitchYt);
      viewCleanups.add(() => btn.removeEventListener("click", onSwitchYt));
    }
  }

  // Wire real workshop & assembly video switcher on Video review tab
  const realVidButtons = [...main.querySelectorAll<HTMLButtonElement>("[data-rv-real-vid]")];
  const realPlayer = main.querySelector<HTMLVideoElement>("[data-rv-real-player]");
  const realCaption = main.querySelector<HTMLElement>("[data-rv-real-caption]");
  for (const btn of realVidButtons) {
    const onSwitchVid = (): void => {
      const url = btn.getAttribute("data-rv-real-vid");
      const note = btn.getAttribute("data-rv-real-note");
      if (realPlayer && url) {
        realPlayer.src = url;
        realPlayer.currentTime = 0;
        void realPlayer.play().catch(() => {});
      }
      if (realCaption && note) realCaption.textContent = note;
      for (const other of realVidButtons) {
        const on = other === btn;
        other.setAttribute("aria-pressed", String(on));
        other.classList.toggle("rv-pill--accent", on);
      }
    };
    btn.addEventListener("click", onSwitchVid);
    viewCleanups.add(() => btn.removeEventListener("click", onSwitchVid));
  }

  // Wire 2D sheet switcher (Assembly A0 / 7kW / 15kW + Manufacturing Detail Drawings)
  const sheetButtons = [...main.querySelectorAll<HTMLButtonElement>("[data-rv-2d-src], [data-rv-detail-sheet]")];
  const dlActionsHost = main.querySelector<HTMLElement>("[data-rv-dl-actions]");

  const printActiveSheet = (cad: Element): void => {
    if (typeof window === "undefined" || typeof document === "undefined") return;
    const svgBox = cad.querySelector<HTMLElement>(".rv-cad-svg");
    const badge = cad.querySelector<HTMLElement>(".rv-cad-badge");
    const title = badge?.textContent?.trim() || profile.title;
    const markup = svgBox?.innerHTML ?? "";
    const popup = typeof window.open === "function" ? window.open("", "_blank", "width=1120,height=780") : null;
    if (popup?.document) {
      popup.document.open();
      popup.document.write(
        `<!doctype html><html lang="en"><head><meta charset="utf-8" /><title>${h(title)}</title>` +
          `<style>@page{size:landscape;margin:10mm;}body{margin:0;padding:12px;font-family:system-ui,sans-serif;background:#fff;color:#1d2430;}` +
          `h1{font-size:13px;margin:0 0 8px;color:#1d2430;}img,svg{max-width:100%;max-height:88vh;display:block;margin:0 auto;}</style>` +
          `</head><body><h1>${h(title)}</h1>${markup}</body></html>`,
      );
      popup.document.close();
      popup.focus();
      setTimeout(() => {
        try {
          popup.print();
        } catch {
          // ignore print cancel errors
        }
      }, 200);
      return;
    }
    if (typeof window.print === "function") window.print();
  };

  if (dlActionsHost) {
    const onDlClick = (event: Event): void => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target) return;
      const cad = dlActionsHost.closest(".rv-cad");
      if (!cad) return;
      if (target.closest("[data-rv-print-pdf]")) {
        event.preventDefault();
        printActiveSheet(cad);
        return;
      }
      const inlineBtn = target.closest<HTMLElement>("[data-rv-dl-inline-svg]");
      const sheetId = inlineBtn?.dataset.rvDlInlineSvg;
      if (sheetId) {
        const allDetailSheets = [...GEARBOX_DETAIL_SHEETS, ...WINCH_DETAIL_SHEETS];
        const sheet = allDetailSheets.find((s) => s.id === sheetId);
        if (sheet) {
          const ok = downloadText(`${sheet.id}.svg`, sheet.svg(), "image/svg+xml");
          const feedback = cad.nextElementSibling instanceof HTMLElement ? cad.nextElementSibling : null;
          if (feedback) {
            feedback.textContent = ok
              ? isEn
                ? `Downloaded detail SVG (${sheet.id}.svg). Use Print / PDF to export PDF.`
                : `Đã tải tệp SVG chi tiết (${sheet.id}.svg). Dùng Print / PDF để xuất PDF.`
              : isEn
                ? "File download is not supported by this browser."
                : "Trình duyệt không hỗ trợ tải tệp.";
          }
        }
      }
    };
    dlActionsHost.addEventListener("click", onDlClick);
    viewCleanups.add(() => dlActionsHost.removeEventListener("click", onDlClick));
  }

  for (const btn of sheetButtons) {
    const onSwitch2d = (): void => {
      const cad = btn.closest(".rv-cad");
      const box = cad?.querySelector<HTMLElement>(".rv-cad-svg");
      const badge = cad?.querySelector<HTMLElement>(".rv-cad-badge");
      if (!box || !cad) return;
      const src = btn.getAttribute("data-rv-2d-src");
      const detailId = btn.getAttribute("data-rv-detail-sheet");
      const detailImg = btn.getAttribute("data-rv-detail-img");
      const pdfUrl = btn.getAttribute("data-rv-dl-pdf");
      const pdfName = btn.getAttribute("data-rv-dl-pdf-name") ?? "drawing.pdf";
      const dxfUrl = btn.getAttribute("data-rv-dl-dxf");
      const dxfName = btn.getAttribute("data-rv-dl-dxf-name") ?? "drawing.dxf";
      const dwgUrl = btn.getAttribute("data-rv-dl-dwg");
      const dwgName = btn.getAttribute("data-rv-dl-dwg-name") ?? "drawing.dwg";
      const svgUrl = btn.getAttribute("data-rv-dl-svg");
      const svgName = btn.getAttribute("data-rv-dl-svg-name") ?? "drawing.svg";
      const isLightSheet = btn.getAttribute("data-rv-2d-light") === "1";
      const inlineSvgId = btn.getAttribute("data-rv-dl-inline-svg-id");
      const customBadge = btn.getAttribute("data-rv-sheet-badge");

      if (src) {
        const isLightImg = isLightSheet || src.endsWith(".svg");
        const imgClass = isLightImg ? "" : ' class="rv-dxf-raster"';
        const lightStyle = isLightImg
          ? src.endsWith(".svg")
            ? "padding:8px;"
            : "background:#ffffff;padding:4px;"
          : "";
        box.innerHTML = `<img${imgClass} src="${h(src)}" alt="${h(profile.title)}" style="width:100%;height:100%;object-fit:contain;display:block;${lightStyle}" />`;
        if (badge) badge.textContent = customBadge ?? `2D · Bản vẽ lắp · ${btn.textContent?.trim() ?? ""}`;
      } else if (detailImg) {
        box.innerHTML = `<img src="${h(detailImg)}" alt="${h(customBadge ?? profile.title)}" style="width:100%;height:100%;object-fit:contain;display:block;background:#ffffff;padding:4px;" />`;
        if (badge) badge.textContent = customBadge ?? `2D · Manufacturing Detail Drawing`;
      } else if (detailId) {
        const allDetailSheets = [...GEARBOX_DETAIL_SHEETS, ...WINCH_DETAIL_SHEETS];
        const sheet = allDetailSheets.find((s) => s.id === detailId);
        if (sheet) {
          box.innerHTML = sheet.svg();
          if (badge) {
            badge.textContent =
              customBadge ??
              `2D · Bản vẽ chi tiết Tờ ${sheet.sheetNo} · ${sheet.partName} · ${sheet.material} · Tỉ lệ ${sheet.scale}`;
          }
        }
      }

      if (dlActionsHost) {
        const links: string[] = [];
        if (pdfUrl) {
          links.push(`<a class="rv-pill rv-pill--dl-pdf" download="${h(pdfName)}" href="${h(pdfUrl)}">↓ PDF</a>`);
        }
        if (dwgUrl) {
          links.push(`<a class="rv-pill rv-pill--dl-dxf" download="${h(dwgName)}" href="${h(dwgUrl)}">↓ DWG</a>`);
        }
        if (dxfUrl) {
          links.push(`<a class="rv-pill rv-pill--dl-dxf" download="${h(dxfName)}" href="${h(dxfUrl)}">↓ DXF</a>`);
        }
        if (svgUrl) {
          links.push(`<a class="rv-pill rv-pill--dl-svg" download="${h(svgName)}" href="${h(svgUrl)}">↓ SVG</a>`);
        }
        if (inlineSvgId) {
          links.push(`<button type="button" class="rv-pill rv-pill--dl-svg" data-rv-dl-inline-svg="${h(inlineSvgId)}">↓ SVG</button>`);
        }
        links.push(`<button type="button" class="rv-pill rv-pill--dl-pdf" data-rv-print-pdf>Print / PDF</button>`);
        dlActionsHost.innerHTML = links.join("");
      }

      applyCadZoom(cad, 1, 0, 0);
      for (const other of sheetButtons) {
        const on = other === btn;
        other.setAttribute("aria-pressed", String(on));
        other.classList.toggle("is-active", on);
      }
    };
    btn.addEventListener("click", onSwitch2d);
    viewCleanups.add(() => btn.removeEventListener("click", onSwitch2d));
  }

  // Wire 2D mouse-wheel zoom and click-and-drag pan on all 2D CAD canvases
  for (const canvasEl of [...main.querySelectorAll<HTMLElement>('.rv-cad[data-rv-cad="2d"] .rv-cad-canvas')]) {
    const cadEl = canvasEl.closest<HTMLElement>("[data-rv-cad]");
    if (!cadEl) continue;
    let dragging = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let startPanX = 0;
    let startPanY = 0;

    const onWheel = (event: WheelEvent): void => {
      const svgBox = cadEl.querySelector<HTMLElement>(".rv-cad-svg");
      if (!svgBox) return;
      event.preventDefault();
      const current = Number(svgBox.dataset.rvZoom ?? "1") || 1;
      const factor = event.deltaY < 0 ? 1.15 : 1 / 1.15;
      applyCadZoom(cadEl, current * factor);
    };
    const onPointerDown = (event: PointerEvent): void => {
      if (event.button !== 0) return;
      const svgBox = cadEl.querySelector<HTMLElement>(".rv-cad-svg");
      if (!svgBox) return;
      dragging = true;
      dragStartX = event.clientX;
      dragStartY = event.clientY;
      startPanX = Number(svgBox.dataset.rvPanX ?? "0") || 0;
      startPanY = Number(svgBox.dataset.rvPanY ?? "0") || 0;
      canvasEl.style.cursor = "grabbing";
      if (typeof canvasEl.setPointerCapture === "function") {
        try {
          canvasEl.setPointerCapture(event.pointerId);
        } catch {
          // ignore if capture unsupported
        }
      }
    };
    const onPointerMove = (event: PointerEvent): void => {
      if (!dragging) return;
      const svgBox = cadEl.querySelector<HTMLElement>(".rv-cad-svg");
      if (!svgBox) return;
      const curZoom = Number(svgBox.dataset.rvZoom ?? "1") || 1;
      const nextPanX = startPanX + (event.clientX - dragStartX);
      const nextPanY = startPanY + (event.clientY - dragStartY);
      applyCadZoom(cadEl, curZoom, nextPanX, nextPanY);
    };
    const endDrag = (event: PointerEvent): void => {
      if (!dragging) return;
      dragging = false;
      canvasEl.style.cursor = "grab";
      if (typeof canvasEl.releasePointerCapture === "function") {
        try {
          canvasEl.releasePointerCapture(event.pointerId);
        } catch {
          // ignore
        }
      }
    };

    canvasEl.addEventListener("wheel", onWheel, { passive: false });
    canvasEl.addEventListener("pointerdown", onPointerDown);
    canvasEl.addEventListener("pointermove", onPointerMove);
    canvasEl.addEventListener("pointerup", endDrag);
    canvasEl.addEventListener("pointercancel", endDrag);
    viewCleanups.add(() => {
      canvasEl.removeEventListener("wheel", onWheel);
      canvasEl.removeEventListener("pointerdown", onPointerDown);
      canvasEl.removeEventListener("pointermove", onPointerMove);
      canvasEl.removeEventListener("pointerup", endDrag);
      canvasEl.removeEventListener("pointercancel", endDrag);
    });
  }
}

function bindFork(main: HTMLElement, ctx: RepoViewContext): void {
  const isEn = readUiLang() === "en";
  const forkButton = main.querySelector<HTMLButtonElement>('[data-action="fork"]');
  const feedback = main.querySelector<HTMLElement>('[data-role="fork-feedback"]');
  forkButton?.addEventListener("click", () => {
    if (!feedback) return;
    forkButton.disabled = true;
    feedback.textContent = isEn
      ? "Creating a private fork in your Archee account…"
      : "Đang tạo bản sao riêng tư trong tài khoản Archee của bạn…";
    void fetch(
      `${ctx.apiBase.replace(/\/+$/, "")}/v1/anything/${encodeURIComponent(ctx.owner)}/${encodeURIComponent(ctx.slug)}/fork`,
      {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visibility: "private" }),
      },
    )
      .then(async (response) => {
        if (response.status === 401) {
          feedback.innerHTML = isEn
            ? 'Please sign in or create an account at <a href="https://studio.archee.studio/login" target="_blank" rel="noopener noreferrer">Archee Studio ↗</a>, then return and try again.'
            : 'Vui lòng đăng nhập hoặc tạo tài khoản tại <a href="https://studio.archee.studio/login" target="_blank" rel="noopener noreferrer">Archee Studio ↗</a>, sau đó quay lại và thử lại.';
        } else if (response.status === 409) {
          feedback.textContent = isEn
            ? "A repository with this name already exists in your account."
            : "Kho thiết kế với tên này đã tồn tại trong tài khoản của bạn.";
        } else if (!response.ok) {
          feedback.textContent = isEn
            ? `Failed to create fork (${response.status}). Please try again.`
            : `Không thể tạo bản sao (${response.status}). Vui lòng thử lại.`;
        } else {
          const result: unknown = await response.json().catch(() => null);
          if (
            !result ||
            typeof result !== "object" ||
            !("owner" in result) ||
            !("slug" in result) ||
            typeof result.owner !== "string" ||
            typeof result.slug !== "string" ||
            !result.owner ||
            !result.slug
          ) {
            feedback.textContent = isEn
              ? "Fork was created, but the destination URL could not be read. Check your account before retrying."
              : "Bản sao đã được tạo nhưng không lấy được đường dẫn. Hãy kiểm tra tài khoản của bạn trước khi thử lại.";
            return;
          }
          const href = repoTabPath(result.owner, result.slug, "3d");
          feedback.innerHTML = isEn
            ? `Private fork created. <a href="${escapeHtml(href)}">Open your fork →</a>`
            : `Đã tạo bản sao riêng tư. <a href="${escapeHtml(href)}">Mở bản sao của bạn →</a>`;
        }
      })
      .catch(() => {
        feedback.textContent = isEn
          ? "Could not connect to Archee. Check your network and try again."
          : "Không thể kết nối tới Archee. Hãy kiểm tra mạng và thử lại.";
      })
      .finally(() => {
        forkButton.disabled = false;
      });
  });
}
