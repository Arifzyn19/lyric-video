// Proxy tipis ke apps/api. Allowlist rute, teruskan status/error apa adanya,
// JANGAN buffer SSE atau file besar (stream langsung).
import { getRequestURL, readBody } from "h3";

const ALLOWED = new Set([
  "/lyrics/search",
  "/lyrics/select",
  "/codegen/generate",
  "/media/meta",
  "/media/search",
  "/media/from-url",
  "/media/upload",
  "/media/job",
  "/render",
]);

const isAllowed = (path: string): boolean => {
  const clean = (path.split("?")[0] ?? path).replace(/\/$/, "");
  if (ALLOWED.has(clean)) return true;
  // sub-path: /media/job/:id, /render/:id, /render/:id/events, /render/:id/cancel
  return /^\/(media\/job|render)\/[^/]+(\/(events|cancel))?$/.test(clean);
};

export default defineEventHandler(async (event) => {
  const url = getRequestURL(event);
  // buang prefix mount /api/proxy -> path API sebenarnya
  const target = url.pathname.replace(/^\/api\/proxy/, "") || "/";
  if (!isAllowed(target)) {
    setResponseStatus(event, 404);
    return { error: "rute tidak diizinkan" };
  }

  const base = useRuntimeConfig(event).apiBase as string;
  const qs = url.search;
  const headers = new Headers();
  const ct = event.node.req.headers["content-type"];
  if (ct) headers.set("content-type", ct);

  // teruskan body apa adanya (termasuk multipart) tanpa parse ulang
  const method = event.node.req.method ?? "GET";
  const stream = method === "GET" || method === "HEAD" ? undefined : event.node.req;

  const upstream = await $fetch.raw(`${base}${target}${qs}`, {
    method,
    headers,
    body: stream,
    // SSE & file besar: jangan buffer, teruskan respons apa adanya
    responseType: target.endsWith("/events") ? "stream" : undefined,
    ignoreResponseError: true,
  } as Parameters<typeof $fetch.raw>[1]);

  setResponseStatus(event, upstream.status);
  for (const [k, v] of Object.entries(upstream.headers)) {
    if (k === "content-encoding" || k === "transfer-encoding" || k === "connection") continue;
    setResponseHeader(event, k, v as string);
  }
  // SSE: pastikan tidak ada buffering di sisi Nitro
  if (target.endsWith("/events")) {
    setResponseHeader(event, "x-accel-buffering", "no");
    setResponseHeader(event, "cache-control", "no-cache, no-transform");
  }
  return upstream._data ?? upstream.body;
});