# 大禹 · 项目生命周期（dayu）

把上游 [Dayu-Skill](https://github.com/whoisjackchao-dot/Dayu-Skill) 的 `dayu` 技能打包成 DSH 插件：安装后技能随包进入会话技能目录，规范正文与全部参考、模板、示例、脚本都由插件分发。本包位于上游仓库的 `dsh-plugin/` 目录，安装步骤见仓库根 [`docs/INSTALL-DSH.md`](../../docs/INSTALL-DSH.md)。

## 它是什么

一套**与领域无关的软件项目生命周期规范**，为两件事服务：

1. 跨多会话、多阶段的项目里，让每条结论都有可追溯的证据，没有一句是编造的；
2. 上下文放不下整个项目时，把文档变成外部记忆，任何一次新会话都能在有限读取量内恢复关键状态。

它不是代码生成器，也不替你做决策：它规定**什么时候必须有证据、什么算批准、什么算完成**。

## 六个阶段

| 阶段 | 名称 | 主要产物 |
| --- | --- | --- |
| 0 | 开工与证据基线 | 可行性核查、环境基线、证据分级、已知缺口 |
| 1 | 需求分析 | 需求清单（`R`）、决策登记（`Q`）、待审定事项、停止条件 |
| 2 | 规划与契约冻结 | 契约冻结、里程碑（`M`）、MEC、DoR、冻结时间表、ADR |
| 3 | 开发 | 契约优先实现、Selective TDD 的 T/C/H/D 分类与分层证据 |
| 4 | 测试 | Given/When/Then 用例、测试分层、追踪矩阵、执行记录 |
| 5 | 验收 | 门槛判定、分母完整、故障注入、真实组合验证 |
| 6 | 交付（发布另需授权） | 完整 DoD、交付件清单、manifest 与哈希、操作验证 |

贯穿全程的三条铁律：

- **未批准不当作事实**：空白、`TBD`、未决都合法，编造不合法。
- **文档不等于执行**：T/C/H/D 分层取证，只有 T 层要求 RED→GREEN。
- **两种「完成」分开**：文档交付完成 ≠ 产品完整交付；mock 通过、截图、源码都不算交付。

## 插件提供什么

- `skill/SKILL.md`：路由表、铁律清单、阶段模型、未知处理表、启动新项目的顺序。
- `skill/references/`：`00-context-protocol` 到 `06-delivery` 七份阶段细则，加 `decisions`、`evidence`、`ids` 三份贯穿文件。
- `skill/references/templates/`：可直接复制进项目 `docs/` 的 11 份模板（含契约冻结模板）。
- `skill/examples/sanitized-walkthrough.md`：一份脱敏走查，展示各产物长什么样。
- `skill/provenance/extraction-notes.md`：上游抽取过程记录（了解规范怎么来的、哪些是未验证项）。
- `skill/scripts/check_static.py`：纯标准库的文档结构静态检查（不是宿主加载验收）；对 `skill/` 运行可自检这份上游镜像的文档一致性。
- `skill/README.md`、`skill/CHANGES.md`：由同步脚本带入仓库根最新版本（含 DSH 安装说明与变更记录）。

## 安装后的行为

- 通过 `ctx.skills.register(...)` 注册一个运行时技能 `dayu`，**只读**：不写用户文件、不改 profile 配置、不联网、不执行技能里的脚本。
- 技能文件缺失或损坏时只 `warn` 并跳过注册，不影响 profile 启动。
- `SKILL.md` 正文中的 `references/...` 相对路径按插件包内 `skill/` 解析，DSH 在加载结果里给出 `Base directory for this skill: <...>/skill`。
- 运行时技能 rank 250，高于 `~/.dsh/skills/` 用户目录（400）；若机器上仍有旧的平铺 `dayu`，建议移入 `.retired/`，避免两份内容并存。

## 已验证（2026-12-05，本机 desktop profile）

| 验证项 | 结果 |
| --- | --- |
| `node test/smoke.mjs` | 通过：`dayu`（5175 字符正文、14 处正文资源引用、19 份关键资产） |
| 技能资产与上游一致性 | `skill/` 下 `SKILL.md`、`references/`、`examples/`、`provenance/`、`scripts/` 与上游提交 `4510c0f` 逐字节一致；`README.md`/`CHANGES.md` 带入根目录最新版 |
| `check_static.py` | 用 DSH 自带 Python 3.12.14 对 `skill/` 运行：`PASS: document checks; 20 negative controls rejected` |
| 安装 | `plugin_manager install_bundle` 返回 `application: applied`，profile 依赖为 `dsh-dayu-skill: link:<仓库>/dsh-plugin` |
| 配置树 | 插件行 `include:dayu-skill`（模块 `dsh-dayu-skill`，patchId `dayu-skill`）`enabled: true`、`fiberPhase: active` |
| 新 agent 技能目录 | 在装好插件的 profile 里新起一个 agent：目录里有 `dayu`；加载返回 `Base directory for this skill: <仓库>\dsh-plugin\skill`（即插件包内目录，不是 `~/.dsh/skills`） |
| 同名技能 | 旧的 `dayu-ultra` 仍正常列出；旧平铺 `dayu` 已移入 `.retired\dayu-20261205-081101\` |

> `fiberPhase: active` 表示插件的 `apply()` 已在运行中的 profile 里执行且未抛错——注册表对运行时技能的校验（名称、source、资源基目录等）因此已实际通过。新 agent 的技能目录与加载路径已在同一 profile 内实测。浏览器端详情页/图标的渲染效果仍需目视确认。

## 未验证 / 不保证

- 浏览器端插件卡片的图标与本地化渲染未做自动化截图验证（`icon.svg`、`locale/{zh,en}.json` 只做了存在性与字段检查）。
- 未保证模型每次都按规范执行；插件只保证技能能被发现、加载、取到全部资源。
- 不提供跨机器同步、上游更新自动检查或内容校验和锁定。
- `scripts/check_static.py` 只做结构检查，不代表任何产品或宿主验收结论。

## 升级与卸载

- 升级：`git pull` 后用 `node scripts/sync-dsh-plugin.mjs` 同步根目录技能文件 → `node dsh-plugin/test/smoke.mjs` → 更新 `package.json` 的 `version` 与 `dshWorkshop.upstream`，重启 profile。
- 卸载：从 profile 移除 `dsh-dayu-skill` 即移除整个技能，不残留用户目录文件。
