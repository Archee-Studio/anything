import { SHOWCASE_MACHINES, type MachineProfile } from "../data/machines";
import { escapeHtml } from "./html";

export interface KnowledgeEntity {
  id: string;
  kind: "material" | "component" | "standard";
  label: string;
  machineSlugs: string[];
}

interface EntityRule {
  id: string;
  kind: KnowledgeEntity["kind"];
  label: string;
  pattern: RegExp;
}

const STYLE_ID = "archee-kg-drawer-styles";
const ROOT_ID = "archee-kg-drawer-root";

const ENTITY_RULES: readonly EntityRule[] = [
  // Materials
  { id: "mat:c45", kind: "material", label: "C45", pattern: /\bC45\b/i },
  { id: "mat:gx-15-32", kind: "material", label: "GX 15-32", pattern: /\bGX\s*15[-–]32\b/i },
  { id: "mat:cast-iron", kind: "material", label: "Cast Iron", pattern: /\bCast\s+Iron\b|\bGang\b/i },
  { id: "mat:aluminum-6061", kind: "material", label: "Aluminum-6061", pattern: /\bAluminum(?:[-\s]?6061)?\b|\bAl\s*6061\b|\b6061\b/i },
  { id: "mat:brass", kind: "material", label: "Brass", pattern: /\bBrass\b|Đồng\s+thau/i },
  { id: "mat:stainless-steel", kind: "material", label: "Stainless Steel", pattern: /\bStainless(?:\s+Steel)?\b|\bInox\b/i },
  { id: "mat:bronze", kind: "material", label: "Bronze", pattern: /\bBronze\b|Đồng\s+thanh/i },
  { id: "mat:copper", kind: "material", label: "Copper", pattern: /\bCopper\b|Đồng\s+đỏ/i },
  { id: "mat:40cr", kind: "material", label: "40Cr", pattern: /\b40Cr\b/i },

  // Bearings / Fasteners
  { id: "cmp:6003", kind: "component", label: "6003", pattern: /(?<![\d/])6003(?!\d)/i },
  { id: "cmp:7208", kind: "component", label: "7208", pattern: /(?<![\d/])7208(?!\d)/i },
  { id: "cmp:208", kind: "component", label: "208", pattern: /(?<![\d/])208(?!\d)/i },
  { id: "cmp:618-5", kind: "component", label: "618/5", pattern: /618\s*\/\s*5(?!\d)/i },
  { id: "cmp:din-912", kind: "component", label: "DIN 912", pattern: /\bDIN\s*912\b/i },
  { id: "cmp:m10", kind: "component", label: "M10", pattern: /\bM10(?!\d)/i },
  { id: "cmp:m5", kind: "component", label: "M5", pattern: /\bM5(?!\d)/i },
  { id: "cmp:m35", kind: "component", label: "M35", pattern: /\bM35(?!\d)/i },

  // Standards
  { id: "std:tcvn-15", kind: "standard", label: "TCVN 15", pattern: /\bTCVN\s*15\b/i },
  { id: "std:iso-6336", kind: "standard", label: "ISO 6336", pattern: /\bISO\s*6336\b/i },
  { id: "std:iso-286", kind: "standard", label: "ISO 286", pattern: /\bISO\s*286\b/i },
  { id: "std:iso-281", kind: "standard", label: "ISO 281", pattern: /\bISO\s*281\b/i },
  { id: "std:din", kind: "standard", label: "DIN", pattern: /\bDIN\b/i },
  { id: "std:inventor-wizard", kind: "standard", label: "InventorWizard", pattern: /\bInventorWizard\b/i },
  { id: "std:melab", kind: "standard", label: "ME Lab", pattern: /\bME Lab\b/i },
] as const;

