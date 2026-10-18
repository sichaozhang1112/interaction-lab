# The living weave / 万物，正在织就

Interaction Lab 的独立三维美术概念，以 TypeScript、Vite、Three.js 实现。保留原 Python/Pyxel 工程，不修改其入口。界面使用轻量 DOM；逐帧模拟完全由 Three.js 运行时管理。

## 运行

需要 Node.js 20.19+ 或 22.12+。

```bash
cd explorations/rainforest
npm ci
npm run dev -- --port 5173
```

打开 http://127.0.0.1:5173/ 。开发服务仅在本机或局域网可访问，没有发布公网。

```bash
npm run build
npm run check
```

构建产物位于 `dist/`。

## 树木几何与生长验证

入口：`/cyanotype.html`。运行 `npm run dev -- --host 127.0.0.1 --port 5187` 后，
打开 http://127.0.0.1:5187/cyanotype.html 。不改变原有森林入口。

这是可自由环绕的程序化三维树生长验证。默认依次叠加蓝晒与半调两层全场景滤镜：蓝晒映射普鲁士蓝与纸白，半调用 45° 圆形网点表达明暗。参数面板可独立开关两层效果，并调节 3–12 CSS 像素的网点大小。
模型使用统一粗糙材质、几何树皮和灯光，不加载图片贴图；后处理使用 GPU 渲染目标纹理。滤镜实现位于 `src/tree-print.ts`，在场景输出颜色转换之后执行，不影响模型几何与生长逻辑。

- `src/growing-tree.ts` 参考并适配 EZ-Tree 1.1.0 的分段转向与径向分枝，保留父子关系和出生时间；主干为定向造型。许可见 `../../assets/explorations/rainforest/runtime/cyanotype/THIRD-PARTY.txt`，并非直接运行原版 EZ-Tree。
- 默认 5541 根枝条，合并为一个网格；索引使用 Uint32。加密主干与粗枝网格，承载真实几何沟槽。
- 枝条从根部沿曲线延伸，同时增粗；父枝到达分叉点后子枝才出生。
- 生长直接更新网格顶点和法线，不使用整树缩放或图片显隐。
- 主干带空间弯曲与扭转；经比例反馈，将高度从 21.5 调整到 16.6、底部半径从 0.62 调整到 0.76。树皮减弱连续纵沟，加入局部横向裂纹和多尺度噪声形成的浅凹凸；斑驳明暗使用顶点颜色，不使用颜色、法线或高度贴图。参数面板可调整几何凹凸强度与线框。
- OrbitControls 支持自由环绕、滚轮缩放、右键平移和触屏双指操作；镜头复位清除旋转惯性。距离仅受防穿透与远裁剪范围约束，不再限制为原来的微小视角变化。
- 提供生长进度、重播、暂停和速度控制；尊重系统减少动态偏好。
- 默认停在成熟状态便于评审。重播为约 95 秒的预设树形生长周期，到成熟后停止；尚非无限分枝或生态模拟。
- 分叉目前是扩展根部的相交曲面，并未实现无缝拓扑焊接。树皮与树形仍待视觉评审，不宣称已复刻目标效果图。

2026-10-12：TypeScript、生产构建、变更文件格式检查通过。
几何测试覆盖父子时序、外向法线、可重复生成、倒放恢复与 32 位索引。
Chrome 桌面与手机视口的像素检查覆盖树木可见性、零纹理请求、几何凹凸变化、生长、暂停重播、自由旋转、缩放和镜头复位。尚未在实体手机上测量性能。

验证命令（浏览器测试需可用的 Playwright、pngjs 和 Chrome，可通过 `NODE_PATH` 指定模块目录）：

```bash
npx esbuild tests/growing-tree.test.ts --bundle --platform=node --format=esm --outfile=/tmp/growing-tree-test.mjs
node /tmp/growing-tree-test.mjs
node tests/cyanotype-browser.cjs
```

## 当前演示：全模型森林

