// 湖南工商大学北校区真实地理标定数据（来源：2026 Google sat18 0.5257m/px + 北校区2026级官方地图 + 实景照片）
// 原点 (0, 0) = 中央红绸雕塑水池中心 (px: 1401.6, 654.9, r=19.51m)；+X 东，+Z 南，-Z 北
// 严格排除任何“新生报到点”帐篷/展板/标注

export const SAT_META = {
  worldW: 1480.51,
  worldH: 942.14,
  centerX: 3.38,
  centerZ: 126.73,
  pondRadius: 19.51,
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
  style:
    | "terracotta-teach"
    | "grey-teach"
    | "red-dorm"
    | "white-dorm"
    | "canteen"
    | "zhuimeng"
    | "xiangyang"
    | "service"
    | "midrise"
    | "north-solar-dorm";
  photo?: string;
  roofPergola?: boolean;
  rooftopSign?: boolean;
  balconyGallery?: boolean;
}

export interface ColliderBox {
  x: number;
  z: number;
  hw: number;
  hd: number;
  rotRad: number;
}

// 关键景点与漫游机位（全部经 2026 Google sat18 像素标定）
export const CAMPUS_PLACES: CampusPlace[] = [
  {
    id: "avenue",
    title: "林荫道",
    category: "景观",
    x: -102,
    z: 28,
    photo: "./photos/library.jpg",
    tag: "雨后金辉",
    camPos: [-114, 1.62, 31],
    camTarget: [-34, 3.6, 10],
  },
  {
    id: "overview",
    title: "北校俯瞰",
    category: "景观",
    x: 20,
    z: 20,
    photo: "./photos/aerial.jpg",
    tag: "实景航拍对照",
    camPos: [-255, 168, 305],
    camTarget: [45, 8, 8],
  },
  {
    id: "aerial_match",
    title: "图书馆航拍",
    category: "教学",
    x: 0,
    z: 0,
    photo: "./photos/aerial.jpg",
    tag: "官方航拍同角",
    camPos: [-112, 74, 168],
    camTarget: [18, 8, -20],
  },
  {
    id: "west_gate",
    title: "西大门",
    category: "出入口",
    x: -224,
    z: 66,
    photo: "./photos/west_gate.jpg",
    tag: "实拍确认",
    camPos: [-256, 5.4, 75],
    camTarget: [-218, 5.6, 64],
  },
  {
    id: "library",
    title: "图书馆与红绸池",
    category: "教学",
    x: 0,
    z: 0,
    photo: "./photos/library.jpg",
    tag: "实拍确认",
    camPos: [-72, 6.0, 24],
    camTarget: [6, 7.0, -10],
  },
  {
    id: "zhuiguang",
    title: "追光楼",
    category: "教学",
    x: -170,
    z: -22,
    photo: "./photos/zhuiguang.jpg",
    tag: "实拍确认",
    camPos: [-222, 16, 50],
    camTarget: [-168, 10, -22],
  },
  {
    id: "xiangyang",
    title: "向阳公寓",
    category: "住宿",
    x: -246,
    z: -116,
    tag: "2026新建·14层",
    note: "北校区新建10#学生公寓（向阳楼）",
    camPos: [-318, 26, -28],
    camTarget: [-246, 21, -116],
  },
  {
    id: "boxue",
    title: "博学楼",
    category: "教学",
    x: -118,
    z: 106,
    photo: "./photos/boxue.jpg",
    tag: "教学楼区",
    camPos: [-176, 22, 162],
    camTarget: [-116, 10, 104],
  },
  {
    id: "air_dome",
    title: "飞舞体育馆",
    category: "运动",
    x: 196,
    z: 32,
    tag: "气膜馆与网球场",
    note: "西邻双片网球场，东靠金梭湖",
    camPos: [122, 28, 92],
    camTarget: [188, 7, 30],
  },
  {
    id: "jinshuo",
    title: "金梭湖拱桥",
    category: "景观",
    x: 263,
    z: -8,
    photo: "./photos/jinshuo.jpg",
    tag: "实拍对照",
    camPos: [261, 6.2, 34],
    camTarget: [263, 3.4, -12],
  },
  {
    id: "track",
    title: "追风田径场",
    category: "运动",
    x: -82,
    z: 286,
    photo: "./photos/track.jpg",
    tag: "实拍对照",
    camPos: [-142, 18, 362],
    camTarget: [-66, 4, 276],
  },
  {
    id: "zhuimeng",
    title: "追梦学生公寓",
    category: "住宿",
    x: 462,
    z: 56,
    photo: "./photos/zhuimeng.jpg",
    tag: "实拍对照",
    camPos: [386, 22, 134],
    camTarget: [462, 18, 56],
  },
  {
    id: "cuiwei",
    title: "翠微公园",
    category: "景观",
    x: 135,
    z: 148,
    photo: "./photos/cuiwei.jpg",
    tag: "实拍对照",
    camPos: [56, 14, 152],
    camTarget: [130, 10, 148],
  },
  {
    id: "interchange",
    title: "高速螺旋立交",
    category: "交通",
    x: 140,
    z: 225,
    tag: "G0401 绕城高速",
    camPos: [-48, 146, 465],
    camTarget: [148, 8, 225],
  },
];

