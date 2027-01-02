import { escapeHtml } from "./html";
import { REAL_MACHINE_MEDIA } from "./real-media";

export type UnifiedSourceKind =
  | "github"
  | "cad"
  | "video"
  | "paper"
  | "matlab"
  | "cots"
  | "drawing"
  | "web";

export interface UnifiedSourceItem {
  id: string;
  kind: UnifiedSourceKind;
  url: string;
  label: string;
  provider: string;
  identifier: string;
  targetTab: string;
  addedAt: string;
  seeded?: boolean;
}

export const UNIFIED_SOURCES_KEY_PREFIX = "archee-unified-sources-v3:";
export const UNIFIED_DRAFTS_KEY = "archee-unified-drafts-v3";

const KIND_ORDER: readonly UnifiedSourceKind[] = [
  "cad",
  "github",
  "drawing",
  "video",
  "paper",
  "matlab",
  "cots",
  "web",
];

interface KindMeta {
  short: string;
  labelVi: string;
  labelEn: string;
  tabLabelVi: string;
  tabLabelEn: string;
  targetTab: string;
  accent: string;
}

const KIND_META: Readonly<Record<UnifiedSourceKind, KindMeta>> = {
  github: {
    short: "GitHub",
    labelVi: "Mã nguồn & Firmware",
    labelEn: "Code & Firmware",
    tabLabelVi: "Điều khiển",
    tabLabelEn: "Control",
    targetTab: "control",
    accent: "#a78bfa",
  },
  cad: {
    short: "CAD",
    labelVi: "Mô hình 3D / CAD",
    labelEn: "3D CAD Portal",
    tabLabelVi: "3D",
    tabLabelEn: "3D",
    targetTab: "3d",
    accent: "#38bdf8",
  },
  video: {
    short: "YouTube",
    labelVi: "Video thực tế",
    labelEn: "Build & Run Video",
    tabLabelVi: "Tổng quan",
    tabLabelEn: "Overview",
    targetTab: "overview",
    accent: "#f87171",
  },
  paper: {
    short: "Paper",
    labelVi: "Bài báo khoa học",
    labelEn: "Academic Paper",
    tabLabelVi: "Tính toán",
    tabLabelEn: "Calc",
    targetTab: "calc",
    accent: "#fbbf24",
  },
  matlab: {
    short: "MATLAB",
    labelVi: "MATLAB / Simulink",
    labelEn: "MATLAB / Simulink",
    tabLabelVi: "Mô phỏng",
    tabLabelEn: "Sim",
    targetTab: "sim",
    accent: "#fb923c",
  },
  cots: {
    short: "COTS",
    labelVi: "Linh kiện tiêu chuẩn",
    labelEn: "COTS Standard Part",
    tabLabelVi: "Gia công / BOM",
    tabLabelEn: "Manufacturing",
    targetTab: "manufacturing",
    accent: "#34d399",
  },
  drawing: {
    short: "Drawing",
    labelVi: "Bản vẽ 2D / Hồ sơ",
    labelEn: "2D Drawing / Cloud",
    tabLabelVi: "Bản vẽ 2D",
    tabLabelEn: "2D",
    targetTab: "2d",
    accent: "#60a5fa",
  },
  web: {
    short: "Web",
    labelVi: "Liên kết kỹ thuật",
    labelEn: "Engineering Link",
    tabLabelVi: "Tổng quan",
    tabLabelEn: "Overview",
    targetTab: "overview",
    accent: "#94a3b8",
  },
};

function cleanSegment(seg: string): string {
  try {
    return decodeURIComponent(seg).trim();
  } catch {
    return seg.trim();
  }
}

function titleFromSlug(slug: string): string {
  const cleaned = slug
    .replace(/\.[a-z0-9]{2,5}$/i, "")
    .replace(/[-_]+/g, " ")
    .trim();
  if (!cleaned) return slug;
  return cleaned.length > 56 ? `${cleaned.slice(0, 53)}…` : cleaned;
}

