import * as THREE from "three";
import { SAT_META, sampleTerrainHeight } from "../data/campusLayout";
import { PBRLibrary } from "../materials/pbrLibrary";
import { patchAerialFogAndGrime } from "../core/shaders";

export function buildTerrainAndRoads(scene: THREE.Scene, pbr: PBRLibrary, setupCSM: (m: THREE.Material) => void) {
  const group = new THREE.Group();
  group.name = "TerrainAndRoads";

  // 1. Calibrated 2026 Google sat18 wide terrain (1480.5m × 942.1m, exact pond origin!)
  const geo = new THREE.PlaneGeometry(SAT_META.worldW, SAT_META.worldH, 176, 132);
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
    color: 0xb2bfa2,
  });
  patchAerialFogAndGrime(satMat, { macroBreakup: false, key: "sat" });
  setupCSM(satMat);
  const ground = new THREE.Mesh(geo, satMat);
  ground.position.set(SAT_META.centerX, 0, SAT_META.centerZ);
  ground.receiveShadow = true;
  group.add(ground);

  // Far Hunan woodland ground skirt blending softly into mist ridges
  const skirtGeo = new THREE.RingGeometry(460, 3200, 64);
  skirtGeo.rotateX(-Math.PI / 2);
  const skirtMat = new THREE.MeshStandardMaterial({ color: 0x364a35, roughness: 0.98 });
  patchAerialFogAndGrime(skirtMat, { key: "skirt" });
  const skirt = new THREE.Mesh(skirtGeo, skirtMat);
  skirt.position.set(SAT_META.centerX, -1.65, SAT_META.centerZ);
  skirt.receiveShadow = true;
  group.add(skirt);

  // 2. Crisp tiled campus lawn over satellite pixels (eliminates blurry close-up grass!)
  setupCSM(pbr.grass);
  const lawnFix = new THREE.Shape();
  const ptsOuter: [number, number][] = [
    [-295, -172], [380, -174], [472, -125], [505, 72], [398, 118], [240, 118], [140, 96],
    [15, 142], [-108, 192], [-222, 165], [-260, 60], [-308, -110],
  ];
  lawnFix.moveTo(ptsOuter[0][0], -ptsOuter[0][1]);
  for (let i = 1; i < ptsOuter.length; i++) lawnFix.lineTo(ptsOuter[i][0], -ptsOuter[i][1]);
  lawnFix.closePath();

  const pondHole = new THREE.Path();
  pondHole.absarc(0, 0, SAT_META.pondRadius + 0.1, 0, Math.PI * 2, true);
  lawnFix.holes.push(pondHole);

  const lakePts: [number, number][] = [
    [252, -110], [274, -108], [286, -68], [278, -24], [294, 14],
    [288, 56], [270, 82], [246, 78], [238, 36], [248, -10], [242, -58],
  ];
  const lakeHole = new THREE.Path();
  lakeHole.moveTo(lakePts[0][0], -lakePts[0][1]);
  for (let i = 1; i < lakePts.length; i++) lakeHole.lineTo(lakePts[i][0], -lakePts[i][1]);
  lakeHole.closePath();
  lawnFix.holes.push(lakeHole);

  const lawnGeo = new THREE.ShapeGeometry(lawnFix, 24);
  lawnGeo.rotateX(-Math.PI / 2);
  const lPos = lawnGeo.attributes.position as THREE.BufferAttribute;
  const lUv = lawnGeo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < lPos.count; i++) {
    lUv.setXY(i, lPos.getX(i) / 480, lPos.getZ(i) / 480);
  }
  const campusLawn = new THREE.Mesh(lawnGeo, pbr.grass);
  campusLawn.position.y = 0.02;
  campusLawn.receiveShadow = true;
  group.add(campusLawn);

  // Central pond ring walk & radial spokes
  setupCSM(pbr.granite);
  const plazaRing = new THREE.Mesh(new THREE.RingGeometry(19.9, 25.3, 64), pbr.granite);
  plazaRing.rotation.x = -Math.PI / 2;
  plazaRing.position.y = 0.09;
  plazaRing.receiveShadow = true;
  group.add(plazaRing);

  const outerRingWalk = new THREE.Mesh(new THREE.RingGeometry(43, 47.8, 64), pbr.granite);
  outerRingWalk.rotation.x = -Math.PI / 2;
  outerRingWalk.position.y = 0.08;
  outerRingWalk.receiveShadow = true;
  group.add(outerRingWalk);

  for (const angDeg of [-15, 55, 130, 215]) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(22, 0.14, 3.2), pbr.granite);
    const rad = THREE.MathUtils.degToRad(angDeg);
    spoke.position.set(Math.cos(rad) * 34.5, 0.055, Math.sin(rad) * 34.5);
    spoke.rotation.y = -rad;
    spoke.receiveShadow = true;
    group.add(spoke);
  }

  // West Gate → Central Pond granite main axis plaza (rain-washed wet puddles sit directly on top!)
  const axisPlaza = new THREE.Mesh(new THREE.BoxGeometry(206, 0.16, 28.4), pbr.granite);
  axisPlaza.position.set(-124, 0.04, 32);
  axisPlaza.rotation.y = THREE.MathUtils.degToRad(16.5);
  axisPlaza.receiveShadow = true;
  group.add(axisPlaza);

  // Stone granite curbs along main axis edge
  for (const s of [-14.4, 14.4]) {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(206, 0.24, 0.55), pbr.whiteTrim);
    const a = THREE.MathUtils.degToRad(16.5);
    curb.position.set(-124 + Math.sin(a) * s, 0.10, 32 + Math.cos(a) * s);
    curb.rotation.y = a;
    curb.receiveShadow = true;
    curb.castShadow = true;
    group.add(curb);
  }

  // 追光楼前红砖十字/L型景观广场（还原 zhuiguang.jpg 与 2026 Google sat18!）
  const zgG = new THREE.Group();
  zgG.position.set(-168, 0, -24);
  zgG.rotation.y = THREE.MathUtils.degToRad(17.5);
  setupCSM(pbr.redBrickWalk);
  const zgMainPad = new THREE.Mesh(new THREE.BoxGeometry(64, 0.22, 18), pbr.redBrickWalk);
  zgMainPad.position.set(0, 0.09, 20);
  zgMainPad.receiveShadow = true;
  zgG.add(zgMainPad);
  const zgStem = new THREE.Mesh(new THREE.BoxGeometry(16, 0.24, 36), pbr.redBrickWalk);
  zgStem.position.set(0, 0.095, 36);
  zgStem.receiveShadow = true;
  zgG.add(zgStem);
  group.add(zgG);

  // 秋实广场：6 个有机交错的浅花岗岩圆环广场 + 白色弧形矮座墙 + 圆形绿岛（彻底告别死板大灰椭圆！）
  const ringNodes: Array<[number, number, number, number]> = [
    [-34, 70, 15.5, 6.2],
    [-10, 82, 17.5, 7.6],
    [22, 84, 17.0, 6.8],
    [48, 66, 14.5, 5.4],
    [16, 60, 14.0, 4.8],
    [-18, 52, 13.0, 4.2],
  ];
  for (const [rx, rz, outerR, innerR] of ringNodes) {
    const stoneDisc = new THREE.Mesh(new THREE.CylinderGeometry(outerR, outerR + 0.35, 0.20, 32), pbr.granite);
    stoneDisc.position.set(rx, 0.07, rz);
    stoneDisc.receiveShadow = true;
    group.add(stoneDisc);

    // Subtle dark edging ring
    const trim = new THREE.Mesh(new THREE.CylinderGeometry(innerR + 0.65, innerR + 0.78, 0.56, 28), pbr.whiteTrim);
    trim.position.set(rx, 0.28, rz);
    trim.castShadow = true;
    trim.receiveShadow = true;
    group.add(trim);

    const turf = new THREE.Mesh(new THREE.CylinderGeometry(innerR, innerR, 0.62, 28), pbr.grass);
    turf.position.set(rx, 0.30, rz);
    turf.receiveShadow = true;
    group.add(turf);
  }
  // Connecting curved cream-stone plaza apron under the interlocking scalloped circles
  const apron = new THREE.Mesh(new THREE.CylinderGeometry(42, 42.5, 0.14, 36), pbr.granite);
  apron.scale.set(1.38, 1, 0.72);
  apron.position.set(8, 0.04, 74);
  apron.receiveShadow = true;
  group.add(apron);

  // NW ornamental curved green ribbon lawn west of Qiushi Plaza (visible in 2026 Google sat18!)
  const ribLawn = new THREE.Mesh(new THREE.BoxGeometry(58, 0.18, 16), pbr.granite);
  ribLawn.position.set(-148, 0.05, 58);
  ribLawn.rotation.y = THREE.MathUtils.degToRad(17.5);
  ribLawn.receiveShadow = true;
  group.add(ribLawn);

  // 图书馆 SE 端红色生态透水步道（平滑止于南环路北侧路缘，避免压上沥青车道）
  const redWalkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(64, 0.12, 18),
    new THREE.Vector3(76, 0.12, 48),
    new THREE.Vector3(69, 0.12, 78),
    new THREE.Vector3(54, 0.12, 106),
  ]);
  const redWalk = new THREE.Mesh(buildRibbon(redWalkCurve, 7.0, 0.14, 32), pbr.redBrickWalk);
  redWalk.receiveShadow = true;
  group.add(redWalk);

  // 停车场 + 沥青接入通道（直通北环路，告别悬空矩形！）
  buildParkingLot(group, pbr, 202, -62, 42, 56);
  const parkDrive = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.18, 36), pbr.asphalt);
  parkDrive.position.set(202, 0.05, -104);
  parkDrive.receiveShadow = true;
  group.add(parkDrive);

  // 3. Roads & elevated G0401 Expressway
  setupCSM(pbr.asphalt);
  setupCSM(pbr.concrete);
  const markMat = new THREE.MeshStandardMaterial({ color: 0xeeeae2, roughness: 0.72 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xdead38, roughness: 0.75 });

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
        const rail = new THREE.Mesh(
          buildRibbon(new THREE.CatmullRomCurve3(edgePts), elevated ? 0.95 : 0.5, elevated ? 2.5 : 0.36, segs),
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

  // Leifeng Ave (shifted 7m west so traffic clears West Gate bollards cleanly!)
  const leifengCurve = addRoad(
    [
      [-386, 0.22, -390],
      [-295, 0.22, -100],
      [-248, 0.22, 66],
      [-190, 0.22, 265],
      [-122, 0.22, 505],
    ],
    26, true, true, false
  );

  // North campus ring road + North Gate pillars (北门)
  const northRoad = addRoad(
    [
      [-216, 0.14, -118],
      [-10, 0.14, -118],
      [195, 0.14, -120],
      [350, 0.14, -118],
      [438, 0.14, -86],
    ],
    10.5, true, true, false
  );
  // Subtle North Gate brick/steel entry pillars between 铭德 & 博雅
  for (const gx of [24, 38]) {
    const gp = new THREE.Mesh(new THREE.BoxGeometry(1.8, 5.4, 2.2), pbr.terracottaDark);
    gp.position.set(gx, 2.7, -127);
    gp.castShadow = true;
    group.add(gp);
    const gcap = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.45, 2.6), pbr.whiteTrim);
    gcap.position.set(gx, 5.5, -127);
    group.add(gcap);
  }

  // South ring road (connected straight through to Zhuimeng Student Apartment forecourt!)
  const southLoopRoad = addRoad(
    [
      [-216, 0.14, 66],
      [-190, 0.14, 152],
      [-118, 0.14, 168],
      [-32, 0.14, 140],
      [42, 0.14, 118],
      [136, 0.14, 110],
      [230, 0.14, 114],
      [338, 0.14, 110],
      [414, 0.14, 80],
      [444, 0.14, 62],
    ],
    9.5, true, true, false
  );

  // West internal loop connector (between West Gate and Xiangyang/North Road)
  addRoad(
    [
      [-216, 0.14, -118],
      [-236, 0.14, -55],
      [-222, 0.14, 66],
    ],
    8.5, false, true, false
  );

  // G0401 Expressway main viaduct (snapped directly onto 2026 Google sat18 highway!)
  const g0401Curve = addRoad(
    [
      [-430, 10.5, 514],
      [-128, 10.5, 418],
      [64, 10.5, 344],
      [272, 10.5, 260],
      [500, 10.5, 172],
      [760, 10.5, 68],
    ],
    22, true, true, true
  );

  // G0401 spiral loop ramp (center 140, 225, r=63m, both ends merge tangentially onto G0401 deck!)
  const rcX = 140, rcZ = 225, rR = 63;
  const rampPts: [number, number, number][] = [
    [92, 10.42, 333],
    [94, 10.22, 304],
    [88, 9.95, 278],
  ];
  for (let i = 0; i <= 28; i++) {
    const u = i / 28;
    const a = THREE.MathUtils.degToRad(145 + u * 238);
    const y = 9.75 - Math.sin(u * Math.PI) * 0.45;
    rampPts.push([rcX + Math.cos(a) * rR, y, rcZ + Math.sin(a) * rR]);
  }
  rampPts.push([203, 9.98, 256], [218, 10.25, 270], [234, 10.42, 275]);
  const rampCurve = addRoad(rampPts, 9.2, true, false, true);

  // SE branch ramp
  const gBranch = g0401Curve.getPoint(0.585);
  addRoad(
    [
      [gBranch.x, gBranch.y - 1.4, gBranch.z],
      [gBranch.x - 10, 8.2, gBranch.z + 65],
      [gBranch.x - 18, 6.8, gBranch.z + 135],
      [gBranch.x - 10, 5.8, gBranch.z + 220],
    ],
    8.5, false, true, true
  );

  // North double-track railway
  const railBase = new THREE.Mesh(new THREE.BoxGeometry(1420, 1.4, 22), new THREE.MeshStandardMaterial({ color: 0x524940, roughness: 0.96 }));
  railBase.position.set(125, 0.5, -276);
  railBase.rotation.y = THREE.MathUtils.degToRad(3.2);
  railBase.receiveShadow = true;
  group.add(railBase);
  for (const dz of [-4.5, 4.5]) {
    const sl = new THREE.Mesh(new THREE.BoxGeometry(1400, 0.25, 2.8), pbr.concrete);
    sl.position.set(125, 1.25, -276 + dz);
    sl.rotation.y = THREE.MathUtils.degToRad(3.2);
    group.add(sl);
    for (const ro of [-0.75, 0.75]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(1400, 0.28, 0.16), pbr.darkSteel);
      rail.position.set(125, 1.45, -276 + dz + ro);
      rail.rotation.y = THREE.MathUtils.degToRad(3.2);
      group.add(rail);
    }
  }
  const portalGeo = new THREE.BoxGeometry(0.42, 9.2, 0.42);
  const portals = new THREE.InstancedMesh(portalGeo, pbr.darkSteel, 26);
  const dm = new THREE.Object3D();
  for (let i = 0; i < 13; i++) {
    const px = -490 + i * 110;
    const pz = -276 - (px - 125) * Math.tan(THREE.MathUtils.degToRad(3.2));
    dm.position.set(px, 5.2, pz - 8.5); dm.updateMatrix(); portals.setMatrixAt(i * 2, dm.matrix);
    dm.position.set(px, 5.2, pz + 8.5); dm.updateMatrix(); portals.setMatrixAt(i * 2 + 1, dm.matrix);
  }
  portals.instanceMatrix.needsUpdate = true;
  group.add(portals);

  // 4. 追风田径场（严格不含任何新生报到点帐篷/展板！）
  buildTrackAndField(group, pbr, setupCSM);

  // 5. Sports Courts (NOTE: NW courts REMOVED -> now Xiangyang 14F Apartment!)
  // 5a. 网球场 (2 blue tennis courts directly west of 飞舞体育馆 air-dome!)
  buildTennisCourts(group, pbr, 158, 33, 36, 36, 2);

  // 5b. 飞跃/飞驰运动场 (6-court blue/red complex south of 追梦学生公寓 + multi-court strip east of track grandstand)
  buildSportsCourts(group, pbr, 462, 144, 102, 60, 21.5, 6);
  buildSportsCourts(group, pbr, -14, 266, 26, 78, 16.5, 3);

  // 6. Road streetlamps
  buildStreetlamps(group, pbr, [
    { curve: northRoad, halfW: 6.4 },
    { curve: southLoopRoad, halfW: 5.9 },
    { curve: leifengCurve, halfW: 14.6, skipWestGate: true },
  ]);

  scene.add(group);
  return { group, leifengCurve, g0401Curve, rampCurve };
}

