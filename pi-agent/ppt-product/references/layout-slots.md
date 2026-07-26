# Layout Slots — 9种版式槽位

每个槽位是一套 HTML/CSS 模板，接收从 ppt-present 传入的内容数据，注入 StyleSpec CSS 变量后渲染。

**核心原则**：
- 槽位控制"怎么摆"，不控制"摆什么"（内容来自 present）
- 每个槽位有固定的信息架构，LLM 只填充内容，不发明新布局
- 所有间距、字号、颜色来自 CSS 变量，不从 HTML 内联指定

---

## 槽位索引

| # | 槽位 | slotType | 信息架构 | 适用场景 |
|---|------|----------|---------|---------|
| 1 | 封面 | `cover` | 大标题 + 副标题 + 元信息 | 开场 |
| 2 | 章节 | `chapter` | 编号 + 标题 + 简介 | 章节过渡 |
| 3 | 论点 | `argument` | 行动标题 + 支撑要点 + 可选配图 + 结论块 | 核心论述 |
| 4 | 数据 | `data` | 图表区 + 洞察图注 + 上下文 | 数据展示 |
| 5 | 对比 | `comparison` | 双栏/多列对比 + 标注 + 结论块 | 竞品/方案对比 |
| 6 | 流程 | `flow` | 步骤序列 + 连接线 + 结论块 | 流程/时间线 |
| 7 | 收尾 | `closing` | CTA + 总结 + 联系 | 结尾 |
| 8 | 陈述 | `statement` | 纯留白 + 居中大字 + 可选小注 | killer quote、大数字钩子、金句过渡 |
| 9 | 叙事 | `narrative` | 渐变排版段落（无要点列表、无图表） | 共情入口、情感过渡、故事引入 |

---

## Slot 1: Cover（封面页）

**信息架构**：
```
┌─────────────────────────────────────────┐
│                                         │
│           [大标题  size-3xl/4xl]         │
│           [副标题  size-xl]              │
│                                         │
│           [演讲者 / 日期 / Logo]         │
│                                         │
└─────────────────────────────────────────┘
```

**HTML 模板**：

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <link rel="stylesheet" href="../styles/design-system.css">
  <style>
    .cover {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
    }
    .cover-title {
      font-family: var(--font-heading);
      font-size: var(--size-3xl);
      font-weight: 700;
      color: var(--color-primary);
      line-height: 1.2;
      max-width: 70%;
      margin-bottom: var(--spacing-lg);
    }
    .cover-subtitle {
      font-size: var(--size-xl);
      color: var(--color-secondary);
      font-weight: 400;
      max-width: 60%;
      margin-bottom: var(--spacing-2xl);
    }
    .cover-meta {
      font-size: var(--size-sm);
      color: var(--color-muted);
      display: flex;
      gap: var(--spacing-lg);
    }
    .cover-meta span::before {
      content: '·';
      margin-right: var(--spacing-lg);
    }
    .cover-meta span:first-child::before {
      content: none;
    }
  </style>
