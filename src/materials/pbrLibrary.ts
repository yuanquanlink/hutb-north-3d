import * as THREE from "three";

export interface PBRLibrary {
  terracotta: THREE.MeshStandardMaterial;
  terracottaStucco: THREE.MeshStandardMaterial;
  terracottaDark: THREE.MeshStandardMaterial;
  mahoganyLouver: THREE.MeshStandardMaterial;
  lotusLeaf: THREE.MeshStandardMaterial;
  panelGrey: THREE.MeshStandardMaterial;
  creamWall: THREE.MeshStandardMaterial;
  crimsonSteel: THREE.MeshStandardMaterial;
  darkSteel: THREE.MeshStandardMaterial;
  whiteTrim: THREE.MeshStandardMaterial;
  glass: THREE.MeshPhysicalMaterial;
  glassLit: THREE.MeshStandardMaterial;
  windowUnit: THREE.MeshStandardMaterial;
  granite: THREE.MeshStandardMaterial;
  redBrickWalk: THREE.MeshStandardMaterial;
  asphalt: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
  grass: THREE.MeshStandardMaterial;
  track: THREE.MeshStandardMaterial;
  airDome: THREE.MeshPhysicalMaterial;
  archMarble: THREE.MeshStandardMaterial;
  woodDeck: THREE.MeshStandardMaterial;
  bark: THREE.MeshStandardMaterial;
  roofSlate: THREE.MeshStandardMaterial;
  skylineMatCool: THREE.MeshStandardMaterial;
  skylineMatWarm: THREE.MeshStandardMaterial;
  lampGlow: THREE.MeshStandardMaterial;
  leafCamphor: THREE.MeshStandardMaterial;
  leafGinkgo: THREE.MeshStandardMaterial;
  leafWillow: THREE.MeshStandardMaterial;
  leafShrub: THREE.MeshStandardMaterial;
  gateSign: THREE.MeshStandardMaterial;
  gateMottoL: THREE.MeshStandardMaterial;
  gateMottoR: THREE.MeshStandardMaterial;
  mottoStone: THREE.MeshStandardMaterial;
  zhuimengSign: THREE.MeshStandardMaterial;
  cuiweiWall: THREE.MeshStandardMaterial;
  waterNormal: THREE.Texture;
  clouds: THREE.Texture;
  satGround: THREE.Texture;
  setNightFactor: (night: number) => void;
}

