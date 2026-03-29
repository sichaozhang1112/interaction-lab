## What
- 本 PR 完成一次最小目录重组：将 `Butterfly` 从 `interaction/artifacts/butterfly.py` 迁移到 `interaction/nature/butterfly.py`，并新增 `interaction/nature/__init__.py`。
- 同步更新 `interaction/unittest.py` 的导入路径到 `nature.butterfly`，保持 `"butterfly"` / `"butterfly environment"` 两个 visual unittest 条目语义不变。

## Why
- `docs/main-design-doc.md` 将 Butterfly 定义为 Nature 元素，现有目录放置在 artifacts 与领域语义不一致。
- 该不一致会提高后续自然模块扩展与维护认知成本；本次通过最小变更对齐设计语义。

## How
- 按 RFC 执行“迁移 + 单点导入修复”：
  - 迁移模块文件到 `interaction/nature/`
  - 新增 `nature` 包初始化
  - 修复 unittest 入口导入
- 不引入行为逻辑改动，不扩展到其他模块重构。

## Testing
- 详见：`.legion/tasks/folder-reorg-nature-artifacts/docs/test-report.md`
- 结果：`pytest -q` 通过（`9 passed`）。
- 限制：当前环境缺失 `pyxel`，导致 `interaction/unittest.py` 与 `interaction/nature/butterfly.py` 的导入/图形验证受限（`ModuleNotFoundError: No module named 'pyxel'`）。

## Risk / Rollback
- Risk
  - 外部脚本若仍引用 `artifacts.butterfly` 可能发生导入失败。
  - 当前仅完成无图形环境验证，视觉运行级验证待补。
- Rollback
  - 将 `interaction/nature/butterfly.py` 回移至 `interaction/artifacts/butterfly.py`；
  - 恢复 `interaction/unittest.py` 导入路径；
  - 复跑 `pytest -q` 与导入检查。

## Links
- Plan: `.legion/tasks/folder-reorg-nature-artifacts/plan.md`
- RFC: `.legion/tasks/folder-reorg-nature-artifacts/docs/rfc.md`
- Code Review: `.legion/tasks/folder-reorg-nature-artifacts/docs/review-code.md`（CONDITIONAL PASS）
- Security Review: `.legion/tasks/folder-reorg-nature-artifacts/docs/review-security.md`（PASS）
- Walkthrough: `.legion/tasks/folder-reorg-nature-artifacts/docs/report-walkthrough.md`
