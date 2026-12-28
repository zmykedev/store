import { it, expect, vi, describe } from "vitest"
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react"
import Progress from "@/app/avance/page"
import {
  asText,
  fromOldBoard,
  inMvp,
  nextCode,
  nothing,
  parse,
  plan,
  progress,
  put,
  setStatus,
  sprints,
  storiesOf,
  type Story,
} from "@/lib/mvp"
const pending = storiesOf(nothing).find((story) => story.status === "todo")!.code
const key = "premium-max.mvp.v1"
const own: Story = {
  code: "N-01",
  sprint: "S2",
  title: "Retiro en tienda",
  story: "Como cliente, quiero retirar mi pedido, para no pagar envío.",
  criteria: ["Muestra la dirección"],
  priority: "alta",
  status: "todo",
}
const store = (added: Story[]) => localStorage.setItem(key, JSON.stringify({ added, changes: {} }))
const saved = () => parse(localStorage.getItem(key))
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }))
const type = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
describe("Plan del MVP", () => {
  it("tiene códigos únicos, sprints válidos y criterios en cada HU", () => {
    expect(new Set(plan.map((s) => s.code)).size).toBe(plan.length)
    for (const s of plan) {
      expect(s.code).toMatch(/^HU-\d{2}$/)
      expect(sprints.some((x) => x.id === s.sprint)).toBe(true)
      expect(s.story).toMatch(/^Como .+, quiero .+, para .+\.$/)
      expect(s.criteria.length).toBeGreaterThan(0)
    }
  })
  it("respeta el estado del plan cuando avanza después de un cambio local", () => {
    const local = setStatus(nothing, pending, "doing")
    expect(storiesOf(local).find((s) => s.code === pending)!.status).toBe("doing")
    const old = { ...nothing, changes: { "HU-01": { status: "doing", base: "todo" } as const } }
    expect(storiesOf(old).find((s) => s.code === "HU-01")!.status).toBe("done")
  })
  it("descarta datos guardados inválidos sin perder los válidos", () => {
    expect(parse(null)).toEqual(nothing)
    expect(parse("??")).toEqual(nothing)
    const bad = [{ ...own, sprint: "X" }, { ...own, title: " " }, { ...own, criteria: [1] }, null, "x"]
    const changes = { [pending]: { status: "constructor", base: "todo" }, "HU-03": null }
    expect(parse(JSON.stringify({ added: [...bad, own, own], changes }))).toEqual({
      added: [own],
      changes: {},
    })
  })
  it("numera las HU propias y calcula el avance", () => {
    expect(nextCode(nothing)).toBe("N-01")
    expect(nextCode(put(nothing, { ...own, code: "N-09" }))).toBe("N-10")
    expect(progress([])).toBe(0)
    expect(progress([own, { ...own, status: "done" }])).toBe(50)
    expect(asText([own])).toContain("- Muestra la dirección")
  })
  it("rescata las tareas propias del tablero anterior", () => {
    const rows = [
      { id: "custom-1", label: "Ajustar banner", status: "doing" },
      { id: "brand", label: "Identidad", status: "done" },
      { id: "custom-2", label: "Mala", status: "??" },
    ]
    expect(fromOldBoard(JSON.stringify(rows)).added.map((s) => [s.code, s.title, s.status])).toEqual([
      ["N-01", "Ajustar banner", "doing"],
    ])
    expect(fromOldBoard("??")).toEqual(nothing)
    expect(fromOldBoard(null)).toEqual(nothing)
  })
})
describe("Panel del MVP", () => {
  it("muestra todas las HU por sprint y el avance", () => {
    render(<Progress />)
    for (const s of plan) expect(screen.getByText(s.code)).toBeInTheDocument()
    const mvp = plan.filter(inMvp)
    const done = mvp.filter((s) => s.status === "done").length
    expect(screen.getByText(`${done} de ${mvp.length} HU listas`)).toBeVisible()
    fireEvent.change(screen.getByLabelText("Estado de " + pending), { target: { value: "done" } })
    expect(screen.getByText(`${done + 1} de ${mvp.length} HU listas`)).toBeVisible()
    expect(saved().changes[pending]).toEqual({ status: "done", base: "todo" })
  })
  it("agrega una HU en el sprint elegido y la conserva al volver", async () => {
    const page = render(<Progress />)
    click("Agregar HU a Sprint 3 · Apertura")
    await waitFor(() => expect(screen.getByLabelText("Título")).toHaveFocus())
    click("Guardar HU")
    expect(screen.getByRole("alert")).toHaveTextContent("Escribe un título.")
    type(/Título/, " Retiro en tienda ")
    type(/Historia/, own.story)
    type(/Criterios/, "Uno\n\n Dos ")
    type(/Prioridad/, "alta")
    click("Guardar HU")
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    expect(saved().added).toEqual([{ ...own, sprint: "S3", criteria: ["Uno", "Dos"] }])
    page.unmount()
    render(<Progress />)
    const sprint = within(screen.getByRole("region", { name: "Sprint 3 · Apertura" }))
    expect(sprint.getByText("Retiro en tienda")).toBeVisible()
  })
  it("edita, mueve y borra una HU propia con confirmación", async () => {
    store([own])
    render(<Progress />)
    fireEvent.click(screen.getByText("Retiro en tienda"))
    click("Editar")
    expect(screen.getByRole("dialog")).toHaveAccessibleName("Editar HU N-01")
    type(/Título/, "Retiro en local")
    fireEvent.change(screen.getByRole("combobox", { name: "Sprint" }), { target: { value: "S1" } })
    click("Guardar HU")
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    expect(saved().added[0]).toMatchObject({ title: "Retiro en local", sprint: "S1" })
    fireEvent.change(screen.getByLabelText("Estado de N-01"), { target: { value: "doing" } })
    expect(saved().added[0].status).toBe("doing")
    fireEvent.click(screen.getByText("Retiro en local"))
    click("Borrar")
    expect(saved().added).toHaveLength(1)
    click("Confirmar borrado")
    expect(saved().added).toHaveLength(0)
  })
  it("abre un formulario nuevo aunque el anterior aún se esté cerrando", () => {
    render(<Progress />)
    // Una animación de cierre que no termina mantiene montado el diálogo anterior.
    Element.prototype.getAnimations = () => [{ finished: new Promise(() => {}) } as unknown as Animation]
    try {
      click("Agregar HU a Sprint 1 · Catálogo real")
      type(/Título/, "Borrador")
      click("Cerrar")
      fireEvent.click(screen.getByLabelText("Agregar HU a Sprint 2 · Pedidos por WhatsApp"))
      expect(screen.getByLabelText("Título")).toHaveValue("")
      expect(screen.getByRole("combobox", { name: "Sprint" })).toHaveValue("S2")
    } finally {
      Reflect.deleteProperty(Element.prototype, "getAnimations")
    }
  })
  it("copia las HU propias y avisa si no puede", async () => {
    store([own])
    const writeText = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(Error())
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } })
    render(<Progress />)
    click("Copiar mis HU")
    expect(await screen.findByText(/HU copiadas/)).toBeVisible()
    expect(writeText).toHaveBeenCalledWith(asText([own]))
    click("Copiar mis HU")
    expect(await screen.findByText(/No se pudieron copiar/)).toBeVisible()
  })
  it("avisa si el navegador bloquea el guardado y se actualiza desde otra pestaña", () => {
    render(<Progress />)
    store([own])
    fireEvent(window, new StorageEvent("storage", { key }))
    expect(screen.getByText("Retiro en tienda")).toBeVisible()
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw Error()
    })
    fireEvent.change(screen.getByLabelText("Estado de N-01"), { target: { value: "done" } })
    expect(screen.getByText(/No se pudo guardar/)).toBeVisible()
    expect(screen.getByLabelText("Estado de N-01")).toHaveValue("done")
  })
})
