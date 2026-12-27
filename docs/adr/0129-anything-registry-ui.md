---
id: adr-0129-anything-registry-ui
seam: anything
kind: design
status: accepted
summary: "ADR 0129: serve Archee Anything as a multi-user open mechanical registry with route-split 3D, 2D, .arcl code, BOM, and build-flow preview cards."
tags: [adr, anything, registry, ui, arcl]
---

# ADR 0129: Multi-user open registry UI and build-flow preview cards for Archee Anything

## Context

`apps/anything` previously opened onto a single-purpose student portal with mock catalog data and quiz views, while the unified `/v1/anything` backend (`0020_anything_commons.sql`, `0021_anything_hardening.sql`) had already landed on `develop`. Engineers visiting `anything.archee.studio` need a BoardRepo-style open registry where every user owns multiple repositories, inspects `.arcl` source alongside 2D drawings and 3D previews in the browser, and immediately sees whether a repository has a registered build flow capable of rendering drawings.

## Decision

1. Make `/` and `/browse` the open mechanical gallery backed by `/v1/anything` via `commons-api.ts` with deterministic local fallback.
2. Add multi-user routing and profile grouping via `src/lib/users.ts`:
   - `/users` lists creators with aggregate repo, star, install, and Shop-Proven counts.
   - `/@owner` and `/@owner/starred` show each creator's repositories.
   - `/share` (alias `/new`) provides a local `.arcl` draft editor, SPDX license and visibility selectors, download, and `archee push` CLI command builder.
3. Split repository inspection into clean path-based sub-routes under `/@owner/slug`:
   - `/@owner/slug` — interactive Canvas 2D extruded 3D preview (`src/lib/preview3d.ts`) with live parameter sliders.
   - `/@owner/slug/2d` — 2D engineering drawing viewport (`geometry-seam.ts`) with DXF, STEP, and BOM exports.
   - `/@owner/slug/code` — syntax-highlighted `.arcl` source (`src/lib/arcl.ts`) with copy and download.
   - `/@owner/slug/bom` — BOM table, mating ports, verification checks, `Arc.toml` `[[deps]]` snippet, and issue reporting.
   - `/@owner/slug/revisions` — revision history, Ed25519 Seal link, and `archee clone` snippet.
4. Render a conditional build-flow preview card (`src/lib/buildflow.ts`) at the top of every repository page:
   - Registered flows (`built`, `arc`, `source_format = "arc"`, or non-empty `verify_summary`) show a passing status card with generated drawing artifact chips and quick links to 2D and `.arcl`.
   - Unconfigured repositories show a dashed setup card containing a copyable `.archee/workflows/build.md` workflow snippet.
5. Keep existing student portal routes (`/students`, `/subjects/*`, `/quiz/*`, `/lecturer`), `/parts`, and `/s/*` intact for backward compatibility.

## Costs

The 3D preview uses a pure Canvas 2D software renderer instead of WebGL/WASM B-Rep; it guarantees zero-dependency rendering everywhere and instant load times, at the cost of simplified solid shading compared to Studio's full geometry kernel. When backend workflow execution and `arc-wasm` ship, `resolveBuildFlow` can switch from tier/format/summary inference to live workflow run records without changing routes or UI structure.

## Rejected

| Option                                             | Why rejected                                                                                                        |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Keep student portal at `/`                         | Hides the open mechanical registry and blocks the BoardRepo-style explore flow requested in #4702.                  |
| Put all repo views behind `?tab=` query params     | Harder to share, link, and prerender than clean path sub-routes (`/@owner/slug/2d`, `/code`, `/bom`, `/revisions`). |
| Pull a heavy WebGL 3D library into `apps/anything` | Violates the lightweight plain-DOM bundle budget and fails in headless environments without GPU context.            |
| Always assume every repo has a build preview       | Misleads visitors on raw DXF/DWG uploads that have not registered `.archee/workflows/build.md`.                     |
