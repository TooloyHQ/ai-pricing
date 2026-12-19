// The Markdown page omits the price rows. The HTML embeds them in the table component.
import { monthlyCheck, apiFor, modelByName, tierFacts } from "./util.mjs";

const subscriptions = monthlyCheck("moonshot", "US", text => {
  // The same row also shows an annual total and its monthly equivalent.
  return [...text.matchAll(/(\w+) \$([\d,]+(?:\.\d+)?)\/month \$[\d,.]+\/year/g)]
    .map(([, name, price]) => ["Kimi " + name, Number(price.replaceAll(",", ""))]);
});

export default [subscriptions, {
  kind: "api",
  parse(html, data) {
    const facts = [], untracked = [];
    const columns = ["Input", "Output", "Cached Input", "5m writes", "1h writes"];
    const table = html.split("rows:[[").find((part, i, parts) => {
      if (!i) return false;
      const header = parts[i - 1].split("columns:[").at(-1);
      const labels = [...header.matchAll(/(?:title|children):`([^`]+)`/g)].map(m => m[1]);
      return labels.slice(-5).join("|") === columns.join("|");
    });
    if (!table || !html.includes("billed at 60% of the standard price")) throw new Error("Kimi pricing or batch terms changed");
    for (const row of table.split("]]", 1)[0].split("],[")) {
      const name = /children:`(kimi-[\w.-]+)`/.exec(row)?.[1];
      if (!name) throw new Error("Unexpected Kimi model row");
      const fast = name.endsWith("-highspeed");
      const model = modelByName(data, "moonshot", name.replace(/-highspeed$/, ""));
      const entry = apiFor(data, "moonshot", model?.id);
      if (!entry) { untracked.push(name); continue; }
      const rates = [...row.matchAll(/\$([\d.]+) \/ MTok/g)].map(m => Number(m[1]));
      if (rates.length !== 5 || !rates.every(Number.isFinite)) throw new Error("Unexpected prices for " + name);
      entry.doc.tiers.forEach((tier, i) => {
        if (fast !== (tier.id === "highspeed")) return;
        const [input, output, cache_read, short, long] = rates.map(v => tier.id === "batch" ? Number((v * 0.6).toFixed(8)) : v);
        facts.push(...tierFacts(entry, i, { input, output, cache_read, cache_write: { "5m": short, "1h": long } }));
      });
    }
    return { facts, untracked };
  },
}];
