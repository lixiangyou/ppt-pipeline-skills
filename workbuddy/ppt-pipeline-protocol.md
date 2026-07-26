# PPT Pipeline Protocol — 五阶段共享协议

所有 PPT skill 的共享基础设施。定义统一的约定、数据格式和交接协议，确保管线无缝衔接。

---

## 1. Project ID 约定

**每个 PPT 项目分配唯一 `project-id`，贯穿全管线。**

```
格式: ppt-{主题关键词}-{YYYYMMDD}
示例: ppt-q3-review-20260722
```

**生成规则**：
- 由**第一个被调用的 skill** 生成（通常是 ppt-anchor 或 ppt-weave）
- 如用户跳级进入（直接从 ppt-product 开始），则由当前 skill 生成
- project-id 写入每阶段输出文件的 `meta.projectId` 字段
- 下游 skill 读取上游文件时，先检查 `projectId` 是否一致；如不一致，以最新读取的为准

---

## 2. 统一文件命名

### 输出目录结构

```
outputs/ppt/{project-id}/
├── pipeline-state.json          ← 管线状态机（模式 + 各阶段闸门记录）
├── 01-north-star.md              ← ppt-anchor 产出
├── 02-storyboard.md              ← ppt-weave 产出
├── 03-page-spec.json             ← ppt-present 产出
├── index.html                    ← ppt-product 产出（放映器）
├── slides/                       ← ppt-product 产出
│   ├── slide-01.html
│   ├── slide-02.html
│   └── ...
├── styles/
│   └── design-system.css
├── spec.json                     ← StyleSpec 冻结快照
├── review-audience.md            ← ppt-verify 产出（受众审查报告）
└── review-expert.md              ← ppt-verify 产出（专家审查报告）
```

### 各 Skill 的输入/输出

| Skill | 输入文件 | 输出文件 |
|-------|---------|---------|
| ppt-anchor | 用户对话 | `outputs/ppt/{project-id}/01-north-star.md` |
| ppt-weave | `01-north-star.md` | `outputs/ppt/{project-id}/02-storyboard.md` |
| ppt-present | `02-storyboard.md` | `outputs/ppt/{project-id}/03-page-spec.json` |
| ppt-product | `03-page-spec.json` | `outputs/ppt/{project-id}/index.html` + slides/ + spec.json |
| ppt-verify | `index.html` + `03-page-spec.json` | `outputs/ppt/{project-id}/review-audience.md` + `review-expert.md` |

> 注：下游 skill 如果找不到上游文件，应主动询问用户或快速补全（见各 skill 的"跳级进入"处理）。

---

## 3. SlotType 映射表

**这是全管线最重要的映射关系。** ppt-weave 输出"内容类型"，ppt-present 和 ppt-product 使用"槽位类型"。统一映射如下：

| weave 内容类型（分镜脚本） | 语义 | slotType | 对应槽位 |
|---|---|---|---|
| `封面` / `cover` | 开场页 | `cover` | Slot 1: Cover |
| `章节` / `章节过渡` / `chapter` | 章节切分 | `chapter` | Slot 2: Chapter |
| `论点` / `概念` / `argument` | 核心论述 | `argument` | Slot 3: Argument |
| `数据` / `data` | 数据展示 | `data` | Slot 4: Data |
| `对比` / `comparison` | 对比分析 | `comparison` | Slot 5: Comparison |
| `流程` / `时间线` / `flow` | 流程步骤 | `flow` | Slot 6: Flow |
| `收尾` / `行动` / `closing` | 结尾 CTA | `closing` | Slot 7: Closing |
| `故事` / `案例` / `story` | 叙事案例 | `argument` | 降级为论点页（配图版） |
| `过渡` / `transition` | 情绪/节奏切换 | `chapter` | 降级为章节页 |
| `目录` / `agenda` | 内容导航 | `argument` | 降级为论点页（列表版） |

**规则**：
- ppt-weave 输出时应直接标注 `slotType`（而非仅标注中文"内容类型"）
- 如果 weave 只标注了中文内容类型，ppt-present 按此表映射
- 表中未覆盖的类型：默认降级为 `argument`

