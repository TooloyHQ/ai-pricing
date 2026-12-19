import { apiFor, modelByName, tierFacts } from "./util.mjs";

export default [{
  kind: "api",
  fetchUrl: url => url + "index.md",
  parse(md, data) {
    const facts = [], untracked = [];
    const rows = /(@cf\/meta\/[\w.-]+) \| \$([\d.]+) per M input tokens <br> \$([\d.]+) per M output tokens/g;
    for (const [, name, input, output] of md.matchAll(rows)) {
      const entry = apiFor(data, "cloudflare", modelByName(data, "meta", name)?.id);
      if (!entry) { untracked.push(name); continue; }
      facts.push(...tierFacts(entry, 0, { input: +input, output: +output }));
    }
    if (!facts.length) throw new Error("Workers AI Llama prices not found");
    return { facts, untracked };
  },
}];
