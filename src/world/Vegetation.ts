import * as THREE from "three";
import { RECT_BUILDINGS, SAT_META, sampleTerrainHeight } from "../data/campusLayout";
import { PBRLibrary } from "../materials/pbrLibrary";
import { CampusAssetPack, extractMeshes } from "../core/gltfAssets";
import { patchAerialFogAndGrime, patchFoliageMaterial } from "../core/shaders";

interface TreePlacement {
  x: number;
  y: number;
  z: number;
  scale: number;
  rotY: number;
  kind: "camphorA" | "camphorB" | "ginkgo" | "willow";
  tintR: number;
  tintG: number;
  tintB: number;
}

export function buildVegetation(
  scene: THREE.Scene,
  pbr: PBRLibrary,
  assets: CampusAssetPack,
  setupCSM: (m: THREE.Material) => void
) {
  const group = new THREE.Group();
  group.name = "BotanicalVegetation";

  const placements: TreePlacement[] = [];

  // 1. Hero West-Gate → Central Pond Rain Avenue double canopy (slightly staggered organic spacing)
  const avAng = (16.5 * Math.PI) / 180;
  for (let i = 0; i < 18; i++) {
    for (const side of [-1, 1]) {
      const u = -84 + i * 9.8 + Math.sin(i * 19.3 + side * 4.1) * 1.6;
      const v = side * (15.4 + Math.cos(i * 7.7 + side) * 1.15);
      const px = -124 + u * Math.cos(avAng) + v * Math.sin(avAng);
      const pz = 32 - u * Math.sin(avAng) + v * Math.cos(avAng);
      // Clear hero sightline around Motto Stone & Library preset camera (-72, 24) -> (6, -10)!
      if (Math.hypot(px + 46, pz - 14) < 13.5) continue;
      if (Math.hypot(px + 68, pz - 28) < 14.0) continue;
      if (Math.hypot(px + 56, pz - 32) < 13.0) continue;
      placements.push({
        x: px,
        y: -0.08,
        z: pz,
        scale: 1.38 + Math.cos(i * 13.7 + side * 2.1) * 0.24,
        rotY: (i * 2.4 + side * 1.1) % (Math.PI * 2),
        kind: (i + (side > 0 ? 1 : 0)) % 5 === 0 ? "ginkgo" : i % 2 === 0 ? "camphorA" : "camphorB",
        tintR: 0.96 + Math.sin(i * 3.1) * 0.08,
        tintG: 1.00 + Math.cos(i * 2.7) * 0.08,
        tintB: 0.90 + Math.sin(i * 1.9) * 0.06,
      });
    }
  }

  let seed = 20261230;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const inWater = (x: number, z: number, pad = 2.8): boolean => {
    if (Math.hypot(x, z) < SAT_META.pondRadius + pad) return true;
    if (z > -115 && z < 86 && Math.abs(x - (263 + Math.sin(z * 0.025) * 12)) < 20 + pad) return true;
    if (Math.hypot((x - 305) / (68 + pad), (z - 164) / (54 + pad)) < 1.0) return true;
    return false;
  };

  const isBlocked = (x: number, z: number): boolean => {
    if (inWater(x, z, 4.0)) return true;
    // Clear sightlines: West Gate hero view, Motto/Library view, AND Jinshuo bridge view!
    if (x > -295 && x < -195 && Math.abs(z - (66 - (x + 224) * 0.28)) < 22) return true;
    if (x > -90 && x < -18 && z > 2 && z < 48) return true;
    if (x > 236 && x < 280 && z > 10 && z < 56) return true;
    // Library arc
    const ld = Math.hypot(x, z);
    if (ld > 49 && ld < 85 && z < 34) return true;
    // Tennis courts + Air dome
    if (x > 138 && x < 224 && z > 6 && z < 64) return true;
    // East oval hall (二食堂)
    if (Math.hypot(x - 344, z - 5) < 42) return true;
    // Parking lot north of air dome
    if (x > 176 && x < 228 && z > -94 && z < -28) return true;
    // Track & field + adjacent multi-court strip (no trees on running lanes or pitch!)
    const tdx = x + 82;
    const tdz = z - 286;
    const tc = Math.cos(0.288);
    const ts = Math.sin(0.288);
    if (Math.abs(tdx * tc - tdz * ts) < 76 && Math.abs(tdx * ts + tdz * tc) < 96) return true;
    // Qiushi Plaza
    if (x > -62 && x < 84 && z > 42 && z < 110) return true;
    // East 6-court basketball complex (飞跃/飞驰运动场)
    if (Math.abs(x - 462) < 58 && Math.abs(z - 144) < 38) return true;
    // Leifeng Ave roadway
    const lx = -240 + (z - 66) * 0.285;
    if (Math.abs(x - lx) < 18.5) return true;
    // North railway
    if (Math.abs(z + 276) < 16) return true;
    // G0401 viaduct + spiral ramp clearance (ZERO trees clipping highway decks or approach ramps!)
    const g0401Z = 370 - x * 0.375;
    if (Math.abs(z - g0401Z) < 26) return true;
    const spDist = Math.hypot(x - 140, z - 225);
    if (Math.abs(spDist - 63) < 18) return true;
    if (x > 76 && x < 118 && z > 270 && z < 336) return true;
    if (x > 192 && x < 242 && z > 246 && z < 286) return true;
    // All calibrated buildings including Xiangyang 14F
    for (const b of RECT_BUILDINGS) {
      const r = (b.rotDeg * Math.PI) / 180;
      const dx = x - b.x;
      const dz = z - b.z;
      const blx = dx * Math.cos(r) - dz * Math.sin(r);
      const blz = dx * Math.sin(r) + dz * Math.cos(r);
      if (Math.abs(blx) < b.w * 0.5 + 4.8 && Math.abs(blz) < b.d * 0.5 + 4.8) return true;
    }
    return false;
  };

  const addTree = (x: number, z: number, kind: TreePlacement["kind"], sMin = 0.85, sMax = 1.40) => {
    if (isBlocked(x, z)) return;
    const warm = rand() * 0.16;
    placements.push({
      x,
      y: sampleTerrainHeight(x, z) - 0.14,
      z,
      scale: sMin + rand() * (sMax - sMin),
      rotY: rand() * Math.PI * 2,
      kind,
      tintR: 0.88 + warm + rand() * 0.12,
      tintG: 0.94 + rand() * 0.16,
      tintB: 0.82 + rand() * 0.12,
    });
  };

  // Add sculpted lollipop trees RIGHT inside each of Qiushi Plaza's 6 green turf mounds (exact aerial.jpg match!)
  const qiushiTreeCoords: Array<[number, number, TreePlacement["kind"], number]> = [
    [-34, 70, "camphorA", 0.92],
    [-10, 82, "ginkgo", 0.98],
    [22, 84, "camphorB", 1.05],
    [48, 66, "camphorA", 0.86],
    [16, 60, "ginkgo", 0.78],
    [-18, 52, "camphorB", 0.82],
  ];
  for (const [qx, qz, qk, qs] of qiushiTreeCoords) {
    placements.push({ x: qx, y: 0.56, z: qz, scale: qs, rotY: rand() * Math.PI * 2, kind: qk, tintR: 0.98, tintG: 1.02, tintB: 0.92 });
  }

  // Central garden ring (framing red-wave pond & library gracefully!)
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    const deg = THREE.MathUtils.radToDeg(a);
    if (deg > 118 && deg < 220) continue;
    const r = 34 + (i % 3) * 4.8;
    addTree(Math.cos(a) * r, Math.sin(a) * r, i % 4 === 0 ? "ginkgo" : i % 2 === 0 ? "camphorA" : "camphorB", 0.78, 1.15);
  }
  // Leifeng Ave double camphor boulevard
  for (let z = -340; z <= 460; z += 17) {
    if (z > 30 && z < 110) continue;
    const lx = -240 + (z - 66) * 0.285;
    addTree(lx - 21 + (rand() - 0.5) * 3, z + (rand() - 0.5) * 4, rand() > 0.5 ? "camphorA" : "camphorB", 1.05, 1.48);
    addTree(lx + 21 + (rand() - 0.5) * 3, z + (rand() - 0.5) * 4, rand() > 0.5 ? "camphorB" : "camphorA", 1.05, 1.48);
  }
  // Jinshuo Lake banks overhanging weeping willows + warm yellow-green camphors
  for (let z = -108; z <= 78; z += 8.5) {
    const cx = 263 + Math.sin(z * 0.025) * 12;
    addTree(cx - 24 - rand() * 7, z + (rand() - 0.5) * 3, rand() > 0.28 ? "willow" : "camphorA", 0.96, 1.38);
    addTree(cx + 24 + rand() * 7, z + (rand() - 0.5) * 3, rand() > 0.28 ? "willow" : "camphorB", 0.96, 1.38);
  }
  // Cuiwei Park dense multi-layered woodland (matching c71c0d0c & aerial.jpg!)
  for (let i = 0; i < 290; i++) {
    const r = rand();
    addTree(
      36 + rand() * 215,
      88 + rand() * 130,
      r > 0.86 ? "ginkgo" : r > 0.43 ? "camphorA" : "camphorB",
      0.95,
      1.62
    );
  }
  // G0401 spiral loop lush inner island
  for (let i = 0; i < 82; i++) {
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(rand()) * 56;
    addTree(140 + Math.cos(a) * r, 225 + Math.sin(a) * r, i % 6 === 0 ? "ginkgo" : "camphorA", 0.98, 1.52);
  }
  // Dense forest belt completely wrapping campus perimeter (larger lush trees, fewer shadow draw calls!)
  for (let i = 0; i < 310; i++) {
    const a = rand() * Math.PI * 2;
    const dist = 480 + rand() * 440;
    const x = 110 + Math.cos(a) * dist;
    const z = 110 + Math.sin(a) * dist;
    addTree(x, z, rand() > 0.90 ? "ginkgo" : rand() > 0.48 ? "camphorA" : "camphorB", 1.75, 2.75);
  }
  // Mid-edge campus fill groves
  for (let i = 0; i < 190; i++) {
    const x = -480 + rand() * 1240;
    const z = -260 + rand() * 720;
    if (x > -220 && x < 480 && z > -150 && z < 160 && rand() > 0.25) continue;
    addTree(x, z, rand() > 0.88 ? "ginkgo" : rand() > 0.5 ? "camphorA" : "camphorB", 1.35, 2.10);
  }

  // Instance each Blender GLB tree variant with wind sway + backlit SSS + vertex AO!
  const loadSpecies = (gltfParts: ReturnType<typeof extractMeshes>, items: TreePlacement[], sssHex: number, sssStr: number) => {
    if (!items.length) return;
    const dm = new THREE.Object3D();
    const col = new THREE.Color();
    for (const part of gltfParts) {
      const isLeaf = part.name.includes("leaf") || part.material.alphaTest > 0 || part.material.map?.name?.includes("leaf") || part.material.name.includes("Leaf");
      const mat = part.material;
      mat.side = isLeaf ? THREE.DoubleSide : THREE.FrontSide;
      if (isLeaf) {
        mat.alphaTest = 0.42;
        mat.transparent = false;
        mat.depthWrite = true;
        mat.roughness = 0.72;
        mat.metalness = 0.0;
        mat.vertexColors = Boolean(part.geometry.attributes.color);
        patchFoliageMaterial(mat, sssHex, sssStr);
      } else {
        mat.roughness = 0.94;
        mat.metalness = 0.0;
        patchAerialFogAndGrime(mat, { grimeHeight: 1.8, grimeStrength: 0.28, key: "bark" });
      }
      setupCSM(mat);

      // Split into near (shadow-casting + reflected) vs far (layer 1 = skipped by Reflectors & shadows!)
      const nearItems = items.filter((p) => Math.hypot(p.x + 20, p.z - 20) < 250);
      const farItems = items.filter((p) => Math.hypot(p.x + 20, p.z - 20) >= 250);
      for (const [subset, cast] of [[nearItems, true], [farItems, false]] as const) {
        if (!subset.length) continue;
        const inst = new THREE.InstancedMesh(part.geometry, mat, subset.length);
        inst.castShadow = cast;
        inst.receiveShadow = true;
        if (!cast) inst.layers.set(1);
        subset.forEach((p, idx) => {
          dm.position.set(p.x, p.y, p.z);
          dm.rotation.set(0, p.rotY, 0);
          dm.scale.setScalar(p.scale);
          dm.updateMatrix();
          inst.setMatrixAt(idx, dm.matrix);
          if (isLeaf) {
            col.setRGB(p.tintR, p.tintG, p.tintB);
            inst.setColorAt(idx, col);
          }
        });
        inst.instanceMatrix.needsUpdate = true;
        if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
        group.add(inst);
      }
    }
  };

  loadSpecies(extractMeshes(assets.treeCamphorA), placements.filter((p) => p.kind === "camphorA"), 0xa8cf48, 0.85);
  loadSpecies(extractMeshes(assets.treeCamphorB), placements.filter((p) => p.kind === "camphorB"), 0x9ec844, 0.85);
  loadSpecies(extractMeshes(assets.treeGinkgo), placements.filter((p) => p.kind === "ginkgo"), 0xf2c848, 0.92);
  loadSpecies(extractMeshes(assets.treeWillow), placements.filter((p) => p.kind === "willow"), 0xb6df5a, 0.88);

  // Shrubs strictly INSIDE green turf mounds & lake banks (ZERO stray dots on granite rings!)
  const shrubPts: Array<[number, number, number, number]> = [];
  const flowerPts: Array<[number, number, number, number]> = [];
  const planterIslands: Array<[number, number, number]> = [
    [-34, 70, 5.2], [-10, 82, 6.4], [22, 84, 5.8], [48, 66, 4.4], [16, 60, 3.8], [-18, 52, 3.2],
  ];
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    const deg = THREE.MathUtils.radToDeg(a);
    if (deg > 125 && deg < 215) continue;
    const r = 28.5 + rand() * 11;
    const sx = Math.cos(a) * r, sz = Math.sin(a) * r;
    const sy = sampleTerrainHeight(sx, sz);
    if (!inWater(sx, sz, 1.8) && sy >= -0.05) shrubPts.push([sx, Math.max(0, sy), sz, 0.9 + rand() * 0.65]);
  }
  // Lush layered greenery + vibrant flowers inside EVERY Qiushi Plaza turf mound!
  for (const [ix, iz, ir] of planterIslands) {
    for (let k = 0; k < 12; k++) {
      const ang = (k / 12) * Math.PI * 2 + rand() * 0.3;
      const rr = (0.48 + rand() * 0.34) * ir;
      const px = ix + Math.cos(ang) * rr, pz = iz + Math.sin(ang) * rr;
      if (k % 3 === 0) flowerPts.push([px, 0.56, pz, 0.72 + rand() * 0.35]);
      else shrubPts.push([px, 0.56, pz, 0.78 + rand() * 0.38]);
    }
  }
  // Lush vibrant magenta/crimson floral bed wrapping the Motto Stone (-46, 14, rot -73deg) matching library.jpg!
  for (let k = 0; k < 56; k++) {
    const ang = rand() * Math.PI * 2;
    const rr = Math.sqrt(rand());
    const lx = Math.cos(ang) * 7.6 * rr;
    const lz = 2.6 + Math.sin(ang) * 3.3 * rr;
    const rot = THREE.MathUtils.degToRad(-73);
    const px = -46 + lx * Math.cos(rot) + lz * Math.sin(rot);
    const pz = 14 - lx * Math.sin(rot) + lz * Math.cos(rot);
    flowerPts.push([px, 0.42, pz, 0.78 + rand() * 0.32]);
  }
  // Jinshuo lake bank shrubs
  for (let i = 0; i < 85; i++) {
    const pz = -98 + rand() * 172;
    const side = rand() > 0.5 ? 1 : -1;
    const sx = 263 + Math.sin(pz * 0.025) * 12 + side * (22 + rand() * 15);
    const sy = sampleTerrainHeight(sx, pz);
    if (!inWater(sx, pz, 1.8) && sy >= -0.05) shrubPts.push([sx, Math.max(0, sy), pz, 0.95 + rand() * 0.7]);
  }

  const placeCardCluster = (gltf: ReturnType<typeof extractMeshes>, pts: Array<[number, number, number, number]>, sssHex: number) => {
    if (!gltf.length || !pts.length) return;
    const sp = gltf[0];
    sp.material.alphaTest = 0.40;
    sp.material.side = THREE.DoubleSide;
    sp.material.vertexColors = false;
    patchFoliageMaterial(sp.material, sssHex, 0.72);
    setupCSM(sp.material);
    const si = new THREE.InstancedMesh(sp.geometry, sp.material, pts.length);
    si.receiveShadow = true;
    const dm = new THREE.Object3D();
    pts.forEach(([sx, sy, sz, sc], i) => {
      dm.position.set(sx, sy, sz);
      dm.rotation.set(0, rand() * Math.PI * 2, 0);
      dm.scale.set(sc, sc * 0.85, sc);
      dm.updateMatrix();
      si.setMatrixAt(i, dm.matrix);
    });
    si.instanceMatrix.needsUpdate = true;
    group.add(si);
  };
  placeCardCluster(extractMeshes(assets.shrubCluster), shrubPts, 0x99cc46);
  placeCardCluster(extractMeshes(assets.flowerCluster), flowerPts, 0xf28ca8);

  // Ground-level Blender grass tufts along avenue curbs, central pond rim, and Jinshuo Lake bank!
  // Breaks sharp polygon edges just like 《临湘：未书篇》 43天!
  const tuftParts = extractMeshes(assets.grassTuft);
  if (tuftParts.length) {
    const tp = tuftParts[0];
    tp.material.side = THREE.DoubleSide;
    tp.material.roughness = 0.82;
    tp.material.vertexColors = Boolean(tp.geometry.attributes.color);
    patchFoliageMaterial(tp.material, 0x627848, 0.14);
    const tuftPts: Array<[number, number, number, number]> = [];
    // Soft muted moss/grass tufts along Jinshuo lake bank & pond rim ONLY (zero neon plastic curb spikes!)
    for (let i = 0; i < 120; i++) {
      const pz = -98 + rand() * 170;
      const side = rand() > 0.5 ? 1 : -1;
      const px = 263 + Math.sin(pz * 0.025) * 12 + side * (19.5 + rand() * 4.5);
      const py = sampleTerrainHeight(px, pz);
      if (py > -0.15) tuftPts.push([px, Math.max(-0.08, py), pz, 0.85 + rand() * 0.85]);
    }
    for (let i = 0; i < 52; i++) {
      const a = (i / 52) * Math.PI * 2;
      const r = 25.4 + rand() * 2.2;
      tuftPts.push([Math.cos(a) * r, 0.03, Math.sin(a) * r, 0.65 + rand() * 0.45]);
    }
    const ti = new THREE.InstancedMesh(tp.geometry, tp.material, tuftPts.length);
    ti.layers.set(1);
    const dm = new THREE.Object3D();
    const tCol = new THREE.Color();
    tuftPts.forEach(([x, y, z, s], idx) => {
      dm.position.set(x, y, z);
      dm.rotation.set(0, rand() * Math.PI * 2, 0);
      dm.scale.set(s, s * (0.65 + rand() * 0.35), s);
      dm.updateMatrix();
      ti.setMatrixAt(idx, dm.matrix);
      tCol.setHSL(0.25 + (rand() - 0.5) * 0.04, 0.28 + rand() * 0.10, 0.16 + rand() * 0.08);
      ti.setColorAt(idx, tCol);
    });
    ti.instanceMatrix.needsUpdate = true;
    if (ti.instanceColor) ti.instanceColor.needsUpdate = true;
    group.add(ti);
  }

  // Silence unused warning if bark wasn't directly attached
  void pbr;
  scene.add(group);
  return { group, treeCount: placements.length };
}
