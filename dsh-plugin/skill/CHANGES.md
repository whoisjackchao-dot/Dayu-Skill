# 本次离线修订

## DSH 专属插件适配（2026-12-05）

- 新增 `dsh-plugin/`：DeepSeek Harness（DSH）专属适配插件包。它把 `SKILL.md` 与 `references/`、`templates/`、`examples/`、`provenance/`、`scripts/` 一起打包分发，安装后由 `lib/index.js` 在运行时向 DSH 注册技能 `dayu`，资源基目录指向包内 `skill/`，正文里的相对链接因此照常解析。
- 安装方式：用 DSH 插件管理器安装 `dsh-plugin/` 目录（桌面版：左侧栏「插件」→ 安装 → 本地目录；其他 profile：`dsh plugin --profile <name> add <绝对路径>/dsh-plugin`）。装完新开会话，技能目录即出现 `dayu`。
- 新增 `docs/INSTALL-DSH.md`，覆盖新手图形安装、命令行安装、验证、升级/卸载与排错（刷新页面、`not a bundle`、旧平铺安装冲突、路径含空格）；README 增加「DSH 专属插件版（推荐）」一节并保留原有平铺安装说明。
- 新增 `scripts/sync-dsh-plugin.mjs`：从仓库根同步技能文件到 `dsh-plugin/skill/`；`dsh-plugin/test/smoke.mjs` 校验注册结果、正文引用与关键资产可读，并检查 bundle 清单（patch、files、icon、locale、docs）。
- 实测（DSH 桌面版 0.2.2-rc.5）：插件安装返回 applied，插件行 `include:dayu-skill` 为 active；新 agent 会话技能目录列出 `dayu`，加载返回 `Base directory for this skill: <仓库>\dsh-plugin\skill`。浏览器端插件卡片/详情页渲染未截图验证。
- 规范内容未改动：`dsh-plugin/skill/` 的技能正文（`SKILL.md`、`references/`、`examples/`、`provenance/`、`scripts/`）与仓库根一致（对应上游 commit `4510c0f`），`README.md`/`CHANGES.md` 带入根目录最新版以便随包阅读；本适配只增加分发形态。平铺安装继续可用。

## 文档清理（2026-12-05）

- README 删除「命名候选（未选，保留备查）」一节及其表格：备选命名属 ADR 内部记录，对首次读者是噪音；「命名约束」（kebab-case、名与目录一致、路由由 `description` 承担）与选型结论保留。历史记录中的“第二轮修订曾补充命名候选”保留不改，以如实反映修订过程。

## 离线修订（D1/D2 定稿）

- 走查：`G1` 只验草稿行为；`R22 → G9 ← Q03` 将时延目标与批准分开。`PERF-01` 按三组分别记录，不合并分母；未提供任何产品运行结果。
- 开工：仅内部可逆取值可暂定。跨端、验收、授权依赖未批，阻塞相关故事，不能用可配置开关代替批准。
- 证据：统一五级，另记来源；只有 T 层要求业务 RED→GREEN。C/H/D 分别收集真实边界测试、实机观察、结构或来源审查证据。
- 规划：里程碑显式记录禁止副作用以及操作前后如何观察；同步修复入口路径与模板填写顺序。

## 离线复核

从解压后的 `dayu/` 运行 `python3 scripts/check_static.py`（Python 3，无第三方依赖）。它读取规范和模板，检查走查关系、分组、状态、分级、路由与顺序，并在内存中逐个注入 10 个反例；缺少预期诊断即非零退出。可传入另一份源码目录：`python3 scripts/check_static.py <旧版根目录>`，原包应被拒绝。

检查对象为本版文档，**不等于宿主加载测试，也不是产品、设备或云端的端到端验收**。原始提取笔记保留原意，第二轮仅做脱敏与表格转义；MIT `LICENSE` 保持原样。本包不运行安装器，不包含 Git 历史。

## 第二轮修订（按复核建议）

- 统一“阶段 0 + 六阶段主干（1–6）”的阶段表述；阶段 2 改为“规划与契约冻结”，阶段 6 改为“交付（发布另需授权）”。
- 规划：新增里程碑入口条件（MEC 七条），在里程碑卡片中增加“外部授权”和“否定性断言”；故事 DoR 保持独立，明确 MEC 通过不等于故事可开工。
- 需求：把“不写数值门槛”改为“可写行为边界值，不写需要批准的验收数值”；R07 的 30 秒作为行为边界保留，时延目标仍只在 G9。
- 来源：README 改为实际覆盖“12 份原始材料，当前发布 D1/D2 两份提取笔记”，并登记 `B-P01`；删除“三份逐字 + 六份子代理”的已核实口吻。
- README：补目标读者、三类失效、适用边界与局限、评估计划、命名候选、main 安装命令、DLC ③ `dayu-viz`。
- ID：`ids.md` 补 `E`（隔离实验）；ADR 模板改为 `A<NN>（ADR）`，与 `A` 前缀一致。
- 模板：`05-plan` 补 MEC/外部授权/否定性断言；`09-acceptance` 分组维度改为“按门槛定义”；`10-delivery` 按四类 DoD 重排并补“功能与行为”。
- 修复：`decisions.md` 可逆工程细节表与新双轨规则对齐；`contracts/README.md` 的 skill 路径改为外部引用；`provenance` 表格内管道符转义，项目名和本机路径替换为 `<原项目>`，并补脱敏说明。
- README：增加本规范自身的缺口台账 `B-P01`–`B-P04`；DLC ① 的来源改为匿名化表述。
- `scripts/check_static.py`：新增 description 长度、README 来源/DLC、ids E、R07 规则、MEC、分组维度、四类 DoD、contracts 路径、Markdown 表格列数检查；负例从 10 个增至 20 个。

仍未完成：远端 DLC 分支（尤其 `token-check` / `dayu-ultra`）的 README 同步、宿主安装与加载测试；`B-P01`–`B-P04` 尚未关闭。
