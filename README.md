<div align="center">

# Project Visual Report

**同一个项目，一分钟看结论，三分钟讲清过程，接手时还能逐项查证。**

PVR 是一个开源 Agent Skill。它把项目文档、代码和数据整理成可交互的单文件 HTML。<br>
用**汇报模式**按时间讲解，用**项目拆解模式**追到规则、样本和依据。收件人用浏览器就能离线查看。

**[下载 v3.0.0 安装包][install]** · [先看一分钟简报][brief] · [直接体验七视图][explore] · [快速开始](#快速开始) · [English](#english)

</div>

## 用同一个项目试一试

维修团队换了派单流程，**如约上门率仍是 80%，各片区的表现也一样吗？**

下面三份作品共用一份[虚构的维修档案](skills/project-visual-report/assets/project-example.json)，由 v3.0.0 生成。任选一份下载，双击 HTML 即可打开，无需安装 Skill。

| 你有多少时间 | 打开哪一份 | 可以做什么 |
| --- | --- | --- |
| 1 分钟听结论 | [两页简报][brief] | 选「匹配技师」，看 10 张工单中有几张按时到场，谁负责确认。 |
| 3 分钟做评审 | [五页汇报][demo] | 从接单讲到验收。打开演讲助手，在三分钟演示和一分钟说明之间切换。 |
| 需要接手或复核 | [七视图拆解][explore] | 在「规则推演」点「提前 1 分钟」，再到「数据分析」选北区，回查退步的配对样本。 |

<details>
<summary><strong>展开核对结果</strong></summary>

两套流程都是 10 单中有 8 单如约上门。东区多了 1 单，北区少了 1 单，西区持平。北区样本 Q4 从 3/3 降到 2/3。要解释原因，还需要预约变更与实际到场记录。

「提前 1 分钟」会让同一技师的两张预约重叠 1 分钟，建议从「可以排期」变为「改选时段」。这是独立的规则试算，不能据此推断北区退步的原因。

</details>

## 两种模式怎么选

**汇报模式**适合答辩、项目评审和客户演示。可以从同一批材料生成不同篇幅，也可以在一份完整汇报里切换讲解路线。前者决定接收者能看到哪些内容，后者只改变现场顺序和时间预算。演讲助手提供分段计时、提词与复盘。

**项目拆解模式**适合学习实现、团队交接和排查问题。七个视图可以沿同一场景来回查看。

| 想弄清的问题 | 从哪里看 |
| --- | --- |
| 谁在什么条件下做了哪个决定？ | 全景蓝图、场景拆解 |
| 哪些模块协作？当时能看到哪些数据？ | 技术架构、数据维度 |
| 改一个条件，哪一步先改变？ | 规则推演 |
| 指标怎么算？有没有相反的例子？ | 数据分析 |
| 哪些结论有依据？还缺什么验证？ | 进度诊断 |

两种模式都支持深浅主题、窗口自适应，以及手机、平板、电脑和大屏布局。只需要全景或少数页面时，可以单独生成[全景蓝图](skills/project-visual-report/references/blueprint.md)或[联动页面](skills/project-visual-report/references/project-engine.md)。

### 看一个更复杂的例子

[下载饭点到交互示范][food]，在「技术架构」选择一个模块，沿着「数据维度」查到它使用的对象，再到「规则推演」试试「提前 1 秒」。该公开教学示范来自 Beta 2，技术关系和数据为虚构示例。

[![饭点到的公开演示，从业务全景切换到技术架构、数据关系和功能用途](docs/project-tour.gif)][food]

<details>
<summary>查看饭点到的汇报和数据关系大图</summary>

![饭点到汇报中的业务目标、场景、决策、数据和系统](docs/fandiandao-report.png)

![饭点到拆解中的数据对象及关系](docs/fandiandao-atlas.png)

</details>

动图和截图沿用早期版本已公开的模拟环境作品，展示交互方式。实际经营数据与项目源码不随 Skill 分发。

## 快速开始

### 在 Agent 里使用

下载 [`project-visual-report.zip`][install]。如果宿主支持导入技能 ZIP，按提示导入。手动安装时，把解压出的整个 `project-visual-report/` 放入宿主技能目录，确保其中直接包含 `SKILL.md`。升级前先备份旧版本，只保留一份生效的同名技能。

| 宿主 | 安装位置或入口 | 调用方式 |
| --- | --- | --- |
| Codex | 项目下的 `.agents/skills/` 或已配置的技能目录 | `$project-visual-report` |
| DeepSeek Harness | `.agents/skills/` 或 `~/.dsh/skills/` | `/project-visual-report` |
| Claude Code | `.claude/skills/` 或 `~/.claude/skills/` | `/project-visual-report` |
| Claude 网页或桌面、豆包工作电脑版 | 如客户端提供技能导入入口，按其提示加载 | 在任务中选用已启用的技能 |

宿主需要能读取获准使用的项目资料并创建文件。不同客户端的原生加载和执行权限有差异，参见[跨平台说明与自检](skills/project-visual-report/references/portability.md)。上表提供安装指引，本版未逐一实测第三方客户端。

**给评审做一场汇报**

```text
用 project-visual-report 的汇报模式，基于我提供的资料做一份 5 分钟交互汇报。
听众是第一次接触项目的评审，留 1 分钟答疑。用一笔业务讲清问题、关键决定和结果，
保留一个反例和证据入口。交付单文件 HTML，附演讲计时和操作提示。
```

**接手一个已有项目**

```text
用 project-visual-report 的项目拆解模式，阅读我授权的文档、源码和样例表。
选一个会改变结果的业务判断，走通正常路径和例外路径，交付七视图离线 HTML。
让我能修改输入、回查样本，区分已实现、已验证和待核的部分。
```

> 分享前请核对披露范围。单文件内的提词、数据、源码定位和依据都能被收件人读取。缩短讲解路线不会移除原有内容。

### 用 Python 复现首页示例

解压安装包，进入包含 `SKILL.md` 的目录。也可以从仓库进入 `skills/project-visual-report/`。使用 Python 3.9 或更新版本，构建只需标准库。选择尚不存在的输出路径。

```sh
python -I -B -X utf8 scripts/report.py assets/report-example.json ../talks --base assets/project-example.json --all
python -I -B -X utf8 scripts/explore.py assets/explore-example.json ../review.html --base assets/project-example.json
```

打开 `../talks/brief.html`、`../talks/demo.html` 或 `../review.html`。换成自己的项目时，先整理[基础档案](skills/project-visual-report/references/project-engine.md)，再按需编写[汇报方案](skills/project-visual-report/references/report-engine.md)或[拆解方案](skills/project-visual-report/references/explore-engine.md)。

<details>
<summary><strong>同一项目再次交付时，怎样只更新变动的篇幅？</strong></summary>

```sh
python -I -B -X utf8 scripts/update.py report assets/report-example.json ../first --base assets/project-example.json --all
python -I -B -X utf8 scripts/update.py report assets/report-example.json ../next --base assets/project-example.json --all --reuse ../first
```

两次输入相同，第二次会复用两份 HTML。把讲稿复制到工作区后，只改 `editions.demo.routes[0].name`，用新讲稿和新输出目录再次复用 `../first`，只会重建五页版。共享数据变化时会重新核对受影响的篇幅。只复用自己信任的本地结果，索引 `pvr-state.json` 留在本地。详见[增量构建](skills/project-visual-report/references/update.md)。

</details>

<details>
<summary><strong>安装检查、浏览器验收与旧版兼容</strong></summary>

在解压后的技能目录运行第一条命令，检查发行包是否完整。第二条命令生成 7 个样例并在 4 种窗口尺寸下检查交互，另需 Python Playwright 和 Chrome 或 Chromium。

```sh
python -I -B -X utf8 scripts/portable.py --distribution
python -I -B -X utf8 scripts/portable.py --samples ../pvr-ui --suite all --ui
```

仓库源码使用根目录的 LICENSE，自检时省略 `--distribution`。完整命令及浏览器路径选项见[自检说明](skills/project-visual-report/references/portability.md)。

旧版示例仍可下载：[会议室预约拆解][old-review] · [数据专题][old-data] · [校园照明汇报][old-talk] · [维修数据对照][old-pair]。已有作品可继续使用[旧版构建器](skills/project-visual-report/references/build.md)与[自定义页面示例](examples/repair/)。

</details>

## 文档与版本

- **准备汇报** · [受众和取舍](skills/project-visual-report/references/report-workflow.md) · [时长规划](skills/project-visual-report/references/timing.md) · [定制与验收](skills/project-visual-report/references/production.md)
- **理解项目** · [拆解方法](skills/project-visual-report/references/decompose.md) · [业务路径](skills/project-visual-report/references/project-map.md) · [数据关系与指标](skills/project-visual-report/references/atlas.md)
- **版本记录** · [v3.0.0 正式版][release] · [Beta 2][beta] · [v2.4.0][previous] · [所有历史版本][history]

## English

Project Visual Report is an open-source Agent Skill for turning project documents, code and data into self-contained, offline HTML. Create a [timed presentation][demo] or use the [interactive walkthrough][explore] to try a rule, trace a decision and inspect the underlying data. The examples are in Chinese. [Download the skill][install] or [read the release notes][release].

[MIT](LICENSE) © 2026 ccking78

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
