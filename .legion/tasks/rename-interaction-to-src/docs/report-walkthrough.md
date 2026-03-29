# 任务 Walkthrough：rename-interaction-to-src

## 背景
- 本任务目标是将仓库源码目录从 `interaction/` 统一重命名为 `src/`，降低路径语义歧义并对齐常见工程约定。
- 问题来源与约束见任务契约：`/Users/ganah/Documents/projects/interaction-lab/.legion/tasks/rename-interaction-to-src/plan.md`。
- 本次执行范围（scope 绑定）为：
  - `src/**`（由原 `interaction/**` 迁移而来）
  - `scripts/run_visual_test.py`
  - `tests/conftest.py`
  - `README.md`
  - `AGENTS.md`
  - `.legion/tasks/rename-interaction-to-src/**`

## 方案
- 设计依据：`/Users/ganah/Documents/projects/interaction-lab/.legion/tasks/rename-interaction-to-src/docs/rfc.md`
- 采用方案：**目录重命名 + 入口路径收敛（Option A）**
  1. 将 `interaction/` 重命名为 `src/`。
  2. 修复脚本与测试中的路径注入点，统一指向 `src`。
  3. 同步更新高频文档命令示例，避免开发者按旧路径执行。
  4. 按 RFC 验证门执行回归、残留检查与审查闭环。

## 变更清单

### 1) 目录与源码结构
- `interaction/** -> src/**`（已完成）

### 2) 执行入口与测试注入
- `scripts/run_visual_test.py`
  - 路径注入改为 `src`。
  - 完成安全收敛修复：
    - 动态导入前缀限制为 `ux.` / `artifacts.` / `nature.`。
    - 增加 `module.__file__` 必须位于 `src/` 的归属校验。
    - `sys.path` 仅注入 `src`，不再注入 repo 根。
    - `width/height` 增加范围边界（64~4096）。
- `tests/conftest.py`
  - `pytest` 的路径注入从 `interaction` 更新为 `src`。

### 3) 文档与规范
- `README.md`
  - 运行方式与目录说明更新为 `src`。
- `AGENTS.md`
  - 仓库结构、命令示例与路径约定更新为 `src`。

### 4) 过程产物（任务文档）
- `docs/rfc.md`、`docs/review-rfc.md`、`docs/test-report.md`、`docs/review-code.md`、`docs/review-security.md` 已补齐并形成闭环。

## 验证结果
- 测试报告：`/Users/ganah/Documents/projects/interaction-lab/.legion/tasks/rename-interaction-to-src/docs/test-report.md`

### 执行命令
1. `python3 -m py_compile src/main.py src/unittest.py scripts/run_visual_test.py tests/conftest.py`
2. `pytest -q`
3. `rg -n "interaction/" src scripts tests README.md AGENTS.md`

### 结果摘要
- `py_compile`：PASS（退出码 0）
- `pytest -q`：PASS（**9 passed in 0.01s**）
- 残留检查：PASS（目标范围无 `interaction/` 残留引用）
- 代码审查：PASS（无 blocking，见 `docs/review-code.md`）
- 安全审查：最终 **PASS**（已完成阻塞项收敛修复，见 `docs/review-security.md`）

## 风险与回滚

### 当前剩余风险（非阻塞）
- 日志命名存在少量历史字符串（如 `interaction.*`），不影响功能，但会带来轻微排障语义噪音。
- `AGENTS.md` 仍有格式可读性优化空间（不影响本任务验收）。

### 回滚策略
- 触发条件：若后续发现目录迁移导致关键入口不可用，且在短时间内无法修复。
- 回滚步骤（同 RFC）：
  1. 将 `src/` 反向重命名回 `interaction/`。
  2. 反向恢复本次路径替换（脚本/测试/文档入口）。
  3. 重新执行最小验证门（`py_compile` + `pytest -q` + 残留检查）。

## 后续建议
1. 统一 `src/unittest.py`、`src/artifacts/translator.py` 的 logger 命名为 `__name__` 或 `src.*`。
2. 对 `scripts/run_visual_test.py` 增加结构化审计日志，并区分 user-facing 与 debug 错误信息。
3. 在依赖侧逐步固定版本并引入定期漏洞扫描（如 `pip-audit`）。
4. 该任务可作为“目录语义收敛 + 安全修复闭环”模板，复用于后续结构性迁移任务。
