import * as THREE from "three";
import { PBRLibrary } from "../materials/pbrLibrary";
import { patchAerialFogAndGrime } from "../core/shaders";

/**
 * Multi-layered atmospheric Changsha horizon:
 *  - Detailed Dongma community north of the railway (varied roof heights/slate/clay pitches)
 *  - Midground urban fabric (520–880m) dissolving seamlessly into height-fog
 *  - Distant Wangcheng / Yuelu high-rise skyline clusters with lit evening facades
 *  - Three overlapping undulating misty mountain ridge silhouettes (like 《临湘：未书篇》 33天 & 39天!)
 */
export function buildBackdrop(scene: THREE.Scene, pbr: PBRLibrary) {
  const group = new THREE.Group();
  group.name = "ChangshaSkylineAndMountains";

  const villageWallMat = new THREE.MeshStandardMaterial({ color: 0xb0a99e, roughness: 0.90 });
  const slateRoofMat = new THREE.MeshStandardMaterial({ color: 0x3b4958, roughness: 0.80 });
  const clayRoofMat = new THREE.MeshStandardMaterial({ color: 0x6f4036, roughness: 0.84 });
  const midCityMat = new THREE.MeshStandardMaterial({ color: 0x868f96, roughness: 0.86 });
  patchAerialFogAndGrime(villageWallMat, { grimeHeight: 2.0, grimeStrength: 0.25, key: "vw" });
  patchAerialFogAndGrime(slateRoofMat, { key: "sr" });
  patchAerialFogAndGrime(clayRoofMat, { key: "cr" });
  patchAerialFogAndGrime(midCityMat, { grimeHeight: 3.0, grimeStrength: 0.22, key: "mc" });

  let seed = 918273;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // 1. North Dongma Community (north of campus, south of railway)
  const vCount = 78;
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const vWalls = new THREE.InstancedMesh(unitBox, villageWallMat, vCount);
  const vBlue = new THREE.InstancedMesh(unitBox, slateRoofMat, vCount);
  const vRed = new THREE.InstancedMesh(unitBox, clayRoofMat, vCount);
  const dm = new THREE.Object3D();
  for (let i = 0; i < vCount; i++) {
    const bx = -210 + (i % 19) * 35 + (rand() - 0.5) * 9;
    const bz = -205 - Math.floor(i / 19) * 24 + (rand() - 0.5) * 6;
    const bw = 12 + rand() * 15;
    const bd = 9 + rand() * 7;
    const bh = 9 + rand() * 11;
    dm.position.set(bx, bh * 0.5 - 0.2, bz);
    dm.rotation.set(0, (rand() - 0.5) * 0.08, 0);
    dm.scale.set(bw, bh, bd);
    dm.updateMatrix();
    vWalls.setMatrixAt(i, dm.matrix);

    dm.position.y = bh + 0.22;
    dm.scale.set(bw + 0.65, 0.75, bd + 0.65);
    dm.updateMatrix();
    if (i % 3 === 0) {
      vBlue.setMatrixAt(i, dm.matrix);
      dm.scale.set(0, 0, 0);
      dm.updateMatrix();
      vRed.setMatrixAt(i, dm.matrix);
    } else {
      vRed.setMatrixAt(i, dm.matrix);
      dm.scale.set(0, 0, 0);
      dm.updateMatrix();
      vBlue.setMatrixAt(i, dm.matrix);
    }
  }
  vWalls.instanceMatrix.needsUpdate = true;
  vBlue.instanceMatrix.needsUpdate = true;
  vRed.instanceMatrix.needsUpdate = true;
  group.add(vWalls, vBlue, vRed);

  // 2. Midground urban transition belt (pushed cleanly outside the sat18 green farmland & village patch!)
  const midCount = 110;
  const midCool = new THREE.InstancedMesh(unitBox, pbr.skylineMatCool, midCount);
  const midWarm = new THREE.InstancedMesh(unitBox, pbr.skylineMatWarm, midCount);
  for (let i = 0; i < midCount; i++) {
    const a = (i / midCount) * Math.PI * 2 + (rand() - 0.5) * 0.1;
    const dist = 780 + rand() * 340;
    const mx = 120 + Math.cos(a) * dist;
    const mz = 100 + Math.sin(a) * dist;
    const mh = 14 + rand() * 26;
    dm.position.set(mx, mh * 0.5 - 0.6, mz);
    dm.rotation.set(0, rand() * Math.PI, 0);
    dm.scale.set(18 + rand() * 24, mh, 12 + rand() * 14);
    dm.updateMatrix();
    if (i % 2 === 0) {
      midCool.setMatrixAt(i, dm.matrix);
      dm.scale.set(0, 0, 0); dm.updateMatrix(); midWarm.setMatrixAt(i, dm.matrix);
    } else {
      midWarm.setMatrixAt(i, dm.matrix);
      dm.scale.set(0, 0, 0); dm.updateMatrix(); midCool.setMatrixAt(i, dm.matrix);
    }
  }
  midCool.instanceMatrix.needsUpdate = true;
  midWarm.instanceMatrix.needsUpdate = true;
  midCool.layers.set(1);
  midWarm.layers.set(1);
  group.add(midCool, midWarm);

  // 3. Distant Changsha high-rise clusters (tiered podium + tower crowns!)
  const coolList: Array<{ x: number; z: number; w: number; d: number; h: number; rot: number }> = [];
  const warmList: Array<{ x: number; z: number; w: number; d: number; h: number; rot: number }> = [];
  for (let e = 0; e < 24; e++) {
    const baseA = (e / 24) * Math.PI * 2 + (rand() - 0.5) * 0.16;
    const dist = 980 + rand() * 560;
    const ex = 120 + Math.cos(baseA) * dist;
    const ez = 100 + Math.sin(baseA) * dist;
    const eRot = (rand() - 0.5) * 0.5;
    const cosR = Math.cos(eRot), sinR = Math.sin(eRot);
    const warm = e % 2 === 1;
    const count = 4 + (e % 4);
    for (let i = 0; i < count; i++) {
      const lx = (i - (count - 1) * 0.5) * 40 + (rand() - 0.5) * 16;
      const lz = (rand() - 0.5) * 88;
      const spec = {
        x: ex + lx * cosR - lz * sinR,
        z: ez + lx * sinR + lz * cosR,
        w: 20 + rand() * 14,
        d: 14 + rand() * 9,
        h: 30 + rand() * 72,
        rot: eRot,
      };
      if (warm && i % 3 !== 0) warmList.push(spec);
      else coolList.push(spec);
    }
  }
  const towers = new THREE.InstancedMesh(unitBox, pbr.skylineMatCool, coolList.length);
  const towersW = new THREE.InstancedMesh(unitBox, pbr.skylineMatWarm, warmList.length);
  coolList.forEach((t, i) => {
    dm.position.set(t.x, t.h * 0.5 - 2.0, t.z);
    dm.rotation.set(0, t.rot, 0);
    dm.scale.set(t.w, t.h + 3.0, t.d);
    dm.updateMatrix();
    towers.setMatrixAt(i, dm.matrix);
  });
  warmList.forEach((t, i) => {
    dm.position.set(t.x, t.h * 0.5 - 2.0, t.z);
    dm.rotation.set(0, t.rot, 0);
    dm.scale.set(t.w, t.h + 3.0, t.d);
    dm.updateMatrix();
    towersW.setMatrixAt(i, dm.matrix);
  });
  towers.instanceMatrix.needsUpdate = true;
  towersW.instanceMatrix.needsUpdate = true;
  towers.layers.set(1);
  towersW.layers.set(1);
  group.add(towers, towersW);

  // 4. Three overlapping layered distant Changsha / Yuelu mountain ridges (aerial depth!)
  const layers: Array<[number, number, number, number, number]> = [
    [1680, 1980, 96, 0x3b4e48, 0.2],
    [2250, 2680, 152, 0x45585a, 1.3],
    [2950, 3450, 215, 0x526470, 2.7],
  ];
  for (const [rTop, rBot, h, hex, phase] of layers) {
    const mtGeo = new THREE.CylinderGeometry(rTop, rBot, h, 128, 6, true);
    const mtPos = mtGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < mtPos.count; i++) {
      const py = mtPos.getY(i);
      if (py > -h * 0.35) {
        const a = Math.atan2(mtPos.getZ(i), mtPos.getX(i));
        const ridge =
          Math.sin(a * 4.0 + phase) * (h * 0.32) +
          Math.cos(a * 9.0 - phase * 0.7) * (h * 0.19) +
          Math.sin(a * 17.0 + phase * 1.4) * (h * 0.10) +
          Math.cos(a * 31.0 + phase) * (h * 0.05);
        mtPos.setY(i, Math.max(-h * 0.35, py + ridge * ((py + h * 0.5) / h)));
      }
    }
    mtGeo.computeVertexNormals();
    const mtMat = new THREE.MeshStandardMaterial({
      color: hex,
      roughness: 0.98,
      metalness: 0.0,
      side: THREE.BackSide,
    });
    patchAerialFogAndGrime(mtMat, { key: `mt_${rTop}` });
    const mt = new THREE.Mesh(mtGeo, mtMat);
    mt.position.set(120, h * 0.12 - 8, 100);
    group.add(mt);
  }

  scene.add(group);
  return group;
}
