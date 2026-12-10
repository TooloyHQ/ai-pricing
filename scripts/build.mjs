// Build dist/v1 from data/. Output is deterministic (no timestamps) so a rebuild without data changes is a no-op diff.
// Usage: node scripts/build.mjs
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { ROOT, WORKLOADS, baseTier, blendApi, loadData, round } from "./lib.mjs";

const OUT = path.join(ROOT, "dist", "v1");
const WORKLOAD = "cache-heavy-v1";
const data = loadData();
const docs = (kind) => data[kind].map((e) => e.doc);

const orgs = new Map(docs("organizations").map((o) => [o.id, o]));
const models = new Map(docs("models").map((m) => [m.id, m]));
const estimates = new Map();
for (const u of docs("usage")) for (const e of u.estimates) estimates.set(`${u.subscription}|${e.model}`, e);

const offers = [];
for (const sub of docs("subscriptions")) {
  for (const sm of sub.models) {
    const model = models.get(sm.model);
    const est = estimates.get(`${sub.id}|${sm.model}`);
    for (const price of sub.prices) {
      const perMonth = price.period === "monthly" ? price.amount : price.amount / 12;
      offers.push({
        id: `${sub.id}/${sm.model.split("/")[1]}@${price.market}-${price.period}`,
        billing: "subscription",
        provider: sub.provider,
        provider_name: orgs.get(sub.provider).name,
        developer: model.developer,
        developer_name: orgs.get(model.developer).name,
        model: model.id,
        model_name: model.name,
        subscription: sub.id,
        subscription_name: sub.name,
        market: price.market,
        period: price.period,
        currency: price.currency,
        price: price.amount,
        tax_included: price.tax_included ?? null,
        limits_raw: sm.limits_raw ?? sub.limits_raw ?? null,
        monthly_tokens: est?.monthly_tokens ?? null,
        monthly_tokens_confidence: est?.confidence ?? null,
        monthly_tokens_method: est?.method ?? null,
        context_tokens: model.context_tokens ?? null,
        blended_per_mtok: est ? round((perMonth / est.monthly_tokens) * 1e6) : null,
        source_url: orgs.get(sub.provider).pricing_pages.subscriptions.url,
        checked_on: price.checked_on,
      });
    }
  }
}
for (const price of docs("api")) {
  const model = models.get(price.model);
  const t = baseTier(price);
  const firstWrite = price.cache_write_durations && t.cache_write ? t.cache_write[price.cache_write_durations[0]] ?? null : null;
  offers.push({
    id: `${price.provider}/${model.id.split("/")[1]}@api`,
    billing: "usage",
    provider: price.provider,
    provider_name: orgs.get(price.provider).name,
    developer: model.developer,
    developer_name: orgs.get(model.developer).name,
    model: model.id,
    model_name: model.name,
    currency: price.currency,
    caching: price.caching,
    input_per_mtok: t.input,
    output_per_mtok: t.output,
    cache_read_per_mtok: t.cache_read ?? null,
    cache_write_per_mtok: firstWrite,
    cache_write_duration: firstWrite == null ? null : price.cache_write_durations[0],
    tier_count: price.tiers.length,
    context_tokens: model.context_tokens ?? null,
    blended_per_mtok: blendApi(price, WORKLOAD),
    source_url: orgs.get(price.provider).pricing_pages.api.url,
    checked_on: price.checked_on,
  });
}
offers.sort((a, b) => a.id.localeCompare(b.id));

const CSV_COLUMNS = [
  "id", "billing", "provider_name", "developer_name", "model_name", "subscription_name", "market", "period", "currency", "price",
  "monthly_tokens", "monthly_tokens_confidence", "input_per_mtok", "output_per_mtok", "cache_read_per_mtok", "cache_write_per_mtok",
  "cache_write_duration", "context_tokens", "blended_per_mtok", "limits_raw", "source_url", "checked_on",
];
const cell = (v) => {
  if (v == null) return "";
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csv = [CSV_COLUMNS.join(","), ...offers.map((o) => CSV_COLUMNS.map((c) => cell(o[c])).join(","))].join("\n") + "\n";

const files = {
  "organizations.json": docs("organizations"),
  "models.json": docs("models"),
  "subscriptions.json": docs("subscriptions"),
  "api.json": docs("api"),
  "usage.json": docs("usage"),
  "offers.json": { workload: { id: WORKLOAD, ...WORKLOADS[WORKLOAD] }, offers },
};
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const manifest = { schema_version: 1, license: { data: "CC-BY-4.0", code: "MIT" }, checked_through: null, files: {} };
const write = (name, content) => {
  fs.writeFileSync(path.join(OUT, name), content);
  manifest.files[name] = { sha256: crypto.createHash("sha256").update(content).digest("hex"), bytes: Buffer.byteLength(content) };
};
for (const [name, value] of Object.entries(files)) {
  write(name, JSON.stringify(value, null, 2) + "\n");
  if (Array.isArray(value)) manifest.files[name].records = value.length;
}
manifest.files["offers.json"].records = offers.length;
write("offers.csv", csv);
manifest.files["offers.csv"].records = offers.length;
manifest.checked_through = offers.map((o) => o.checked_on).sort().at(-1);
fs.writeFileSync(path.join(OUT, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
console.log(`dist/v1: ${offers.length} offers`, Object.fromEntries(Object.entries(manifest.files).map(([k, v]) => [k, v.records])));
