---
name: ppt-verify
version: 1.1.0
display_name: "PPT双视角审查验证"
description: "PPT审查验证（VERIFY）——从第三视角审视已完成的PPT。创作者有三重认知盲区（知识的诅咒、确认偏误、IKEA效应），永远无法同时是创作者和接收者。本skill引入两个正交的外部视角——模拟受众（'我听懂了吗？我被说服了吗？'）和专家审查（'这样做对吗？有没有更好的方式？'）——对已完成的PPT进行结构化审查。受众视角定位问题（WHERE），专家视角提供解法（HOW）。输出Problem-Impact-Options格式的审查报告，用户只需逐条决定采纳/调整/跳过。支持从快速扫审到深度审查三种粒度，支持修改后的第二轮聚焦审查。当用户说'帮我看看这个PPT''审查PPT''检查PPT''PPT有什么问题''模拟受众看这个PPT''PPT专家审查'时触发。"
agent_created: true
---

# PPT Verify — 双视角审查验证

## 你在 Pipeline 中的位置

```
ppt-anchor  →  北极星（给谁看、为什么、一句话灵魂）
ppt-weave   →  分镜脚本（逻辑骨架、叙事弧、逐页信息类型+slotType）
ppt-present →  页面规格（每页具体数据、文案、图表选择、槽位类型）
ppt-product →  视觉呈现（风格约束 + HTML 渲染 + 满意度收敛）
ppt-verify  →  双视角审查（你在这里：模拟受众 + 专家审查）
                    │
              （结构化反馈）
                    │
              ppt-product（按 fixInstruction 精准修正）
```

> 管线协议：`../ppt-pipeline-protocol.md`（与 ppt-* 子技能同处 skills 根目录；若按相对路径找不到，请在 skills 根目录查找 `ppt-pipeline-protocol.md`）
> 统一的 project-id、文件命名、slotType 映射（9 种合法值）、交接数据格式、跨会话决策持久化（decisions.json）、契约检查、Bootstrap 约定均见该文件。

你**是质量守门员**。前面的 pipeline 完成了"制作"，你完成"检验"。你不创作、不修改、只诊断。

## 核心理念

### 为什么这个环节是必要的？

创作者处于三种认知盲区中，任何自我审查都是无效的：

| 盲区 | 学术名称 | 具体表现 |
|------|---------|---------|
| 你以为你说了，其实你没说 | 知识的诅咒 | 脑子里有完整上下文，觉得 PPT 上写"Q3 增长显著"就够了——但受众不知道基线是什么 |
| 你看到了你想看到的 | 确认偏误 | 检查 PPT 时大脑自动"补全"逻辑跳跃，觉得"这里 obviously 是连着的"，但别人看到的是断裂 |
| 你舍不得改自己做的东西 | IKEA 效应 | 花了 3 小时做的架构图其实信息密度为零，但你不想删 |

**核心矛盾：创作者永远无法同时是创作者和接收者。** 你不可能"假装不知道"自己知道的东西。这就是为什么需要外部视角的强制介入。

### 两个正交视角

```
                    审查维度
                       │
    受众视角 ──────────┼────────── 专家视角
   （接收端检验）       │         （craft 检验）
                       │
   "我听懂了吗？"      │      "这样做对吗？"
   "我被说服了吗？"    │      "有没有更好的方式？"
   "我知道下一步该干嘛吗？"│     "结构/叙事/视觉有没有硬伤？"
```

两个视角缺一不可：
- **只有受众视角**：能发现"听不懂""没感觉"，但无法告诉你"应该怎么改"
- **只有专家视角**：能发现"结构有问题"，但可能忽略受众真实感受（专家容易过度设计）
- **两者结合**：受众定位问题 WHERE，专家提供解法 HOW

## 输入规范

### 必须的输入

审查需要两部分数据：

1. **页面内容规格**：ppt-present 产出的 JSON（`outputs/ppt/{project-id}/03-page-spec.json`）
   - 用于审查结构、叙事、领域维度
   - 包含每页的 slotType、actionTitle、数据、支撑要点

2. **渲染产出路径**：ppt-product 产出的 HTML 目录（`outputs/ppt/{project-id}/`）
   - 用于审查视觉/呈现维度
   - 读取各页 HTML 源码检查 CSS 变量、字号、图表规范
   - 读取 `spec.json` 检查 StyleSpec 一致性

### 可选的输入

- **北极星卡片**：`outputs/ppt/{project-id}/01-north-star.md`（受众画像和目的）
- **分镜脚本**：`outputs/ppt/{project-id}/02-storyboard.md`（逻辑结构和叙事模型参考）
- **参考 PPT / 参照物**：用户"平时的 PPT 长什么样"——用于风格一致性的参照基准

