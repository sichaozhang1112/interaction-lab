---
risk: low
tags: []
---

# 计划

## 问题定义
- 当前根目录 `README.md` 只有项目名，没有任何上下文，新成员不知道项目做什么、如何跑、如何查看 artifacts 文档。
- 缺少一个主文档串联 `interaction` 包、辅助脚本、tests、docs 等资源，无法快速理解整体脉络。

## 验收标准
1. 更新 `README.md` 以包含：项目概述、依赖/运行方式、可视化测试脚本用法、docs 资产入口、已配置的测试命令。
2. README 语言为中文（与现有 docs 风格一致），结构清晰，有目录、关键命令片段、链接 `docs/artifacts.md` 等交付物。
3. README 及 `.legion` docs 形成完整交付链：plan → docs/test-report/review-code/report-walkthrough/pr-body。

## 假设
- README 是常见的第一站，保持高层视角即可，不必覆盖每个类的实现。
- 依赖已在 `requirements.txt` 中（若缺少可留 TODO 说明）。
- README 内容更改不会影响当前测试运行或代码逻辑。

## 约束
- 只修改 README 与 `.legion/tasks/readme-overhaul` 下的文档（plan/tasks/context/报告等），其他源代码保持不变。
- 文档内容必须反映当前实现，可适当提及 `scripts/run_visual_test.py` 与 `docs/artifacts.md` 等已存在素材。
- README 语言为中文，不要引入英文模板。

## 风险评估
- 级别：Low（纯文档、结构固定，容易回滚）。

## 目标
- 提供一个自解释的 README，帮助开发者快速了解项目目的、如何跑可视化测试、哪里能找到 artifacts 参考。

## 关键要点
1. 开头概述 InteractionLab 目标与页面/脚本组成。
2. 提供“运行”+“测试”+“文档”三大板块，配合代码片段与路径。
3. 包含明确链接（如 `python scripts/run_visual_test.py`、`docs/artifacts.md`、`pytest -q`）。

## Scope
- 允许修改：`README.md`、`.legion/tasks/readme-overhaul/` 下的辅助文档。
- 禁止修改：其他源文件、先前任务的 `.legion/tasks/run-visual-test`/`artifact-guide` 内容、`.gitignore` 等。

## Design Index
1. 编写 README 草稿（结构 + 核心命令 + 参考链接）。
2. 书写 PR/报告所需的 `.legion/tasks/readme-overhaul/docs/*.md`。
3. 收尾（run-tests/review/report docs、context）确保交付闭环。

## Phase Map
1. 计划（完成此文件）。
2. 实现 README + 相关 `.legion` docs。 
3. 验证（运行 pytest / 记录结果）。
4. 评审（review-code + review-security（如需））。
5. 报告（report-walkthrough + pr-body）。
