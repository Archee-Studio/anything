import { escapeHtml } from "../lib/html";
import { readUiLang } from "../lib/real-media";
import { initialsForHandle, type CreatorProfile } from "../lib/users";

export function filterCreators(
  profiles: readonly CreatorProfile[],
  query: string,
): CreatorProfile[] {
  const token = query.trim().toLowerCase();
  if (!token) return [...profiles];
  return profiles.filter((p) =>
    [p.handle, p.displayName, p.bio, p.role, p.location].join(" ").toLowerCase().includes(token),
  );
}

function renderCreatorCardsHtml(profiles: readonly CreatorProfile[], query: string, en: boolean): string {
  if (profiles.length === 0) {
    return `<div class="empty-state">
      <h2>${en ? "No matching engineers" : "Không có tác giả phù hợp"}</h2>
      <p>${en ? `No builders matched "${escapeHtml(query)}".` : `Không tìm thấy người dùng nào khớp "${escapeHtml(query)}".`}</p>
    </div>`;
  }
  return profiles
    .map((profile) => {
      const href = `/@${encodeURIComponent(profile.handle)}`;
      return `
        <a class="creator-card" href="${href}" data-nav="profile" data-owner="${escapeHtml(profile.handle)}">
          <div class="creator-card-head">
            <span class="avatar-circle">${escapeHtml(initialsForHandle(profile.handle))}</span>
            <div class="creator-meta">
              <h2>${escapeHtml(profile.displayName)}</h2>
              <span class="repo-handle">@${escapeHtml(profile.handle)} · ${escapeHtml(profile.role)}</span>
            </div>
          </div>
          <p class="repo-card-summary">${escapeHtml(profile.bio)}</p>
          <div class="creator-stats">
            <span><strong>${profile.repos.length}</strong> ${en ? "machines" : "kho"}</span>
            <span><strong>${profile.totalStars}</strong> ${en ? "stars" : "sao"}</span>
            <span><strong>${profile.totalInstalls}</strong> ${en ? "downloads" : "lượt cài"}</span>
            <span><strong>${profile.builtCount}</strong> ${en ? "built" : "đã gia công"}</span>
          </div>
        </a>
      `;
    })
    .join("");
}

export function renderUsersView(
  main: HTMLElement,
  profiles: readonly CreatorProfile[],
  query: string,
  onQueryChange: (next: string) => void,
): void {
  const en = readUiLang() === "en";
  const filtered = filterCreators(profiles, query);
  const unit = en ? "engineers" : "tác giả";
  main.innerHTML = `
    <section class="page-hero">
      <div>
        <div class="page-kicker">${en ? "Community Directory" : "Danh bạ cộng đồng"}</div>
        <h1>${en ? "Engineers &amp; Builders" : "Kỹ sư &amp; Cộng tác viên"}</h1>
        <p class="page-lead">${en ? "Mechanical engineers, machinists, and labs publishing verified machines, assemblies, and workshop drawings on Archee Anything." : "Khám phá các tác giả đăng tải chi tiết, cụm lắp và bản vẽ kỹ thuật .arcl đã xác minh trên Archee Anything."}</p>
      </div>
      <div class="page-hero-actions">
        <a class="btn primary" href="/share" data-nav="share">${en ? "Publish Machine" : "Chia sẻ thiết kế"}</a>
        <a class="btn" href="/explore" data-nav="explore">${en ? "Explore Registry" : "Khám phá kho"}</a>
      </div>
    </section>

    <section class="page-controls">
      <div class="page-search-row">
        <input
          type="search"
          class="search-input page-search"
          data-role="users-search"
          placeholder="${en ? "Search by @handle, name, or discipline…" : "Tìm theo @handle, tên hoặc chuyên môn…"}"
          value="${escapeHtml(query)}"
          aria-label="${en ? "Search engineers" : "Tìm kiếm tác giả"}"
        />
        <span class="meta-pill">${filtered.length} / ${profiles.length} ${unit}</span>
      </div>
    </section>

    <section class="creator-grid" data-role="creator-grid">
      ${renderCreatorCardsHtml(filtered, query, en)}
    </section>
  `;

  const input = main.querySelector<HTMLInputElement>('[data-role="users-search"]');
  input?.addEventListener("input", () => {
    onQueryChange(input.value);
    const next = filterCreators(profiles, input.value);
    const grid = main.querySelector<HTMLElement>('[data-role="creator-grid"]');
    if (grid) grid.innerHTML = renderCreatorCardsHtml(next, input.value, en);
    const pill = main.querySelector<HTMLElement>(".page-search-row .meta-pill");
    if (pill) pill.textContent = `${next.length} / ${profiles.length} ${unit}`;
  });
}