function isDrawingFileExt(input: string): boolean {
  return /\.(pdf|dwg|dxf)(\?|#|$)/i.test(input.trim());
}

/**
 * Normalize raw URL or bare engineering filename into a safe URL object or drawing file descriptor.
 */
function normalizeInputUrl(raw: string): { kind: "url"; url: URL } | { kind: "file"; filename: string } | null {
  const trimmed = raw.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;

  // Disallow dangerous schemes explicitly
  if (/^(javascript|data|vbscript|blob|file):/i.test(trimmed)) return null;

  // Bare local drawing filename (e.g. "sheet-A3.dwg", "assembly.pdf", "profile.dxf")
  if (!trimmed.includes("://") && !trimmed.includes("/") && isDrawingFileExt(trimmed)) {
    return { kind: "file", filename: trimmed };
  }

  let candidate = trimmed;
  if (!/^https?:\/\//i.test(candidate)) {
    // Allow pasting domain without protocol (e.g., "github.com/org/repo" or "www.grabcad.com/...")
    if (/^[a-z0-9-]+(\.[a-z0-9-]+)+([/:?#]|$)/i.test(candidate)) {
      candidate = `https://${candidate}`;
    } else {
      return null;
    }
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    if (!parsed.hostname || !parsed.hostname.includes(".")) return null;
    return { kind: "url", url: parsed };
  } catch {
    return null;
  }
}

/**
 * Smart URL & file auto-classifier across major scattered engineering silos.
 * Zero fake scraping: extracts only real hostname, path identifiers, DOI, arXiv ID, YouTube ID, or part code.
 */
export function classifyEngineeringSource(
  rawUrl: string,
): Omit<UnifiedSourceItem, "id" | "addedAt"> | null {
  const normalized = normalizeInputUrl(rawUrl);
  if (!normalized) return null;

  if (normalized.kind === "file") {
    const filename = normalized.filename;
    const ext = filename.split(".").pop()?.toUpperCase() || "FILE";
    return {
      kind: "drawing",
      url: `#local-file:${encodeURIComponent(filename)}`,
      label: filename,
      provider: `${ext} File`,
      identifier: filename,
      targetTab: "2d",
    };
  }

  const u = normalized.url;
  const host = u.hostname.toLowerCase().replace(/^www\./, "");
  const path = u.pathname;
  const parts = path.split("/").filter(Boolean).map(cleanSegment);
  const fullUrl = u.toString();

  // 1. GitHub
  if (host === "github.com" || host === "gist.github.com") {
    if (host === "gist.github.com" && parts.length >= 2) {
      const id = `${parts[0]}/${parts[1]}`;
      return {
        kind: "github",
        url: fullUrl,
        label: `Gist · ${id}`,
        provider: "GitHub Gist",
        identifier: id,
        targetTab: "control",
      };
    }
    if (parts.length >= 2) {
      const owner = parts[0] ?? "";
      const repo = (parts[1] ?? "").replace(/\.git$/i, "");
      const id = `${owner}/${repo}`;
      return {
        kind: "github",
        url: fullUrl,
        label: id,
        provider: "GitHub",
        identifier: id,
        targetTab: "control",
      };
    }
    return {
      kind: "github",
      url: fullUrl,
      label: parts[0] ? `github.com/${parts[0]}` : "GitHub Repository",
      provider: "GitHub",
      identifier: parts[0] || "github.com",
      targetTab: "control",
    };
  }

  // 2. YouTube
  if (
    host === "youtube.com" ||
    host === "m.youtube.com" ||
    host === "music.youtube.com" ||
    host === "youtu.be"
  ) {
    let videoId = "";
    if (host === "youtu.be") {
      videoId = parts[0] || "";
    } else if (path.startsWith("/watch")) {
      videoId = u.searchParams.get("v") || "";
    } else if (parts[0] === "shorts" || parts[0] === "embed" || parts[0] === "live") {
      videoId = parts[1] || "";
    }
    const cleanId = videoId.replace(/[^a-zA-Z0-9_-]/g, "");
    return {
      kind: "video",
      url: fullUrl,
      label: cleanId ? `YouTube · ${cleanId}` : `YouTube · ${parts.join("/") || "Video"}`,
      provider: "YouTube",
      identifier: cleanId || parts[0] || "video",
      targetTab: "overview",
    };
  }

  // 3. CAD Portals
  if (
    host === "grabcad.com" ||
    host === "cad.onshape.com" ||
    host === "printables.com" ||
    host === "makerworld.com" ||
    host === "thangs.com" ||
    host === "thingiverse.com" ||
    host === "inventorwizard.nl" ||
    host === "traceparts.com" ||
    host.endsWith(".traceparts.com")
  ) {
    if (host === "grabcad.com") {
      const idx = parts.indexOf("library");
      const slug = (idx >= 0 ? parts[idx + 1] : parts[parts.length - 1]) || "model";
      return {
        kind: "cad",
        url: fullUrl,
        label: `GrabCAD · ${titleFromSlug(slug)}`,
        provider: "GrabCAD",
        identifier: slug,
        targetTab: "3d",
      };
    }
    if (host === "cad.onshape.com") {
      const docIdx = parts.indexOf("documents");
      const docRaw = docIdx >= 0 ? parts[docIdx + 1] : undefined;
      const docId = docRaw ? docRaw.slice(0, 16) : parts[0] || "document";
      return {
        kind: "cad",
        url: fullUrl,
        label: `Onshape · ${docId}`,
        provider: "Onshape",
        identifier: docId,
        targetTab: "3d",
      };
    }
    if (host === "printables.com") {
      const modelSeg = parts.find((p) => /^\d+/.test(p)) || parts[parts.length - 1] || "model";
      return {
        kind: "cad",
        url: fullUrl,
        label: `Printables · ${titleFromSlug(modelSeg)}`,
        provider: "Printables",
        identifier: modelSeg,
        targetTab: "3d",
      };
    }
    if (host === "makerworld.com") {
      const modelSeg = parts.find((p) => /^\d+/.test(p)) || parts[parts.length - 1] || "model";
      return {
        kind: "cad",
        url: fullUrl,
        label: `MakerWorld · ${titleFromSlug(modelSeg)}`,
        provider: "MakerWorld",
        identifier: modelSeg,
        targetTab: "3d",
      };
    }
    if (host === "thangs.com") {
      const modelSeg = parts[parts.length - 1] || "model";
      return {
        kind: "cad",
        url: fullUrl,
        label: `Thangs · ${titleFromSlug(modelSeg)}`,
        provider: "Thangs",
        identifier: modelSeg,
        targetTab: "3d",
      };
    }
    if (host === "thingiverse.com") {
      const thingMatch = path.match(/thing:(\d+)/i);
      const id = thingMatch ? `thing:${thingMatch[1]}` : parts[parts.length - 1] || "thing";
      return {
        kind: "cad",
        url: fullUrl,
        label: `Thingiverse · ${id}`,
        provider: "Thingiverse",
        identifier: id,
        targetTab: "3d",
      };
    }
    if (host === "inventorwizard.nl") {
      const codeMatch = fullUrl.match(/P\d{4}/i);
      const id = codeMatch ? codeMatch[0].toUpperCase() : parts[parts.length - 1] || "blueprints";
      return {
        kind: "cad",
        url: fullUrl,
        label: `InventorWizard · ${id}`,
        provider: "InventorWizard",
        identifier: id,
        targetTab: "3d",
      };
    }
    // TraceParts
    const tpId = parts[parts.length - 1] || u.searchParams.get("PartID") || "part";
    return {
      kind: "cad",
      url: fullUrl,
      label: `TraceParts · ${titleFromSlug(tpId)}`,
      provider: "TraceParts",
      identifier: tpId,
      targetTab: "3d",
    };
  }

  // 4. Academic Papers
  if (
    host === "arxiv.org" ||
    host === "doi.org" ||
    host === "dx.doi.org" ||
    host === "openalex.org" ||
    host === "ieeexplore.ieee.org" ||
    host === "sciencedirect.com"
  ) {
    if (host === "arxiv.org") {
      const id = parts.slice(1).join("/").replace(/\.pdf$/i, "") || parts[0] || "arxiv";
      return {
        kind: "paper",
        url: fullUrl,
        label: `arXiv:${id}`,
        provider: "arXiv",
        identifier: id,
        targetTab: "calc",
      };
    }
    if (host === "doi.org" || host === "dx.doi.org") {
      const doi = parts.join("/") || "10.xxxx";
      return {
        kind: "paper",
        url: fullUrl,
        label: `DOI · ${doi}`,
        provider: "DOI",
        identifier: doi,
        targetTab: "calc",
      };
    }
    if (host === "openalex.org") {
      const workId = parts.find((p) => /^[WwAaIiCcSs]\d+$/.test(p)) || parts[parts.length - 1] || "work";
      return {
        kind: "paper",
        url: fullUrl,
        label: `OpenAlex · ${workId.toUpperCase()}`,
        provider: "OpenAlex",
        identifier: workId.toUpperCase(),
        targetTab: "calc",
      };
    }
    if (host === "ieeexplore.ieee.org") {
      const docMatch = path.match(/document\/(\d+)/i);
      const docId = docMatch ? `IEEE-${docMatch[1]}` : parts[parts.length - 1] || "ieee";
      return {
        kind: "paper",
        url: fullUrl,
        label: `IEEE Xplore · ${docId}`,
        provider: "IEEE Xplore",
        identifier: docId,
        targetTab: "calc",
      };
    }
    // ScienceDirect
    const pii = parts[parts.length - 1] || "article";
    return {
      kind: "paper",
      url: fullUrl,
      label: `ScienceDirect · ${pii.slice(0, 22)}`,
      provider: "ScienceDirect",
      identifier: pii,
      targetTab: "calc",
    };
  }

  // 5. MATLAB / Simulink
  if (host === "mathworks.com" || host.endsWith(".mathworks.com")) {
    const feMatch = path.match(/fileexchange\/(\d+)(?:-([^/]+))?/i);
    const id = feMatch?.[1] || parts[parts.length - 1] || "matlabcentral";
    const niceName = feMatch?.[2] ? titleFromSlug(feMatch[2]) : id;
    const isFileExchange = /matlabcentral\/fileexchange/i.test(path);
    return {
      kind: "matlab",
      url: fullUrl,
      label: isFileExchange ? `MATLAB File Exchange · ${niceName}` : `MathWorks · ${niceName}`,
      provider: "MathWorks",
      identifier: id,
      targetTab: "sim",
    };
  }

  // 6. COTS Standard Parts
  if (
    host === "mcmaster.com" ||
    host === "skf.com" ||
    host.includes("misumi") ||
    host === "festo.com" ||
    host === "boschrexroth.com"
  ) {
    let provider = "COTS";
    if (host === "mcmaster.com") provider = "McMaster-Carr";
    else if (host === "skf.com") provider = "SKF";
    else if (host.includes("misumi")) provider = "MISUMI";
    else if (host === "festo.com") provider = "Festo";
    else if (host === "boschrexroth.com") provider = "Bosch Rexroth";

    const code = parts[parts.length - 1] || u.searchParams.get("partNumber") || host;
    return {
      kind: "cots",
      url: fullUrl,
      label: `${provider} · ${code.slice(0, 32)}`,
      provider,
      identifier: code,
      targetTab: "manufacturing",
    };
  }

  // 7. Cloud / Exam Drawings (.pdf, .dwg, .dxf, Google Drive, LMS)
  if (host === "drive.google.com" || /^lms\./i.test(host) || isDrawingFileExt(path)) {
    let provider = "Drawing";
    let id = parts[parts.length - 1] || host;
    if (host === "drive.google.com") {
      provider = "Google Drive";
      const fileMatch = path.match(/\/d\/([^/]+)/);
      id = (fileMatch?.[1] ? fileMatch[1].slice(0, 14) : u.searchParams.get("id")?.slice(0, 14)) || "drive-file";
    } else if (/^lms\./i.test(host)) {
      provider = `LMS (${host.replace(/^lms\./i, "")})`;
      id = u.searchParams.get("id") || parts[parts.length - 1] || "course";
    } else {
      const ext = path.split(".").pop()?.toUpperCase() || "DOC";
      provider = `${ext} Drawing`;
    }
    return {
      kind: "drawing",
      url: fullUrl,
      label: `${provider} · ${id}`,
      provider,
      identifier: id,
      targetTab: "2d",
    };
  }

  // 8. Generic valid engineering URL
  const shortPath = parts.length > 0 ? `/${parts.slice(0, 2).join("/")}` : "";
  const id = `${host}${shortPath}`;
  return {
    kind: "web",
    url: fullUrl,
    label: id.length > 48 ? `${id.slice(0, 45)}…` : id,
    provider: host,
    identifier: id,
    targetTab: "overview",
  };
}

// ============================================================================
// Seeded Authentic Sources (zero fake links; reuses real-media.ts + real origins)
// ============================================================================

const INVENTORWIZARD_ARCHIVE_URL = "https://www.inventorwizard.nl/";

const SEEDED_PROVENANCE_META: Readonly<
  Record<string, Omit<UnifiedSourceItem, "id" | "addedAt" | "seeded">[]>
> = {
  "steam-engine-p0003": [
    {
      kind: "cad",
      url: INVENTORWIZARD_ARCHIVE_URL,
      label: "InventorWizard P0003 · Vertical Steam Engine (44p A1+A3)",
      provider: "InventorWizard",
      identifier: "P0003",
      targetTab: "3d",
    },
  ],
  "stirling-engine-p0006": [
    {
      kind: "cad",
      url: INVENTORWIZARD_ARCHIVE_URL,
      label: "InventorWizard P0006 · Horizontal Stirling Engine (27p A2+A3)",
      provider: "InventorWizard",
      identifier: "P0006",
      targetTab: "3d",
    },
  ],
  "twin-steam-engine-p0001": [
    {
      kind: "cad",
      url: INVENTORWIZARD_ARCHIVE_URL,
      label: "InventorWizard GOM P0001 · Twin Cylinder Steam Engine",
      provider: "InventorWizard",
      identifier: "GOM P0001",
      targetTab: "3d",
    },
  ],
  "factory-twin-steam-p0002": [
    {
      kind: "cad",
      url: INVENTORWIZARD_ARCHIVE_URL,
      label: "InventorWizard GOM P0002 · Factory Twin Steam Engine",
      provider: "InventorWizard",
      identifier: "GOM P0002",
      targetTab: "3d",
    },
  ],
  "beam-engine-pump-p0004": [
    {
      kind: "cad",
      url: INVENTORWIZARD_ARCHIVE_URL,
      label: "InventorWizard GOM P0004 · Beam Engine & Pump",
      provider: "InventorWizard",
      identifier: "GOM P0004",
      targetTab: "3d",
    },
  ],
  "vertical-stirling-p0005": [
    {
      kind: "cad",
      url: INVENTORWIZARD_ARCHIVE_URL,
      label: "InventorWizard GOM P0005 · Vertical Stirling Engine",
      provider: "InventorWizard",
      identifier: "GOM P0005",
      targetTab: "3d",
    },
  ],
  "radial-pneumatic-p0007": [
    {
      kind: "cad",
      url: INVENTORWIZARD_ARCHIVE_URL,
      label: "InventorWizard GOM P0007 · Radial Pneumatic Engine",
      provider: "InventorWizard",
      identifier: "GOM P0007",
      targetTab: "3d",
    },
  ],
  "toggle-clamp-p0008": [
    {
      kind: "cad",
      url: INVENTORWIZARD_ARCHIVE_URL,
      label: "InventorWizard GOM P0008 · Toggle Clamp Mechanism",
      provider: "InventorWizard",
      identifier: "GOM P0008",
      targetTab: "3d",
    },
  ],
  "de2-hk241-gearbox": [
    {
      kind: "drawing",
      url: "https://hcmut.edu.vn/",
      label: "HCMUT ME2089 · Đề 2 HK241 (Hộp giảm tốc)",
      provider: "HCMUT Exam",
      identifier: "ME2089-HK241-De2",
      targetTab: "2d",
    },
  ],
  "me2089-no01-bearing": [
    {
      kind: "drawing",
      url: "https://hcmut.edu.vn/",
      label: "HCMUT ME2089 · No.01 Bearing Housing",
      provider: "HCMUT Exam",
      identifier: "ME2089-No01",
      targetTab: "2d",
    },
  ],
  "hk251-worm-shaft": [
    {
      kind: "drawing",
      url: "https://hcmut.edu.vn/",
      label: "HCMUT ME2089 · HK251 Worm Shaft Assembly",
      provider: "HCMUT Exam",
      identifier: "ME2089-HK251",
      targetTab: "2d",
    },
  ],
  "me2090-tuan44-coupling": [
    {
      kind: "drawing",
      url: "https://hcmut.edu.vn/",
      label: "HCMUT ME2090 · Tuần 44 Khớp nối (Coupling)",
      provider: "HCMUT LMS",
      identifier: "ME2090-Tuan44",
      targetTab: "2d",
    },
  ],
  "planetary-gearbox-3dp": [
    {
      kind: "cad",
      url: "https://www.printables.com/",
      label: "Printables / MakerWorld · Open FDM Planetary Gearbox 4:1",
      provider: "Printables",
      identifier: "FDM-Planetary-4to1",
      targetTab: "3d",
    },
  ],
  "voron-extruder-3dp": [
    {
      kind: "github",
      url: "https://github.com/VoronDesign",
      label: "VoronDesign · Clockwork Dual-Gear Extruder Spec",
      provider: "GitHub",
      identifier: "VoronDesign",
      targetTab: "3d",
    },
    {
      kind: "cad",
      url: "https://www.printables.com/",
      label: "Printables · Dual-Gear 5:1 Extruder (ASA / PETG-CF)",
      provider: "Printables",
      identifier: "Voron-Clockwork-5to1",
      targetTab: "3d",
    },
  ],
};

function buildSeededSources(slug: string): UnifiedSourceItem[] {
  const out: UnifiedSourceItem[] = [];
  const seedTime = "2026-01-01T00:00:00.000Z";

  const provList = SEEDED_PROVENANCE_META[slug] || [];
  provList.forEach((p, idx) => {
    out.push({
      ...p,
      id: `seed-${slug}-${p.kind}-${idx}`,
      addedAt: seedTime,
      seeded: true,
    });
  });

  const media = REAL_MACHINE_MEDIA[slug];
  if (media?.fullPdf?.url) {
    out.push({
      id: `seed-${slug}-pdf`,
      kind: "drawing",
      url: media.fullPdf.url,
      label: `${media.fullPdf.filename} (${media.fullPdf.pages}p)`,
      provider: "PDF Blueprint",
      identifier: `${media.fullPdf.pages}p`,
      targetTab: "2d",
      addedAt: seedTime,
      seeded: true,
    });
  } else if (media?.winch2d?.assemblyPdf) {
    out.push({
      id: `seed-${slug}-winch-pdf`,
      kind: "drawing",
      url: media.winch2d.assemblyPdf,
      label: "tang-toi-keo-A3.pdf (Assembly Drawing)",
      provider: "PDF Blueprint",
      identifier: "A3-PDF",
      targetTab: "2d",
      addedAt: seedTime,
      seeded: true,
    });
  }

  if (media?.youtubeVideos?.length) {
    media.youtubeVideos.forEach((yt) => {
      out.push({
        id: `seed-${slug}-${yt.id}`,
        kind: "video",
        url: yt.url,
        label: yt.titleEn || yt.title,
        provider: "YouTube",
        identifier: yt.videoId,
        targetTab: "overview",
        addedAt: seedTime,
        seeded: true,
      });
    });
  }

  return out;
}

function getStorageKey(slug?: string): string {
  const trimmed = slug?.trim();
  return trimmed ? `${UNIFIED_SOURCES_KEY_PREFIX}${trimmed}` : UNIFIED_DRAFTS_KEY;
}

function readStorageArray(key: string): UnifiedSourceItem[] | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return parsed.filter(
      (item): item is UnifiedSourceItem =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof item.id === "string" &&
        typeof item.url === "string" &&
        typeof item.kind === "string",
    );
  } catch {
    return null;
  }
}

function writeStorageArray(key: string, items: UnifiedSourceItem[]): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Ignore quota/privacy-mode errors cleanly
  }
}

