import { expect, it } from "vitest"
import robots from "@/app/robots"
import sitemap from "@/app/sitemap"
import { metadata as root } from "@/app/layout"
import { metadata as home } from "@/app/page"
import { metadata as board } from "@/app/avance/page"
import { metadata as admin } from "@/app/admin/page"
import { metadata as pack, product } from "@/app/pack-3-zapatillas-de-agua-unisex/page"
import { PACK_PAGE, PACK_PRICE, SINGLE_PRICE } from "@/lib/pack"
import { SITE } from "@/lib/site"

it("deja que Google lea la tienda, pero no la administración ni el plan", () => {
  expect(root).not.toHaveProperty("robots")
  expect(root.metadataBase?.toString()).toBe(SITE + "/")
  expect(admin.robots).toEqual({ index: false, follow: false })
  expect(board.robots).toEqual({ index: false, follow: false })
  const rules = robots().rules as { disallow: string[] }
  expect(rules.disallow).toEqual(expect.arrayContaining(["/admin/", "/api/", "/avance/"]))
  expect(robots().sitemap).toBe(SITE + "/sitemap.xml")
})
it("cada página pública tiene su propia dirección", () => {
  expect(home.alternates.canonical).toBe("/")
  expect(pack.alternates.canonical).toBe(PACK_PAGE)
  expect(sitemap().map((p) => p.url)).toEqual([SITE + "/", SITE + PACK_PAGE, SITE + "/politicas/"])
})
it("la ficha del producto para Google tiene los precios de la página", () => {
  expect(product.offers.lowPrice).toBe(SINGLE_PRICE)
  expect(product.offers.highPrice).toBe(PACK_PRICE)
  expect(product.offers.priceCurrency).toBe("CLP")
  expect(product.offers.url).toBe(SITE + PACK_PAGE)
  expect(product.image.every((url) => url.startsWith(SITE + "/images/"))).toBe(true)
})
