<picture>
  <source media="(max-width: 676px), (min-width: 768px) and (max-width: 934px)" srcset="docs/overview/cover-mobile.svg">
  <img src="docs/overview/cover.svg" width="100%" alt="Project Visual Report · 一分钟看结论，有疑问就点开查。模拟的两组维修工单，如约上门率都是 80%，东区多一单，北区少一单。">
</picture>

<p align="center">
  <strong>Project Visual Report</strong> · 开源 Agent Skill<br>
  把文档、代码和数据做成<strong>离线交互网页</strong>。台上有提词和计时，会后能回查数据。
</p>

<p align="center">
  <a href="https://github.com/ccking78/project-visual-report/releases/download/v3.0.0/project-visual-report.zip"><img src="docs/overview/install.svg" width="132" alt="下载 PVR v3.0.0 技能安装包"></a>&ensp;<a href="docs/quickstart.md"><img src="docs/overview/start.svg" width="109" alt="快速开始"></a>
</p>

## 汇报只剩一分钟，讲哪几页？

用 10 张虚构的维修工单做演示。**下载示例，用浏览器打开即可。**

**[1 分钟简报][brief]** 只讲报修流程和结果。**[3 分钟汇报][demo]** 还会讲到技术架构、数据和验收。

<picture>
  <source media="(max-width: 676px), (min-width: 768px) and (max-width: 934px)" srcset="docs/overview/routes-mobile.svg">
  <img src="docs/overview/routes.svg" width="100%" alt="一分钟讲全景蓝图和岗位与结果，各 28 秒，留 4 秒。三分钟再讲技术架构 32 秒、数据维度和验收闭环各 40 秒，留 12 秒。">
</picture>

在三分钟版里点「演讲」，切到「一分钟说明」。助手会只提示你讲前两页，其余三页仍能翻看。

## 同样是 80%，哪里变了？

打开 **[七视图拆解][explore]**，依次点「数据分析 → 北区 → 配对回查」。北区 Q4 组如约上门的工单从 3 张减到 2 张，东区刚好多了 1 张。两边一抵消，总数没变。

<a href="https://github.com/ccking78/project-visual-report/releases/download/v3.0.0/repair-explore.html">
  <picture>
    <source media="(max-width: 676px) and (prefers-reduced-motion: reduce), (min-width: 768px) and (max-width: 934px) and (prefers-reduced-motion: reduce)" srcset="docs/overview/still-mobile.png">
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/overview/still-wide.png">
    <source media="(max-width: 676px), (min-width: 768px) and (max-width: 934px)" srcset="docs/overview/walk-mobile.webp">
    <img src="docs/overview/walk-wide.webp" width="100%" alt="点击下载七视图演示。实录中先把第二张预约提前一分钟，结论变为改选时段。再进入数据分析，选中北区，回查 Q4 组。">
  </picture>
</a>

再到「规则推演」把第二张预约提前 1 分钟，看看为什么要改选时段。

## 换成你的项目

[安装 PVR](docs/quickstart.md#安装技能) 后，任选一段发给 AI 助手，附上你的项目资料。

**准备评审**

> 用 project-visual-report 做一份 5 分钟的交互汇报，留 1 分钟答疑。用一笔业务讲清问题、关键决定和结果。保留一个反例，附上提词和计时。

**接手项目**

> 用 project-visual-report 拆解这个项目。找一条会改变结果的规则，让我能修改输入、核对样本、追查实现。把缺少证据的地方标出来。

分享前请核对文件里的数据、提词和源码定位。缩短演讲路线不会删除内容。

---

[更多案例](docs/quickstart.md#饭点到) · [增量更新](skills/project-visual-report/references/update.md) · [发布记录][history] · [English](docs/quickstart.md#english) · [MIT](LICENSE)

[brief]: https://github.com/ccking78/project-visual-report/releases/download/v3.0.0/repair-brief.html
[demo]: https://github.com/ccking78/project-visual-report/releases/download/v3.0.0/repair-report.html
[explore]: https://github.com/ccking78/project-visual-report/releases/download/v3.0.0/repair-explore.html
[history]: https://github.com/ccking78/project-visual-report/releases
