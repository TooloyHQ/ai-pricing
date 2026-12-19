import { apiFor, htmlText, modelByName, tierFacts } from "./util.mjs";

const tokens = value => Number(value.replace("K", "000").replace("M", "000000"));

export default [{
  kind: "api",
  parse(html, data) {
    const facts = [], untracked = [];
    const rows = [...html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map(m => htmlText(m[1]).trim());
    for (const [index, row] of rows.entries()) {
      const name = /^(qwen[\w.-]+) .*?International .*?0<Token≤/.exec(row)?.[1];
      if (!name) continue;
      const entry = apiFor(data, "alibaba", modelByName(data, "alibaba", name)?.id);
      if (!entry) { untracked.push(name); continue; }
      // Only the first row of a range group contains the model and deployment.
      entry.doc.tiers.forEach((tier, i) => {
        const range = tier.when?.input_tokens;
        const match = /(0|\d+[KM])<Token≤(\d+[KM]) ((?:\$[\d.]+ *)+)/.exec(rows[index + i]);
        if (!match || tokens(match[1]) !== (range?.gt ?? 0) || tokens(match[2]) !== (range?.lte ?? 1000000))
          throw new Error("Review billing ranges for " + name);
        const [input, output, ...other] = match[3].trim().split(/ +/).map(s => Number(s.slice(1)));
        if (![input, output].every(Number.isFinite) || other.some(v => v !== output))
          throw new Error("Review output modes for " + name);
        // The public Context Cache page specifies 20% for these snapshots only among tracked models.
        const cache_read = /^qwen3\.7-(plus|flash)-/.test(name) ? input / 5 : undefined;
        facts.push(...tierFacts(entry, i, { input, output, cache_read }));
      });
    }
    if (!facts.length) throw new Error("International Qwen prices not found");
    return { facts, untracked };
  },
}];
