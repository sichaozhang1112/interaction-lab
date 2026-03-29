# Walkthrough 报告：README 与主设计文档同步

## 1. 目标与范围

**任务目标**：基于设计真源 `docs/main-design-doc.md` 重写根目录 `README.md`，使项目叙事（Nature / Artifacts / Core Interaction Scenes）、代码入口映射与运行验证命令保持一致，并补齐可直接用于提 PR 的交付文档。

**本次范围（严格绑定 scope）**：
- `README.md`
- `.legion/tasks/readme-main-design-sync/**`

## 2. 设计摘要（Design Summary）

- 设计契约来源：`/Users/ganah/Documents/projects/interaction-lab/.legion/tasks/readme-main-design-sync/plan.md`
- 设计真源（等价 RFC 参考）：`/Users/ganah/Documents/projects/interaction-lab/docs/main-design-doc.md`
- 采用方案：按三段式结构重写 README
  1) Nature（自然输入）
  2) Artifacts（信息转化装置）
  3) Core Interaction Scenes（三个核心交互场景）
- 交付策略：在文档叙事之外补足工程落地信息（实现入口路径 + 可执行命令 + 测试引用），确保“可读且可执行”。

## 3. 改动清单（按模块/文件）

### A. 根文档
- `README.md`
  - 重建整体叙事结构，显式引入 Nature / Artifacts / Core Interaction Scenes。
  - 为核心概念补齐代码目录映射（`interaction/nature/`、`interaction/artifacts/`、`interaction/ux/`、`interaction/main.py`、`interaction/unittest.py`、`scripts/run_visual_test.py`、`tests/`）。
  - 补充三个核心场景（分形共鸣、混沌捕捉、循环之雨）及对应实现入口路径。
  - 保留并明确运行与验证命令（主程序、visual unittest、单场景 visual test、`pytest -q`）。

### B. 任务交付文档
- `.legion/tasks/readme-main-design-sync/docs/test-report.md`
  - 记录最小必要回归测试：`pytest -q` 通过（`9 passed in 0.01s`）。
- `.legion/tasks/readme-main-design-sync/docs/review-code.md`
  - 指出阻塞项：缺少 `pr-body.md`。
- `.legion/tasks/readme-main-design-sync/docs/report-walkthrough.md`（本文件）
  - 形成可供人工 review 的详细走查报告。
- `.legion/tasks/readme-main-design-sync/docs/pr-body.md`
  - 生成可直接粘贴到 PR 的描述，闭环阻塞项。

## 4. 如何验证

### 已执行验证
- 命令：`pytest -q`
- 预期：全部测试通过，无失败用例
- 实际：PASS（`9 passed in 0.01s`）
- 证据：`/Users/ganah/Documents/projects/interaction-lab/.legion/tasks/readme-main-design-sync/docs/test-report.md`

### 建议补充（可选）
- 命令：`python3 interaction/unittest.py`
- 预期：视觉测试总入口可正常启动并切换场景
- 备注：本次为文档改动，未作为最小必要门禁项。

## 5. 风险与回滚

**风险评估**：Low（仅文档层改动，不涉及运行时代码与接口变更）。

**主要风险点**：
- README 叙事与当前实现进度可能存在轻微偏差（设计项与实现项并存）。

**缓解措施**：
- 为关键概念提供代码入口路径；
- 以 `docs/main-design-doc.md` 作为设计真源；
- 通过 `pytest -q` 确认未引入逻辑回归信号。

**回滚方案**：
- 直接回退 `README.md` 与本任务目录文档文件到上一版本；
- 无需数据迁移、无需服务重启、无需兼容层处理。

## 6. 未决项与下一步

**未决项**：
- 建议项（非阻塞）：在 README 的 Nature/场景段落补“实现状态（已实现/设计中）”标签，进一步降低读者误解成本。

**下一步**：
1. 使用 `docs/pr-body.md` 发起 PR。
2. 在 PR review 中重点确认“设计叙事 ↔ 代码入口映射”的准确性。
3. 若 review 采纳建议项，再进行一次 README 文案微调（不改 scope 外文件）。
