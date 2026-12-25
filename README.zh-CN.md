# ai-pricing

[English](README.md) | 简体中文

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.25622606.svg)](https://doi.org/10.5281/zenodo.25622606)

一个开放的 AI 订阅套餐和 API 按量计费数据集。每项价格都可追溯到服务商的官方定价页，并附有最近核实日期。本数据集由 [Tooloy](https://tooloy.com/) 维护，可在 https://tooloy.com/compare/ai-pricing 浏览和比较价格。

- **订阅套餐**按市场记录价格、包含的模型和服务商对用量限制的原文说明。每月可用 token 数单独估算，依据保存在 `raw/evidence/`。
- **API 价格**以每百万 token 为单位，包含基础价格和有条件适用的价格，例如长上下文、不同缓存写入时长、特定日期、不同服务等级及高峰与非高峰时段。
- **覆盖范围**包括 Anthropic、OpenAI、Google、Grok、Kimi、Z.ai、Meta、Mistral 和 MiniMax 的订阅及 API 价格，另有 DeepSeek、Qwen API 和 Cloudflare Workers AI 托管的 Llama 价格。月付订阅统一使用美国区美元标价。详见[更新日志](CHANGELOG.md)。

## 使用数据

可直接读取 [`dist/v1/`](dist/v1/) 中的文件。建议在 URL 中指定确切的发布标签（`vX.Y.Z`），可用版本见[更新日志](CHANGELOG.md)。

```
https://cdn.jsdelivr.net/gh/TooloyHQ/ai-pricing@v0.0.3/dist/v1/offers.json
```

在 `v1.0.0` 之前，`dist/v1` 的数据结构仍可能变化，请固定使用具体版本。结构稳定后，破坏性变更将发布到 `dist/v2`。

| 文件 | 内容 |
| --- | --- |
| `offers.json` / `offers.csv` | 每个订阅套餐、模型、市场与计费周期的组合各占一行，每条 API 价格也单列一行。字段已展开，并提供综合单价 |
| `models.json`、`subscriptions.json`、`api.json`、`usage.json`、`organizations.json` | `data/` 各类记录的 JSON 版本 |
| `manifest.json` | 各文件的 SHA-256 校验值、大小和记录数 |

字段含义、综合单价的计算方法和数据规则见[数据约定](docs/CONVENTIONS.md)。各类记录的 JSON Schema 位于 [`schema/`](schema/)。

## 仓库结构

```
docs/       字段约定和数据来源
raw/        仅追加的原始证据，包括页面快照、实测数据和社区报告
data/       项目采纳的数据，每条记录一个 YAML 文件，在这里修改
schema/     各类记录的 JSON Schema
scripts/    校验、构建和价格核查脚本，各服务商的核查逻辑位于 check/<organization>.mjs
dist/v1/    自动生成的文件，请勿手动编辑
```

| data/ 子目录 | 每个文件对应 | 内容 |
| --- | --- | --- |
| `organizations/` | 一家公司 | 模型开发商和销售商共用这份名录 |
| `models/<developer>/` | 一个模型 | 名称、状态和上下文窗口等模型属性 |
| `subscriptions/<provider>/` | 一个订阅套餐 | 包含的模型、服务商对用量限制的原文说明，以及各市场和计费周期的价格 |
| `api/<provider>/` | 某服务商通过 API 提供的一个模型 | 每百万 token 的基础价格，以及按上下文长度、缓存写入时长、日期等条件适用的价格 |
| `usage/<provider>/` | 一个订阅套餐 | 套餐中各模型每月可用的 token 数，均为根据 `raw/evidence/` 推算的非官方估值 |

## 贡献数据

```sh
pnpm install
pnpm validate   # 校验记录结构、引用和日期
pnpm build      # 校验后重新生成 dist/v1
```

修改 `data/` 中的记录，按 `data/organizations/` 里 `pricing_pages` 指向的服务商页面核实数值。将 `checked_on` 设为核实当天的日期，重新构建并一并提交 `dist/`。官方页面汇总见[数据来源](docs/SOURCES.md)。

## 核查价格

```sh
pnpm check-prices                  # 对照官方页面检查 data/，仅输出报告
pnpm check-prices --write          # 同时写入变动的价格，将 checked_on 设为当天，并保存快照到 raw/snapshots/
pnpm check-prices --org openai     # 仅核查指定服务商
```

`scripts/check/<organization>.mjs` 通过 HTTP 读取各服务商的定价信息。API 文档使用 Markdown 版本（`<url>.md`），订阅页面使用静态 HTML。ChatGPT 定价页的 HTML 不含金额，脚本读取该页面在浏览器中加载的 JSON 价格配置，地址为 `/backend-anon/checkout_pricing_config/configs/US`，该接口没有公开文档。

脚本核对 API 的基础价格和各档价格，以及美国市场的月付订阅价格。MiniMax M Plan 的金额由页面动态加载，目前由人工核实。如果页面出现 `data/` 尚未收录的模型或套餐，报告会标记为 “not tracked”，由贡献者决定是否收录。

[价格核查工作流](.github/workflows/price-check.yml)每天运行。发现价格变化时，工作流会创建拉取请求供审核。如果无法读取页面或找不到已跟踪的数值，本次核查会失败。使用代理时，请设置环境变量 `NODE_USE_ENV_PROXY=1`。

## 许可证

- 数据（`data/`、`raw/`、`dist/`）采用 [CC BY 4.0](LICENSE-DATA)。使用时请注明来源 “TooloyHQ/ai-pricing” 并附上链接 https://tooloy.com/compare/ai-pricing 。引用格式见 [CITATION.cff](CITATION.cff)，也可使用代表全部版本的 DOI [10.5281/zenodo.25622606](https://doi.org/10.5281/zenodo.25622606)。
- 代码（`scripts/`、`schema/`）采用 [MIT 许可证](LICENSE)。
- 第三方证据沿用其原有许可证，详见[数据来源](docs/SOURCES.md)。

价格可能变化。使用具体数值前，请查看 `checked_on` 并核对服务商的定价页。
