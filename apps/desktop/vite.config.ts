import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "url";

const root = fileURLToPath(new URL(".", import.meta.url));

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      // Map bare package imports to monorepo source
      { find: /^@lumi\/tokens\/styles\.css$/, replacement: `${root}../../packages/tokens/src/styles.css` },
      { find: /^@lumi\/tokens(\/|$)/, replacement: `${root}../../packages/tokens/src/` },
      { find: /^@lumi\/ui(\/|$)/, replacement:     `${root}../../packages/ui/src/` },
    ],
  },
  // Tauri expects a fixed port for dev
  server: {
    port: 1420,
    strictPort: true,
    watch: {
      // Tell Vite to watch the workspace packages too
      ignored: ["**/src-tauri/**"],
    },
  },
  // Prevent Vite from obscuring Rust errors
  clearScreen: false,
  // Tauri: use relative paths in production build
  build: {
    // Tauri uses Chromium on Windows/Linux, WebKit on macOS
    target: ["es2021", "chrome105", "safari15"],
    minify: !process.env.TAURI_DEBUG ? "esbuild" : false,
    sourcemap: !!process.env.TAURI_DEBUG,
    outDir: "dist",
  },
  envPrefix: ["VITE_", "TAURI_"],
});
