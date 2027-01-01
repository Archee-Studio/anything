import { CATALOG_PARTS, findPartBySlug } from "./lib/catalog";
import {
  getCommonsRepo,
  listAllCommonsRepos,
  mapRepositoryCardToCatalogPart,
  type AnythingRepositoryCard,
  type AnythingRepositoryView,
} from "./lib/commons-api";
import { applyConfiguratorQuery, encodeConfiguratorUrl } from "./lib/configurator-link";
import { generateBomCsv, generateDxf, generateStep, triggerFileDownload } from "./lib/exporters";
import { createFeedbackDrawer, renderFeedbackPage } from "./lib/feedback";
import { escapeHtml } from "./lib/html";
import { readWorkspaceRole, writeWorkspaceRole } from "./lib/workspace-roles";
import { findMachineProfile, type MachineProfile } from "./data/machines";
import { createOnboardingTour, hasSeenTour } from "./lib/onboarding-tour";
import { computeParametricMetrics } from "./lib/parametric";
import { parseRoute, repoTabPath } from "./lib/routes";
import { readUiLang, setUiLang } from "./lib/real-media";
import { openUniversalIntakeDrawer } from "./lib/universal-intake";
import { SEAL_RECORDS } from "./lib/seal";
import { initialCadParamTweakState } from "./lib/tweak-physics";
import { buildCreatorDirectory, findCreatorByHandle } from "./lib/users";
import type { AppRoute, CatalogPart, ParametricParams, ProfileTab, RepoTab } from "./types";
import {
  buildMergedExploreEntries,
  initialExploreState,
  renderExploreView,
  type ExploreState,
} from "./views/explore";
import { renderCatalogView, type CatalogWorkbenchContext } from "./views/catalog";
import { renderProfileView } from "./views/profile";
import { disposeRepoView, renderRepoView, type RepoViewContext } from "./views/repo";
import { renderSealVerificationHtml, renderSealView } from "./views/seal";
import { renderShareView } from "./views/share";
import { renderSyncView } from "./views/sync";
import { renderUsersView } from "./views/users";

export { parseRoute, renderSealVerificationHtml };

const FALLBACK_PART: CatalogPart = {
  slug: "iso-spur-gear-m2-z24",
  title: "Bánh răng trụ thân khai ISO 53",
  category: "gears",
  standard: "ISO 53 / DIN 867",
  material: "Thép 42CrMo4",
  summary: "Bánh răng trụ thân khai góc ăn khớp 20°.",
  ports: ["shaft:12H7/k6"],
  revision: 1,
  defaults: { module: 2.0, teeth: 24, boreMm: 12.0, thicknessMm: 14.0 },
};

const THEME_KEY = "archee-anything-theme";