---

## 4. 交接数据协议

### ppt-present → ppt-product 最小接口

```json
{
  "meta": {
    "projectId": "ppt-q3-review-20260722",
    "title": "2026 Q3 业务回顾",
    "totalPages": 12,
    "audience": "公司管理层",
    "occasion": "季度经营分析会",
    "coreClaim": "Q3 营收增长 30%，新业务线跑通 PMF"
  },
  "pages": [
    {
      "index": 1,
      "slotType": "cover",
      "title": "2026 Q3 业务回顾",
      "subtitle": "增长与效率的双重验证",
      "presenter": "张三",
      "date": "2026-07-22"
    },
    {
      "index": 5,
      "slotType": "data",
      "actionTitle": "新业务线月度营收连续 6 个月增长",
      "visual": {
        "type": "bar_chart",
        "data": [
          {"label": "1月", "value": 120, "highlight": false},
          {"label": "2月", "value": 180, "highlight": false},
          {"label": "3月", "value": 250, "highlight": false},
          {"label": "4月", "value": 340, "highlight": false},
          {"label": "5月", "value": 480, "highlight": false},
          {"label": "6月", "value": 620, "highlight": true}
        ],
        "insight": "6 月营收突破 600 万，累计增长 417%",
        "unit": "万元"
      },
      "supportingPoints": [
        "客单价从 800 提升至 2,400 元",
        "复购率稳定在 45% 以上"
      ]
    }
  ]
}
```

### ppt-product → ppt-verify 输入

verify 读取两样东西：
1. `outputs/ppt/{project-id}/index.html` + slides/ — 渲染结果（受众实际看到的东西）
2. `outputs/ppt/{project-id}/03-page-spec.json` — 内容规格（用于核对内容准确性）

### ppt-verify → ppt-product 反馈结构

verify 产出的审查报告（review-audience.md / review-expert.md）中，每条建议附带 **结构化修复指令**，供 product 直接解析执行：

```json
{
  "reviewId": "rv-20260722-001",
  "sourceView": "expert",
  "findings": [
    {
      "id": "F01",
      "pageIndex": 5,
      "priority": "must_fix",
      "category": "visual",
      "pio": {
        "problem": "图表使用了默认网格线和图例",
        "impact": "视觉噪音大，核心数据不突出",
        "options": [
          {"id": "A", "action": "移除网格线和图例，直接标注数据点", "pros": ["清晰直观"], "cons": []},
          {"id": "B", "action": "不改", "pros": ["无需操作"], "cons": ["图表可读性差"]}
        ]
      },
      "fixInstruction": {
        "type": "re_render_page",
        "target": "slide-05.html",
        "changes": {
          "chartConfig": {
            "gridLines": false,
            "legend": false,
            "directLabels": true
          }
        }
      }
    },
    {
      "id": "F02",
      "pageIndex": 8,
      "priority": "suggest",
      "category": "narrative",
      "pio": { "...省略..." },
      "fixInstruction": {
        "type": "rewrite_title",
        "target": "page-08.actionTitle",
        "newTitle": "三大业务线中仅新业务实现正向增长",
        "reason": "原标题'业务线表现分析'是标签而非观点"
      }
    }
  ]
}
```

**fixInstruction 类型**：

| type | 目标 | 含义 |
|------|------|------|
| `re_render_page` | 单页 HTML | 修改渲染参数后重新生成该页 |
| `rewrite_title` | page.actionTitle | 改写行动标题 |
| `restructure_page` | 单页规格 | 重新选择 slotType 或调整信息架构 |
| `reorder_pages` | 页码数组 | 调整页面顺序 |
| `split_page` | 单页 | 将一页拆为两页 |
| `merge_pages` | 两页 → 一页 | 合并相邻页面 |
| `add_page` | 插入位置 | 新增一页 |
| `delete_page` | 页码 | 删除一页 |

---

## 5. StyleSpec 持久化

ppt-product 在 Stage 2 全篇渲染完成后，将 StyleSpec 保存为 `spec.json`：

