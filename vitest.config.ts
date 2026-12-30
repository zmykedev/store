import { defineConfig } from "vitest/config"
import { fileURLToPath } from "node:url"
export default defineConfig({
  plugins: [
    {
      name: "next-export-fixtures",
      enforce: "pre",
      resolveId(source) {
        if (source.startsWith("../out/") && source.endsWith(".html?raw")) return "\0fixture:" + source
      },
      load(id) {
        if (id.startsWith("\0fixture:"))
          return (
            "export default " +
            JSON.stringify(
              id.includes("avance/")
                ? "board"
                : id.includes("admin/")
                  ? "admin"
                  : id.includes("zapatillas")
                    ? "pack"
                    : id.includes("envios")
                      ? "chile"
                      : id.includes("politicas")
                        ? "policies"
                        : id.includes("404")
                          ? "unknown"
                          : "store",
            )
          )
      },
    },
  ],
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)) } },
  test: {
    environment: "jsdom",
    server: { deps: { inline: ["@react-three/fiber"] } },
    setupFiles: ["./tests/setup.ts"],
    restoreMocks: true,
    // Las pruebas de la página completa rozan los 5 s por defecto en los equipos de CI.
    testTimeout: 20_000,
    coverage: {
      provider: "v8",
      reporter: ["text", "html", "json-summary"],
      include: ["app/**/*.{ts,tsx}", "lib/**/*.{ts,tsx}", "components/**/*.{ts,tsx}", "worker/**/*.ts"],
      thresholds: { lines: 80, functions: 80, branches: 80, statements: 80 },
    },
  },
})
