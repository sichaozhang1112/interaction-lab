# InteractionLab

InteractionLab 是一套基于 Pyxel 的艺术探索体验，围绕能量、变换与动效构建了一系列可视化 artifacts（译码器、示波器、蝴蝶、能量环等）。

## 快速上手

1. 准备环境（Python 3.10+）：
   ```bash
   python3 -m venv .venv
   source .venv/bin/activate
   pip install -r requirements.txt
   ```
2. 运行可视化测试：
   ```bash
   python scripts/run_visual_test.py --class artifacts.translator.TranslatorUnittest
   ```
   - 可以通过 `--width/--height` 自定义画布尺寸，并用 `--seed` 控制随机性。
   - 所有 artifacts 的 `*Unittest` 命名均在 `interaction/artifacts/*.py` 中，可直接传入 `--class`。
3. 运行单元测试（主要覆盖 utils + artifacts 逻辑）：
   ```bash
   pytest -q
   ```

## 目录与文档

- `interaction/`：核心 Pyxel 场景与视觉组件（artifacts、ux 组件、helper utils）。
- `scripts/run_visual_test.py`：可运行任意 `*Unittest` 的 CLI，已处理 `PYTHONPATH` 与 `Enigma` 初始化。
- `docs/artifacts.md`：集中记录各 artifact 的职责、依赖与测试入口（已编写）。
- `tests/`：纯逻辑 pytest 模块，避免依赖 Pyxel 环境。

## 依赖与工具链

- 运行时：`pyxel`、`pyxel` 相关；开发环节：`black`、`isort`、`flake8`、`mypy`、`pytest`（见 `requirements.txt` 与 `dev-requirements.txt`）。

## 参与贡献

1. 阅读 `docs/artifacts.md` 了解现有可视化构件及其测试场景。
2. 编写新 artifact 时保持 `*Unittest` 命名并在 `scripts/run_visual_test.py` 里可选。
3. 修改 Python 代码后建议跑 `black interaction && isort interaction` + `pytest -q`。

更多开发实践可在 `.legion/` 中找到对应 task 文档链条。
