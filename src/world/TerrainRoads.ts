import * as THREE from "three";
import { SAT_META, sampleTerrainHeight } from "../data/campusLayout";
import { PBRLibrary } from "../materials/pbrLibrary";

export function buildTerrainAndRoads(scene: THREE.Scene, pbr: PBRLibrary, setupCSM: (m: THREE.Material) => void) {
  const group = new THREE.Group();
  group.name = "TerrainAndRoads";

  // 1. 连续真实卫星大地形（外围村庄/农田/绿篱与 sat18 一一对应）
  const segX = 160;
  const segZ = 128;
  const geo = new THREE.PlaneGeometry(SAT_META.worldW, SAT_META.worldH, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const wx = pos.getX(i) + SAT_META.centerX;
    const wz = pos.getZ(i) + SAT_META.centerZ;
    pos.setY(i, sampleTerrainHeight(wx, wz) - 0.18);
  }
  geo.computeVertexNormals();
  const satMat = new THREE.MeshStandardMaterial({
    map: pbr.satGround,
    roughness: 0.96,
    metalness: 0.0,
    color: 0xaab89a,
  });
  setupCSM(satMat);
  const ground = new THREE.Mesh(geo, satMat);
  ground.position.set(SAT_META.centerX, 0, SAT_META.centerZ);
  ground.receiveShadow = true;
  group.add(ground);

  // 远景自然丘陵草地裙边（颜色融合 sat18 外围林地边缘，弱化硬矩形边界）
  const skirtGeo = new THREE.RingGeometry(480, 2900, 64);
  skirtGeo.rotateX(-Math.PI / 2);
  const skirtMat = new THREE.MeshStandardMaterial({ color: 0x3f543d, roughness: 0.98 });
  const skirt = new THREE.Mesh(skirtGeo, skirtMat);
  skirt.position.set(SAT_META.centerX, -0.45, SAT_META.centerZ);
  skirt.receiveShadow = true;
  group.add(skirt);

  // 2. 校园内部全覆盖高清草坪垫（彻底消除近景卫星模糊像素！）
  setupCSM(pbr.grass);
  const lawnFix = new THREE.Shape();
  const ptsOuter: [number, number][] = [
    [-228, -168], [340, -172], [448, -132], [488, 65], [395, 115], [240, 118], [140, 96],
    [15, 142], [-108, 192], [-216, 162], [-238, 60],
  ];
  lawnFix.moveTo(ptsOuter[0][0], -ptsOuter[0][1]);
  for (let i = 1; i < ptsOuter.length; i++) lawnFix.lineTo(ptsOuter[i][0], -ptsOuter[i][1]);
  lawnFix.closePath();

  const pondHole = new THREE.Path();
  pondHole.absarc(0, 0, SAT_META.pondRadius + 0.1, 0, Math.PI * 2, true);
  lawnFix.holes.push(pondHole);

  const lakePts: [number, number][] = [
    [252, -108], [272, -106], [284, -68], [276, -24], [292, 14],
    [286, 56], [268, 80], [246, 76], [238, 36], [248, -10], [242, -58],
  ];
  const lakeHole = new THREE.Path();
  lakeHole.moveTo(lakePts[0][0], -lakePts[0][1]);
  for (let i = 1; i < lakePts.length; i++) lakeHole.lineTo(lakePts[i][0], -lakePts[i][1]);
  lakeHole.closePath();
  lawnFix.holes.push(lakeHole);

  const lawnGeo = new THREE.ShapeGeometry(lawnFix, 24);
  lawnGeo.rotateX(-Math.PI / 2);
  // 合理 UV 缩放 (每 22m 平铺一次高清草皮)
  const lPos = lawnGeo.attributes.position as THREE.BufferAttribute;
  const lUv = lawnGeo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < lPos.count; i++) {
    lUv.setXY(i, lPos.getX(i) / 480, lPos.getZ(i) / 480);
  }
  const campusLawn = new THREE.Mesh(lawnGeo, pbr.grass);
  campusLawn.position.y = 0.02;
  campusLawn.receiveShadow = true;
  group.add(campusLawn);

  // 中心花园外环石材园路与放射步道（明确 Y 分层消除蓝调夜景 Z-fighting 断续白线！）
  setupCSM(pbr.granite);
  const plazaRing = new THREE.Mesh(new THREE.RingGeometry(19.6, 25.0, 64), pbr.granite);
  plazaRing.rotation.x = -Math.PI / 2;
  plazaRing.position.y = 0.09;
  plazaRing.receiveShadow = true;
  group.add(plazaRing);

  const outerRingWalk = new THREE.Mesh(new THREE.RingGeometry(43, 47.6, 64), pbr.granite);
  outerRingWalk.rotation.x = -Math.PI / 2;
  outerRingWalk.position.y = 0.08;
  outerRingWalk.receiveShadow = true;
  group.add(outerRingWalk);

  // 4 条中心辐射花岗岩小径（抬高至 0.095m 绝不与草坪穿插闪烁）
  for (const angDeg of [-15, 55, 130, 215]) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(22, 0.14, 3.2), pbr.granite);
    const rad = THREE.MathUtils.degToRad(angDeg);
    spoke.position.set(Math.cos(rad) * 34, 0.055, Math.sin(rad) * 34);
    spoke.rotation.y = -rad;
    spoke.receiveShadow = true;
    group.add(spoke);
  }

  // 西大门至中心水池花岗岩主轴广场（直通校训石，明确顶面高于草坪！）
  const axisPlaza = new THREE.Mesh(new THREE.BoxGeometry(205, 0.16, 28), pbr.granite);
  axisPlaza.position.set(-124, 0.04, 32);
  axisPlaza.rotation.y = THREE.MathUtils.degToRad(16.5);
  axisPlaza.receiveShadow = true;
  group.add(axisPlaza);

  // 追光楼前弧形红砖广场（使用稳定圆柱台体 + 花岗岩路缘石，消除 ExtrudeGeometry 顶面缺失！）
  const zgGroup = new THREE.Group();
  zgGroup.position.set(-164, 0, -2);
  zgGroup.rotation.y = THREE.MathUtils.degToRad(18);
  const zgCurbGeo = new THREE.CylinderGeometry(33.5, 34.0, 0.22, 40, 1, false, 0, Math.PI * 2);
  zgCurbGeo.scale(1.06, 1, 0.58);
  const zgCurb = new THREE.Mesh(zgCurbGeo, pbr.granite);
  zgCurb.position.y = 0.11;
  zgCurb.receiveShadow = true;
  zgGroup.add(zgCurb);
  const zgTopGeo = new THREE.CylinderGeometry(32.8, 32.8, 0.24, 40);
  zgTopGeo.scale(1.05, 1, 0.57);
  const zgPlaza = new THREE.Mesh(zgTopGeo, pbr.redBrickWalk);
  zgPlaza.position.y = 0.13;
  zgPlaza.receiveShadow = true;
  zgGroup.add(zgPlaza);
  group.add(zgGroup);

  // 秋实广场（有机弧形花岗岩大广场 + 白色曲线矮座墙 + 绿岛）
  const qiushiShape = new THREE.Shape();
  qiushiShape.moveTo(-66, -12);
  qiushiShape.bezierCurveTo(-40, -34, 48, -32, 74, -4);
  qiushiShape.bezierCurveTo(86, 18, 52, 36, 12, 32);
  qiushiShape.bezierCurveTo(-24, 28, -76, 18, -66, -12);
  const qiushiGeo = new THREE.ExtrudeGeometry(qiushiShape, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.15, bevelSegments: 2 });
  qiushiGeo.rotateX(Math.PI / 2);
  const qiushi = new THREE.Mesh(qiushiGeo, pbr.granite);
  qiushi.position.set(6, 0.22, 72);
  qiushi.receiveShadow = true;
  group.add(qiushi);

  const islands: Array<[number, number, number, number]> = [
    [-22, 72, 10, 6],
    [12, 82, 12, 6.5],
    [40, 68, 9, 5.5],
  ];
  for (const [ix, iz, rx, rz] of islands) {
    const islGeo = new THREE.CylinderGeometry(rx, rx + 0.5, 0.55, 24);
    islGeo.scale(1, 1, rz / rx);
    const curb = new THREE.Mesh(islGeo, pbr.whiteTrim);
    curb.position.set(ix, 0.3, iz);
    curb.castShadow = true;
    curb.receiveShadow = true;
    group.add(curb);
    const capGeo = new THREE.CylinderGeometry(rx - 0.6, rx - 0.6, 0.16, 24);
    capGeo.scale(1, 1, rz / rx);
    const cap = new THREE.Mesh(capGeo, pbr.grass);
    cap.position.set(ix, 0.58, iz);
    cap.receiveShadow = true;
    group.add(cap);
  }

  // 图书馆 SE 端红色生态透水步道（对照 航拍北校区.jpg）
  const redWalkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(64, 0.14, 18),
    new THREE.Vector3(82, 0.14, 52),
    new THREE.Vector3(66, 0.14, 88),
    new THREE.Vector3(38, 0.14, 112),
  ]);
  setupCSM(pbr.redBrickWalk);
  const redWalk = new THREE.Mesh(buildRibbon(redWalkCurve, 7.2, 0.16, 32), pbr.redBrickWalk);
  redWalk.receiveShadow = true;
  group.add(redWalk);

  // 3. 道路构建（修复 v1 顶面法线反向导致的透明剔除 BUG！）
  setupCSM(pbr.asphalt);
  setupCSM(pbr.concrete);
  const markMat = new THREE.MeshStandardMaterial({ color: 0xf4f2ec, roughness: 0.72 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xe3b43c, roughness: 0.75 });

  const addRoad = (pts: [number, number, number][], width: number, dashed = true, curb = true, elevated = false) => {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    const segs = Math.max(24, Math.floor(curve.getLength() / 6));
    const ribbon = new THREE.Mesh(buildRibbon(curve, width, elevated ? 1.5 : 0.22, segs), pbr.asphalt);
    ribbon.receiveShadow = true;
    if (elevated) ribbon.castShadow = true;
    group.add(ribbon);

    if (curb) {
      for (const side of [-1, 1]) {
        const edgePts: THREE.Vector3[] = [];
        for (let i = 0; i <= segs; i++) {
          const t = i / segs;
          const p = curve.getPoint(t);
          const tan = curve.getTangent(t);
          const nrm = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
          edgePts.push(p.clone().addScaledVector(nrm, side * (width * 0.5 + (elevated ? 0.45 : 0.3))));
        }
        const edgeCurve = new THREE.CatmullRomCurve3(edgePts);
        const rail = new THREE.Mesh(
          buildRibbon(edgeCurve, elevated ? 0.95 : 0.5, elevated ? 2.5 : 0.36, segs),
          elevated ? pbr.concrete : pbr.whiteTrim
        );
        rail.castShadow = elevated;
        rail.receiveShadow = true;
        group.add(rail);
      }
    }

    if (dashed) {
      const len = curve.getLength();
      const count = Math.floor(len / 9.5);
      const dashGeo = new THREE.BoxGeometry(0.28, 0.05, 3.8);
      const inst = new THREE.InstancedMesh(dashGeo, elevated ? markMat : yellowMat, count);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < count; i++) {
        const t = (i + 0.5) / count;
        const p = curve.getPoint(t);
        const tan = curve.getTangent(t);
        dummy.position.set(p.x, p.y + (elevated ? 0.78 : 0.14), p.z);
        dummy.rotation.set(0, Math.atan2(tan.x, tan.z), 0);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      group.add(inst);
    }

    if (elevated) {
      const pierCount = Math.max(2, Math.floor(curve.getLength() / 36));
      const pierGeo = new THREE.CylinderGeometry(1.1, 1.32, 1.0, 12);
      const capGeo = new THREE.BoxGeometry(width * 0.78, 1.35, 2.6);
      for (let i = 1; i < pierCount; i++) {
        const t = i / pierCount;
        const p = curve.getPoint(t);
        const tan = curve.getTangent(t);
        const gY = Math.min(-0.8, sampleTerrainHeight(p.x, p.z) - 1.2);
        const deckBottom = p.y - 0.85;
        const h = Math.max(2, deckBottom - gY);
        const nrm = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
        for (const s of [-width * 0.24, width * 0.24]) {
          const col = new THREE.Mesh(pierGeo, pbr.concrete);
          col.scale.set(1, h, 1);
          col.position.set(p.x + nrm.x * s, gY + h * 0.5, p.z + nrm.z * s);
          col.castShadow = true;
          col.receiveShadow = true;
          group.add(col);
        }
        const cap = new THREE.Mesh(capGeo, pbr.concrete);
        cap.position.set(p.x, deckBottom - 0.55, p.z);
        cap.rotation.y = Math.atan2(tan.x, tan.z);
        cap.castShadow = true;
        group.add(cap);
      }
    }
    return curve;
  };

  // 3a. 雷锋大道（西侧六车道主干道）
  const leifengCurve = addRoad(
    [
      [-378, 0.22, -390],
      [-288, 0.22, -100],
      [-240, 0.22, 66],
      [-182, 0.22, 265],
      [-115, 0.22, 505],
    ],
    26,
    true,
    true,
    false
  );

  // 3b. 校内主环路
  const northRoad = addRoad(
    [
      [-208, 0.14, -120],
      [-10, 0.14, -120],
      [195, 0.14, -124],
      [350, 0.14, -122],
      [428, 0.14, -92],
    ],
    10.5,
    true,
    true,
    false
  );
  // 南环路严格绕行秋实广场南侧外缘（彻底消除道路压广场！）
  const southLoopRoad = addRoad(
    [
      [-214, 0.14, 66],
      [-190, 0.14, 152],
      [-118, 0.14, 168],
      [-32, 0.14, 140],
      [42, 0.14, 118],
      [136, 0.14, 110],
      [230, 0.14, 114],
      [338, 0.14, 110],
      [410, 0.14, 80],
    ],
    9.5,
    true,
    true,
    false
  );
  addRoad(
    [
      [-208, 0.14, -120],
      [-236, 0.14, -55],
      [-222, 0.14, 66],
    ],
    8.5,
    false,
    true,
    false
  );

  // 3c. G0401 长沙绕城高速主线高架（修正：严格绕行田径场南侧，不穿越操场！）
  const g0401Curve = addRoad(
    [
      [-430, 10.5, 488],
      [-128, 10.5, 396],
      [60, 10.5, 326],
      [265, 10.5, 248],
      [490, 10.5, 162],
      [760, 10.5, 58],
    ],
    22,
    true,
    true,
    true
  );

  // 3d. G0401 标志性螺旋立交匝道（平滑无折角闭合环匝，端头平缓低于主高架，彻底消除护栏穿模与尖锐折角！）
  const rcX = 132;
  const rcZ = 224;
  const rR = 64;
  const rampPts: [number, number, number][] = [];
  for (let i = 0; i <= 32; i++) {
    const u = i / 32;
    const a = THREE.MathUtils.degToRad(68 + u * 318);
    // 两端平滑贴合于主高架底面 y=8.9，绕行翠微公园林岛中段抬升至 10.6m
    const y = 8.95 + Math.sin(u * Math.PI) * 1.9;
    rampPts.push([rcX + Math.cos(a) * rR, y, rcZ + Math.sin(a) * rR]);
  }
  const rampCurve = addRoad(rampPts, 9.2, true, false, true);

  // 3e. 东南转向匝道（起点平缓衔接高架底侧）
  const gBranch = g0401Curve.getPoint(0.585);
  addRoad(
    [
      [gBranch.x, gBranch.y - 1.4, gBranch.z],
      [gBranch.x - 10, 8.2, gBranch.z + 65],
      [gBranch.x - 18, 6.8, gBranch.z + 135],
      [gBranch.x - 10, 5.8, gBranch.z + 220],
    ],
    8.5,
    false,
    true,
    true
  );

  // 3f. 北侧东西向双线铁路
  const railBase = new THREE.Mesh(new THREE.BoxGeometry(1320, 1.4, 22), new THREE.MeshStandardMaterial({ color: 0x5c5349, roughness: 0.96 }));
  railBase.position.set(125, 0.5, -280);
  railBase.rotation.y = THREE.MathUtils.degToRad(3.2);
  railBase.receiveShadow = true;
  group.add(railBase);
  for (const dz of [-4.5, 4.5]) {
    const sl = new THREE.Mesh(new THREE.BoxGeometry(1300, 0.25, 2.8), pbr.concrete);
    sl.position.set(125, 1.25, -280 + dz);
    sl.rotation.y = THREE.MathUtils.degToRad(3.2);
    group.add(sl);
    for (const ro of [-0.75, 0.75]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(1300, 0.28, 0.16), pbr.darkSteel);
      rail.position.set(125, 1.45, -280 + dz + ro);
      rail.rotation.y = THREE.MathUtils.degToRad(3.2);
      group.add(rail);
    }
  }
  const portalGeo = new THREE.BoxGeometry(0.42, 9.2, 0.42);
  const portals = new THREE.InstancedMesh(portalGeo, pbr.darkSteel, 24);
  const dm = new THREE.Object3D();
  for (let i = 0; i < 12; i++) {
    const px = -460 + i * 110;
    const pz = -280 - (px - 125) * Math.tan(THREE.MathUtils.degToRad(3.2));
    dm.position.set(px, 5.2, pz - 8.5);
    dm.updateMatrix();
    portals.setMatrixAt(i * 2, dm.matrix);
    dm.position.set(px, 5.2, pz + 8.5);
    dm.updateMatrix();
    portals.setMatrixAt(i * 2 + 1, dm.matrix);
  }
  portals.instanceMatrix.needsUpdate = true;
  group.add(portals);

  // 4. 追风田径场
  buildTrackAndField(group, pbr, setupCSM);

  // 5. 蓝紫球场群
  buildSportsCourts(group, pbr, 444, 136, 98, 56, 21.5, 6);
  buildSportsCourts(group, pbr, -250, -110, 56, 46, 16.5, 3);

  // 6. 写实校园路灯（严格外置在道路边沿，绝不插入雷锋大道车道或遮挡西大门！）
  buildStreetlamps(group, pbr, [
    { curve: northRoad, halfW: 6.4 },
    { curve: southLoopRoad, halfW: 5.9 },
    { curve: leifengCurve, halfW: 14.6, skipWestGate: true },
  ]);

  scene.add(group);
  return { group, leifengCurve, g0401Curve, rampCurve };
}

