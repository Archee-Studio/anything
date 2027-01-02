import { renderArclCodeHtml } from "../lib/arcl";
import { triggerFileDownload } from "../lib/exporters";
import { escapeHtml } from "../lib/html";
import { readUiLang } from "../lib/real-media";

const SUBMISSIONS_KEY = "archee-submissions-v1";

const SAMPLE_ARCL = `record "your-handle/my-bracket" "1.0.0"
  license  "CERN-OHL-P-2.0"
  tier     "arc"
  standard "ISO 2768-m"
  material "6061-T6 Aluminum"

part mounting_bracket "Motor Mounting Bracket" {
  param width_mm  : mm = 64.0
  param height_mm : mm = 48.0
  param thick_mm  : mm = 6.0

  port nema17_face = "flange:NEMA17"
  extrude solid(length = thick_mm)
  export dxf, step, bom
}`;

type TabRoleId =
  | "assembly3d"
  | "drawings2d"
  | "calcReport"
  | "simulation"
  | "electrical"
  | "mediaReview"
  | "mechanism";

interface DroppedFileItem {
  id: string;
  name: string;
  size: number;
  ext: string;
  role: TabRoleId | "other";
}

interface SubmissionReceipt {
  id: string;
  createdAt: string;
  handle: string;
  standard: string;
  origin: string;
  license: string;
  visibility: "private" | "public";
  mode: "maintainer_queue";
  status: "Pending Review";
  fileCount: number;
  totalBytes: number;
  roles: TabRoleId[];
  files: { name: string; size: number; role: string }[];
  templateOwner: string;
  templateSlug: string;
}

const ACCEPTED_EXTS = [
  ".step",
  ".stp",
  ".iges",
  ".stl",
  ".glb",
  ".dxf",
  ".dwg",
  ".svg",
  ".pdf",
  ".docx",
  ".xlsx",
  ".csv",
  ".kicad_pcb",
  ".gbr",
  ".sch",
  ".mp4",
  ".webm",
  ".png",
  ".jpg",
  ".jpeg",
  ".arcl",
  ".py",
  ".ino",
  ".urdf",
  ".m",
];

const ROLE_META: Record<
  TabRoleId,
  {
    en: string;
    vi: string;
    shortEn: string;
    shortVi: string;
    badgeCls: string;
    exts: string[];
  }
> = {
  assembly3d: {
    en: "3D Assembly",
    vi: "Lắp ráp 3D",
    shortEn: "3D Assembly",
    shortVi: "3D Assembly",
    badgeCls: "dz-role-3d",
    exts: [".step", ".stp", ".iges", ".stl", ".glb"],
  },
  drawings2d: {
    en: "2D Drawings",
    vi: "Bản vẽ 2D",
    shortEn: "2D Drawings",
    shortVi: "2D Drawings",
    badgeCls: "dz-role-2d",
    exts: [".dxf", ".dwg", ".svg"],
  },
  calcReport: {
    en: "Calc & Report",
    vi: "Tính toán & Báo cáo",
    shortEn: "Calc & Report",
    shortVi: "Calc & Report",
    badgeCls: "dz-role-doc",
    exts: [".pdf", ".docx", ".xlsx", ".csv", ".m"],
  },
  simulation: {
    en: "Simulation",
    vi: "Mô phỏng động học",
    shortEn: "Simulation",
    shortVi: "Simulation",
    badgeCls: "dz-role-sim",
    exts: [".urdf", ".sdf", ".xml"],
  },
  electrical: {
    en: "Electrical & PCB",
    vi: "Điện & Mạch PCB",
    shortEn: "Electrical & PCB",
    shortVi: "Electrical & PCB",
    badgeCls: "dz-role-elec",
    exts: [".kicad_pcb", ".gbr", ".sch"],
  },
  mediaReview: {
    en: "Manufacturing & Video Review",
    vi: "Gia công & Video kiểm tra",
    shortEn: "Video Review",
    shortVi: "Video Review",
    badgeCls: "dz-role-media",
    exts: [".mp4", ".webm", ".png", ".jpg", ".jpeg"],
  },
  mechanism: {
    en: "Controls & Code",
    vi: "Điều khiển & Mã nguồn",
    shortEn: "Controls & Code",
    shortVi: "Controls & Code",
    badgeCls: "dz-role-ctrl",
    exts: [".arcl", ".py", ".ino"],
  },
};

const CORE_ROLE_TABS: TabRoleId[] = ["assembly3d", "drawings2d", "calcReport"];
const EXTRA_ROLE_TABS: TabRoleId[] = ["simulation", "electrical", "mediaReview", "mechanism"];

const GITHUB_SAMPLE_URL = "https://github.com/archee-studio/open-6dof-robot-arm";

const GITHUB_EXTRACTED_FILES: Omit<DroppedFileItem, "id">[] = [
  { name: "robot_6dof.urdf", size: 64_280, ext: ".urdf", role: "simulation" },
  { name: "arm_links.step", size: 5_482_100, ext: ".step", role: "assembly3d" },
  { name: "ros2_controller.py", size: 22_940, ext: ".py", role: "mechanism" },
  { name: "pid_dynamics.m", size: 14_620, ext: ".m", role: "calcReport" },
  { name: "drawing_base.dxf", size: 842_500, ext: ".dxf", role: "drawings2d" },
];

function parseGitHubRepoUrl(raw: string): { owner: string; repo: string; url: string } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  let candidate = trimmed;
  if (/^github\.com\//i.test(candidate)) {
    candidate = `https://${candidate}`;
  }
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return null;
  }
  if (!/(^|\.)github\.com$/i.test(parsed.hostname)) return null;
  const parts = parsed.pathname.split("/").filter(Boolean);
  if (parts.length < 2) return null;
  const owner = (parts[0] ?? "").trim();
  const repo = (parts[1] ?? "").replace(/\.git$/i, "").trim();
  if (!owner || !repo) return null;
  if (!/^[a-zA-Z0-9._-]+$/.test(owner) || !/^[a-zA-Z0-9._-]+$/.test(repo)) return null;
  return { owner, repo, url: `https://github.com/${owner}/${repo}` };
}

function detectExtension(filename: string): string {
  const lower = filename.trim().toLowerCase();
  if (lower.endsWith(".kicad_pcb")) return ".kicad_pcb";
  const dot = lower.lastIndexOf(".");
  return dot >= 0 ? lower.slice(dot) : "";
}

