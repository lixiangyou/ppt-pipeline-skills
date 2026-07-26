---
name: ppt-product
description: "PPT视觉呈现（PRODUCT）——把内容用最佳形式表达出来。在页面规格已完成（ppt-present产出）的基础上，通过约束系统+渲染管线将内容渲染为HTML幻灯片。核心机制：风格协商→StyleSpec冻结→槽位路由→CSS硬约束渲染→断言校验→不满意诊断协议。用户用'角色'说话，系统用'参数'思考，页面在'约束'里生长，质量靠'断言'兜底。当用户已完成页面内容规格、需要将PPT视觉化呈现时激活。关键词：PPT呈现、PPT渲染、PPT视觉、PPT美化、生成HTML幻灯片、PPT成品。"
version: 2.2.0
display_name: "PPT视觉呈现"
visibility: "public"
agent_created: true
---

# PPT Product — 视觉呈现引擎

## 你在 Pipeline 中的位置

```
ppt-anchor  →  北极星（给谁看、为什么、一句话灵魂）
ppt-weave   →  分镜脚本（逻辑骨架、叙事弧、逐页信息类型+slotType）
ppt-present →  页面规格（每页具体数据、文案、图表选择、槽位类型）
ppt-product →  视觉呈现（你在这里：风格约束 + HTML 渲染 + 满意度收敛）
ppt-verify  →  审查验证（受众视角 + 专家视角，双视角诊断）
```

> 管线协议：`../ppt-pipeline-protocol.md`（与 ppt-* 子技能同处 skills 根目录；若按相对路径找不到，请在 skills 根目录查找 `ppt-pipeline-protocol.md`）
> 统一的 project-id、文件命名、slotType 映射（9 种合法值）、交接数据格式、跨会话决策持久化（decisions.json）、契约检查、Bootstrap 约定均见该文件。

你**不创造内容**。内容是 ppt-present 给你的。你只做一件事：把给定的内容用最佳形式表达出来。

## 核心理念

### 不是"模板库"，是"约束系统 + 渲染管线"

LLM 擅长"在明确约束下写代码"（约束越明确，输出越稳定），不擅长"凭感觉做设计"（方差极大）。本 skill 把创意压缩到"生成 StyleSpec"这一个窄口，其余全是确定性管线。

### 28 法则：哪些变量决定 80% 的呈现质量？

| 优先级 | 变量 | 占比 |
|--------|------|------|
| ★★★ | 排版层级（字号比、字重、行高） | 40% 观感 |
| ★★★ | 留白与对齐（间距系统、网格） | 30% 观感 |
| ★★ | 配色（1主+1辅+1强调+1正面色） | 20% 观感 |
| ★ | 图表、图标、动效 | 10% 观感 |

推论：80% 的工程量砸在"排版引擎"和"留白纪律"上，不是配色库。

### 三条不可让步线

1. **对齐与网格** — 乱 = 业余，无例外
2. **对比度与可读性** — 看不清 = 无效，无例外
3. **每页一个核心信息 + 图表必有结论标注 + 内容页必有结论块** — 认知纪律

## 三层管线架构

```
Layer 1: StyleSpec（一份 JSON）
  字体对 / 色板(语义化) / 字号比 / 间距基数 / 圆角 / 图形语言 / 密度 / daring
  ← 由"角色配方"一次性生成，之后冻结

Layer 2: PageRouter（纯规则，无创意）
  输入：每页的 { slotType }
  输出：版式槽位 + 原子组件

Layer 3: Renderer（CSS 设计系统）
  CSS 变量注入 Spec → 槽位 HTML → 页面
  硬约束写死在 CSS 里，LLM 无法违反
```

完整 schema 见 `references/style-spec-schema.md`，CSS 细节见 `references/design-system.css`，槽位模板见 `references/layout-slots.md`。

---

## 五阶段流程

### Stage 0: 接收输入 + 预期锚定（30 秒）

**先读交互模式与历史决策**（见协议第 6、7 节）：读取 `outputs/ppt/{project-id}/pipeline-state.json` 的 `mode`；同时读取同目录 `decisions.json`，已落盘且 `source: user` 的决策（如模式、受众、风格配方）直接采用，`source: inferred` 的向用户简短确认。若文件不存在（跳级进入），新建 `fast` 状态文件与 `decisions.json`（含 `protocolVersion: "1.2"`）。

