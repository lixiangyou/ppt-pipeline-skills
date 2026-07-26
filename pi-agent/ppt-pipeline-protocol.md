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
| `论点陈述` / `statement` / `金句` | 一句话主张页 | `statement` | Slot 8: Statement |
| `叙事` / `narrative` / `案例故事` | 故事/案例叙事页 | `narrative` | Slot 9: Narrative |

**规则**：
- **合法 slotType 共 9 种（规范全集）**：`cover` / `chapter` / `argument` / `data` / `comparison` / `flow` / `closing` / `statement` / `narrative`。ppt-weave、ppt-present、ppt-product 均以这 9 种为准。
- ppt-weave 输出时应直接标注 `slotType`（而非仅标注中文"内容类型"）
- 如果 weave 只标注了中文内容类型，ppt-present 按此表映射
- 表中未覆盖的类型：默认降级为 `argument`
- 跨会话交接时，`ppt-contract-check.js` 会校验全部 slotType 是否落在 9 种合法值内，非法值在源头（weave）即被拦截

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

由**第一个被调用的 skill**（通常是 ppt-anchor）创建并维护，贯穿全管线。同一 skill 同时创建 `decisions.json`（见第 7 节），将本步的人类决策落盘，供后续会话读取。

```json
{
  "projectId": "ppt-q3-review-20260722",
  "protocolVersion": "1.2",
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

## 7. 跨会话决策持久化（decisions.json）

### 7.1 为什么需要它

本管线支持「每个阶段在独立会话中执行、阶段结束即结束会话、下一阶段新开会话」的拆分式用法（见第 9 节），以节省 token。但 LLM 会话之间不共享上下文——若人类在阶段 A 做的决策（如"交互模式选 collaborative""受众是董事会""这一页不要用表格"）只存在于那次对话里，阶段 C 的新会话既读不到，又会**重新提问**或**凭空假设**，反而更费 token、更易偏航。

修复思路：把人类决策从"对话"外置为"文件"。每条决策写入 `outputs/ppt/{project-id}/decisions.json`，后续会话启动时先读它，已决策的不重问、不重议。

### 7.2 文件位置与 schema

```json
{
  "projectId": "ppt-q3-review-20260722",
  "protocolVersion": "1.2",
  "createdAt": "2026-07-22T10:30:00+08:00",
  "decisions": [
    {
      "id": "D01",
      "stage": "anchor",
      "question": "交互模式（fast / collaborative）？",
      "answer": "collaborative",
      "rationale": "用户说'重要、给领导、帮我把关'",
      "decidedAt": "2026-07-22T10:33:00+08:00",
      "source": "user"
    },
    {
      "id": "D02",
      "stage": "anchor",
      "question": "核心主张（一句话）？",
      "answer": "因为数据泄露每季度损失200万，采用混合云是下季度成本最低的风险规避方案",
      "rationale": "用户确认北极星卡片",
      "decidedAt": "2026-07-22T10:40:00+08:00",
      "source": "user"
    },
    {
      "id": "D07",
      "stage": "product",
      "question": "视觉风格配方？",
      "answer": "克制专业风（consulting）",
      "rationale": "内部正式汇报，fast 模式自动选定",
      "decidedAt": "2026-07-22T11:20:00+08:00",
      "source": "inferred"
    }
  ]
}
```

字段说明：
- `id`：决策序号 `D{nn}`，全局递增，避免重复
- `stage`：做出该决策的技能（anchor/weave/present/product/verify）
- `question`：当时被问的（或被推断的）问题
- `answer`：用户给出的答案，或被推断采用的答案
- `rationale`：为什么这么做（保留"为什么"，不只是"是什么"——这是文件外置最容易丢的部分）
- `decidedAt`：ISO 时间
- `source`：`user`（用户明确回答）| `inferred`（模型按信号推断，需用户确认）

### 7.3 写入时机（每个 skill 的责任）

每个 skill 在**做出关键决策时**追加一条到 `decisions.json`（不要覆盖历史，只 append）：

| 技能 | 必须落盘的决策 |
|------|--------------|
| ppt-anchor | 交互模式（mode）、project-id、受众画像要点、目的类型、核心主张、成功标准、约束 |
| ppt-weave | 逻辑结构选型、叙事模型、开场钩子类型、节奏方案 |
| ppt-present | 各页 slotType 确认、图表类型选择、被用户采纳/拒绝的修改方向 |
| ppt-product | 风格配方（StyleSpec recipe）、daring 值、密度级别、是否使用参照物 |
| ppt-verify | 审查深度、用户逐条采纳/跳过的 fixInstruction（记录采纳了哪条、放弃了哪条及原因） |

**推断类决策（`source: inferred`）必须显式标注**，新会话读到后知道"这是模型猜的，需要向用户确认"而非当成既定事实。

### 7.4 读取时机（会话启动）

每个 skill 在 Step 0（输入验证）阶段、做任何提问之前，**必须先读 `decisions.json`**：
1. 已记录且 `source: user` 的决策 → 直接采用，不再提问
2. 已记录但 `source: inferred` 的决策 → 向用户简短确认后采用（"上次我按XX推断选了Y，还合适吗？"），不要默默沿用
3. 完全没记录的必要信息 → 才进入正常提问流程

这样拆会话后，重复提问趋近于零，且"为什么"被保留在 `rationale` 里。

---

## 8. 契约检查（Contract Check）

### 8.1 目的

拆会话后，阶段之间只通过文件握手。若某一步产物不完整、字段非法、或协议版本错配，下游会话可能**静默误读**或**带着错误一路跑到底**。契约检查是一个 fail-fast 护栏：每一步启动前（或产物写出后）运行，把问题挡在源头。

### 8.2 脚本

位置：`tools/ppt-contract-check.js`（与 skills 同仓库，随技能分发）。

```bash
# 校验某个项目（自动定位 outputs/ppt/{project-id}）
node tools/ppt-contract-check.js --project ppt-q3-review-20260722

