---
risk: low
tags: []
---

# 计划

## 问题定义
- 仓库缺少一种可复用的方法来快速启动任意一个 Pyxel 视觉单测（目前只能在 `interaction/unittest.py` 中手动切换）。
- 项目缺少明确的依赖清单，导致运行测试/可视化程序前必须猜测或重复安装工具链。

## 验收标准
1. 在 `scripts/run_visual_test.py` 中提供 CLI：可通过 dotted path 指定测试类，自动初始化 `pyxel` 并运行 `update`/`draw`。
2. 新增 `requirements.txt` 与 `dev-requirements.txt`，分别列出运行时与开发依赖（pyxel、black、isort、flake8、mypy、pytest）。
3. 脚本与依赖文档都可以在 repo 根直接使用（无需额外指令），并附带简要使用提示。

## 假设
- 用户会从 repo 根执行脚本，且已经设置好 Python 环境。
- `interaction/` 包可通过 `PYTHONPATH` 加入（脚本里会显式处理）。
- Pyxel 能在当前运行环境安装并与脚本兼容。

## 约束
- 仅可修改 `scripts/`、`requirements*.txt`、`.legion/` 内结构以及必要的辅助文档。
- 避免引入新的大型依赖（只列推荐工具），并确保 `scripts/run_visual_test.py` 不破坏现有模块。

## 风险评估
- 级别：Low（只涉及工具脚本与依赖清单，代码路径独立，可回滚）。

## 目标
- 降低开发者反复运行视觉测试的摩擦，同时提供明确的依赖列表，方便目标快速复现。

## 关键要点
1. CLI 通过 `importlib` 加载任意 test class，默认 `interaction.ux.selector.SelectorUnittest`。
2. 执行时自动设置 `PYTHONPATH=./interaction`，保持与现有启动方式一致。
3. 提供明确的命令行帮助和宽容的错误提示（类找不到、pyxel 缺失等）。

## Scope
- 允许修改：`scripts/` 目录、根目录下的 dependency 文件、`.legion/tasks/run-visual-test/` 文档。
- 禁止修改：`interaction/` 主要逻辑、`tests/` 内容（除非紧密相关）、`.gitignore` 以外的根目录文件。

## Design Index
1. CLI 入口 + 参数解析（类路径、宽高、可选 flag）。
2. 动态导入并执行 `init`/`update`/`draw` 循环（复用已有测试接口）。
3. 提供 `requirements*.txt` 以锁定必要依赖。

## Phase Map
1. 设计（编写 plan + 脚本大纲）。
2. 实现（`engineer` subagent 更新脚本和 dependency 文件）。
3. 验证（运行 `pytest -q` 以确认基础逻辑）。
4. 评审（用 `review-code` 复查改动）。
5. 报告（`report-walkthrough` 产出最终 PR body）。
