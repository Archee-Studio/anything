import { mapRepositoryCardToCatalogPart, type AnythingRepositoryCard } from "../lib/commons-api";
import { escapeHtml } from "../lib/html";
import {
  MACHINE_TYPES,
  OTHER_MACHINE,
  PART_KINDS,
  machineTypeOf,
  partKindsOf,
} from "../lib/taxonomy";
import {
  MECHANICAL_PILLARS,
  getMachinePillars,
  type MechanicalPillarId,
} from "../lib/physics-lenses";
import { formatCostM, getRealMachineMedia, readUiLang } from "../lib/real-media";
import { resolveMediaUrl } from "../lib/media-url";
import { assignFallbackOwner, renderAvatarHtml } from "../lib/users";
import { getProceduralMachineSpec } from "../lib/machines";
import { openKnowledgeGraphDrawer } from "../lib/knowledge-graph";
import { openUniversalIntakeDrawer } from "../lib/universal-intake";
import { canExportStep } from "../lib/step-brep-export";
import {
  readWorkspaceRole,
  renderRoleSwitcherHtml,
  writeWorkspaceRole,
  type WorkspaceRoleId,
} from "../lib/workspace-roles";
import { mountProceduralPbrViewer } from "../lib/webgl-pbr-engine";
import { mountSteamWebGLViewer } from "../lib/webgl-steam";
import { mountStirlingWebGLViewer } from "../lib/webgl-stirling";
import { mountWinchWebGLViewer } from "../lib/webgl-winch";
import type { CatalogPart } from "../types";
import {
  SHOWCASE_MACHINES,
  findMachineProfile,
  renderMachineBlueprintSvg,
  type MachineProfile,
  type MachineTabId,
} from "../data/machines";

export interface ExploreEntry {
  owner: string;
  slug: string;
  title: string;
  summary: string;
  license: string;
  verificationTier: "built" | "arc" | "drawing";
  sourceFormat: string;
  stars: number;
  installs: number;
  updatedAt: string;
  envelope: string;
  machineType: string;
  partKinds: readonly string[];
  tags: readonly string[];
  part: CatalogPart;
  /** Rich profile when this entry is a flagship showcase machine. */
  profile?: MachineProfile;
}

export interface ExploreState {
  query: string;
  machine: string;
  pillar?: MechanicalPillarId;
  discipline?: string;
  process?: string;
  standard?: string;
  partKind: string;
  license: string;
  format: string;
  tier: string;
  tag: string;
  realOnly: boolean;
  sort: "popular" | "new";
  view: "grid" | "list";
  previewMode: "3d" | "2d";
}

type FilterKey =
  | "machine"
  | "pillar"
  | "discipline"
  | "process"
  | "standard"
  | "partKind"
  | "license"
  | "format"
  | "tier"
  | "tag";

interface Option {
  id: string;
  label: string;
}

const TIER_LABELS: Record<ExploreEntry["verificationTier"], string> = {
  built: "Đã gia công thực tế",
  arc: "Đã xác minh .arcl",
  drawing: "Bản vẽ đã kiểm tra",
};

const TIER_LABELS_EN: Record<ExploreEntry["verificationTier"], string> = {
  built: "Built & tested",
  arc: "Verified .arcl",
  drawing: "Checked drawing",
};

const MACHINE_TYPE_LABELS_EN: Record<string, string> = {
  propulsion: "Power & Engines",
  turbomachinery: "Fluid & Thermal Machines",
  drives: "Gearboxes & Drivetrains",
  robotics: "Robotics & Automation",
  heavy: "Lifting & Heavy Industry",
  aerospace: "Aerospace",
  other: "Other Machinery",
};

const PART_KIND_LABELS_EN: Record<string, string> = {
  gears: "Gears",
  bearings: "Bearings & Bushings",
  shafts: "Shafts & Couplings",
  blades: "Blades & Impellers",
  housings: "Housings & Casings",
  seals: "Seals & Gaskets",
  fasteners: "Fasteners",
  frames: "Frames & Brackets",
  electronics: "Electronics & PCB",
};

function tierLabel(tier: ExploreEntry["verificationTier"], en: boolean): string {
  return en ? TIER_LABELS_EN[tier] : TIER_LABELS[tier];
}

function localizedMachineLabel(id: string, fallback: string, en: boolean): string {
  if (!en) return fallback;
  return MACHINE_TYPE_LABELS_EN[id] ?? fallback;
}

function localizedPartKindLabel(id: string, fallback: string, en: boolean): string {
  if (!en) return fallback;
  return PART_KIND_LABELS_EN[id] ?? fallback;
}

export const DOMAIN_OPTIONS: readonly {
  id: string;
  labelVi: string;
  labelEn: string;
  tabs?: readonly MachineTabId[];
  pattern: RegExp;
}[] = [
  {
    id: "mechanics",
    labelVi: "Cơ lý & Động lực học",
    labelEn: "Mechanics & Dynamics",
    tabs: ["principle"],
    pattern:
      /mô-?men|\btorque\b|động học|kinematic|động lực|dynamic|tốc độ|piston|leo dốc|mecanum|tải trọng|phanh|bánh răng|cơ cấu|trục khuỷu|nâng hạ|cáp thép|dẫn động|truyền động|hộp giảm tốc/i,
  },
  {
    id: "strength",
    labelVi: "Độ bền & Mỏi",
    labelEn: "Strength & Fatigue",
    pattern:
      /ứng suất|\bstress\b|độ võng|deflection|kiểm tra bền|độ bền|\bstrength\b|\bfatigue\b|mỏi|tuổi thọ|hệ số an toàn|iso\s*6336|iso\s*281|chiều dày thành|áp suất|uốn|xoắn|tiếp xúc|mối hàn/i,
  },
  {
    id: "fluid-thermal",
    labelVi: "Lưu chất & Nhiệt (CFD)",
    labelEn: "Fluid & Thermal (CFD)",
    pattern:
      /\bcfd\b|nhiệt|\bthermal\b|lưu chất|\bfluid\b|làm mát|cooling|bơm|\bpump\b|lưu lượng|\bflow\b|oxy hóa|khí động|\bturbo\b|quạt|tổn thất áp suất|lọc nước|nước phèn|phun mưa|ejector|đối lưu/i,
  },
  {
    id: "materials",
    labelVi: "Vật liệu, Hóa & Nhiệt luyện",
    labelEn: "Materials & Heat Treatment",
    tabs: ["chem"],
    pattern:
      /hóa|\bchem\b|vật liệu|\bmaterial\b|nhiệt luyện|tôi cảm ứng|tôi cải thiện|ủ khử ứng suất|\banot\b|anodiz|mạ\s+\w+|nikasil|thép|gang|nhôm|inox|composite|\bfrp\b|al6061|al7075|c45|40cr|4340|ss400|ct3|gx15|viton|epdm|phèn|\bhrc\b|inconel|chống ăn mòn/i,
  },
  {
    id: "cad",
    labelVi: "Thiết kế 2D / 3D",
    labelEn: "2D / 3D CAD Design",
    tabs: ["2d", "3d"],
    pattern: /\bcad\b|bản vẽ|\bdrawing\b|lắp ráp|assembly|\b2d\b|\b3d\b|\bstep\b|\bdxf\b|\bdwg\b|\ba0\b/i,
  },
  {
    id: "simulation",
    labelVi: "Mô phỏng đa trường",
    labelEn: "Multi-Physics Simulation",
    tabs: ["sim"],
    pattern: /mô phỏng|\bsimulation\b|\bfea\b|\bfem\b|\bcfd\b|\bslam\b|nav2|moveit|va chạm/i,
  },
  {
    id: "electrical",
    labelVi: "Điện, Mạch & Tín hiệu",
    labelEn: "Electrical & Signals",
    tabs: ["electrical"],
    pattern:
      /điện|\belectrical\b|\bpcb\b|mạch|\bmcu\b|stm32|esp32|jetson|\becu\b|\bbldc\b|\bservo\b|encoder|lidar|sensor|cảm biến|\bpin\b|\bbms\b|rcbo|phanh đĩa điện từ|phanh điện từ|380v|220v|48v|24v|\biec\b|\bipc\b/i,
  },
  {
    id: "controls-ai",
    labelVi: "Điều khiển, Lập trình & AI",
    labelEn: "Controls, Code & AI",
    tabs: ["control", "ai"],
    pattern:
      /điều khiển|\bcontrol\b|\bai\b|vision-?ai|thị giác máy|\byolo\b|tensorrt|\bros\s*2?\b|\bslam\b|firmware|freertos|\bfoc\b|canopen|can-?fd|tự hành|lập trình|\bcode\b/i,
  },
];

const LEGACY_DISCIPLINE_MAP: Readonly<Record<string, string>> = {
  control: "controls-ai",
  ai: "controls-ai",
  chem: "materials",
  "3d": "cad",
  "2d": "cad",
};

function disciplineLabel(id: string, en: boolean): string {
  const canonical = LEGACY_DISCIPLINE_MAP[id] ?? id;
  const found = DOMAIN_OPTIONS.find((d) => d.id === canonical);
  if (found) return en ? found.labelEn : found.labelVi;
  if (id === "manufacturing") return en ? "Manufacturability" : "Khả thi chế tạo";
  return id;
}

function domainsOf(entry: ExploreEntry): readonly string[] {
  const result = new Set<string>();
  const tabs = entry.profile?.tabs ?? [];
  const calcs = (entry.profile?.calculations ?? []).flatMap((c) => [c.name, c.formula, c.result]);
  const media = getRealMachineMedia(entry.slug);
  const haystack = [
    entry.title,
    entry.summary,
    entry.part.material,
    ...entry.tags,
    ...calcs,
    ...(entry.profile?.principle.specs.flat() ?? []),
    ...(entry.profile?.bom.flatMap((b) => [b.part, b.spec]) ?? []),
    ...(entry.profile?.chem ? [entry.profile.chem.media, ...entry.profile.chem.materials, entry.profile.chem.notes] : []),
    entry.profile?.control?.architecture ?? "",
    entry.profile?.control?.firmware ?? "",
    entry.profile?.ai?.model ?? "",
    entry.profile?.ai?.task ?? "",
    entry.profile?.electrical?.controller ?? "",
  ].join(" ");

  for (const d of DOMAIN_OPTIONS) {
    const tabMatch = d.tabs?.some((t) => tabs.includes(t)) ?? false;
    if (tabMatch || d.pattern.test(haystack)) {
      result.add(d.id);
    }
  }

  // Ensure CAD domain recognizes real 2D/3D media and CAD source formats
  if (
    media?.thumb3d ||
    media?.thumb2d ||
    ["arc", "step", "stp", "stl", "glb", "gltf", "dxf", "dwg", "svg", "pdf"].includes(
      entry.sourceFormat,
    )
  ) {
    result.add("cad");
  }
  if (entry.profile?.electrical || entry.partKinds.includes("electronics")) {
    result.add("electrical");
  }
  if (entry.profile?.control || entry.profile?.ai) {
    result.add("controls-ai");
  }
  if (entry.profile?.chem) {
    result.add("materials");
  }

  return [...result];
}

