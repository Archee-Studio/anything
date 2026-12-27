# Archee Anything

Open mechanical registry for sharing `.arcl` source code, interactive 3D previews, 2D engineering drawings, BOMs, and Ed25519 Check Seals.

- **Browse (`/` & `/browse`)** — searchable project gallery with deterministic SVG 2D/isometric thumbnails and category/tier/format filters.
- **Creators (`/users`) & Profiles (`/@owner`, `/@owner/starred`)** — multi-user directory where each creator owns multiple repositories.
- **Repository Detail (`/@owner/slug/*`)**:
  - `/@owner/slug` — interactive Canvas 2D extruded **3D Preview** with orbit, zoom, and live parameter sliders.
  - `/@owner/slug/2d` — **2D Drawing** viewport with DXF, STEP, and BOM CSV exports.
  - `/@owner/slug/code` — syntax-highlighted **`.arcl` Code** viewer with copy & download.
  - `/@owner/slug/bom` — **BOM & Specs**, mating ports, verification checks, `Arc.toml` `[[deps]]` snippet, and issue reporting.
  - `/@owner/slug/revisions` — **Revisions & Seal** history, Ed25519 Seal link, and `archee clone` snippet.
- **Build-Flow Preview Card** — detects whether a repository has registered `.archee/workflows/build.md` to show passing drawing artifact chips or a copyable setup snippet.
- **Share (`/share`, alias `/new`)** — local `.arcl` draft editor with SPDX license and visibility selectors (`public`, `unlisted`, `private`) and `archee push` command builder.
- **Parametric Workbench (`/parts`)** and **Seal Verification (`/s/:sealId`)**.

## Development

```bash
bun install
bun run dev
```

## Checks

```bash
bun run format:check
bun run typecheck
bun run lint
bun test
bun run build
```

## Architecture Decisions

- [ADR 0129: Multi-user open registry UI and build-flow preview cards](docs/adr/0129-anything-registry-ui.md)
