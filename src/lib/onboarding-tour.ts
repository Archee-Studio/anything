import { readUiLang } from "./real-media";

export const TOUR_SEEN_KEY = "archee-tour-seen-v1";
const STYLE_ID = "archee-tour-styles";
const CARD_ID = "archee-tour-card";

export interface TourStep {
  id: string;
  route: string;
  selectors: readonly string[];
  titleVi: string;
  titleEn: string;
  bodyVi: string;
  bodyEn: string;
  actionVi: string;
  actionEn: string;
}

export const TOUR_STEPS: readonly TourStep[] = [
  {
    id: "explore-search",
    route: "/explore",
    selectors: [".flagship-hero", ".topbar-search", ".explore-search"],
    titleVi: "Kho thiết kế mở & Tra đa ngôn ngữ",
    titleEn: "Open Registry & Multilingual Search",
    bodyVi:
      "Gõ bằng bất kỳ ngôn ngữ hay tiêu chuẩn nào ngay trên thanh tìm kiếm phía trên (hộp giảm tốc, gearbox, 減速機, ISO 53). Nhấn vào dự án tiêu biểu @archee/hop-giam-toc-2-cap để xem hồ sơ kỹ thuật thật.",
    bodyEn:
      "Search in any language or standard right from the top bar (gearbox, hộp giảm tốc, 減速機, ISO 53). Open the flagship project @archee/hop-giam-toc-2-cap to inspect real engineering data.",
    actionVi: "Mở trang Khám phá →",
    actionEn: "Open Explore →",
  },
  {
    id: "cad-3d-2d",
    route: "/@archee/hop-giam-toc-2-cap?tab=3d",
    selectors: [".repo-3d-stage", ".repo-tabs", "[data-role='main']"],
    titleVi: "Xem 3D lắp ráp & Bản vẽ 2D chuẩn TCVN",
    titleEn: "3D Assembly & TCVN 2D Drawings",
    bodyVi:
      "Thử trình diễn 8 bước lắp ráp vật lý dọc đúng trục (-Z, +Z, +Y) để hình dung kết cấu máy. Bạn có thể chuyển nhanh giữa bản vẽ tổng A0 và 3 bản vẽ chi tiết đi kèm.",
    bodyEn:
      "Step through the 8-stage physical assembly along true shaft axes (-Z, +Z, +Y) to grasp the drivetrain layout. Switch smoothly between the A0 assembly sheet and 3 detail drawings.",
    actionVi: "Xem 3D & 2D →",
    actionEn: "View 3D & 2D →",
  },
  {
    id: "drawing-issues",
    route: "/@archee/hop-giam-toc-2-cap?section=issues",
    selectors: [".repo-section-panel", ".repo-subnav", "[data-role='main']"],
    titleVi: "Issues cắm ghim thẳng trên bản vẽ",
    titleEn: "Drawing-Pinned Issues",
    bodyVi:
      "Thay vì nhắn tin rời rạc khó tra cứu, kỹ sư cắm ghim lỗi trực tiếp tại đúng tọa độ X/Y trên bản vẽ A0. Mỗi vấn đề đều gắn ngữ cảnh kỹ thuật rõ ràng để xử lý dứt điểm.",
    bodyEn:
      "Instead of vague chat threads, engineers pin defects directly on exact X/Y coordinates of the A0 drawing. Every issue keeps full technical context until resolved.",
    actionVi: "Mở Issues →",
    actionEn: "Open Issues →",
  },
  {
    id: "pull-requests",
    route: "/@archee/hop-giam-toc-2-cap?section=pulls",
    selectors: [".repo-section-panel", ".repo-subnav", "[data-role='main']"],
    titleVi: "Pull Request chồng hình Trước / Sau",
    titleEn: "Before / After Overlay Pull Requests",
    bodyVi:
      "Kéo thanh trượt so sánh chồng hình (7 kW và 15 kW) để thấy ngay từng thay đổi hình học. Kiểm tra bảng chênh lệch độ bền, khối lượng và chi phí trước khi duyệt gộp.",
    bodyEn:
      "Drag the split overlay slider (7 kW vs 15 kW) to spot every geometry change at a glance. Review the strength, mass, and cost delta table before approving and merging.",
    actionVi: "Mở Pull Requests →",
    actionEn: "Open Pull Requests →",
  },
  {
    id: "actions-releases",
    route: "/@archee/hop-giam-toc-2-cap?section=actions",
    selectors: [".repo-section-panel", ".repo-subnav", "[data-role='main']"],
    titleVi: "Actions tự kiểm CI & Xuất xưởng",
    titleEn: "Automated CI Actions & Releases",
    bodyVi:
      "Hệ thống tự chạy 5 bài kiểm tra phần cứng: va chạm 3D, độ bền, DFM, quy chuẩn an toàn TT 36 và xuất bản vẽ A0. Đạt hết các kiểm tra là có thể tải gói sản xuất xuống xưởng.",
    bodyEn:
      "Five automated hardware checks run on every change: 3D collision, strength, DFM, TT 36 safety compliance, and A0 export. Once green, download the workshop release bundle.",
    actionVi: "Xem Actions CI →",
    actionEn: "View Actions CI →",
  },
];

