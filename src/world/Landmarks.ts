import * as THREE from "three";
import { PBRLibrary } from "../materials/pbrLibrary";

export function buildLandmarks(
  scene: THREE.Scene,
  pbr: PBRLibrary,
  setupCSM: (m: THREE.Material) => void,
  registerPickable: (obj: THREE.Object3D, placeId: string) => void
) {
  const group = new THREE.Group();
  group.name = "HeroLandmarks";

  setupCSM(pbr.panelGrey);
  setupCSM(pbr.crimsonSteel);
  setupCSM(pbr.terracotta);
  setupCSM(pbr.terracottaStucco);
  setupCSM(pbr.terracottaDark);
  setupCSM(pbr.mahoganyLouver);
  setupCSM(pbr.whiteTrim);
  setupCSM(pbr.airDome);

  const lib = buildCurvedLibrary(pbr);
  group.add(lib);
  registerPickable(lib, "library");

  const sculpture = buildRedWaveSculpture(pbr);
  group.add(sculpture);
  registerPickable(sculpture, "library");

  const stone = buildMottoStone(pbr);
  group.add(stone);
  registerPickable(stone, "library");

  const gate = buildWestGate(pbr);
  group.add(gate);
  registerPickable(gate, "west_gate");

  const dome = buildAirDome(pbr);
  group.add(dome);
  registerPickable(dome, "air_dome");

  const oval = buildEastOvalHall(pbr);
  group.add(oval);

  const cw = buildCuiweiEntrance(pbr);
  group.add(cw);
  registerPickable(cw, "cuiwei");

  // 凉亭移至花园西北角绿树掩映处（不贴近墙体、不遮挡校训石）
  const gazebo = buildChineseGazebo(pbr, -36, 0.25, -42);
  group.add(gazebo);

  scene.add(group);
  return group;
}

