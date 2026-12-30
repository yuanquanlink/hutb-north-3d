import * as THREE from "three";

/**
 * Shared atmospheric uniforms updated every frame by SkyLighting.
 * Powers consistent exponential height-fog, Mie sun in-scattering,
 * foliage backlit subsurface translucency, and wind sway across all materials.
 */
export const ATMO_UNIFORMS = {
  uTime: { value: 0 },
  uSunDir: { value: new THREE.Vector3(-0.7, 0.22, -0.65).normalize() },
  uSunColor: { value: new THREE.Color(0xffb466) },
  uFogColor: { value: new THREE.Color(0xc29f85) },
  uFogDensity: { value: 0.00105 },
  uHeightFalloff: { value: 0.018 },
  uFogSunStrength: { value: 0.85 },
  uWindStrength: { value: 0.28 },
  uWetness: { value: 0.0 },
};

/**
 * Inject physically grounded height-based aerial perspective + directional Mie sun scatter
 * into any MeshStandardMaterial / MeshPhysicalMaterial (compatible with Three.js r175 + CSM).
 */
export function patchAerialFogAndGrime(
  mat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
  opts?: {
    grimeHeight?: number;
    grimeStrength?: number;
    macroBreakup?: boolean;
    key?: string;
  }
) {
  const grimeH = opts?.grimeHeight ?? 0;
  const grimeS = opts?.grimeStrength ?? 0;
  const macro = opts?.macroBreakup ?? false;
  const prevCompile = mat.onBeforeCompile;
  const key = opts?.key ?? `atmo_${grimeH}_${grimeS}_${macro ? 1 : 0}`;
  const prevKey = mat.customProgramCacheKey;

  mat.customProgramCacheKey = () => `${prevKey ? prevKey.call(mat) : ""}|${key}`;
  mat.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);

    shader.uniforms.uAtmoSunDir = ATMO_UNIFORMS.uSunDir;
    shader.uniforms.uAtmoSunColor = ATMO_UNIFORMS.uSunColor;
    shader.uniforms.uAtmoFogColor = ATMO_UNIFORMS.uFogColor;
    shader.uniforms.uAtmoFogDensity = ATMO_UNIFORMS.uFogDensity;
    shader.uniforms.uAtmoHeightFalloff = ATMO_UNIFORMS.uHeightFalloff;
    shader.uniforms.uAtmoSunStr = ATMO_UNIFORMS.uFogSunStrength;
    shader.uniforms.uWetness = ATMO_UNIFORMS.uWetness;

    if (!shader.vertexShader.includes("varying vec3 vAtmoWorldPos;")) {
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          `#include <common>
          varying vec3 vAtmoWorldPos;`
        )
        .replace(
          "#include <project_vertex>",
          `#include <project_vertex>
          vec4 atmoWp = vec4( transformed, 1.0 );
          #ifdef USE_INSTANCING
            atmoWp = instanceMatrix * atmoWp;
          #endif
          atmoWp = modelMatrix * atmoWp;
          vAtmoWorldPos = atmoWp.xyz;`
        );
    }

    if (!shader.fragmentShader.includes("varying vec3 vAtmoWorldPos;")) {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <common>",
        `#include <common>
        varying vec3 vAtmoWorldPos;
        uniform vec3 uAtmoSunDir;
        uniform vec3 uAtmoSunColor;
        uniform vec3 uAtmoFogColor;
        uniform float uAtmoFogDensity;
        uniform float uAtmoHeightFalloff;
        uniform float uAtmoSunStr;
        uniform float uWetness;
        float atmoHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
        float atmoNoise(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(atmoHash(i), atmoHash(i + vec2(1.0, 0.0)), f.x),
                     mix(atmoHash(i + vec2(0.0, 1.0)), atmoHash(i + vec2(1.0, 1.0)), f.x), f.y);
        }`
      );
    }

    if (grimeS > 0.001 && grimeH > 0.01) {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        {
          float gMask = 1.0 - smoothstep(0.0, ${grimeH.toFixed(2)}, max(0.0, vAtmoWorldPos.y));
          float streak = atmoNoise(vec2(vAtmoWorldPos.x * 0.22 + vAtmoWorldPos.z * 0.22, vAtmoWorldPos.y * 0.14));
          diffuseColor.rgb *= (1.0 - ${grimeS.toFixed(3)} * gMask * (0.65 + 0.55 * streak));
        }`
      );
    }

    if (macro) {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        {
          float mN = atmoNoise(vAtmoWorldPos.xz * 0.018);
          float mN2 = atmoNoise(vAtmoWorldPos.xz * 0.075);
          diffuseColor.rgb *= (0.86 + 0.22 * mN + 0.08 * mN2);
        }`
      );
    }

    // Subtle rain-dampness darkening & sheen on exterior ground/masonry when sunset/after-rain mood active
    if (grimeS > 0.001) {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, max(0.28, roughnessFactor * 0.72), uWetness * (1.0 - smoothstep(0.0, 4.0, max(0.0, vAtmoWorldPos.y))));`
      );
    }

    // Replace flat fog with warm height-dependent aerial perspective + Mie forward sun glow!
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <fog_fragment>",
      `#ifdef USE_FOG
        vec3 atmoToFrag = vAtmoWorldPos - cameraPosition;
        float atmoDist = length(atmoToFrag);
        vec3 atmoDir = atmoToFrag / max(atmoDist, 0.001);
        float avgH = max(0.0, 0.5 * (cameraPosition.y + vAtmoWorldPos.y));
        float hAtten = exp(-avgH * uAtmoHeightFalloff);
        float optical = atmoDist * uAtmoFogDensity * (0.38 + 0.92 * hAtten);
        float fAmt = 1.0 - exp(-optical * optical * 0.85 - optical * 0.52);
        fAmt = clamp(fAmt, 0.0, 0.94);
        float sunAlign = max(dot(atmoDir, normalize(uAtmoSunDir)), 0.0);
        vec3 scatterCol = mix(uAtmoFogColor, uAtmoSunColor * 1.15, pow(sunAlign, 5.0) * uAtmoSunStr * 0.65);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, scatterCol, fAmt);
      #endif`
    );
  };
  mat.needsUpdate = true;
}

