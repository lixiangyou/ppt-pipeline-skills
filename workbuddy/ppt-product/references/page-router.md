# PageRouter — 页面路由规则

PageRouter 是 Layer 2 的核心：输入 ppt-present 产生的每页规格，输出对应的版式槽位和原子组件选择。它是**纯确定性规则**，无创意、无随机、无 LLM 判断空间。

## 核心原则

1. **present 已经决定了 slotType**：present 的输出中每页带 `slotType` 字段，PageRouter 做 1:1 映射
2. **只做映射，不做判断**：PageRouter 不重新评估"这页该用什么槽位"
3. **辅组件由内容驱动**：槽位确定后，辅组件（图表类型、高亮标注、callout）由 present 提供的数据直接决定

## 槽位映射表（1:1）

```
present 输出 slotType     →  PageRouter 选择槽位
───────────────────────────────────────────────────
"cover"                  →  Slot 1: Cover
"chapter"                →  Slot 2: Chapter
"argument"               →  Slot 3: Argument
"data"                   →  Slot 4: Data
"comparison"             →  Slot 5: Comparison
"flow"                   →  Slot 6: Flow
"closing"                →  Slot 7: Closing
"statement"              →  Slot 8: Statement
"narrative"              →  Slot 9: Narrative
```

## 输入格式

ppt-present 的每页输出必须包含以下字段：

```json
{
  "index": 5,
  "slotType": "data",
  "actionTitle": "我方性价比领先竞品 15%",
  "visual": {
    "type": "bar_chart",
    "data": [...],
    "insight": "..."
  },
  "supportingPoints": ["...", "...", "..."],
  "annotations": [...]
}
```

## 槽位无关的特殊决策

以下内容不由槽位决定，由内容结构决定：

| 决策项 | 决策规则 | 来源 |
|--------|---------|------|
| 图表类型 | 已由 present 选定（`visual.type`） | present |
| 图表配色 | chartPalette 前 3 色用于常规，第 4 色用于高亮 | StyleSpec |
| 强调标记 | `highlight: true` 的数据点使用 accent 色 | present 数据 |
| 图注 | `insight` 字段必填，渲染为 `.chart-insight` | present 数据 |
| 动画 | 启用时仅 `reveal` 模式 | StyleSpec.animation |
| 页码 | 自动渲染右下角 `PAGE / TOTAL` | 全局规则 |

## 渲染流程

```
for each page in present_output.pages:
    1. 读取 page.slotType
    2. 查表获取对应槽位 HTML 模板
    3. 注入 StyleSpec → CSS 变量（替换 design-system.css 中的 :root 变量值）
    4. 将 page 的内容数据填入模板变量（{{title}}, {{points}}, ...）
    5. 应用 CSS 硬约束（不可违反的规则已在 design-system.css 中写死）
    6. 渲染为 slides/slide-{page.index}.html
```

## 错误处理

| 错误情况 | 处理方式 |
|---------|---------|
| slotType 不在 9 种之列 | 默认降级为 `argument` 槽位 |
| 缺少 actionTitle | 用页面标题或留空，但断言校验会标记 |
| 数据页缺少 insight | 渲染时在图表下方留空图注区，断言校验会标记 |
| 要点数超过 density.maxBulletPoints | 截断到上限，在断言报告中警告 |

## 渲染产物

```
outputs/ppt/{ppt-title}/
├── index.html                 # 翻页放映器
├── slides/
│   ├── slide-01.html          # 封面
│   ├── slide-02.html          # 内容页
│   └── ...
├── styles/
│   └── design-system.css      # 从 template 复制 + 注入 StyleSpec
└── spec.json                  # 冻结的 StyleSpec（供后续修改参考）
```