// 核心教学/宿舍/食堂/配套建筑（对齐 2026 Google sat18 与官方2026地图）
export const RECT_BUILDINGS: RectBuildingSpec[] = [
  // ===== 西北角新建：向阳公寓（10#学生公寓，14层，2026年9月竣工投用 — 替换旧图篮球场！） =====
  {
    id: "xiangyang_main",
    title: "向阳公寓",
    category: "住宿",
    x: -246,
    z: -116,
    w: 48,
    d: 19,
    h: 44.0,
    rotDeg: 15.5,
    floors: 14,
    style: "xiangyang",
    balconyGallery: true,
  },
  // 教师公寓 & 学思楼学生公寓（紧邻向阳公寓北/东）
  {
    id: "faculty_apt",
    title: "教师公寓",
    category: "住宿",
    x: -206,
    z: -140,
    w: 38,
    d: 16,
    h: 19.5,
    rotDeg: 10,
    floors: 6,
    style: "white-dorm",
  },
  {
    id: "xuesi_dorm",
    title: "学思楼学生公寓",
    category: "住宿",
    x: -162,
    z: -144,
    w: 44,
    d: 16,
    h: 19.5,
    rotDeg: 2,
    floors: 6,
    style: "red-dorm",
  },
  // 津味中西餐厅 & 一食堂
  {
    id: "jinwei_dining",
    title: "津味中西餐厅",
    category: "生活",
    x: -112,
    z: -142,
    w: 42,
    d: 18,
    h: 11.2,
    rotDeg: 2,
    floors: 3,
    style: "canteen",
  },
  {
    id: "north_canteen1",
    title: "一食堂",
    category: "生活",
    x: -56,
    z: -142,
    w: 46,
    d: 18,
    h: 11.0,
    rotDeg: 2,
    floors: 2,
    style: "canteen",
  },
  // 铭德公寓一二栋（北门西侧）
  {
    id: "mingde_12",
    title: "铭德公寓一二栋",
    category: "住宿",
    x: -4,
    z: -138,
    w: 48,
    d: 17,
    h: 21.0,
    rotDeg: 2,
    floors: 6,
    style: "north-solar-dorm",
  },
  // 博雅公寓三四五栋（北门东侧，带太阳能板深色屋顶）
  {
    id: "boya_3",
    title: "博雅公寓三栋",
    category: "住宿",
    x: 68,
    z: -136,
    w: 58,
    d: 17,
    h: 21.0,
    rotDeg: 2,
    floors: 6,
    style: "north-solar-dorm",
  },
  {
    id: "boya_4",
    title: "博雅公寓四栋",
    category: "住宿",
    x: 68,
    z: -164,
    w: 58,
    d: 17,
    h: 21.0,
    rotDeg: 2,
    floors: 6,
    style: "red-dorm",
  },
  {
    id: "boya_5",
    title: "博雅公寓五栋",
    category: "住宿",
    x: 132,
    z: -138,
    w: 42,
    d: 16,
    h: 20.5,
    rotDeg: 2,
    floors: 6,
    style: "north-solar-dorm",
  },
  // 医务室与心理健康教育中心（紧靠停车场西侧）
  {
    id: "health_center",
    title: "心理健康教育中心·医务室",
    category: "生活",
    x: 158,
    z: -168,
    w: 36,
    d: 14,
    h: 11.5,
    rotDeg: 2,
    floors: 3,
    style: "service",
  },
  // 思齐公寓六七八栋（长排光伏平顶学生公寓，严格对齐 sat18）
  {
    id: "siqi_6",
    title: "思齐公寓六栋",
    category: "住宿",
    x: 186,
    z: -138,
    w: 72,
    d: 17,
    h: 21.0,
    rotDeg: 1.5,
    floors: 6,
    style: "north-solar-dorm",
  },
  {
    id: "siqi_7",
    title: "思齐公寓七栋",
    category: "住宿",
    x: 266,
    z: -138,
    w: 72,
    d: 17,
    h: 21.0,
    rotDeg: 1.5,
    floors: 6,
    style: "north-solar-dorm",
  },
  {
    id: "siqi_8",
    title: "思齐公寓八栋",
    category: "住宿",
    x: 346,
    z: -138,
    w: 72,
    d: 17,
    h: 21.0,
    rotDeg: 1.5,
    floors: 6,
    style: "north-solar-dorm",
  },

  // ===== 核心教学区 =====
  // 追光楼（红砖+米黄外廊+屋顶红格栅+屋顶“湖南工商大学”立体字）
  {
    id: "zhuiguang_main",
    title: "追光楼",
    category: "教学",
    x: -168,
    z: -24,
    w: 58,
    d: 25,
    h: 22.5,
    rotDeg: 17.5,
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
    x: -194,
    z: -48,
    w: 22,
    d: 44,
    h: 22.5,
    rotDeg: 17.5,
    floors: 6,
    style: "terracotta-teach",
    photo: "./photos/zhuiguang.jpg",
    roofPergola: true,
  },

  // 博学楼（精准对齐 2026 Google sat18 实测双排窄体斜向教学楼，绝非臃肿大方块！）
  {
    id: "boxue_main",
    title: "博学楼",
    category: "教学",
    x: -120,
    z: 98,
    w: 76,
    d: 16.5,
    h: 21.5,
    rotDeg: 17.5,
    floors: 6,
    style: "terracotta-teach",
    photo: "./photos/boxue.jpg",
    roofPergola: true,
  },
  {
    id: "boxue_wing_s",
    title: "博学楼",
    category: "教学",
    x: -112,
    z: 120,
    w: 56,
    d: 13.5,
    h: 20.5,
    rotDeg: 17.5,
    floors: 6,
    style: "terracotta-teach",
    photo: "./photos/boxue.jpg",
  },

  // 东侧 3 栋斜向平行学生公寓（光伏深色屋顶）
  {
    id: "east_dorm_1",
    title: "学生公寓",
    category: "住宿",
    x: 416,
    z: -66,
    w: 66,
    d: 16,
    h: 21.0,
    rotDeg: 22,
    floors: 6,
    style: "north-solar-dorm",
    photo: "./photos/teaching.jpg",
  },
  {
    id: "east_dorm_2",
    title: "学生公寓",
    category: "住宿",
    x: 432,
    z: -28,
    w: 68,
    d: 16,
    h: 21.0,
    rotDeg: 22,
    floors: 6,
    style: "north-solar-dorm",
    photo: "./photos/teaching.jpg",
  },
  {
    id: "east_dorm_3",
    title: "学生公寓",
    category: "住宿",
    x: 446,
    z: 10,
    w: 68,
    d: 16,
    h: 21.0,
    rotDeg: 22,
    floors: 6,
    style: "north-solar-dorm",
    photo: "./photos/teaching.jpg",
  },

  // 追梦学生公寓（12层双翼红陶白带现代化塔楼，严格对齐 zhuimeng.jpg 与 2026 Google sat18）
  {
    id: "zhuimeng_main",
    title: "追梦学生公寓",
    category: "住宿",
    x: 462,
    z: 56,
    w: 72,
    d: 34,
    h: 38.5,
    rotDeg: 21.5,
    floors: 12,
    style: "zhuimeng",
    photo: "./photos/zhuimeng.jpg",
  },

  // 北侧铁路外东马社区住宅条带（丰富中景城市轮廓）
  {
    id: "north_ext_1",
    title: "东马社区",
    category: "生活",
    x: 132,
    z: -236,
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
    z: -236,
    w: 92,
    d: 22,
    h: 19.0,
    rotDeg: 1.5,
    floors: 6,
    style: "midrise",
  },
];

