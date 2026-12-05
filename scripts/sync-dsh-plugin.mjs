#!/usr/bin/env node
/**
 * 把仓库根目录的技能资产同步到 DSH 插件包内（dsh-plugin/skill/）。
 *
 * 插件包必须自带技能文件：本地 link 安装时读的就是包内副本，
 * 从 npm/离线包安装时仓库根目录并不可用。改完根目录的规范后跑一次：
 *
 *   node scripts/sync-dsh-plugin.mjs          # 同步
 *   node scripts/sync-dsh-plugin.mjs --check  # 只检查是否一致（CI/提交前）
 *
 * 同步完成后再跑 `cd dsh-plugin && node test/smoke.mjs` 校验引用与资产。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..');
const destRoot = path.join(repoRoot, 'dsh-plugin', 'skill');
const checkOnly = process.argv.includes('--check');

/** 需要进包的文件/目录（相对仓库根）。 */
const ENTRIES = [
  'SKILL.md',
  'README.md',
  'CHANGES.md',
  'LICENSE',
  'references',
  'examples',
  'provenance',
  'scripts',
];

/** 不进包的东西：同步脚本自身与运行缓存。 */
function exclude(rel) {
  const normalized = rel.split(path.sep).join('/');
  return (
    normalized === 'scripts/sync-dsh-plugin.mjs' ||
    normalized.includes('__pycache__') ||
    normalized.endsWith('.pyc')
  );
}

function walk(dir, base = dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    const rel = path.relative(base, abs);
    if (exclude(rel)) continue;
    if (entry.isDirectory()) walk(abs, base, out);
    else if (entry.isFile()) out.push(rel);
  }
  return out;
}

function collect() {
  const files = [];
  for (const entry of ENTRIES) {
    const abs = path.join(repoRoot, entry);
    if (!fs.existsSync(abs)) {
      throw new Error(`缺少技能资产：${entry}`);
    }
    const stat = fs.statSync(abs);
    if (stat.isDirectory()) walk(abs, repoRoot, files);
    else files.push(entry);
  }
  return files.map((rel) => rel.split(path.sep).join('/'));
}

function sameFile(a, b) {
  const left = fs.readFileSync(a);
  const right = fs.readFileSync(b);
  return left.equals(right);
}

const files = collect();
const stale = [];
for (const rel of files) {
  const src = path.join(repoRoot, rel);
  const dst = path.join(destRoot, rel);
  if (!fs.existsSync(dst) || !sameFile(src, dst)) stale.push(rel);
}
// 包内多出来的旧文件也算不一致（删掉源文件后要能同步删除）。
if (fs.existsSync(destRoot)) {
  const known = new Set(files);
  for (const rel of walk(destRoot, destRoot)) {
    if (!known.has(rel.split(path.sep).join('/'))) stale.push(rel);
  }
}

if (checkOnly) {
  if (stale.length > 0) {
    console.error(`dsh-plugin/skill/ 与仓库根不一致（${stale.length} 个文件）：`);
    for (const rel of stale.slice(0, 20)) console.error(`  - ${rel}`);
    if (stale.length > 20) console.error(`  … 另外 ${stale.length - 20} 个`);
    console.error('运行 node scripts/sync-dsh-plugin.mjs 重新同步。');
    process.exit(1);
  }
  console.log(`dsh-plugin/skill/ 与仓库根一致（${files.length} 个文件）。`);
  process.exit(0);
}

fs.rmSync(destRoot, { recursive: true, force: true });
for (const rel of files) {
  const src = path.join(repoRoot, rel);
  const dst = path.join(destRoot, rel);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
}
console.log(`已同步 ${files.length} 个文件到 dsh-plugin/skill/。`);
