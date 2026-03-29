# RFC：将 Butterfly 从 `artifacts` 迁移至 `nature`

## 摘要 / 动机
`docs/main-design-doc.md` 将 Butterfly 定义为 Nature（自然元素），但当前实现位于 `interaction/artifacts/butterfly.py`。目录语义与设计文档不一致，会增加后续自然模块（如 Rain/Wave/Tree）扩展时的认知负担。

本 RFC 提议做一次**最小、可回滚**的目录重组：
1. 将 `interaction/artifacts/butterfly.py` 迁移到 `interaction/nature/butterfly.py`。
2. 新增 `interaction/nature/__init__.py`，明确 `nature` 为可导入包。
3. 更新 `interaction/unittest.py` 的导入路径，保持 unittest 注册行为不变。

风险等级：**Medium**（跨目录迁移，主要风险是导入遗漏导致 `ImportError`）。

## Goals & Non-Goals
### Goals
- 目录语义与主设计文档一致：Butterfly 归属 Nature。
- 在不改变行为的前提下完成迁移（`butterfly` 与 `butterfly environment` 两个 visual unittest 仍可选、可运行）。
- 迁移过程可快速回滚。

### Non-Goals
- 不重写 Butterfly 行为逻辑（状态机、路径生成、绘制逻辑保持不变）。
- 不引入新的自然模块（Rain/Wave/Tree）实现。
- 不做大规模 import 规范化或包结构重构（仅改本次迁移必要点）。

## Definitions（术语）
- **Nature**：自然输入域，承载原始/涌现能量元素（依据 `docs/main-design-doc.md`）。
- **Artifacts**：人造装置域，承载信息提取、映射与转换装置。
- **最小迁移**：仅包含文件移动、包初始化、引用修复，不引入行为变更。

## 变更范围
### In Scope
- `interaction/artifacts/butterfly.py`（迁出）
- `interaction/nature/butterfly.py`（迁入）
- `interaction/nature/__init__.py`（新增）
- `interaction/unittest.py`（导入路径更新）
- `.legion/tasks/folder-reorg-nature-artifacts/docs/rfc.md`（本 RFC）

### Out of Scope
- 其他 artifacts/nature 模块迁移。
- `docs/main-design-doc.md` 内容改动。
- 视觉效果、参数、算法层面的行为调整。

## Proposed Design（端到端流程 / 组件边界）
### 设计原则
- **约定大于配置**：按目录语义直接归位模块，不增加兼容开关。
- **单点改动**：以 `interaction/unittest.py` 为当前已知导入入口完成修复。
- **行为不变**：`Butterfly`、`ButterflyUnittest`、`ButterflyEnvironmentUnittest` API 与内部逻辑保持一致。

### 目标目录结构
```text
interaction/
  artifacts/
    ...（不再包含 butterfly.py）
  nature/
    __init__.py
    butterfly.py
```

### 迁移流程
1. 复制/移动 `interaction/artifacts/butterfly.py` 到 `interaction/nature/butterfly.py`。
2. 新建 `interaction/nature/__init__.py`（可为空，或导出 Butterfly 相关类型）。
3. 将 `interaction/unittest.py` 中：
   - `from artifacts.butterfly import ButterflyUnittest, ButterflyEnvironmentUnittest`
   - 更新为 `from nature.butterfly import ButterflyUnittest, ButterflyEnvironmentUnittest`
4. 确认运行入口语义不变：`Unittest._generate_unittests()` 仍注册同名条目。

### 组件边界
- `nature.butterfly` 负责蝴蝶自然行为与对应 visual unittest 场景。
- `artifacts.*` 保持“仪器/装置”职责，不再承载自然实体。

## Data Model / Interfaces（字段、约束、兼容策略）
### 接口稳定性
- 类名与构造签名不变：
  - `Butterfly(position: Point2D, debug=False)`
  - `ButterflyUnittest(width=1920, height=1080)`
  - `ButterflyEnvironmentUnittest(width=1920, height=1080)`
- `Unittest._generate_unittests()` 的 key 不变：
  - `"butterfly"`
  - `"butterfly environment"`

### 约束
- 模块内部对 `utils.geometry.Point2D`、`utils.maths.Range`、`pyxel` 的依赖不变。
- 不引入动态导入或路径回退逻辑，避免复杂性上升。

### 兼容策略
- 本次为**源码导入路径兼容**（更新唯一已知入口），不是运行时双路径兼容。
- 若后续发现外部脚本仍依赖 `artifacts.butterfly`，在后续小补丁中评估是否增加临时 shim（不纳入本次范围）。

## Error Semantics（可恢复性 / 重试语义）
- 主要失败模式：`ModuleNotFoundError` / `ImportError`（路径更新不完整或文件遗漏）。
- 可恢复性：高。通过修正导入路径或回滚文件位置即可恢复。
- 重试语义：
  1. 修复导入后可直接重跑 `python3 interaction/unittest.py`。
  2. 若仍失败，按回滚方案恢复旧路径，再二次实施迁移。

