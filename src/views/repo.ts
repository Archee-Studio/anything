import { buildArclInputFromPart, generateArclSource, renderArclCodeHtml } from "../lib/arcl";
import { resolveBuildFlow } from "../lib/buildflow";
import {
  submitReport,
  type AnythingRepositoryCard,
  type AnythingRepositoryView,
} from "../lib/commons-api";
import {
  buildStudioDeepLink,
  generateBomCsv,
  generateDxf,
  generateStep,
  triggerFileDownload,
} from "../lib/exporters";
import { createGeometryViewport, type GeometryViewport } from "../lib/geometry-seam";
import { escapeHtml } from "../lib/html";
import { PARAM_LIMITS, computeParametricMetrics, normalizeParams } from "../lib/parametric";
import { createPreview3D, type Preview3DController } from "../lib/preview3d";
import { repoTabPath } from "../lib/routes";
import type { CatalogPart, ParametricParams, RepoTab } from "../types";

export interface RepoViewContext {
  owner: string;
  slug: string;
  part: CatalogPart;
  card: AnythingRepositoryCard | null;
  detail: AnythingRepositoryView | null;
  tab: RepoTab;
  params: ParametricParams;
  apiBase: string;
  preview3d: Preview3DController | null;
  viewport2d: GeometryViewport | null;
  onTabChange: (tab: RepoTab) => void;
  onParamsChange: (next: ParametricParams) => void;
}

function prefersDark(): boolean {
  return (
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
  );
}

function tierLabel(tier: string): string {
  if (tier === "built") return "Shop-Proven";
  if (tier === "drawing") return "Checked Drawing";
  return ".arcl Verified";
}

export function disposeRepoView(ctx: Pick<RepoViewContext, "preview3d" | "viewport2d">): void {
  ctx.preview3d?.dispose();
  ctx.preview3d = null;
  ctx.viewport2d?.dispose();
  ctx.viewport2d = null;
}

