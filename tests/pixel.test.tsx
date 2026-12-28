import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { act, fireEvent, render, screen } from "@testing-library/react"
import Home from "@/app/page"
import Pack from "@/app/pack-3-zapatillas-de-agua-unisex/page"
import Policies from "@/app/politicas/page"
import { features } from "@/lib/features"
import { choice, trackOrder } from "@/lib/pixel"
import { PACK_ID } from "@/lib/pack"
import { policyOf } from "@/worker/policy"
import worker from "@/worker"
import type { Bindings } from "@/worker/api"

const ID = "1234567890123456"
const script = () => document.querySelector('script[src*="connect.facebook.net"]')
/** Lo enviado al píxel, mientras el script de Meta no termina de cargar. */
const sent = () => (window.fbq?.queue ?? []) as unknown[][]
const events = () =>
  sent()
    .filter(([kind]) => kind === "track")
    .map(([, name]) => name)
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }))
const show = async (page: React.ReactNode) => {
  const view = render(page)
  await act(async () => {})
  return view
}
beforeEach(() => {
  features.metaPixel = ID
  vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("", { status: 404 }))
})
afterEach(() => {
  features.metaPixel = ""
  script()?.remove()
})

it("sin número de píxel no pregunta ni carga nada", async () => {
  features.metaPixel = ""
  await show(<Pack />)
  expect(screen.queryByLabelText("Medición de anuncios")).toBeNull()
  trackOrder(1000)
  expect(script()).toBeNull()
})
it("no carga nada hasta tener permiso, y entonces envía lo pendiente", async () => {
  await show(<Pack />)
  expect(script()).toBeNull()
  click("Permitir")
  expect(script()).not.toBeNull()
  expect(sent()[0]).toEqual(["set", "autoConfig", false, ID])
  expect(sent()[1]).toEqual(["init", ID])
  expect(events()).toEqual(["PageView", "ViewContent"])
  expect(sent().at(-1)![2]).toMatchObject({ content_ids: [PACK_ID], currency: "CLP" })
  expect(screen.queryByLabelText("Medición de anuncios")).toBeNull()
})
it("si no lo permite, no mide ni vuelve a preguntar", async () => {
  const first = await show(<Home />)
  click("No permitir")
  click("Agregar al carro: Audífonos inalámbricos")
  first.unmount()
  await show(<Home />)
  expect(screen.queryByLabelText("Medición de anuncios")).toBeNull()
  expect(window.fbq).toBeUndefined()
  expect(script()).toBeNull()
})
it("mide el carro, el inicio de la compra y el pedido de quien ya aceptó", async () => {
  localStorage.setItem("premium-max.anuncios", "si")
  await show(<Home />)
  click("Agregar al carro: Audífonos inalámbricos")
  click("Abrir carro, 1 producto")
  click("Continuar con la compra")
  trackOrder(44980)
  expect(events()).toEqual(["PageView", "AddToCart", "InitiateCheckout", "Lead"])
  const line = { content_type: "product", content_ids: ["audio-pro"], value: 34990, currency: "CLP" }
  expect(
    sent()
      .slice(-3)
      .map(([, , data]) => data),
  ).toEqual([line, line, { value: 44980, currency: "CLP" }])
})
it("deja cambiar la respuesta en las políticas", async () => {
  await show(<Policies />)
  expect(screen.getByText("Ahora no está permitida.")).toBeVisible()
  click("Permitirla")
  expect(choice()).toBe("si")
  expect(events()).toContain("PageView")
  click("Dejar de permitirla")
  expect(choice()).toBe("no")
  expect(sent().at(-1)).toEqual(["consent", "revoke"])
})
it("autoriza a Meta solo en las páginas que venden", async () => {
  const policy = async (path: string) =>
    (await worker.fetch(new Request("https://example.com" + path), {} as Bindings)).headers.get(
      "content-security-policy",
    )
  expect(await policy("/")).toContain("script-src 'self' https://connect.facebook.net")
  expect(await policy("/pack-3-zapatillas-de-agua-unisex/")).toContain("https://www.facebook.com")
  expect(await policy("/admin/")).not.toContain("facebook")
  features.metaPixel = ""
  expect(await policy("/")).not.toContain("facebook")
  expect(await policyOf("<p>a</p>")).not.toContain("facebook")
})
