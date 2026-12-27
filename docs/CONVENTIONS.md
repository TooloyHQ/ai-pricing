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
- **subscriptions**: a subscription plan with the models it includes, the provider's own usage wording (`limits_raw`, per model when it differs) and `prices[]` per `market` (ISO 3166-1 country where it is bought) and `period` (`monthly` | `annual`). Prices stay in the original currency (`currency`, ISO 4217) and include tax treatment when published. Monthly amounts are regular list prices. Exclude temporary discounts and annual equivalents. Credits shared across models apply once per subscription, even when several offer rows display them.
- **api**: one model at one provider. All prices are per 1M tokens in `currency`. `tiers[0]` is the base price: standard service, shortest context, valid today. Other tiers carry `when` conditions:
  - `prompt_tokens` / `input_tokens`: `{ gt, lte }` token ranges (whole request billed at the tier).
  - `valid_from` / `valid_until`: dated rates. A base tier past `valid_until` fails validation.
  - `service_tier`: `batch`, `flex`, `priority`, `fast`.
  - `inference_region`: where inference runs (data-residency surcharges). Not the same as a subscription's `market`.
  - `hours`: `peak` or `off_peak`. The file's `peak_hours` says when peak rates apply (`timezone` as IANA name, `days`, `windows` of `from`/`to` clock times, `excludes` in the provider's words); `off_peak` is every other hour. The peak tier is the base tier.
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

- Each organization lists its official pages once in `pricing_pages` (`subscriptions`, `api`: `{ url, label }`). Subscription prices and API prices are read from their provider's page; model facts from the developer documentation. For deployment-specific models, record the serving limit and identify the host in model notes. Records do not repeat URLs.
- Each value group carries `checked_on`: the date someone last confirmed it on that page, not the date it changed. `dist/v1/offers.json` resolves the page into each row's `source_url`.
- Dates are `YYYY-MM-DD` strings (YAML 1.2; consumers should read `dist/` JSON).
- Status: `active`, `deprecated`, `retired`. Records are never deleted.

## Blended price

`dist/v1/offers.json` adds `blended_per_mtok` under the workload named in its `workload` field:

- **`cache-heavy-v1`** (agentic coding traffic): 97% cache reads, 2.5% fresh input, 0.5% output, on the base tier. With `caching: explicit`, fresh input is billed at the first cache write price.
- Subscriptions: monthly price ÷ estimated monthly tokens × 1M, only where a usage estimate exists.

Values are rounded to 8 significant digits. Recompute from the raw fields if you need another workload.

## Currencies

Prices are recorded in the currency of the page in `pricing_pages`, never converted. A provider that publishes separate price lists per currency (e.g. a USD page and a CNY page) is recorded from the page in `pricing_pages`; say in `notes` that the other list exists. Subscription coverage is US monthly billing in USD. Use the published US amount and corresponding benefits. Keep other markets outside the published dataset.

## Adding an organization

1. `data/organizations/<id>.yaml`: `id`, `name`, `website`, and `pricing_pages` with `subscriptions` and/or `api` (`url`, `label`). Leave out a kind the provider does not sell. Prefer a page that is readable without a browser (static HTML or a Markdown version of a docs page): the price check reads it with plain HTTP.
2. `data/models/<id>/<slug>.yaml` per model: `name`, `status`, `context_tokens`, `checked_on`. Slugs name the model version, not a moving API alias: put API model names and dated version strings in `aliases`.
3. `data/api/<id>/<slug>.yaml` per model sold through the API: `caching` and `tiers`, base tier first. Express peak / off-peak, limited-time and context-length prices as tiers with `when` conditions; if a price depends on something no condition covers, add the condition to `schema/api.schema.json` and this file first.
4. `data/subscriptions/<id>/<slug>.yaml` per plan, if any: included `models`, `limits_raw` in the provider's words, `prices[]` per market and period.
5. Usage estimates only with evidence that meets [Usage estimates](#usage-estimates); otherwise none.
6. `scripts/check/<id>.mjs` (optional, recommended): parse each page in `pricing_pages` and return facts for every tracked value, following the existing checks. Report entries on the page that `data/` does not track as `untracked`, and fail (throw) when the page no longer has the shape the parser expects. Without a check, the organization's values are only confirmed by hand (`checked_on`).
7. Add the pages to [the sources list](SOURCES.md) and update coverage in the [English README](../README.md), the [Chinese README](../README.zh-CN.md) and the `description` in `.zenodo.json`, then `pnpm validate`, `pnpm build`, `pnpm check-prices --org <id>`, and a `CHANGELOG.md` entry (a new organization is a PATCH release before `v1.0.0`, see [Versioning](#versioning)).

## Versioning

Releases are git tags `vMAJOR.MINOR.PATCH` on a commit whose `dist/` was built from its `data/`. A tag is never moved or reused; each has a `## vX.Y.Z (YYYY-MM-DD)` section in `CHANGELOG.md`, which is moved there from `## Unreleased` in the release commit. The release commit also sets `version` and `date-released` in `CITATION.cff` and the tag in the README download URLs.

What a change is:

- **Breaking**: a field or file of `dist/` is removed or renamed, a field changes type, unit or meaning, or a value's rounding or a workload's definition changes under the same name.
- **Additive**: a new optional field, file, enum value or `when` condition. Consumers ignore fields they do not know, and treat a tier whose `when` has a condition they do not know as not applying.
- **Data**: values change within the current fields: prices, wording, `checked_on`, added or retired models, plans and organizations, new usage estimates.

How it bumps the version:

| Change | Before `v1.0.0` | From `v1.0.0` |
| --- | --- | --- |
| Breaking | MINOR (`v0.1.0`), in `dist/v1` | MAJOR, published at a new path `dist/v<MAJOR>` |
| Additive | PATCH | MINOR |
| Data | PATCH | PATCH |

A release takes the highest bump of the changes it contains. Release after merging a price change or other data consumers should act on; batch smaller changes. `v1.0.0` is cut once the `dist/v1` shape is considered stable.

## Changing data

1. Edit `data/`, update `checked_on`. `pnpm check-prices` compares the tracked prices with the official pages; its `--write` mode and the daily price-check pull requests do this step for changed values. If a provider moves its pricing page, change `pricing_pages` in `data/organizations/`.
2. `pnpm validate`, then `pnpm build` and commit `dist/` with the change.
3. Note user-visible changes in `CHANGELOG.md`.
