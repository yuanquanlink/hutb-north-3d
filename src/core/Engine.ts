import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { CAMPUS_PLACES, CampusPlace, MoodId } from "../data/campusLayout";
import { createPBRLibrary, PBRLibrary } from "../materials/pbrLibrary";
import { SkyLighting } from "./SkyLighting";
import { CameraRig, NavMode } from "./CameraRig";
import { CampusCollision } from "./Collision";
import { buildTerrainAndRoads } from "../world/TerrainRoads";
import { CampusWater } from "../world/Water";
import { buildLandmarks } from "../world/Landmarks";
import { buildArchitecture } from "../world/Architecture";
import { buildVegetation } from "../world/Vegetation";
import { CampusTraffic } from "../world/Traffic";
import { buildBackdrop } from "../world/Backdrop";
import { CampusHud } from "../ui/Hud";

declare global {
  interface Window {
    __CAMPUS__?: {
      ready: boolean;
      setPreset: (id: string) => boolean;
      setPose: (pos: [number, number, number], target: [number, number, number]) => void;
      setMood: (mood: MoodId) => void;
      setMode: (mode: NavMode) => void;
      walkStep: (fwd: number, right: number) => [number, number, number];
      testCollision: () => Record<string, unknown>;
      hideUi: (hidden: boolean) => void;
      getStats: () => Record<string, unknown>;
    };
  }
}

export class CampusEngine {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private composer: EffectComposer;
  private bloom: UnrealBloomPass;
  private pbr: PBRLibrary;
  private sky: SkyLighting;
  private water: CampusWater;
  private traffic: CampusTraffic;
  private rig: CameraRig;
  private hud: CampusHud;
  private raycaster = new THREE.Raycaster();
  private pickables: Array<{ obj: THREE.Object3D; placeId: string }> = [];
  private rafId = 0;
  private clock = new THREE.Clock();
  private frames = 0;
  private fps = 60;
  private fpsAccum = 0;
  private treeCount = 0;
  private pointerDownPos = { x: 0, y: 0 };
  private lastSceneCalls = 0;
  private lastSceneTris = 0;

  constructor(private container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
      preserveDrawingBuffer: true,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.5, 9500);
    const start = CAMPUS_PLACES[0];
    this.camera.position.set(...start.camPos);

    this.pbr = createPBRLibrary(this.renderer);
    this.sky = new SkyLighting(this.renderer, this.scene, this.camera, this.pbr);
    const setupCSM = (m: THREE.Material) => this.sky.setupMaterial(m);
    const registerPick = (obj: THREE.Object3D, placeId: string) => this.pickables.push({ obj, placeId });

    // Build real-world calibrated scene modules
    const roads = buildTerrainAndRoads(this.scene, this.pbr, setupCSM);
    this.water = new CampusWater(this.scene, this.pbr, setupCSM);
    buildLandmarks(this.scene, this.pbr, setupCSM, registerPick);
    buildArchitecture(this.scene, this.pbr, setupCSM, registerPick);
    const veg = buildVegetation(this.scene, this.pbr, setupCSM);
    this.treeCount = veg.treeCount;
    this.traffic = new CampusTraffic(this.scene, roads.leifengCurve, roads.g0401Curve, roads.rampCurve);
    buildBackdrop(this.scene, this.pbr);

    this.water.setMood(this.sky.sunDir, this.sky.sunColor, this.sky.skyHorizon, "day");

