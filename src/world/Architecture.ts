import * as THREE from "three";
import { RECT_BUILDINGS, RectBuildingSpec, sampleTerrainHeight } from "../data/campusLayout";
import { PBRLibrary } from "../materials/pbrLibrary";

interface BoxBatch {
  matrices: THREE.Matrix4[];
}

export function buildArchitecture(
  scene: THREE.Scene,
  pbr: PBRLibrary,
  setupCSM: (m: THREE.Material) => void,
  registerPickable: (obj: THREE.Object3D, placeId: string) => void
) {
  const group = new THREE.Group();
  group.name = "CampusArchitecture";

  setupCSM(pbr.terracotta);
  setupCSM(pbr.terracottaStucco);
  setupCSM(pbr.terracottaDark);
  setupCSM(pbr.panelGrey);
  setupCSM(pbr.creamWall);
  setupCSM(pbr.whiteTrim);
  setupCSM(pbr.crimsonSteel);
  setupCSM(pbr.roofSlate);
  setupCSM(pbr.roofSolar);

  const winUnitBatch: BoxBatch = { matrices: [] };
  const glassLitBatch: BoxBatch = { matrices: [] };
  const ledgeWhiteBatch: BoxBatch = { matrices: [] };
  const ledgeCreamBatch: BoxBatch = { matrices: [] };
  const acBatch: BoxBatch = { matrices: [] };
  const unitBox = new THREE.BoxGeometry(1, 1, 1);

  const tmp = new THREE.Object3D();
  const childTmp = new THREE.Object3D();
  const parentMat = new THREE.Matrix4();
  const combinedMat = new THREE.Matrix4();

  const pushLocal = (
    batch: BoxBatch,
    bGround: number,
    b: RectBuildingSpec,
    lx: number,
    ly: number,
    lz: number,
    sx: number,
    sy: number,
    sz: number
  ) => {
    tmp.position.set(b.x, bGround, b.z);
    tmp.rotation.set(0, THREE.MathUtils.degToRad(b.rotDeg), 0);
    tmp.scale.set(1, 1, 1);
    tmp.updateMatrix();
    parentMat.copy(tmp.matrix);

    childTmp.position.set(lx, ly, lz);
    childTmp.rotation.set(0, 0, 0);
    childTmp.scale.set(sx, sy, sz);
    childTmp.updateMatrix();
    combinedMat.multiplyMatrices(parentMat, childTmp.matrix);
    batch.matrices.push(combinedMat.clone());
  };

  for (const b of RECT_BUILDINGS) {
    const groundY = Math.max(0, sampleTerrainHeight(b.x, b.z));
    const bg = buildOneBuilding(
      b, groundY, pbr, unitBox, pushLocal,
      winUnitBatch, glassLitBatch, ledgeWhiteBatch, ledgeCreamBatch, acBatch
    );
    bg.position.set(b.x, groundY, b.z);
    bg.rotation.y = THREE.MathUtils.degToRad(b.rotDeg);
    group.add(bg);
    if (b.id.startsWith("zhuiguang")) registerPickable(bg, "zhuiguang");
    else if (b.id.startsWith("boxue")) registerPickable(bg, "boxue");
    else if (b.id.startsWith("zhuimeng")) registerPickable(bg, "zhuimeng");
    else if (b.id.startsWith("xiangyang")) registerPickable(bg, "xiangyang");
  }

  const flush = (batch: BoxBatch, mat: THREE.Material, castShadow = false, receiveShadow = false) => {
    if (!batch.matrices.length) return;
    const inst = new THREE.InstancedMesh(unitBox, mat, batch.matrices.length);
    inst.castShadow = castShadow;
    inst.receiveShadow = receiveShadow;
    for (let i = 0; i < batch.matrices.length; i++) inst.setMatrixAt(i, batch.matrices[i]);
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
  };

  flush(winUnitBatch, pbr.windowUnit, false, false);
  flush(glassLitBatch, pbr.glassLit, false, false);
  flush(ledgeWhiteBatch, pbr.whiteTrim, false, true);
  flush(ledgeCreamBatch, pbr.creamWall, false, true);
  if (acBatch.matrices.length > 0) {
    flush(acBatch, new THREE.MeshStandardMaterial({ color: 0xd8d8d4, roughness: 0.62, metalness: 0.24 }), false, false);
  }

  scene.add(group);
  return group;
}

