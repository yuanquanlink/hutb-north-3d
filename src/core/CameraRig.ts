import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { sampleTerrainHeight } from "../data/campusLayout";
import { CampusCollision } from "./Collision";

export type NavMode = "orbit" | "walk";

export class CameraRig {
  public controls: OrbitControls;
  public mode: NavMode = "orbit";
  private keys = new Set<string>();
  private yaw = 0;
  private pitch = 0;
  private draggingLook = false;
  private lastX = 0;
  private lastY = 0;
  private flyAnim: {
    startPos: THREE.Vector3;
    endPos: THREE.Vector3;
    startTarget: THREE.Vector3;
    endTarget: THREE.Vector3;
    elapsed: number;
    duration: number;
  } | null = null;
  private onModeChange?: (mode: NavMode) => void;

  constructor(
    public camera: THREE.PerspectiveCamera,
    private dom: HTMLElement,
    private collision: CampusCollision,
    onModeChange?: (mode: NavMode) => void
  ) {
    this.onModeChange = onModeChange;
    this.controls = new OrbitControls(camera, dom);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.maxPolarAngle = Math.PI * 0.56;
    this.controls.minDistance = 10;
    this.controls.maxDistance = 980;
    this.controls.panSpeed = 1.05;

    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    dom.addEventListener("pointerdown", this.onPointerDown);
    window.addEventListener("pointermove", this.onPointerMove);
    window.addEventListener("pointerup", this.onPointerUp);
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    const k = e.key.toLowerCase();
    this.keys.add(k);
    if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k) && this.mode === "orbit") {
      this.setMode("walk");
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.key.toLowerCase());
  };

  private onPointerDown = (e: PointerEvent) => {
    if (this.mode !== "walk" || e.button !== 0) return;
    this.draggingLook = true;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
  };

  private onPointerMove = (e: PointerEvent) => {
    if (this.mode !== "walk" || (!this.draggingLook && document.pointerLockElement !== this.dom)) return;
    const dx = document.pointerLockElement === this.dom ? e.movementX : e.clientX - this.lastX;
    const dy = document.pointerLockElement === this.dom ? e.movementY : e.clientY - this.lastY;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    this.yaw -= dx * 0.0028;
    this.pitch = Math.max(-0.62, Math.min(0.68, this.pitch - dy * 0.0024));
  };

  private onPointerUp = () => {
    this.draggingLook = false;
  };

  setMode(mode: NavMode) {
    if (this.mode === mode) return;
    this.mode = mode;
    this.flyAnim = null;
    if (mode === "walk") {
      this.controls.enabled = false;
      // 如果当前视角太高，落地到西大门广场或当前水平点
      const curY = this.camera.position.y;
      if (curY > 36) {
        this.camera.position.set(-196, sampleTerrainHeight(-196, 56) + 1.72, 56);
        this.yaw = -Math.PI * 0.35; // 面向图书馆红绸雕塑水池
        this.pitch = 0.04;
      } else {
        const dir = new THREE.Vector3();
        this.camera.getWorldDirection(dir);
        this.yaw = Math.atan2(-dir.x, -dir.z);
        this.pitch = Math.asin(Math.max(-0.9, Math.min(0.9, dir.y)));
        const ground = Math.max(0, sampleTerrainHeight(this.camera.position.x, this.camera.position.z));
        this.camera.position.y = ground + 1.72;
      }
    } else {
      this.controls.enabled = true;
      const forward = new THREE.Vector3(-Math.sin(this.yaw), -0.32, -Math.cos(this.yaw)).normalize();
      this.controls.target.copy(this.camera.position).addScaledVector(forward, 65);
      this.camera.position.y = Math.max(this.camera.position.y + 18, 28);
      if (document.pointerLockElement === this.dom) document.exitPointerLock();
    }
    this.onModeChange?.(mode);
  }

  flyTo(pos: [number, number, number], target: [number, number, number], duration = 1.05) {
    if (this.mode === "walk") {
      this.mode = "orbit";
      this.controls.enabled = true;
      this.onModeChange?.("orbit");
    }
    this.flyAnim = {
      startPos: this.camera.position.clone(),
      endPos: new THREE.Vector3(...pos),
      startTarget: this.controls.target.clone(),
      endTarget: new THREE.Vector3(...target),
      elapsed: 0,
      duration,
    };
  }

  setPoseImmediate(pos: [number, number, number], target: [number, number, number]) {
    this.flyAnim = null;
    this.mode = "orbit";
    this.controls.enabled = true;
    this.camera.position.set(...pos);
    this.controls.target.set(...target);
    this.controls.update();
    this.onModeChange?.("orbit");
  }

  walkStep(forwardDelta: number, rightDelta: number) {
    if (this.mode !== "walk") this.setMode("walk");
    const prevX = this.camera.position.x;
    const prevZ = this.camera.position.z;
    const fx = -Math.sin(this.yaw);
    const fz = -Math.cos(this.yaw);
    const rx = Math.cos(this.yaw);
    const rz = -Math.sin(this.yaw);
    const [nx, nz] = this.collision.resolve(
      prevX + fx * forwardDelta + rx * rightDelta,
      prevZ + fz * forwardDelta + rz * rightDelta,
      prevX,
      prevZ
    );
    this.camera.position.x = nx;
    this.camera.position.z = nz;
    this.camera.position.y = Math.max(0, sampleTerrainHeight(nx, nz)) + 1.72;
  }

  update(dt: number) {
    if (this.flyAnim) {
      this.flyAnim.elapsed += dt;
      const t = Math.min(1, this.flyAnim.elapsed / this.flyAnim.duration);
      const ease = 1 - Math.pow(1 - t, 3);
      this.camera.position.lerpVectors(this.flyAnim.startPos, this.flyAnim.endPos, ease);
      this.controls.target.lerpVectors(this.flyAnim.startTarget, this.flyAnim.endTarget, ease);
      if (t >= 1) this.flyAnim = null;
    }

    if (this.mode === "walk") {
      let fwd = 0;
      let right = 0;
      if (this.keys.has("w") || this.keys.has("arrowup")) fwd += 1;
      if (this.keys.has("s") || this.keys.has("arrowdown")) fwd -= 1;
      if (this.keys.has("d") || this.keys.has("arrowright")) right += 1;
      if (this.keys.has("a") || this.keys.has("arrowleft")) right -= 1;
      const speed = this.keys.has("shift") ? 19.0 : 8.2;
      if (fwd !== 0 || right !== 0) {
        const len = Math.hypot(fwd, right);
        this.walkStep((fwd / len) * speed * dt, (right / len) * speed * dt);
      }
      const qYaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
      const qPitch = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), this.pitch);
      this.camera.quaternion.copy(qYaw).multiply(qPitch);
    } else {
      this.controls.update();
      const ground = Math.max(0, sampleTerrainHeight(this.camera.position.x, this.camera.position.z));
      if (this.camera.position.y < ground + 1.65) {
        this.camera.position.y = ground + 1.65;
      }
    }
  }

  dispose() {
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    this.dom.removeEventListener("pointerdown", this.onPointerDown);
    window.removeEventListener("pointermove", this.onPointerMove);
    window.removeEventListener("pointerup", this.onPointerUp);
    this.controls.dispose();
  }
}