function readTheme(): "dark" | "light" {
  try {
    return window.localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

function applyTheme(theme: "dark" | "light", persist = true): void {
  document.documentElement.dataset.theme = theme;
  if (!persist) return;
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch {
    /* storage unavailable */
  }
}

function synthesizeRepoView(m: MachineProfile): AnythingRepositoryView {
  const readme = [
    `# ${m.title}`,
    "",
    m.summary,
    "",
    `- Kích thước: ${m.envelope}`,
    `- Khối lượng: ${m.massKg} kg`,
    `- Chi phí ước tính: ${m.estCostM}`,
    `- Giấy phép: ${m.license}`,
  ].join("\n");
  return {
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
    readme,
    revisions: [],
    dependencies: [],
    version: "1.0.0",
    forked_from_id: null,
    checkpoint_ref: null,
    graph_blob_key: null,
    specs: {},
    verify_summary: {},
    moderation_status: "approved",
  };
}

export function mountAnythingApp(root: HTMLElement): () => void {
  let activeParts: readonly CatalogPart[] = CATALOG_PARTS;
  let activeCards: AnythingRepositoryCard[] = [];
  let route: AppRoute = parseRoute(window.location.pathname, window.location.search);
  const firstPart = activeParts[0] ?? FALLBACK_PART;
  const initialPart =
    (route.kind === "catalog" ? findPartBySlug(activeParts, route.partSlug) : undefined) ??
    firstPart;
  const initialParams =
    route.kind === "catalog" && route.query
      ? applyConfiguratorQuery(initialPart.defaults, route.query)
      : { ...initialPart.defaults };

  let disposed = false;
  let coyoteTimer: ReturnType<typeof setTimeout> | null = null;
  let phaseTimer: ReturnType<typeof setTimeout> | null = null;
  const verifyTokenRef = { value: 0 };
  let exploreState: ExploreState = initialExploreState(
    route.kind === "explore" ? (route.query ?? "") : "",
  );
  let usersQuery = route.kind === "users" ? (route.query ?? "") : "";
  let profileTab: ProfileTab = route.kind === "profile" ? route.tab : "repos";
  let repoDetail: AnythingRepositoryView | null = null;
  let repoDetailKey = "";
  let repoError: string | null = null;
  let repoTab: RepoTab = route.kind === "repo" ? route.tab : "3d";
  let repoParams: ParametricParams = { ...firstPart.defaults };
  const repoHandles: Pick<RepoViewContext, "preview3d" | "viewport2d"> = {
    preview3d: null,
    viewport2d: null,
  };
  let repoFetchSeq = 0;
  let registryStatus: "loading" | "ready" | "error" = "loading";
  let registryError = "";

  const clearTweakTimers = (): void => {
    if (coyoteTimer !== null) {
      clearTimeout(coyoteTimer);
      coyoteTimer = null;
    }
    if (phaseTimer !== null) {
      clearTimeout(phaseTimer);
      phaseTimer = null;
    }
  };

  const catalogCtx: CatalogWorkbenchContext = {
    searchQuery: "",
    category: "all",
    selectedPart: initialPart,
    params: { ...initialParams },
    committedParams: { ...initialParams },
    tweakState: initialCadParamTweakState("module", initialParams.module),
    tweakSeq: 0,
    viewport: null,
    parts: activeParts,
    sourceLabel: "fallback",
    clearTweakTimers,
    setCoyoteTimer: (t) => {
      coyoteTimer = t;
    },
    setPhaseTimer: (t) => {
      phaseTimer = t;
    },
  };

  const apiBase =
    (typeof import.meta.env?.VITE_API_BASE === "string" && import.meta.env.VITE_API_BASE) ||
    (import.meta.env.DEV ? "https://api.tryarchee.tech" : "https://api.archee.studio");

  const syncRouteState = (nextRoute: AppRoute): void => {
    route = nextRoute;
    if (route.kind === "explore" && route.query !== undefined) {
      exploreState = { ...exploreState, query: route.query };
    }
    if (route.kind === "users" && route.query !== undefined) {
      usersQuery = route.query;
    }
    if (route.kind === "profile") {
      profileTab = route.tab;
    }
    if (route.kind === "repo") {
      repoTab = route.tab;
      const key = `${route.owner}/${route.slug}`;
      if (key !== repoDetailKey) {
        repoDetailKey = key;
        repoDetail = null;
        repoError = null;
        const found = findPartBySlug(activeParts, route.slug) ?? firstPart;
        repoParams = { ...found.defaults };
        const showcase = findMachineProfile(route.owner, route.slug);
        if (showcase) repoDetail = synthesizeRepoView(showcase);
        const seq = (repoFetchSeq += 1);
        if (!showcase) void getCommonsRepo({
          apiBase,
          owner: route.owner,
          slug: route.slug,
          fallbackParts: activeParts,
        }).then((res) => {
          if (
            disposed ||
            seq !== repoFetchSeq ||
            route.kind !== "repo" ||
            `${route.owner}/${route.slug}` !== key
          )
            return;
          if (res.source === "live" && res.repo && `${res.repo.owner}/${res.repo.slug}` === key) {
            repoDetail = res.repo;
          } else {
            repoError = res.error?.message ?? "Kho lưu trữ trả về dữ liệu không hợp lệ.";
          }
          render();
        });
      }
    }
    if (route.kind !== "repo") {
      repoDetailKey = "";
      repoFetchSeq += 1;
    }
    if (route.kind === "catalog") {
      const found = findPartBySlug(activeParts, route.partSlug);
      if (found) {
        clearTweakTimers();
        const nextParams = route.query
          ? applyConfiguratorQuery(found.defaults, route.query)
          : { ...found.defaults };
        catalogCtx.selectedPart = found;
        catalogCtx.params = { ...nextParams };
        catalogCtx.committedParams = { ...nextParams };
        catalogCtx.tweakState = initialCadParamTweakState("module", nextParams.module);
      } else if (route.query) {
        const nextParams = applyConfiguratorQuery(catalogCtx.selectedPart.defaults, route.query);
        catalogCtx.params = { ...nextParams };
        catalogCtx.committedParams = { ...nextParams };
        catalogCtx.tweakState = initialCadParamTweakState("module", nextParams.module);
      }
    }
  };

  const navigate = (path: string): void => {
    const currentFull = `${window.location.pathname}${window.location.search}`;
    if (currentFull !== path) {
      window.history.pushState(null, "", path);
    }
    syncRouteState(parseRoute(path));
    render();
    window.scrollTo(0, 0);
  };

  const updateTourDot = (): void => {
    const showDot = !hasSeenTour();
    for (const btn of root.querySelectorAll<HTMLButtonElement>('[data-action="open-tour"]')) {
      const existing = btn.querySelector(".tour-dot");
      if (showDot && !existing) {
        const dot = document.createElement("span");
        dot.className = "tour-dot";
        dot.setAttribute("aria-hidden", "true");
        btn.appendChild(dot);
      } else if (!showDot && existing) {
        existing.remove();
      }
    }
  };

  const tour = createOnboardingTour({
    navigate,
    onVisibilityChange: () => {
      updateTourDot();
    },
  });

  const getCurrentContextLabel = (): string => {
    const en = readUiLang() === "en";
    if (route.kind === "explore") return en ? "Explore" : "Khám phá";
    if (route.kind === "users") return en ? "Engineers" : "Kỹ sư";
    if (route.kind === "profile") {
      return route.tab === "starred"
        ? `/@${route.owner} · ${en ? "Starred" : "Đã lưu sao"}`
        : `/@${route.owner}`;
    }
    if (route.kind === "share") return en ? "+ New / Share" : "+ Tạo mới / Chia sẻ";
    if (route.kind === "repo") {
      const tabLabel =
        repoTab === "2d"
          ? en
            ? "2D Drawings"
            : "Bản vẽ 2D"
          : repoTab === "code"
            ? en
              ? "Code & Params"
              : "Mã & Tham số"
            : repoTab === "specs"
              ? en
                ? "BOM & Specs"
                : "BOM & Thông số"
              : repoTab === "revisions"
                ? en
                  ? "Revisions"
                  : "Lịch sử phiên bản"
                : "3D";
      return `/@${route.owner}/${route.slug} · ${tabLabel}`;
    }
    if (route.kind === "catalog") {
      return route.partSlug
        ? `${en ? "Parts" : "Chi tiết"} · ${route.partSlug}`
        : en
          ? "Parts Catalog"
          : "Kho chi tiết";
    }
    if (route.kind === "seal") return `Seal · ${route.sealId}`;
    return en ? "Feedback & Roadmap" : "Góp ý & Lộ trình";
  };

  const feedbackDrawer = createFeedbackDrawer({
    getContextLabel: getCurrentContextLabel,
    onOpenFullPage: () => {
      navigate("/feedback");
    },
  });

  const renderMainOnly = (): void => {
    const main = root.querySelector<HTMLElement>('[data-role="main"]');
    if (!main) return;
    if (route.kind === "explore") {
      const entries = buildMergedExploreEntries(activeCards);
      renderExploreView(main, entries, exploreState, (next) => {
        exploreState = next;
      });
      if (registryStatus !== "ready") {
        const en = readUiLang() === "en";
        const pill = document.createElement("div");
        pill.className = `registry-pill ${registryStatus}`;
        pill.setAttribute("role", "status");
        pill.innerHTML =
          registryStatus === "loading"
            ? en
              ? "⟳ Syncing community registry…"
              : "⟳ Đang đồng bộ kho cộng đồng…"
            : en
              ? `⚠ Community registry temporarily unavailable — showing flagship machines. ${escapeHtml(registryError)} <button type="button" class="link-btn" data-action="retry-registry">Retry</button>`
              : `⚠ Kho cộng đồng tạm thời chưa phản hồi — đang hiển thị cỗ máy tiêu biểu. ${escapeHtml(registryError)} <button type="button" class="link-btn" data-action="retry-registry">Thử lại</button>`;
        main.prepend(pill);
      }
      if (tour.isOpen()) tour.refreshHighlight();
    }
  };

  const render = (): void => {
    const isExplore = route.kind === "explore" || route.kind === "repo";
    const isUsers = route.kind === "users" || route.kind === "profile";
    const isShare = route.kind === "share";
    const isSync = route.kind === "sync";

    const theme = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
    const lang = readUiLang();
    const en = lang === "en";
    const tourUnseen = !hasSeenTour();
    root.innerHTML = `
      <header class="topbar">
        <a class="brand" href="/" data-nav="explore">
          <span class="brand-mark">Archee Anything</span>
          <span class="v2-badge" title="Archee Anything v3 · Unified Open Engineering Hub">v3</span>
        </a>
        <nav class="nav-links" aria-label="${en ? "Primary navigation" : "Điều hướng chính"}">
          <a class="nav-link${isExplore ? " active" : ""}" href="/explore" data-nav="explore">${en ? "Explore" : "Khám phá"}</a>
          <a class="nav-link${isUsers ? " active" : ""}" href="/users" data-nav="users">${en ? "Engineers" : "Kỹ sư"}</a>
          <a class="nav-link${isShare ? " active" : ""}" href="/share" data-nav="share">${en ? "+ New" : "+ Tạo mới"}</a>
          <a class="nav-link${isSync ? " active" : ""}" href="/sync" data-nav="sync">Sync</a>
          <button type="button" class="topbar-unify-btn" data-app-action="open-intake" title="${en ? "Paste scattered GitHub, GrabCAD, YouTube, ArXiv, MATLAB, SKF, or Drive links into one hub" : "Dán link GitHub, GrabCAD, YouTube, ArXiv, MATLAB, SKF hoặc Drive vào một nơi"}">+ ${en ? "Unify" : "Gom link"}</button>
        </nav>
        <div class="topbar-search-group">
          <label class="topbar-search" aria-label="${en ? "Search machines, parts, standards" : "Tra máy, chi tiết, tiêu chuẩn"}">
            <svg class="topbar-search-icon" width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <circle cx="7" cy="7" r="4.75" stroke="currentColor" stroke-width="1.5"></circle>
              <path d="M10.75 10.75L14 14" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"></path>
            </svg>
            <input type="search" class="topbar-search-input" data-role="topbar-search"
              placeholder="${en ? "Search…" : "Tìm kiếm…"}"
              value="${escapeHtml(exploreState.query)}"
              aria-label="${en ? "Search designs in any language" : "Tìm thiết kế đa ngôn ngữ"}" />
            <kbd class="kbd-hint" aria-hidden="true">/</kbd>
          </label>
          <select class="topbar-std-select" data-role="topbar-standard" aria-label="${en ? "Filter by engineering standard" : "Lọc theo tiêu chuẩn kỹ thuật"}" title="${en ? "Filter designs by standard (TCVN, ISO, DIN, ASME, JIS, IEC)" : "Chọn tiêu chuẩn kỹ thuật (TCVN, ISO, DIN, ASME, JIS, IEC)"}">
            <option value="all"${(exploreState.standard ?? "all") === "all" ? " selected" : ""}>${en ? "All Std" : "Mọi TC"}</option>
            <option value="tcvn"${exploreState.standard === "tcvn" ? " selected" : ""}>TCVN</option>
            <option value="iso"${exploreState.standard === "iso" ? " selected" : ""}>ISO</option>
            <option value="din"${exploreState.standard === "din" ? " selected" : ""}>DIN</option>
            <option value="asme"${exploreState.standard === "asme" ? " selected" : ""}>ASME</option>
            <option value="jis"${exploreState.standard === "jis" ? " selected" : ""}>JIS</option>
            <option value="iec"${exploreState.standard === "iec" ? " selected" : ""}>IEC</option>
          </select>
        </div>
        <div class="topbar-tools">
          <a class="nav-link" href="https://studio.archee.studio" target="_blank" rel="noopener noreferrer" title="${en ? "Open Archee Studio parametric CAD workspace in a new tab" : "Mở không gian CAD tham số Archee Studio trong tab mới"}">Studio ↗</a>
          <button type="button" class="theme-toggle tour-trigger-btn" data-action="open-tour" aria-label="${en ? "Quick Tour" : "Hướng dẫn nhanh"}" title="${en ? "Quick Tour" : "Hướng dẫn nhanh"}">?${tourUnseen ? '<span class="tour-dot" aria-hidden="true"></span>' : ""}</button>
          <button type="button" class="topbar-feedback-btn" data-action="open-feedback" aria-label="${en ? "Send feedback or request a feature" : "Gửi góp ý hoặc đề xuất tính năng"}" title="${en ? "Send feedback or request a feature" : "Gửi góp ý hoặc đề xuất tính năng"}">💬 <span>${en ? "Feedback" : "Góp ý"}</span></button>
          <label class="topbar-lang-wrap" title="${en ? "Language (default: English · shortcut L)" : "Ngôn ngữ giao diện (mặc định: Tiếng Anh · phím tắt L)"}">
            <span class="topbar-lang-label" aria-hidden="true">${en ? "Language" : "Ngôn ngữ"}</span>
            <select class="topbar-lang-select" data-role="topbar-lang" aria-label="${en ? "Language" : "Ngôn ngữ"}">
              <option value="en"${en ? " selected" : ""}>English</option>
              <option value="vi"${!en ? " selected" : ""}>Tiếng Việt</option>
            </select>
          </label>
          <button type="button" class="theme-toggle theme-icon-btn" data-action="toggle-theme" aria-label="${en ? "Toggle dark/light theme (shortcut T)" : "Đổi giao diện tối/sáng (phím tắt T)"}" title="${en ? "Toggle dark / light theme (T)" : "Đổi giao diện tối / sáng (T)"}">${theme === "light" ? "☾" : "☀"}</button>
        </div>
      </header>
      <main class="page-wrap" data-role="main"></main>
      <footer class="app-footer">
        <span class="app-footer-meta">Archee Anything <strong class="v2-footer-tag">v3</strong> · ${en ? "Preview build" : "Bản xem trước"}</span>
        <a class="v2-blueprint-link" href="/audit-hub.html" target="_blank" rel="noopener noreferrer" title="${en ? "Open Session Audit Reports Corner (v3 · 9.54/10)" : "Mở Góc Biên bản & Kiểm toán v3 (9.54/10)"}">${en ? "Audit Hub · v3 (9.54/10) ↗" : "Biên bản & Kiểm toán v3 (9.54/10) ↗"}</a>
      </footer>
    `;

    const main = root.querySelector<HTMLElement>('[data-role="main"]');
    if (!main) return;
    if (route.kind !== "catalog") {
      clearTweakTimers();
      catalogCtx.viewport?.dispose();
      catalogCtx.viewport = null;
    }
    if (route.kind !== "repo") {
      disposeRepoView(repoHandles);
    }
    if (route.kind !== "seal") {
      verifyTokenRef.value += 1;
    }
    const entries = buildMergedExploreEntries(activeCards);
    if (route.kind === "explore") {
      renderExploreView(main, entries, exploreState, (next) => {
        exploreState = next;
      });
      if (registryStatus !== "ready") {
        const pill = document.createElement("div");
        pill.className = `registry-pill ${registryStatus}`;
        pill.setAttribute("role", "status");
        pill.innerHTML =
          registryStatus === "loading"
            ? en
              ? "⟳ Syncing community registry…"
              : "⟳ Đang đồng bộ kho cộng đồng…"
            : en
              ? `⚠ Community registry temporarily unavailable — showing flagship machines. ${escapeHtml(registryError)} <button type="button" class="link-btn" data-action="retry-registry">Retry</button>`
              : `⚠ Kho cộng đồng tạm thời chưa phản hồi — đang hiển thị cỗ máy tiêu biểu. ${escapeHtml(registryError)} <button type="button" class="link-btn" data-action="retry-registry">Thử lại</button>`;
        main.prepend(pill);
      }
    } else if (route.kind === "users") {
      const profiles = buildCreatorDirectory(entries);
      renderUsersView(main, profiles, usersQuery, (next) => {
        usersQuery = next;
      });
    } else if (route.kind === "profile") {
      const profileRoute = route;
      const profiles = buildCreatorDirectory(entries);
      const profile = findCreatorByHandle(profiles, profileRoute.owner);
      renderProfileView(main, profileRoute.owner, profile, entries, profileTab, (nextTab) => {
        profileTab = nextTab;
        const nextPath =
          nextTab === "starred"
            ? `/@${encodeURIComponent(profileRoute.owner)}/starred`
            : `/@${encodeURIComponent(profileRoute.owner)}`;
        window.history.replaceState(null, "", nextPath);
        render();
      });
    } else if (route.kind === "share") {
      renderShareView(main);
    } else if (route.kind === "sync") {
      renderSyncView(main, { apiBase });
    } else if (route.kind === "repo") {
      const repoRoute = route;
      if (!repoDetail) {
        main.innerHTML = repoError
          ? `<div class="empty-state" role="alert"><h2>${en ? "Unable to load repository" : "Không thể tải kho thiết kế"}</h2><p>${escapeHtml(repoError)}</p><button type="button" class="btn" data-action="retry-repo">${en ? "Retry" : "Thử lại"}</button></div>`
          : `<div class="empty-state" role="status">${en ? "Loading repository…" : "Đang tải kho thiết kế…"}</div>`;
        return;
      }
      const card =
        activeCards.find((c) => c.owner === repoRoute.owner && c.slug === repoRoute.slug) ?? null;
      const part = mapRepositoryCardToCatalogPart(repoDetail);
      const repoCtx: RepoViewContext = {
        owner: repoRoute.owner,
        slug: repoRoute.slug,
        part,
        card,
        detail: repoDetail,
        tab: repoTab,
        params: repoParams,
        apiBase,
        preview3d: repoHandles.preview3d,
        viewport2d: repoHandles.viewport2d,
        onTabChange: (nextTab) => {
          repoTab = nextTab;
          window.history.replaceState(
            null,
            "",
            repoTabPath(repoRoute.owner, repoRoute.slug, nextTab),
          );
          render();
        },
        onParamsChange: (nextParams) => {
          repoParams = nextParams;
        },
      };
      renderRepoView(main, repoCtx);
      repoHandles.preview3d = repoCtx.preview3d;
      repoHandles.viewport2d = repoCtx.viewport2d;
    } else if (route.kind === "seal") {
      renderSealView(main, route.sealId, verifyTokenRef);
    } else if (route.kind === "feedback") {
      renderFeedbackPage(main, { getContextLabel: getCurrentContextLabel });
    } else {
      renderCatalogView(main, catalogCtx);
    }
    if (tour.isOpen()) {
      tour.refreshHighlight();
    }
  };

  const onInput = (event: Event): void => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement) || target.dataset.role !== "topbar-search") return;
    const nextQuery = target.value;
    exploreState = { ...exploreState, query: nextQuery };
    if (route.kind === "explore") {
      renderMainOnly();
      return;
    }
    const caretStart = target.selectionStart;
    const caretEnd = target.selectionEnd;
    navigate("/explore");
    const restored = root.querySelector<HTMLInputElement>('[data-role="topbar-search"]');
    if (restored) {
      restored.focus();
      if (caretStart !== null && caretEnd !== null) {
        try {
          restored.setSelectionRange(caretStart, caretEnd);
        } catch {
          /* range unavailable for input type */
        }
      }
    }
  };

  const onClick = (event: MouseEvent): void => {
    const target = event.target;
    if (!(target instanceof Element)) return;

    if (target.closest('[data-app-action="open-intake"]')) {
      openUniversalIntakeDrawer({ lang: readUiLang() });
      return;
    }

    if (target.closest('[data-action="open-tour"]')) {
      tour.open(0);
      return;
    }

    if (target.closest('[data-action="open-feedback"]')) {
      feedbackDrawer.open();
      return;
    }

    if (target.closest('[data-action="toggle-lang"]')) {
      setUiLang(readUiLang() === "en" ? "vi" : "en");
      render();
      if (tour.isOpen()) tour.renderCard();
      feedbackDrawer.refresh();
      return;
    }

    if (target.closest('[data-action="retry-repo"]')) {
      repoDetailKey = "";
      syncRouteState(route);
      render();
      return;
    }

    if (target.closest('[data-action="retry-registry"]')) {
      loadRegistry();
      return;
    }

    const exploreLink = target.closest<HTMLAnchorElement>('a[data-nav="explore"]');
    if (exploreLink) {
      event.preventDefault();
      navigate("/explore");
      return;
    }

    const usersLink = target.closest<HTMLAnchorElement>('a[data-nav="users"]');
    if (usersLink) {
      event.preventDefault();
      navigate("/users");
      return;
    }

    const shareLink = target.closest<HTMLAnchorElement>('a[data-nav="share"]');
    if (shareLink) {
      event.preventDefault();
      navigate("/share");
      return;
    }

    const feedbackLink = target.closest<HTMLAnchorElement>('a[data-nav="feedback"]');
    if (feedbackLink) {
      event.preventDefault();
      navigate("/feedback");
      return;
    }

    const syncLink = target.closest<HTMLAnchorElement>('a[data-nav="sync"]');
    if (syncLink) {
      event.preventDefault();
      navigate("/sync");
      return;
    }

    const profileLink = target.closest<HTMLAnchorElement>('a[data-nav="profile"]');
    if (profileLink) {
      event.preventDefault();
      const owner = profileLink.dataset.owner;
      if (owner) navigate(`/@${encodeURIComponent(owner)}`);
      return;
    }

    const repoHrefLink = target.closest<HTMLAnchorElement>('a[data-nav="repo-href"]');
    if (repoHrefLink) {
      event.preventDefault();
      const href = repoHrefLink.dataset.href;
      if (href) navigate(href);
      return;
    }

    const repoLink = target.closest<HTMLAnchorElement>('a[data-nav="repo"]');
    if (repoLink) {
      event.preventDefault();
      const owner = repoLink.dataset.owner;
      const slug = repoLink.dataset.slug;
      if (owner && slug) {
        navigate(`/@${encodeURIComponent(owner)}/${encodeURIComponent(slug)}`);
      }
      return;
    }

    if (target.closest('[data-action="toggle-theme"]')) {
      const nextTheme: "dark" | "light" =
        document.documentElement.dataset.theme === "light" ? "dark" : "light";
      applyTheme(nextTheme);
      for (const btn of root.querySelectorAll<HTMLButtonElement>('[data-action="toggle-theme"]')) {
        btn.textContent = nextTheme === "light" ? "☾" : "☀";
      }
      return;
    }

    const rowEl = target.closest<HTMLElement>("[data-row-href]");
    if (rowEl?.dataset.rowHref && !target.closest("a")) {
      navigate(rowEl.dataset.rowHref);
      return;
    }

    const partsLink = target.closest<HTMLAnchorElement>(
      'a[data-nav="parts"], a[data-nav="catalog"]',
    );
    if (partsLink) {
      event.preventDefault();
      navigate("/parts");
      return;
    }

    const sealLink = target.closest<HTMLAnchorElement>('a[data-nav="seal"]');
    if (sealLink) {
      event.preventDefault();
      const sealId = sealLink.dataset.seal ?? SEAL_RECORDS[0]?.sealId ?? "seal-gear-m2z24-01";
      navigate(`/s/${encodeURIComponent(sealId)}`);
      return;
    }

    const partLink = target.closest<HTMLAnchorElement>('a[data-nav="part"]');
    if (partLink) {
      event.preventDefault();
      const slug = partLink.dataset.slug;
      if (slug) navigate(`/parts/${encodeURIComponent(slug)}`);
      return;
    }

    const catBtn = target.closest<HTMLButtonElement>("button[data-cat]");
    if (catBtn) {
      const next = catBtn.dataset.cat;
      if (
        next === "all" ||
        next === "gears" ||
        next === "bearings" ||
        next === "brackets" ||
        next === "fasteners" ||
        next === "assemblies"
      ) {
        catalogCtx.category = next;
        render();
      }
      return;
    }

    const card = target.closest<HTMLElement>("[data-select-part]");
    if (card) {
      const slug = card.dataset.selectPart ?? null;
      const found = findPartBySlug(activeParts, slug);
      if (found) {
        clearTweakTimers();
        catalogCtx.selectedPart = found;
        catalogCtx.params = { ...found.defaults };
        catalogCtx.committedParams = { ...found.defaults };
        catalogCtx.tweakState = initialCadParamTweakState("module", found.defaults.module);
        window.history.replaceState(null, "", encodeConfiguratorUrl(found.slug, found.defaults));
        render();
      }
      return;
    }

    const exportBtn = target.closest<HTMLButtonElement>("button[data-export]");
    if (exportBtn) {
      const kind = exportBtn.dataset.export;
      const metrics = computeParametricMetrics(catalogCtx.params);
      const baseName = `${catalogCtx.selectedPart.slug}-m${catalogCtx.params.module}-z${catalogCtx.params.teeth}-b${catalogCtx.params.boreMm}`;
      if (kind === "dxf" || kind === "pack") {
        triggerFileDownload(
          `${baseName}.dxf`,
          generateDxf(catalogCtx.selectedPart, catalogCtx.params, metrics),
          "application/dxf",
        );
      }
      if (kind === "step" || kind === "pack") {
        triggerFileDownload(
          `${baseName}.step`,
          generateStep(catalogCtx.selectedPart, catalogCtx.params, metrics),
          "application/step",
        );
      }
      if (kind === "bom" || kind === "pack") {
        triggerFileDownload(
          `${baseName}-bom.csv`,
          generateBomCsv(catalogCtx.selectedPart, catalogCtx.params, metrics),
          "text/csv",
        );
      }
      return;
    }

    const printBtn = target.closest<HTMLButtonElement>('button[data-action="print-seal"]');
    if (printBtn) {
      window.print();
    }
  };

  const onPopState = (): void => {
    syncRouteState(parseRoute(window.location.pathname, window.location.search));
    render();
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === "Escape" && feedbackDrawer.isOpen()) {
      event.preventDefault();
      feedbackDrawer.close();
      return;
    }
    const el = event.target;
    const search =
      root.querySelector<HTMLInputElement>('[data-role="topbar-search"]') ??
      root.querySelector<HTMLInputElement>('[data-role="explore-search"]');
    if (event.key === "Escape" && el instanceof HTMLInputElement && el === search) {
      event.preventDefault();
      if (search.value !== "") {
        search.value = "";
        exploreState = { ...exploreState, query: "" };
        if (search.dataset.role === "topbar-search" && route.kind === "explore") {
          renderMainOnly();
        } else {
          search.dispatchEvent(new Event("input", { bubbles: true }));
        }
      }
      search.blur();
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      const row = el instanceof Element ? el.closest<HTMLElement>("[data-row-href]") : null;
      if (row?.dataset.rowHref && !(el instanceof HTMLAnchorElement) && !(el instanceof HTMLButtonElement)) {
        event.preventDefault();
        navigate(row.dataset.rowHref);
        return;
      }
    }
    if (
      el instanceof HTMLElement &&
      (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName))
    )
      return;
    if (event.key === "/") {
      if (search) {
        event.preventDefault();
        search.focus();
      }
      return;
    }
    const lower = event.key.toLowerCase();
    if (lower === "t") {
      event.preventDefault();
      const nextTheme: "dark" | "light" =
        document.documentElement.dataset.theme === "light" ? "dark" : "light";
      applyTheme(nextTheme);
      for (const btn of root.querySelectorAll<HTMLButtonElement>('[data-action="toggle-theme"]')) {
        btn.textContent = nextTheme === "light" ? "☾" : "☀";
      }
      return;
    }
    if (lower === "l") {
      event.preventDefault();
      setUiLang(readUiLang() === "en" ? "vi" : "en");
      render();
      if (tour.isOpen()) tour.renderCard();
      feedbackDrawer.refresh();
    }
  };
  applyTheme(readTheme(), false);
  writeWorkspaceRole(readWorkspaceRole());
  const onChange = (event: Event): void => {
    const target = event.target;
    if (!(target instanceof HTMLSelectElement)) return;
    if (target.dataset.role === "topbar-lang") {
      setUiLang(target.value === "vi" ? "vi" : "en");
      render();
      if (tour.isOpen()) tour.renderCard();
      feedbackDrawer.refresh();
      return;
    }
    if (target.dataset.role !== "topbar-standard") return;
    exploreState = { ...exploreState, standard: target.value };
    if (route.kind === "explore") {
      renderMainOnly();
      return;
    }
    navigate("/explore");
  };

  root.addEventListener("input", onInput);
  root.addEventListener("change", onChange);
  root.addEventListener("click", onClick);
  window.addEventListener("popstate", onPopState);
  window.addEventListener("keydown", onKeyDown);
  const loadRegistry = (): void => {
    registryStatus = "loading";
    render();
    void listAllCommonsRepos({ apiBase, fallbackParts: [] }).then((result) => {
      if (disposed) return;
      if (result.source !== "live") {
        registryStatus = "error";
        registryError = result.error?.message ?? "Không thể tải danh sách kho thiết kế.";
        render();
        return;
      }
      registryStatus = "ready";
      activeParts = result.parts;
      activeCards = result.cards;
      catalogCtx.parts = result.parts;
      catalogCtx.sourceLabel = "live";
      if (route.kind === "catalog") {
        const updated = findPartBySlug(activeParts, catalogCtx.selectedPart.slug) ?? activeParts[0];
        if (updated) catalogCtx.selectedPart = updated;
      }
      render();
    });
  };
  syncRouteState(route);
  loadRegistry();

  return () => {
    disposed = true;
    verifyTokenRef.value += 1;
    clearTweakTimers();
    tour.dispose();
    feedbackDrawer.dispose();
    disposeRepoView(repoHandles);
    catalogCtx.viewport?.dispose();
    root.removeEventListener("input", onInput);
    root.removeEventListener("change", onChange);
    root.removeEventListener("click", onClick);
    window.removeEventListener("popstate", onPopState);
    window.removeEventListener("keydown", onKeyDown);
  };
}
