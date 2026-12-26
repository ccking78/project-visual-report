# 只更新发生变化的内容

需要迭代同一项目或多个篇幅时使用 `scripts/update.py`。首次构建和后续更新都输出一个新目录，包含独立 HTML 与本地索引 `pvr-state.json`。索引保存输入指纹、对象 ID、成品指纹与构建标识，留在工作区。分享成品只需相应 HTML。一次性生成可以直接沿用原构建器。

## 在技能目录试用

先选择可写的工作目录。下例用技能目录外的相邻目录，路径应替换为实际获准位置。首次生成两份，第二次对比先前结果。不向用户交付不需要的篇幅。

```sh
python -I -B -X utf8 scripts/update.py report assets/report-example.json ../first --base assets/project-example.json --all
python -I -B -X utf8 scripts/update.py report assets/report-example.json ../next --base assets/project-example.json --all --reuse ../first
```

将讲稿复制到工作目录，只改 `editions.demo.routes[0].name` 后替换上述第二条命令的讲稿路径。预期 `files.built` 只有 demo.html，`files.reused` 为 brief.html。两版共同引用的事实、品牌或外表变化会使相关成品一起重建。用 `--edition brief` 可只输出简版，`files.omitted` 列出原目录中本次未选中的版本，原文件保留。

| 路径 | 第一个输入 | 可用选项 |
|---|---|---|
| blueprint | 六层蓝图 | --talk、--logo |
| project | 联动档案 | --table、--talk、--logo |
| report | 独立汇报或讲稿 | --base、--table、--logo、--edition 或 --all、--browse |
| explore | 拆解说明 | --base、--map、--table、--logo、--previous |

`--previous` 为旧业务路径图，供拆解页比较版本。`--reuse` 为上次该命令产生的**自己信任的本地目录**。不要复用第三方交来的 HTML 和索引。哈希用于检查文件一致性，无法证明作者身份。需要执行源码定位或定制扩展时，用 `explore.py --source-root` 或 `report.py --addon` 直接重建。

## 从变动定位复核范围

```sh
python -I -B -X utf8 scripts/update.py explore guide.json ../v1 --base project.json --map map.json --track dispatch approved-notes.txt
python -I -B -X utf8 scripts/update.py explore guide.json --base project.json --map map.json --track dispatch approved-notes.txt --reuse ../v1 --check
```

- `--track ID FILE` 可多次使用。只对明确选定的文件计算摘要，既不解释其内容，也不将内容写入成品。这里 dispatch 表示真实路径图中的节点 ID。对照新旧材料，人工更新发生变化的业务事实、依据、判断与限制，再写入新目录。提取证据和确认结论由作者负责。
- `--check` 运行完整校验并返回差异，不写文件。`inputs` 为变化的输入，`changed` 为有稳定 ID 的内容提示。输入 JSON 消除排版空白后计算指纹，保留键顺序。外表、品牌与追踪文件按原始字节核对。适合核实原始表的版本时，在 analysis 中指定 expectedSha256。若外表发生变化，原校验值会阻止生成，核实新表及旧结论后才更新。
- `scope` 指建议人工复核的范围。`tracked steps` 从所选节点出发，`impact.节点.known` 给出有据依赖链，`uncertain` 在推测或待核的第一段停止。`selected editions` 查篇幅和章节，`outputs` 查产物，`full` 查整个模型。规则、统计口径、全局架构或无法定位的变更扩大复核。提示属于线索，仍要查未绑定的事实与手写讲稿。
- 只有生成所依赖的数据、条件选页结果、篇幅设置、引擎和环境一致，并且此前 HTML 摘要匹配时才复用该篇幅。复用得到独立副本，不链接旧目录。成品缺失或不符则重建。缺少可信状态时去掉 `--reuse`。状态最后写入。输出路径已存在时拒绝覆盖。
- 分别验证变化处和最终文件，重点核对版本、口径、反例和局部选择在不同视口的保持。快照相同只说明相应输入未变，不能替代成品交互验收。小项目的指纹核对可能比直接构建更慢。