export function renderRepoView(main: HTMLElement, ctx: RepoViewContext): void {
  disposeRepoView(ctx);

  const metrics = computeParametricMetrics(ctx.params);
  const arclSource = generateArclSource(
    buildArclInputFromPart(ctx.part, ctx.params, metrics, ctx.detail ?? ctx.card),
  );
  const license = ctx.detail?.license ?? ctx.card?.license ?? "CERN-OHL-P-2.0";
  const tier =
    ctx.detail?.verification_tier ??
    ctx.card?.verification_tier ??
    (ctx.part.sealId ? "built" : "arc");
  const version = ctx.detail?.version ?? `${ctx.part.revision}.0.0`;
  const stars = ctx.detail?.stars ?? ctx.card?.stars ?? 0;
  const installs = ctx.detail?.installs ?? ctx.card?.installs ?? 0;
  const studioHref = buildStudioDeepLink(ctx.part, ctx.params);
  const buildFlow = resolveBuildFlow(ctx.owner, ctx.slug, ctx.part, ctx.card, ctx.detail);

  const flowArtifactsHtml = buildFlow.artifacts
    .map((item) => {
      const cls = item.available ? "flow-art ready" : "flow-art off";
      return `<span class="${cls}">${item.available ? "✓" : "○"} ${escapeHtml(item.label)}</span>`;
    })
    .join("");

  const previewCardHtml =
    buildFlow.status === "passing"
      ? `
        <section class="build-card build-passing" aria-label="Build flow preview card">
          <div class="build-card-main">
            <div class="build-card-head">
              <span class="tier-badge tier-built">Build Flow · Passing</span>
              <code class="build-path">${escapeHtml(buildFlow.workflowPath)}</code>
              <span class="meta-pill">${escapeHtml(buildFlow.compiler)}</span>
            </div>
            <p class="build-card-desc">${escapeHtml(buildFlow.summary)}</p>
            <div class="build-artifacts">${flowArtifactsHtml}</div>
          </div>
          <div class="build-card-actions">
            <a class="btn btn-sm" href="${repoTabPath(ctx.owner, ctx.slug, "2d")}" data-repo-tab="2d">Open 2D Drawing</a>
            <a class="btn btn-sm" href="${repoTabPath(ctx.owner, ctx.slug, "code")}" data-repo-tab="code">Inspect .arcl</a>
          </div>
        </section>
      `
      : `
        <section class="build-card build-empty" aria-label="Build flow setup card">
          <div class="build-card-main">
            <div class="build-card-head">
              <span class="tier-badge tier-drawing">No Build Flow Registered</span>
              <code class="build-path">${escapeHtml(buildFlow.workflowPath)}</code>
            </div>
            <p class="build-card-desc">${escapeHtml(buildFlow.summary)}</p>
            <pre class="code-block cli-block">${escapeHtml(buildFlow.snippet)}</pre>
          </div>
          <div class="build-card-actions">
            <button type="button" class="btn btn-sm" data-action="copy-workflow">Copy build flow</button>
          </div>
        </section>
      `;

  const tabs: ReadonlyArray<{ id: RepoTab; label: string }> = [
    { id: "3d", label: "3D Preview" },
    { id: "2d", label: "2D Drawing" },
    { id: "code", label: ".arcl Code" },
    { id: "specs", label: "BOM & Specs" },
    { id: "revisions", label: "Revisions & Seal" },
  ];

  const tabBarHtml = tabs
    .map(
      (t) =>
        `<a class="repo-tab${ctx.tab === t.id ? " active" : ""}" href="${repoTabPath(ctx.owner, ctx.slug, t.id)}" data-repo-tab="${t.id}">${t.label}</a>`,
    )
    .join("");

  let panelHtml = "";
  if (ctx.tab === "3d") {
    panelHtml = `
      <div class="repo-stage">
        <div class="repo-canvas-wrap">
          <div class="repo-canvas-head">
            <span>Interactive 3D solid preview · ${escapeHtml(ctx.part.standard)}</span>
            <button type="button" class="btn btn-sm" data-action="reset-3d">Reset view</button>
          </div>
          <canvas
            class="repo-3d-canvas"
            data-role="preview-3d"
            width="680"
            height="420"
            aria-label="Interactive 3D mechanical preview"
          ></canvas>
        </div>
        <aside class="repo-side">
          <h3>Live Parameters</h3>
          <div class="slider-grid compact">
            <label class="slider-field">
              <span class="slider-label"><span>Module</span><strong data-val="module">${ctx.params.module.toFixed(2)} mm</strong></span>
              <input type="range" data-repo-param="module" min="${PARAM_LIMITS.module.min}" max="${PARAM_LIMITS.module.max}" step="${PARAM_LIMITS.module.step}" value="${ctx.params.module}" />
            </label>
            <label class="slider-field">
              <span class="slider-label"><span>Teeth</span><strong data-val="teeth">${ctx.params.teeth}</strong></span>
              <input type="range" data-repo-param="teeth" min="${PARAM_LIMITS.teeth.min}" max="${PARAM_LIMITS.teeth.max}" step="${PARAM_LIMITS.teeth.step}" value="${ctx.params.teeth}" />
            </label>
            <label class="slider-field">
              <span class="slider-label"><span>Bore</span><strong data-val="boreMm">${ctx.params.boreMm.toFixed(1)} mm</strong></span>
              <input type="range" data-repo-param="boreMm" min="${PARAM_LIMITS.boreMm.min}" max="${PARAM_LIMITS.boreMm.max}" step="${PARAM_LIMITS.boreMm.step}" value="${ctx.params.boreMm}" />
            </label>
            <label class="slider-field">
              <span class="slider-label"><span>Width</span><strong data-val="thicknessMm">${ctx.params.thicknessMm.toFixed(1)} mm</strong></span>
              <input type="range" data-repo-param="thicknessMm" min="${PARAM_LIMITS.thicknessMm.min}" max="${PARAM_LIMITS.thicknessMm.max}" step="${PARAM_LIMITS.thicknessMm.step}" value="${ctx.params.thicknessMm}" />
            </label>
          </div>
          <div class="metrics-grid">
            <div class="metric-box"><div class="metric-k">PCD</div><div class="metric-v" data-rm="pcd">${metrics.pitchDiameterMm.toFixed(1)} mm</div></div>
            <div class="metric-box"><div class="metric-k">OD</div><div class="metric-v" data-rm="od">${metrics.outerDiameterMm.toFixed(1)} mm</div></div>
            <div class="metric-box"><div class="metric-k">Wall</div><div class="metric-v" data-rm="wall">${metrics.wallThicknessMm.toFixed(1)} mm</div></div>
            <div class="metric-box"><div class="metric-k">Mass</div><div class="metric-v" data-rm="mass">${metrics.massGrams.toFixed(0)} g</div></div>
          </div>
          <div class="repo-side-actions">
            <a class="btn primary" href="${escapeHtml(studioHref)}" target="_blank" rel="noopener noreferrer">Open variant in Studio ↗</a>
          </div>
        </aside>
      </div>
    `;
  } else if (ctx.tab === "2d") {
    panelHtml = `
      <div class="repo-2d-panel">
        <div class="repo-canvas-head">
          <span>2D Engineering Drawing · ${escapeHtml(ctx.part.standard)} · ${escapeHtml(ctx.part.material)}</span>
          <div class="action-row">
            <button type="button" class="btn btn-sm" data-repo-export="dxf">DXF</button>
            <button type="button" class="btn btn-sm" data-repo-export="step">STEP</button>
            <button type="button" class="btn btn-sm" data-repo-export="bom">BOM CSV</button>
          </div>
        </div>
        <div class="canvas-frame">
          <canvas
            class="remix-canvas"
            data-role="preview-2d"
            width="680"
            height="420"
            aria-label="2D mechanical engineering drawing"
          ></canvas>
        </div>
        <div class="metrics-grid">
          <div class="metric-box"><div class="metric-k">Pitch Ø</div><div class="metric-v">${metrics.pitchDiameterMm.toFixed(2)} mm</div></div>
          <div class="metric-box"><div class="metric-k">Outer Ø</div><div class="metric-v">${metrics.outerDiameterMm.toFixed(2)} mm</div></div>
          <div class="metric-box"><div class="metric-k">Root Ø</div><div class="metric-v">${metrics.rootDiameterMm.toFixed(2)} mm</div></div>
          <div class="metric-box"><div class="metric-k">Contact Ratio</div><div class="metric-v">${metrics.contactRatio.toFixed(2)}</div></div>
        </div>
      </div>
    `;
  } else if (ctx.tab === "code") {
    panelHtml = `
      <div class="code-panel">
        <div class="repo-canvas-head">
          <span>${escapeHtml(ctx.slug)}.arcl</span>
          <div class="action-row">
            <button type="button" class="btn btn-sm" data-action="copy-arcl">Copy .arcl</button>
            <button type="button" class="btn btn-sm" data-action="download-arcl">Download .arcl</button>
          </div>
        </div>
        <pre class="code-block" aria-label=".arcl source code">${renderArclCodeHtml(arclSource)}</pre>
      </div>
    `;
  } else if (ctx.tab === "specs") {
    const portsHtml =
      ctx.part.ports.length > 0
        ? ctx.part.ports.map((p) => `<span class="port-badge">${escapeHtml(p)}</span>`).join("")
        : `<span class="meta-pill">None declared</span>`;
    const checksHtml = metrics.checks
      .map(
        (chk) =>
          `<div class="check-row check-${chk.severity}"><strong>${escapeHtml(chk.code)}</strong><span>${escapeHtml(chk.message)}</span></div>`,
      )
      .join("");
    panelHtml = `
      <div class="specs-layout">
        <div class="specs-card">
          <h3>Bill of Materials</h3>
          <table class="data-table">
            <thead><tr><th>Item</th><th>Spec</th><th>Qty</th><th>Est. Mass</th></tr></thead>
            <tbody>
              <tr>
                <td>${escapeHtml(ctx.part.title)}</td>
                <td>${escapeHtml(ctx.part.standard)} · ${escapeHtml(ctx.part.material)}</td>
                <td>1</td>
                <td>${metrics.massGrams.toFixed(1)} g</td>
              </tr>
            </tbody>
          </table>
          <h3>Mating Ports</h3>
          <div class="badge-row">${portsHtml}</div>
          <h3>Verification Checks</h3>
          <div class="checks-list">${checksHtml}</div>
        </div>
        <div class="specs-card">
          <h3>Use as Dependency</h3>
          <pre class="code-block cli-block">[[deps]]
alias = "${escapeHtml(ctx.slug.replaceAll("-", "_"))}"
source = "@${escapeHtml(ctx.owner)}/${escapeHtml(ctx.slug)}"
version = "^${escapeHtml(version)}"</pre>
          <h3>Report Issue</h3>
          <form class="report-form" data-role="report-form">
            <input type="text" class="search-input" data-role="report-reason" placeholder="Describe a license, safety, or accuracy issue…" required />
            <button type="submit" class="btn btn-sm">Submit Report</button>
          </form>
          <p class="meta-pill" data-role="report-status" hidden></p>
        </div>
      </div>
    `;
  } else {
    const revisionsHtml =
      ctx.detail && ctx.detail.revisions.length > 0
        ? ctx.detail.revisions
            .map(
              (rev) =>
                `<tr><td>v${escapeHtml(rev.version)}</td><td><code>${escapeHtml(rev.commit.slice(0, 8))}</code></td><td>${(rev.size_bytes / 1024).toFixed(1)} KB</td><td>${escapeHtml(rev.created_at.slice(0, 10))}</td></tr>`,
            )
            .join("")
        : `<tr><td>v${escapeHtml(version)}</td><td><code>local</code></td><td>—</td><td>Current</td></tr>`;
    const sealRow = ctx.part.sealId
      ? `<p>Signed Ed25519 Seal: <a class="seal-link" href="/s/${escapeHtml(ctx.part.sealId)}" data-nav="seal" data-seal="${escapeHtml(ctx.part.sealId)}">${escapeHtml(ctx.part.sealId)} ✓</a></p>`
      : `<p class="meta-pill">No printed QR Seal attached yet.</p>`;
    panelHtml = `
      <div class="specs-layout">
        <div class="specs-card">
          <h3>Revision History</h3>
          <table class="data-table">
            <thead><tr><th>Version</th><th>Commit</th><th>Size</th><th>Date</th></tr></thead>
            <tbody>${revisionsHtml}</tbody>
          </table>
        </div>
        <div class="specs-card">
          <h3>Ed25519 Check Seal</h3>
          ${sealRow}
          <h3>Clone with CLI</h3>
          <pre class="code-block cli-block">archee clone ${escapeHtml(ctx.owner)}/${escapeHtml(ctx.slug)}</pre>
        </div>
      </div>
    `;
  }

  const sealBtn = ctx.part.sealId
    ? `<a class="btn btn-sm" href="/s/${escapeHtml(ctx.part.sealId)}" data-nav="seal" data-seal="${escapeHtml(ctx.part.sealId)}">Seal ✓</a>`
    : "";

  main.innerHTML = `
    <div class="repo-crumb">
      <a href="/browse" data-nav="browse">← Browse</a>
      <span>/</span>
      <a href="/@${encodeURIComponent(ctx.owner)}" data-nav="profile" data-owner="${escapeHtml(ctx.owner)}">@${escapeHtml(ctx.owner)}</a>
      <span>/</span>
      <strong>${escapeHtml(ctx.slug)}</strong>
    </div>

    <section class="repo-header">
      <div>
        <div class="badge-row">
          <span class="tier-badge tier-${escapeHtml(tier)}">${escapeHtml(tierLabel(tier))}</span>
          <span class="meta-pill">v${escapeHtml(version)}</span>
          <span class="meta-pill">${escapeHtml(license)}</span>
          <span class="meta-pill">★ ${stars} · ↓ ${installs}</span>
        </div>
        <h1>${escapeHtml(ctx.part.title)}</h1>
        <p class="repo-desc">${escapeHtml(ctx.part.summary)}</p>
      </div>
      <div class="repo-header-actions">
        ${sealBtn}
        <button type="button" class="btn btn-sm" data-action="fork">Fork</button>
        <button type="button" class="btn btn-sm" data-repo-export="pack">Download Pack</button>
        <a class="btn primary" href="${escapeHtml(studioHref)}" target="_blank" rel="noopener noreferrer">Open in Studio ↗</a>
      </div>
    </section>
    <div data-role="fork-feedback" role="status" aria-live="polite"></div>

    ${previewCardHtml}
    <nav class="repo-tabs" aria-label="Project views">${tabBarHtml}</nav>
    <section class="repo-tab-panel">${panelHtml}</section>
  `;

  const forkButton = main.querySelector<HTMLButtonElement>('[data-action="fork"]');
  const forkFeedback = main.querySelector<HTMLElement>('[data-role="fork-feedback"]');
  const forkRepo = async (): Promise<void> => {
    if (!forkFeedback || !forkButton) return;
    forkButton.disabled = true;
    forkFeedback.textContent = "Creating a private fork in your Archee account…";
    try {
      const url = `${ctx.apiBase.replace(/\/+$/, "")}/v1/anything/${encodeURIComponent(ctx.owner)}/${encodeURIComponent(ctx.slug)}/fork`;
      const response = await fetch(url, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visibility: "private" }),
      });
      if (response.status === 401) {
        forkFeedback.innerHTML =
          'Sign in or create an account in <a href="https://studio.archee.studio/login" target="_blank" rel="noopener noreferrer">Archee Studio ↗</a>, then return here and try again.';
      } else if (response.status === 409) {
        forkFeedback.textContent = "A repository with this name already exists in your account.";
      } else if (!response.ok) {
        forkFeedback.textContent = `Could not create the fork (${response.status}). Please try again.`;
      } else {
        const result: unknown = await response.json().catch(() => null);
        if (
          !result ||
          typeof result !== "object" ||
          !("owner" in result) ||
          !("slug" in result) ||
          typeof result.owner !== "string" ||
          typeof result.slug !== "string" ||
          !result.owner ||
          !result.slug
        ) {
          forkFeedback.textContent =
            "The fork was created, but its address was unavailable. Check your account before retrying.";
          return;
        }
        const href = `/@${encodeURIComponent(result.owner)}/${encodeURIComponent(result.slug)}`;
        forkFeedback.innerHTML = `Private fork created. <a href="${href}">Open your fork →</a>`;
      }
    } catch {
      forkFeedback.textContent = "Could not reach Archee. Check your connection and try again.";
    } finally {
      forkButton.disabled = false;
    }
  };
  forkButton?.addEventListener("click", () => void forkRepo());

  const copyWorkflowBtn = main.querySelector<HTMLButtonElement>(
    'button[data-action="copy-workflow"]',
  );
  copyWorkflowBtn?.addEventListener("click", () => {
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(buildFlow.snippet);
    }
    copyWorkflowBtn.textContent = "Copied ✓";
    setTimeout(() => {
      copyWorkflowBtn.textContent = "Copy build flow";
    }, 1500);
  });

  for (const tabLink of main.querySelectorAll<HTMLAnchorElement>("a[data-repo-tab]")) {
    tabLink.addEventListener("click", (event) => {
      event.preventDefault();
      const next = tabLink.dataset.repoTab;
      if (
        next === "3d" ||
        next === "2d" ||
        next === "code" ||
        next === "specs" ||
        next === "revisions"
      ) {
        ctx.onTabChange(next);
      }
    });
  }

  for (const exportBtn of main.querySelectorAll<HTMLButtonElement>("button[data-repo-export]")) {
    exportBtn.addEventListener("click", () => {
      const kind = exportBtn.dataset.repoExport;
      const base = `${ctx.part.slug}-m${ctx.params.module}-z${ctx.params.teeth}-b${ctx.params.boreMm}`;
      if (kind === "dxf" || kind === "pack") {
        triggerFileDownload(
          `${base}.dxf`,
          generateDxf(ctx.part, ctx.params, metrics),
          "application/dxf",
        );
      }
      if (kind === "step" || kind === "pack") {
        triggerFileDownload(
          `${base}.step`,
          generateStep(ctx.part, ctx.params, metrics),
          "application/step",
        );
      }
      if (kind === "bom" || kind === "pack") {
        triggerFileDownload(
          `${base}-bom.csv`,
          generateBomCsv(ctx.part, ctx.params, metrics),
          "text/csv",
        );
      }
    });
  }

  if (ctx.tab === "3d") {
    const canvas = main.querySelector<HTMLCanvasElement>('[data-role="preview-3d"]');
    if (canvas) {
      ctx.preview3d = createPreview3D(canvas, ctx.params, metrics, prefersDark());
    }
    const resetBtn = main.querySelector<HTMLButtonElement>('button[data-action="reset-3d"]');
    resetBtn?.addEventListener("click", () => ctx.preview3d?.resetCamera());

    const sliders = main.querySelectorAll<HTMLInputElement>("input[data-repo-param]");
    for (const input of sliders) {
      input.addEventListener("input", () => {
        const key = input.dataset.repoParam;
        const val = Number(input.value);
        if (!Number.isFinite(val)) return;
        const candidate: ParametricParams = { ...ctx.params };
        if (key === "module") candidate.module = val;
        if (key === "teeth") candidate.teeth = Math.round(val);
        if (key === "boreMm") candidate.boreMm = val;
        if (key === "thicknessMm") candidate.thicknessMm = val;
        const nextParams = normalizeParams(candidate);
        const nextMetrics = computeParametricMetrics(nextParams);
        ctx.onParamsChange(nextParams);
        ctx.preview3d?.update(nextParams, nextMetrics, prefersDark());
        const setText = (sel: string, text: string): void => {
          const el = main.querySelector<HTMLElement>(sel);
          if (el) el.textContent = text;
        };
        setText('[data-val="module"]', `${nextParams.module.toFixed(2)} mm`);
        setText('[data-val="teeth"]', `${nextParams.teeth}`);
        setText('[data-val="boreMm"]', `${nextParams.boreMm.toFixed(1)} mm`);
        setText('[data-val="thicknessMm"]', `${nextParams.thicknessMm.toFixed(1)} mm`);
        setText('[data-rm="pcd"]', `${nextMetrics.pitchDiameterMm.toFixed(1)} mm`);
        setText('[data-rm="od"]', `${nextMetrics.outerDiameterMm.toFixed(1)} mm`);
        setText('[data-rm="wall"]', `${nextMetrics.wallThicknessMm.toFixed(1)} mm`);
        setText('[data-rm="mass"]', `${nextMetrics.massGrams.toFixed(0)} g`);
      });
    }
  }

  if (ctx.tab === "2d") {
    const canvas = main.querySelector<HTMLCanvasElement>('[data-role="preview-2d"]');
    if (canvas) {
      ctx.viewport2d = createGeometryViewport(canvas, 680, 420);
      ctx.viewport2d.render(ctx.params, prefersDark());
    }
  }

  if (ctx.tab === "code") {
    const copyBtn = main.querySelector<HTMLButtonElement>('button[data-action="copy-arcl"]');
    copyBtn?.addEventListener("click", () => {
      if (navigator.clipboard) {
        void navigator.clipboard.writeText(arclSource);
      }
      copyBtn.textContent = "Copied ✓";
      setTimeout(() => {
        copyBtn.textContent = "Copy .arcl";
      }, 1500);
    });
    const downloadBtn = main.querySelector<HTMLButtonElement>(
      'button[data-action="download-arcl"]',
    );
    downloadBtn?.addEventListener("click", () => {
      triggerFileDownload(`${ctx.slug}.arcl`, arclSource, "text/plain;charset=utf-8");
    });
  }

  if (ctx.tab === "specs") {
    const form = main.querySelector<HTMLFormElement>('[data-role="report-form"]');
    const input = main.querySelector<HTMLInputElement>('[data-role="report-reason"]');
    const status = main.querySelector<HTMLElement>('[data-role="report-status"]');
    form?.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!input || !status) return;
      const reason = input.value.trim();
      if (!reason) return;
      status.hidden = false;
      status.textContent = "Submitting report…";
      void submitReport({ apiBase: ctx.apiBase, owner: ctx.owner, slug: ctx.slug, reason }).then(
        (res) => {
          if (res.ok) {
            status.textContent = "Report submitted. Thank you.";
            input.value = "";
          } else {
            status.textContent = `Could not submit online (${res.error.message}).`;
          }
        },
      );
    });
  }
}
