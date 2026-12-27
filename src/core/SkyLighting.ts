import * as THREE from "three";
import { CSM } from "three/examples/jsm/csm/CSM.js";
import { MoodId } from "../data/campusLayout";
import { PBRLibrary } from "../materials/pbrLibrary";

export class SkyLighting {
  public skyMesh: THREE.Mesh;
  public csm: CSM;
  public hemi: THREE.HemisphereLight;
  public sunDir = new THREE.Vector3(-0.44, 0.67, 0.60).normalize();
  public sunColor = new THREE.Color(0xfff1d8);
  public fogColor = new THREE.Color(0xbad4ee);
  public skyHorizon = new THREE.Color(0xb8d9f8);
  public mood: MoodId = "day";
  private pmrem: THREE.PMREMGenerator;
  private currentEnv: THREE.WebGLRenderTarget | null = null;
  private envScene = new THREE.Scene();
  private envDomeGeo: THREE.SphereGeometry;
  private envDomeMat: THREE.ShaderMaterial;
  private nightLights: Array<{ light: THREE.PointLight; maxIntensity: number }> = [];
  private skyUniforms: {
    uZenith: { value: THREE.Color };
    uHorizon: { value: THREE.Color };
    uGround: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uSunColor: { value: THREE.Color };
    uCloudTint: { value: THREE.Color };
    uCloudOpacity: { value: number };
    uSunPower: { value: number };
    uStarAmount: { value: number };
    uTime: { value: number };
  };

  constructor(
    private renderer: THREE.WebGLRenderer,
    private scene: THREE.Scene,
    private camera: THREE.PerspectiveCamera,
    private pbr: PBRLibrary
  ) {
    this.pmrem = new THREE.PMREMGenerator(renderer);

    // 100% 无接缝程序化 Rayleigh/Mie 大气 + 3D FBM 体积流云穹顶（彻底消除天空盒矩形接缝！）
    this.skyUniforms = {
      uZenith: { value: new THREE.Color(0x165bc4) },
      uHorizon: { value: new THREE.Color(0xb4d8f8) },
      uGround: { value: new THREE.Color(0x6c865e) },
      uSunDir: { value: this.sunDir.clone() },
      uSunColor: { value: new THREE.Color(0xfff2d2) },
      uCloudTint: { value: new THREE.Color(0xffffff) },
      uCloudOpacity: { value: 0.56 },
      uSunPower: { value: 1.0 },
      uStarAmount: { value: 0.0 },
      uTime: { value: 0.0 },
    };

    const skyMat = this.makeSkyMaterial(true);
    this.skyMesh = new THREE.Mesh(new THREE.SphereGeometry(5200, 48, 28), skyMat);
    this.skyMesh.frustumCulled = false;
    this.scene.add(this.skyMesh);

    this.envDomeGeo = new THREE.SphereGeometry(60, 24, 16);
    this.envDomeMat = this.makeSkyMaterial(false);
    this.envScene.add(new THREE.Mesh(this.envDomeGeo, this.envDomeMat));

    // 克制温和的暮蓝/黄昏地标补光（彻底消除校训石过曝白斑！）
    const lightSpecs: Array<[number, number, number, number, number, number]> = [
      [0, 6.2, 0, 0xffaa64, 34, 38],          // 红绸雕塑柔和暖辉
      [-53.5, 4.8, 17.5, 0xffd2a0, 12, 20],   // 校训石斜侧掠射暖光（不爆白！）
      [-234, 5.2, 69, 0xffcc90, 32, 32],      // 西大门校名石
      [263, 5.8, -8, 0xffce94, 28, 32],       // 金梭湖汉白玉拱桥
      [0, 6.8, -50, 0xffc686, 40, 42],        // 图书馆中心大厅
    ];
    for (const [lx, ly, lz, hex, intensity, dist] of lightSpecs) {
      const pl = new THREE.PointLight(hex, 0, dist, 1.9);
      pl.position.set(lx, ly, lz);
      this.scene.add(pl);
      this.nightLights.push({ light: pl, maxIntensity: intensity });
    }

    this.hemi = new THREE.HemisphereLight(0x9acaff, 0x5f6b4c, 0.68);
    this.scene.add(this.hemi);

    // 2 级高分辨率 CSM 级联阴影（在保持锐利树影的同时大幅降低阴影 Pass Draw Calls！）
    this.csm = new CSM({
      maxFar: 520,
      cascades: 2,
      mode: "practical",
      parent: this.scene,
      shadowMapSize: 2048,
      lightDirection: this.sunDir.clone().negate(),
      camera: this.camera,
      lightIntensity: 2.35,
      lightNear: 1,
      lightFar: 1300,
    });
    this.csm.fade = true;
    for (const light of this.csm.lights) {
      light.shadow.bias = -0.00035;
      light.shadow.normalBias = 0.04;
    }

    this.scene.fog = new THREE.FogExp2(0xbad6f2, 0.00040);
    this.applyMood("day");
  }

