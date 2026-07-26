# StyleSpec — 风格规格 JSON Schema

StyleSpec 是整个视觉呈现系统的唯一真相源。它是一份冻结的 JSON，在 Stage 1（风格协商）后生成，之后全篇渲染只读不写。

## 设计哲学

- **参数化，非模板化**：每一个审美决策都翻译为可量化的参数
- **语义化命名**：颜色不以色值命名（`--color-blue`），而以语义命名（`--color-accent`）
- **硬约束优先**：宁可约束过紧导致生成保守，不可约束过松导致方差失控

## 完整 Schema

```json
{
  "fonts": {
    "heading": "Noto Sans SC",
    "body": "Noto Sans SC",
    "mono": "SF Mono"
  },
  "colors": {
    "primary": "#1A1A2E",
    "secondary": "#16213E",
    "accent": "#E94560",
    "background": "#FFFFFF",
    "text": "#2D3436",
    "textLight": "#6B6D80",
    "muted": "#B2BEC3",
    "border": "#D4D1C4",
    "chartPalette": ["#1A1A2E", "#7F8C8D", "#BDC3C7", "#E94560", "#3498DB"]
  },
  "scale": {
    "ratio": 1.2,
    "baseRem": 1.125
  },
  "spacing": {
    "unitPx": 8,
    "pagePadding": "5.5%",
    "contentGapPx": 24,
    "sectionGapPx": 48
  },
  "shape": {
    "borderRadiusPx": 4,
    "shadowLevel": "none"
  },
  "graphics": {
    "language": "geometric",
    "iconStyle": "line",
    "chartStyle": "clean"
  },
  "density": {
    "level": "medium",
    "maxBulletPoints": 5,
    "maxCharsPerBullet": 30,
    "maxBodyCharsPerPage": 120
  },
  "daring": 0.5,
  "animation": "reveal"
}
```

## 字段详解

### fonts（字体对）

| 字段 | 说明 | 约束 |
|------|------|------|
| `heading` | 标题字体 | 必须是系统中文字体，不允许花体/手写体（除特殊场合） |
| `body` | 正文字体 | 默认可与 heading 相同 |
| `mono` | 等宽字体 | 仅用于数据标注、代码块 |

**可用字体池**（按优先级排序）：
- `Noto Sans SC` — 跨平台开源字体，渲染一致（**推荐优先**）
- `Source Han Sans SC`（思源黑体）— 与 Noto Sans SC 同源，跨平台
- `PingFang SC` — macOS 原生字体，渲染优秀，但仅 macOS 可用（Ardot 渲染器不可用）
- `Microsoft YaHei` — Windows 系统字体
- `阿里巴巴普惠体` — 免费商用字体

### colors（色板 — 语义化命名）

**硬规则**：
- `accent` = 问题/警示/行动语义色，每页最多使用 1 处
- `secondary` = 方案/正面/成长语义色（不再是 primary 的深色变体），每页最多使用 1 处
- 两种语义色可在同一页共存（如"问题→方案"对比页：accent 标注问题，secondary 标注方案）
- `background` 与 `text` 的对比度必须 ≥ 4.5:1（WCAG AA）
- `textLight` 用于次要正文（副标题、说明文字），介于 `text` 和 `muted` 之间
- `muted` 仅用于脚注、来源、页码等辅助信息
- `border` 用于分隔线、卡片边框，独立于文字色系
- `chartPalette` 的前 3 色用于常规数据系列，第 4 色（accent 同色）仅用于高亮数据点

### scale（字号比）

| 字段 | 说明 | 允许值 |
|------|------|--------|
| `ratio` | modular scale 比率 | `1.2`（中文优化，默认）或 `1.25`（经典）或 `1.333`（完美四度） |
| `baseRem` | 基准字号（rem） | `1`（默认）或 `1.125`（中文推荐，整体字号上移一档） |

**中文 PPT 建议使用 ratio=1.2 + baseRem=1.125**，以确保最小字号不低于 14px（中文可读性底线）。

**生成的字号梯队**（以 baseRem=1.125, ratio=1.2 为例，即默认中文优化配置）：
- `--size-xs`: 0.875rem (14px) — 脚注、来源（中文可读性底线）
- `--size-sm`: 1rem (16px) — 图表标签
- `--size-md`: 1.125rem (18px) — 正文
- `--size-lg`: 1.375rem (22px) — 要点
- `--size-xl`: 1.5625rem (25px) — 子标题
- `--size-2xl`: 1.953rem (31px) — 页面标题
- `--size-3xl`: 2.441rem (39px) — 封面大标题
- `--size-4xl`: 3.052rem (49px) — 封面超大标题（仅 daring ≥ 0.7）

**拉丁字母 PPT 可选 ratio=1.25 + baseRem=1**（经典配置，字号梯队更拉开）。

### spacing（间距系统）

| 字段 | 说明 | 约束 |
|------|------|------|
| `unitPx` | 基础间距单位 | 必须为 4 或 8 |
| `pagePadding` | 页面四周边距 | 范围 4%-8%（对应 daring 0.8-0.2） |
| `contentGapPx` | 内容块之间的间距 | = unitPx × 3 |
| `sectionGapPx` | 大节之间的间距 | = unitPx × 6 |

### shape（形状语言）

| 字段 | 说明 | 可选值 |
|------|------|--------|
| `borderRadiusPx` | 卡片/按钮圆角 | `0`(直角), `4`(微圆), `8`(圆润) |
| `shadowLevel` | 阴影层级 | `"none"`, `"subtle"`, `"moderate"` |

### graphics（图形语言）

