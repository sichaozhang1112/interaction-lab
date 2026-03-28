# Context

## Decisions
1. 明确要求 visual test CLI 手动清屏并统一 cursor 渲染，因此暂不依赖任何 artifact 的自定义 draw 清屏逻辑，只在 CLI 层做一层 `pyxel.cls(0)`。
2. 鼠标由 `ux.cursor` 提供 draw，支持自定义样式和位置控制，并在 CLI 内每帧更新完成后渲染。

## Next Steps
- 实现 `ux.cursor` 模块、修改 `scripts/run_visual_test.py` 包含 cursor hook。
- 更新 `tasks.md` 标注实现/文档状态。
