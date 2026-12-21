# Project Visual Report · 项目可视化与交互汇报

**把复杂项目变成可探索、可讲解、可追溯的交互式 HTML。**

一个面向 Codex 的 Skill。先理解项目的业务路径、技术实现、数据与证据，再生成可离线打开的单文件 HTML，让团队成员更快理解项目，也让评审者能从一项结论回查它的依据。

[下载最新安装包 v2.3.0](https://github.com/ccking78/project-visual-report/releases/download/v2.3.0/project-visual-report.zip) · [查看版本发布](https://github.com/ccking78/project-visual-report/releases/tag/v2.3.0) · [MIT License](LICENSE)

## 两种模式，服务不同阶段

| 🔍 项目拆解 | 🎬 交互汇报 |
| --- | --- |
| **先把项目看明白。** | **再把项目讲清楚。** |
| 面向开发者、接手者和项目团队，沿业务路径查功能、规则、架构、数据、诊断与证据。 | 面向评审、客户和汇报场景，按讲解顺序组织重点，通过交互展示角色、场景、指标与业务闭环。 |
| [体验七模块拆解示例](https://github.com/ccking78/project-visual-report/releases/download/v2.3.0/room-booking-review.html) | [体验五页汇报示例](https://github.com/ccking78/project-visual-report/releases/download/v2.3.0/campus-lighting.html) |

### 01 · 项目拆解

从一个业务对象出发，逐步追踪其上下游、实现与依据。七个模块共享同一份项目档案：全景蓝图、场景拆解、技术架构、数据维度、规则推演、数据分析、进度与诊断。

![会议室预约项目拆解，数据关系视图：从预约时段追踪上下游和关联条件。](docs/data-atlas.png)

数据维度可以在**全景、关系、流转、应用**四个视图间切换；数据分析可根据已核验样本按维度、指标和分组比较结果，并回查统计口径、数据来源与证据边界。

[体验完整拆解](https://github.com/ccking78/project-visual-report/releases/download/v2.3.0/room-booking-review.html) · [仅看数据专题](https://github.com/ccking78/project-visual-report/releases/download/v2.3.0/room-booking-data.html)

> 以上会议室预约为虚构教学案例，未提供经营样本，因此分析区会明确展示证据缺口。

### 02 · 交互汇报

不只是把内容做成幻灯片。通过全景图进入具体业务场景，查看角色、规则、功能与架构的关系，再沿闭环演示逐步讲解：例如维修员换完灯泡后，谁能确认复亮、谁能关闭工单，失败又退给谁？

![校园照明报修交互汇报：全景图展示夜间复核场景的目标、规则、数据、系统和权限。](docs/blueprint.png)

[体验校园照明报修](https://github.com/ccking78/project-visual-report/releases/download/v2.3.0/campus-lighting.html) · [平板预览](docs/tablet.png) · [手机预览](docs/mobile.png) · [闭环预览](docs/loop.png)

### 03 · 数据能解释什么？

**总体准时率从 33.33% 提高到 66.67%，哪个区域反而变慢了？**

![维修响应复盘：同一批工单的总体准时率上升，但南区响应变慢。](docs/dimensions.png)

打开[维修响应复盘](https://github.com/ccking78/project-visual-report/releases/download/v2.3.0/repair-dimensions.html)，查看到场记录、区域差异与等待中位数。还可以按渠道进一步细分，回查指标，区分缺失值、无样本和真实的零。

上述数据均为虚构教学数据，不代表真实项目经营表现。

## 快速开始

### 安装

1. [下载 v2.3.0 Skill 安装包](https://github.com/ccking78/project-visual-report/releases/download/v2.3.0/project-visual-report.zip)。
2. 解压，将 `project-visual-report` 整个目录放到 Codex 的技能目录，例如 `$CODEX_HOME/skills/`。
3. 确认 `$CODEX_HOME/skills/project-visual-report/SKILL.md` 存在，重新打开 Codex。

### 在 Codex 中使用

**项目拆解**

> 用 $project-visual-report 读项目文档和代码，先拆业务再画架构。让我从一个场景追到目标、功能、实现、数据和闭环。先讲清对象怎么关联，再让我按区域、时间或渠道对比指标，能点回计算依据。关键材料缺失时先问我。

**交互汇报**

> 用 $project-visual-report 为评审做一份五分钟演示。参考我认可的上版 HTML，先核对历史结论和最新证据，再决定页数和布局。区分已实现、已验证、模拟验证、设计中与待核。交付单文件 HTML，实测交互，另附口播稿和点击提示。

## 从源码复现

构建使用 Python 标准库，默认不会覆盖已存在的输出文件。

**项目拆解与独立数据页**（在 `skills/project-visual-report` 目录运行）：

```sh
python -I -B -X utf8 scripts/data_atlas.py assets/map-example.json assets/atlas-example.json --html review.html
python -I -B -X utf8 scripts/data_atlas.py assets/map-example.json assets/atlas-example.json --data-only --html data.html
```

**自定义交互汇报**（在仓库根目录运行）：用 `<!--pv:dimensions-->` 标记数据视图位置；可替换[版面](examples/repair/layout.html)、[数据模型](examples/repair/model.json)与[验收步骤](examples/repair/plan.json)。

```sh
python -B -X utf8 skills/project-visual-report/scripts/compose.py examples/repair/layout.html repair.html --dimensions examples/repair/model.json
```

**兼容旧版 JSON**（在仓库根目录运行）：用[校园示例数据](skills/project-visual-report/assets/example.json)复现五页汇报；可追加 `--notes talk.md` 导出口播与操作提示。

```sh
python -B -X utf8 skills/project-visual-report/scripts/build.py skills/project-visual-report/assets/example.json campus.html
```

### 检查交互

在独立 Python 环境中安装 Playwright 和 Chromium；每次检查使用新的截图目录。

```sh
python -m pip install playwright
python -m playwright install chromium
python -B -X utf8 skills/project-visual-report/scripts/check_report.py repair.html examples/repair/plan.json qa-repair
python -B -X utf8 skills/project-visual-report/scripts/audit.py campus.html --shots qa-campus
```

可用 `--browser` 指定本机 Chrome 路径。发布自己的作品前，请核对实际数据及各端截图，并按需要在真机上验证。生成的 HTML 内嵌数据；对外分享前仅使用获准公开的材料，原始记录、密钥、内部路径和未脱敏日志留在私有工作区。

## 技术文档

| 主题 | 文档 |
| --- | --- |
| 理解和拆解项目 | [业务拆解方法](skills/project-visual-report/references/method.md) · [项目拆解](skills/project-visual-report/references/decompose.md) · [项目档案](skills/project-visual-report/references/project-map.md) |
| 数据与证据 | [数据关系与经营对照](skills/project-visual-report/references/dimensions.md) · [数据档案](skills/project-visual-report/references/atlas.md) |
| 交互汇报 | [学习参考作品](skills/project-visual-report/references/presentation.md) · [制作与验收](skills/project-visual-report/references/production.md) · [兼容构建说明](skills/project-visual-report/references/build.md) |

## 版本演进

- **[v2.3.0](https://github.com/ccking78/project-visual-report/releases/tag/v2.3.0)**：完整项目拆解能力，独立数据维度与数据分析，四类数据视图、对象联动、时点回放及指标反查；保留原汇报模式。
- **[v2.1.0](https://github.com/ccking78/project-visual-report/releases/tag/v2.1.0)**：强化数据关系、经营对照和交互验收。[原维修数据示例](https://github.com/ccking78/project-visual-report/releases/download/v2.1.0/repair-dimensions.html) · [原五页完整示例](https://github.com/ccking78/project-visual-report/releases/download/v2.1.0/campus-lighting.html)
- **[v1.0.0](https://github.com/ccking78/project-visual-report/releases/tag/v1.0.0)**：初版项目可视化与交互汇报。

v2.2 的项目档案、路径依据及诊断影响分析已包含在 v2.3.0 正式版中；未另行公开发行 v2.2。

## License

[MIT](LICENSE) © 2026 ccking78
