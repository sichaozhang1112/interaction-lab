# README 按主设计文档重写 - Context

## 会话进展 (2026-03-29)
### ✅ 已完成
- 加载 LegionMind skill，并读取 `.legion/` 现有状态。
- 新建任务 `readme-main-design-sync`，完成 `plan.md` 与 `tasks.md`。
- 读取设计真源 `docs/main-design-doc.md` 与当前 `README.md`，确认差异：README 缺少主叙事映射。
- 调用 `engineer` 完成 README 重写：按 Nature / Artifacts / Core Interaction Scenes 三段式重构，并补齐运行命令与入口路径。
- 调用 `run-tests` 产出 `docs/test-report.md`，`pytest -q` 通过（9 passed）。
- 调用 `review-code` 完成复审并收敛为 PASS；阻塞项（缺少 pr-body）已解除。
- 调用 `report-walkthrough` 产出 `docs/report-walkthrough.md` 与 `docs/pr-body.md`。

### 🟡 进行中
- (none)

### ⚠️ 阻塞/待定
- (none)

---

## 关键文件
**`docs/main-design-doc.md`** [read]
- 作用: 本任务设计真源，提供 Nature / Artifacts / Core Interaction Scenes 叙事框架。

**`README.md`** [to-update]
- 作用: 项目入口文档，需要与主设计文档同步。

**`README.md`** [updated]
- 作用: 已完成与 `docs/main-design-doc.md` 的主叙事同步，补充场景-代码入口-命令映射。

**`.legion/tasks/readme-main-design-sync/plan.md`** [created]
- 作用: 唯一任务契约与 Scope 真源。

**`.legion/tasks/readme-main-design-sync/tasks.md`** [created]
- 作用: 阶段任务追踪。

**`.legion/tasks/readme-main-design-sync/docs/test-report.md`** [created]
- 作用: 记录回归测试命令与结果。

**`.legion/tasks/readme-main-design-sync/docs/review-code.md`** [created]
- 作用: 记录代码/文档评审结论（最终 PASS）。

**`.legion/tasks/readme-main-design-sync/docs/report-walkthrough.md`** [created]
- 作用: 汇总本次端到端交付过程与风险回滚策略。

**`.legion/tasks/readme-main-design-sync/docs/pr-body.md`** [created]
- 作用: 可直接复用的 PR 描述正文。

---

## 关键决策
| 决策 | 原因 | 替代方案 | 日期 |
|------|------|----------|------|
| 风险分级定为 Low | 仅文档改动、可回滚、无接口与运行时变更 | Medium + RFC | 2026-03-29 |
| 采用 design-lite，不单独产 RFC | 任务范围小，设计真源已明确存在于 `main-design-doc.md` | 新建 RFC 文档 | 2026-03-29 |
| 继续沿用中文文档语言 | 仓库现有文档/README 主要为中文，符合用户要求 | 改英文 | 2026-03-29 |
| 评审阻塞先补齐再复审 | 首次 review 指出缺少 pr-body，影响交付闭环 | 忽略阻塞直接结束 | 2026-03-29 |

---

## 快速交接
**下次继续从这里开始：**
1. 直接使用 `docs/pr-body.md` 创建/更新 PR 描述并发起 review。
2. 如需进一步优化，可按 review 非阻塞建议给 README 增加“实现状态”标签。

**注意事项：**
- Scope 仅限 `README.md` 与 `.legion/tasks/readme-main-design-sync/**`。
- 不新增根目录 `docs/` 文档，任务产物统一写入 `<taskRoot>/docs/`。

---
*Updated: 2026-03-29 00:45*
