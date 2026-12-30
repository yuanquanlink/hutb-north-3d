import * as THREE from "three";
import { CSM } from "three/examples/jsm/csm/CSM.js";
import { MoodId } from "../data/campusLayout";
import { PBRLibrary } from "../materials/pbrLibrary";
import { ATMO_UNIFORMS } from "./shaders";

export class SkyLighting {
  public skyMesh: THREE.Mesh;
  public csm: CSM;
  public hemi: THREE.HemisphereLight;
  public sunDir = new THREE.Vector3(-0.7, 0.22, -0.65).normalize();
  public sunColor = new THREE.Color(0xffb464);
  public fogColor = new THREE.Color(0xc59a7b);
  public skyHorizon = new THREE.Color(0xe9a36f);
  public mood: MoodId = "sunset";
  private pmrem: THREE.PMREMGenerator;
  private currentEnv: THREE.WebGLRenderTarget | null = null;
  private envScene = new THREE.Scene();
  private envDomeGeo: THREE.SphereGeometry;
  private envDomeMat: THREE.ShaderMaterial;
  private nightLights: Array<{ light: THREE.PointLight; maxIntensity: number }> = [];
  private skyUniforms: {
    uZenith: { value: THREE.Color };
    uMidSky: { value: THREE.Color };
    uHorizon: { value: THREE.Color };
    uGround: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uSunColor: { value: THREE.Color };
    uCloudLit: { value: THREE.Color };
    uCloudDark: { value: THREE.Color };
    uCloudOpacity: { value: number };
    uCloudCoverage: { value: number };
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

    this.skyUniforms = {
      uZenith: { value: new THREE.Color(0x1f3564) },
      uMidSky: { value: new THREE.Color(0x6d5f78) },
      uHorizon: { value: new THREE.Color(0xe6955e) },
      uGround: { value: new THREE.Color(0x3a3028) },
      uSunDir: { value: this.sunDir.clone() },
      uSunColor: { value: new THREE.Color(0xffb864) },
      uCloudLit: { value: new THREE.Color(0xffcf94) },
      uCloudDark: { value: new THREE.Color(0x524c60) },
      uCloudOpacity: { value: 0.78 },
      uCloudCoverage: { value: 0.52 },
      uSunPower: { value: 1.55 },
      uStarAmount: { value: 0.0 },
      uTime: { value: 0.0 },
    };

    const skyMat = this.makeSkyMaterial(true);
    this.skyMesh = new THREE.Mesh(new THREE.SphereGeometry(5600, 64, 32), skyMat);
    this.skyMesh.frustumCulled = false;
    this.scene.add(this.skyMesh);

    this.envDomeGeo = new THREE.SphereGeometry(60, 24, 16);
    this.envDomeMat = this.makeSkyMaterial(false);
    this.envScene.add(new THREE.Mesh(this.envDomeGeo, this.envDomeMat));

    // Restrained warm architectural & avenue accent lights (never blow out stone or blast blue hotspots!)
    const lightSpecs: Array<[number, number, number, number, number, number]> = [
      [0, 6.2, 0, 0xffaa62, 18, 38],           // 红绸雕塑水池柔和暖辉
      [-51, 3.8, 16, 0xffd6a0, 8.5, 22],       // 校训石柔和低角度暖洗光
      [-234, 5.2, 69, 0xffcb8c, 22, 34],       // 西大门校名石
      [263, 5.6, -8, 0xffcd94, 20, 34],        // 金梭湖汉白玉拱桥
      [0, 7.0, -52, 0xffc888, 16, 38],         // 图书馆中心大厅柔暖
      [-92, 5.0, 25, 0xffb362, 16, 30],        // 林荫道暖灯池
      [-132, 5.0, 36, 0xffb362, 16, 30],
      [-172, 5.0, 48, 0xffb362, 14, 28],
    ];
    for (const [lx, ly, lz, hex, intensity, dist] of lightSpecs) {
      const pl = new THREE.PointLight(hex, 0, dist, 1.85);
      pl.position.set(lx, ly, lz);
      this.scene.add(pl);
      this.nightLights.push({ light: pl, maxIntensity: intensity });
    }

    this.hemi = new THREE.HemisphereLight(0xaab8dc, 0x4e4234, 0.72);
    this.scene.add(this.hemi);

    // High-resolution 2-cascade CSM shadows
    this.csm = new CSM({
      maxFar: 540,
      cascades: 2,
      mode: "practical",
      parent: this.scene,
      shadowMapSize: 2048,
      lightDirection: this.sunDir.clone().negate(),
      camera: this.camera,
      lightIntensity: 2.25,
      lightNear: 1,
      lightFar: 1350,
    });
    this.csm.fade = true;
    for (const light of this.csm.lights) {
      light.shadow.bias = -0.00032;
      light.shadow.normalBias = 0.045;
    }

    // Native FogExp2 activates Three.js USE_FOG define; shaders.ts overrides #include <fog_fragment> with height-fog + Mie scatter
    this.scene.fog = new THREE.FogExp2(0xc49c7e, 0.00085);
    this.applyMood("sunset");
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
        uniform vec3 uMidSky;
        uniform vec3 uHorizon;
        uniform vec3 uGround;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform vec3 uCloudLit;
        uniform vec3 uCloudDark;
        uniform float uCloudOpacity;
        uniform float uCloudCoverage;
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
          mat2 m = mat2(0.80, 0.60, -0.60, 0.80);
          for (int i = 0; i < 5; i++) {
            s += a * vnoise(p);
            p = m * p * 2.04 + vec2(1.7, 9.2);
            a *= 0.5;
          }
          return s;
        }