  private makeSkyMaterial(withClouds: boolean): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: this.skyUniforms,
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uZenith;
        uniform vec3 uHorizon;
        uniform vec3 uGround;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform vec3 uCloudTint;
        uniform float uCloudOpacity;
        uniform float uSunPower;
        uniform float uStarAmount;
        uniform float uTime;
        varying vec3 vDir;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }
        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
            mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }
        float fbm(vec2 p) {
          float s = 0.0;
          float a = 0.5;
          mat2 m = mat2(0.8, 0.6, -0.6, 0.8);
          for (int i = 0; i < 4; i++) {
            s += a * vnoise(p);
            p = m * p * 2.03 + vec2(1.7, 9.2);
            a *= 0.5;
          }
          return s;
        }

        void main() {
          vec3 d = normalize(vDir);
          float h = clamp(d.y, 0.0, 1.0);
          vec3 sky = mix(uHorizon, uZenith, pow(h, 0.56));
          vec3 col = mix(uGround, sky, smoothstep(-0.08, 0.03, d.y));

          float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
          float halo = pow(sunDot, 9.0) * 0.28 * uSunPower;
          float disc = smoothstep(0.9990, 0.9996, sunDot) * 2.0 * uSunPower;
          col += uSunColor * (halo + disc);

          ${
            withClouds
              ? `
          if (d.y > 0.025) {
            vec2 uv = d.xz / (d.y + 0.16) * 1.45;
            vec2 drift = vec2(uTime * 0.018, uTime * 0.008);
            float n = fbm(uv + drift);
            float n2 = fbm(uv * 2.2 - drift * 0.7);
            float c = smoothstep(0.46, 0.78, n * 0.72 + n2 * 0.36);
            float fade = smoothstep(0.025, 0.22, d.y) * smoothstep(1.0, 0.35, h * 0.25);
            vec3 cLit = mix(uCloudTint * 0.82, uCloudTint + uSunColor * 0.22 * uSunPower, smoothstep(0.45, 0.88, n2 + sunDot * 0.35));
            col = mix(col, cLit, c * fade * uCloudOpacity);
          }
          if (uStarAmount > 0.01 && d.y > 0.08) {
            vec2 sp = floor(d.xz / (d.y + 0.25) * 180.0);
            float st = hash21(sp);
            float twinkle = step(0.9965, st) * smoothstep(0.08, 0.35, d.y) * (0.65 + 0.35 * sin(uTime * 2.0 + st * 90.0));
            col += vec3(0.85, 0.92, 1.0) * twinkle * uStarAmount;
          }`
              : ""
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
  }

  setupMaterial(mat: THREE.Material) {
    if (mat instanceof THREE.MeshStandardMaterial || mat instanceof THREE.MeshPhysicalMaterial) {
      this.csm.setupMaterial(mat);
    }
  }

  applyMood(mood: MoodId) {
    this.mood = mood;
    const fog = this.scene.fog as THREE.FogExp2;

    if (mood === "day") {
      // 长沙晴昼清透钴蓝天 + 白云 + 暖和西南午后阳光
      this.skyUniforms.uZenith.value.setHex(0x165bc4);
      this.skyUniforms.uHorizon.value.setHex(0xb4d8f8);
      this.skyUniforms.uGround.value.setHex(0x6c865e);
      this.skyUniforms.uCloudTint.value.setHex(0xffffff);
      this.skyUniforms.uCloudOpacity.value = 0.62;
      this.skyUniforms.uStarAmount.value = 0.0;
      this.sunDir.setFromSphericalCoords(1, THREE.MathUtils.degToRad(48), THREE.MathUtils.degToRad(-38));
      this.sunColor.setHex(0xfff1d8);
      this.skyUniforms.uSunColor.value.copy(this.sunColor);
      this.skyUniforms.uSunPower.value = 1.0;
      this.fogColor.setHex(0xbdd9f4);
      this.skyHorizon.setHex(0xb4d8f8);
      this.hemi.color.setHex(0x9acaff);
      this.hemi.groundColor.setHex(0x5f6b4c);
      this.hemi.intensity = 0.68;
      this.csm.lightIntensity = 2.4;
      fog.color.copy(this.fogColor);
      fog.density = 0.00038;
      this.renderer.toneMappingExposure = 0.94;
      this.pbr.setNightFactor(0.0);
      this.nightLights.forEach((n) => (n.light.intensity = 0));
    } else if (mood === "sunset") {
      // 黄金落日：暖金低角度斜光 × 蓝紫天顶 × 粉橙云霞
      this.skyUniforms.uZenith.value.setHex(0x283e7a);
      this.skyUniforms.uHorizon.value.setHex(0xf49d64);
      this.skyUniforms.uGround.value.setHex(0x4a3b30);
      this.skyUniforms.uCloudTint.value.setHex(0xffbe94);
      this.skyUniforms.uCloudOpacity.value = 0.72;
      this.skyUniforms.uStarAmount.value = 0.0;
      this.sunDir.setFromSphericalCoords(1, THREE.MathUtils.degToRad(76), THREE.MathUtils.degToRad(-58));
      this.sunColor.setHex(0xffa65e);
      this.skyUniforms.uSunColor.value.copy(this.sunColor);
      this.skyUniforms.uSunPower.value = 1.45;
      this.fogColor.setHex(0xd69a7c);
      this.skyHorizon.setHex(0xf2a06a);
      this.hemi.color.setHex(0xa8b4dc);
      this.hemi.groundColor.setHex(0x4a3a30);
      this.hemi.intensity = 0.56;
      this.csm.lightIntensity = 2.25;
      fog.color.copy(this.fogColor);
      fog.density = 0.00046;
      this.renderer.toneMappingExposure = 0.95;
      this.pbr.setNightFactor(0.55);
      this.nightLights.forEach((n) => (n.light.intensity = n.maxIntensity * 0.55));
    } else {
      // 暮蓝华灯：星点冷蓝夜空 + 城市微光地平线 + 克制暖金建筑与地标光影
      this.skyUniforms.uZenith.value.setHex(0x091632);
      this.skyUniforms.uHorizon.value.setHex(0x224070);
      this.skyUniforms.uGround.value.setHex(0x101c2b);
      this.skyUniforms.uCloudTint.value.setHex(0x2c4878);
      this.skyUniforms.uCloudOpacity.value = 0.36;
      this.skyUniforms.uStarAmount.value = 1.0;
      this.sunDir.setFromSphericalCoords(1, THREE.MathUtils.degToRad(92), THREE.MathUtils.degToRad(-62));
      this.sunColor.setHex(0x7ca6eb);
      this.skyUniforms.uSunColor.value.setHex(0x3e68b4);
      this.skyUniforms.uSunPower.value = 0.28;
      this.fogColor.setHex(0x162947);
      this.skyHorizon.setHex(0x223f6e);
      this.hemi.color.setHex(0x406db2);
      this.hemi.groundColor.setHex(0x1b2b3d);
      this.hemi.intensity = 0.68;
      this.csm.lightIntensity = 0.58;
      fog.color.copy(this.fogColor);
      fog.density = 0.00054;
      this.renderer.toneMappingExposure = 1.12;
      this.pbr.setNightFactor(1.0);
      this.nightLights.forEach((n) => (n.light.intensity = n.maxIntensity));
    }

    this.skyUniforms.uSunDir.value.copy(this.sunDir);
    this.csm.lightDirection.copy(this.sunDir).negate();
    for (const l of this.csm.lights) {
      l.color.copy(this.sunColor);
    }

    const prev = this.currentEnv;
    this.currentEnv = this.pmrem.fromScene(this.envScene, 0.04);
    this.scene.environment = this.currentEnv.texture;
    this.scene.environmentIntensity = mood === "night" ? 0.56 : mood === "sunset" ? 0.64 : 0.72;
    if (prev) prev.dispose();
  }

  update(dt: number) {
    this.skyUniforms.uTime.value += dt;
    this.csm.update();
  }

  dispose() {
    this.currentEnv?.dispose();
    this.envDomeGeo.dispose();
    this.envDomeMat.dispose();
    this.pmrem.dispose();
    this.csm.dispose();
  }
}