```json
{
  "projectId": "ppt-q3-review-20260722",
  "frozenAt": "2026-07-22T10:30:00+08:00",
  "recipe": "consulting",
  "daring": 0.5,
  "fonts": {
    "heading": "PingFang SC",
    "body": "PingFang SC"
  },
  "colors": {
    "primary": "#1A1A2E",
    "secondary": "#4A4A6A",
    "accent": "#E94560",
    "background": "#FFFFFF",
    "text": "#2D3436",
    "muted": "#B2BEC3"
  },
  "scale": { "ratio": 1.25, "base": 16 },
  "spacing": { "unit": 8, "pagePadding": 80 },
  "graphics": { "language": "geometric", "iconStyle": "line" },
  "density": { "level": "medium", "maxBodyCharsPerPage": 240 },
  "animation": { "enabled": false, "mode": "reveal" }
}
```

**用途**：
- 下次用户说"帮我加一页"，product 可读取 spec.json 直接渲染，无需重新走 Stage 1 风格协商
- verify 审查时可对照 spec.json 检查风格一致性
- 跨 session 的用户画像积累（未来）的原始数据源

---

## 6. 交互模式协议（Interaction Mode Protocol）

### 6.1 为什么需要它

每个子 skill 内部都写了"确认后进入下一步"的确认环节，但这些都是**散文式的软约束**：
当某个编排器（如 pi agent、或一次性跑完五阶段的 runner）把五个 skill 串成一次连续执行时，
LLM 会把中间的"确认"当成流程里一个可跳过的步骤，直接批量推进——于是只有**第一个以"提问"为天职的
skill（anchor）**真正停顿，下游 weave / present / product / verify 都"直接生成了"。

根因：**确认闸门没有与执行环境解耦，也没有被显式化、状态化**。

修复思路：
> 把"是否停顿确认"从"skill 内部的建议"升级为"由共享状态驱动的硬契约"。
> 每个 skill 启动时先读 `pipeline-state.json` 里的 `mode`，再决定自己要不要停顿。
> 这样无论由谁编排（WorkBuddy / pi agent / 单个 runner），闸门行为都一致。

### 6.2 两种模式

| 模式 | 触发 | 行为 | 适用 |
|------|------|------|------|
| `fast`（一通到底） | 用户急/想法已清晰/想先看成品 | 入口只问**少量关键问题**（受众·目的·核心主张，约 3 题），之后五阶段**全自动连跑**，只在最后交付成品+审查 | 快速出稿、内部非正式、已有清晰思路 |
| `collaborative`（逐段确认） | 高 stakes/想参与每步/陌生主题 | 入口同样问关键问题，但**每个阶段产出后都停下来**，让用户确认/调整再进入下一阶段 | 正式提案、对外汇报、需要精雕细琢 |

**两种模式的共同起点**：入口都会收集「受众 / 目的 / 核心主张」三个最小必要信息（缺口用推断+标注补齐）。
差异只在"中间是否停顿"。

**默认推荐**：用户未明确选择时，按场景推断——
- 提到"赶时间/别问/先出个东西/随便弄"→ `fast`
- 提到"重要/给领导/对外的/帮我把关/我们一步步来"→ `collaborative`
- 实在判断不出 → 问一句"快速出稿（一通到底）还是逐步确认？"再定

### 6.3 共享状态文件：pipeline-state.json

由**第一个被调用的 skill**（通常是 ppt-anchor）创建并维护，贯穿全管线。

```json
{
  "projectId": "ppt-q3-review-20260722",
  "mode": "fast | collaborative",
  "createdAt": "2026-07-22T10:30:00+08:00",
  "stages": {
    "anchor":   { "status": "done",      "confirmedAt": "2026-07-22T10:35:00+08:00" },
    "weave":    { "status": "pending" },
    "present":  { "status": "pending" },
    "product":  { "status": "pending" },
    "verify":   { "status": "pending" }
  }
}
```

- `mode` 一旦选定，**全管线不可中途更改**（除非用户显式要求"后面别问我了/还是让我确认吧"）。
- 下游 skill 启动时：先读此文件拿 `mode`；若文件不存在，视为"跳级进入"，按本 skill 的"跳级进入"规则处理（并新建一个 `fast` 状态的 state 文件，因为跳级通常意味着用户想快进）。

