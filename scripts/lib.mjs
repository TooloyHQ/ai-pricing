import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import YAML from "yaml";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** Entity directories under data/, with their schema and how a file's path maps to its key. */
export const KINDS = {
  organizations: { schema: "organization", depth: 1 },
  models: { schema: "model", depth: 2 },
  subscriptions: { schema: "subscription", depth: 2 },
  api: { schema: "api", depth: 2 },
  usage: { schema: "usage", depth: 2 },
};

/** Standard workload used for `blended` prices; see docs/CONVENTIONS.md. */
export const WORKLOADS = {
  "cache-heavy-v1": { cache_read: 0.97, input: 0.025, output: 0.005 },
};

function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : e.name.endsWith(".yaml") ? [p] : [];
  });
}

/** Load every data file: { kind: [{ file, key, doc }] }, sorted by key. `key` is the path without extension. */
export function loadData() {
  const out = {};
  for (const kind of Object.keys(KINDS)) {
    const base = path.join(ROOT, "data", kind);
    out[kind] = walk(base)
      .map((file) => ({
        file: path.relative(ROOT, file),
        key: path.relative(base, file).replace(/\.yaml$/, "").split(path.sep).join("/"),
        doc: YAML.parse(fs.readFileSync(file, "utf8")),
      }))
      .sort((a, b) => a.key.localeCompare(b.key));
  }
  return out;
}

export const round = (v) => Number(v.toPrecision(8));

/** Base tier of an API price: the first tier. */
export const baseTier = (price) => price.tiers[0];

/** Blended USD-or-currency per 1M tokens of the base tier under a workload; explicit caching bills fresh input as cache writes. */
export function blendApi(price, workloadId = "cache-heavy-v1") {
  const w = WORKLOADS[workloadId];
  const t = baseTier(price);
  if (t.cache_read == null) return null;
  const firstWrite = t.cache_write && price.cache_write_durations ? t.cache_write[price.cache_write_durations[0]] : undefined;
  const fresh = price.caching === "explicit" && firstWrite != null ? firstWrite : t.input;
  return round(w.cache_read * t.cache_read + w.input * fresh + w.output * t.output);
}
