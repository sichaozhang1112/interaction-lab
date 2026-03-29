## What
- 将仓库源码根目录从 `interaction/` 重命名为 `src/`，并完成关联入口路径收敛。
- 同步更新脚本、测试注入与核心文档中的目录/命令引用，确保日常开发路径一致。
- 补齐并闭环 RFC、测试、代码审查与安全审查文档。

## Why
- `interaction/` 作为源码根目录语义不直观，长期会增加路径理解和维护成本。
- 统一到 `src/` 能降低新人上手成本，减少脚本/文档/测试在路径约定上的偏差。
- 本次在重命名同时完成安全收敛，降低后续 CLI 与动态导入风险。

## How
- 执行目录迁移：`interaction/** -> src/**`。
- 更新执行入口：`scripts/run_visual_test.py`、`tests/conftest.py` 的路径注入统一改为 `src`。
- 更新文档：`README.md`、`AGENTS.md` 的运行命令与目录说明对齐 `src`。
- 安全修复收敛（已纳入本次结果）：
  - 限制动态导入前缀为 `ux.` / `artifacts.` / `nature.`。
  - 增加模块归属校验（`module.__file__` 必须位于 `src/`）。
  - `sys.path` 仅注入 `src`；`width/height` 增加边界（64~4096）。

## Testing
- 详见：`.legion/tasks/rename-interaction-to-src/docs/test-report.md`
- 执行结果：
  - `python3 -m py_compile src/main.py src/unittest.py scripts/run_visual_test.py tests/conftest.py` ✅
  - `pytest -q` ✅（**9 passed in 0.01s**）
  - `rg -n "interaction/" src scripts tests README.md AGENTS.md` ✅（目标范围无残留）
- 审查结论：
  - code review：PASS（无 blocking）
  - security review：**最终 PASS**（已完成阻塞项修复并复审通过）

## Risk / Rollback
- 风险：外部若存在硬编码 `interaction/` 的私有脚本，可能在迁移后失效。
- 回滚：将 `src/` 反向重命名回 `interaction/`，并反向恢复脚本/测试/文档路径替换，随后重跑最小验证门。

## Links
- Plan: `.legion/tasks/rename-interaction-to-src/plan.md`
- RFC: `.legion/tasks/rename-interaction-to-src/docs/rfc.md`
- RFC Review: `.legion/tasks/rename-interaction-to-src/docs/review-rfc.md`
- Test Report: `.legion/tasks/rename-interaction-to-src/docs/test-report.md`
- Code Review: `.legion/tasks/rename-interaction-to-src/docs/review-code.md`
- Security Review: `.legion/tasks/rename-interaction-to-src/docs/review-security.md`
- Walkthrough: `.legion/tasks/rename-interaction-to-src/docs/report-walkthrough.md`