| 字段 | 说明 | 可选值 |
|------|------|--------|
| `language` | 图形风格 | `"minimal"`(无线框纯色块), `"geometric"`(几何图形+细线), `"photographic"`(全幅摄影), `"illustrative"`(手绘/插画) |
| `iconStyle` | 图标风格 | `"line"`(线性), `"fill"`(填充) |
| `chartStyle` | 图表默认样式 | `"clean"`(无网格线+直接标注), 固定值，不允许修改 |

### density（信息密度）

| 字段 | 说明 | daring 0.2 | daring 0.5 | daring 0.8 |
|------|------|-----------|-----------|-----------|
| `level` | 密度级别 | `"high"` | `"medium"` | `"low"` |
| `maxBulletPoints` | 每页最多要点数 | 6 | 5 | 3 |
| `maxCharsPerBullet` | 每要点最多字数 | 35 | 30 | 20 |
| `maxBodyCharsPerPage` | 每页正文最多总字数 | 150 | 120 | 80 |

### daring（安全-出彩轴）

`0.0 ~ 1.0` 连续值，是控制全局风格激进程度的一等公民维度。

| daring | 场景 | 特征 |
|--------|------|------|
| 0.0-0.3 | "不出头"模式 | 行业默认色板、标准字号比、零装饰、高密度、大面积安全色 |
| 0.3-0.6 | 默认专业模式 | 品牌色、适度留白、克制强调色 |
| 0.6-1.0 | 发布会模式 | 大字、极低密度、强对比、摄影图、全幅视觉 |

### animation（动效）

| 值 | 说明 |
|----|------|
| `"none"` | 无动效，静态页面 |
| `"reveal"` | 逐条揭示——要点按顺序淡入，讲者控制节奏 |

**硬规则**：仅允许 `"none"` 和 `"reveal"`。禁止装饰性动效（弹跳、旋转、翻转）。

---

## 角色配方（Role → StyleSpec 参数翻译）

用户用角色语言沟通（"我要乔布斯那种"），系统翻译为参数。角色配方仅用于生成初始 StyleSpec，生成后冻结，不在渲染时扮演角色。

> **注意**：`secondary` 的语义是"方案/正面/成长色"，不再是 primary 的深色变体。角色配方中的 secondary 值应符合该语义（正面、成长、希望的感觉）。

### 乔布斯 / Keynote

```
{
  "density": {"level": "low", "maxBulletPoints": 3, "maxCharsPerBullet": 20, "maxBodyCharsPerPage": 60},
  "scale": {"ratio": 1.333},
  "graphics": {"language": "photographic", "iconStyle": "line"},
  "spacing": {"pagePadding": "7%"},
  "daring": 0.85,
  "animation": "reveal"
}
```

### 原研哉 / MUJI

```
{
  "colors": {"primary": "#1A1A1A", "secondary": "#4A4A4A", "accent": "#C4A882", "background": "#F7F4EF", "text": "#2D2D2D", "muted": "#B0A89A"},
  "density": {"level": "low", "maxBulletPoints": 3, "maxCharsPerBullet": 20},
  "scale": {"ratio": 1.25},
  "graphics": {"language": "geometric", "iconStyle": "line"},
  "shape": {"borderRadiusPx": 0, "shadowLevel": "none"},
  "daring": 0.7
}
```

### 咨询公司 / McKinsey

```
{
  "colors": {"primary": "#003A70", "secondary": "#005A9C", "accent": "#E31837", "background": "#FFFFFF", "text": "#333333"},
  "density": {"level": "high", "maxBulletPoints": 6, "maxCharsPerBullet": 35, "maxBodyCharsPerPage": 150},
  "scale": {"ratio": 1.25},
  "graphics": {"language": "minimal", "iconStyle": "fill"},
  "shape": {"borderRadiusPx": 0, "shadowLevel": "none"},
  "spacing": {"pagePadding": "4%"},
  "daring": 0.35
}
```

### 学术 / University

```
{
  "colors": {"primary": "#1B3A5C", "secondary": "#2C5F8A", "accent": "#C0392B", "background": "#FFFFFF", "text": "#1A1A1A"},
  "density": {"level": "high", "maxBulletPoints": 6, "maxCharsPerBullet": 35, "maxBodyCharsPerPage": 160},
  "scale": {"ratio": 1.25},
  "graphics": {"language": "minimal", "iconStyle": "fill"},
  "daring": 0.2
}
```

---

## 行业色板默认值

当用户未提供品牌色时，按行业注入默认色板：

| 行业 | primary | accent | 关联 |
|------|---------|--------|------|
| 医疗/健康 | #1B6B93 | #4FC0D0 | 蓝绿色系：信任、洁净 |
| 金融/银行 | #1A3A5C | #C8963E | 深蓝+金：稳重、财富 |
| 科技/互联网 | #1A1A2E | #6C63FF | 深色+紫蓝：未来感 |
| 消费/零售 | #E74C3C | #F39C12 | 高饱和暖色：活力、冲动 |
| 教育/培训 | #2E86AB | #F18F01 | 蓝+橙：专业+亲和 |
| 政府/公共 | #8B0000 | #B22222 | 中国红：权威 |
| 制造业 | #2C3E50 | #3498DB | 深灰蓝：工业、可靠 |
| 通用默认 | #1A1A2E | #E94560 | 深色+红：跨行业安全选择 |

---

## StyleSpec 生成规则

1. **角色优先**：如果用户提供了审美锚点（"乔布斯那种"），用对应角色配方作为基础
2. **行业叠加**：在角色配方上叠加行业色板（角色没说色板就用行业默认）
3. **参照物校准**：如果用户提供了参照图/参照 PPT，从参照中提取参数覆盖
4. **用户微调**：在阶段 1 探针选择后，根据用户偏好微调 daring

生成时机：Stage 1 结束后，用户确认方向。生成后全程冻结，不允许在 Stage 2 中修改。
