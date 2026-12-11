import { existsSync, readFileSync, writeFileSync, unlinkSync, readdirSync } from "node:fs"
import { resolve, join } from "node:path"
import { pathToFileURL } from "node:url"
import { gzipSync } from "node:zlib"

export const MAX_ASSET_BYTES = 25 * 1024 * 1024
export const DEFAULT_CHUNK_BYTES = 20 * 1024 * 1024

function removeExistingCompressedAssets(apiDir) {
  for (const name of readdirSync(apiDir)) {
    if (
      name === "search-index.json.gz" ||
      name === "search-index.manifest.json" ||
      name.startsWith("search-index.json.gz.")
    ) {
      unlinkSync(join(apiDir, name))
    }
  }
}

export function prepareDocsPages(
  outputDir,
  { maxAssetBytes = MAX_ASSET_BYTES, chunkBytes = DEFAULT_CHUNK_BYTES } = {}
) {
  const apiDir = join(outputDir, "api")
  const indexPath = join(apiDir, "search")
  const compressedPath = join(apiDir, "search-index.json.gz")
  const manifestPath = join(apiDir, "search-index.manifest.json")
  if (!existsSync(indexPath) && (existsSync(compressedPath) || existsSync(manifestPath))) return

  if (chunkBytes <= 0 || chunkBytes > maxAssetBytes) {
    throw new Error("Chunk size must be positive and within the Cloudflare Pages asset limit")
  }

  const index = readFileSync(indexPath)
  if (index.byteLength <= maxAssetBytes) return

  const compressed = gzipSync(index, { level: 9 })
  removeExistingCompressedAssets(apiDir)

  if (compressed.byteLength <= maxAssetBytes) {
    writeFileSync(compressedPath, compressed)
  } else {
    const parts = []
    for (
      let offset = 0, partIndex = 0;
      offset < compressed.byteLength;
      offset += chunkBytes, partIndex++
    ) {
      const slice = compressed.subarray(
        offset,
        Math.min(offset + chunkBytes, compressed.byteLength)
      )
      const name = `search-index.json.gz.${partIndex}`
      writeFileSync(join(apiDir, name), slice)
      parts.push(`/api/${name}`)
    }
    writeFileSync(manifestPath, JSON.stringify({ version: 1, parts }) + "\n")
  }

  writeFileSync(
    join(outputDir, "_worker.js"),
    readFileSync(new URL("./docs-search-worker.mjs", import.meta.url))
  )
  writeFileSync(
    join(outputDir, "_routes.json"),
    JSON.stringify({ version: 1, include: ["/api/search", "/api/search/"], exclude: [] })
  )
  unlinkSync(indexPath)
  console.log(
    `Prepared complete docs search index: ${index.byteLength} → ${compressed.byteLength} bytes` +
      (compressed.byteLength > maxAssetBytes
        ? ` (${Math.ceil(compressed.byteLength / chunkBytes)} parts)`
        : "")
  )
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  prepareDocsPages(resolve(process.argv[2] ?? "out"))
}
