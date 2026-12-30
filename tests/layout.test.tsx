import { expect, it, vi } from "vitest"
import { fireEvent, render, screen } from "@testing-library/react"
import { renderToStaticMarkup } from "react-dom/server"
import Layout, { metadata, viewport } from "@/app/layout"
import Failure from "@/app/error"
import NotFound from "@/app/not-found"
import { cacheOf } from "@/scripts/cache.mjs"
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
  expect(await (await page("/envios-a-todo-chile/")).text()).toBe("chile")
  expect(await (await page("/envios-a-todo-chile")).text()).toBe("chile")
  expect((await page("/desconocida")).status).toBe(404)
  expect((await page("/api/checkout")).status).toBe(404)
})
it("si una página falla, avisa y deja reintentar", () => {
  vi.spyOn(console, "error").mockImplementation(() => {})
  const reset = vi.fn()
  render(<Failure error={new Error("prueba")} reset={reset} />)
  expect(screen.getByRole("alert")).toHaveTextContent("Tu carro sigue guardado")
  fireEvent.click(screen.getByRole("button", { name: "Reintentar" }))
  expect(reset).toHaveBeenCalled()
})
it("el navegador guarda un año solo los archivos que cambian de nombre", () => {
  expect(cacheOf("/_next/static/chunks/a1b2.js")).toContain("immutable")
  expect(cacheOf("/images/pack.webp")).toBe("public, max-age=86400")
  expect(cacheOf("/modelos/zapatilla.glb")).toBe("public, max-age=86400")
  expect(cacheOf("/premium-max.svg")).toContain("must-revalidate")
  expect(cacheOf("/politicas/")).toBeUndefined()
})