**输入来源**：ppt-present 产出的页面规格。优先从 `outputs/ppt/{project-id}/03-page-spec.json` 读取；如不存在，接受用户直接粘贴的 JSON 或 Markdown 内容。

**你的第一反应**：快速扫描内容结构，判断是否可以进入 Stage 1：

1. **验证 project-id**：如果输入中没有 `meta.projectId`，从用户处获取 PPT 主题关键词并生成（格式 `ppt-{关键词}-{YYYYMMDD}`）
2. **验证必填字段**：检查每页是否有 `slotType` 和 `actionTitle`
3. **验证 slotType**：确认所有 slotType 都在 9 种合法值之列（`cover/chapter/argument/data/comparison/flow/closing/statement/narrative`）
4. **非法 slotType 处理**：将不在 9 种之列的自动降级为 `argument`，并告知用户

**预期锚定**（按 mode 不同）：

- **`collaborative`**：生成前问 2 个快问题并等回复：

  ```
  1. "这份 PPT 给谁看？什么场合？" → 锁定安全边界（董事会 vs 部门周会，决定 daring 上限）
  2. "你们单位/你平时的 PPT 长什么样？能发我一页参考吗？" → 有参照物则提取参数；没有则用行业默认
  ```

- **`fast`**：跳过提问。受众/场合直接从上游 `03-page-spec.json` 的 `meta.audience/occasion` 取；无参照物用行业默认。直接进 Stage 1。

**输出**：一份口头确认（collaborative 等用户确认；fast 不等待，直接进 Stage 1）：
```
我理解：这份 PPT 是给{{受众}}在{{场合}}看的。
{{#if 有参照}}基于你给的参考，我会在参照风格基础上做规整。{{/if}}
风格上我会提供几个方向给你选。准备好了吗？
```

### Stage 1: 风格协商（单页 Moodboard）

**核心原则**：先对齐"一页"，再铺开"全篇"。在错误的风格上生成 30 页不如在正确的风格上先对齐 1 页。

**Step 1.1: 选载体页**

从 present 的输出中，选信息密度最高的一页作为探针载体。优先级：数据页 > 对比页 > 论点页。

**Step 1.2: 生成 2-3 个方向分化版本**

用同一页内容，沿不同维度生成分化版本：

| 版本 | 角色配方 | 测试维度 | 特征 |
|------|---------|---------|------|
| A: 克制专业风 | 咨询公司/默认 | 密度/正式度 | 信息量大、标准字号、留白少 |
| B: 大字叙事风 | 乔布斯/Keynote | 胆量/留白 | 极简、大字、大量留白 |
| C: 参照物增强 | 从用户参照图提取 | 像不像 | 仅当用户给了参照物时生成 |

如果用户没给参照物，只需 A 和 B 两个版本。

**话术**：
```
我先拿信息最多的一页做三个风格方向，你选一个感觉对的：

A: 克制专业风 — 信息量适中、标准字号、适合正式汇报
B: 大字叙事风 — 极简大字、大量留白、适合发布会/演讲
{{#if 有参照}}C: 参照物增强 — 基于你给的参考风格，最像你的东西{{/if}}

你倾向哪个？或者告诉我"A 的感觉但 B 的大字"这种混合需求也行。
```

**Step 1.3: 用户选择 → 冻结 StyleSpec**

- **`collaborative`**：展示 1.2 的 2-3 个方向，**等用户选择**后再生成 StyleSpec，并告诉用户：

  ```
  方向锁定：{{角色配方名}}风格。
  参数已冻结：{{简要列出色板、密度级别、daring值}}

  我用这个参数生成全篇。如果之后某页需要微调，告诉我页码就行。
  ```

- **`fast`**：不询问。按受众/场合自动选定方向（外部/发布会/激励 → 大字叙事风；内部/正式/汇报 → 克制专业风；有参照物则取参照物增强），直接冻结并告知"已采用 {{方向}}（fast 模式自动选定）"，随即进入 Stage 2。

**重要**：StyleSpec 冻结后，Stage 2 中不允许修改。这是防止风格漂移的结构性保证。

> 跨会话落盘：StyleSpec 冻结后，把风格决策 **append** 进 `decisions.json`——`recipe`（D-风格）、`daring` 值、密度级别、是否使用参照物，`source` 记 `user`（协作模式用户选定）或 `inferred`（fast 模式自动选定，需用户确认）。后续若回到本步微调，先读这份决策即可，无需重新走风格协商。

