import { readdirSync } from "node:fs";
import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  build: {
    rollupOptions: {
      input: readdirSync(new URL(".", import.meta.url)).filter((name) =>
        name.endsWith(".html"),
      ),
      output: { manualChunks: { three: ["three"] } },
    },
  },
});