</head>
<body>
  <div class="slide-container cover">
    <h1 class="cover-title">{{title}}</h1>
    {{#if subtitle}}<p class="cover-subtitle">{{subtitle}}</p>{{/if}}
    <div class="cover-meta">
      {{#if presenter}}<span>{{presenter}}</span>{{/if}}
      {{#if date}}<span>{{date}}</span>{{/if}}
    </div>
  </div>
</body>
</html>
```

**daring 适配**：
- daring ≥ 0.7：标题升级为 `--size-4xl`，副标题消失（极简封面）
- daring ≤ 0.3：增加组织/部门名称行

---

## Slot 2: Chapter（章节页）

**信息架构**：
```
┌─────────────────────────────────────────┐
│                                         │
│  [编号 02]                              │
│                                         │
│  [章节大标题]                            │
│                                         │
│  [一句话简介]                            │
│                                         │
└─────────────────────────────────────────┘
```

**HTML 模板**：

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <link rel="stylesheet" href="../styles/design-system.css">
  <style>
    .chapter {
      display: flex;
      flex-direction: column;
      justify-content: center;
      padding-left: 12%;
    }
    .chapter-number {
      font-family: var(--font-heading);
      font-size: var(--size-lg);
      color: var(--color-accent);
      font-weight: 600;
      letter-spacing: 0.1em;
      margin-bottom: var(--spacing-lg);
    }
    .chapter-title {
      font-family: var(--font-heading);
      font-size: var(--size-2xl);
      font-weight: 700;
      color: var(--color-primary);
      line-height: 1.3;
      max-width: 70%;
      margin-bottom: var(--spacing-md);
    }
    .chapter-desc {
      font-size: var(--size-md);
      color: var(--color-secondary);
      max-width: 50%;
      line-height: 1.6;
    }
  </style>
</head>
<body>
  <div class="slide-container chapter">
    <p class="chapter-number">{{chapterNumber}}</p>
    <h1 class="chapter-title">{{chapterTitle}}</h1>
    {{#if chapterDesc}}<p class="chapter-desc">{{chapterDesc}}</p>{{/if}}
  </div>
</body>
</html>
```

---

## Slot 3: Argument（论点页）

**信息架构**：
```
┌──────────────────────────────────────────────────────┐
│                                                      │
│  [行动标题 — size-2xl, 加粗, 左对齐]                  │
│                                                      │
│  ┌──────────────────┐  ┌──────────────────────────┐  │
│  │  要点 1           │  │                          │  │
│  │  要点 2           │  │   [配图 / 大数字 /       │  │
│  │  要点 3           │  │    图标]                 │  │
│  │  要点 4           │  │                          │  │
│  └──────────────────┘  └──────────────────────────┘  │
│                                                      │
│  ┃ [页面结论 takeaway — 大字+珊瑚左边框+淡暖底]       │
└──────────────────────────────────────────────────────┘
```

**HTML 模板**：

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <link rel="stylesheet" href="../styles/design-system.css">
  <style>
    .argument {
      display: flex;
      flex-direction: column;
      justify-content: center;
    }
    .argument-title {
      font-family: var(--font-heading);
      font-size: var(--size-2xl);
      font-weight: 700;
      color: var(--color-primary);
      line-height: 1.3;
      max-width: 90%;
      margin-bottom: var(--spacing-xl);
    }
    .argument-body {
      display: flex;
      gap: var(--spacing-xl);
      flex: 1;
    }
    .argument-points {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: var(--spacing-md);
      justify-content: center;
    }
    .argument-point {
      font-size: var(--size-lg);
      color: var(--color-text);
      line-height: 1.5;
      padding-left: var(--spacing-lg);
      position: relative;
    }
    .argument-point::before {
      content: '';
      position: absolute;
      left: 0;
      top: 0.6em;
      width: 6px;
      height: 6px;
      background: var(--color-accent);
      border-radius: 50%;
    }
    .argument-visual {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    /* 无配图时的单栏布局 */
    .argument.argument-single .argument-body {
      flex-direction: column;
    }
    /* 结论块紧贴底部 */
    .argument .slide-takeaway {
      margin-top: auto;
    }
  </style>
</head>
<body>
  <div class="slide-container argument {{#unless visual}}argument-single{{/unless}}">
    <h1 class="argument-title">{{actionTitle}}</h1>
    <div class="argument-body">
      <div class="argument-points">
        {{#each points}}
        <div class="argument-point">{{this}}</div>
        {{/each}}
      </div>
      {{#if visual}}
      <div class="argument-visual">
        {{visual}}
      </div>
      {{/if}}
    </div>
    {{#if takeaway}}<div class="slide-takeaway">{{takeaway}}</div>{{/if}}
  </div>
</body>
</html>
```

---

## Slot 4: Data（数据页）

**信息架构**：
```
┌──────────────────────────────────────────────────────┐
│  [行动标题]                                           │
│                                                      │
│  ┌─────────────────────────────────────────────────┐ │
│  │                                                 │ │
│  │         [图表区域 — 占 60-70% 面积]              │ │
│  │         [无网格线 / 直接标注 / 无图例]            │ │
│  │                                                 │ │
│  └─────────────────────────────────────────────────┘ │
│                                                      │
│  ┃ [图注 = 结论]  "我方定价低30%，性价比领先"         │
└──────────────────────────────────────────────────────┘
```

**HTML 模板**：

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <link rel="stylesheet" href="../styles/design-system.css">
  <style>
    .data {
      display: flex;
      flex-direction: column;
      justify-content: flex-start;
    }
    .data-title {
      font-family: var(--font-heading);
      font-size: var(--size-2xl);
      font-weight: 700;
      color: var(--color-primary);
      line-height: 1.3;
      margin-bottom: var(--spacing-lg);
    }
    .data-chart-area {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 0;
    }
    .data-chart-area svg {
      max-width: 100%;
      max-height: 100%;
    }
    /* 图注样式继承 design-system.css 的 .chart-insight */
  </style>
</head>
<body>
  <div class="slide-container data">
    <h1 class="data-title">{{actionTitle}}</h1>
    <div class="data-chart-area chart-container">
      {{chartSVG}}
    </div>
    {{#if insight}}<div class="chart-insight">{{insight}}</div>{{/if}}
    {{#if takeaway}}<div class="slide-takeaway">{{takeaway}}</div>{{/if}}
  </div>
</body>
</html>
```

**图表生成规则**（见下方强制项）：
- SVG 图表，不用 Canvas（可缩放、可读 DOM）
- 网格线 = 无
- 图例 = 无
- 数据标签 = 直接标在数据点上
- Y 轴必须从 0 开始（柱状图）
- 高亮数据系列使用 `var(--color-accent)`

---

## Slot 5: Comparison（对比页）

**信息架构**：
```
┌──────────────────────────────────────────────────────┐
│  [行动标题]                                           │
│                                                      │
│  ┌──────────────┬──────────────┬──────────────┐      │
│  │   方案 A      │   方案 B      │   方案 C      │      │
│  │  ────────    │  ────────    │  ────────    │      │
│  │  指标1: X    │  指标1: Y    │  指标1: Z    │      │
│  │  指标2: X    │  指标2: Y    │  指标2: Z    │      │
│  │  指标3: X    │  指标3: Y    │  指标3: Z    │      │
│  └──────────────┴──────────────┴──────────────┘      │
│                                                      │
│  ┃ [标注 / 结论]                                      │
│  ┃ [页面结论 takeaway — 如有，大字+珊瑚左边框]          │
└──────────────────────────────────────────────────────┘
```

**HTML 模板**：

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <link rel="stylesheet" href="../styles/design-system.css">
  <style>
    .comparison {
      display: flex;
      flex-direction: column;
      justify-content: flex-start;
    }
    .comparison-title {
      font-family: var(--font-heading);
      font-size: var(--size-2xl);
      font-weight: 700;
      color: var(--color-primary);
      line-height: 1.3;
      margin-bottom: var(--spacing-xl);
    }
    .comparison-columns {
      display: flex;
      gap: var(--spacing-lg);
      flex: 1;
      min-height: 0;
    }
    .comparison-col {
      flex: 1;
      display: flex;
      flex-direction: column;
      padding: var(--spacing-lg);
      background: var(--color-background);
      border: 1px solid var(--color-muted);
      border-radius: var(--border-radius);
    }
    .comparison-col.highlight {
      border-color: var(--color-accent);
      border-width: 2px;
      box-shadow: 0 2px 12px rgba(0,0,0,0.06);
      position: relative;
    }
    .comparison-col.highlight::before {
      content: '推荐';
      position: absolute;
      top: -12px;
      right: var(--spacing-md);
      background: var(--color-accent);
      color: #fff;
      font-size: var(--size-xs);
      padding: 2px 8px;
      border-radius: 2px;
      font-weight: 600;
    }
    .comparison-col-name {
      font-family: var(--font-heading);
      font-size: var(--size-lg);
      font-weight: 700;
      color: var(--color-primary);
      margin-bottom: var(--spacing-lg);
      padding-bottom: var(--spacing-md);
      border-bottom: 1px solid var(--color-muted);
    }
    .comparison-row {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      padding: var(--spacing-sm) 0;
      font-size: var(--size-md);
    }
    .comparison-row-label {
      color: var(--color-muted);
      font-size: var(--size-sm);
    }
    .comparison-row-value {
      font-weight: 600;
      color: var(--color-text);
    }
    .comparison-insight {
      margin-top: var(--spacing-lg);
    }
  </style>
</head>
<body>
  <div class="slide-container comparison">
    <h1 class="comparison-title">{{actionTitle}}</h1>
    <div class="comparison-columns">
      {{#each columns}}
      <div class="comparison-col {{#if highlight}}highlight{{/if}}">
        <div class="comparison-col-name">{{name}}</div>
        {{#each rows}}
        <div class="comparison-row">
          <span class="comparison-row-label">{{label}}</span>
          <span class="comparison-row-value">{{value}}</span>
        </div>
        {{/each}}
      </div>
      {{/each}}
    </div>
    {{#if insight}}<div class="chart-insight comparison-insight">{{insight}}</div>{{/if}}
    {{#if takeaway}}<div class="slide-takeaway">{{takeaway}}</div>{{/if}}
  </div>
</body>
</html>
```

---

## Slot 6: Flow（流程页）

**信息架构**：
```
┌──────────────────────────────────────────────────────┐
│  [行动标题]                                           │
│                                                      │
│  ●──────→ ●──────→ ●──────→ ●──────→ ●              │
│  步骤1     步骤2     步骤3     步骤4     步骤5         │
│  说明      说明      说明      说明      说明          │
│                                                      │
│  ┃ [页面结论 takeaway — 如有，大字+珊瑚左边框]          │
└──────────────────────────────────────────────────────┘
```

**HTML 模板**：

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <link rel="stylesheet" href="../styles/design-system.css">
  <style>
    .flow {
      display: flex;
      flex-direction: column;
      justify-content: center;
    }
    .flow-title {
      font-family: var(--font-heading);
      font-size: var(--size-2xl);
      font-weight: 700;
      color: var(--color-primary);
      line-height: 1.3;
      margin-bottom: var(--spacing-2xl);
    }
    .flow-steps {
      display: flex;
      align-items: flex-start;
      gap: 0;
      position: relative;
    }
    .flow-step {
      flex: 1;
      text-align: center;
      position: relative;
    }
    .flow-step-dot {
      width: 40px;
      height: 40px;
      border-radius: 50%;
      background: var(--color-primary);
      color: #fff;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 700;
      font-size: var(--size-lg);
      margin: 0 auto var(--spacing-md);
    }
    .flow-step.active .flow-step-dot {
      background: var(--color-accent);
    }
    .flow-step-line {
      position: absolute;
      top: 20px;
      left: 60%;
      width: 80%;
      height: 2px;
      background: var(--color-muted);
    }
    .flow-step:last-child .flow-step-line {
      display: none;
    }
    .flow-step-label {
      font-size: var(--size-lg);
      font-weight: 600;
      color: var(--color-primary);
      margin-bottom: var(--spacing-sm);
    }
    .flow-step-desc {
      font-size: var(--size-sm);
      color: var(--color-secondary);
      max-width: 85%;
      margin: 0 auto;
      line-height: 1.5;
    }
  </style>
</head>
<body>
  <div class="slide-container flow">
    <h1 class="flow-title">{{actionTitle}}</h1>
    <div class="flow-steps">
      {{#each steps}}
      <div class="flow-step {{#if active}}active{{/if}}">
        <div class="flow-step-dot">{{index}}</div>
        <div class="flow-step-line"></div>
        <div class="flow-step-label">{{label}}</div>
        {{#if desc}}<div class="flow-step-desc">{{desc}}</div>{{/if}}
      </div>
      {{/each}}
    </div>
    {{#if takeaway}}<div class="slide-takeaway">{{takeaway}}</div>{{/if}}
  </div>
</body>
</html>
```

---

## Slot 7: Closing（收尾页）

**信息架构**：
```
┌─────────────────────────────────────────┐
│                                         │
│       [总结句 — size-2xl, 粗体]          │
│                                         │
│       [行动召唤 — size-xl, accent色]     │
│                                         │
│       [联系方式 / 二维码 / 下一步]        │
│                                         │
└─────────────────────────────────────────┘
```

**HTML 模板**：

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <link rel="stylesheet" href="../styles/design-system.css">
  <style>
    .closing {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
    }
    .closing-summary {
      font-family: var(--font-heading);
      font-size: var(--size-2xl);
      font-weight: 700;
      color: var(--color-primary);
      line-height: 1.4;
      max-width: 70%;
      margin-bottom: var(--spacing-xl);
    }
    .closing-cta {
      font-size: var(--size-xl);
      color: var(--color-accent);
      font-weight: 600;
      margin-bottom: var(--spacing-2xl);
    }
    .closing-contact {
      font-size: var(--size-sm);
      color: var(--color-muted);
      display: flex;
      flex-direction: column;
      gap: var(--spacing-sm);
    }
  </style>
</head>
<body>
  <div class="slide-container closing">
    <h1 class="closing-summary">{{summary}}</h1>
    <p class="closing-cta accent-highlight">{{cta}}</p>
    {{#if contact}}
    <div class="closing-contact">
      {{#each contact}}<span>{{this}}</span>{{/each}}
    </div>
    {{/if}}
  </div>
</body>
</html>
```

---

## Slot 8: Statement（陈述页）

**信息架构**：
```
┌─────────────────────────────────────────┐
│                                         │
│                                         │
│              "                          │
│                                         │
│        [金句 / 大字 — size-3xl]          │
│                                         │
│              "                          │
│        ────────                         │
│        [可选小注 — size-md]              │
│                                         │
└─────────────────────────────────────────┘
```

**适用场景**：killer quote（金句留白页）、大数字钩子、金句过渡。

**HTML 模板**：

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <link rel="stylesheet" href="../styles/design-system.css">
  <style>
    .statement {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
    }
    .statement-mark {
      font-family: var(--font-heading);
      font-size: var(--size-4xl);
      color: var(--color-accent);
      line-height: 1;
      margin-bottom: var(--spacing-lg);
      opacity: 0.4;
    }
    .statement-text {
      font-family: var(--font-heading);
      font-size: var(--size-3xl);
      font-weight: 700;
      color: var(--color-primary);
      line-height: 1.4;
      max-width: 75%;
      margin-bottom: var(--spacing-xl);
    }
    .statement-text .accent-highlight {
      color: var(--color-accent);
    }
    .statement-text .secondary-highlight {
      color: var(--color-secondary);
    }
    .statement-divider {
      width: 60px;
      height: 2px;
      background: var(--color-border);
      margin-bottom: var(--spacing-lg);
    }
    .statement-sub {
      font-size: var(--size-md);
      color: var(--color-text-light);
      max-width: 50%;
      line-height: 1.6;
    }
  </style>
</head>
<body>
  <div class="slide-container statement">
    <div class="statement-mark">"</div>
    <p class="statement-text">{{text}}</p>
    <div class="statement-divider"></div>
    {{#if subtitle}}<p class="statement-sub">{{subtitle}}</p>{{/if}}
  </div>
</body>
</html>
```

**设计说明**：
- 纯留白居中，无要点列表、无图表，只用排版和字号层级
- 引号符号（statement-mark）用 accent 色 + 低透明度，作为视觉装饰而非内容
- 金句中可用 `.accent-highlight` 和 `.secondary-highlight` 标注关键词，支持双色叙事
- 适用于"问题→金句→方案"叙事结构中的转折页

---

## Slot 9: Narrative（叙事页）

**信息架构**：
```
┌─────────────────────────────────────────┐
│                                         │
│  [第一段 — text 色，铺垫]                │
│                                         │
│  [第二段 — text-light 色，转折]          │
│                                         │
│  [第三段 — primary 色加粗，结论/共鸣]    │
│                                         │
└─────────────────────────────────────────┘
```

**适用场景**：共情入口、情感过渡、故事引入、隐喻展开。

**HTML 模板**：

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <link rel="stylesheet" href="../styles/design-system.css">
  <style>
    .narrative {
      display: flex;
      flex-direction: column;
      justify-content: center;
      padding: var(--page-padding);
    }
    .narrative-paragraphs {
      display: flex;
      flex-direction: column;
      gap: var(--spacing-xl);
      max-width: 75%;
    }
    .narrative-para {
      font-size: var(--size-xl);
      line-height: 1.7;
      margin: 0;
    }
    .narrative-para.first {
      color: var(--color-text);
      font-weight: 400;
    }
    .narrative-para.second {
      color: var(--color-text-light);
      font-weight: 400;
    }
    .narrative-para.third {
      color: var(--color-primary);
      font-weight: 600;
    }
    .narrative-para .accent-highlight {
      color: var(--color-accent);
    }
    .narrative-para .secondary-highlight {
      color: var(--color-secondary);
    }
  </style>
</head>
<body>
  <div class="slide-container narrative">
    <div class="narrative-paragraphs">
      <p class="narrative-para first">{{para1}}</p>
      <p class="narrative-para second">{{para2}}</p>
      <p class="narrative-para third">{{para3}}</p>
    </div>
  </div>
</body>
</html>
```

**设计说明**：
- 三段渐变排版：text（正文色）→ text-light（次要色）→ primary（主色加粗）
- 视觉重量从轻到重，引导读者从背景铺垫到核心共鸣
- 无要点列表、无图表，纯文字叙事
- 适用于"焦虑→爱→算账"式的共情入口，或"现状→冲突→洞察"式的故事引入

---

## 多槽位组合（Advanced）

极少数情况下，一页可能混合两种信息类型（如"数据+对比"）。处理规则：

1. **优先选择主槽位**：根据页面主信息类型选择槽位
2. **辅信息降级为组件**：在主流位中嵌入简单组件（如数据页中的小对比表）
3. **不创造新槽位**：禁止发明 9 种之外的槽位。如果确实无法匹配，反馈给 present 要求拆分页面
