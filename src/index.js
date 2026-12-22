const json = (value, status = 200) => new Response(JSON.stringify(value), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
});

function upstreamUrl(origin, request) {
  const source = new URL(request.url);
  const target = new URL(origin.replace(/\/$/, ""));
  target.pathname = source.pathname;
  target.search = source.search;
  return target;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const isBackendRoute = url.pathname.startsWith("/api/") || url.pathname.startsWith("/preview/");

    if (url.pathname === "/api/health") {
      return json({ ok: true, service: "dear-imgui-studio-worker", compilerConfigured: Boolean(env.COMPILER_ORIGIN) });
    }

    if (isBackendRoute) {
      if (!env.COMPILER_ORIGIN) {
        return json({
          ok: false,
          code: "COMPILER_ORIGIN_NOT_CONFIGURED",
          message: "A interface está publicada. Configure COMPILER_ORIGIN com a URL do serviço Emscripten para habilitar salvar, compilar e carregar previews.",
        }, 503);
      }

      const forwarded = new Request(upstreamUrl(env.COMPILER_ORIGIN, request), request);
      forwarded.headers.set("x-imgui-edge", "cloudflare-worker");
      const response = await fetch(forwarded);
      const headers = new Headers(response.headers);
      headers.set("access-control-allow-origin", url.origin);
      headers.set("cache-control", "no-store");
      return new Response(response.body, { status: response.status, headers });
    }

    return env.ASSETS.fetch(request);
  },
};
