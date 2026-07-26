#!/usr/bin/env node
/**
 * ppt-contract-check.js — PPT Pipeline 跨会话交接契约检查
 *
 * 用途：在每一步启动前 / 产物写出后运行，fail-fast 拦截不完整、非法或版本错配的交接，
 *       避免拆会话后下游会话静默误读、带着错误一路跑到底。
 *
 * 用法：
 *   node ppt-contract-check.js --project ppt-q3-review-20260722
 *   node ppt-contract-check.js --dir /abs/path/to/outputs/ppt/ppt-q3-review-20260722
 *   node ppt-contract-check.js --scan outputs/ppt
 *
 * 退出码：0 = 无 FAIL（PASS/WARN 均通过）；1 = 存在 FAIL。
 */

'use strict';

const fs = require('fs');
const path = require('path');

const LEGAL_SLOT_TYPES = [
  'cover', 'chapter', 'argument', 'data', 'comparison',
  'flow', 'closing', 'statement', 'narrative',
];

const PROJECT_ID_RE = /^ppt-.+-\d{8}$/;

// 各阶段 done 时必须存在的产物文件
const STAGE_ARTIFACTS = {
  anchor:  ['01-north-star.md'],
  weave:   ['02-storyboard.md'],
  present: ['03-page-spec.json'],
  product: ['index.html'],
  verify:  ['review-feedback.json'],
};

const results = [];
function record(level, check, detail) {
  results.push({ level, check, detail });
  const tag = level === 'FAIL' ? '❌' : level === 'WARN' ? '⚠️' : '✅';
  console.log(`${tag} ${check}${detail ? ' — ' + detail : ''}`);
}

function readJsonSafe(p) {
  try { return { ok: true, data: JSON.parse(fs.readFileSync(p, 'utf8')) }; }
  catch (e) { return { ok: false, err: e.message }; }
}

function readTextSafe(p) {
  try { return fs.readFileSync(p, 'utf8'); }
  catch (e) { return null; }
}

