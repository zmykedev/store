import { plugin } from "bun"

// El worker importa las páginas ya exportadas por Next (`../out/...html?raw`).
// En las pruebas no hay exportación: cada página se reemplaza por un texto corto que la nombra.
const name = (path: string) =>
  path.includes("avance/")
    ? "board"
    : path.includes("admin/")
      ? "admin"
      : path.includes("zapatillas")
        ? "pack"
        : path.includes("envios")
          ? "chile"
          : path.includes("politicas")
            ? "policies"
            : path.includes("404")
              ? "unknown"
              : "store"

plugin({
  name: "next-export-fixtures",
  setup(build) {
    build.onResolve({ filter: /^\.\.\/out\/.*\.html\?raw$/ }, ({ path }) => ({
      path,
      namespace: "fixture",
    }))
    build.onLoad({ filter: /.*/, namespace: "fixture" }, ({ path }) => ({
      contents: "export default " + JSON.stringify(name(path)),
      loader: "js",
    }))
  },
})
