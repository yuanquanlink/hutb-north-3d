import * as THREE from "three";
import { PBRLibrary } from "../materials/pbrLibrary";

export function buildBackdrop(scene: THREE.Scene, pbr: PBRLibrary) {
  const group = new THREE.Group();
  group.name = "ChangshaSkylineAndMountains";

  // 真实克制的东马社区墙面与彩钢屋顶（告别大富翁高饱和红蓝积木！）
  const villageWallMat = new THREE.MeshStandardMaterial({ color: 0xbcb6ac, roughness: 0.92 });
  const slateRoofMat = new THREE.MeshStandardMaterial({ color: 0x4b5d72, roughness: 0.80 });
  const clayRoofMat = new THREE.MeshStandardMaterial({ color: 0x7c483d, roughness: 0.84 });
  const midCityMat = new THREE.MeshStandardMaterial({ color: 0x9ca4ab, roughness: 0.88 });

  let seed = 918273;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // 1. 北侧铁路外东马社区住宅（带柔和灰蓝/陶瓦坡顶感）
  const vCount = 68;
  const vWalls = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), villageWallMat, vCount);
  const vBlue = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.8, 1), slateRoofMat, vCount);
  const vRed = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.8, 1), clayRoofMat, vCount);
  const dm = new THREE.Object3D();
  for (let i = 0; i < vCount; i++) {
    const bx = -175 + (i % 17) * 34 + (rand() - 0.5) * 9;
    const bz = -205 - Math.floor(i / 17) * 26 + (rand() - 0.5) * 6;
    const bw = 12 + rand() * 14;
    const bd = 9 + rand() * 7;
    const bh = 9.5 + rand() * 10;
    dm.position.set(bx, bh * 0.5 - 0.2, bz);
    dm.rotation.set(0, (rand() - 0.5) * 0.08, 0);
    dm.scale.set(bw, bh, bd);
    dm.updateMatrix();
    vWalls.setMatrixAt(i, dm.matrix);

    dm.position.y = bh + 0.2;
    dm.scale.set(bw + 0.6, 1, bd + 0.6);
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

  // 2. 中景低矮城市建筑过渡带（520–860m，让校园自然过渡到望城城区！）
  const midCount = 120;
  const midBlocks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), midCityMat, midCount);
  for (let i = 0; i < midCount; i++) {
    const a = (i / midCount) * Math.PI * 2 + (rand() - 0.5) * 0.1;
    const dist = 560 + rand() * 320;
    const mx = 120 + Math.cos(a) * dist;
    const mz = 100 + Math.sin(a) * dist;
    const mh = 10 + rand() * 20;
    dm.position.set(mx, mh * 0.5 - 0.6, mz);
    dm.rotation.set(0, rand() * Math.PI, 0);
    dm.scale.set(18 + rand() * 22, mh, 12 + rand() * 14);
    dm.updateMatrix();
    midBlocks.setMatrixAt(i, dm.matrix);
  }
  midBlocks.instanceMatrix.needsUpdate = true;
  group.add(midBlocks);

  // 3. 远景长沙高层天际线（彻底移除悬浮灰色泡沫矩形底座！所有塔楼实打实扎根地面）
  const coolList: Array<{ x: number; z: number; w: number; d: number; h: number; rot: number }> = [];
  const warmList: Array<{ x: number; z: number; w: number; d: number; h: number; rot: number }> = [];
  for (let e = 0; e < 22; e++) {
    const baseA = (e / 22) * Math.PI * 2 + (rand() - 0.5) * 0.16;
    const dist = 900 + rand() * 540;
    const ex = 120 + Math.cos(baseA) * dist;
    const ez = 100 + Math.sin(baseA) * dist;
    const eRot = (rand() - 0.5) * 0.5;
    const cosR = Math.cos(eRot);
    const sinR = Math.sin(eRot);
    const warm = e % 2 === 1;
    const count = 4 + (e % 4);
    for (let i = 0; i < count; i++) {
      const lx = (i - (count - 1) * 0.5) * 38 + (rand() - 0.5) * 16;
      const lz = (rand() - 0.5) * 84;
      const spec = {
        x: ex + lx * cosR - lz * sinR,
        z: ez + lx * sinR + lz * cosR,
        w: 20 + rand() * 14,
        d: 14 + rand() * 8,
        h: 28 + rand() * 64,
        rot: eRot,
      };
      if (warm && i % 3 !== 0) warmList.push(spec);
      else coolList.push(spec);
    }
  }
  const towers = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), pbr.skylineMatCool, coolList.length);
  const towersW = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), pbr.skylineMatWarm, warmList.length);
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
  group.add(towers, towersW);

  // 4. 远山自然起伏轮廓（低缓融合天际线雾气）
  const mtGeo = new THREE.CylinderGeometry(2050, 2480, 118, 128, 6, true);
  const mtPos = mtGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < mtPos.count; i++) {
    const py = mtPos.getY(i);
    if (py > -30) {
      const a = Math.atan2(mtPos.getZ(i), mtPos.getX(i));
      const ridge =
        Math.sin(a * 4.0 + 0.5) * 32 +
        Math.cos(a * 9.0 - 0.8) * 19 +
        Math.sin(a * 17.0 + 1.2) * 11 +
        Math.cos(a * 29.0) * 6;
      mtPos.setY(i, Math.max(-28, py + ridge * ((py + 59) / 118)));
    }
  }
  mtGeo.computeVertexNormals();
  const mtMat = new THREE.MeshStandardMaterial({
    color: 0x5c7374,
    roughness: 0.98,
    metalness: 0.0,
    side: THREE.BackSide,
  });
  const mt = new THREE.Mesh(mtGeo, mtMat);
  mt.position.set(120, 14, 100);
  group.add(mt);

  scene.add(group);
  return group;
}
