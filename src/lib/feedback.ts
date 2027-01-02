import "../views/feedback.css";
import { escapeHtml } from "./html";
import { readUiLang, type UiLang } from "./real-media";

export type FeedbackProduct = "anything" | "studio" | "simulation" | "standards";
export type FeedbackKind = "feature" | "bug" | "standard" | "ux";
export type FeedbackStatus = "under_review" | "planned" | "in_progress" | "shipped";

export interface FeedbackDrawerController {
  open(contextLabel?: string): void;
  close(): void;
  isOpen(): boolean;
  refresh(): void;
  dispose(): void;
}

interface FeedbackComment {
  id: string;
  author: string;
  isTeam?: boolean;
  body: string;
  createdAt: string;
}

interface StoredFeedbackItem {
  id: string;
  product: FeedbackProduct;
  kind: FeedbackKind;
  status: FeedbackStatus;
  title: string;
  summary: string;
  contextLabel?: string;
  baseVotes: number;
  createdAt: string;
}

interface SeedFeedbackItem {
  id: string;
  product: FeedbackProduct;
  kind: FeedbackKind;
  status: FeedbackStatus;
  title: Record<UiLang, string>;
  summary: Record<UiLang, string>;
  baseVotes: number;
  createdAt: string;
  comments: Array<{
    id: string;
    author: string;
    isTeam?: boolean;
    body: Record<UiLang, string>;
    createdAt: string;
  }>;
}

interface FeedbackStoreState {
  customItems: StoredFeedbackItem[];
  votedIds: Record<string, boolean>;
  addedComments: Record<string, FeedbackComment[]>;
}

interface DisplayFeedbackItem {
  id: string;
  product: FeedbackProduct;
  kind: FeedbackKind;
  status: FeedbackStatus;
  title: string;
  summary: string;
  contextLabel?: string;
  votes: number;
  voted: boolean;
  createdAt: string;
  comments: FeedbackComment[];
}

type SortMode = "votes" | "newest";
type ProductFilter = "all" | FeedbackProduct;
type StatusFilter = "all" | FeedbackStatus;

const STORAGE_KEY = "archee-anything-feedback-v1";

