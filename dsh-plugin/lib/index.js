/**
 * dsh-dayu-skill — 把「大禹（dayu）项目生命周期」技能注册进 DSH 的 skill 注册表。
 *
 * 原理：DSH 的 skill 注册表（@deepseek-ai/dsh-skill）允许插件在 apply() 里用
 * ctx.skills.register(skill) 注册「运行时 skill」（rank 250，高于用户目录里的
 * 平铺技能）。本插件从包内自带的 skill/ 目录读取 SKILL.md，把正文、资源基目录
 * 一起注册，因此整包可以放在任意位置（profile 的 node_modules 下），
 * 不依赖 ~/.dsh/skills 的用户目录布局。
 *
 * 资源解析：SKILL.md 正文用 `references/xxx.md` 这类相对路径引导模型加载细则；
 * 注册时把 resourceBase 指到包内 skill/，DSH 会在技能的加载结果里给出
 * 「Base directory for this skill: <...>/skill」，相对路径因此可直接读。
 *
 * 不做的事：不写用户文件、不改 profile 配置、不联网、不执行 skill 里的脚本。
 * 纯只读注册；技能文件损坏时只告警，不影响 profile 启动。
 */

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

/** Cordis 插件名（配置树里的行 id 由 cordis.patch.yml 给出，是 dayu-skill）。 */
export const name = 'dayu-skill'

/** 需要 skill 注册表服务就绪后再 apply。 */
export const inject = ['skills']

/** 包根目录（lib/ 的上一级）。 */
const packageRoot = dirname(dirname(fileURLToPath(import.meta.url)))
const skillDir = join(packageRoot, 'skill')
const skillFile = join(skillDir, 'SKILL.md')

/**
 * 解析 SKILL.md 的 YAML frontmatter。
 *
 * 只实现本技能用得到的子集，够用且不引入 YAML 依赖：
 *   - `key: value`（裸值，去引号）
 *   - `key: "value"` / `key: 'value'`（单行带引号）
 *   - `key: |` / `key: >`（块标量，`|` 保留换行，`>` 折成空格）
 *
 * @param {string} text 文件全文
 * @returns {{ meta: Record<string, string>, body: string }}
 */
export function parseSkillMarkdown(text) {
  const normalized = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n')
  const match = /^---\n([\s\S]*?)\n---[ \t]*\n?/.exec(normalized)
  if (!match) throw new Error('SKILL.md 缺少 YAML frontmatter')

  const meta = {}
  const lines = match[1].split('\n')
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]
    if (!line.trim() || line.trimStart().startsWith('#')) continue
    const idx = line.indexOf(':')
    if (idx <= 0) continue
    const key = line.slice(0, idx).trim()
    let value = line.slice(idx + 1).trim()

    if (value === '|' || value === '>' || value === '|-' || value === '>-' || value === '|+' || value === '>+') {
      const folded = value.startsWith('>')
      const chunk = []
      while (i + 1 < lines.length && (lines[i + 1].trim() === '' || /^\s+/.test(lines[i + 1]))) {
        i += 1
        chunk.push(lines[i].replace(/^\s{2}/, ''))
      }
      value = folded ? chunk.join(' ').replace(/[ \t]+/g, ' ').trim() : chunk.join('\n').trim()
      meta[key] = value
      continue
    }

    if (
      (value.startsWith('"') && value.endsWith('"') && value.length >= 2) ||
      (value.startsWith("'") && value.endsWith("'") && value.length >= 2)
    ) {
      const quote = value[0]
      value = value.slice(1, -1)
      if (quote === '"') {
        value = value.replace(/\\n/g, '\n').replace(/\\"/g, '"').replace(/\\\\/g, '\\')
      } else {
        value = value.replace(/''/g, "'")
      }
    }
    meta[key] = value
  }
  return { meta, body: normalized.slice(match[0].length).trimStart() }
}

/**
 * 读取并校验技能定义。
 * @returns {{ meta: Record<string, string>, body: string }}
 */
function loadSkill() {
  const { meta, body } = parseSkillMarkdown(readFileSync(skillFile, 'utf8'))
  if (!meta.name || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(meta.name)) {
    throw new Error('SKILL.md frontmatter 的 name 不是合法 kebab-case')
  }
  if (!meta.description) throw new Error('SKILL.md frontmatter 缺少 description')
  if (!body || body.length < 200) throw new Error('SKILL.md 正文过短，疑似解析失败')
  return { meta, body }
}

/** 读包版本，注册进 metadata 便于诊断。 */
function packageVersion() {
  try {
    return JSON.parse(readFileSync(join(packageRoot, 'package.json'), 'utf8')).version ?? '0.0.0'
  } catch {
    return '0.0.0'
  }
}

/**
 * Cordis 插件入口。
 * @param {import('@deepseek-ai/cordis').Context} ctx
 */
export function apply(ctx) {
  let skill
  try {
    skill = loadSkill()
  } catch (error) {
    // 技能文件损坏不应拖垮整个 profile：告警后跳过注册。
    const warn = ctx?.logger?.warn?.bind(ctx.logger) ?? console.warn
    warn(`[dsh-dayu-skill] 无法加载技能，已跳过注册：${error.message}`)
    return
  }

  ctx.skills.register({
    name: skill.meta.name,
    description: skill.meta.description,
    ...(skill.meta.whenToUse ? { whenToUse: skill.meta.whenToUse } : {}),
    content: skill.body,
    // 注册表在加载时会校验 source/provider，必须显式给出（register 本身不校验）。
    source: 'runtime',
    path: skillFile,
    resourceBase: { kind: 'directory', path: skillDir },
    metadata: {
      package: 'dsh-dayu-skill',
      version: packageVersion(),
      upstream: 'https://github.com/whoisjackchao-dot/Dayu-Skill',
      license: 'MIT',
    },
    invocation: { modelInvocable: true, userInvocable: true },
  })
}
