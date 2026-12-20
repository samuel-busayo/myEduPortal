import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

// @ts-expect-error process is a nodejs global
const host = process.env.TAURI_DEV_HOST;

/**
 * Keeps only modern WOFF2 KaTeX fonts in bundled desktop/Android WebView outputs
 * so duplicate TTF/WOFF fallbacks are not embedded inside every native ABI binary.
 */
function stripLegacyKatexFonts(): Plugin {
  return {
    name: "strip-legacy-katex-fonts",
    apply: "build",
    enforce: "post",
    generateBundle(_options, bundle) {
      for (const [fileName, chunk] of Object.entries(bundle)) {
        if (/KaTeX_[^/\\]+\.(ttf|woff)$/i.test(fileName)) {
          delete bundle[fileName];
          continue;
        }
        if (chunk.type === "asset" && fileName.endsWith(".css") && typeof chunk.source === "string") {
          chunk.source = chunk.source.replace(
            /,url\([^)]*KaTeX_[^)]+\.(?:woff|ttf)\)\s*format\(["'](?:woff|truetype)["']\)/gi,
            ""
          );
        }
      }
    },
  };
}

// https://vite.dev/config/
export default defineConfig(async () => ({
  plugins: [react(), stripLegacyKatexFonts()],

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
}));
