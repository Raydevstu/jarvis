import * as THREE from 'three';

/**
 * Custom GLSL Holographic Quantum Grid & Pulse Wave Workshop Floor Shader.
 */
export function createHolographicFloorMaterial(
  accentHex: string,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uAccent: { value: new THREE.Color(accentHex) },
      uPulseStrength: { value: 0.2 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uAccent;
      uniform float uPulseStrength;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      float gridLine(vec2 coord, float scale, float width, float dist) {
        vec2 p = coord * scale;
        vec2 distToLine = abs(fract(p - 0.5) - 0.5);
        float fw = (0.015 + dist * 0.006) * width;
        float line = min(distToLine.x, distToLine.y);
        return 1.0 - smoothstep(0.0, fw, line);
      }

      void main() {
        vec2 xz = vWorldPos.xz;
        float dist = length(xz);

        // Dual-scale crisp architectural grid
        float fineGrid = gridLine(xz, 2.0, 1.0, dist) * 0.28;
        float majorGrid = gridLine(xz, 0.5, 1.35, dist) * 0.62;

        // Concentric polar calibration rings
        float ringPattern = smoothstep(0.955, 1.0, cos(dist * 3.14159 * 0.8));
        float scanWave = exp(-abs(fract(dist * 0.16 - uTime * 0.28) - 0.5) * 14.0);

        // Radial fade into studio obsidian floor
        float edgeFade = 1.0 - smoothstep(3.8, 13.5, dist);
        float innerMask = smoothstep(1.22, 1.48, dist);

        vec3 baseColor = vec3(0.025, 0.038, 0.065);
        vec3 lineColor = uAccent * (fineGrid + majorGrid + ringPattern * 0.42);
        vec3 waveColor = uAccent * scanWave * (0.55 + uPulseStrength * 0.9);

        vec3 finalColor = baseColor + (lineColor + waveColor) * innerMask;
        float alpha = clamp((0.24 + fineGrid + majorGrid + scanWave * 0.55) * edgeFade * innerMask, 0.0, 0.9);

        gl_FragColor = vec4(finalColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
  });
}

/**
 * Custom GLSL Arc Reactor Plasma Core Shader.
 */
export function createArcReactorShaderMaterial(
  energyHex: string,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uEnergyColor: { value: new THREE.Color(energyHex) },
      uCharge: { value: 0.84 },
      uBurst: { value: 0.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uEnergyColor;
      uniform float uCharge;
      uniform float uBurst;
      varying vec2 vUv;

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        float angle = atan(p.y, p.x);

        // Rotating electromagnetic containment coils (10-fold Mark III turbine harmonics)
        float blades = 0.5 + 0.5 * cos(angle * 10.0 - uTime * (2.6 + uCharge * 2.4));
        float innerCore = smoothstep(0.42, 0.0, r);
        float outerRing = smoothstep(0.11, 0.0, abs(r - 0.68));
        float midRing = smoothstep(0.06, 0.0, abs(r - 0.42));

        float plasmaRipple = 0.78 + 0.22 * sin(r * 24.0 - uTime * 6.0);
        float radialMask = 1.0 - smoothstep(0.84, 1.0, r);

        float intensity = (innerCore * 1.4 + outerRing * (0.7 + blades * 0.5) + midRing * 0.9) * plasmaRipple;
        intensity *= (0.4 + uCharge * 0.95 + uBurst * 1.2);

        vec3 hotWhite = vec3(0.95, 0.98, 1.0);
        vec3 col = mix(uEnergyColor, hotWhite, clamp(innerCore * 0.85 + uBurst * 0.35, 0.0, 1.0)) * intensity;

        gl_FragColor = vec4(col, radialMask * clamp(intensity, 0.15, 1.0));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * Custom GLSL Volumetric Beam Shader for Repulsor & Unibeam discharges.
 */
export function createEnergyBeamMaterial(
  energyHex: string,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(energyHex) },
      uIntensity: { value: 0.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uIntensity;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      void main() {
        if (uIntensity <= 0.01) discard;

        float core = pow(max(0.0, abs(dot(vNormal, vViewDir))), 1.35);
        float flow = 0.65 + 0.35 * sin(vUv.y * 34.0 - uTime * 28.0);
        float fadeTip = smoothstep(0.0, 0.08, vUv.y) * (1.0 - smoothstep(0.72, 1.0, vUv.y));

        vec3 whiteCore = vec3(0.96, 0.99, 1.0);
        vec3 col = mix(uColor, whiteCore, core * 0.72) * (1.2 + flow * 0.7);
        float alpha = core * fadeTip * flow * uIntensity;

        gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}
