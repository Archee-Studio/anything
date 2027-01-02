import { describe, expect, test } from "bun:test";
import { SHOWCASE_MACHINES, resolveMachineProfileForRepo } from "../data/machines";
import { CATALOG_PARTS } from "../lib/catalog";
import type { AnythingRepositoryView } from "../lib/commons-api";
import {
  buildReleaseBundle,
  buildWalkthroughChapters,
  disposeRepoView,
  renderManufacturingModePanel,
  renderRepoView,
} from "./repo";

function makeRepo(overrides: Partial<AnythingRepositoryView> = {}): AnythingRepositoryView {
  return {
    owner: "alice",
    slug: "engine",
    title: "Engine",
    summary: "A design",
    tags: [],
    installs: 0,
    updated_at: "2026-01-01",
    license: "MIT",
    visibility: "private",
    verification_tier: "arc",
    source_format: "arc",
    stars: 0,
    ports: [],
    envelope_mm: null,
    readme: "<readme>",
    revisions: [],
    dependencies: [],
    version: null,
    forked_from_id: null,
    checkpoint_ref: null,
    graph_blob_key: null,
    specs: null,
    verify_summary: null,
    moderation_status: "active",
    ...overrides,
  };
}

function render(repo: AnythingRepositoryView, tab: "code" | "3d" | "2d" = "code"): string {
  const main = { innerHTML: "", querySelector: () => null } as unknown as HTMLElement;
  const part = CATALOG_PARTS[0];
  if (!part) throw new Error("missing test part");
  renderRepoView(main, {
    owner: repo.owner,
    slug: repo.slug,
    part,
    card: null,
    detail: repo,
    tab,
    params: part.defaults,
    apiBase: "https://example.org",
    preview3d: null,
    viewport2d: null,
    onTabChange: () => {},
    onParamsChange: () => {},
  });
  return main.innerHTML;
}

