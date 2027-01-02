import { readFileSync, writeFileSync } from "node:fs"
// Lee lo que deja `bun test --coverage`: coverage/lcov.info y el informe JUnit coverage/tests.xml.
const read = (path) => readFileSync("coverage/" + path, "utf8")
const sum = (text, key) =>
  [...text.matchAll(new RegExp("^" + key + ":(\\d+)$", "gm"))].reduce((a, m) => a + +m[1], 0)
const percent = (hit, found) => (found ? Math.round((hit / found) * 10_000) / 100 : 0)
const lcov = read("lcov.info")
const coverage = {
  lines: percent(sum(lcov, "LH"), sum(lcov, "LF")),
  functions: percent(sum(lcov, "FNH"), sum(lcov, "FNF")),
}
const suites = read("tests.xml").match(/<testsuites\b[^>]*>/)?.[0] ?? ""
const count = (name) => +(suites.match(new RegExp(name + '="(\\d+)"'))?.[1] ?? 0)
const tests = count("tests") - count("failures") - count("skipped")
if (!tests || count("failures") || !Object.values(coverage).every((pct) => pct >= 80))
  throw Error("Informe incompleto")
writeFileSync("lib/quality.json", JSON.stringify({ tests, ...coverage }, null, 2) + "\n")
