import { defineConfig } from "vite";

export default defineConfig({
  base: "/",
  server: {
    host: "127.0.0.1",
    port: 4175,
    allowedHosts: true,
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    sourcemap: false,
    target: "es2022",
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: "webgl-3d",
              test: /src[\\/]lib[\\/](webgl-|workshop-env)/,
              priority: 40,
            },
            {
              name: "machines-catalog",
              test: /src[\\/]lib[\\/](machines[\\/]|catalog\.ts)/,
              priority: 30,
            },
            {
              name: "cae-physics",
              test: /src[\\/]lib[\\/](cae-simulation|physics-lenses|tweak-physics)/,
              priority: 25,
            },
            {
              name: "kinematics",
              test: /src[\\/]lib[\\/](kinematic-diagram|part-drawings|parametric)/,
              priority: 20,
            },
          ],
        },
      },
    },
  },
});