function buildCurvedLibrary(pbr: PBRLibrary): THREE.Group {
  const g = new THREE.Group();
  g.name = "Library";
  const rInner = 54;
  const rOuter = 78;
  const h = 21.5;
  const startA = THREE.MathUtils.degToRad(-155);
  const endA = THREE.MathUtils.degToRad(18);

  const segs = 32;
  const shape = new THREE.Shape();
  for (let i = 0; i <= segs; i++) {
    const a = startA + ((endA - startA) * i) / segs;
    const x = Math.cos(a) * rOuter;
    const y = -Math.sin(a) * rOuter;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  for (let i = segs; i >= 0; i--) {
    const a = startA + ((endA - startA) * i) / segs;
    shape.lineTo(Math.cos(a) * rInner, -Math.sin(a) * rInner);
  }
  shape.closePath();

  const arcGroup = new THREE.Group();
  arcGroup.rotation.y = THREE.MathUtils.degToRad(-12);

  const bodyGeo = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false });
  bodyGeo.rotateX(-Math.PI / 2);
  const body = new THREE.Mesh(bodyGeo, pbr.panelGrey);
  body.castShadow = true;
  body.receiveShadow = true;
  arcGroup.add(body);

  // 实体深灰石板屋顶盖板（消除空洞红线框顶！）
  const roofCapGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.45, bevelEnabled: false });
  roofCapGeo.rotateX(-Math.PI / 2);
  const roofCap = new THREE.Mesh(roofCapGeo, pbr.roofSlate);
  roofCap.position.y = h + 0.05;
  roofCap.receiveShadow = true;
  arcGroup.add(roofCap);

  // 底层深灰石材基座
  const baseGeo = new THREE.ExtrudeGeometry(shape, { depth: 1.6, bevelEnabled: false });
  baseGeo.rotateX(-Math.PI / 2);
  const base = new THREE.Mesh(baseGeo, pbr.concrete);
  base.scale.set(1.01, 1, 1.01);
  base.position.y = -0.1;
  arcGroup.add(base);

  // 批量 InstancedMesh：内弧四层窗带 + 白双柱廊 + 红钢屋顶梁（大幅削减 Draw Calls！）
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const dm = new THREE.Object3D();
  const winMatrices: THREE.Matrix4[] = [];
  const litMatrices: THREE.Matrix4[] = [];
  const colMatrices: THREE.Matrix4[] = [];
  const beamMatrices: THREE.Matrix4[] = [];

  const winSegs = 22;
  for (let f = 1; f <= 4; f++) {
    for (let i = 0; i < winSegs; i++) {
      const a0 = startA + ((endA - startA) * (i + 0.1)) / winSegs;
      const a1 = startA + ((endA - startA) * (i + 0.9)) / winSegs;
      const am = (a0 + a1) * 0.5;
      const chord = rInner * (a1 - a0);
      dm.position.set(Math.cos(am) * (rInner - 0.15), f * 4.4 - 0.5, Math.sin(am) * (rInner - 0.15));
      dm.rotation.set(0, -am + Math.PI * 0.5, 0);
      dm.scale.set(chord, 2.95, 0.35);
      dm.updateMatrix();
      if ((f * 3 + i) % 5 === 0) litMatrices.push(dm.matrix.clone());
      else winMatrices.push(dm.matrix.clone());
    }
  }

  // SE 端头立面开窗也合并入同一批 InstancedMesh
  const endMidR = (rInner + rOuter) * 0.5;
  for (let f = 1; f <= 4; f++) {
    const fy = f * 4.4 - 0.5;
    for (const dr of [-6.5, 0, 6.5]) {
      const rr = endMidR + dr;
      dm.position.set(Math.cos(endA) * rr, fy, Math.sin(endA) * rr);
      dm.rotation.set(0, -endA, 0);
      dm.scale.set(4.2, 2.75, 0.32);
      dm.updateMatrix();
      if ((f + Math.round(dr)) % 3 === 0) litMatrices.push(dm.matrix.clone());
      else winMatrices.push(dm.matrix.clone());
    }
  }

  // 通高白双柱廊 + 整齐搭接在柱顶的红色屋顶格栅桁架（消除突兀外露暗红方墩）
  const pillarCount = 17;
  for (let i = 0; i <= pillarCount; i++) {
    const a = startA + ((endA - startA) * i) / pillarCount;
    for (const off of [-0.85, 0.85]) {
      const aa = a + off / rInner;
      dm.position.set(Math.cos(aa) * (rInner - 1.3), (h + 2.8) * 0.5, Math.sin(aa) * (rInner - 1.3));
      dm.rotation.set(0, -a + Math.PI * 0.5, 0);
      dm.scale.set(0.88, h + 2.8, 1.25);
      dm.updateMatrix();
      colMatrices.push(dm.matrix.clone());
    }
    const rm = (rInner + rOuter) * 0.5 - 0.6;
    dm.position.set(Math.cos(a) * rm, h + 2.75, Math.sin(a) * rm);
    dm.rotation.set(0, -a + Math.PI * 0.5, 0);
    dm.scale.set(1.05, 0.72, rOuter - rInner + 3.6);
    dm.updateMatrix();
    beamMatrices.push(dm.matrix.clone());
  }

  // SE 端头红色竖向装饰肋
  for (const dr of [-10.2, 10.2]) {
    const rr = endMidR + dr;
    dm.position.set(Math.cos(endA) * rr, (h + 1.2) * 0.5, Math.sin(endA) * rr);
    dm.rotation.set(0, -endA, 0);
    dm.scale.set(0.6, h + 1.2, 0.6);
    dm.updateMatrix();
    beamMatrices.push(dm.matrix.clone());
  }

  // NW 方体附翼
  const wingG = new THREE.Group();
  wingG.position.set(-72, 0, -34);
  wingG.rotation.y = THREE.MathUtils.degToRad(26);
  const wW = 24, wD = 56, wH = h - 1;
  const wingBody = new THREE.Mesh(unitBox, pbr.panelGrey);
  wingBody.scale.set(wW, wH, wD);
  wingBody.position.y = wH * 0.5;
  wingBody.castShadow = true;
  wingBody.receiveShadow = true;
  wingG.add(wingBody);
  const wingRoof = new THREE.Mesh(unitBox, pbr.roofSlate);
  wingRoof.scale.set(wW - 0.8, 0.35, wD - 0.8);
  wingRoof.position.y = wH + 0.1;
  wingG.add(wingRoof);
  const wingTop = new THREE.Mesh(unitBox, pbr.crimsonSteel);
  wingTop.scale.set(wW + 0.8, 1.05, wD + 0.8);
  wingTop.position.y = wH + 0.55;
  wingG.add(wingTop);

  const wRot = new THREE.Matrix4().makeTranslation(-72, 0, -34).multiply(new THREE.Matrix4().makeRotationY(THREE.MathUtils.degToRad(26)));
  for (let f = 1; f <= 4; f++) {
    const fy = f * 4.4 - 0.5;
    for (let i = 0; i < 8; i++) {
      const lz = -wD * 0.5 + 4 + (i * (wD - 8)) / 7;
      for (const s of [-1, 1]) {
        dm.position.set(s * (wW * 0.5 + 0.14), fy, lz);
        dm.rotation.set(0, 0, 0);
        dm.scale.set(0.28, 2.7, 4.4);
        dm.updateMatrix();
        const m = new THREE.Matrix4().multiplyMatrices(wRot, dm.matrix);
        if ((f + i) % 4 === 0) litMatrices.push(m);
        else winMatrices.push(m);
      }
    }
    for (let i = 0; i < 3; i++) {
      const lx = -7 + i * 7;
      for (const s of [-1, 1]) {
        dm.position.set(lx, fy, s * (wD * 0.5 + 0.14));
        dm.rotation.set(0, 0, 0);
        dm.scale.set(4.4, 2.7, 0.28);
        dm.updateMatrix();
        winMatrices.push(new THREE.Matrix4().multiplyMatrices(wRot, dm.matrix));
      }
    }
  }
  arcGroup.add(wingG);

  const makeInst = (mats: THREE.Matrix4[], mat: THREE.Material, cast = false) => {
    if (!mats.length) return;
    const im = new THREE.InstancedMesh(unitBox, mat, mats.length);
    im.castShadow = cast;
    im.receiveShadow = true;
    mats.forEach((m, i) => im.setMatrixAt(i, m));
    im.instanceMatrix.needsUpdate = true;
    arcGroup.add(im);
  };
  makeInst(winMatrices, pbr.windowUnit);
  makeInst(litMatrices, pbr.glassLit);
  makeInst(colMatrices, pbr.whiteTrim, true);
  makeInst(beamMatrices, pbr.crimsonSteel, true);

  // 红色内外弧顶环梁
  for (const rr of [rInner - 1.4, rOuter + 0.6]) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 32; i++) {
      const a = startA + ((endA - startA) * i) / 32;
      pts.push(new THREE.Vector3(Math.cos(a) * rr, h + 2.85, Math.sin(a) * rr));
    }
    const ring = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.68, 6, false), pbr.crimsonSteel);
    ring.castShadow = true;
    arcGroup.add(ring);
  }

  // 一层中央深色玻璃入口大厅与弧形红色雨棚
  const midA = (startA + endA) * 0.5;
  const lobby = new THREE.Mesh(new THREE.BoxGeometry(18, 6.2, 5.2), pbr.glass);
  lobby.position.set(Math.cos(midA) * (rInner - 1.8), 3.1, Math.sin(midA) * (rInner - 1.8));
  lobby.rotation.y = -midA + Math.PI * 0.5;
  arcGroup.add(lobby);

  const canopyPts: THREE.Vector3[] = [];
  for (let i = 7; i <= 13; i++) {
    const a = startA + ((endA - startA) * i) / 20;
    canopyPts.push(new THREE.Vector3(Math.cos(a) * (rInner - 3.0), 6.2, Math.sin(a) * (rInner - 3.0)));
  }
  const canopy = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(canopyPts), 16, 1.05, 6, false), pbr.crimsonSteel);
  canopy.scale.set(1, 0.35, 1);
  canopy.position.y = 4.2;
  arcGroup.add(canopy);

  // SE 端阶梯剧场（扎实实心台阶看台，不再是悬空白色条块！）
  const amphi = new THREE.Group();
  amphi.position.set(92, 0, 26);
  amphi.rotation.y = THREE.MathUtils.degToRad(18);
  for (let s = 0; s < 5; s++) {
    const stepH = (s + 1) * 0.58;
    const row = new THREE.Mesh(unitBox, s % 2 ? pbr.granite : pbr.concrete);
    row.scale.set(28 - s * 2.2, stepH, 3.0);
    row.position.set(0, stepH * 0.5, s * 2.9 - 8);
    row.receiveShadow = true;
    row.castShadow = true;
    amphi.add(row);
  }
  arcGroup.add(amphi);

  g.add(arcGroup);
  return g;
}

