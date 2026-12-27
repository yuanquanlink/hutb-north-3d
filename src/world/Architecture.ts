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

  // 高性能全局共享 InstancedMesh 批次（消除 4000+ 独立 BoxGeometry 与数千 Draw Calls！）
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
      b,
      groundY,
      pbr,
      unitBox,
      pushLocal,
      winUnitBatch,
      glassLitBatch,
      ledgeWhiteBatch,
      ledgeCreamBatch,
      acBatch
    );
    bg.position.set(b.x, groundY, b.z);
    bg.rotation.y = THREE.MathUtils.degToRad(b.rotDeg);
    group.add(bg);
    if (b.id.startsWith("zhuiguang")) registerPickable(bg, "zhuiguang");
    else if (b.id.startsWith("boxue")) registerPickable(bg, "boxue");
    else if (b.id.startsWith("zhuimeng")) registerPickable(bg, "zhuimeng");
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
    const acMat = new THREE.MeshStandardMaterial({ color: 0xdcdcd8, roughness: 0.62, metalness: 0.25 });
    flush(acBatch, acMat, false, false);
  }

  scene.add(group);
  return group;
}

type PushFn = (
  batch: BoxBatch,
  bGround: number,
  b: RectBuildingSpec,
  lx: number,
  ly: number,
  lz: number,
  sx: number,
  sy: number,
  sz: number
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
    return buildZhuimengTower(b, bGround, pbr, unitBox, pushLocal, winUnitBatch, glassLitBatch, ledgeWhiteBatch);
  }

  const g = new THREE.Group();
  g.name = b.id;
  const floorH = b.h / b.floors;

  const wallMat =
    b.style === "terracotta-teach"
      ? pbr.terracotta
      : b.style === "grey-teach"
      ? pbr.panelGrey
      : b.style === "red-dorm"
      ? pbr.terracotta
      : b.style === "canteen"
      ? pbr.creamWall
      : b.style === "midrise"
      ? pbr.concrete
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
  addBox(b.w + 0.45, 1.35, b.d + 0.45, 0, 0.67, 0, pbr.concrete, false, true);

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
        const lit = (i * 7 + f * 13 + Math.round(b.x)) % 5 === 0;
        pushLocal(
          lit ? glassLitBatch : winUnitBatch,
          bGround,
          b,
          lx,
          fy + 0.1,
          side * (b.d * 0.5 + 0.22),
          baySpacing * 0.64,
          floorH * 0.54,
          0.22
        );
        if (b.style === "red-dorm" && i % 2 === 0 && f >= 2) {
          pushLocal(acBatch, bGround, b, lx + baySpacing * 0.3, fy - 0.45, side * (b.d * 0.5 + 0.42), 0.72, 0.52, 0.36);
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

  addBox(b.w - 1.0, 0.25, b.d - 1.0, 0, b.h + 0.05, 0, pbr.roofSlate, false, true);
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
    sctx.fillStyle = "#c42420";
    sctx.fillText("湖南工商大学", 512, 98);
    const sTex = new THREE.CanvasTexture(sc);
    sTex.colorSpace = THREE.SRGBColorSpace;
    const sMat = new THREE.MeshStandardMaterial({
      map: sTex,
      transparent: true,
      alphaTest: 0.3,
      side: THREE.DoubleSide,
      emissive: 0xc82422,
      emissiveIntensity: 0.25,
    });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(24, 4.5), sMat);
    sign.position.set(b.w * 0.08, b.h + 5.2, b.d * 0.46);
    g.add(sign);
  }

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
  ledgeWhiteBatch: BoxBatch
): THREE.Group {
  // 对齐 zhuimeng.jpg：12层平滑暖珊瑚红陶质感涂料双翼（非大红砖！）+ 洁白腰线 + 一体化切角白门厅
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
    // 洁白竖向框线增强现代感与 89979.jpg 立面韵律
    for (let i = 0; i <= bayCount; i += 2) {
      const lx = -b.w * 0.5 + 3 + i * bayW;
      pushLocal(ledgeWhiteBatch, bGround, b, lx, b.h * 0.5, wingZ, 0.42, b.h - 1.2, wingD + 0.36);
    }
    for (let f = 1; f <= b.floors; f++) {
      const fy = f * floorH;
      pushLocal(ledgeWhiteBatch, bGround, b, 0, fy - 0.55, wingZ, b.w - 3.6, 0.68, wingD + 0.34);
      for (let i = 0; i < bayCount; i++) {
        const lx = -b.w * 0.5 + 3 + (i + 0.5) * bayW;
        const lit = (f * 5 + i * 7 + (s > 0 ? 1 : 0)) % 6 === 0;
        pushLocal(lit ? glassLitBatch : winUnitBatch, bGround, b, lx, fy - 1.35, wingZ, bayW * 0.62, floorH * 0.52, wingD + 0.42);
      }
    }
    addBox(b.w + 0.4, 1.45, wingD + 0.4, 0, b.h - 1.0, wingZ, pbr.whiteTrim, true, true);
  }
  addBox(b.w * 0.68, b.h - 2, b.d * 0.22, 0, (b.h - 2) * 0.5, 0, pbr.whiteTrim, true, true);

  // 一体化白色大厅基座 + 大跨度挑檐雨棚（不再悬空脱离楼体！）
  addBox(12.5, 5.8, 19.5, -b.w * 0.5 + 1.2, 2.9, 0, pbr.whiteTrim, true, true);
  addBox(10.5, 1.2, 18.2, -b.w * 0.5 - 3.2, 6.2, 0, pbr.whiteTrim, true, true);
  for (const cx of [-b.w * 0.5 - 6.8, -b.w * 0.5 - 2.0]) {
    for (const cz of [-6.4, 6.4]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 6.0, 12), pbr.whiteTrim);
      col.position.set(cx, 3.0, cz);
      col.castShadow = true;
      g.add(col);
    }
  }
  const sign = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.5, 11.4), pbr.zhuimengSign);
  sign.position.set(-b.w * 0.5 - 8.2, 7.6, 0);
  g.add(sign);
  return g;
}