默认入口由 `src/model-garden.ts` 与 `src/model-botany.ts` 构建固定透视相机的 3:2 场景。以前确认的「彩叶与垂花」概念图仅作为配色和构图参考，运行时不加载图片、绘画背景、植物贴片或投影贴图。

- 前景：两侧粉紫色弯曲树干、兰花垂串、红橙赫蕉、杏色和珊瑚色扶桑、紫红朱蕉、蕨类及彩叶植物，底部连成植物带。
- 叶片：具有正反面、厚度和曲率的几何模型；裂叶的孔洞由几何拓扑构成。彩叶纹路来自顶点色，叶脉使用细管模型。
- 中远景：多层分枝树木、树冠、林下植物、远处地形；透视、遮挡、光照和距离雾体现纵深。
- 蛛网、露珠、蜘蛛均为模型，四条锚定丝连接实体枝梢。镜头固定，仅蜘蛛轻微活动，支持暂停及系统减少动态效果设置。
- 场景为选定构图制作的风格化模型；并非照片级复刻概念图。

网页「下载场景」导出 `../../assets/explorations/rainforest/runtime/models/living-weave-model-garden.glb`。开发服务器仅允许本机请求保存固定文件；生产版使用浏览器下载。文件约 9.65 MiB，包含 1,001 个 mesh、18,142 个实例、1 台相机，已检查 **0 张图片、0 个纹理**。使用 `EXT_mesh_gpu_instancing` 复用植物几何，查看器须支持该扩展。GLB 为静态场景，网页蜘蛛的程序动画未烘焙为动画片段。

2026-10-07：TypeScript 严格检查、Vite 生产构建、Prettier 格式检查通过；实际浏览器检查画面、暂停和导出，解析 GLB 确认没有图片及纹理。截图：`../../assets/explorations/rainforest/screenshots/model-garden-reference-revision.png`。本次根据设计图反馈调整渐细枝干与支撑点、重建分层树冠和林下植物、细化弯曲蕨叶与花瓣、增加不对称垂花和彩叶，并扩大蛛网；蜘蛛保持在网的左下区域。植物造型仍为程序化风格化建模，尚未逐株匹配概念图。

## 留档：绘画材质版本

上一版贴图与几何混合场景保留在 `?scene=painted`，实现位于 `src/painted-garden.ts`，素材位于 `../../assets/explorations/rainforest/runtime/painted-garden/`。它不再是默认入口。原始几何花环版本仍可通过 `?scene=modeled` 查看。

## 上一版：固定镜头花环

`?scene=modeled` 展示透视相机的固定角度构图。依据用户手绘草图，左右两侧由多层绿色阔叶、裂叶、蕨叶、垂藤，以及红、杏、紫、橙色花朵铺满整个高度，底部花带连接两侧。中央偏上是一张放大的蛛网，六条固定丝连接两侧枝梢，蜘蛛在网的左下方缓慢织网。花环顶部中央留出观看森林的空间。参考图保存在 `../../assets/explorations/rainforest/screenshots/user-composition-sketch.jpg`。花瓣使用细分曲面，叶片具有弯曲表面与叶脉，树枝具有渐细形态及树皮纹理线。平滑法线与柔和阴影取代原来的低多边形折面。

前景花环与蛛网后方是真实三维森林：渐细树干、板根、树枝和藤蔓构成中景，成片树叶与林下植被沿溪流向深处延伸；距离雾、遮挡和透视缩小建立远景。背景实现位于 `src/forest-background.ts`，并使用实例化叶片与合并树干控制绘制开销。

相机没有拖动、缩放或漫游控制；按钮只暂停或恢复蜘蛛沿蛛丝的动作。尊重系统减少动态效果设置。植物边框随窗口高度重新排布，保持贴合边缘；相机始终固定。

实现位于 `src/botanical.ts` 与 `src/botanical.css`。旧雨林场景保存在 `src/forest.ts`，使用 `?scene=forest&palette=living` 访问；各艺术家配色小样仍使用原来的森林。

