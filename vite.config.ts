import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const host = process.env.TAURI_DEV_HOST;

export default defineConfig({
  plugins: [react(), tailwindcss()],
  clearScreen: false,
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalized = id.replace(/\\/g, "/");
          if (!normalized.includes("/node_modules/")) {
            return undefined;
          }
          if (normalized.includes("/node_modules/hls.js/")) {
            return "vendor-hls";
          }
          if (
            normalized.includes("/node_modules/motion/") ||
            normalized.includes("/node_modules/framer-motion/") ||
            normalized.includes("/node_modules/motion-dom/") ||
            normalized.includes("/node_modules/motion-utils/")
          ) {
            return "vendor-motion";
          }
          if (normalized.includes("/node_modules/@tauri-apps/")) {
            return "vendor-tauri";
          }
          if (
            normalized.includes("/node_modules/react/") ||
            normalized.includes("/node_modules/react-dom/") ||
            normalized.includes("/node_modules/scheduler/")
          ) {
            return "vendor-react";
          }
          return undefined;
        },
      },
    },
  },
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
      ignored: ["**/src-tauri/**"],
    },
  },
});
