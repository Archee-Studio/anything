import { escapeHtml } from "./html";

export interface SpatialPin {
  id: string;
  slug: string;
  target: "2d" | "3d";
  xNorm: number;
  yNorm: number;
  worldPos?: [number, number, number];
  partName: string;
  bomNo?: string;
  author: string;
  severity: "info" | "tolerance" | "interference";
  comment: string;
  createdAt: string;
  resolved: boolean;
}

interface StoredPinState {
  added: SpatialPin[];
  resolvedMap: Record<string, boolean>;
  deletedIds: string[];
}

const STORAGE_PREFIX = "archee-spatial-pins-v2:";
const h = (value: string | number): string => escapeHtml(String(value));
const clampNorm = (n: number): number => Math.max(0.02, Math.min(0.98, Number.isFinite(n) ? n : 0.5));

const SEEDED_PINS: Record<string, readonly SpatialPin[]> = {
  "hop-giam-toc-2-cap": [
    {
      id: "seed-hgt-pin-1",
      slug: "hop-giam-toc-2-cap",
      target: "2d",
      xNorm: 0.36,
      yNorm: 0.44,
      partName: "Low-Speed Gear z₄ (42CrMo4)",
      bomNo: "BR-04",
      author: "nguyen-minh-ks",
      severity: "tolerance",
      comment: "Verify contact safety factor (S_H = 1.09) and housing wall clearance (1.8 mm min) after hobbing.",
      createdAt: "2026-12-20T08:15:00Z",
      resolved: false,
    },
    {
      id: "seed-hgt-pin-2",
      slug: "hop-giam-toc-2-cap",
      target: "3d",
      xNorm: 0.67,
      yNorm: 0.39,
      partName: "Shaft III Bearing Cap",
      bomNo: "NO-03",
      author: "tran-quang-cnc",
      severity: "info",
      comment: "Add Ø4 mm oil return groove leading back to lower GX15-32 sump before releasing casting tooling.",
      createdAt: "2026-12-21T10:30:00Z",
      resolved: false,
    },
  ],
  "stirling-engine-p0006": [
    {
      id: "seed-stirling-pin-1",
      slug: "stirling-engine-p0006",
      target: "2d",
      xNorm: 0.28,
      yNorm: 0.37,
      partName: "9-Fin Heat Exchange Cylinder",
      bomNo: "13",
      author: "nguyen-minh-ks",
      severity: "tolerance",
      comment: "Maintain ≥ 0.6 mm radial clearance around copper displacer piston (17–20) for thermal expansion at 320 °C.",
      createdAt: "2026-12-19T14:20:00Z",
      resolved: false,
    },
    {
      id: "seed-stirling-pin-2",
      slug: "stirling-engine-p0006",
      target: "3d",
      xNorm: 0.68,
      yNorm: 0.51,
      partName: "SKF 618/5 Bearing & Support",
      bomNo: "15 / 35",
      author: "le-hoai-qc",
      severity: "info",
      comment: "Check coaxial alignment of brass bearing support (15) after torquing DIN 912 M3 fasteners.",
      createdAt: "2026-12-20T09:05:00Z",
      resolved: false,
    },
  ],
  "steam-engine-p0003": [
    {
      id: "seed-steam-pin-1",
      slug: "steam-engine-p0003",
      target: "2d",
      xNorm: 0.41,
      yNorm: 0.35,
      partName: "Lower Cylinder Cover & Gland",
      bomNo: "000.005",
      author: "nguyen-minh-ks",
      severity: "tolerance",
      comment: "Traditional hemp packing weeps slightly above 2 bar; verify groove depth if upgrading to Viton FKM O-ring.",
      createdAt: "2026-12-18T11:40:00Z",
      resolved: false,
    },
    {
      id: "seed-steam-pin-2",
      slug: "steam-engine-p0003",
      target: "3d",
      xNorm: 0.69,
      yNorm: 0.53,
      partName: "Stephenson Reverse Link Block",
      bomNo: "000.031",
      author: "le-hoai-qc",
      severity: "interference",
      comment: "Check ±0.15 mm play of PVC-U link block inside curved copper link (000.028) at full forward/reverse throw.",
      createdAt: "2026-12-21T16:10:00Z",
      resolved: false,
    },
  ],
  "tang-toi-keo-de3": [
    {
      id: "seed-winch-pin-1",
      slug: "tang-toi-keo-de3",
      target: "2d",
      xNorm: 0.59,
      yNorm: 0.46,
      partName: "Right 6003-Z Bearing Seat",
      bomNo: "04",
      author: "nguyen-minh-ks",
      severity: "tolerance",
      comment: "Axial stack-up is 204.0 mm inside 205.0 mm inner housing span — confirm 1.0 mm thermal float gap.",
      createdAt: "2026-12-20T07:50:00Z",
      resolved: false,
    },
    {
      id: "seed-winch-pin-2",
      slug: "tang-toi-keo-de3",
      target: "3d",
      xNorm: 0.24,
      yNorm: 0.43,
      partName: "Flat Key 5×5×20 (TCVN 2261)",
      bomNo: "07",
      author: "le-hoai-qc",
      severity: "interference",
      comment: "Verify hub keyway fit inside Ø45 C45 drum bore; bearing stress S_d = 1.20 sits near exam limit.",
      createdAt: "2026-12-22T13:15:00Z",
      resolved: false,
    },
  ],
  "de2-hk241-gearbox": [
    {
      id: "seed-de2-pin-1",
      slug: "de2-hk241-gearbox",
      target: "2d",
      xNorm: 0.34,
      yNorm: 0.48,
      partName: "Primary Reduction Mesh",
      bomNo: "02",
      author: "archee-qa",
      severity: "tolerance",
      comment: "Single-projection exam sheet (2D-Only): confirm module & center distance from assembly section callout.",
      createdAt: "2026-12-19T09:00:00Z",
      resolved: false,
    },
    {
      id: "seed-de2-pin-2",
      slug: "de2-hk241-gearbox",
      target: "2d",
      xNorm: 0.64,
      yNorm: 0.56,
      partName: "Output Bearing Shoulder",
      bomNo: "05",
      author: "cad-lead",
      severity: "info",
      comment: "Add chamfer C1.5 lead-in note on shaft journal before pressing bearing during assembly exam verification.",
      createdAt: "2026-12-21T11:25:00Z",
      resolved: false,
    },
  ],
};

