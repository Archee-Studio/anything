import {
  buildConnection,
  buildPublishRequest,
  GitHubSyncError,
  loadConnections,
  loadGitHubRepo,
  publishBundle,
  removeConnection,
  slugifyRepoSlug,
  syncGitHubRepo,
  upsertConnection,
  type GitHubConnection,
  type GitHubSyncPreview,
  type PublishBundleRequest,
  type RepoVisibility,
} from "../lib/github-sync";
import { escapeHtml } from "../lib/html";
import { repoTabPath } from "../lib/routes";
import type { AnythingFetcher } from "../lib/upload-client";

export interface SyncViewContext {
  apiBase: string;
  fetcher?: AnythingFetcher;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatTimestamp(raw: string): string {
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return raw;
  return date
    .toISOString()
    .replace("T", " ")
    .replace(/\.\d+Z$/, " UTC");
}

function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  return "Sync failed.";
}

export function renderConnectionRows(connections: readonly GitHubConnection[]): string {
  if (connections.length === 0) {
    return '<p class="sync-empty">No repositories connected yet. Preview a GitHub repository and sync it to keep it connected in this browser.</p>';
  }
  return connections
    .map((conn) => {
      const githubUrl = `https://github.com/${encodeURIComponent(conn.owner)}/${encodeURIComponent(conn.repo)}`;
      const targetHref = repoTabPath(conn.targetOwner, conn.targetSlug, "3d");
      const shortSha = conn.lastCommitSha.slice(0, 7);
      return `<article class="sync-connection" data-connection="${escapeHtml(conn.fullName)}">
        <div class="sync-connection-head">
          <div>
            <a class="sync-connection-repo" href="${escapeHtml(githubUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(conn.fullName)} ↗</a>
            <div class="sync-connection-meta">${escapeHtml(conn.ref)}${conn.pathPrefix ? ` · ${escapeHtml(conn.pathPrefix)}` : ""} · commit ${escapeHtml(shortSha)}</div>
            <div class="sync-connection-meta">Synced ${escapeHtml(formatTimestamp(conn.lastSyncedAt))} · v${escapeHtml(conn.lastVersion)} · ${escapeHtml(conn.visibility)} · <a href="${escapeHtml(targetHref)}" data-nav="repo" data-owner="${escapeHtml(conn.targetOwner)}" data-slug="${escapeHtml(conn.targetSlug)}">@${escapeHtml(conn.targetOwner)}/${escapeHtml(conn.targetSlug)}</a></div>
          </div>
          <div class="action-row">
            <button type="button" class="btn btn-sm" data-action="sync-connection">Sync now</button>
            <button type="button" class="btn btn-sm" data-action="remove-connection">Remove</button>
          </div>
        </div>
      </article>`;
    })
    .join("");
}

export function renderPreviewHtml(preview: GitHubSyncPreview, visibility: RepoVisibility): string {
  const githubUrl = preview.metadata.htmlUrl.replace(/\/+$/, "");
  const commitUrl = `${githubUrl}/commit/${encodeURIComponent(preview.commitSha)}`;
  const fileRows = preview.files
    .map((file) => {
      const blobUrl = `${githubUrl}/blob/${encodeURIComponent(preview.commitSha)}/${file.path
        .split("/")
        .map((segment) => encodeURIComponent(segment))
        .join("/")}`;
      return `<tr><td class="sync-file-path"><a href="${escapeHtml(blobUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(file.path)}</a></td><td>${escapeHtml(formatBytes(file.sizeBytes))}</td></tr>`;
    })
    .join("");
  const readmeLabel = preview.readmePath
    ? escapeHtml(preview.readmePath)
    : "not found (summary is used)";
  return `<div class="sync-preview-meta">
      <div class="sync-preview-title">
        <strong>${escapeHtml(preview.metadata.fullName)}</strong>
        <span class="meta-pill">${preview.metadata.private ? "private" : "public"}</span>
        <span class="meta-pill">★ ${preview.metadata.stars}</span>
        ${preview.metadata.license ? `<span class="meta-pill">${escapeHtml(preview.metadata.license)}</span>` : ""}
      </div>
      <p>${escapeHtml(preview.metadata.description || "No repository description.")}</p>
      <p class="sync-connection-meta">Branch <strong>${escapeHtml(preview.ref)}</strong> · commit <a href="${escapeHtml(commitUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(preview.commitSha.slice(0, 7))}</a>${preview.pathPrefix ? ` · folder <strong>${escapeHtml(preview.pathPrefix)}</strong>` : ""}</p>
      <p class="sync-connection-meta">Suggested version <strong>${escapeHtml(preview.suggestedVersion)}</strong>${preview.recordVersion ? ` (from record ${escapeHtml(preview.recordVersion)})` : ""} · visibility ${escapeHtml(visibility)} · README ${readmeLabel}</p>
      ${preview.truncated ? '<p class="sync-warning">GitHub truncated the repository tree; some .arcl files may be missing. Use a folder filter to narrow the sync.</p>' : ""}
    </div>
    <table class="data-table">
      <thead><tr><th>.arcl source (${preview.files.length})</th><th>Size</th></tr></thead>
      <tbody>${fileRows}</tbody>
    </table>`;
}

