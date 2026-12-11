// Check data/ against the official pricing pages.
// Usage: node scripts/check.mjs [--org <id>] [--write] [--report <file.md>]
//
// For each organization in scripts/check/<org>.mjs, fetch its pricing pages, parse the prices this dataset tracks
// and compare them with data/. With --write, changed values are written to data/ (and their checked_on set to today),
// and a snapshot of the parsed values goes to raw/snapshots/<org>/<kind>/<date>.yaml.
// Exit code 1 when a page cannot be fetched or parsed, or a tracked value is not found on its page.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import YAML from "yaml";
import { ROOT, loadData } from "./lib.mjs";

const arg = (name) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const write = process.argv.includes("--write");
const reportFile = arg("--report");
const onlyOrg = arg("--org");
const today = new Date().toISOString().slice(0, 10);
const USER_AGENT = "Mozilla/5.0 (compatible; ai-pricing-check; +https://github.com/TooloyHQ/ai-pricing)";

const data = loadData();
const orgs = fs
  .readdirSync(path.join(ROOT, "scripts/check"))
  .filter((f) => f.endsWith(".mjs") && f !== "util.mjs")
  .map((f) => f.replace(/\.mjs$/, ""))
  .filter((o) => !onlyOrg || o === onlyOrg);
if (onlyOrg && !orgs.length) throw new Error(`no check for organization ${onlyOrg}`);

const same = (a, b) => (typeof a === "number" && typeof b === "number" ? Math.abs(a - b) < 1e-9 : a === b);
const key = (f) => `${f.file}#${f.path.join(".")}`;
const getIn = (obj, p) => p.reduce((o, k) => o?.[k], obj);

/** Values this dataset tracks for one organization and page kind; each must be found on the page. */
function tracked(org, kind) {
  const out = [];
  if (kind === "subscriptions") {
    for (const { file, doc } of data.subscriptions.filter((e) => e.doc.provider === org)) {
      doc.prices.forEach((p, i) => p.market === "US" && p.period === "monthly" && out.push({ file, path: ["prices", i, "amount"] }));
    }
  } else {
    for (const { file, doc } of data.api.filter((e) => e.doc.provider === org)) {
      doc.tiers.forEach((t, i) => {
        for (const f of ["input", "output", "cache_read"]) if (t[f] != null) out.push({ file, path: ["tiers", i, f] });
        for (const d of Object.keys(t.cache_write ?? {})) out.push({ file, path: ["tiers", i, "cache_write", d] });
      });
    }
  }
  return out;
}

async function fetchText(url) {
  let last;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, { headers: { "user-agent": USER_AGENT }, signal: AbortSignal.timeout(30_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (e) {
      last = e;
    }
  }
  throw new Error(`${url}: ${last.message}`);
}

const results = [];
for (const org of orgs) {
  const orgDoc = data.organizations.find((e) => e.key === org)?.doc;
  const checks = (await import(`./check/${org}.mjs`)).default;
  for (const check of checks) {
    const page = orgDoc?.pricing_pages?.[check.kind]?.url;
    const url = check.fetchUrl ? check.fetchUrl(page) : page;
    const result = { org, kind: check.kind, url, changes: [], missing: [], untracked: [], error: null, facts: [] };
    results.push(result);
    try {
      const body = await fetchText(url);
      result.sha256 = crypto.createHash("sha256").update(body).digest("hex");
      const { facts, untracked } = check.parse(body, data);
      result.facts = facts;
      result.untracked = [...new Set(untracked)];
      const found = new Map(facts.map((f) => [key(f), f]));
      for (const t of tracked(org, check.kind)) if (!found.has(key(t))) result.missing.push(key(t));
      for (const f of facts) {
        const doc = data[check.kind].find((e) => e.file === f.file).doc;
        const old = getIn(doc, f.path);
        if (!same(old, f.value)) result.changes.push({ ...f, old });
      }
    } catch (e) {
      result.error = e.message;
    }
  }
}

if (write) {
  const byFile = Map.groupBy(
    results.flatMap((r) => r.changes),
    (c) => c.file,
  );
  for (const [file, changes] of byFile) {
    const abs = path.join(ROOT, file);
    const doc = YAML.parseDocument(fs.readFileSync(abs, "utf8"));
    for (const c of changes) {
      doc.setIn(c.path, c.value);
      // checked_on sits on the subscription price entry, or on the API price file.
      doc.setIn(c.path[0] === "prices" ? ["prices", c.path[1], "checked_on"] : ["checked_on"], today);
    }
    fs.writeFileSync(abs, doc.toString({ lineWidth: 0 }));
  }
  for (const r of results.filter((r) => r.changes.length)) {
    const dir = path.join(ROOT, "raw/snapshots", r.org, r.kind);
    fs.mkdirSync(dir, { recursive: true });
    let file = path.join(dir, `${today}.yaml`);
    for (let n = 2; fs.existsSync(file); n++) file = path.join(dir, `${today}-${n}.yaml`);
    const values = Object.fromEntries(r.facts.map((f) => [key(f), f.value]));
    const snapshot = { url: r.url, fetched_at: new Date().toISOString(), content_sha256: r.sha256, values };
    fs.writeFileSync(file, YAML.stringify(snapshot, { lineWidth: 0 }));
    r.snapshot = path.relative(ROOT, file);
  }
}

const report = renderReport(results);
console.log(report);
if (reportFile) fs.writeFileSync(reportFile, report);
process.exit(results.some((r) => r.error || r.missing.length) ? 1 : 0);

function renderReport(rs) {
  const lines = [`# Price check ${today}`, ""];
  const changes = rs.flatMap((r) => r.changes);
  if (changes.length) {
    lines.push("## Changed", "", "| File | Field | Was | Now |", "| --- | --- | --- | --- |");
    for (const c of changes) lines.push(`| \`${c.file}\` | \`${c.path.join(".")}\` | ${c.old ?? "—"} | ${c.value} |`);
    lines.push("");
  }
  const problems = rs.filter((r) => r.error || r.missing.length);
  if (problems.length) {
    lines.push("## Needs attention", "");
    for (const r of problems) {
      if (r.error) lines.push(`- ${r.org} ${r.kind}: ${r.error}`);
      for (const m of r.missing) lines.push(`- ${r.org} ${r.kind}: \`${m}\` not found on ${r.url}`);
    }
    lines.push("", "A missing value means the page layout changed, or the price or model is gone: check the page and fix the parser or the data.", "");
  }
  lines.push("## Pages", "", "| Organization | Kind | Values read | Changed | Not tracked |", "| --- | --- | --- | --- | --- |");
  for (const r of rs) {
    const status = r.error ? "error" : r.facts.length;
    lines.push(`| ${r.org} | [${r.kind}](${r.url}) | ${status} | ${r.changes.length} | ${r.untracked.length} |`);
  }
  if (!changes.length && !problems.length) lines.push("", "No changes.");
  // Entries on the pages that this dataset does not track: look here for new models and plans.
  lines.push("", "<details><summary>Not tracked</summary>", "");
  for (const r of rs) if (r.untracked.length) lines.push(`- ${r.org} ${r.kind}: ${r.untracked.join(", ")}`);
  lines.push("", "</details>");
  return `${lines.join("\n")}\n`;
}
