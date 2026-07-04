import { defineConfig } from "vite";

// Relative base so the built app works when served from any subpath
// (including opening the local `dist/` through a simple static server).
export default defineConfig({
  base: "./",
  build: {
    target: "es2020",
    outDir: "dist",
  },
});
