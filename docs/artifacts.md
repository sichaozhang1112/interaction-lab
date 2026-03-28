# Artifacts 一览

此文档作为 `interaction/artifacts/` 下各可视化组件的集中导读。每个模块均提供一组 `*Unittest` 场景（可配合 `scripts/run_visual_test.py` 直接单独运行），方便快速确认行为或作为 Pyxel 可视化测试的起点。

## 目录结构与通用约定

- **模块路径**：`interaction/artifacts/<name>.py`，可直接通过 `from artifacts import <name>` 引入。`
- **关键词**：约定以大写类命名（如 `Oscilloscope`）、对应 `*Unittest`（如 `OscilloscopeUnittest`）用于 Pyxel `init/update/draw` 驱动。
- **依赖**：多数 artifact 依赖 `Enigma` 编码器，部分再使用 `utils.geometry`、`utils.maths`、`ux.button` 等帮助器，详情见各小节。

## 模块速览

| Artifact | 主要类 / 负责 | 关键方法 | 依赖 | Unittest | 用途概述 |
|---|---|---|---|---|---|
| `enigma.py` | `Enigma` | `encode` / `decode` / `encode_to_vec` / `decode_from_vec` | 标准库 `random` | 无独立可视化测试；依赖方在其 Unittest 中初始化 | 将字符（A-Z、0-9）↔️ 能量值（1..36）的双向映射，支持固定/随机化排列。 |
| `translator.py` | `Word` / `Translator` | `draw` / `_encode_text` / `translate_text(_list)` | `pyxel`、`math`、`random`、`artifacts.enigma`、`utils.geometry` | `TranslatorUnittest` | 将文本分解为能量向量并绘制能量线；封装为 `Word`，负责颜色/布局。`
| `descriptor.py` | `Descriptor` | `set_word` / `draw` | `pyxel`、`artifacts.translator.Word`、`utils.geometry` | `DescriptorUnittest` | 在固定网格中绘制 Word 的能量点与连线，用于可视化“能量结构”。 |
| `oscilloscope.py` | `Oscilloscope` / `OscilloscopeUnittest` | `set_energy` / `draw` / `_init_buttons` | `pyxel`、`utils.geometry`、`ux.button`、`artifacts.translator`、`artifacts.enigma` | `OscilloscopeUnittest` | 模拟示波器：36 颗按键映射文本，选中字后在中心画出 Lissajous 曲线表示对应能量。 |
| `energy_transmitter.py` | `EnergyRing` / `EnergyTransmitter` | `update` / `add_target_energy` / `draw` | `pyxel`、`utils.geometry`、`utils.maths` | `EnergyRingUnittest`、`EnergyTransmitterUnittest` | 通过环形/串联能量环动画呈现能量流动，适合展示动态曲线与键盘输入的映射。 |
| `butterfly.py` | `Butterfly` / `ButterflyUnittest` / `ButterflyEnvironmentUnittest` | `update` / `draw` / `set_destination` | `pyxel`、`math`、`random`、`utils.geometry`、`utils.maths.Range` | `ButterflyUnittest`、`ButterflyEnvironmentUnittest` | 描绘仿真的蝴蝶群，状态机涵盖 `STOP`、`TO_FLY`、`FLY`、`TO_STOP`，配合路径与停靠节点。 |

## 各 artifact 详述

### 1. Enigma
- **职责**：为所有 artifact 提供字符 ↔️ 能量的标准映射，默认是字母顺序，可通过 seed 打乱。
- **亮点方法**：`encode`/`decode`（单字符），`encode_to_vec`/`decode_from_vec`（将能量拆为 `[q, r]` ），可用于几何摆放。
- **应用场景**：Translator、Oscilloscope、EnergyTransmitter 等依赖此类来确定能量级别；Unittest 通常创建带 seed 的 `Enigma` 以确保可观察性。

### 2. Translator
- **核心类**：`Word`（封装文本）、`Translator`（批量转换）
- **功能**：`Word` 将文本编译成一系列 `[q, r]` 向量，`draw()` 通过 `pyxel.line` 连接中心与两个“能量”点，并在相同位置处理颜色冲突。
- **集成**：配合 `Enigma` 提供 `TranslatorUnittest`，会在画面上随机生成 15 个单词并持续绘制；可作为其他 artifact 的数据源（Descriptor/Buttons）。

### 3. Descriptor
- **用途**：在规则网格中可视化 `Word`，将 Energy Grid 中的位置映射到 `pyxel.circb`/`pyxel.line`，形成“能量路径”。
- **接口**：`set_word(word: Word)` 暴露给外部（和 `oscilloscope` 的按键/translator 归一），`draw()` 仅在 Word 存在时渲染。
- **测试**：`DescriptorUnittest` 每隔几个帧生成新单词以展示运动轨迹，并绘制包围框帮助定位。

### 4. Oscilloscope
- **结构**：中心 Oscilloscope + 36 个按钮，按钮通过 `ux.button.Button` 定义外观/交互；按下时调用 `Enigma.encode` 将词转换成能量并传给示波器。
- **呈现**：`Oscilloscope.draw()` 绘制外框与当前能量的 Lissajous 曲线；`OscilloscopeUnittest` 初始化按钮、翻译器、Enigma 并在 `update` 中响应激活。

### 5. Energy Transmitter
- **组成**：`EnergyRing` (继承 `utils.geometry.Oval`) 表示单个能量节点，持有目标能量队列；`EnergyTransmitter` 按照路径创建多个环并负责输入队列。
- **动画**：`EnergyRing.update()` 会在目标值之间来回，改变 `self.update_direction`；`EnergyTransmitter.update()` 会从 `input_energy_list` 中依次分发能量并清理完成项。
- **可视化测试**：`EnergyRingUnittest` 配置随机目标；`EnergyTransmitterUnittest` 创建多个环/字符串，并响应键盘输入，适合搭配 `pyxel.btnp` 观察能量流。

### 6. Butterfly
- **状态机**：`Butterfly` 维护 `BufferflyStatus`（STOP、TO_FLY、FLY、TO_STOP），通过 `update_status`、`update_wing_angle`、`update_position` 实现生命周期。
- **路径与停靠**：可设置 `stop_nodes` 与 `destination`，`generate_fly_path` 生成弧形轨迹；`get_attracted_stop_node`/`get_destination_when_touched` 处理鼠标交互。
- **测试场景**：`ButterflyUnittest` 生成规则网格蝴蝶；`ButterflyEnvironmentUnittest` 附加停靠节点、展示额外 debug 绘制。

## 快速上手

1. 使用 `scripts/run_visual_test.py` 启动任意 `*Unittest`：
   ```bash
   python scripts/run_visual_test.py --class artifacts.translator.TranslatorUnittest
   ```
   默认画布为 1920x1080，可选 `--width / --height / --seed`。
2. 所有 artifact 的 Unittest 均在 `interaction/artifacts/<name>.py` 内定义（名称后缀 `Unittest`），可直接传给 CLI 运行。
3. 若需快速访问类定义，可结合 `rg "class .*Unittest" interaction/artifacts/*.py`（或 `scripts/run_visual_test.py` 的提示）定位文件。

## 参考路径

- 主要模块：`interaction/artifacts/*.py`
- 公共工具：`interaction/utils/`（几何 + 范围）、`interaction/ux/button.py`
- 运行脚本：`scripts/run_visual_test.py`

本文件随 artifact 迭代更新，若添加新模块请同步补充小节与表格。
