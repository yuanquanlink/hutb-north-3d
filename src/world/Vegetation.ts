import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RECT_BUILDINGS, SAT_META, sampleTerrainHeight } from "../data/campusLayout";
import { PBRLibrary } from "../materials/pbrLibrary";

interface TreePlacement {
  x: number;
  y: number;
  z: number;
  scale: number;
  rotY: number;
  kind: "camphor" | "ginkgo" | "willow";
  tint: number;
}

export function buildVegetation(scene: THREE.Scene, pbr: PBRLibrary, setupCSM: (m: THREE.Material) => void) {
  const group = new THREE.Group();
  group.name = "BotanicalVegetation";

  setupCSM(pbr.bark);
  setupCSM(pbr.leafCamphor);
  setupCSM(pbr.leafGinkgo);
  setupCSM(pbr.leafWillow);
  setupCSM(pbr.leafShrub);

  const placements: TreePlacement[] = [];
  let seed = 20261227;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const inWater = (x: number, z: number, pad = 2.5): boolean => {
    if (Math.hypot(x, z) < SAT_META.pondRadius + pad) return true;
    if (z > -112 && z < 84 && Math.abs(x - (263 + Math.sin(z * 0.025) * 12)) < 19.5 + pad) return true;
    if (Math.hypot((x - 286) / (60 + pad), (z - 168) / (52 + pad)) < 1.0) return true;
    return false;
  };

  const isBlocked = (x: number, z: number): boolean => {
    if (inWater(x, z, 4.5)) return true;
    // 清晰视线走廊：西大门正对轴线 & 校训石看图书馆水池走廊（确保机位不被树挡！）
    if (x > -288 && x < -195 && Math.abs(z - (66 - (x + 224) * 0.28)) < 22) return true;
    if (x > -90 && x < -20 && z > 0 && z < 44) return true;
    // 图书馆弧形占地
    const ld = Math.hypot(x, z);
    if (ld > 50 && ld < 84 && z < 34) return true;
    if (Math.abs(x - 195) < 22 && Math.abs(z - 34) < 30) return true;
    if (Math.hypot(x - 333, z - 5) < 42) return true;
    // 追风田径场
    const tdx = x + 82;
    const tdz = z - 286;
    const tc = Math.cos(0.288);
    const ts = Math.sin(0.288);
    if (Math.abs(tdx * tc - tdz * ts) < 62 && Math.abs(tdx * ts + tdz * tc) < 92) return true;
    // 秋实广场
    if (x > -64 && x < 78 && z > 42 && z < 102) return true;
    // 东侧球场
    if (Math.abs(x - 444) < 54 && Math.abs(z - 136) < 34) return true;
    // 雷锋大道车行道
    const lx = -238 + (z - 66) * 0.285;
    if (Math.abs(x - lx) < 18.5) return true;
    if (Math.abs(z + 280) < 16) return true;
    // G0401 新南线主高架
    const g0401Z = 348 - x * 0.37;
    if (Math.abs(z - g0401Z) < 18) return true;
    for (const b of RECT_BUILDINGS) {
      const r = (b.rotDeg * Math.PI) / 180;
      const dx = x - b.x;
      const dz = z - b.z;
      const blx = dx * Math.cos(r) - dz * Math.sin(r);
      const blz = dx * Math.sin(r) + dz * Math.cos(r);
      if (Math.abs(blx) < b.w * 0.5 + 4.5 && Math.abs(blz) < b.d * 0.5 + 4.5) return true;
    }
    return false;
  };

  const addTree = (x: number, z: number, kind: TreePlacement["kind"], sMin = 0.85, sMax = 1.38) => {
    if (isBlocked(x, z)) return;
    placements.push({
      x,
      y: sampleTerrainHeight(x, z) - 0.12,
      z,
      scale: sMin + rand() * (sMax - sMin),
      rotY: rand() * Math.PI * 2,
      kind,
      tint: 0.88 + rand() * 0.22,
    });
  };

  // 中心花园香樟与银杏（避开西南侧看池主视线！）
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const deg = THREE.MathUtils.radToDeg(a);
    if (deg > 125 && deg < 215) continue;
    const r = 34 + (i % 3) * 4.5;
    addTree(Math.cos(a) * r, Math.sin(a) * r, i % 4 === 0 ? "ginkgo" : "camphor", 0.72, 1.05);
  }
  // 西门至中心轴两侧行道树
  for (let t = 0; t <= 7; t++) {
    const ax = -195 + t * 20;
    const az = 54 - t * 5.8;
    addTree(ax, az - 21, t % 3 === 0 ? "ginkgo" : "camphor", 0.88, 1.15);
    addTree(ax, az + 21, t % 4 === 0 ? "ginkgo" : "camphor", 0.88, 1.15);
  }
  // 雷锋大道双侧香樟林荫带（西门开口留白）
  for (let z = -340; z <= 440; z += 18) {
    if (z > 30 && z < 110) continue;
    const lx = -238 + (z - 66) * 0.285;
    addTree(lx - 21 + (rand() - 0.5) * 3, z + (rand() - 0.5) * 4, "camphor", 1.05, 1.48);
    addTree(lx + 21 + (rand() - 0.5) * 3, z + (rand() - 0.5) * 4, "camphor", 1.05, 1.48);
  }
  // 金梭湖岸线垂柳与乔木
  for (let z = -102; z <= 72; z += 10) {
    const cx = 263 + Math.sin(z * 0.025) * 12;
    addTree(cx - 26 - rand() * 8, z, rand() > 0.3 ? "willow" : "camphor", 0.92, 1.35);
    addTree(cx + 26 + rand() * 8, z, rand() > 0.35 ? "willow" : "camphor", 0.92, 1.35);
  }
  // 翠微公园密林
  for (let i = 0; i < 210; i++) {
    addTree(40 + rand() * 200, 88 + rand() * 125, rand() > 0.85 ? "ginkgo" : "camphor", 0.95, 1.55);
  }
  // 螺旋立交绿岛
  for (let i = 0; i < 65; i++) {
    const a = rand() * Math.PI * 2;
    const r = rand() * 54;
    addTree(132 + Math.cos(a) * r, 224 + Math.sin(a) * r, "camphor", 0.95, 1.45);
  }
  // 外围中远景森林环带（将远景长沙楼群自然融入望城翠绿林带）
  for (let i = 0; i < 480; i++) {
    const a = rand() * Math.PI * 2;
    const dist = 480 + rand() * 380;
    const x = 120 + Math.cos(a) * dist;
    const z = 120 + Math.sin(a) * dist;
    addTree(x, z, rand() > 0.92 ? "ginkgo" : "camphor", 1.25, 2.05);
  }
  // 校园边缘林带
  for (let i = 0; i < 320; i++) {
    const x = -430 + rand() * 1080;
    const z = -260 + rand() * 680;
    if (x > -220 && x < 460 && z > -160 && z < 160 && rand() > 0.22) continue;
    addTree(x, z, rand() > 0.9 ? "ginkgo" : "camphor", 0.95, 1.6);
  }

  const byKind = {
    camphor: placements.filter((p) => p.kind === "camphor"),
    ginkgo: placements.filter((p) => p.kind === "ginkgo"),
    willow: placements.filter((p) => p.kind === "willow"),
  };

  buildTreeInstanced(group, pbr.bark, pbr.leafCamphor, byKind.camphor, "camphor");
  buildTreeInstanced(group, pbr.bark, pbr.leafGinkgo, byKind.ginkgo, "ginkgo");
  buildTreeInstanced(group, pbr.bark, pbr.leafWillow, byKind.willow, "willow");

  // 灌木与花簇：严格位于草坪及秋实广场种植岛内（绝不飘上花岗岩硬质铺装或水面！）
  const shrubGeo = makeShrubClusterGeo();
  const shrubPts: Array<[number, number, number]> = [];
  const planterIslands: Array<[number, number, number, number]> = [
    [-22, 72, 7.6, 4.2],
    [12, 82, 9.2, 4.8],
    [40, 68, 6.8, 3.8],
  ];
  for (let i = 0; i < 190; i++) {
    let sx = 0;
    let sz = 0;
    let syBase = 0;
    if (i < 54) {
      // 中心花园绿环带（避开西南花岗岩主轴通道）
      const a = (i / 54) * Math.PI * 2;
      const deg = THREE.MathUtils.radToDeg(a);
      if (deg > 130 && deg < 210) continue;
      const r = 27.5 + rand() * 11.5;
      sx = Math.cos(a) * r;
      sz = Math.sin(a) * r;
    } else if (i < 84) {
      // 严格种在秋实广场 3 座凸起草坪种植岛内
      const isl = planterIslands[i % planterIslands.length];
      const ang = rand() * Math.PI * 2;
      const rr = Math.sqrt(rand()) * 0.85;
      sx = isl[0] + Math.cos(ang) * isl[2] * rr;
      sz = isl[1] + Math.sin(ang) * isl[3] * rr;
      syBase = 0.62;
    } else {
      const pz = -88 + rand() * 155;
      const side = rand() > 0.5 ? 1 : -1;
      sx = 263 + Math.sin(pz * 0.025) * 12 + side * (23 + rand() * 14);
      sz = pz;
    }
    if (inWater(sx, sz, 2.2)) continue;
    const sy = syBase > 0 ? syBase : sampleTerrainHeight(sx, sz);
    if (sy < -0.05) continue;
    shrubPts.push([sx, Math.max(0, sy), sz]);
  }
  const shrubInst = new THREE.InstancedMesh(shrubGeo, pbr.leafShrub, shrubPts.length);
  const dm = new THREE.Object3D();
  shrubPts.forEach(([sx, sy, sz], i) => {
    dm.position.set(sx, sy + 0.36, sz);
    dm.rotation.set(0, rand() * Math.PI * 2, 0);
    const sc = 0.72 + rand() * 0.72;
    dm.scale.set(sc, sc * 0.78, sc);
    dm.updateMatrix();
    shrubInst.setMatrixAt(i, dm.matrix);
  });
  shrubInst.instanceMatrix.needsUpdate = true;
  group.add(shrubInst);

  scene.add(group);
  return { group, treeCount: placements.length };
}

