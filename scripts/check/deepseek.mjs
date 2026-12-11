// DeepSeek: API prices from the Markdown version of the English docs page (USD). No subscriptions.
import { apiFor, cellText, markdownTables, money, modelByName, tierFacts } from "./util.mjs";

// Price row label (second column) → tier field.
const FIELDS = [
  [/CACHE HIT/i, "cache_read"],
  [/CACHE MISS/i, "input"],
  [/OUTPUT/i, "output"],
];
// Time band (third column) → when.hours.
const BANDS = { "OFF-PEAK": "off_peak", PEAK: "peak" };

/** Peak windows from footnote (2), stated in UTC, as Beijing time ("01:00 - 04:00" UTC → 09:00-12:00). */
function peakWindows(md) {
  const note = /Peak hours are (.+?) UTC, Monday through Friday/.exec(md)?.[1];
  if (!note) throw new Error("peak hours footnote not found");
  const shift = (t) => {
    const [h, m] = t.split(":").map(Number);
    return `${String((h + 8) % 24).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  };
  return [...note.matchAll(/(\d{2}:\d{2}) - (\d{2}:\d{2})/g)].map((m) => `${shift(m[1])}-${shift(m[2])}`);
}

export default [
  {
    kind: "api",
    fetchUrl: (url) => `${url.replace(/\/$/, "")}.md`,
    parse(md, data) {
      const table = markdownTables(md).find((t) => /^MODEL$/i.test(t.header[0]));
      if (!table) throw new Error("model table not found");
      const versions = table.rows.find((r) => /^MODEL VERSION$/i.test(cellText(r[0])));
      const priceRows = table.rows.filter((r) => /^PRICING/i.test(cellText(r[0])));
      if (!versions || !priceRows.length) throw new Error("model version or pricing rows not found");

      const windows = peakWindows(md);
      const facts = [];
      const untracked = [];
      for (let c = 3; c < table.header.length; c++) {
        const apiName = table.header[c].replace(/\(\d+\)$/, "").trim();
        const version = cellText(versions[c]);
        const model = modelByName(data, "deepseek", apiName);
        // The API name can move to a new model version: then the tracked model's prices are no longer on the page.
        if (!model || !(model.aliases ?? []).includes(version)) {
          untracked.push(`${apiName} (${version})`);
          continue;
        }
        const entry = apiFor(data, "deepseek", model.id);
        if (!entry) {
          untracked.push(`${apiName} (${version})`);
          continue;
        }
        const tracked = (entry.doc.peak_hours?.windows ?? []).map((w) => `${w.from}-${w.to}`);
        if (tracked.join() !== windows.join()) throw new Error(`peak hours changed: page ${windows.join(", ")}, data ${tracked.join(", ")}`);
        const values = {}; // tier index → { input, output, cache_read }
        for (const row of priceRows) {
          const field = FIELDS.find(([re]) => re.test(cellText(row[1])))?.[1];
          const hours = BANDS[cellText(row[2]).toUpperCase()];
          const t = entry.doc.tiers.findIndex((tier) => tier.when?.hours === hours);
          if (field && t >= 0) (values[t] ??= {})[field] = money(row[c]);
        }
        for (const [t, v] of Object.entries(values)) facts.push(...tierFacts(entry, Number(t), v));
      }
      return { facts, untracked };
    },
  },
];
