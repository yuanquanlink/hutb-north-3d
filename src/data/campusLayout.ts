// 湖南工商大学北校区真实地理标定数据（来源：ESRI sat18 0.5257m/px + 官方实景照片）
// 原点 (0, 0) = 中央红绸雕塑水池中心 (px: 906.8, 644.7)；+X 东，+Z 南，-Z 北

export const SAT_META = {
  worldW: 1211.32,
  worldH: 942.14,
  centerX: 128.91,
  centerZ: 132.12,
  pondRadius: 19.2,
};

export type MoodId = "day" | "sunset" | "night";

export interface CampusPlace {
  id: string;
  title: string;
  category: "出入口" | "教学" | "景观" | "运动" | "住宿" | "生活" | "交通";
  x: number;
  z: number;
  photo?: string;
  tag: string;
  note?: string;
  camPos: [number, number, number];
  camTarget: [number, number, number];
}

export interface RectBuildingSpec {
  id: string;
  title: string;
  category: CampusPlace["category"];
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  rotDeg: number; // Three.js Y-up CCW degrees
  floors: number;
  style: "terracotta-teach" | "grey-teach" | "red-dorm" | "white-dorm" | "canteen" | "village" | "zhuimeng" | "service" | "midrise";
  photo?: string;
  roofPergola?: boolean;
  rooftopSign?: boolean;
}

export interface ColliderBox {
  x: number;
  z: number;
  hw: number;
  hd: number;
  rotRad: number;
}

// 关键景点与漫游机位（全部经 sat18 像素标定）
export const CAMPUS_PLACES: CampusPlace[] = [
  {
    id: "overview",
    title: "北校俯瞰",
    category: "景观",
    x: 20,
    z: 20,
    photo: "./photos/aerial.jpg",
    tag: "实景航拍对照",
    camPos: [-230, 175, 290],
    camTarget: [30, 6, 15],
  },
  {
    id: "aerial_match",
    title: "图书馆航拍",
    category: "教学",
    x: 0,
    z: 0,
    photo: "./photos/aerial.jpg",
    tag: "官方航拍同角",
    camPos: [-110, 78, 172],
    camTarget: [15, 8, -22],
  },
  {
    id: "west_gate",
    title: "西大门",
    category: "出入口",
    x: -222,
    z: 66,
    photo: "./photos/west_gate.jpg",
    tag: "实拍确认",
    camPos: [-270, 7.2, 81],
    camTarget: [-216, 5.2, 63],
  },
  {
    id: "library",
    title: "图书馆与红绸池",
    category: "教学",
    x: 0,
    z: 0,
    photo: "./photos/library.jpg",
    tag: "实拍确认",
    camPos: [-68, 6.2, 22],
    camTarget: [4, 7.2, -12],
  },
  {
    id: "zhuiguang",
    title: "追光楼",
    category: "教学",
    x: -174,
    z: -26,
    photo: "./photos/zhuiguang.jpg",
    tag: "实拍确认",
    camPos: [-218, 16, 48],
    camTarget: [-168, 10, -24],
  },
  {
    id: "boxue",
    title: "博学楼",
    category: "教学",
    x: -108,
    z: 106,
    photo: "./photos/boxue.jpg",
    tag: "教学楼区",
    camPos: [-170, 26, 158],
    camTarget: [-106, 10, 102],
  },
  {
    id: "air_dome",
    title: "飞舞体育馆",
    category: "运动",
    x: 195,
    z: 34,
    tag: "气膜体育馆",
    note: "位于图书馆东侧环路旁",
    camPos: [140, 26, 86],
    camTarget: [195, 8, 34],
  },
  {
    id: "jinshuo",
    title: "金梭湖拱桥",
    category: "景观",
    x: 263,
    z: 2,
    photo: "./photos/jinshuo.jpg",
    tag: "实拍对照",
    camPos: [256, 7.0, 41.2],
    camTarget: [264, 3.2, -16],
  },
  {
    id: "track",
    title: "追风田径场",
    category: "运动",
    x: -82,
    z: 286,
    photo: "./photos/track.jpg",
    tag: "实拍对照",
    camPos: [-136, 18, 355],
    camTarget: [-68, 4, 275],
  },
  {
    id: "zhuimeng",
    title: "追梦学生公寓",
    category: "住宿",
    x: 446,
    z: 53,
    photo: "./photos/zhuimeng.jpg",
    tag: "实拍对照",
    camPos: [388, 22, 118],
    camTarget: [446, 18, 52],
  },
  {
    id: "cuiwei",
    title: "翠微公园",
    category: "景观",
    x: 135,
    z: 145,
    photo: "./photos/cuiwei.jpg",
    tag: "实拍对照",
    camPos: [56, 14, 152],
    camTarget: [130, 10, 145],
  },
  {
    id: "interchange",
    title: "高速螺旋立交",
    category: "交通",
    x: 139,
    z: 245,
    tag: "G0401 绕城高速",
    camPos: [-40, 148, 455],
    camTarget: [148, 8, 225],
  },
];

