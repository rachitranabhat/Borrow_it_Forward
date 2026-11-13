import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// In development the web client runs on Vite (5173) and proxies /api to the
// API server (3000). In the demo/production mode the API server serves the
// built client itself, so there is a single origin and a single port.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
    proxy: {
      "/api": { target: "http://localhost:3000", changeOrigin: false },
    },
  },
  build: {
    outDir: "dist",
    sourcemap: false,
  },
});
