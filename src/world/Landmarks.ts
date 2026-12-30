import * as THREE from "three";
import { PBRLibrary } from "../materials/pbrLibrary";
import { CampusAssetPack } from "../core/gltfAssets";
import { patchAerialFogAndGrime } from "../core/shaders";

function bindGlbMaterialPatch(root: THREE.Object3D, setupCSM: (m: THREE.Material) => void, key: string, cast = true) {
  root.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = cast;
      o.receiveShadow = true;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const mat of mats) {
        if (mat instanceof THREE.MeshStandardMaterial) {
          patchAerialFogAndGrime(mat, { grimeHeight: 2.2, grimeStrength: 0.24, key });
          setupCSM(mat);
        }
      }
    }
  });
}

export function buildLandmarks(
  scene: THREE.Scene,
  pbr: PBRLibrary,
  assets: CampusAssetPack,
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
  setupCSM(pbr.whiteTrim);
  setupCSM(pbr.airDome);

  // 1. Curved Library + attached NW Duxing Building wing (图书馆 + 笃行楼)
  const lib = buildCurvedLibrary(pbr);
  group.add(lib);
  registerPickable(lib, "library");

  // 2. Blender-authored iconic 9-tube asymmetric Red Wave Sculpture
  const sculpture = assets.redWave.scene.clone();
  sculpture.name = "RedWaveSculpture";
  sculpture.rotation.y = THREE.MathUtils.degToRad(-24);
  bindGlbMaterialPatch(sculpture, setupCSM, "rwave", true);
  group.add(sculpture);
  registerPickable(sculpture, "library");

  // 3. Blender-authored striated granite Motto Stone ("厚德 博学 笃行 自强")
  const stone = assets.mottoStone.scene.clone();
  stone.name = "MottoStone";
  stone.position.set(-46, 0, 14);
  stone.rotation.y = THREE.MathUtils.degToRad(-73);
  bindGlbMaterialPatch(stone, setupCSM, "motto", true);
  group.add(stone);
  registerPickable(stone, "library");

  // 4. Blender-authored West Gate (西大门: real 3D vertical louvers, gold ribs, wing walls, guardhouses)
  const gate = assets.westGate.scene.clone();
  gate.name = "WestGate";
  gate.position.set(-224, 0, 66);
  gate.rotation.y = THREE.MathUtils.degToRad(-73.5);
  bindGlbMaterialPatch(gate, setupCSM, "wgate", true);
  group.add(gate);
  registerPickable(gate, "west_gate");

  // 5. Blender-authored tensioned Air-Dome Gym (飞舞体育馆)
  const dome = assets.airDome.scene.clone();
  dome.name = "AirDome";
  dome.position.set(196, 0, 32);
  dome.rotation.y = THREE.MathUtils.degToRad(2);
  bindGlbMaterialPatch(dome, setupCSM, "dome", true);
  group.add(dome);
  registerPickable(dome, "air_dome");

  // 6. Canteen #2 / East Oval Hall (二食堂 — aligned with 2026 map & sat18!)
  const oval = buildEastOvalHall(pbr);
  group.add(oval);

  // 7. Cuiwei Park entrance wall ("PARK 翠微公园")
  const cw = buildCuiweiEntrance(pbr);
  group.add(cw);
  registerPickable(cw, "cuiwei");

  // 8. Blender-authored traditional Hunan hexagonal pavilion (flying upturned eaves!)
  const gazebo = assets.gazebo.scene.clone();
  gazebo.position.set(-36, 0.25, -42);
  bindGlbMaterialPatch(gazebo, setupCSM, "gazebo", true);
  group.add(gazebo);

  // Secondary lakeside pavilion near Jinshuo Lake
  const gazebo2 = assets.gazebo.scene.clone();
  gazebo2.position.set(298, 0.15, -34);
  gazebo2.scale.setScalar(0.88);
  bindGlbMaterialPatch(gazebo2, setupCSM, "gazebo2", true);
  group.add(gazebo2);

  scene.add(group);
  return group;
}