function buildRedWaveSculpture(pbr: PBRLibrary): THREE.Group {
  void pbr;
  const g = new THREE.Group();
  g.name = "RedWaveSculpture";
  const waveMat = new THREE.MeshStandardMaterial({
    color: 0xcc1d1d,
    roughness: 0.22,
    metalness: 0.68,
    envMapIntensity: 1.45,
  });
  const flangeMat = new THREE.MeshStandardMaterial({ color: 0x3b4248, roughness: 0.45, metalness: 0.78 });

  // 非对称灵动红绸波浪弧（西高东低、前掠舒展，告别对称帐篷锥！）
  for (let i = 0; i < 9; i++) {
    const u = (i - 4) / 4;
    const peakH = 12.2 - Math.abs(u) * 2.4 + (i % 2) * 0.55;
    const spreadZ = u * 4.8;
    const p0 = new THREE.Vector3(-13.8 + u * 0.9, -0.35, spreadZ * 1.15);
    const p4 = new THREE.Vector3(14.8 - Math.abs(u) * 1.4, -0.35, spreadZ * 0.92 + 1.2);
    const curve = new THREE.CatmullRomCurve3([
      p0,
      new THREE.Vector3(-7.4 + u * 0.5, peakH * 0.88, spreadZ * 0.62 - 0.8),
      new THREE.Vector3(-1.8 + u * 0.6, peakH, spreadZ * 0.35 + 0.5),
      new THREE.Vector3(4.8 + u * 0.7, peakH * 0.52, spreadZ * 0.55 + 1.4),
      new THREE.Vector3(9.8 + u * 0.4, peakH * 0.64, spreadZ * 0.78 + 1.1),
      p4,
    ]);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.21, 8, false), waveMat);
    tube.castShadow = true;
    g.add(tube);

    // 水面金属安装法兰底座
    for (const baseP of [p0, p4]) {
      const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 0.48, 8), flangeMat);
      flange.position.set(baseP.x, -0.02, baseP.z);
      g.add(flange);
    }
  }
  g.rotation.y = THREE.MathUtils.degToRad(-24);
  return g;
}

