import { readFileSync, existsSync, statSync } from "node:fs"
import { resolve, sep, extname } from "node:path"
import worker from "../dist/server/index.js"
import { cacheOf } from "./cache.mjs"
const base = resolve("dist/client")
const types = {
  ".html": "text/html",
  ".js": "application/javascript",
  ".webp": "image/webp",
  ".glb": "model/gltf-binary",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".txt": "text/plain",
}
export async function preview(request, env) {
  const { pathname } = new URL(request.url)
  const file = resolve(base, "." + decodeURIComponent(pathname))
  if (file.startsWith(base + sep) && existsSync(file) && statSync(file).isFile()) {
    return new Response(readFileSync(file), {
      headers: {
        "Content-Type": types[extname(file)] || "application/octet-stream",
        "Cache-Control": cacheOf(pathname) ?? "no-cache",
      },
    })
  }
  return worker.fetch(request, env)
}
