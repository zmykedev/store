import { useCallback, useEffect, useState } from "react"
import { setCatalog, type CatalogItem } from "@/lib/store"

/** Lee los productos de la base. Las funciones de lib/store.ts los usan cuando el estado es "ready". */
export function useCatalog() {
  const [state, setState] = useState<"loading" | "ready" | "error">("loading")
  const load = useCallback(async () => {
    setState("loading")
    try {
      const response = await fetch("/api/catalog")
      if (!response.ok) throw new Error()
      setCatalog((await response.json()) as CatalogItem[])
      setState("ready")
    } catch {
      setState("error")
    }
  }, [])
  useEffect(() => {
    void load()
  }, [load])
  return { state, load }
}
