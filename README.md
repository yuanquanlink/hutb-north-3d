<div align="center">

# 湖南工商大学 · 北校区 3D

**Hunan University of Technology and Business (North Campus) — Interactive WebGL2 3D Scene**

[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-0f766e?style=flat-square)](https://yuanquanlink.github.io/hutb-north-3d/)
[![Three.js](https://img.shields.io/badge/Three.js-0.175-111827?style=flat-square&logo=three.js)](https://threejs.org/)
[![Blender](https://img.shields.io/badge/Blender-4.5%20LTS-e87d0d?style=flat-square&logo=blender&logoColor=white)](https://www.blender.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-2563eb?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-22c55e?style=flat-square)](LICENSE)

[在线漫游](https://yuanquanlink.github.io/hutb-north-3d/) · [个人网站](https://linkyuan-space.pages.dev/projects/campus/) · [技术实现](#技术实现) · [本地运行](#本地运行) · [已知局限](#已知局限)

</div>

基于 **2026 Google 卫星底图（`z=18`，`0.5257 m/px`）**、**北校区 2026 级官方平面布局** 与实景照片标定，结合 **Blender 4.5.9 LTS** 资产建模与 **Three.js WebGL2 HDR 管线** 构建的浏览器端可自由探索 3D 校园场景（`v10`）。

## 场景预览

| 林荫道（雨后湿石板倒影） | 西大门（百叶铜肋与落日光晕） |
| --- | --- |
| ![雨后林荫道](docs/preview/avenue_wet_sunset.webp) | ![西大门落日](docs/preview/west_gate_sunset.webp) |

| 北校俯瞰（雨后金辉） | 北校俯瞰（晴昼） |
| --- | --- |
| ![北校俯瞰落日](docs/preview/overview_sunset.webp) | ![北校俯瞰晴昼](docs/preview/overview_day.webp) |

| 图书馆与校训石红绸池 | 向阳公寓（2026 新建 14 层） |
| --- | --- |
| ![图书馆与红绸池](docs/preview/library_pond_day.webp) | ![向阳公寓](docs/preview/xiangyang_14f_day.webp) |

| 金梭湖汉白玉拱桥 | 飞舞体育馆与网球场 |
| --- | --- |
| ![金梭湖拱桥](docs/preview/jinshuo_bridge_sunset.webp) | ![飞舞体育馆与网球场](docs/preview/tennis_airdome_day.webp) |

| 追风田径场（8 道跑道与看台） | 图书馆蓝调星空 |
| --- | --- |
| ![追风田径场](docs/preview/track_day.webp) | ![蓝调星空](docs/preview/library_night.webp) |

## 功能亮点（v10）

- **2026 最新校园校准**：以中央红绸雕塑水池为原点 `(0, 0)`，精确对齐雷锋大道、西大门、弧形图书馆与笃行楼、追光楼、博学楼、**向阳公寓（10#学生公寓，14 层）**、**网球场**、飞舞体育馆、**二食堂**、金梭湖、6 环**秋实广场**、追风田径场、**飞跃/飞驰运动场**、追梦学生公寓、北侧双线铁路与 G0401 长沙绕城高速螺旋立交（不含新生报到临时点）。
- **Blender 4.5.9 LTS 建模资产**：导出 `18` 个 GLB（香樟 / 银杏 / 垂柳 / 灌木 / 花坛 / 草簇、百叶铜肋西大门、9 管红绸雕塑、花岗岩校训石、汉白玉拱桥、木桥、飞檐凉亭、气膜体育馆、双头复古路灯、公园长椅、流线轿车、岸石）。
- **HDR 雨后写实渲染**：`HalfFloatType` `EffectComposer`（MSAA×4）→ `GodRays` 丁达尔光晕 → `UnrealBloomPass` → 分色胶片调色 → `ACESFilmicToneMapping`；林荫道采用 FBM 羽化湿石板积水、同心雨滴涟漪与实时倒影。
- **三套大气光照与自由漫游**：`晴昼` / `雨后` / `蓝调` 三套环境光照与体积流云星空；支持鸟瞰环绕与第一人称漫游（`WASD / 方向键`、`Shift` 加速、拖拽环视、水池与建筑碰撞阻挡）；点击地标弹出实拍参考卡。
- **实测性能**：本机 RTX 5060 / 1280×720 下 `40–223 FPS`（晴昼 `49–223 FPS`，雨后/蓝调含多路 `Reflector` 与泛光为 `40–100 FPS`；390px 模拟视口 `80 FPS`），`errors = 0`，动态帧差 `changedPixelsPct = 32.07%`。

## 技术实现

- **引擎与管线**：Three.js 0.175 WebGL2 · 2 级 `CSM` 级联阴影 · Layer 1 反射剔除优化 · `Reflector` 实时水面倒影 · 树叶风摆与逆光 SSS 散射着色器
- **建模与贴图**：Blender 4.5.9 LTS 无头脚本导出（`scripts/blender/`，`join_by_material` 合并材质降 Draw Calls）+ 1K 无缝 PBR 贴图与 Alpha 镂空植物图集（`scripts/prep_textures_v2.py`）
- **工程与部署**：TypeScript 5.8 + Vite 6（`base: "./"` 零后端静态部署）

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

- 虽已引入 Blender 资产与 HDR 后处理，但无实时全局光照（Lumen GI）；校园外围与中景住宅仍为程序化简模，近景树冠仍可辨认透明叶卡边缘。
- `library` 视角降至 `6.0m` 后校训石会部分遮挡前景红绸池水沿；操场/气膜馆/追梦公寓外侧仍可见少量模糊卫星底图过渡；G0401 螺旋匝道西端衔接处仍有轻微折角；竖屏 `390px` 视图天空占比偏高。
- 性能数据仅在本机桌面 Chrome（RTX 5060）及 390px 模拟视口核验（重载视角 `drawCalls` 为 `1.3k–2.1k`），尚未在真机手机、核显设备或 Safari/Firefox 实测。

## 许可证

代码采用 [MIT License](LICENSE)。校园校徽与实拍参考图仅用于个人非商业技术演示。