/**
 * Retrieve all unified engineering sources for a machine slug (or global community drafts if slug is empty).
 * Returns seeded authentic sources if the user has not yet customized this slug's list.
 */
export function getUnifiedSources(slug: string): UnifiedSourceItem[] {
  const key = getStorageKey(slug);
  const stored = readStorageArray(key);
  if (stored !== null) return stored;
  return slug?.trim() ? buildSeededSources(slug.trim()) : [];
}

/**
 * Add a URL (or pre-classified source item) to a machine's unified hub (or global community drafts when slug is empty).
 */
export function addUnifiedSource(
  slug: string,
  rawUrlOrItem: string | Omit<UnifiedSourceItem, "id" | "addedAt">,
  customLabel?: string,
): UnifiedSourceItem | null {
  const classified =
    typeof rawUrlOrItem === "string" ? classifyEngineeringSource(rawUrlOrItem) : rawUrlOrItem;
  if (!classified) return null;

  const existing = getUnifiedSources(slug);
  // Deduplicate exact URL matches by moving to top or returning existing
  const dup = existing.find((it) => it.url.toLowerCase() === classified.url.toLowerCase());
  if (dup) return dup;

  const item: UnifiedSourceItem = {
    ...classified,
    label: customLabel?.trim() || classified.label,
    id: `src-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    addedAt: new Date().toISOString(),
  };

  const next = [item, ...existing];
  writeStorageArray(getStorageKey(slug), next);
  return item;
}

/**
 * Remove a unified source by ID. Returns true if an item was removed.
 */
export function removeUnifiedSource(slug: string, id: string): boolean {
  const existing = getUnifiedSources(slug);
  const next = existing.filter((it) => it.id !== id);
  if (next.length === existing.length) return false;
  writeStorageArray(getStorageKey(slug), next);
  return true;
}

// ============================================================================
// Minimal Inline Mini-Strip
// ============================================================================

/**
 * Ultra-clean minimal inline row for machine detail headers:
 * e.g. `Sources: CAD · YouTube · Drawing · + Unify URL`
 */
export function renderUnifiedSourcesMiniStripHtml(slug: string, lang: "vi" | "en"): string {
  ensureIntakeStyles();
  const items = getUnifiedSources(slug);
  const uniqueKinds = KIND_ORDER.filter((k) => items.some((it) => it.kind === k));
  const prefix = lang === "vi" ? "Nguồn:" : "Sources:";
  const cta = "+ Link";
  const emptyText = lang === "vi" ? "Chưa có link" : "None";

  const kindsHtml = uniqueKinds.length
    ? uniqueKinds
        .map((k) => {
          const count = items.filter((it) => it.kind === k).length;
          const m = KIND_META[k];
          const countStr = count > 1 ? ` <span class="ai-strip-cnt">${count}</span>` : "";
          return `<span class="ai-strip-kind">${escapeHtml(m.short)}${countStr}</span>`;
        })
        .join(' <span class="ai-strip-dot" aria-hidden="true">·</span> ')
    : `<span class="ai-strip-empty">${escapeHtml(emptyText)}</span>`;

  return [
    `<div class="ai-mini-strip" data-archee-intake-strip="${escapeHtml(slug)}">`,
    `<span class="ai-strip-prefix">${escapeHtml(prefix)}</span> `,
    `<span class="ai-strip-list">${kindsHtml}</span> `,
    `<button type="button" class="ai-strip-cta" data-archee-intake-open data-archee-intake-slug="${escapeHtml(slug)}">${escapeHtml(cta)}</button>`,
    `</div>`,
  ].join("");
}

// ============================================================================
// Self-Injected Linear / Apple Ultra-Minimalist Styles
// ============================================================================

const STYLE_ID = "archee-intake-styles";

function ensureIntakeStyles(): void {
  if (typeof document === "undefined") return;
  if (document.getElementById(STYLE_ID)) return;

  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `
:root {
  --ai-bg: #111518;
  --ai-surface: #171d21;
  --ai-surface-hover: #1e262b;
  --ai-fg: #e8eef2;
  --ai-muted: #8b9aa4;
  --ai-border: rgba(255, 255, 255, 0.09);
  --ai-border-strong: rgba(255, 255, 255, 0.16);
  --ai-accent: #e5a93c;
  --ai-accent-fg: #111518;
  --ai-backdrop: rgba(4, 7, 10, 0.62);
  --ai-shadow: -12px 0 48px rgba(0, 0, 0, 0.45);
}

:root[data-theme="light"] {
  --ai-bg: #ffffff;
  --ai-surface: #f7f8fa;
  --ai-surface-hover: #eef1f5;
  --ai-fg: #171c24;
  --ai-muted: #5e6b7a;
  --ai-border: rgba(23, 28, 36, 0.09);
  --ai-border-strong: rgba(23, 28, 36, 0.18);
  --ai-accent: #171c24;
  --ai-accent-fg: #ffffff;
  --ai-backdrop: rgba(15, 23, 42, 0.28);
  --ai-shadow: -12px 0 40px rgba(15, 23, 42, 0.12);
}

/* Inline Mini Strip */
.ai-mini-strip {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
  font: 400 12px/1.4 var(--sans, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif);
  color: var(--ai-muted);
}
.ai-strip-prefix {
  font-weight: 500;
  color: var(--ai-muted);
}
.ai-strip-list {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
}
.ai-strip-kind {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  color: var(--ai-fg);
  font-weight: 500;
}
.ai-strip-cnt {
  font: 500 10.5px/1 var(--mono, ui-monospace, Menlo, monospace);
  color: var(--ai-muted);
}
.ai-strip-dot {
  color: var(--ai-muted);
  opacity: 0.55;
}
.ai-strip-empty {
  color: var(--ai-muted);
  font-style: italic;
}
.ai-strip-cta {
  appearance: none;
  border: 1px solid var(--ai-border-strong);
  background: transparent;
  color: var(--ai-fg);
  font: 500 11.5px/1 var(--sans, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif);
  padding: 5px 9px;
  border-radius: 999px;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease;
}
.ai-strip-cta:hover {
  background: var(--ai-surface-hover);
  border-color: var(--ai-accent);
}

/* Slide-Over Backdrop & Drawer */
.ai-overlay {
  position: fixed;
  inset: 0;
  z-index: 9998;
  background: var(--ai-backdrop);
  backdrop-filter: blur(4px);
  display: flex;
  justify-content: flex-end;
  opacity: 0;
  transition: opacity 0.18s ease;
}
.ai-overlay.is-open {
  opacity: 1;
}
.ai-drawer {
  width: min(468px, 100vw);
  height: 100vh;
  background: var(--ai-bg);
  color: var(--ai-fg);
  border-left: 1px solid var(--ai-border);
  box-shadow: var(--ai-shadow);
  display: flex;
  flex-direction: column;
  transform: translateX(18px);
  transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1);
  font-family: var(--sans, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif);
}
.ai-overlay.is-open .ai-drawer {
  transform: translateX(0);
}

.ai-header {
  padding: 20px 22px 16px;
  border-bottom: 1px solid var(--ai-border);
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}
.ai-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  letter-spacing: -0.015em;
  line-height: 1.3;
}
.ai-subtitle {
  margin: 4px 0 0;
  font-size: 12.5px;
  color: var(--ai-muted);
  line-height: 1.4;
}
.ai-close {
  appearance: none;
  border: 1px solid transparent;
  background: transparent;
  color: var(--ai-muted);
  width: 28px;
  height: 28px;
  border-radius: 6px;
  font-size: 18px;
  line-height: 1;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.ai-close:hover {
  background: var(--ai-surface-hover);
  color: var(--ai-fg);
}

.ai-intake-box {
  padding: 18px 22px 14px;
  border-bottom: 1px solid var(--ai-border);
}
.ai-input-wrap {
  position: relative;
  display: flex;
  align-items: center;
}
.ai-input {
  width: 100%;
  padding: 11px 13px;
  border-radius: 9px;
  border: 1px solid var(--ai-border-strong);
  background: var(--ai-surface);
  color: var(--ai-fg);
  font: 400 13.5px/1.4 var(--sans, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif);
  outline: none;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}
.ai-input::placeholder {
  color: var(--ai-muted);
  opacity: 0.78;
}
.ai-input:focus {
  border-color: var(--ai-accent);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--ai-accent) 18%, transparent);
}