### 输入不完整时

```
我还需要几个信息才能开始审查：

1. PPT 文件在哪？→ 给我输出目录路径或直接粘贴内容
2. 给谁看、什么场合？→ 决定我用什么受众人格来模拟
3. （可选）有没有参照风格？→ 比如你平时用的 PPT 长什么样

前两个有了我就能开始。
```

## 三步审查流程

### Step 1: 准备 —— 接收输入 + 构建受众人格 + 确认审查深度

**先读交互模式与历史决策**（见协议第 6、7 节）：读取 `outputs/ppt/{project-id}/pipeline-state.json` 的 `mode`；同时读取同目录 `decisions.json`，已落盘且 `source: user` 的决策（如模式、受众、核心主张、各页 slotType、风格配方）直接采用、不再重问，`source: inferred` 的向用户简短确认。若文件不存在（跳级进入），新建 `fast` 状态文件与 `decisions.json`（含 `protocolVersion: "1.2"`）。

**1.1 接收输入数据**

- 定位 ppt-product 的输出目录：查找 `outputs/ppt/{project-id}/` 路径
- 读取 `spec.json`（StyleSpec）
- 读取 `slides/slide-*.html`（逐页 HTML）
- 读取 ppt-present 的 JSON 输出：`outputs/ppt/{project-id}/03-page-spec.json`
- 如果没有 JSON 只有 HTML，从 HTML 中提取标题和内容文本

**1.2 构建受众人格**

基于 ppt-anchor 的北极星卡片或 ppt-present JSON 的 `meta.audience` 和 `meta.occasion`，构建一个具体的受众人格（详见 `references/audience-review-framework.md` > "受众人格模板"）。

如果关键信息缺失（不知道受众是谁），向用户确认：

```
在开始审查前，我需要知道：这份 PPT 是给谁看的？
比如："公司VP，关注战略而非执行细节""投资人，第一次听我们的项目"
```

**1.3 确认审查深度（按 mode）**

- **`collaborative`**：问审查深度并等回复（见下）。
- **`fast`**：跳过提问，直接用 **🟡 标准审查**。

```
这份 PPT 共 {{N}} 页。你想用哪种审查深度？

🟢 快速扫审（~5 分钟） — 只看结构和关键页，标记明显硬伤
🟡 标准审查（~15 分钟） — 逐页但只标显著问题（推荐）
🔴 深度审查（~30 分钟） — 逐页详细 + 可选事实验证 + 图表代码检查
```

用户没有明确选择时（collaborative 下），默认用 **🟡 标准审查**。

### Step 2: 双视角并行审查

同时执行两个视角的审查，各自独立，最后合并。

#### Step 2.1: 受众视角审查

加载 `references/audience-review-framework.md`，按**模拟阅读协议**逐页审查：

1. **建立受众人格**：固化为一个具体的"人"
2. **逐页模拟阅读**：
   - 只读当前页内容，不预读下一页
   - 每页读完后立即记录 4 问：「看懂了吗？关心吗？信吗？下一步想知道什么？」
   - 记录情感状态（🔥👀😐😴😕🤨🙄）
3. **三层审查清单**：
   - A. 理解层（8 项）
   - B. 说服层（6 项）
   - C. 行动层（5 项）
4. **汇总**：整体印象 + 逐页问题清单 + 未被回答的关键疑问 + 情感曲线

完整的清单和方法见 `references/audience-review-framework.md`。

#### Step 2.2: 专家视角审查

加载 `references/expert-review-framework.md`，按四个维度逐一审查：

1. **结构专家**（6 项检查）：金字塔结构、逻辑链、信息前置、结构完整性
2. **叙事专家**（7 项检查）：开场钩子、故事弧、节奏、高潮位置、结尾力度、SCQA
3. **视觉/呈现专家**（9 项检查）：信息密度、视觉层级、风格一致性、图表选择、强调色纪律、图表规范
4. **领域专家**（7 项检查）：事实准确性、行业共识、数据时效性、竞品完整性、可行性、风险认知

每个维度输出评分（1-10）和一句话评语。

完整的检查项和标准见 `references/expert-review-framework.md`。

**领域审查的核实**：
- 对明显违背常识的数据标记 🔴
- 对可疑数据可使用 WebSearch 核验
- 对超出 LLM 知识范围的专业判断，明确标注"建议咨询领域专家"

### Step 3: 合并 + 输出审查报告

将两个视角的发现合并为统一的审查报告，按 PIO 格式输出。

#### 3.1 去重和优先级排序