    // Post-processing: capture REAL scene draw-calls & triangles before Bloom/Output overwrite renderer.info!
    this.renderer.info.autoReset = false;
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    const statsProbe = {
      enabled: true,
      needsSwap: false,
      clear: false,
      renderToScreen: false,
      setSize: () => {},
      render: () => {
        this.lastSceneCalls = this.renderer.info.render.calls;
        this.lastSceneTris = this.renderer.info.render.triangles;
      },
      dispose: () => {},
    };
    this.composer.addPass(statsProbe as unknown as RenderPass);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.11, 0.45, 1.12);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    const collision = new CampusCollision();
    this.hud = new CampusHud({
      onPreset: (p) => this.rig.flyTo(p.camPos, p.camTarget),
      onMood: (m) => this.setMood(m),
      onMode: (mode) => this.rig.setMode(mode),
    });
    this.rig = new CameraRig(this.camera, this.renderer.domElement, collision, (mode) => this.hud.setMode(mode));
    this.rig.setPoseImmediate(start.camPos, start.camTarget);

    // Click picking for landmark photo cards
    this.renderer.domElement.addEventListener("pointerdown", (e) => {
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
    });
    this.renderer.domElement.addEventListener("pointerup", (e) => {
      if (this.rig.mode === "walk") return;
      if (Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y) > 5) return;
      this.pickAt(e.clientX, e.clientY);
    });

    window.addEventListener("resize", this.onResize);

    // Expose automation hook for automated visual review & verification
    window.__CAMPUS__ = {
      ready: true,
      setPreset: (id: string) => {
        const p = CAMPUS_PLACES.find((x) => x.id === id);
        if (!p) return false;
        this.rig.setPoseImmediate(p.camPos, p.camTarget);
        this.hud.setActivePreset(p.id);
        this.hud.showCard(p);
        this.renderOnce();
        return true;
      },
      setPose: (pos, target) => {
        this.rig.setPoseImmediate(pos, target);
        this.renderOnce();
      },
      setMood: (mood) => {
        this.setMood(mood);
        this.hud.setMood(mood);
        this.renderOnce();
      },
      setMode: (mode) => {
        this.rig.setMode(mode);
        this.hud.setMode(mode);
        this.renderOnce();
      },
      walkStep: (fwd, right) => {
        this.rig.walkStep(fwd, right);
        this.renderOnce();
        return [this.camera.position.x, this.camera.position.y, this.camera.position.z];
      },
      testCollision: () => {
        const pondPush = collision.resolve(2, 2, -26, 0);
        const wallBlock = collision.resolve(-168, -24, -168, 12);
        return {
          pondAttempt: [2, 2],
          pondResolved: pondPush.map((n) => Math.round(n * 100) / 100),
          pondBlocked: Math.hypot(...pondPush) >= 19.5,
          buildingAttempt: [-168, -24],
          buildingResolved: wallBlock.map((n) => Math.round(n * 100) / 100),
          buildingBlocked: wallBlock[0] === -168 && wallBlock[1] === 12,
        };
      },
      hideUi: (hidden) => {
        document.querySelectorAll<HTMLElement>(".hud-layer, .place-card").forEach((el) => {
          el.style.visibility = hidden ? "hidden" : "";
        });
      },
      getStats: () => ({
        fps: Math.round(this.fps),
        drawCalls: this.lastSceneCalls,
        triangles: this.lastSceneTris,
        geometries: this.renderer.info.memory.geometries,
        textures: this.renderer.info.memory.textures,
        trees: this.treeCount,
        mode: this.rig.mode,
        mood: this.sky.mood,
        camPos: this.camera.position.toArray().map((n) => Math.round(n * 10) / 10),
      }),
    };

    const fill = document.getElementById("loading-fill");
    if (fill) fill.style.width = "100%";
    const loading = document.getElementById("loading");
    setTimeout(() => loading?.classList.add("done"), 350);

    this.renderOnce();
    this.tick();
  }

  private pickAt(cx: number, cy: number) {
    const ndc = new THREE.Vector2((cx / window.innerWidth) * 2 - 1, -(cy / window.innerHeight) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.pickables.map((p) => p.obj), true);
    if (!hits.length) return;
    let node: THREE.Object3D | null = hits[0].object;
    while (node) {
      const match = this.pickables.find((p) => p.obj === node);
      if (match) {
        const place = CAMPUS_PLACES.find((x) => x.id === match.placeId);
        if (place) {
          this.hud.setActivePreset(place.id);
          this.hud.showCard(place);
        }
        return;
      }
      node = node.parent;
    }
  }

  private setMood(mood: MoodId) {
    this.sky.applyMood(mood);
    this.water.setMood(this.sky.sunDir, this.sky.sunColor, this.sky.skyHorizon, mood);
    this.traffic.setNightFactor(mood === "night" ? 1 : mood === "sunset" ? 0.35 : 0);
    this.bloom.strength = mood === "night" ? 0.36 : mood === "sunset" ? 0.18 : 0.08;
  }

  private onResize = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const aspect = w / h;
    this.camera.aspect = aspect;
    // 竖屏移动设备自动扩宽 FOV，完整呈现图书馆/红绸雕塑/校训石而不裁切
    this.camera.fov = aspect < 0.9 ? 68 : 48;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.sky.csm.updateFrustums();
  };

  private renderOnce() {
    this.sky.update(0.0);
    this.water.update(0.0, this.camera.position);
    this.renderer.info.reset();
    this.composer.render();
  }

  private tick = () => {
    this.rafId = requestAnimationFrame(this.tick);
    const dt = Math.min(0.05, this.clock.getDelta());
    this.rig.update(dt);
    this.sky.update(dt);
    this.water.update(dt, this.camera.position);
    this.traffic.update(dt);
    this.renderer.info.reset();
    this.composer.render();

    this.frames++;
    this.fpsAccum += dt;
    if (this.fpsAccum >= 0.5) {
      this.fps = this.frames / this.fpsAccum;
      this.frames = 0;
      this.fpsAccum = 0;
    }
  };

  dispose() {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener("resize", this.onResize);
    this.rig.dispose();
    this.sky.dispose();
    this.renderer.dispose();
  }
}
