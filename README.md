# Archee Anything

Open mechanical registry for sharing `.arcl` source code, interactive 3D previews, 2D engineering drawings, BOMs, and Ed25519 Check Seals.

- **Browse (`/` & `/browse`)** — searchable project gallery with deterministic SVG 2D/isometric thumbnails and category/tier/format filters.
- **Creators (`/users`) & Profiles (`/@owner`, `/@owner/starred`)** — multi-user directory where each creator owns multiple repositories.
- **Repository Detail (`/@owner/slug/*`)** — registry metadata and revisions, plus private fork. Source files, previews, build status, and exports are unavailable until connected to stored repository content; a revision alone does not prove a source bundle exists.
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
