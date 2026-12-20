// Validate data/: JSON Schema per file, ids match paths, references resolve, and dated rules hold.
// Usage: node scripts/validate.mjs [--today YYYY-MM-DD]
import fs from "node:fs";
import path from "node:path";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { KINDS, ROOT, loadData } from "./lib.mjs";

const todayArg = process.argv.indexOf("--today");
const today = todayArg > 0 ? process.argv[todayArg + 1] : new Date().toISOString().slice(0, 10);

const ajv = new Ajv2020({ allErrors: true, strict: true });
addFormats(ajv);
for (const f of fs.readdirSync(path.join(ROOT, "schema"))) {
  ajv.addSchema(JSON.parse(fs.readFileSync(path.join(ROOT, "schema", f), "utf8")));
}
const schemaUrl = (name) => `https://raw.githubusercontent.com/TooloyHQ/ai-pricing/main/schema/${name}.schema.json`;

const errors = [];
const fail = (file, msg) => errors.push(`${file}: ${msg}`);
const data = loadData();

for (const [kind, { schema }] of Object.entries(KINDS)) {
  const validate = ajv.getSchema(schemaUrl(schema));
  for (const { file, doc } of data[kind]) {
    if (!validate(doc)) for (const e of validate.errors) fail(file, `${e.instancePath || "/"} ${e.message}`);
  }
}
if (errors.length) finish();

const byId = (kind, field = "id") => new Map(data[kind].map((e) => [e.doc[field], e]));
const orgs = byId("organizations");
const models = byId("models");
const subscriptions = byId("subscriptions");

const checkDate = (file, label, d) => {
  if (d > today) fail(file, `${label} ${d} is in the future`);
};

for (const { file, key, doc } of data.organizations) if (doc.id !== key) fail(file, `id must be "${key}"`);

for (const { file, key, doc } of data.models) {
  if (doc.id !== key) fail(file, `id must be "${key}"`);
  if (!orgs.has(doc.developer) || !doc.id.startsWith(`${doc.developer}/`)) fail(file, `developer "${doc.developer}" must exist and prefix the id`);
  if (doc.checked_on) checkDate(file, "checked_on", doc.checked_on);
}

for (const { file, key, doc } of data.subscriptions) {
  if (doc.id !== key) fail(file, `id must be "${key}"`);
  if (!orgs.has(doc.provider) || !doc.id.startsWith(`${doc.provider}/`)) fail(file, `provider "${doc.provider}" must exist and prefix the id`);
  else if (!orgs.get(doc.provider).doc.pricing_pages?.subscriptions) fail(file, `organization ${doc.provider} needs pricing_pages.subscriptions`);
  const seen = new Set();
  for (const m of doc.models) {
    if (!models.has(m.model)) fail(file, `unknown model ${m.model}`);
    if (seen.has(m.model)) fail(file, `duplicate model ${m.model}`);
    seen.add(m.model);
  }
  const prices = new Set();
  for (const p of doc.prices) {
    if (p.market !== "US" || p.currency !== "USD") fail(file, "published subscriptions require US prices in USD");
    const k = `${p.market}/${p.period}`;
    if (prices.has(k)) fail(file, `duplicate price ${k}`);
    prices.add(k);
    checkDate(file, "checked_on", p.checked_on);
  }
}

const apiKeys = new Set();
for (const { file, key, doc } of data.api) {
  const expected = `${doc.provider}/${doc.model.split("/")[1]}`;
  if (key !== expected) fail(file, `path must be data/api/${expected}.yaml`);
  if (apiKeys.has(key)) fail(file, `duplicate api price ${key}`);
  apiKeys.add(key);
  if (!orgs.has(doc.provider)) fail(file, `unknown provider ${doc.provider}`);
  else if (!orgs.get(doc.provider).doc.pricing_pages?.api) fail(file, `organization ${doc.provider} needs pricing_pages.api`);
  if (!models.has(doc.model)) fail(file, `unknown model ${doc.model}`);
  checkDate(file, "checked_on", doc.checked_on);
  const durations = doc.cache_write_durations ?? [];
  const tierIds = new Set();
  doc.tiers.forEach((t, i) => {
    if (tierIds.has(t.id)) fail(file, `duplicate tier id ${t.id}`);
    tierIds.add(t.id);
    const keys = Object.keys(t.cache_write ?? {});
    if (keys.length && keys.join() !== durations.join()) fail(file, `tier ${t.id} cache_write keys must equal cache_write_durations [${durations}]`);
    if (doc.caching === "explicit" && !keys.length) fail(file, `tier ${t.id} needs cache_write for explicit caching`);
    if (doc.caching === "implicit" && keys.length) fail(file, `tier ${t.id} has cache_write but caching is implicit`);
    const w = t.when ?? {};
    if (w.valid_from && w.valid_until && w.valid_from > w.valid_until) fail(file, `tier ${t.id} valid_from after valid_until`);
    // The base tier must be current: an expired limited-time base needs the standard price moved first.
    if (i === 0 && w.valid_until && w.valid_until < today) fail(file, `base tier ${t.id} expired on ${w.valid_until}; promote the next tier`);
    if (i === 0 && w.valid_from && w.valid_from > today) fail(file, `base tier ${t.id} starts on ${w.valid_from}; the base must apply today`);
  });
  if (durations.length && !doc.tiers.some((t) => t.cache_write)) fail(file, "cache_write_durations without any cache_write prices");
  const hourTiers = doc.tiers.filter((t) => t.when?.hours);
  if (hourTiers.length && !doc.peak_hours) fail(file, "tiers with when.hours need peak_hours");
  if (doc.peak_hours && !hourTiers.length) fail(file, "peak_hours without any tier using when.hours");
  for (const w of doc.peak_hours?.windows ?? []) if (w.from >= w.to) fail(file, `peak_hours window ${w.from}-${w.to} must end after it starts`);
}

for (const { file, key, doc } of data.usage) {
  if (doc.subscription !== key) fail(file, `subscription must be "${key}"`);
  const sub = subscriptions.get(doc.subscription);
  if (!sub) {
    fail(file, `unknown subscription ${doc.subscription}`);
    continue;
  }
  const included = new Set(sub.doc.models.map((m) => m.model));
  const seen = new Set();
  for (const e of doc.estimates) {
    if (!included.has(e.model)) fail(file, `model ${e.model} is not in subscription ${doc.subscription}`);
    if (seen.has(e.model)) fail(file, `duplicate estimate for ${e.model}`);
    seen.add(e.model);
    if (e.measured_from && e.measured_to && e.measured_from > e.measured_to) fail(file, `${e.model}: measured_from after measured_to`);
    for (const ev of e.evidence) if (!fs.existsSync(path.join(ROOT, ev))) fail(file, `${e.model}: evidence ${ev} not found`);
    checkDate(file, "checked_on", e.checked_on);
  }
}

finish();

function finish() {
  if (errors.length) {
    console.error(errors.join("\n"));
    console.error(`\n${errors.length} error(s)`);
    process.exit(1);
  }
  const counts = Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v.length]));
  console.log(`ok (today ${today})`, counts);
}
