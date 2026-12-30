import { api, type Bindings } from "./api"
import { policyOf } from "./policy"
import { hasPixel } from "../lib/pixel"
import home from "../out/index.html?raw"
import board from "../out/avance/index.html?raw"
import admin from "../out/admin/index.html?raw"
import pack from "../out/pack-3-zapatillas-de-agua-unisex/index.html?raw"
import chile from "../out/envios-a-todo-chile/index.html?raw"
import policies from "../out/politicas/index.html?raw"
import missing from "../out/404.html?raw"
const pages = new Map([
  ["/", home],
  ["/avance", board],
  ["/avance/", board],
  ["/admin", admin],
  ["/admin/", admin],
  ["/pack-3-zapatillas-de-agua-unisex", pack],
  ["/pack-3-zapatillas-de-agua-unisex/", pack],
  ["/envios-a-todo-chile", chile],
  ["/envios-a-todo-chile/", chile],
  ["/politicas", policies],
  ["/politicas/", policies],
])
export default {
  async fetch(request: Request, env: Bindings) {
    const { pathname } = new URL(request.url)
    if (pathname.startsWith("/api/") || pathname.startsWith("/fotos/")) return api(request, env)
    const html = pages.get(pathname)
    const body = html ?? missing
    return new Response(body, {
      status: html ? 200 : 404,
      headers: {
        "Content-Type": "text/html;charset=utf-8",
        "Content-Security-Policy": await policyOf(
          body,
          hasPixel() && (html === home || html === pack || html === chile),
        ),
        "Cache-Control": "private, no-cache",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "same-origin",
      },
    })
  },
}