function makeWindowTexture(dark = false): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 192;
  const ctx = c.getContext("2d")!;
  // 建筑深青蓝反光玻璃渐变 + 真实室内纵深/书架/百叶层次
  const g = ctx.createLinearGradient(0, 0, 0, 192);
  if (dark) {
    // 夜间带暖色室内台灯渐变（绝非平面黄色便签方块！）
    g.addColorStop(0, "#192638");
    g.addColorStop(0.32, "#3d3328");
    g.addColorStop(0.68, "#b07d44");
    g.addColorStop(1, "#e0b06a");
  } else {
    g.addColorStop(0, "#6e9abf");
    g.addColorStop(0.38, "#315472");
    g.addColorStop(0.75, "#1f3448");
    g.addColorStop(1, "#2f4a60");
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 192);
  if (dark) {
    // 局部书架/百叶深色剪影打破纯色发光
    ctx.fillStyle = "rgba(18,22,30,0.52)";
    ctx.fillRect(0, 0, 256, 38);
    ctx.fillRect(108, 42, 42, 150);
    ctx.fillRect(18, 90, 24, 102);
    ctx.fillRect(210, 74, 28, 118);
  }
  // 精细十字铝框分隔
  ctx.strokeStyle = "#363c42";
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 246, 182);
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(85, 0); ctx.lineTo(85, 192);
  ctx.moveTo(171, 0); ctx.lineTo(171, 192);
  ctx.moveTo(0, 62); ctx.lineTo(256, 62);
  ctx.stroke();
  if (!dark) {
    ctx.fillStyle = "rgba(220,236,248,0.16)";
    ctx.fillRect(14, 14, 64, 34);
    ctx.fillRect(92, 68, 72, 42);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSkylineFacadeTexture(baseHex: string, windowHex: string, litHex: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 512);
  for (let row = 0; row < 28; row++) {
    ctx.fillStyle = "rgba(0,0,0,0.06)";
    ctx.fillRect(0, row * 18 + 16, 256, 2);
    for (let col = 0; col < 8; col++) {
      const lit = (row * 13 + col * 7) % 11 === 0;
      ctx.fillStyle = lit ? litHex : windowHex;
      ctx.fillRect(col * 32 + 6, row * 18 + 4, 20, 10);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createPBRLibrary(renderer: THREE.WebGLRenderer): PBRLibrary {
  const loader = new THREE.TextureLoader();
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const loadTex = (path: string, srgb = true, rx = 1, ry = 1, clamp = false): THREE.Texture => {
    const tex = loader.load(path);
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.anisotropy = maxAniso;
    tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    if (rx !== 1 || ry !== 1) tex.repeat.set(rx, ry);
    return tex;
  };

  const tcAlb = loadTex("./textures/terracotta_albedo.jpg", true, 5, 3);
  const tcNrm = loadTex("./textures/terracotta_normal.png", false, 5, 3);
  const tcRgh = loadTex("./textures/terracotta_rough.jpg", false, 5, 3);
  const tsAlb = loadTex("./textures/terracotta_stucco_albedo.jpg", true, 2, 2);
  const tsNrm = loadTex("./textures/terracotta_stucco_normal.png", false, 2, 2);
  const mhAlb = loadTex("./textures/mahogany_louver.jpg", true, 3, 1);
  const mhNrm = loadTex("./textures/mahogany_louver_normal.png", false, 3, 1);

  const pnAlb = loadTex("./textures/panel_grey_albedo.jpg", true, 2, 2);
  const pnNrm = loadTex("./textures/panel_grey_normal.png", false, 2, 2);

  const grAlb = loadTex("./textures/granite_albedo.jpg", true, 10, 10);
  const grNrm = loadTex("./textures/granite_normal.png", false, 10, 10);
  const rbAlb = loadTex("./textures/red_brick_plaza.jpg", true, 10, 5);
  const rbNrm = loadTex("./textures/red_brick_plaza_normal.png", false, 10, 5);

  const asAlb = loadTex("./textures/asphalt_albedo.jpg", true, 6, 3);
  const asNrm = loadTex("./textures/asphalt_normal.png", false, 6, 3);

  const gsAlb = loadTex("./textures/grass_albedo.jpg", true, 48, 48);
  const gsNrm = loadTex("./textures/grass_normal.png", false, 48, 48);

  const winTex = makeWindowTexture(false);
  const winDarkTex = makeWindowTexture(true);

  const glass = new THREE.MeshPhysicalMaterial({
    map: winTex,
    color: 0xc2dced,
    metalness: 0.25,
    roughness: 0.14,
    reflectivity: 0.9,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.45,
  });

  const glassLit = new THREE.MeshStandardMaterial({
    map: winTex,
    emissiveMap: winDarkTex,
    color: 0xaac4d8,
    emissive: 0xffd08c,
    emissiveIntensity: 0.0,
    roughness: 0.22,
    metalness: 0.30,
  });

  const windowUnit = new THREE.MeshStandardMaterial({
    map: winTex,
    color: 0xc4ddf0,
    roughness: 0.18,
    metalness: 0.36,
    envMapIntensity: 1.25,
  });

  const lampGlow = new THREE.MeshStandardMaterial({
    color: 0xfff5de,
    emissive: 0xffcb78,
    emissiveIntensity: 0.08,
    roughness: 0.22,
  });

  const skyCoolTex = makeSkylineFacadeTexture("#9caab8", "#4f687e", "#768b9f");
  const skyWarmTex = makeSkylineFacadeTexture("#b5a798", "#546270", "#8d7c68");
  const skylineMatCool = new THREE.MeshStandardMaterial({
    map: skyCoolTex,
    roughness: 0.72,
    metalness: 0.18,
    emissive: 0xffd088,
    emissiveMap: skyCoolTex,
    emissiveIntensity: 0.0,
  });
  const skylineMatWarm = new THREE.MeshStandardMaterial({
    map: skyWarmTex,
    roughness: 0.74,
    metalness: 0.14,
    emissive: 0xffc878,
    emissiveMap: skyWarmTex,
    emissiveIntensity: 0.0,
  });

  const makeLeafMat = (file: string, rough = 0.78) =>
    new THREE.MeshStandardMaterial({
      map: loadTex(`./textures/${file}`, true, 1, 1, true),
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      roughness: rough,
      metalness: 0.0,
      envMapIntensity: 0.4,
    });

  const lib: PBRLibrary = {
    terracotta: new THREE.MeshStandardMaterial({
      map: tcAlb,
      normalMap: tcNrm,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: tcRgh,
      roughness: 0.88,
      metalness: 0.01,
      color: 0xf8efe8,
    }),
    terracottaStucco: new THREE.MeshStandardMaterial({
      map: tsAlb,
      normalMap: tsNrm,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.84,
      metalness: 0.02,
      color: 0xfff0e6,
    }),
    terracottaDark: new THREE.MeshStandardMaterial({
      map: tsAlb,
      normalMap: tsNrm,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughness: 0.78,
      metalness: 0.04,
      color: 0xd98a72,
    }),
    mahoganyLouver: new THREE.MeshStandardMaterial({
      map: mhAlb,
      normalMap: mhNrm,
      normalScale: new THREE.Vector2(1.4, 1.4),
      roughness: 0.42,
      metalness: 0.38,
      color: 0xf6ece8,
    }),
    lotusLeaf: new THREE.MeshStandardMaterial({
      map: loadTex("./textures/lotus_leaf.png", true, 1, 1, true),
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      roughness: 0.65,
      metalness: 0.0,
    }),
    panelGrey: new THREE.MeshStandardMaterial({
      map: pnAlb,
      normalMap: pnNrm,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughness: 0.48,
      metalness: 0.18,
      color: 0xcbd2d8,
    }),
    creamWall: new THREE.MeshStandardMaterial({
      color: 0xdfd3bd,
      roughness: 0.86,
      metalness: 0.02,
    }),
    crimsonSteel: new THREE.MeshStandardMaterial({
      color: 0x9b1f1c,
      roughness: 0.38,
      metalness: 0.48,
      envMapIntensity: 0.9,
    }),
    darkSteel: new THREE.MeshStandardMaterial({
      color: 0x262d34,
      roughness: 0.42,
      metalness: 0.72,
    }),
    whiteTrim: new THREE.MeshStandardMaterial({
      color: 0xe3dfd6,
      roughness: 0.68,
      metalness: 0.05,
    }),
    glass,
    glassLit,
    windowUnit,
    granite: new THREE.MeshStandardMaterial({
      map: grAlb,
      normalMap: grNrm,
      normalScale: new THREE.Vector2(0.42, 0.42),
      roughness: 0.84,
      metalness: 0.02,
      color: 0xdfd7ca,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    redBrickWalk: new THREE.MeshStandardMaterial({
      map: rbAlb,
      normalMap: rbNrm,
      normalScale: new THREE.Vector2(0.75, 0.75),
      color: 0xf2dfd4,
      roughness: 0.88,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    asphalt: new THREE.MeshStandardMaterial({
      map: asAlb,
      normalMap: asNrm,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.95,
      metalness: 0.0,
      color: 0xd0d4da,
    }),
    concrete: new THREE.MeshStandardMaterial({
      color: 0xb4b0a8,
      roughness: 0.88,
      metalness: 0.02,
    }),
    grass: new THREE.MeshStandardMaterial({
      map: gsAlb,
      normalMap: gsNrm,
      normalScale: new THREE.Vector2(0.6, 0.6),
      roughness: 0.95,
      metalness: 0.0,
      color: 0xc8deaa,
    }),
    track: new THREE.MeshStandardMaterial({
      map: loadTex("./textures/track_albedo.jpg", true, 1, 1),
      roughness: 0.84,
      metalness: 0.0,
      color: 0xd9c2b8,
    }),
    airDome: new THREE.MeshPhysicalMaterial({
      color: 0xe9eef4,
      roughness: 0.36,
      metalness: 0.05,
      sheen: 0.4,
      sheenColor: new THREE.Color(0xffffff),
      emissive: 0xffe4be,
      emissiveIntensity: 0.0,
    }),
    archMarble: new THREE.MeshStandardMaterial({
      color: 0xe4e0d8,
      roughness: 0.56,
      metalness: 0.04,
    }),
    woodDeck: new THREE.MeshStandardMaterial({
      color: 0x6e4a2e,
      roughness: 0.84,
      metalness: 0.02,
    }),
    bark: new THREE.MeshStandardMaterial({
      map: loadTex("./textures/bark_albedo.jpg", true, 2, 4),
      roughness: 0.96,
      metalness: 0.0,
    }),
    roofSlate: new THREE.MeshStandardMaterial({
      color: 0x484d54,
      roughness: 0.88,
      metalness: 0.08,
    }),
    skylineMatCool,
    skylineMatWarm,
    lampGlow,
    leafCamphor: makeLeafMat("leaf_camphor.png", 0.78),
    leafGinkgo: makeLeafMat("leaf_ginkgo.png", 0.75),
    leafWillow: makeLeafMat("leaf_willow.png", 0.78),
    leafShrub: makeLeafMat("leaf_shrub.png", 0.82),
    gateSign: new THREE.MeshStandardMaterial({
      map: loadTex("./textures/gate_sign.jpg", true, 1, 1, true),
      roughness: 0.66,
      metalness: 0.04,
      color: 0xe8e2d8,
    }),
    gateMottoL: new THREE.MeshStandardMaterial({
      map: loadTex("./textures/gate_motto_l.png", true, 1, 1, true),
      roughness: 0.72,
    }),
    gateMottoR: new THREE.MeshStandardMaterial({
      map: loadTex("./textures/gate_motto_r.png", true, 1, 1, true),
      roughness: 0.72,
    }),
    mottoStone: new THREE.MeshStandardMaterial({
      map: loadTex("./textures/motto_stone.jpg", true, 1, 1, true),
      normalMap: loadTex("./textures/motto_stone_normal.png", false, 1, 1, true),
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughness: 0.88,
      metalness: 0.02,
    }),
    zhuimengSign: new THREE.MeshStandardMaterial({
      map: loadTex("./textures/zhuimeng_sign.jpg", true, 1, 1, true),
      roughness: 0.44,
      emissive: 0x802018,
      emissiveIntensity: 0.04,
    }),
    cuiweiWall: new THREE.MeshStandardMaterial({
      map: loadTex("./textures/cuiwei_wall.jpg", true, 1, 1, true),
      roughness: 0.76,
    }),
    waterNormal: loadTex("./textures/water_normal.png", false, 1, 1),
    clouds: loadTex("./textures/clouds.png", true, 1, 1),
    satGround: loadTex("./sat/north_sat18.jpg", true, 1, 1, true),
    setNightFactor(night: number) {
      glassLit.emissiveIntensity = THREE.MathUtils.lerp(0.0, 1.95, night);
      lampGlow.emissiveIntensity = THREE.MathUtils.lerp(0.06, 4.2, night);
      skylineMatCool.emissiveIntensity = THREE.MathUtils.lerp(0.0, 0.36, night);
      skylineMatWarm.emissiveIntensity = THREE.MathUtils.lerp(0.0, 0.42, night);
      lib.airDome.emissiveIntensity = THREE.MathUtils.lerp(0.0, 0.28, night);
      lib.zhuimengSign.emissiveIntensity = THREE.MathUtils.lerp(0.04, 0.78, night);
      glass.envMapIntensity = THREE.MathUtils.lerp(1.45, 0.62, night);
    },
  };

  return lib;
}
