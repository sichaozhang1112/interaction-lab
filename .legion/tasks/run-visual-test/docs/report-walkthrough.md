## 目标与范围
- 解决 plan 中定义的痛点：提供一个可复用的 CLI 脚本来运行任意 Pyxel 视觉单测，并整理运行时/开发依赖，帮助开发者在 repo 根快速启动视觉验证。范围限定在 `scripts/`、根目录依赖文件及 `.legion/tasks/run-visual-test` 相关文档。

## 设计摘要
- 按 plan 构建 CLI，通过 `importlib` + `interaction` 包路径管理导入任意 `interaction.ux` 下的 unittest；支持自定义分辨率与随机种子，并在启动前确保 `pyxel` 可用。依赖清单拆分为 `requirements.txt`（仅 pyxel）和 `dev-requirements.txt`（Black/Isort/Flake8/Mypy/Pytest），使启动与开发环境的依赖一目了然。详见 plan：`../plan.md`。

## 改动清单
- `scripts/run_visual_test.py`
  - 增加 CLI 参数解析与默认类，确保 repo/interaction 两层路径插入 `sys.path`，优雅处理导入、类查找和构造失败。
- `requirements.txt`
  - 明确列出 `pyxel>=1.0.2` 作为运行时依赖，保证脚本运行前可以通过 `pip install -r requirements.txt` 获取核心库。
- `dev-requirements.txt`
  - 枚举 repo 约定的格式化、静态检查与测试工具（Black、Isort、Flake8、Mypy、Pytest），让 dev 环境通过 `pip install -r dev-requirements.txt` 一键准备。
- `.legion/tasks/run-visual-test/docs/test-report.md`
  - 记录 `python3 -m pytest -q` 全量测试的执行与结果，说明测试命令来源与通过状态，便于后续 railing。

## 如何验证
- `python3 -m pytest -q`（详见 `.legion/tasks/run-visual-test/docs/test-report.md`）：在 repo 根执行、使用 dev-requirements 安装依赖，覆盖现有 `tests/` 模块，所有测试均通过。

## 风险与回滚
- `pyxel.run` 仍需手工执行，CLI 本身不会自动化断言；若需要回退，只需移除 `scripts/run_visual_test.py` 并恢复旧的依赖文件。参考 review-code 建议，可进一步增强日志（logger、路径通知）和类型注解以提升可观察性。
- 运行脚本依赖 `pyxel` 能正常安装，在特殊系统上可能因 Pyxel 兼容性失败，可通过 `pip uninstall pyxel` 回退并重新安装指定版本。

## 未决项与下一步
- review-code 提出多个改进点：在路径插入处增加 `logger.debug`、模块级 `logger` 并在关键异常前 `logger.error`；为 `instantiate_test_class` 添加类型注解并拆分构造路径，便于 `mypy` 和未来单元测试；文档/CLI 中明确提示 `pyxel.run` 只能手动验证。这些可作为后续 ticket 分批拆解。
- 下一步：在 `scripts/run_visual_test.py` 中落地上述日志/类型建议，并在 README 或 `.legion` 目录补充使用说明、运行限制与典型示例。