## 旧版森林观察

- **林间**：溪流、树冠、巨叶和花群构成的主视角。
- **织网**：靠近前景蛛网，观察蜘蛛循螺旋路线添加丝线。约 36 秒完成一个循环。
- **漫游**：自动移动相机，沿溪流观察空间层次。
- **暂停 / 继续**：暂停风、动物、织网、水波和粒子；相机仍可操作。
- 拖动旋转，滚轮缩放，双击回到林间；手动拖动会退出自动漫游。

## 美术与实现

固定随机种子生成阔叶树、板根、棕榈、藤蔓、蕨类、折面巨叶及四种花色。曲折溪流在高密度植被之间留出呼吸空间。灰绿距离雾、暖光束、珊瑚色侧光、花粉与轻量 bloom 构成湿润的空间氛围。

18 只蝴蝶使用独立翼片和眼斑，7 只鸟沿不同高度的轨迹飞行。蜘蛛包含独立腿部关节；18 条放射丝线、4 条锚定桥丝和逐渐显示的 11 圈螺旋丝组成网。运动是美术程序动画，不是生物或张力物理模拟。

所有场景网格均程序生成，当前不需要下载模型或纹理。刚性植被部件按材质合并，保留动态根节点。复用材质与基础几何，限制像素比以控制渲染负担。依赖安装后不需要在线 CDN。该概念尚未接入正式装置逻辑、声音或 GLB 导出。

## 验证记录

2026-10-06：TypeScript 严格检查、Vite 生产构建、Prettier 格式检查通过。实际 Codex 浏览器中检查首屏、织网近景、漫游、暂停与恢复；未观察到 console error/warn。截图保存在 `../../assets/explorations/rainforest/screenshots/rainforest-wide.jpg` 与 `../../assets/explorations/rainforest/screenshots/rainforest-web.jpg`。

## 色彩小样

打开 `/color-studies.html` 查看四组同构图配色对照，点击图片可进入相应动态雨林。配色数据在 `src/palettes.ts`，通过 `?palette=mist|coral|dusk|celadon` 应用。仅带有有效配色参数的预览会改变颜色；无参数入口现采用已选择的「繁花共生」融合配色。`&sample=1` 隐藏界面，并把动画固定在第 16 秒，用于可比较的小样截图。静态对照图位于 `../../assets/explorations/rainforest/runtime/palettes/`。

第二轮色彩研究参考霍克尼《Garrowby Hill》、卢梭《The Dream》、马蒂斯《The Snail》、德兰《Charing Cross Bridge, London》、基希纳《Street, Dresden》及欧姬芙《Jack-in-the-Pulpit No. IV》。官方馆藏或艺术家基金会来源链接附在小样页中；色值为场景转译，不是原作精确采样。六个新参数为 `hockney`、`rousseau`、`matisse`、`derain`、`kirchner`、`okeeffe`。新小样同时降低雾密度和 bloom，采用 NeutralToneMapping 保留鲜明色相。上一轮图版保存在 `/color-studies-muted.html`。

第三轮：`/contemporary-colors.html` 包含 Nicolas Party《Red Forest》(2022)、Shara Hughes《Rift》(2025)、Beatriz Milhazes《Rio azul》(2016–2018) 及 James Jean《Bear》(2024) 的配色转译。参数分别为 `party`、`hughes`、`milhazes`、`jean`。来源为艺术家官网或其代理画廊。上一轮页面增加了本轮入口。

## 繁花共生 · 融合版

旧版 `/?scene=forest&palette=living` 采用绿色树木与绿植，红、杏、紫、橙四种花色交织的融合配色。以深翡翠绿树干、不同明度的绿色树冠与清透蓝绿溪流承托花色；额外加入 6 簇混色花丛，共 24 株，鸟与蝴蝶沿用同一组花色。之前各位艺术家的独立配色参数仍可查看。
