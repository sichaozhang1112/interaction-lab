# 测试报告

## 执行命令
`python3 -m pytest -q`

## 结果
PASS

## 摘要
- pytest 依赖已通过 dev-requirements 列表安装，命令在仓库根目录执行，覆盖已有 tests/ 模块

## 失败项（如有）
- 无

## 备注
- 选用命令原因：仓库依赖要求以 `python3 -m pytest -q` 运行测试。
- 备选：直接 `pytest -q`（等价），或针对特定目录执行，但标准全量测试体现完整 coverage。
