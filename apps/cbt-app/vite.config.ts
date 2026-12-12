import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// @ts-expect-error process is a nodejs global
const host = process.env.TAURI_DEV_HOST;

// https://vite.dev/config/
export default defineConfig(async ({ mode }) => ({
  plugins: [react()],
  base: mode === "web" ? "/cbt-app/" : "./",

  // Vite options tailored for Tauri development and only applied in `tauri dev` or `tauri build`
  //
  // 1. prevent Vite from obscuring rust errors
  clearScreen: false,
  // 2. tauri expects a fixed port, fail if that port is not available
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host
      ? {
        protocol: "ws",
        host,
        port: 1421,
      }
      : undefined,
    watch: {
      // 3. tell Vite to ignore watching `src-tauri`
      ignored: ["**/src-tauri/**"],
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const norm = id.replace(/\\/g, "/");
          if (!norm.includes("/node_modules/")) return undefined;
          if (norm.includes("/node_modules/hyperformula/")) return "vendor-hyperformula";
          if (
            norm.includes("/node_modules/@tiptap/") ||
            norm.includes("/node_modules/prosemirror-")
          ) {
            return "vendor-tiptap";
          }
          if (norm.includes("/node_modules/katex/")) return "vendor-katex";
          if (norm.includes("/node_modules/@tauri-apps/")) return "vendor-tauri";
          if (norm.includes("/node_modules/lucide-react/")) return "vendor-icons";
          if (
            norm.includes("/node_modules/react/") ||
            norm.includes("/node_modules/react-dom/") ||
            norm.includes("/node_modules/scheduler/")
          ) {
            return "vendor-react";
          }
          return undefined;
        },
      },
    },
  },
}));
