# raw/

Append-only evidence behind `data/`. Never edit a file here after it is committed; add a new dated file instead.

- `snapshots/<organization>/<subscriptions|api>/<YYYY-MM-DD>.yaml`: values parsed from an official page, with `url`, `fetched_at` and `content_sha256` of the page. Parsed values only, never the page itself. Written by `pnpm check-prices --write` when a tracked value changed; `values` maps `<data file>#<field path>` to the value read.
- `evidence/<subscription slug>/<topic>-<YYYY-MM-DD>.yaml`: one measurement or report behind a usage estimate. Fields: `url` of the original report, `author`, `published_on`, `license`, `subscription`, `model`, `window` (5h / weekly), `share_used` (share of one window, 0–1; a sample spanning several windows sums them, e.g. 5.95 for 595 percentage points), `tokens` (`input`, `cache_read`, `cache_write`, `output`, or `total`), a short `summary` in your own words. Quote at most a sentence.

Snapshots are found by path, not referenced from `data/`. The layer is optional: a manual check only updates `checked_on`.
