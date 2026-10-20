# InteractionLab

> 历史归档：Pyxel 原型已停止作为开发主线。下文保留旧设计与运行记录；路径以本目录为基准，历史设计文档已位于仓库根目录的 `docs/`。原依赖清单已移除，恢复运行需自行准备 Python、Pyxel 与相应测试工具。当前项目见 [根目录说明](../../README.md)。

InteractionLab 是一个基于 Pyxel 的「能量—信息—随机」交互实验：
自然系统持续产生高熵输入（Nature），人造装置负责采样、可视化、识别与翻译（Artifacts），最终在交互场景中形成可观察、可操控、可输出的数字诗性体验。

---

## 1) 项目概念与设计主轴

项目叙事采用三段式结构：

1. **Nature（自然元素）**：提供不可预测但可采样的动态能量。
2. **Artifacts（人造装置）**：把噪声转为结构、把结构转为语义。
3. **Core Interaction Scenes（核心交互场景）**：在玩家操作下完成能量到信息的闭环。

代码结构映射：

- **自然层**：`src/nature/`
- **装置层**：`src/artifacts/`
- **交互与渲染层**：`src/ux/`、`src/main.py`、`src/unittest.py`
- **脚本与自动化入口**：`scripts/run_visual_test.py`、`tests/`

---

## 2) Nature：原始能量输入

> 关键词：混沌、涌现、递归、生长

- **Rain / Water（雨落与涟漪）**
  - 离散随机脉冲输入；雨滴触发局部响应并扩散衰减。
  - 设计来源：[主设计文档](../../docs/design/main-design-doc.html)
- **Wave（巨浪）**
  - 连续简谐背景能量，作为系统基底节奏。
  - 设计来源：[主设计文档](../../docs/design/main-design-doc.html)
- **Butterfly（蝴蝶群）**
  - 基于 Boids 的群体涌现行为。
  - 当前实现入口：`src/nature/butterfly.py`
- **Tree / Branches（分形树）**
  - L-system 风格的递归几何生长与分叉。
  - 设计来源：[主设计文档](../../docs/design/main-design-doc.html)

> 说明：README 对 Nature 的定义以主设计文档为准；具体代码实现进度可通过 `src/unittest.py` 与视觉测试脚本查看。

---

## 3) Artifacts：信息转化装置

> 关键词：采样、映射、识别、翻译、传输

- **Enigma（密码核心）**：随机映射与解码规则核心
  - `src/artifacts/enigma.py`
- **Dream Catcher（捕梦网）**：交互捕获区域（概念装置，场景中体现）
  - 关联入口：`src/ux/`、`src/unittest.py`
- **Oscilloscope（示波器）**：波形/参数可视化（Lissajous 相关）
  - `src/artifacts/oscilloscope.py`
- **Descriptor（描述符）**：模式识别与投影
  - `src/artifacts/descriptor.py`
- **Translator（翻译器）**：语义输出（像素文字）
  - `src/artifacts/translator.py`
- **Energy Transmitter（能量传输装置）**：自然与装置之间的可视连接
  - `src/artifacts/energy_transmitter.py`

---

## 4) Core Interaction Scenes：三个核心交互场景

### A. 分形共鸣（Fractal Resonance）

- **Nature**：分形树（Tree / Branches）
- **Artifacts**：Oscilloscope + Energy Transmitter
- **交互目标**：调节参数达成谐振，从杂乱波形进入封闭结构并触发信息输出
- **实现入口路径**：
  - `src/artifacts/oscilloscope.py`
  - `src/artifacts/energy_transmitter.py`
  - `src/unittest.py`

### B. 混沌捕捉（Chaos Capture）

- **Nature**：Butterfly（Boids 群体）
- **Artifacts**：Dream Catcher + Enigma Core
- **交互目标**：在捕获范围内采样速度向量并解码为序列化信息
- **实现入口路径**：
  - `src/nature/butterfly.py`
  - `src/artifacts/enigma.py`
  - `src/unittest.py`

### C. 循环之雨（The Cycle of Rain）

- **Nature**：Rain & Ripple + Wave
- **Artifacts**：Descriptor（设计文档中含 Signal Converter 概念）
- **交互目标**：将时空采样信号转为可存档的几何特征码
- **实现入口路径**：
  - `src/artifacts/descriptor.py`
  - `src/unittest.py`
  - 设计参考：[主设计文档](../../docs/design/main-design-doc.html)

---

## 5) 运行与验证命令

### 环境准备（Python 3.10+）

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

### 运行主程序

```bash
python3 src/main.py
```

### 运行视觉测试总入口

```bash
python3 src/unittest.py
```

### 运行单个视觉测试（CLI）

```bash
python3 scripts/run_visual_test.py --class artifacts.translator.TranslatorUnittest
```

可选参数：`--width`、`--height`、`--seed`

### 运行 pytest 回归

```bash
pytest -q
```

---

## 6) 开发约定（简洁版）

- 保持 **Pyxel 场景薄、纯逻辑厚**：把可测试逻辑下沉到 `src/utils/` 或 artifacts 内部纯函数。
- 新增/修改视觉组件时，优先补充或复用 `*Unittest` 场景，并可通过 `scripts/run_visual_test.py` 单独验证。
- 代码提交前至少执行：
  - `black src`
  - `isort src`
  - `pytest -q`
- 文档入口：[HTML 图文文档](../../docs/index.html)。
- 文档叙事以 `docs/design/main-design-doc.html` 为设计真源，README 负责对外映射「概念 ↔ 代码入口 ↔ 运行命令」。