function buildMachineCorpus(machine: MachineProfile): string {
  const parts: string[] = [
    machine.slug,
    machine.title,
    machine.summary,
    machine.sourceFormat,
    machine.machineType,
    ...(machine.tags ?? []),
    ...(machine.partKinds ?? []),
    machine.principle?.summary ?? "",
    ...(machine.principle?.specs ?? []).flat(),
    ...(machine.calculations ?? []).flatMap((c) => [c.name, c.formula, c.result]),
    ...(machine.bom ?? []).flatMap((b) => [b.part, b.spec]),
    ...(machine.chem?.materials ?? []),
    machine.chem?.media ?? "",
    machine.chem?.notes ?? "",
    machine.law?.badge ?? "",
    machine.law?.lawRef ?? "",
    machine.law?.summary ?? "",
    ...(machine.law?.checklist ?? []),
    ...(machine.manufacturing?.modes ?? []).flatMap((m) => [
      m.label,
      m.requirement,
      m.method,
      ...m.checks.map((c) => c.text),
    ]),
  ];
  return parts.join(" \n ");
}

interface GraphIndex {
  byId: Map<string, KnowledgeEntity>;
  bySlug: Map<string, KnowledgeEntity[]>;
  machineBySlug: Map<string, MachineProfile>;
}

let cachedIndex: GraphIndex | null = null;

function getGraphIndex(): GraphIndex {
  if (cachedIndex) return cachedIndex;

  const byId = new Map<string, KnowledgeEntity>();
  const bySlug = new Map<string, KnowledgeEntity[]>();
  const machineBySlug = new Map<string, MachineProfile>();

  for (const rule of ENTITY_RULES) {
    byId.set(rule.id, {
      id: rule.id,
      kind: rule.kind,
      label: rule.label,
      machineSlugs: [],
    });
  }

  for (const machine of SHOWCASE_MACHINES) {
    machineBySlug.set(machine.slug, machine);
    const corpus = buildMachineCorpus(machine);
    const matched: KnowledgeEntity[] = [];

    for (const rule of ENTITY_RULES) {
      if (rule.pattern.test(corpus)) {
        const entity = byId.get(rule.id)!;
        if (!entity.machineSlugs.includes(machine.slug)) {
          entity.machineSlugs.push(machine.slug);
        }
        matched.push(entity);
      }
    }
    bySlug.set(machine.slug, matched);
  }

  // Sort every machine's entity list by cross-machine frequency desc, then label asc.
  for (const [, list] of bySlug) {
    list.sort((a, b) => {
      const diff = b.machineSlugs.length - a.machineSlugs.length;
      if (diff !== 0) return diff;
      return a.label.localeCompare(b.label);
    });
  }

  cachedIndex = { byId, bySlug, machineBySlug };
  return cachedIndex;
}

export function getMachineKnowledgeEntities(slug: string): KnowledgeEntity[] {
  const index = getGraphIndex();
  const list = index.bySlug.get(slug) ?? [];
  return list.slice(0, 8).map((item) => ({
    ...item,
    machineSlugs: [...item.machineSlugs],
  }));
}

function kindIcon(kind: KnowledgeEntity["kind"]): string {
  switch (kind) {
    case "material":
      return "⚙";
    case "component":
      return "◎";
    case "standard":
      return "📐";
  }
}

function kindLabel(kind: KnowledgeEntity["kind"], lang: "vi" | "en"): string {
  const vi = lang === "vi";
  switch (kind) {
    case "material":
      return vi ? "Vật liệu" : "Material";
    case "component":
      return vi ? "Ổ bi / Chi tiết lắp" : "Bearing / Fastener";
    case "standard":
      return vi ? "Tiêu chuẩn" : "Standard";
  }
}