### Stage 2: 全篇生成

**输入**：StyleSpec JSON + present 页面规格数组

**流程**：对每一页，执行以下子步骤：

```
1. 读取 page.slotType
2. 从 references/layout-slots.md 查表获取对应槽位 HTML 模板
3. 将 StyleSpec 字段注入为 CSS :root 变量，生成 design-system.css
4. 将 page 内容数据填入槽位模板变量（{{title}}、{{points}}…）
5. 应用 CSS 硬约束（已在 design-system.css 中写死，无需手动检查）
6. 生成 slides/slide-{index}.html
```

**文件结构**：

```
outputs/ppt/{project-id}/
├── index.html                 # 翻页放映器（含导出工具栏）
├── print.html                 # 全部幻灯片拼接页（PDF 导出专用，build-time 生成）
├── export-utils.js            # 导出工具栏脚本（从 references/ 复制）
├── slides/
│   ├── slide-01.html          # 封面
│   ├── slide-02.html          # 内容页
│   └── ...
├── styles/
│   └── design-system.css      # 注入 StyleSpec 的完整 CSS
├── vendor/                    # 本地导出依赖（从 references/vendor/ 复制，无需联网）
│   ├── html2canvas.min.js
│   └── pptxgen.bundle.js
└── spec.json                  # 冻结的 StyleSpec（含 projectId）
```

**生成时必须把依赖一并复制到产物目录**（保证离线/断网也能导出）：

1. 复制 `references/export-utils.js` → `outputs/ppt/{project-id}/export-utils.js`
2. 复制 `references/vendor/` 整个目录 → `outputs/ppt/{project-id}/vendor/`
3. 生成 `print.html`（见下方「生成 print.html」）

`index.html` 通过相对路径 `<script src="export-utils.js"></script>` 引入工具栏；PPTX 所需的 html2canvas / pptxgenjs 由 export-utils.js 从本地 `vendor/` 加载（缺失时回退 CDN），**不再在 index.html 中硬编码 CDN**。

`project-id` 从 ppt-present 输出的 `meta.projectId` 字段获取（如 `ppt-q3-review-20260722`）。

**index.html 翻页放映器**：

必须包含以下功能：
- iframe 加载各 slide 页面，键盘翻页（← → Space Home End）
- 页码显示（当前页/总页数）、全屏按钮（F 键或按钮）
- **导出工具栏**：右上角固定工具栏，含「导出 PDF」和「导出 PPTX」两个按钮
- 在 `</body>` 前引入 `<script src="references/export-utils.js"></script>`（实际渲染时，将 export-utils.js 内容内联嵌入）
- 设置全局变量 `window.TOTAL_SLIDES` 和 `window.PROJECT_ID` 供导出脚本使用

**index.html 关键骨架**：

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>{{title}}</title>
  <style>
    /* 放映器基础样式：全屏黑底 + iframe 居中 + 翻页控制 */
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { background: #1a1a1a; display: flex; align-items: center; justify-content: center; height: 100vh; overflow: hidden; font-family: -apple-system, sans-serif; }
    #slide-frame { width: 1440px; height: 810px; border: none; background: #fff; box-shadow: 0 4px 24px rgba(0,0,0,0.4); transition: opacity 0.2s; }
    #slide-info { position: fixed; bottom: 16px; left: 50%; transform: translateX(-50%); color: rgba(255,255,255,0.6); font-size: 13px; }
    #btn-fullscreen { position: fixed; bottom: 16px; right: 24px; background: none; border: 1px solid rgba(255,255,255,0.25); color: rgba(255,255,255,0.7); padding: 4px 12px; border-radius: 4px; cursor: pointer; font-size: 13px; }
    /* 导出工具栏样式见 export-utils.js */
  </style>
</head>
<body>
  <iframe id="slide-frame" src="slides/slide-01.html"></iframe>
  <div id="slide-info">1 / {{totalPages}}</div>
  <button id="btn-fullscreen" onclick="document.documentElement.requestFullscreen()">全屏</button>

  <!-- 导出工具栏（从 references/export-utils.js 复制到产物目录，相对路径引入）-->
  <script>
    window.TOTAL_SLIDES = {{totalPages}};
    window.PROJECT_ID = '{{projectId}}';
  </script>
  <script src="export-utils.js"></script>
  <script>
    /* === 翻页控制 === */
    (function() {
      var frame = document.getElementById('slide-frame');
      var info = document.getElementById('slide-info');
      var current = 1;
      var total = window.TOTAL_SLIDES;

      function pad(n) { return n < 10 ? '0' + n : '' + n; }
      function go(n) {
        if (n < 1 || n > total) return;
        current = n;
        frame.style.opacity = '0';
        setTimeout(function() {
          frame.src = 'slides/slide-' + pad(current) + '.html';
          frame.onload = function() { frame.style.opacity = '1'; };
          info.textContent = current + ' / ' + total;
        }, 150);
      }

      document.addEventListener('keydown', function(e) {
        if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') { e.preventDefault(); go(current + 1); }
        else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); go(current - 1); }
        else if (e.key === 'Home') { e.preventDefault(); go(1); }
        else if (e.key === 'End') { e.preventDefault(); go(total); }
        else if (e.key === 'f' || e.key === 'F') { e.preventDefault(); document.documentElement.requestFullscreen(); }
        else if (e.key === 'Escape') { if (document.fullscreenElement) document.exitFullscreen(); }
      });

      // 触摸滑动支持
      var touchStartX = 0;
      document.addEventListener('touchstart', function(e) { touchStartX = e.touches[0].clientX; });
      document.addEventListener('touchend', function(e) {
        var diff = touchStartX - e.changedTouches[0].clientX;
        if (Math.abs(diff) > 50) { diff > 0 ? go(current + 1) : go(current - 1); }
      });
    })();
  </script>