function buildTreeInstanced(
  group: THREE.Group,
  barkMat: THREE.Material,
  leafMat: THREE.Material,
  items: TreePlacement[],
  kind: "camphor" | "ginkgo" | "willow"
) {
  if (!items.length) return;
  const trunkGeo = makeBranchingTrunkGeo(kind);
  const canopyGeo = makeCanopyCardsGeo(kind);
  const trunks = new THREE.InstancedMesh(trunkGeo, barkMat, items.length);
  trunks.castShadow = true;
  trunks.receiveShadow = true;
  const canopies = new THREE.InstancedMesh(canopyGeo, leafMat, items.length);
  canopies.castShadow = true;
  canopies.receiveShadow = true;

  const dm = new THREE.Object3D();
  const col = new THREE.Color();
  items.forEach((p, idx) => {
    dm.position.set(p.x, p.y, p.z);
    dm.rotation.set(0, p.rotY, 0);
    dm.scale.setScalar(p.scale);
    dm.updateMatrix();
    trunks.setMatrixAt(idx, dm.matrix);
    canopies.setMatrixAt(idx, dm.matrix);
    col.setRGB(p.tint, p.tint * (0.98 + (idx % 3) * 0.02), p.tint * 0.96);
    canopies.setColorAt(idx, col);
  });
  trunks.instanceMatrix.needsUpdate = true;
  canopies.instanceMatrix.needsUpdate = true;
  if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
  group.add(trunks, canopies);
}