function buildCurvedLibrary(pbr: PBRLibrary): THREE.Group {
  const g = new THREE.Group();
  g.name = "LibraryAndDuxing";
  const rInner = 54;
  const rOuter = 78;
  const h = 21.5;
  const startA = THREE.MathUtils.degToRad(-155);
  const endA = THREE.MathUtils.degToRad(18);

  const segs = 40;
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

  // Dark solar/slate roof cap
  const roofCapGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.45, bevelEnabled: false });
  roofCapGeo.rotateX(-Math.PI / 2);
  const roofCap = new THREE.Mesh(roofCapGeo, pbr.roofSolar);
  roofCap.position.y = h + 0.05;
  roofCap.receiveShadow = true;
  arcGroup.add(roofCap);

  // Ground-contact concrete base plinth
  const baseGeo = new THREE.ExtrudeGeometry(shape, { depth: 1.7, bevelEnabled: false });
  baseGeo.rotateX(-Math.PI / 2);
  const base = new THREE.Mesh(baseGeo, pbr.concrete);
  base.scale.set(1.012, 1, 1.012);
  base.position.y = -0.1;
  arcGroup.add(base);

  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const dm = new THREE.Object3D();
  const winMatrices: THREE.Matrix4[] = [];
  const litMatrices: THREE.Matrix4[] = [];
  const colMatrices: THREE.Matrix4[] = [];
  const beamMatrices: THREE.Matrix4[] = [];

  // Inner curved 4-story window bands
  const winSegs = 24;
  for (let f = 1; f <= 4; f++) {
    for (let i = 0; i < winSegs; i++) {
      const a0 = startA + ((endA - startA) * (i + 0.08)) / winSegs;
      const a1 = startA + ((endA - startA) * (i + 0.92)) / winSegs;
      const am = (a0 + a1) * 0.5;
      const chord = rInner * (a1 - a0);
      dm.position.set(Math.cos(am) * (rInner - 0.14), f * 4.4 - 0.5, Math.sin(am) * (rInner - 0.14));
      dm.rotation.set(0, -am + Math.PI * 0.5, 0);
      dm.scale.set(chord, 2.95, 0.36);
      dm.updateMatrix();
      if ((f * 3 + i) % 4 === 0) litMatrices.push(dm.matrix.clone());
      else winMatrices.push(dm.matrix.clone());
    }
  }

  // SE end facade windows
  const endMidR = (rInner + rOuter) * 0.5;
  for (let f = 1; f <= 4; f++) {
    const fy = f * 4.4 - 0.5;
    for (const dr of [-6.5, 0, 6.5]) {
      const rr = endMidR + dr;
      dm.position.set(Math.cos(endA) * rr, fy, Math.sin(endA) * rr);
      dm.rotation.set(0, -endA, 0);
      dm.scale.set(4.2, 2.75, 0.34);
      dm.updateMatrix();
      if ((f + Math.round(dr)) % 3 === 0) litMatrices.push(dm.matrix.clone());
      else winMatrices.push(dm.matrix.clone());
    }
  }

  // Full-height paired white colonnade + crimson steel open roof trellis trusses (matching library_back.jpg!)
  const pillarCount = 19;
  for (let i = 0; i <= pillarCount; i++) {
    const a = startA + ((endA - startA) * i) / pillarCount;
    for (const off of [-0.88, 0.88]) {
      const aa = a + off / rInner;
      dm.position.set(Math.cos(aa) * (rInner - 1.35), (h + 2.8) * 0.5, Math.sin(aa) * (rInner - 1.35));
      dm.rotation.set(0, -a + Math.PI * 0.5, 0);
      dm.scale.set(0.86, h + 2.8, 1.25);
      dm.updateMatrix();
      colMatrices.push(dm.matrix.clone());
    }
    const rm = (rInner + rOuter) * 0.5 - 0.6;
    dm.position.set(Math.cos(a) * rm, h + 2.75, Math.sin(a) * rm);
    dm.rotation.set(0, -a + Math.PI * 0.5, 0);
    dm.scale.set(1.0, 0.72, rOuter - rInner + 3.8);
    dm.updateMatrix();
    beamMatrices.push(dm.matrix.clone());
  }
  for (const dr of [-10.2, 10.2]) {
    const rr = endMidR + dr;
    dm.position.set(Math.cos(endA) * rr, (h + 1.2) * 0.5, Math.sin(endA) * rr);
    dm.rotation.set(0, -endA, 0);
    dm.scale.set(0.6, h + 1.2, 0.6);
    dm.updateMatrix();
    beamMatrices.push(dm.matrix.clone());
  }

  // Attached NW wing: 笃行楼 (Duxing Building, explicitly matched on 2026 map!)
  const wingG = new THREE.Group();
  wingG.name = "DuxingBuilding";
  wingG.position.set(-72, 0, -34);
  wingG.rotation.y = THREE.MathUtils.degToRad(26);
  const wW = 24, wD = 56, wH = h - 0.8;
  const wingBody = new THREE.Mesh(unitBox, pbr.panelGrey);
  wingBody.scale.set(wW, wH, wD);
  wingBody.position.y = wH * 0.5;
  wingBody.castShadow = true;
  wingBody.receiveShadow = true;
  wingG.add(wingBody);
  const wingRoof = new THREE.Mesh(unitBox, pbr.roofSolar);
  wingRoof.scale.set(wW - 0.8, 0.35, wD - 0.8);
  wingRoof.position.y = wH + 0.12;
  wingG.add(wingRoof);
  const wingTop = new THREE.Mesh(unitBox, pbr.crimsonSteel);
  wingTop.scale.set(wW + 0.9, 1.15, wD + 0.9);
  wingTop.position.y = wH + 0.6;
  wingG.add(wingTop);

  const wRot = new THREE.Matrix4().makeTranslation(-72, 0, -34).multiply(new THREE.Matrix4().makeRotationY(THREE.MathUtils.degToRad(26)));
  for (let f = 1; f <= 4; f++) {
    const fy = f * 4.4 - 0.5;
    for (let i = 0; i < 8; i++) {
      const lz = -wD * 0.5 + 4 + (i * (wD - 8)) / 7;
      for (const s of [-1, 1]) {
        dm.position.set(s * (wW * 0.5 + 0.14), fy, lz);
        dm.rotation.set(0, 0, 0);
        dm.scale.set(0.28, 2.75, 4.4);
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
        dm.scale.set(4.4, 2.75, 0.28);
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

  // Crimson inner & outer top fascia rings
  for (const rr of [rInner - 1.4, rOuter + 0.6]) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 36; i++) {
      const a = startA + ((endA - startA) * i) / 36;
      pts.push(new THREE.Vector3(Math.cos(a) * rr, h + 2.85, Math.sin(a) * rr));
    }
    const ring = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 44, 0.68, 6, false), pbr.crimsonSteel);
    ring.castShadow = true;
    arcGroup.add(ring);
  }

  // Ground-floor dark reflective entrance lobby + curved red canopy
  const midA = (startA + endA) * 0.5;
  const lobby = new THREE.Mesh(new THREE.BoxGeometry(19, 6.4, 5.4), pbr.glass);
  lobby.position.set(Math.cos(midA) * (rInner - 1.8), 3.2, Math.sin(midA) * (rInner - 1.8));
  lobby.rotation.y = -midA + Math.PI * 0.5;
  arcGroup.add(lobby);

  // SE end solid stepped granite amphitheater tucked flush against the Library SE wing
  const amphi = new THREE.Group();
  amphi.position.set(76, 0, 14);
  amphi.rotation.y = THREE.MathUtils.degToRad(14);
  for (let s = 0; s < 5; s++) {
    const stepH = (s + 1) * 0.40;
    const row = new THREE.Mesh(unitBox, s === 0 ? pbr.granite : pbr.whiteTrim);
    row.scale.set(22 - s * 1.8, stepH, 2.5);
    row.position.set(0, stepH * 0.5, s * 2.3 - 5.2);
    row.receiveShadow = true;
    row.castShadow = true;
    amphi.add(row);
  }
  arcGroup.add(amphi);

  g.add(arcGroup);
  return g;
}

