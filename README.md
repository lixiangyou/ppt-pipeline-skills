# ppt-pipeline-skills

一套用于生成高质量 PPT 的 **五阶段流水线 Skill**，可在 [WorkBuddy](https://www.codebuddy.cn) 与 **pi agent** 两种运行时中使用。

五阶段：

```
ppt-anchor  → ppt-weave → ppt-present → ppt-product → ppt-verify
 锚定目的     编织结构     呈现内容      视觉产品      双视角审查
```

每个阶段是独立的 Skill，通过 `project-id` 目录下的文件相互交接，不直接依赖对话上下文。

---

## 目录结构

```
ppt-pipeline-skills/
├── README.md
├── workbuddy/                 # 用于 WorkBuddy 运行时的副本
│   ├── ppt-pipeline-protocol.md   # 五阶段共享协议（单一事实来源）
│   ├── ppt-anchor/            # 阶段 1：目的锚定
│   ├── ppt-weave/             # 阶段 2：分镜编织
│   ├── ppt-present/           # 阶段 3：内容呈现
│   ├── ppt-product/           # 阶段 4：视觉产品（HTML 幻灯片）
│   ├── ppt-verify/            # 阶段 5：双视角审查
│   └── tools/
│       └── ppt-contract-check.js   # 跨会话交接契约检查脚本
└── pi-agent/                  # 用于 pi agent 运行时的副本（结构与 workbuddy/ 完全一致）
    └── ...（同上）
```

两个副本内容完全一致：所有协议引用都使用相对路径 `../ppt-pipeline-protocol.md`，
因此同一份源码可同时部署到 WorkBuddy（`~/.workbuddy/skills/`）与 pi agent（其 skills 根目录），
无需为不同运行时维护两份差异。

---

## 协议（单一事实来源）

所有约定集中在 `ppt-pipeline-protocol.md`：

- **Project ID**：`ppt-{主题关键词}-{YYYYMMDD}`，贯穿全管线
- **文件命名**：`outputs/ppt/{project-id}/` 下的 `01-north-star.md` / `02-storyboard.md` / `03-page-spec.json` / `index.html` / `review-feedback.json`
- **slotType 9 种合法值**：`cover` / `chapter` / `argument` / `data` / `comparison` / `flow` / `closing` / `statement` / `narrative`
- **交互模式**：`fast`（一通到底）/ `collaborative`（逐段确认），由 `pipeline-state.json` 的 `mode` 驱动，全管线联动
- **⏸ GATE 闸门契约**：`collaborative` 模式每阶段产出后停顿，等用户放行
- **结构化反馈**：`ppt-verify` 产出 `review-feedback.json`，含 8 种 `fixInstruction`，供 `ppt-product` 精准修正

当前协议版本：**1.2**。

---

## 跨会话拆分用法（v1.2 新增，省 token）

当希望"每个阶段在独立会话中执行、阶段结束即结束会话、下一阶段新开会话"时，
阶段之间只通过文件握手，不携带对话历史。为此新增三件机制：

### 1. `decisions.json` — 跨会话决策持久化

每个阶段产生的人类决策（模式、受众、核心主张、结构/叙事选择、风格配方、审查采纳项）
都 **append** 进 `outputs/ppt/{project-id}/decisions.json`，并保留 `rationale`（为什么）。
新会话启动时先读它：

- `source: user` 的决策 → 直接采用，不再重问
- `source: inferred` 的决策 → 向用户简短确认
- 完全没记录的 → 才进入正常提问

这让拆分会话后重复提问趋近于零，且"为什么"被保留。

### 2. `ppt-contract-check.js` — 契约检查（fail-fast 护栏）

每一步启动前 / 产物写出后运行，拦截不完整、非法或版本错配的交接：

```bash
node tools/ppt-contract-check.js --project ppt-q3-review-20260722
node tools/ppt-contract-check.js --scan outputs/ppt     # 校验所有项目
```

检查项：project-id 格式、protocolVersion、mode、各 `done` 阶段的产物文件存在性、
全部 slotType 合法性、meta.projectId 一致性。输出 PASS/WARN/FAIL，FAIL 时退出码非 0。

### 3. Bootstrap 约定 — 最小启动提示

每个新会话只需三样东西，无需重贴历史对话：

```
运行 ppt-{skill}（版本 ≥ 协议 1.2）。
project-id：{project-id}
目标：{本步要做什么，一句话}
请先读 ../ppt-pipeline-protocol.md、outputs/ppt/{project-id}/pipeline-state.json、
outputs/ppt/{project-id}/decisions.json 与上游产物，按协议执行本步。
已记录在 decisions.json 中的决策不要再问；仅在缺失或标记为 inferred 时向用户确认。
```

详见协议第 7 / 8 / 9 节。

---

## 快速开始（WorkBuddy / pi agent 通用）

1. 调用 `ppt-anchor`，它会生成 `project-id` 并写入 `pipeline-state.json` + `decisions.json`
2. 按模式依次调用 `ppt-weave` → `ppt-present` → `ppt-product` → `ppt-verify`
3. 每个阶段读取上游产物 + `decisions.json`，写入自己的产物，并更新 `pipeline-state.json`
4. （可选）每阶段之间运行 `ppt-contract-check.js` 确认交接无 FAIL

单会话一次跑完五阶段（`fast` 模式）依然完全支持，不受影响。

---

## License

仅供内部使用；如需对外分发请先确认各 references 资源的许可。
