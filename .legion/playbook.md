# Playbook：项目上下文索引

## Invariants / Conventions
- `interaction/` 目录分工明确：`artifacts/` 放可视化构件、`ux/` 放 UI 组件、`utils/` 放纯逻辑/几何/数学辅助，所有模块按功能划分、命名保持简洁明了（PascalCase 类、snake_case 函数）。
- Artifact 相关类若要可视化测试，需要配套 `*Unittest`，命名即为模块名 + `Unittest` 后缀（如 `TranslatorUnittest`）。
- 所有 UI 逻辑应保持依赖 Pyxel 的最小化；纯逻辑优先写在 `utils/` 中以便 pytest 运行。
- 已习惯先用 `scripts/run_visual_test.py` 启动单个测试类，该脚本会自动调整 `PYTHONPATH` 与 `Enigma` 初始化，是探索 artifact 的首选工具。

## Test Commands
- `python scripts/run_visual_test.py --class artifacts.XXX.XXXUnittest`：运行任意 artifact 可视化场景，可加 `--width/--height` 自定义分辨率，`--seed` 保证 determinism。
- `pytest -q`：执行 `tests/` 中的纯逻辑单元测试（`utils` + `artifacts`），不依赖 Pyxel，可在编辑后快速验证。
- `black interaction && isort interaction`：格式化整个 `interaction/` 包，保持一致风格（配合 `flake8`/`mypy` 时也可先行格式化）。
- `flake8 interaction --max-line-length=100` / `mypy interaction --ignore-missing-imports`：在需更严格校验时可以运行。

## Release / Deploy
- 当前仓库未设具体部署流程。如需发布 demo，可考虑借助 Pyxel 内置 `pyxel.run` 执行 `interaction/main.py`，或在 future task 中添加打包脚本（记录在 `.legion/tasks/<task-id>/context.md`）。

## Decision Log
| 决策 | 背景 | 链接 |
|---|---|---|
| 统一 `scripts/run_visual_test.py` 作为 visual unittest CLI | 免去手动复制 `interaction/unittest.py` 中的初始化逻辑 | `.legion/tasks/run-visual-test/plan.md` + `scripts/run_visual_test.py` |
| 文档集中在 `docs/artifacts.md` 记录 artifacts 结构 | 方便快速查阅每个 artifact 的职责与测试入口 | `.legion/tasks/artifact-guide/docs/report-walkthrough.md` |
| README 更新为中文速览，指向 docs + scripts | 降低 newcomer 阅读门槛，保持与项目中文档风格一致 | `.legion/tasks/readme-overhaul/docs/pr-body.md` |

## Domain Glossary
- **Artifact**：`interaction/artifacts/` 下的可视化构件（词、示波器、蝴蝶、能量环等）。
- **Enigma**：字符 ↔️ 能量映射器，所有 artifact 通过 `encode`/`decode` 共享同一套能量空间。
- **Word**：`Translator` 的输出结构，代表一串字符的能量向量，可用于 `Descriptor`、按钮等构造。
- **EnergyRing / EnergyTransmitter**：以几何环表示能量流的动画模块，可响应键盘输入并展示动态状态。
- **ButterflyUnittest**：蝴蝶群行为模拟，包含状态机（STOP、TO_FLY、FLY、TO_STOP）与路径规划。

Playbook 会随主要任务进展更新；新增常见决策或术语时，请向此文件追加条目，并在对应 `.legion/tasks/<task>/docs/` 中链接。
