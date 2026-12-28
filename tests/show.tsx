import { act, render } from "@testing-library/react"
import type { ReactElement } from "react"
import { vi } from "vitest"
/** Muestra una página y espera los productos, que tests/setup.ts entrega sin servidor. */
export async function show(page: ReactElement) {
  const view = render(page)
  await act(async () => {
    for (let i = 0; i < 10; i++) await Promise.resolve()
  })
  return view
}
/** Cambia la próxima respuesta con los productos; las demás peticiones siguen igual. */
export function nextCatalog(response: Response) {
  const usual = vi.mocked(fetch).getMockImplementation()!
  vi.mocked(fetch).mockImplementation(async (url, init) => {
    if (url !== "/api/catalog") return usual(url, init)
    vi.mocked(fetch).mockImplementation(usual)
    return response
  })
}