### 6.4 闸门契约（GATE Contract）

每个 skill 在写完自己的产出文件后，执行如下判断：

```
读取 pipeline-state.json 的 mode
IF mode == "collaborative":
    输出 ⏸ GATE 提示，展示本阶段交付物摘要，
    明确写"回复'继续/确认/通过'进入下一阶段，或告诉我修改点"，
    然后 STOP —— 不调用下一阶段、不自动推进。
ELSE (fast):
    更新 pipeline-state.json 中本阶段 status=done，
    直接调用/进入下一阶段（或输出"阶段X完成，继续…"由编排器衔接）。
```

**GATE 提示的统一格式**（collaborative 模式专用）：

```
⏸ 阶段闸门：[weave 分镜] 已完成
────────────────────────
（本阶段交付物要点，3-5 行）
────────────────────────
回复「继续」进入 [present 内容呈现]；
或告诉我哪里要调整（具体到页码/字段）。
```

这个明确的 `⏸ GATE` 标记 + `STOP` 指令，是让任何 LLM 编排器都能识别"此处该等用户"的关键。
软性的"确认后进入"会被跳过，`⏸ GATE` + "然后 STOP" 不会被跳过。

### 6.5 各 skill 的对接点（速查）

| Skill | 入口动作 | fast 行为 | collaborative 行为 |
|-------|---------|-----------|-------------------|
| ppt-anchor | 若 state 无 mode → 问模式 + 关键 3 题；写 state | 三轴快速收敛，一次确认后直接产 01 并放行 | 完整漏斗 + 每轴卡片确认 + 审查确认 |
| ppt-weave | 读 state.mode | 跳过"确认结构/叙事"等中间门，直接出 02 | 每步产出后发 ⏸ GATE，等确认 |
| ppt-present | 读 state.mode | 一次性起草全部页规格，跳过三轮收敛的等待 | 每轮（Round）后发 ⏸ GATE，等标记 |
| ppt-product | 读 state.mode | Stage1 给 1 个默认方向即冻结，全篇直出 | Stage1 风格方向需用户选；Stage5 每轮探针后等确认 |
| ppt-verify | 读 state.mode | 跑完直接给报告（用户自行采纳） | 每轮审查后发 ⏸ GATE，等逐条决策 |

> 注意：每个 skill 已有的"快速模式"段落**作废**，统一改为读取 `pipeline-state.json` 的 `mode`。
> 这样五个 skill 的模式是联动的，而不是各自为政。

---

## 7. 使用说明

### 对于 Skill 开发者

各 PPT skill 的 SKILL.md 应引用本协议：
```
> 管线协议：`~/.workbuddy/skills/ppt-pipeline-protocol.md`
> 统一 project-id 约定、文件命名、slotType 映射、交接数据格式均见该文件。
```

### 对于 LLM 执行者

在执行任何 PPT skill 时：
1. **先读 `pipeline-state.json` 确定 `mode`**（见第 6 节交互模式协议）。若不存在，按"跳级进入"处理并新建 `fast` 状态文件
2. 然后根据 `mode` 决定本阶段是否在产出后发 `⏸ GATE` 并 STOP（collaborative），还是直接放行（fast）
3. 确定 `project-id`（从上游文件或 state 文件读取，或自行生成）
4. 写入输出文件时使用约定路径 `outputs/ppt/{project-id}/`
5. 内容类型 → slotType 严格按映射表转换，不确定的降级为 `argument`
6. 产出的结构化数据需包含 `meta.projectId` 字段

---

## 修订记录

| 版本 | 日期 | 变更 |
|------|------|------|
| 1.0 | 2026-07-22 | 初始版本：project-id、文件命名、slotType 映射、数据协议、StyleSpec 持久化、verify→product 反馈结构 |
| 1.1 | 2026-07-23 | 新增第 6 节「交互模式协议」：fast/collaborative 双模式、pipeline-state.json 状态机、⏸ GATE 闸门契约，修复"中间确认被编排器跳过"问题 |
