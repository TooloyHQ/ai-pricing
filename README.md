# ai-pricing

English | [简体中文](README.zh-CN.md)

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.25622606.svg)](https://doi.org/10.5281/zenodo.25622606)

An open dataset of AI subscription plans and pay-as-you-go API prices, with each provider's official pricing pages and a check date on every value. Maintained by [Tooloy](https://tooloy.com/). Browse and compare the prices at https://tooloy.com/compare/ai-pricing.

- **Subscriptions**: price per market, included models and the provider's usage-limit wording. Estimates of monthly tokens are a separate layer, each computed from evidence kept in `raw/evidence/`.
- **API**: base price per 1M tokens plus structured tiers (long context, cache write durations, dated rates, service tiers, peak and off-peak hours).
- **Coverage**: Subscriptions and API prices for Anthropic, OpenAI, Google, Grok, Kimi, Z.ai, Meta, Mistral and MiniMax. Also includes DeepSeek and Qwen API prices and Llama inference on Cloudflare Workers AI. Monthly subscriptions use US prices in USD. See [CHANGELOG.md](CHANGELOG.md).

## Use the data

Read the generated files in [`dist/v1/`](dist/v1/), pinned to a release tag (`vX.Y.Z`, see [CHANGELOG.md](CHANGELOG.md)):

```
https://cdn.jsdelivr.net/gh/TooloyHQ/ai-pricing@v0.0.3/dist/v1/offers.json
```

Releases before `v1.0.0` may still change the shape of `dist/v1`; pin an exact tag.

| File | Contents |
| --- | --- |
| `offers.json` / `offers.csv` | One row per subscription × model × market × period, and per API price; flat fields and a blended price |
| `models.json`, `subscriptions.json`, `api.json`, `usage.json`, `organizations.json` | The `data/` records as JSON |
| `manifest.json` | sha256, size and record count of each file |

Field meanings and rules are in [CONVENTIONS.md](docs/CONVENTIONS.md); JSON Schemas for the records are in [`schema/`](schema/). `dist/v1` keeps its shape; breaking changes go to `dist/v2`.

## Repository layout

```
docs/       field conventions and data sources
raw/        append-only evidence (page snapshots, measurements, community reports)
data/       the adopted values, one YAML file per record (edit these)
schema/     JSON Schema for each record type
scripts/    validate.mjs, build.mjs, check.mjs (+ check/<organization>.mjs)
dist/v1/    generated, do not edit
```

| `data/` directory | One file per | Contents |
| --- | --- | --- |
| `organizations/` | company | Model developers and sellers (one list for both) |
| `models/<developer>/` | model | Model-level facts: name, status, context window. No prices |
| `subscriptions/<provider>/` | subscription plan | Included models, the provider's usage-limit wording, price per market and billing period |
| `api/<provider>/` | model sold through an API | Base price per 1M tokens and conditional tiers (context length, cache write duration, dated rates) |
| `usage/<provider>/` | subscription | Estimated monthly tokens per included model, never official, each computed from `raw/evidence/` |

## Contribute

```
pnpm install
pnpm validate   # schema, references, dates
pnpm build      # validate, then regenerate dist/v1
```

Change `data/`, set `checked_on` to the day you confirmed the value on the provider's page (`pricing_pages` in `data/organizations/`), then commit the rebuilt `dist/`. Sources are listed in [SOURCES.md](docs/SOURCES.md).

## Price checks

```
pnpm check-prices                  # compare data/ with the official pages, report only
pnpm check-prices --write          # also write changed values (checked_on = today) and a snapshot to raw/snapshots/
pnpm check-prices --org openai     # one organization
```

`scripts/check/<organization>.mjs` reads each organization's `pricing_pages` with plain HTTP requests: the Markdown version of the API docs pages (`<url>.md`), the static HTML of the subscription pages, and for ChatGPT plans the JSON price config that chatgpt.com/pricing loads in the browser (`/backend-anon/checkout_pricing_config/configs/US`, an undocumented endpoint; the page HTML has no amounts). It compares the prices this dataset tracks: API base and tier prices, and US monthly subscription prices. MiniMax M Plan prices are checked manually because the page loads them dynamically. Models and plans on the pages that are not in `data/` are listed as "not tracked" and never added automatically.

The [price-check workflow](.github/workflows/price-check.yml) runs daily. Changed prices open a pull request for review; a page that cannot be read or a tracked value that is no longer found fails the run. Behind a proxy, run with `NODE_USE_ENV_PROXY=1`.

## License

- Data (`data/`, `raw/`, `dist/`): [CC BY 4.0](LICENSE-DATA). Credit "TooloyHQ/ai-pricing" with a link to https://tooloy.com/compare/ai-pricing. To cite the dataset, use [CITATION.cff](CITATION.cff) or the DOI [10.5281/zenodo.25622606](https://doi.org/10.5281/zenodo.25622606), which covers all versions.
- Code (`scripts/`, `schema/`): [MIT](LICENSE).
- Third-party evidence keeps its own license; see [SOURCES.md](docs/SOURCES.md).

Prices change; check `checked_on` and the provider's page before relying on a value.
