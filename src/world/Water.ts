import * as THREE from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { SAT_META } from "../data/campusLayout";
import { PBRLibrary } from "../materials/pbrLibrary";
import { CampusAssetPack, extractMeshes } from "../core/gltfAssets";
import { patchAerialFogAndGrime } from "../core/shaders";

export class CampusWater {
  public group = new THREE.Group();
  private uniforms: {
    uTime: { value: number };
    uSunDir: { value: THREE.Vector3 };
    uSunColor: { value: THREE.Color };
    uSkyColor: { value: THREE.Color };
    uDeepColor: { value: THREE.Color };
    uShallowColor: { value: THREE.Color };
    uNormalMap: { value: THREE.Texture };
  };
  private reflectors: Array<{ mesh: Reflector; center: THREE.Vector3; maxDist: number }> = [];

  constructor(
    scene: THREE.Scene,
    pbr: PBRLibrary,
    assets: CampusAssetPack,
    setupCSM: (m: THREE.Material) => void
  ) {
    this.group.name = "WaterAndBridges";
    this.uniforms = {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(-0.7, 0.22, -0.65).normalize() },
      uSunColor: { value: new THREE.Color(0xffb464) },
      uSkyColor: { value: new THREE.Color(0xec9c64) },
      uDeepColor: { value: new THREE.Color(0x0c1e1d) },
      uShallowColor: { value: new THREE.Color(0x1f3b32) },
      uNormalMap: { value: pbr.waterNormal },
    };

    // Photorealistic multi-octave reflective water overlay (inspired by 《临湘：未书篇》 33天 & 44天!)
    const overlayMat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform vec3 uSkyColor;
        uniform vec3 uDeepColor;
        uniform vec3 uShallowColor;
        uniform sampler2D uNormalMap;
        varying vec3 vWorldPos;