function detectRole(ext: string): TabRoleId | "other" {
  for (const role of Object.keys(ROLE_META) as TabRoleId[]) {
    if (ROLE_META[role].exts.includes(ext)) return role;
  }
  return "other";
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function makeFileId(): string {
  return `f-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function makeReceiptId(): string {
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `#SUB-2026-${rand}`;
}

function readSubmissions(): SubmissionReceipt[] {
  try {
    const raw = window.localStorage.getItem(SUBMISSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SubmissionReceipt[]) : [];
  } catch {
    return [];
  }
}

function saveSubmission(receipt: SubmissionReceipt): SubmissionReceipt[] {
  const list = [receipt, ...readSubmissions()].slice(0, 8);
  try {
    window.localStorage.setItem(SUBMISSIONS_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota issues in restricted browsers.
  }
  return list;
}

const SAMPLE_PACKS: Record<
  "gearbox" | "robot",
  {
    handle: string;
    standard: string;
    origin: string;
    license: string;
    templateOwner: string;
    templateSlug: string;
    files: Omit<DroppedFileItem, "id">[];
  }
> = {
  gearbox: {
    handle: "@melab-me/helical-gearbox-400w",
    standard: "TCVN",
    origin: "ME Lab · HCMC",
    license: "CERN-OHL-P-2.0",
    templateOwner: "archee",
    templateSlug: "hop-giam-toc-2-cap",
    files: [
      { name: "hop-giam-toc-2-cap-asm.step", size: 4_820_400, ext: ".step", role: "assembly3d" },
      { name: "ban-ve-lap-A0-TCVN.dxf", size: 1_240_900, ext: ".dxf", role: "drawings2d" },
      { name: "thuyet-minh-tinh-toan.pdf", size: 2_610_300, ext: ".pdf", role: "calcReport" },
      { name: "bom-chi-tiet-v2.xlsx", size: 184_200, ext: ".xlsx", role: "calcReport" },
      { name: "cnc-housing-run-test.mp4", size: 9_450_000, ext: ".mp4", role: "mediaReview" },
      { name: "helical-stage1.arcl", size: 14_820, ext: ".arcl", role: "mechanism" },
    ],
  },
  robot: {
    handle: "@bk-robotics/robotic-arm-mechanism",
    standard: "ISO",
    origin: "HUST Lab · Hanoi",
    license: "Apache-2.0",
    templateOwner: "archee",
    templateSlug: "robot-hai-ca-phe",
    files: [
      { name: "robotic-arm-4dof-asm.step", size: 4_120_000, ext: ".step", role: "assembly3d" },
      { name: "gripper-flange-drawing.dxf", size: 684_200, ext: ".dxf", role: "drawings2d" },
      { name: "stress-analysis-iso.pdf", size: 1_920_000, ext: ".pdf", role: "calcReport" },
      { name: "arm-kinematics-test.mp4", size: 8_340_000, ext: ".mp4", role: "mediaReview" },
      { name: "arm-4dof-mechanism.arcl", size: 18_640, ext: ".arcl", role: "mechanism" },
    ],
  },
};

export function renderShareView(main: HTMLElement): void {
  const en = readUiLang() === "en";
  const repoParam = new URLSearchParams(window.location.search).get("repo")?.trim() ?? "";
  const contextSlug = repoParam ? repoParam.replace(/^@?archee\//i, "").trim() : "";

  let files: DroppedFileItem[] = [];
  let visibilityMode: "private" | "public" = "private";
  let publishMode: "queue" | "autopublish" = "queue";
  let activePreviewTab: "overview" | TabRoleId | "issues" | "prs" | "actions" | "releases" = "overview";
  let lastReceipt: SubmissionReceipt | null = null;
  let templateTarget = { owner: "archee", slug: contextSlug || "hop-giam-toc-2-cap" };
  let linkedGitHub: { owner: string; repo: string; url: string } | null = null;
  let githubError = "";
  let validationMsg = "";
  let existingReceipts = readSubmissions();

  const contextBanner = contextSlug
    ? `
    <div class="dz-context-banner" role="status" style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:12px 16px;margin-bottom:16px;border:1px solid var(--primary);border-radius:10px;background:var(--tint);color:var(--fg);">
      <span style="font:600 13.5px/1.3 var(--sans,inherit);">
        ${en ? `Attaching modules to @archee/${escapeHtml(contextSlug)}` : `Đang đính kèm module vào @archee/${escapeHtml(contextSlug)}`}
      </span>
      <a class="btn btn-sm" href="/@archee/${encodeURIComponent(contextSlug)}" data-nav="repo" data-owner="archee" data-slug="${escapeHtml(contextSlug)}">
        ← ${en ? `Back to @archee/${escapeHtml(contextSlug)}` : `Quay lại @archee/${escapeHtml(contextSlug)}`}
      </a>
    </div>`
    : "";

  main.innerHTML = `
    ${contextBanner}
    <section class="page-hero dz-hero">
      <div>
        <div class="page-kicker">${en ? "Your Projects · New Machine Workspace" : "Dự án của bạn · Không gian tạo cỗ máy mới"}</div>
        <h1>${en ? "Your Projects · Create or Import Machine" : "Dự án của bạn · Tạo hoặc nhập cỗ máy"}</h1>
        <p class="page-lead">${
          en
            ? "Drop ANY mechanical CAD/2D/report files (.STEP, .STL, .DXF, .DWG, .PDF, .DOCX, .MP4, .ARCL) — Archee automatically converts heavy files into Archee's ultra-lightweight .arcl repo format (e.g., 17.4 MB CAD → ~48 KB .arcl) and builds all Machine Review Tabs. Work privately with your engineering team + connect AI co-engineers (just like GitHub), or publish Public to Archee Anything (Maintainer Review Queue / Instant AI CI)."
            : "Thả mọi tệp cơ khí CAD/2D/báo cáo (.STEP, .STL, .DXF, .DWG, .PDF, .DOCX, .MP4, .ARCL) — Archee tự động chuyển đổi tệp nặng sang định dạng repo .arcl siêu nhẹ (VD: 17.4 MB CAD → ~48 KB .arcl) và dựng đủ các tab duyệt máy. Làm việc riêng tư cùng đội ngũ kỹ sư + kết nối AI đồng hành (như GitHub), hoặc xuất bản Công khai lên Archee Anything (Hàng đợi Maintainer duyệt / AI CI tức thì)."
        }</p>
      </div>
      <div class="page-hero-actions">
        <a class="btn" href="/explore" data-nav="explore">← ${en ? "Explore" : "Khám phá"}</a>
        <a class="btn" href="https://studio.archee.studio" target="_blank" rel="noopener noreferrer">${en ? "Open Studio ↗" : "Mở Studio ↗"}</a>
      </div>
    </section>

    <section class="dz-shell">
      <div class="dz-github-card" data-role="github-card">
        <div class="dz-github-head">
          <div>
            <div class="dz-github-title-row">
              <strong class="dz-github-title">${
                en ? "Import from GitHub (2-Way Sync · Beta)" : "Nhập từ GitHub (Đồng bộ 2 chiều · Beta)"
              }</strong>
              <span class="dz-github-status-slot" data-role="github-status"></span>
            </div>
            <p class="dz-github-sub">${
              en
                ? "Paste any robotics or hardware GitHub repo (URDF, STEP, ROS2, MATLAB). Code stays synced with GitHub; Archee generates Calc, 2D, 3D, Simulation & Manufacturing tabs."
                : "Dán bất kỳ repo GitHub robot hoặc phần cứng nào (URDF, STEP, ROS2, MATLAB). Mã nguồn luôn đồng bộ với GitHub; Archee tự dựng tab Tính toán, 2D, 3D, Mô phỏng & Gia công."
            }</p>
          </div>
        </div>
        <div class="dz-github-controls">
          <input
            type="url"
            class="search-input dz-github-input"
            data-role="github-url"
            placeholder="https://github.com/archee-studio/open-6dof-robot-arm"
            aria-label="${en ? "GitHub repository URL" : "Liên kết kho GitHub"}"
          />
          <button type="button" class="btn btn-primary dz-github-import-btn" data-action="github-import">${
            en ? "Import Repo →" : "Nhập Repo →"
          }</button>
          <button type="button" class="btn dz-github-sample-btn" data-action="github-sample">${
            en
              ? "⚡ Try GitHub Sample: Open 6-DOF Robot (URDF + ROS2 + MATLAB)"
              : "⚡ Dùng thử mẫu GitHub: Robot 6 bậc tự do (URDF + ROS2 + MATLAB)"
          }</button>
        </div>
        <div class="dz-github-error" data-role="github-error" role="alert"></div>
      </div>

      <div class="dz-zone" data-role="dropzone" tabindex="0" role="button" aria-label="${
        en ? "Drop mechanical files or click to browse" : "Kéo thả tệp cơ khí hoặc bấm để chọn tệp"
      }">
        <input type="file" multiple class="dz-file-input" data-role="file-input" accept="${ACCEPTED_EXTS.join(",")}" />
        <div class="dz-icon" aria-hidden="true">⇪</div>
        <div class="dz-title">${
          en
            ? "Drag & drop your engineering files here"
            : "Kéo thả toàn bộ tệp thiết kế vào đây"
        }</div>
        <div class="dz-sub">${
          en
            ? "Auto-converts heavy files (.STEP, .STL, .DXF, .DWG, .PDF, .DOCX, .MP4, .ARCL) into ultra-lightweight .arcl repo format (e.g., 17.4 MB CAD → ~48 KB .arcl) & builds all Machine Review Tabs."
            : "Tự chuyển đổi tệp nặng (.STEP, .STL, .DXF, .DWG, .PDF, .DOCX, .MP4, .ARCL) sang định dạng repo .arcl siêu nhẹ (VD: 17.4 MB CAD → ~48 KB .arcl) và dựng đủ tab duyệt máy."
        }</div>
        <div class="dz-sample-row">
          <button type="button" class="btn dz-btn-browse" data-action="browse-files">${
            en ? "Browse Files" : "Chọn tệp từ máy"
          }</button>
          <button type="button" class="btn dz-btn-sample" data-action="sample-gearbox">${
            en
              ? "⚡ Try Sample: Gearbox Pack (.STEP + .DXF + .PDF + .MP4)"
              : "⚡ Dùng thử mẫu: Bộ Hộp giảm tốc (.STEP + .DXF + .PDF + .MP4)"
          }</button>
          <button type="button" class="btn dz-btn-sample" data-action="sample-robot">${
            en
              ? "⚡ Try Sample: Robotic Arm Mechanism (.STEP + .DXF + .PDF + .MP4)"
              : "⚡ Dùng thử mẫu: Cơ cấu Cánh tay Robot (.STEP + .DXF + .PDF + .MP4)"
          }</button>
        </div>
      </div>

      <div class="dz-files-card" data-role="files-panel"></div>
    </section>

    <section class="dz-preview-card" aria-label="${
      en ? "Live auto-generated Machine Review Tabs" : "Xem trước thanh tab duyệt máy tự động"
    }">
      <div class="dz-section-head">
        <div>
          <h2 class="dz-h2">${
            en ? "Live Auto-Generated Machine Review Tabs" : "Thanh Tab duyệt máy tự động sinh ra"
          }</h2>
          <p class="dz-muted">${
            en
              ? "Updates instantly as you drop or remove files."
              : "Cập nhật trực tiếp mỗi khi bạn thả thêm hoặc gỡ bớt tệp."
          }</p>
        </div>
        <span class="dz-live-pill" data-role="mapped-summary">0 ${en ? "tabs active" : "tab đang bật"}</span>
      </div>
      <div class="dz-tabbar" role="tablist" data-role="live-tabbar"></div>
      <div class="dz-tab-panel" data-role="live-tabpanel"></div>
    </section>

    <section class="dz-publish-grid">
      <div class="specs-card dz-meta-card">
        <h3>${en ? "1. Machine Identity & Standards" : "1. Định danh máy & Tiêu chuẩn"}</h3>
        <div class="dz-form-grid">
          <label class="field-stack">
            <span>${en ? "Project name (@handle/slug)" : "Tên dự án (@handle/slug)"}</span>
            <input type="text" class="search-input" data-role="meta-handle" value="@melab-me/helical-gearbox-400w" placeholder="@handle/project-slug" />
          </label>
          <label class="field-stack">
            <span>${en ? "Standard" : "Tiêu chuẩn"}</span>
            <select class="search-input" data-role="meta-standard">
              <option value="TCVN">TCVN (Vietnam National)</option>
              <option value="ISO" selected>ISO</option>
              <option value="DIN">DIN</option>
              <option value="ASME">ASME</option>
              <option value="JIS">JIS</option>
              <option value="IEC">IEC</option>
            </select>
          </label>
          <label class="field-stack">
            <span>${en ? "Origin / Lab / Workshop" : "Nguồn / Phòng lab / Xưởng"}</span>
            <input type="text" class="search-input" data-role="meta-origin" value="ME Lab · HCMC" placeholder="ME Lab · HCMC" />
          </label>
          <label class="field-stack">
            <span>${en ? "License (SPDX)" : "Giấy phép (SPDX)"}</span>
            <select class="search-input" data-role="meta-license">
              <option value="CERN-OHL-P-2.0">CERN-OHL-P-2.0</option>
              <option value="MIT">MIT</option>
              <option value="Apache-2.0">Apache-2.0</option>
              <option value="CC-BY-4.0">CC-BY-4.0</option>
            </select>
          </label>
        </div>

        <div class="dz-vis-field" style="margin-top:12px;">
          <span style="display:block;font-size:12px;font-weight:600;margin-bottom:6px;">${en ? "Visibility" : "Quyền hiển thị"}</span>
          <div class="dz-mode-toggle" role="radiogroup" aria-label="${en ? "Project visibility" : "Quyền hiển thị dự án"}">
            <button type="button" class="dz-mode-opt on" role="radio" aria-checked="true" data-visibility="private">
              <span class="dz-mode-top">
                <strong>${en ? "Private (Team + AI)" : "Riêng tư (Nhóm + AI)"}</strong>
                <span class="dz-pill dz-pill-live">${en ? "Default" : "Mặc định"}</span>
              </span>
              <span class="dz-mode-desc">${
                en
                  ? "Work privately with your engineering team + connect AI co-engineers (just like GitHub)."
                  : "Làm việc riêng tư cùng đội ngũ kỹ sư + kết nối AI đồng hành (giống GitHub)."
              }</span>
            </button>
            <button type="button" class="dz-mode-opt" role="radio" aria-checked="false" data-visibility="public">
              <span class="dz-mode-top">
                <strong>${en ? "Public (Open Registry)" : "Công khai (Kho mở)"}</strong>
                <span class="dz-pill dz-pill-beta">${en ? "Explore" : "Khám phá"}</span>
              </span>
              <span class="dz-mode-desc">${
                en
                  ? "Publish publicly to Archee Anything via Maintainer Review Queue or Instant AI CI."
                  : "Đăng công khai lên Archee Anything qua hàng đợi Maintainer duyệt hoặc AI CI tức thì."
              }</span>
            </button>
          </div>
        </div>

        <div class="dz-checks-strip" data-role="completeness-strip"></div>
      </div>

      <div class="specs-card dz-mode-card">
        <h3>${en ? "2. Publish Mode" : "2. Chế độ xuất bản"}</h3>
        <div class="dz-mode-toggle" role="radiogroup" aria-label="${en ? "Publish mode" : "Chế độ xuất bản"}">
          <button type="button" class="dz-mode-opt on" role="radio" aria-checked="true" data-mode="queue">
            <span class="dz-mode-top">
              <strong>${en ? "Maintainer Review Queue" : "Hàng đợi Maintainer duyệt"}</strong>
              <span class="dz-pill dz-pill-live">${en ? "Active now" : "Đang hoạt động"}</span>
            </span>
            <span class="dz-mode-desc">${
              en
                ? "Instant completeness check + saved receipt in browser. Maintainers verify and publish to Explore."
                : "Kiểm tra đủ định dạng ngay + lưu biên nhận trên máy. Maintainer rà soát rồi đẩy lên Khám phá."
            }</span>
          </button>
          <button type="button" class="dz-mode-opt" role="radio" aria-checked="false" data-mode="autopublish">
            <span class="dz-mode-top">
              <strong>${en ? "Instant Auto-Publish via AI Hardware CI" : "Tự xuất bản tức thì qua AI Hardware CI"}</strong>
              <span class="dz-pill dz-pill-beta">${en ? "Coming Soon / Beta" : "Sắp ra mắt / Beta"}</span>
            </span>
            <span class="dz-mode-desc">${
              en
                ? "Automated verification pipeline publishes directly with zero wait time."
                : "Chuỗi kiểm định tự động xuất bản thẳng không cần chờ duyệt."
            }</span>
          </button>
        </div>

        <div class="dz-mode-body" data-role="mode-body"></div>
        <div class="dz-validation" data-role="validation-msg"></div>
      </div>
    </section>

    <section class="dz-receipt-slot" data-role="receipt-slot"></section>
    <section class="dz-history-slot" data-role="history-slot"></section>

    <details class="dz-advanced">
      <summary class="dz-advanced-summary">${
        en ? "Advanced: Edit .arcl source directly" : "Nâng cao: Soạn thảo trực tiếp mã nguồn .arcl"
      }</summary>
      <div class="share-layout dz-advanced-body">
        <div class="specs-card">
          <h3>${en ? "Draft .arcl source" : "Bản nháp mã .arcl"}</h3>
          <label class="field-stack">
            <span>${en ? "Repository handle (handle/slug)" : "Tên định danh kho (handle/slug)"}</span>
            <input type="text" class="search-input" data-role="share-handle" value="your-handle/my-bracket" />
          </label>
          <div class="share-row">
            <label class="field-stack">
              <span>${en ? "License (SPDX)" : "Giấy phép (SPDX)"}</span>
              <select class="search-input" data-role="share-license">
                <option value="CERN-OHL-P-2.0">CERN-OHL-P-2.0</option>
                <option value="MIT">MIT</option>
                <option value="Apache-2.0">Apache-2.0</option>
                <option value="CC-BY-4.0">CC-BY-4.0</option>
              </select>
            </label>
            <label class="field-stack">
              <span>${en ? "Visibility" : "Chế độ hiển thị"}</span>
              <select class="search-input" data-role="share-visibility">
                <option value="public">public — ${en ? "public registry" : "thư viện công khai"}</option>
                <option value="unlisted">unlisted — ${en ? "link only" : "chỉ xem qua liên kết"}</option>
                <option value="private">private — ${en ? "Studio team only" : "riêng tư trong nhóm Studio"}</option>
              </select>
            </label>
          </div>
          <label class="field-stack">
            <span>${en ? ".arcl source code" : "Mã nguồn .arcl"}</span>
            <textarea class="arcl-editor" data-role="share-source" rows="12" spellcheck="false">${escapeHtml(SAMPLE_ARCL)}</textarea>
          </label>
          <div class="action-row">
            <button type="button" class="btn btn-sm" data-action="download-draft">${
              en ? "Download .arcl" : "Tải tệp .arcl"
            }</button>
            <button type="button" class="btn btn-sm" data-action="copy-cli">${
              en ? "Copy CLI command" : "Sao chép lệnh CLI"
            }</button>
          </div>
          <pre class="code-block cli-block" data-role="cli-preview"></pre>
        </div>

        <div class="code-panel">
          <div class="repo-canvas-head">
            <span>${en ? "Live syntax preview" : "Xem trước tô màu cú pháp trực tiếp"}</span>
            <span class="tier-badge tier-arc" data-role="preview-vis">public</span>
          </div>
          <pre class="code-block" data-role="share-preview">${renderArclCodeHtml(SAMPLE_ARCL)}</pre>
        </div>
      </div>
    </details>
  `;

  const dropzone = main.querySelector<HTMLElement>('[data-role="dropzone"]');
  const fileInput = main.querySelector<HTMLInputElement>('[data-role="file-input"]');
  const githubInput = main.querySelector<HTMLInputElement>('[data-role="github-url"]');
  const githubStatus = main.querySelector<HTMLElement>('[data-role="github-status"]');
  const githubErrorEl = main.querySelector<HTMLElement>('[data-role="github-error"]');
  const filesPanel = main.querySelector<HTMLElement>('[data-role="files-panel"]');
  const tabbarEl = main.querySelector<HTMLElement>('[data-role="live-tabbar"]');
  const tabpanelEl = main.querySelector<HTMLElement>('[data-role="live-tabpanel"]');
  const mappedSummary = main.querySelector<HTMLElement>('[data-role="mapped-summary"]');
  const completenessStrip = main.querySelector<HTMLElement>('[data-role="completeness-strip"]');
  const modeBody = main.querySelector<HTMLElement>('[data-role="mode-body"]');
  const validationEl = main.querySelector<HTMLElement>('[data-role="validation-msg"]');
  const receiptSlot = main.querySelector<HTMLElement>('[data-role="receipt-slot"]');
  const historySlot = main.querySelector<HTMLElement>('[data-role="history-slot"]');

  const metaHandle = main.querySelector<HTMLInputElement>('[data-role="meta-handle"]');
  const metaStandard = main.querySelector<HTMLSelectElement>('[data-role="meta-standard"]');
  const metaOrigin = main.querySelector<HTMLInputElement>('[data-role="meta-origin"]');
  const metaLicense = main.querySelector<HTMLSelectElement>('[data-role="meta-license"]');

  const groupByRole = (): Record<TabRoleId, DroppedFileItem[]> => {
    const groups: Record<TabRoleId, DroppedFileItem[]> = {
      assembly3d: [],
      drawings2d: [],
      calcReport: [],
      simulation: [],
      electrical: [],
      mediaReview: [],
      mechanism: [],
    };
    for (const f of files) {
      if (f.role !== "other") groups[f.role].push(f);
    }
    return groups;
  };

  const renderGitHubStatus = (): void => {
    if (githubStatus) {
      if (linkedGitHub) {
        githubStatus.innerHTML = `<span class="dz-github-chip" role="status">⇄ ${
          en ? "Linked to GitHub · Auto-sync on push" : "Đã liên kết GitHub · Tự đồng bộ khi push"
        }</span>`;
      } else {
        githubStatus.innerHTML = "";
      }
    }
    if (githubErrorEl) {
      githubErrorEl.textContent = githubError;
      githubErrorEl.style.display = githubError ? "block" : "none";
    }
  };

  const renderFilesList = (): void => {
    if (!filesPanel) return;
    if (files.length === 0) {
      filesPanel.innerHTML = `
        <div class="dz-empty-files">
          <span>${
            en
              ? "No files dropped yet. Drag files above or click a 1-click Sample Pack to preview."
              : "Chưa có tệp nào. Kéo tệp vào khung trên hoặc bấm 1 nút mẫu để xem thử ngay."
          }</span>
        </div>
      `;
      return;
    }
    const totalSize = files.reduce((sum, f) => sum + f.size, 0);
    const rows = files
      .map((f) => {
        const roleBadge =
          f.role === "other"
            ? `<span class="dz-role-badge dz-role-other">${en ? "Attachment" : "Tệp đính kèm"}</span>`
            : `<span class="dz-role-badge ${ROLE_META[f.role].badgeCls}">${escapeHtml(
                en ? ROLE_META[f.role].en : ROLE_META[f.role].vi,
              )}</span>`;
        return `
          <li class="dz-file-row">
            <span class="dz-file-ext">${escapeHtml(f.ext || "file")}</span>
            <span class="dz-file-name" title="${escapeHtml(f.name)}">${escapeHtml(f.name)}</span>
            <span class="dz-file-size">${escapeHtml(formatBytes(f.size))}</span>
            ${roleBadge}
            <button type="button" class="dz-file-rm" data-remove-id="${escapeHtml(f.id)}" aria-label="${
              en ? "Remove" : "Gỡ"
            } ${escapeHtml(f.name)}" title="${en ? "Remove file" : "Gỡ tệp"}">×</button>
          </li>
        `;
      })
      .join("");

    filesPanel.innerHTML = `
      <div class="dz-files-head">
        <strong>${files.length} ${en ? (files.length === 1 ? "file queued" : "files queued") : "tệp đã thả"} · ${escapeHtml(formatBytes(totalSize))}</strong>
        <button type="button" class="dz-clear-btn" data-action="clear-files">${
          en ? "Clear all" : "Xóa tất cả"
        }</button>
      </div>
      <ul class="dz-files-list">${rows}</ul>
    `;

    filesPanel.querySelectorAll<HTMLButtonElement>("[data-remove-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.removeId;
        files = files.filter((item) => item.id !== id);
        validationMsg = "";
        renderAll();
      });
    });

    filesPanel
      .querySelector<HTMLButtonElement>('[data-action="clear-files"]')
      ?.addEventListener("click", () => {
        files = [];
        linkedGitHub = null;
        githubError = "";
        validationMsg = "";
        activePreviewTab = "overview";
        renderAll();
      });
  };

  const renderLiveTabs = (): void => {
    if (!tabbarEl || !tabpanelEl) return;
    const groups = groupByRole();
    const activeRoles = (Object.keys(ROLE_META) as TabRoleId[]).filter((r) => groups[r].length > 0);
    if (mappedSummary) {
      mappedSummary.textContent = `${activeRoles.length} ${
        en ? (activeRoles.length === 1 ? "tab auto-filled" : "tabs auto-filled") : "tab tự điền"
      }`;
      mappedSummary.classList.toggle("is-active", activeRoles.length > 0);
    }

    const visibleExtraRoles = EXTRA_ROLE_TABS.filter((r) => groups[r].length > 0);
    const tabs: {
      id: typeof activePreviewTab;
      label: string;
      filled: boolean;
      count?: number;
    }[] = [
      { id: "overview", label: en ? "Overview" : "Tổng quan", filled: files.length > 0 },
      ...CORE_ROLE_TABS.map((r) => ({
        id: r,
        label: en ? ROLE_META[r].shortEn : ROLE_META[r].shortVi,
        filled: groups[r].length > 0,
        count: groups[r].length,
      })),
      ...visibleExtraRoles.map((r) => ({
        id: r,
        label: en ? ROLE_META[r].shortEn : ROLE_META[r].shortVi,
        filled: true,
        count: groups[r].length,
      })),
      { id: "issues", label: "Issues", filled: false },
      { id: "prs", label: "Pull Requests", filled: false },
      { id: "actions", label: "Actions", filled: false },
      { id: "releases", label: "Releases", filled: false },
    ];

    if (!tabs.some((t) => t.id === activePreviewTab)) {
      activePreviewTab = "overview";
    }

    tabbarEl.innerHTML = tabs
      .map((t) => {
        const isCurrent = t.id === activePreviewTab;
        const mark = t.filled && t.id !== "overview" ? ` <span class="dz-tab-check">✓</span>` : "";
        const cnt = t.count && t.count > 0 ? `<span class="dz-tab-cnt">${t.count}</span>` : "";
        return `<button type="button" role="tab" aria-selected="${isCurrent}" class="dz-tab${isCurrent ? " on" : ""}${t.filled ? " filled" : ""}" data-preview-tab="${t.id}">${escapeHtml(t.label)}${mark}${cnt}</button>`;
      })
      .join("");

    tabbarEl.querySelectorAll<HTMLButtonElement>("[data-preview-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activePreviewTab = btn.dataset.previewTab as typeof activePreviewTab;
        renderLiveTabs();
      });
    });

    if (activePreviewTab === "overview") {
      const handle = metaHandle?.value.trim() || "@handle/slug";
      const std = metaStandard?.value || "ISO";
      const origin = metaOrigin?.value.trim() || "ME Lab · HCMC";
      const lic = metaLicense?.value || "CERN-OHL-P-2.0";
      const pills = (Object.keys(ROLE_META) as TabRoleId[])
        .map((r) => {
          const count = groups[r].length;
          return `<div class="dz-map-card${count > 0 ? " on" : ""}">
            <div class="dz-map-head">
              <strong>${escapeHtml(en ? ROLE_META[r].en : ROLE_META[r].vi)}</strong>
              <span>${count > 0 ? `✓ ${count}` : "—"}</span>
            </div>
            <div class="dz-map-exts">${escapeHtml(ROLE_META[r].exts.join(" · "))}</div>
          </div>`;
        })
        .join("");
      tabpanelEl.innerHTML = `
        <div class="dz-ov-meta">
          <span class="dz-ov-chip"><strong>${escapeHtml(handle)}</strong></span>
          <span class="dz-ov-chip">${escapeHtml(std)}</span>
          <span class="dz-ov-chip">${escapeHtml(origin)}</span>
          <span class="dz-ov-chip">${escapeHtml(lic)}</span>
          <span class="dz-ov-chip">${escapeHtml(
            visibilityMode === "private"
              ? en
                ? "Private (Team + AI)"
                : "Riêng tư (Nhóm + AI)"
              : en
                ? "Public (Open Registry)"
                : "Công khai (Kho mở)",
          )}</span>
          ${
            linkedGitHub
              ? `<span class="dz-github-chip">⇄ ${
                  en ? "Linked to GitHub · Auto-sync on push" : "Đã liên kết GitHub · Tự đồng bộ khi push"
                }</span>`
              : ""
          }
        </div>
        <div class="dz-map-grid">${pills}</div>
      `;
      return;
    }

    if (
      activePreviewTab === "issues" ||
      activePreviewTab === "prs" ||
      activePreviewTab === "actions" ||
      activePreviewTab === "releases"
    ) {
      const descMap: Record<"issues" | "prs" | "actions" | "releases", { en: string; vi: string }> = {
        issues: {
          en: "Auto-provisioned engineering issue tracker for tolerances, DFM notes, and review feedback.",
          vi: "Bảng ghi nhận lỗi dung sai, góp ý DFM và trao đổi duyệt bản vẽ được tạo sẵn.",
        },
        prs: {
          en: "Hardware Pull Requests with side-by-side 3D/2D diff ready once your repo is published.",
          vi: "Pull Request cơ khí hỗ trợ so sánh diff 3D/2D ngay sau khi kho được xuất bản.",
        },
        actions: {
          en: "Automated hardware CI workflows (Collision, ISO/TCVN, DFM, TT 36, QR Seal).",
          vi: "Quy trình CI phần cứng tự động (Va chạm 3D, ISO/TCVN, DFM, TT 36, QR Seal).",
        },
        releases: {
          en: "Versioned fabrication packs with checksums and Ed25519 QR shop-floor seals.",
          vi: "Gói phát hành theo phiên bản kèm checksum và con dấu QR Ed25519 cho xưởng.",
        },
      };
      tabpanelEl.innerHTML = `<p class="dz-tab-hint">${escapeHtml(
        en ? descMap[activePreviewTab].en : descMap[activePreviewTab].vi,
      )}</p>`;
      return;
    }

    const roleFiles = groups[activePreviewTab];
    const meta = ROLE_META[activePreviewTab];
    if (roleFiles.length === 0) {
      tabpanelEl.innerHTML = `<p class="dz-tab-hint">${
        en
          ? `No files mapped to ${meta.en} yet. Drop ${meta.exts.join(", ")} to auto-populate this tab.`
          : `Chưa có tệp nào cho mục ${meta.vi}. Hãy thả ${meta.exts.join(", ")} để tự điền tab này.`
      }</p>`;
      return;
    }
    tabpanelEl.innerHTML = `
      <ul class="dz-tab-filelist">
        ${roleFiles
          .map(
            (f) => `<li>
              <span class="dz-tab-ok">✓</span>
              <span class="dz-file-name">${escapeHtml(f.name)}</span>
              <span class="dz-file-size">${escapeHtml(formatBytes(f.size))}</span>
            </li>`,
          )
          .join("")}
      </ul>
    `;
  };

  const renderCompletenessAndMode = (): void => {
    const groups = groupByRole();
    if (completenessStrip) {
      const checks = [
        { label: en ? "3D Model" : "Mô hình 3D", ok: groups.assembly3d.length > 0 },
        { label: en ? "2D Drawing" : "Bản vẽ 2D", ok: groups.drawings2d.length > 0 },
        { label: en ? "Calc / BOM" : "Thuyết minh / BOM", ok: groups.calcReport.length > 0 },
        { label: en ? "Sim / PCB / Control / Media" : "Mô phỏng / PCB / Code / Video", ok: groups.simulation.length + groups.electrical.length + groups.mechanism.length + groups.mediaReview.length > 0 },
      ];
      completenessStrip.innerHTML = checks
        .map(
          (c) => `<span class="dz-check-chip${c.ok ? " ok" : ""}">${c.ok ? "✓" : "○"} ${escapeHtml(c.label)}</span>`,
        )
        .join("");
    }

    main.querySelectorAll<HTMLButtonElement>("[data-visibility]").forEach((btn) => {
      const on = btn.dataset.visibility === visibilityMode;
      btn.classList.toggle("on", on);
      btn.setAttribute("aria-checked", String(on));
    });

    main.querySelectorAll<HTMLButtonElement>("[data-mode]").forEach((btn) => {
      const on = btn.dataset.mode === publishMode;
      btn.classList.toggle("on", on);
      btn.setAttribute("aria-checked", String(on));
    });

    if (modeBody) {
      if (publishMode === "queue") {
        modeBody.innerHTML = `
          <div class="dz-queue-box">
            <p class="dz-muted">${
              en
                ? "Runs instant client-side format check and saves your submission receipt locally in Archee Anything."
                : "Chạy kiểm tra định dạng ngay trên máy và lưu biên nhận hàng đợi trong Archee Anything."
            }</p>
            <button type="button" class="btn btn-primary dz-submit-btn" data-action="submit-queue">
              ${en ? "Submit to Maintainer Review Queue →" : "Nộp vào hàng đợi Maintainer duyệt →"}
            </button>
          </div>
        `;
        modeBody
          .querySelector<HTMLButtonElement>('[data-action="submit-queue"]')
          ?.addEventListener("click", handleSubmitQueue);
      } else {
        const ciChecks = [
          { name: "3D Collision", note: en ? "Zero-interference assembly sweep" : "Quét va chạm lắp ráp 3D" },
          { name: "ISO/TCVN", note: en ? "Tolerance, title block & BOM lint" : "Soát dung sai, khung tên & BOM" },
          { name: "DFM 3-Axis", note: en ? "Tool access, thin walls & fillets" : "Kiểm góc dao, thành mỏng & bo góc" },
          { name: "TT 36 Safety Law", note: en ? "VN mandatory machinery safety gate" : "Cổng an toàn máy theo TT 36" },
          { name: "QR Seal", note: en ? "Ed25519 signed shop-floor QR pack" : "Ký số Ed25519 cho bản vẽ in xưởng" },
        ];
        modeBody.innerHTML = `
          <div class="dz-ci-box">
            <div class="dz-ci-head">
              <strong>${en ? "5 Automated Hardware CI Gates" : "5 cổng kiểm định AI Hardware CI tự động"}</strong>
              <span class="dz-pill dz-pill-beta">${en ? "Zero wait time · Coming Soon" : "Không chờ duyệt · Sắp ra mắt"}</span>
            </div>
            <ul class="dz-ci-list">
              ${ciChecks
                .map(
                  (c) => `<li>
                    <span class="dz-ci-dot"></span>
                    <strong>${escapeHtml(c.name)}</strong>
                    <span class="dz-muted">${escapeHtml(c.note)}</span>
                  </li>`,
                )
                .join("")}
            </ul>
            <button type="button" class="btn dz-submit-btn" disabled>
              ${en ? "Instant Auto-Publish (Beta Opening Soon)" : "Tự xuất bản tức thì (Sắp mở Beta)"}
            </button>
          </div>
        `;
      }
    }

    if (validationEl) {
      validationEl.textContent = validationMsg;
      validationEl.style.display = validationMsg ? "block" : "none";
    }
  };

  const renderReceipt = (): void => {
    if (!receiptSlot) return;
    if (!lastReceipt) {
      receiptSlot.innerHTML = "";
      return;
    }
    const r = lastReceipt;
    const templateHref = `/@${encodeURIComponent(r.templateOwner)}/${encodeURIComponent(r.templateSlug)}`;
    receiptSlot.innerHTML = `
      <div class="dz-receipt-card" role="status">
        <div class="dz-receipt-top">
          <div>
            <div class="dz-receipt-kicker">${escapeHtml(r.id)} · ${escapeHtml(r.status)}</div>
            <h3>${en ? "Bundle queued for Maintainer Review" : "Đã ghi nhận gói hồ sơ vào hàng đợi duyệt"}</h3>
            <p class="dz-muted">${escapeHtml(r.handle)} · ${escapeHtml(r.standard)} · ${escapeHtml(r.origin)} · ${escapeHtml(r.license)}</p>
          </div>
          <span class="dz-receipt-badge">✓ ${r.fileCount} ${en ? "files" : "tệp"} · ${escapeHtml(formatBytes(r.totalBytes))}</span>
        </div>
        <div class="dz-receipt-tabs">
          ${r.roles
            .map((role) => `<span class="dz-role-badge ${ROLE_META[role].badgeCls}">${escapeHtml(en ? ROLE_META[role].en : ROLE_META[role].vi)} ✓</span>`)
            .join("")}
        </div>
        <div class="dz-receipt-actions">
          <a class="btn btn-primary" href="${templateHref}" data-nav="repo" data-owner="${escapeHtml(r.templateOwner)}" data-slug="${escapeHtml(r.templateSlug)}">
            ${en ? "Preview on Flagship Template →" : "Xem thử trên Mẫu Flagship →"}
          </a>
          <span class="dz-muted">${en ? `Saved locally in ${SUBMISSIONS_KEY}` : `Đã lưu cục bộ tại ${SUBMISSIONS_KEY}`}</span>
        </div>
      </div>
    `;
  };

  const renderHistory = (): void => {
    if (!historySlot) return;
    if (existingReceipts.length === 0) {
      historySlot.innerHTML = "";
      return;
    }
    const rows = existingReceipts
      .slice(0, 4)
      .map(
        (r) => `<div class="dz-hist-row">
          <span class="dz-hist-id">${escapeHtml(r.id)}</span>
          <span class="dz-hist-handle">${escapeHtml(r.handle)}</span>
          <span class="dz-hist-meta">${escapeHtml(r.standard)} · ${r.fileCount} ${en ? "files" : "tệp"}</span>
          <span class="dz-pill dz-pill-live">${escapeHtml(r.status)}</span>
        </div>`,
      )
      .join("");
    historySlot.innerHTML = `
      <div class="dz-history-card">
        <div class="dz-history-head">
          <strong>${en ? "Recent local submissions" : "Biên nhận nộp gần đây trên máy"}</strong>
          <span class="dz-muted">${existingReceipts.length} ${en ? "saved" : "đã lưu"}</span>
        </div>
        <div class="dz-hist-list">${rows}</div>
      </div>
    `;
  };

  const renderAll = (): void => {
    renderGitHubStatus();
    renderFilesList();
    renderLiveTabs();
    renderCompletenessAndMode();
    renderReceipt();
    renderHistory();
  };

  const importFromGitHub = (rawUrl: string): void => {
    const parsed = parseGitHubRepoUrl(rawUrl);
    if (!parsed) {
      githubError = en
        ? "Please enter a valid GitHub repo URL (e.g. https://github.com/owner/repo)."
        : "Vui lòng nhập liên kết repo GitHub hợp lệ (VD: https://github.com/owner/repo).";
      renderGitHubStatus();
      githubInput?.focus();
      return;
    }
    githubError = "";
    linkedGitHub = parsed;
    if (githubInput) githubInput.value = parsed.url;
    files = GITHUB_EXTRACTED_FILES.map((f) => ({ ...f, id: makeFileId() }));
    if (metaHandle) metaHandle.value = `${parsed.owner}/${parsed.repo}`;
    if (metaOrigin) metaOrigin.value = `GitHub Sync · ${parsed.owner}`;
    if (metaStandard) metaStandard.value = "ISO";
    if (metaLicense) metaLicense.value = "Apache-2.0";
    templateTarget = { owner: "archee", slug: "robot-hai-ca-phe" };
    activePreviewTab = "overview";
    validationMsg = "";
    lastReceipt = null;
    renderAll();
  };

  const addFileList = (incoming: FileList | File[]): void => {
    const arr = Array.from(incoming);
    if (arr.length === 0) return;
    const added: DroppedFileItem[] = arr.map((f) => {
      const ext = detectExtension(f.name);
      return {
        id: makeFileId(),
        name: f.name,
        size: f.size,
        ext,
        role: detectRole(ext),
      };
    });
    files = [...files, ...added];
    validationMsg = "";
    renderAll();
  };

  const loadSample = (key: "gearbox" | "robot"): void => {
    const sample = SAMPLE_PACKS[key];
    files = sample.files.map((f) => ({ ...f, id: makeFileId() }));
    if (metaHandle) metaHandle.value = sample.handle;
    if (metaStandard) metaStandard.value = sample.standard;
    if (metaOrigin) metaOrigin.value = sample.origin;
    if (metaLicense) metaLicense.value = sample.license;
    templateTarget = { owner: sample.templateOwner, slug: sample.templateSlug };
    activePreviewTab = "overview";
    validationMsg = "";
    lastReceipt = null;
    renderAll();
  };

  const handleSubmitQueue = (): void => {
    if (files.length === 0) {
      validationMsg = en
        ? "Drop at least 1 engineering file (or click a Sample Pack above) before submitting."
        : "Hãy thả ít nhất 1 tệp thiết kế (hoặc bấm 1 nút dùng thử mẫu phía trên) trước khi nộp.";
      renderCompletenessAndMode();
      return;
    }
    const handle = metaHandle?.value.trim() || "@anonymous/machine-pack";
    const standard = metaStandard?.value || "ISO";
    const origin = metaOrigin?.value.trim() || "Independent Workshop";
    const license = metaLicense?.value || "CERN-OHL-P-2.0";
    const roles = Array.from(
      new Set(files.map((f) => f.role).filter((r): r is TabRoleId => r !== "other")),
    );
    const totalBytes = files.reduce((sum, f) => sum + f.size, 0);

    const receipt: SubmissionReceipt = {
      id: makeReceiptId(),
      createdAt: new Date().toISOString(),
      handle,
      standard,
      origin,
      license,
      visibility: visibilityMode,
      mode: "maintainer_queue",
      status: "Pending Review",
      fileCount: files.length,
      totalBytes,
      roles,
      files: files.map((f) => ({ name: f.name, size: f.size, role: f.role })),
      templateOwner: templateTarget.owner,
      templateSlug: templateTarget.slug,
    };
    existingReceipts = saveSubmission(receipt);
    lastReceipt = receipt;
    validationMsg = "";
    renderAll();
    receiptSlot?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  // Wire Drag & Drop
  dropzone?.addEventListener("dragover", (ev) => {
    ev.preventDefault();
    dropzone.classList.add("is-dragover");
  });
  dropzone?.addEventListener("dragleave", (ev) => {
    if (ev.target === dropzone) dropzone.classList.remove("is-dragover");
  });
  dropzone?.addEventListener("drop", (ev) => {
    ev.preventDefault();
    dropzone.classList.remove("is-dragover");
    if (ev.dataTransfer?.files?.length) addFileList(ev.dataTransfer.files);
  });

  main.querySelector<HTMLButtonElement>('[data-action="browse-files"]')?.addEventListener("click", (ev) => {
    ev.stopPropagation();
    fileInput?.click();
  });
  dropzone?.addEventListener("click", (ev) => {
    if ((ev.target as HTMLElement).closest("button")) return;
    fileInput?.click();
  });
  dropzone?.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter" || ev.key === " ") {
      ev.preventDefault();
      fileInput?.click();
    }
  });
  fileInput?.addEventListener("change", () => {
    if (fileInput.files?.length) {
      addFileList(fileInput.files);
      fileInput.value = "";
    }
  });

  main.querySelector<HTMLButtonElement>('[data-action="github-import"]')?.addEventListener("click", () => {
    importFromGitHub(githubInput?.value ?? "");
  });
  githubInput?.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter") {
      ev.preventDefault();
      importFromGitHub(githubInput.value);
    }
  });
  githubInput?.addEventListener("input", () => {
    if (githubError) {
      githubError = "";
      renderGitHubStatus();
    }
  });
  main.querySelector<HTMLButtonElement>('[data-action="github-sample"]')?.addEventListener("click", () => {
    importFromGitHub(GITHUB_SAMPLE_URL);
  });

  main.querySelector<HTMLButtonElement>('[data-action="sample-gearbox"]')?.addEventListener("click", (ev) => {
    ev.stopPropagation();
    loadSample("gearbox");
  });
  main.querySelector<HTMLButtonElement>('[data-action="sample-robot"]')?.addEventListener("click", (ev) => {
    ev.stopPropagation();
    loadSample("robot");
  });

  // Wire Visibility toggle
  main.querySelectorAll<HTMLButtonElement>("[data-visibility]").forEach((btn) => {
    btn.addEventListener("click", () => {
      visibilityMode = btn.dataset.visibility === "public" ? "public" : "private";
      renderCompletenessAndMode();
      if (activePreviewTab === "overview") renderLiveTabs();
    });
  });

  // Wire Publish mode toggle
  main.querySelectorAll<HTMLButtonElement>("[data-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      publishMode = btn.dataset.mode === "autopublish" ? "autopublish" : "queue";
      validationMsg = "";
      renderCompletenessAndMode();
    });
  });

  // Live metadata sync into Overview preview tab
  [metaHandle, metaStandard, metaOrigin, metaLicense].forEach((el) => {
    el?.addEventListener("input", () => {
      if (activePreviewTab === "overview") renderLiveTabs();
    });
    el?.addEventListener("change", () => {
      if (activePreviewTab === "overview") renderLiveTabs();
    });
  });

  renderAll();

  // Preserve existing Advanced .arcl editor workflow
  const handleInput = main.querySelector<HTMLInputElement>('[data-role="share-handle"]');
  const licenseSelect = main.querySelector<HTMLSelectElement>('[data-role="share-license"]');
  const visSelect = main.querySelector<HTMLSelectElement>('[data-role="share-visibility"]');
  const sourceArea = main.querySelector<HTMLTextAreaElement>('[data-role="share-source"]');
  const preview = main.querySelector<HTMLElement>('[data-role="share-preview"]');
  const visBadge = main.querySelector<HTMLElement>('[data-role="preview-vis"]');
  const cliPreview = main.querySelector<HTMLElement>('[data-role="cli-preview"]');

  const syncArcl = (): void => {
    const handle = handleInput?.value.trim() || "your-handle/my-bracket";
    const license = licenseSelect?.value || "CERN-OHL-P-2.0";
    const visibility = visSelect?.value || "public";
    const source = sourceArea?.value ?? SAMPLE_ARCL;
    if (preview) preview.innerHTML = renderArclCodeHtml(source);
    if (visBadge) visBadge.textContent = visibility;
    if (cliPreview) {
      cliPreview.textContent = `archee push ${handle} ./rec --license ${license} --visibility ${visibility}`;
    }
  };

  handleInput?.addEventListener("input", syncArcl);
  licenseSelect?.addEventListener("change", syncArcl);
  visSelect?.addEventListener("change", syncArcl);
  sourceArea?.addEventListener("input", syncArcl);
  syncArcl();

  main
    .querySelector<HTMLButtonElement>('button[data-action="download-draft"]')
    ?.addEventListener("click", () => {
      const slug = (handleInput?.value.split("/")[1] ?? "design").replaceAll(
        /[^a-zA-Z0-9_-]/g,
        "-",
      );
      triggerFileDownload(
        `${slug}.arcl`,
        sourceArea?.value ?? SAMPLE_ARCL,
        "text/plain;charset=utf-8",
      );
    });

  const copyBtn = main.querySelector<HTMLButtonElement>('button[data-action="copy-cli"]');
  copyBtn?.addEventListener("click", () => {
    const cmd = cliPreview?.textContent ?? "";
    if (navigator.clipboard && cmd) {
      void navigator.clipboard.writeText(cmd);
    }
    copyBtn.textContent = en ? "Copied ✓" : "Đã sao chép ✓";
    setTimeout(() => {
      copyBtn.textContent = en ? "Copy CLI command" : "Sao chép lệnh CLI";
    }, 1500);
  });
}