function buildParkingLot(group: THREE.Group, pbr: PBRLibrary, x: number, z: number, w: number, d: number) {
  const border = new THREE.Mesh(new THREE.BoxGeometry(w + 1.4, 0.20, d + 1.4), pbr.whiteTrim);
  border.position.set(x, 0.04, z);
  border.receiveShadow = true;
  group.add(border);
  const pad = new THREE.Mesh(new THREE.BoxGeometry(w, 0.22, d), pbr.asphalt);
  pad.position.set(x, 0.07, z);
  pad.receiveShadow = true;
  group.add(pad);
  const lineMat = new THREE.MeshStandardMaterial({ color: 0xe6e3dc, roughness: 0.78 });
  const lineGeo = new THREE.BoxGeometry(0.18, 0.03, 5.0);
  const lines = new THREE.InstancedMesh(lineGeo, lineMat, 24);
  const dm = new THREE.Object3D();
  for (let i = 0; i < 12; i++) {
    dm.position.set(x - w * 0.4 + (i % 6) * 6.2, 0.19, z + (i < 6 ? -14 : 14));
    dm.updateMatrix();
    lines.setMatrixAt(i, dm.matrix);
    dm.position.set(x - w * 0.4 + (i % 6) * 6.2, 0.19, z + (i < 6 ? -4 : 4));
    dm.updateMatrix();
    lines.setMatrixAt(i + 12, dm.matrix);
  }
  lines.instanceMatrix.needsUpdate = true;
  group.add(lines);
}

