# dsh-dayu-skill

把 [大禹（dayu）项目生命周期技能](https://github.com/whoisjackchao-dot/Dayu-Skill) 打包成 **DeepSeek Harness（DSH）插件**（bundle）。装上之后，`dayu` 技能随插件进入每个会话的技能目录，技能正文、`references/`、`references/templates/`、`examples/`、`provenance/`、`scripts/` 全部由插件包分发，不再依赖 `~/.dsh/skills/dayu/` 的平铺安装。

- 上游：`https://github.com/whoisjackchao-dot/Dayu-Skill`，同步提交 `4510c0f`（2026-12-04）
- 包名：`dsh-dayu-skill`；配置树行 id：`dayu-skill`；技能名：`dayu`
- 许可证：MIT（随包保留上游 `LICENSE`）

## 它解决什么

上游技能本身与宿主无关，问题只在**分发方式**：手工复制到 `~/.dsh/skills/dayu/` 会与插件、旧版本、别的机器上的副本混在一起，升级靠人记。打成 bundle 之后：

1. 版本跟着包走（`package.json` 的 `version`），profile 里只有一份。
2. 资源基目录由插件给出，`SKILL.md` 里的 `references/...` 相对路径在任何安装位置都能解析。
3. 安装/卸载/回滚交给 DSH 的 profile 事务，不手改用户目录。

## 安装

本目录（`dsh-plugin/`）就是安装单元。先把整个仓库下载到本地（建议短路径，如 `D:\DSH\Dayu-Skill`），再让 DSH 安装这一层：

- **图形界面**：DSH 左侧栏「插件」页 → 安装 → 本地目录 → 选中 `Dayu-Skill\dsh-plugin`（不是仓库根；选根目录会报 `not a bundle`）。
- **命令行**（仅非 desktop profile）：`dsh plugin --profile <name> add <绝对路径>/Dayu-Skill/dsh-plugin`。

逐步截图级说明、验证步骤与排错见仓库根的 [`docs/INSTALL-DSH.md`](../docs/INSTALL-DSH.md)；一段话版见根 `README.md` 的「DSH 专属插件版（推荐）」。

> 桌面版的 `desktop` profile 由应用独占管理，命令行会返回 `profile "desktop" is managed exclusively by the Electron application`，请改用界面安装。

安装完成后重载/重启 profile，新会话的技能目录里应出现 `dayu`。**如果机器上仍有平铺安装 `~/.dsh/skills/dayu/`**，请把它移走（例如 `~/.dsh/skills/.retired/dayu-<日期>/`）——同名技能虽然按 rank 由插件（运行时注册，250）压过用户目录（400），但两份内容并存会让"当前是哪一版"无法回答。

## 用法

不需要记命令。说出任务即可触发：

- 「帮我做需求分析」「这个项目要怎么规划」「先冻结契约」「验收标准是什么」「准备交付」
- 长上下文 / 跨会话项目：「把文档当外部记忆」「新会话怎么恢复状态」
- 也可显式 `/dayu` 调用。

技能加载后，DSH 会在结果里给出资源基目录：

```
Base directory for this skill: <...>/node_modules/dsh-dayu-skill/skill
```

此时按 `SKILL.md` 里的相对路径读细则即可，例如 `references/02-planning.md`、`references/templates/05-plan.md`。

> `scripts/check_static.py` 只做文档结构静态检查（纯标准库），不是宿主加载或产品验收；`python <base>/scripts/check_static.py <base>` 检查的是**这份技能自身**的上游文档结构（本包已跑通：`PASS: document checks; 20 negative controls rejected`）。

## 目录结构

```
dsh-plugin/               # 本插件包（安装单位）
├── package.json          # dsh.bundle.patch、exports、files、dshWorkshop 元数据
├── cordis.patch.yml      # insert: { id: dayu-skill, name: dsh-dayu-skill }
├── lib/index.js          # Cordis 插件：读 skill/SKILL.md → ctx.skills.register(...)
├── skill/                # 上游资产，逐字节同步（唯一改动：无）
│   ├── SKILL.md
│   ├── README.md         # 上游 README（安装方式以本文件为准）
│   ├── CHANGES.md        # 上游变更记录
│   ├── references/       # 00–06 阶段细则 + decisions/evidence/ids + templates/
│   ├── examples/         # sanitized-walkthrough.md
│   ├── provenance/       # extraction-notes.md（上游抽取过程记录）
│   └── scripts/          # check_static.py（对 skill/ 运行可自检上游文档一致性）
├── locale/{zh,en}.json   # 插件卡片标题与描述
├── icon.svg              # 原创图标：九州格 + 疏导水道
├── docs/DETAIL.md        # 插件详情页正文
├── test/smoke.mjs        # 假 ctx 跑 apply()，校验注册结果与资源可达
└── LICENSE
```

## 实现要点

- **注册方式**：`ctx.skills.register({...})`（运行时 skill，rank 250），而不是复制文件到用户技能目录。`apply()` 只读包内文件，不写用户文件、不改配置、不联网。
- **资源基目录**：`resourceBase: { kind: 'directory', path: <包>/skill }`，`path` 指 `SKILL.md` 本体，供预览使用。
- **故障隔离**：`SKILL.md` 缺失/损坏时只 `warn` 并跳过注册，不影响 profile 启动。
- **不 fork 内容**：`skill/` 里的技能正文与上游一致（同步脚本可校验），本包只加"外壳"：打包、注册、图标、本地化、文档。
- **frontmatter 解析**：内置约 40 行解析器，支持 `key: value`、带引号单行、`|`/`>` 块标量，避免为一行 YAML 引入依赖。

## 自检

```
node test/smoke.mjs
```

断言：插件名/注入、只注册一个 skill、技能名 `dayu`、正文非空且不含 frontmatter、资源基目录精确等于包内 `skill/`、正文引用的每个相对路径真实存在、关键资产可读、frontmatter 解析器三种写法、`package.json` 的 bundle patch 与 `files` 白名单、locale/icon 齐全。

## 验证记录（2026-12-05，本机 desktop profile）

- `node test/smoke.mjs` 通过（`dayu`，5175 字符正文、14 处正文资源引用、19 份关键资产）。
- `skill/` 的技能内容（`SKILL.md`、`references/`、`examples/`、`provenance/`、`scripts/`）与上游提交 `4510c0f` 逐字节一致，`README.md`/`CHANGES.md` 由同步脚本带入仓库根的最新版本（含 DSH 安装说明）；`check_static.py` 对 `skill/` 运行返回 `PASS: document checks; 20 negative controls rejected`。
- `plugin_manager install_bundle` 返回 `application: applied`；live profile 里插件行 `include:dayu-skill` 为 `enabled: true` / `fiberPhase: active`。
- 在装好插件的 profile 里新起 agent：技能目录列出 `dayu`，加载返回 `Base directory for this skill: D:\DSH\dsh-dayu-skill\skill`，即由插件包提供而非 `~/.dsh/skills`。
- 旧的平铺 `~/.dsh/skills/dayu` 已移入 `.retired\dayu-20261205-081101\`；`dayu-ultra` 不受影响。
- 未验证：浏览器端插件卡片/详情页的图标与本地化渲染（只做了文件与字段检查）。

完整记录见 [`docs/DETAIL.md`](docs/DETAIL.md)。

## 与上游同步

设 `R` 为仓库根（`Dayu-Skill/`）：

1. `git pull` 拿到新的技能内容。
2. `node R/scripts/sync-dsh-plugin.mjs` 把根目录技能文件同步进 `R/dsh-plugin/skill/`；`--check` 只比较不写。
3. `node R/dsh-plugin/test/smoke.mjs` 自检；`python R/dsh-plugin/skill/scripts/check_static.py R/dsh-plugin/skill` 检查文档结构。
4. 更新 `R/dsh-plugin/package.json` 的 `version`、`dshWorkshop.upstream.commit` 与 `syncedAt`。

升级后用新会话确认技能目录里的 `dayu` 仍来自插件包（加载结果里的基目录指向 `<profile>/node_modules/dsh-dayu-skill/skill`）。

## 不提供的保证

- 不保证模型每次都按规范执行；本插件只保证技能能被正确发现、加载、取到全部资源。
- 不做跨机器同步、不做技能内容校验和锁定（上游更新靠上面的手工同步步骤）。
- 浏览器端的插件详情页渲染未在本机做自动化截图验证，见 `docs/DETAIL.md` 的验证记录。
