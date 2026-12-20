import { monthlyCheck, apiFor, markdownTables, modelByName, money, tierFacts } from "./util.mjs";

const subscriptions = monthlyCheck("zai", "US", text => {
  // The promotional amount precedes the regular monthly price.
  return [...text.matchAll(/GLM Coding (Lite|Pro|Max) [^$]+\$[\d.]+ \/ month \$([\d.]+)/g)]
    .map(([, name, price]) => ["GLM Coding " + name, Number(price)]);
});

export default [subscriptions, {
  kind: "api",
  fetchUrl: url => url + ".md",
  parse(md, data) {
    const facts = [], untracked = [];
    // Mintlify uses single-dash alignment markers in the Markdown tables.
    for (const { header, rows } of markdownTables(md.replace(/^\| :- \|/gm, "| :--- |"))) {
      if (header.join("|") !== "Model|Input|Cached Input|Cached Input Storage|Output") continue;
      for (const [name, input, cached, storage, output] of rows) {
        const entry = apiFor(data, "zai", modelByName(data, "zai", name)?.id);
        if (!entry) { untracked.push(name); continue; }
        if (!/free/i.test(storage)) throw new Error("Review cache storage pricing for " + name);
        facts.push(...tierFacts(entry, 0, { input: money(input), cache_read: money(cached), output: money(output) }));
      }
    }
    if (!facts.length) throw new Error("Z.ai model prices not found");
    return { facts, untracked };
  },
}];