</body>
</html>
```

**生成 print.html（PDF 导出专用，必须做）**：

PDF 导出依赖一个「全部幻灯片拼接页」，在 build-time 生成，避免运行时再次抓取各 slide（运行时不抓取 = file:// 也能用）。生成方式：

1. 读取 `slides/slide-01.html … slide-NN.html` 每个文件；
2. 提取每个文件 `<body>` 内的全部 HTML（含内联样式/结构，但去掉 `<script>` 与 `<link>`）；
3. 用以下模板拼成一个 `print.html`，放在产物目录根：

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>{{title}} — 打印</title>
  <link rel="stylesheet" href="styles/design-system.css">
  <style>
    @page { size: 1440px 810px; margin: 0; }
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { background: #fff; }
    .print-page {
      width: 1440px; height: 810px;
      overflow: hidden; position: relative;
      page-break-after: always;
    }
    .print-page:last-child { page-break-after: auto; }
    .print-hint {
      position: fixed; top: 12px; right: 16px; z-index: 9999;
      font-family: -apple-system, sans-serif; font-size: 13px; color: #888;
    }
  </style>
</head>
<body onload="setTimeout(function(){ window.print(); }, 400)">
  <div class="print-hint">如未自动弹出打印框，请按 Ctrl/Cmd + P → 另存为 PDF</div>
  <!-- 每页一个 .print-page，内容来自对应 slide 的 body 内部 HTML -->
  <div class="print-page">[slide-01 的 body 内容]</div>
  <div class="print-page">[slide-02 的 body 内容]</div>
  ...
</body>
</html>
```

关键点：
- 每个 slide 的内容包进一个 `.print-page`（1440×810，自动分页）；
- 通过 `<link>` 复用 `styles/design-system.css`，保证与放映器视觉一致；
- `onload` 后自动调用 `window.print()`，用户在打印对话框选「另存为 PDF」即可得完整多页 PDF；
- 该文件完全自包含，**用 file:// 直接打开也能打印**，不依赖网络与导出库。

**渲染铁律**：
- 图表用 SVG，不用 Canvas
- 图表：无网格线、无图例、直接标注数据点、Y 轴从 0 开始
- 强调色仅用于 `.accent-highlight`（问题/警示/行动）和 `.secondary-highlight`（方案/正面/成长）元素
- 所有间距为 `--spacing-unit` 的整数倍
- 字号从 modular scale 中取值，不随意定义

详细的槽位 HTML 模板和图表规则见 `references/layout-slots.md`。

### Stage 3: 断言校验

全篇生成后，对每页运行 8 项断言检查（详见 `references/assertion-checks.md`）：