// 核心宿舍/教学/食堂/配套建筑（米制，对齐 sat18）
export const RECT_BUILDINGS: RectBuildingSpec[] = [
  // 西北：追光楼（红砖+米黄外廊+屋顶红格栅+屋顶“湖南工商大学”立体字）
  {
    id: "zhuiguang_main",
    title: "追光楼",
    category: "教学",
    x: -168,
    z: -24,
    w: 58,
    d: 26,
    h: 22.5,
    rotDeg: 18,
    floors: 6,
    style: "terracotta-teach",
    photo: "./photos/zhuiguang.jpg",
    roofPergola: true,
    rooftopSign: true,
  },
  {
    id: "zhuiguang_wing",
    title: "追光楼",
    category: "教学",
    x: -195,
    z: -48,
    w: 22,
    d: 44,
    h: 22.5,
    rotDeg: 18,
    floors: 6,
    style: "terracotta-teach",
    photo: "./photos/zhuiguang.jpg",
    roofPergola: true,
  },
  // 西南：博学楼（实测卫星轮廓呈 H/U 型赭红院落教学楼）
  {
    id: "boxue_n",
    title: "博学楼",
    category: "教学",
    x: -112,
    z: 92,
    w: 68,
    d: 18,
    h: 22.0,
    rotDeg: 17.5,
    floors: 6,
    style: "terracotta-teach",
    photo: "./photos/boxue.jpg",
    roofPergola: true,
  },
  {
    id: "boxue_s",
    title: "博学楼",
    category: "教学",
    x: -101,
    z: 124,
    w: 66,
    d: 18,
    h: 22.0,
    rotDeg: 17.5,
    floors: 6,
    style: "terracotta-teach",
    photo: "./photos/boxue.jpg",
  },
  {
    id: "boxue_w",
    title: "博学楼",
    category: "教学",
    x: -136,
    z: 112,
    w: 18,
    d: 34,
    h: 22.0,
    rotDeg: 17.5,
    floors: 6,
    style: "terracotta-teach",
    photo: "./photos/boxue.jpg",
  },
  {
    id: "boxue_e",
    title: "博学楼",
    category: "教学",
    x: -76,
    z: 98,
    w: 18,
    d: 30,
    h: 21.0,
    rotDeg: 17.5,
    floors: 6,
    style: "terracotta-teach",
    photo: "./photos/boxue.jpg",
  },
  // 图书馆西侧配套食堂/服务方楼（飞舞体育馆西）
  {
    id: "gym_annex",
    title: "二食堂/配套楼",
    category: "生活",
    x: 158,
    z: 36,
    w: 32,
    d: 36,
    h: 10.5,
    rotDeg: 2,
    floors: 2,
    style: "canteen",
  },
  // 北侧长条宿舍与一食堂排布（对齐 sat18 z ≈ -152）
  {
    id: "north_canteen1",
    title: "一食堂/教学区",
    category: "生活",
    x: -44,
    z: -146,
    w: 44,
    d: 18,
    h: 10.5,
    rotDeg: 2,
    floors: 2,
    style: "canteen",
  },
  {
    id: "north_dorm_w",
    title: "铭德公寓",
    category: "住宿",
    x: 34,
    z: -142,
    w: 58,
    d: 17,
    h: 21.0,
    rotDeg: 2,
    floors: 6,
    style: "white-dorm",
  },
  {
    id: "north_dorm_w2",
    title: "博雅公寓",
    category: "住宿",
    x: 34,
    z: -169,
    w: 58,
    d: 17,
    h: 21.0,
    rotDeg: 2,
    floors: 6,
    style: "red-dorm",
  },
  {
    id: "north_dorm_m1",
    title: "思齐公寓六栋",
    category: "住宿",
    x: 156,
    z: -152,
    w: 72,
    d: 17,
    h: 21.0,
    rotDeg: 1.5,
    floors: 6,
    style: "white-dorm",
  },
  {
    id: "north_dorm_m2",
    title: "思齐公寓七栋",
    category: "住宿",
    x: 236,
    z: -152,
    w: 72,
    d: 17,
    h: 21.0,
    rotDeg: 1.5,
    floors: 6,
    style: "white-dorm",
  },
  {
    id: "north_dorm_e",
    title: "思齐公寓八栋",
    category: "住宿",
    x: 316,
    z: -152,
    w: 72,
    d: 17,
    h: 21.0,
    rotDeg: 1.5,
    floors: 6,
    style: "white-dorm",
  },
  // 东侧 3 栋斜向平行宿舍（紧贴圆弧综合建筑东侧）
  {
    id: "east_dorm_1",
    title: "学生公寓",
    category: "住宿",
    x: 398,
    z: -70,
    w: 64,
    d: 16,
    h: 21.0,
    rotDeg: 22,
    floors: 6,
    style: "grey-teach",
    photo: "./photos/teaching.jpg",
  },
  {
    id: "east_dorm_2",
    title: "学生公寓",
    category: "住宿",
    x: 414,
    z: -32,
    w: 66,
    d: 16,
    h: 21.0,
    rotDeg: 22,
    floors: 6,
    style: "grey-teach",
    photo: "./photos/teaching.jpg",
  },
  {
    id: "east_dorm_3",
    title: "学生公寓",
    category: "住宿",
    x: 429,
    z: 5,
    w: 66,
    d: 16,
    h: 21.0,
    rotDeg: 22,
    floors: 6,
    style: "grey-teach",
    photo: "./photos/teaching.jpg",
  },
  // 追梦学生公寓（12层双翼红陶白带现代化塔楼，严格对齐 89979.jpg）
  {
    id: "zhuimeng_main",
    title: "追梦学生公寓",
    category: "住宿",
    x: 446,
    z: 56,
    w: 68,
    d: 34,
    h: 38.0,
    rotDeg: 21.5,
    floors: 12,
    style: "zhuimeng",
    photo: "./photos/zhuimeng.jpg",
  },
  // 西北角与西侧校门外沿街商铺/社区（低矮真实背景）
  {
    id: "service_nw",
    title: "医务/心理服务楼",
    category: "生活",
    x: -178,
    z: -146,
    w: 50,
    d: 16,
    h: 12.0,
    rotDeg: 2,
    floors: 3,
    style: "service",
  },
  {
    id: "service_nw2",
    title: "后勤配套楼",
    category: "生活",
    x: -116,
    z: -144,
    w: 44,
    d: 18,
    h: 14.0,
    rotDeg: 2,
    floors: 4,
    style: "red-dorm",
  },
  // 北侧铁路外东马社区住宅条带（保证航拍北望真实）
  {
    id: "north_ext_1",
    title: "东马社区",
    category: "生活",
    x: 132,
    z: -242,
    w: 96,
    d: 22,
    h: 20.0,
    rotDeg: 1.5,
    floors: 6,
    style: "midrise",
  },
  {
    id: "north_ext_2",
    title: "东马社区",
    category: "生活",
    x: 248,
    z: -242,
    w: 92,
    d: 22,
    h: 19.0,
    rotDeg: 1.5,
    floors: 6,
    style: "midrise",
  },
];