export function renderSyncView(main: HTMLElement, ctx: SyncViewContext): void {
  const connections = loadConnections();
  main.innerHTML = `
    <section class="page-hero">
      <div>
        <div class="page-kicker">GitHub sync</div>
        <h1>Sync .arcl designs from GitHub</h1>
        <p class="page-lead">Connect a GitHub repository, preview every .arcl source in its branch, and publish the bundle to Archee Anything. A GitHub token is optional for private repositories and stays in this browser tab.</p>
      </div>
      <div class="page-hero-actions">
        <a class="btn" href="/explore" data-nav="explore">← Explore</a>
        <a class="btn" href="/share" data-nav="share">Share a draft</a>
      </div>
    </section>

    <section class="sync-layout">
      <div class="specs-card">
        <h3>Connect a repository</h3>
        <form data-role="sync-form">
          <div class="sync-form-grid">
            <label class="field-stack sync-field-wide">
              <span>GitHub repository</span>
              <input type="text" class="search-input" data-role="sync-url" placeholder="https://github.com/owner/repo or owner/repo" autocomplete="off" />
            </label>
            <label class="field-stack">
              <span>Branch, tag or commit (optional)</span>
              <input type="text" class="search-input" data-role="sync-ref" placeholder="default branch" autocomplete="off" />
            </label>
            <label class="field-stack">
              <span>Folder filter (optional)</span>
              <input type="text" class="search-input" data-role="sync-path" placeholder="designs/gearbox" autocomplete="off" />
            </label>
            <label class="field-stack">
              <span>Target repository slug</span>
              <input type="text" class="search-input" data-role="sync-slug" placeholder="auto from repository name" autocomplete="off" />
            </label>
            <label class="field-stack">
              <span>Version (optional)</span>
              <input type="text" class="search-input" data-role="sync-version" placeholder="auto from .arcl + commit" autocomplete="off" />
            </label>
            <label class="field-stack">
              <span>Visibility</span>
              <select class="search-input" data-role="sync-visibility">
                <option value="public">public — open gallery</option>
                <option value="unlisted">unlisted — link-only review</option>
                <option value="private">private — Studio team only</option>
              </select>
            </label>
            <label class="field-stack">
              <span>GitHub token (optional, private repos)</span>
              <input type="password" class="search-input" data-role="sync-token" placeholder="ghp_… stays in this tab" autocomplete="off" />
            </label>
          </div>
          <div class="action-row">
            <button type="submit" class="btn primary btn-sm" data-action="preview-sync">Preview .arcl files</button>
            <button type="button" class="btn btn-sm" data-action="run-sync" disabled>Sync to Anything</button>
          </div>
        </form>
        <p class="sync-status" data-role="sync-status" role="status" aria-live="polite"></p>
        <p class="sync-status" data-role="sync-feedback" role="status" aria-live="polite"></p>
        <p class="sync-note">Publishing needs an Archee Studio account. <a href="https://studio.archee.studio/login" target="_blank" rel="noopener noreferrer">Sign in ↗</a></p>
      </div>
      <div class="specs-card">
        <h3>Repository preview</h3>
        <div data-role="sync-preview">
          <div class="empty-state">Preview a repository to list its .arcl sources.</div>
        </div>
      </div>
    </section>

    <section class="specs-card sync-connections-card">
      <h3>Connected GitHub repositories</h3>
      <div data-role="sync-connections">${renderConnectionRows(connections)}</div>
    </section>
  `;

  const form = main.querySelector<HTMLFormElement>('[data-role="sync-form"]');
  const urlInput = main.querySelector<HTMLInputElement>('[data-role="sync-url"]');
  const refInput = main.querySelector<HTMLInputElement>('[data-role="sync-ref"]');
  const pathInput = main.querySelector<HTMLInputElement>('[data-role="sync-path"]');
  const slugInput = main.querySelector<HTMLInputElement>('[data-role="sync-slug"]');
  const versionInput = main.querySelector<HTMLInputElement>('[data-role="sync-version"]');
  const visibilitySelect = main.querySelector<HTMLSelectElement>('[data-role="sync-visibility"]');
  const tokenInput = main.querySelector<HTMLInputElement>('[data-role="sync-token"]');
  const previewBtn = main.querySelector<HTMLButtonElement>('button[data-action="preview-sync"]');
  const runBtn = main.querySelector<HTMLButtonElement>('button[data-action="run-sync"]');
  const statusEl = main.querySelector<HTMLElement>('[data-role="sync-status"]');
  const feedbackEl = main.querySelector<HTMLElement>('[data-role="sync-feedback"]');
  const previewEl = main.querySelector<HTMLElement>('[data-role="sync-preview"]');
  const connectionsEl = main.querySelector<HTMLElement>('[data-role="sync-connections"]');
  let preview: GitHubSyncPreview | null = null;

  const setStatus = (message: string, kind: "info" | "ok" | "error"): void => {
    if (!statusEl) return;
    statusEl.textContent = message;
    statusEl.dataset.kind = kind;
  };

  const setFeedbackHtml = (html: string, kind: "info" | "ok" | "error"): void => {
    if (!feedbackEl) return;
    feedbackEl.innerHTML = html;
    feedbackEl.dataset.kind = kind;
  };

  const setBusy = (busy: boolean): void => {
    if (previewBtn) previewBtn.disabled = busy;
    if (runBtn) runBtn.disabled = busy || preview === null;
  };

  const readForm = (): {
    input: string;
    ref: string;
    pathPrefix: string;
    slug: string;
    version: string;
    token: string;
    visibility: RepoVisibility;
  } => {
    const rawVisibility = visibilitySelect?.value ?? "public";
    const visibility: RepoVisibility =
      rawVisibility === "unlisted" || rawVisibility === "private" ? rawVisibility : "public";
    return {
      input: urlInput?.value.trim() ?? "",
      ref: refInput?.value.trim() ?? "",
      pathPrefix: pathInput?.value.trim() ?? "",
      slug: slugInput?.value.trim() ?? "",
      version: versionInput?.value.trim() ?? "",
      token: tokenInput?.value.trim() ?? "",
      visibility,
    };
  };

  const handlePreview = async (): Promise<void> => {
    const values = readForm();
    if (!values.input) {
      setStatus("Enter a GitHub repository URL or owner/repo.", "error");
      return;
    }
    preview = null;
    setBusy(true);
    if (previewEl) {
      previewEl.innerHTML =
        '<div class="empty-state" role="status">Reading GitHub repository…</div>';
    }
    setStatus("Reading GitHub repository…", "info");
    try {
      const loaded = await loadGitHubRepo({
        input: values.input,
        ref: values.ref || undefined,
        pathPrefix: values.pathPrefix || undefined,
        token: values.token || undefined,
        fetcher: ctx.fetcher,
        onStage: (stage) => setStatus(stage, "info"),
      });
      preview = loaded;
      if (slugInput && !slugInput.value.trim()) {
        slugInput.value = slugifyRepoSlug(loaded.metadata.name);
      }
      if (previewEl) previewEl.innerHTML = renderPreviewHtml(loaded, readForm().visibility);
      setStatus(
        `Found ${loaded.files.length} .arcl file${loaded.files.length === 1 ? "" : "s"} at ${loaded.commitSha.slice(0, 7)}.`,
        "ok",
      );
    } catch (err) {
      preview = null;
      if (previewEl) {
        previewEl.innerHTML =
          '<div class="empty-state" role="alert">No preview available yet.</div>';
      }
      setStatus(errorMessage(err), "error");
    } finally {
      setBusy(false);
    }
  };

  const handleSyncPreview = async (): Promise<void> => {
    const loaded = preview;
    if (!loaded) {
      setStatus("Preview the repository first.", "error");
      return;
    }
    const values = readForm();
    let request: PublishBundleRequest;
    try {
      request = buildPublishRequest(loaded, {
        repoSlug: values.slug || undefined,
        version: values.version || undefined,
        visibility: values.visibility,
      });
    } catch (err) {
      setStatus(errorMessage(err), "error");
      return;
    }
    setBusy(true);
    setFeedbackHtml("Publishing .arcl bundle to Archee Anything…", "info");
    try {
      const response = await publishBundle({
        apiBase: ctx.apiBase,
        request,
        fetcher: ctx.fetcher,
      });
      const connection = buildConnection(loaded, response);
      const next = upsertConnection(connection);
      if (connectionsEl) connectionsEl.innerHTML = renderConnectionRows(next);
      const href = repoTabPath(response.org_slug, response.repo_slug, "3d");
      setFeedbackHtml(
        `Synced ${escapeHtml(String(loaded.files.length))} .arcl files to <a href="${escapeHtml(href)}">@${escapeHtml(response.org_slug)}/${escapeHtml(response.repo_slug)}</a> (v${escapeHtml(response.version)}).`,
        "ok",
      );
      setStatus(`Synced to @${response.org_slug}/${response.repo_slug}.`, "ok");
    } catch (err) {
      if (err instanceof GitHubSyncError && err.code === "publish_http" && err.status === 401) {
        setFeedbackHtml(
          'Sign in or create an account in <a href="https://studio.archee.studio/login" target="_blank" rel="noopener noreferrer">Archee Studio ↗</a>, then return here and try again.',
          "error",
        );
      } else if (
        err instanceof GitHubSyncError &&
        err.code === "publish_http" &&
        err.status === 409
      ) {
        setFeedbackHtml(
          `A repository already exists with this slug: ${escapeHtml(err.message)}`,
          "error",
        );
      } else {
        setFeedbackHtml(escapeHtml(errorMessage(err)), "error");
      }
    } finally {
      setBusy(false);
    }
  };

  form?.addEventListener("submit", (event) => {
    event.preventDefault();
    void handlePreview();
  });
  runBtn?.addEventListener("click", () => {
    void handleSyncPreview();
  });

  const syncSavedConnection = async (
    connection: GitHubConnection,
    button: HTMLButtonElement,
  ): Promise<void> => {
    const label = button.textContent;
    button.disabled = true;
    button.textContent = "Syncing…";
    setFeedbackHtml(`Syncing ${escapeHtml(connection.fullName)} from GitHub…`, "info");
    try {
      const result = await syncGitHubRepo({
        apiBase: ctx.apiBase,
        input: connection.fullName,
        ref: connection.ref,
        pathPrefix: connection.pathPrefix,
        token: tokenInput?.value.trim() || undefined,
        repoSlug: connection.targetSlug,
        visibility: connection.visibility,
        fetcher: ctx.fetcher,
        onStage: (stage) => setFeedbackHtml(escapeHtml(stage), "info"),
      });
      const next = upsertConnection(result.connection);
      if (connectionsEl) connectionsEl.innerHTML = renderConnectionRows(next);
      const href = repoTabPath(result.response.org_slug, result.response.repo_slug, "3d");
      if (previewEl) {
        previewEl.innerHTML = renderPreviewHtml(result.preview, result.response.visibility);
      }
      setFeedbackHtml(
        `Synced ${escapeHtml(connection.fullName)} to <a href="${escapeHtml(href)}">@${escapeHtml(result.response.org_slug)}/${escapeHtml(result.response.repo_slug)}</a> (v${escapeHtml(result.response.version)}).`,
        "ok",
      );
      setStatus(`Synced ${connection.fullName} at ${result.preview.commitSha.slice(0, 7)}.`, "ok");
    } catch (err) {
      if (err instanceof GitHubSyncError && err.code === "publish_http" && err.status === 401) {
        setFeedbackHtml(
          'Sign in or create an account in <a href="https://studio.archee.studio/login" target="_blank" rel="noopener noreferrer">Archee Studio ↗</a>, then return here and try again.',
          "error",
        );
      } else {
        setFeedbackHtml(escapeHtml(errorMessage(err)), "error");
      }
    } finally {
      button.disabled = false;
      button.textContent = label;
    }
  };

  connectionsEl?.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const button = target.closest<HTMLButtonElement>("button[data-action]");
    if (!button) return;
    const row = button.closest<HTMLElement>("[data-connection]");
    const fullName = row?.dataset.connection ?? "";
    if (!fullName) return;
    if (button.dataset.action === "remove-connection") {
      const next = removeConnection(fullName);
      if (connectionsEl) connectionsEl.innerHTML = renderConnectionRows(next);
      setFeedbackHtml(`Removed ${escapeHtml(fullName)} from this browser.`, "info");
      return;
    }
    if (button.dataset.action === "sync-connection") {
      const connection = loadConnections().find(
        (item) => item.fullName.toLowerCase() === fullName.toLowerCase(),
      );
      if (!connection) return;
      void syncSavedConnection(connection, button);
    }
  });
}
