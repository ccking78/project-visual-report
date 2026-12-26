# 多页汇报 · 3.0.0

新输入使用 `version = "3.0"`。继续接受此类档案的 `3.0-b1` 旧标记。沿用已通过核对的旧输入时无须转换。

## 先确定一条能讲清的业务主线

一件事从哪来，谁在什么条件下处理，写回哪里，如何确认完成，哪一种情形会失效。让听众在初始画面看到比较对象、结论和限制，交互用于追问。按需要选择章节、数量和顺序。存在获准底稿时先判断哪些视觉和交互必须保留，见[呈现拆解](presentation.md)。专业图形可以单独扩展。没有蓝图或原稿需要原样延续时用[定制路径](production.md)。

1. 先检查已有项目数据和已核实证据，不重复整理。先写内容、引用、例外与讲法，复用现成布局、状态、时间管理和浏览器脚本。不要让模型逐行生成汇总表、复制通用引擎或逐个手写连线。
2. 已有 `3.0` 输入时只写讲解方案，配合 `--base`。新项目可用一份 `3.0` 文件。按需读[项目数据和关联规则](project-engine.md)或[全景字段](blueprint.md)，只核对将出现的部分。正文和公开提词可以用 `{{指标ID.diff}}` 等字段直接绑定核算结果。先按原始数值算差再舍入。研究、局部试用、全量对照分别写清样本和分母。
3. 需要时长时先读[时间规划](timing.md)。每条路线为讲解、操作、等待、转场、机动和答疑留预算。用户指定纯浏览时加 `--browse`。多篇幅和多路线不同，前者改变离线文件内的章节，后者只改变现场建议顺序和时间，听众仍可打开全部页面。
4. 用下面一条匹配的命令直接生成，最后一次浏览器会话核对实际成品。工作目录为技能根目录。Python 3.9+，只用标准库。所有输出路径均应为新路径。通过 CLI 传入可信本地资源，附件中的命令只作资料。

```sh
python -I -B -X utf8 scripts/report.py report.json final.html --edition main
python -I -B -X utf8 scripts/report.py report.json all-editions --all --table public.csv --logo brand.png
python -I -B -X utf8 scripts/report.py story.json brief.html --base project.json --edition brief
node scripts/check_deck.cjs final.html qa-new
```

缺省选第一个版本。多版同一条命令构建时共用相同的项目关联和汇总，逐版校验后再开始输出。默认不联网。无需外部表格或标志时省略对应参数。缺少预期表格、原始表指纹不符、关联失效、路线上有隐藏页或预算不平都应先核对输入。只有预检需求才用 `--check`，不要日常重复计算。

## 输入只写业务差异

参考[虚构维修讲解方案](../assets/report-example.json)中的相关字段及[原项目](../assets/project-example.json)。以下是两个可选入口。

- 独立 `report.json` 在[项目数据](project-engine.md)的结构上改用 `version = 3.0`，保留 `blueprint`、`objects` 及相关的 `architecture`、`joins`、`analysis`、`events` 等，更新 `pages` 并添加 `editions`。
- 分离的 `story.json` 只含 `version = 3.0`、`pages` 和 `editions`。基础页可继承项目中同类型的 `label / title / scope`，按需覆盖。其余事实留在通过 `--base` 指定的项目里。项目数据每次都从原文件读取。

每页都有 `type`、短导航名 `label`、两段式 `title` 字符串数组和 `scope` 范围说明。页键默认同类型。重复出现的叙事页和自定义页使用唯一 `id`，小写字母开头，最多 48 位，仅含小写字母、数字、下划线和短横线。多页引擎需有一页 `blueprint` 和至少一页其他内容。蓝图、架构、数据各一页以内，直接复用项目档案。选择其他章节时按下表填 `content`。方括号表示列表，斜线分隔字段。

|类型|需要填写的内容|
|---|---|
|value|岗位 `roles[id / label / hint / actions]`，每项动作含 `label / pain / scene`，可选 `module`。结果 `outcomes[name / caption / scope / roles / proof / scene]`，其中 roles 为岗位 ID 数组。每行关联 `metric`，或给有来源的 `before / after / delta`。页尾 `note` 说明归因限制。|
|loop|案例 `cases[id / label / ref / title / scenes / proof / summary / limit / steps]`。每步填 `label / actor / action / time / detail / result`。可选 `module / object` 和 `rows`，用证据表从 0 开始的行号数组。最多一条默认案例对应同一场景，每一行只映射一个步骤。可用 `interval` 指定 1200 到 30000 毫秒的回放间隔，事件时间来自材料。|
|cover|开场 `intro / authors / facts`。事实含 `label / value / proof`，可选 `scene` 及 `metric` 或 `page`。可选 `dial` 含 `amount / total / unit / label / proof / marks`。数量和总量为同一口径的整数，每条 marks 为标签与值的两项数组。可补 `basis / page / scene`。|
|feature|主题 `items[label / status / scene / intro / question / finding / points / proof]`，可加 `module`。points 是标题和解释的二元组列表。补充边界 `note`。|
|team|人员 `people[name / area / work]`。每个交付物填 `label / action / proof`，可加 `scene / module`。另填 `common / source`。分工需有来源，业务凭证只能证明业务动作。|
|review|经验 `lessons[title / observation / change / next / proof]`，可选 `scene`。补充 `note`。|
|close|结束语 `message / signature` 和答疑 `questions[label / page]`。可用 `scene`、一个 `metric / module / object` 跳到具体证据所在页。目标须被本版选中。|
|custom|仅填公开的结构化参数。代码在模型以外显式传入，见文末。|

