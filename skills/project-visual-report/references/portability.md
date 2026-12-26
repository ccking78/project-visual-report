# 跨平台使用与验收

使用 Python 3.9 以上的标准库构建。首次迁移先确认能读取完整目录，按需运行下方自检。两种模式复用基础档案。用[多页汇报](report-engine.md)准备评审，用[七视图拆解](explore-engine.md)追查来源。多次迭代可用[增量构建](update.md)。

## 在当前环境工作

以宿主显示的技能资源目录定位文件。路径含空格或中文时整体引用。对项目的读取和交付范围以用户授权为准。先看已开放的读写、命令、浏览器能力，避免把本机文件路径当成云端已挂载路径。多个工具位于不同环境时，确认它们都能读到同一份输入和成品。

| 可用条件 | 做法与可报告的结果 |
|---|---|
| 能读材料，不能建文件 | 继续按所选模式整理证据、业务路径与交互方案。需要 HTML 时可交付完整源码或可转交的构建输入。明确缺少哪项成品或测试。 |
| 能写文件，没有 Python | 优先沿用获准的单文件底稿，或按对应规范手写内联 CSS 和 JS。保留跨页联动、深浅主题和响应式布局。拆解时保留维度与分析各自的视图和回查路径。汇报按[时长管理](timing.md)直接内联组件。有浏览器就直接验收。 |
| 有 Python，没有自动化浏览器 | 可执行生成器并做结构、数字、引用、离线资源检查。优先用宿主浏览器实际点击，否则逐项写明交互待核。 |
| 能操作浏览器 | 按模式验收实际成品，检查截图、交互前后状态、手机、平板、电脑、大屏以及离线行为。记录实际范围。 |

仅缺部分资源时按自检的分组判断影响。能访问的流程照常执行。缺少模板时不把空壳或虚构样例当作项目成果。宿主要求授权或环境缺依赖时，不自行上传项目、安装软件、启用联网或修改全局配置。无需调用平台 API 即可运行内置示例。

## 安装和定位

保留完整的 `project-visual-report/`，其下直接有 `SKILL.md`、`references/`、`assets/`、`scripts/`。其中 `agents/openai.yaml` 提供 Codex 界面提示，其他宿主可忽略。只安装一份同名技能，避免旧版本遮蔽。上传时使用单顶层文件夹的安装 ZIP。

- [Codex](https://developers.openai.com/codex/skills/) 与 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/skill/skill-filesystem/README.zh.md) 可共用项目根目录的 `.agents/skills/project-visual-report/`。Harness 也可用 `~/.dsh/skills/project-visual-report/`。以已配置的宿主目录为准。Codex 可用 `$project-visual-report`，Harness 可用 `/project-visual-report`。
- [Claude Code](https://code.claude.com/docs/en/skills) 放入 `.claude/skills/project-visual-report/` 或 `~/.claude/skills/project-visual-report/`，用 `/project-visual-report`。
- [Claude 网页或桌面](https://support.claude.com/en/articles/12512180-use-skills-in-claude) 需开放技能及代码执行和文件创建。在技能管理中上传安装 ZIP 并启用。
- [豆包工作电脑版的导入示例](https://docs.modelflare.dev/zh/guides/clients/doubao-work/) 为第三方资料。若客户端提供「技能 → 添加 → 上传技能」，依提示选择 ZIP 或解压后的目录。普通对话的附件能力需另核。
- 如果只有文本对话，可贴入对应模式的说明和获准共享的材料。注明缺失的脚本和工具。普通对话引用、原生加载及端到端执行分别记录。

## 可复现检查

首次迁移、打包或运行受阻时按需自检。示例以技能目录为当前目录，建议使用 Python 3.10+，命令名可换为 python3。以下示例的输出位置须选在技能目录外且尚不存在。

```sh
python -B -X utf8 scripts/portable.py
python -B -X utf8 scripts/portable.py --samples ../pvr-samples
python -B -X utf8 scripts/portable.py --samples ../pvr-modern --suite modern
python -B -X utf8 scripts/portable.py --samples ../pvr-ui --suite all --ui
```

首条只检查相对资源、Python 和可发现的工具，不启动浏览器。第二条保留旧版三个兼容样例。第三条构建单页、联动、多页汇报、七视图拆解四份 3.0 虚构样例。最后一条检查七份样例。最后一条另需 Python Playwright 和 Chromium，可追加 `--browser "浏览器可执行文件路径"`。优先使用指定的浏览器，未指定时在常见系统目录找 Chrome 或 Chromium，找不到时尝试 Playwright 管理的 Chromium。用工作区绝对路径替换示例输出，云端不可写的上级目录不要使用。

- `license` 用 `bundled` 表示技能目录内可见 LICENSE，`repository` 表示在上级 skills 所在的仓库根目录可见，`not_found` 表示未发现。这里只检查文件位置。运行样例时不依赖此文件。发行前请在解压后的技能根目录执行 `python -I -B -X utf8 scripts/portable.py --distribution`，要求安装包本身带有 LICENSE，并另行核对文件内容。
- `missing` 按组列出缺件。`playwright_found`、`browser_candidate` 只表示本解释器能发现包、或能定位浏览器文件。浏览器能否启动以实测为准。
- `build` 列出已构建样例，`ui` 分为 not_run、unavailable、failed、passed。退出码 0 表示所选检查正常，1 表示缺件或执行失败（包括浏览器未能启动），2 表示命令选项错误、找不到 Playwright 包或指定的浏览器文件。失败时先看 error 与 passed，换新的输出目录复验。
- UI 通过要求所选样例在大屏 1920×1080、电脑 1366×768、平板 820×1024、手机 390×844 上全部跑通。检查主题、页面宽度、脚本错误和外部请求。新版检查场景、章节切换、首尾返回、演讲入口和版本。旧版检查计时、翻页、场景跳转、七模块或双模块、四个维度视图、对象保持及无样本提示。平板和手机用触控模拟。电脑另测手动切换与复原。全套 28 组样例检查仅供安装和变更时使用。项目交付优先测真实文件，已有 Node 和 Chromium 时可用 [四端工具](views.md)，无须为本次制作安装额外依赖。

## 在不同宿主比较

同一版安装包、相同样例，分别新建会话。先在技能列表核对名称和版本，再分别给出以下任务。若宿主提供原生调用入口，先选择本技能。

1. 「用汇报模式，根据 assets/example.json 的虚构灯杆报修案例沿用原格式生成单文件。展示扫码报修和依据怎样跨页联动。」
2. 「用项目拆解模式，用 assets/explore-example.json 和 assets/project-example.json 构建维修派单的七视图 HTML。试算相邻时段的预约冲突，找出总体持平时退步的片区，再确认改动影响在哪一步停止。」
3. 旧版兼容检查可另用「用项目拆解模式，基于 assets/map-example.json 和 assets/atlas-example.json 生成完整的会议室预约拆解。沿预约时段追到交集判定，切换到数据分析，说明证据能支持什么。」

对每台宿主记录版本、发现与调用、实际读取的资源、生成结果、实测视口及失败项。相同生成器和输入可以直接比对 HTML 字节。自由创作则对照同一证据、功能、布局和交互结果，另做视觉审阅。区分宿主加载、自动脚本通过和模型自主完成，样例通过不能替代项目验收。具体项目继续按 [汇报验收](production.md)、[项目拆解](decompose.md) 和 [数据维度与分析](atlas.md) 检查。