/**
 * Upgrade botanical leaf materials with:
 *   - Organic wind sway driven by world pos + height
 *   - Vertex-color AO (COLOR_0) darkening deep inner canopy
 *   - Backlit subsurface scattering translucency so low golden sun lights canopy edges warmly!
 *   - Aerial height-fog with Mie forward scattering
 */
export function patchFoliageMaterial(
  mat: THREE.MeshStandardMaterial,
  sssTintHex = 0x99cc44,
  sssStrength = 0.68
) {
  const sssCol = new THREE.Color(sssTintHex);
  const prevCompile = mat.onBeforeCompile;
  const prevKey = mat.customProgramCacheKey;

  mat.customProgramCacheKey = () => `${prevKey ? prevKey.call(mat) : ""}|foliage_sss_${sssTintHex}`;
  mat.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);

    shader.uniforms.uWindTime = ATMO_UNIFORMS.uTime;
    shader.uniforms.uWindStrength = ATMO_UNIFORMS.uWindStrength;
    shader.uniforms.uAtmoSunDir = ATMO_UNIFORMS.uSunDir;
    shader.uniforms.uAtmoSunColor = ATMO_UNIFORMS.uSunColor;
    shader.uniforms.uAtmoFogColor = ATMO_UNIFORMS.uFogColor;
    shader.uniforms.uAtmoFogDensity = ATMO_UNIFORMS.uFogDensity;
    shader.uniforms.uAtmoHeightFalloff = ATMO_UNIFORMS.uHeightFalloff;
    shader.uniforms.uAtmoSunStr = ATMO_UNIFORMS.uFogSunStrength;
    shader.uniforms.uSssColor = { value: sssCol };
    shader.uniforms.uSssStrength = { value: sssStrength };

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float uWindTime;
        uniform float uWindStrength;
        varying vec3 vAtmoWorldPos;
        varying float vCanopyAO;`
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vec4 wInst = vec4( transformed, 1.0 );
        #ifdef USE_INSTANCING
          wInst = instanceMatrix * wInst;
        #endif
        wInst = modelMatrix * wInst;
        float swayMask = clamp((transformed.y - 1.2) * 0.14, 0.0, 1.0);
        float phase = wInst.x * 0.17 + wInst.z * 0.13;
        transformed.x += sin(uWindTime * 1.35 + phase) * 0.18 * uWindStrength * swayMask;
        transformed.z += cos(uWindTime * 1.05 + phase * 1.3) * 0.14 * uWindStrength * swayMask;
        transformed.y += sin(uWindTime * 2.1 + phase * 2.0) * 0.05 * uWindStrength * swayMask;
        vCanopyAO = clamp(0.45 + transformed.y * 0.06, 0.42, 1.0);`
      )
      .replace(
        "#include <project_vertex>",
        `#include <project_vertex>
        vec4 fWp = vec4( transformed, 1.0 );
        #ifdef USE_INSTANCING
          fWp = instanceMatrix * fWp;
        #endif
        fWp = modelMatrix * fWp;
        vAtmoWorldPos = fWp.xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vAtmoWorldPos;
        varying float vCanopyAO;
        uniform vec3 uAtmoSunDir;
        uniform vec3 uAtmoSunColor;
        uniform vec3 uAtmoFogColor;
        uniform float uAtmoFogDensity;
        uniform float uAtmoHeightFalloff;
        uniform float uAtmoSunStr;
        uniform vec3 uSssColor;
        uniform float uSssStrength;`
      )
      .replace(
        "#include <lights_fragment_end>",
        `#include <lights_fragment_end>
        {
          vec3 vDir = normalize(cameraPosition - vAtmoWorldPos);
          vec3 lDir = normalize(uAtmoSunDir);
          float backLit = pow(clamp(dot(vDir, -lDir), 0.0, 1.0), 2.4);
          float sideLit = pow(clamp(1.0 - abs(dot(vDir, lDir)), 0.0, 1.0), 2.0) * 0.30;
          float rimSun = max(0.0, lDir.y + 0.25);
          reflectedLight.directDiffuse += diffuseColor.rgb * uSssColor * uAtmoSunColor * (backLit + sideLit) * uSssStrength * vCanopyAO * rimSun * 1.9;
          // Soft ambient sky-wrap lift so backlit trees NEVER collapse into black ink blobs!
          reflectedLight.indirectDiffuse += diffuseColor.rgb * (0.48 + 0.34 * vCanopyAO);
        }`
      )
      .replace(
        "#include <fog_fragment>",
        `#ifdef USE_FOG
          vec3 atmoToFrag = vAtmoWorldPos - cameraPosition;
          float atmoDist = length(atmoToFrag);
          vec3 atmoDir = atmoToFrag / max(atmoDist, 0.001);
          float avgH = max(0.0, 0.5 * (cameraPosition.y + vAtmoWorldPos.y));
          float hAtten = exp(-avgH * uAtmoHeightFalloff);
          float optical = atmoDist * uAtmoFogDensity * (0.38 + 0.92 * hAtten);
          float fAmt = clamp(1.0 - exp(-optical * optical * 0.85 - optical * 0.52), 0.0, 0.94);
          float sunAlign = max(dot(atmoDir, normalize(uAtmoSunDir)), 0.0);
          vec3 scatterCol = mix(uAtmoFogColor, uAtmoSunColor * 1.15, pow(sunAlign, 5.0) * uAtmoSunStr * 0.65);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, scatterCol, fAmt);
        #endif`
      );
  };
  mat.needsUpdate = true;
}
