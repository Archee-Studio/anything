![Archee Anything — a machined steel spur gear with a keyed bore](.github/assets/banner.png)

## Right gear, wrong bore?

Archee Anything is an open registry for mechanical designs built with **Next.js (App Router)**, **React 19**, **TypeScript**, and **Bun**. Browse projects and revisions, or use the parametric workbench to adapt a part.

```sh
bun install && bun run dev
```

The local development server uses `https://api.tryarchee.tech` by default. Set
`NEXT_PUBLIC_API_BASE` (or `VITE_API_BASE`) to override the API; production builds default to
`https://api.archee.studio`. Static export builds write directly to `./dist` for Cloudflare
Workers Static Assets (`wrangler.jsonc` and `wrangler.staging.jsonc`).

Open `/parts`, select the ISO 53 spur gear and change the bore diameter to match your shaft. Export the model as STEP or the drawing as DXF.

Open `/sync` to connect a GitHub repository, preview its `.arcl` sources across a branch or folder, and publish the bundle to Archee Anything.

Repository source files, previews and exports are unavailable until connected to stored repository content.
