# Sources

## Official pages (prices, subscription wording, context windows)

| Provider | Data | Page |
| --- | --- | --- |
| Anthropic | Claude Pro / Max / Ultra | https://claude.com/pricing |
| Anthropic | API prices | https://platform.claude.com/docs/en/about-claude/pricing |
| OpenAI | ChatGPT Plus / Pro 100 / 200 / 500 | https://chatgpt.com/pricing |
| OpenAI | API prices | https://developers.openai.com/api/docs/pricing |
| Google | Google AI Plus / Pro / Ultra (US) | https://gemini.google/us/subscriptions/ |
| Google | Gemini API prices | https://aistudio.google.com/docs/pricing |
| DeepSeek | API prices (USD; the Chinese page lists CNY prices) | https://api-docs.deepseek.com/quick_start/pricing |

These pages are `pricing_pages` in `data/organizations/`; each record's `checked_on` says when its values were last confirmed there.

chatgpt.com/pricing renders amounts in the browser. The monthly prices are also stated in the OpenAI Help Center: [ChatGPT Plus](https://help.openai.com/en/articles/6950777-what-is-chatgpt-plus), [ChatGPT Pro](https://help.openai.com/en/articles/9793128-what-is-chatgpt-pro).

## Evidence for usage estimates

Every file in `raw/evidence/` names its original source, author and license. Evidence is taken from where it was first published (an official page, a community post or issue, an article, a hands-on measurement), not from datasets that compiled it.

## Not included

Benchmark scores are not part of this dataset.
