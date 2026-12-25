import { handleVisits, insertVisit, readVisits } from "./visits.js";

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== "/api/visits") return env.ASSETS.fetch(request);
    if (!env.DB) return new Response(null, { status: 503 });
    return handleVisits(request, {
      read: (day) => env.DB.prepare(readVisits).bind(day).first(),
      record: (day, session) => env.DB.prepare(insertVisit).bind(day, session).run(),
    }, env.TOWN_MIRROR_ORIGIN ?? "https://caohong286.github.io");
  },
};

