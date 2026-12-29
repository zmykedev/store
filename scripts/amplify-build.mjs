/** Arma .amplify/, la carpeta que publica AWS Amplify, a partir de npm run build. */
import { cp, mkdir, rm, writeFile } from "node:fs/promises"
import { validateHostingManifest } from "@aws-amplifygen3/deployment-manifest"
import { assertValidRegex } from "@aws-amplifygen3/deployment-manifest/regex"
import { build } from "vite"
import { manifest } from "./amplify-routes.mjs"

validateHostingManifest(manifest)
for (const { source } of manifest.routes) assertValidRegex(source)
await rm(".amplify", { recursive: true, force: true })
await mkdir(".amplify/compute/default", { recursive: true })
await cp("dist/client", ".amplify/static", { recursive: true })
const { output } = await build({
  configFile: false,
  publicDir: false,
  ssr: { noExternal: true, external: ["pg-native"] },
  build: {
    ssr: "scripts/amplify.mjs",
    outDir: ".amplify/compute/default",
    target: "node24",
    rollupOptions: { output: { entryFileNames: "index.js" } },
  },
})
// db-js depende de better-auth, que hoy tiene una falla conocida y que la tienda no usa: no debe publicarse.
const leaked = output
  .flatMap(({ moduleIds = [] }) => moduleIds)
  .find((id) => id.includes("/better-auth/"))
if (leaked) throw Error("El paquete incluye better-auth: " + leaked)
await writeFile(".amplify/compute/default/package.json", '{ "type": "module" }\n')
await writeFile(".amplify/deployment-manifest.json", JSON.stringify(manifest, null, 2) + "\n")
console.log("Listo para publicar: .amplify/")
