import * as THREE from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { SAT_META } from "../data/campusLayout";
import { PBRLibrary } from "../materials/pbrLibrary";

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

  constructor(scene: THREE.Scene, pbr: PBRLibrary, setupCSM: (m: THREE.Material) => void) {
    this.group.name = "WaterAndBridges";
    this.uniforms = {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.55, 0.62, 0.56).normalize() },
      uSunColor: { value: new THREE.Color(0xfff1d6) },
      uSkyColor: { value: new THREE.Color(0xaed3f5) },
      uDeepColor: { value: new THREE.Color(0x13382c) },
      uShallowColor: { value: new THREE.Color(0x2d5e48) },
      uNormalMap: { value: pbr.waterNormal },
    };

    // 半透明动态波纹 + 菲涅耳着色层，叠在实时平面 Reflector 之上 → 真实倒影红绸雕塑、拱桥与蓝天！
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
          vec2 p = vWorldPos.xz * 0.05;
          vec3 n1 = texture2D(uNormalMap, p + vec2(uTime * 0.036, uTime * 0.025)).xyz * 2.0 - 1.0;
          vec3 n2 = texture2D(uNormalMap, p * 1.9 - vec2(uTime * 0.028, -uTime * 0.042)).xyz * 2.0 - 1.0;
          vec3 N = normalize(vec3((n1.x + n2.x) * 0.14, 1.0, (n1.y + n2.y) * 0.14));
          vec3 V = normalize(cameraPosition - vWorldPos);
          float ndv = clamp(dot(N, V), 0.0, 1.0);
          float fresnel = pow(1.0 - ndv, 2.8);

          vec3 H = normalize(uSunDir + V);
          float spec = pow(max(dot(N, H), 0.0), 220.0) * 1.35;

          vec3 body = mix(uDeepColor, uShallowColor, 0.35 + 0.2 * n1.x);
          vec3 col = mix(body, uSkyColor * 0.85, fresnel * 0.45) + uSunColor * spec;
          // 适度透明使下方 Reflector 镜面倒影清晰透出（如实拍金梭湖满月倒影与红绸倒影）
          float alpha = mix(0.54, 0.30, fresnel);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    // 1. 中央圆形红绸雕塑镜面水池 (0, 0), r=19.2m（384px + 距离门控保证高帧率与清晰倒影）
    const pondReflGeo = new THREE.CircleGeometry(SAT_META.pondRadius + 0.2, 48);
    const pondRefl = new Reflector(pondReflGeo, {
      clipBias: 0.003,
      textureWidth: 384,
      textureHeight: 384,
      color: 0x7c8e86,
    });
    pondRefl.rotation.x = -Math.PI / 2;
    pondRefl.position.set(0, -0.05, 0);
    this.group.add(pondRefl);
    this.reflectors.push({ mesh: pondRefl, center: new THREE.Vector3(0, 0, 0), maxDist: 330 });

    const pondTopGeo = new THREE.CircleGeometry(SAT_META.pondRadius + 0.25, 48);
    pondTopGeo.rotateX(-Math.PI / 2);
    const pondTop = new THREE.Mesh(pondTopGeo, overlayMat);
    pondTop.position.set(0, -0.02, 0);
    this.group.add(pondTop);

    // 水池花岗岩环形驳岸
    const rimGeo = new THREE.TorusGeometry(SAT_META.pondRadius + 0.4, 0.62, 10, 64);
    rimGeo.rotateX(Math.PI / 2);
    setupCSM(pbr.granite);
    const rim = new THREE.Mesh(rimGeo, pbr.granite);
    rim.position.y = 0.08;
    rim.receiveShadow = true;
    rim.castShadow = true;
    this.group.add(rim);

    // 2. 金梭湖（有机弯湖 + 真实汉白玉拱桥满月倒影）
    const lakePts: [number, number][] = [
      [252, -108], [272, -106], [284, -68], [276, -24], [292, 14],
      [286, 56], [268, 80], [246, 76], [238, 36], [248, -10], [242, -58],
    ];
    const lakeShape = new THREE.Shape();
    lakeShape.moveTo(lakePts[0][0], -lakePts[0][1]);
    for (let i = 1; i < lakePts.length; i++) lakeShape.lineTo(lakePts[i][0], -lakePts[i][1]);
    lakeShape.closePath();

    const lakeRefl = new Reflector(new THREE.ShapeGeometry(lakeShape, 24), {
      clipBias: 0.003,
      textureWidth: 384,
      textureHeight: 384,
      color: 0x6f857b,
    });
    lakeRefl.rotation.x = -Math.PI / 2;
    lakeRefl.position.y = -0.19;
    this.group.add(lakeRefl);
    this.reflectors.push({ mesh: lakeRefl, center: new THREE.Vector3(263, 0, -10), maxDist: 390 });

    const lakeTopGeo = new THREE.ShapeGeometry(lakeShape, 24);
    lakeTopGeo.rotateX(-Math.PI / 2);
    const lakeTop = new THREE.Mesh(lakeTopGeo, overlayMat);
    lakeTop.position.y = -0.15;
    this.group.add(lakeTop);

    // 金梭湖汉白玉单孔拱桥 + 湖心草坡小岛 + 右侧亲水木平台（对齐 jinshuo.jpg）
    this.buildArchBridge(pbr, setupCSM, 263, -8, 42, 4.4);

    // 湖心柔和绿色小半岛（自然缓冲白宿舍与湖水）
    const islandGeo = new THREE.CylinderGeometry(8.5, 11.2, 0.72, 20);
    islandGeo.scale(1.1, 1, 2.2);
    const island = new THREE.Mesh(islandGeo, pbr.grass);
    island.position.set(279, -0.05, -46);
    island.receiveShadow = true;
    this.group.add(island);

    // 右侧滨水折线木质观景平台
    const deckR = new THREE.Mesh(new THREE.BoxGeometry(10, 0.35, 28), pbr.woodDeck);
    deckR.position.set(283, 0.25, 18);
    deckR.castShadow = true;
    deckR.receiveShadow = true;
    this.group.add(deckR);

    // 南端木质亲水栈道
    const dock = new THREE.Mesh(new THREE.BoxGeometry(36, 0.35, 3.8), pbr.woodDeck);
    dock.position.set(264, 0.42, 44);
    dock.castShadow = true;
    dock.receiveShadow = true;
    this.group.add(dock);
    for (const s of [-1.75, 1.75]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(36, 0.85, 0.16), pbr.woodDeck);
      rail.position.set(264, 1.0, 44 + s);
      this.group.add(rail);
    }

    // 真实 Alpha 镂空荷叶纹理（告别卡通 Pac-Man 圆饼！）+ 粉红荷花
    const padGeo = new THREE.PlaneGeometry(1.55, 1.55);
    padGeo.rotateX(-Math.PI / 2);
    const pads = new THREE.InstancedMesh(padGeo, pbr.lotusLeaf, 145);
    const lotusGeo = new THREE.ConeGeometry(0.28, 0.36, 7);
    lotusGeo.rotateX(Math.PI);
    const lotusMat = new THREE.MeshStandardMaterial({ color: 0xec8ea6, roughness: 0.55 });
    const lotus = new THREE.InstancedMesh(lotusGeo, lotusMat, 36);
    const dm = new THREE.Object3D();
    let li = 0;
    for (let i = 0; i < 145; i++) {
      const pz = -88 + ((i * 37) % 146);
      const cx = 263 + Math.sin(pz * 0.025) * 12;
      const px = cx - 12 + ((i * 53) % 24);
      const sc = 0.58 + ((i * 19) % 10) * 0.095;
      dm.position.set(px, -0.10, pz);
      dm.rotation.set(0, (i * 1.7) % (Math.PI * 2), 0);
      dm.scale.set(sc, 1, sc);
      dm.updateMatrix();
      pads.setMatrixAt(i, dm.matrix);
      if (i % 4 === 0 && li < 36) {
        dm.position.set(px + 0.25, 0.06, pz + 0.15);
        dm.scale.setScalar(0.8 + (i % 3) * 0.18);
        dm.updateMatrix();
        lotus.setMatrixAt(li++, dm.matrix);
      }
    }
    pads.instanceMatrix.needsUpdate = true;
    lotus.instanceMatrix.needsUpdate = true;
    this.group.add(pads, lotus);

    // 3. 董家塘（有机自然湖岸多边形，深度分离消除高空扇形 Z-fighting！）
    const djtPts: [number, number][] = [
      [234, 152], [258, 128], [296, 122], [332, 134], [344, 162],
      [338, 192], [312, 212], [274, 214], [240, 198], [228, 174],
    ];
    const djtShape = new THREE.Shape();
    djtShape.moveTo(djtPts[0][0], -djtPts[0][1]);
    for (let i = 1; i < djtPts.length; i++) djtShape.lineTo(djtPts[i][0], -djtPts[i][1]);
    djtShape.closePath();

    const djtBedGeo = new THREE.ShapeGeometry(djtShape, 20);
    djtBedGeo.rotateX(-Math.PI / 2);
    const djtBed = new THREE.Mesh(djtBedGeo, new THREE.MeshStandardMaterial({ color: 0x153528, roughness: 0.96 }));
    djtBed.position.y = -0.62;
    this.group.add(djtBed);

    const djtTopGeo = new THREE.ShapeGeometry(djtShape, 20);
    djtTopGeo.rotateX(-Math.PI / 2);
    const djt = new THREE.Mesh(djtTopGeo, overlayMat);
    djt.position.y = -0.18;
    this.group.add(djt);

    scene.add(this.group);
  }

  private buildArchBridge(pbr: PBRLibrary, setupCSM: (m: THREE.Material) => void, cx: number, cz: number, span: number, width: number) {
    const br = new THREE.Group();
    br.position.set(cx, 0, cz);
    setupCSM(pbr.archMarble);

    const shape = new THREE.Shape();
    const hs = span * 0.5;
    shape.moveTo(-hs, -0.6);
    shape.lineTo(-hs, 1.15);
    shape.quadraticCurveTo(0, 8.6, hs, 1.15);
    shape.lineTo(hs, -0.6);
    shape.lineTo(hs - 2.6, -0.6);
    shape.quadraticCurveTo(0, 6.5, -(hs - 2.6), -0.6);
    shape.closePath();

    const deckGeo = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.08, bevelSegments: 2 });
    deckGeo.translate(0, 0, -width * 0.5);
    const deck = new THREE.Mesh(deckGeo, pbr.archMarble);
    deck.castShadow = true;
    deck.receiveShadow = true;
    br.add(deck);

    for (const s of [-width * 0.5 + 0.18, width * 0.5 - 0.18]) {
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(-hs, 2.15, s),
        new THREE.Vector3(0, 9.5, s),
        new THREE.Vector3(hs, 2.15, s)
      );
      const rail = new THREE.Mesh(new THREE.TubeGeometry(curve, 28, 0.20, 6, false), pbr.archMarble);
      rail.castShadow = true;
      br.add(rail);
      for (let i = 0; i <= 20; i++) {
        const pt = curve.getPoint(i / 20);
        const isMain = i % 5 === 0;
        const post = new THREE.Mesh(
          new THREE.BoxGeometry(isMain ? 0.36 : 0.18, isMain ? 1.25 : 0.96, isMain ? 0.36 : 0.18),
          pbr.archMarble
        );
        post.position.set(pt.x, pt.y - (isMain ? 0.42 : 0.48), s);
        post.castShadow = isMain;
        br.add(post);
      }
    }
    // 两端桥头踏步墩台
    for (const side of [-1, 1]) {
      const abut = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.8, width + 1.0), pbr.granite);
      abut.position.set(side * (hs + 1.2), 0.25, 0);
      abut.receiveShadow = true;
      br.add(abut);
    }
    this.group.add(br);
  }

  setMood(sunDir: THREE.Vector3, sunColor: THREE.Color, skyColor: THREE.Color, mood: "day" | "sunset" | "night") {
    this.uniforms.uSunDir.value.copy(sunDir);
    this.uniforms.uSunColor.value.copy(sunColor);
    this.uniforms.uSkyColor.value.copy(skyColor);
    if (mood === "day") {
      this.uniforms.uDeepColor.value.setHex(0x13382c);
      this.uniforms.uShallowColor.value.setHex(0x2d5e48);
    } else if (mood === "sunset") {
      this.uniforms.uDeepColor.value.setHex(0x1a2622);
      this.uniforms.uShallowColor.value.setHex(0x47493d);
    } else {
      this.uniforms.uDeepColor.value.setHex(0x081320);
      this.uniforms.uShallowColor.value.setHex(0x13263d);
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
