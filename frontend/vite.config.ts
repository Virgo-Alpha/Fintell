import path from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": path.resolve(rootDir, "src") },
    dedupe: ["react", "react-dom"],
  },
  root: rootDir,
  build: { outDir: path.resolve(rootDir, "dist"), emptyOutDir: true },
  server: {
    port: Number(process.env.PORT) || 5173,
    host: "127.0.0.1",
    allowedHosts: true,
    proxy: {
      "/api": {
        target: process.env.DJANGO_URL || "http://127.0.0.1:8000",
        changeOrigin: true,
      },
      "/health": {
        target: process.env.DJANGO_URL || "http://127.0.0.1:8000",
      },
    },
  },
  preview: {
    port: Number(process.env.PORT) || 4173,
    host: "127.0.0.1",
    allowedHosts: true,
    proxy: {
      "/api": {
        target: process.env.DJANGO_URL || "http://127.0.0.1:8000",
        changeOrigin: true,
      },
      "/health": {
        target: process.env.DJANGO_URL || "http://127.0.0.1:8000",
      },
    },
  },
});
