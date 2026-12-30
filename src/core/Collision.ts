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
    this.boxes.push({ x: 196, z: 32, hw: 16.8, hd: 25.5, rotRad: 0.03 });
    // 二食堂（东侧圆弧综合建筑）
    this.boxes.push({ x: 344, z: 5, hw: 34, hd: 38, rotRad: 0 });
  }

  resolve(x: number, z: number, prevX: number, prevZ: number): [number, number] {
    let nx = Math.max(-490, Math.min(640, x));
    let nz = Math.max(-230, Math.min(450, z));

    const pd = Math.hypot(nx, nz);
    if (pd < SAT_META.pondRadius + 0.6 && pd > 0.001) {
      const k = (SAT_META.pondRadius + 0.6) / pd;
      nx *= k;
      nz *= k;
    }

    for (const box of this.boxes) {
      const dx = nx - box.x;
      const dz = nz - box.z;
      const c = Math.cos(box.rotRad);
      const s = Math.sin(box.rotRad);
      const lx = dx * c - dz * s;
      const lz = dx * s + dz * c;
      if (Math.abs(lx) < box.hw && Math.abs(lz) < box.hd) {
        return [prevX, prevZ];
      }
    }
    return [nx, nz];
  }
}
