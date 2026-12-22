# 自定义制作与验收

## 从底稿到可演示作品

在工作目录保留拆解记录和原件指纹。按材料确定读者、信息顺序和页面数量。保持同一内容源，图卡、提词、事实抽屉和图表使用同一口径。先排可读的静态主张，接着再加交互。项目定制代码放任务副本，公开版不能包含私有指纹、原始日志、个人路径或凭据。

有合格原作时，分离原作样式、页面结构、内容和事件，选择最低风险的改法。检查旧版手写事件、重复 ID、缩放、依赖与授权。只运行可信的本次产物。没有原稿时，参考 [呈现拆解](presentation.md) 自行设计。单文件原生 HTML、CSS、JS 可以直接交付；也可以用下列工具。命令以技能根目录为起点，任务输入输出使用独立路径。

## 可选的自定义组装

```sh
python -B scripts/compose.py layout.html deck.html --css style.css --graph links.json --js interactions.js
```

页面里按需放 `<!--pv:css-->`、`<!--pv:lens-->`、`<!--pv:js-->`，每个已选参数对应一个标记。脚本放在页面内容之后，关系工具先于交互代码。没有用到的入口和标记均可省略。标记以外的原有样式与脚本保留。组装器只内联显式资源，图片请使用获准使用的数据 URI。默认拒绝覆盖，`--force` 仅用于本次可重建副本。

在自己的 HTML 上标记节点，每个 `data-pv-id` 全局唯一。节点短名用小写英文开头，可用小写字母、数字、下划线、短横线。用 `data-pv-for="repair inspect"` 标注属于一个或多个场景的模块、数据列或表格行。场景本身也是节点。关系文件只存公开 ID。

```json
{"scenes":{"repair":[["repair","time"],["repair","cost"],["repair","crew"],["crew","ticket"]],"inspect":[["inspect","cost"],["inspect","ticket"]]}}
```

项目自行定义每种边的含义。例如一个维修动作同时影响时长与成本，复核也影响成本。组件不会自动猜依赖或写入样式。每组边必须与对应场景连通。组装器会拦住重复节点、断开的孤岛、未知目标和重复边。它不能核实关系的业务含义。

```js
document.addEventListener("pv:change", ({detail}) => {
  // 使用 detail.scene 更新场景解读，用 detail.edges 中的显式端点绘图。
  // 根据实际卡片位置换算坐标，缩放、换页、字体加载和转屏后重画。
})
document.querySelectorAll("[data-pv-id]").forEach(el =>
  el.addEventListener("click", () => ProjectLens.cycle(el.dataset.pvId)))
```

`ProjectLens.select(id)` 点亮指定场景，`reset()` 解除，`edges(id)` 返回有向边，`related(node)` 查询关联场景。带 `data-pv-for` 的元素收到 `data-pv-state="related"` 或 `"context"`。可用强调线、图形和文字辅助突出选中内容。不要只用颜色区分。默认不删除、不遮挡其他项。文字、按钮和链接用安全 DOM 接口构建。不要把用户原始输入拼进可执行脚本。

## 关系和经营对照

有这类需求时按[数据维度](dimensions.md)选用定制交互或内置组件。使用组件时，正文中放一次 `<!--pv:dimensions-->` 标记，原命令可追加 --dimensions model.json。动作随场景变化，指标需要指向来源对象。检查覆盖范围、分组联结和数值变化。

## 演讲组件

完整汇报在持久导航标记页码与当前页，按[时长规划与演讲助手](timing.md)给 compose.py 追加 `--talk plan.json`。仅组装片段时在合成完整文档后接入。额外检测总预算、开始、翻页、暂停、重置、收起、计时中切换显示模式和已启用的进阶项。公开提示与私人讲稿分开。

## 比较与验收

先复用与当前页面匹配的计划。已有 Node 和 Chrome 可用 [四端验收](views.md)。已有 Playwright 或需快进、滚动时执行 `python -B scripts/check_report.py deck.html plan.json qa-new`。使用有 Playwright 的 Python 和本机 Chromium，可用 `--browser` 指定浏览器。默认离线检查 8 种视口。仅在本次可信的生成文件上跑脚本。自定义布局请改选择器和验收数量。示意如下。

```json
{"steps":[
  {"shown":{".result-row":4},"text":{"main":["样本范围"]},"shot":"overview"},
  {"click":"[data-pv-id=repair]","shown":{".result-row":4,".result-row[data-pv-state=related]":2},"shot":"linked"},
  {"click":"#reset","count":{"[data-pv-state]":0}},
  {"press":"ArrowRight","visible":["#data.active"],"shot":"pipeline"},
  {"min":1200,"fits":["#data.active"]}
]}
```

可选 `sizes` 为宽高数组的列表。每步支持 `min`、`max`、`click`、`press`、`scroll`、`visible`、`count`、`shown`、`text`、`fits`、`shot`。测试定时播放时设顶层 `clock` 为 true，步骤 `advance` 按毫秒快进。截图名只用小写字母、数字、短横线和下划线。输出放新目录。`fits` 适合桌面整屏和禁止裁切的容器。移动端长页要滚到底检查。

**交付前必须回答的五个问题**

1. 历史主张都能定位到新页或有撤下理由吗？原样本和新样本数值不同是否已解释？研究比较、局部试验和整体经营结果是否分开？
2. 桌面首屏和旧稿对应页并排看。标题能否说出主张，基准、结果、口径、限制可否同屏看到？在未点击、点击、恢复三个状态，比较对象仍在吗？
3. 对每条边检查端点与图例，点击共用节点能遍历真实关联吗？是否误把布局顺序当业务依赖？手机上重排有没有错连、断字、溢出和无法返回？
4. 实测最重要的一条讲解路径、一个失败分支、一个反向回查。检查键盘、横滑、深浅色、减少动态效果、分页边界、播放结束与离页暂停。对照截图人工复核，不用通过数代替评价。
5. 离线打开是否可用，源码有没有不该公开的内容？未实测的情况要明示。交付链接指向最终验证的文件。
