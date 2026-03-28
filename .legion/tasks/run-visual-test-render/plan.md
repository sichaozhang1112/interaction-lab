---
risk: low
tags: [visual-test, ux]
---

# 计划

## 问题定义
- `scripts/run_visual_test.py` 直接使用 `pyxel.run(update, draw)`，没有在每帧清空画布，导致动画帧间殘留。
- 运行时仍显示默认操作系统鼠标，而不是由 `ux` 模块统一绘制的自定义指针，体验与主程序不一致。

## 验收标准
1. CLI 每次 draw 之前都会清屏（`pyxel.cls`），不会把上一帧内容保留在画布上。
2. CLI 隐藏系统鼠标光标，改为在每帧 draw 完成后调用 `ux.cursor` 提供的绘制方法，确保 pointer 由项目 UI 自定义。
3. 新增的 `ux.cursor` 模块可被其他组件复用，行为描述写入 plan/context，未破坏现有依赖。

## 假设
- 所有 visual unittest 都可以接受再次调用 `pyxel.cls(0)`（已有部分场景已在自己的 draw 中清屏）。
- Pyxel 鼠标 API 无需额外跨平台处理（`pyxel.mouse(False)` 即可关闭系统光标）。

## 约束
- 仅可编辑 `scripts/run_visual_test.py` 以及 `interaction/ux` 下新增的 `cursor.py`，并更新 `.legion/tasks/run-visual-test-render` 下文档。
- 不改变已有 artifact 逻辑，不新增外部依赖。

## 风险评估
- 级别：Low（仅对脚本/辅助模块进行修改，可快速回滚）。

## 目标
- 使视觉测试脚本的呈现行为与 `interaction` 主程序一致，提供清晰的帧更新和一体化的指针绘制。

## 关键要点
1. `ux.cursor` 抽象一个简洁的十字/圆点组合指针，接受 xy 并用 pyxel 绘制。
2. CLI 在 `pyxel.run` 中 wrap user draw，先 `pyxel.cls` 再执行测试类 draw，最后绘制指针。
3. 鼠标由 `pyxel.mouse(False)` 控制，toggle 并不破坏默认输入逻辑。

## Scope
- 允许修改：`scripts/run_visual_test.py`、`interaction/ux`（新增 `cursor.py`）、`.legion/tasks/run-visual-test-render/*`。
- 禁止修改：其他 artefacts、tests、`.gitignore`、README（除非说明用法变化）。

## Design Index
1. Cursor 绘图类设计（颜色/尺寸/绘制 primitives）。
2. `scripts/run_visual_test.py` 添加 cursor 依赖、关闭系统鼠标、包装 draw 函数。
3. document plan/context，确保新模块可复用。

## Phase Map
1. 计划（已完成）。
2. 实现（修改 script + 新模块）。
3. 验证（分析/运行 `python scripts/run_visual_test.py` 进行人工检查或简要说明）。
4. 评审（更新 `.legion/tasks/.../context.md` 记录关键决策）。
5. 报告（后续可生成 PR body/报告）。
