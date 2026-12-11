# Conventions

## Layers

| Layer | Path | Edited by | Purpose |
| --- | --- | --- | --- |
| Raw | `raw/` | append only | Evidence: parsed page snapshots, measurements |
| Data | `data/` | reviewed pull requests | The adopted value of every fact; the source of truth |
| Dist | `dist/v1/` | `pnpm build` only | Generated JSON / CSV for consumers |

## IDs

- Organization: `anthropic`. Model, subscription: `<organization>/<slug>`, e.g. `anthropic/claude-opus-5-5`, `openai/chatgpt-plus`.
- Slugs are lowercase words joined by `-`. An id never changes once released; a rename changes `name` and adds the old name to `aliases`.
- A file's path is its id: `data/models/anthropic/claude-opus-5-5.yaml`. API prices live at `data/api/<provider>/<model slug>.yaml`.

## Entities

- **organizations**: developers and sellers share one list (`developer` on models, `provider` on subscriptions and API prices).
- **models**: model-level facts only (context window, status). No prices.
- **subscriptions**: a subscription plan with the models it includes, the provider's own usage wording (`limits_raw`, per model when it differs) and `prices[]` per `market` (ISO 3166-1 country where it is bought) and `period` (`monthly` | `annual`). Prices stay in the original currency (`currency`, ISO 4217) and say whether tax is included. The first release covers `US` + `monthly` only.
- **api**: one model at one provider. All prices are per 1M tokens in `currency`. `tiers[0]` is the base price: standard service, shortest context, valid today. Other tiers carry `when` conditions:
  - `prompt_tokens` / `input_tokens`: `{ gt, lte }` token ranges (whole request billed at the tier).
  - `valid_from` / `valid_until`: dated rates. A base tier past `valid_until` fails validation.
  - `service_tier`: `batch`, `flex`, `priority`, `fast`.
  - `inference_region`: where inference runs (data-residency surcharges). Not the same as a subscription's `market`.
  - `cache_write` maps each duration in `cache_write_durations` (e.g. `5m`, `1h`) to a price.
  - `caching`: `explicit` (writes billed whenever caching is used), `implicit` (no write price), `implicit_with_optional_writes` (automatic caching plus opt-in paid writes), `none`.
- **usage**: estimated monthly tokens of a subscription × model, i.e. how many tokens the provider's usage limits let you use in a month. Never official. Each estimate has `confidence`, `method` (`measured`, `derived` from another model or tier, `official_multiplier`), the measurement window and `evidence`: the `raw/evidence/` files it is computed from.

## Usage estimates

Providers publish usage limits as wording ("5x Pro usage"), not token counts. An estimate turns observed usage into tokens per month:

1. Record the evidence first in `raw/evidence/`: who measured, when, the subscription and model, tokens used (input, cache read, cache write, output when available), and the share of the 5-hour / weekly limit consumed. Link the original report (official page, community post, issue, article) and keep its license.
2. Scale to the full limit (tokens ÷ share consumed), then to a month: weekly limit × 4 (four-week month), or the binding limit when the 5-hour window, not the weekly one, runs out first.
3. Combine several pieces of evidence by weighting, and write the weights in `notes`.
4. Rate `confidence`: `high` for several consistent measurements with token breakdowns; `medium` for one solid measurement or several rough ones; `low` for derived values or a single partial report.

Only evidence from its original source counts: a figure is cited from the person or page that produced it, not from a dataset that compiled it.

## Sources and dates

- Each organization lists its official pages once in `pricing_pages` (`subscriptions`, `api`: `{ url, label }`). Subscription prices and API prices are read from their provider's page; model facts (context window) from the developer's API page. Records do not repeat URLs.
- Each value group carries `checked_on`: the date someone last confirmed it on that page, not the date it changed. `dist/v1/offers.json` resolves the page into each row's `source_url`.
- Dates are `YYYY-MM-DD` strings (YAML 1.2; consumers should read `dist/` JSON).
- Status: `active`, `deprecated`, `retired`. Records are never deleted.

## Blended price

`dist/v1/offers.json` adds `blended_per_mtok` under the workload named in its `workload` field:

- **`cache-heavy-v1`** (agentic coding traffic): 97% cache reads, 2.5% fresh input, 0.5% output, on the base tier. With `caching: explicit`, fresh input is billed at the first cache write price.
- Subscriptions: monthly price ÷ estimated monthly tokens × 1M, only where a usage estimate exists.

Values are rounded to 8 significant digits. Recompute from the raw fields if you need another workload.

## Changing data

1. Edit `data/`, update `checked_on`. `pnpm check-prices` compares the tracked prices with the official pages; its `--write` mode and the daily price-check pull requests do this step for changed values. If a provider moves its pricing page, change `pricing_pages` in `data/organizations/`.
2. `pnpm validate`, then `pnpm build` and commit `dist/` with the change.
3. Note user-visible changes in `CHANGELOG.md`.
