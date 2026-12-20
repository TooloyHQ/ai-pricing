// Grok publishes both pricing tables as Markdown.
import { apiFor, markdownTables, money, modelByName, subscriptionFacts, tierFacts } from "./util.mjs";

const fetchUrl = (url) => `${url}.md`;

export default [
  {
    kind: "subscriptions",
    fetchUrl,
    parse(md, data) {
      const table = markdownTables(md).find((t) => t.header.join("|") === "Plan|Monthly|Annual|Included usage");
      if (!table) throw new Error("individual plan table not found");
      const facts = [];
      const untracked = [];
      for (const [plan, monthly, , usage] of table.rows) {
        if (plan === "Free") continue;
        const entry = data.subscriptions.find(({ doc }) => doc.provider === "xai" && doc.name === `The X Subscription ${plan}`);
        if (!entry) untracked.push(plan);
        else {
          if (usage !== entry.doc.limits_raw) throw new Error(`included usage changed for ${plan}: ${usage}`);
          facts.push(...subscriptionFacts(entry, { amount: money(monthly) }));
        }
      }
      return { facts, untracked };
    },
  },
  {
    kind: "api",
    fetchUrl,
    parse(md, data) {
      const header = "Model|Context|Input / 1M tokens|Cached input / 1M tokens|Output / 1M tokens";
      const table = markdownTables(md).find((t) => t.header.join("|") === header);
      if (!table) throw new Error("text API pricing table not found");
      const facts = [];
      const untracked = [];
      for (const [label, context, input, cached, output] of table.rows) {
        const name = label.split(" ")[0];
        const model = modelByName(data, "xai", name);
        const entry = model && apiFor(data, "xai", model.id);
        if (!entry) {
          untracked.push(name);
          continue;
        }
        const range = /\(([<≥]) (\d+)k prompt tokens\)$/.exec(label);
        if (!range) throw new Error(`unexpected prompt range: ${label}`);
        const bound = range[1] === "<" ? "lte" : "gt";
        // The dataset uses exclusive lower bounds, while Grok uses inclusive ones.
        const threshold = Number(range[2]) * 1000 - 1;
        const i = entry.doc.tiers.findIndex((t) => t.when?.prompt_tokens?.[bound] === threshold && !t.when.service_tier);
        if (i < 0) throw new Error(`prompt threshold changed: ${label}`);
        const tokens = Number(context.slice(0, -1)) * { k: 1000, M: 1000000 }[context.at(-1)];
        if (tokens !== model.context_tokens) throw new Error(`context window changed for ${name}: ${context}`);
        facts.push(...tierFacts(entry, i, { input: money(input), cache_read: money(cached), output: money(output) }));
      }
      return { facts, untracked };
    },
  },
];
