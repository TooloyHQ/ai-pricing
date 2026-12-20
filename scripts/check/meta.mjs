import { apiFor, htmlText, modelByName, monthlyCheck, tierFacts } from "./util.mjs";

const subscriptions = monthlyCheck("meta", "US", text =>
  [...text.matchAll(/(Everyday|High|Power|Maximum) Usage Best for [^$]+\$([\d.]+)\/month/g)]
    .map(([, name, price]) => ["Muse Code " + name + " Usage", Number(price)])
);

export default [subscriptions, {
  kind: "api",
  parse(html, data) {
    const facts = [], untracked = [];
    const rows = /\b(muse-[\w.-]+) (?:Available in Model API and Muse Code\. |Not used to improve our products\. |([<>])200k context )?1M \$([\d.]+) \$([\d.]+) \$([\d.]+)/g;
    for (const [, name, range, input, cache, output] of htmlText(html).matchAll(rows)) {
      const entry = apiFor(data, "meta", modelByName(data, "meta", name)?.id);
      if (!entry) { untracked.push(name); continue; }
      const id = range === ">" ? "long" : range === "<" ? "short" : "standard";
      const i = entry.doc.tiers.findIndex(t => t.id === id);
      if (i < 0) throw new Error("Review context tiers for " + name);
      facts.push(...tierFacts(entry, i, { input: +input, cache_read: +cache, output: +output }));
    }
    if (!facts.length) throw new Error("Muse API pricing not found");
    return { facts, untracked };
  },
}];