const SEED_ITEMS: readonly SeedFeedbackItem[] = [
  {
    id: "seed-tcvn-gdt-autodims",
    product: "studio",
    kind: "standard",
    status: "in_progress",
    title: {
      en: "Auto-dimension TCVN 7583 & GD&T tolerance stack-up on 2D detail sheets",
      vi: "Tự động ghi kích thước TCVN 7583 & chuỗi dung sai GD&T trên bản vẽ chi tiết 2D",
    },
    summary: {
      en: "Automatically place ISO/TCVN datum frames, hole-shaft fits (H7/k6), and worst-case stack-up notes on exported A0–A3 sheets.",
      vi: "Tự động đặt chuẩn GD&T, lắp ghép lỗ-trục (H7/k6) và ghi chú cộng dung sai trên bản vẽ xuất A0–A3.",
    },
    baseVotes: 84,
    createdAt: "2026-12-22T09:15:00Z",
    comments: [
      {
        id: "c-tcvn-1",
        author: "Archee Team",
        isTeam: true,
        body: {
          en: "In active development — datum A/B/C auto-placement and ISO 286 H7/k6 callouts are wired in our internal 2D engine.",
          vi: "Đang phát triển tích cực — tự động đặt chuẩn A/B/C và ghi chú lắp ghép ISO 286 H7/k6 đã hoạt động trên lõi 2D nội bộ.",
        },
        createdAt: "2026-12-27T08:00:00Z",
      },
      {
        id: "c-tcvn-2",
        author: "Minh Khoa · ME Lab",
        body: {
          en: "Please also support runout and concentricity symbols for two-stage coaxial gearbox bearing seats.",
          vi: "Mong hỗ trợ thêm ký hiệu độ đảo và độ đồng tâm cho gối đỡ ổ lăn hộp giảm tốc đồng trục 2 cấp.",
        },
        createdAt: "2026-12-28T14:20:00Z",
      },
    ],
  },
  {
    id: "seed-3d-measure-bom-link",
    product: "anything",
    kind: "feature",
    status: "planned",
    title: {
      en: "Interactive 3D Measure Tool (Point-to-Point, Bore Ø, Center Distance) + BOM ↔ 3D Click Highlight",
      vi: "Công cụ đo 3D tương tác (Điểm-Điểm, Ø Lỗ, Khoảng cách trục) + Đồng bộ click BOM ↔ 3D",
    },
    summary: {
      en: "Snap measurements directly onto cylindrical bores and planar faces, and highlight matching solids when clicking any BOM row.",
      vi: "Bắt điểm đo trực tiếp trên mặt trụ và mặt phẳng, đồng thời tô sáng đúng chi tiết 3D khi click dòng BOM.",
    },
    baseVotes: 67,
    createdAt: "2026-12-19T11:30:00Z",
    comments: [
      {
        id: "c-meas-1",
        author: "Hữu Đức · Mechanical Lead",
        body: {
          en: "Center-to-center distance between bearing bores is the first thing we verify during assembly review.",
          vi: "Khoảng cách tâm giữa các lỗ ổ lăn là thứ đầu tiên chúng tôi kiểm tra khi duyệt lắp ráp.",
        },
        createdAt: "2026-12-21T07:45:00Z",
      },
      {
        id: "c-meas-2",
        author: "Lan Anh · QC",
        body: {
          en: "Two-way BOM ↔ 3D highlight would cut our incoming inspection time in half.",
          vi: "Đồng bộ hai chiều BOM ↔ 3D sẽ giúp giảm một nửa thời gian đối chiếu kiểm tra.",
        },
        createdAt: "2026-12-25T16:10:00Z",
      },
    ],
  },
  {
    id: "seed-control-step-response",
    product: "simulation",
    kind: "feature",
    status: "shipped",
    title: {
      en: "Control & Plant Step-Response Simulator (MATLAB / Simulink PID + Disturbance)",
      vi: "Mô phỏng đáp ứng nấc Hệ điều khiển & Đối tượng (MATLAB / Simulink PID + Nhiễu)",
    },
    summary: {
      en: "Interactive closed-loop PID tuning with live rise time, overshoot, settling time, and step load disturbance injection.",
      vi: "Tinh chỉnh PID vòng kín trực quan với thời gian lên, độ vọt lố, thời gian xác lập và nhiễu tải tức thời.",
    },
    baseVotes: 59,
    createdAt: "2026-12-11T10:00:00Z",
    comments: [
      {
        id: "c-sim-1",
        author: "Archee Team",
        isTeam: true,
        body: {
          en: "Shipped in v1.2! Open Simulation & MATLAB to tune PID gains, inspect disturbance rejection, and export parameters.",
          vi: "Đã phát hành trong v1.2! Mở mục Mô phỏng & MATLAB để chỉnh thông số PID, xem khử nhiễu và xuất cấu hình.",
        },
        createdAt: "2026-12-29T10:30:00Z",
      },
    ],
  },
  {
    id: "seed-github-robotics-sync",
    product: "standards",
    kind: "feature",
    status: "shipped",
    title: {
      en: "2-Way GitHub Sync for Robotics Repos (URDF + ROS2 + STEP → Archee Tabs)",
      vi: "Đồng bộ GitHub 2 chiều cho repo Robotics (URDF + ROS2 + STEP → Thẻ Archee)",
    },
    summary: {
      en: "Mirror robot repositories directly into structured Archee tabs with synchronized kinematics, BOM, and STEP assets.",
      vi: "Liên kết trực tiếp repo robot vào các thẻ Archee có cấu trúc với dữ liệu động học, BOM và tệp STEP đồng bộ.",
    },
    baseVotes: 52,
    createdAt: "2026-12-09T15:00:00Z",
    comments: [
      {
        id: "c-gh-1",
        author: "Archee Team",
        isTeam: true,
        body: {
          en: "Shipped in v1.2! Connect a GitHub repo from the workspace import bar to auto-populate URDF, ROS2, and STEP tabs.",
          vi: "Đã phát hành trong v1.2! Kết nối repo GitHub từ thanh nhập liệu để tự động tạo thẻ URDF, ROS2 và STEP.",
        },
        createdAt: "2026-12-29T11:15:00Z",
      },
    ],
  },
  {
    id: "seed-solidworks-inventor-export",
    product: "studio",
    kind: "feature",
    status: "under_review",
    title: {
      en: "Export SolidWorks (.SLDPRT) & Autodesk Inventor (.IPT) native feature tree",
      vi: "Xuất cây thiết kế gốc SolidWorks (.SLDPRT) & Autodesk Inventor (.IPT)",
    },
    summary: {
      en: "Preserve parametric sketches, extrudes, fillets, and hole-wizard features instead of exporting only neutral B-Rep STEP solids.",
      vi: "Giữ nguyên phác thảo tham số, lệnh đùn, bo góc và lỗ ren thay vì chỉ xuất khối đặc STEP trung tính.",
    },
    baseVotes: 46,
    createdAt: "2026-12-16T13:20:00Z",
    comments: [
      {
        id: "c-cad-1",
        author: "Quốc Bảo · Tooling Eng.",
        body: {
          en: "Even a macro script / neutral feature JSON importer for SolidWorks would be huge for mold shops.",
          vi: "Ngay cả macro hoặc tệp JSON cây lệnh để nhập vào SolidWorks cũng đã cực kỳ hữu ích cho xưởng khuôn.",
        },
        createdAt: "2026-12-20T09:05:00Z",
      },
    ],
  },
  {
    id: "seed-vn-workshop-quote-api",
    product: "standards",
    kind: "standard",
    status: "planned",
    title: {
      en: "Local Vietnam CNC / Sand-Casting Workshop Quote API (Thủ Đức · VSIP · Đồng Nai)",
      vi: "API báo giá xưởng gia công CNC / Đúc cát tại Việt Nam (Thủ Đức · VSIP · Đồng Nai)",
    },
    summary: {
      en: "Estimate unit cost and lead time directly from BOM steel/aluminum grades, tolerance class, and regional shop rates.",
      vi: "Ước tính đơn giá và thời gian giao hàng trực tiếp từ mác thép/nhôm trong BOM, cấp dung sai và giá xưởng khu vực.",
    },
    baseVotes: 38,
    createdAt: "2026-12-14T08:40:00Z",
    comments: [
      {
        id: "c-shop-1",
        author: "Trọng Nghĩa · VSIP 2",
        body: {
          en: "Having C45 / 40Cr / Al6061 reference pricing and heat-treat surcharges in VND saves hours on student & SME quotes.",
          vi: "Có giá tham khảo C45 / 40Cr / Al6061 và phụ phí nhiệt luyện theo VNĐ giúp tiết kiệm hàng giờ khi lập dự toán.",
        },
        createdAt: "2026-12-18T17:30:00Z",
      },
    ],
  },
];

