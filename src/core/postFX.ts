import * as THREE from "three";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";

/**
 * Custom cinematic crepuscular god-rays + warm atmospheric bloom-veil + split-tone ACES finish.
 * Works directly on HalfFloat HDR buffers before OutputPass so golden sunlight shafts and
 * wet lantern reflections glow naturally like 《临湘：未书篇》.
 */
export function createGodRaysPass(): ShaderPass {
  return new ShaderPass({
    uniforms: {
      tDiffuse: { value: null },
      uSunScreen: { value: new THREE.Vector2(0.5, 0.5) },
      uSunVisible: { value: 0.0 },
      uStrength: { value: 0.24 },
      uColor: { value: new THREE.Color(0xffbd72) },
      uTime: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse;
      uniform vec2 uSunScreen;
      uniform float uSunVisible;
      uniform float uStrength;
      uniform vec3 uColor;
      uniform float uTime;
      varying vec2 vUv;

      void main() {
        vec4 base = texture2D(tDiffuse, vUv);
        if (uSunVisible < 0.01 || uStrength < 0.002) {
          gl_FragColor = base;
          return;
        }
        vec2 delta = (uSunScreen - vUv) * (0.86 / 16.0);
        vec2 coord = vUv;
        float illum = 1.0;
        vec3 shaft = vec3(0.0);
        for (int i = 0; i < 16; i++) {
          coord += delta;
          vec3 s = texture2D(tDiffuse, clamp(coord, vec2(0.0), vec2(1.0))).rgb;
          float lum = dot(s, vec3(0.299, 0.587, 0.114));
          // Isolate bright sky/sun gaps piercing between trees & buildings
          float brightMask = smoothstep(0.95, 2.8, lum);
          shaft += s * brightMask * illum * 0.075;
          illum *= 0.915;
        }
        float sunDist = length((vUv - uSunScreen) * vec2(1.5, 1.0));
        float falloff = exp(-sunDist * 1.45);
        vec3 rayCol = shaft * mix(vec3(1.0), uColor, 0.55) * uStrength * uSunVisible * (0.38 + 0.62 * falloff);
        // Subtle Mie glare veil near low sun disc
        vec3 veil = uColor * exp(-sunDist * 3.8) * 0.16 * uStrength * uSunVisible;
        gl_FragColor = vec4(base.rgb + rayCol + veil, base.a);
      }
    `,
  });
}

/**
 * Subtle filmic color grading (cool-slate shadow lift × warm golden highlight toe),
 * lens vignette, and micro-grain (breaks 8-bit banding in atmospheric sky gradients).
 */
export function createGradePass(): ShaderPass {
  return new ShaderPass({
    uniforms: {
      tDiffuse: { value: null },
      uTime: { value: 0.0 },
      uWarmth: { value: 0.06 },
      uContrast: { value: 1.06 },
      uSaturation: { value: 1.04 },
      uVignette: { value: 0.24 },
      uShadowTint: { value: new THREE.Color(0.96, 0.99, 1.05) },
      uHighTint: { value: new THREE.Color(1.04, 1.00, 0.94) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse;
      uniform float uTime;
      uniform float uWarmth;
      uniform float uContrast;
      uniform float uSaturation;
      uniform float uVignette;
      uniform vec3 uShadowTint;
      uniform vec3 uHighTint;
      varying vec2 vUv;

      float rand(vec2 co) {
        return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
      }

      void main() {
        vec4 tex = texture2D(tDiffuse, vUv);
        vec3 col = max(vec3(0.0), tex.rgb);

        float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
        float midMask = clamp(lum / (lum + 0.55), 0.0, 1.0);

        // Split toning: cool atmospheric shadows, warm sunlit highlights
        col *= mix(uShadowTint, uHighTint, smoothstep(0.12, 0.85, midMask));

        // Gentle photographic contrast & saturation
        col = mix(vec3(lum), col, uSaturation);
        col = pow(max(col, vec3(0.0001)), vec3(uContrast));

        // Subtle warm bias in golden hour
        col.r *= (1.0 + uWarmth * 0.45);
        col.b *= (1.0 - uWarmth * 0.35);

        // Filmic lens vignette
        vec2 p = vUv * 2.0 - 1.0;
        float vig = 1.0 - dot(p * vec2(0.82, 0.76), p * vec2(0.82, 0.76)) * uVignette;
        col *= clamp(vig, 0.55, 1.0);

        // Ultra-subtle film grain (prevents sky gradient banding)
        float grain = (rand(vUv * 820.0 + fract(uTime * 1.7)) - 0.5) * 0.011;
        col = max(vec3(0.0), col + grain);

        gl_FragColor = vec4(col, tex.a);
      }
    `,
  });
}
