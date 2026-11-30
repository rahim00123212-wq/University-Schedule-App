import { getStore } from "@netlify/blobs";

const MAX_BYTES = 6 * 1024 * 1024;
const KEY = "shared-schedule";
const HEADERS = { "Content-Type": "application/json", "Cache-Control": "no-store" };
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: HEADERS });

export default async req => {
  const store = getStore({ name: "barname-sync", consistency: "strong" });

  if (req.method === "GET") {
    const rec = await store.get(KEY, { type: "json" });
    return json(rec || { data: null, updatedAt: 0 });
  }

  if (req.method === "PUT") {
    const text = await req.text();
    if (text.length > MAX_BYTES) return json({ error: "too_large" }, 413);
    let body;
    try { body = JSON.parse(text); } catch { return json({ error: "bad_json" }, 400); }
    if (!body || typeof body.data !== "object" || body.data === null) return json({ error: "bad_data" }, 400);
    const rec = { data: body.data, updatedAt: Date.now() };
    await store.setJSON(KEY, rec);
    return json({ updatedAt: rec.updatedAt });
  }

  return json({ error: "method_not_allowed" }, 405);
};

export const config = { path: "/api/sync" };