const PRODUCT_ORDER: readonly FeedbackProduct[] = [
  "anything",
  "studio",
  "simulation",
  "standards",
];

const COPY = {
  en: {
    drawerTitle: "Product Feedback",
    drawerSub: "Tell Archee what to build or fix next.",
    fullBoard: "Full Board ↗",
    closeLabel: "Close feedback drawer",
    eyebrow: "Archee Roadmap & Intake",
    pageTitle: "Feedback & Feature Requests",
    pageDesc:
      "Share ideas, standards requests, or bug reports across Archee Anything, Archee Studio, Simulation & MATLAB, and Standards & Shop.",
    statRequests: "requests",
    statShipped: "shipped",
    statVotes: "votes",
    composerToggle: "Submit Idea / Report Bug",
    composerHintOpen: "Hide form",
    composerHintClosed: "Expand",
    targetLabel: "Product Target",
    categoryLabel: "Category",
    titleLabel: "Title",
    titlePlaceholder: "Short, specific summary (e.g. Support DIN 6885 keyway tolerances)",
    descLabel: "Description",
    descPlaceholder: "What workflow does this unlock or what broke? Include steps or standard codes if relevant.",
    autoCtxLabel: "Attach current page context:",
    submitBtn: "Submit Request",
    cancelBtn: "Cancel",
    validationTitle: "Please enter a title (at least 4 characters).",
    bannerSubmitted: "Thanks! Your request was added with ▲ 1 vote and marked Under Review.",
    allChip: "All",
    allStatus: "All Status",
    sortVotes: "Top Voted",
    sortNewest: "Newest",
    showing: "showing",
    empty: "No requests match these filters yet. Try clearing a filter or submit a new idea above.",
    upvoteAria: "Toggle upvote",
    commentsAria: "Toggle comments",
    teamBadge: "Archee Team",
    authorPlaceholder: "Author (Engineer)",
    commentPlaceholder: "Add a technical note, use case, or vote context…",
    postBtn: "Post",
    defaultAuthor: "Engineer",
    products: {
      anything: "Archee Anything",
      studio: "Archee Studio",
      simulation: "Simulation & MATLAB",
      standards: "Standards & Shop",
    } as Record<FeedbackProduct, string>,
    kinds: {
      feature: "Feature Request",
      bug: "Bug Report",
      standard: "Standard / Library",
      ux: "UX",
    } as Record<FeedbackKind, string>,
    statuses: {
      under_review: "Under Review",
      planned: "Planned",
      in_progress: "In Progress",
      shipped: "Shipped",
    } as Record<FeedbackStatus, string>,
  },
  vi: {
    drawerTitle: "Góp ý sản phẩm",
    drawerSub: "Cho Archee biết tính năng hoặc lỗi cần xử lý tiếp theo.",
    fullBoard: "Mở trang đầy đủ ↗",
    closeLabel: "Đóng bảng góp ý",
    eyebrow: "Lộ trình & Tiếp nhận Archee",
    pageTitle: "Góp ý & Đề xuất tính năng",
    pageDesc:
      "Gửi ý tưởng, yêu cầu tiêu chuẩn hoặc báo lỗi cho Archee Anything, Archee Studio, Mô phỏng & MATLAB, và Tiêu chuẩn & Xưởng.",
    statRequests: "đề xuất",
    statShipped: "đã phát hành",
    statVotes: "bình chọn",
    composerToggle: "Gửi ý tưởng / Báo lỗi",
    composerHintOpen: "Thu gọn",
    composerHintClosed: "Mở form",
    targetLabel: "Phân hệ",
    categoryLabel: "Loại yêu cầu",
    titleLabel: "Tiêu đề",
    titlePlaceholder: "Tóm tắt ngắn gọn (vd: Hỗ trợ dung sai rãnh then DIN 6885)",
    descLabel: "Mô tả chi tiết",
    descPlaceholder: "Tình huống sử dụng là gì hoặc lỗi xảy ra như thế nào? Kèm mã tiêu chuẩn nếu có.",
    autoCtxLabel: "Đính kèm ngữ cảnh trang hiện tại:",
    submitBtn: "Gửi đề xuất",
    cancelBtn: "Hủy",
    validationTitle: "Vui lòng nhập tiêu đề (tối thiểu 4 ký tự).",
    bannerSubmitted: "Đã ghi nhận! Đề xuất mới đã lên đầu danh sách với ▲ 1 bình chọn (Đang xem xét).",
    allChip: "Tất cả",
    allStatus: "Mọi trạng thái",
    sortVotes: "Nhiều vote nhất",
    sortNewest: "Mới nhất",
    showing: "hiển thị",
    empty: "Chưa có đề xuất nào khớp bộ lọc. Hãy thử bỏ lọc hoặc gửi ý tưởng mới ở trên.",
    upvoteAria: "Bình chọn",
    commentsAria: "Mở/đóng bình luận",
    teamBadge: "Archee Team",
    authorPlaceholder: "Tên (Engineer)",
    commentPlaceholder: "Thêm ghi chú kỹ thuật, ca sử dụng hoặc góp ý…",
    postBtn: "Đăng",
    defaultAuthor: "Engineer",
    products: {
      anything: "Archee Anything",
      studio: "Archee Studio",
      simulation: "Mô phỏng & MATLAB",
      standards: "Tiêu chuẩn & Xưởng",
    } as Record<FeedbackProduct, string>,
    kinds: {
      feature: "Tính năng mới",
      bug: "Báo lỗi",
      standard: "Tiêu chuẩn / Thư viện",
      ux: "Trải nghiệm UX",
    } as Record<FeedbackKind, string>,
    statuses: {
      under_review: "Đang xem xét",
      planned: "Đã lên kế hoạch",
      in_progress: "Đang phát triển",
      shipped: "Đã phát hành",
    } as Record<FeedbackStatus, string>,
  },
} as const;

