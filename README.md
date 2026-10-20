# InteractionLab

自然形态、信息装置与交互场景的视觉实验。当前采用 TypeScript、Three.js 和 Vite；Pyxel 原型已归档，不再作为开发入口。

项目目前处于前期探索阶段，尚无成品。已有场景、模型和效果图用于验证设计方向，不代表正式游戏实现。

## 目录

- `docs/`：文档总入口为 `index.html`；`art/` 存美术方向与档案，`design/` 存设计提案，`technical/` 存技术选型，`prototypes/` 存历史原型说明，`styles/` 存共享页面样式。
- `explorations/rainforest/`：当前 Three.js 项目，包含森林、树木几何、生长与蓝晒实验。
- `explorations/low-poly-models/`：早期低多边形样件预览页面。
- `assets/explorations/`：所有前期探索素材，暂无成品资产。
- `scripts/`：模型生成等辅助脚本。
- `archive/pyxel/`：历史 Python / Pyxel 源代码、测试和运行脚本，仅作参考。

## 运行当前项目

```bash
cd explorations/rainforest
npm ci
npm run dev -- --host 127.0.0.1 --port 5189
```

树木场景：<http://127.0.0.1:5189/cyanotype.html>；森林场景：<http://127.0.0.1:5189/>。若端口已占用，请使用启动日志提供的地址，验证时同步设置 `TREE_URL`。

以上命令均在 `explorations/rainforest/` 执行；仓库根目录没有 npm 项目。环境版本应满足该项目锁定的 Vite 和 TypeScript 依赖要求。

## 验证

```bash
npm run build
npx prettier --check ../../README.md ../../AGENTS.md
npx esbuild tests/growing-tree.test.ts --bundle --platform=node --format=esm --outfile=/tmp/interaction-lab-growing-tree-test.mjs
node /tmp/interaction-lab-growing-tree-test.mjs
TREE_URL=http://127.0.0.1:5189/cyanotype.html node tests/cyanotype-browser.cjs
```

构建包含 TypeScript 检查。浏览器测试需先启动服务器，并提供 Playwright、pngjs 和 Chrome；这些工具目前不在项目依赖清单内，可用 `NODE_PATH` 指定已有模块目录。几何测试使用 Vite 依赖树中的 esbuild。修改代码时，对实际变更文件运行 Prettier 检查。

更详细的实验记录见 [场景说明](explorations/rainforest/README.md)。

设计文档入口：[目录](docs/index.html)、[美术方向](docs/art/art-direction.html)、[美术探索档案](docs/art/art-assets.html)。

素材索引按六个探索方向展示缩略图，并可筛选类型、阶段或文件名；完整文件清单与内容校验见 [inventory.json](assets/explorations/inventory.json)。

## 前期探索素材分类

- `art-references/`：艺术家作品、跨风格参考和早期美术方向。
- `cyanotype/`：蓝晒探索，分为场景 `landscapes/`、单色变化 `color-variants/`、照片损伤 `photo-damage/`、手写 `handwriting/`、植物 `botanical/` 和生成记录 `records/`；`vendor/` 保留相关工具许可。
- `tree-generation/`：树形生成方法参考、树皮实验和树模型截图。
- `rainforest/`：森林与植物构图探索；`visual-studies/` 存概念图与提示词记录，`screenshots/` 存验证截图，`runtime/` 存演示运行素材（模型、绘画分层、配色参考、蓝晒树皮及工具许可）。
- `low-poly-models/`：早期低多边形树和蝴蝶样件，预览页在 `explorations/low-poly-models/`。
- `early-concepts/`：早期整体场景、树与蝴蝶概念素材。

以上目录均位于 `assets/explorations/`。实验代码与可运行页面放在根目录 `explorations/`，不与素材或正式文档混放。Vite 从集中素材目录提供静态资源，构建时复制到产物中；不需要维护重复素材。

## 整理约定

- 文档按类型放入 `docs/art/`、`docs/design/`、`docs/technical/` 或 `docs/prototypes/`；总目录保留在 `docs/index.html`，图片、模型和实验页面不放入 docs。
- 新素材按探索方向放入 `assets/explorations/`，随素材保留来源、许可和生成记录。
- 运行素材目录为 `assets/explorations/rainforest/runtime/`，由 Vite 的 `publicDir` 映射；URL 如 `/models/`、`/cyanotype/` 保持不变。
- 移动文件时同步检查文档链接、图片、锚点、代码加载路径及模型导出路径。
- `node_modules/`、`dist/` 和本地缓存不是源文件，不提交。旧 Pyxel 归档不随日常实验开发改动。

美术文档分为两份：美术方向记录当前主要方向、实现方法和工作入口；美术探索档案保留历次尝试、树木提案、完整参考与素材索引。