function buildTrackAndField(group: THREE.Group, pbr: PBRLibrary, setupCSM: (m: THREE.Material) => void) {
  const track = new THREE.Group();
  track.position.set(-82, 0.16, 286);
  track.rotation.y = THREE.MathUtils.degToRad(16.5);

  const outer = makeStadiumShape(46, 84);
  const hole = makeStadiumShape(35, 72);
  outer.holes.push(hole);
  const trGeo = new THREE.ShapeGeometry(outer, 48);
  trGeo.rotateX(-Math.PI / 2);
  // 参数化跑道环形 UV：沿周向展开 U，沿径向 [35..46m] 展开 V=0..1，确保 8 道白色分道线清晰绕场一周！
  const trPos = trGeo.attributes.position as THREE.BufferAttribute;
  const trUv = trGeo.attributes.uv as THREE.BufferAttribute;
  const straightHalf = 84 - 46; // 38m
  for (let i = 0; i < trPos.count; i++) {
    const px = trPos.getX(i);
    const pz = trPos.getZ(i);
    const clampedZ = Math.max(-straightHalf, Math.min(straightHalf, pz));
    const r = Math.hypot(px, pz - clampedZ);
    const v = Math.max(0, Math.min(1, (r - 35.0) / 11.0));
    let u = 0;
    if (pz > straightHalf) u = 0.25 + Math.atan2(pz - straightHalf, px) / (Math.PI * 2);
    else if (pz < -straightHalf) u = 0.75 + Math.atan2(pz + straightHalf, px) / (Math.PI * 2);
    else if (px >= 0) u = (pz + straightHalf) / (straightHalf * 8);
    else u = 0.5 + (straightHalf - pz) / (straightHalf * 8);
    trUv.setXY(i, u * 3.0, v);
  }
  setupCSM(pbr.track);
  const trMesh = new THREE.Mesh(trGeo, pbr.track);
  trMesh.receiveShadow = true;
  track.add(trMesh);

  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 1024;
  const ctx = c.getContext("2d")!;
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? "#427d36" : "#4e8e40";
    ctx.fillRect(0, i * 64, 512, 64);
  }
  ctx.strokeStyle = "rgba(255,255,255,0.92)";
  ctx.lineWidth = 6;
  ctx.strokeRect(42, 62, 428, 900);
  ctx.beginPath(); ctx.moveTo(42, 512); ctx.lineTo(470, 512); ctx.stroke();
  ctx.beginPath(); ctx.arc(256, 512, 74, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeRect(142, 62, 228, 128);
  ctx.strokeRect(142, 834, 228, 128);
  const pitchTex = new THREE.CanvasTexture(c);
  pitchTex.colorSpace = THREE.SRGBColorSpace;
  const pitchMat = new THREE.MeshStandardMaterial({ map: pitchTex, roughness: 0.92 });
  setupCSM(pitchMat);
  const innerGeo = new THREE.ShapeGeometry(makeStadiumShape(35.2, 72.2), 36);
  innerGeo.rotateX(-Math.PI / 2);
  const uv = innerGeo.attributes.uv as THREE.BufferAttribute;
  const pos = innerGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, (pos.getX(i) + 35.2) / 70.4, (pos.getZ(i) + 72.2) / 144.4);
  }
  const pitch = new THREE.Mesh(innerGeo, pitchMat);
  pitch.position.y = 0.02;
  pitch.receiveShadow = true;
  track.add(pitch);

  // 真实镂空钢架足球球门 + 半透明球网（彻底消除实心白板！）
  const netMat = new THREE.MeshBasicMaterial({
    color: 0xf4f6f8,
    transparent: true,
    opacity: 0.32,
    side: THREE.DoubleSide,
    wireframe: true,
  });
  for (const gz of [-56, 56]) {
    const dir = gz < 0 ? -1 : 1;
    const goal = new THREE.Group();
    goal.position.set(0, 0, gz);
    for (const sx of [-3.66, 3.66]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.44, 8), pbr.whiteTrim);
      post.position.set(sx, 1.22, 0);
      goal.add(post);
      const back = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.44, 6), pbr.whiteTrim);
      back.position.set(sx, 1.22, dir * 1.8);
      goal.add(back);
      const sideTop = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 1.85), pbr.whiteTrim);
      sideTop.position.set(sx, 2.42, dir * 0.9);
      goal.add(sideTop);
    }
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 7.42, 8), pbr.whiteTrim);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 2.44, 0);
    goal.add(bar);
    const backNet = new THREE.Mesh(new THREE.PlaneGeometry(7.32, 2.42, 12, 4), netMat);
    backNet.position.set(0, 1.22, dir * 1.8);
    goal.add(backNet);
    const topNet = new THREE.Mesh(new THREE.PlaneGeometry(7.32, 1.8, 12, 3), netMat);
    topNet.rotation.x = Math.PI / 2;
    topNet.position.set(0, 2.44, dir * 0.9);
    goal.add(topNet);
    track.add(goal);
  }

  // 东侧红钢架玻璃看台 + 一层功能房门窗 + 两侧外挂斜楼梯（对齐 track.jpg）
  const stand = new THREE.Group();
  stand.position.set(55, 0, -6);
  const baseWall = new THREE.Mesh(new THREE.BoxGeometry(16, 4.2, 92), pbr.whiteTrim);
  baseWall.position.y = 2.1;
  baseWall.castShadow = true;
  baseWall.receiveShadow = true;
  stand.add(baseWall);
  // 一层功能房暗窗带
  for (let i = -3; i <= 3; i++) {
    const rmWin = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.1, 7.4), pbr.windowUnit);
    rmWin.position.set(-8.08, 2.2, i * 11.2);
    stand.add(rmWin);
  }
  for (let s = 0; s < 6; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(12 - s * 1.6, 0.58, 86), s % 2 ? pbr.terracottaDark : pbr.concrete);
    step.position.set(1.5 + s * 0.85, 4.4 + s * 0.58, 0);
    step.receiveShadow = true;
    stand.add(step);
  }
  const glassBack = new THREE.Mesh(new THREE.BoxGeometry(0.4, 6.2, 88), pbr.glass);
  glassBack.position.set(4.5, 7.6, 0);
  stand.add(glassBack);
  const canopyRoof = new THREE.Mesh(new THREE.BoxGeometry(16.5, 1.1, 94), pbr.crimsonSteel);
  canopyRoof.position.set(2.0, 11.4, 0);
  canopyRoof.castShadow = true;
  stand.add(canopyRoof);
  for (const ez of [-46, 46]) {
    const endWall = new THREE.Mesh(new THREE.BoxGeometry(16.5, 7.6, 2.2), pbr.crimsonSteel);
    endWall.position.set(2.0, 7.8, ez);
    endWall.castShadow = true;
    stand.add(endWall);
    // 外挂斜梯（自二层看台顶板斜向落至地面！）
    const stair = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.55, 11.4), pbr.whiteTrim);
    stair.position.set(-6.2, 2.15, ez + (ez > 0 ? 4.8 : -4.8));
    stair.rotation.x = ez > 0 ? 0.39 : -0.39;
    stair.castShadow = true;
    stand.add(stair);
  }
  track.add(stand);

  group.add(track);
}

