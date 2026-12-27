// Google: Google AI plans from the US subscriptions page (static HTML), Gemini API prices from the Markdown docs page.
import { apiFor, cellText, htmlText, isoDate, money, subscriptionFacts, tierFacts } from "./util.mjs";

const FIELDS = [
  [/^Input price/, "input"],
  [/^Output price/, "output"],
  [/^Context caching price/, "cache_read"],
];

/** The Markdown page embeds HTML tables. Keep line breaks between dated prices. */
function standardRows(body) {
  const table = /^Standard\s*<table>([\s\S]*?)<\/table>/m.exec(body)?.[1] ?? "";
  return [...table.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map((row) =>
    [...row[1].matchAll(/<t[hd]>([\s\S]*?)<\/t[hd]>/g)].map((cell) => cell[1].trim()),
  );
}

/** Paid-tier cell → [{ value, valid_until?, valid_from? }]; storage prices ("per hour") are skipped. */
function paidValues(cell) {
  return cell
    .split("\n")
    .filter((l) => /\$\d/.test(l) && !/per hour/i.test(l))
    .map((l) => {
      const through = /through ([A-Za-z]+ \d{1,2}, \d{4})/.exec(l);
      const starting = /starting ([A-Za-z]+ \d{1,2}, \d{4})/.exec(l);
      return { value: money(l), valid_until: through && isoDate(through[1]), valid_from: starting && isoDate(starting[1]) };
    });
}

/**
 * US monthly price by plan name. Google serves one of two layouts at random for the same URL:
 * - with a comparison table, whose header reads "Google AI Pro $19.99/mo";
 * - with plan cards only: "Google AI Pro <description> $19.99 / month", and for the Ultra variants
 *   "Google AI Ultra <description> Starting at: $99.99 / month $99.99 / month: 5x higher usage limits vs. AI Pro".
 */
function planPrices(text) {
  const table = [...text.matchAll(/(Google AI [A-Z]\w*(?: \d+x)?) \$(\d[\d,.]*)\/mo/g)];
  if (table.length) return new Map(table.map((m) => [m[1], money(`$${m[2]}`)]));
  const prices = new Map();
  // Skip "Starting at:" (the Ultra variants are read below) and introductory prices ("$9.99 / month for 2 months").
  for (const m of text.matchAll(/(Google AI [A-Z]\w*) ((?:(?!Google AI [A-Z])[^$]){0,300})(\$\d[\d,.]*) \/ month(?! for\b)/g)) {
    if (!/Starting at:? $/.test(m[2])) prices.set(m[1], money(m[3]));
  }
  for (const m of text.matchAll(/(\$\d[\d,.]*) \/ month: (\d+x) higher usage limits vs\. AI Pro/g)) {
    prices.set(`Google AI Ultra ${m[2]}`, money(m[1]));
  }
  return prices;
}

export default [
  {
    kind: "subscriptions",
    parse(html, data) {
      const text = htmlText(html);
      const onPage = planPrices(text);
      if (!onPage.size) throw new Error("plan prices not found in the comparison table or the plan cards");
      const facts = [];
      const subs = data.subscriptions.filter((e) => e.doc.provider === "google");
      for (const entry of subs) {
        if (onPage.has(entry.doc.name)) facts.push(...subscriptionFacts(entry, { amount: onPage.get(entry.doc.name) }));
      }
      const names = new Set(subs.map((e) => e.doc.name));
      return { facts, untracked: [...onPage.keys()].filter((n) => !names.has(n)) };
    },
  },
  {
    kind: "api",
    fetchUrl: (url) => `${url.replace(/\/$/, "")}.md`,
    parse(md, data) {
      const sections = [...md.matchAll(/^## (.+?)\s+\{#([^}]+)\}/gm)];
      if (!sections.length) throw new Error("model sections not found");
      const facts = [];
      const untracked = [];
      sections.forEach((m, i) => {
        const entry = apiFor(data, "google", `google/${m[2].replace(/\./g, "-")}`);
        if (!entry) {
          untracked.push(cellText(m[1]));
          return;
        }
        const body = md.slice(m.index, sections[i + 1]?.index ?? md.length);
        const values = {}; // tierIndex → { input, output, cache_read }
        for (const cells of standardRows(body)) {
          const field = FIELDS.find(([re]) => re.test(cells[0] ?? ""))?.[1];
          if (!field || cells.length < 3) continue;
          for (const v of paidValues(cells[2])) {
            // Dated values match the tier with the same dates; an undated value matches the tier without dates.
            const t = entry.doc.tiers.findIndex((tier) => {
              const w = tier.when ?? {};
              return (w.valid_until ?? null) === v.valid_until && (w.valid_from ?? null) === v.valid_from && !w.prompt_tokens && !w.service_tier;
            });
            if (t >= 0) (values[t] ??= {})[field] = v.value;
          }
        }
        for (const [t, v] of Object.entries(values)) facts.push(...tierFacts(entry, Number(t), v));
      });
      return { facts, untracked };
    },
  },
];