function ensureStyles(): void {
  if (typeof document === "undefined") return;
  if (document.getElementById(STYLE_ID)) return;

  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `
    .akg-pills {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
    }
    .akg-pill {
      appearance: none;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 4px 9px;
      border-radius: 999px;
      border: 1px solid var(--hair);
      background: var(--surface);
      color: var(--fg);
      font: 500 11.5px/1.2 var(--sans, inherit);
      cursor: pointer;
      transition: border-color 0.14s ease, background 0.14s ease, color 0.14s ease, transform 0.12s ease;
    }
    .akg-pill:hover {
      border-color: var(--primary);
      background: var(--tint);
      color: var(--primary);
    }
    .akg-pill:focus-visible {
      outline: 2px solid var(--focus-ring, var(--primary));
      outline-offset: 1px;
    }
    .akg-pill-ico {
      font-size: 11px;
      line-height: 1;
      opacity: 0.9;
    }
    .akg-pill-count {
      color: var(--muted);
      font: 500 10.5px/1.1 var(--mono, monospace);
    }
    .akg-pill:hover .akg-pill-count {
      color: var(--primary);
    }
    .akg-backdrop {
      position: fixed;
      inset: 0;
      z-index: 1200;
      background: rgba(9, 13, 18, 0.56);
      backdrop-filter: blur(3px);
      display: flex;
      justify-content: flex-end;
    }
    .akg-drawer {
      width: min(560px, 100vw);
      height: 100vh;
      display: flex;
      flex-direction: column;
      background: var(--surface);
      color: var(--fg);
      border-left: 1px solid var(--hair);
      box-shadow: -12px 0 36px rgba(0, 0, 0, 0.28);
      animation: akgSlideIn 0.18s ease-out;
    }
    @keyframes akgSlideIn {
      from { transform: translateX(28px); opacity: 0.7; }
      to { transform: translateX(0); opacity: 1; }
    }
    .akg-head {
      padding: 16px 20px;
      border-bottom: 1px solid var(--hair);
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px;
      background: var(--surface);
    }
    .akg-title-wrap {
      min-width: 0;
    }
    .akg-eyebrow {
      font: 600 10.5px/1.2 var(--mono, monospace);
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--primary);
      margin: 0 0 4px;
    }
    .akg-title {
      margin: 0;
      font: 600 18px/1.25 var(--sans, inherit);
      color: var(--fg);
    }
    .akg-subtitle {
      margin: 4px 0 0;
      font: 400 12.5px/1.35 var(--sans, inherit);
      color: var(--muted);
    }
    .akg-close {
      appearance: none;
      width: 30px;
      height: 30px;
      border-radius: 6px;
      border: 1px solid var(--hair);
      background: transparent;
      color: var(--muted);
      font-size: 16px;
      line-height: 1;
      cursor: pointer;
      flex-shrink: 0;
    }
    .akg-close:hover {
      color: var(--fg);
      border-color: var(--primary);
      background: var(--tint);
    }
    .akg-body {
      flex: 1;
      overflow-y: auto;
      padding: 16px 20px 24px;
      display: flex;
      flex-direction: column;
      gap: 16px;
      background: var(--bg);
    }
    .akg-graph-card {
      border: 1px solid var(--hair);
      border-radius: var(--radius-md, 8px);
      background: var(--viewport-bg, var(--surface));
      padding: 8px;
    }
    .akg-svg {
      display: block;
      width: 100%;
      height: auto;
    }
    .akg-node-link {
      cursor: pointer;
    }
    .akg-node-link:hover circle.akg-node-dot {
      stroke: var(--primary);
      stroke-width: 2.4;
    }
    .akg-node-link:hover text.akg-node-label {
      fill: var(--primary);
    }
    .akg-section-title {
      margin: 0;
      font: 600 11.5px/1.2 var(--mono, monospace);
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--muted);
    }
    .akg-list {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
      gap: 8px;
    }
    .akg-card {
      display: flex;
      flex-direction: column;
      gap: 4px;
      padding: 10px 12px;
      border-radius: var(--radius-sm, 6px);
      border: 1px solid var(--hair);
      background: var(--surface);
      color: var(--fg);
      text-decoration: none;
      transition: border-color 0.14s ease, background 0.14s ease;
    }
    .akg-card:hover {
      border-color: var(--primary);
      background: var(--tint);
    }
    .akg-card.is-current {
      border-color: var(--primary);
      box-shadow: inset 3px 0 0 var(--primary);
    }
    .akg-card-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
    }
    .akg-card-title {
      font: 600 12.5px/1.25 var(--sans, inherit);
      color: var(--fg);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .akg-card-badge {
      font: 600 9.5px/1.2 var(--mono, monospace);
      padding: 2px 6px;
      border-radius: 999px;
      background: var(--tint);
      color: var(--primary);
      flex-shrink: 0;
    }
    .akg-card-meta {
      font: 400 11px/1.3 var(--mono, monospace);
      color: var(--muted);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .akg-foot {
      padding: 10px 20px;
      border-top: 1px solid var(--hair);
      background: var(--surface);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      font: 400 11.5px/1.2 var(--mono, monospace);
      color: var(--muted);
    }
  `;
  document.head.appendChild(style);
}

