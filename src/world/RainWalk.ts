import * as THREE from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import type { MoodId } from "../data/campusLayout";
import { CampusAssetPack, extractMeshes } from "../core/gltfAssets";

/**
 * Rain-washed granite avenue plaza + authentic Blender-authored vintage double-lantern avenue lamps.
 * Puddles are organically masked with FBM noise (never a uniform mirror slab!), with animated concentric
 * raindrop ripples, damp darkened granite borders, and warm lantern pools reflecting off wet flagstones.
 */
export function rainWalk(scene: THREE.Scene, camera: THREE.Camera, assets: CampusAssetPack) {
  const avenue = new THREE.Group();
  avenue.position.set(-124, 0, 32);
  avenue.rotation.y = THREE.MathUtils.degToRad(16.5);
  scene.add(avenue);

  const film = new Reflector(new THREE.PlaneGeometry(196, 27.6, 48, 8), {
    textureWidth: 512,
    textureHeight: 288,
    multisample: 0,
    clipBias: 0.003,
  });
  film.rotation.x = -Math.PI / 2;
  film.position.set(-4, 0.155, 0);
  avenue.add(film);

  const renderMirror = film.onBeforeRender;
  film.onBeforeRender = function (...args) {
    if (args[2] === camera) renderMirror.apply(this, args);
  };

  const m = film.material as THREE.ShaderMaterial;
  m.uniforms.clockRain = { value: 0 };
  m.uniforms.uWetAmount = { value: 1.0 };
  m.transparent = true;
  m.depthWrite = false;
  m.polygonOffset = true;
  m.polygonOffsetFactor = -2;
  m.polygonOffsetUnits = -2;
  m.vertexShader = "varying vec2 paving;\n" + m.vertexShader.replace("vUv =", "paving = position.xy; vUv =");
  m.fragmentShader =
    `
    uniform float clockRain;
    uniform float uWetAmount;
    varying vec2 paving;
    float hash21(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*4321.45);}
    float noise2(vec2 p){
      vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),
                 mix(hash21(i+vec2(0,1)),hash21(i+1.),f.x),f.y);
    }
    float fbm2(vec2 p){
      float s=0., a=.5;
      for(int i=0;i<4;i++){ s+=a*noise2(p); p=p*2.05+vec2(3.1,7.4); a*=.5; }
      return s;
    }
  ` +
    m.fragmentShader.replace(
      /vec4 base = texture2DProj[^;]+;[^;]+;/,
      `
    vec2 p = paving;
    vec2 tile = p / vec2(2.2, 1.45);
    vec2 edge = 0.5 - abs(fract(tile) - 0.5);
    vec2 aa = max(fwidth(tile), vec2(0.001));
    vec2 joint = smoothstep(vec2(0.004) - aa, vec2(0.004) + aa, edge);
    float seam = mix(1.0, joint.x * joint.y, 1.0 - smoothstep(0.03, 0.18, length(aa)));

    // Soft feathered organic puddles with darkened damp halos (ZERO hard chrome cutouts!)
    float f = fbm2(p * 0.22 + vec2(1.2, 4.7));
    float fDetail = noise2(p * 1.35);
    float rawWet = f * 0.76 + fDetail * 0.24;
    float damp = smoothstep(0.24, 0.50, rawWet) * uWetAmount;
    float pool = smoothstep(0.36, 0.58, rawWet) * uWetAmount;

    float sideFade = 1.0 - smoothstep(10.0, 13.6, abs(p.y));
    float endFade = 1.0 - smoothstep(74.0, 95.0, abs(p.x));
    pool *= sideFade * endFade;
    damp *= (0.45 + 0.55 * sideFade) * endFade;

    vec2 uv = vUv.xy / vUv.w;
    vec2 cell = floor(p * 1.35);
    float seed = hash21(cell);
    vec2 delta = fract(p * 1.35) - 0.30 - 0.40 * vec2(seed, hash21(cell + 19.3));
    float age = fract(clockRain * 0.68 + seed * 17.0);
    float radius = length(delta);
    float front = radius - age * 0.29;
    float wave = sin(front * 145.0) * exp(-860.0 * front * front) * (1.0 - age) * pool;
    uv += delta / (radius + 0.001) * wave * 0.008 * (1.0 - smoothstep(0.012, 0.045, length(aa)));

    float micro = (noise2(p * 14.0) - 0.5) * mix(0.020, 0.003, pool) + (noise2(p * 4.2) - 0.5) * mix(0.014, 0.004, pool);
    uv += vec2(micro * 0.45, micro);
    vec3 r = texture2D(tDiffuse, clamp(uv, 0.001, 0.999)).rgb;
    vec3 rBlur = (r * 2.0 + texture2D(tDiffuse, clamp(uv + vec2(0.0, 0.005), 0.001, 0.999)).rgb + texture2D(tDiffuse, clamp(uv - vec2(0.0, 0.005), 0.001, 0.999)).rgb) * 0.25;
    vec3 refl = mix(rBlur, r, smoothstep(0.15, 0.85, pool));

    float tileHash = hash21(floor(tile));
    vec3 baseStone = vec3(0.045, 0.046, 0.055) * (0.72 + 0.36 * tileHash) * (0.78 + 0.22 * noise2(p * 2.4)) * seam;
    baseStone *= mix(1.0, 0.52, damp);
    vec2 lampLocal = vec2(mod(p.x + 9.0, 18.0) - 9.0, abs(p.y) - 10.2);
    float lampPool = exp(-0.12 * dot(lampLocal, lampLocal));
    baseStone += vec3(0.16, 0.078, 0.022) * lampPool * seam * (0.48 + 0.52 * damp);

    float shine = (0.08 * damp + 0.62 * pool) * seam;
    float alpha = (0.20 * damp + 0.62 * pool) * (0.85 + 0.15 * seam);
    gl_FragColor = vec4(baseStone + min(refl, vec3(4.2)) * shine, clamp(alpha, 0.0, 0.84));
  `
    );

  // Place Blender-authored ornate double-lantern avenue lamps via InstancedMesh!
  const lampParts = extractMeshes(assets.lampDouble);
  const lampGlowMats: THREE.MeshStandardMaterial[] = [];
  const count = 20;
  for (const part of lampParts) {
    const isGlow = part.name.includes("LanternGlow") || part.material.name.includes("WarmLantern");
    const mat = isGlow
      ? new THREE.MeshStandardMaterial({
          color: 0xfff0cc,
          emissive: 0xffaa48,
          emissiveIntensity: 3.8,
          roughness: 0.16,
        })
      : new THREE.MeshStandardMaterial({
          color: 0x1c1a18,
          metalness: 0.78,
          roughness: 0.36,
        });
    if (isGlow) lampGlowMats.push(mat);
    const inst = new THREE.InstancedMesh(part.geometry, mat, count);
    inst.castShadow = !isGlow;
    inst.receiveShadow = true;
    const dm = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      dm.position.set(-81 + 18 * Math.floor(i / 2), 0.10, side * 10.2);
      dm.rotation.set(0, side < 0 ? 0 : Math.PI, 0);
      dm.scale.setScalar(1.0);
      dm.updateMatrix();
      inst.setMatrixAt(i, dm.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    avenue.add(inst);
  }

  return {
    update(dt: number) {
      m.uniforms.clockRain.value += dt;
    },
    mood(id: MoodId) {
      film.visible = id === "sunset" || id === "night";
      m.uniforms.uWetAmount.value = id === "sunset" ? 1.0 : id === "night" ? 0.58 : 0.0;
      const emit = id === "day" ? 0.08 : id === "sunset" ? 4.2 : 5.2;
      for (const gm of lampGlowMats) gm.emissiveIntensity = emit;
    },
    dispose() {
      film.dispose();
    },
  };
}
