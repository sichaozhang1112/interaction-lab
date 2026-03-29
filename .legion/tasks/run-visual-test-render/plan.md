---
risk: low
tags: [visual-test, ux, continue]
---

# 计划

## 问题定义
- 当前 custom cursor 仍是静态十字 + 圆点，无法体现“两个交错线条以不同速度旋转”的动态反馈要求。
- 需要在尽量少打断人类的前提下完成端到端交付：补齐任务文档产物，并输出可直接用于 PR 的 `pr-body.md`。

## 验收标准
1. `interaction/ux/cursor.py` 的 cursor 渲染为两根交错线条（形成旋转“X”样式），并随时间旋转。
2. 两根线条旋转速度不同（可通过可读参数区分），肉眼可见相位差变化。
3. `scripts/run_visual_test.py` 与 `interaction/unittest.py` 都使用 custom cursor（隐藏系统鼠标 + 每帧绘制），不破坏当前 visual test 启动流程。
4. 产出完整任务文档：`plan.md`、`docs/test-report.md`、`docs/review-code.md`、`docs/report-walkthrough.md`、`docs/pr-body.md`。

## 假设
- `pyxel.frame_count` 可作为轻量时间源，满足 cursor 动画需要。
- 线段端点计算可使用 Python `math`，无需引入新依赖。

## 约束
- 仅可编辑 `scripts/run_visual_test.py`、`interaction/ux/cursor.py`、`interaction/unittest.py`，以及 `.legion/tasks/run-visual-test-render/*` 文档产物。
- 不改变已有 artifact 逻辑，不新增外部依赖。

## 风险评估
- 级别：Low（仅对脚本/辅助模块进行修改，可快速回滚）。

## 目标
- 将 visual test 的鼠标呈现升级为“交错双线 + 不同转速”的动态 cursor，并完成一次可直接发 PR 的交付文档闭环。

## 关键要点
1. 在 `Cursor` 中加入角速度参数，分别驱动两根线段的角度更新。
2. 将旋转计算封装为小型 helper，保证 `draw` 方法可读、可维护。
3. 保持 `run_visual_test.py` 接口稳定，仅按需传递时间源（或在 `Cursor` 内部读取 `pyxel.frame_count`）。

## Scope
- 允许修改：`scripts/run_visual_test.py`、`interaction/ux/cursor.py`、`interaction/unittest.py`、`.legion/tasks/run-visual-test-render/*`。
- 禁止修改：其他 artefacts、tests、`.gitignore`、README（除非说明用法变化）。

## Design Index
1. 旋转光标设计（两根线段、不同角速度、端点计算公式）。
2. Cursor API 兼容性（保持 `draw(x, y)` 使用方式）。
3. 将同一 cursor 接入 `unittest.py` 与 visual test CLI，保证体验一致。
4. 文档与报告产物闭环（test/review/report/pr-body）。

## Phase Map
1. 计划（已完成）。
2. 设计-lite（Low 风险，补充旋转参数与算法）。
3. 实现（更新 cursor 动画 + 接入点校验）。
4. 验证（运行 pytest 与静态检查最小集，记录结果）。
5. 评审与报告（review-code + walkthrough + pr-body）。