# 或校验整个 outputs/ppt 目录下的所有项目
node tools/ppt-contract-check.js --scan outputs/ppt
```

检查项：
- `project-id` 格式合规（`ppt-{关键词}-{YYYYMMDD}`）
- `pipeline-state.json` 存在、`protocolVersion` 已戳、字段合法（mode ∈ {fast,collaborative}、stages 状态 ∈ {pending,in_progress,done}）
- 各 `done` 阶段对应的产物文件确实存在（anchor→01-north-star.md、weave→02-storyboard.md、present→03-page-spec.json、product→index.html、verify→review-feedback.json）
- 所有 `slotType` ∈ 9 种合法值
- 各产物文件的 `meta.projectId` 与 `pipeline-state.json` 的 `projectId` 一致

输出 `PASS` / `WARN` / `FAIL` 并带退出码（FAIL 时非 0），可直接接入 CI 或人工排查。

### 8.3 LLM 自检清单（无脚本环境）

若运行环境无法执行脚本，每个 skill 在 Step 0 按以下清单口算校验（任一项不通过则先补全/报错，不进入主流程）：
1. `pipeline-state.json` 的 `projectId` 与上游产物 `meta.projectId` 一致？
2. `protocolVersion` 已写入且 ≥ 本 skill 期望的最低版本？
3. 本步依赖的上游文件存在且其 `slotType` 全部合法？
4. 本步要写入的文件路径严格为 `outputs/ppt/{project-id}/...`？

---

## 9. 跨会话启动约定（Bootstrap）

### 9.1 何时拆会话

当用户希望"每阶段独立会话、阶段结束即结束、下一阶段新开会话"以节省 token 时，按本约定执行。单会话一次跑完五阶段（fast 模式）依然完全支持，不受影响。

### 9.2 最小启动提示（每个新会话）

新会话只需三样东西，**不需要重贴任何历史对话**：

```
运行 ppt-{skill}（版本 ≥ 本管线 protocolVersion 1.2）。
project-id：{project-id}
目标：{本步要做什么，一句话}
请先读 ../ppt-pipeline-protocol.md、outputs/ppt/{project-id}/pipeline-state.json、
outputs/ppt/{project-id}/decisions.json 与上游产物，按协议执行本步。
已记录在 decisions.json 中的决策不要再问；仅在缺失或标记为 inferred 时向用户确认。
```

### 9.3 启动后铁律

1. **先读三件套**：协议 + `pipeline-state.json` + `decisions.json`，再决定问什么。
2. **不重议已定决策**：`decisions.json` 里 `source: user` 的条目是既定事实。
3. **只在稳定 checkpoint 结束会话**：本步产物已落盘且通过契约检查（或自检清单）后再结束；绝不在讨论中途切断。
4. **写下本步新决策**：结束前把本步产生的人类决策 append 进 `decisions.json`，并把 `pipeline-state.json` 中本阶段 `status` 置为 `done`。

### 9.4 orchestrator / 人工驱动

- **人工驱动**：用户只需复制 `project-id` + 选下一个 skill，即可新开会话。
- **编排器驱动**：编排器读 `pipeline-state.json` 的 `stages` 决定下一步，并在每步之间调用契约检查；`⏸ GATE` 标记仍用于 `collaborative` 模式的停顿（见第 6 节）。

---

## 10. 使用说明

### 对于 Skill 开发者

各 PPT skill 的 SKILL.md 应引用本协议：
```
> 管线协议：`../ppt-pipeline-protocol.md`（与本 skill 同处于 skills 根目录，即与 ppt-* 子技能同级）
> 若按相对路径找不到，请在 skills 根目录中查找名为 `ppt-pipeline-protocol.md` 的文件。
> 统一 project-id 约定、文件命名、slotType 映射、交接数据格式均见该文件。
```

### 对于 LLM 执行者

在执行任何 PPT skill 时：
1. **先读 `pipeline-state.json` 确定 `mode`**（见第 6 节交互模式协议）。若不存在，按"跳级进入"处理并新建 `fast` 状态文件
2. **读 `decisions.json`**（见第 7 节）：已记录且 `source: user` 的决策直接采用、绝不重问；`source: inferred` 的向用户简短确认；缺失的才进入正常提问
3. 校验 `protocolVersion`（见第 8 节契约检查）：当前 skill 期望的最低协议版本应满足，否则提示用户升级技能
4. 然后根据 `mode` 决定本阶段是否在产出后发 `⏸ GATE` 并 STOP（collaborative），还是直接放行（fast）
5. 确定 `project-id`（从上游文件或 state 文件读取，或自行生成），并写入本步产物 `meta.projectId`
6. 写入输出文件时使用约定路径 `outputs/ppt/{project-id}/`
7. 内容类型 → slotType 严格按映射表转换（9 种合法值），不确定的降级为 `argument`
8. 本步结束前，把产生的人类决策 append 进 `decisions.json`，并把 `pipeline-state.json` 中本阶段 `status` 置为 `done`
9. （可选）运行 `tools/ppt-contract-check.js --project {project-id}` 做交接校验，FAIL 则先修复再结束会话

---

## 修订记录

| 版本 | 日期 | 变更 |
|------|------|------|
| 1.0 | 2026-07-22 | 初始版本：project-id、文件命名、slotType 映射、数据协议、StyleSpec 持久化、verify→product 反馈结构 |
| 1.1 | 2026-07-23 | 新增第 6 节「交互模式协议」：fast/collaborative 双模式、pipeline-state.json 状态机、⏸ GATE 闸门契约，修复"中间确认被编排器跳过"问题 |
| 1.2 | 2026-07-26 | 跨会话拆分支持：新增第 7 节 `decisions.json` 决策持久化（防重复提问/丢"为什么"）、第 8 节契约检查（fail-fast 护栏）、第 9 节跨会话启动约定（Bootstrap）；slotType 规范统一为 9 种（补 statement/narrative）；pipeline-state.json 加 `protocolVersion`；协议引用改为相对路径 `../ppt-pipeline-protocol.md`，WorkBuddy 与 pi agent 副本一致 |