.ai-label-input {
  width: 100%;
  margin-top: 8px;
  padding: 8px 11px;
  border-radius: 8px;
  border: 1px solid var(--ai-border);
  background: transparent;
  color: var(--ai-fg);
  font: 400 12.5px/1.4 var(--sans, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif);
  outline: none;
}
.ai-label-input:focus {
  border-color: var(--ai-border-strong);
}

.ai-preview-row {
  margin-top: 10px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-height: 32px;
}
.ai-preview-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 999px;
  background: var(--ai-surface);
  border: 1px solid var(--ai-border);
  font-size: 12px;
  color: var(--ai-fg);
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ai-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
}
.ai-route {
  color: var(--ai-muted);
  font: 500 11px/1 var(--mono, ui-monospace, Menlo, monospace);
}
.ai-hint {
  font-size: 11.5px;
  color: var(--ai-muted);
}
.ai-add-btn {
  appearance: none;
  border: none;
  border-radius: 8px;
  background: var(--ai-accent);
  color: var(--ai-accent-fg);
  font: 600 12.5px/1 var(--sans, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif);
  padding: 9px 14px;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
  transition: opacity 0.15s ease;
}
.ai-add-btn:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}
.ai-add-btn:not(:disabled):hover {
  opacity: 0.9;
}

