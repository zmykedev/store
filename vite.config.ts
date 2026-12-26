import { defineConfig } from "vite"
import { cp, mkdir, rm } from "node:fs/promises"
export default defineConfig({
  publicDir: false,
  build: {
    emptyOutDir: true,
    outDir: "dist",
    target: "es2022",
    lib: { entry: "worker/index.ts", formats: ["es"], fileName: () => "server/index.js" },
    minify: true,
  },
  plugins: [
    {
      name: "copy-next-export",
      async closeBundle() {
        await mkdir("dist/.openai", { recursive: true })
        await cp(".openai/hosting.json", "dist/.openai/hosting.json")
        await cp("drizzle", "dist/.openai/drizzle", { recursive: true })
        await cp("out", "dist/client", { recursive: true, filter: (path) => !path.endsWith(".html") })
        await rm("dist/client/_next/static/development", { force: true, recursive: true })
      },
    },
  ],
})
