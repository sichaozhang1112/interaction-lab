---
risk: medium
tags: [continue]
---

# 文件夹重组：将 Butterfly 从 artifacts 迁移到 nature

## 目标
基于 `docs/main-design-doc.md` 的领域划分，完成一次最小可回滚的目录重组：将 Butterfly 从 `interaction/artifacts/` 迁移到 `interaction/nature/`，并保持现有运行入口可用。

## 问题陈述
当前 `Butterfly` 语义上属于自然元素（Nature），但代码位于 `interaction/artifacts/butterfly.py`。这会让目录语义与主设计文档不一致，增加后续扩展（Rain/Wave/Tree 等自然模块）时的认知成本。

## 验收标准
- [ ] `interaction/artifacts/butterfly.py` 已迁移到 `interaction/nature/butterfly.py`。
- [ ] 所有代码引用路径完成更新并可导入（重点：`interaction/unittest.py`）。
- [ ] 保持 `python3 interaction/unittest.py` 的用例注册语义不变（butterfly 两个 unittest 仍可选）。
- [ ] 任务交付产物完整：`plan.md`、`docs/rfc.md`、`docs/review-rfc.md`、`docs/test-report.md`、`docs/review-code.md`、`docs/review-security.md`、`docs/report-walkthrough.md`、`docs/pr-body.md`。

## 假设 / 约束 / 风险
- **假设**: Butterfly 当前只在 `interaction/unittest.py` 被直接导入，迁移影响面可控。
- **约束**: 仅调整最小必要文件，不做额外架构重写；`main-design-doc.md` 保持不变。
- **风险**: 中等（Medium）。属于跨目录重构，若遗漏导入路径会导致运行时 ImportError。

## 要点
- **领域一致性**: 自然元素放入 `interaction/nature/`，artifact 保留“人造装置”。
- **最小变更**: 优先“迁移 + 导入修复”，避免牵引无关模块。
- **可回滚**: 单次迁移可通过反向移动快速回退。

## 范围
- `interaction/artifacts/butterfly.py`
- `interaction/nature/`（新目录与包初始化）
- `interaction/unittest.py`
- `.legion/tasks/folder-reorg-nature-artifacts/**`

## 设计索引
> **Design Source of Truth**: `.legion/tasks/folder-reorg-nature-artifacts/docs/rfc.md`

**摘要**:
- 核心流程: 将 Butterfly 模块迁移到 Nature 目录并更新调用入口。
- 验证策略: 运行 pytest 与导入路径检查；在具备 pyxel 的环境补跑 visual unittest。

## 阶段概览
1. **Phase 1 设计** - 产出 RFC 并经 `review-rfc` 收敛。
2. **Phase 2 实现** - 执行迁移与导入修复（engineer）。
3. **Phase 3 验证评审** - run-tests / review-code / review-security。
4. **Phase 4 报告** - 生成 walkthrough 与 PR body。

---
*Created: 2026-03-29 | Updated: 2026-03-29*
