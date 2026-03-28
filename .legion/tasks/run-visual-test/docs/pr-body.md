## What / Why / How
- **What**：提供 `scripts/run_visual_test.py` CLI 来按 dotted path 加载任意 Pyxel 视觉测试，并确保 `interaction` 包路径已插入 `sys.path`。
- **Why**：降低调用视觉 unittest 的摩擦，避免手动在 `interaction/unittest.py` 切换，并给出明确的运行时/开发依赖列表。
- **How**：通过 argparse 解析参数、动态导入测试类、初始化 `Enigma`，调用可选 `init` 之后把 `update`/`draw` 交给 `pyxel.run`；依赖拆成 `requirements.txt`（pyxel）和 `dev-requirements.txt`（Black/Isort/Flake8/Mypy/Pytest），便于环境准备。

## Testing
- `python3 -m pytest -q`（见 `.legion/tasks/run-visual-test/docs/test-report.md`）

## Risk / Rollback
- `pyxel` 兼容性仍依赖底层环境，若脚本无法启动可先卸载/重装指定版本或在 CI 中锁定 `pyxel`。
- CLI 操作仍需手工执行；若引入自动化测试需额外方案，当前可删除 `scripts/run_visual_test.py` 以撤销。

## Links
- Plan: `.legion/tasks/run-visual-test/plan.md`
- Test report: `.legion/tasks/run-visual-test/docs/test-report.md`
- Review report: `.legion/tasks/run-visual-test/docs/review-code.md`
- Walkthrough: `.legion/tasks/run-visual-test/docs/report-walkthrough.md`