function makeBranchingTrunkGeo(kind: "camphor" | "ginkgo" | "willow"): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const trunkH = kind === "ginkgo" ? 7.6 : kind === "willow" ? 5.2 : 6.4;
  const baseR = kind === "ginkgo" ? 0.34 : 0.42;
  const main = new THREE.CylinderGeometry(baseR * 0.56, baseR, trunkH, 7);
  main.translate(0, trunkH * 0.5, 0);
  parts.push(main);
  const limbCount = kind === "ginkgo" ? 4 : 5;
  for (let i = 0; i < limbCount; i++) {
    const a = (i / limbCount) * Math.PI * 2 + 0.3;
    const len = kind === "willow" ? 3.8 : 3.2;
    const tilt = kind === "ginkgo" ? 0.42 : kind === "willow" ? 0.85 : 0.68;
    const limb = new THREE.CylinderGeometry(0.08, 0.2, len, 5);
    limb.translate(0, len * 0.5, 0);
    limb.rotateZ(tilt);
    limb.rotateY(a);
    limb.translate(0, trunkH * (0.68 + (i % 2) * 0.14), 0);
    parts.push(limb);
  }
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged;
}

function makeCanopyCardsGeo(kind: "camphor" | "ginkgo" | "willow"): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const centerY = kind === "ginkgo" ? 8.2 : kind === "willow" ? 6.4 : 7.6;
  const radius = kind === "ginkgo" ? 2.5 : kind === "willow" ? 3.3 : 3.2;
  const cardCount = 12;
  for (let i = 0; i < cardCount; i++) {
    const s = kind === "willow" ? 4.4 : 4.2;
    const p = new THREE.PlaneGeometry(s, s);
    const pos = p.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < pos.count; k++) {
      const px = pos.getX(k);
      const py = pos.getY(k);
      pos.setZ(k, -0.35 * ((px * px + py * py) / (s * s)));
    }
    const ringA = (i / cardCount) * Math.PI * 2;
    const layer = i % 3;
    const r = radius * (layer === 2 ? 0.22 : layer === 1 ? 0.58 : 0.72);
    const yOff = layer === 2 ? 2.2 : layer === 1 ? 0.9 : -0.4;
    p.rotateX((layer === 2 ? -0.35 : 0.42) + (i % 2) * 0.25);
    p.rotateY(ringA + 0.5);
    p.translate(Math.cos(ringA) * r, centerY + yOff, Math.sin(ringA) * r);
    p.computeVertexNormals();
    parts.push(p);
  }
  for (let j = 0; j < 2; j++) {
    const topCard = new THREE.PlaneGeometry(radius * 2.15, radius * 2.15);
    topCard.rotateX(-Math.PI / 2 + (j === 0 ? 0.14 : -0.14));
    topCard.rotateY(j * 0.9);
    topCard.translate(0, centerY + 1.45 + j * 0.65, 0);
    parts.push(topCard);
  }
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged;
}

function makeShrubClusterGeo(): THREE.BufferGeometry {
  // 多角度柔和斜向叶片面（彻底移除平视穿帮的水平棕色横截面 cap！）
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const p = new THREE.PlaneGeometry(1.9, 1.35);
    const pos = p.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < pos.count; k++) {
      const px = pos.getX(k);
      const py = pos.getY(k);
      pos.setZ(k, -0.22 * (px * px + py * py));
    }
    p.rotateY((i / 6) * Math.PI);
    p.rotateX((i % 2 === 0 ? 0.36 : -0.32));
    p.translate(0, 0.14 + (i % 3) * 0.06, 0);
    p.computeVertexNormals();
    parts.push(p);
  }
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged;
}