function buildMottoStone(pbr: PBRLibrary): THREE.Group {
  const g = new THREE.Group();
  g.name = "MottoStone";
  g.position.set(-46, 0, 14);
  g.rotation.y = THREE.MathUtils.degToRad(-73);

  const stoneGeo = new THREE.BoxGeometry(10.8, 3.6, 2.35, 10, 5, 3);
  const pos = stoneGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const wave = Math.sin(px * 0.85) * 0.22 + Math.cos(py * 2.1 + px * 0.4) * 0.14;
    if (py > 1.0) pos.setY(i, py + (1 - Math.abs(px) / 6.0) * 0.72 + wave * 0.55);
    if (Math.abs(px) > 4.6) pos.setX(i, px * (1 - (py + 1.8) * 0.045));
  }
  stoneGeo.computeVertexNormals();
  const rockSides = pbr.concrete;
  const rock = new THREE.Mesh(stoneGeo, [rockSides, rockSides, rockSides, rockSides, pbr.mottoStone, pbr.mottoStone]);
  rock.position.y = 2.0;
  rock.castShadow = true;
  rock.receiveShadow = true;
  g.add(rock);

  // 低调花岗岩台基 + 绿草底花坛与层叠真实绯红/紫红花卉簇（彻底移除粉色泡泡糖圆盘！）
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(13.6, 0.48, 4.6), pbr.granite);
  plinth.position.y = 0.24;
  plinth.receiveShadow = true;
  g.add(plinth);

  const curbGeo = new THREE.CylinderGeometry(7.2, 7.5, 0.42, 28);
  curbGeo.scale(1.22, 1, 0.58);
  const curb = new THREE.Mesh(curbGeo, pbr.granite);
  curb.position.set(0, 0.21, 2.2);
  curb.receiveShadow = true;
  g.add(curb);

  const turfGeo = new THREE.CylinderGeometry(6.8, 6.9, 0.45, 28);
  turfGeo.scale(1.20, 1, 0.54);
  const turf = new THREE.Mesh(turfGeo, pbr.grass);
  turf.position.set(0, 0.24, 2.2);
  g.add(turf);

  // 分层红/紫花卉簇 InstancedMesh
  const flGeo = new THREE.PlaneGeometry(1.15, 0.9);
  const flInst = new THREE.InstancedMesh(flGeo, pbr.leafShrub, 68);
  const dm = new THREE.Object3D();
  for (let i = 0; i < 68; i++) {
    const a = (i / 68) * Math.PI * 2;
    const r = 0.35 + ((i * 29) % 10) * 0.062;
    dm.position.set(Math.cos(a) * 6.8 * r * 1.15, 0.62, 2.2 + Math.sin(a) * 3.1 * r);
    dm.rotation.set(-0.22 + (i % 3) * 0.2, a * 2.1, 0);
    const sc = 0.72 + (i % 4) * 0.14;
    dm.scale.setScalar(sc);
    dm.updateMatrix();
    flInst.setMatrixAt(i, dm.matrix);
  }
  flInst.instanceMatrix.needsUpdate = true;
  g.add(flInst);
  return g;
}

