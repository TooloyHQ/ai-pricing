import { apiFor, htmlText, modelByName, monthlyCheck, tierFacts } from "./util.mjs";

const subscriptions = monthlyCheck("mistral", "US", text =>
  [...text.matchAll(/Pro Full access to Vibe [^$]+\$([\d.]+) \/mo Excluding taxes/g)]
    .map(([, price]) => ["Vibe Pro", Number(price)])
);

export default [subscriptions, {
  kind: "api",
  parse(html, data) {
    const facts = [], untracked = [];
    const table = htmlText(html).split("Model Input Cached input Output")[1] ?? "";
    const rows = /(Mistral (?:\d+ \w+|\w+ \d+)) \$ ([\d.]+) (?:\$ ([\d.]+)|-) \$ ([\d.]+)/g;
    for (const [, name, input, cache, output] of table.matchAll(rows)) {
      const entry = apiFor(data, "mistral", modelByName(data, "mistral", name)?.id);
      if (!entry) { untracked.push(name); continue; }
      if (cache && entry.doc.caching === "none") throw new Error("Review new cache pricing for " + name);
      facts.push(...tierFacts(entry, 0, { input: +input, cache_read: cache && +cache, output: +output }));
    }
    if (!facts.length) throw new Error("Mistral standard prices not found");
    return { facts, untracked };
  },
}];
