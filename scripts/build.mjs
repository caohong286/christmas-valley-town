import { mkdir, writeFile } from "node:fs/promises";
import { build } from "esbuild";

await mkdir("dist/server", { recursive: true });
await build({
  entryPoints: ["src/app.js"],
  outfile: "dist/client/town-app.js",
  bundle: true,
  format: "esm",
  minify: true,
  legalComments: "external",
});
await build({
  entryPoints: ["server/worker.js"],
  outfile: "dist/server/index.js",
  bundle: true,
  format: "esm",
});
const wrangler = {
  name: "christmas-valley-town",
  main: "index.js",
  compatibility_date: "2026-05-15",
  assets: { directory: "../client", binding: "ASSETS", run_worker_first: ["/api/*"] },
};
await writeFile("dist/server/wrangler.json", JSON.stringify(wrangler, null, 2) + "\n");

