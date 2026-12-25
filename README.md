# 圣诞山谷小镇

在雪夜山谷里步行、升降视角或观看自动导览。可以追着火车从道口走到站台，看摩天轮转动、居民招手和圣诞老人跳舞。

[公网主站](https://christmas-valley-town.steeplapel64.chatgpt.site/) · [GitHub Pages 镜像](https://caohong286.github.io/christmas-valley-town/)

## 游览操作

| 操作 | 按键或控件 |
|---|---|
| 移动与加速 | WASD 移动，Shift 加速 |
| 转向与抬头 | 拖动鼠标，或使用方向键 |
| 升降相机 | 按住 Q 上升，按住 E 下降。R4A1 树高 18 米，相机上限为距脚下地面 37.8 米 |
| 跳跃 | 空格 |
| 和居民互动 | 点击人物。点击车站前的圣诞老人可以看他跳舞 |
| 前往景点 | 点击圣诞树、小站、冰湖或摩天轮。手机可以使用屏幕移动与升降按钮 |

## 建模与验收

1. **CP01 与早期迭代。** 先确定圣诞树、村庄房屋、轨道、摩天轮与夜景的比例和构图。MiniMax Code 在 Blender 内用 Python 生成和调整场景，ChatGPT 负责设计拆解及复验。R1 到 R3 逐轮调整取景、列车重叠、谷壁与地形。
2. **R4A 开放铁路。** 将原来的环线改成从后方洞门进入、穿过弯道和平交道、经过站台与道岔，再跨石拱桥出谷的线路。列车采用一台机车加四节客厢。站台停车、道口开闭和车轮连杆都使用这条中心线的里程。
3. **R4A1 静态复验。** 返工集中在道岔轮面承托、石拱桥接缝与连杆几何。用 Blender 5.3 重开保存后的工程运行验证器，191 项通过，0 项失败，6 项未测。未测范围包括连续碰撞扫掠与人物步态等动态项目。网页以通过静态复验的 `christmas_planet_CP02_R4A1.blend` 为源。

原始 Blender 工程、建模脚本和逐项验收记录保存在制作工作区。本仓库提供网页源码、可直接游览的构建产物和网页使用的模型。

## 从 Blender 到网页

1. 在制作工作区以后台模式打开保存的 R4A1 工程，运行 `scripts/export_town_web.py`。导出脚本在内存中合并静态地物，保留机车、车厢、轮组、吊厢等节点；为居民手臂和平交道栏杆整理铰点，再输出原始 GLB。站台箱子的位置也在导出阶段调整。
2. 使用 gltfpack 的 Meshopt 压缩生成 `dist/client/town.glb`。制作时使用 `-cc -vpf -vp 16 -kn -km`，保留脚本查找的节点名与材质名。
3. 导出 `dist/client/town.json`，附带每 0.25 米采样的轨道、地形高程网格、建筑碰撞范围、停站里程、树高和按灯串顺序排列的灯珠坐标。Blender 的 Z 向上坐标换算为网页的 Y 向上坐标。
4. esbuild 打包前端模块与 Worker。Three.js 通过 GLTFLoader 和 MeshoptDecoder 载入场景。GitHub Pages 镜像允许对 GLB 进行分段下载和单段重试；分段不可用时回退到常规加载，页面还提供静态图集入口。

## 交互与动画实现

| 模块 | 实现 |
|---|---|
| 相机与碰撞 | [app.js](src/app.js) 将输入拆成水平移动和离地高度。地形插值提供高度基准，Q/E 每秒升降 6 米，举升上限为实测树高的 2.1 倍。跳跃有独立的速度与重力状态。 |
| 树灯 | [garland.js](src/garland.js) 将压缩模型中位置重合的顶点和相邻三角面归为独立灯珠，再与 Blender 导出的 792 个中心及其顺序匹配。同一灯珠的所有三角面使用一个沿串序号。GPU 用序号与时间推进色相和发光强度，色带从一颗灯珠流向相邻灯珠。树顶星光由发光材质和叠加光晕渲染。 |
| 列车与道口 | [train-motion.js](src/train-motion.js) 按线路里程计算巡航、减速、停站 5 秒和发车。引擎按前后轴间距采样路线确定各车辆朝向，轮组角度取行进距离除以轮半径，侧连杆跟随两个曲柄销。车头抵达前落杆，尾车清空后抬杆。 |
| 摩天轮与人物 | [town-engine.js](src/town-engine.js) 驱动轮体，吊厢施加反向旋转保持竖直。点击使用射线检测，人物转向访客时触发招手或圣诞老人舞步。 |
| 两分钟导览 | [tour.js](src/tour.js) 定义构图、时间和镜头过渡。制作工作区的 `scripts/render_town_tour.mjs` 启动本地网页并逐帧调用 `window.townCapture.draw(time)`，用 Chromium WebGL 渲染 720 × 1280、24 fps、120 秒画面。FFmpeg 编码 H.264 并混合真人合唱与问候。 |

## 本地运行与部署

安装 Node.js 22.13 或更新版本，在仓库根目录运行以下命令。

```sh
npm ci
npm run build
npm start
```

默认地址为 `http://127.0.0.1:8080`。可用 `PORT`、`TOWN_HOST`、`TOWN_ORIGIN`、`TOWN_DB_PATH` 设置端口、监听地址、站点来源和持久化数据库位置。

- [Node 服务](server/node.js) 用同一进程提供静态文件与 `/api/visits`，并用 SQLite WAL 存储计数。主站使用 [Worker](server/worker.js) 与 D1，迁移位于 [drizzle](drizzle/)。
- [共享计数](server/visits.js) 按北京时间换日。首次进入网页游览时发送匿名会话标识，同一标签页同一天重复进入只计一次。一次新会话由数据库触发器累加日计数。镜像请求主站的同一个计数接口。
- `main` 保存网页源码及可运行资源，`gh-pages` 发布静态镜像。镜像可单独加载 3D 资源，游览计数依赖主站 API。

## 录音来源

- 《Jingle Bells》由 James Lord Pierpont 作词作曲。网页和新版视频使用 Team APG 真人合唱的演唱节选，做了节奏、响度与循环处理。录制者为 Sean Kief，资料由 DVIDS 提供。[录音与署名](dist/client/audio-credits.html)
- 男声由 Jimbo Wales 录制，女声来自 Lingua Libre 的 Flame, not lame，圣诞老人由 Bollenator 配音。儿童角色用动作和字幕问候。[网页音频来源](https://christmas-valley-town.steeplapel64.chatgpt.site/audio-credits.html)