type PushFn = (
  batch: BoxBatch, bGround: number, b: RectBuildingSpec,
  lx: number, ly: number, lz: number, sx: number, sy: number, sz: number
) => void;

function buildOneBuilding(
  b: RectBuildingSpec,
  bGround: number,
  pbr: PBRLibrary,
  unitBox: THREE.BoxGeometry,
  pushLocal: PushFn,
  winUnitBatch: BoxBatch,
  glassLitBatch: BoxBatch,
  ledgeWhiteBatch: BoxBatch,
  ledgeCreamBatch: BoxBatch,
  acBatch: BoxBatch
): THREE.Group {
  if (b.style === "zhuimeng") {
    return buildZhuimengTower(b, bGround, pbr, unitBox, pushLocal, winUnitBatch, glassLitBatch, ledgeWhiteBatch, acBatch);
  }
  if (b.style === "xiangyang") {
    return buildXiangyangTower(b, bGround, pbr, unitBox, pushLocal, winUnitBatch, glassLitBatch, ledgeWhiteBatch, acBatch);
  }

  const g = new THREE.Group();
  g.name = b.id;
  const floorH = b.h / b.floors;
  const wallMat =
    b.style === "terracotta-teach" ? pbr.terracotta
    : b.style === "grey-teach" ? pbr.panelGrey
    : b.style === "red-dorm" ? pbr.terracotta
    : b.style === "canteen" ? pbr.creamWall
    : b.style === "midrise" ? pbr.concrete
    : b.style === "north-solar-dorm" ? pbr.panelGrey
    : pbr.whiteTrim;

  const addBox = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material, cast = false, recv = false) => {
    const m = new THREE.Mesh(unitBox, mat);
    m.scale.set(w, h, d);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = recv;
    g.add(m);
    return m;
  };

  addBox(b.w, b.h, b.d, 0, b.h * 0.5, 0, wallMat, true, true);
  addBox(b.w + 0.5, 1.4, b.d + 0.5, 0, 0.7, 0, pbr.concrete, false, true);

  if (b.style === "terracotta-teach" && b.w > b.d) {
    const midBandW = b.w * 0.52;
    for (const s of [-1, 1]) {
      addBox(midBandW, b.h - 2.0, 0.45, 0, b.h * 0.5 + 0.4, s * (b.d * 0.5 + 0.08), pbr.creamWall, false, true);
    }
    addBox(5.8, b.h + 0.8, b.d + 0.9, b.w * 0.36, b.h * 0.5 + 0.4, 0, pbr.glass);
    addBox(14, 1.1, 5.2, 0, 4.8, b.d * 0.5 + 2.4, pbr.crimsonSteel, true, true);
    for (const sx of [-5.8, 5.8]) {
      addBox(0.65, 4.8, 0.65, sx, 2.4, b.d * 0.5 + 4.4, pbr.terracottaDark, true, false);
    }
  }

  const baySpacing = b.style === "terracotta-teach" ? 5.2 : 4.4;
  const colsLong = Math.max(2, Math.floor((b.w - 4) / baySpacing));
  const colsShort = Math.max(1, Math.floor((b.d - 4) / baySpacing));
  const ledgeTarget = b.style === "red-dorm" ? ledgeWhiteBatch : ledgeCreamBatch;

  for (let f = 1; f <= b.floors; f++) {
    const fy = (f - 0.5) * floorH;
    pushLocal(ledgeTarget, bGround, b, 0, f * floorH - 0.1, 0, b.w + 0.55, 0.28, b.d + 0.55);
    for (const side of [-1, 1]) {
      for (let i = 0; i < colsLong; i++) {
        const lx = -b.w * 0.5 + 2.8 + ((b.w - 5.6) * (i + 0.5)) / colsLong;
        const lit = (i * 7 + f * 13 + Math.round(b.x)) % 4 === 0;
        pushLocal(lit ? glassLitBatch : winUnitBatch, bGround, b, lx, fy + 0.1, side * (b.d * 0.5 + 0.22), baySpacing * 0.64, floorH * 0.54, 0.22);
        if ((b.style === "red-dorm" || b.style === "north-solar-dorm") && i % 2 === 0 && f >= 2) {
          pushLocal(acBatch, bGround, b, lx + baySpacing * 0.3, fy - 0.45, side * (b.d * 0.5 + 0.44), 0.72, 0.52, 0.36);
        }
      }
    }
    if (colsShort >= 2) {
      for (const side of [-1, 1]) {
        for (let i = 0; i < colsShort; i++) {
          const lz = -b.d * 0.5 + 2.8 + ((b.d - 5.6) * (i + 0.5)) / colsShort;
          pushLocal(winUnitBatch, bGround, b, side * (b.w * 0.5 + 0.22), fy + 0.1, lz, 0.22, floorH * 0.54, baySpacing * 0.58);
        }
      }
    }
  }

  // Solar-panel roofs on north/east dorms matching 2026 Google sat18!
  const roofMat = b.style === "north-solar-dorm" ? pbr.roofSolar : pbr.roofSlate;
  addBox(b.w - 1.0, 0.28, b.d - 1.0, 0, b.h + 0.06, 0, roofMat, false, true);
  const parapetMat = b.style === "terracotta-teach" ? pbr.terracottaDark : pbr.whiteTrim;
  for (const s of [-1, 1]) {
    addBox(b.w + 0.5, 1.05, 0.55, 0, b.h + 0.55, s * (b.d * 0.5), parapetMat);
    addBox(0.55, 1.05, b.d + 0.5, s * (b.w * 0.5), b.h + 0.55, 0, parapetMat);
  }
  addBox(Math.min(8, b.w * 0.22), 2.8, Math.min(6, b.d * 0.42), -b.w * 0.22, b.h + 1.4, 0, pbr.concrete, true, false);

  if (b.roofPergola) {
    const pgH = 3.2;
    for (const s of [-b.d * 0.46, b.d * 0.46]) {
      addBox(b.w, 0.52, 0.52, 0, b.h + pgH, s, pbr.crimsonSteel, true, false);
    }
    const ribs = Math.max(4, Math.floor(b.w / 6.5));
    for (let i = 0; i <= ribs; i++) {
      const rx = -b.w * 0.48 + (b.w * 0.96 * i) / ribs;
      addBox(0.45, 0.45, b.d * 0.94, rx, b.h + pgH, 0, pbr.crimsonSteel, true, false);
      for (const s of [-b.d * 0.46, b.d * 0.46]) {
        addBox(0.45, pgH, 0.45, rx, b.h + pgH * 0.5, s, pbr.crimsonSteel);
      }
    }
    addBox(b.w * 0.55, 0.35, b.d * 0.65, b.w * 0.08, b.h + 0.25, 0, pbr.grass);
  }

  if (b.rooftopSign) {
    const sc = document.createElement("canvas");
    sc.width = 1024;
    sc.height = 192;
    const sctx = sc.getContext("2d")!;
    sctx.font = "bold 132px 'Microsoft YaHei', sans-serif";
    sctx.textAlign = "center";
    sctx.textBaseline = "middle";
    sctx.fillStyle = "#b8201c";
    sctx.fillText("湖南工商大学", 512, 98);
    const sTex = new THREE.CanvasTexture(sc);
    sTex.colorSpace = THREE.SRGBColorSpace;
    const sMat = new THREE.MeshStandardMaterial({
      map: sTex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide,
      emissive: 0xc82422, emissiveIntensity: 0.28,
    });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(24, 4.5), sMat);
    sign.position.set(b.w * 0.08, b.h + 5.2, b.d * 0.46);
    g.add(sign);
  }
  return g;
}