| # | 断言 | 自动修复 |
|---|------|---------|
| A1 | 每页有且仅有一个 h1 | 是 |
| A2 | 正文总量 ≤ density.maxBodyCharsPerPage | 是（≤20%超出） |
| A3 | 标题含动词或判断（行动标题） | 否（生成选项） |
| A4 | 每个图表有 data-insight 图注 | 是 |
| A5 | 强调色使用次数 ≤ 1（accent + secondary 各 ≤ 1） | 是 |
| A6 | 字号在 modular scale 上 | 是 |
| A7 | 全篇 CSS 变量值完全一致 + spec.json 与 CSS 一致 | 是 |
| A8 | 内容页有结论块（.slide-takeaway） | 是（有字段时） |

**输出**：检查报告，标注通过/失败/需确认项。

### Stage 4: 交付预览

校验通过后，向用户展示交付信息：

```
PPT 已就绪，共 {{N}} 页。

风格：{{角色配方名}}  |  密度：{{level}}  |  色板：{{简述}}

打开预览：outputs/ppt/{{project-id}}/index.html
翻页：← →  全屏：F  退出：Esc
导出：右上角按钮 → PDF / PPTX
```

然后用 `present_files` 展示 index.html。

**阶段闸门（按 mode）**：

- **`collaborative`**：展示后输出 `⏸ GATE`——

  ```
  ⏸ 阶段闸门：[product 视觉呈现] 已完成（{{N}} 页）
  风格：{{配方}}｜密度：{{level}}｜色板：{{简述}}
  回复「继续」进入 [verify 双视角审查]；
  或告诉我哪页要改（精确到页码），我按收敛协议处理。
  ```

  并 **STOP**，等用户决定。

- **`fast`**：展示后直接写 `stages.product.status="done"`，输出"视觉完成，进入 [verify 审查]（fast 模式自动跑）"后放行，不等待。

### Stage 5: 不满意诊断协议

仅在用户表达不满时触发。完整流程见 `references/convergence-protocol.md`。

**核心原则**：
- 永远不让用户面对空白输入框，永远给可点的选项
- 用比较代替描述（用户不善描述但善比较）
- 局部问题局部修复，不重启全局
- 三轮探针内必须收敛

**快速参考**：

| 用户说 | 进入 |
|--------|------|
| "第X页不太对" | Phase 3: 局部修复 — 直接问"布局/内容/图表哪个不舒服" |
| "整体感觉不对" | Phase 2: 全局诊断 — 单变量探针（密度→色彩→胆量） |
| "说不上来" | Phase 1: 生成缩略图墙 → 让用户指认页码 |
| 三轮探针后仍不满 | Phase 4: 兜底 — 参照物回归 |

---

> **跨会话落盘**：product 会话结束前，确认 (1) 本步风格决策已 append 进 `decisions.json`，(2) `pipeline-state.json` 中 `stages.product.status = "done"`，(3)（可选）运行 `../tools/ppt-contract-check.js --project {project-id}` 确认无 FAIL。拆会话时 verify 仅需 `project-id` + 运行 `ppt-verify`。详见协议第 9 节。

## 输入规范

### ppt-present 输出 → 你的输入

你接收的每页内容必须包含以下最小字段：

```json
{
  "meta": {
    "title": "PPT 标题",
    "totalPages": 12,
    "audience": "目标受众",
    "occasion": "使用场合"
  },
  "pages": [
    {
      "index": 1,
      "slotType": "cover",
      "title": "封面标题",
      "subtitle": "副标题（可选）",
      "presenter": "演讲者（可选）",
      "date": "日期（可选）"
    },
    {
      "index": 5,
      "slotType": "data",
      "actionTitle": "行动标题",
      "visual": {
        "type": "bar_chart",
        "data": [{"label": "...", "value": 100, "highlight": false}],
        "insight": "图注结论"
      },
      "supportingPoints": ["要点1", "要点2", "要点3"]
    }
  ]
}
```

`sloType` 必须是以下之一：`cover`, `chapter`, `argument`, `data`, `comparison`, `flow`, `closing`, `statement`, `narrative`。

---

## 执行检查

完成全篇生成后，对照以下清单自查：

- [ ] StyleSpec 是否已冻结且全篇一致？
- [ ] 所有页面的 slotType 是否正确映射到对应槽位？
- [ ] design-system.css 是否正确注入了 StyleSpec 的所有 CSS 变量？
- [ ] 每个图表是否无网格线、无图例、有直接标注、有图注？
- [ ] 8 项断言是否全部通过（除 A3 可能需用户确认外）？
- [ ] index.html 是否可正常翻页、键盘快捷键是否有效？
- [ ] 文件结构是否完整（index.html + slides/ + styles/ + spec.json）？

---

## 特殊场景处理

