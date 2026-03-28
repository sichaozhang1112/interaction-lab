---
risk: low
tags: []
---

# 计划

## 问题定义
- 缺少一个项目级的 playbook 供新仓库使用者快速了解当前的命名约定、测试流程与关键决策。
- 现有 `.legion/` 只记录任务级文档，未将长期可复用的惯例或术语集中归档。

## 验收标准
1. 在 `.legion/playbook.md` 中新增或更新章节：Invariants/Conventions、Test Commands、Release/Deploy、Decision Log、Domain Glossary（针对当前仓库相关内容）。
2. 每个章节都植入现有项目实践（如 `interaction/` 模块结构、`scripts/run_visual_test.py` CLI、`pytest -q` 等），确保 future contributors 可复用。
3. 本次变更仅触及 `.legion/playbook.md` 与本任务的 `.legion/tasks/project-playbook/` 文档。

## 假设
- 项目主文档为中文，playbook 亦用中文书写。
- 已记录的 `docs/artifacts.md` 与 `.legion` 任务可作为 playbook 的引用背景。
- playbook 只需反映通用经验，不需详细代码片段。

## 约束
- 不触及源代码，只可修改 `.legion/playbook.md` 和 `.legion/tasks/project-playbook/` 下的文件。
- playbook 内容需尽量普适，可被后续任务直接引用，不含一次性细节。  

## 风险评估
- 级别：Low（文档性质，任何失误可直接修正）。

## 目标
- 为新仓库提供“项目上下文索引”，减少后续需求重复探询与调研成本。

## 关键要点
1. 记录项目命名与目录惯例（Module/UX/Utils/Artifacts）与 lint/test 习惯。
2. 列出可复用的测试命令或 CI 入口（`pytest -q`、`scripts/run_visual_test.py`）。
3. 记录已经做出的决策（如 `scripts/run_visual_test.py` CLI 设计、docs/artifacts.md 结构）、领域术语（Enigma/Word/Artifacts）。

## Scope
- 允许修改：`.legion/playbook.md`、`.legion/tasks/project-playbook/*`。
- 禁止修改：其他 `.legion/tasks` 目录、源代码、`docs/`、`README.md`（除非为本任务）。

## Design Index
1. 规划 playbook 各章节内容（以已有资料为基础）。
2. 撰写/更新 `.legion/playbook.md`。 
3. 记录任务 context 与状态。

## Phase Map
1. 计划（此 plan）。
2. 实现（写 playbook 与相关 `.legion` docs）。
3. 简单 review（自测/查阅），如无测试则跳过。
4. 报告（生成 `docs/pr-body.md` 与 `report-walkthrough` 等）
