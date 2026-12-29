import { PART_CATEGORIES } from "../lib/catalog";
import { mapRepositoryCardToCatalogPart, type AnythingRepositoryCard } from "../lib/commons-api";
import { escapeHtml } from "../lib/html";
import { assignFallbackOwner } from "../lib/users";
import type {
  CatalogCategoryFilter,
  CatalogPart,
  SourceFormatFilter,
  VerificationTierFilter,
} from "../types";

export interface BrowseEntry {
  owner: string;
  slug: string;
  title: string;
  summary: string;
  license: string;
  verificationTier: "built" | "arc" | "drawing";
  sourceFormat: string;
  stars: number;
  installs: number;
  tags: readonly string[];
  part: CatalogPart;
}

export interface BrowseState {
  query: string;
  category: CatalogCategoryFilter;
  tier: VerificationTierFilter;
  format: SourceFormatFilter;
  sourceLabel: "live" | "fallback";
}

function normalizeTier(raw: string | undefined): "built" | "arc" | "drawing" {
  if (raw === "built") return "built";
  if (raw === "drawing") return "drawing";
  return "arc";
}

export function buildBrowseEntries(
  parts: readonly CatalogPart[],
  cards: readonly AnythingRepositoryCard[],
): BrowseEntry[] {
  const cardBySlug = new Map<string, AnythingRepositoryCard>();
  for (const card of cards) {
    cardBySlug.set(card.slug, card);
  }
  return parts.map((part, index) => {
    const card = cardBySlug.get(part.slug);
    return {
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
      tags: card?.tags ?? [part.category, part.standard],
      part,
    };
  });
}

export function buildLiveBrowseEntries(cards: readonly AnythingRepositoryCard[]): BrowseEntry[] {
  return cards.flatMap((card) =>
    buildBrowseEntries([mapRepositoryCardToCatalogPart(card)], [card]),
  );
}

export function filterBrowseEntries(
  entries: readonly BrowseEntry[],
  state: BrowseState,
): BrowseEntry[] {
  const terms = state.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return entries.filter((entry) => {
    if (state.category !== "all" && entry.part.category !== state.category) return false;
    if (state.tier !== "all" && entry.verificationTier !== state.tier) return false;
    if (state.format !== "all" && entry.sourceFormat !== state.format) return false;
    const text = [
      entry.owner,
      entry.slug,
      entry.title,
      entry.summary,
      ...entry.tags,
      entry.part.category,
      entry.part.standard,
      entry.part.material,
      ...entry.part.ports,
    ]
      .join(" ")
      .toLowerCase();
    return terms.every((term) => text.includes(term));
  });
}

function renderTierBadge(tier: "built" | "arc" | "drawing"): string {
  if (tier === "built") {
    return `<span class="tier-badge tier-built">Shop-Proven</span>`;
  }
  if (tier === "arc") {
    return `<span class="tier-badge tier-arc">.arcl Verified</span>`;
  }
  return `<span class="tier-badge tier-drawing">Checked Drawing</span>`;
}

function renderEntryCardsHtml(entries: readonly BrowseEntry[], query: string): string {
  if (entries.length === 0) {
    return `<div class="empty-state">
      <h2>No matching mechanical projects</h2>
      <p>No designs match "${escapeHtml(query)}" with the active filters.</p>
    </div>`;
  }
  return entries
    .map((entry) => {
      const href = `/@${encodeURIComponent(entry.owner)}/${encodeURIComponent(entry.slug)}`;
      return `
        <article class="repo-card">
          <a class="repo-thumb" href="${href}" data-nav="repo" data-owner="${escapeHtml(entry.owner)}" data-slug="${escapeHtml(entry.slug)}">
            <span>Preview unavailable</span>
            <span class="repo-thumb-badge">${escapeHtml(entry.sourceFormat.toUpperCase())}</span>
          </a>
          <div class="repo-card-body">
            <div class="repo-card-top">
              <a class="repo-handle-link" href="/@${encodeURIComponent(entry.owner)}" data-nav="profile" data-owner="${escapeHtml(entry.owner)}">@${escapeHtml(entry.owner)}/${escapeHtml(entry.slug)}</a>
              ${renderTierBadge(entry.verificationTier)}
            </div>
            <a class="repo-card-title-link" href="${href}" data-nav="repo" data-owner="${escapeHtml(entry.owner)}" data-slug="${escapeHtml(entry.slug)}">
              <h2 class="repo-card-title">${escapeHtml(entry.title)}</h2>
            </a>
            <p class="repo-card-summary">${escapeHtml(entry.summary)}</p>
            <div class="repo-card-foot">
              <span>${escapeHtml(entry.license)}</span>
              <span>★ ${entry.stars} · ↓ ${entry.installs}</span>
            </div>
          </div>
        </article>
      `;
    })
    .join("");
}