function buildWestGate(pbr: PBRLibrary): THREE.Group {
  const g = new THREE.Group();
  g.name = "WestGate";
  g.position.set(-224, 0, 66);
  g.rotation.y = THREE.MathUtils.degToRad(-73.5);

  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a644, metalness: 0.78, roughness: 0.24 });
  const unitBox = new THREE.BoxGeometry(1, 1, 1);

  for (const side of [-1, 1]) {
    const tower = new THREE.Group();
    tower.position.set(side * 15.8, 0, 0);

    // 对齐 west_gate.jpg：深红褐竖向金属百叶弧面主墩（彻底替换亮红砖圆柱！）
    const mainGeo = new THREE.CylinderGeometry(4.5, 4.5, 11.6, 28);
    mainGeo.scale(0.86, 1, 1.38);
    const main = new THREE.Mesh(mainGeo, pbr.mahoganyLouver);
    main.position.y = 5.8;
    main.castShadow = true;
    main.receiveShadow = true;
    tower.add(main);

    // 顶部收边深金属压顶
    const capGeo = new THREE.CylinderGeometry(4.62, 4.62, 0.55, 28);
    capGeo.scale(0.86, 1, 1.38);
    const cap = new THREE.Mesh(capGeo, pbr.darkSteel);
    cap.position.y = 11.75;
    tower.add(cap);

    // 立体突出的金色竖向装饰翅片（还原实拍金红棱线！）
    for (let i = -3; i <= 3; i++) {
      const isGold = i === side * 2 || i === side * 3 || i === -side * 3;
      const fin = new THREE.Mesh(unitBox, isGold ? brassMat : pbr.darkSteel);
      fin.scale.set(0.20, 11.2, 0.58);
      fin.position.set(i * 0.68, 5.7, 6.05 - Math.abs(i) * 0.20);
      tower.add(fin);
    }

    // 洁白弧翼侧墙 + 清晰高对比校训碑刻
    const wing = new THREE.Mesh(unitBox, pbr.whiteTrim);
    wing.scale.set(5.4, 10.6, 0.95);
    wing.position.set(side * 6.55, 5.3, 2.55);
    wing.rotation.y = side * -0.18;
    wing.castShadow = true;
    wing.receiveShadow = true;
    tower.add(wing);

    const mottoGeo = new THREE.PlaneGeometry(4.8, 4.8);
    const mottoMat = side < 0 ? pbr.gateMottoL : pbr.gateMottoR;
    mottoMat.side = THREE.DoubleSide;
    const motto = new THREE.Mesh(mottoGeo, mottoMat);
    const wAng = side * -0.18;
    motto.position.set(side * 6.55 + Math.sin(wAng) * 0.52, 6.1, 2.55 + Math.cos(wAng) * 0.52);
    motto.rotation.y = wAng;
    tower.add(motto);

    // 石材框凹进值班室 + 挑檐 + 红白道闸横杆
    const boothFrame = new THREE.Mesh(unitBox, pbr.concrete);
    boothFrame.scale.set(4.1, 4.1, 3.4);
    boothFrame.position.set(-side * 1.4, 2.05, 4.8);
    tower.add(boothFrame);
    const booth = new THREE.Mesh(unitBox, pbr.windowUnit);
    booth.scale.set(3.5, 3.0, 3.55);
    booth.position.set(-side * 1.4, 2.15, 4.86);
    tower.add(booth);
    const brow = new THREE.Mesh(unitBox, pbr.darkSteel);
    brow.scale.set(4.7, 0.45, 4.2);
    brow.position.set(-side * 1.4, 4.25, 5.05);
    tower.add(brow);

    // 自动道闸柱与红白栏杆
    const armBox = new THREE.Mesh(unitBox, pbr.whiteTrim);
    armBox.scale.set(0.32, 1.05, 0.32);
    armBox.position.set(-side * 4.2, 0.52, 4.9);
    tower.add(armBox);
    const arm = new THREE.Mesh(unitBox, pbr.crimsonSteel);
    arm.scale.set(4.8, 0.12, 0.10);
    arm.position.set(-side * 6.5, 0.96, 4.9);
    tower.add(arm);

    for (let k = 0; k < 10; k++) {
      const bar = new THREE.Mesh(unitBox, pbr.darkSteel);
      bar.scale.set(0.08, 1.55, 0.08);
      bar.position.set(-side * (4.2 + k * 0.65), 0.78, 1.8);
      tower.add(bar);
    }
    const topRail = new THREE.Mesh(unitBox, pbr.darkSteel);
    topRail.scale.set(6.4, 0.1, 0.12);
    topRail.position.set(-side * 7.1, 1.55, 1.8);
    tower.add(topRail);

    g.add(tower);
  }

  // 中央倒梯形糙面花岗岩校名石碑：“[校徽] 湖南工商大学”
  const wallGeo = new THREE.BoxGeometry(21.4, 3.35, 1.85, 8, 3, 2);
  const pos = wallGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    if (py > 0) pos.setX(i, px * 0.92);
    if (py > 1.2) pos.setY(i, py + Math.sin(px * 0.9) * 0.09);
  }
  wallGeo.computeVertexNormals();
  const wall = new THREE.Mesh(wallGeo, [pbr.granite, pbr.granite, pbr.granite, pbr.granite, pbr.gateSign, pbr.gateSign]);
  wall.position.set(0, 1.65, 4.2);
  wall.castShadow = true;
  wall.receiveShadow = true;
  g.add(wall);

  for (let i = -3; i <= 3; i++) {
    const bol = new THREE.Mesh(unitBox, pbr.concrete);
    bol.scale.set(0.42, 0.85, 0.42);
    bol.position.set(i * 2.8, 0.42, 5.75);
    g.add(bol);
  }
  return g;
}

