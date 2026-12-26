import { readFileSync, writeFileSync } from "node:fs"
const report = (path) => JSON.parse(readFileSync("coverage/" + path, "utf8"))
const coverage = report("coverage-summary.json").total
const runs = report("tests.json")
const metrics = ["lines", "branches", "functions", "statements"]
if (!runs.numPassedTests || runs.numFailedTests || !metrics.every((key) => coverage[key].pct >= 80))
  throw Error("Informe incompleto")
writeFileSync(
  "lib/quality.json",
  JSON.stringify(
    {
      tests: runs.numPassedTests,
      ...Object.fromEntries(metrics.map((key) => [key, coverage[key].pct])),
    },
    null,
    2,
  ) + "\n",
)