/**
 * 向阳公寓 (10#学生公寓, 14F, completed Sept 2026) — modern assembled warm cream/terracotta-accent tower!
 */
function buildXiangyangTower(
  b: RectBuildingSpec,
  bGround: number,
  pbr: PBRLibrary,
  unitBox: THREE.BoxGeometry,
  pushLocal: PushFn,
  winUnitBatch: BoxBatch,
  glassLitBatch: BoxBatch,
  ledgeWhiteBatch: BoxBatch,
  acBatch: BoxBatch
): THREE.Group {
  const g = new THREE.Group();
  g.name = "XiangyangApartment10";
  const addBox = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material, cast = false, recv = false) => {
    const m = new THREE.Mesh(unitBox, mat);
    m.scale.set(w, h, d);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = recv;
    g.add(m);
  };

  // Main 14-story modern assembled apartment (clean warm cream precast + horizontal bands + subtle terracotta accent!)
  const floorH = b.h / (b.floors + 0.5);
  addBox(b.w, b.h, b.d, 0, b.h * 0.5, 0, pbr.panelGrey, true, true);
  addBox(b.w + 0.6, 3.6, b.d + 0.6, 0, 1.8, 0, pbr.creamWall, true, true);

  // Solid terracotta stucco corner/core shear walls (ZERO brick moiré aliasing!)
  const smoothTerracotta = new THREE.MeshStandardMaterial({ color: 0xb6573b, roughness: 0.78, metalness: 0.02 });
  for (const sx of [-b.w * 0.5 + 1.8, b.w * 0.5 - 1.8]) {
    addBox(3.6, b.h + 1.0, b.d + 0.45, sx, b.h * 0.5 + 0.5, 0, smoothTerracotta, true, true);
  }
  addBox(6.8, b.h + 1.4, b.d + 0.7, 0, b.h * 0.5 + 0.7, 0, smoothTerracotta, true, true);

  // End-wall vertical stairwell glazing + horizontal cream stringcourses
  for (const s of [-1, 1]) {
    addBox(0.32, b.h - 4.0, 4.6, s * (b.w * 0.5 + 0.16), b.h * 0.5 + 0.8, 0, pbr.windowUnit);
    for (let f = 2; f <= b.floors; f += 2) {
      pushLocal(ledgeWhiteBatch, bGround, b, s * (b.w * 0.5 + 0.25), f * floorH - 0.55, 0, 0.5, 0.52, b.d + 0.8);
    }
  }

  const bayCount = 12;
  const bayW = (b.w - 11) / bayCount;
  for (let f = 2; f <= b.floors; f++) {
    const fy = f * floorH;
    // Crisp white slab band & balcony spandrel edge
    pushLocal(ledgeWhiteBatch, bGround, b, 0, fy - 0.55, 0, b.w - 2.0, 0.52, b.d + 0.42);
    for (let i = 0; i < bayCount; i++) {
      const lx = -b.w * 0.5 + 5.5 + (i + 0.5) * bayW;
      if (Math.abs(lx) < 3.9) continue;
      const lit = (f * 7 + i * 5) % 5 === 0;
      for (const s of [-1, 1]) {
        pushLocal(lit ? glassLitBatch : winUnitBatch, bGround, b, lx, fy - 1.4, s * (b.d * 0.5 + 0.24), bayW * 0.66, floorH * 0.58, 0.22);
        if (i % 2 === 1) {
          pushLocal(acBatch, bGround, b, lx + bayW * 0.3, fy - 1.85, s * (b.d * 0.5 + 0.46), 0.72, 0.50, 0.36);
        }
      }
    }
  }
  // Rooftop elevator core, parapet & solar roof
  addBox(b.w - 1.4, 0.32, b.d - 1.4, 0, b.h + 0.12, 0, pbr.roofSolar, false, true);
  addBox(b.w + 0.4, 1.35, b.d + 0.4, 0, b.h + 0.68, 0, pbr.whiteTrim, true, true);
  addBox(11.5, 4.6, 8.6, 0, b.h + 2.3, 0, pbr.whiteTrim, true, true);
  addBox(11.8, 0.6, 8.9, 0, b.h + 4.7, 0, pbr.terracottaDark, false, true);

  // Welcoming cantilevered south entry canopy + "向阳公寓" nameplate
  addBox(14.0, 0.9, 6.2, 0, 4.4, b.d * 0.5 + 3.0, pbr.whiteTrim, true, true);
  for (const sx of [-5.2, 5.2]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 4.3, 12), pbr.whiteTrim);
    col.position.set(sx, 2.15, b.d * 0.5 + 5.2);
    col.castShadow = true;
    g.add(col);
  }
  const sign = new THREE.Mesh(new THREE.BoxGeometry(10.6, 2.3, 0.42), pbr.xiangyangSign);
  sign.position.set(0, 5.9, b.d * 0.5 + 5.8);
  g.add(sign);
  return g;
}