const activeListeners = new Map<() => void, HTMLElement>();

function notifyAllViews(): void {
  for (const [fn, el] of activeListeners) {
    if (typeof document !== "undefined" && document.body && !el.isConnected && !el.closest(".afb-drawer")) {
      activeListeners.delete(fn);
      continue;
    }
    try {
      fn();
    } catch {
      // ignore detached view errors
    }
  }
}

function safeReadStore(): FeedbackStoreState {
  const empty: FeedbackStoreState = {
    customItems: [],
    votedIds: {},
    addedComments: {},
  };
  try {
    if (typeof window === "undefined" || !window.localStorage) return empty;
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<FeedbackStoreState>;
    return {
      customItems: Array.isArray(parsed.customItems) ? parsed.customItems : [],
      votedIds:
        parsed.votedIds && typeof parsed.votedIds === "object"
          ? parsed.votedIds
          : {},
      addedComments:
        parsed.addedComments && typeof parsed.addedComments === "object"
          ? parsed.addedComments
          : {},
    };
  } catch {
    return empty;
  }
}

function safeWriteStore(state: FeedbackStoreState): void {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota / privacy errors
  }
}

function getLang(): UiLang {
  try {
    return readUiLang() === "vi" ? "vi" : "en";
  } catch {
    return "en";
  }
}

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

function buildDisplayItems(store: FeedbackStoreState, lang: UiLang): DisplayFeedbackItem[] {
  const custom: DisplayFeedbackItem[] = store.customItems.map((item) => {
    const voted = Boolean(store.votedIds[item.id]);
    const rawExtra = store.addedComments[item.id];
    const extraComments: FeedbackComment[] = Array.isArray(rawExtra) ? rawExtra : [];
    return {
      id: item.id,
      product: item.product,
      kind: item.kind,
      status: item.status,
      title: item.title,
      summary: item.summary,
      contextLabel: item.contextLabel,
      votes: item.baseVotes + (voted ? 1 : 0),
      voted,
      createdAt: item.createdAt,
      comments: extraComments,
    };
  });

  const seeded: DisplayFeedbackItem[] = SEED_ITEMS.map((item) => {
    const voted = Boolean(store.votedIds[item.id]);
    const seedComments: FeedbackComment[] = item.comments.map((c) => ({
      id: c.id,
      author: c.author,
      isTeam: c.isTeam,
      body: c.body[lang],
      createdAt: c.createdAt,
    }));
    const rawExtra = store.addedComments[item.id];
    const extraComments: FeedbackComment[] = Array.isArray(rawExtra) ? rawExtra : [];
    return {
      id: item.id,
      product: item.product,
      kind: item.kind,
      status: item.status,
      title: item.title[lang],
      summary: item.summary[lang],
      votes: item.baseVotes + (voted ? 1 : 0),
      voted,
      createdAt: item.createdAt,
      comments: [...seedComments, ...extraComments],
    };
  });

  return [...custom, ...seeded];
}

function safeContextLabel(fn: () => string, override?: string): string {
  if (override && override.trim()) return override.trim();
  try {
    return (fn() || "").trim();
  } catch {
    return "";
  }
}

interface BoardController {
  render(): void;
  setContextOverride(label?: string): void;
  dispose(): void;
}