function disciplinesOf(entry: ExploreEntry): readonly string[] {
  const domains = new Set(domainsOf(entry));
  const tabs = entry.profile?.tabs ?? [];
  const media = getRealMachineMedia(entry.slug);
  // Preserve backward compatibility with legacy discipline filter IDs
  if (tabs.includes("control") || entry.profile?.control) domains.add("control");
  if (tabs.includes("ai") || entry.profile?.ai) domains.add("ai");
  if (tabs.includes("chem") || entry.profile?.chem) domains.add("chem");
  if (tabs.includes("manufacturing")) domains.add("manufacturing");
  if (
    tabs.includes("3d") ||
    (!entry.profile && (media?.thumb3d || ["arc", "step", "stp", "stl", "glb", "gltf"].includes(entry.sourceFormat)))
  ) {
    domains.add("3d");
  }
  if (
    tabs.includes("2d") ||
    media?.thumb2d ||
    ["arc", "dxf", "dwg", "svg", "pdf"].includes(entry.sourceFormat)
  ) {
    domains.add("2d");
  }
  return [...domains];
}

export const PROCESS_OPTIONS: readonly {
  id: string;
  labelVi: string;
  labelEn: string;
  pattern: RegExp;
}[] = [
  {
    id: "cnc",
    labelVi: "Cắt gọt CNC",
    labelEn: "CNC Machining",
    pattern:
      /\bcnc\b|phay|tiện|(?<![a-zA-ZÀ-ỹ])doa(?![a-zA-ZÀ-ỹ])|(?<![a-zA-ZÀ-ỹ])mài(?![a-zA-ZÀ-ỹ])|cắt laser|laser fiber|chấn cnc|cắt gọt|gia công chính xác|5-axis|3-axis/i,
  },
  {
    id: "casting",
    labelVi: "Đúc & Ép",
    labelEn: "Casting & Molding",
    pattern:
      /(?<![a-zA-ZÀ-ỹ])đúc(?![a-zA-ZÀ-ỹ])|\bcast(?:ing)?\b|khuôn cát|khuôn ép|ép chỏm|ép nhựa|molding|moulding|injection|die-?cast|composite|\bfrp\b/i,
  },
  {
    id: "welding",
    labelVi: "Hàn & Ghép",
    labelEn: "Welding & Fabrication",
    pattern:
      /(?<![a-zA-ZÀ-ỹ])hàn(?![a-zA-ZÀ-ỹ])|\bweld(?:ing)?\b|\btig\b|\bmig\b|\bmag\b|mối hàn|ghép|tán rút|tab-and-slot|chốt định vị|bản mã|lốc thân|mặt bích/i,
  },
  {
    id: "3d-print",
    labelVi: "In 3D",
    labelEn: "3D Printing",
    pattern: /in 3d|3d[\s-]?print|in cát|sand[\s-]?print|additive|\bsla\b|\bfdm\b|\bsls\b|\bdlp\b/i,
  },
  {
    id: "heat-treat",
    labelVi: "Nhiệt luyện & Bề mặt",
    labelEn: "Heat & Surface Treatment",
    pattern:
      /nhiệt luyện|heat[\s-]?treat|tôi cảm ứng|tôi cải thiện|ủ khử ứng suất|(?<![a-zA-ZÀ-ỹ])ủ(?![a-zA-ZÀ-ỹ])|(?<![a-zA-ZÀ-ỹ])ram(?![a-zA-ZÀ-ỹ])|thấm các-?bon|thấm nitơ|anot|anodiz|mạ\s+[a-zA-ZÀ-ỹ]+|nikasil|sơn tĩnh điện|phun bi|bề mặt|\bhrc\b/i,
  },
];

function processLabel(id: string, en: boolean): string {
  const found = PROCESS_OPTIONS.find((p) => p.id === id);
  if (!found) return id;
  return en ? found.labelEn : found.labelVi;
}

function processesOf(entry: ExploreEntry): readonly string[] {
  const modes = entry.profile?.manufacturing.modes ?? [];
  const haystack = [
    ...modes.flatMap((m) => [m.id, m.label, m.requirement, m.method]),
    ...(entry.profile?.bom.flatMap((b) => [b.part, b.spec]) ?? []),
    entry.summary,
    ...entry.tags,
  ].join(" ");
  const out: string[] = [];
  for (const proc of PROCESS_OPTIONS) {
    if (proc.pattern.test(haystack)) out.push(proc.id);
  }
  return out;
}

export const STANDARD_OPTIONS: readonly { id: string; label: string; pattern: RegExp }[] = [
  { id: "tcvn", label: "TCVN", pattern: /\btcvn\b|tt\s*36|84\/2015|trịnh chất|lê văn uyển/i },
  { id: "iso", label: "ISO", pattern: /\biso\b/i },
  { id: "din", label: "DIN", pattern: /\bdin\b/i },
  { id: "asme", label: "ASME", pattern: /\basme\b|\bansi\b/i },
  { id: "jis", label: "JIS", pattern: /\bjis\b/i },
  { id: "iec", label: "IEC", pattern: /\biec\b|\bipc\b/i },
];

function standardLabel(id: string): string {
  return STANDARD_OPTIONS.find((s) => s.id === id)?.label ?? id.toUpperCase();
}

function standardsOf(entry: ExploreEntry): readonly string[] {
  const haystack = [
    entry.part.standard,
    entry.summary,
    entry.title,
    ...entry.tags,
    ...(getRealMachineMedia(entry.slug)?.searchAliases ?? []),
    entry.profile?.law.lawRef ?? "",
  ].join(" ");
  const out: string[] = [];
  for (const s of STANDARD_OPTIONS) {
    if (s.pattern.test(haystack)) out.push(s.id);
  }
  if (entry.slug === "hop-giam-toc-2-cap") {
    for (const id of ["tcvn", "iso", "din"]) {
      if (!out.includes(id)) out.push(id);
    }
  }
  return out;
}

const MAX_TAGS = 12;

function pillarLabel(id: MechanicalPillarId, en: boolean): string {
  const found = MECHANICAL_PILLARS.find((p) => p.id === id);
  if (!found) return id;
  return en ? found.labelEn : found.labelVi;
}

export function initialExploreState(query = ""): ExploreState {
  return {
    query,
    machine: "all",
    pillar: "all",
    discipline: "all",
    process: "all",
    standard: "all",
    partKind: "all",
    license: "all",
    format: "all",
    tier: "all",
    tag: "all",
    realOnly: false,
    sort: "popular",
    view: "grid",
    previewMode: "3d",
  };
}

function isRealAssetEntry(entry: ExploreEntry): boolean {
  return Boolean(getRealMachineMedia(entry.slug)?.assetBadge);
}

function normalizeTier(raw: string | undefined): ExploreEntry["verificationTier"] {
  if (raw === "built") return "built";
  if (raw === "drawing") return "drawing";
  return "arc";
}

function formatEnvelope(raw: unknown): string {
  const values = Array.isArray(raw)
    ? raw
    : typeof raw === "object" && raw !== null
      ? Object.values(raw)
      : [];
  if (values.length < 2 || !values.every((v) => typeof v === "number" && Number.isFinite(v))) {
    return "";
  }
  return `${values.join(" × ")} mm`;
}

export function buildExploreEntries(
  parts: readonly CatalogPart[],
  cards: readonly AnythingRepositoryCard[],
): ExploreEntry[] {
  const cardBySlug = new Map<string, AnythingRepositoryCard>();
  for (const card of cards) {
    cardBySlug.set(card.slug, card);
  }
  return parts.map((part, index) => {
    const card = cardBySlug.get(part.slug);
    const tags = card?.tags ?? [part.category, part.standard];
    const text = [part.slug, part.title, part.summary, ...tags].join(" ").replaceAll("-", " ");
    const profile = card ? (findMachineProfile(card.owner, card.slug) ?? undefined) : undefined;
    return {
      ...(profile ? { profile } : {}),
      owner: card?.owner ?? assignFallbackOwner(part.slug, index),
      slug: part.slug,
      title: part.title,
      summary: part.summary,
      license: card?.license ?? "CERN-OHL-P-2.0",
      verificationTier: card
        ? normalizeTier(card.verification_tier)
        : part.sealId
          ? "built"
          : "arc",
      sourceFormat: (card?.source_format ?? "arc").toLowerCase(),
      stars: card?.stars ?? Math.max(1, 28 - index * 3),
      installs: card?.installs ?? Math.max(4, 140 - index * 14),
      updatedAt: card?.updated_at ?? "",
      envelope: formatEnvelope(card?.envelope_mm) || profile?.envelope || "",
      machineType:
        profile?.machineType ??
        machineTypeOf(`${part.title} ${part.slug.replaceAll("-", " ")}`, text),
      partKinds: profile?.partKinds ?? partKindsOf(text),
      tags,
      part,
    };
  });
}

export function buildLiveExploreEntries(cards: readonly AnythingRepositoryCard[]): ExploreEntry[] {
  return cards.flatMap((card) =>
    buildExploreEntries([mapRepositoryCardToCatalogPart(card)], [card]),
  );
}

/** Repository cards synthesized from the flagship showcase machines. */
export function showcaseCards(): AnythingRepositoryCard[] {
  return SHOWCASE_MACHINES.map((m) => ({
    owner: m.owner,
    slug: m.slug,
    title: m.title,
    summary: m.summary,
    tags: [...m.tags],
    installs: m.installs,
    updated_at: m.updatedAt,
    license: m.license,
    visibility: "public",
    verification_tier: m.verificationTier === "verified" ? "arc" : m.verificationTier,
    source_format: m.sourceFormat,
    stars: m.stars,
    ports: [],
    envelope_mm: null,
  }));
}

/** Flagship machines first, then live repos that are not already showcased. */
export function buildMergedExploreEntries(
  liveCards: readonly AnythingRepositoryCard[],
): ExploreEntry[] {
  const showcase = buildLiveExploreEntries(showcaseCards());
  const seen = new Set(showcase.map((e) => `${e.owner}/${e.slug}`));
  const live = buildLiveExploreEntries(liveCards).filter((e) => !seen.has(`${e.owner}/${e.slug}`));
  return [...showcase, ...live];
}

