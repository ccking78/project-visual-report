<div align="center">

# Project Visual Report

### 一个项目，两种视角，每项结论有据可查。

**让 AI 开发的项目，不只做得出来，更能让人看懂、讲清、回查。**

**如何让拥有不同时间预算的人，都能获得自己需要的信息。**

面向多种 Agent 平台的开源 Skill，把项目资料、业务、技术、数据与证据组织成可离线打开的交互 HTML。既能现场汇报，也能顺着一个业务问题追查实现、试算规则和核对结果。

[下载稳定版 v2.4.0](https://github.com/ccking78/project-visual-report/releases/download/v2.4.0/project-visual-report.zip)　·　[直接体验 Beta 2 示范 HTML](https://github.com/ccking78/project-visual-report/releases/download/v3.0.0-beta.2/fandiandao-beta2-demo.html)　·　[Beta 2 发布页](https://github.com/ccking78/project-visual-report/releases/tag/v3.0.0-beta.2)　·　[快速开始](#快速开始)　·　[MIT License](LICENSE)

</div>

![饭点到项目交互汇报和数据专题拆解的实际操作演示。](docs/project-tour.gif)

<div align="center">

**实际项目展示（稳定版）：饭点到 · AI 备餐智能体**<br>
从备餐业务全景，到角色、技术架构，再到数据对象的关系与用途。

</div>

## v3.0 Beta 2：让项目拆解真正可交互

从“看懂项目”进一步走向“查证项目”。同一份项目档案可供交互汇报与七页项目拆解复用。

| 想弄清什么？ | Beta 2 能做什么 |
| --- | --- |
| 一个业务判断从哪里来？ | 全景蓝图 → 场景拆解 → 技术架构，逐步查到实现依据。 |
| 数据如何流动、如何支持功能？ | 数据维度与时点回放，区分当时已知与后来出现的信息。 |
| 改一个条件会发生什么？ | 规则推演，更改输入、观察计算和决策变化。 |
| 哪些样本不符合总体结论？ | 多维交叉分析、指标复算与反例回查。 |
| 哪些功能还有问题或证据缺口？ | 进度诊断、问题复核、改动影响与版本对照。 |

汇报模式同时支持不同篇幅、分段时间预算与演讲辅助。两种模式皆支持手机、平板、电脑和大屏布局切换，以及深浅主题。

**[下载 Beta 2 安装包](https://github.com/ccking78/project-visual-report/releases/download/v3.0.0-beta.2/project-visual-report.zip)** · [完整发布说明与验收](https://github.com/ccking78/project-visual-report/releases/tag/v3.0.0-beta.2) · [Beta 2 源码](https://github.com/ccking78/project-visual-report/tree/v3.0.0-beta.2)

本次预发布已通过 50 项单元测试及两份虚构案例的 1,199 项离线浏览器断言；实体移动设备、豆包与 DeepSeek Harness 尚未重新实测。原有动图、截图与四份旧示范属于稳定版，另有以下专为 Beta 2 制作的新模范示例。

### 无需安装：饭点到 · Beta 2 模范示例

**[直接下载七页交互 HTML](https://github.com/ccking78/project-visual-report/releases/download/v3.0.0-beta.2/fandiandao-beta2-demo.html)**，双击即可离线打开。

- 5 层技术架构、23 个概念技术模块、25 条依赖。
- 6 类、18 个数据对象、23 条关联、39 项数据用途；3 条流转路径。
- 推荐查看第 3 页「技术架构」、第 4 页「数据维度」，以及第 5 页「规则推演」中的「提前 1 秒」。

公开教学示范的技术关系、规则和数据均为独立虚构，非饭点到实际实现或经营结果。新增示例通过 579 项离线浏览器断言。

## 不只是生成一份好看的报告

代码写完后，团队还要接手，评审还要理解，结论还要经得起追问。

**Project Visual Report** 让 AI Agent 从项目材料出发，完成三个环节：

| 01　读懂 | 02　串联 | 03　表达 |
| --- | --- | --- |
| 梳理业务场景、目标与约束 | 将功能、代码、数据和依据建立关系 | 生成可点击探索、可现场讲解的交互成果 |
| 接手不再只靠翻文档 | 结论可回查，不中断证据链 | 面向团队和评审使用同一套项目知识 |

在材料缺失时明确标注证据缺口，不补造数据。它既不是单纯的幻灯片编辑器，也不是替代业务分析的万能工具。

## 同一个饭点到，两种使用模式

### 01　项目拆解 · 从业务问题追到实现

**如果我刚接手一家快餐门店的备餐智能体，怎样快速理解它的工作方式？**

以“饭点到”的项目档案为基础，探索订单、餐品分件、库存、制作批次、执行回执之间的关系，再回查这些数据分别支持哪些功能。

![饭点到项目拆解：数据全景，展示业务对象之间的关系。](docs/fandiandao-atlas.png)

- 七模块拆解：全景蓝图、场景拆解、技术架构、数据维度、规则推演、数据分析、进度与诊断。
- 四视图数据专题：全景、关系、流转、应用。
- 支持沿对象、规则及证据逐层核对；按已核验样本比较指标及分组，回查计算口径。

### 02　交互汇报 · 从项目成果讲出故事

**未来十分钟，后厨应该提前备什么、何时开工、由谁完成？**

用饭点到的五页交互汇报，从端到端业务全景切入，沿着门店角色、技术能力和业务闭环讲清一条备餐决策。不仅能顺序讲解，还能点击想了解的对象及场景。

![饭点到五页交互汇报实际成果：从业务目标、场景、决策依据到数据与系统。](docs/fandiandao-report.png)

- 角色与场景联动：让不同听众找到与自己相关的功能。
- 层次化架构与闭环展示：让评审看清实现逻辑。
- 可回查数据、依据与验证边界，避免把设计或模拟结果当成真实运营结论。

> 展示来自饭点到开发与评审材料中的模拟环境成果，不代表真实营业绩效。项目原始文件、营业数据和协作资料不随本 Skill 发布。

## 快速开始

**1. 选择版本并安装。** [稳定版 v2.4.0](https://github.com/ccking78/project-visual-report/releases/download/v2.4.0/project-visual-report.zip)适用于日常使用；[Beta 2](https://github.com/ccking78/project-visual-report/releases/download/v3.0.0-beta.2/project-visual-report.zip)适用于试用重构功能，建议在独立目录体验。保留完整的 `project-visual-report/` 目录。下表为稳定版的宿主安装与实测范围：

| 平台 | 安装与调用 | 验证范围 |
| --- | --- | --- |
| Codex | `.agents/skills/` 或已配置的技能目录；`$project-visual-report` | 原有版本及本版样例回归 |
| DeepSeek Harness | `.agents/skills/` 或 `~/.dsh/skills/`；`/project-visual-report` | 0.3.0-rc.2 本机原生插件隔离加载和内置 Python 构建；浏览器另在独立环境检查 |
| Claude Code | `.claude/skills/` 或 `~/.claude/skills/`；`/project-visual-report` | 安装说明，客户端待实测 |
| Claude 网页／桌面 | 在技能管理中导入 ZIP，需开放技能及代码执行 | 安装说明，客户端待实测 |
| 豆包工作电脑版 | 如有「技能 → 添加 → 上传技能」入口，按客户端提示导入 | 安装说明，客户端待实测 |

[跨平台使用与验收](skills/project-visual-report/references/portability.md)包含环境降级方式和本地自检。未进行在线模型自主生成对比，也未完成所有客户端的端到端实测。

**2. 输入任务。** 选择一种模式，把提示词交给已安装该 Skill 的 Agent（下方以 Codex 的调用语法为例）。

| 项目拆解 | 交互汇报 |
| --- | --- |
| 使用 `$project-visual-report`，阅读本项目中已授权的文档和源码，拆解业务、技术架构、数据关系和规则；生成可离线探索的 HTML，并区分已实现、验证与待核。 | 使用 `$project-visual-report`，面向评审制作交互汇报。先明确目标和证据边界，参考我认可的原稿，组织场景、指标和闭环；交付单文件 HTML、口播稿及点击提示。 |

**3. 打开结果并验收。** 直接在浏览器打开 HTML，逐一核对交互、引用与数据，确认对外分享范围。

想先试用而不提供自己的项目？安装包之外，仍备有独立的公开入门文件： [七模块拆解](https://github.com/ccking78/project-visual-report/releases/download/v2.4.0/room-booking-review.html) · [数据专题](https://github.com/ccking78/project-visual-report/releases/download/v2.4.0/room-booking-data.html) · [完整汇报](https://github.com/ccking78/project-visual-report/releases/download/v2.4.0/campus-lighting.html) · [数据对照](https://github.com/ccking78/project-visual-report/releases/download/v2.4.0/repair-dimensions.html)。

<details>
<summary><strong>开发者：从源码复现与检查交互</strong></summary>

构建使用 Python 标准库，默认不会覆盖已有输出。首次迁移可在技能目录下运行自检；浏览器测试另需 Playwright 和 Chrome/Chromium，输出目录需尚不存在：

```sh
python -B -X utf8 scripts/portable.py
python -B -X utf8 scripts/portable.py --samples ../pvr-samples
python -B -X utf8 scripts/portable.py --samples ../pvr-ui --ui
```

仅 `ui: passed` 表示三份内置样例的九组浏览器检查全部通过。

项目拆解与独立数据页（在 `skills/project-visual-report` 内运行）：

```sh
python -I -B -X utf8 scripts/data_atlas.py assets/map-example.json assets/atlas-example.json --html review.html
python -I -B -X utf8 scripts/data_atlas.py assets/map-example.json assets/atlas-example.json --data-only --html data.html
```

自定义交互汇报（仓库根目录）：用 `<!--pv:dimensions-->` 标记数据视图位置；可替换[版面](examples/repair/layout.html)、[数据模型](examples/repair/model.json)与[验收步骤](examples/repair/plan.json)。

```sh
python -B -X utf8 skills/project-visual-report/scripts/compose.py examples/repair/layout.html repair.html --dimensions examples/repair/model.json
```

兼容旧版 JSON（仓库根目录）：用[校园示例数据](skills/project-visual-report/assets/example.json)复现五页汇报；可追加 `--notes talk.md` 导出口播与操作提示。

```sh
python -B -X utf8 skills/project-visual-report/scripts/build.py skills/project-visual-report/assets/example.json campus.html
```

独立 Python 环境中安装 Playwright 和 Chromium；测试时使用新的截图目录。

```sh
python -m pip install playwright
python -m playwright install chromium
python -B -X utf8 skills/project-visual-report/scripts/check_report.py repair.html examples/repair/plan.json qa-repair
python -B -X utf8 skills/project-visual-report/scripts/audit.py campus.html --shots qa-campus
```

可用 `--browser` 指定本机 Chrome 路径。发布自己的作品前，请查看各端截图、核对实际数据，并按需要在真机上验证。

</details>

## 技术文档

| 主题 | 文档 |
| --- | --- |
| 跨平台安装与自检 | [跨平台使用与验收](skills/project-visual-report/references/portability.md) |
| 理解和拆解项目 | [业务拆解方法](skills/project-visual-report/references/method.md) · [项目拆解](skills/project-visual-report/references/decompose.md) · [项目档案](skills/project-visual-report/references/project-map.md) |
| 数据与证据 | [数据关系与经营对照](skills/project-visual-report/references/dimensions.md) · [数据档案](skills/project-visual-report/references/atlas.md) |
| 交互汇报 | [学习参考作品](skills/project-visual-report/references/presentation.md) · [制作与验收](skills/project-visual-report/references/production.md) · [兼容构建说明](skills/project-visual-report/references/build.md) |

## 使用边界

- 汇报中的“已实现”“已验证”“模拟验证”“设计中”“待核”不可混用。
- HTML 导出会内嵌数据；保留证据边界，只使用获准公开的材料。
- 真实项目的结论须基于经核验的输入，公开入门案例为虚构教学材料；饭点到展示为已公开的模拟环境成果，不代表真实运营绩效。

## 版本演进

- **[v3.0.0-beta.2（预发布）](https://github.com/ccking78/project-visual-report/releases/tag/v3.0.0-beta.2)**：重构项目拆解七视图，支持跨页联动、规则实时推演、多维分析和进度诊断；汇报增加讲解路线与演讲辅助。保留 v2.4.0 为最新稳定版。
- **[v2.4.0](https://github.com/ccking78/project-visual-report/releases/tag/v2.4.0)**：新增跨宿主安装说明、离线能力自检、三份样例构建与九组交互检查；两种模式的功能、样式及原有生成器保持不变。
- **[v2.3.0](https://github.com/ccking78/project-visual-report/releases/tag/v2.3.0)**：包含 v2.2 项目档案、路径依据及诊断影响分析；新增独立数据维度和数据分析、四视图、对象联动、时点回放与指标反查，保留原汇报模式。
- **[v2.1.0](https://github.com/ccking78/project-visual-report/releases/tag/v2.1.0)**：数据关系、经营对照和交互验收。[原维修示例](https://github.com/ccking78/project-visual-report/releases/download/v2.1.0/repair-dimensions.html) · [原五页示例](https://github.com/ccking78/project-visual-report/releases/download/v2.1.0/campus-lighting.html)
- **[v1.0.0](https://github.com/ccking78/project-visual-report/releases/tag/v1.0.0)**：初版项目可视化与交互汇报。

[MIT](LICENSE) © 2026 ccking78