export function renderKnowledgePillsHtml(slug: string, lang: "vi" | "en"): string {
  ensureStyles();
  const entities = getMachineKnowledgeEntities(slug);
  if (entities.length === 0) return "";
  const vi = lang === "vi";

  const pills = entities
    .map((entity) => {
      const count = entity.machineSlugs.length;
      const countText = vi ? `${count} máy` : `${count} ${count === 1 ? "machine" : "machines"}`;
      const tooltip = vi
        ? `${kindLabel(entity.kind, lang)}: ${entity.label} — dùng chung trên ${count} máy`
        : `${kindLabel(entity.kind, lang)}: ${entity.label} — shared across ${count} ${count === 1 ? "machine" : "machines"}`;
      return `<button type="button" class="akg-pill" data-kg-entity="${escapeHtml(entity.id)}" title="${escapeHtml(tooltip)}"><span class="akg-pill-ico" aria-hidden="true">${kindIcon(entity.kind)}</span><span>${escapeHtml(entity.label)}</span><span class="akg-pill-count">· ${escapeHtml(countText)}</span></button>`;
    })
    .join("");

  const ariaLabel = vi ? "Đồ thị tri thức kỹ thuật" : "Engineering knowledge graph";
  return `<div class="akg-pills" role="group" aria-label="${escapeHtml(ariaLabel)}">${pills}</div>`;
}

function shortNodeLabel(raw: string): string {
  const cleaned = raw.replace(/\s*\([^)]*\)\s*/g, " ").trim();
  return cleaned.length > 18 ? `${cleaned.slice(0, 17)}…` : cleaned;
}