function buildZhuimengTower(
  b: RectBuildingSpec,
  bGround: number,
  pbr: PBRLibrary,
  unitBox: THREE.BoxGeometry,
  pushLocal: PushFn,
  winUnitBatch: BoxBatch,
  glassLitBatch: BoxBatch,
  ledgeWhiteBatch: BoxBatch,
  acBatch: BoxBatch
): THREE.Group {
  const g = new THREE.Group();
  g.name = "ZhuimengDorm";
  const addBox = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material, cast = false, recv = false) => {
    const m = new THREE.Mesh(unitBox, mat);
    m.scale.set(w, h, d);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = recv;
    g.add(m);
  };

  const floorH = b.h / (b.floors + 0.6);
  for (const s of [-1, 1]) {
    const wingZ = s * (b.d * 0.29);
    const wingD = b.d * 0.42;
    addBox(b.w, b.h, wingD, 0, b.h * 0.5, wingZ, pbr.terracottaStucco, true, true);
    const bayCount = 12;
    const bayW = (b.w - 6) / bayCount;
    for (let i = 0; i <= bayCount; i += 2) {
      const lx = -b.w * 0.5 + 3 + i * bayW;
      pushLocal(ledgeWhiteBatch, bGround, b, lx, b.h * 0.5, wingZ, 0.42, b.h - 1.2, wingD + 0.36);
    }
    for (let f = 1; f <= b.floors; f++) {
      const fy = f * floorH;
      pushLocal(ledgeWhiteBatch, bGround, b, 0, fy - 0.55, wingZ, b.w - 3.6, 0.68, wingD + 0.34);
      for (let i = 0; i < bayCount; i++) {
        const lx = -b.w * 0.5 + 3 + (i + 0.5) * bayW;
        const lit = (f * 5 + i * 7 + (s > 0 ? 1 : 0)) % 5 === 0;
        pushLocal(lit ? glassLitBatch : winUnitBatch, bGround, b, lx, fy - 1.35, wingZ, bayW * 0.62, floorH * 0.52, wingD + 0.42);
        if (f >= 2 && i % 2 === 0) {
          pushLocal(acBatch, bGround, b, lx + bayW * 0.28, fy - 1.75, wingZ + s * (wingD * 0.5 + 0.32), 0.72, 0.52, 0.36);
        }
      }
    }
    // Recessed end-wall open horizontal gallery bands & guardrails (exact zhuimeng.jpg!)
    for (let f = 1; f <= b.floors; f++) {
      pushLocal(ledgeWhiteBatch, bGround, b, -b.w * 0.5 - 0.22, f * floorH - 0.55, wingZ, 0.35, 0.42, wingD - 1.6);
      if (f >= 2) {
        pushLocal(winUnitBatch, bGround, b, -b.w * 0.5 - 0.14, f * floorH - 1.35, wingZ, 0.24, floorH * 0.48, wingD * 0.52);
      }
    }
    addBox(b.w + 0.4, 1.45, wingD + 0.4, 0, b.h - 1.0, wingZ, pbr.whiteTrim, true, true);
  }
  addBox(b.w * 0.68, b.h - 2, b.d * 0.22, 0, (b.h - 2) * 0.5, 0, pbr.whiteTrim, true, true);

  // Seamless cantilevered white entrance portico with 4 bold visible cylindrical columns + dark glass foyer!
  addBox(9.2, 4.8, 15.2, -b.w * 0.5 - 1.8, 2.4, 0, pbr.whiteTrim, true, true);
  addBox(0.4, 3.6, 10.6, -b.w * 0.5 - 6.45, 1.8, 0, pbr.glass);
  addBox(12.2, 1.15, 19.6, -b.w * 0.5 - 6.8, 5.45, 0, pbr.whiteTrim, true, true);
  for (const cx of [-b.w * 0.5 - 11.4, -b.w * 0.5 - 7.6]) {
    for (const cz of [-7.4, 7.4]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.68, 5.1, 14), pbr.creamWall);
      col.position.set(cx, 2.55, cz);
      col.castShadow = true;
      col.receiveShadow = true;
      g.add(col);
      const pad = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.35, 1.7), pbr.granite);
      pad.position.set(cx, 0.17, cz);
      g.add(pad);
    }
  }
  const sign = new THREE.Mesh(new THREE.BoxGeometry(0.48, 2.45, 11.4), pbr.zhuimengSign);
  sign.position.set(-b.w * 0.5 - 12.6, 7.15, 0);
  g.add(sign);
  // Concrete forecourt apron beneath Zhuimeng connecting straight to south loop road
  const apron = new THREE.Mesh(new THREE.BoxGeometry(36, 0.18, 42), pbr.granite);
  apron.position.set(-b.w * 0.5 - 10, 0.06, 0);
  apron.receiveShadow = true;
  g.add(apron);
  return g;
}