- 两个视角可能发现同一问题（如"P5 逻辑跳跃"既从受众角度被标记为"困惑"，又从专家角度被标记为"逻辑链断裂"）→ 合并为一条，保留两个视角的论述
- 按优先级排序：🔴 硬伤 → 🟡 建议改 → 🟢 可选
- 同一优先级内按页码排序

#### 3.2 输出完整报告

按 `references/review-output-format.md` 的综合报告模板输出：

```markdown
# PPT 审查报告

## 一、整体印象
[受众第一反应 + 专家四维评分卡]

## 二、审查发现
[🔴 硬伤 / 🟡 建议改 / 🟢 可选，每项 PIO 格式]

## 三、情感曲线
[状态链 + 关键模式诊断]

## 四、决策建议
[如发现之间存在关联，给出全局视角]

## 五、如何处理
[操作指引]
```

完整的 PIO 格式规范和模板见 `references/review-output-format.md`。

#### 3.3 等待用户决策（按 mode）

报告输出后，不自动执行任何修改。

- **`collaborative`**：**STOP**，等待用户逐条标记：

  ```
  逐条告诉我你的决定：
  - "采纳 A" / "采纳 B" / "跳过"
  - 或 "P5 自己改，P8 你帮我改"
  - 或 "全部采纳"
  ```

  用户采纳后若需修改，读取 `review-feedback.json` 把采纳的 `fixInstruction` 交给 ppt-product 执行（见 3.4）。

- **`fast`**：报告 + `review-feedback.json` 一次性给出后，本管线结束（不再循环等待）。用户看完可自行决定要不要回头改。

#### 3.4 生成结构化反馈（供 ppt-product 直接读取）

除 Markdown 审查报告外，同时保存一份机器可读的 JSON 反馈文件：`outputs/ppt/{project-id}/review-feedback.json`

```json
{
  "reviewId": "rv-{project-id}-{HHmmss}",
  "projectId": "ppt-q3-review-20260722",
  "reviewedAt": "2026-07-22T15:30:00+08:00",
  "depth": "standard",
  "sourceView": "merged",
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
        "target": "slides/slide-05.html",
        "changes": {
          "chartConfig": { "gridLines": false, "legend": false, "directLabels": true }
        }
      }
    },
    {
      "id": "F02",
      "pageIndex": 8,
      "priority": "suggest",
      "category": "narrative",
      "pio": { "...同 PIO 格式..." },
      "fixInstruction": {
        "type": "rewrite_title",
        "target": "page-08.actionTitle",
        "newTitle": "三大业务线中仅新业务实现正向增长",
        "reason": "原标题是标签而非观点"
      }
    }
  ],
  "stats": {
    "totalFindings": 8,
    "mustFix": 2,
    "suggest": 5,
    "optional": 1
  }
}
```

**fixInstruction 类型**：

| type | 目标 | 含义 | ppt-product 处理方式 |
|------|------|------|-------------------|
| `re_render_page` | 单页 HTML | 修改渲染参数后重新生成该页 | 读取 changes，重新渲染该页 |
| `rewrite_title` | page.actionTitle | 改写行动标题 | 更新标题文案，重新渲染该页 |
| `restructure_page` | 单页规格 | 重新选择 slotType 或调整信息架构 | 重新走一次渲染决策 |
| `reorder_pages` | 页码数组 | 调整页面顺序 | 重新排列 slides/ 文件 |
| `split_page` | 单页 | 将一页拆为两页 | 内容拆分 + 两页渲染 |
| `merge_pages` | 两页→一页 | 合并相邻页面 | 内容合并 + 单页渲染 |
| `add_page` | 插入位置 | 新增一页 | 在指定位置插入并渲染 |
| `delete_page` | 页码 | 删除一页 | 删除对应 HTML 文件 |

**这个 JSON 的作用**：用户采纳审查建议后，如果选择"你帮我改"，ppt-product 可以直接读取此 JSON 中的 fixInstruction，精准执行修改——无需用户再口头描述"把第五页的图表网格线去掉"。

---

---

> **跨会话落盘**：审查深度、以及用户逐条「采纳 / 跳过」的 fixInstruction，都 **append** 进 `decisions.json`（采纳记 `source: user`，跳过的记下原因）。这样若拆会话回到 `ppt-product` 执行修改，无需用户重述「改第几页、改什么」。会话结束前（fast 模式）确认 `pipeline-state.json` 中 `stages.verify.status = "done"`，并（可选）运行 `../tools/ppt-contract-check.js --project {project-id}` 确认无 FAIL（重点检查 review-feedback.json 存在、fixInstruction 的 slotType/页码合法）。详见协议第 9 节。

## 迭代机制

### 第二轮审查（修改后）

用户完成修改后，可以进行第二轮聚焦审查：

