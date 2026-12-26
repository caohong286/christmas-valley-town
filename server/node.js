import { createServer } from "node:http";
import { createReadStream, mkdirSync, readFileSync, statSync } from "node:fs";
import { extname, isAbsolute, relative, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { handleVisits, insertVisit, readVisits } from "./visits.js";

const root = fileURLToPath(new URL("../dist/client/", import.meta.url));
const dbPath = process.env.TOWN_DB_PATH || fileURLToPath(new URL("../data/visits.sqlite", import.meta.url));
mkdirSync(dirname(dbPath), { recursive: true });
const db = new DatabaseSync(dbPath);
db.exec("PRAGMA journal_mode=WAL; PRAGMA busy_timeout=3000");
db.exec("BEGIN IMMEDIATE");
try {
  if (!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='tour_sessions'").get()) {
    db.exec(readFileSync(new URL("../drizzle/0000_visits.sql", import.meta.url), "utf8"));
  }
  db.exec("COMMIT");
} catch (error) {
  db.exec("ROLLBACK");
  throw error;
}
const insert = db.prepare(insertVisit);
const read = db.prepare(readVisits);
const storage = { read: (day) => read.get(day), record: (day, session) => insert.run(day, session) };
const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".glb": "model/gltf-binary",
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".webp": "image/webp",
  ".txt": "text/plain; charset=utf-8",
};
const host = process.env.TOWN_HOST || "127.0.0.1";
const port = Number(process.env.PORT || "8080");
const publicOrigin = new URL(process.env.TOWN_ORIGIN || `http://${host}:${port}`).origin;

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, publicOrigin);
    if (url.origin !== publicOrigin) return res.writeHead(400).end();
    if (url.pathname === "/api/visits") {
      const headers = new Headers();
      for (const name of ["content-type", "origin", "content-length"]) {
        if (req.headers[name]) headers.set(name, req.headers[name]);
      }
      let body;
      if (req.method === "POST") {
        body = "";
        for await (const chunk of req) {
          body += chunk;
          if (body.length > 192) {
            res.writeHead(413).end();
            return;
          }
        }
      }
      const response = await handleVisits(
        new Request(url, { method: req.method, headers, body }),
        storage,
        process.env.TOWN_MIRROR_ORIGIN,
      );
      return res.writeHead(response.status, Object.fromEntries(response.headers)).end(await response.text());
    }
    if (req.method !== "GET" && req.method !== "HEAD") return res.writeHead(405).end();
    const pathname = url.pathname === "/" ? "/index.html" : decodeURIComponent(url.pathname);
    const file = resolve(root, "." + pathname);
    const pathFromRoot = relative(root, file);
    if (pathFromRoot.startsWith("..") || isAbsolute(pathFromRoot)) return res.writeHead(404).end();
    const info = statSync(file, { throwIfNoEntry: false });
    const mime = contentTypes[extname(file)];
    if (!info?.isFile() || !mime) return res.writeHead(404).end();
    res.writeHead(200, { "content-type": mime, "content-length": info.size,
      "cache-control": pathname === "/index.html" ? "no-cache" : "public, max-age=300" });
    if (req.method === "HEAD") return res.end();
    const stream = createReadStream(file);
    stream.on("error", () => res.destroy());
    stream.pipe(res);
  } catch {
    if (res.headersSent) return res.destroy();
    res.writeHead(500).end();
  }
});
server.listen(port, host, () => console.log(`Christmas Valley Town is listening at ${publicOrigin}`));