export interface OnboardingTourController {
  open: (stepIndex?: number) => void;
  close: (markSeen?: boolean) => void;
  isOpen: () => boolean;
  goToStep: (index: number, shouldNavigate?: boolean) => void;
  refreshHighlight: () => void;
  renderCard: () => void;
  dispose: () => void;
}

export interface OnboardingTourOptions {
  navigate: (path: string) => void;
  onVisibilityChange?: (isOpen: boolean) => void;
}

function hasDom(): boolean {
  return typeof document !== "undefined" && typeof window !== "undefined";
}

export function hasSeenTour(): boolean {
  if (!hasDom()) return true;
  try {
    return window.localStorage.getItem(TOUR_SEEN_KEY) === "1";
  } catch {
    return false;
  }
}

export function markTourSeen(): void {
  if (!hasDom()) return;
  try {
    window.localStorage.setItem(TOUR_SEEN_KEY, "1");
  } catch {
    /* storage unavailable */
  }
}

function escapeText(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function injectTourStyles(): void {
  if (!hasDom()) return;
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `
    .tour-trigger-btn {
      position: relative;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      white-space: nowrap;
    }
    .tour-trigger-btn .tour-dot {
      position: absolute;
      top: 4px;
      right: 4px;
      width: 7px;
      height: 7px;
      border-radius: 999px;
      background: var(--primary, #3b82f6);
      box-shadow: 0 0 0 2px var(--surface, #161b22);
      pointer-events: none;
    }
    .archee-tour-card {
      position: fixed;
      right: 18px;
      bottom: 18px;
      width: 340px;
      max-width: calc(100vw - 24px);
      z-index: 900;
      background: var(--surface, #161b22);
      color: var(--fg, #e6edf3);
      border: 1px solid var(--hair, rgba(255, 255, 255, 0.14));
      border-radius: 12px;
      box-shadow: 0 16px 40px rgba(0, 0, 0, 0.42), 0 0 0 1px rgba(255, 255, 255, 0.03) inset;
      padding: 14px 15px 13px;
      font-family: inherit;
      font-size: 13px;
      line-height: 1.48;
      animation: archeeTourIn 180ms ease-out;
    }
    [data-theme="light"] .archee-tour-card {
      background: var(--surface, #ffffff);
      color: var(--fg, #1f2328);
      border-color: var(--hair, rgba(31, 35, 40, 0.15));
      box-shadow: 0 14px 36px rgba(31, 35, 40, 0.16);
    }
    @keyframes archeeTourIn {
      from {
        opacity: 0;
        transform: translateY(10px) scale(0.985);
      }
      to {
        opacity: 1;
        transform: translateY(0) scale(1);
      }
    }
    .archee-tour-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 9px;
    }
    .archee-tour-pill {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      font-size: 11px;
      font-weight: 600;
      letter-spacing: 0.02em;
      color: var(--primary, #58a6ff);
      background: color-mix(in srgb, var(--primary, #58a6ff) 14%, transparent);
      border: 1px solid color-mix(in srgb, var(--primary, #58a6ff) 32%, transparent);
      border-radius: 999px;
      padding: 2px 9px;
    }
    .archee-tour-close {
      appearance: none;
      border: 1px solid transparent;
      background: transparent;
      color: var(--muted, #8b949e);
      width: 24px;
      height: 24px;
      border-radius: 6px;
      font-size: 17px;
      line-height: 1;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      padding: 0;
      transition: background 120ms ease, color 120ms ease;
    }
    .archee-tour-close:hover {
      background: color-mix(in srgb, var(--fg, #e6edf3) 10%, transparent);
      color: var(--fg, #e6edf3);
    }
    .archee-tour-progress {
      width: 100%;
      height: 4px;
      border-radius: 999px;
      background: color-mix(in srgb, var(--fg, #e6edf3) 10%, transparent);
      overflow: hidden;
      margin-bottom: 11px;
    }
    .archee-tour-progress-fill {
      height: 100%;
      border-radius: 999px;
      background: var(--primary, #3b82f6);
      transition: width 220ms ease;
    }
    .archee-tour-progress-fill.done {
      background: var(--success, #3fb950);
    }
    .archee-tour-title {
      margin: 0 0 6px;
      font-size: 14.5px;
      font-weight: 700;
      line-height: 1.3;
      color: var(--fg, #e6edf3);
    }
    .archee-tour-body {
      margin: 0 0 11px;
      font-size: 12.5px;
      color: var(--muted, #9ea7b3);
      line-height: 1.5;
    }
    [data-theme="light"] .archee-tour-body {
      color: var(--muted, #57606a);
    }
    .archee-tour-route-row {
      margin-bottom: 12px;
    }
    .archee-tour-go-btn {
      appearance: none;
      width: 100%;
      border: 1px solid color-mix(in srgb, var(--primary, #3b82f6) 40%, var(--hair, rgba(255,255,255,0.12)));
      background: color-mix(in srgb, var(--primary, #3b82f6) 11%, var(--bg, #0d1117));
      color: var(--primary, #58a6ff);
      border-radius: 8px;
      padding: 7px 10px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: space-between;
      transition: background 140ms ease, border-color 140ms ease;
    }
    .archee-tour-go-btn:hover {
      background: color-mix(in srgb, var(--primary, #3b82f6) 18%, var(--bg, #0d1117));
      border-color: var(--primary, #58a6ff);
    }
    [data-theme="light"] .archee-tour-go-btn {
      background: color-mix(in srgb, var(--primary, #0969da) 8%, #ffffff);
      color: var(--primary, #0969da);
    }
    .archee-tour-foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding-top: 9px;
      border-top: 1px solid var(--hair, rgba(255, 255, 255, 0.1));
    }
    .archee-tour-btn {
      appearance: none;
      border: 1px solid var(--hair, rgba(255, 255, 255, 0.16));
      background: transparent;
      color: var(--fg, #e6edf3);
      border-radius: 7px;
      padding: 6px 11px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      transition: background 120ms ease, border-color 120ms ease, opacity 120ms ease;
    }
    .archee-tour-btn:hover:not(:disabled) {
      background: color-mix(in srgb, var(--fg, #e6edf3) 8%, transparent);
    }
    .archee-tour-btn:disabled {
      opacity: 0.42;
      cursor: not-allowed;
    }
    .archee-tour-btn.primary {
      background: var(--primary, #2f81f7);
      border-color: var(--primary, #2f81f7);
      color: #ffffff;
    }
    .archee-tour-btn.primary:hover:not(:disabled) {
      filter: brightness(1.08);
    }
    .archee-tour-btn.finish {
      background: var(--success, #2da44e);
      border-color: var(--success, #2da44e);
      color: #ffffff;
    }
    .archee-tour-btn.finish:hover:not(:disabled) {
      filter: brightness(1.06);
    }
    .archee-tour-dots {
      display: inline-flex;
      align-items: center;
      gap: 5px;
    }
    .archee-tour-step-dot {
      width: 6px;
      height: 6px;
      border-radius: 999px;
      border: none;
      padding: 0;
      background: color-mix(in srgb, var(--fg, #e6edf3) 22%, transparent);
      cursor: pointer;
      transition: width 160ms ease, background 160ms ease;
    }
    .archee-tour-step-dot.active {
      width: 14px;
      background: var(--primary, #3b82f6);
    }
    .archee-tour-target-pulse {
      position: relative;
      outline: 2px solid color-mix(in srgb, var(--primary, #3b82f6) 80%, transparent) !important;
      outline-offset: 2px;
      animation: archeeTourPulse 1.9s ease-in-out infinite;
    }
    @keyframes archeeTourPulse {
      0%, 100% {
        box-shadow: 0 0 0 0 color-mix(in srgb, var(--primary, #3b82f6) 38%, transparent);
      }
      50% {
        box-shadow: 0 0 0 6px color-mix(in srgb, var(--primary, #3b82f6) 0%, transparent);
      }
    }
    @media (max-width: 520px) {
      .archee-tour-card {
        right: 12px;
        left: 12px;
        bottom: 12px;
        width: auto;
      }
    }
  `;
  document.head.appendChild(style);
}

export function createOnboardingTour(options: OnboardingTourOptions): OnboardingTourController {
  let active = false;
  let stepIndex = 0;
  let cardEl: HTMLElement | null = null;
  let highlightedEl: Element | null = null;

  const clearHighlight = (): void => {
    if (highlightedEl) {
      highlightedEl.classList.remove("archee-tour-target-pulse");
      highlightedEl = null;
    }
  };

  const refreshHighlight = (): void => {
    clearHighlight();
    if (!hasDom() || !active) return;
    const step = TOUR_STEPS[stepIndex];
    if (!step) return;
    for (const selector of step.selectors) {
      const candidate = document.querySelector(selector);
      if (candidate) {
        highlightedEl = candidate;
        candidate.classList.add("archee-tour-target-pulse");
        break;
      }
    }
  };

  const renderCard = (): void => {
    if (!hasDom()) return;
    if (!active) {
      cardEl?.remove();
      cardEl = null;
      clearHighlight();
      return;
    }
    injectTourStyles();
    const step = TOUR_STEPS[stepIndex] ?? TOUR_STEPS[0];
    if (!step) return;
    const total = TOUR_STEPS.length;
    const en = readUiLang() === "en";
    const isFirst = stepIndex === 0;
    const isLast = stepIndex === total - 1;
    const pct = Math.round(((stepIndex + 1) / total) * 100);

    if (!cardEl) {
      cardEl = document.createElement("aside");
      cardEl.id = CARD_ID;
      cardEl.className = "archee-tour-card";
      cardEl.setAttribute("role", "dialog");
      cardEl.setAttribute("aria-live", "polite");
      cardEl.setAttribute("aria-modal", "false");
      cardEl.addEventListener("click", onCardClick);
      document.body.appendChild(cardEl);
    }

    cardEl.setAttribute("aria-label", en ? `Quick Tour step ${stepIndex + 1} of ${total}` : `Hướng dẫn nhanh bước ${stepIndex + 1}/${total}`);

    const dotsHtml = TOUR_STEPS.map((_, idx) => {
      const on = idx === stepIndex;
      return `<button type="button" class="archee-tour-step-dot${on ? " active" : ""}" data-tour-dot="${idx}" aria-label="${en ? `Go to step ${idx + 1}` : `Tới bước ${idx + 1}`}" ${on ? 'aria-current="step"' : ""}></button>`;
    }).join("");

    cardEl.innerHTML = `
      <div class="archee-tour-head">
        <span class="archee-tour-pill">${en ? `Step ${stepIndex + 1}/${total}` : `Bước ${stepIndex + 1}/${total}`}</span>
        <button type="button" class="archee-tour-close" data-tour-action="close" aria-label="${en ? "Close tour (Esc)" : "Đóng hướng dẫn (Esc)"}" title="${en ? "Close (Esc)" : "Đóng (Esc)"}">×</button>
      </div>
      <div class="archee-tour-progress" aria-hidden="true">
        <div class="archee-tour-progress-fill${isLast ? " done" : ""}" style="width:${pct}%"></div>
      </div>
      <h3 class="archee-tour-title">${escapeText(en ? step.titleEn : step.titleVi)}</h3>
      <p class="archee-tour-body">${escapeText(en ? step.bodyEn : step.bodyVi)}</p>
      <div class="archee-tour-route-row">
        <button type="button" class="archee-tour-go-btn" data-tour-action="go-route">
          <span>${en ? "Go to this step" : "Đi tới bước này"}</span>
          <span aria-hidden="true">${escapeText(en ? step.actionEn : step.actionVi)}</span>
        </button>
      </div>
      <div class="archee-tour-foot">
        <button type="button" class="archee-tour-btn" data-tour-action="prev" ${isFirst ? "disabled" : ""}>${en ? "← Back" : "← Quay lại"}</button>
        <div class="archee-tour-dots" role="tablist" aria-label="${en ? "Tour steps" : "Các bước hướng dẫn"}">${dotsHtml}</div>
        <button type="button" class="archee-tour-btn ${isLast ? "finish" : "primary"}" data-tour-action="${isLast ? "finish" : "next"}">${isLast ? (en ? "Finish" : "Hoàn tất") : (en ? "Next →" : "Tiếp theo →")}</button>
      </div>
    `;
    refreshHighlight();
  };

  const close = (markSeen = true): void => {
    if (markSeen) markTourSeen();
    active = false;
    renderCard();
    options.onVisibilityChange?.(false);
  };

  const goToStep = (index: number, shouldNavigate = false): void => {
    const clamped = Math.max(0, Math.min(TOUR_STEPS.length - 1, index));
    stepIndex = clamped;
    const step = TOUR_STEPS[clamped];
    if (shouldNavigate && step) {
      options.navigate(step.route);
    }
    renderCard();
  };

  const open = (initialStep = 0): void => {
    active = true;
    stepIndex = Math.max(0, Math.min(TOUR_STEPS.length - 1, initialStep));
    renderCard();
    options.onVisibilityChange?.(true);
  };

  const onCardClick = (event: MouseEvent): void => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const dotBtn = target.closest<HTMLButtonElement>("[data-tour-dot]");
    if (dotBtn) {
      const idx = Number(dotBtn.dataset.tourDot);
      if (Number.isFinite(idx)) goToStep(idx, false);
      return;
    }
    const actionBtn = target.closest<HTMLButtonElement>("[data-tour-action]");
    const action = actionBtn?.dataset.tourAction;
    if (!action) return;
    if (action === "close" || action === "finish") {
      close(true);
      return;
    }
    if (action === "prev") {
      goToStep(stepIndex - 1, false);
      return;
    }
    if (action === "next") {
      goToStep(stepIndex + 1, false);
      return;
    }
    if (action === "go-route") {
      const step = TOUR_STEPS[stepIndex];
      if (step) {
        options.navigate(step.route);
        refreshHighlight();
      }
    }
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (!active) return;
    if (event.key === "Escape") {
      event.preventDefault();
      close(true);
    }
  };

  if (hasDom()) {
    injectTourStyles();
    window.addEventListener("keydown", onKeyDown);
  }

  return {
    open,
    close,
    isOpen: () => active,
    goToStep,
    refreshHighlight,
    renderCard,
    dispose: () => {
      active = false;
      clearHighlight();
      if (cardEl) {
        cardEl.removeEventListener("click", onCardClick);
        cardEl.remove();
        cardEl = null;
      }
      if (hasDom()) {
        window.removeEventListener("keydown", onKeyDown);
      }
    },
  };
}