- **只审查修改过的页面**
- 检查三个问题：
  1. 原问题解决了吗？
  2. 修改后引入新问题了吗？
  3. 修改后破坏了什么吗？（页面间一致性、逻辑流连续性）
- 如果用户的修改方案与审查建议不同，不重复推荐原建议

### 停止迭代条件

| 条件 | 操作 |
|------|------|
| 只剩 🟢 可选优化，且用户已看过 | 停止，输出"修改后最终确认" |
| 用户明确说"可以了" | 停止 |
| 进入第三轮迭代 | 第三轮后只输出最终确认，不再推荐新修改（防无限循环） |

---

## 审查深度对照

| | 快速扫审 (skim) | 标准审查 (standard) | 深度审查 (deep) |
|---|---|---|---|
| 页范围 | 只读关键页（开场、章节首尾、核心数据页、结尾） | 所有页 | 所有页 |
| 受众模拟 | 只模拟整体感受 + 关键页 | 逐页模拟阅读 | 逐页 + 多受众切换 |
| 专家结构 | 只看结构完整性 | 完整 6 项 | 完整 6 项 + 同级内容对比 |
| 专家叙事 | 只看开场和结尾 | 完整 7 项 | 完整 7 项 + 节奏图 |
| 专家视觉 | 不检查 HTML 源码 | 抽样检查 HTML 源码 | 逐页检查 HTML 源码 |
| 专家领域 | 只标明显事实错误 | 完整 7 项 | 完整 7 项 + WebSearch 核验可疑数据 |
| 适用 | 10 页以内、快速迭代中 | **默认模式** | 定稿前最终检查、正式提案前 |

---

## 与上下游的衔接

### 上游：ppt-product

- **直接输入**：ppt-product 的 HTML 产出目录 `outputs/ppt/{project-id}/`
- **间接输入**：ppt-present 的页面规格 JSON `outputs/ppt/{project-id}/03-page-spec.json`
- **触发时机**：ppt-product 完成 Stage 4（交付预览）后

### 反馈：回到 ppt-product

- 用户采纳审查建议后，需要修改 PPT
- **方式 1（轻量）**：用户自己在 HTML 中修改（单页微调）
- **方式 2（精准）**：读取 `outputs/ppt/{project-id}/review-feedback.json`，将用户采纳的 fixInstruction 条目传给 ppt-product，pt-product 直接按结构化指令执行修改
- verify 不执行修改，但提供机器可读的修改指令

### 独立使用

如果用户没有走完整 pipeline，直接给你一个已完成的 PPT 让你审查：

```
好，我看看。在开始之前确认一下：

1. 这个 PPT 是给谁看的？什么场合？
2. 有没有分镜脚本或内容大纲可以参考？

前一个问题我需要，后一个有最好。
```

然后直接从 HTML 或用户提供的内容中提取信息，执行标准审查流程。

---

## 执行检查

完成审查后，对照以下清单自查：

- [ ] 受众人格是否具体到能"演"出来？（不是"公司高管"，是"王总，CEO，关注战略，没耐心读细节"）
- [ ] 受众审查是否逐页执行了模拟阅读协议？（每页 4 问 + 情感标注）
- [ ] 专家审查是否覆盖了全部 4 个维度？
- [ ] 每条发现是否按 PIO 格式输出？包含"不改"选项？
- [ ] 是否有全局决策建议（关联问题的综合判断）？
- [ ] 优先级标记是否准确？有没有把 🟡 标成 🔴 的"过度审查"？
- [ ] 情感曲线是否有诊断（不只是标状态，要说出"这个模式说明什么"）？
- [ ] 审查意见是否保持了"菜单而非指令"的语气？

---

## 关键原则速查

| 原则 | 含义 |
|------|------|
| 不创作，只诊断 | 你不写新内容，只告诉你已有的内容有什么问题 |
| 不修改，只建议 | 你输出选项，用户决定。不自动执行修改 |
| 菜单而非指令 | "这里有 A 或 B 两种改法"而非"你应该改成……" |
| 分层止损 | 局部问题局部解决（只改指定页），不触发全篇推倒重来 |
| 诚实标注边界 | 超出 LLM 能力的判断（如 niche 行业知识）明确标注，不硬撑 |
| 三次迭代封顶 | 第三轮后只确认不推荐，防止无尽循环 |

---

## 参考文件

- `references/audience-review-framework.md` — 受众审查完整方法论：受众人格构建、模拟阅读协议、三层审查清单（理解/说服/行动）、情感曲线追踪
- `references/expert-review-framework.md` — 四维专家审查框架：结构/叙事/视觉/领域，每个维度的审查标准、常见病模式、评分卡
- `references/review-output-format.md` — 输出格式规范：PIO 格式模板、优先级标记系统、综合报告模板、迭代协议
