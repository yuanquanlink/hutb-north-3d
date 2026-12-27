import { ColliderBox, RECT_BUILDINGS, SAT_META } from "../data/campusLayout";

export class CampusCollision {
  private boxes: ColliderBox[] = [];

  constructor() {
    for (const b of RECT_BUILDINGS) {
      this.boxes.push({
        x: b.x,
        z: b.z,
        hw: b.w * 0.5 + 1.0,
        hd: b.d * 0.5 + 1.0,
        rotRad: (b.rotDeg * Math.PI) / 180,
      });
    }
    // 飞舞体育馆气膜主体碰撞盒
    this.boxes.push({ x: 195, z: 34, hw: 16.5, hd: 25.5, rotRad: 0.05 });
    // 东侧圆弧综合建筑
    this.boxes.push({ x: 333, z: 5, hw: 34, hd: 38, rotRad: 0 });
  }

  resolve(x: number, z: number, prevX: number, prevZ: number): [number, number] {
    // 保持在卫星全景可漫游边界内
    let nx = Math.max(-460, Math.min(620, x));
    let nz = Math.max(-230, Math.min(440, z));

    // 圆形中心红绸水池禁步
    const pd = Math.hypot(nx, nz);
    if (pd < SAT_META.pondRadius + 0.6 && pd > 0.001) {
      const k = (SAT_META.pondRadius + 0.6) / pd;
      nx *= k;
      nz *= k;
    }

    // 旋转 AABB 推出碰撞
    for (const box of this.boxes) {
      const dx = nx - box.x;
      const dz = nz - box.z;
      const c = Math.cos(box.rotRad);
      const s = Math.sin(box.rotRad);
      // 逆旋转至局部系 (Three.js rotY=+θ -> 局部点 p 转世界: x'=x*c + z*s, z'=-x*s + z*c)
      const lx = dx * c - dz * s;
      const lz = dx * s + dz * c;
      if (Math.abs(lx) < box.hw && Math.abs(lz) < box.hd) {
        return [prevX, prevZ];
      }
    }
    return [nx, nz];
  }
}