function valuesFor(entry: ExploreEntry, key: FilterKey): readonly string[] {
  if (key === "machine") return [entry.machineType];
  if (key === "pillar") return getMachinePillars(entry.slug);
  if (key === "discipline") return disciplinesOf(entry);
  if (key === "process") return processesOf(entry);
  if (key === "standard") return standardsOf(entry);
  if (key === "partKind") return entry.partKinds;
  if (key === "license") return [entry.license];
  if (key === "format") return [entry.sourceFormat];
  if (key === "tier") return [entry.verificationTier];
  return entry.tags;
}

const FILTER_KEYS: readonly FilterKey[] = [
  "machine",
  "pillar",
  "discipline",
  "process",
  "standard",
  "partKind",
  "license",
  "format",
  "tier",
  "tag",
];

export function filterExploreEntries(
  entries: readonly ExploreEntry[],
  state: ExploreState,
): ExploreEntry[] {
  const terms = state.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matched = entries.filter((entry) => {
    if (state.realOnly && !isRealAssetEntry(entry)) return false;
    for (const key of FILTER_KEYS) {
      const active = state[key] ?? "all";
      if (active !== "all" && !valuesFor(entry, key).includes(active)) return false;
    }
    const text = [
      entry.owner,
      entry.slug,
      entry.title,
      entry.summary,
      getRealMachineMedia(entry.slug)?.enTitle ?? "",
      getRealMachineMedia(entry.slug)?.enSummary ?? "",
      ...(getRealMachineMedia(entry.slug)?.searchAliases ?? []),
      ...entry.tags,
      entry.part.standard,
      entry.part.material,
      ...entry.part.ports,
    ]
      .join(" ")
      .toLowerCase();
    return terms.every((term) => text.includes(term));
  });
  const priorityIdx = (slug: string): number => {
    const idx = HERO_PRIORITY_SLUGS.indexOf(slug);
    return idx === -1 ? HERO_PRIORITY_SLUGS.length : idx;
  };
  return matched.sort((a, b) =>
    state.sort === "new"
      ? b.updatedAt.localeCompare(a.updatedAt)
      : priorityIdx(a.slug) - priorityIdx(b.slug) ||
        (getRealMachineMedia(b.slug)?.assetBadge ? 1 : 0) - (getRealMachineMedia(a.slug)?.assetBadge ? 1 : 0) ||
        b.stars - a.stars ||
        b.installs - a.installs,
  );
}

function countBy(entries: readonly ExploreEntry[], key: FilterKey): Map<string, number> {
  const counts = new Map<string, number>();
  for (const entry of entries) {
    for (const value of new Set(valuesFor(entry, key))) {
      counts.set(value, (counts.get(value) ?? 0) + 1);
    }
  }
  return counts;
}

function optionsFromCounts(
  counts: ReadonlyMap<string, number>,
  label: (id: string) => string,
): Option[] {
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([id]) => ({ id, label: label(id) }));
}

function filterButton(key: FilterKey, option: Option, count: number, active: string): string {
  const on = active === option.id;
  return `<button type="button" class="facet${on ? " on" : ""}" aria-pressed="${on}" data-filter="${key}" data-value="${escapeHtml(option.id)}"><span>${escapeHtml(option.label)}</span><span class="facet-count">${count}</span></button>`;
}

function renderSidebarHtml(entries: readonly ExploreEntry[], state: ExploreState): string {
  const en = readUiLang() === "en";
  const groups: readonly { key: FilterKey; title: string; options: readonly Option[] }[] = [
    {
      key: "machine",
      title: en ? "1. Machine Class" : "1. Khí tài / Loại máy",
      options: [...MACHINE_TYPES, OTHER_MACHINE].map((m) => ({
        id: m.id,
        label: localizedMachineLabel(m.id, m.label, en),
      })),
    },
    {
      key: "discipline",
      title: en ? "2. Engineering Domains" : "2. Lĩnh vực chuyên sâu",
      options: DOMAIN_OPTIONS.map((d) => ({
        id: d.id,
        label: en ? d.labelEn : d.labelVi,
      })),
    },
    {
      key: "process",
      title: en ? "3. Manufacturing Process" : "3. Phương pháp chế tạo",
      options: PROCESS_OPTIONS.map((p) => ({
        id: p.id,
        label: en ? p.labelEn : p.labelVi,
      })),
    },
    {
      key: "standard",
      title: en ? "4. Standards" : "4. Tiêu chuẩn",
      options: STANDARD_OPTIONS.map((s) => ({
        id: s.id,
        label: s.label,
      })),
    },
    {
      key: "tier",
      title: en ? "5. Verification" : "5. Xác minh",
      options: (Object.keys(TIER_LABELS) as ExploreEntry["verificationTier"][]).map((id) => ({
        id,
        label: tierLabel(id, en),
      })),
    },
  ];
  return groups
    .map(({ key, title, options }) => {
      const counts = countBy(entries, key);
      const active = state[key] ?? "all";
      const all = filterButton(
        key,
        { id: "all", label: en ? "All" : "Tất cả" },
        entries.length,
        active,
      );
      const rows = options
        .map((option) => filterButton(key, option, counts.get(option.id) ?? 0, active))
        .join("");
      return `<div class="facet-group" role="group" aria-label="${escapeHtml(title)}"><h2>${escapeHtml(title)}</h2>${all}${rows}</div>`;
    })
    .join("");
}

function lawPill(entry: ExploreEntry): string {
  const en = readUiLang() === "en";
  if (!entry.profile?.law.required) return "";
  const title = en
    ? "Vietnam Occupational Safety Law 84/2015/QH13 & Circular 36/2019"
    : entry.profile.law.lawRef;
  return `<span class="law-pill" title="${escapeHtml(title)}">⚠ ${en ? "TT 36 inspection" : "Cần kiểm định TT 36"}</span>`;
}

function machineLabel(entry: ExploreEntry): string {
  const en = readUiLang() === "en";
  const found = MACHINE_TYPES.find((type) => type.id === entry.machineType) ?? OTHER_MACHINE;
  return localizedMachineLabel(found.id, found.label, en);
}

function entryHref(entry: ExploreEntry): string {
  return `/@${encodeURIComponent(entry.owner)}/${encodeURIComponent(entry.slug)}`;
}