        void main() {
          vec2 p = vWorldPos.xz;
          // 4-octave counter-drifting capillary ripples + wind streaks
          vec3 n1 = texture2D(uNormalMap, p * 0.042 + vec2(uTime * 0.028, uTime * 0.019)).xyz * 2.0 - 1.0;
          vec3 n2 = texture2D(uNormalMap, p * 0.089 - vec2(uTime * 0.022, -uTime * 0.031)).xyz * 2.0 - 1.0;
          vec3 n3 = texture2D(uNormalMap, p * 0.21 + vec2(-uTime * 0.045, uTime * 0.036)).xyz * 2.0 - 1.0;
          vec3 N = normalize(vec3((n1.x * 0.5 + n2.x * 0.35 + n3.x * 0.25) * 0.24, 1.0, (n1.y * 0.5 + n2.y * 0.35 + n3.y * 0.25) * 0.24));

          vec3 V = normalize(cameraPosition - vWorldPos);
          vec3 L = normalize(uSunDir);
          float ndv = clamp(dot(N, V), 0.0, 1.0);
          float fresnel = 0.04 + 0.96 * pow(1.0 - ndv, 4.2);

          // Blazing shimmering sunset glitter path across rippled lake troughs!
          vec3 H = normalize(L + V);
          float specTight = pow(max(dot(N, H), 0.0), 340.0) * 3.6;
          float specBroad = pow(max(dot(N, H), 0.0), 38.0) * 0.36;

          vec3 body = mix(uDeepColor, uShallowColor, clamp(0.32 + 0.26 * n1.x + 0.14 * n2.y, 0.0, 1.0));
          vec3 skyRefl = mix(uSkyColor * 0.65, uSunColor * 0.95, pow(max(dot(reflect(-V, N), L), 0.0), 4.0) * 0.5);
          vec3 col = mix(body, skyRefl, fresnel * 0.52) + uSunColor * (specTight + specBroad);

          // Keep Fresnel alpha transparent enough at oblique angles so planar Reflector shines through clearly!
          float alpha = mix(0.62, 0.24, fresnel);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    // 1. Central circular red-wave sculpture mirror pond (0, 0), r=19.51m
    const pondRefl = new Reflector(new THREE.CircleGeometry(SAT_META.pondRadius + 0.2, 56), {
      clipBias: 0.003,
      textureWidth: 384,
      textureHeight: 384,
      color: 0x8ea09a,
    });
    pondRefl.rotation.x = -Math.PI / 2;
    pondRefl.position.set(0, -0.06, 0);
    this.group.add(pondRefl);
    this.reflectors.push({ mesh: pondRefl, center: new THREE.Vector3(0, 0, 0), maxDist: 360 });

    const pondTopGeo = new THREE.CircleGeometry(SAT_META.pondRadius + 0.22, 56);
    pondTopGeo.rotateX(-Math.PI / 2);
    const pondTop = new THREE.Mesh(pondTopGeo, overlayMat);
    pondTop.position.set(0, -0.02, 0);
    this.group.add(pondTop);

    // Granite pond rim coping
    const rimGeo = new THREE.TorusGeometry(SAT_META.pondRadius + 0.42, 0.64, 12, 72);
    rimGeo.rotateX(Math.PI / 2);
    setupCSM(pbr.granite);
    const rim = new THREE.Mesh(rimGeo, pbr.granite);
    rim.position.y = 0.08;
    rim.receiveShadow = true;
    rim.castShadow = true;
    this.group.add(rim);

    // 2. Jinshuo Lake (organic S-curved reflective lake)
    const lakePts: [number, number][] = [
      [252, -110], [274, -108], [286, -68], [278, -24], [294, 14],
      [288, 56], [270, 82], [246, 78], [238, 36], [248, -10], [242, -58],
    ];
    const lakeShape = new THREE.Shape();
    lakeShape.moveTo(lakePts[0][0], -lakePts[0][1]);
    for (let i = 1; i < lakePts.length; i++) lakeShape.lineTo(lakePts[i][0], -lakePts[i][1]);
    lakeShape.closePath();

    const lakeRefl = new Reflector(new THREE.ShapeGeometry(lakeShape, 24), {
      clipBias: 0.003,
      textureWidth: 384,
      textureHeight: 384,
      color: 0x7b8f88,
    });
    lakeRefl.rotation.x = -Math.PI / 2;
    lakeRefl.position.y = -0.20;
    this.group.add(lakeRefl);
    this.reflectors.push({ mesh: lakeRefl, center: new THREE.Vector3(263, 0, -10), maxDist: 420 });

    const lakeTopGeo = new THREE.ShapeGeometry(lakeShape, 24);
    lakeTopGeo.rotateX(-Math.PI / 2);
    const lakeTop = new THREE.Mesh(lakeTopGeo, overlayMat);
    lakeTop.position.y = -0.15;
    this.group.add(lakeTop);

    // Blender-authored ornate white Chinese marble arch bridge (matching jinshuo.jpg!)
    const archBridge = assets.jinshuoBridge.scene.clone();
    archBridge.position.set(263, 0, -8);
    archBridge.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        if (o.material instanceof THREE.MeshStandardMaterial) {
          patchAerialFogAndGrime(o.material, { grimeHeight: 1.5, grimeStrength: 0.25, key: "jb" });
          setupCSM(o.material);
        }
      }
    });
    this.group.add(archBridge);

    // Blender-authored north timber plank walkway bridge!
    const northBridge = assets.timberBridge.scene.clone();
    northBridge.position.set(260, -0.12, -62);
    northBridge.rotation.y = THREE.MathUtils.degToRad(-8);
    northBridge.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        if (o.material instanceof THREE.MeshStandardMaterial) {
          patchAerialFogAndGrime(o.material, { grimeHeight: 1.1, grimeStrength: 0.25, key: "tb" });
          setupCSM(o.material);
        }
      }
    });
    this.group.add(northBridge);

    // Grassy central island & wooden boardwalk terrace on right bank
    const islandGeo = new THREE.CylinderGeometry(8.5, 11.4, 0.78, 24);
    islandGeo.scale(1.1, 1, 2.2);
    const island = new THREE.Mesh(islandGeo, pbr.grass);
    island.position.set(279, -0.05, -46);
    island.receiveShadow = true;
    this.group.add(island);

    // Right-bank planked boardwalk terrace with timber posts & railings!
    const deckR = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.35, 30), pbr.woodDeck);
    deckR.position.set(284, 0.24, 18);
    deckR.castShadow = true;
    deckR.receiveShadow = true;
    this.group.add(deckR);
    const railMat = new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.84 });
    const deckRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 30), railMat);
    deckRail.position.set(279.0, 1.15, 18);
    this.group.add(deckRail);
    for (let pz = 3; pz <= 33; pz += 3.0) {
      const rp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.95, 0.14), railMat);
      rp.position.set(279.0, 0.72, pz);
      this.group.add(rp);
    }

    // Mossy lakeside boulders via Blender boulder_bank.glb InstancedMesh!
    const bParts = extractMeshes(assets.boulderBank);
    if (bParts.length) {
      const rockMat = new THREE.MeshStandardMaterial({ color: 0x565952, roughness: 0.90 });
      patchAerialFogAndGrime(rockMat, { grimeHeight: 0.9, grimeStrength: 0.36, key: "rk" });
      setupCSM(rockMat);
      const bankSpots: Array<[number, number, number, number]> = [
        [244, -10, 0.1, 1.35], [248, -32, 0.0, 1.1], [278, -6, 0.05, 1.25],
        [283, 36, 0.0, 1.15], [250, 26, -0.05, 1.05], [268, 72, 0.0, 1.3],
        [248, -76, 0.0, 1.2], [280, -70, 0.0, 1.0],
        // Pond bank edge accents
        [-19.2, -4, 0.02, 0.55], [18.9, 6, 0.02, 0.58], [2, 19.6, 0.0, 0.45],
      ];
      const dm = new THREE.Object3D();
      for (const bp of bParts) {
        const ri = new THREE.InstancedMesh(bp.geometry, rockMat, bankSpots.length);
        ri.castShadow = true;
        ri.receiveShadow = true;
        bankSpots.forEach(([x, z, y, s], i) => {
          dm.position.set(x, y, z);
          dm.rotation.set(0, (i * 2.1) % (Math.PI * 2), 0);
          dm.scale.setScalar(s);
          dm.updateMatrix();
          ri.setMatrixAt(i, dm.matrix);
        });
        ri.instanceMatrix.needsUpdate = true;
        this.group.add(ri);
      }
    }

    // Seeded Poisson-like natural shoreline lilypad clusters (ZERO ruler-straight dotted line!)
    let lseed = 404991;
    const lrand = () => { lseed = (lseed * 1664525 + 1013904223) >>> 0; return lseed / 4294967296; };
    const padGeo = new THREE.PlaneGeometry(1.42, 1.42);
    padGeo.rotateX(-Math.PI / 2);
    const pads = new THREE.InstancedMesh(padGeo, pbr.lotusLeaf, 96);
    const lotusGeo = new THREE.CircleGeometry(0.17, 7);
    lotusGeo.rotateX(-Math.PI / 2);
    const lotusMat = new THREE.MeshStandardMaterial({ color: 0xe69cb2, roughness: 0.65 });
    const lotus = new THREE.InstancedMesh(lotusGeo, lotusMat, 18);
    const dm = new THREE.Object3D();
    const clusters: Array<[number, number]> = [
      [252, 12], [250, 26], [274, -22], [254, -38], [278, 34], [250, -68],
    ];
    let li = 0;
    for (let i = 0; i < 96; i++) {
      const [czx, czz] = clusters[i % clusters.length];
      const ang = lrand() * Math.PI * 2;
      const rad = Math.sqrt(lrand()) * 6.8;
      const px = czx + Math.cos(ang) * rad;
      const pz = czz + Math.sin(ang) * rad * 1.3;
      const sc = 0.48 + lrand() * 0.72;
      dm.position.set(px, -0.11, pz);
      dm.rotation.set(0, lrand() * Math.PI * 2, 0);
      dm.scale.set(sc, 1, sc);
      dm.updateMatrix();
      pads.setMatrixAt(i, dm.matrix);
      if (i % 5 === 0 && li < 18) {
        dm.position.set(px + (lrand() - 0.5) * 0.5, -0.09, pz + (lrand() - 0.5) * 0.5);
        dm.scale.setScalar(0.8 + lrand() * 0.4);
        dm.updateMatrix();
        lotus.setMatrixAt(li++, dm.matrix);
      }
    }
    pads.instanceMatrix.needsUpdate = true;
    lotus.instanceMatrix.needsUpdate = true;
    this.group.add(pads, lotus);

    // 3. Dongjiatang Lake (aligned with 2026 Google sat18: x≈305, z≈164)
    const djtPts: [number, number][] = [
      [252, 134], [286, 118], [332, 122], [362, 144], [364, 178],
      [340, 206], [296, 212], [260, 198], [246, 168],
    ];
    const djtShape = new THREE.Shape();
    djtShape.moveTo(djtPts[0][0], -djtPts[0][1]);
    for (let i = 1; i < djtPts.length; i++) djtShape.lineTo(djtPts[i][0], -djtPts[i][1]);
    djtShape.closePath();

    const djtBedGeo = new THREE.ShapeGeometry(djtShape, 20);
    djtBedGeo.rotateX(-Math.PI / 2);
    this.group.add(new THREE.Mesh(djtBedGeo, new THREE.MeshStandardMaterial({ color: 0x0f241f, roughness: 0.96 })));
    this.group.children[this.group.children.length - 1].position.y = -0.65;

    const djtTopGeo = new THREE.ShapeGeometry(djtShape, 20);
    djtTopGeo.rotateX(-Math.PI / 2);
    const djt = new THREE.Mesh(djtTopGeo, overlayMat);
    djt.position.y = -0.18;
    this.group.add(djt);

    scene.add(this.group);
  }

  setMood(sunDir: THREE.Vector3, sunColor: THREE.Color, skyColor: THREE.Color, mood: "day" | "sunset" | "night") {
    this.uniforms.uSunDir.value.copy(sunDir);
    this.uniforms.uSunColor.value.copy(sunColor);
    this.uniforms.uSkyColor.value.copy(skyColor);
    if (mood === "day") {
      this.uniforms.uDeepColor.value.setHex(0x10322b);
      this.uniforms.uShallowColor.value.setHex(0x275443);
    } else if (mood === "sunset") {
      this.uniforms.uDeepColor.value.setHex(0x0c1c1b);
      this.uniforms.uShallowColor.value.setHex(0x29332b);
    } else {
      this.uniforms.uDeepColor.value.setHex(0x060e19);
      this.uniforms.uShallowColor.value.setHex(0x0f2035);
    }
  }

  update(dt: number, cameraPos?: THREE.Vector3) {
    this.uniforms.uTime.value += dt;
    if (cameraPos) {
      for (const r of this.reflectors) {
        r.mesh.visible = cameraPos.distanceTo(r.center) < r.maxDist;
      }
    }
  }
}