function mountFeedbackBoard(
  mountEl: HTMLElement,
  opts: {
    getContextLabel: () => string;
    contextOverride?: string;
    onStatsChange?: (stats: { total: number; shipped: number; votes: number }) => void;
  },
): BoardController {
  let productFilter: ProductFilter = "all";
  let statusFilter: StatusFilter = "all";
  let sortMode: SortMode = "votes";
  let composerOpen = false;
  let draftProduct: FeedbackProduct = "anything";
  let draftKind: FeedbackKind = "feature";
  let draftTitle = "";
  let draftDesc = "";
  let attachContext = true;
  let validationError = "";
  let bannerText = "";
  let contextOverride = opts.contextOverride;
  const openThreads = new Set<string>();
  const draftCommentAuthor = new Map<string, string>();
  const draftCommentBody = new Map<string, string>();

  const render = () => {
    const lang = getLang();
    const t = COPY[lang];
    const store = safeReadStore();
    const allItems = buildDisplayItems(store, lang);
    const currentCtx = safeContextLabel(opts.getContextLabel, contextOverride);

    if (opts.onStatsChange) {
      const shippedCount = allItems.filter((x) => x.status === "shipped").length;
      const totalVotes = allItems.reduce((sum, x) => sum + x.votes, 0);
      opts.onStatsChange({ total: allItems.length, shipped: shippedCount, votes: totalVotes });
    }

    const filtered = allItems
      .filter((item) => productFilter === "all" || item.product === productFilter)
      .filter((item) => statusFilter === "all" || item.status === statusFilter)
      .sort((a, b) => {
        if (sortMode === "newest") {
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        }
        if (b.votes !== a.votes) return b.votes - a.votes;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });

    const bannerHtml = bannerText
      ? `<div class="afb-banner" role="status">
           <span>${escapeHtml(bannerText)}</span>
           <button type="button" class="afb-banner-close" data-afb-action="dismiss-banner" aria-label="Dismiss">✕</button>
         </div>`
      : "";

    const targetPillsHtml = PRODUCT_ORDER.map(
      (prod) =>
        `<button type="button" class="afb-pill-btn ${draftProduct === prod ? "is-active" : ""}" data-afb-draft-product="${prod}">${escapeHtml(t.products[prod])}</button>`,
    ).join("");

    const kindOptionsHtml = (["feature", "bug", "standard", "ux"] as const)
      .map(
        (k) =>
          `<option value="${k}" ${draftKind === k ? "selected" : ""}>${escapeHtml(t.kinds[k])}</option>`,
      )
      .join("");

    const composerHtml = `
      <div class="afb-composer-wrap ${composerOpen ? "is-expanded" : ""}">
        <button type="button" class="afb-composer-trigger" data-afb-action="toggle-composer" aria-expanded="${composerOpen}">
          <span class="afb-composer-trigger-left">
            <span class="afb-plus-badge" aria-hidden="true">${composerOpen ? "−" : "+"}</span>
            <span>${escapeHtml(t.composerToggle)}</span>
          </span>
          <span class="afb-composer-hint">${escapeHtml(composerOpen ? t.composerHintOpen : t.composerHintClosed)}</span>
        </button>
        ${
          composerOpen
            ? `<form class="afb-composer-form" data-afb-form="submit-item" novalidate>
                 <div class="afb-field-top">
                   <label class="afb-field-label">${escapeHtml(t.targetLabel)}</label>
                   <div class="afb-pill-row">${targetPillsHtml}</div>
                 </div>
                 <div class="afb-form-grid">
                   <div>
                     <label class="afb-field-label" for="afb-title-input">${escapeHtml(t.titleLabel)}</label>
                     <input id="afb-title-input" class="afb-input" data-afb-input="title" type="text" maxlength="160" placeholder="${escapeHtml(t.titlePlaceholder)}" value="${escapeHtml(draftTitle)}" />
                   </div>
                   <div>
                     <label class="afb-field-label" for="afb-kind-select">${escapeHtml(t.categoryLabel)}</label>
                     <select id="afb-kind-select" class="afb-select" data-afb-input="kind">${kindOptionsHtml}</select>
                   </div>
                 </div>
                 <div>
                   <label class="afb-field-label" for="afb-desc-input">${escapeHtml(t.descLabel)}</label>
                   <textarea id="afb-desc-input" class="afb-textarea" data-afb-input="desc" maxlength="1200" placeholder="${escapeHtml(t.descPlaceholder)}">${escapeHtml(draftDesc)}</textarea>
                 </div>
                 ${validationError ? `<p class="afb-error-inline" role="alert">${escapeHtml(validationError)}</p>` : ""}
                 <div class="afb-composer-foot">
                   ${
                     currentCtx
                       ? `<label class="afb-ctx-check">
                            <input type="checkbox" data-afb-input="attach-ctx" ${attachContext ? "checked" : ""} />
                            <span>${escapeHtml(t.autoCtxLabel)}</span>
                            <code class="afb-ctx-code" title="${escapeHtml(currentCtx)}">${escapeHtml(currentCtx)}</code>
                          </label>`
                       : `<span></span>`
                   }
                   <div class="afb-btn-row">
                     <button type="button" class="afb-btn-ghost" data-afb-action="cancel-composer">${escapeHtml(t.cancelBtn)}</button>
                     <button type="submit" class="afb-btn-primary">${escapeHtml(t.submitBtn)}</button>
                   </div>
                 </div>
               </form>`
            : ""
        }
      </div>
    `;

    const filterChipsHtml = [
      `<button type="button" class="afb-chip ${productFilter === "all" ? "is-active" : ""}" data-afb-filter-product="all">${escapeHtml(t.allChip)}</button>`,
      ...PRODUCT_ORDER.map(
        (prod) =>
          `<button type="button" class="afb-chip ${productFilter === prod ? "is-active" : ""}" data-afb-filter-product="${prod}">${escapeHtml(t.products[prod])}</button>`,
      ),
    ].join("");

    const statusOptionsHtml = [
      `<option value="all" ${statusFilter === "all" ? "selected" : ""}>${escapeHtml(t.allStatus)}</option>`,
      ...(["under_review", "planned", "in_progress", "shipped"] as const).map(
        (st) =>
          `<option value="${st}" ${statusFilter === st ? "selected" : ""}>${escapeHtml(t.statuses[st])}</option>`,
      ),
    ].join("");

    const filtersHtml = `
      <div class="afb-filters">
        <div class="afb-filter-chips" role="tablist" aria-label="Product Filter">${filterChipsHtml}</div>
        <div class="afb-filter-selects">
          <div class="afb-select-group">
            <select class="afb-select afb-select-sm" data-afb-filter="status" aria-label="Status Filter">${statusOptionsHtml}</select>
            <select class="afb-select afb-select-sm" data-afb-filter="sort" aria-label="Sort Order">
              <option value="votes" ${sortMode === "votes" ? "selected" : ""}>${escapeHtml(t.sortVotes)}</option>
              <option value="newest" ${sortMode === "newest" ? "selected" : ""}>${escapeHtml(t.sortNewest)}</option>
            </select>
          </div>
          <span class="afb-result-count">${filtered.length} ${escapeHtml(t.showing)}</span>
        </div>
      </div>
    `;

    const cardsHtml = filtered.length
      ? filtered
          .map((item) => {
            const isOpen = openThreads.has(item.id);
            const authorVal = draftCommentAuthor.get(item.id) ?? "";
            const bodyVal = draftCommentBody.get(item.id) ?? "";
            const threadHtml = isOpen
              ? `<div class="afb-thread">
                   ${item.comments
                     .map(
                       (c) => `<div class="afb-comment ${c.isTeam ? "is-team" : ""}">
                                 <div class="afb-comment-head">
                                   <span class="afb-comment-author">${escapeHtml(c.author)}</span>
                                   ${c.isTeam ? `<span class="afb-team-badge">${escapeHtml(t.teamBadge)}</span>` : ""}
                                   <span class="afb-comment-date">${escapeHtml(formatShortDate(c.createdAt))}</span>
                                 </div>
                                 <p class="afb-comment-body">${escapeHtml(c.body)}</p>
                               </div>`,
                     )
                     .join("")}
                   <form class="afb-comment-form" data-afb-form="submit-comment" data-afb-id="${escapeHtml(item.id)}">
                     <input class="afb-input afb-comment-input" data-afb-comment-author="${escapeHtml(item.id)}" type="text" maxlength="60" placeholder="${escapeHtml(t.authorPlaceholder)}" value="${escapeHtml(authorVal)}" />
                     <input class="afb-input afb-comment-input" data-afb-comment-body="${escapeHtml(item.id)}" type="text" maxlength="600" placeholder="${escapeHtml(t.commentPlaceholder)}" value="${escapeHtml(bodyVal)}" required />
                     <button type="submit" class="afb-btn-primary">${escapeHtml(t.postBtn)}</button>
                   </form>
                 </div>`
              : "";

            return `<article class="afb-card" data-afb-item="${escapeHtml(item.id)}">
              <button type="button" class="afb-vote ${item.voted ? "is-voted" : ""}" data-afb-action="toggle-vote" data-afb-id="${escapeHtml(item.id)}" aria-pressed="${item.voted}" aria-label="${escapeHtml(t.upvoteAria)}">
                <span class="afb-vote-arrow" aria-hidden="true">▲</span>
                <span class="afb-vote-count">${item.votes}</span>
              </button>
              <div class="afb-card-main">
                <h3 class="afb-card-title">${escapeHtml(item.title)}</h3>
                ${item.summary ? `<p class="afb-card-summary">${escapeHtml(item.summary)}</p>` : ""}
                <div class="afb-meta-row">
                  <span class="afb-tag">${escapeHtml(t.products[item.product])}</span>
                  <span class="afb-status afb-status-${item.status}">${escapeHtml(t.statuses[item.status])}</span>
                  <span class="afb-tag afb-tag-kind">${escapeHtml(t.kinds[item.kind])}</span>
                  ${item.contextLabel ? `<span class="afb-tag afb-tag-ctx" title="${escapeHtml(item.contextLabel)}">@ ${escapeHtml(item.contextLabel)}</span>` : ""}
                  <button type="button" class="afb-comment-toggle ${isOpen ? "is-open" : ""}" data-afb-action="toggle-thread" data-afb-id="${escapeHtml(item.id)}" aria-expanded="${isOpen}" aria-label="${escapeHtml(t.commentsAria)}">
                    <span aria-hidden="true">💬</span>
                    <span>${item.comments.length}</span>
                  </button>
                </div>
                ${threadHtml}
              </div>
            </article>`;
          })
          .join("")
      : `<div class="afb-empty">${escapeHtml(t.empty)}</div>`;

    mountEl.innerHTML = `<div class="afb-board">${bannerHtml}${composerHtml}${filtersHtml}<div class="afb-list">${cardsHtml}</div></div>`;
  };

  const onClick = (ev: MouseEvent) => {
    const target = ev.target as HTMLElement | null;
    if (!target) return;

    const btn = target.closest<HTMLElement>(
      "[data-afb-action],[data-afb-draft-product],[data-afb-filter-product]",
    );
    if (!btn || !mountEl.contains(btn)) return;

    const draftProd = btn.getAttribute("data-afb-draft-product") as FeedbackProduct | null;
    if (draftProd) {
      draftProduct = draftProd;
      render();
      return;
    }

    const filterProd = btn.getAttribute("data-afb-filter-product") as ProductFilter | null;
    if (filterProd) {
      productFilter = filterProd;
      render();
      return;
    }

    const action = btn.getAttribute("data-afb-action");
    const id = btn.getAttribute("data-afb-id") ?? "";

    if (action === "toggle-composer") {
      composerOpen = !composerOpen;
      validationError = "";
      render();
      if (composerOpen) {
        mountEl.querySelector<HTMLInputElement>("[data-afb-input='title']")?.focus();
      }
      return;
    }

    if (action === "cancel-composer") {
      composerOpen = false;
      validationError = "";
      render();
      return;
    }

    if (action === "dismiss-banner") {
      bannerText = "";
      render();
      return;
    }

    if (action === "toggle-vote" && id) {
      const store = safeReadStore();
      if (store.votedIds[id]) {
        delete store.votedIds[id];
      } else {
        store.votedIds[id] = true;
      }
      safeWriteStore(store);
      notifyAllViews();
      return;
    }

    if (action === "toggle-thread" && id) {
      if (openThreads.has(id)) openThreads.delete(id);
      else openThreads.add(id);
      render();
    }
  };

  const onInput = (ev: Event) => {
    const el = ev.target as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null;
    if (!el || !mountEl.contains(el)) return;

    const field = el.getAttribute("data-afb-input");
    if (field === "title") {
      draftTitle = el.value;
      if (validationError && draftTitle.trim().length >= 4) {
        validationError = "";
      }
      return;
    }
    if (field === "desc") {
      draftDesc = el.value;
      return;
    }

    const commentAuthorId = el.getAttribute("data-afb-comment-author");
    if (commentAuthorId) {
      draftCommentAuthor.set(commentAuthorId, el.value);
      return;
    }
    const commentBodyId = el.getAttribute("data-afb-comment-body");
    if (commentBodyId) {
      draftCommentBody.set(commentBodyId, el.value);
    }
  };

  const onChange = (ev: Event) => {
    const el = ev.target as HTMLInputElement | HTMLSelectElement | null;
    if (!el || !mountEl.contains(el)) return;

    const field = el.getAttribute("data-afb-input");
    if (field === "kind") {
      draftKind = el.value as FeedbackKind;
      return;
    }
    if (field === "attach-ctx" && el instanceof HTMLInputElement) {
      attachContext = el.checked;
      return;
    }

    const filter = el.getAttribute("data-afb-filter");
    if (filter === "status") {
      statusFilter = el.value as StatusFilter;
      render();
      return;
    }
    if (filter === "sort") {
      sortMode = el.value as SortMode;
      render();
    }
  };

  const onSubmit = (ev: Event) => {
    const form = ev.target as HTMLFormElement | null;
    if (!form || !mountEl.contains(form)) return;
    const formType = form.getAttribute("data-afb-form");
    if (!formType) return;

    ev.preventDefault();
    const lang = getLang();
    const t = COPY[lang];

    if (formType === "submit-item") {
      const cleanTitle = draftTitle.trim();
      const cleanDesc = draftDesc.trim();
      if (cleanTitle.length < 4) {
        validationError = t.validationTitle;
        render();
        mountEl.querySelector<HTMLInputElement>("[data-afb-input='title']")?.focus();
        return;
      }

      const currentCtx = safeContextLabel(opts.getContextLabel, contextOverride);
      const id = `req-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const newItem: StoredFeedbackItem = {
        id,
        product: draftProduct,
        kind: draftKind,
        status: "under_review",
        title: cleanTitle,
        summary: cleanDesc,
        contextLabel: attachContext && currentCtx ? currentCtx : undefined,
        baseVotes: 0,
        createdAt: new Date().toISOString(),
      };

      const store = safeReadStore();
      store.customItems = [newItem, ...store.customItems];
      store.votedIds[id] = true; // Auto ▲ 1 upvote
      safeWriteStore(store);

      draftTitle = "";
      draftDesc = "";
      validationError = "";
      composerOpen = false;
      bannerText = t.bannerSubmitted;
      productFilter = "all";
      statusFilter = "all";
      sortMode = "newest";
      notifyAllViews();
      return;
    }

    if (formType === "submit-comment") {
      const itemId = form.getAttribute("data-afb-id") ?? "";
      if (!itemId) return;
      const body = (draftCommentBody.get(itemId) ?? "").trim();
      if (!body) return;
      const author = (draftCommentAuthor.get(itemId) ?? "").trim() || t.defaultAuthor;

      const store = safeReadStore();
      const list = Array.isArray(store.addedComments[itemId])
        ? [...store.addedComments[itemId]]
        : [];
      list.push({
        id: `c-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        author,
        body,
        createdAt: new Date().toISOString(),
      });
      store.addedComments[itemId] = list;
      safeWriteStore(store);

      draftCommentBody.set(itemId, "");
      openThreads.add(itemId);
      notifyAllViews();
    }
  };

  mountEl.addEventListener("click", onClick);
  mountEl.addEventListener("input", onInput);
  mountEl.addEventListener("change", onChange);
  mountEl.addEventListener("submit", onSubmit);
  activeListeners.set(render, mountEl);

  render();

  return {
    render,
    setContextOverride(label?: string) {
      contextOverride = label;
    },
    dispose() {
      activeListeners.delete(render);
      mountEl.removeEventListener("click", onClick);
      mountEl.removeEventListener("input", onInput);
      mountEl.removeEventListener("change", onChange);
      mountEl.removeEventListener("submit", onSubmit);
    },
  };
}