function buildRadialGraphSvg(
  entity: KnowledgeEntity,
  machines: MachineProfile[],
  currentSlug: string,
): string {
  const width = 500;
  const height = 320;
  const cx = width / 2;
  const cy = height / 2;
  const count = machines.length;

  const twoRings = count > 10;
  const innerMax = twoRings ? Math.ceil(count * 0.45) : count;

  const edges: string[] = [];
  const nodes: string[] = [];

  // Subtle concentric orbit rings
  const ringMarkup = twoRings
    ? `<circle cx="${cx}" cy="${cy}" r="88" fill="none" stroke="var(--hair)" stroke-dasharray="3 4" />
       <circle cx="${cx}" cy="${cy}" r="134" fill="none" stroke="var(--hair)" stroke-dasharray="3 4" />`
    : `<circle cx="${cx}" cy="${cy}" r="114" fill="none" stroke="var(--hair)" stroke-dasharray="3 4" />`;

  machines.forEach((m, idx) => {
    const isInner = !twoRings || idx < innerMax;
    const ringIndex = isInner ? idx : idx - innerMax;
    const ringCount = isInner ? innerMax : count - innerMax;
    const radius = twoRings ? (isInner ? 88 : 134) : 114;
    const angleOffset = isInner ? -Math.PI / 2 : -Math.PI / 2 + Math.PI / Math.max(1, ringCount);
    const angle = angleOffset + (ringIndex / Math.max(1, ringCount)) * Math.PI * 2;
    const nx = cx + Math.cos(angle) * radius;
    const ny = cy + Math.sin(angle) * radius;
    const isCurrent = m.slug === currentSlug;
    const href = `/@archee/${encodeURIComponent(m.slug)}`;
    const anchor = Math.abs(Math.cos(angle)) < 0.25 ? "middle" : Math.cos(angle) > 0 ? "start" : "end";
    const lx = nx + (anchor === "middle" ? 0 : anchor === "start" ? 11 : -11);
    const ly = ny + (anchor === "middle" ? (Math.sin(angle) < 0 ? -12 : 17) : 4);
    const label = shortNodeLabel(m.title || m.slug);

    edges.push(
      `<line x1="${cx.toFixed(1)}" y1="${cy.toFixed(1)}" x2="${nx.toFixed(1)}" y2="${ny.toFixed(1)}" stroke="${isCurrent ? "var(--primary)" : "var(--hair)"}" stroke-width="${isCurrent ? "2" : "1.25"}" stroke-opacity="${isCurrent ? "0.9" : "0.85"}" />`,
    );

    nodes.push(
      `<g class="akg-node-link" data-kg-href="${escapeHtml(href)}" role="link" tabindex="0" aria-label="${escapeHtml(m.title)}">
        <title>${escapeHtml(`${m.title} (${m.slug})`)}</title>
        <circle class="akg-node-dot" cx="${nx.toFixed(1)}" cy="${ny.toFixed(1)}" r="${isCurrent ? "8.5" : "6.5"}" fill="${isCurrent ? "var(--primary)" : "var(--surface)"}" stroke="${isCurrent ? "var(--fg)" : "var(--muted)"}" stroke-width="${isCurrent ? "2" : "1.5"}" />
        <text class="akg-node-label" x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="${anchor}" fill="${isCurrent ? "var(--fg)" : "var(--muted)"}" font-family="var(--sans, sans-serif)" font-size="10.5" font-weight="${isCurrent ? "700" : "500"}">${escapeHtml(label)}</text>
      </g>`,
    );
  });

  const centerPillW = Math.max(88, Math.min(168, entity.label.length * 8.4 + 34));
  const centerNode = `<g>
    <circle cx="${cx}" cy="${cy}" r="34" fill="var(--tint)" stroke="var(--primary)" stroke-opacity="0.35" stroke-width="1" />
    <rect x="${(cx - centerPillW / 2).toFixed(1)}" y="${cy - 16}" width="${centerPillW.toFixed(1)}" height="32" rx="16" fill="var(--primary)" />
    <text x="${cx}" y="${cy + 4.5}" text-anchor="middle" fill="#ffffff" font-family="var(--mono, monospace)" font-size="11.5" font-weight="700">${escapeHtml(`${kindIcon(entity.kind)} ${entity.label}`)}</text>
  </g>`;

  return `<svg class="akg-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(entity.label)} radial knowledge graph">
    ${ringMarkup}
    ${edges.join("")}
    ${nodes.join("")}
    ${centerNode}
  </svg>`;
}

