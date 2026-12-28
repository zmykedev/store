import { api, type Bindings } from "./api"
import home from "../out/index.html?raw"
import board from "../out/avance/index.html?raw"
import admin from "../out/admin/index.html?raw"
import missing from "../out/404.html?raw"
const pages = new Map([
  ["/", home],
  ["/avance", board],
  ["/avance/", board],
  ["/admin", admin],
  ["/admin/", admin],
])
export default {
  async fetch(request: Request, env: Bindings) {
    const { pathname } = new URL(request.url)
    if (pathname.startsWith("/api/")) return api(request, env)
    const html = pages.get(pathname)
    return new Response(html ?? missing, {
      status: html ? 200 : 404,
      headers: {
        "Content-Type": "text/html;charset=utf-8",
        "Cache-Control": "private, no-cache",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "same-origin",
      },
    })
  },
}
