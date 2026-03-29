# RFC（standard）：将根目录 `interaction/` 重命名为 `src/`

## 1. 背景与问题
当前仓库将主要源码放在 `interaction/`，而项目脚本与测试通过手动注入该目录到 `PYTHONPATH/sys.path` 来运行。随着目录演进，`interaction/` 作为“源码根”语义不直观；统一为 `src/` 可降低路径认知成本并符合常见工程约定。

## 2. 目标与非目标
### 2.1 目标
1. 将 `interaction/` 目录重命名为 `src/`。
2. 更新直接依赖该目录名的执行入口与测试注入逻辑。
3. 更新关键开发文档中的命令与路径示例。

### 2.2 非目标
- 不重写模块导入风格（继续保留 `from utils...` / `from artifacts...` 的既有模式）。
- 不进行业务逻辑变更或模块拆分。

## 3. 方案选项
### Option A（选中）：目录重命名 + 入口路径修复
- 执行 `interaction/ -> src/`。
- 修改脚本/测试中的路径注入点（`.../interaction` 改为 `.../src`）。
- 同步更新 README 与 AGENTS 中高频命令示例。

### Option B：保留目录名，仅在文档层抽象为 src
- 代价低，但无法解决真实路径与工程语义不一致问题。

### 选择理由
Option A 变更集中且可回滚，能够一次性收敛目录语义与工具链入口；风险可通过测试与审查控制在可接受范围。

## 4. 变更范围
- 目录迁移：`interaction/** -> src/**`
- 脚本：`scripts/run_visual_test.py`
- 测试：`tests/conftest.py`
- 文档：`README.md`、`AGENTS.md`

## 4.1 实施前清单门（Scope 冻结）
在任何代码改动前，先执行“全仓 `interaction/` 引用清单”收集并冻结为本次实施输入：

1. 扫描范围：仓库内业务代码、脚本、测试与长期文档（`src/**`、`scripts/**`、`tests/**`、`README.md`、`AGENTS.md`）。
2. 形成清单：记录所有需要更新的真实路径引用。
3. 冻结规则：仅修改清单命中的执行相关条目；`.legion/` 历史任务文档允许保留旧路径，不纳入“代码迁移修复”范围。
4. 越界处理：若实现中发现清单外“必须修改项”，先回写 RFC/Context 再纳入执行。

## 5. 兼容性与风险
1. **路径兼容风险**：外部脚本若硬编码 `interaction/` 路径，会在重命名后失效。
2. **命令漂移风险**：文档若遗漏更新，可能误导使用者。
3. **导入风险**：若入口路径注入遗漏，可能触发 `ModuleNotFoundError`。

## 6. 验证计划
1. **回归门**：运行 `pytest -q`，确保现有测试通过。
2. **入口 smoke 门（最小）**：
   - `python3 -m py_compile src/main.py src/unittest.py scripts/run_visual_test.py`
   - `python3 -m py_compile tests/conftest.py`
   目标：验证重命名后关键入口至少可被 Python 解析，无语法或显式路径错误。
3. **入口 smoke 门（增强，条件执行）**：若环境具备 `pyxel + GUI`，执行：
   - `python3 src/unittest.py`（至少可启动并显示场景选择）
   - `python3 scripts/run_visual_test.py --class ux.selector.SelectorUnittest`
4. **残留检查门**：代码与长期文档中 `interaction/` 旧路径引用清零（允许 `.legion/` 历史文档残留）。
5. **审查门**：`review-code` 与 `review-security` 无 blocking。

## 7. 回滚策略
### 7.1 触发条件
- `pytest -q` 失败且 30 分钟内无法定位/修复。
- 关键入口 smoke 门失败（语法/路径解析错误）。

### 7.2 回滚步骤（同一分支内）
1. 将 `src/` 反向重命名回 `interaction/`。
2. 按“实施前清单门”中的文件集合，反向恢复本次路径替换。
3. 确认仓库执行入口回到迁移前路径约定。

### 7.3 回滚后验收
1. `pytest -q` 通过。
2. 关键入口文件可通过 `py_compile`。
3. 残留检查中不存在 `src/`/`interaction/` 混杂导致的错误引用（以回滚前基线为准）。

## 8. 里程碑
1. RFC 收敛（review-rfc PASS）。
2. engineer 执行目录重命名与路径修复。
3. run-tests / review-code / review-security 完成。
4. 生成 walkthrough 与 PR body。
