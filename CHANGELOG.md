# Changelog

Releases use semantic version tags `vMAJOR.MINOR.PATCH`. What bumps which number is defined in [CONVENTIONS.md](docs/CONVENTIONS.md#versioning): before `v1.0.0`, only a breaking change to `dist/v1` bumps MINOR; new data, coverage and optional fields are PATCH releases.

## Unreleased

- Updated the API prices of 10 OpenAI models from the official page (checked 2026-12-23).
- Attribution for the data now links to https://tooloy.com/compare/ai-pricing instead of this repository. Releases up to `v0.0.2` keep the terms they were published with.
- Added `CITATION.cff` and `.zenodo.json`.

## v0.0.2 (2026-12-20)

- Added 19 models and 18 API price records covering Meta Muse, Cloudflare-hosted Llama, Mistral, MiniMax and additional GLM versions. Muse Wonder Full is subscription-only.
- Added 16 US monthly plans across Kimi, Z.ai, Meta, Mistral and MiniMax. Kimi prices and Agent credits follow the international monthly plans, verified against US App Store prices. MiniMax M Plan is verified manually.

- Added USD API pricing and daily checks for 12 models from Moonshot AI, Alibaba Cloud and Z.ai. Coverage includes Kimi K3 batch and highspeed rates, Qwen International list prices and GLM cached input.

- Added Grok (SpaceXSI, ID `xai`), seven text API models with short and long context rates, four US monthly X Subscription plans and daily price checks.
- Updated DeepSeek V4.1 Flash to the 1214 revision. Peak and off-peak USD rates for Flash and V4 Pro are unchanged.

- Added Gemini Helium and GPT-6.3 Astra API rates and context windows. Updated Google AI and ChatGPT plan coverage, including GPT-6.2 Astra and GPT-6.1 Terra.
- Updated the Google price check for embedded HTML tables and isolated OpenAI Standard rates from Fast and Ultrafast rates.

- New organization: DeepSeek, API only (no subscriptions). DeepSeek V4.1 Flash and DeepSeek V4 Pro, USD prices from the English pricing page, with a daily price check.
- API prices: optional `peak_hours` and the tier condition `when.hours` (`peak` / `off_peak`) for time-of-day rates. The peak tier is the base tier.
- First usage estimates, all `low`: Claude Pro, Max and Ultra × Claude Opus 5.5 (Pro measured, Max and Ultra by the official multipliers), ChatGPT Pro 200 × GPT-6 Astra. Evidence in `raw/evidence/`.

## v0.0.1 (2026-12-10)

- First dataset: Anthropic, OpenAI and Google. 11 subscriptions (US, monthly), 22 API prices, 22 models. No usage estimates yet.
