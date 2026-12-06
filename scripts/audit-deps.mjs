import { spawnSync } from "node:child_process";

// Both dependency scopes are checked without advisory exceptions.
function audit(args) {
  const result = spawnSync("pnpm", ["audit", "--json", ...args], {
    encoding: "utf8",
    maxBuffer: 10 * 1024 * 1024,
  });
  if (result.error || ![0, 1].includes(result.status)) {
    console.error("Dependency audit could not complete.");
    process.exit(1);
  }
  let report;
  try {
    report = JSON.parse(result.stdout);
  } catch {
    console.error("Invalid dependency audit response.");
    process.exit(1);
  }
  if (
    !report?.advisories ||
    !report.metadata?.vulnerabilities ||
    report.error
  ) {
    console.error("Dependency audit report is incomplete.");
    process.exit(1);
  }
  const counts = Object.values(report.metadata.vulnerabilities);
  if (!counts.length || counts.some((n) => !Number.isSafeInteger(n) || n < 0)) {
    console.error("Invalid dependency audit counts.");
    process.exit(1);
  }
  if (
    result.status !== 0 ||
    Object.keys(report.advisories).length > 0 ||
    counts.some((n) => n > 0)
  ) {
    console.error(JSON.stringify(report, null, 2));
    process.exit(1);
  }
  console.log(
    `${args.includes("--prod") ? "Production" : "Full"} dependency audit passed.`,
  );
}

audit(["--prod"]);
audit([]);