export function createFeedbackDrawer(opts: {
  getContextLabel: () => string;
  onOpenFullPage: () => void;
}): FeedbackDrawerController {
  if (typeof document === "undefined" || !document.body) {
    return {
      open: () => {},
      close: () => {},
      isOpen: () => false,
      refresh: () => {},
      dispose: () => {},
    };
  }

  let openState = false;
  let disposed = false;

  const backdrop = document.createElement("div");
  backdrop.className = "afb-backdrop";
  backdrop.setAttribute("aria-hidden", "true");

  const drawer = document.createElement("aside");
  drawer.className = "afb-drawer";
  drawer.setAttribute("role", "dialog");
  drawer.setAttribute("aria-modal", "true");
  drawer.setAttribute("aria-hidden", "true");

  const header = document.createElement("header");
  header.className = "afb-drawer-head";

  const body = document.createElement("div");
  body.className = "afb-drawer-body";

  drawer.appendChild(header);
  drawer.appendChild(body);
  document.body.appendChild(backdrop);
  document.body.appendChild(drawer);

  const renderHeader = () => {
    const t = COPY[getLang()];
    drawer.setAttribute("aria-label", t.drawerTitle);
    header.innerHTML = `
      <div class="afb-drawer-title-wrap">
        <h2 class="afb-drawer-title">${escapeHtml(t.drawerTitle)}</h2>
        <p class="afb-drawer-sub">${escapeHtml(t.drawerSub)}</p>
      </div>
      <div class="afb-drawer-actions">
        <button type="button" class="afb-link-btn" data-afb-drawer="full-page">${escapeHtml(t.fullBoard)}</button>
        <button type="button" class="afb-icon-btn" data-afb-drawer="close" aria-label="${escapeHtml(t.closeLabel)}">✕</button>
      </div>
    `;
  };

  renderHeader();

  const board = mountFeedbackBoard(body, {
    getContextLabel: opts.getContextLabel,
  });

  const close = () => {
    if (disposed || !openState) return;
    openState = false;
    backdrop.classList.remove("is-open");
    drawer.classList.remove("is-open");
    backdrop.setAttribute("aria-hidden", "true");
    drawer.setAttribute("aria-hidden", "true");
  };

  const open = (contextLabel?: string) => {
    if (disposed) return;
    board.setContextOverride(contextLabel);
    renderHeader();
    board.render();
    openState = true;
    backdrop.classList.add("is-open");
    drawer.classList.add("is-open");
    backdrop.setAttribute("aria-hidden", "false");
    drawer.setAttribute("aria-hidden", "false");
  };

  const onHeaderClick = (ev: MouseEvent) => {
    const target = ev.target as HTMLElement | null;
    const btn = target?.closest<HTMLElement>("[data-afb-drawer]");
    if (!btn) return;
    const action = btn.getAttribute("data-afb-drawer");
    if (action === "close") {
      close();
    } else if (action === "full-page") {
      close();
      opts.onOpenFullPage();
    }
  };

  const onKeyDown = (ev: KeyboardEvent) => {
    if (ev.key === "Escape" && openState) {
      close();
    }
  };

  header.addEventListener("click", onHeaderClick);
  backdrop.addEventListener("click", close);
  document.addEventListener("keydown", onKeyDown);

  return {
    open,
    close,
    isOpen: () => openState,
    refresh: () => {
      if (disposed) return;
      renderHeader();
      board.render();
    },
    dispose: () => {
      if (disposed) return;
      disposed = true;
      board.dispose();
      header.removeEventListener("click", onHeaderClick);
      backdrop.removeEventListener("click", close);
      document.removeEventListener("keydown", onKeyDown);
      backdrop.remove();
      drawer.remove();
    },
  };
}

