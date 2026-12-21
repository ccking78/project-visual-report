# 项目可视化与交互汇报

**Project Visual Report** 是一个 Codex Skill。它从一笔业务出发，梳理角色、规则、实现和数据，再做成可以离线打开的单文件 HTML。现场可以按页讲，读者也能从全景图点进任一场景，沿着功能、架构和业务闭环追到依据。

[下载 v2.3.0 安装包](https://github.com/ccking78/project-visual-report/releases/download/v2.3.0/project-visual-report.zip) · [下载维修数据示例（v2.1.0 兼容汇报）](https://github.com/ccking78/project-visual-report/releases/download/v2.1.0/repair-dimensions.html) · [下载五页完整示例（v2.1.0 兼容汇报）](https://github.com/ccking78/project-visual-report/releases/download/v2.1.0/campus-lighting.html)

## v2.3.0：项目拆解与数据维度

v2.2 的项目拆解能力已包含在本版：结构化项目档案、路径与依据关联、诊断与变更影响。v2.3 将数据维度与数据分析分开，提供七个模块（全景蓝图、场景拆解、技术架构、数据维度、规则推演、数据分析、进度与诊断），并支持独立的双模块数据页。数据维度提供全景、关系、流转和应用四种视图，支持对象联动、时点回放、指标反查和缺数据提示。原有汇报模式与兼容入口保持不变。

[下载七模块会议室预约示例](https://github.com/ccking78/project-visual-report/releases/download/v2.3.0/room-booking-review.html) · [下载双模块数据专题示例](https://github.com/ccking78/project-visual-report/releases/download/v2.3.0/room-booking-data.html)

## 先试一组数据

**总体准时率从 33.33% 提高到 66.67%，哪个区域却变慢了？**

用浏览器打开 [维修响应复盘](examples/repair-dimensions.html)，沿着下面这条线索查一遍。

1. 点 **到场记录**，看一张工单对应多次到场时，怎样确定首次有效到场。
2. 点 **区域**，选中 **南区**。总体多了一张准时工单，南区唯一一张工单却由准时变成迟到。切到 **等待中位数**，可见南区从 25 分钟变成 70 分钟。
3. 选 **北区 → 在这组内细分 → 电话**。原方案有一次到场时间缺失。点 **回查指标对象**，核对缺失值的处理，再返回经营对照。

![维修响应复盘。对照同一批工单，北区准时率上升，南区准时率下降。](docs/dimensions.png)

这三张工单是虚构的教学数据。小样本用来展示怎样发现例外，不能据此推断长期表现。详见 [数据关系与经营对照](skills/project-visual-report/references/dimensions.md)。

## 再看一个完整项目

维修员白天换完灯泡，工单就能关闭吗？打开 [校园照明报修](examples/campus-lighting.html)，点 **夜间复核 → 业务闭环 → 未复亮，退回**。逐步演示工单，看看谁能提交完工、谁能确认复亮，以及失败时工单退给谁。

![校园照明报修全景图。选中夜间复核，连线展示目标、规则、数据、系统和权限。](docs/blueprint.png)

点击角色查看相关结果，点击架构模块回查业务场景。闭环演示可暂停、重播。电脑用方向键翻页，手机和平板可横滑。示例支持深浅主题。这里的 30 次上报、12 张工单和 8 盏抽查路灯来自虚构项目，点 **查依据** 可核对各自的统计范围。

[平板预览](docs/tablet.png) · [手机预览](docs/mobile.png) · [闭环预览](docs/loop.png)

## 在 Codex 中使用

解压 [Skill 安装包 v2.3.0](https://github.com/ccking78/project-visual-report/releases/download/v2.3.0/project-visual-report.zip)，将其中的 `project-visual-report` 整个目录放入技能目录，例如 `$CODEX_HOME/skills/`。确认文件路径为 `$CODEX_HOME/skills/project-visual-report/SKILL.md`。重新打开 Codex 后，在项目中试试下面两种请求。

**项目探索**

> 用 $project-visual-report 读项目文档和代码，先拆业务再画架构。让我从一个场景追到目标、功能、实现、数据和闭环。先讲清对象怎么关联，再让我按区域、时间或渠道对比指标，能点回计算依据。关键材料缺失时先问我。

**评审演示**

> 用 $project-visual-report 为评审做一份五分钟演示。参考我认可的上版 HTML，先核对历史结论和最新证据，再决定页数和布局。区分已实现、已验证、模拟验证、设计中与待核。交付单文件 HTML，实测交互，另附口播稿和点击提示。

[业务拆解](skills/project-visual-report/references/method.md) · [学习参考作品](skills/project-visual-report/references/presentation.md) · [制作与验收](skills/project-visual-report/references/production.md)

## 从源码复现示例

以下命令在仓库根目录运行。构建只用 Python 标准库，默认不会覆盖已有输出。

**自定义页面。** 在自己的 HTML 中用 `<!--pv:dimensions-->` 标记数据视图位置。示例的 [版面](examples/repair/layout.html)、[数据模型](examples/repair/model.json) 和 [验收步骤](examples/repair/plan.json) 可以分别替换。

```sh
python -B -X utf8 skills/project-visual-report/scripts/compose.py examples/repair/layout.html repair.html --dimensions examples/repair/model.json
```

**兼容旧版 JSON。** 用 [校园示例数据](skills/project-visual-report/assets/example.json) 复现五页汇报。也可按 [兼容构建说明](skills/project-visual-report/references/build.md) 使用 `data.model`，或追加 `--notes talk.md` 导出口播与操作提示。

```sh
python -B -X utf8 skills/project-visual-report/scripts/build.py skills/project-visual-report/assets/example.json campus.html
```

**项目拆解与独立数据页。** 使用仓库提供的虚构会议室预约档案。以下命令从 skills/project-visual-report 目录运行；输出文件名需未被占用。

```sh
python -I -B -X utf8 scripts/data_atlas.py assets/map-example.json assets/atlas-example.json --html review.html
python -I -B -X utf8 scripts/data_atlas.py assets/map-example.json assets/atlas-example.json --data-only --html data.html
```

打开生成的 HTML，切换四个数据视图并从对象追到功能；示例没有经营样本，所以分析区会明确提示证据缺口。[项目拆解](skills/project-visual-report/references/decompose.md) · [项目档案](skills/project-visual-report/references/project-map.md) · [数据档案](skills/project-visual-report/references/atlas.md)。

### 检查交互

在独立 Python 环境中安装 Playwright 和 Chromium，运行以下命令。自定义页面使用对应的检查计划，每次检查请指定新的截图目录。

```sh
python -m pip install playwright
python -m playwright install chromium
python -B -X utf8 skills/project-visual-report/scripts/check_report.py repair.html examples/repair/plan.json qa-repair
python -B -X utf8 skills/project-visual-report/scripts/audit.py campus.html --shots qa-campus
```

可用 `--browser` 指定本机 Chrome 路径。两个示例均覆盖七种浏览器视口。发布自己的作品前，还要查看各端截图、核对实际数据，并按需要在真机上验证。

## 对外分享前

只使用获准公开的内容。把 HTML 中的标签、分组、来源摘要、脚本和内嵌数据都视为读者可见。先处理小样本和交叉分组可能泄露的信息，原始记录、密钥、内部路径和未脱敏日志留在私有工作区。发布前同时检查源文件与生成文件。

## License

[MIT](LICENSE) © 2026 ccking78
