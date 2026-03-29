# 目录重命名：interaction -> src - Context

## 会话进展 (2026-03-29)
### ✅ 已完成
- 加载 LegionMind skill 并读取 `.legion/` 现有状态。
- 确认当前无工作区代码改动，可安全执行一次目录级重命名任务。
- 新建任务 `rename-interaction-to-src`，并创建 `plan.md`（Risk=Medium, Scale=Epic）。
- 生成 `docs/rfc.md` 并完成 `review-rfc` 收敛（最终 PASS）。
- 调用 engineer 完成实现：`interaction/` 重命名为 `src/`，并更新 `scripts/run_visual_test.py`、`tests/conftest.py`、`README.md`、`AGENTS.md` 路径引用。
- 完成验证：`py_compile` + `pytest -q`（9 passed）+ 残留检查（目标范围内无 `interaction/`）。
- 完成代码评审：`docs/review-code.md`（PASS / 无 blocking）。
- 完成安全评审：初版发现 blocking，修复后复审 `docs/review-security.md` 为 PASS。
- 生成报告产物：`docs/report-walkthrough.md` 与 `docs/pr-body.md`。

### 🟡 进行中
- (none)

### ⚠️ 阻塞/待定
- (none)

---

## 关键文件
**`.legion/tasks/rename-interaction-to-src/plan.md`** [created]
- 作用: 唯一任务契约与 Scope 真源。

**`.legion/tasks/rename-interaction-to-src/context.md`** [created]
- 作用: 记录执行过程、决策与交接。

**`.legion/tasks/rename-interaction-to-src/docs/rfc.md`** [created]
- 作用: 目录重命名设计真源（含清单门、验证门、回滚 runbook）。

**`.legion/tasks/rename-interaction-to-src/docs/review-rfc.md`** [created]
- 作用: RFC 对抗审查与收敛结果（最终 PASS）。

**`src/**`** [renamed]
- 作用: 原 `interaction/**` 代码目录整体迁移后的新源码根。

**`scripts/run_visual_test.py`** [updated]
- 作用: 路径注入改为 `src`，并补充导入 allowlist、模块归属校验与分辨率边界。

**`tests/conftest.py`** [updated]
- 作用: pytest 注入路径从 `interaction` 切换到 `src`。

**`README.md`** [updated]
- 作用: 文档中的目录映射与运行命令统一到 `src`。

**`AGENTS.md`** [updated]
- 作用: 仓库布局、命令与风格约定路径统一到 `src`。

**`.legion/tasks/rename-interaction-to-src/docs/test-report.md`** [created]
- 作用: 记录 py_compile / pytest / 残留检查结果。

**`.legion/tasks/rename-interaction-to-src/docs/review-code.md`** [created]
- 作用: 代码正确性与可维护性评审结论。

**`.legion/tasks/rename-interaction-to-src/docs/review-security.md`** [created]
- 作用: 安全审查结论（最终 PASS）。

**`.legion/tasks/rename-interaction-to-src/docs/report-walkthrough.md`** [created]
- 作用: 交付 walkthrough，总结变更、验证、风险与回滚。

**`.legion/tasks/rename-interaction-to-src/docs/pr-body.md`** [created]
- 作用: 可直接复用的 PR 描述正文。

---

## 关键决策
| 决策 | 原因 | 替代方案 | 日期 |
|------|------|----------|------|
| 风险分级设为 Medium | 涉及跨目录重命名，影响脚本/测试/文档入口 | Low + design-lite | 2026-03-29 |
| 规模标签设为 Epic | 目录级变更影响面跨多个文件类型（代码+文档+任务产物） | 非 Epic | 2026-03-29 |
| 先 RFC 再实现 | 保证重命名映射、回滚步骤与验证门可追溯 | 直接改代码 | 2026-03-29 |
| 采用“清单门”冻结执行边界 | 降低目录级重命名遗漏风险 | 直接检索后即时改动 | 2026-03-29 |
| 安全阻塞先修复再复审 | 保持可放行状态并减少后续 PR 风险 | 带阻塞结束任务 | 2026-03-29 |

---

## 快速交接
**下次继续从这里开始：**
1. 直接使用 `docs/pr-body.md` 作为 PR 描述发起 Review。
2. 若需补充增强项，可单开后续任务处理 logger 命名与审计日志细化。

**注意事项：**
- scope 以 `plan.md` 为准，不做无关重构。
- 所有任务过程产物写入 `.legion/tasks/rename-interaction-to-src/docs/`。

---
*Updated: 2026-03-29 01:46*