export function openKnowledgeGraphDrawer(
  entityId: string,
  currentSlug: string,
  lang: "vi" | "en",
  onNavigate?: (href: string) => void,
): void {
  if (typeof document === "undefined") return;
  ensureStyles();

  const index = getGraphIndex();
  const entity = index.byId.get(entityId);
  if (!entity) return;

  document.getElementById(ROOT_ID)?.remove();

  const vi = lang === "vi";
  const previousFocus = document.activeElement as HTMLElement | null;
  const machines = entity.machineSlugs
    .map((s) => index.machineBySlug.get(s))
    .filter((m): m is MachineProfile => Boolean(m));

  const root = document.createElement("div");
  root.id = ROOT_ID;
  root.className = "akg-backdrop";

  const closeDrawer = (): void => {
    document.removeEventListener("keydown", onKeyDown);
    root.remove();
    previousFocus?.focus?.();
  };

  const onKeyDown = (ev: KeyboardEvent): void => {
    if (ev.key === "Escape") {
      ev.preventDefault();
      closeDrawer();
    }
  };

  const navigateTo = (href: string): void => {
    closeDrawer();
    if (onNavigate) {
      onNavigate(href);
    } else if (typeof window !== "undefined") {
      window.location.assign(href);
    }
  };

  const cardsHtml = machines
    .map((m) => {
      const href = `/@archee/${encodeURIComponent(m.slug)}`;
      const isCurrent = m.slug === currentSlug;
      return `<a href="${escapeHtml(href)}" class="akg-card${isCurrent ? " is-current" : ""}" data-kg-href="${escapeHtml(href)}">
        <div class="akg-card-top">
          <span class="akg-card-title">${escapeHtml(m.title)}</span>
          ${isCurrent ? `<span class="akg-card-badge">${vi ? "Đang xem" : "Current"}</span>` : ""}
        </div>
        <span class="akg-card-meta">${escapeHtml(m.slug)} · ${escapeHtml(m.sourceFormat)}</span>
      </a>`;
    })
    .join("");

  root.innerHTML = `<div class="akg-drawer" role="dialog" aria-modal="true" aria-label="${escapeHtml(entity.label)}">
    <div class="akg-head">
      <div class="akg-title-wrap">
        <p class="akg-eyebrow">${escapeHtml(kindLabel(entity.kind, lang))} · ${vi ? "Đồ thị tri thức" : "Knowledge Graph"}</p>
        <h2 class="akg-title">${kindIcon(entity.kind)} ${escapeHtml(entity.label)}</h2>
        <p class="akg-subtitle">${
          vi
            ? `Liên kết trực tiếp đến ${machines.length} máy trong thư viện Archee.`
            : `Cross-linked across ${machines.length} ${machines.length === 1 ? "machine" : "machines"} in the Archee library.`
        }</p>
      </div>
      <button type="button" class="akg-close" data-kg-close aria-label="${vi ? "Đóng" : "Close"}">×</button>
    </div>
    <div class="akg-body">
      <div class="akg-graph-card">
        ${buildRadialGraphSvg(entity, machines, currentSlug)}
      </div>
      <h3 class="akg-section-title">${vi ? `Các máy liên quan (${machines.length})` : `Connected machines (${machines.length})`}</h3>
      <div class="akg-list">${cardsHtml}</div>
    </div>
    <div class="akg-foot">
      <span>${vi ? "Nhấn nút tròn hoặc thẻ để mở máy" : "Click a node or card to open machine"}</span>
      <span>ESC</span>
    </div>
  </div>`;

  root.addEventListener("click", (ev) => {
    const target = ev.target as HTMLElement | null;
    if (!target) return;
    if (target === root || target.closest("[data-kg-close]")) {
      ev.preventDefault();
      closeDrawer();
      return;
    }
    const navEl = target.closest("[data-kg-href]") as HTMLElement | null;
    if (navEl) {
      const href = navEl.getAttribute("data-kg-href");
      if (href) {
        ev.preventDefault();
        navigateTo(href);
      }
    }
  });

  root.addEventListener("keydown", (ev) => {
    if (ev.key !== "Enter" && ev.key !== " ") return;
    const target = ev.target as HTMLElement | null;
    const navEl = target?.closest("[data-kg-href]") as HTMLElement | null;
    if (navEl) {
      const href = navEl.getAttribute("data-kg-href");
      if (href) {
        ev.preventDefault();
        navigateTo(href);
      }
    }
  });

  document.body.appendChild(root);
  document.addEventListener("keydown", onKeyDown);
  (root.querySelector("[data-kg-close]") as HTMLElement | null)?.focus?.();
}