function makeStadiumShape(r: number, halfStraight: number): THREE.Shape {
  const s = new THREE.Shape();
  const l = halfStraight - r;
  s.absarc(0, l, r, 0, Math.PI, false);
  s.lineTo(-r, -l);
  s.absarc(0, -l, r, Math.PI, Math.PI * 2, false);
  s.lineTo(r, l);
  return s;
}

function buildSportsCourts(group: THREE.Group, pbr: PBRLibrary, x: number, z: number, w: number, d: number, rotDeg: number, count: number) {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#2b4d8e";
  ctx.fillRect(0, 0, 1024, 512);
  const cols = Math.min(3, count);
  const rows = Math.ceil(count / cols);
  const cw = 1024 / cols;
  const ch = 512 / rows;
  for (let ry = 0; ry < rows; ry++) {
    for (let cx = 0; cx < cols; cx++) {
      const px = cx * cw + 18;
      const py = ry * ch + 18;
      const pw = cw - 36;
      const ph = ch - 36;
      ctx.fillStyle = (ry + cx) % 2 === 0 ? "#4e5696" : "#8f464e";
      ctx.fillRect(px, py, pw, ph);
      ctx.strokeStyle = "#f2f3f8";
      ctx.lineWidth = 4;
      ctx.strokeRect(px, py, pw, ph);
      ctx.beginPath(); ctx.moveTo(px + pw / 2, py); ctx.lineTo(px + pw / 2, py + ph); ctx.stroke();
      ctx.beginPath(); ctx.arc(px + pw / 2, py + ph / 2, Math.min(pw, ph) * 0.16, 0, Math.PI * 2); ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.78 });
  const pad = new THREE.Mesh(new THREE.BoxGeometry(w, 0.24, d), mat);
  pad.position.set(x, 0.14, z);
  pad.rotation.y = THREE.MathUtils.degToRad(rotDeg);
  pad.receiveShadow = true;
  group.add(pad);

  const cg = new THREE.Group();
  cg.position.set(x, 0, z);
  cg.rotation.y = THREE.MathUtils.degToRad(rotDeg);
  for (const sx of [-w / 2, 0, w / 2]) {
    for (const sz of [-d / 2, d / 2]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 8.2, 6), pbr.darkSteel);
      pole.position.set(sx, 4.1, sz);
      cg.add(pole);
      const head = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.28, 0.55), pbr.lampGlow);
      head.position.set(sx, 8.25, sz);
      cg.add(head);
    }
  }
  group.add(cg);
}

