// Pages serves precompressed assets before applying _headers, which can leave
// the browser with an extra gzip layer. Set encoding on the response itself,
// and reassemble chunked gzip assets when the compressed index exceeds the
// single-asset 25 MiB Cloudflare Pages cap.
const SEARCH_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Content-Encoding": "gzip",
  "Cache-Control": "public, max-age=0, must-revalidate, no-transform",
}

function concatStreams(bodies) {
  let index = 0
  let reader = null
  return new ReadableStream({
    async pull(controller) {
      while (true) {
        if (!reader) {
          if (index >= bodies.length) {
            controller.close()
            return
          }
          const body = bodies[index++]
          if (!body) continue
          reader = body.getReader()
        }
        const { done, value } = await reader.read()
        if (done) {
          reader.releaseLock()
          reader = null
          continue
        }
        controller.enqueue(value)
        return
      }
    },
    async cancel(reason) {
      if (reader) {
        await reader.cancel(reason)
        reader.releaseLock()
        reader = null
      }
      while (index < bodies.length) {
        const body = bodies[index++]
        if (body) await body.cancel(reason)
      }
    },
  })
}

const docsSearchWorker = {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (url.pathname !== "/api/search" && url.pathname !== "/api/search/") {
      return env.ASSETS.fetch(request)
    }
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } })
    }

    const singleUrl = new URL(url)
    singleUrl.pathname = "/api/search-index.json.gz"
    singleUrl.search = ""
    const asset = await env.ASSETS.fetch(new Request(singleUrl))
    if (asset.ok) {
      return new Response(request.method === "HEAD" ? null : asset.body, {
        encodeBody: "manual",
        headers: SEARCH_HEADERS,
      })
    }
    if (asset.status !== 404) return asset

    const manifestUrl = new URL(url)
    manifestUrl.pathname = "/api/search-index.manifest.json"
    manifestUrl.search = ""
    const manifestRes = await env.ASSETS.fetch(new Request(manifestUrl))
    if (!manifestRes.ok) return asset

    const manifest = await manifestRes.json()
    const parts = Array.isArray(manifest?.parts) ? manifest.parts : []
    if (parts.length === 0) return asset

    const responses = []
    for (const partPath of parts) {
      if (typeof partPath !== "string" || !partPath.startsWith("/api/search-index.json.gz.")) {
        return new Response("Invalid search index manifest", { status: 500 })
      }
      const partUrl = new URL(url)
      partUrl.pathname = partPath
      partUrl.search = ""
      const partRes = await env.ASSETS.fetch(new Request(partUrl))
      if (!partRes.ok) {
        for (const prior of responses) await prior.body?.cancel()
        return partRes
      }
      responses.push(partRes)
    }

    if (request.method === "HEAD") {
      for (const partRes of responses) await partRes.body?.cancel()
      return new Response(null, { encodeBody: "manual", headers: SEARCH_HEADERS })
    }

    return new Response(concatStreams(responses.map((partRes) => partRes.body)), {
      encodeBody: "manual",
      headers: SEARCH_HEADERS,
    })
  },
}

export default docsSearchWorker