function buildAirDome(pbr: PBRLibrary): THREE.Group {
  const g = new THREE.Group();
  g.name = "AirDome";
  g.position.set(195, 0, 34);
  g.rotation.y = THREE.MathUtils.degToRad(3);

  const domeGeo = new THREE.SphereGeometry(1, 36, 20, 0, Math.PI * 2, 0, Math.PI * 0.5);
  domeGeo.scale(16.5, 14.2, 24.5);
  const dome = new THREE.Mesh(domeGeo, pbr.airDome);
  dome.castShadow = true;
  dome.receiveShadow = true;
  g.add(dome);

  for (let i = -4; i <= 4; i++) {
    const zOff = i * 4.6;
    const radX = 16.5 * Math.sqrt(Math.max(0.05, 1 - (zOff / 24.5) ** 2));
    const ribPts: THREE.Vector3[] = [];
    for (let j = 0; j <= 16; j++) {
      const a = (j / 16) * Math.PI;
      ribPts.push(new THREE.Vector3(Math.cos(a) * radX, Math.sin(a) * 14.2 * Math.sqrt(Math.max(0.05, 1 - (zOff / 24.5) ** 2)) + 0.08, zOff));
    }
    const rib = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ribPts), 20, 0.14, 5, false), pbr.concrete);
    g.add(rib);
  }
  const base = new THREE.Mesh(new THREE.CylinderGeometry(16.8, 17.2, 1.4, 32), pbr.concrete);
  base.scale.set(1, 1, 24.8 / 16.8);
  base.position.y = 0.6;
  g.add(base);
  const lock = new THREE.Mesh(new THREE.BoxGeometry(8.2, 4.4, 7.6), pbr.whiteTrim);
  lock.position.set(-16.5, 2.2, 0);
  lock.castShadow = true;
  g.add(lock);
  const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3.2, 5.2), pbr.glass);
  doorGlass.position.set(-20.6, 1.6, 0);
  g.add(doorGlass);
  return g;
}