function buildStreetlamps(
  group: THREE.Group,
  pbr: PBRLibrary,
  items: Array<{ curve: THREE.CatmullRomCurve3; halfW: number; skipWestGate?: boolean }>
) {
  const pts: THREE.Vector3[] = [];
  for (const item of items) {
    const n = Math.max(4, Math.floor(item.curve.getLength() / 42));
    for (let i = 1; i < n; i++) {
      const t = i / n;
      const p = item.curve.getPoint(t);
      if (item.skipWestGate && p.z > 32 && p.z < 108) continue;
      const tan = item.curve.getTangent(t);
      const nrm = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
      pts.push(p.clone().addScaledVector(nrm, item.halfW * (i % 2 === 0 ? 1 : -1)));
    }
  }
  const poleGeo = new THREE.CylinderGeometry(0.08, 0.13, 6.8, 6);
  const bulbGeo = new THREE.BoxGeometry(0.95, 0.2, 0.42);
  const poles = new THREE.InstancedMesh(poleGeo, pbr.darkSteel, pts.length);
  const bulbs = new THREE.InstancedMesh(bulbGeo, pbr.lampGlow, pts.length);
  const dm = new THREE.Object3D();
  pts.forEach((p, idx) => {
    const gy = Math.max(0, sampleTerrainHeight(p.x, p.z));
    dm.position.set(p.x, gy + 3.4, p.z);
    dm.updateMatrix();
    poles.setMatrixAt(idx, dm.matrix);
    dm.position.set(p.x, gy + 6.85, p.z);
    dm.updateMatrix();
    bulbs.setMatrixAt(idx, dm.matrix);
  });
  poles.instanceMatrix.needsUpdate = true;
  bulbs.instanceMatrix.needsUpdate = true;
  group.add(poles, bulbs);
}

