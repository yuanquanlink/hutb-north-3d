import * as THREE from "three";
import { patchAerialFogAndGrime } from "../core/shaders";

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
  roofSolar: THREE.MeshStandardMaterial;
  skylineMatCool: THREE.MeshStandardMaterial;
  skylineMatWarm: THREE.MeshStandardMaterial;
  lampGlow: THREE.MeshStandardMaterial;
  gateSign: THREE.MeshStandardMaterial;
  gateMottoL: THREE.MeshStandardMaterial;
  gateMottoR: THREE.MeshStandardMaterial;
  mottoStone: THREE.MeshStandardMaterial;
  zhuimengSign: THREE.MeshStandardMaterial;
  xiangyangSign: THREE.MeshStandardMaterial;
  cuiweiWall: THREE.MeshStandardMaterial;
  waterNormal: THREE.Texture;
  satGround: THREE.Texture;
  setNightFactor: (night: number) => void;
}

function makeWindowTexture(dark = false): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 192;
  const ctx = c.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, 0, 192);
  if (dark) {
    g.addColorStop(0, "#141f2e");
    g.addColorStop(0.28, "#3e3124");
    g.addColorStop(0.66, "#bd8240");
    g.addColorStop(1, "#e8b66c");
  } else {
    g.addColorStop(0, "#6692b8");
    g.addColorStop(0.36, "#2c4c68");
    g.addColorStop(0.76, "#182b3d");
    g.addColorStop(1, "#263e52");
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 192);
  if (dark) {
    ctx.fillStyle = "rgba(14,18,26,0.56)";
    ctx.fillRect(0, 0, 256, 40);
    ctx.fillRect(104, 42, 46, 150);
    ctx.fillRect(18, 86, 26, 106);
    ctx.fillRect(208, 70, 30, 122);
  }
  ctx.strokeStyle = "#32383e";
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 246, 182);
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(85, 0); ctx.lineTo(85, 192);
  ctx.moveTo(171, 0); ctx.lineTo(171, 192);
  ctx.moveTo(0, 62); ctx.lineTo(256, 62);
  ctx.stroke();
  if (!dark) {
    ctx.fillStyle = "rgba(230,242,252,0.16)";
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
    ctx.fillStyle = "rgba(0,0,0,0.08)";
    ctx.fillRect(0, row * 18 + 16, 256, 2);
    for (let col = 0; col < 8; col++) {
      const lit = (row * 13 + col * 7) % 9 === 0;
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
  const grAlb = loadTex("./textures/granite_albedo.jpg", true, 3, 3);
  const grNrm = loadTex("./textures/granite_normal.png", false, 3, 3);
  const rbAlb = loadTex("./textures/red_brick_plaza.jpg", true, 8, 4);
  const rbNrm = loadTex("./textures/red_brick_plaza_normal.png", false, 8, 4);
  const asAlb = loadTex("./textures/asphalt_albedo.jpg", true, 6, 3);
  const asNrm = loadTex("./textures/asphalt_normal.png", false, 6, 3);
  const gsAlb = loadTex("./textures/grass_albedo.jpg", true, 64, 64);
  const gsNrm = loadTex("./textures/grass_normal.png", false, 64, 64);
  const wdAlb = loadTex("./textures/wood_albedo.jpg", true, 2, 4);
  const wdNrm = loadTex("./textures/wood_normal.png", false, 2, 4);
  const mrAlb = loadTex("./textures/marble_albedo.jpg", true, 4, 2);
  const mrNrm = loadTex("./textures/marble_normal.png", false, 4, 2);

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
    emissive: 0xffc87e,
    emissiveIntensity: 0.0,
    roughness: 0.22,
    metalness: 0.30,
  });

  const windowUnit = new THREE.MeshStandardMaterial({
    map: winTex,
    color: 0xc4ddf0,
    roughness: 0.18,
    metalness: 0.38,
    envMapIntensity: 1.35,
  });

  const lampGlow = new THREE.MeshStandardMaterial({
    color: 0xfff3d4,
    emissive: 0xffbe62,
    emissiveIntensity: 0.10,
    roughness: 0.20,
  });

  const skyCoolTex = makeSkylineFacadeTexture("#8c9aa8", "#486074", "#7d90a0");
  const skyWarmTex = makeSkylineFacadeTexture("#a69888", "#4e5a66", "#8c7a64");
  const skylineMatCool = new THREE.MeshStandardMaterial({
    map: skyCoolTex,
    roughness: 0.72,
    metalness: 0.18,
    emissive: 0xffcc80,
    emissiveMap: skyCoolTex,
    emissiveIntensity: 0.0,
  });
  const skylineMatWarm = new THREE.MeshStandardMaterial({
    map: skyWarmTex,
    roughness: 0.74,
    metalness: 0.14,
    emissive: 0xffc272,
    emissiveMap: skyWarmTex,
    emissiveIntensity: 0.0,
  });

  const lib: PBRLibrary = {
    terracotta: new THREE.MeshStandardMaterial({
      map: tcAlb, normalMap: tcNrm, normalScale: new THREE.Vector2(0.9, 0.9),
      roughnessMap: tcRgh, roughness: 0.88, metalness: 0.01, color: 0xf4ece4,
    }),
    terracottaStucco: new THREE.MeshStandardMaterial({
      map: tsAlb, normalMap: tsNrm, normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.80, metalness: 0.02, color: 0xffede2,
    }),
    terracottaDark: new THREE.MeshStandardMaterial({
      map: tsAlb, normalMap: tsNrm, normalScale: new THREE.Vector2(0.7, 0.7),
      roughness: 0.78, metalness: 0.04, color: 0xcf8068,
    }),
    mahoganyLouver: new THREE.MeshStandardMaterial({
      map: mhAlb, normalMap: mhNrm, normalScale: new THREE.Vector2(1.45, 1.45),
      roughness: 0.42, metalness: 0.38, color: 0xf6ece8,
    }),
    lotusLeaf: new THREE.MeshStandardMaterial({
      map: loadTex("./textures/lotus_leaf.png", true, 1, 1, true),
      alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.62, metalness: 0.0,
    }),
    panelGrey: new THREE.MeshStandardMaterial({
      map: pnAlb, normalMap: pnNrm, normalScale: new THREE.Vector2(0.75, 0.75),
      roughness: 0.50, metalness: 0.16, color: 0xcad0d6,
    }),
    creamWall: new THREE.MeshStandardMaterial({
      color: 0xdcd0ba, roughness: 0.86, metalness: 0.02,
    }),
    crimsonSteel: new THREE.MeshStandardMaterial({
      color: 0x921d1a, roughness: 0.36, metalness: 0.48, envMapIntensity: 0.95,
    }),
    darkSteel: new THREE.MeshStandardMaterial({
      color: 0x22282f, roughness: 0.40, metalness: 0.74,
    }),
    whiteTrim: new THREE.MeshStandardMaterial({
      color: 0xdfd9cf, roughness: 0.68, metalness: 0.04,
    }),
    glass,
    glassLit,
    windowUnit,
    granite: new THREE.MeshStandardMaterial({
      map: grAlb, normalMap: grNrm, normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.84, metalness: 0.02, color: 0xdad2c4,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    }),
    redBrickWalk: new THREE.MeshStandardMaterial({
      map: rbAlb, normalMap: rbNrm, normalScale: new THREE.Vector2(0.85, 0.85),
      color: 0xf0dcd0, roughness: 0.86, metalness: 0.02,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    }),
    asphalt: new THREE.MeshStandardMaterial({
      map: asAlb, normalMap: asNrm, normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.78, metalness: 0.02, color: 0xdce0e5,
    }),
    concrete: new THREE.MeshStandardMaterial({
      color: 0xaea99f, roughness: 0.88, metalness: 0.02,
    }),
    grass: new THREE.MeshStandardMaterial({
      map: gsAlb, normalMap: gsNrm, normalScale: new THREE.Vector2(0.75, 0.75),
      roughness: 0.95, metalness: 0.0, color: 0xbdd29e,
    }),
    track: new THREE.MeshStandardMaterial({
      map: loadTex("./textures/track_albedo.jpg", true, 1, 1),
      roughness: 0.84, metalness: 0.0, color: 0xf2cfc0,
    }),
    airDome: new THREE.MeshPhysicalMaterial({
      color: 0xe6ebf2, roughness: 0.34, metalness: 0.05, sheen: 0.4,
      sheenColor: new THREE.Color(0xffffff), emissive: 0xffe4be, emissiveIntensity: 0.0,
    }),
    archMarble: new THREE.MeshStandardMaterial({
      map: mrAlb, normalMap: mrNrm, normalScale: new THREE.Vector2(0.7, 0.7),
      color: 0xe4e0d8, roughness: 0.54, metalness: 0.04,
    }),
    woodDeck: new THREE.MeshStandardMaterial({
      map: wdAlb, normalMap: wdNrm, normalScale: new THREE.Vector2(0.85, 0.85),
      color: 0xd9c2ad, roughness: 0.80, metalness: 0.02,
    }),
    bark: new THREE.MeshStandardMaterial({
      map: loadTex("./textures/bark_albedo.jpg", true, 2, 4),
      normalMap: loadTex("./textures/bark_normal.png", false, 2, 4),
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughness: 0.95, metalness: 0.0,
    }),
    roofSlate: new THREE.MeshStandardMaterial({
      color: 0x42474e, roughness: 0.88, metalness: 0.08,
    }),
    roofSolar: new THREE.MeshStandardMaterial({
      map: loadTex("./textures/roof_solar_albedo.jpg", true, 3, 1),
      roughness: 0.48, metalness: 0.45,
    }),
    skylineMatCool,
    skylineMatWarm,
    lampGlow,
    gateSign: new THREE.MeshStandardMaterial({
      map: loadTex("./textures/gate_sign.jpg", true, 1, 1, true),
      roughness: 0.66, metalness: 0.04, color: 0xe6dfd5,
    }),
    gateMottoL: new THREE.MeshStandardMaterial({ map: loadTex("./textures/gate_motto_l.png", true, 1, 1, true), roughness: 0.72 }),
    gateMottoR: new THREE.MeshStandardMaterial({ map: loadTex("./textures/gate_motto_r.png", true, 1, 1, true), roughness: 0.72 }),
    mottoStone: new THREE.MeshStandardMaterial({
      map: loadTex("./textures/motto_stone.jpg", true, 1, 1, true),
      normalMap: loadTex("./textures/motto_stone_normal.png", false, 1, 1, true),
      normalScale: new THREE.Vector2(1.1, 1.1), roughness: 0.86, metalness: 0.02,
    }),
    zhuimengSign: new THREE.MeshStandardMaterial({
      map: loadTex("./textures/zhuimeng_sign.jpg", true, 1, 1, true),
      roughness: 0.44, emissive: 0x802018, emissiveIntensity: 0.05,
    }),
    xiangyangSign: new THREE.MeshStandardMaterial({
      map: loadTex("./textures/xiangyang_sign.jpg", true, 1, 1, true),
      roughness: 0.44, emissive: 0x802018, emissiveIntensity: 0.05,
    }),
    cuiweiWall: new THREE.MeshStandardMaterial({
      map: loadTex("./textures/cuiwei_wall.jpg", true, 1, 1, true),
      roughness: 0.76,
    }),
    waterNormal: loadTex("./textures/water_normal.png", false, 1, 1),
    satGround: loadTex("./sat/north_sat18.jpg", true, 1, 1, true),
    setNightFactor(night: number) {
      glassLit.emissiveIntensity = THREE.MathUtils.lerp(0.0, 2.05, night);
      lampGlow.emissiveIntensity = THREE.MathUtils.lerp(0.08, 4.6, night);
      skylineMatCool.emissiveIntensity = THREE.MathUtils.lerp(0.0, 0.38, night);
      skylineMatWarm.emissiveIntensity = THREE.MathUtils.lerp(0.0, 0.44, night);
      lib.airDome.emissiveIntensity = THREE.MathUtils.lerp(0.0, 0.30, night);
      lib.zhuimengSign.emissiveIntensity = THREE.MathUtils.lerp(0.05, 0.82, night);
      lib.xiangyangSign.emissiveIntensity = THREE.MathUtils.lerp(0.05, 0.82, night);
      glass.envMapIntensity = THREE.MathUtils.lerp(1.45, 0.65, night);
    },
  };

  // Inject photorealistic height-fog + Mie scatter + ground-contact grime/AO into ALL exterior PBR materials!
  patchAerialFogAndGrime(lib.terracotta, { grimeHeight: 2.8, grimeStrength: 0.30, key: "tc" });
  patchAerialFogAndGrime(lib.terracottaStucco, { grimeHeight: 2.2, grimeStrength: 0.14, key: "ts" });
  patchAerialFogAndGrime(lib.terracottaDark, { grimeHeight: 2.5, grimeStrength: 0.28, key: "td" });
  patchAerialFogAndGrime(lib.panelGrey, { grimeHeight: 2.8, grimeStrength: 0.28, key: "pg" });
  patchAerialFogAndGrime(lib.creamWall, { grimeHeight: 2.6, grimeStrength: 0.28, key: "cw" });
  patchAerialFogAndGrime(lib.whiteTrim, { grimeHeight: 1.8, grimeStrength: 0.20, key: "wt" });
  patchAerialFogAndGrime(lib.concrete, { grimeHeight: 2.2, grimeStrength: 0.30, key: "cc" });
  patchAerialFogAndGrime(lib.granite, { grimeHeight: 0.8, grimeStrength: 0.14, macroBreakup: true, key: "gr" });
  patchAerialFogAndGrime(lib.redBrickWalk, { grimeHeight: 0.8, grimeStrength: 0.14, macroBreakup: true, key: "rb" });
  patchAerialFogAndGrime(lib.asphalt, { grimeHeight: 0.4, grimeStrength: 0.12, macroBreakup: true, key: "as" });
  patchAerialFogAndGrime(lib.grass, { macroBreakup: true, key: "gs" });
  patchAerialFogAndGrime(lib.archMarble, { grimeHeight: 1.5, grimeStrength: 0.22, key: "am" });
  patchAerialFogAndGrime(lib.woodDeck, { grimeHeight: 0.9, grimeStrength: 0.20, key: "wd" });
  patchAerialFogAndGrime(lib.roofSlate, { key: "rs" });
  patchAerialFogAndGrime(lib.roofSolar, { key: "rsol" });
  patchAerialFogAndGrime(lib.crimsonSteel, { key: "cs" });
  patchAerialFogAndGrime(lib.skylineMatCool, { key: "skc" });
  patchAerialFogAndGrime(lib.skylineMatWarm, { key: "skw" });
  patchAerialFogAndGrime(lib.glassLit, { key: "glit" });
  patchAerialFogAndGrime(lib.windowUnit, { key: "winu" });
  patchAerialFogAndGrime(lib.track, { macroBreakup: true, key: "trk" });

  return lib;
}