function checkProject(projectDir) {
  const projectId = path.basename(projectDir);
  console.log(`\n🔍 校验项目：${projectId}`);
  console.log('────────────────────────────────────────');

  // 1. project-id 格式
  if (!PROJECT_ID_RE.test(projectId)) {
    record('FAIL', 'project-id 格式', `"${projectId}" 应为 ppt-{关键词}-{YYYYMMDD}`);
  } else {
    record('PASS', 'project-id 格式', projectId);
  }

  // 2. pipeline-state.json
  const statePath = path.join(projectDir, 'pipeline-state.json');
  const state = readJsonSafe(statePath);
  if (!state.ok) {
    record('FAIL', 'pipeline-state.json', '缺失或 JSON 非法：' + state.err);
    return; // 后续检查无意义
  }
  const s = state.data;
  record('PASS', 'pipeline-state.json', '存在且可解析');

  const pid = s.projectId;
  if (!pid) record('FAIL', 'state.projectId', '缺失');
  else if (pid !== projectId) record('FAIL', 'state.projectId 一致', `state=${pid} ≠ 目录=${projectId}`);
  else record('PASS', 'state.projectId 一致', pid);

  if (!s.protocolVersion) record('WARN', 'protocolVersion', '未戳版本号，建议写入以拦截版本错配');
  else record('PASS', 'protocolVersion', s.protocolVersion);

  if (!['fast', 'collaborative'].includes(s.mode)) record('FAIL', 'state.mode', `非法值：${s.mode}`);
  else record('PASS', 'state.mode', s.mode);

  const stages = s.stages || {};
  const validStatus = ['pending', 'in_progress', 'done'];
  for (const [name, st] of Object.entries(stages)) {
    const status = (st && st.status) || 'pending';
    if (!validStatus.includes(status)) record('FAIL', `stages.${name}.status`, `非法值：${status}`);
  }

  // 3. 各 done 阶段的产物文件存在性
  for (const [stage, files] of Object.entries(STAGE_ARTIFACTS)) {
    const status = (stages[stage] && stages[stage].status) || 'pending';
    if (status !== 'done') continue;
    for (const f of files) {
      const fp = path.join(projectDir, f);
      if (fs.existsSync(fp)) record('PASS', `产物 ${stage}→${f}`, '存在');
      else record('FAIL', `产物 ${stage}→${f}`, 'stage 标记 done 但文件缺失');
    }
  }

  // 4. slotType 合法性（page-spec 结构化 + storyboard 表格第4列）
  const specPath = path.join(projectDir, '03-page-spec.json');
  if (fs.existsSync(specPath)) {
    const spec = readJsonSafe(specPath);
    if (spec.ok) {
      // meta.projectId 一致性
      if (spec.data.meta && spec.data.meta.projectId && pid && spec.data.meta.projectId !== pid) {
        record('FAIL', '03 meta.projectId 一致', `spec=${spec.data.meta.projectId} ≠ state=${pid}`);
      } else if (spec.data.meta && spec.data.meta.projectId) {
        record('PASS', '03 meta.projectId 一致', spec.data.meta.projectId);
      }
      const pages = Array.isArray(spec.data.pages) ? spec.data.pages : [];
      let bad = 0;
      for (const pg of pages) {
        const st = pg && pg.slotType;
        if (!st) { record('FAIL', `page ${pg && pg.index} slotType`, '缺失'); bad++; }
        else if (!LEGAL_SLOT_TYPES.includes(st)) { record('FAIL', `page ${pg && pg.index} slotType`, `非法值：${st}`); bad++; }
      }
      if (bad === 0) record('PASS', '03 slotType 合法', `${pages.length} 页全部 ∈ 9 种合法值`);
    }
  }

  // storyboard 表格第 4 列（slotType）
  const sbPath = path.join(projectDir, '02-storyboard.md');
  if (fs.existsSync(sbPath)) {
    const text = readTextSafe(sbPath);
    const lines = text.split(/\r?\n/);
    let bad = 0, checked = 0;
    for (const line of lines) {
      if (!line.trim().startsWith('|')) continue;
      const cells = line.split('|').map((c) => c.trim()).filter((c, i) => i > 0 && c !== '');
      // 表头行跳过；数据行首格为数字
      if (/^\d+$/.test(cells[0])) {
        const st = cells[3]; // 页码|行动标题|内容类型|slotType
        if (st !== undefined) {
          checked++;
          if (!LEGAL_SLOT_TYPES.includes(st)) { record('FAIL', `storyboard 第${cells[0]}页 slotType`, `非法值：${st}`); bad++; }
        }
      }
    }
    if (checked > 0 && bad === 0) record('PASS', '02 slotType 合法', `${checked} 行全部 ∈ 9 种合法值`);
  }

  // 5. decisions.json projectId 一致性
  const decPath = path.join(projectDir, 'decisions.json');
  if (fs.existsSync(decPath)) {
    const dec = readJsonSafe(decPath);
    if (dec.ok) {
      if (dec.data.projectId && pid && dec.data.projectId !== pid) {
        record('FAIL', 'decisions.projectId 一致', `decisions=${dec.data.projectId} ≠ state=${pid}`);
      } else {
        record('PASS', 'decisions.json', `含 ${Array.isArray(dec.data.decisions) ? dec.data.decisions.length : 0} 条决策`);
      }
    }
  }
}

function main() {
  const args = process.argv.slice(2);
  const getOpt = (name) => {
    const i = args.indexOf(name);
    return i >= 0 && args[i + 1] ? args[i + 1] : null;
  };

  const project = getOpt('--project');
  const dir = getOpt('--dir');
  const scan = getOpt('--scan');

  if (dir) {
    checkProject(path.resolve(dir));
  } else if (project) {
    // 在当前工作目录下查找 outputs/ppt/{project}
    const candidates = [
      path.resolve(process.cwd(), 'outputs/ppt', project),
      path.resolve(project),
    ];
    const found = candidates.find((c) => fs.existsSync(c));
    if (!found) { console.error(`未找到项目目录：${project}`); process.exit(1); }
    checkProject(found);
  } else if (scan) {
    const root = path.resolve(scan);
    if (!fs.existsSync(root)) { console.error(`扫描目录不存在：${root}`); process.exit(1); }
    const subs = fs.readdirSync(root, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => path.join(root, d.name));
    if (subs.length === 0) console.log('未在扫描目录下发现任何项目子目录。');
    subs.forEach(checkProject);
  } else {
    console.log('用法：');
    console.log('  node ppt-contract-check.js --project <ppt-id>');
    console.log('  node ppt-contract-check.js --dir <项目绝对路径>');
    console.log('  node ppt-contract-check.js --scan <outputs/ppt 目录>');
    process.exit(2);
  }

  const hasFail = results.some((r) => r.level === 'FAIL');
  console.log('\n════════════════════════════');
  if (hasFail) { console.log('结果：FAIL — 请先修复上述错误再继续 / 结束会话'); process.exit(1); }
  console.log('结果：PASS — 交接契约通过（如有 ⚠️ 仅提示）');
  process.exit(0);
}

main();
