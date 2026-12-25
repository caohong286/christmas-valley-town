export const insertVisit = "INSERT OR IGNORE INTO tour_sessions (day, session_id) VALUES (?, ?)";
export const readVisits = `SELECT COALESCE(SUM(visits), 0) AS total,
  COALESCE(MAX(CASE WHEN day = ? THEN visits END), 0) AS today FROM tour_counts`;

export async function handleVisits(request, storage, mirrorOrigin) {
  const day = new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
  const origin = request.headers.get("origin");
  const isMirror = origin && origin === mirrorOrigin;
  if (origin && !isMirror && origin !== new URL(request.url).origin) {
    return new Response(null, { status: 403 });
  }
  const headers = new Headers({ "cache-control": "no-store", vary: "Origin" });
  if (isMirror) headers.set("access-control-allow-origin", origin);
  if (request.method === "OPTIONS" && isMirror) {
    headers.set("access-control-allow-methods", "GET, POST, OPTIONS");
    headers.set("access-control-allow-headers", "content-type");
    return new Response(null, { status: 204, headers });
  }
  if (request.method === "GET") {
    return Response.json(await storage.read(day), { headers });
  }
  if (request.method !== "POST") {
    return new Response(null, { status: 405, headers: { allow: "GET, POST" } });
  }
  if (!/^application\/json\b/i.test(request.headers.get("content-type") ?? "")) {
    return new Response(null, { status: 415 });
  }
  if (Number(request.headers.get("content-length")) > 192) {
    return new Response(null, { status: 413 });
  }
  let payload;
  try {
    const text = await request.text();
    if (text.length > 192) return new Response(null, { status: 413 });
    payload = JSON.parse(text);
  } catch {
    return new Response(null, { status: 400 });
  }
  if (typeof payload?.session !== "string" || !/^[a-f0-9]{32}$/.test(payload.session)) {
    return new Response(null, { status: 400 });
  }
  await storage.record(day, payload.session);
  return Response.json(await storage.read(day), { headers });
}

