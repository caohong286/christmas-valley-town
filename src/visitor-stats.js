const formatter = new Intl.NumberFormat("zh-CN");
const endpoint = document.querySelector('meta[name="town-visits-endpoint"]')?.content || "api/visits";
let session;
let registeredDay;
let request;

function tourSession() {
  if (session) return session;
  try {
    const saved = sessionStorage.getItem("town-tour-v1");
    if (/^[a-f0-9]{32}$/.test(saved ?? "")) return session = saved;
  } catch {}
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  session = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  try { sessionStorage.setItem("town-tour-v1", session); } catch {}
  return session;
}

export async function updateVisits(element) {
  if (request) return;
  request = (async () => {
    try {
      const day = new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
      const options = registeredDay === day ? {} : {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ session: tourSession() }),
      };
      const response = await fetch(endpoint, { ...options, cache: "no-store", credentials: "omit" });
      if (!response.ok) throw new Error("Visit statistics unavailable");
      const { total, today } = await response.json();
      if (!Number.isSafeInteger(total) || !Number.isSafeInteger(today)) throw new Error("Invalid statistics");
      registeredDay = day;
      element.textContent = "今日 " + formatter.format(today) + " 次 · 累计 " + formatter.format(total) + " 次";
    } catch {
      element.textContent = "游览统计暂不可用";
    }
  })();
  try { await request; } finally { request = undefined; }
}