// 地形高度采样（翠微公园微丘 + 金梭湖/董家塘/中心水池下挖 + 平坦教学/运动区）
export function sampleTerrainHeight(x: number, z: number): number {
  let y = 0;

  // 翠微公园林地缓坡（位于核心环路南侧与高速螺旋匝道之间）
  const dCuiwei = Math.hypot((x - 135) / 105, (z - 148) / 72);
  if (dCuiwei < 1.35) {
    const t = Math.max(0, 1 - dCuiwei / 1.35);
    y += t * t * (3 - 2 * t) * 7.8;
  }

  // 东侧校园北林坡 & 东北丘陵
  const dEastHill = Math.hypot((x - 535) / 90, (z + 25) / 135);
  if (dEastHill < 1.3) {
    const t = Math.max(0, 1 - dEastHill / 1.3);
    y += t * t * (3 - 2 * t) * 9.5;
  }

  // 雷锋大道以西缓丘林带
  const dWestHill = Math.hypot((x + 415) / 120, (z - 180) / 180);
  if (dWestHill < 1.35) {
    const t = Math.max(0, 1 - dWestHill / 1.35);
    y += t * t * (3 - 2 * t) * 11.0;
  }

  // 压平中心水池盆底
  const dPond = Math.hypot(x, z);
  if (dPond < 22) {
    const blend = Math.max(0, Math.min(1, (dPond - 17) / 5));
    y = y * blend + (-0.9) * (1 - blend);
  }

  // 压平金梭湖水道
  const lakeDx = Math.abs(x - (263 + Math.sin(z * 0.025) * 12));
  if (z > -115 && z < 85 && lakeDx < 32) {
    const endFade = Math.min(1, Math.min((z + 115) / 18, (85 - z) / 18));
    const widthFade = Math.max(0, Math.min(1, (lakeDx - 16) / 16));
    const dip = -1.2 * endFade * (1 - widthFade);
    y = Math.min(y * widthFade, 0) + dip;
  }

  // 董家塘湖盆
  const dDjt = Math.hypot((x - 285) / 62, (z - 168) / 58);
  if (dDjt < 1.25) {
    const k = Math.max(0, Math.min(1, (dDjt - 0.85) / 0.4));
    y = y * k + (-1.0) * (1 - k);
  }

  // 压平教学核心区与田径场保证建筑不悬空
  const coreFlat =
    Math.hypot((x + 60) / 185, (z - 40) / 135) < 0.92 ||
    (x > -245 && x < -10 && z > 165 && z < 395);
  if (coreFlat && dPond > 21) {
    y *= Math.max(0, Math.min(1, (Math.abs(x - 10) - 100) / 80)) * 0.2;
  }

  // 雷锋大道沿线压平
  const leifengX = -238 + (z - 66) * 0.285;
  if (Math.abs(x - leifengX) < 28) {
    const k = Math.max(0, Math.min(1, (Math.abs(x - leifengX) - 18) / 10));
    y *= k;
  }

  return y;
}
