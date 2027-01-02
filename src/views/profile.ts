import { escapeHtml } from "../lib/html";
import { renderPartThumbSvg } from "../lib/preview3d";
import { getRealMachineMedia, readUiLang } from "../lib/real-media";
import { initialsForHandle, type CreatorProfile } from "../lib/users";
import type { ProfileTab } from "../types";
import type { ExploreEntry } from "./explore";

function renderProfileReposHtml(repos: readonly ExploreEntry[], en: boolean): string {
  if (repos.length === 0) {
    return `<div class="empty-state">
      <h2>${en ? "No design repositories yet" : "Chưa có kho thiết kế nào"}</h2>
      <p>${en ? "Publish a verified .arcl design to display it on this profile." : "Đăng một thiết kế .arcl đã kiểm tra để hiển thị trên hồ sơ này."}</p>
    </div>`;
  }
  return repos
    .map((entry) => {
      const href = `/@${encodeURIComponent(entry.owner)}/${encodeURIComponent(entry.slug)}`;
      const media = getRealMachineMedia(entry.slug);
      const title = en && media ? media.enTitle : entry.title;
      const summary = en && media ? media.enSummary : entry.summary;
      const tierClass =
        entry.verificationTier === "built"
          ? "tier-built"
          : entry.verificationTier === "drawing"
            ? "tier-drawing"
            : "tier-arc";
      const tierLabel =
        entry.verificationTier === "built"
          ? en
            ? "Built & tested"
            : "Đã gia công thực tế"
          : entry.verificationTier === "drawing"
            ? en
              ? "Checked drawing"
              : "Bản vẽ đã kiểm tra"
            : en
              ? "Verified .arcl"
              : "Đã xác minh .arcl";
      return `
        <a class="repo-card" href="${href}" data-nav="repo" data-owner="${escapeHtml(entry.owner)}" data-slug="${escapeHtml(entry.slug)}">
          <div class="repo-thumb">
            ${renderPartThumbSvg(entry.part)}
            <span class="repo-thumb-badge">${escapeHtml(entry.sourceFormat.toUpperCase())}</span>
          </div>
          <div class="repo-card-body">
            <div class="repo-card-top">
              <span class="repo-handle">${escapeHtml(entry.slug)}</span>
              <span class="tier-badge ${tierClass}">${tierLabel}</span>
            </div>
            <h2 class="repo-card-title">${escapeHtml(title)}</h2>
            <p class="repo-card-summary">${escapeHtml(summary)}</p>
            <div class="repo-card-foot">
              <span>${escapeHtml(entry.license)}</span>
              <span>★ ${entry.stars} · ↓ ${entry.installs}</span>
            </div>
          </div>
        </a>
      `;
    })
    .join("");
}

export function renderProfileView(
  main: HTMLElement,
  handle: string,
  profile: CreatorProfile | null,
  _allEntries: readonly ExploreEntry[],
  tab: ProfileTab,
  onTabChange: (next: ProfileTab) => void,
): void {
  const en = readUiLang() === "en";

  if (!profile) {
    main.innerHTML = `
      <div class="repo-crumb">
        <a href="/users" data-nav="users">← ${en ? "Creators" : "Tác giả"}</a>
        <span>/</span>
        <strong>@${escapeHtml(handle)}</strong>
      </div>
      <div class="empty-state">
        <h2>${en ? `Creator @${escapeHtml(handle)} not found` : `Không tìm thấy tác giả @${escapeHtml(handle)}`}</h2>
        <p>${en ? "No public design repositories exist under this account yet." : "Chưa có kho thiết kế công khai nào dưới tài khoản này."}</p>
        <div class="page-hero-actions" style="justify-content:center;margin-top:12px;">
          <a class="btn" href="/users" data-nav="users">${en ? "Browse creators" : "Xem danh sách tác giả"}</a>
          <a class="btn primary" href="/explore" data-nav="explore">${en ? "Explore all repositories" : "Khám phá tất cả kho"}</a>
        </div>
      </div>
    `;
    return;
  }

  const base = `/@${encodeURIComponent(profile.handle)}`;
  const shown = profile.repos;

  main.innerHTML = `
    <div class="repo-crumb">
      <a href="/users" data-nav="users">← ${en ? "Creators" : "Tác giả"}</a>
      <span>/</span>
      <strong>@${escapeHtml(profile.handle)}</strong>
    </div>

    <section class="profile-hero">
      <div class="profile-id">
        <span class="avatar-circle lg">${escapeHtml(initialsForHandle(profile.handle))}</span>
        <div>
          <div class="badge-row">
            <span class="tier-badge tier-arc">${escapeHtml(profile.role)}</span>
            <span class="meta-pill">${escapeHtml(profile.location)}</span>
          </div>
          <h1>${escapeHtml(profile.displayName)}</h1>
          <div class="repo-handle">@${escapeHtml(profile.handle)}</div>
          <p class="repo-desc">${escapeHtml(profile.bio)}</p>
        </div>
      </div>
      <div class="profile-kpis">
        <div class="metric-box"><div class="metric-k">${en ? "Repos" : "Kho"}</div><div class="metric-v">${profile.repos.length}</div></div>
        <div class="metric-box"><div class="metric-k">${en ? "Stars" : "Sao"}</div><div class="metric-v">${profile.totalStars}</div></div>
        <div class="metric-box"><div class="metric-k">${en ? "Installs" : "Lượt cài"}</div><div class="metric-v">${profile.totalInstalls}</div></div>
        <div class="metric-box"><div class="metric-k">${en ? "Built" : "Đã gia công"}</div><div class="metric-v">${profile.builtCount}</div></div>
      </div>
    </section>

    <nav class="repo-tabs" aria-label="${en ? "Profile sections" : "Mục hồ sơ"}">
      <a class="repo-tab${tab === "repos" ? " active" : ""}" href="${base}" data-profile-tab="repos">${en ? `Repositories (${profile.repos.length})` : `Kho thiết kế (${profile.repos.length})`}</a>
      <a class="repo-tab${tab === "starred" ? " active" : ""}" href="${base}/starred" data-profile-tab="starred">${en ? "Starred" : "Đã gắn sao"}</a>
    </nav>

    <section class="repo-grid">
      ${tab === "starred" ? `<p>${en ? "Starred repositories are not available yet." : "Danh sách kho đã gắn sao hiện chưa khả dụng."}</p>` : renderProfileReposHtml(shown, en)}
    </section>
  `;

  for (const link of main.querySelectorAll<HTMLAnchorElement>("a[data-profile-tab]")) {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      const next = link.dataset.profileTab;
      if (next === "repos" || next === "starred") {
        onTabChange(next);
      }
    });
  }
}
