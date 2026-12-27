import * as THREE from "three";

interface Vehicle {
  curve: THREE.CatmullRomCurve3;
  t: number;
  speed: number;
  laneOffset: number;
  dir: 1 | -1;
  color: THREE.Color;
}

export class CampusTraffic {
  public group = new THREE.Group();
  private vehicles: Vehicle[] = [];
  private bodies: THREE.InstancedMesh;
  private cabins: THREE.InstancedMesh;
  private wheels: THREE.InstancedMesh;
  private headlights: THREE.InstancedMesh;
  private taillights: THREE.InstancedMesh;
  private headMat: THREE.MeshStandardMaterial;
  private tailMat: THREE.MeshStandardMaterial;
  private dummy = new THREE.Object3D();

  constructor(
    scene: THREE.Scene,
    leifengCurve: THREE.CatmullRomCurve3,
    g0401Curve: THREE.CatmullRomCurve3,
    rampCurve: THREE.CatmullRomCurve3
  ) {
    this.group.name = "LiveTraffic";
    const palette = [0xe8eaef, 0x2a2f38, 0x626b78, 0x8e2422, 0x2a4870, 0xc8c2b4, 0x456058, 0xb8b8bc];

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

    // 雷锋大道双向流畅车流
    addLane(leifengCurve, 12, 6.2, 1, 14, 19, 0.03);
    addLane(leifengCurve, 12, -6.2, -1, 14, 19, 0.07);
    // G0401 高架双向高速车流
    addLane(g0401Curve, 18, 5.2, 1, 26, 36, 0.01);
    addLane(g0401Curve, 18, -5.2, -1, 26, 36, 0.04);
    // 螺旋立交匝道车流
    addLane(rampCurve, 8, 0.0, 1, 14, 20, 0.02);

    // 真实流线型轿车侧轮廓 ExtrudeGeometry（彻底告别双方块乐高车！）
    const bodyShape = new THREE.Shape();
    bodyShape.moveTo(-2.22, 0.28);
    bodyShape.lineTo(2.15, 0.28);
    bodyShape.quadraticCurveTo(2.3, 0.56, 2.08, 0.78);
    bodyShape.lineTo(1.25, 0.88);
    bodyShape.lineTo(0.65, 1.38);
    bodyShape.lineTo(-0.88, 1.40);
    bodyShape.lineTo(-1.58, 0.92);
    bodyShape.lineTo(-2.12, 0.84);
    bodyShape.quadraticCurveTo(-2.3, 0.58, -2.22, 0.28);
    const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
      depth: 1.72,
      bevelEnabled: true,
      bevelThickness: 0.1,
      bevelSize: 0.08,
      bevelSegments: 2,
    });
    bodyGeo.translate(0, 0, -0.86);
    bodyGeo.rotateY(-Math.PI / 2); // 沿 +Z 行驶

    const bodyMat = new THREE.MeshStandardMaterial({ roughness: 0.28, metalness: 0.56 });
    this.bodies = new THREE.InstancedMesh(bodyGeo, bodyMat, this.vehicles.length);
    this.bodies.castShadow = true;

    // 暗色斜向车窗驾驶舱
    const cabShape = new THREE.Shape();
    cabShape.moveTo(-1.42, 0.92);
    cabShape.lineTo(1.12, 0.90);
    cabShape.lineTo(0.58, 1.34);
    cabShape.lineTo(-0.82, 1.36);
    cabShape.closePath();
    const cabGeo = new THREE.ExtrudeGeometry(cabShape, { depth: 1.82, bevelEnabled: false });
    cabGeo.translate(0, 0, -0.91);
    cabGeo.rotateY(-Math.PI / 2);
    const cabMat = new THREE.MeshStandardMaterial({ color: 0x1e2c3a, roughness: 0.1, metalness: 0.72 });
    this.cabins = new THREE.InstancedMesh(cabGeo, cabMat, this.vehicles.length);

    // 4 只黑色橡胶轮胎
    const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.24, 12);
    wheelGeo.rotateZ(Math.PI / 2);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1c1e22, roughness: 0.88, metalness: 0.1 });
    this.wheels = new THREE.InstancedMesh(wheelGeo, wheelMat, this.vehicles.length * 4);

    // 前大灯 + 红尾灯
    const headGeo = new THREE.BoxGeometry(0.36, 0.14, 0.08);
    this.headMat = new THREE.MeshStandardMaterial({ color: 0xfff7dc, emissive: 0xffe49c, emissiveIntensity: 0.45 });
    this.headlights = new THREE.InstancedMesh(headGeo, this.headMat, this.vehicles.length * 2);

    const tailGeo = new THREE.BoxGeometry(0.38, 0.13, 0.08);
    this.tailMat = new THREE.MeshStandardMaterial({ color: 0xc21e1e, emissive: 0xff2820, emissiveIntensity: 0.65 });
    this.taillights = new THREE.InstancedMesh(tailGeo, this.tailMat, this.vehicles.length * 2);

    this.vehicles.forEach((v, idx) => this.bodies.setColorAt(idx, v.color));
    if (this.bodies.instanceColor) this.bodies.instanceColor.needsUpdate = true;

    this.group.add(this.bodies, this.cabins, this.wheels, this.headlights, this.taillights);
    scene.add(this.group);
    this.update(0);
  }

  setNightFactor(night: number) {
    this.headMat.emissiveIntensity = THREE.MathUtils.lerp(0.35, 4.2, night);
    this.tailMat.emissiveIntensity = THREE.MathUtils.lerp(0.55, 3.6, night);
  }

  update(dt: number) {
    const wheelOffsets: Array<[number, number]> = [
      [-0.86, 1.38], [0.86, 1.38],
      [-0.86, -1.32], [0.86, -1.32],
    ];
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      v.t = (v.t + v.dir * v.speed * dt + 1) % 1;
      const p = v.curve.getPoint(v.t);
      const tan = v.curve.getTangent(v.t);
      const nrm = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
      const yaw = Math.atan2(tan.x * v.dir, tan.z * v.dir);
      const sinY = Math.sin(yaw);
      const cosY = Math.cos(yaw);
      const px = p.x + nrm.x * v.laneOffset;
      const pz = p.z + nrm.z * v.laneOffset;
      const py = p.y + (v.curve.getPoint(0).y > 4 ? 0.72 : 0.08);

      this.dummy.position.set(px, py, pz);
      this.dummy.rotation.set(0, yaw, 0);
      this.dummy.updateMatrix();
      this.bodies.setMatrixAt(i, this.dummy.matrix);
      this.cabins.setMatrixAt(i, this.dummy.matrix);

      for (let w = 0; w < 4; w++) {
        const [wx, wz] = wheelOffsets[w];
        this.dummy.position.set(px + wx * cosY + wz * sinY, py + 0.30, pz - wx * sinY + wz * cosY);
        this.dummy.rotation.set(0, yaw, 0);
        this.dummy.updateMatrix();
        this.wheels.setMatrixAt(i * 4 + w, this.dummy.matrix);
      }
      for (let s = 0; s < 2; s++) {
        const sx = s === 0 ? -0.58 : 0.58;
        this.dummy.position.set(px + sx * cosY + 2.24 * sinY, py + 0.56, pz - sx * sinY + 2.24 * cosY);
        this.dummy.rotation.set(0, yaw, 0);
        this.dummy.updateMatrix();
        this.headlights.setMatrixAt(i * 2 + s, this.dummy.matrix);

        this.dummy.position.set(px + sx * cosY - 2.24 * sinY, py + 0.60, pz - sx * sinY - 2.24 * cosY);
        this.dummy.updateMatrix();
        this.taillights.setMatrixAt(i * 2 + s, this.dummy.matrix);
      }
    }
    this.bodies.instanceMatrix.needsUpdate = true;
    this.cabins.instanceMatrix.needsUpdate = true;
    this.wheels.instanceMatrix.needsUpdate = true;
    this.headlights.instanceMatrix.needsUpdate = true;
    this.taillights.instanceMatrix.needsUpdate = true;
  }
}
