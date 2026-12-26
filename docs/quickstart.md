# PVR 快速开始

[首页](../README.md) · [下载技能][install] · [安装](#安装技能) · [复现](#用-python-复现首页示例) · [English](#english)

## 先看示例

下载示例后，用浏览器打开保存的 HTML 文件。演示可以离线使用。

- [一分钟简报][brief]有两页。先选「匹配技师」，再看岗位与结果。
- [三分钟汇报][demo]有五页。在「演讲」里切换「三分钟演示」和「一分钟说明」。切换路线会改变讲解建议和时间预算，听众仍能翻到未讲的页。
- [七视图拆解][explore]可以改条件、看计算、回查样本。它们都来自[同一份虚构维修档案](../skills/project-visual-report/assets/project-example.json)。

## 安装技能

[下载完整安装 ZIP][install]。支持 ZIP 导入的客户端可直接加载。手动安装时，把整个 `project-visual-report/` 放进技能目录，文件夹下直接包含 `SKILL.md`、`assets/`、`scripts/` 和 `references/`。升级前先把旧版备份到技能目录之外。只保留一份生效的同名技能。

### Codex

放入项目的 `.agents/skills/` 或已配置的技能目录，在对话中使用 `$project-visual-report`。

### DeepSeek Harness

放入 `.agents/skills/` 或 `~/.dsh/skills/`，使用 `/project-visual-report`。

### Claude Code

放入 `.claude/skills/` 或 `~/.claude/skills/`，使用 `/project-visual-report`。

### Claude 网页和桌面版、豆包工作电脑版

如果有技能导入入口，按宿主提示加载，确认本轮对话能读取资料和创建文件。第三方客户端的可用能力和实测范围见[跨平台使用与自检](../skills/project-visual-report/references/portability.md)。

## 用自己的资料

在对话里提供获准使用的项目文档、样例数据或源码。先告诉 Agent 听众和目的，附上演讲时长或要追查的问题。[首页](../README.md#换成你的项目)有两段可直接复用的提示词。

**汇报模式**适合答辩、评审和现场演示。制作不同篇幅会改变交付文件中包含的章节。只想切换现场节奏时，在同一份汇报中设置多条演讲路线。

**项目拆解模式**适合交接、学习和排查异常。可以沿下面的顺序走，也可以直接从有疑问的地方查起。

1. **全景蓝图**。一个目标关联哪些场景？
2. **场景拆解**。谁做决定，例外如何处理？
3. **技术架构**。这一步依赖哪些模块？
4. **数据维度**。当时能看到哪些对象与记录？
5. **规则推演**。改变一个输入，哪一步先改变？
6. **数据分析**。分母是什么，哪些样本走向相反？
7. **进度诊断**。哪些结论有证据，下一步核对什么？

两种模式都支持明暗主题和手机、平板、电脑、大屏切换。只需要一部分时，可以单独做[全景蓝图](../skills/project-visual-report/references/blueprint.md)或[联动页面](../skills/project-visual-report/references/project-engine.md)。

> 整份 HTML 的接收者可以查看内嵌数据、提词和源码定位。分享前请核对哪些内容可以公开。缩短演讲路线不会移除内容。

## 用 Python 复现首页示例

解压安装包，进入包含 `SKILL.md` 的目录。也可以从仓库进入 `skills/project-visual-report/`。使用 Python 3.9 或更新版本，构建只需标准库。选择尚不存在的输出路径。

```sh
python -I -B -X utf8 scripts/report.py assets/report-example.json ../talks --base assets/project-example.json --all
python -I -B -X utf8 scripts/explore.py assets/explore-example.json ../review.html --base assets/project-example.json
```

打开 `../talks/brief.html`、`../talks/demo.html` 或 `../review.html`。换成自己的项目时，先整理[基础档案](../skills/project-visual-report/references/project-engine.md)，再按需编写[汇报方案](../skills/project-visual-report/references/report-engine.md)或[拆解方案](../skills/project-visual-report/references/explore-engine.md)。

## 更新一个篇幅

```sh
python -I -B -X utf8 scripts/update.py report assets/report-example.json ../first --base assets/project-example.json --all
python -I -B -X utf8 scripts/update.py report assets/report-example.json ../next --base assets/project-example.json --all --reuse ../first
```

两次输入相同，第二次会复用两份 HTML。把讲稿复制到工作区后，只改 `editions.demo.routes[0].name`，用新讲稿和新输出目录再次复用 `../first`，只会重建五页版。共享数据变化时会重新核对受影响的篇幅。只复用自己信任的本地结果，索引 `pvr-state.json` 留在本地。详见[增量构建](../skills/project-visual-report/references/update.md)。

## 安装检查与旧版兼容

在解压后的技能目录运行第一条命令，检查发行包是否完整。第二条命令生成 7 个样例并在 4 种窗口尺寸下检查交互，另需 Python Playwright 和 Chrome 或 Chromium。

```sh
python -I -B -X utf8 scripts/portable.py --distribution
python -I -B -X utf8 scripts/portable.py --samples ../pvr-ui --suite all --ui
```

仓库源码使用根目录的 LICENSE，自检时省略 `--distribution`。完整命令及浏览器路径选项见[自检说明](../skills/project-visual-report/references/portability.md)。

旧版示例仍可下载：[会议室预约拆解][old-review] · [数据专题][old-data] · [校园照明汇报][old-talk] · [维修数据对照][old-pair]。已有作品可继续使用[旧版构建器](../skills/project-visual-report/references/build.md)与[自定义页面示例](../examples/repair/)。

## 饭点到

[下载公开教学示范][food]。在「技术架构」选择一个模块，到「数据维度」查看对象和用途，再到「规则推演」试试「提前 1 秒」。该 HTML 为 Beta 2 的虚构教学示范。下面的动图和截图来自早期版本，均为模拟演示。

![饭点到公开模拟演示，从业务全景追到技术架构与数据关系](project-tour.gif)

**从目标找到业务场景**

![饭点到汇报中的业务目标、场景、决策、数据和系统](fandiandao-report.png)

**从功能追到数据关系**

![饭点到拆解中的数据对象和关系](fandiandao-atlas.png)

## 深入阅读

- **准备汇报** · [受众和取舍](../skills/project-visual-report/references/report-workflow.md) · [时长规划](../skills/project-visual-report/references/timing.md) · [定制与验收](../skills/project-visual-report/references/production.md)
- **理解项目** · [拆解方法](../skills/project-visual-report/references/decompose.md) · [业务路径](../skills/project-visual-report/references/project-map.md) · [数据关系与指标](../skills/project-visual-report/references/atlas.md)
- **版本记录** · [v3.0.0 正式版][release] · [Beta 2][beta] · [v2.4.0][previous] · [所有历史版本][history]

## English

Project Visual Report is an open-source Agent Skill for turning project documents, code and data into self-contained, offline HTML. Create a [timed presentation][demo] or use the [interactive walkthrough][explore] to try a rule, trace a decision and inspect the underlying data. The examples are in Chinese. [Download the skill][install] or [read the release notes][release].

[Back to the overview](../README.md) · [MIT](../LICENSE)

[install]: https://github.com/ccking78/project-visual-report/releases/download/v3.0.0/project-visual-report.zip
[brief]: https://github.com/ccking78/project-visual-report/releases/download/v3.0.0/repair-brief.html
[demo]: https://github.com/ccking78/project-visual-report/releases/download/v3.0.0/repair-report.html
[explore]: https://github.com/ccking78/project-visual-report/releases/download/v3.0.0/repair-explore.html
[food]: https://github.com/ccking78/project-visual-report/releases/download/v3.0.0-beta.2/fandiandao-beta2-demo.html
[old-review]: https://github.com/ccking78/project-visual-report/releases/download/v2.4.0/room-booking-review.html
[old-data]: https://github.com/ccking78/project-visual-report/releases/download/v2.4.0/room-booking-data.html
[old-talk]: https://github.com/ccking78/project-visual-report/releases/download/v2.4.0/campus-lighting.html
[old-pair]: https://github.com/ccking78/project-visual-report/releases/download/v2.4.0/repair-dimensions.html
[release]: https://github.com/ccking78/project-visual-report/releases/tag/v3.0.0
[beta]: https://github.com/ccking78/project-visual-report/releases/tag/v3.0.0-beta.2
[previous]: https://github.com/ccking78/project-visual-report/releases/tag/v2.4.0
[history]: https://github.com/ccking78/project-visual-report/releases
