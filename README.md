<div align="center">

# 湖南工商大学 · 北校区 3D

**Hunan University of Technology and Business (North Campus) — Interactive WebGL2 3D Scene**

[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-0f766e?style=flat-square)](https://yuanquanlink.github.io/hutb-north-3d/)
[![Three.js](https://img.shields.io/badge/Three.js-0.175-111827?style=flat-square&logo=three.js)](https://threejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-2563eb?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-22c55e?style=flat-square)](LICENSE)

[在线漫游](https://yuanquanlink.github.io/hutb-north-3d/) · [个人网站](https://linkyuan-space.pages.dev/projects/campus/) · [技术栈](#技术实现) · [本地运行](#本地运行) · [已知局限](#已知局限)

</div>

基于真实卫星底图（ESRI World Imagery，约 `0.53 m/px`）与 17 张北校区实拍照片标定布局，使用 **Three.js + TypeScript + Vite** 构建的浏览器端可自由探索 3D 校园场景。

## 场景预览

| 北校全景（晴昼） | 西大门与流线型车流 |
| --- | --- |
| ![北校全景](docs/preview/overview_day.webp) | ![西大门](docs/preview/west_gate_day.webp) |

| 图书馆与红绸雕塑池 | 追光楼与弧形红砖广场 |
| --- | --- |
| ![图书馆与红绸池](docs/preview/library_pond_day.webp) | ![追光楼](docs/preview/zhuiguang_day.webp) |

| 金梭湖拱桥与倒影 | 追风田径场（8 道跑道与看台） |
| --- | --- |
| ![金梭湖拱桥](docs/preview/jinshuo_bridge_day.webp) | ![追风田径场](docs/preview/track_day.webp) |

| 追梦学生公寓 | 图书馆蓝调星空 |
| --- | --- |
| ![追梦学生公寓](docs/preview/zhuimeng_day.webp) | ![蓝调星空](docs/preview/library_night.webp) |

## 功能亮点

- **真实地理校准**：以中央红绸雕塑水池为原点 `(0, 0)`，按卫星底图对齐雷锋大道、西大门、弧形图书馆、追光楼、博学楼、飞舞体育馆、金梭湖、追风田径场、追梦学生公寓、北侧双线铁路与 G0401 长沙绕城高速螺旋立交。
- **三套大气光照**：`晴昼` / `黄昏` / `蓝调`，采用程序化 Rayleigh/Mie 大气渐变穹顶 + 3D FBM 无缝动态流云 + 星点夜空与局部克制暖金补光。
- **双模式自由探索**：鸟瞰环绕（OrbitControls）与第一人称漫游（`WASD / 方向键`、`Shift` 加速、拖拽环视），内置水池与建筑旋转碰撞阻挡；点击地标弹出对应实拍照片参考卡。
- **实时反射与性能**：中央水池与金梭湖使用平面 `Reflector` 实时倒影与动态波纹法线，并通过距离门控与 `InstancedMesh` 批处理显著降低 Draw Calls；本机 RTX 5060 / 1280×720 实测 `145–240 FPS`、`errors = 0`（详见 `v5` 渲染报告）。
- **响应式界面**：极简毛玻璃 HUD，竖屏移动视口自动调整 FOV 避免裁切。

## 技术实现

- **引擎**：Three.js WebGL2 (`CSM` 2 级级联阴影、`Reflector`、`EffectComposer` + `UnrealBloomPass` + `ACESFilmicToneMapping`)
- **工程**：TypeScript 5.8 + Vite 6（`base: "./"` 零后端静态部署）
- **材质**：程序化无缝 PBR 贴图（细砖、红陶质感涂料、金属百叶、花岗岩、风化沥青、草坪、2048px 参数化 8 道跑道、Alpha 镂空植物与荷叶贴图）
- **数据来源**：公开卫星影像与北校区实拍照片仅用于校园布局标定与对照卡片展示；严格排除了南校区混入图片。

## 本地运行

```bash
npm install
npm run dev
# 访问 http://127.0.0.1:5179

# 生产构建
npm run build
npm run preview
```

## 已知局限

- 纯 WebGL2 程序化建模（未使用 Blender/摄影测量），秋实广场细部、东侧圆弧综合体、宿舍阳台及远景城市过渡带仍为简化写实表现。
- 980m 正顶视视角下，卫星底图边缘可见矩形边界，底层卫星高速影像与 3D 高架桥存在少量投影错位；部分楼栋层高与东侧建筑用途为依据航拍与公开照片的推断。
- 性能数据仅在本机桌面 Chrome（RTX 5060）及 390px 模拟视口核验，尚未在真机手机或核显设备实测。

## 许可证

代码采用 [MIT License](LICENSE)。校园校徽与实拍参考图仅用于个人非商业技术演示。
