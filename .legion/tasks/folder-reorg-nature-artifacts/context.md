# Context

## Decisions
1. 本任务按 Medium 风险处理：涉及目录迁移与导入路径变更，需先 RFC 后实现。
2. 采用最小重构策略：仅迁移 `butterfly.py` 到 `interaction/nature/` 并更新导入点，不引入额外模块拆分。
3. 安全评审也纳入流程（尽管风险低），确保端到端交付产物完整。

## Progress
- 已创建任务目录与三文件骨架（plan/context/tasks）。
- 已确认关键引用点：`interaction/unittest.py` 依赖 `artifacts.butterfly`。
- 已产出 `docs/rfc.md` 与 `docs/review-rfc.md`，并按审查意见补充了“引用清零验证门”和“客观回滚触发条件”。
- 已通过 engineer 执行迁移：`interaction/artifacts/butterfly.py` -> `interaction/nature/butterfly.py`，新增 `interaction/nature/__init__.py`，并更新 `interaction/unittest.py` 导入到 `nature.butterfly`。
- 已完成验证与评审产物：
  - `docs/test-report.md`：`pytest -q` 通过；受环境缺少 `pyxel` 影响，图形导入/运行验证待补跑。
  - `docs/review-code.md`：CONDITIONAL PASS（无 blocking，建议补图形环境验证）。
  - `docs/review-security.md`：PASS。
- 已完成报告产物：`docs/report-walkthrough.md`、`docs/pr-body.md`。

## Next Steps
- 在具备 pyxel + GUI 环境的机器补跑：`cd interaction && python3 unittest.py`，重点验证 `butterfly` / `butterfly environment` 场景。
- 本地如需提交/开 PR，运行 `/legion-pr` 并使用 `docs/pr-body.md` 作为 PR 描述。
