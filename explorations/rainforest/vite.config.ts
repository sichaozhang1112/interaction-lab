import { defineConfig, searchForWorkspaceRoot } from "vite";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

export default defineConfig({
  server: {
    fs: {
      allow: [
        searchForWorkspaceRoot(fileURLToPath(new URL(".", import.meta.url))),
        fileURLToPath(
          new URL(
            "../../assets/explorations/cyanotype/paper/",
            import.meta.url,
          ),
        ),
      ],
    },
  },
  publicDir: fileURLToPath(
    new URL("../../assets/explorations/rainforest/runtime/", import.meta.url),
  ),
  plugins: [
    {
      name: "save-local-garden-model",
      configureServer(server) {
        // Local-only output for the scene's user-triggered export button. The path
        // is fixed; this endpoint cannot write arbitrary files or accept remote clients.
        server.middlewares.use("/__garden-export", async (req, res) => {
          const address = req.socket.remoteAddress;
          if (
            req.method !== "POST" ||
            !["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(address ?? "")
          ) {
            res.statusCode = 403;
            res.end();
            return;
          }
          try {
            const chunks: Buffer[] = [];
            let size = 0;
            for await (const chunk of req) {
              size += chunk.length;
              if (size > 64 * 1024 * 1024) {
                res.statusCode = 413;
                res.end();
                return;
              }
              chunks.push(Buffer.from(chunk));
            }
            const data = Buffer.concat(chunks);
            if (
              data.length < 20 ||
              data.toString("ascii", 0, 4) !== "glTF" ||
              data.readUInt32LE(4) !== 2 ||
              data.readUInt32LE(8) !== data.length
            ) {
              res.statusCode = 400;
              res.end();
              return;
            }
            const directory = fileURLToPath(
              new URL(
                "../../assets/explorations/rainforest/runtime/models/",
                import.meta.url,
              ),
            );
            await mkdir(directory, { recursive: true });
            const filename = req.url?.includes("kind=model")
              ? "living-weave-model-garden.glb"
              : "living-weave-painted-garden.glb";
            await writeFile(`${directory}${filename}`, data);
            res.setHeader("Content-Type", "application/json");
            res.end(
              JSON.stringify({
                url: `/models/${filename}`,
              }),
            );
          } catch {
            res.statusCode = 500;
            res.end();
          }
        });
      },
    },
  ],
  build: {
    rollupOptions: {
      input: {
        rainforest: "index.html",
        tree: "tree.html",
        cyanotype: "cyanotype.html",
        cyanotypeScene: "cyanotype-scene.html",
        halftoneStudies: "halftone-studies.html",
        cyanotypeHome: "cyanotype-home.html",
        cyanotypePaper: "cyanotype-paper.html",
        cyanotypeObject: "cyanotype-object.html",
        cyanotypeButterfly: "cyanotype-butterfly.html",
        cyanotypeSpider: "cyanotype-spider.html",
        cyanotypeWeb: "cyanotype-web.html",
        cyanotypeDreamcatcher: "cyanotype-dreamcatcher.html",
        colorStudies: "color-studies.html",
        mutedColors: "color-studies-muted.html",
        contemporaryColors: "contemporary-colors.html",
        sketch: "sketch.html",
      },
      output: { manualChunks: { three: ["three"] } },
    },
  },
});
