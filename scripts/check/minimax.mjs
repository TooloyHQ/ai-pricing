// M Plan amounts load client-side. Verify subscriptions manually on the monthly tab.
import { apiFor, modelByName, money, tierFacts } from "./util.mjs";

export default [{
  kind: "api",
  fetchUrl: url => url + ".md",
  parse(md, data) {
    const facts = [], untracked = [];
    let priority = false;
    for (const line of md.split("\n")) {
      if (line.includes("[tab] Standard")) priority = false;
      if (line.includes("[tab] Priority")) priority = true;
      const row = /\| \*\*(MiniMax-M[\w.-]+)\*\*(.*?) \| (.+) \|$/.exec(line);
      if (!row) continue;
      const [, name, qualifiers, cells] = row;
      const fast = name.endsWith("-Highspeed");
      const entry = apiFor(data, "minimax", modelByName(data, "minimax", name.replace(/-Highspeed$/, ""))?.id);
      if (!entry) { untracked.push(name); continue; }
      const us = qualifiers.includes("US Hosting");
      const long = qualifiers.includes("> 512k");
      if (name === "MiniMax-M3" && !long && !qualifiers.includes("≤ 512k")) throw new Error("Review M3 cutoff");
      const i = entry.doc.tiers.findIndex(({ when }) =>
        (when?.service_tier === "fast") === fast && (when?.inference_region === "US") === us &&
        (when?.service_tier === "priority") === priority && (when?.input_tokens?.gt === 512000) === long);
      if (i < 0) throw new Error("Review service tiers for " + name);
      const values = cells.replace(/~~[^~]+~~/g, "").split("|").map(money);
      if (values.length !== 3 || values.includes(null)) throw new Error("Unexpected prices for " + name);
      const [input, output, cache_read] = values;
      facts.push(...tierFacts(entry, i, { input, output, cache_read }));
    }
    if (!facts.length) throw new Error("MiniMax API prices not found");
    return { facts, untracked };
  },
}];