export function renderBrowseView(
  main: HTMLElement,
  entries: readonly BrowseEntry[],
  state: BrowseState,
  onStateChange: (next: BrowseState) => void,
): void {
  const filtered = filterBrowseEntries(entries, state);
  const tierFilters: readonly VerificationTierFilter[] = ["all", "built", "arc", "drawing"];
  const formatFilters: readonly SourceFormatFilter[] = ["all", "arc", "step", "dxf", "dwg"];

  const tierChips = tierFilters
    .map(
      (tier) =>
        `<button type="button" class="chip${state.tier === tier ? " on" : ""}" data-browse-tier="${tier}">${tier === "all" ? "All tiers" : tier}</button>`,
    )
    .join("");

  const categoryChips = PART_CATEGORIES.map(
    (cat) =>
      `<button type="button" class="chip${state.category === cat ? " on" : ""}" data-browse-cat="${cat}">${cat}</button>`,
  ).join("");

  const formatChips = formatFilters
    .map(
      (fmt) =>
        `<button type="button" class="chip${state.format === fmt ? " on" : ""}" data-browse-format="${fmt}">${fmt === "all" ? "All formats" : fmt.toUpperCase()}</button>`,
    )
    .join("");

  const sourceNote =
    state.sourceLabel === "live" ? "Live /v1/anything registry" : "Local canon preview";

  main.innerHTML = `
    <section class="browse-hero">
      <div>
        <div class="browse-kicker">Open Mechanical Registry · ${sourceNote}</div>
        <h1>Explore verified mechanical designs</h1>
        <p class="browse-lead">Search the repositories returned by the registry. Search and filters apply to the loaded results.</p>
      </div>
      <div class="browse-hero-actions">
        <a class="btn primary" href="https://studio.archee.studio" target="_blank" rel="noopener noreferrer">Publish from Studio ↗</a>
        <a class="btn" href="/parts" data-nav="parts">Parametric Workbench</a>
      </div>
    </section>

    <section class="browse-controls" aria-label="Filter projects">
      <div class="browse-search-row">
        <input
          type="search"
          class="search-input browse-search"
          data-role="browse-search"
          placeholder="Search @owner/slug, ISO/DIN standard, material, or mating port…"
          value="${escapeHtml(state.query)}"
          aria-label="Search mechanical projects"
        />
        <span class="meta-pill">${filtered.length} / ${entries.length} projects</span>
      </div>
      <div class="browse-chip-groups">
        <div class="chip-row">${categoryChips}</div>
        <div class="chip-row">${tierChips}</div>
        <div class="chip-row">${formatChips}</div>
      </div>
    </section>

    <section class="repo-grid" data-role="repo-grid" aria-label="Project gallery">
      ${renderEntryCardsHtml(filtered, state.query)}
    </section>
  `;

  const searchInput = main.querySelector<HTMLInputElement>('[data-role="browse-search"]');
  if (searchInput) {
    searchInput.addEventListener("input", () => {
      onStateChange({ ...state, query: searchInput.value });
      const grid = main.querySelector<HTMLElement>('[data-role="repo-grid"]');
      const nextFiltered = filterBrowseEntries(entries, { ...state, query: searchInput.value });
      if (grid) {
        grid.innerHTML = renderEntryCardsHtml(nextFiltered, searchInput.value);
      }
      const pill = main.querySelector<HTMLElement>(".browse-search-row .meta-pill");
      if (pill) {
        pill.textContent = `${nextFiltered.length} / ${entries.length} projects`;
      }
    });
  }

  for (const btn of main.querySelectorAll<HTMLButtonElement>("button[data-browse-cat]")) {
    btn.addEventListener("click", () => {
      const val = btn.dataset.browseCat;
      if (
        val === "all" ||
        val === "gears" ||
        val === "bearings" ||
        val === "brackets" ||
        val === "fasteners" ||
        val === "assemblies"
      ) {
        onStateChange({ ...state, category: val });
        renderBrowseView(main, entries, { ...state, category: val }, onStateChange);
      }
    });
  }

  for (const btn of main.querySelectorAll<HTMLButtonElement>("button[data-browse-tier]")) {
    btn.addEventListener("click", () => {
      const val = btn.dataset.browseTier;
      if (val === "all" || val === "built" || val === "arc" || val === "drawing") {
        onStateChange({ ...state, tier: val });
        renderBrowseView(main, entries, { ...state, tier: val }, onStateChange);
      }
    });
  }

  for (const btn of main.querySelectorAll<HTMLButtonElement>("button[data-browse-format]")) {
    btn.addEventListener("click", () => {
      const val = btn.dataset.browseFormat;
      if (val === "all" || val === "arc" || val === "step" || val === "dxf" || val === "dwg") {
        onStateChange({ ...state, format: val });
        renderBrowseView(main, entries, { ...state, format: val }, onStateChange);
      }
    });
  }
}
