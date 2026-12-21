# 项目可视化与交互汇报

**Project Visual Report** 是一个 Codex Skill，也可以作为独立的 Python 工具使用。先拆解项目里的业务动作和数据，再把它们做成一份能点、能讲、能离线打开的 HTML。

[下载示例 HTML](https://github.com/ccking78/project-visual-report/raw/refs/heads/main/examples/campus-lighting.html) · [获取 Skill](https://github.com/ccking78/project-visual-report/releases/latest) · [项目拆解方法](skills/project-visual-report/references/method.md) · [数据格式与测试](skills/project-visual-report/references/build.md)

![虚构的校园路灯报修项目。选中夜间复核，连线展示它的目标、规则、数据、系统和权限。](docs/blueprint.png)

## 先试一盏灯

维修员白天换完灯泡，工单就能关闭吗？

下载示例，用浏览器打开，点 **夜间复核 → 业务闭环 → 未复亮，退回**。逐步演示这张工单，看看谁能提交完工、谁能确认复亮，以及失败时工单退给谁。点 **查依据** 可以看每个结果的统计范围。

示例来自虚构的校园照明项目。30 次上报、12 张工单和 8 盏抽查路灯是三个不同的统计口径。所有数字都用于教学。

## 一份文件，两种读法

| 用法 | 适合的场合 | 如何操作 |
| --- | --- | --- |
| 按页讲解 | 结项答辩、方案评审、客户演示 | 按受众和时长选页，依次讲清问题、方案、依据和结果 |
| 场景探索 | 梳理项目、技术交接、查找实现缺口 | 从全景图选一个场景，跨页追到功能、架构模块、数据来源、状态变化和依据 |

点击角色筛选结果，点击架构模块回查业务场景。闭环案例支持点选、暂停、重播。可切换深浅主题，电脑用方向键翻页，手机和平板可横滑。页面自动重排，所有样式、脚本和数据都在 HTML 内。

[平板预览](docs/tablet.png) · [手机预览](docs/mobile.png) · [闭环演示预览](docs/loop.png)

## 在 Codex 中使用

下载 [项目压缩包](https://github.com/ccking78/project-visual-report/archive/refs/heads/main.zip) 并解压。把其中的 `skills/project-visual-report` 整个目录放入自己的技能目录，例如 `$CODEX_HOME/skills/`。确认安装后路径为 `$CODEX_HOME/skills/project-visual-report/SKILL.md`。重新打开 Codex 后，在项目中试试下面两种请求。

> 用 $project-visual-report 读这份项目的文档和代码，先拆业务，再画架构。给我一份能从场景追到功能、数据和依据的交互全景图。关键材料缺失时先问我。

> 用 $project-visual-report 为评审做一份五分钟演示。讲清用户痛点、业务闭环和验证结果，区分已实现、已验证、模拟验证、设计中与待核。另附逐页口播稿和点击提示。

## 直接用 Python 构建

在仓库根目录运行。构建只使用 Python 标准库，生成的 HTML 可以直接在浏览器中打开。

```sh
python -B -X utf8 skills/project-visual-report/scripts/build.py skills/project-visual-report/assets/example.json report.html
```

复制 [示例 JSON](skills/project-visual-report/assets/example.json) 并替换为自己的公开内容。用稳定的场景 ID 连接各页。按需组合全景、价值、架构、数据、闭环和补充章节。每页填写 `speech` 和 `cue` 后，可在构建时追加 `--notes talk.md` 导出讲稿。默认不会覆盖已有输出。

## 可选的浏览器测试

在独立 Python 环境中安装 Playwright 与 Chromium，然后检查自己生成的 HTML。

```sh
python -m pip install playwright
python -m playwright install chromium
python -B -X utf8 skills/project-visual-report/scripts/audit.py report.html --shots qa
```

有本机 Chrome 时可用 `--browser` 指定浏览器路径。检查脚本覆盖 7 种视口以及节点联动、角色筛选、依据弹窗、播放、键盘和触屏操作。发布前还应查看各端截图并核对实际数据。浏览器视口模拟不能代替真机验收。

## 数据与发布边界

构建器会检查引用关系、重复编号、缺少依据的成果声明和部分敏感字符串。事实是否正确仍需对照项目材料。**除单独导出的口播与操作字段外，请将输入 JSON 全部视为对读者公开。** 不要在其中存入密钥、个人数据、内部路径或未脱敏日志。

## License

[MIT](LICENSE) © 2026 ccking78