describe("repository details", () => {
  test("shows returned metadata and never presents generated source as a stored file", () => {
    const html = render(makeRepo());
    expect(html).toContain("&lt;readme&gt;");
    expect(html).not.toContain("<readme>");
    expect(html).toContain("Tệp nguồn và ảnh xem trước thiết kế hiện chưa khả dụng.");
    expect(html).not.toContain("param module_mm");
    expect(html).not.toContain("Build Flow · Passing");
    expect(html).not.toContain(".arcl");
    expect(html).toContain('data-action="fork"');
  });

  test("renders only the machine's own tabs, including feasibility and video review", () => {
    const html = render(makeRepo());
    expect(html).toContain('data-rv-tab="manufacturing"');
    expect(html).toContain("Khả thi chế tạo");
    expect(html).toContain('data-rv-tab="video"');
    expect(html).toContain("Video review");
    expect(html).toContain("Hỏi Archee về cỗ máy này...");

    const machine = SHOWCASE_MACHINES.find((m) => !m.tabs.includes("chem"));
    if (!machine) throw new Error("missing showcase machine without chem tab");
    const showcase = render(makeRepo({ owner: machine.owner, slug: machine.slug, title: machine.title }));
    for (const tab of machine.tabs) expect(showcase).toContain(`data-rv-tab="${tab}"`);
    expect(showcase).not.toContain('data-rv-tab="chem"');
  });

  test("opens the 3D tab when the route asks for it", () => {
    const html = render(makeRepo(), "3d");
    expect(html).toMatch(/data-rv-tab="3d" aria-selected="true"/);
    expect(html).toMatch(/data-rv-pane="3d" aria-label="3D">/);
    expect(html).toMatch(/data-rv-pane="overview" aria-label="Tổng quan" hidden/);
  });

  test("manufacturing mode panel follows the selected workshop capability", () => {
    const machine = SHOWCASE_MACHINES.find((m) => m.manufacturing.modes.length >= 2);
    if (!machine) throw new Error("missing machine with two modes");
    const [a, b] = machine.manufacturing.modes;
    if (!a || !b) throw new Error("missing modes");
    const panelA = renderManufacturingModePanel(machine, a);
    const panelB = renderManufacturingModePanel(machine, b);
    expect(panelA).toContain(`data-mode-id="${a.id}"`);
    expect(panelB).toContain(`data-mode-id="${b.id}"`);
    expect(panelB).toContain(`${b.leadDays} ngày`);
    for (const check of b.checks) expect(panelB).toContain(check.code);
    expect(panelA).not.toEqual(panelB);

    const html = render(makeRepo({ owner: machine.owner, slug: machine.slug, title: machine.title }));
    for (const mode of machine.manufacturing.modes) expect(html).toContain(`data-rv-mode="${mode.id}"`);
    expect(html).toContain("Xưởng có thật gần bạn");
    expect(html).toContain("Tạo gói yêu cầu báo giá");
    expect(html).toContain('data-rv-bom-filter="PCB"');
  });

  test("release bundle carries BOM, checks and the chosen mode", () => {
    const profile = resolveMachineProfileForRepo(makeRepo());
    const mode = profile.manufacturing.modes[1];
    const bundle = buildReleaseBundle(profile, mode, "1.0.0");
    expect(bundle.manufacturing_mode).toBe(mode);
    expect(bundle.bom).toEqual(profile.bom);
    expect(JSON.stringify(bundle)).toContain("Chưa kèm tệp STEP/DXF lưu trữ");
  });

  test("walkthrough chapters follow this machine's tabs and end with real builds", () => {
    const profile = resolveMachineProfileForRepo(makeRepo());
    const chapters = buildWalkthroughChapters(profile);
    expect(chapters[chapters.length - 1]?.label).toBe("Sao làm thật ngoài xưởng");
    for (const chapter of chapters) expect(profile.tabs).toContain(chapter.tab);
    expect(chapters.some((c) => c.id === "electrical")).toBe(profile.tabs.includes("electrical"));
    const html = render(makeRepo());
    expect(html.match(/data-rv-chapter="/g)?.length).toBe(chapters.length);
    expect(html).toContain("Mở tab này");
  });

  test("dispose is safe without timers", () => {
    const handles = { preview3d: null, viewport2d: null };
    expect(() => disposeRepoView(handles)).not.toThrow();
  });
});

describe("real machine media rendering", () => {
  const renderShowcase = (slug: string, tab: "3d" | "2d") => {
    const m = SHOWCASE_MACHINES.find((x) => x.slug === slug);
    if (!m) throw new Error(`missing ${slug}`);
    return render(makeRepo({ owner: m.owner, slug: m.slug, title: m.title }), tab);
  };

  test("hop-giam-toc-2-cap falls back cleanly without broken /media/ requests when CDN is unset", () => {
    const html3d = renderShowcase("hop-giam-toc-2-cap", "3d");
    expect(html3d).not.toContain('src="/media/');
    expect(html3d).not.toContain('href="/media/');
    const html2d = renderShowcase("hop-giam-toc-2-cap", "2d");
    expect(html2d).not.toContain('src="/media/');
  });

  test("repo view renders owner avatar, GitHub issue/PR icons, and file-first Code (.arcl) tab", () => {
    const m = SHOWCASE_MACHINES.find((x) => x.slug === "hop-giam-toc-2-cap");
    if (!m) throw new Error("missing hop-giam-toc-2-cap");
    const html = render(makeRepo({ owner: m.owner, slug: m.slug, title: m.title }), "code");
    expect(html).toContain("avatar-circle");
    expect(html).toContain("gh-icon--open");
    expect(html).toContain("repo-section-count--open");
    expect(html).not.toContain('data-rv-section="actions"');
    expect(html).toContain("data-awb-browser");
    expect(html).toContain('data-awb-file-view="arcl" hidden');
    expect(html).toContain("data-awb-open-file=\"arcl\"");
  });

  test("steam-engine-p0003 renders WebGL2 PBR canvas", () => {
    expect(renderShowcase("steam-engine-p0003", "3d")).toContain('data-rv-webgl-steam="1"');
  });

  test("tang-toi-keo-de3 renders WebGL2 PBR canvas", () => {
    expect(renderShowcase("tang-toi-keo-de3", "3d")).toContain('data-rv-webgl-winch="1"');
  });

  test("Option C+ renders Physics Stack bar, removes + Extend, adds 4 Simulation lenses & Materials/Heat panel", () => {
    const html = renderShowcase("hop-giam-toc-2-cap", "3d");
    expect(html).toContain("data-jump-lens=");
    expect(html).not.toContain("rv-tab-extend");
    expect(html).not.toContain("+ Extend");
    expect(html).not.toContain("+ Mở rộng");
    expect(html).toContain("rv-rail-attach-link");
    expect(html).toContain('data-rv-action="open-attach"');
    for (const lens of ["solid", "fluid", "thermal", "ai"]) {
      expect(html).toContain(`data-phys-lens="${lens}"`);
    }
    expect(html).toContain('data-rv-mfg-sub="dfm"');
    expect(html).toContain('data-rv-mfg-sub="materials"');
    expect(html).toContain('data-rv-mfg-panel="materials"');
  });

  test("v2 Wave-A renders Role Switcher, banner, Knowledge Graph pills, and Merkle Seal pill", () => {
    const html = renderShowcase("hop-giam-toc-2-cap", "3d");
    expect(html).toContain("data-archee-role-btn=");
    expect(html).toContain("data-role-banner=");
    expect(html).toContain("data-kg-entity=");
    expect(html).toContain("data-rv-seal-pill");
    expect(html).toContain("🔒 Seal ");
  });

  test("v2 Wave-A shows STEP AP214 button on procedural 3D and hides it on 2D-only exams", () => {
    const procMachine = SHOWCASE_MACHINES.find((m) => m.slug === "beam-engine-pump-p0004");
    expect(procMachine).toBeDefined();
    if (procMachine) {
      const procHtml = render(
        makeRepo({ owner: procMachine.owner, slug: procMachine.slug, title: procMachine.title }),
        "3d",
      );
      expect(procHtml).toContain("data-rv-export-step");
      expect(procHtml).toContain("↓ STEP AP214");
      expect(procHtml).toContain("data-rv-pins-3d");
      expect(procHtml).toContain("data-rv-pins-2d");
      expect(procHtml).toContain("data-rv-picked-chip");
    }

    const exam2dHtml = renderShowcase("de2-hk241-gearbox", "2d");
    expect(exam2dHtml).not.toContain("data-rv-export-step");
    expect(exam2dHtml).toContain("data-rv-seal-pill");
    expect(exam2dHtml).toContain("data-rv-pins-2d");
  });

  test("v3 minimalist project page renders Universal Intake button, unified sources strip, and removes noisy New badge", () => {
    const html = renderShowcase("hop-giam-toc-2-cap", "3d");
    expect(html).toContain('data-rv-action="open-intake"');
    expect(html).toContain("data-archee-intake-strip=");
    expect(html).not.toContain("rv-tab-badge");
    expect(html).toContain('class="rv-rail-details"');
    expect(html).toContain('data-rv-role-banner-host class="rv-role-banner-host" hidden');
  });

  test("hop-giam-toc-2-cap with ?tab=code renders the Code (.arcl) tab and live 7 kW → 15 kW workbench", () => {
    const prevWindow = (globalThis as { window?: unknown }).window;
    (globalThis as { window?: unknown }).window = {
      location: { search: "?tab=code", href: "http://localhost/@archee/hop-giam-toc-2-cap?tab=code" },
      history: { state: null, replaceState: () => {} },
    };
    try {
      const m = SHOWCASE_MACHINES.find((x) => x.slug === "hop-giam-toc-2-cap");
      expect(m).toBeDefined();
      if (!m) return;
      const html = render(makeRepo({ owner: m.owner, slug: m.slug, title: m.title }), "code");
      expect(html).toMatch(/data-rv-tab="code" aria-selected="true"/);
      expect(html).toContain(".arcl");
      expect(html).toMatch(/7\s*kW/i);
      expect(html).toMatch(/15\s*kW/i);
    } finally {
      if (prevWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        (globalThis as { window?: unknown }).window = prevWindow;
      }
    }
  });
});