// 修复顶面/底面/侧面全部 CCW 外法线（彻底消除高速公路与道路透明剔除！）
function buildRibbon(curve: THREE.CatmullRomCurve3, width: number, thickness: number, segments: number): THREE.BufferGeometry {
  const hw = width * 0.5;
  const hh = thickness * 0.5;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let accLen = 0;
  let prev = curve.getPoint(0);

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = curve.getPoint(t);
    if (i > 0) accLen += p.distanceTo(prev);
    prev = p;
    const tan = curve.getTangent(t);
    // 右手系 Y-up: tan=(tx,0,tz), nrm=(-tz,0,tx) 为向前看的左侧/右侧垂直向量
    const nrm = new THREE.Vector3(-tan.z, 0, tan.x).normalize();

    const l = p.clone().addScaledVector(nrm, -hw);
    const r = p.clone().addScaledVector(nrm, hw);

    positions.push(
      l.x, l.y + hh, l.z,
      r.x, r.y + hh, r.z,
      l.x, l.y - hh, l.z,
      r.x, r.y - hh, r.z
    );
    const v = accLen / 18;
    uvs.push(0, v, 1, v, 0, v, 1, v);

    if (i < segments) {
      const a = i * 4;
      const b = a + 4;
      // Top surface (+Y normal): l0 -> r0 -> l1 (cross((r0-l0),(l1-l0)) = nrm × tan = +Y!)
      indices.push(a, a + 1, b, a + 1, b + 1, b);
      // Bottom surface (-Y normal)
      indices.push(a + 2, b + 2, a + 3, a + 3, b + 2, b + 3);
      // Left side (-nrm)
      indices.push(a, b, a + 2, a + 2, b, b + 2);
      // Right side (+nrm)
      indices.push(a + 1, a + 3, b + 1, a + 3, b + 3, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
