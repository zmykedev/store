import { api, type Bindings } from "./api"
import home from "../out/index.html?raw"
import board from "../out/avance/index.html?raw"
import admin from "../out/admin/index.html?raw"
import pack from "../out/pack-3-zapatillas-de-agua-unisex/index.html?raw"
import missing from "../out/404.html?raw"
const pages = new Map([
  ["/", home],
  ["/avance", board],
  ["/avance/", board],
  ["/admin", admin],
  ["/admin/", admin],
  ["/pack-3-zapatillas-de-agua-unisex", pack],
  ["/pack-3-zapatillas-de-agua-unisex/", pack],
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
