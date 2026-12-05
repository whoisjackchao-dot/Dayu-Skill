#!/usr/bin/env python3
"""Offline editorial checks for this edition. No installation, writes or network."""
import argparse
import re
import sys
import unicodedata
from pathlib import Path


EX = 'examples/sanitized-walkthrough.md'
R = 'references/'
T = R + 'templates/'
GRADES = ['实测', '类型或源码', '官方文档', '拟定设计', '未验证']
DUAL = [R + 'decisions.md', R + '02-planning.md', T + '05-plan.md', T + 'contracts/README.md']


def rows(text):
    return [[c.strip().strip('`*') for c in line.strip('|').split('|')]
            for line in text.splitlines() if line.startswith('|') and line.endswith('|')]


def split_cells(line):
    """Split a Markdown table row on unescaped pipes."""
    cells = []
    cur = ''
    escaped = False
    for ch in line.strip()[1:-1]:
        if escaped:
            cur += ch
            escaped = False
        elif ch == '\\':
            cur += ch
            escaped = True
        elif ch == '|':
            cells.append(cur)
            cur = ''
        else:
            cur += ch
    cells.append(cur)
    return cells


def bad_tables(doc):
    bad = []
    for name, text in doc.items():
        in_fence = False
        start = None
        ncol = None
        for i, line in enumerate(text.splitlines(), 1):
            s = line.strip()
            if s.startswith('```'):
                in_fence = not in_fence
                start = None
                continue
            if in_fence:
                continue
            if s.startswith('|') and s.endswith('|'):
                c = len(split_cells(s))
                if start is None:
                    start = i
                    ncol = c
                elif c != ncol:
                    bad.append(f'{name}:{i}')
            else:
                start = None
    return bad


def display_width(text):
    width = 0
    for ch in text:
        if unicodedata.combining(ch):
            continue
        width += 2 if unicodedata.east_asian_width(ch) in 'WF' else 1
    return width


def audit(doc):
    errors = []

    def check(code, valid):
        if not valid:
            errors.append(code)

    def has(f, *words):
        return all(w in doc.get(f, '') for w in words)

    example = doc.get(EX, '')
    spec, _, report = example.partition('## 阶段 5：验收')
    table = rows(spec)
    def rule(key):
        matches = [r[1] for r in table if len(r) == 2 and r[0] == key]
        return matches[0] if len(matches) == 1 else ''
    check('R22', 'G9' in rule('R22') and not re.search(r'\d+\s*(秒|次|ms|s\b)', rule('R22')))
    check('G1', all(w in rule('G1') for w in ('目标会话', '不覆盖', '不提交', 'TUI-01')) and '时延' not in rule('G1'))
    check('G9', all(w in rule('G9') for w in ('R22', '5/15/30', '每组 20', '松键', '不超过 5 秒', '每组至少 19', '不剔除')))
    check('Q03', any(all(w in line for w in ('Q03', 'G9', 'R22', 'PERF-01', '不是性能结果')) for line in spec.splitlines()))
    results = rows(report)
    perf = [r for r in results if r[0] == 'G9']
    check('groups', len(perf) == 3 and {r[2] for r in perf if len(r) == 8} == {'5 秒', '15 秒', '30 秒'} and all(len(r) == 8 and 'Q03' in r[1] and 'PERF-01' in r[1] and r[3:] == ['20', '—', '—', 'NOT_RUN', '—'] for r in perf))
    check('behavior-result', any(r[0] == 'G1' and 'TUI-01' in r[1] for r in results) and not any('G1' in r[0] and ('时延' in ''.join(r) or 'PERF-01' in ''.join(r)) for r in results))
    check('no-pass', not any('PASS' in r for r in results) and all(w in report for w in ('缺原始证据', '分母不足', '不得判通过', '不能合并分组')))
    for f in DUAL:
        check('dual:' + f, has(f, '内部可逆', '可配置', '跨端', '验收/授权', 'BLOCKED', '隔离探索', '不得据此实现') and '可按提案实现' not in doc.get(f, ''))
    for f in [R + '02-planning.md', T + '05-plan.md']:
        card = doc.get(f, '').partition('### M<N>')[2].partition('```')[0]
        check('observation:' + f, all(w in card for w in ('禁止副作用', '操作前', '操作后', '观察点', '证据位置', '外部授权', '否定性断言')))
    for f in ['SKILL.md', R + '01-requirements.md', T + '04-adr.md', T + '07-evidence-log.md']:
        check('grades:' + f, has(f, ' / '.join(GRADES), '来源另记'))
    for f in [R + 'evidence.md', T + '03-feasibility.md']:
        section = doc.get(f, '').partition('## 2.')[0]
        check('grade-table:' + f, [r[0] for r in rows(section) if r[0] not in ('标记', '---')] == GRADES)
    verbs = doc.get(R + 'evidence.md', '').partition('## 6.')[2].partition('## 7.')[0]
    check('grade-verbs', [r[0] for r in rows(verbs) if r[0] not in ('证据等级', '---')] == GRADES)
    for f in ['SKILL.md', R + 'evidence.md', R + '00-context-protocol.md']:
        check('layers:' + f, has(f, 'T：', 'C：', 'H：', 'D：', '不为 C/H/D 制造 RED') and not re.search(r'只有.*RED.{0,8}GREEN.*能证明|只能由 RED/GREEN 证明', doc.get(f, '')))
    check('log-layers', has(T + '07-evidence-log.md', '仅 T：RED', '| C |', '| H |', '| D |'))
    skill = doc.get('SKILL.md', '')
    check('name', skill.startswith('---\nname: dayu\n'))

    # Frontmatter description must stay inside the host limit (characters and display width).
    skill_lines = skill.splitlines()
    desc = ''
    if len(skill_lines) >= 3 and skill_lines[2].startswith('description: "'):
        desc = skill_lines[2][len('description: "'):-1]
    check('description', 1 <= len(desc) <= 1024 and display_width(desc) <= 1024)

    paths = re.findall(r'`([^`\n]+\.md)`', skill)
    check('routes', R + '00-context-protocol.md' in paths and all(p in doc or p == 'docs/00-index.md' for p in paths))
    guide = doc.get(T + 'README.md', '')
    seq = [r[1] for r in rows(guide) if r[0].isdigit() and len(r) > 1]
    phases = ['00-index', '03-feasibility', '02-requirements', '05-plan', '08-readiness', '07-evidence-log', '09-acceptance', '10-delivery']
    check('order', len(seq) == len(phases) and all(f in row for f, row in zip(phases, seq)) and '按编号顺序填' not in guide)

    # The remaining checks cover the second-round fixes and prevent silent drift.
    check('readme-source', has('README.md', '12 份', 'D1', 'D2', 'B-P01'))
    check('readme-dlc', 'dayu-viz' in doc.get('README.md', ''))
    check('ids', '| `E` |' in doc.get(R + 'ids.md', '') and 'A<NN>' in doc.get(T + '04-adr.md', ''))
    check('r07', has(R + '01-requirements.md', '行为边界值', '不写需要批准的验收数值'))
    for f in [R + '02-planning.md', T + '05-plan.md']:
        check('mec:' + f, has(f, '里程碑入口条件（MEC，七条）', '外部授权', '否定性断言'))
    for f in [R + '05-acceptance.md', T + '09-acceptance.md']:
        check('grouping:' + f, '分组维度由门槛定义' in doc.get(f, ''))
    check('dod4', '## 1. 功能与行为' in doc.get(T + '10-delivery.md', ''))
    check('contracts-path', '见 dayu skill 的' in doc.get(T + 'contracts/README.md', ''))
    check('tables', not bad_tables(doc))

    return errors