// 地形高度采样（翠微公园丘陵 + 金梭湖/董家塘/中心水池下挖 + 平坦教学/运动区）
export function sampleTerrainHeight(x: number, z: number): number {
  let y = 0;

  // 翠微公园林地缓坡（位于核心环路南侧与高速螺旋匝道之间）
  const dCuiwei = Math.hypot((x - 135) / 108, (z - 148) / 72);
  if (dCuiwei < 1.35) {
    const t = Math.max(0, 1 - dCuiwei / 1.35);
    y += t * t * (3 - 2 * t) * 8.4;
  }

  // 东侧林坡
  const dEastHill = Math.hypot((x - 565) / 110, (z + 25) / 150);
  if (dEastHill < 1.35) {
    const t = Math.max(0, 1 - dEastHill / 1.35);
    y += t * t * (3 - 2 * t) * 10.5;
  }

  // 雷锋大道以西缓丘林带
  const dWestHill = Math.hypot((x + 440) / 145, (z - 190) / 210);
  if (dWestHill < 1.35) {
    const t = Math.max(0, 1 - dWestHill / 1.35);
    y += t * t * (3 - 2 * t) * 12.5;
  }

  // 压平中心水池盆底
  const dPond = Math.hypot(x, z);
  if (dPond < 22) {
    const blend = Math.max(0, Math.min(1, (dPond - 17.5) / 4.5));
    y = y * blend + (-0.95) * (1 - blend);
  }

  // 压平金梭湖水道
  const lakeDx = Math.abs(x - (263 + Math.sin(z * 0.025) * 12));
  if (z > -115 && z < 88 && lakeDx < 32) {
    const endFade = Math.min(1, Math.min((z + 115) / 18, (88 - z) / 18));
    const widthFade = Math.max(0, Math.min(1, (lakeDx - 16) / 16));
    const dip = -1.25 * endFade * (1 - widthFade);
    y = Math.min(y * widthFade, 0) + dip;
  }

  // 压平董家塘湖盆
  const dDjt = Math.hypot((x - 305) / 68, (z - 164) / 56);
  if (dDjt < 1.25) {
    const k = Math.max(0, Math.min(1, (dDjt - 0.85) / 0.4));
    y = y * k + (-1.05) * (1 - k);
  }

  // 压平核心教学/生活/向阳公寓/田径场/球场区域保证零悬空
  const coreFlat =
    Math.hypot((x + 60) / 210, (z - 25) / 165) < 0.96 ||
    (x > -310 && x < -150 && z > -165 && z < -60) ||
    (x > -245 && x < 20 && z > 165 && z < 395);
  if (coreFlat && dPond > 21) {
    y *= Math.max(0, Math.min(1, (Math.abs(x - 10) - 115) / 80)) * 0.12;
  }

  // 雷锋大道沿线压平
  const leifengX = -240 + (z - 66) * 0.285;
  if (Math.abs(x - leifengX) < 30) {
    const k = Math.max(0, Math.min(1, (Math.abs(x - leifengX) - 20) / 10));
    y *= k;
  }

  return y;
}
