import * as THREE from "three";
import { CampusAssetPack, extractMeshes } from "../core/gltfAssets";

interface Vehicle {
  curve: THREE.CatmullRomCurve3;
  t: number;
  speed: number;
  laneOffset: number;
  dir: 1 | -1;
  color: THREE.Color;
}

/**
 * Live campus/city traffic using Blender-authored beveled sedan_hero.glb (tinted glass, alloy rims, LED lights).
 */
export class CampusTraffic {
  public group = new THREE.Group();
  private vehicles: Vehicle[] = [];
  private partMeshes: Array<{ mesh: THREE.InstancedMesh; isPaint: boolean }> = [];
  private headMats: THREE.MeshStandardMaterial[] = [];
  private tailMats: THREE.MeshStandardMaterial[] = [];
  // Subtle parked sedans inside the north parking lot (202, -62) for instant lived-in scale!
  private parkedMeshes: THREE.InstancedMesh[] = [];
  private dummy = new THREE.Object3D();

  constructor(
    scene: THREE.Scene,
    assets: CampusAssetPack,
    leifengCurve: THREE.CatmullRomCurve3,
    g0401Curve: THREE.CatmullRomCurve3,
    rampCurve: THREE.CatmullRomCurve3
  ) {
    this.group.name = "LiveTraffic";
    const palette = [0xd8dce2, 0x1f252e, 0x56606d, 0x7e1e1c, 0x244266, 0xbab4a6, 0x3b524b, 0xa8aaae];

    const addLane = (curve: THREE.CatmullRomCurve3, count: number, offset: number, dir: 1 | -1, speedMin: number, speedMax: number, phase = 0) => {
      for (let i = 0; i < count; i++) {
        this.vehicles.push({
          curve,
          t: (i / count + phase) % 1,
          speed: (speedMin + ((i * 37) % 10) * 0.1 * (speedMax - speedMin)) / curve.getLength(),
          laneOffset: offset,
          dir,
          color: new THREE.Color(palette[(i * 7 + Math.floor(Math.abs(offset))) % palette.length]),
        });
      }
    };

    addLane(leifengCurve, 12, 6.4, 1, 13, 18, 0.03);
    addLane(leifengCurve, 12, -6.4, -1, 13, 18, 0.07);
    addLane(g0401Curve, 18, 5.2, 1, 24, 34, 0.01);
    addLane(g0401Curve, 18, -5.2, -1, 24, 34, 0.04);
    addLane(rampCurve, 8, 0.0, 1, 13, 19, 0.02);

    const parts = extractMeshes(assets.sedanHero);
    for (const part of parts) {
      const mName = part.material.name || "";
      const pName = part.name || "";
      const isPaint = mName.includes("CarPaint") || pName.includes("SedanBody");
      const isHead = mName.includes("HeadLED") || pName.includes("Head_");
      const isTail = mName.includes("TailLED") || pName.includes("Tail_");
      if (isHead) {
        part.material.emissive = new THREE.Color(0xffe6a4);
        part.material.emissiveIntensity = 1.6;
        this.headMats.push(part.material);
      } else if (isTail) {
        part.material.emissive = new THREE.Color(0xff2018);
        part.material.emissiveIntensity = 1.8;
        this.tailMats.push(part.material);
      }
      // Align Blender +Y forward -> glTF -Z forward -> Three.js +Z travel direction
      part.geometry.rotateY(Math.PI);

      const inst = new THREE.InstancedMesh(part.geometry, part.material, this.vehicles.length);
      inst.castShadow = isPaint;
      if (isPaint) {
        this.vehicles.forEach((v, idx) => inst.setColorAt(idx, v.color));
        if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      }
      this.group.add(inst);
      this.partMeshes.push({ mesh: inst, isPaint });

      // Place 9 static parked cars in the north parking lot (202, -62)
      const parkSlots: Array<[number, number, number]> = [
        [188, -76, 0], [194, -76, 0], [206, -76, Math.PI], [212, -76, 0],
        [194, -66, Math.PI], [200, -66, 0], [212, -66, Math.PI],
        [188, -48, 0], [200, -48, 0],
      ];
      const pInst = new THREE.InstancedMesh(part.geometry, part.material, parkSlots.length);
      const pdm = new THREE.Object3D();
      parkSlots.forEach(([px, pz, rot], idx) => {
        pdm.position.set(px, 0.18, pz);
        pdm.rotation.set(0, rot, 0);
        pdm.scale.setScalar(1.0);
        pdm.updateMatrix();
        pInst.setMatrixAt(idx, pdm.matrix);
        if (isPaint) pInst.setColorAt(idx, new THREE.Color(palette[(idx * 3 + 1) % palette.length]));
      });
      pInst.instanceMatrix.needsUpdate = true;
      if (pInst.instanceColor) pInst.instanceColor.needsUpdate = true;
      this.group.add(pInst);
      this.parkedMeshes.push(pInst);
    }

    scene.add(this.group);
    this.update(0);
  }

  setNightFactor(night: number) {
    const h = THREE.MathUtils.lerp(0.35, 4.8, night);
    const t = THREE.MathUtils.lerp(0.55, 4.2, night);
    for (const m of this.headMats) m.emissiveIntensity = h;
    for (const m of this.tailMats) m.emissiveIntensity = t;
  }

  update(dt: number) {
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      v.t = (v.t + v.dir * v.speed * dt + 1) % 1;
      const p = v.curve.getPoint(v.t);
      const tan = v.curve.getTangent(v.t);
      const nrm = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
      const yaw = Math.atan2(tan.x * v.dir, tan.z * v.dir);
      const px = p.x + nrm.x * v.laneOffset;
      const pz = p.z + nrm.z * v.laneOffset;
      const py = p.y + (v.curve.getPoint(0).y > 4 ? 0.72 : 0.08);
      this.dummy.position.set(px, py, pz);
      this.dummy.rotation.set(0, yaw, 0);
      this.dummy.updateMatrix();
      for (const pm of this.partMeshes) {
        pm.mesh.setMatrixAt(i, this.dummy.matrix);
      }
    }
    for (const pm of this.partMeshes) {
      pm.mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
