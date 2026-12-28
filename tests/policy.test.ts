// @vitest-environment node
import { createHash } from "node:crypto"
import { expect, it } from "vitest"
import { policyOf } from "@/worker/policy"
const hash = (code: string) => "'sha256-" + createHash("sha256").update(code).digest("base64") + "'"

it("autoriza solo los scripts propios de la página", async () => {
  const html = `<script src="/a.js" async=""></script><script>uno("ñ")</script><script id="_R_">dos()</script>`
  const policy = await policyOf(html)
  const scripts = policy.split("; ").find((rule) => rule.startsWith("script-src"))!
  expect(scripts).toBe(`script-src 'self' ${hash('uno("ñ")')} ${hash("dos()")}`)
  expect(policy).toContain("frame-ancestors 'none'")
  expect(policy).toContain("object-src 'none'")
})
it("calcula cada página una sola vez", () => {
  expect(policyOf("<p>a</p>")).toBe(policyOf("<p>a</p>"))
})
