## Summary

本 PR 将根目录 `README.md` 按 `docs/main-design-doc.md` 的主设计叙事重写为 Nature / Artifacts / Core Interaction Scenes 三段式结构，补齐“概念 → 代码入口 → 运行命令”的对外映射。  
同时完善三个核心交互场景（分形共鸣、混沌捕捉、循环之雨）的实现入口路径说明，降低新读者理解与上手成本。

## Validation

- 测试报告：`.legion/tasks/readme-main-design-sync/docs/test-report.md`
- 执行命令：`pytest -q`
- 结果：PASS（`9 passed in 0.01s`）
- 备注：本次为文档改动，未将 Pyxel 视觉测试作为最小必要门禁项。

## Risk & Rollback

- 风险等级：Low（仅文档与任务交付物更新，无生产代码逻辑变更）。
- 主要风险：README 叙事与实现进度可能存在轻微偏差。
- 回滚方式：直接回退 `README.md` 与 `.legion/tasks/readme-main-design-sync/docs/` 下新增文档即可，无数据迁移与兼容成本。

## Scope

- `README.md`
- `.legion/tasks/readme-main-design-sync/docs/test-report.md`
- `.legion/tasks/readme-main-design-sync/docs/review-code.md`
- `.legion/tasks/readme-main-design-sync/docs/report-walkthrough.md`
- `.legion/tasks/readme-main-design-sync/docs/pr-body.md`
