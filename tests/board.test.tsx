import { it, expect, vi } from "vitest"
import { render, screen, fireEvent, waitFor } from "@testing-library/react"
import Progress from "@/app/avance/page"
import { plan } from "@/lib/tasks"
const change = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
const add = () => {
  change("Nueva tarea", "Ajustar banner")
  fireEvent.click(screen.getByText("Agregar"))
}
it("lee, agrega, actualiza y elimina una tarea personal", async () => {
  const request = vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json([]))
  render(<Progress />)
  await screen.findByText(/guardados en tu cuenta/)
  expect(screen.getAllByRole("combobox")).toHaveLength(plan.length)
  add()
  expect(await screen.findByText("Ajustar banner")).toBeVisible()
  change("Ajustar banner", "done")
  await waitFor(() => expect(screen.getByLabelText("Ajustar banner")).toHaveValue("done"))
  fireEvent.click(screen.getByLabelText("Eliminar Ajustar banner"))
  await waitFor(() => expect(screen.queryByText("Ajustar banner")).toBeNull())
  expect(request).toHaveBeenLastCalledWith("/api/tasks", expect.objectContaining({ method: "DELETE" }))
})
it("en modo local conserva cambios después de recargar", async () => {
  vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response(null, { status: 503 }))
  const page = render(<Progress />)
  await screen.findByText(/solo en este navegador/)
  add()
  page.unmount()
  render(<Progress />)
  expect(await screen.findByText("Ajustar banner")).toBeVisible()
})
it("mantiene el valor previo si no se guardó en servidor", async () => {
  vi.spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(Response.json([]))
    .mockResolvedValueOnce(new Response(null, { status: 500 }))
  render(<Progress />)
  await screen.findByText(/guardados en tu cuenta/)
  change(plan[0].label, "todo")
  await screen.findByText(/No se pudo guardar/)
  expect(screen.getByLabelText(plan[0].label)).toHaveValue(plan[0].status)
})
