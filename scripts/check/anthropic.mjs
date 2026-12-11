// Anthropic: Claude plans from claude.com/pricing (static HTML), API prices from the Markdown version of the docs page.
import { apiFor, cellText, htmlText, markdownTables, modelByName, money, subscriptionFacts, tierFacts } from "./util.mjs";

export default [
  {
    kind: "subscriptions",
    parse(html, data) {
      const text = htmlText(html);
      // Individual plans read "<Plan> For <tagline> $<n> Per month ..."; Pro adds "$<n> if billed monthly" after an annual price.
      const seen = [...text.matchAll(/(?:^| )([A-Z]\w+) For [a-z][^$]{0,60}\$\d/g)].map((m) => m[1]);
      const facts = [];
      const matched = new Set();
      for (const entry of data.subscriptions.filter((e) => e.doc.provider === "anthropic")) {
        const label = entry.doc.name.replace(/^Claude /, "");
        const at = text.search(new RegExp(`(?:^| )${label} For [a-z]`));
        if (at < 0) continue;
        matched.add(label);
        const card = text.slice(at, at + 300);
        const monthly = /\$(\d[\d,.]*) if billed monthly/.exec(card) ?? /\$(\d[\d,.]*) Per month/i.exec(card);
        if (monthly) facts.push(...subscriptionFacts(entry, { amount: money(`$${monthly[1]}`) }));
      }
      return { facts, untracked: seen.filter((s) => s !== "Free" && !matched.has(s)) };
    },
  },
  {
    kind: "api",
    fetchUrl: (url) => `${url.replace(/\/$/, "")}.md`,
    parse(md, data) {
      const table = markdownTables(md).find((t) => t.header[0] === "Model" && t.header.includes("Base input tokens"));
      if (!table) throw new Error("model pricing table not found");
      const col = (name) => table.header.indexOf(name);
      const cols = {
        input: col("Base input tokens"),
        "5m": col("5m cache writes"),
        "1h": col("1h cache writes"),
        cache_read: col("Cache hits and refreshes"),
        output: col("Output tokens"),
      };
      if (Object.values(cols).some((i) => i < 0)) throw new Error(`unexpected columns: ${table.header.join(" | ")}`);
      const facts = [];
      const untracked = [];
      for (const row of table.rows) {
        const cell = cellText(row[0]);
        const name = cell.replace(/\s*\(.*\)\s*$/, "");
        const qualifier = /\((.*)\)\s*$/.exec(cell)?.[1] ?? "";
        const model = modelByName(data, "anthropic", name);
        const entry = model && apiFor(data, "anthropic", model.id);
        if (!entry) {
          untracked.push(name);
          continue;
        }
        // "(for prompts up to 100,000 tokens)" / "(for prompts over 100,000 tokens)" select a prompt_tokens tier.
        const upTo = /up to ([\d,]+) tokens/.exec(qualifier);
        const over = /over ([\d,]+) tokens/.exec(qualifier);
        const n = (m) => Number(m[1].replace(/,/g, ""));
        const tierIndex = entry.doc.tiers.findIndex((t) => {
          const p = t.when?.prompt_tokens;
          if (upTo) return p?.lte === n(upTo);
          if (over) return p?.gt === n(over);
          return !t.when;
        });
        if (tierIndex < 0) {
          untracked.push(cell);
          continue;
        }
        const durations = entry.doc.cache_write_durations ?? [];
        facts.push(
          ...tierFacts(entry, tierIndex, {
            input: money(row[cols.input]),
            output: money(row[cols.output]),
            cache_read: money(row[cols.cache_read]),
            cache_write: Object.fromEntries(durations.filter((d) => d in cols).map((d) => [d, money(row[cols[d]])])),
          }),
        );
      }
      return { facts, untracked };
    },
  },
];
