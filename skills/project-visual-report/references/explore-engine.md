# 七视图项目拆解 · 3.0.0

新输入使用 `version = "3.0"`。继续接受此类档案的 `3.0-b2` 旧标记。沿用已通过核对的旧输入时无须转换。

先找到一个用户真正会做的决定，以及一条能改变结论的例外。用 [拆解方法](decompose.md) 核对业务主张、验证环境和例外。已有完整档案时直接进入构建。只处理局部、沿用旧作或工具不足时看文末。

## 1. 选输入，避免重复工作

- **已经有同版本的基础档案、路径和关联说明**。对照本次材料，仅复核变化涉及的定义、证据、上下游和例外。沿用原有 ID、粒度、配色和来源。直接运行下方构建命令，无需模型重写 HTML、逐个交点抄数或再次编写浏览器脚本。
- **已有 3.0 蓝图、联动页面或汇报的基础输入**。复用基础档案的六层蓝图、架构、对象、关联与分析定义。需要补齐的部分按 [项目基础输入](project-engine.md) 处理。汇报的篇幅、人员、计时和口播不进入内部拆解。勿把两种模式首尾拼接。
- **已有 2.2 至 2.6 的项目档案**。可直接核对并沿用 [路径档案](project-map.md)。旧版数据档案的对象 ID、粒度、关系、流转和功能用途按下表投影，核对关联键、分母和时间。只沿用旧作品时可继续用原工具。
- **只有散落资料**。明确版本、环境、授权范围，定位一条有证据的路径。用脚本从已审查的结构、字段定义和脱敏表生成输入。保留稳定 ID。一次登记一个事实，其他模块经 ID 引用。同一说明重复出现时留一份。再扩展到其余场景。内容缺失就写出缺什么与验证办法。

可先对照这两个虚构文件的结构，勿把样例结论放进用户作品。命令从技能目录运行，输出使用获准的新路径。构建只依赖 Python 3.9 以上标准库。

```sh
python -I -B -X utf8 scripts/explore.py assets/explore-example.json out.html --base assets/project-example.json
```

真实项目采用三份输入或在 guide 中内嵌其余两份。下例选用外部表、品牌图和独立路径图，各可选参数仅在相应输入存在时提供。

```sh
python -I -B -X utf8 scripts/explore.py guide.json result.html --base project.json --map map.json --table paired.csv --logo brand.png
node scripts/check_explorer.cjs result.html new-results
```

无需写成品时省略输出文件并加 `--check`。可以追加 `--impact 节点ID` 查看最短依赖链，`--previous 旧路径图.json` 比较同项目两个不同快照。最终目标为可离线双击的单文件。不要拷贝工作目录、连接配置、鉴权字段或完整日志进入页面。每份内嵌输入都能从文件中读出。

## 2. 同一档案驱动七个视图

| 输入 | 要点 |
|---|---|
| project.json | 3.0 基础档案。pages 依次为 blueprint、architecture、data。包含经核对的场景、技术分层和对象关系。对象键短且稳定。无可比数据时 analysis 只填 scope、gap，不能引用不存在的数字占位符。 |
| map.json | 有 project、title、version、scope 以及 nodes、edges、paths、evidence、findings 数组。节点的 details 讲输入、实现、边界与核验。路径按有向边串联，能从界面到达所有节点。流程顺序、调用依赖、一般关联分别标记。有据、推测、待核逐条指定。 |
| guide.json | version 固定为 3.0。id 对齐 map.project，snapshot 对齐 map.version。允许使用内嵌 project、map 替代对应的命令参数。每类只供一份。 |
| 分组表 | 使用与基础档案相同的配对口径。只提供一份 rows 或 --table。先按两侧分别汇总分子分母再求差。为外部表登记 expectedSha256。提供方允许披露配对行时才开启 publishPairs。 |

使用小写字母开头、最多 48 位的英数小写 ID，可含短横线和下划线。guide 的键值集合以示例为准。字段中 `refs` 均为 map.evidence ID 数组。另有基础档案中的凭证 ID，供架构、蓝图和逐条事件引用。先核对证据能支持的范围，再写显示文字和出处。

