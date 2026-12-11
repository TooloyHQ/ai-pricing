# Changelog

Releases use semantic version tags `vMAJOR.MINOR.PATCH`. What bumps which number is defined in [CONVENTIONS.md](CONVENTIONS.md#versioning): before `v1.0.0`, only a breaking change to `dist/v1` bumps MINOR; new data, coverage and optional fields are PATCH releases.

## Unreleased

## v0.0.2 (2026-12-11)

- New organization: DeepSeek, API only (no subscriptions). DeepSeek V4.1 Flash and DeepSeek V4 Pro, USD prices from the English pricing page, with a daily price check.
- API prices: optional `peak_hours` and the tier condition `when.hours` (`peak` / `off_peak`) for time-of-day rates. The peak tier is the base tier.
- First usage estimates, all `low`: Claude Pro, Max and Ultra × Claude Opus 5.5 (Pro measured, Max and Ultra by the official multipliers), ChatGPT Pro 200 × GPT-6 Astra. Evidence in `raw/evidence/`.

## v0.0.1 (2026-12-10)

- First dataset: Anthropic, OpenAI and Google. 11 subscriptions (US, monthly), 22 API prices, 22 models. No usage estimates yet.
