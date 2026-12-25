import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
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


const hostingMetadata = await readFile(".openai/hosting.json").catch((error) => {
  if (error.code !== "ENOENT") throw error;
});
if (hostingMetadata) {
  await mkdir("dist/.openai", { recursive: true });
  await writeFile("dist/.openai/hosting.json", hostingMetadata);
  await cp("drizzle", "dist/.openai/drizzle", { recursive: true });
}