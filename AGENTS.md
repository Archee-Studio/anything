# Archee Anything

Next.js App Router (static export to `./dist`) + React 19 open mechanical registry powered by Bun: `src/app/*` defines static prerendered routes and mounts `AnythingAppShell` -> `src/lib/anything-app.ts`, which routes `/` and `/explore` (and the old `/browse`) to the project gallery, `/users` to the creator directory, `/@owner` to user profiles, `/@owner/slug` (`/{2d,code,bom,revisions}`) to the project detail view, `/share` to the `.arcl` draft previewer, `/sync` to GitHub `.arcl` repository sync, `/feedback` to feedback & roadmap, `/parts` to the parametric workbench, and `/s/*` to Seal verification.

## Map of `src`

| Module       | Job                                                              |
| ------------ | ---------------------------------------------------------------- |
| `app`        | Next.js App Router layout, metadata, JSON-LD, and static routes  |
| `components` | React client wrapper (`AnythingAppShell`) mounting the v3 engine |
| `lib`        | app router/shell, env, part maths, 3D/2D/WebGL, `.arcl`, exports |
| `views`      | v3 screen modules and shared stylesheets                         |
| `data`       | catalog, showcase machines, and seal records                     |
| `types`      | catalog part and parameter shapes                                |

## Map of `src/lib`

| Module              | Job                                                  |
| ------------------- | ---------------------------------------------------- |
| `env`               | `NEXT_PUBLIC_*` / `VITE_*` runtime env resolution    |
| `anything-app`      | mounts the v3 site and switches views by address     |
| `routes`            | address and query string to view                     |
| `catalog`           | filters and finds parts                              |
| `taxonomy`          | machine types and part kinds read from a design      |
| `commons-api`       | live `/v1/anything` client with offline fallback     |
| `github-sync`       | GitHub `.arcl` source fetch, publish and connections |
| `users`             | multi-user profile directory and stats grouping      |
| `arcl`              | `.arcl` source generator and syntax highlighter      |
| `buildflow`         | detects registered `.arcl` build flow preview        |
| `preview3d`         | interactive 3D Canvas viewer and card SVG thumbs     |
| `configurator-link` | encode and decode shareable part parameter URLs      |
| `parametric`        | parameter limits, gear outline and metrics           |
| `geometry.worker`   | builds part geometry off the page thread             |
| `geometry-seam`     | the part preview viewport                            |
| `exporters`         | DXF, AP242 B-Rep STEP, BOM download and Studio       |
| `upload-client`     | presigned upload of a drawing                        |
| `seal`              | verifies a signed seal record                        |
| `qr`                | QR code drawing                                      |
| `tweak-physics`     | snap and rollback while dragging a parameter         |
| `jsonld`, `html`    | escaped structured data and markup                   |
| `analytics`         | visit counting beacon                                |

## Map of `src/views`

| Module    | Job                                             |
| --------- | ----------------------------------------------- |
| `explore` | every public design, by machine type and part   |
| `users`   | creator directory (`/users`)                    |
| `profile` | user profile and repo grid (`/@owner`)          |
| `share`   | `.arcl` draft editor and CLI command builder    |
| `sync`    | GitHub repository preview, sync and connections |
| `repo`    | `/@owner/slug/{,2d,code,bom,revisions}` views   |
| `catalog` | part cards and parameter workbench              |
| `seal`    | seal check result                               |