## Security Considerations（滥用/权限/输入校验/资源耗尽）
- 本变更不引入新输入面、网络面、权限面。
- 主要安全相关风险为“错误导入导致可用性下降”（可用性风险），非数据泄露风险。
- 不新增资源消耗路径：算法与渲染调用次数不变。
- 保持现有输入来源（鼠标位置、随机数）和边界处理逻辑不变。

## Backward Compatibility & Rollout（迁移 / 灰度 / 回滚）
### 兼容性结论
- 对仓库内主入口（`interaction/unittest.py`）保持行为兼容。
- 对潜在外部脚本：可能存在破坏性（若硬编码 `artifacts.butterfly`），需在发布说明标注。

### Rollout（执行顺序）
1. 完成文件迁移与 import 修复。
2. 执行验证计划中的导入与运行检查。
3. 若验证通过，保留新结构并更新任务文档产物。

### Rollback（可执行）
触发条件（客观）：
1. 出现 `ModuleNotFoundError` / `ImportError`，且完成一次导入修复后复测仍失败；或
2. 在 30 分钟窗口内无法将仓库内业务代码对 `artifacts.butterfly` 的引用清零。

回滚步骤：
1. 将 `interaction/nature/butterfly.py` 移回 `interaction/artifacts/butterfly.py`。
2. 将 `interaction/unittest.py` 导入恢复为 `from artifacts.butterfly ...`。
3. 若 `interaction/nature/__init__.py` 仅为本次迁移新增且无其他引用，可删除或保留空包（二者均可）。
4. 重跑验证命令，确认恢复。

## Alternatives（替代方案）
### 方案 A：保留原路径，仅在文档层面解释“Butterfly 虽在 artifacts 但语义属 nature”
- 放弃原因：目录语义继续漂移，技术债持续累积，后续自然模块归位标准不统一。

### 方案 B：增加 `artifacts/butterfly.py` 兼容转发（re-export/shim），并新增 `nature/butterfly.py`
- 放弃原因：
  - 短期兼容性更强，但会形成“双入口”，增加维护和排障成本。
  - 当前已知引用点少，直接一次性修复更简洁。

### 选型结论
- 采用“**直接迁移 + 单点导入修复**”以控制复杂度，并通过清晰回滚方案兜底。

## Verification Plan（关键行为→测试/验收映射）
1. **导入路径正确**
   - 验证：`interaction/unittest.py` 可成功导入 `nature.butterfly`。
   - 通过标准：启动时无 `ImportError/ModuleNotFoundError`。

2. **unittest 注册语义不变**
   - 验证：`Unittest._generate_unittests()` 中仍含 `"butterfly"` 与 `"butterfly environment"`。
   - 通过标准：selector 可见并可选中上述条目。

3. **行为不回归（最小 smoke）**
   - 验证：运行 `python3 interaction/unittest.py`，切换到两个 butterfly 场景。
   - 通过标准：场景可 init/update/draw，无异常崩溃。

4. **仓库现有 pytest 不被迁移破坏**
   - 验证：`pytest -q`。
    - 通过标准：现有测试通过（若环境依赖满足）。

5. **影响边界收敛（引用清零）**
   - 验证：全局检索 `artifacts.butterfly`。
   - 通过标准：`interaction/` 与 `tests/` 中业务代码残留引用为 0（允许 `.legion/` 文档命中）。

> 注：若执行环境缺失 pyxel 图形能力，至少完成静态导入验证与 pytest；视觉运行检查在具备图形环境时补跑并记录。

## 风险与缓解
1. **风险：遗漏其他导入点**
   - 缓解：全局检索 `artifacts.butterfly`；如发现额外引用，同步修复。

2. **风险：路径迁移导致本地运行脚本失效**
   - 缓解：在任务报告中明确导入路径变更；必要时追加兼容 shim（后续补丁）。

3. **风险：视觉用例在无图形环境无法完整验证**
   - 缓解：拆分为“导入/静态验证”与“图形运行验证”两段验收，后者在具备 pyxel 环境时执行。

## Open Questions
- 是否存在仓库外脚本/文档仍引用 `artifacts.butterfly`？若有，需要在后续任务中补充兼容层或统一替换。

## Plan（落地执行清单）
### 文件变更点
1. `interaction/artifacts/butterfly.py`
   - 从 artifacts 迁出（删除或替换为兼容桩；本 RFC 推荐删除）。
2. `interaction/nature/butterfly.py`
   - 新增（内容等同原 butterfly 实现）。
3. `interaction/nature/__init__.py`
   - 新增 package init。
4. `interaction/unittest.py`
   - 更新 butterfly 相关 import 到 `nature.butterfly`。

### 执行步骤
1. 完成迁移与导入修复。
2. 运行导入与 smoke 验证。
3. 运行 `pytest -q`（环境允许时）。
4. 记录验证结果与残留问题（若有）。

### 验证步骤（命令级）
- `python3 interaction/unittest.py`（图形环境）
- `pytest -q`

---
**Assumptions**
- 当前直接导入点以 `interaction/unittest.py` 为主，影响面可控。
- 本次遵循“最小改动”策略，不扩展到其他目录重组。
