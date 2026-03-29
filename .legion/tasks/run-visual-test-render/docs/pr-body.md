## What
- 本 PR 聚焦 visual test 场景下的自定义鼠标渲染升级：将 `interaction/ux/cursor.py` 从静态十字+圆点改为双线段旋转样式，并让两条线以不同速度旋转。
- `scripts/run_visual_test.py` 与 `interaction/unittest.py` 均使用同一 custom cursor，统一隐藏系统鼠标并每帧调用 `cursor.draw`。

## Why
- 当前静态 cursor 难以提供动态反馈，不满足“两个交错线条以不同速度旋转”的目标。
- 通过双线段异速旋转，可在不改变交互入口的前提下提升 visual test 的可感知性与演示表达。

## How
- 在 `Cursor` 渲染逻辑中引入双线段旋转计算，分别使用不同角速度随帧计数推进。
- 保持调用方接口与运行流程兼容，并将同一 cursor 接入 visual test CLI 与 `interaction/unittest.py`。
- 本次核心代码改动集中在 `interaction/ux/cursor.py` 与 `interaction/unittest.py`。

## Testing
- 详见：`/Users/ganah/Documents/projects/interaction-lab/.legion/tasks/run-visual-test-render/docs/test-report.md`
- `pytest -q`：通过（`9 passed in 0.02s`）。
- `python3 scripts/run_visual_test.py --class interaction.ux.selector.SelectorUnittest`：当前环境缺少 `pyxel`，未完成端到端渲染验证（需在 Pyxel + GUI 环境补跑）。

## Risk / Rollback
- 风险等级：Low（改动集中在 cursor 视觉层，影响面可控）。
- Code review 结论：PASS，无 blocking（见 review-code 报告）。
- 回滚方式：直接回滚 `interaction/ux/cursor.py` 至改造前版本；脚本入口职责未改变，回退简单。

## Links
- Plan: `/Users/ganah/Documents/projects/interaction-lab/.legion/tasks/run-visual-test-render/plan.md`
- Code Review: `/Users/ganah/Documents/projects/interaction-lab/.legion/tasks/run-visual-test-render/docs/review-code.md`
- Test Report: `/Users/ganah/Documents/projects/interaction-lab/.legion/tasks/run-visual-test-render/docs/test-report.md`
- Walkthrough: `/Users/ganah/Documents/projects/interaction-lab/.legion/tasks/run-visual-test-render/docs/report-walkthrough.md`