| 视图 | guide 内容 | 走查重点 |
|---|---|---|
| 全景蓝图 | start 为每个场景给出一组 [路径 ID, 步骤 ID]。可选 headings 以视图 ID 设置 title 两段和 scope。 | 目标、场景、规则、数据、系统和保障按实际关系联动。切换场景后从“拆场景”进入该决定。 |
| 场景拆解 | paths 按路径 ID 指定 scene 和 flow，可选 case。roles 按步骤标注责任人。可选 cases 指定 name、scope、limit、path、proof、steps。 | 点击步骤切换业务、实现和诊断，点击箭头看关系依据。事件中的 node、action、result 逐行绑定蓝图凭证 rows。首列为时点或顺序标识，同秒保留已有顺序。不得用最后一条记录推测未出现的动作。 |
| 技术架构 | modules 把有实现依据的步骤映射到基础模块。可选 symbols 记录每步的一个或多个 file、symbol、note、refs，可成对提供 lines 和 digest。 | 区分文件定位、调用关系、运行回执和真实效果。没有源码时说明契约和待核范围。 |
| 数据维度 | dictionary 为每个对象补齐 node、kind、refs。joinRefs 以 a/b 为键逐条对应基础关系。features 用步骤 ID 对应功能名。uses 用 object、feature、kind、why、missing、refs 描述交点。flows 指定各分支 name、scope、steps 和可选 replay。 | 全景选择对象或放大拖动，关系图切换业务含义与关联键。多对多需核桥接。流转每步写 object、name、method、out、fail、refs，可选 node。用途区分直接、间接、设计中、待核，未映射处保留缺口。 |
| 规则推演 | rules 按规则 ID 组织。每条关联 node、object、refs。没有可靠算式时用空对象并给出 gap。 | 列明输入、单位、边界、基准与假设。试算不写业务系统，不代替真实回放。 |
| 数据分析 | 可选 metrics 以指标 ID 对应 node、read、next、refs，必要时引用 finding。 | 分组、交叉、对比方向和配对使用同一范围。点击反向样本看原数和分母，按定义反查对象。整体解读在分组下单独折叠。缺样本、缺值和零分母分别说明。 |
| 进度诊断 | 可选 tests 按节点给出 change、keep、probe、pass、refs。revisions 按修订 ID 给出 label、node、before、after、scope、refs。closed 只引用有同一步骤修订材料的已确认问题。 | 区分有证事实、风险假设与证据缺口。跨路径同一节点只计一次。仅沿有据依赖递推，推测与待核在第一处停止。版本对照仅比较档案条目，另核项目实际版本。 |

**时点与事件**。replay 要有 scope、kind、refs 和至少两帧 frames。kind 使用历史快照、模拟回放或教学推演。每帧包含 time、label、values、result、reason。values 是该时点可见事实的名称和含单位的文本值。按同日 HH:MM:SS 或同一时区 ISO 日期时间严格递增。跨日用完整日期。切换时点独立读帧，不默认沿用没出现的状态。没有回放就省略 replay 或 cases。逐条展示控制读者的阅读顺序，单文件里仍含获准展示的完整数据。

**规则算例**。每条规则需要 label、note、limit、inputs、steps、decisions、presets 和上述关联项。输入含 id、label、unit 和整数 min、max、value。分类用 options 对应从零开始的索引。小数可先换成最小整数单位。每步含 id、label、unit、detail 和 expr。可选 labels 按从零开始的整数给出业务含义，须覆盖整个结果区间。表达式可用整数、输入或前一步 ID，以及下列前缀数组。

- 二元运算支持 `+ - * // min max < <= = and or`。整除向下取整，除数在整个输入区间须为正。比较返回 0 或 1。条件用 `["if", 条件, 成立值, 其他值]`。不执行文本代码。
- decisions 逐项给出 when、title、why，按顺序取第一个成立项，最后必须给出常数 1 的兜底分支。presets 给出 label、set、expect 和可选的从零开始的 decision。每个预设从原始输入重算，应包含改变结论的边界。预期值来自独立手算或有效证据。
- 例如相邻预约可以相接。第二张预约从第 29 分钟开始时重合 1 分钟，第 30 分钟开始时重合 0 分钟。选择一个可手算的真实边界讲清业务后果。复杂概率模型只陈述有依据的输入与输出，不能用简化算例冒充生产预测。

**源码定位**。仅在授权范围内读取选定的源文件。可用 `--source-root 源码目录` 解析 symbols 所列的 Python 相对路径和限定名，自动补齐行号与文件 SHA-256。已有定位与源文件不一致会中止。也可以单独运行下列命令，selection.json 形如 `{"dispatch.py":["Calendar.check"]}`。工具只做 AST 解析，不导入项目。其他语言使用经复核的相对路径和符号，行号与指纹成对提供。静态定位无法证明线上版本或执行效果。

```sh
python -I -B -X utf8 scripts/locate_symbols.py approved-root selection.json locations.json
```

## 3. 成品验收

用 Node 18 以上、Playwright 和 Chromium。浏览器命令末尾可依次传入 Playwright 模块目录和浏览器可执行文件。输出目录必须新建。安装或改引擎时可先运行 `python -I -B -X utf8 scripts/test_explore.py`。常规交付直接验收实际成品。

1. 看四端截图，核首屏信息、导航收纳、连线、详情可达性。试自动和手动切换、键盘、触摸、浅深主题和本地断网打开。长表允许局部滚动。实际检查的设备与模拟环境分开写明。
2. 在项目上走一条正常路径、一个反例和一条回退路径。查一个源码位置、一份凭证、一个缺口和一处停止传播的依赖。用自己的口径独立复算总体、交叉格、反向配对和无样本格。检测器只能核交互与结构，不能为材料真实性背书。
3. 交付主 HTML 和最值得点开的路径。说明版本、样本、边界与未实测项目。除非用户明确要求，避免传出内部底稿、源码索引和可追溯明细。

只需局部、缺少完整蓝图、业务不适合双维配对、需自定义图形时，可沿用获准原稿和 [数据拆解](atlas.md) 的方法定制。不要为通过构建而发明字段、样本或关系。没有脚本能力时沿同一业务结构手工制作，并按 [四端验收](views.md) 检查实际可用性。
