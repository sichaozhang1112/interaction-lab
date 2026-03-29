# README 按主设计文档重写

## 风险/规模分级
- **Risk**: Low
- **Scale**: 非 Epic
- **Labels**: `plan-only`, `continue`

## 目标
基于 `docs/main-design-doc.md` 重新组织根目录 `README.md`，让项目叙事、模块映射与运行入口一致，便于直接作为 PR 交付。

## 问题陈述
当前 README 偏向工具与运行说明，对“自然元素（Nature）→ 人造装置（Artifacts）→ 交互场景”的主设计叙事覆盖不足。
新读者难以快速理解项目世界观、核心机制与代码目录之间的关系，导致文档与设计源脱节。

## 验收标准
- [x] README 明确呈现主设计文档中的两大域：Nature 与 Artifacts。
- [x] README 覆盖 3 个核心交互场景（分形共鸣、混沌捕捉、循环之雨）并给出对应实现入口路径。
- [x] README 保留可执行的开发命令（运行主程序、visual unittest、pytest）。
- [x] `.legion/tasks/readme-main-design-sync/docs/pr-body.md` 可直接作为 PR 描述。

## 假设 / 约束 / 风险
- **假设**: `docs/main-design-doc.md` 作为本次 README 重写的设计真源。
- **约束**: 仅允许修改 `README.md` 与 `.legion/tasks/readme-main-design-sync/**`。
- **风险**: 文案重写可能与当前实现细节有轻微偏差；通过路径映射与验证命令降低风险。

## 要点
- **设计对齐**: README 的结构以主设计文档为骨架，不再只做工具清单。
- **工程落地**: 每个概念段落都补上代码目录/运行入口，避免“只讲概念”。
- **低打断交付**: 直接产出 test/review/report/pr-body，全流程闭环。

## 范围
- `README.md`
- `.legion/tasks/readme-main-design-sync/**`

## 设计索引 (Design Index)
> **Design Source of Truth**: `docs/main-design-doc.md`

**摘要**:
- 核心流程: 以 Nature / Artifacts / Core Interaction Scenes 三段式重构 README，并映射到 `interaction/` 与 `scripts/` 的实际入口。
- 验证策略: 运行 `pytest -q` 作为回归基线；补充代码评审与 walkthrough/pr-body 文档。

## 阶段概览
1. **Phase 1 - Contract & Design-lite**：建立任务契约、风险分级与范围。
2. **Phase 2 - Implement**：按主设计文档重写 README。
3. **Phase 3 - Verify & Review**：执行测试并生成 review 报告。
4. **Phase 4 - Reporting**：生成 walkthrough 与 PR body。

---
*Created: 2026-03-29 | Updated: 2026-03-29*
