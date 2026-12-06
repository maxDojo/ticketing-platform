import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join, resolve } from "node:path";
import { afterEach, expect, it } from "vitest";

const directories: string[] = [];
afterEach(() => {
  for (const directory of directories.splice(0))
    rmSync(directory, { recursive: true, force: true });
});
const clean = {
  advisories: {},
  metadata: { vulnerabilities: { low: 0, moderate: 0, high: 0, critical: 0 } },
};
const response = (report: unknown, code = 0) => ({
  code,
  output: JSON.stringify(report),
});
function runAudit(production = response(clean), full = response(clean)) {
  const directory = mkdtempSync(join(tmpdir(), "ticketsquare-audit-"));
  directories.push(directory);
  const calls = join(directory, "calls");
  // Synthetic pnpm executable: no registry access and no real audit exclusions.
  writeFileSync(
    join(directory, "pnpm"),
    `#!/usr/bin/env node
const fs = require("node:fs");
const production = process.argv.includes("--prod");
fs.appendFileSync(process.env.AUDIT_TEST_CALLS, production ? "production\\n" : "full\\n");
const result = JSON.parse(process.env.AUDIT_TEST_RESPONSES)[production ? 0 : 1];
process.stdout.write(result.output);
process.exit(result.code);
`,
    { mode: 0o700 },
  );
  const result = spawnSync(
    process.execPath,
    [resolve("scripts/audit-deps.mjs")],
    {
      encoding: "utf8",
      env: {
        ...process.env,
        PATH: `${directory}${delimiter}${process.env.PATH}`,
        AUDIT_TEST_CALLS: calls,
        AUDIT_TEST_RESPONSES: JSON.stringify([production, full]),
      },
      timeout: 10000,
    },
  );
  return { ...result, calls: readFileSync(calls, "utf8").trim().split("\n") };
}
it("checks both production and full dependencies before passing", () => {
  const result = runAudit();
  expect(result.status).toBe(0);
  expect(result.calls).toEqual(["production", "full"]);
  expect(result.stdout).toContain("Production dependency audit passed.");
  expect(result.stdout).toContain("Full dependency audit passed.");
});
it("rejects the formerly excepted development advisory", () => {
  const result = runAudit(
    response(clean),
    response(
      {
        ...clean,
        advisories: {
          finding: {
            github_advisory_id: "GHSA-vfj7-8cjw-p6xm",
            module_name: "braces",
            findings: [{ dev: true, version: "3.0.3" }],
          },
        },
      },
      1,
    ),
  );
  expect(result.status).toBe(1);
  expect(result.calls).toEqual(["production", "full"]);
  expect(result.stdout).not.toContain("Full dependency audit passed");
});
it.each([
  {
    name: "finding despite a zero exit code",
    result: response({
      ...clean,
      advisories: { finding: { severity: "critical" } },
    }),
  },
  {
    name: "positive vulnerability count without advisory details",
    result: response({
      advisories: {},
      metadata: { vulnerabilities: { high: 1 } },
    }),
  },
  {
    name: "negative vulnerability count",
    result: response({
      advisories: {},
      metadata: { vulnerabilities: { high: -1 } },
    }),
  },
  {
    name: "empty vulnerability counts",
    result: response({ advisories: {}, metadata: { vulnerabilities: {} } }),
  },
  { name: "incomplete report", result: response({ advisories: {} }) },
  { name: "null report", result: response(null) },
  {
    name: "registry error",
    result: response({ ...clean, error: "registry unavailable" }),
  },
  { name: "nonzero exit without findings", result: response(clean, 1) },
  { name: "unavailable audit command", result: response(clean, 2) },
  { name: "malformed JSON", result: { code: 0, output: "not-json" } },
])("fails closed for $name", ({ result: fixture }) => {
  const result = runAudit(fixture);
  expect(result.status).toBe(1);
  expect(result.calls).toEqual(["production"]);
  expect(result.stdout).not.toContain("passed");
});