function isLightPaperThumb(src: string | undefined): boolean {
  if (!src) return false;
  return (
    /\/media\/winch\/.*\.png(?:$|[?#])/i.test(src) ||
    /\/media\/steam\/.*\.png(?:$|[?#])/i.test(src) ||
    /\/media\/stirling\/.*\.png(?:$|[?#])/i.test(src) ||
    /tang-toi-keo-A3\.png/i.test(src)
  );
}

function isCoverPhotoThumb(entry: ExploreEntry, mode: "3d" | "2d"): boolean {
  return entry.slug === "hop-giam-toc-2-cap" && mode === "3d";
}

function is2dOnlyEntry(entry: ExploreEntry): boolean {
  return Boolean(entry.profile && !entry.profile.tabs.includes("3d"));
}

function renderThumbVisual(entry: ExploreEntry, mode: "3d" | "2d"): string {
  const media = getRealMachineMedia(entry.slug);
  const en = readUiLang() === "en";
  const altTitle = en && media ? media.enTitle : entry.title;
  const effectiveMode = is2dOnlyEntry(entry) ? "2d" : mode;
  if (isCoverPhotoThumb(entry, effectiveMode)) {
    const coverSrc = resolveMediaUrl("/media/gearbox-workshop-thumb.jpg");
    if (coverSrc) {
      return `<img class="repo-thumb-img repo-thumb-cover" src="${coverSrc}" alt="${escapeHtml(altTitle)}" loading="lazy" />`;
    }
  }
  const src =
    effectiveMode === "2d"
      ? (media?.thumb2d ?? media?.drawingSheets?.[0]?.imgUrl ?? (is2dOnlyEntry(entry) ? undefined : media?.thumb3d))
      : (media?.thumb3d ?? media?.thumb2d);
  if (src) {
    const paperAttrs = isLightPaperThumb(src)
      ? ` data-paper-thumb="light" style="background:#ffffff;filter:none;border:1px solid #d0d7de;padding:2px"`
      : "";
    return `<img class="repo-thumb-img" src="${src}" alt="${escapeHtml(altTitle)}" loading="lazy"${paperAttrs} />`;
  }
  return renderMachineBlueprintSvg(entry.slug, entry.machineType, effectiveMode);
}

function renderCardHtml(entry: ExploreEntry, mode: "3d" | "2d"): string {
  const owner = escapeHtml(entry.owner);
  const slug = escapeHtml(entry.slug);
  const href = entryHref(entry);
  const p = entry.profile;
  const media = getRealMachineMedia(entry.slug);
  const only2d = is2dOnlyEntry(entry);
  const effectiveMode: "3d" | "2d" = only2d ? "2d" : mode;
  const coverPhoto = isCoverPhotoThumb(entry, effectiveMode);
  const thumbSrc =
    effectiveMode === "2d"
      ? (media?.thumb2d ?? media?.drawingSheets?.[0]?.imgUrl ?? (only2d ? undefined : media?.thumb3d))
      : (media?.thumb3d ?? media?.thumb2d);
  const thumbPaperStyle = coverPhoto
    ? ` style="padding:0;background:#111417"`
    : isLightPaperThumb(thumbSrc)
      ? ` style="background:#f4f6f8"`
      : "";
  const en = readUiLang() === "en";
  const title = en && media ? media.enTitle : entry.title;
  const topBadge = lawPill(entry);
  const stepReady = !only2d && canExportStep(entry.slug);
  const cornerPillHtml = only2d
    ? `<span class="repo-corner-pill is-2d-only" title="${escapeHtml(en ? "Single-projection 2D blueprint — no guessed 3D model" : "Bản vẽ 2D 1 hình chiếu — không tự đoán mô hình 3D")}">${en ? "2D-Only" : "Chỉ 2D"}</span>`
    : stepReady
      ? `<span class="repo-corner-pill is-step-ready" title="${escapeHtml(en ? "Certified multi-view 3D geometry with STEP AP214 export" : "Hình học 3D đa hình chiếu đã kiểm chứng, hỗ trợ xuất STEP AP214")}">3D · STEP</span>`
      : "";
  const partsCount = p?.bom?.length ?? 0;
  const metaParts: string[] = [
    `<span class="card-owner">${renderAvatarHtml(entry.owner, "xs")}<span>@${owner}</span></span>`,
  ];
  if (partsCount > 0) {
    metaParts.push(`<span>${partsCount} ${en ? "parts" : "ct"}</span>`);
  } else if (p) {
    metaParts.push(`<span>${p.massKg} kg</span>`);
  } else if (entry.envelope) {
    metaParts.push(`<span>${escapeHtml(entry.envelope)}</span>`);
  }
  if (p) {
    metaParts.push(`<span class="card-built">★ ${p.realBuildStars} ${en ? "built" : "làm thật"}</span>`);
  } else {
    metaParts.push(`<span>☆ ${entry.stars}</span>`);
  }
  const cardTargetHref = only2d ? `${href}?tab=2d` : href;
  return `
    <article class="repo-card explore-card"${only2d ? ' data-2d-only="true"' : ""}>
      <a class="repo-thumb" data-mode="${effectiveMode}"${thumbPaperStyle} href="${cardTargetHref}" data-nav="repo" data-owner="${owner}" data-slug="${slug}" aria-label="${escapeHtml(title)}">
        <span class="repo-thumb-svg">${renderThumbVisual(entry, effectiveMode)}</span>
        ${cornerPillHtml}
        ${topBadge}
      </a>
      <div class="repo-card-body">
        <a class="repo-card-title-link" href="${href}" data-nav="repo" data-owner="${owner}" data-slug="${slug}" title="${escapeHtml(title)}">
          <h3 class="repo-card-title">${escapeHtml(title)}</h3>
        </a>
        <div class="repo-card-foot">
          ${metaParts.join('<span class="meta-dot">·</span>')}
        </div>
      </div>
    </article>
  `;
}

const HERO_PRIORITY_SLUGS: readonly string[] = [
  "hop-giam-toc-2-cap",
  "steam-engine-p0003",
  "stirling-engine-p0006",
  "radial-pneumatic-p0007",
];

const HERO_STAGE_MS = 6500;

type HeroStageKind = "live3d" | "video" | "image" | "yt";

interface HeroStageDef {
  id: number;
  labelEn: string;
  labelVi: string;
  kind: HeroStageKind;
  src?: string;
  poster?: string;
  procedural?: string;
  paperLight?: boolean;
  cover?: boolean;
  badgeText?: string;
  href: string;
}

const HERO_DETAIL_SHEETS: Readonly<Record<string, string>> = {
  "steam-engine-p0003": resolveMediaUrl("/media/steam/steam-P0003-flywheel.png") ?? "",
  "stirling-engine-p0006": resolveMediaUrl("/media/stirling/stirling-p3.png") ?? "",
  "hop-giam-toc-2-cap": resolveMediaUrl("/media/drawings/banh-rang-z2-A3.png") ?? "",
  "tang-toi-keo-de3": resolveMediaUrl("/media/winch/tang-toi-keo-A3.png") ?? "",
};

interface HeroSlideMeta {
  issues: string;
  pulls: string;
  checksLabel?: string;
  author: string;
  origin: string;
  reference: string;
  specTagVi?: string;
  specTagEn?: string;
}

const HERO_SLIDE_META: Readonly<Record<string, HeroSlideMeta>> = {
  "steam-engine-p0003": {
    issues: "2",
    pulls: "3",
    checksLabel: "44/44",
    author: "InventorWizard · ME Lab ME2090",
    origin: "ME Lab · Vertical Steam Engine 1830",
    reference: "P0003 · 60 Parts · 44p A1+A3 PDF · Stephenson Reverse",
    specTagVi: "60 chi tiết · 44p PDF · WebGL2 PBR",
    specTagEn: "60 parts · 44p PDF · WebGL2 PBR",
  },
  "stirling-engine-p0006": {
    issues: "2",
    pulls: "2",
    checksLabel: "27/27",
    author: "InventorWizard · ME Lab ME2090",
    origin: "ME Lab · 90° Gamma Hot Air Motor",
    reference: "37 Parts · 27p A2+A3 PDF · 9-Fin Stainless HE",
    specTagVi: "37 chi tiết · 27p PDF · 90° Gamma",
    specTagEn: "37 parts · 27p PDF · 90° Gamma",
  },
  "tang-toi-keo-de3": {
    issues: "3",
    pulls: "2",
    checksLabel: "5/5",
    author: "William Nguyen (@archee)",
    origin: "ME Lab · ME2089 Exam A3",
    reference: "TCVN 4244 · TCVN 2261 · 1× 2D A3 → 3D WebGL2",
    specTagVi: "8 chi tiết · 1× bản vẽ A3 · WebGL2",
    specTagEn: "8 parts · 1× A3 Drawing · WebGL2",
  },
  "hop-giam-toc-2-cap": {
    issues: "3",
    pulls: "2",
    checksLabel: "1,745",
    author: "William Nguyen (@archee)",
    origin: "ME Lab · Ho Chi Minh City, VN",
    reference: "TCVN 15 · ISO 6336 · DIN 867 · Trịnh Chất & Lê Văn Uyển",
    specTagVi: "126 chi tiết · 7→15 kW · ISO 53",
    specTagEn: "126 parts · 7→15 kW · ISO 53",
  },
};

let heroTimer: number | null = null;
let heroSlideIndex = 0;
let heroStageIndex = 0;
let heroUserPaused = false;
let heroHovered = false;
let heroStageStartedAt = 0;
let heroStageRemainingMs = HERO_STAGE_MS;
let activeMini3d: { dispose: () => void } | null = null;
let heroDisconnectObserver: MutationObserver | null = null;

function disposeHeroMini3d(): void {
  if (activeMini3d) {
    try {
      activeMini3d.dispose();
    } catch {
      // ignore teardown errors on lost WebGL contexts
    }
    activeMini3d = null;
  }
}

function clearHeroTimer(): void {
  if (heroTimer !== null && typeof window !== "undefined") {
    window.clearTimeout(heroTimer);
  }
  heroTimer = null;
}

function teardownHeroResources(): void {
  clearHeroTimer();
  disposeHeroMini3d();
  if (heroDisconnectObserver) {
    heroDisconnectObserver.disconnect();
    heroDisconnectObserver = null;
  }
}

function buildHeroStages(slide: ExploreEntry, en: boolean): HeroStageDef[] {
  const href = entryHref(slide);
  const media = getRealMachineMedia(slide.slug);
  const stages: HeroStageDef[] = [];

  // Stage 0: 3D Workshop (live WebGL2 canvas or real workshop 3D video) — omit for 2D-only projects
  if (is2dOnlyEntry(slide)) {
    // intentionally skip 3D stage for single-projection 2D-only machines
  } else if (slide.slug === "hop-giam-toc-2-cap") {
    const heroVideoSrc = resolveMediaUrl("/media/hop-so-xuong.mp4");
    const heroPosterSrc = resolveMediaUrl("/media/gearbox-workshop-thumb.jpg");
    if (heroVideoSrc) {
      stages.push({
        id: 0,
        labelEn: "3D Workshop",
        labelVi: "Xưởng 3D",
        kind: "video",
        src: heroVideoSrc,
        poster: heroPosterSrc,
        cover: true,
        badgeText: en ? "● 3D · 126 parts" : "● 3D · 126 ct",
        href: `${href}?tab=3d`,
      });
    } else {
      stages.push({
        id: 0,
        labelEn: "3D Workshop",
        labelVi: "Xưởng 3D",
        kind: "image",
        src: media?.thumb3d ?? media?.thumb2d,
        badgeText: en ? "● 3D · 126 parts" : "● 3D · 126 ct",
        href: `${href}?tab=3d`,
      });
    }
  } else if (media?.proceduralWebgl) {
    stages.push({
      id: 0,
      labelEn: "3D Workshop",
      labelVi: "Xưởng 3D",
      kind: "live3d",
      procedural: media.proceduralWebgl,
      cover: true,
      badgeText: en ? "● Live 3D · WebGL2" : "● 3D Trực tiếp · WebGL2",
      href: `${href}?tab=3d`,
    });
  } else {
    const src = media?.thumb3d ?? media?.thumb2d;
    stages.push({
      id: 0,
      labelEn: "3D Workshop",
      labelVi: "Xưởng 3D",
      kind: "image",
      src,
      paperLight: isLightPaperThumb(src),
      href: `${href}?tab=3d`,
    });
  }

  // Stage 1: 2D Assembly
  const asmSrc =
    media?.thumb2d ??
    media?.drawingSheets?.[0]?.imgUrl ??
    (slide.slug === "hop-giam-toc-2-cap" ? resolveMediaUrl("/media/a0.webp") : undefined);
  stages.push({
    id: 1,
    labelEn: "2D Assembly",
    labelVi: "Lắp 2D",
    kind: "image",
    src: asmSrc,
    paperLight: isLightPaperThumb(asmSrc) || slide.slug === "hop-giam-toc-2-cap",
    badgeText: en ? "2D Assembly" : "Bản vẽ lắp",
    href: `${href}?tab=2d`,
  });

  // Stage 2: Detail Sheet
  const detailSrc =
    HERO_DETAIL_SHEETS[slide.slug] ||
    media?.drawingSheets?.[1]?.imgUrl ||
    asmSrc;
  stages.push({
    id: 2,
    labelEn: "Detail Sheet",
    labelVi: "Chi tiết",
    kind: "image",
    src: detailSrc,
    paperLight: true,
    badgeText: en ? "A3 Detail" : "Bản vẽ A3",
    href: `${href}?tab=2d`,
  });

  // Stage 3: Real Video (YouTube reference or real assembly video)
  const yt = media?.youtubeVideos?.[0];
  if (yt) {
    stages.push({
      id: 3,
      labelEn: "Real Video",
      labelVi: "Video thật",
      kind: "yt",
      src: `https://i.ytimg.com/vi/${encodeURIComponent(yt.videoId)}/hqdefault.jpg`,
      cover: true,
      badgeText: `▶ Real Machine · ${yt.author}`,
      href: `${href}?tab=overview`,
    });
  } else if (media?.realVideos && media.realVideos.length > 0) {
    const rv = media.realVideos[1] ?? media.realVideos[0]!;
    stages.push({
      id: 3,
      labelEn: "Real Video",
      labelVi: "Video thật",
      kind: "video",
      src: rv.url,
      poster: resolveMediaUrl("/media/gearbox-workshop-thumb.jpg"),
      cover: true,
      badgeText: en ? "▶ Assembly · 7→15 kW" : "▶ Lắp ghép · 7→15 kW",
      href: `${href}?tab=overview`,
    });
  }

  return stages;
}

function renderHeroStageVisualHtml(
  slide: ExploreEntry,
  stage: HeroStageDef,
  machineTitle: string,
): string {
  const badgeHtml = stage.badgeText
    ? `<span class="hero-stage-badge${stage.kind === "live3d" ? " is-live" : ""}${stage.kind === "yt" ? " is-video" : ""}">${escapeHtml(stage.badgeText)}</span>`
    : "";

  if (stage.kind === "live3d" && stage.procedural) {
    return `<canvas class="hero-live-canvas" data-hero-live3d="${escapeHtml(stage.procedural)}" aria-label="${escapeHtml(machineTitle)}"></canvas>${badgeHtml}`;
  }

  if (stage.kind === "video" && stage.src) {
    const posterAttr = stage.poster ? ` poster="${escapeHtml(stage.poster)}"` : "";
    return `<video class="hero-stage-video" src="${escapeHtml(stage.src)}"${posterAttr} autoplay muted loop playsinline aria-label="${escapeHtml(machineTitle)}"></video>${badgeHtml}`;
  }

  if (stage.src) {
    const paperAttrs = stage.paperLight
      ? ` data-paper-thumb="light" style="background:#ffffff;filter:none;border:1px solid #d0d7de;padding:3px"`
      : "";
    const imgClass = stage.cover ? "hero-stage-img is-cover" : "hero-stage-img";
    return `<img class="${imgClass}" src="${escapeHtml(stage.src)}" alt="${escapeHtml(machineTitle)}"${paperAttrs} />${badgeHtml}`;
  }

  return `${renderMachineBlueprintSvg(slide.slug, slide.machineType, "3d")}${badgeHtml}`;
}

function renderHeroStageTabsHtml(
  stages: readonly HeroStageDef[],
  activeStageIdx: number,
  paused: boolean,
  en: boolean,
): string {
  if (stages.length <= 1) return "";
  return `
    <div class="hero-stage-tabs" role="tablist" aria-label="${en ? "Preview stages" : "Các mục xem trước trong dự án"}">
      ${stages
        .map((st, idx) => {
          const active = idx === activeStageIdx;
          const done = idx < activeStageIdx;
          const label = en ? st.labelEn : st.labelVi;
          const stateClass = active ? " is-active" : done ? " is-done" : "";
          return `<button type="button" class="hero-stage-tab${stateClass}" role="tab" aria-selected="${active}" data-hero-stage="${idx}">
            <span class="hero-stage-tab-label">${escapeHtml(label)}</span>
            <span class="hero-stage-progress${paused ? " is-paused" : ""}" aria-hidden="true">
              <span class="hero-stage-progress-fill"${active ? ` style="animation-duration:${HERO_STAGE_MS}ms"` : ""}></span>
            </span>
          </button>`;
        })
        .join("")}
    </div>
  `;
}

function mountHeroLive3d(hero: HTMLElement): void {
  disposeHeroMini3d();
  if (typeof window === "undefined" || typeof HTMLCanvasElement === "undefined") return;
  const canvas = hero.querySelector<HTMLCanvasElement>("canvas[data-hero-live3d]");
  if (!canvas) return;
  const kind = canvas.dataset.heroLive3d;
  try {
    const procSpec = getProceduralMachineSpec(kind);
    if (procSpec) {
      const handle = mountProceduralPbrViewer(canvas, procSpec);
      handle.setRunning(true);
      activeMini3d = handle;
    } else if (kind === "steam-p0003") {
      const handle = mountSteamWebGLViewer(canvas);
      handle.setRunning(true);
      activeMini3d = handle;
    } else if (kind === "stirling-p0006") {
      const handle = mountStirlingWebGLViewer(canvas);
      handle.setRunning(true);
      activeMini3d = handle;
    } else if (kind === "winch-de3") {
      const handle = mountWinchWebGLViewer(canvas);
      handle.setSpinning(true);
      activeMini3d = handle;
    }
  } catch {
    activeMini3d = null;
  }
}

function buildHeroSlides(entries: readonly ExploreEntry[], state: ExploreState): {
  slides: ExploreEntry[];
  tailoredLabel: string | null;
} {
  const withProfile = entries.filter((e) => Boolean(e.profile));
  const pool = withProfile.length > 0 ? withProfile : [...entries];

  const priorityIndex = (slug: string): number => {
    const idx = HERO_PRIORITY_SLUGS.indexOf(slug);
    return idx === -1 ? HERO_PRIORITY_SLUGS.length : idx;
  };

  const activeStd = state.standard ?? "all";
  const activeDisc = state.discipline ?? "all";
  const activeProc = state.process ?? "all";
  const matchesPersonal = (entry: ExploreEntry): boolean => {
    const stdOk = activeStd !== "all" && standardsOf(entry).includes(activeStd);
    const discOk = activeDisc !== "all" && disciplinesOf(entry).includes(activeDisc);
    const procOk = activeProc !== "all" && processesOf(entry).includes(activeProc);
    return stdOk || discOk || procOk;
  };

  const hasTailoredMatch =
    (activeStd !== "all" || activeDisc !== "all" || activeProc !== "all") &&
    pool.some(matchesPersonal);

  const sorted = [...pool].sort((a, b) => {
    if (hasTailoredMatch) {
      const ma = matchesPersonal(a) ? 0 : 1;
      const mb = matchesPersonal(b) ? 0 : 1;
      if (ma !== mb) return ma - mb;
    }
    const pa = priorityIndex(a.slug);
    const pb = priorityIndex(b.slug);
    if (pa !== pb) return pa - pb;
    const ra = isRealAssetEntry(a) ? 0 : 1;
    const rb = isRealAssetEntry(b) ? 0 : 1;
    if (ra !== rb) return ra - rb;
    return b.stars - a.stars;
  });

  const en = readUiLang() === "en";
  let tailoredLabel: string | null = null;
  if (hasTailoredMatch) {
    const parts: string[] = [];
    if (activeStd !== "all") parts.push(standardLabel(activeStd));
    if (activeDisc !== "all") parts.push(disciplineLabel(activeDisc, en));
    if (activeProc !== "all") parts.push(processLabel(activeProc, en));
    tailoredLabel = parts.join(" · ");
  }

  return { slides: sorted.slice(0, 5), tailoredLabel };
}

function renderFlagshipHeroInnerHtml(
  slide: ExploreEntry,
  slideIdx: number,
  stageIdx: number,
  total: number,
  _tailoredLabel: string | null,
  paused: boolean,
  en: boolean,
): string {
  const href = entryHref(slide);
  const media = getRealMachineMedia(slide.slug);
  const meta = HERO_SLIDE_META[slide.slug];
  const p = slide.profile;
  const actions = p?.githubActions ?? [];
  const passCount = actions.filter((a) => a.status === "pass").length;
  const totalActions = actions.length;
  const machineTitle = en && media ? media.enTitle : slide.title;
  const shortOrigin = (meta?.origin ?? media?.origin ?? "Open Commons")
    .replace(/,\s*VN$/i, "")
    .replace(/Ho Chi Minh City/i, "HCMC");
  const shortRef = (meta?.reference ?? slide.part.standard)
    .split("·")
    .slice(0, 2)
    .map((s) => s.trim())
    .join(" · ");
  const shortAuthor = (meta?.author ?? `@${slide.owner}`).replace(/\s*\(@[^)]+\)\s*$/, "").trim();
  const shortSpec = meta
    ? en
      ? (meta.specTagEn ?? "")
      : (meta.specTagVi ?? "")
    : p
      ? `${p.massKg} kg · ${formatCostM(p.estCostM, en ? "en" : "vi")}`
      : slide.envelope;
  const specParts = shortSpec
    .split("·")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 2);
  const checksText = meta?.checksLabel
    ? `✓ ${en ? `${meta.checksLabel} checks` : `${meta.checksLabel.replace(",", ".")} kiểm tra`}`
    : totalActions > 0
      ? `✓ ${passCount}/${totalActions} CI`
      : `✓ ${en ? "Verified" : "Đã kiểm"}`;
  const specStrip = [shortAuthor, ...specParts, checksText].filter(Boolean).join(" · ");
  const stages = buildHeroStages(slide, en);
  const safeStageIdx = Math.max(0, Math.min(stages.length - 1, stageIdx));
  const stage = stages[safeStageIdx] ?? stages[0]!;
  const thumbFrameStyle = stage.paperLight
    ? ` style="background:#f4f6f8;padding:6px"`
    : stage.cover || stage.kind === "live3d" || stage.kind === "video"
      ? ` style="padding:0;background:#0e1214"`
      : "";
  const thumbVisualHtml = renderHeroStageVisualHtml(slide, stage, machineTitle);
  const textLinks: readonly { label: string; target: string }[] = is2dOnlyEntry(slide)
    ? [
        { label: en ? "2D-Only" : "Chỉ 2D", target: `${href}?tab=2d` },
        { label: `Issues ${meta?.issues ?? "1"}`, target: `${href}?section=issues` },
        { label: `PRs ${meta?.pulls ?? "1"}`, target: `${href}?section=pulls` },
        { label: "Actions ✓", target: `${href}?section=actions` },
      ]
    : [
        { label: "3D", target: `${href}?tab=3d` },
        { label: "2D", target: `${href}?tab=2d` },
        { label: `Issues ${meta?.issues ?? "1"}`, target: `${href}?section=issues` },
        { label: `PRs ${meta?.pulls ?? "1"}`, target: `${href}?section=pulls` },
        { label: "Actions ✓", target: `${href}?section=actions` },
      ];
  const dotsHtml =
    total > 1
      ? `<div class="flagship-dots" role="tablist" aria-label="${en ? "Featured machines" : "Danh sách máy tiêu biểu"}">
          ${Array.from({ length: total }, (_, idx) => {
            const active = idx === slideIdx;
            return `<button type="button" class="flagship-dot${active ? " on" : ""}" role="tab" aria-selected="${active}" aria-label="${en ? `Slide ${idx + 1} of ${total}` : `Mục ${idx + 1} trên ${total}`}" data-hero-dot="${idx}"></button>`;
          }).join("")}
        </div>`
      : "";
  const controlsHtml =
    total > 1
      ? `<div class="flagship-controls" role="group" aria-label="${en ? "Carousel controls" : "Điều khiển trình chiếu"}">
          <button type="button" class="flagship-ctrl-btn" data-hero-action="prev" aria-label="${en ? "Previous machine" : "Máy trước"}" title="${en ? "Previous" : "Trước"}">←</button>
          ${dotsHtml}
          <button type="button" class="flagship-ctrl-btn" data-hero-action="next" aria-label="${en ? "Next machine" : "Máy tiếp theo"}" title="${en ? "Next" : "Tiếp"}">→</button>
          <button type="button" class="flagship-ctrl-btn flagship-ctrl-pause" data-hero-action="toggle-pause" aria-pressed="${heroUserPaused}" aria-label="${heroUserPaused ? (en ? "Resume auto-rotation" : "Tiếp tục tự chuyển") : (en ? "Pause auto-rotation" : "Tạm dừng tự chuyển")}" title="${heroUserPaused ? (en ? "Play" : "Chạy") : (en ? "Pause" : "Tạm dừng")}">${heroUserPaused ? "▶" : "❚❚"}</button>
        </div>`
      : "";
  const thumbTag =
    stage.kind === "live3d"
      ? `<div class="flagship-thumb hero-stage-frame is-live"${thumbFrameStyle} data-hero-stage-frame="true">${thumbVisualHtml}<a class="hero-stage-open-hit" href="${stage.href}" data-nav="repo-href" data-href="${stage.href}" aria-label="${escapeHtml(machineTitle)}"></a></div>`
      : `<a class="flagship-thumb hero-stage-frame"${thumbFrameStyle} href="${stage.href}" data-nav="repo-href" data-href="${stage.href}" data-hero-stage-frame="true" aria-label="${escapeHtml(machineTitle)}">${thumbVisualHtml}</a>`;
  const eyebrowText = en
    ? "OPEN MECHANICAL REGISTRY · .ARCL"
    : "KHO THIẾT KẾ CƠ KHÍ MỞ · .ARCL";
  return `
    <div class="flagship-left">
      <div class="flagship-copy">
        <div class="flagship-eyebrow">${escapeHtml(eyebrowText)}</div>
        <div class="flagship-kicker">
          <a class="flagship-repo-link flagship-owner-link" href="${href}" data-nav="repo" data-owner="${escapeHtml(slide.owner)}" data-slug="${escapeHtml(slide.slug)}">${renderAvatarHtml(slide.owner, "xs")}<span>@${escapeHtml(slide.owner)}/${escapeHtml(slide.slug)}</span></a>
          <span class="meta-dot">·</span>
          <span class="flagship-kicker-meta">${escapeHtml(shortOrigin)}</span>
          <span class="meta-dot">·</span>
          <span class="flagship-kicker-meta">${escapeHtml(shortRef)}</span>
        </div>
        <h1 class="flagship-title">${escapeHtml(machineTitle)}</h1>
        <p class="flagship-spec-strip">${escapeHtml(specStrip)}</p>
        <div class="flagship-launchers" role="group" aria-label="${en ? "Direct workspace launchers" : "Lối tắt vào thẳng không gian làm việc"}">
          <a class="btn btn-primary flagship-open-btn" href="${href}" data-nav="repo" data-owner="${escapeHtml(slide.owner)}" data-slug="${escapeHtml(slide.slug)}">${en ? "Open Machine →" : "Mở máy →"}</a>
          <a class="flagship-unify-link" href="${href}?tab=code" data-nav="repo-href" data-href="${href}?tab=code">${slide.slug === "hop-giam-toc-2-cap" ? (en ? "Edit .arcl (7→15 kW) ↗" : "Sửa .arcl (7→15 kW) ↗") : (en ? "Edit .arcl ↗" : "Sửa .arcl ↗")}</a>
          <button type="button" class="flagship-unify-link" data-explore-open-intake="${escapeHtml(slide.slug)}" data-explore-open-intake-title="${escapeHtml(machineTitle)}" title="${en ? "Attach scattered GitHub, GrabCAD, YouTube, ArXiv, MATLAB, or Drive links to this machine" : "Gắn link GitHub, GrabCAD, YouTube, ArXiv, MATLAB hoặc Drive vào máy này"}">+ ${en ? "Unify Link" : "Gom link"}</button>
          <div class="flagship-text-links">
            ${textLinks
              .map(
                (l) => `<a class="flagship-text-link" href="${l.target}" data-nav="repo-href" data-href="${l.target}">${escapeHtml(l.label)}</a>`,
              )
              .join('<span class="meta-dot">·</span>')}
          </div>
        </div>
      </div>
      <div class="flagship-media-col">
        ${controlsHtml}
        ${thumbTag}
        ${renderHeroStageTabsHtml(stages, safeStageIdx, paused, en)}
      </div>
    </div>
  `;
}

function renderFlagshipHeroHtml(
  slides: readonly ExploreEntry[],
  slideIdx: number,
  stageIdx: number,
  tailoredLabel: string | null,
  en: boolean,
): string {
  const slide = slides[slideIdx];
  if (!slide) return "";
  const paused = heroUserPaused || heroHovered;
  return `
    <section class="flagship-hero${paused ? " is-paused" : ""}" data-hero-carousel="true" aria-roledescription="carousel" aria-label="${en ? "Featured engineering machines" : "Dự án kỹ thuật tiêu biểu"}">
      ${renderFlagshipHeroInnerHtml(slide, slideIdx, stageIdx, slides.length, tailoredLabel, paused, en)}
    </section>
  `;
}

function wireHeroCarousel(
  main: HTMLElement,
  slides: readonly ExploreEntry[],
  tailoredLabel: string | null,
  en: boolean,
): void {
  teardownHeroResources();
  const hero = main.querySelector<HTMLElement>(".flagship-hero");
  if (!hero || slides.length === 0) return;

  const isPaused = (): boolean => heroUserPaused || heroHovered;

  const syncPausedClass = (): void => {
    const paused = isPaused();
    hero.classList.toggle("is-paused", paused);
    for (const bar of hero.querySelectorAll<HTMLElement>(".hero-stage-progress")) {
      bar.classList.toggle("is-paused", paused);
    }
    const video = hero.querySelector<HTMLVideoElement>("video.hero-stage-video");
    if (video) {
      if (paused) video.pause();
      else void video.play().catch(() => {});
    }
  };

  const watchDisconnect = (): void => {
    if (typeof MutationObserver === "undefined" || typeof document === "undefined") return;
    if (heroDisconnectObserver) heroDisconnectObserver.disconnect();
    heroDisconnectObserver = new MutationObserver(() => {
      if (!hero.isConnected) {
        teardownHeroResources();
      }
    });
    heroDisconnectObserver.observe(document.body, { childList: true, subtree: true });
  };

  const advanceNext = (): void => {
    const slide = slides[heroSlideIndex];
    if (!slide) return;
    const stages = buildHeroStages(slide, en);
    if (heroStageIndex + 1 < stages.length) {
      paintStage(heroStageIndex + 1);
    } else {
      paintSlide(heroSlideIndex + 1, 0);
    }
  };

  const scheduleNext = (delayMs: number): void => {
    clearHeroTimer();
    if (typeof window === "undefined" || isPaused()) return;
    heroStageRemainingMs = Math.max(80, delayMs);
    heroStageStartedAt = Date.now();
    heroTimer = window.setTimeout(() => {
      heroTimer = null;
      if (!hero.isConnected) {
        teardownHeroResources();
        return;
      }
      if (!isPaused()) {
        advanceNext();
        scheduleNext(HERO_STAGE_MS);
      }
    }, heroStageRemainingMs);
  };

  const resetTimer = (): void => {
    heroStageRemainingMs = HERO_STAGE_MS;
    heroStageStartedAt = Date.now();
    scheduleNext(HERO_STAGE_MS);
  };

  const pauseTimer = (): void => {
    if (heroTimer !== null) {
      const elapsed = Date.now() - heroStageStartedAt;
      heroStageRemainingMs = Math.max(80, heroStageRemainingMs - elapsed);
      clearHeroTimer();
    }
    syncPausedClass();
  };

  const resumeTimer = (): void => {
    syncPausedClass();
    if (!isPaused()) {
      scheduleNext(heroStageRemainingMs);
    }
  };

  const bindStageTabs = (): void => {
    for (const tab of hero.querySelectorAll<HTMLButtonElement>("button[data-hero-stage]")) {
      tab.addEventListener("click", () => {
        const idx = Number(tab.dataset.heroStage);
        if (Number.isFinite(idx)) {
          paintStage(idx);
          resetTimer();
        }
      });
    }
  };

  const paintStage = (nextStageIdx: number): void => {
    const slide = slides[heroSlideIndex];
    if (!slide) return;
    const stages = buildHeroStages(slide, en);
    heroStageIndex = ((nextStageIdx % stages.length) + stages.length) % stages.length;
    const stage = stages[heroStageIndex]!;
    const media = getRealMachineMedia(slide.slug);
    const machineTitle = en && media ? media.enTitle : slide.title;
    const paused = isPaused();

    disposeHeroMini3d();

    const oldFrame = hero.querySelector<HTMLElement>("[data-hero-stage-frame]");
    if (oldFrame) {
      const thumbFrameStyle = stage.paperLight
        ? ` style="background:#f4f6f8;padding:6px"`
        : stage.cover || stage.kind === "live3d" || stage.kind === "video"
          ? ` style="padding:0;background:#0e1214"`
          : "";
      const thumbVisualHtml = renderHeroStageVisualHtml(slide, stage, machineTitle);
      const nextHtml =
        stage.kind === "live3d"
          ? `<div class="flagship-thumb hero-stage-frame is-live"${thumbFrameStyle} data-hero-stage-frame="true">${thumbVisualHtml}<a class="hero-stage-open-hit" href="${stage.href}" data-nav="repo-href" data-href="${stage.href}" aria-label="${escapeHtml(machineTitle)}"></a></div>`
          : `<a class="flagship-thumb hero-stage-frame"${thumbFrameStyle} href="${stage.href}" data-nav="repo-href" data-href="${stage.href}" data-hero-stage-frame="true" aria-label="${escapeHtml(machineTitle)}">${thumbVisualHtml}</a>`;
      oldFrame.outerHTML = nextHtml;
    }

    const oldTabs = hero.querySelector<HTMLElement>(".hero-stage-tabs");
    if (oldTabs) {
      oldTabs.outerHTML = renderHeroStageTabsHtml(stages, heroStageIndex, paused, en);
      bindStageTabs();
    }

    if (stage.kind === "live3d") {
      mountHeroLive3d(hero);
    }
    syncPausedClass();
  };

  const paintSlide = (nextIdx: number, nextStageIdx = 0): void => {
    disposeHeroMini3d();
    heroSlideIndex = ((nextIdx % slides.length) + slides.length) % slides.length;
    const slide = slides[heroSlideIndex];
    if (!slide) return;
    const stages = buildHeroStages(slide, en);
    heroStageIndex = Math.max(0, Math.min(stages.length - 1, nextStageIdx));
    const paused = isPaused();
    hero.classList.toggle("is-paused", paused);
    hero.innerHTML = renderFlagshipHeroInnerHtml(
      slide,
      heroSlideIndex,
      heroStageIndex,
      slides.length,
      tailoredLabel,
      paused,
      en,
    );
    bindControls();
    if (stages[heroStageIndex]?.kind === "live3d") {
      mountHeroLive3d(hero);
    }
    syncPausedClass();
  };

  const bindControls = (): void => {
    hero.querySelector<HTMLButtonElement>('[data-hero-action="prev"]')?.addEventListener("click", () => {
      paintSlide(heroSlideIndex - 1, 0);
      resetTimer();
    });
    hero.querySelector<HTMLButtonElement>('[data-hero-action="next"]')?.addEventListener("click", () => {
      paintSlide(heroSlideIndex + 1, 0);
      resetTimer();
    });
    hero
      .querySelector<HTMLButtonElement>('[data-hero-action="toggle-pause"]')
      ?.addEventListener("click", () => {
        heroUserPaused = !heroUserPaused;
        const btn = hero.querySelector<HTMLButtonElement>('[data-hero-action="toggle-pause"]');
        if (btn) {
          btn.setAttribute("aria-pressed", String(heroUserPaused));
          btn.setAttribute(
            "aria-label",
            heroUserPaused
              ? en
                ? "Resume auto-rotation"
                : "Tiếp tục tự chuyển"
              : en
                ? "Pause auto-rotation"
                : "Tạm dừng tự chuyển",
          );
          btn.setAttribute("title", heroUserPaused ? (en ? "Play" : "Chạy") : en ? "Pause" : "Tạm dừng");
          btn.textContent = heroUserPaused ? "▶" : "❚❚";
        }
        if (heroUserPaused) pauseTimer();
        else resumeTimer();
      });
    for (const dot of hero.querySelectorAll<HTMLButtonElement>("button[data-hero-dot]")) {
      dot.addEventListener("click", () => {
        const idx = Number(dot.dataset.heroDot);
        if (Number.isFinite(idx)) {
          paintSlide(idx, 0);
          resetTimer();
        }
      });
    }
    bindStageTabs();
  };

  hero.addEventListener("mouseenter", () => {
    heroHovered = true;
    pauseTimer();
  });
  hero.addEventListener("mouseleave", () => {
    heroHovered = false;
    resumeTimer();
  });

  bindControls();
  const initialSlide = slides[heroSlideIndex];
  if (initialSlide && buildHeroStages(initialSlide, en)[heroStageIndex]?.kind === "live3d") {
    mountHeroLive3d(hero);
  }
  watchDisconnect();
  resetTimer();
}

function renderRowHtml(entry: ExploreEntry): string {
  const owner = escapeHtml(entry.owner);
  const slug = escapeHtml(entry.slug);
  const href = entryHref(entry);
  const p = entry.profile;
  const media = getRealMachineMedia(entry.slug);
  const en = readUiLang() === "en";
  const title = en && media ? media.enTitle : entry.title;
  const tabs = p ? `${p.tabs.length} ${en ? "tabs" : "tab"}` : escapeHtml(entry.sourceFormat.toUpperCase());
  const size = p ? `${escapeHtml(p.envelope)} · ${p.massKg} kg · ${escapeHtml(formatCostM(p.estCostM, en ? "en" : "vi"))}` : escapeHtml(entry.envelope || "—");
  const build = p
    ? `${p.videos.length > 0 ? "▶ " : ""}${en ? "Manufacturability" : "Khả thi chế tạo"}${p.law.required ? ` <span class="law-pill" title="${escapeHtml(en ? "Vietnam Occupational Safety Law 84/2015/QH13 & Circular 36/2019" : p.law.lawRef)}">⚠ TT 36</span>` : ` <span class="ok-pill">${en ? "No inspection required" : "Không bắt buộc kiểm định"}</span>`}`
    : `<span class="tier-badge tier-${entry.verificationTier}">${escapeHtml(tierLabel(entry.verificationTier, en))}</span>`;
  return `<tr class="explore-row" data-row-href="${href}" tabindex="0">
    <td><a class="row-title" href="${href}" data-nav="repo" data-owner="${owner}" data-slug="${slug}">${escapeHtml(title)}</a>
      <span class="row-sub row-owner">${renderAvatarHtml(entry.owner, "xs")}<span>@${owner} · ${escapeHtml(entry.license)}</span></span></td>
    <td>${escapeHtml(machineLabel(entry))}<span class="row-sub">${tabs}</span></td>
    <td class="num">${p ? `<span class="real-star-pill">★ ${p.realBuildStars}</span> ` : ""}☆ ${entry.stars}<span class="row-sub">↓ ${entry.installs}</span></td>
    <td class="mono">${size}</td>
    <td>${build}</td>
  </tr>`;
}

function renderPillarBarHtml(entries: readonly ExploreEntry[], state: ExploreState, en: boolean): string {
  const counts = countBy(entries, "pillar");
  const active = state.pillar ?? "all";
  const pills = MECHANICAL_PILLARS.map((pillar) => {
    const count = pillar.id === "all" ? entries.length : (counts.get(pillar.id) ?? 0);
    const on = active === pillar.id;
    const label = en ? pillar.labelEn : pillar.labelVi;
    const tooltip = en ? pillar.labelVi : pillar.subVi;
    const style = on
      ? "background:var(--tint);border-color:var(--primary);color:var(--primary);"
      : "background:var(--surface);border-color:var(--hair);color:var(--fg);";
    const countStyle = on
      ? "color:var(--primary);opacity:0.9;"
      : "color:var(--muted);";
    const isEmptyMechatronics = pillar.id === "mechatronics" && count === 0;
    const countHtml = isEmptyMechatronics
      ? `<span class="pillar-pill-count" style="font:600 11px/1 var(--mono);${countStyle}">· ${en ? "Attach" : "Gắn thêm"}</span>`
      : `<span class="pillar-pill-count" style="font:600 11px/1 var(--mono);${countStyle}">(${count})</span>`;
    return `<button type="button" class="pillar-pill${on ? " on" : ""}" aria-pressed="${on}" data-filter="pillar" data-value="${escapeHtml(pillar.id)}" title="${escapeHtml(tooltip)}" style="display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:999px;border:1px solid;font:500 12.5px/1.25 var(--sans);cursor:pointer;white-space:nowrap;transition:border-color 120ms,background 120ms;${style}">
      ${pillar.icon ? `<span aria-hidden="true">${escapeHtml(pillar.icon)}</span>` : ""}
      <span>${escapeHtml(label)}</span>
      ${countHtml}
    </button>`;
  }).join("");
  return `<nav class="pillar-strip" aria-label="${en ? "6 Mechanical Engineering Pillars" : "6 Trụ cột Kỹ thuật Cơ khí"}" style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:0 0 14px">${pills}</nav>`;
}

export function renderResultsHtml(entries: readonly ExploreEntry[], state: ExploreState): string {
  const en = readUiLang() === "en";
  if (entries.length === 0) {
    if (state.pillar === "mechatronics") {
      return `<div class="empty-state pillar-callout" data-role="mechatronics-callout" style="grid-column:1 / -1;border:1px dashed var(--hair);background:var(--surface);border-radius:var(--radius-md);padding:28px 24px;text-align:center">
        <div style="font-size:24px;margin-bottom:6px" aria-hidden="true">🤖</div>
        <h2 style="margin:0 0 6px;font-size:16px">${en ? "Mechatronics, MATLAB & Robotics slot ready" : "Chưa có dự án Cơ điện tử / Robot thuần trong kho"}</h2>
        <p style="margin:0 auto 14px;max-width:520px;color:var(--muted);font-size:13px">${en ? "The current 14 verified machines are pure mechanical systems. Connect an AGV, ROS 2 arm, STM32 firmware, or MATLAB/Simulink repository to populate this pillar." : "14 cỗ máy đã kiểm toán hiện tại là cơ khí thuần. Kết nối kho GitHub Robot, AGV, ROS 2, STM32 hoặc MATLAB/Simulink để bổ sung vào trụ cột này."}</p>
        <a class="btn btn-primary" href="/share" data-nav="share">${en ? "Connect a GitHub Robot / AGV / MATLAB Repo →" : "Kết nối GitHub Robot / AGV / MATLAB →"}</a>
      </div>`;
    }
    return `<div class="empty-state">
      <h2>${en ? "No matching designs" : "Không có thiết kế phù hợp"}</h2>
      <p>${en ? "Try changing your search query or clearing some filters." : "Hãy đổi từ khóa tìm kiếm hoặc bỏ bớt bộ lọc."}</p>
    </div>`;
  }
  if (state.view === "list") {
    return `<table class="explore-table"><thead><tr><th>${en ? "Machine" : "Cỗ máy"}</th><th>${en ? "Type & Tabs" : "Loại &amp; Tab"}</th><th>${en ? "★ Built / Stars" : "★ Làm thật / Sao"}</th><th>${en ? "Envelope & Cost" : "Kích thước &amp; Chi phí"}</th><th>${en ? "Manufacturing & Compliance" : "Chế tạo &amp; Luật"}</th></tr></thead><tbody>${entries.map(renderRowHtml).join("")}</tbody></table>`;
  }
  return entries.map((e) => renderCardHtml(e, state.previewMode)).join("");
}

function countLabel(shown: number, total: number): string {
  return shown === total ? `${total}` : `${shown} / ${total}`;
}

const FILTERS_OPEN_KEY = "archee-filters-open";

function readFiltersOpen(): boolean {
  try {
    if (typeof window === "undefined" || !window.localStorage) return false;
    return window.localStorage.getItem(FILTERS_OPEN_KEY) === "1";
  } catch {
    return false;
  }
}

function setFiltersOpen(open: boolean): void {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(FILTERS_OPEN_KEY, open ? "1" : "0");
    }
  } catch {
    // ignore
  }
}

const VALID_ROLES = new Set<WorkspaceRoleId>(["cad", "cnc", "cae", "student"]);

function renderExploreV2BarHtml(
  activeRole: WorkspaceRoleId,
  lang: "vi" | "en",
): string {
  const en = lang === "en";
  return `
    <div class="explore-v2-bar" role="region" aria-label="${en ? "Workspace role and quick tools" : "Vai trò làm việc và công cụ nhanh"}">
      <div class="explore-v2-role">${renderRoleSwitcherHtml(activeRole, lang)}</div>
      <div class="explore-v2-actions">
        <button type="button" class="explore-util-pill" data-explore-kg-entity="mat:c45" title="${en ? "Explore shared materials, standards & parts across machines" : "Khám phá vật liệu, tiêu chuẩn & chi tiết dùng chung giữa các máy"}">
          <span class="explore-util-icon" aria-hidden="true">◎</span>
          <span>${en ? "Knowledge Graph" : "Đồ thị tri thức"}</span>
        </button>
        <button type="button" class="explore-util-pill is-accent" data-explore-open-intake="" data-explore-open-intake-title="" title="${en ? "Paste scattered GitHub, GrabCAD, YouTube, ArXiv, MATLAB, SKF, or Drive links into one hub" : "Gom link GitHub, GrabCAD, YouTube, ArXiv, MATLAB, SKF hoặc Drive về một nơi"}">
          <span aria-hidden="true">+</span>
          <span>${en ? "Unify Scattered Links" : "Gom link rời rạc"}</span>
        </button>
      </div>
    </div>
  `;
}

export function renderExploreView(
  main: HTMLElement,
  entries: readonly ExploreEntry[],
  state: ExploreState,
  onStateChange: (next: ExploreState) => void,
): void {
  teardownHeroResources();
  const filtered = filterExploreEntries(entries, state);
  const { slides: heroSlides, tailoredLabel: heroTailoredLabel } = buildHeroSlides(entries, state);
  if (heroSlideIndex >= heroSlides.length) {
    heroSlideIndex = 0;
    heroStageIndex = 0;
  }
  const realCount = entries.filter(isRealAssetEntry).length;
  const en = readUiLang() === "en";
  const lang: "vi" | "en" = en ? "en" : "vi";
  const activeRole = readWorkspaceRole();
  const filtersOpen = readFiltersOpen();
  const activeChips: { label: string; clear: Partial<ExploreState> }[] = [];
  if (state.realOnly) activeChips.push({ label: en ? "Real assets" : "Dữ liệu thật", clear: { realOnly: false } });
  if (state.machine !== "all") {
    const m = [...MACHINE_TYPES, OTHER_MACHINE].find((x) => x.id === state.machine);
    const ml = m ? localizedMachineLabel(m.id, m.label, en) : state.machine;
    activeChips.push({ label: ml, clear: { machine: "all" } });
  }
  const activePillar = state.pillar ?? "all";
  if (activePillar !== "all") {
    activeChips.push({ label: pillarLabel(activePillar, en), clear: { pillar: "all" } });
  }
  const activeDiscipline = state.discipline ?? "all";
  if (activeDiscipline !== "all") {
    activeChips.push({ label: disciplineLabel(activeDiscipline, en), clear: { discipline: "all" } });
  }
  const activeProcess = state.process ?? "all";
  if (activeProcess !== "all") {
    activeChips.push({ label: processLabel(activeProcess, en), clear: { process: "all" } });
  }
  const activeStandard = state.standard ?? "all";
  if (activeStandard !== "all") {
    activeChips.push({ label: standardLabel(activeStandard), clear: { standard: "all" } });
  }
  if (state.partKind !== "all") {
    const p = PART_KINDS.find((x) => x.id === state.partKind);
    const pl = p ? localizedPartKindLabel(p.id, p.label, en) : state.partKind;
    activeChips.push({ label: pl, clear: { partKind: "all" } });
  }
  if (state.tier !== "all") {
    const tl = tierLabel(state.tier as ExploreEntry["verificationTier"], en);
    activeChips.push({ label: tl, clear: { tier: "all" } });
  }
  if (state.license !== "all") activeChips.push({ label: state.license, clear: { license: "all" } });
  if (state.format !== "all") activeChips.push({ label: state.format.toUpperCase(), clear: { format: "all" } });
  if (state.tag !== "all") activeChips.push({ label: `#${state.tag}`, clear: { tag: "all" } });
  if (state.query.trim()) activeChips.push({ label: `"${state.query.trim()}"`, clear: { query: "" } });
  const sidebarFilterCount =
    (state.machine !== "all" ? 1 : 0) +
    (activeDiscipline !== "all" ? 1 : 0) +
    (activeProcess !== "all" ? 1 : 0) +
    (activeStandard !== "all" ? 1 : 0) +
    (state.partKind !== "all" ? 1 : 0) +
    (state.tier !== "all" ? 1 : 0) +
    (state.license !== "all" ? 1 : 0) +
    (state.format !== "all" ? 1 : 0) +
    (state.tag !== "all" ? 1 : 0);
  const activeBarHtml = activeChips.length > 0
    ? `<div class="active-filters" role="region" aria-label="${en ? "Active filters" : "Bộ lọc đang bật"}" style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:0 0 10px">
        ${activeChips.map((c, idx) => `<button type="button" class="seg" data-clear-chip="${idx}" aria-label="${en ? `Remove filter ${escapeHtml(c.label)}` : `Bỏ lọc ${escapeHtml(c.label)}`}">${escapeHtml(c.label)} ×</button>`).join("")}
        <button type="button" class="seg on" data-action="clear-all-filters" aria-label="${en ? "Clear all filters" : "Xóa tất cả bộ lọc"}">${en ? "Clear all" : "Xóa lọc"}</button>
      </div>`
    : "";
  const seg = (name: "sort" | "view" | "preview", value: string, label: string, current: string): string => {
    const on = current === value;
    return `<button type="button" class="seg${on ? " on" : ""}" aria-pressed="${on}" data-toggle="${name}" data-value="${value}">${label}</button>`;
  };

  main.innerHTML = `
    ${renderExploreV2BarHtml(activeRole, lang)}
    ${renderFlagshipHeroHtml(heroSlides, heroSlideIndex, heroStageIndex, heroTailoredLabel, en)}

    <section class="explore-utility" aria-label="${en ? "Explore toolbar" : "Thanh công cụ khám phá"}">
      <button type="button" class="seg filter-drawer-btn${filtersOpen || sidebarFilterCount > 0 ? " on" : ""}" aria-expanded="${filtersOpen}" data-action="toggle-filters" aria-label="${en ? "Toggle filters sidebar" : "Bật tắt cột bộ lọc"}">
        <span aria-hidden="true">☰</span> ${en ? "Filters" : "Bộ lọc"}${sidebarFilterCount > 0 ? ` · ${sidebarFilterCount}` : ""}
      </button>
      <h2 class="explore-title">${en ? "Open Registry" : "Kho thiết kế"} <span class="explore-count-muted" data-role="explore-count">${countLabel(filtered.length, entries.length)}</span></h2>
      <div class="explore-utility-actions">
        <button type="button" class="seg${state.realOnly ? " on" : ""}" aria-pressed="${state.realOnly}" data-toggle="realOnly" data-value="${!state.realOnly}" aria-label="${en ? `Show only verified real-media machines (${realCount})` : `Chỉ hiển thị máy có dữ liệu thật (${realCount})`}">★ ${en ? "Real" : "Thật"}</button>
        <div class="seg-toggle" role="group" aria-label="${en ? "Thumbnail preview" : "Xem trước ảnh"}">${seg("preview", "3d", "3D", state.previewMode)}${seg("preview", "2d", "2D", state.previewMode)}</div>
        <div class="seg-toggle" role="group" aria-label="${en ? "Sort" : "Sắp xếp"}">${seg("sort", "popular", en ? "Popular" : "Phổ biến", state.sort)}${seg("sort", "new", en ? "Newest" : "Mới nhất", state.sort)}</div>
        <div class="seg-toggle" role="group" aria-label="${en ? "Layout" : "Kiểu hiển thị"}">${seg("view", "grid", en ? "Grid" : "Lưới", state.view)}${seg("view", "list", en ? "Table" : "Bảng", state.view)}</div>
      </div>
    </section>

    <div class="explore-layout${filtersOpen ? "" : " filters-collapsed"}">
      <aside class="facets" aria-label="${en ? "Filters" : "Bộ lọc"}"${filtersOpen ? "" : " hidden"}>${renderSidebarHtml(entries, state)}</aside>
      <div>
        ${renderPillarBarHtml(entries, state, en)}
        ${activeBarHtml}
        <section class="repo-grid${state.view === "list" ? " as-table" : ""}" data-role="repo-grid" aria-label="${en ? "Design registry" : "Danh sách thiết kế"}">
          ${renderResultsHtml(filtered, state)}
        </section>
      </div>
    </div>
  `;

  const current = state;

  const apply = (next: ExploreState): void => {
    onStateChange(next);
    renderExploreView(main, entries, next, onStateChange);
  };
  main.querySelector<HTMLButtonElement>('[data-action="toggle-filters"]')?.addEventListener("click", () => {
    setFiltersOpen(!filtersOpen);
    renderExploreView(main, entries, current, onStateChange);
  });
  for (const button of main.querySelectorAll<HTMLButtonElement>("button[data-filter]")) {
    button.addEventListener("click", () => {
      const key = FILTER_KEYS.find((k) => k === button.dataset.filter);
      const value = button.dataset.value;
      if (key && value !== undefined) apply({ ...current, [key]: value });
    });
  }
  for (const button of main.querySelectorAll<HTMLButtonElement>("button[data-toggle]")) {
    button.addEventListener("click", () => {
      const { toggle: name, value } = button.dataset;
      if (name === "sort" && (value === "popular" || value === "new")) {
        apply({ ...current, sort: value });
      }
      if (name === "view" && (value === "grid" || value === "list")) {
        apply({ ...current, view: value });
      }
      if (name === "preview" && (value === "3d" || value === "2d")) {
        apply({ ...current, previewMode: value });
      }
      if (name === "realOnly") {
        apply({ ...current, realOnly: !current.realOnly });
      }
    });
  }
  for (const button of main.querySelectorAll<HTMLButtonElement>("button[data-clear-chip]")) {
    button.addEventListener("click", () => {
      const idx = Number(button.dataset.clearChip);
      const chip = activeChips[idx];
      if (chip) apply({ ...current, ...chip.clear });
    });
  }
  main.querySelector<HTMLButtonElement>('[data-action="clear-all-filters"]')?.addEventListener("click", () => {
    apply({ ...initialExploreState(""), sort: current.sort, view: current.view, previewMode: current.previewMode });
  });
  for (const btn of main.querySelectorAll<HTMLButtonElement>("[data-archee-role-btn]")) {
    btn.addEventListener("click", () => {
      const role = btn.getAttribute("data-archee-role-btn") as WorkspaceRoleId | null;
      if (!role || !VALID_ROLES.has(role)) return;
      writeWorkspaceRole(role);
      for (const peer of main.querySelectorAll<HTMLButtonElement>("[data-archee-role-btn]")) {
        const isOn = peer.getAttribute("data-archee-role-btn") === role;
        peer.classList.toggle("is-active", isOn);
        peer.setAttribute("aria-pressed", isOn ? "true" : "false");
      }
    });
  }
  for (const chip of main.querySelectorAll<HTMLButtonElement>("[data-explore-kg-entity]")) {
    chip.addEventListener("click", () => {
      const entityId = chip.getAttribute("data-explore-kg-entity");
      if (!entityId) return;
      openKnowledgeGraphDrawer(entityId, "", lang, (href) => {
        window.history.pushState({}, "", href);
        window.dispatchEvent(new PopStateEvent("popstate"));
      });
    });
  }
  if (main.dataset.intakeDelegated !== "1") {
    main.dataset.intakeDelegated = "1";
    main.addEventListener("click", (ev) => {
      const t = ev.target;
      if (!(t instanceof Element)) return;
      const btn = t.closest<HTMLElement>("[data-explore-open-intake]");
      if (!btn) return;
      const intakeSlug = btn.getAttribute("data-explore-open-intake") || undefined;
      const intakeTitle = btn.getAttribute("data-explore-open-intake-title") || undefined;
      openUniversalIntakeDrawer({
        slug: intakeSlug,
        machineTitle: intakeTitle,
        lang: readUiLang(),
      });
    });
  }
  wireHeroCarousel(main, heroSlides, heroTailoredLabel, en);
}