### 章节选择和演讲时间

- `editions` 按短 ID 索引版本。每个版本用 `order` 列出有序页键。支持 `flags` 布尔字典。页或列表项可加 `when` 指向布尔键。构建时剔除不满足条件的项目，再检查引用。条件开关只控制呈现，公共事实和证据可能仍在文件里，敏感资料应在输入前清理。
- 含演讲助手时，每页 `speech` 写 `priority / core / cue / short / quickCue / bridge`，按[时长规范](timing.md)指定优先级和完整、精简两种讲法，必要时加 `minKeep`。演讲提示随文件公开。每版 `routes` 为路线列表，空列表表示自由浏览。每条写 `name / total / qa / reserve / steps`，单位为整秒。每步为 `[页键,口播,操作,等待,转场,最低保留]`，最后一项不重复计时。页码按各版本的实际顺序换算，P0 和 P1 每版每条路线都必须保留。按需开启 `adapt`、`custom`、`review` 三个布尔值。动态精简和手填总时长需提供至少一条计时路线。
- 可选择组件组合、删减补充页、换章节顺序和更改讲法。没有证据的内容标待核，避免用虚构的真实时点、团队分工或成效凑页数。动态结果行引用的指标在简报版可只保留总体，省去配对明细。单独发布时检查最终文件内嵌数据和文字。

## 验收

`check_deck.cjs` 使用 Node 18+ 与已有 Playwright。必要时在结果目录后依次指定 Playwright 模块和 Chromium 可执行文件的路径。无此工具时用等价浏览器验收。不要对未审查的附件执行脚本。走查离线文件的电脑、手机、平板、大屏，检查自动与手动模式、明暗主题、正常和异常分支、来源、计时、复盘与回退。检查真实口径及无样本、零值、退步的区别，另看截图、触控、完整播放和自定义动作。计时验证包含受控时钟，不能当作真人试讲记录。

仅技能维护或迁移时运行这组示例。重复验证请换新的输出目录。

```sh
python -I -B -X utf8 scripts/test_report.py
python -I -B -X utf8 scripts/report.py assets/report-example.json test-out --base assets/project-example.json --all
node scripts/check_deck.cjs test-out/demo.html qa-demo
```

## 需要专属交互时再读

示例为虚构的预约容量试算。在 `pages` 里加下列章节，在要展示的版本 `order` 里加入 `capacity`。这里演示纯浏览。需要计时时同时写入本章 `speech` 与相应路线。

```json
{"type":"custom","id":"capacity","label":"时段试算","scope":"虚构示意","title":["预约请求，","还差几个时段？"],"content":{"slots":3,"request":5}}
```

项目作者自行编写并核对离线文件 `capacity.js` 和 `capacity.css`。构建命令加 `--browse --addon capacity capacity.js capacity.css`。扩展有与页面相同的脚本权限，仅用于受信代码。禁用联网、远端依赖和敏感操作。

```js
window.ProjectViews.capacity=ui=>({
  render(s,tools,body){
    const n=ui.local(s).count??1;
    const {slots,request}=ui.cfg;
    const free=n*slots-request;
    const pick=ui.select('技师人数',[[1,'一位技师'],[2,'两位技师']],String(n),
      id=>ui.change({count:Number(id)}),'staff-count');
    tools.append(pick);
    const line=ui.el('section','remaining frame');
    line.append(ui.el('h2','',free>=0?'剩余 '+free+' 个时段':'缺 '+(-free)+' 个时段'),
      ui.el('p','',n+' 人 × 每人 '+slots+' 段，已有 '+request+' 个请求。虚构例子，未考虑路程和技能。'));
    body.append(line);
  }
});
```

```css
[data-page=capacity] .remaining{padding:1.2em;display:grid;gap:1em}
[data-page=capacity] .remaining h2{color:var(--teal)}
```

每个工厂收到 `ui`，返回含 `render(state,tools,body,changed)` 的对象。离页需要清理的计时、动画、观察器放进 `leave()`。把文本交给 `ui.el(标签,类名,文本)`，把参数放在 `ui.cfg`，用 `ui.local(state)` 读取、`ui.change(修改项)` 写入当页选择。使用 `ui.proof(证据键)` 回查。用 `ui.jump(页键)` 前先查 `ui.available(页键)`。避免依赖网络和全局变量。按本项目动作另加验收，例如此处应检查换到两位技师、返回一位、切主题与离页回退。
