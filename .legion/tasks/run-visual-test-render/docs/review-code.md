# 代码审查报告

## 结论
PASS

## 阻塞问题（Blocking）
- [ ] 无

## 非阻塞问题（Non-blocking）
- `scripts/run_visual_test.py:40-47` - `instantiate_test_class` 用 `except TypeError` 兜底两次实例化，可能误吞构造函数内部真正的 `TypeError`（不是签名不匹配导致），排障时会被统一改写为 `Cannot instantiate...`，降低可诊断性。
- `scripts/run_visual_test.py:103` - `pyxel.cls(0)` 被硬编码为黑色清屏；若某些 visual test 期望保留自身背景策略或使用其他底色，当前 CLI 行为会覆盖测试场景表达。
- `interaction/ux/cursor.py:35-38` - 端点坐标使用 `int()` 截断（向 0 取整），旋转到特定象限时会有轻微像素偏置；视觉上通常可接受，但会带来细小抖动/不对称感。

## 建议（可维护性/边界/一致性/错误处理）
- `scripts/run_visual_test.py:40-47` - 建议将“签名不匹配”与“构造函数内部异常”区分处理：
  - 方案 A：先用 `inspect.signature` 判断是否支持 `width/height` 参数，再决定调用形态。
  - 方案 B：保留原始异常信息（类名 + 参数 + 原始 traceback 关键片段），避免误判。
- `scripts/run_visual_test.py:59-63, 103` - 建议增加可选参数（如 `--clear-color` 或 `--no-clear`），保持当前默认行为不变，同时给复杂 visual test 留出控制空间。
- `interaction/ux/cursor.py:32-39` - 可将 `int(...)` 调整为 `round(...)` 后再转 `int`（或直接 `round` 返回 int），减少旋转过程中的几何偏置；若要进一步平滑，可将半径与角速度暴露为可配置并在文档中注明推荐值。

## 修复指导
1. **改进实例化错误处理（推荐优先）**
   - 在 `instantiate_test_class` 中先检查构造参数是否兼容，再调用对应构造方式；
   - 若构造失败，错误信息应包含：目标类名、传入参数、原始异常类型与消息。
2. **将清屏策略参数化**
   - 为 CLI 新增 `--clear-color`（默认 `0`）或 `--no-clear`；
   - `wrapped_draw` 按参数决定是否 `pyxel.cls(...)`，避免强耦合单一渲染策略。
3. **优化 cursor 端点取整**
   - 在 `_segment_endpoints` 中改为“先 `round` 再转 int”的坐标生成，验证旋转在四象限视觉一致性。

---

[Handoff]
summary:
  - 已按 scope 审查 `interaction/ux/cursor.py` 与 `scripts/run_visual_test.py`。
  - 未发现阻塞发布的问题，结论为 PASS。
  - 给出 3 条非阻塞改进点，覆盖错误处理、渲染边界与视觉一致性。
decisions:
  - (none)
risks:
  - 当前实例化异常处理可能掩盖真实构造错误，后续定位成本偏高。
  - 清屏颜色硬编码会限制部分 visual test 的表现自由度。
files_touched:
  - path: /Users/ganah/Documents/projects/interaction-lab/.legion/tasks/run-visual-test-render/docs/review-code.md
commands:
  - (none)
next:
  - 若需要提升可维护性，优先落地实例化错误处理改造。
  - 评估是否将清屏策略参数化并补充 CLI 使用说明。
open_questions:
  - (none)
