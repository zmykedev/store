import { act, render } from "@testing-library/react"
import type { ReactElement } from "react"
/** Muestra una página y espera los productos, que tests/setup.ts entrega sin servidor. */
export async function show(page: ReactElement) {
  const view = render(page)
  await act(async () => {
    for (let i = 0; i < 10; i++) await Promise.resolve()
  })
  return view
}
