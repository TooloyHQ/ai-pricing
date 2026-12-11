// Google: Google AI plans from the US subscriptions page (static HTML), Gemini API prices from the Markdown docs page.
import { apiFor, cellText, htmlText, isoDate, money, subscriptionFacts, tierFacts } from "./util.mjs";

const FIELDS = [
  [/^Input price/, "input"],
  [/^Output price/, "output"],
  [/^Context caching price/, "cache_read"],
];

/** Rows of a Markdoc {% table %}: rows split by "---", cells are "* " items with continuation lines. */
function markdocRows(block) {
  return block.split(/\n\s*---\s*\n/).map((chunk) => {
    const cells = [];
    for (const line of chunk.split("\n")) {
      const item = /^\s*\* (.*)$/.exec(line);
      if (item) cells.push(item[1]);
      else if (line.trim() && cells.length) cells[cells.length - 1] += `\n${line.trim()}`;
    }
    return cells;
  });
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

export default [
  {
    kind: "subscriptions",
    parse(html, data) {
      const text = htmlText(html);
      // Comparison table header: "Google AI Pro $19.99/mo".
      const onPage = new Map([...text.matchAll(/(Google AI [A-Z]\w*(?: \d+x)?) \$(\d[\d,.]*)\/mo/g)].map((m) => [m[1], money(`$${m[2]}`)]));
      if (!onPage.size) throw new Error("plan comparison table not found");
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
      const sections = [...md.matchAll(/^## (.+?)\s+\{% id="([^"]+)" %\}/gm)];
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
        const tab = /\{% tab title="Standard" %\}([\s\S]*?)\{% \/tab %\}/.exec(body)?.[1] ?? body;
        const values = {}; // tierIndex → { input, output, cache_read }
        for (const cells of markdocRows(tab)) {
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
