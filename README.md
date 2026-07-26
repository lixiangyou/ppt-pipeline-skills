# PPT 生成 Skill 管线（双版本）

本仓库保存同一套「PPT 生成」Skill 管线的两个版本，便于跨环境对比与分发。

## 目录结构

| 目录 | 说明 |
|------|------|
| `workbuddy/` | **基准版**（WorkBuddy 环境，`~/.workbuddy/skills/`）。内容权威，所有迭代以该版本为准。 |
| `pi-agent/` | **适配版**（pi agent 环境，`~/.pi/agent/skills/`）。内容与基准版逐字节一致，仅把 skill 根路径引用从 `~/.workbuddy/skills` 改为 `~/.pi/agent/skills`，以适配不同运行环境。 |

> 两个目录的唯一差异就是 skill 根路径字符串；`vendor/` 离线导出库（html2canvas / pptxgen）均逐字节一致。

## 子 Skill 与管线协议

- `ppt-pipeline-protocol.md` —— 管线协议（含第 6 节「交互模式协议」：pipeline-state / fast·collaborative / ⏸ GATE）
- `ppt-anchor/` —— 目的锚定（v1.2.0）
- `ppt-weave/` —— 逻辑/叙事编织（v1.1.0）
- `ppt-present/` —— 页面内容呈现（v1.1.0）
- `ppt-product/` —— 视觉渲染（v2.1.0，含输入校验、9 种 slotType、8 项断言、导出工具栏、vendor 离线库）
- `ppt-verify/` —— 审查验证（v1.0.0，含 review-feedback.json 结构化反馈 + 8 种 fixInstruction）

## 版本演进要点

- `ppt-pipeline-protocol.md`：v1.0 → v1.1，新增第 6 节交互模式协议 + 修订记录
- `ppt-anchor`：1.1 → 1.2，输出路径改为 `project-id` 格式，添加管线协议引用，补充 Step 0 状态机与 GATE
- `ppt-weave`：1.0 → 1.1，分镜表增 `slotType` 列，内容类型 → slotType 映射，`project-id` 输出
- `ppt-present`：1.1，上下游路径改用 `project-id`
- `ppt-product`：2.0 → 2.1，输入验证（project-id / slotType 合法性），`index.html` 嵌入导出工具栏
- `ppt-verify`：1.0，新增 `review-feedback.json` 结构化反馈 + 8 种 fixInstruction

## 产物路径约定

各子 Skill 的输出统一落到相对路径 `outputs/ppt/{project-id}/`，与具体环境无关。
