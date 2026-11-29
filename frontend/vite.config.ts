import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const root = fileURLToPath(new URL("..", import.meta.url));

export default defineConfig({
  plugins: [react()],
  // The app imports the tariff JSON from data/tariffs at the repo root.
  server: { port: 5174, fs: { allow: [root] } },
  build: { outDir: "dist", sourcemap: true },
});
