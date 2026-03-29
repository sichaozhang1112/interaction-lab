# Context

## Decisions
1. 明确要求 visual test CLI 手动清屏并统一 cursor 渲染，因此暂不依赖任何 artifact 的自定义 draw 清屏逻辑，只在 CLI 层做一层 `pyxel.cls(0)`。
2. 鼠标由 `ux.cursor` 提供 draw，支持自定义样式和位置控制，并在 CLI 内每帧更新完成后渲染。
3. 本次 cursor 采用“同中心双线段 + 异速旋转”方案，时间源使用 `pyxel.frame_count`，保持 `Cursor.draw(x, y)` 调用兼容。

## Progress
- 已完成 `interaction/ux/cursor.py` 改造：从静态十字+圆点改为双线段旋转样式，两条线角速度不同。
- `scripts/run_visual_test.py` 保持现有接入方式（隐藏系统鼠标 + 每帧调用 `cursor.draw`），无需额外改动。
- 已产出验证与评审文档：
  - `docs/test-report.md`（pytest 通过；visual test 因缺少 pyxel 未完成 E2E）
  - `docs/review-code.md`（PASS，无 blocking）
  - `docs/report-walkthrough.md`
  - `docs/pr-body.md`

## Next Steps
- 在具备 GUI + pyxel 的本地环境补跑：`python3 scripts/run_visual_test.py --class interaction.ux.selector.SelectorUnittest`。
- 人工验收双线异速旋转观感（相位差、跟手性、是否抖动）。
