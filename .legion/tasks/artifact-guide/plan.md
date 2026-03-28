---
risk: low
tags: []
---

# 计划

## 问题定义
- 仓库缺少一份集中记录 `interaction/artifacts` 中已实现 artifacts 的主文档，阅读者需逐个打开模块才能理解可用组件。
- 当前 `docs/` 下无主要文档可供新成员快速查阅 artifacts 的功能与用途。

## 验收标准
1. 在根目录 `docs/` 下新增 `artifacts.md`，以主文档形式概述关键 artifacts（enigma、translator、descriptor、oscilloscope、energy_transmitter、butterfly）各自职责，并指向其 unittest / 关键类。
2. 文档提供简要结构图或列表，帮助开发者快速拆解每个 artifact 的组成，如主要类、依赖、用途、测试入口。
3. 文档遵循 repo 现有写作语言（中文）并易于维护（清晰小节、可扩展）。

## 假设
- `interaction/artifacts` 中的每个模块即为文档重点；已有 README 之外无需额外外部参考。
- 最终文档仅需“概述”层面，不要求深入解释每行实现细节。
- docs/ 目录可以创建新文件/子文件夹（目前空）。

## 约束
- 避免修改 `interaction/` 下 Python 实现，仅产出文档文件。
- 文档内容需准确反映当前代码状态，不牵扯未来改动。
- 保持 `docs/artifacts.md` 的篇幅适中（<= 2 页），不重复代码细节，仅列关键信息。

## 风险评估
- 级别：Low（纯文档、结构固定、可轻易修正）。

## 目标
- 为开发者提供单一入口，快速理解每个 artifact 的职责、关键类与测试入口，降低阅读门槛。

## 关键要点
1. 按 artifact 模块划分小节，每节说明 classes、unittest、依赖关系与典型用途。
2. 补充“如何快速运行”提示（如引用 existence of `*Unittest` classes）帮助快速探索。
3. 保持格式统一（标题 + list + code pointer），便于未来自动生成/更新。

## Scope
- 允许修改：`docs/`、`.legion/tasks/artifact-guide` 目录（与本任务文档）。
- 禁止修改：其他 `interaction/` 目录、`tests/`、现有 `.legion/tasks/run-visual-test` 文件。

## Design Index
1. 确定 artifacts 列表与每个模块亮点。
2. 规划文档结构（尾部可加“查看路径”或“运行提示”板块）。
3. 编写 `docs/artifacts.md` 内容，附以引用路径/提醒。

## Phase Map
1. 设计（如 plan 描述）。
2. 编写文档（生成 `docs/artifacts.md`）。
3. 审阅（核对描述与代码一致）。
4. 汇报（说明文档位置与主要内容）。