function storageKey(slug: string): string {
  return `${STORAGE_PREFIX}${slug}`;
}

function emptyState(): StoredPinState {
  return { added: [], resolvedMap: {}, deletedIds: [] };
}

function isValidPin(item: unknown): item is SpatialPin {
  if (!item || typeof item !== "object") return false;
  const p = item as Partial<SpatialPin>;
  const validWorldPos =
    p.worldPos === undefined ||
    (Array.isArray(p.worldPos) &&
      p.worldPos.length === 3 &&
      p.worldPos.every((v) => typeof v === "number" && Number.isFinite(v)));
  return (
    typeof p.id === "string" &&
    typeof p.slug === "string" &&
    (p.target === "2d" || p.target === "3d") &&
    typeof p.xNorm === "number" &&
    typeof p.yNorm === "number" &&
    validWorldPos &&
    typeof p.partName === "string" &&
    typeof p.author === "string" &&
    (p.severity === "info" || p.severity === "tolerance" || p.severity === "interference") &&
    typeof p.comment === "string" &&
    typeof p.createdAt === "string" &&
    typeof p.resolved === "boolean"
  );
}

function readState(slug: string): StoredPinState {
  if (typeof window === "undefined" || typeof window.localStorage === "undefined") {
    return emptyState();
  }
  try {
    const raw = window.localStorage.getItem(storageKey(slug));
    if (!raw) return emptyState();
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return {
        added: parsed.filter(isValidPin),
        resolvedMap: {},
        deletedIds: [],
      };
    }
    if (parsed && typeof parsed === "object") {
      const obj = parsed as Partial<StoredPinState>;
      return {
        added: Array.isArray(obj.added) ? obj.added.filter(isValidPin) : [],
        resolvedMap:
          obj.resolvedMap && typeof obj.resolvedMap === "object" ? { ...obj.resolvedMap } : {},
        deletedIds: Array.isArray(obj.deletedIds)
          ? obj.deletedIds.filter((id): id is string => typeof id === "string")
          : [],
      };
    }
  } catch {
    return emptyState();
  }
  return emptyState();
}