function buildEastOvalHall(pbr: PBRLibrary): THREE.Group {
  // 二食堂 (verified on 2026 official map: east oval building across Jinshuo Lake!)
  const g = new THREE.Group();
  g.name = "Canteen2_EastOvalHall";
  g.position.set(344, 0, 5);

  const outer = new THREE.Mesh(
    new THREE.CylinderGeometry(35, 36, 13.5, 40, 1, true, THREE.MathUtils.degToRad(35), THREE.MathUtils.degToRad(295)),
    pbr.panelGrey
  );
  outer.position.y = 6.75;
  outer.castShadow = true;
  outer.receiveShadow = true;
  g.add(outer);

  const ringRoof = new THREE.Mesh(new THREE.TorusGeometry(28.5, 7.2, 10, 40, THREE.MathUtils.degToRad(280)), pbr.concrete);
  ringRoof.rotation.x = Math.PI / 2;
  ringRoof.rotation.z = THREE.MathUtils.degToRad(-40);
  ringRoof.scale.set(1, 1, 0.25);
  ringRoof.position.y = 13.8;
  ringRoof.castShadow = true;
  g.add(ringRoof);

  // Curved glass/steel skylight dome roof matching sat18!
  const capGeo = new THREE.SphereGeometry(19, 32, 14, 0, Math.PI * 2, 0, Math.PI * 0.42);
  capGeo.scale(1.02, 0.42, 0.84);
  const cap = new THREE.Mesh(capGeo, new THREE.MeshStandardMaterial({ color: 0xaabcc8, roughness: 0.28, metalness: 0.56 }));
  cap.position.set(-2, 13.5, -15);
  cap.castShadow = true;
  g.add(cap);

  const innerGlass = new THREE.Mesh(new THREE.CylinderGeometry(23, 23, 12.2, 32, 1, true), pbr.glassLit);
  innerGlass.position.y = 6.1;
  g.add(innerGlass);

  const finGeo = new THREE.BoxGeometry(0.42, 12.6, 0.85);
  const fins = new THREE.InstancedMesh(finGeo, pbr.whiteTrim, 30);
  const dm = new THREE.Object3D();
  for (let i = 0; i < 30; i++) {
    const a = THREE.MathUtils.degToRad(40 + (i / 29) * 285);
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
