# 白树 / Dream Tree

依据用户确认的黑底灰白树概念图制作的独立、静态三维资产。主要分叉位置和主干 S 形转折在 `skeleton.mjs` 中逐项定义；随机种子只决定命名叶群内的次级排列，不生成随机树形。此前雨林入口保持不变。

参考图：[已确认的单树概念图](../../../assets/explorations/art-references/dream-tree-concept-v2.png)。

## 使用

- 本地预览：<http://127.0.0.1:5174/tree.html>
- 下载：<http://127.0.0.1:5174/models/dream-tree.glb>
- 模型文件：`../../../assets/explorations/rainforest/runtime/models/dream-tree.glb`
- 旋转：拖动；缩放：滚轮或触控捏合；重置按钮恢复参考正面。
- 青红边缘色偏可开关、调节强度。该效果仅在浏览器后处理实现，GLB 不包含屏幕色偏、预览灯光、背景或地面。

## 资产说明

坐标为米制、Y 向上、参考正面朝 +Z，根部原点 `(0, 0, 0)`。尺寸约 **8.32 × 11.02 × 3.97 m**（宽 × 高 × 深），可以在宿主软件中等比缩放。

- 30 个具名网格、2 个中性灰白粗糙 PBR 材质。
- 902 片独立闭合薄片叶，合并为 28 个具名叶群；没有树冠球体、图片贴片或纹理。
- 118,028 个存储顶点、131,970 个三角面，GLB 4,438,032 字节（约 4.23 MiB）。部分顶点因折面法线拆分。
- `01_ContinuousTrunk_Buttresses_BranchUnions`：经过隐式融合和简化的主干、板根与主要枝干，为一个连通表面。
- `02_TaperedTwigs_Petioles`：渐细的末端枝条与叶柄，通过几何重叠连接主干和叶片。
- `Crown_*`：对应参考轮廓各层次的叶群。

这是根据单幅参考重新建模的资产，背面和纵深为补充设计，并非扫描还原。模型没有骨骼、风动画、UV 展开或 LOD；整体不是一个可直接用于打印的单一水密实体，细枝和叶片以分离网格重叠连接。叶片轮廓比概念图更具多边形概括感。

## 生成与验证

在 `explorations/rainforest` 目录运行，依赖沿用项目的 Three.js 0.180.0，无在线模型服务：

```bash
npm ci
node tree-asset/generate.mjs
node tree-asset/validate.mjs
npx prettier --write tree-asset/stats.json tree-asset/validation.json
npm run check
npm run build
npm run dev -- --port 5174
```

- `skeleton.mjs`：主干、分叉控制点/半径、28 个命名叶群位置和尺度。
- `generate.mjs`：根部与木质骨架融合、网格简化、几何叶片与细枝生成。
- `write-glb.mjs`：标准 glTF 2.0 静态模型写出，不需要私有扩展或实例化扩展。
- `validate.mjs`：检查 GLB 头、缓冲区读取、索引、有限坐标、单位法线、零退化面、根部 Y=0、木质主体单连通，以及没有图片/纹理。
- `stats.json` / `validation.json`：实际生成与验证记录。
- `../src/tree-preview.ts` / `.css` / `../tree.html`：实际从 GLB 加载的预览，包含 OrbitControls、柔和灰阶照明、多重采样抗锯齿及可控青红后处理。

2026-10-07：实际浏览器中完成 GLB 载入、正面与侧面观察、缩放、重置、色偏关闭及强度调节检查。最终截图位于 `../../../assets/explorations/rainforest/screenshots/dream-tree-front.jpg` 和 `../../../assets/explorations/rainforest/screenshots/dream-tree-side.jpg`。构建同时覆盖旧雨林与新树资产预览。
