// OpenAI: ChatGPT plan prices from the JSON config the pricing page itself loads (the page HTML has no amounts),
// API prices from the Markdown version of the docs page.
import { apiFor, cellText, markdownTables, money, subscriptionFacts, tierFacts } from "./util.mjs";

// Subscription slug → plan key in the checkout pricing config.
const PLAN_KEYS = {
  "openai/chatgpt-plus": "plus",
  "openai/chatgpt-pro-100": "prolite",
  "openai/chatgpt-pro-200": "pro",
  "openai/chatgpt-pro-500": "promax",
};
// Plan keys that are not individual subscriptions (business seats, family, science, free tiers, add-ons).
const IGNORED_KEY = /^(free|business|family_|sci|codex_|amount_per_credit|vat_display|tax_type|symbol|promos|minor_unit)/;

export default [
  {
    kind: "subscriptions",
    fetchUrl: () => "https://chatgpt.com/backend-anon/checkout_pricing_config/configs/US",
    parse(json, data) {
      const config = JSON.parse(json);
      if (config.country_code !== "US" || !config.currency_config) throw new Error("unexpected pricing config");
      const c = config.currency_config;
      const facts = [];
      for (const entry of data.subscriptions.filter((e) => e.doc.provider === "openai")) {
        const month = c[PLAN_KEYS[entry.doc.id]]?.month;
        if (!month) continue;
        facts.push(...subscriptionFacts(entry, { amount: month.amount, tax_included: month.tax === "inclusive", currency: c.symbol_code }));
      }
      const mapped = new Set(Object.values(PLAN_KEYS));
      const untracked = Object.keys(c).filter((k) => !mapped.has(k) && !IGNORED_KEY.test(k) && c[k]?.month);
      return { facts, untracked };
    },
  },
  {
    kind: "api",
    fetchUrl: (url) => `${url.replace(/\/$/, "")}.md`,
    parse(md, data) {
      // Fast and Ultrafast repeat the same model names at different rates.
      const standard = md.split("### Standard pricing data")[1]?.split(/^### /m)[0];
      const tables = markdownTables(standard ?? "").filter((t) => t.header[0] === "Model");
      if (!tables.length) throw new Error("standard pricing tables not found");
      const facts = [];
      const untracked = [];
      for (const table of tables) {
        const col = (name) => table.header.findIndex((h) => h.toLowerCase() === name.toLowerCase());
        for (const row of table.rows) {
          const name = cellText(row[0]).replace(/\s*\(.*\)\s*$/, "");
          const entry = apiFor(data, "openai", `openai/${name.replace(/\./g, "-")}`);
          if (!entry) {
            untracked.push(name);
            continue;
          }
          entry.doc.tiers.forEach((tier, i) => {
            const range = tier.when?.input_tokens;
            const prefix = range?.lte ? "Short context " : range?.gt ? "Long context " : "";
            if (tier.when && !range) return;
            const value = (suffix) => {
              const c = col(prefix + suffix);
              return c < 0 ? null : money(row[c]);
            };
            facts.push(
              ...tierFacts(entry, i, {
                input: value("input"),
                output: value("output"),
                cache_read: value("cached input"),
                cache_write: Object.fromEntries((entry.doc.cache_write_durations ?? []).map((d) => [d, value(`${d} write`)])),
              }),
            );
          });
        }
      }
      return { facts, untracked };
    },
  },
];