function buildEastOvalHall(pbr: PBRLibrary): THREE.Group {
  const g = new THREE.Group();
  g.name = "EastOvalHall";
  g.position.set(333, 0, 5);

  const outer = new THREE.Mesh(
    new THREE.CylinderGeometry(35, 36, 13.5, 36, 1, true, THREE.MathUtils.degToRad(35), THREE.MathUtils.degToRad(295)),
    pbr.panelGrey
  );
  outer.position.y = 6.75;
  outer.castShadow = true;
  outer.receiveShadow = true;
  g.add(outer);

  const ringRoof = new THREE.Mesh(new THREE.TorusGeometry(28.5, 7.2, 8, 36, THREE.MathUtils.degToRad(280)), pbr.concrete);
  ringRoof.rotation.x = Math.PI / 2;
  ringRoof.rotation.z = THREE.MathUtils.degToRad(-40);
  ringRoof.scale.set(1, 1, 0.25);
  ringRoof.position.y = 13.8;
  ringRoof.castShadow = true;
  g.add(ringRoof);

  const capGeo = new THREE.SphereGeometry(19, 28, 12, 0, Math.PI * 2, 0, Math.PI * 0.42);
  capGeo.scale(1.02, 0.42, 0.82);
  const cap = new THREE.Mesh(capGeo, new THREE.MeshStandardMaterial({ color: 0xbac4cd, roughness: 0.34, metalness: 0.48 }));
  cap.position.set(-2, 13.5, -15);
  cap.castShadow = true;
  g.add(cap);

  const innerGlass = new THREE.Mesh(new THREE.CylinderGeometry(23, 23, 12.2, 28, 1, true), pbr.windowUnit);
  innerGlass.position.y = 6.1;
  g.add(innerGlass);

  const finGeo = new THREE.BoxGeometry(0.42, 12.6, 0.8);
  const fins = new THREE.InstancedMesh(finGeo, pbr.whiteTrim, 28);
  const dm = new THREE.Object3D();
  for (let i = 0; i < 28; i++) {
    const a = THREE.MathUtils.degToRad(40 + (i / 27) * 285);
    dm.position.set(Math.sin(a) * 35.8, 6.6, Math.cos(a) * 35.8);
    dm.rotation.set(0, a, 0);
    dm.updateMatrix();
    fins.setMatrixAt(i, dm.matrix);
  }
  fins.instanceMatrix.needsUpdate = true;
  g.add(fins);
  return g;
}

function buildCuiweiEntrance(pbr: PBRLibrary): THREE.Group {
  const g = new THREE.Group();
  g.position.set(82, 0.2, 148);
  g.rotation.y = THREE.MathUtils.degToRad(-65);
  const wall = new THREE.Mesh(new THREE.BoxGeometry(16, 3.2, 1.0), pbr.cuiweiWall);
  wall.position.y = 1.6;
  wall.castShadow = true;
  wall.receiveShadow = true;
  g.add(wall);
  return g;
}

function buildChineseGazebo(pbr: PBRLibrary, x: number, y: number, z: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.6, 0.65, 6), pbr.granite);
  deck.position.y = 0.32;
  g.add(deck);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.2, 8), pbr.terracottaDark);
    col.position.set(Math.cos(a) * 2.75, 2.2, Math.sin(a) * 2.75);
    col.castShadow = true;
    g.add(col);
  }
  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.4, 2.1, 6), pbr.roofSlate);
  roof.position.y = 4.7;
  roof.castShadow = true;
  g.add(roof);
  const eaves = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.9, 0.28, 6), pbr.terracottaDark);
  eaves.position.y = 3.7;
  g.add(eaves);
  return g;
}
