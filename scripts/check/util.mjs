// Helpers shared by the per-organization price checks.

/** First dollar amount in a string: "$1,234.50 / MTok" → 1234.5. */
export function money(s) {
  const m = /\$\s?(\d[\d,]*(?:\.\d+)?)/.exec(s ?? "");
  return m ? Number(m[1].replace(/,/g, "")) : null;
}

/** Visible text of an HTML page: scripts, styles and tags removed, entities decoded, whitespace collapsed. */
export function htmlText(html) {
  const named = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
  return html
    .replace(/<(script|style|noscript)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, e) => {
      if (e[0] !== "#") return named[e.toLowerCase()] ?? all;
      return String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : Number(e.slice(1)));
    })
    .replace(/\s+/g, " ");
}

/** Markdown cell to plain text: drops <sup> footnotes, keeps link text. */
export const cellText = (s) =>
  s
    .replace(/<sup>[\s\S]*?<\/sup>/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .trim();

/** Pipe tables in Markdown: [{ header: [..], rows: [[..]] }]. */
export function markdownTables(md) {
  const tables = [];
  let block = [];
  const flush = () => {
    if (block.length >= 2 && /^\|\s*:?-{3,}/.test(block[1])) {
      const split = (l) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
      tables.push({ header: split(block[0]).map(cellText), rows: block.slice(2).map(split) });
    }
    block = [];
  };
  for (const line of md.split("\n")) {
    if (line.trim().startsWith("|")) block.push(line);
    else flush();
  }
  flush();
  return tables;
}

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];

/** "December 31, 2026" → "2026-12-31". */
export function isoDate(s) {
  const m = /([A-Za-z]+) (\d{1,2}), (\d{4})/.exec(s);
  const month = m && MONTHS.indexOf(m[1].toLowerCase());
  if (!m || month < 0) return null;
  return `${m[3]}-${String(month + 1).padStart(2, "0")}-${m[2].padStart(2, "0")}`;
}

/** Find a model by its display name or an alias among one developer's models. */
export function modelByName(data, developer, name) {
  const n = name.trim().toLowerCase();
  return data.models.find(
    ({ doc }) => doc.developer === developer && [doc.name, ...(doc.aliases ?? [])].some((a) => a.toLowerCase() === n),
  )?.doc;
}

/** The API price file of a model at a provider. */
export const apiFor = (data, provider, modelId) => data.api.find(({ doc }) => doc.provider === provider && doc.model === modelId);

/**
 * Facts for every price field of one API tier present on the page.
 * `values`: { input, output, cache_read, cache_write: { [duration]: v } }; null / undefined fields are skipped.
 */
export function tierFacts(entry, tierIndex, values) {
  const facts = [];
  const add = (path, value) => value != null && facts.push({ file: entry.file, path: ["tiers", tierIndex, ...path], value });
  add(["input"], values.input);
  add(["output"], values.output);
  add(["cache_read"], values.cache_read);
  for (const [d, v] of Object.entries(values.cache_write ?? {})) add(["cache_write", d], v);
  return facts;
}

/** Fact for the US monthly price of a subscription. */
export function subscriptionFacts(entry, { amount, tax_included, currency }, market = "US", period = "monthly") {
  const i = entry.doc.prices.findIndex((p) => p.market === market && p.period === period);
  if (i < 0 || amount == null) return [];
  const facts = [{ file: entry.file, path: ["prices", i, "amount"], value: amount }];
  if (tax_included != null) facts.push({ file: entry.file, path: ["prices", i, "tax_included"], value: tax_included });
  if (currency != null) facts.push({ file: entry.file, path: ["prices", i, "currency"], value: currency });
  return facts;
}

/** Match the standard monthly prices on one market's page by plan name. */
export function monthlyCheck(provider, market, parsePrices) {
  return {
    kind: "subscriptions",
    parse(html, data) {
      const facts = [], untracked = [];
      const prices = parsePrices(htmlText(html));
      if (!prices.length) throw new Error("No monthly plans found for " + provider);
      for (const [name, amount] of prices) {
        if (!Number.isFinite(amount)) throw new Error("Invalid amount for " + name);
        const entry = data.subscriptions.find(e => e.doc.provider === provider && e.doc.name === name);
        if (!entry) untracked.push(name);
        else facts.push(...subscriptionFacts(entry, { amount }, market));
      }
      return { facts, untracked };
    },
  };
}
