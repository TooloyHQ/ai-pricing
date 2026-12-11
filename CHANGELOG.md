# Changelog

Releases use semantic version tags `vMAJOR.MINOR.PATCH`:

- **MAJOR**: a breaking change to the published shape. It moves to a new path (`dist/v2`) and matches the path's number.
- **MINOR**: new fields or files, or new coverage (a provider, market or billing period).
- **PATCH**: data updates within the current coverage: changed prices or wording, added or retired models and plans, new usage estimates.

Before `v1.0.0` the `dist/v1` shape may still change; such a change bumps MINOR (`v0.1.0`) and is listed here. From `v1.0.0` on the rules above apply.

## Unreleased

- First usage estimates, all `low`: Claude Pro, Max and Ultra × Claude Opus 5.5 (Pro measured, Max and Ultra by the official multipliers), ChatGPT Pro 200 × GPT-6 Astra. Evidence in `raw/evidence/`.

## v0.0.1 (2026-12-10)

- First dataset: Anthropic, OpenAI and Google. 11 subscriptions (US, monthly), 22 API prices, 22 models. No usage estimates yet.
