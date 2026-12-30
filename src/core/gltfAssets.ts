import * as THREE from "three";
import { GLTFLoader, GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";

export interface CampusAssetPack {
  treeCamphorA: GLTF;
  treeCamphorB: GLTF;
  treeGinkgo: GLTF;
  treeWillow: GLTF;
  shrubCluster: GLTF;
  flowerCluster: GLTF;
  grassTuft: GLTF;
  westGate: GLTF;
  redWave: GLTF;
  mottoStone: GLTF;
  jinshuoBridge: GLTF;
  timberBridge: GLTF;
  gazebo: GLTF;
  airDome: GLTF;
  lampDouble: GLTF;
  benchPark: GLTF;
  sedanHero: GLTF;
  boulderBank: GLTF;
}

export async function loadCampusAssets(onProgress?: (pct: number) => void): Promise<CampusAssetPack> {
  const loader = new GLTFLoader();
  const entries: Array<[keyof CampusAssetPack, string]> = [
    ["treeCamphorA", "./models/tree_camphor_a.glb"],
    ["treeCamphorB", "./models/tree_camphor_b.glb"],
    ["treeGinkgo", "./models/tree_ginkgo.glb"],
    ["treeWillow", "./models/tree_willow.glb"],
    ["shrubCluster", "./models/shrub_cluster.glb"],
    ["flowerCluster", "./models/flower_cluster.glb"],
    ["grassTuft", "./models/grass_tuft.glb"],
    ["westGate", "./models/west_gate.glb"],
    ["redWave", "./models/red_wave_sculpture.glb"],
    ["mottoStone", "./models/motto_stone.glb"],
    ["jinshuoBridge", "./models/jinshuo_bridge.glb"],
    ["timberBridge", "./models/timber_bridge.glb"],
    ["gazebo", "./models/gazebo.glb"],
    ["airDome", "./models/air_dome.glb"],
    ["lampDouble", "./models/lamp_double.glb"],
    ["benchPark", "./models/bench_park.glb"],
    ["sedanHero", "./models/sedan_hero.glb"],
    ["boulderBank", "./models/boulder_bank.glb"],
  ];

  let done = 0;
  const result = {} as CampusAssetPack;
  await Promise.all(
    entries.map(async ([key, url]) => {
      const gltf = await loader.loadAsync(url);
      result[key] = gltf;
      done++;
      onProgress?.(Math.round((done / entries.length) * 100));
    })
  );
  return result;
}

/** Extract the first Mesh child geometry & material from a loaded GLTF, applying world transforms. */
export function extractMeshes(gltf: GLTF): Array<{ geometry: THREE.BufferGeometry; material: THREE.MeshStandardMaterial; name: string }> {
  const out: Array<{ geometry: THREE.BufferGeometry; material: THREE.MeshStandardMaterial; name: string }> = [];
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      const geo = obj.geometry.clone();
      geo.applyMatrix4(obj.matrixWorld);
      const rawMat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
      const mat = rawMat.clone() as THREE.MeshStandardMaterial;
      out.push({ geometry: geo, material: mat, name: obj.name });
    }
  });
  return out;
}
