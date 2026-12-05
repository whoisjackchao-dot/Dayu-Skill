# 在 DeepSeek Harness（DSH）里安装 Dayu

> 这是 Dayu 的 **DSH 专属插件版**说明。仓库根目录仍是同一套技能内容；`dsh-plugin/` 把它打成了 DSH 的组合包（bundle），装一次就能在每个新会话里用上。

## 你会得到什么

- 技能 `dayu` 自动出现在新会话的技能目录里，不用手工复制文件；
- `references/`、`references/templates/`、`examples/`、`provenance/`、`scripts/` 都由插件包提供，换机器或升级时不会漏文件；
- 升级、停用、卸载都走 DSH 的插件管理，不动 `~/.dsh/skills/`，旧安装不会越攒越多。

## 前提

- 桌面版 DeepSeek Harness（0.2.2-rc.5 实测通过；插件引擎要求 `>=0.2.0-rc.1`）。
- 已经把本仓库下载到本地（见第一步）。

## 第一步：把仓库下载到本地

- 图形界面：仓库页右上 **Code → Download ZIP**，解压到任意目录。
  建议放在短路径下，例如 `D:\DSH\Dayu-Skill`；避免空格、中文和 OneDrive 同步目录。
- 或者用 Git：

  ```bash
  git clone https://github.com/whoisjackchao-dot/Dayu-Skill.git
  ```

## 第二步：安装插件

### 桌面版（推荐）

1. 在 DSH 左侧栏打开 **插件** 页（侧边栏这个页面才能安装；设置里的插件列表是只读的）。
2. 点 **安装**（不同版本按钮文字可能是「安装插件 / 添加插件」）。
3. 选择 **本地目录 / 本地路径**。
4. 选中仓库里的 `dsh-plugin` 文件夹。

   > 关键：选 `Dayu-Skill\dsh-plugin`，**不是**仓库根目录 `Dayu-Skill`。根目录没有 `package.json` 的 `dsh.bundle`，会报 `not a bundle`。

5. 确认安装，等提示完成。插件列表里会出现 `dsh-dayu-skill`（技能名是 `dayu`）。

安装过程会把 `dsh-plugin` 以链接方式放进当前 profile，不会复制一份副本；之后改动仓库里的内容，刷新/重启即可生效。

### 命令行（仅非 desktop profile）

```bash
dsh plugin --profile <profile-name> add /绝对路径/Dayu-Skill/dsh-plugin
```

> 桌面版的 `desktop` profile 由应用独占管理，命令行会返回
> `profile "desktop" is managed exclusively by the Electron application`。
> 这种情况请回到上面的图形界面安装。

## 第三步：确认能用

1. **新开一个会话**（已经打开的会话不会热更新技能目录）。
2. 技能列表里应出现 `dayu`。
3. 输入 `/dayu`，或直接说「帮我做需求分析」「这个项目要怎么规划」「先冻结契约」「准备验收」。

## 常见问题

| 现象 | 原因 / 处理 |
| --- | --- |
| 插件页里看不到 `dsh-dayu-skill` | 插件页的列表是加载时的快照。按 `Ctrl+R` 刷新页面，或关掉插件页再打开。 |
| 安装报 `not a bundle` | 选错了目录：要选 `dsh-plugin/`，不是仓库根。 |
| 技能列表里出现两个 `dayu` | 旧的手工安装 `~/.dsh/skills/dayu/` 还在。把旧目录移走（如 `~/.dsh/skills/.retired/dayu-20261205/`）。插件版优先级更高，但两份并存会分不清当前是哪一版。 |
| 装完新会话还是没有 | 确认装的是 `desktop` profile（插件页顶部会显示当前 profile），并新开会话而不是复用旧会话。 |
| 想升级 | `git pull` 后，在插件页对该插件执行更新/重新安装，然后刷新页面；必要时重启应用。 |
| 想卸载 | 插件页移除 `dsh-dayu-skill`。技能随之消失，`~/.dsh/skills/` 不会被改动。 |
| 路径里有空格或中文 | 先把仓库移到 `D:\DSH\Dayu-Skill` 这类短路径，再安装。 |

## 它和「平铺安装」的区别

| | DSH 插件版（`dsh-plugin/`） | 平铺安装（`~/.dsh/skills/dayu/`） |
| --- | --- | --- |
| 安装方式 | 插件管理器安装一个目录 | 手工 `cp -r` 技能目录 |
| 资源路径 | 由插件声明资源基目录，`references/...` 相对解析 | 依赖技能目录本身 |
| 升级 | `git pull` + 插件页更新 | 重新拷贝，容易漏文件 |
| 卸载 | 插件页移除，干净 | 手工删目录 |
| 适用宿主 | DSH | OpenCode、DSH 及其他兼容 Agent Skills 的宿主 |

## 仓库结构（与本插件相关的部分）

```text
Dayu-Skill/
├─ SKILL.md                 ← 技能正文（平铺安装也用这一份）
├─ references/              ← 规范正文与模板
├─ examples/  provenance/  scripts/
├─ docs/INSTALL-DSH.md      ← 本文件
└─ dsh-plugin/              ← DSH 插件包
   ├─ package.json          ← name=dsh-dayu-skill，dsh.bundle.patch 指向 cordis.patch.yml
   ├─ cordis.patch.yml      ← 往 profile 插一行 dayu-skill
   ├─ lib/index.js          ← 读 skill/SKILL.md，注册运行时技能 dayu
   ├─ skill/                ← 技能资产副本（由 scripts/sync-dsh-plugin.mjs 从仓库根同步）
   ├─ locale/ docs/ icon.svg
   └─ test/smoke.mjs        ← 安装前自检
```

## 维护者备注

- `dsh-plugin/skill/` 是仓库根部技能文件的副本，用 `node scripts/sync-dsh-plugin.mjs` 同步；提交前跑一次，保证两边逐字节一致。
- 自检：`cd dsh-plugin && node test/smoke.mjs`，应输出 `smoke ok — dayu (...)`。
- 本说明只描述插件版的行为；规范本身的内容、边界与已知缺口见根目录 `README.md` 与 `CHANGES.md`。