function buildTennisCourts(group: THREE.Group, pbr: PBRLibrary, x: number, z: number, w: number, d: number, rotDeg: number) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#2b425c";
  ctx.fillRect(0, 0, 512, 512);
  for (const cx of [128, 384]) {
    ctx.fillStyle = "#365678";
    ctx.fillRect(cx - 98, 46, 196, 420);
    ctx.strokeStyle = "#f2f4f8";
    ctx.lineWidth = 4;
    ctx.strokeRect(cx - 90, 54, 180, 404);
    ctx.strokeRect(cx - 66, 54, 132, 404);
    ctx.beginPath(); ctx.moveTo(cx - 90, 256); ctx.lineTo(cx + 90, 256); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - 66, 152); ctx.lineTo(cx + 66, 152); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - 66, 360); ctx.lineTo(cx + 66, 360); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx, 152); ctx.lineTo(cx, 360); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.78 });
  patchAerialFogAndGrime(mat, { key: "tennis" });
  const pad = new THREE.Mesh(new THREE.BoxGeometry(w, 0.22, d), mat);
  pad.position.set(x, 0.12, z);
  pad.rotation.y = THREE.MathUtils.degToRad(rotDeg);
  pad.receiveShadow = true;
  group.add(pad);

  // Subtle translucent tennis nets + green chain-link fence panels around both courts!
  const netTexCanvas = document.createElement("canvas");
  netTexCanvas.width = 64; netTexCanvas.height = 64;
  const nctx = netTexCanvas.getContext("2d")!;
  nctx.clearRect(0, 0, 64, 64);
  nctx.strokeStyle = "rgba(220,232,226,0.55)";
  nctx.lineWidth = 2;
  for (let p = 0; p < 64; p += 16) { nctx.beginPath(); nctx.moveTo(p, 0); nctx.lineTo(p, 64); nctx.moveTo(0, p); nctx.lineTo(64, p); nctx.stroke(); }
  const netTex = new THREE.CanvasTexture(netTexCanvas);
  netTex.wrapS = netTex.wrapT = THREE.RepeatWrapping;
  netTex.repeat.set(8, 2);
  const fenceMat = new THREE.MeshBasicMaterial({ map: netTex, color: 0x3b6e4d, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false });
  const tNetMat = new THREE.MeshBasicMaterial({ map: netTex, color: 0xeeeeee, transparent: true, opacity: 0.52, side: THREE.DoubleSide, depthWrite: false });

  const cg = new THREE.Group();
  cg.position.set(x, 0, z);
  cg.rotation.y = THREE.MathUtils.degToRad(rotDeg);
  for (const sx of [-w * 0.5, w * 0.5]) {
    for (const sz of [-d * 0.5, d * 0.5]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 4.2, 6), pbr.darkSteel);
      pole.position.set(sx, 2.1, sz);
      cg.add(pole);
    }
    const fSide = new THREE.Mesh(new THREE.PlaneGeometry(d, 3.6), fenceMat);
    fSide.rotation.y = Math.PI * 0.5;
    fSide.position.set(sx, 2.0, 0);
    cg.add(fSide);
  }
  for (const sz of [-d * 0.5, d * 0.5]) {
    const fEnd = new THREE.Mesh(new THREE.PlaneGeometry(w, 3.6), fenceMat);
    fEnd.position.set(0, 2.0, sz);
    cg.add(fEnd);
  }
  for (const nx of [-w * 0.25, w * 0.25]) {
    const tn = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.36, 1.0), tNetMat);
    tn.position.set(nx, 0.72, 0);
    cg.add(tn);
  }
  group.add(cg);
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
  const trPos = trGeo.attributes.position as THREE.BufferAttribute;
  const trUv = trGeo.attributes.uv as THREE.BufferAttribute;
  const straightHalf = 84 - 46;
  for (let i = 0; i < trPos.count; i++) {
    const px = trPos.getX(i), pz = trPos.getZ(i);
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
    ctx.fillStyle = i % 2 === 0 ? "#3c7232" : "#48843b";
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
  patchAerialFogAndGrime(pitchMat, { key: "pitch" });
  setupCSM(pitchMat);
  const innerGeo = new THREE.ShapeGeometry(makeStadiumShape(35.2, 72.2), 36);
  innerGeo.rotateX(-Math.PI / 2);
  const uv = innerGeo.attributes.uv as THREE.BufferAttribute;
  const pos = innerGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + 35.2) / 70.4, (pos.getZ(i) + 72.2) / 144.4);
  const pitch = new THREE.Mesh(innerGeo, pitchMat);
  pitch.position.y = 0.02;
  pitch.receiveShadow = true;
  track.add(pitch);

  // Open tubular soccer goals + crisp diamond alpha-cutout net texture (identical from EVERY angle!)
  const gc = document.createElement("canvas"); gc.width = 64; gc.height = 64;
  const gctx = gc.getContext("2d")!;
  gctx.clearRect(0, 0, 64, 64);
  gctx.strokeStyle = "rgba(248,250,252,0.72)"; gctx.lineWidth = 2.5;
  for (let p = 0; p < 64; p += 16) { gctx.beginPath(); gctx.moveTo(p, 0); gctx.lineTo(p, 64); gctx.moveTo(0, p); gctx.lineTo(64, p); gctx.stroke(); }
  const gTex = new THREE.CanvasTexture(gc);
  gTex.wrapS = gTex.wrapT = THREE.RepeatWrapping; gTex.repeat.set(9, 3);
  const netMat = new THREE.MeshBasicMaterial({ map: gTex, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false });
  for (const gz of [-56, 56]) {
    const dir = gz < 0 ? -1 : 1;
    const goal = new THREE.Group();
    goal.position.set(0, 0, gz);
    for (const sx of [-3.66, 3.66]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.44, 8), pbr.whiteTrim);
      post.position.set(sx, 1.22, 0); goal.add(post);
      const back = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.44, 6), pbr.whiteTrim);
      back.position.set(sx, 1.22, dir * 1.8); goal.add(back);
      const sideTop = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 1.85), pbr.whiteTrim);
      sideTop.position.set(sx, 2.42, dir * 0.9); goal.add(sideTop);
      const sideNet = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 2.42), netMat);
      sideNet.rotation.y = Math.PI * 0.5; sideNet.position.set(sx, 1.22, dir * 0.9); goal.add(sideNet);
    }
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 7.42, 8), pbr.whiteTrim);
    bar.rotation.z = Math.PI / 2; bar.position.set(0, 2.44, 0); goal.add(bar);
    const backNet = new THREE.Mesh(new THREE.PlaneGeometry(7.32, 2.42), netMat);
    backNet.position.set(0, 1.22, dir * 1.8); goal.add(backNet);
    const topNet = new THREE.Mesh(new THREE.PlaneGeometry(7.32, 1.8), netMat);
    topNet.rotation.x = Math.PI / 2; topNet.position.set(0, 2.44, dir * 0.9); goal.add(topNet);
    track.add(goal);
  }

  // Crimson steel glass grandstand + locker rooms + twin external stairs (track.jpg)
  const stand = new THREE.Group();
  stand.position.set(55, 0, -6);
  const baseWall = new THREE.Mesh(new THREE.BoxGeometry(16, 4.2, 92), pbr.whiteTrim);
  baseWall.position.y = 2.1; baseWall.castShadow = true; baseWall.receiveShadow = true; stand.add(baseWall);
  for (let i = -3; i <= 3; i++) {
    const rmWin = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.1, 7.4), pbr.windowUnit);
    rmWin.position.set(-8.08, 2.2, i * 11.2); stand.add(rmWin);
  }
  for (let s = 0; s < 6; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(12 - s * 1.6, 0.58, 86), s % 2 ? pbr.terracottaDark : pbr.concrete);
    step.position.set(1.5 + s * 0.85, 4.4 + s * 0.58, 0); step.receiveShadow = true; stand.add(step);
  }
  const glassBack = new THREE.Mesh(new THREE.BoxGeometry(0.4, 6.2, 88), pbr.glass);
  glassBack.position.set(4.5, 7.6, 0); stand.add(glassBack);
  const canopyRoof = new THREE.Mesh(new THREE.BoxGeometry(16.5, 1.1, 94), pbr.crimsonSteel);
  canopyRoof.position.set(2.0, 11.4, 0); canopyRoof.castShadow = true; stand.add(canopyRoof);
  for (const ez of [-46, 46]) {
    const endWall = new THREE.Mesh(new THREE.BoxGeometry(16.5, 7.6, 2.2), pbr.crimsonSteel);
    endWall.position.set(2.0, 7.8, ez); endWall.castShadow = true; stand.add(endWall);
    const stair = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.55, 11.4), pbr.whiteTrim);
    stair.position.set(-6.2, 2.15, ez + (ez > 0 ? 4.8 : -4.8));
    stair.rotation.x = ez > 0 ? 0.39 : -0.39; stair.castShadow = true; stand.add(stair);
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
  c.width = 1024; c.height = 512;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#2b4d8e"; ctx.fillRect(0, 0, 1024, 512);
  const cols = Math.min(3, count), rows = Math.ceil(count / cols);
  const cw = 1024 / cols, ch = 512 / rows;
  for (let ry = 0; ry < rows; ry++) {
    for (let cx = 0; cx < cols; cx++) {
      const px = cx * cw + 18, py = ry * ch + 18, pw = cw - 36, ph = ch - 36;
      ctx.fillStyle = (ry + cx) % 2 === 0 ? "#4c5492" : "#8b4248";
      ctx.fillRect(px, py, pw, ph);
      ctx.strokeStyle = "#f2f3f8"; ctx.lineWidth = 4;
      ctx.strokeRect(px, py, pw, ph);
      ctx.beginPath(); ctx.moveTo(px + pw / 2, py); ctx.lineTo(px + pw / 2, py + ph); ctx.stroke();
      ctx.beginPath(); ctx.arc(px + pw / 2, py + ph / 2, Math.min(pw, ph) * 0.16, 0, Math.PI * 2); ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.78 });
  patchAerialFogAndGrime(mat, { key: "courts" });
  const pad = new THREE.Mesh(new THREE.BoxGeometry(w, 0.24, d), mat);
  pad.position.set(x, 0.14, z); pad.rotation.y = THREE.MathUtils.degToRad(rotDeg);
  pad.receiveShadow = true; group.add(pad);

  const cg = new THREE.Group();
  cg.position.set(x, 0, z); cg.rotation.y = THREE.MathUtils.degToRad(rotDeg);
  for (const sx of [-w / 2, 0, w / 2]) {
    for (const sz of [-d / 2, d / 2]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 8.2, 6), pbr.darkSteel);
      pole.position.set(sx, 4.1, sz); cg.add(pole);
      const head = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.28, 0.55), pbr.lampGlow);
      head.position.set(sx, 8.25, sz); cg.add(head);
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
    dm.position.set(p.x, gy + 3.4, p.z); dm.updateMatrix(); poles.setMatrixAt(idx, dm.matrix);
    dm.position.set(p.x, gy + 6.85, p.z); dm.updateMatrix(); bulbs.setMatrixAt(idx, dm.matrix);
  });
  poles.instanceMatrix.needsUpdate = true;
  bulbs.instanceMatrix.needsUpdate = true;
  group.add(poles, bulbs);
}

function buildRibbon(curve: THREE.CatmullRomCurve3, width: number, thickness: number, segments: number): THREE.BufferGeometry {
  const hw = width * 0.5, hh = thickness * 0.5;
  const positions: number[] = [], uvs: number[] = [], indices: number[] = [];
  let accLen = 0, prev = curve.getPoint(0);
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = curve.getPoint(t);
    if (i > 0) accLen += p.distanceTo(prev);
    prev = p;
    const tan = curve.getTangent(t);
    const nrm = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
    const l = p.clone().addScaledVector(nrm, -hw), r = p.clone().addScaledVector(nrm, hw);
    positions.push(l.x, l.y + hh, l.z, r.x, r.y + hh, r.z, l.x, l.y - hh, l.z, r.x, r.y - hh, r.z);
    const v = accLen / 18;
    uvs.push(0, v, 1, v, 0, v, 1, v);
    if (i < segments) {
      const a = i * 4, b = a + 4;
      indices.push(a, a + 1, b, a + 1, b + 1, b);
      indices.push(a + 2, b + 2, a + 3, a + 3, b + 2, b + 3);
      indices.push(a, b, a + 2, a + 2, b, b + 2);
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