.ai-body {
  flex: 1;
  overflow-y: auto;
  padding: 14px 22px 22px;
}
.ai-empty {
  padding: 36px 12px;
  text-align: center;
  color: var(--ai-muted);
  font-size: 13px;
  line-height: 1.5;
}
.ai-group {
  margin-bottom: 18px;
}
.ai-group-hd {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 7px;
  font: 600 10.5px/1 var(--mono, ui-monospace, Menlo, monospace);
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--ai-muted);
}
.ai-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 9px 11px;
  border-radius: 8px;
  border: 1px solid var(--ai-border);
  background: var(--ai-surface);
  margin-bottom: 6px;
  transition: border-color 0.15s ease;
}
.ai-item:hover {
  border-color: var(--ai-border-strong);
}
.ai-item-main {
  min-width: 0;
  flex: 1;
}
.ai-item-link {
  display: block;
  color: var(--ai-fg);
  text-decoration: none;
  font-size: 13px;
  font-weight: 500;
  line-height: 1.35;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ai-item-link:hover {
  text-decoration: underline;
}
.ai-item-meta {
  margin-top: 2px;
  font: 400 11px/1.3 var(--mono, ui-monospace, Menlo, monospace);
  color: var(--ai-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ai-item-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}
.ai-icon-btn {
  appearance: none;
  border: 1px solid transparent;
  background: transparent;
  color: var(--ai-muted);
  width: 26px;
  height: 26px;
  border-radius: 6px;
  font-size: 14px;
  line-height: 1;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  text-decoration: none;
}
.ai-icon-btn:hover {
  background: var(--ai-surface-hover);
  color: var(--ai-fg);
}

.ai-footer {
  padding: 13px 22px;
  border-top: 1px solid var(--ai-border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.ai-count {
  font: 400 11.5px/1 var(--mono, ui-monospace, Menlo, monospace);
  color: var(--ai-muted);
}
.ai-copy-btn {
  appearance: none;
  border: 1px solid var(--ai-border-strong);
  background: var(--ai-surface);
  color: var(--ai-fg);
  font: 500 12px/1 var(--sans, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif);
  padding: 8px 12px;
  border-radius: 7px;
  cursor: pointer;
}
.ai-copy-btn:hover {
  background: var(--ai-surface-hover);
}
`;
  document.head.appendChild(style);
}

// ============================================================================
// Slide-Over Drawer UI
// ============================================================================

let activeOverlay: HTMLElement | null = null;
let activeEscHandler: ((e: KeyboardEvent) => void) | null = null;

function closeActiveDrawer(): void {
  if (activeEscHandler) {
    document.removeEventListener("keydown", activeEscHandler);
    activeEscHandler = null;
  }
  if (activeOverlay) {
    const el = activeOverlay;
    activeOverlay = null;
    el.classList.remove("is-open");
    window.setTimeout(() => el.remove(), 200);
  }
}

export function openUniversalIntakeDrawer(opts: {
  slug?: string;
  machineTitle?: string;
  lang: "vi" | "en";
  onChanged?: () => void;
}): void {
  if (typeof document === "undefined") return;
  ensureIntakeStyles();
  closeActiveDrawer();

  const slug = opts.slug?.trim() || "";
  const isVi = opts.lang === "vi";

  const overlay = document.createElement("div");
  overlay.className = "ai-overlay";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute(
    "aria-label",
    isVi ? "Gom link kỹ thuật vào một nơi" : "Universal Engineering Intake",
  );

  const title = isVi ? "Gom nguồn link" : "Import link";
  const subtitle = opts.machineTitle
    ? `${opts.machineTitle}`
    : slug
      ? slug
      : isVi
        ? "Lưu cục bộ trên trình duyệt"
        : "Saved locally in browser";
  const placeholder = isVi
    ? "Dán URL từ GitHub, GrabCAD, YouTube, ArXiv, MATLAB hoặc SKF"
    : "Paste URL from GitHub, GrabCAD, YouTube, ArXiv, MATLAB, or SKF";
  const labelPlaceholder = isVi
    ? "Nhãn tùy chọn"
    : "Optional label";

  overlay.innerHTML = `
    <div class="ai-drawer">
      <div class="ai-header">
        <div>
          <h2 class="ai-title">${escapeHtml(title)}</h2>
          <p class="ai-subtitle">${escapeHtml(subtitle)}</p>
        </div>
        <button type="button" class="ai-close" data-ai-close aria-label="${isVi ? "Đóng" : "Close"}">×</button>
      </div>

      <form class="ai-intake-box" data-ai-form>
        <div class="ai-input-wrap">
          <input
            type="text"
            class="ai-input"
            data-ai-input
            placeholder="${escapeHtml(placeholder)}"
            autocomplete="off"
            spellcheck="false"
          />
        </div>
        <input
          type="text"
          class="ai-label-input"
          data-ai-label
          placeholder="${escapeHtml(labelPlaceholder)}"
          autocomplete="off"
          hidden
        />
        <div class="ai-preview-row">
          <div data-ai-preview class="ai-hint"></div>
          <button type="submit" class="ai-add-btn" data-ai-add disabled>
            ${isVi ? "+ Thêm" : "+ Add"}
          </button>
        </div>
      </form>

      <div class="ai-body" data-ai-list></div>

      <div class="ai-footer">
        <span class="ai-count" data-ai-count>0</span>
        <button type="button" class="ai-copy-btn" data-ai-copy>
          ${isVi ? "Sao chép JSON" : "Copy JSON"}
        </button>
      </div>
    </div>
  `;

  const inputEl = overlay.querySelector<HTMLInputElement>("[data-ai-input]")!;
  const labelEl = overlay.querySelector<HTMLInputElement>("[data-ai-label]")!;
  const previewEl = overlay.querySelector<HTMLElement>("[data-ai-preview]")!;
  const addBtn = overlay.querySelector<HTMLButtonElement>("[data-ai-add]")!;
  const listEl = overlay.querySelector<HTMLElement>("[data-ai-list]")!;
  const countEl = overlay.querySelector<HTMLElement>("[data-ai-count]")!;
  const copyBtn = overlay.querySelector<HTMLButtonElement>("[data-ai-copy]")!;
  const formEl = overlay.querySelector<HTMLFormElement>("[data-ai-form]")!;
  const closeBtn = overlay.querySelector<HTMLButtonElement>("[data-ai-close]")!;

  const renderList = () => {
    const items = getUnifiedSources(slug);
    countEl.textContent = isVi ? `${items.length} nguồn hợp nhất` : `${items.length} unified source${items.length === 1 ? "" : "s"}`;

    if (items.length === 0) {
      listEl.innerHTML = `<div class="ai-empty">${
        isVi
          ? "Chưa có nguồn nào."
          : "No links yet."
      }</div>`;
      return;
    }

    const html = KIND_ORDER.map((kind) => {
      const group = items.filter((it) => it.kind === kind);
      if (group.length === 0) return "";
      const meta = KIND_META[kind];
      const groupTitle = isVi ? meta.labelVi : meta.labelEn;
      const tabLabel = isVi ? meta.tabLabelVi : meta.tabLabelEn;

      const rows = group
        .map((it) => {
          const isExternal = /^https?:\/\//i.test(it.url);
          const isLocalPath = it.url.startsWith("/");
          const canOpen = isExternal || isLocalPath;
          const openHref = canOpen ? escapeHtml(it.url) : "#";
          const targetAttr = canOpen ? ' target="_blank" rel="noopener noreferrer"' : "";
          const badge = it.seeded ? (isVi ? " · gốc" : " · seeded") : "";
          return `
            <div class="ai-item" data-ai-item="${escapeHtml(it.id)}">
              <div class="ai-item-main">
                <a class="ai-item-link" href="${openHref}"${targetAttr} title="${escapeHtml(it.url)}">${escapeHtml(it.label)}</a>
                <div class="ai-item-meta">${escapeHtml(it.provider)} · ${escapeHtml(it.identifier)}${escapeHtml(badge)}</div>
              </div>
              <div class="ai-item-actions">
                ${
                  canOpen
                    ? `<a class="ai-icon-btn" href="${openHref}"${targetAttr} title="${isVi ? "Mở" : "Open"}">↗</a>`
                    : ""
                }
                <button type="button" class="ai-icon-btn" data-ai-remove="${escapeHtml(it.id)}" title="${isVi ? "Gỡ bỏ" : "Remove"}">×</button>
              </div>
            </div>
          `;
        })
        .join("");

      return `
        <section class="ai-group">
          <div class="ai-group-hd">
            <span>${escapeHtml(groupTitle)} (${group.length})</span>
            <span>→ ${escapeHtml(tabLabel)}</span>
          </div>
          ${rows}
        </section>
      `;
    }).join("");

    listEl.innerHTML = html;
  };

  const updatePreview = () => {
    const val = inputEl.value.trim();
    if (!val) {
      previewEl.className = "ai-hint";
      previewEl.textContent = "";
      addBtn.disabled = true;
      labelEl.hidden = true;
      return;
    }

    const parsed = classifyEngineeringSource(val);
    if (!parsed) {
      previewEl.className = "ai-hint";
      previewEl.textContent = isVi
        ? "Chưa đúng định dạng URL hoặc tên file (.pdf/.dwg/.dxf)"
        : "Enter a valid URL or drawing filename (.pdf/.dwg/.dxf)";
      addBtn.disabled = true;
      labelEl.hidden = true;
      return;
    }

    const meta = KIND_META[parsed.kind];
    const tabLabel = isVi ? meta.tabLabelVi : meta.tabLabelEn;
    previewEl.className = "ai-preview-pill";
    previewEl.innerHTML = `
      <span class="ai-dot" style="background:${meta.accent}"></span>
      <span>${escapeHtml(parsed.provider)}</span>
      <span class="ai-route">→ ${escapeHtml(tabLabel)}</span>
    `;
    addBtn.disabled = false;
    labelEl.hidden = false;
  };

  inputEl.addEventListener("input", updatePreview);

  formEl.addEventListener("submit", (e) => {
    e.preventDefault();
    const val = inputEl.value.trim();
    if (!val) return;
    const added = addUnifiedSource(slug, val, labelEl.value.trim());
    if (!added) return;
    inputEl.value = "";
    labelEl.value = "";
    updatePreview();
    renderList();
    opts.onChanged?.();
    inputEl.focus();
  });

  listEl.addEventListener("click", (e) => {
    const target = e.target as HTMLElement | null;
    const rmBtn = target?.closest<HTMLButtonElement>("[data-ai-remove]");
    if (!rmBtn) return;
    const id = rmBtn.dataset.aiRemove;
    if (!id) return;
    if (removeUnifiedSource(slug, id)) {
      renderList();
      opts.onChanged?.();
    }
  });

  copyBtn.addEventListener("click", () => {
    void (async () => {
      const payload = {
        schema: "archee-unified-hub/v3",
        slug: slug || null,
        title: opts.machineTitle || null,
        exportedAt: new Date().toISOString(),
        sources: getUnifiedSources(slug),
      };
      const json = JSON.stringify(payload, null, 2);
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(json);
        } else {
          const ta = document.createElement("textarea");
          ta.value = json;
          ta.style.position = "fixed";
          ta.style.opacity = "0";
          document.body.appendChild(ta);
          ta.select();
          document.execCommand("copy");
          ta.remove();
        }
        const prev = copyBtn.textContent;
        copyBtn.textContent = isVi ? "Đã sao chép" : "Copied";
        window.setTimeout(() => {
          copyBtn.textContent = prev;
        }, 1600);
      } catch {
        copyBtn.textContent = isVi ? "Không thể sao chép" : "Copy failed";
      }
    })();
  });

  closeBtn.addEventListener("click", closeActiveDrawer);
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) closeActiveDrawer();
  });

  activeEscHandler = (e: KeyboardEvent) => {
    if (e.key === "Escape") closeActiveDrawer();
  };
  document.addEventListener("keydown", activeEscHandler);

  renderList();
  document.body.appendChild(overlay);
  activeOverlay = overlay;
  window.requestAnimationFrame(() => {
    overlay.classList.add("is-open");
    inputEl.focus();
  });
}