export function renderFeedbackPage(
  container: HTMLElement,
  opts: { getContextLabel: () => string },
): void {
  const t = COPY[getLang()];
  container.innerHTML = `
    <section class="afb-page">
      <header class="afb-page-hero">
        <div>
          <p class="afb-page-eyebrow">${escapeHtml(t.eyebrow)}</p>
          <h1 class="afb-page-title">${escapeHtml(t.pageTitle)}</h1>
          <p class="afb-page-desc">${escapeHtml(t.pageDesc)}</p>
        </div>
        <div class="afb-stats" data-afb-stats></div>
      </header>
      <div data-afb-page-board></div>
    </section>
  `;

  const statsEl = container.querySelector<HTMLElement>("[data-afb-stats]");
  const boardEl = container.querySelector<HTMLElement>("[data-afb-page-board]");
  if (!boardEl) return;

  const updateStats = (stats: { total: number; shipped: number; votes: number }) => {
    if (!statsEl) return;
    const cur = COPY[getLang()];
    statsEl.innerHTML = `
      <span class="afb-stat-pill"><strong>${stats.total}</strong> ${escapeHtml(cur.statRequests)}</span>
      <span class="afb-stat-pill"><strong>${stats.shipped}</strong> ${escapeHtml(cur.statShipped)}</span>
      <span class="afb-stat-pill"><strong>${stats.votes}</strong> ${escapeHtml(cur.statVotes)}</span>
    `;
  };

  mountFeedbackBoard(boardEl, {
    getContextLabel: opts.getContextLabel,
    onStatsChange: updateStats,
  });
}
