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
| Grok | Text API prices and context thresholds | https://docs.grok.com/developers/pricing |
| Grok | The X Subscription individual plans | https://docs.grok.com/x-subscription/pricing |
| Grok | Grok 4.7 availability in Grok Build | https://docs.grok.com/build/agents-window/help/models-and-usage/grok-4-7 |
| DeepSeek | API prices (USD; the Chinese page lists CNY prices) | https://api-docs.deepseek.com/quick_start/pricing |
| Moonshot AI | Kimi K3 series, context windows and cache writes | https://platform.kimi.ai/docs/pricing/chat |
| Moonshot AI | Kimi batch pricing | https://platform.kimi.ai/docs/pricing/batch |
| Alibaba Cloud | Qwen International list prices in Singapore, including dated 3.7 snapshots | https://www.alibabacloud.com/help/en/model-studio/model-pricing |
| Alibaba Cloud | Qwen implicit cache discounts and model exceptions | https://www.alibabacloud.com/help/en/model-studio/context-cache/ |
| Z.ai | GLM API and cached input prices | https://docs.z.ai/guides/overview/pricing |
| Z.ai | GLM context windows | [5.4](https://docs.z.ai/guides/llm/glm-5.4), [5.3](https://docs.z.ai/guides/llm/glm-5.3), [5.3 Flash and FlashX](https://docs.z.ai/guides/vlm/glm-5.3-flash) |
| Moonshot AI | US monthly prices and Agent credits | [International monthly billing](https://www.kimi.ai/help/membership/membership-pricing), [benefits](https://www.kimi.ai/help/membership/membership-overview), [US App Store](https://apps.apple.com/us/app/kimi-your-personal-ai-agent/id6474233312) |
| Moonshot AI | Kimi Code model availability | https://www.kimi.ai/help/kimi-code/membership-guide |
| Z.ai | GLM Coding Plan | [Monthly prices](https://zcode.z.ai/en), [models and quotas](https://docs.z.ai/devpack/overview) |
| Z.ai | Earlier GLM context windows | [5.2](https://docs.z.ai/guides/llm/glm-5.2), [5.1](https://docs.z.ai/guides/llm/glm-5.1), [5](https://docs.z.ai/guides/llm/glm-5) |
| Meta | Muse models and pricing | [Model API](https://dev.meta.ai/products/meta-model-api), [Muse Code](https://dev.meta.ai/products/muse-code) |
| Cloudflare | Hosted Llama prices and deployment context windows | [Workers AI](https://developers.cloudflare.com/workers-ai/platform/pricing/), [Scout](https://developers.cloudflare.com/ai/models/%40cf/meta/llama-4-scout-17b-16e-instruct/), [3.3 70B](https://developers.cloudflare.com/ai/models/%40cf/meta/llama-3.3-70b-instruct-fp8-fast/) |
| Mistral AI | API prices and context windows | [Inference](https://docs.mistral.ai/inference/pricing), [models](https://docs.mistral.ai/models) |
| Mistral AI | Vibe Pro and coding model | [Prices](https://mistral.ai/pricing/), [Vibe configuration](https://docs.mistral.ai/vibe/code/cli/configuration) |
| MiniMax | API prices and model limits | [Pricing](https://platform.minimax.io/docs/pricing/overview), [supported models](https://platform.minimax.io/docs/api-reference/text-openai-api) |
| MiniMax | M Plan, monthly tab and model FAQ (manual check) | https://www.minimax.io/m-plan |

The main pricing pages are `pricing_pages` in `data/organizations/`; each record's `checked_on` says when its values were last confirmed there.

For Qwen, the check uses the published 20% implicit cache rate for the two 3.7 snapshots. Review this multiplier manually when the cache rules change. The other four models require console prices for implicit caching, so their cache reads and blended prices are omitted. Optional explicit cache rates are outside this coverage.

chatgpt.com/pricing renders amounts in the browser. The monthly prices are also stated in the OpenAI Help Center: [ChatGPT Plus](https://help.openai.com/en/articles/6950777-what-is-chatgpt-plus), [ChatGPT Pro](https://help.openai.com/en/articles/9793128-what-is-chatgpt-pro).

## Evidence for usage estimates

Every file in `raw/evidence/` names its original source, author and license. Evidence is taken from where it was first published (an official page, a community post or issue, an article, a hands-on measurement), not from datasets that compiled it.

## Not included

Benchmark scores are not part of this dataset.
