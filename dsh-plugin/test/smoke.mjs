/**
 * 冒烟测试：用假的 ctx 跑一遍插件 apply()，断言注册出来的 skill 定义合法、
 * 正文里引用的相对资源在包内真实存在。不需要启动 DSH，也不需要装依赖。
 *
 *   node test/smoke.mjs
 */
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

import { apply, inject, name, parseSkillMarkdown } from '../lib/index.js'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const skillDir = join(root, 'skill')

const registered = []
const ctx = {
  skills: {
    register(skill) {
      registered.push(skill)
      return () => {}
    },
  },
}

apply(ctx)

// —— 插件形态 ——
assert.equal(name, 'dayu-skill', 'Cordis 插件名')
assert.deepEqual(inject, ['skills'], '必须注入 skills 服务')
assert.equal(registered.length, 1, '只注册一个 skill')

const skill = registered[0]
assert.equal(skill.name, 'dayu', 'skill 名称应与上游一致：dayu')
assert.ok(skill.description.includes('MUST USE'), 'description 保留上游的 MUST USE 语义')
assert.ok(skill.description.includes('需求分析'), 'description 保留中文触发词')
assert.ok(skill.content.length > 4000, 'SKILL.md 正文应被完整注册')
assert.ok(!skill.content.trimStart().startsWith('---'), '正文不应包含 frontmatter')
assert.ok(skill.content.includes('三条最贵的铁律'), '正文内容正确（铁律章节）')
assert.ok(skill.content.includes('阶段模型'), '正文内容正确（阶段模型章节）')

// —— 资源基目录：DSH 会把它渲染成 Base directory，相对路径因此可解析 ——
assert.equal(skill.resourceBase.kind, 'directory')
assert.equal(skill.resourceBase.path, skillDir, '资源目录必须正好指向包内 skill/')
assert.equal(skill.path, join(skillDir, 'SKILL.md'))
assert.equal(skill.source, 'runtime', '注册表加载时校验 source，必须显式给出')
assert.equal(skill.invocation.modelInvocable, true)
assert.equal(skill.invocation.userInvocable, true)
assert.equal(skill.metadata.package, 'dsh-dayu-skill')

// —— 正文里出现的相对资源必须真的存在，否则模型按路径加载会失败 ——
const referenced = new Set()
for (const match of skill.content.matchAll(/`((?:references|examples|scripts|provenance)\/[^`\s]+)`/g)) {
  const rel = match[1].replace(/[.,;:)]+$/, '')
  if (!rel.includes('*') && !rel.includes('<')) referenced.add(rel)
}
assert.ok(referenced.size >= 12, `正文引用的资源太少（${referenced.size}），疑似解析不完整`)
for (const rel of referenced) {
  const abs = join(skillDir, rel)
  if (existsSync(abs)) continue
  // `references/templates/` 这类目录引用允许以 / 结尾
  assert.ok(rel.endsWith('/') && existsSync(abs), `正文引用的资源不存在：${rel}`)
}

// —— 关键资产抽检（全量清单见 docs/DETAIL.md）——
const required = [
  'SKILL.md',
  'README.md',
  'CHANGES.md',
  'references/00-context-protocol.md',
  'references/01-requirements.md',
  'references/02-planning.md',
  'references/03-development.md',
  'references/04-testing.md',
  'references/05-acceptance.md',
  'references/06-delivery.md',
  'references/decisions.md',
  'references/evidence.md',
  'references/ids.md',
  'references/templates/00-index.md',
  'references/templates/10-delivery.md',
  'references/templates/contracts/M1-契约冻结模板.md',
  'examples/sanitized-walkthrough.md',
  'provenance/extraction-notes.md',
  'scripts/check_static.py',
]
for (const rel of required) readFileSync(join(skillDir, rel))

// —— frontmatter 解析器：三种写法都要能读 ——
{
  const plain = parseSkillMarkdown('---\nname: demo\ndescription: 无引号\n---\n\n正文')
  assert.equal(plain.meta.description, '无引号')
  const quoted = parseSkillMarkdown('---\nname: demo\ndescription: "含: 冒号和\\"引号\\""\n---\n\n正文')
  assert.equal(quoted.meta.description, '含: 冒号和"引号"')
  const block = parseSkillMarkdown('---\nname: demo\ndescription: >\n  折成\n  一行\n---\n\n正文')
  assert.equal(block.meta.description, '折成 一行')
  assert.throws(() => parseSkillMarkdown('# 没有 frontmatter'), /frontmatter/)
}

// —— 包清单自检：bundle patch 必须存在，否则装进 profile 也不会成为一层 ——
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
assert.ok(pkg.dsh?.bundle?.patch, 'package.json 必须声明 dsh.bundle.patch')
readFileSync(join(root, pkg.dsh.bundle.patch))
assert.equal(pkg.dshWorkshop?.type, 'plugin')
assert.ok(pkg.files.includes('skill'), 'files 白名单必须包含 skill')
assert.ok(existsSync(join(root, 'icon.svg')), 'icon.svg 必须存在')
assert.ok(existsSync(join(root, 'locale/zh.json')), 'locale/zh.json 必须存在')
assert.ok(existsSync(join(root, 'locale/en.json')), 'locale/en.json 必须存在')
assert.ok(existsSync(join(root, 'docs/DETAIL.md')), 'docs/DETAIL.md 必须存在')
assert.ok(existsSync(join(root, 'README.md')), 'README.md 必须存在')
for (const lang of ['zh', 'en']) {
  const locale = JSON.parse(readFileSync(join(root, `locale/${lang}.json`), 'utf8'))
  assert.ok(locale.meta.title && locale.meta.description, `locale/${lang}.json 缺 meta`)
}

console.log(
  `smoke ok — ${skill.name} (${skill.content.length} chars, ${referenced.size} inline refs, ${required.length} assets, ${pkg.name}@${pkg.version})`,
)