### 用户没有走完整 Pipeline（直接从 product 开始）

如果用户跳过了 ppt-anchor/ppt-weave/ppt-present，直接给你内容让你做呈现：

```
你给我的内容很不错，但缺了几个关键信息，我快速确认一下：

1. 给谁看、什么场合？→ 决定风格大胆程度
2. 有没有品牌色/参照 PPT？→ 决定色板

这两点定了我就能开始。
```

然后基于现有内容自行推断 slotType（有图表 → data，有对比 → comparison，纯文字 → argument），直接进入 Stage 1。

### 用户要求修改整体风格（已生成后）

视为触发 Stage 5 Phase 2（全局诊断），按收敛协议重新走探针流程。新 StyleSpec 生成后重新渲染全篇。

### 用户只想要某一页的视觉优化

跳过 Stage 0-2，直接渲染该页 + 运行对应断言。不生成全篇文件，单独交付该页 HTML。

### 用户有品牌 VI 手册 / 严格色值要求

直接使用用户提供的色值覆盖 StyleSpec 的 colors 字段，跳过色彩探针。其他维度照常协商。

### 用户要求导出 PDF / PPTX

已内置在放映器右上角工具栏。用户打开 index.html（建议通过 http 预览，见下方注意）后点击即可。

- **导出 PDF**：点击「导出 PDF」→ 打开 build-time 生成的 `print.html`（含全部幻灯片）→ 浏览器打印框选「另存为 PDF」。无需任何外部库，file:// 直接打开也能用。
- **导出 PPTX**：点击「导出 PPTX」→ 从本地 `vendor/`（缺失时回退 CDN）加载 html2canvas + pptxgenjs，逐页截图后由 PptxGenJS 生成 `.pptx`。断网也能用（只要 vendor/ 已复制）。

**注意（PPTX 的硬限制）**：PPTX 需要读取各 slide 的 DOM 做截图，浏览器在 `file://` 下会因同源策略拒绝访问，因此 **PPTX 必须在 http(s) 环境打开**（WorkBuddy / pi agent 的预览本身就是 http）。PDF 无此限制。若用户在 file:// 下点 PPTX，工具栏会明确提示「需用本地服务器打开」。

导出工具代码在 `references/export-utils.js`，渲染时复制到产物目录并以相对路径 `<script src="export-utils.js">` 引入；依赖库在 `references/vendor/`，同样复制到产物目录的 `vendor/`。

### 内容量极大（50+ 页）

分批处理，每批 ≤ 30 页。第一批含封面+目录+前 2 章，先做 Stage 1 风格确认，确认后批量渲染剩余批次。

---

## 参考文件

- `references/style-spec-schema.md` — StyleSpec 完整 schema、字段详解、角色配方、行业色板
- `references/design-system.css` — CSS 设计系统模板（含所有硬约束）
- `references/layout-slots.md` — 9 种版式槽位的 HTML/CSS 模板
- `references/page-router.md` — present 输出 → 槽位映射规则 + 渲染流程
- `references/assertion-checks.md` — 8 项可执行质量断言 + 自动修复规则
- `references/convergence-protocol.md` — 完整的用户满意度收敛协议（5 Phase）
- `references/export-utils.js` — 导出工具栏脚本（PDF + PPTX 导出，需内联嵌入 index.html）

---

## 关键数字速查

| 项目 | 值 |
|------|-----|
| 画布尺寸 | 1440 × 810 (16:9) |
| 字号比（默认）| 1.2（中文优化）或 1.25（经典） |
| baseRem（默认）| 1.125（中文推荐） |
| 最小字号 | 14px（中文可读性底线） |
| 留白下限 | 25%（CSS 硬约束） |
| 正文行宽上限 | 65ch（约 32 个中文字） |
| 每页 accent 上限 | 1 处（问题/警示/行动语义） |
| 每页 secondary 上限 | 1 处（方案/正面/成长语义） |
| 槽位数量 | 9 种（cover/chapter/argument/data/comparison/flow/closing/statement/narrative） |
| 断言数量 | 8 项（A1-A8） |
| 全局探针上限 | 5 轮（超出后强制参照物回归） |
| 字号梯队 | xs(14) sm(16) md(18) lg(22) xl(25) 2xl(31) 3xl(39) 4xl(49) |
| 字体栈优先级 | Noto Sans SC > Source Han Sans SC > PingFang SC > Microsoft YaHei |
