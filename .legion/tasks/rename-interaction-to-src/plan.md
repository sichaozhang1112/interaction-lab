---
risk: medium
tags: [epic, continue]
---

# 目录重命名：interaction -> src

## 风险/规模分级
- **Risk**: Medium
- **Scale**: Epic
- **Labels**: `epic`, `continue`

## 目标
将仓库根目录下 `interaction/` 重命名为 `src/`，并完成最小必要的导入路径、脚本入口与文档更新，保证现有 pytest 测试可继续通过，产出可直接用于 PR 的完整任务文档。

## 问题陈述
当前项目核心代码目录命名为 `interaction/`，与“通用源码目录 `src/`”习惯不一致。随着模块扩展与工具链集成（脚本、测试、文档）增多，路径约定不统一会提升维护成本与新成员理解成本。

## 验收标准
- [ ] 目录已从 `interaction/` 重命名为 `src/`，且代码内容完整保留。
- [ ] 运行与测试路径更新完成（至少包含 `scripts/run_visual_test.py`、`tests/conftest.py`、关键文档命令示例）。
- [ ] `pytest -q` 在当前环境可通过。
- [ ] 产物完整：`plan.md`、`docs/rfc.md`、`docs/review-rfc.md`、`docs/test-report.md`、`docs/review-code.md`、`docs/review-security.md`、`docs/report-walkthrough.md`、`docs/pr-body.md`。

## 假设 / 约束 / 风险
- **假设**: 代码内部采用 `from utils.../from artifacts...` 形式导入，重命名目录后通过更新 `sys.path` 注入点即可保持兼容。
- **约束**: 仅执行与本次重命名直接相关的改动，不做额外架构重写或行为逻辑变更。
- **风险**: 跨目录重命名会影响脚本、测试和文档入口；若存在遗漏路径，可能出现运行时 `ImportError` 或说明文档失效。

## 要点
- **最小行为改动**: 仅处理目录名与路径引用，不修改业务逻辑。
- **入口优先**: 优先修复实际执行入口（测试、脚本、主程序）与高频文档命令。
- **可回滚**: 保持改动集中，支持快速反向重命名回退。

## 范围
- `interaction/**` -> `src/**`
- `scripts/run_visual_test.py`
- `tests/conftest.py`
- `README.md`
- `AGENTS.md`
- `.legion/tasks/rename-interaction-to-src/**`

## 设计索引 (Design Index)
> **Design Source of Truth**: `.legion/tasks/rename-interaction-to-src/docs/rfc.md`

**摘要**:
- 核心流程: 完成目录重命名，并收敛入口路径（脚本、测试、命令文档）到 `src/`。
- 验证策略: 运行 `pytest -q` 作为回归基线；结合 code/security review 输出风险与回滚说明。

## 阶段概览
1. **Phase 1 设计** - 生成 RFC（standard）并通过 review-rfc 收敛。
2. **Phase 2 实现** - 执行目录重命名与路径修复（engineer）。
3. **Phase 3 验证评审** - run-tests / review-code / review-security。
4. **Phase 4 报告** - 生成 walkthrough 与 PR body。

---
*Created: 2026-03-29 | Updated: 2026-03-29*