def main():
    arg = argparse.ArgumentParser(description=__doc__)
    arg.add_argument('root', nargs='?', type=Path, default=Path(__file__).resolve().parents[1])
    root = arg.parse_args().root
    doc = {str(f.relative_to(root).as_posix()): f.read_text(encoding='utf-8') for f in root.rglob('*.md') if '.git' not in f.parts}
    errors = audit(doc)
    if errors:
        sys.exit('FAIL: ' + ', '.join(errors))
    # Each mutation runs against a fresh in-memory copy; require its specific diagnostic.
    cases = [
        (EX, '时延按 `G9` 验收', '通常不超过 5 秒', 'R22'),
        (EX, '| `G9` | `Q03` / `PERF-01` | 5 秒', '| `G1` 时延 | `Q03` / `PERF-01` | 5 秒', 'behavior-result'),
        (EX, '| 30 秒 | 20 |', '| 15 秒 | 20 |', 'groups'),
        (EX, '| 15 秒 | 20 | — | — | `NOT_RUN`', '| 15 秒 | 20 | — | — | `PASS`', 'no-pass'),
        (R + 'decisions.md', '仅内部可逆', '用户确认前可按提案实现', 'dual:' + R + 'decisions.md'),
        ('SKILL.md', ' / '.join(GRADES), '本次实测 / 官方文档 / 上游试验 / 原始规格 / 推断', 'grades:SKILL.md'),
        (R + '00-context-protocol.md', '不为 C/H/D 制造 RED', '只有 RED/GREEN 证据能证明行为', 'layers:' + R + '00-context-protocol.md'),
        (T + '05-plan.md', '操作前基线', '基线不详', 'observation:' + T + '05-plan.md'),
        ('SKILL.md', 'references/00-context-protocol.md', 'references/context-protocol.md', 'routes'),
        (T + 'README.md', '编号用于查找', '按编号顺序填', 'order'),
        ('SKILL.md', 'description: "', 'description: "' + 'x' * 2000, 'description'),
        ('README.md', '12 份', '十份', 'readme-source'),
        ('README.md', 'dayu-viz', 'dayu-xxx', 'readme-dlc'),
        (R + 'ids.md', '| `E` |', '| `X` |', 'ids'),
        (R + '01-requirements.md', '行为边界值', '不写数值门槛', 'r07'),
        (R + '02-planning.md', '里程碑入口条件（MEC，七条）', '里程碑卡片', 'mec:' + R + '02-planning.md'),
        (R + '05-acceptance.md', '分组维度由门槛定义', '分组', 'grouping:' + R + '05-acceptance.md'),
        (T + '10-delivery.md', '## 1. 功能与行为', '## 1. 功能', 'dod4'),
        (T + 'contracts/README.md', '见 dayu skill 的', 'dayu/references/decisions.md', 'contracts-path'),
        ('provenance/extraction-notes.md', '| --- | --- |', '| --- | --- | --- |', 'tables'),
    ]
    for f, old, bad, expected in cases:
        if old not in doc[f] or expected not in audit({**doc, f: doc[f].replace(old, bad)}):
            sys.exit('FAIL negative control: ' + expected)
    print(f'PASS: document checks; {len(cases)} negative controls rejected. Static only; no product or host E2E.')


if __name__ == '__main__':
    main()