        void main() {
          vec3 d = normalize(vDir);
          vec3 sDir = normalize(uSunDir);
          float h = clamp(d.y, 0.0, 1.0);
          float sunDot = max(dot(d, sDir), 0.0);

          // 3-stop Rayleigh sky gradient (horizon -> mid -> zenith)
          vec3 lowMix = mix(uHorizon, uMidSky, smoothstep(0.0, 0.28, h));
          vec3 sky = mix(lowMix, uZenith, smoothstep(0.18, 0.86, h));
          // Atmospheric warm horizon belt toward the sun azimuth (like 《临湘：未书篇》 33天!)
          float horizBand = exp(-abs(d.y) * 9.5);
          sky += uSunColor * horizBand * pow(sunDot, 2.2) * 0.42 * uSunPower;

          vec3 col = mix(uGround, sky, smoothstep(-0.06, 0.025, d.y));

          // Warm feathered golden Mie sun glow + subtle solar core (NO sterile blinding white dot!)
          float mieWide = pow(sunDot, 5.0) * 0.28 * uSunPower;
          float mieTight = pow(sunDot, 42.0) * 0.78 * uSunPower;
          float disc = smoothstep(0.9988, 0.99968, sunDot) * 2.1 * uSunPower;
          col += uSunColor * (mieWide + mieTight) + mix(uSunColor, vec3(1.0, 0.88, 0.66), 0.35) * disc;

          ${
            withClouds
              ? `
          if (d.y > 0.015) {
            // Dual-layer volumetric parallax clouds with golden underside lighting
            vec2 uv1 = d.xz / (d.y + 0.14) * 1.15;
            vec2 drift = vec2(uTime * 0.012, uTime * 0.005);
            float nA = fbm(uv1 + drift);
            float nB = fbm(uv1 * 2.35 - drift * 0.65);
            float shape = nA * 0.68 + nB * 0.36;
            float thresh = 1.0 - uCloudCoverage;
            float dens = smoothstep(thresh - 0.12, thresh + 0.24, shape);
            // Offset sample toward sun for cheap fake self-shadowing / silver-lining!
            vec2 sunStep = sDir.xz * 0.11;
            float nSun = fbm(uv1 + drift + sunStep) * 0.68 + fbm((uv1 + sunStep) * 2.35 - drift * 0.65) * 0.36;
            float litFactor = clamp((shape - nSun) * 3.8 + 0.52, 0.0, 1.0);
            float silver = pow(sunDot, 5.0) * (1.0 - dens * 0.65);
            vec3 cCol = mix(uCloudDark, uCloudLit, clamp(litFactor + silver * 0.55, 0.0, 1.25));
            cCol += uSunColor * silver * 0.45 * uSunPower;
            // Fade smoothly into distant horizon haze
            float fade = smoothstep(0.015, 0.16, d.y) * smoothstep(1.0, 0.25, h * 0.32);
            col = mix(col, cCol, dens * fade * uCloudOpacity);
          }
          if (uStarAmount > 0.01 && d.y > 0.06) {
            vec2 sp = floor(d.xz / (d.y + 0.22) * 210.0);
            float st = hash21(sp);
            float twinkle = step(0.9968, st) * smoothstep(0.06, 0.32, d.y) * (0.62 + 0.38 * sin(uTime * 1.9 + st * 90.0));
            col += vec3(0.86, 0.92, 1.0) * twinkle * uStarAmount;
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
      // 清透晴昼：钴蓝高天 + 柔和暖阳 + 轻薄远山青雾
      this.skyUniforms.uZenith.value.setHex(0x1654b8);
      this.skyUniforms.uMidSky.value.setHex(0x5b9ce6);
      this.skyUniforms.uHorizon.value.setHex(0xc4dff7);
      this.skyUniforms.uGround.value.setHex(0x5c7252);
      this.skyUniforms.uCloudLit.value.setHex(0xffffff);
      this.skyUniforms.uCloudDark.value.setHex(0xa8bdd2);
      this.skyUniforms.uCloudOpacity.value = 0.62;
      this.skyUniforms.uCloudCoverage.value = 0.48;
      this.skyUniforms.uStarAmount.value = 0.0;
      this.sunDir.setFromSphericalCoords(1, THREE.MathUtils.degToRad(50), THREE.MathUtils.degToRad(-42));
      this.sunColor.setHex(0xfff1d6);
      this.skyUniforms.uSunColor.value.copy(this.sunColor);
      this.skyUniforms.uSunPower.value = 1.0;
      this.fogColor.setHex(0xbdd5ec);
      this.skyHorizon.setHex(0xc4dff7);
      this.hemi.color.setHex(0x9ecaff);
      this.hemi.groundColor.setHex(0x5e684a);
      this.hemi.intensity = 0.72;
      this.csm.lightIntensity = 2.45;
      fog.color.copy(this.fogColor);
      fog.density = 0.00038;
      ATMO_UNIFORMS.uFogDensity.value = 0.00034;
      ATMO_UNIFORMS.uHeightFalloff.value = 0.012;
      ATMO_UNIFORMS.uFogSunStrength.value = 0.42;
      ATMO_UNIFORMS.uWetness.value = 0.0;
      this.renderer.toneMappingExposure = 0.96;
      this.pbr.setNightFactor(0.0);
      this.nightLights.forEach((n) => (n.light.intensity = 0));
    } else if (mood === "sunset") {
      // 雨后金辉（《临湘：未书篇》电影质感：琥珀金斜阳 × 冷靛紫影调 × 清透中景雾气）
      this.skyUniforms.uZenith.value.setHex(0x16284f);
      this.skyUniforms.uMidSky.value.setHex(0x5a506c);
      this.skyUniforms.uHorizon.value.setHex(0xe58c4e);
      this.skyUniforms.uGround.value.setHex(0x2e2a2c);
      this.skyUniforms.uCloudLit.value.setHex(0xffca84);
      this.skyUniforms.uCloudDark.value.setHex(0x3f435a);
      this.skyUniforms.uCloudOpacity.value = 0.78;
      this.skyUniforms.uCloudCoverage.value = 0.52;
      this.skyUniforms.uStarAmount.value = 0.0;
      this.sunDir.setFromSphericalCoords(1, THREE.MathUtils.degToRad(79.5), THREE.MathUtils.degToRad(96));
      this.sunColor.setHex(0xffad58);
      this.skyUniforms.uSunColor.value.copy(this.sunColor);
      this.skyUniforms.uSunPower.value = 1.65;
      this.fogColor.setHex(0xb88f7e);
      this.skyHorizon.setHex(0xe9985c);
      this.hemi.color.setHex(0x9fb8e8);
      this.hemi.groundColor.setHex(0x52463c);
      this.hemi.intensity = 0.92;
      this.csm.lightIntensity = 2.45;
      fog.color.copy(this.fogColor);
      fog.density = 0.00062;
      ATMO_UNIFORMS.uFogDensity.value = 0.00058;
      ATMO_UNIFORMS.uHeightFalloff.value = 0.015;
      ATMO_UNIFORMS.uFogSunStrength.value = 0.88;
      ATMO_UNIFORMS.uWetness.value = 0.86;
      this.renderer.toneMappingExposure = 0.98;
      this.pbr.setNightFactor(0.55);
      this.nightLights.forEach((n) => (n.light.intensity = n.maxIntensity * 0.78));
    } else {
      // 暮蓝华灯：柔和蓝调黄昏天际 + 可读树影花卉 + 零刺眼冷白光斑
      this.skyUniforms.uZenith.value.setHex(0x0b1a3a);
      this.skyUniforms.uMidSky.value.setHex(0x1d3866);
      this.skyUniforms.uHorizon.value.setHex(0x3a6094);
      this.skyUniforms.uGround.value.setHex(0x162436);
      this.skyUniforms.uCloudLit.value.setHex(0x4b6e9e);
      this.skyUniforms.uCloudDark.value.setHex(0x172848);
      this.skyUniforms.uCloudOpacity.value = 0.48;
      this.skyUniforms.uCloudCoverage.value = 0.46;
      this.skyUniforms.uStarAmount.value = 0.65;
      this.sunDir.setFromSphericalCoords(1, THREE.MathUtils.degToRad(68), THREE.MathUtils.degToRad(-55));
      this.sunColor.setHex(0x6d96d6);
      this.skyUniforms.uSunColor.value.setHex(0x446eb6);
      this.skyUniforms.uSunPower.value = 0.22;
      this.fogColor.setHex(0x1e385e);
      this.skyHorizon.setHex(0x365c90);
      this.hemi.color.setHex(0x6e96d4);
      this.hemi.groundColor.setHex(0x2c3c4e);
      this.hemi.intensity = 1.05;
      this.csm.lightIntensity = 0.16;
      fog.color.copy(this.fogColor);
      fog.density = 0.00055;
      ATMO_UNIFORMS.uFogDensity.value = 0.00050;
      ATMO_UNIFORMS.uHeightFalloff.value = 0.014;
      ATMO_UNIFORMS.uFogSunStrength.value = 0.08;
      ATMO_UNIFORMS.uWetness.value = 0.48;
      this.renderer.toneMappingExposure = 1.18;
      this.pbr.setNightFactor(0.95);
      this.nightLights.forEach((n) => (n.light.intensity = n.maxIntensity));
    }

    this.skyUniforms.uSunDir.value.copy(this.sunDir);
    ATMO_UNIFORMS.uSunDir.value.copy(this.sunDir);
    ATMO_UNIFORMS.uSunColor.value.copy(this.sunColor);
    ATMO_UNIFORMS.uFogColor.value.copy(this.fogColor);

    this.csm.lightDirection.copy(this.sunDir).negate();
    for (const l of this.csm.lights) {
      l.color.copy(this.sunColor);
    }

    const prev = this.currentEnv;
    this.currentEnv = this.pmrem.fromScene(this.envScene, 0.04);
    this.scene.environment = this.currentEnv.texture;
    this.scene.environmentIntensity = mood === "night" ? 0.56 : mood === "sunset" ? 0.68 : 0.74;
    if (prev) prev.dispose();
  }

  update(dt: number) {
    this.skyUniforms.uTime.value += dt;
    ATMO_UNIFORMS.uTime.value += dt;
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