function writeState(slug: string, state: StoredPinState): void {
  if (typeof window === "undefined" || typeof window.localStorage === "undefined") return;
  try {
    window.localStorage.setItem(storageKey(slug), JSON.stringify(state));
  } catch {
    // ignore storage quota or privacy errors
  }
}

export function getSpatialPins(slug: string, target?: "2d" | "3d"): SpatialPin[] {
  const state = readState(slug);
  const deleted = new Set(state.deletedIds);
  const seeded = (SEEDED_PINS[slug] ?? []).map((p) => ({ ...p }));
  const mergedMap = new Map<string, SpatialPin>();

  for (const pin of [...seeded, ...state.added]) {
    if (deleted.has(pin.id)) continue;
    const resolved =
      Object.prototype.hasOwnProperty.call(state.resolvedMap, pin.id)
        ? Boolean(state.resolvedMap[pin.id])
        : pin.resolved;
    mergedMap.set(pin.id, { ...pin, resolved });
  }

  const all = Array.from(mergedMap.values());
  return target ? all.filter((p) => p.target === target) : all;
}

export function addSpatialPin(
  pin: Omit<SpatialPin, "id" | "createdAt" | "resolved">,
): SpatialPin {
  const validWorldPos =
    pin.worldPos &&
    pin.worldPos.length === 3 &&
    pin.worldPos.every((v) => typeof v === "number" && Number.isFinite(v))
      ? ([pin.worldPos[0], pin.worldPos[1], pin.worldPos[2]] as [number, number, number])
      : undefined;
  const created: SpatialPin = {
    ...pin,
    id: `pin-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    xNorm: clampNorm(pin.xNorm),
    yNorm: clampNorm(pin.yNorm),
    ...(validWorldPos ? { worldPos: validWorldPos } : {}),
    partName: pin.partName.trim() || "Unnamed part",
    author: pin.author.trim() || "engineer",
    comment: pin.comment.trim(),
    createdAt: new Date().toISOString(),
    resolved: false,
  };
  const state = readState(pin.slug);
  state.added.push(created);
  writeState(pin.slug, state);
  return created;
}

export function toggleResolveSpatialPin(slug: string, id: string): void {
  const current = getSpatialPins(slug).find((p) => p.id === id);
  if (!current) return;
  const nextResolved = !current.resolved;
  const state = readState(slug);
  const addedIdx = state.added.findIndex((p) => p.id === id);
  const existingAdded = addedIdx >= 0 ? state.added[addedIdx] : undefined;
  if (existingAdded) {
    state.added[addedIdx] = { ...existingAdded, resolved: nextResolved };
  }
  state.resolvedMap[id] = nextResolved;
  writeState(slug, state);
}

export function deleteSpatialPin(slug: string, id: string): void {
  const state = readState(slug);
  const beforeLen = state.added.length;
  state.added = state.added.filter((p) => p.id !== id);
  if (state.added.length === beforeLen && !state.deletedIds.includes(id)) {
    state.deletedIds.push(id);
  }
  delete state.resolvedMap[id];
  writeState(slug, state);
}

let overlayStylesInjected = false;

function ensureSpatialPinStyles(): void {
  if (overlayStylesInjected || typeof document === "undefined") return;
  if (document.getElementById("archee-spatial-pins-styles")) {
    overlayStylesInjected = true;
    return;
  }
  const style = document.createElement("style");
  style.id = "archee-spatial-pins-styles";
  style.textContent = `
.asp-overlay { position: absolute; inset: 0; z-index: 24; pointer-events: none; overflow: hidden; font-family: inherit; }
.asp-overlay.is-active { pointer-events: auto; cursor: crosshair; background: rgba(14, 18, 20, 0.06); }
.asp-overlay.is-inactive { display: none; }
.asp-pin-btn { position: absolute; transform: translate(-50%, -50%); width: 26px; height: 26px; border-radius: 999px; border: 2px solid #ffffff; background: #0ea5e9; color: #04131c; font: 700 11px/1 ui-monospace, SFMono-Regular, Menlo, monospace; display: flex; align-items: center; justify-content: center; cursor: pointer; box-shadow: 0 3px 10px rgba(0,0,0,0.45); pointer-events: auto; transition: transform 0.14s ease, box-shadow 0.14s ease; padding: 0; z-index: 2; }
.asp-pin-btn:hover, .asp-pin-btn.is-selected { transform: translate(-50%, -50%) scale(1.18); box-shadow: 0 0 0 4px rgba(56, 189, 248, 0.35), 0 4px 12px rgba(0,0,0,0.6); z-index: 4; }
.asp-pin-btn--tolerance { background: #f59e0b; color: #1a1102; }
.asp-pin-btn--interference { background: #ef4444; color: #ffffff; }
.asp-pin-btn--resolved { background: #10b981; color: #042116; opacity: 0.78; }
.asp-pin-btn--draft { background: #e5a93c; color: #111; border-style: dashed; z-index: 5; }
.asp-popover { position: absolute; z-index: 8; width: 256px; max-width: calc(100% - 16px); background: rgba(17, 23, 28, 0.96); color: #e6ecef; border: 1px solid rgba(148, 163, 184, 0.35); border-radius: 10px; padding: 10px 11px; box-shadow: 0 10px 28px rgba(0,0,0,0.5); pointer-events: auto; cursor: default; display: flex; flex-direction: column; gap: 7px; font-size: 12px; backdrop-filter: blur(8px); }
.asp-popover-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.asp-popover-title { font-size: 12.5px; font-weight: 700; color: #f8fafc; margin: 0; }
.asp-sev-badge { font-size: 10px; font-weight: 700; padding: 2px 7px; border-radius: 999px; text-transform: uppercase; letter-spacing: 0.03em; white-space: nowrap; }
.asp-sev-badge--info { background: rgba(14, 165, 233, 0.2); color: #7dd3fc; border: 1px solid rgba(14, 165, 233, 0.4); }
.asp-sev-badge--tolerance { background: rgba(245, 158, 11, 0.2); color: #fcd34d; border: 1px solid rgba(245, 158, 11, 0.4); }
.asp-sev-badge--interference { background: rgba(239, 68, 68, 0.2); color: #fca5a5; border: 1px solid rgba(239, 68, 68, 0.4); }
.asp-sev-badge--resolved { background: rgba(16, 185, 129, 0.2); color: #6ee7b7; border: 1px solid rgba(16, 185, 129, 0.4); }
.asp-meta { font-size: 11px; color: #94a3b8; display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
.asp-comment { margin: 0; font-size: 12px; line-height: 1.45; color: #e2e8f0; }
.asp-field { display: flex; flex-direction: column; gap: 3px; }
.asp-field label { font-size: 10.5px; color: #94a3b8; font-weight: 600; }
.asp-input, .asp-select, .asp-textarea { width: 100%; box-sizing: border-box; background: #0c1116; color: #e6ecef; border: 1px solid #334155; border-radius: 6px; padding: 5px 8px; font: inherit; font-size: 12px; }
.asp-input:focus, .asp-select:focus, .asp-textarea:focus { outline: none; border-color: #38bdf8; }
.asp-actions { display: flex; gap: 6px; justify-content: flex-end; align-items: center; flex-wrap: wrap; margin-top: 2px; }
.asp-btn { appearance: none; border: 1px solid #334155; background: #1e293b; color: #e2e8f0; border-radius: 6px; padding: 4px 9px; font: inherit; font-size: 11px; font-weight: 600; cursor: pointer; }
.asp-btn:hover { border-color: #64748b; }
.asp-btn--primary { background: #e5a93c; border-color: #e5a93c; color: #111; }
.asp-btn--resolve { background: #10b981; border-color: #10b981; color: #042116; }
.asp-btn--danger { background: rgba(239, 68, 68, 0.16); border-color: rgba(239, 68, 68, 0.45); color: #fca5a5; }
.asp-hint { position: absolute; left: 10px; bottom: 10px; padding: 4px 9px; border-radius: 999px; background: rgba(12, 17, 22, 0.82); border: 1px solid rgba(229, 169, 60, 0.45); color: #fcd34d; font-size: 11px; font-weight: 600; pointer-events: none; z-index: 2; }
`;
  document.head.appendChild(style);
  overlayStylesInjected = true;
}

function severityLabel(severity: SpatialPin["severity"], lang: "vi" | "en"): string {
  if (lang === "vi") {
    if (severity === "interference") return "Va chạm";
    if (severity === "tolerance") return "Dung sai";
    return "Ghi chú";
  }
  return severity;
}

function formatPinCoords(xNorm: number, yNorm: number): string {
  return `${Math.round(xNorm * 100)}%, ${Math.round(yNorm * 100)}%`;
}

function computePopoverPos(xNorm: number, yNorm: number): { left: string; top: string } {
  const leftPct = xNorm > 0.62 ? Math.max(4, xNorm * 100 - 44) : Math.min(60, xNorm * 100 + 3);
  const topPct = yNorm > 0.62 ? Math.max(4, yNorm * 100 - 42) : Math.min(62, yNorm * 100 + 4);
  return { left: `${leftPct.toFixed(1)}%`, top: `${topPct.toFixed(1)}%` };
}

function popoverPositionStyle(xNorm: number, yNorm: number): string {
  const { left, top } = computePopoverPos(xNorm, yNorm);
  return `left:${left};top:${top}`;
}

export function mountSpatialPinOverlay(
  container: HTMLElement,
  opts: {
    slug: string;
    target: "2d" | "3d";
    lang: "vi" | "en";
    active: boolean;
    onCountChange?: (openCount: number) => void;
    projectWorldToNorm?: (
      worldPos: [number, number, number],
    ) => { xNorm: number; yNorm: number; visible: boolean };
    unprojectNormToWorld?: (xNorm: number, yNorm: number) => [number, number, number];
  },
): { setActive: (on: boolean) => void; refresh: () => void; sync3D: () => void; dispose: () => void } {
  ensureSpatialPinStyles();

  const prevPosition = container.style.position;
  const computedPos =
    typeof window !== "undefined" && typeof window.getComputedStyle === "function"
      ? window.getComputedStyle(container).position
      : "relative";
  const changedPosition = computedPos === "static";
  if (changedPosition) {
    container.style.position = "relative";
  }

  const overlay = document.createElement("div");
  overlay.className = `asp-overlay ${opts.active ? "is-active" : "is-inactive"}`;
  overlay.setAttribute("data-asp-overlay", opts.target);
  overlay.setAttribute("data-asp-slug", opts.slug);
  container.appendChild(overlay);

  let active = opts.active;
  let selectedPinId: string | null = null;
  let draftPos: { xNorm: number; yNorm: number; worldPos?: [number, number, number] } | null = null;

  const is3DProjected = opts.target === "3d" && typeof opts.projectWorldToNorm === "function";

  let cachedPins: Array<{ pin: SpatialPin; el: HTMLButtonElement }> = [];
  let cachedSelectedPin: SpatialPin | null = null;
  let cachedCardEl: HTMLElement | null = null;
  let cachedDraftPinEl: HTMLElement | null = null;
  let cachedDraftFormEl: HTMLElement | null = null;

  const projectAnchor = (anchor: {
    xNorm: number;
    yNorm: number;
    worldPos?: [number, number, number];
  }): { xNorm: number; yNorm: number; visible: boolean } => {
    if (is3DProjected && anchor.worldPos && opts.projectWorldToNorm) {
      const proj = opts.projectWorldToNorm(anchor.worldPos);
      const inBounds =
        proj.visible &&
        Number.isFinite(proj.xNorm) &&
        Number.isFinite(proj.yNorm) &&
        proj.xNorm >= 0 &&
        proj.xNorm <= 1 &&
        proj.yNorm >= 0 &&
        proj.yNorm <= 1;
      return { xNorm: proj.xNorm, yNorm: proj.yNorm, visible: inBounds };
    }
    return { xNorm: anchor.xNorm, yNorm: anchor.yNorm, visible: true };
  };

  const applyAnchorToPinEl = (
    el: HTMLElement,
    proj: { xNorm: number; yNorm: number; visible: boolean },
  ): void => {
    if (!proj.visible) {
      el.style.display = "none";
      return;
    }
    el.style.display = "";
    el.style.left = `${(proj.xNorm * 100).toFixed(2)}%`;
    el.style.top = `${(proj.yNorm * 100).toFixed(2)}%`;
  };

  const applyAnchorToPopoverEl = (
    el: HTMLElement,
    proj: { xNorm: number; yNorm: number; visible: boolean },
  ): void => {
    if (!proj.visible) {
      el.style.display = "none";
      return;
    }
    const pos = computePopoverPos(proj.xNorm, proj.yNorm);
    el.style.display = "";
    el.style.left = pos.left;
    el.style.top = pos.top;
  };

  const sync3D = (): void => {
    if (!is3DProjected) return;
    for (let i = 0; i < cachedPins.length; i += 1) {
      const entry = cachedPins[i];
      if (!entry || !entry.pin.worldPos) continue;
      applyAnchorToPinEl(entry.el, projectAnchor(entry.pin));
    }
    if (cachedCardEl && cachedSelectedPin?.worldPos) {
      applyAnchorToPopoverEl(cachedCardEl, projectAnchor(cachedSelectedPin));
    }
    if (draftPos?.worldPos) {
      const proj = projectAnchor(draftPos);
      if (cachedDraftPinEl) applyAnchorToPinEl(cachedDraftPinEl, proj);
      if (cachedDraftFormEl) applyAnchorToPopoverEl(cachedDraftFormEl, proj);
    }
  };

  const notifyCount = (): void => {
    const openCount = getSpatialPins(opts.slug, opts.target).filter((p) => !p.resolved).length;
    opts.onCountChange?.(openCount);
  };

  const render = (): void => {
    overlay.className = `asp-overlay ${active ? "is-active" : "is-inactive"}`;
    const pins = getSpatialPins(opts.slug, opts.target);
    const parts: string[] = [];

    if (active) {
      parts.push(
        `<div class="asp-hint">${
          opts.lang === "vi"
            ? "Nhấp vào vị trí bất kỳ để thả ghim kỹ thuật"
            : "Click anywhere to drop a spatial review pin"
        }</div>`,
      );
    }

    pins.forEach((pin, idx) => {
      const sevClass = pin.resolved
        ? "asp-pin-btn--resolved"
        : pin.severity === "interference"
          ? "asp-pin-btn--interference"
          : pin.severity === "tolerance"
            ? "asp-pin-btn--tolerance"
            : "";
      const selectedClass = pin.id === selectedPinId ? "is-selected" : "";
      const proj = projectAnchor(pin);
      const dispStyle = proj.visible ? "" : "display:none;";
      parts.push(
        `<button type="button" class="asp-pin-btn ${sevClass} ${selectedClass}" data-asp-pin="${h(pin.id)}" style="${dispStyle}left:${(proj.xNorm * 100).toFixed(2)}%;top:${(proj.yNorm * 100).toFixed(2)}%" title="#${idx + 1} ${h(pin.partName)}">${idx + 1}</button>`,
      );
    });

    cachedSelectedPin = null;
    if (draftPos) {
      const proj = projectAnchor(draftPos);
      const dispStyle = proj.visible ? "" : "display:none;";
      parts.push(
        `<span class="asp-pin-btn asp-pin-btn--draft" data-asp-draft-pin style="${dispStyle}left:${(proj.xNorm * 100).toFixed(2)}%;top:${(proj.yNorm * 100).toFixed(2)}%">+</span>`,
      );
      parts.push(
        `<form class="asp-popover" data-asp-form style="${dispStyle}${popoverPositionStyle(proj.xNorm, proj.yNorm)}">
          <div class="asp-popover-head">
            <h4 class="asp-popover-title">${opts.lang === "vi" ? "Ghim mới" : "New Review Pin"}</h4>
            <span class="asp-meta">${formatPinCoords(draftPos.xNorm, draftPos.yNorm)}</span>
          </div>
          <div class="asp-field">
            <label for="asp-part">${opts.lang === "vi" ? "Tên chi tiết" : "Part Name"}</label>
            <input id="asp-part" name="partName" class="asp-input" type="text" placeholder="${opts.lang === "vi" ? "vd: Ổ bi 6003-Z / Nắp trên" : "e.g. Bearing 6003-Z / Housing cap"}" required />
          </div>
          <div class="asp-field">
            <label for="asp-sev">${opts.lang === "vi" ? "Mức độ" : "Severity"}</label>
            <select id="asp-sev" name="severity" class="asp-select">
              <option value="info">${h(severityLabel("info", opts.lang))}</option>
              <option value="tolerance" selected>${h(severityLabel("tolerance", opts.lang))}</option>
              <option value="interference">${h(severityLabel("interference", opts.lang))}</option>
            </select>
          </div>
          <div class="asp-field">
            <label for="asp-comment">${opts.lang === "vi" ? "Ghi chú kỹ thuật" : "Comment"}</label>
            <textarea id="asp-comment" name="comment" class="asp-textarea" rows="2" placeholder="${opts.lang === "vi" ? "Mô tả sai lệch, khe hở hoặc yêu cầu sửa..." : "Describe tolerance, clearance, or interference..."}" required></textarea>
          </div>
          <div class="asp-actions">
            <button type="button" class="asp-btn" data-asp-cancel>${opts.lang === "vi" ? "Hủy" : "Cancel"}</button>
            <button type="submit" class="asp-btn asp-btn--primary">${opts.lang === "vi" ? "Lưu ghim" : "Drop Pin"}</button>
          </div>
        </form>`,
      );
    } else if (selectedPinId) {
      const idx = pins.findIndex((p) => p.id === selectedPinId);
      const pin = idx >= 0 ? pins[idx] : undefined;
      if (pin) {
        cachedSelectedPin = pin;
        const proj = projectAnchor(pin);
        const dispStyle = proj.visible ? "" : "display:none;";
        const badgeClass = pin.resolved
          ? "asp-sev-badge--resolved"
          : `asp-sev-badge--${pin.severity}`;
        const badgeText = pin.resolved
          ? opts.lang === "vi"
            ? "Đã xử lý"
            : "Resolved"
          : severityLabel(pin.severity, opts.lang);
        parts.push(
          `<div class="asp-popover" data-asp-card style="${dispStyle}${popoverPositionStyle(proj.xNorm, proj.yNorm)}">
            <div class="asp-popover-head">
              <h4 class="asp-popover-title">#${idx + 1} · ${h(pin.partName)}</h4>
              <span class="asp-sev-badge ${badgeClass}">${h(badgeText)}</span>
            </div>
            <div class="asp-meta">
              ${pin.bomNo ? `<span>BOM ${h(pin.bomNo)}</span><span>·</span>` : ""}
              <span>@${h(pin.author)}</span>
              <span>·</span>
              <span>${formatPinCoords(pin.xNorm, pin.yNorm)}</span>
            </div>
            <p class="asp-comment">${h(pin.comment)}</p>
            <div class="asp-actions">
              <button type="button" class="asp-btn" data-asp-close>${opts.lang === "vi" ? "Đóng" : "Close"}</button>
              <button type="button" class="asp-btn asp-btn--resolve" data-asp-resolve="${h(pin.id)}">${
                pin.resolved
                  ? opts.lang === "vi"
                    ? "Mở lại"
                    : "Reopen"
                  : opts.lang === "vi"
                    ? "Resolve"
                    : "Resolve"
              }</button>
              <button type="button" class="asp-btn asp-btn--danger" data-asp-delete="${h(pin.id)}">${
                opts.lang === "vi" ? "Delete" : "Delete"
              }</button>
            </div>
          </div>`,
        );
      } else {
        selectedPinId = null;
      }
    }

    overlay.innerHTML = parts.join("");

    cachedPins = [];
    const pinById = new Map(pins.map((p) => [p.id, p]));
    overlay.querySelectorAll<HTMLButtonElement>("[data-asp-pin]").forEach((el) => {
      const id = el.dataset.aspPin;
      const pin = id ? pinById.get(id) : undefined;
      if (pin) cachedPins.push({ pin, el });
    });
    cachedCardEl = overlay.querySelector<HTMLElement>("[data-asp-card]");
    cachedDraftPinEl = overlay.querySelector<HTMLElement>("[data-asp-draft-pin]");
    cachedDraftFormEl = overlay.querySelector<HTMLElement>("[data-asp-form]");

    if (draftPos) {
      overlay.querySelector<HTMLInputElement>('input[name="partName"]')?.focus();
    }
    notifyCount();
  };

  const onClick = (evt: MouseEvent): void => {
    const target = evt.target as HTMLElement | null;
    if (!target) return;

    if (target.closest("[data-asp-cancel]") || target.closest("[data-asp-close]")) {
      evt.stopPropagation();
      draftPos = null;
      selectedPinId = null;
      render();
      return;
    }

    const resolveBtn = target.closest<HTMLButtonElement>("[data-asp-resolve]");
    if (resolveBtn?.dataset.aspResolve) {
      evt.stopPropagation();
      toggleResolveSpatialPin(opts.slug, resolveBtn.dataset.aspResolve);
      render();
      return;
    }

    const deleteBtn = target.closest<HTMLButtonElement>("[data-asp-delete]");
    if (deleteBtn?.dataset.aspDelete) {
      evt.stopPropagation();
      deleteSpatialPin(opts.slug, deleteBtn.dataset.aspDelete);
      selectedPinId = null;
      render();
      return;
    }

    const pinBtn = target.closest<HTMLButtonElement>("[data-asp-pin]");
    if (pinBtn?.dataset.aspPin) {
      evt.stopPropagation();
      draftPos = null;
      selectedPinId = selectedPinId === pinBtn.dataset.aspPin ? null : pinBtn.dataset.aspPin;
      render();
      return;
    }

    if (target.closest("[data-asp-form]") || target.closest("[data-asp-card]")) {
      evt.stopPropagation();
      return;
    }

    if (!active) return;

    const rect = overlay.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    selectedPinId = null;
    const xNorm = clampNorm((evt.clientX - rect.left) / rect.width);
    const yNorm = clampNorm((evt.clientY - rect.top) / rect.height);
    const rawWorld =
      opts.target === "3d" && typeof opts.unprojectNormToWorld === "function"
        ? opts.unprojectNormToWorld(xNorm, yNorm)
        : undefined;
    const worldPos: [number, number, number] | undefined =
      rawWorld && rawWorld.length === 3 && rawWorld.every((v) => Number.isFinite(v))
        ? [rawWorld[0], rawWorld[1], rawWorld[2]]
        : undefined;
    draftPos = { xNorm, yNorm, ...(worldPos ? { worldPos } : {}) };
    render();
  };

  const onSubmit = (evt: SubmitEvent): void => {
    const form = evt.target as HTMLFormElement | null;
    if (!form?.matches("[data-asp-form]") || !draftPos) return;
    evt.preventDefault();
    evt.stopPropagation();

    const data = new FormData(form);
    const partEntry = data.get("partName");
    const commentEntry = data.get("comment");
    const sevEntry = data.get("severity");
    const partName = (typeof partEntry === "string" ? partEntry : "").trim();
    const comment = (typeof commentEntry === "string" ? commentEntry : "").trim();
    const rawSev = typeof sevEntry === "string" ? sevEntry : "tolerance";
    const severity: SpatialPin["severity"] =
      rawSev === "info" || rawSev === "interference" ? rawSev : "tolerance";
    if (!partName || !comment) return;

    const created = addSpatialPin({
      slug: opts.slug,
      target: opts.target,
      xNorm: draftPos.xNorm,
      yNorm: draftPos.yNorm,
      ...(draftPos.worldPos ? { worldPos: draftPos.worldPos } : {}),
      partName,
      author: "engineer",
      severity,
      comment,
    });
    draftPos = null;
    selectedPinId = created.id;
    render();
  };

  overlay.addEventListener("click", onClick);
  overlay.addEventListener("submit", onSubmit);
  render();

  return {
    setActive(on: boolean): void {
      active = on;
      if (!on) {
        draftPos = null;
        selectedPinId = null;
      }
      render();
    },
    refresh(): void {
      render();
    },
    sync3D(): void {
      sync3D();
    },
    dispose(): void {
      overlay.removeEventListener("click", onClick);
      overlay.removeEventListener("submit", onSubmit);
      overlay.remove();
      if (changedPosition) {
        container.style.position = prevPosition;
      }
    },
  };
}
