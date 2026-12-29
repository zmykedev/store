import { expect, it } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import Layout, { metadata, viewport } from "@/app/layout"
import NotFound from "@/app/not-found"
import worker from "@/worker"
import type { Bindings } from "@/worker/api"
it("publica una vista previa adaptable en español", () => {
  expect(metadata.title).toContain("Premium Store Max")
  expect(viewport.width).toBe("device-width")
  expect(renderToStaticMarkup(<Layout>prueba</Layout>)).toContain('lang="es-CL"')
})
it("una dirección que no existe lleva de vuelta a los productos", () => {
  const page = renderToStaticMarkup(<NotFound />)
  expect(page).toContain("No encontramos esta página")
  expect(page).toContain('href="/#productos"')
})
it("sirve las rutas y responde 404 a lo que no existe", async () => {
  const page = (path: string) => worker.fetch(new Request("https://example.com" + path), {} as Bindings)
  expect(await (await page("/")).text()).toBe("store")
  expect(await (await page("/avance/")).text()).toBe("board")
  expect(await (await page("/admin/")).text()).toBe("admin")
  expect(await (await page("/pack-3-zapatillas-de-agua-unisex/")).text()).toBe("pack")
  expect(await (await page("/pack-3-zapatillas-de-agua-unisex")).text()).toBe("pack")
  expect(await (await page("/politicas/")).text()).toBe("policies")
  expect((await page("/desconocida")).status).toBe(404)
  expect((await page("/api/checkout")).status).toBe(404)
})
