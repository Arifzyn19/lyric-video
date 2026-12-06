// Alamat API hanya di sisi server (tidak terekspos ke browser).
export default defineNuxtConfig({
  compatibilityDate: "2025-01-01",
  devtools: { enabled: false },
  typescript: { strict: true },
  runtimeConfig: {
    apiBase: process.env.API_BASE ?? "http://127.0.0.1:2001", // server-only (proxy Nitro -> VPS)
    public: {
      title: "Lyric Code Video",
      // domain API publik (browser -> VPS langsung utk SSE)
      apiBaseBrowser: process.env.API_BASE_BROWSER ?? "http://127.0.0.1:2001",
    },
  },
  nitro: {
    preset: "vercel", // deploy web di Vercel (serverless/edge)
  },
  app: {
    head: {
      htmlAttrs: { lang: "id" },
      title: "Lyric Code Video",
      meta: [
        { charset: "utf-8" },
        { name: "viewport", content: "width=device-width, initial-scale=1" },
        { name: "description", content: "Buat video lirik bergaya kode dari judul lagu atau link YouTube. Pemakaian pribadi." },
      ],
    },
  },
});