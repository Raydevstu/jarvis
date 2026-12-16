import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { PALETTES, type HotspotId, type SuitState } from '../logic/jarvisCommands';
import { dampValue } from '../logic/suitKinematics';

interface HeroShaderStageProps {
  suitState: SuitState;
  onHotspotActivate: (id: HotspotId) => void;
}

// Normalized coordinates on /assets/aistudio/2631782_5ba17509.jpg (1920x1080)
// CSS coordinates use top-left origin; GLSL shader converts y -> 1.0 - y.
const SUIT_ANCHORS = {
  reactor: { x: 0.516, y: 0.522 },
  helmet: { x: 0.495, y: 0.148 },
  eyeRight: { x: 0.473, y: 0.151 },
  eyeLeft: { x: 0.517, y: 0.148 },
  rightPalm: { x: 0.196, y: 0.812 }, // Viewer's left hand (suit's right palm)
  leftPalm: { x: 0.805, y: 0.778 }, // Viewer's right hand (suit's left palm)
} as const;

const HERO_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const HERO_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uTexture;
  uniform float uTime;
  uniform float uPaletteMode; // 0.0 = crimson, 1.0 = gold, 2.0 = stealth
  uniform float uCharge;
  uniform float uEyesOn;
  uniform float uBurstUnibeam;
  uniform float uBurstLeft;
  uniform float uBurstRight;
  uniform float uShockwave;
  uniform vec2 uPointer;
  uniform vec3 uPrimaryColor;
  uniform vec3 uAccentColor;
  uniform float uContrast;
  uniform float uBrightness;
  uniform float uSaturation;
  uniform float uHueShift;

  varying vec2 vUv;

  float radialGlow(vec2 uv, vec2 center, float radius) {
    vec2 d = (uv - center) * vec2(1.7777, 1.0);
    float dist = length(d);
    return exp(-dist * dist / (radius * radius));
  }

  vec3 rotateHue(vec3 color, float angleRad) {
    const vec3 k = vec3(0.57735, 0.57735, 0.57735);
    float cosAngle = cos(angleRad);
    return color * cosAngle + cross(k, color) * sin(angleRad) + k * dot(k, color) * (1.0 - cosAngle);
  }

  void main() {
    vec2 uv = vUv;

    // Subtle radial shockwave distortion on unibeam / reactor charge
    vec2 reactorUv = vec2(${SUIT_ANCHORS.reactor.x.toFixed(3)}, ${(1 - SUIT_ANCHORS.reactor.y).toFixed(3)});
    vec2 dirFromReactor = uv - reactorUv;
    float rDist = length(dirFromReactor * vec2(1.7777, 1.0));
    if (uShockwave > 0.01) {
      float wavePos = (1.0 - uShockwave) * 0.9;
      float ring = exp(-pow((rDist - wavePos) * 14.0, 2.0)) * uShockwave;
      uv += normalize(dirFromReactor + 0.0001) * ring * 0.012;
    }

    vec4 tex = texture2D(uTexture, clamp(uv, 0.001, 0.999));
    vec3 col = tex.rgb;

    // Recolor armor plates & cyan rim/core highlights in GLSL while preserving metallic contrast
    float redDominance = clamp((col.r - max(col.g, col.b) * 0.8) * 2.4, 0.0, 1.0);
    float cyanDominance = clamp((max(col.g, col.b) - col.r * 0.85) * 2.2, 0.0, 1.0);
    float luma = dot(col, vec3(0.299, 0.587, 0.114));

    if (uPaletteMode > 0.5 && uPaletteMode < 1.5) {
      // Gold alloy: rich warm Mark XXI gold plates + amber-white energy accents
      float redEnergy = max(col.r, luma);
      vec3 goldPlate = vec3(1.08, 0.76, 0.22) * (redEnergy * 1.45);
      vec3 goldAccent = uAccentColor * (max(col.g, col.b) * 1.25);
      col = mix(col, goldPlate, redDominance * 0.94);
      col = mix(col, goldAccent, cyanDominance * 0.92);
    } else if (uPaletteMode >= 1.5) {
      // Stealth alloy: obsidian-slate armor + cobalt/ice-blue energy accents
      vec3 stealthPlate = vec3(0.24, 0.34, 0.52) * (max(col.r, luma) * 1.15);
      vec3 stealthAccent = uAccentColor * (max(col.g, col.b) * 1.25);
      col = mix(col, stealthPlate, redDominance * 0.95);
      col = mix(col, stealthAccent, cyanDominance * 0.92);
    }

    // Subtle diagonal holographic telemetry scan beam sweeping across suit
    float diag = (uv.x * 0.72 + uv.y * 0.68) - fract(uTime * 0.14) * 1.8 + 0.35;
    float scanLine = exp(-diag * diag * 180.0) * (0.14 + 0.12 * uCharge);
    col += uAccentColor * scanLine * smoothstep(0.06, 0.35, luma);

    // Interactive cursor rim glow over metallic highlights
    vec2 pointerUv = uPointer * 0.5 + 0.5;
    float pointerSpot = radialGlow(uv, pointerUv, 0.28);
    col += mix(uPrimaryColor, uAccentColor, 0.5) * pointerSpot * smoothstep(0.12, 0.55, luma) * 0.22;

    // Arc Reactor chest plasma bloom + pulse ring
    float reactorCore = radialGlow(uv, reactorUv, 0.055 + 0.025 * uBurstUnibeam);
    float reactorHalo = radialGlow(uv, reactorUv, 0.14 + 0.12 * uBurstUnibeam);
    float pulse = 0.85 + 0.15 * sin(uTime * (2.5 + uCharge * 4.0));
    col += uAccentColor * (reactorCore * (0.42 + uCharge * 0.35) * pulse + reactorHalo * 0.16);

    // Expanding GLSL shockwave ring
    if (uShockwave > 0.01) {
      float wavePos = (1.0 - uShockwave) * 0.85;
      float ring = exp(-pow((rDist - wavePos) * 18.0, 2.0)) * uShockwave;
      col += uAccentColor * ring * 0.85;
    }

    // Unibeam intense volumetric burst
    if (uBurstUnibeam > 0.01) {
      float unibeamCore = radialGlow(uv, reactorUv, 0.22);
      col += mix(uAccentColor, vec3(1.0), 0.55) * unibeamCore * uBurstUnibeam * 1.35;
    }

    // Helmet optical eye slits flare
    vec2 eyeR = vec2(${SUIT_ANCHORS.eyeRight.x.toFixed(3)}, ${(1 - SUIT_ANCHORS.eyeRight.y).toFixed(3)});
    vec2 eyeL = vec2(${SUIT_ANCHORS.eyeLeft.x.toFixed(3)}, ${(1 - SUIT_ANCHORS.eyeLeft.y).toFixed(3)});
    float eyesGlow = radialGlow(uv, eyeR, 0.024) + radialGlow(uv, eyeL, 0.024);
    col += uAccentColor * eyesGlow * uEyesOn * 0.55;

    // Palm repulsor glows & burst discharges
    vec2 palmR = vec2(${SUIT_ANCHORS.rightPalm.x.toFixed(3)}, ${(1 - SUIT_ANCHORS.rightPalm.y).toFixed(3)});
    vec2 palmL = vec2(${SUIT_ANCHORS.leftPalm.x.toFixed(3)}, ${(1 - SUIT_ANCHORS.leftPalm.y).toFixed(3)});
    float palmRBase = radialGlow(uv, palmR, 0.05 + uBurstRight * 0.13);
    float palmLBase = radialGlow(uv, palmL, 0.05 + uBurstLeft * 0.13);
    col += uAccentColor * (palmRBase * (0.28 + uBurstRight * 1.35) + palmLBase * (0.28 + uBurstLeft * 1.35));

    // Edge vignette blending seamlessly into #030305 obsidian canvas
    float edgeVignette = smoothstep(0.95, 0.35, length((vUv - 0.5) * vec2(1.05, 1.1)));
    col *= 0.72 + 0.28 * edgeVignette;

    // Real-time Contrast softening, Shadow Lift, Saturation & Color Shade (Hue) calibration
    col = max(col, vec3(0.0));
    float shadowLift = clamp(1.0 - uContrast, 0.0, 0.55);
    col = mix(col, pow(col, vec3(0.80)), shadowLift);
    col *= uBrightness;
    col = clamp((col - 0.42) * uContrast + 0.42, 0.0, 1.45);
    float finalLuma = dot(col, vec3(0.299, 0.587, 0.114));
    col = mix(vec3(finalLuma), col, uSaturation);
    if (abs(uHueShift) > 0.001) {
      col = max(rotateHue(col, uHueShift), vec3(0.0));
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

export function HeroShaderStage({
  suitState,
  onHotspotActivate,
}: HeroShaderStageProps) {
  const stageWrapperRef = useRef<HTMLDivElement | null>(null);
  const webglHostRef = useRef<HTMLDivElement | null>(null);
  const suitStateRef = useRef<SuitState>(suitState);
  const onHotspotRef = useRef(onHotspotActivate);
  const [stageBox, setStageBox] = useState<{ width: number; height: number }>({
    width: 1600,
    height: 900,
  });

  useEffect(() => {
    suitStateRef.current = suitState;
  }, [suitState]);

  useEffect(() => {
    onHotspotRef.current = onHotspotActivate;
  }, [onHotspotActivate]);

  // Compute exact 16:9 aspect-locked cover container dimensions so GLSL UVs & SVG rings stay 100% aligned
  useEffect(() => {
    const computeBox = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const aspect = 16 / 9;

      if (vw < 768) {
        const h = Math.max(vh * 0.76, 480);
        setStageBox({ width: Math.round(h * aspect), height: Math.round(h) });
      } else {
        const coverW = Math.max(vw, vh * aspect) * 1.05;
        const coverH = coverW / aspect;
        setStageBox({ width: Math.round(coverW), height: Math.round(coverH) });
      }
    };
    computeBox();
    window.addEventListener('resize', computeBox);
    return () => window.removeEventListener('resize', computeBox);
  }, []);

  useEffect(() => {
    const host = webglHostRef.current;
    if (!host) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const w = host.clientWidth || 1600;
    const h = host.clientHeight || 900;

    const renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    renderer.setSize(w, h);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    host.innerHTML = '';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2);
    camera.position.z = 1;

    const texLoader = new THREE.TextureLoader();
    const heroTexture = texLoader.load('/assets/aistudio/2631782_5ba17509.jpg', () => {
      renderer.render(scene, camera);
    });
    heroTexture.colorSpace = THREE.SRGBColorSpace;
    heroTexture.minFilter = THREE.LinearFilter;
    heroTexture.magFilter = THREE.LinearFilter;

    const initPal = PALETTES[suitStateRef.current.palette];
    const shaderMat = new THREE.ShaderMaterial({
      vertexShader: HERO_VERTEX_SHADER,
      fragmentShader: HERO_FRAGMENT_SHADER,
      uniforms: {
        uTexture: { value: heroTexture },
        uTime: { value: 0 },
        uPaletteMode: { value: 0 },
        uCharge: { value: suitStateRef.current.reactorCharge / 100 },
        uEyesOn: { value: suitStateRef.current.eyesOn ? 1 : 0 },
        uBurstUnibeam: { value: 0 },
        uBurstLeft: { value: 0 },
        uBurstRight: { value: 0 },
        uShockwave: { value: 0 },
        uPointer: { value: new THREE.Vector2(0, 0) },
        uPrimaryColor: { value: new THREE.Color(initPal.uiPrimary) },
        uAccentColor: { value: new THREE.Color(initPal.uiAccent) },
        uContrast: { value: suitStateRef.current.shaderTone.contrast },
        uBrightness: { value: suitStateRef.current.shaderTone.brightness },
        uSaturation: { value: suitStateRef.current.shaderTone.saturation },
        uHueShift: { value: (suitStateRef.current.shaderTone.hueShift * Math.PI) / 180 },
      },
      depthWrite: false,
      depthTest: false,
    });

    const quadGeo = new THREE.PlaneGeometry(2, 2);
    const quadMesh = new THREE.Mesh(quadGeo, shaderMat);
    scene.add(quadMesh);

    let targetTiltX = 0;
    let targetTiltY = 0;
    let currentTiltX = 0;
    let currentTiltY = 0;
    let targetZoom = 1.0;
    let currentZoom = 1.0;
    let pointerNdcX = 0;
    let pointerNdcY = 0;

    let lastBurstNonce = suitStateRef.current.burstNonce;
    let burstTimer = 0;
    let burstKind = suitStateRef.current.activeBurst;
    let shockwaveTimer = 0;
    let eyesTarget = suitStateRef.current.eyesOn ? 1 : 0;

    const onPointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = (e.clientY / window.innerHeight) * 2 - 1;
      pointerNdcX = nx;
      pointerNdcY = -ny;
      targetTiltY = nx * 5.5;
      targetTiltX = -ny * 4.0;
    };

    const onWheel = (e: WheelEvent) => {
      targetZoom = Math.min(1.45, Math.max(0.96, targetZoom - e.deltaY * 0.0005));
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('wheel', onWheel, { passive: true });

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const nw = Math.max(1, Math.round(entry.contentRect.width));
        const nh = Math.max(1, Math.round(entry.contentRect.height));
        renderer.setSize(nw, nh);
        renderer.render(scene, camera);
      }
    });
    ro.observe(host);

    let lastMs = performance.now();
    let elapsed = 0;
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 70);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const nowMs = performance.now();
      const dt = Math.min(Math.max((nowMs - lastMs) / 1000, 0.001), 0.05);
      lastMs = nowMs;
      elapsed += dt;

      const st = suitStateRef.current;
      const pal = PALETTES[st.palette];

      shaderMat.uniforms.uTime.value = elapsed;
      shaderMat.uniforms.uPaletteMode.value =
        st.palette === 'gold' ? 1.0 : st.palette === 'stealth' ? 2.0 : 0.0;
      shaderMat.uniforms.uCharge.value = st.reactorCharge / 100;
      shaderMat.uniforms.uPrimaryColor.value.set(pal.uiPrimary);
      shaderMat.uniforms.uAccentColor.value.set(pal.uiAccent);
      shaderMat.uniforms.uPointer.value.set(pointerNdcX, pointerNdcY);
      shaderMat.uniforms.uContrast.value = st.shaderTone.contrast;
      shaderMat.uniforms.uBrightness.value = st.shaderTone.brightness;
      shaderMat.uniforms.uSaturation.value = st.shaderTone.saturation;
      shaderMat.uniforms.uHueShift.value = (st.shaderTone.hueShift * Math.PI) / 180;

      eyesTarget = dampValue(eyesTarget, st.eyesOn ? 1 : 0, 12, dt);
      shaderMat.uniforms.uEyesOn.value = eyesTarget;

      if (st.burstNonce !== lastBurstNonce) {
        lastBurstNonce = st.burstNonce;
        burstKind = st.activeBurst;
        burstTimer = burstKind === 'unibeam' ? 1.25 : 0.85;
        shockwaveTimer = 1.0;
      }

      burstTimer = Math.max(0, burstTimer - dt);
      shockwaveTimer = Math.max(0, shockwaveTimer - dt * 1.15);

      const env =
        burstTimer > 0
          ? Math.sin(
              Math.min(1, burstTimer / (burstKind === 'unibeam' ? 1.25 : 0.85)) *
                Math.PI,
            )
          : 0;

      shaderMat.uniforms.uBurstUnibeam.value =
        burstKind === 'unibeam' ? env : 0;
      shaderMat.uniforms.uBurstLeft.value =
        burstKind === 'repulsor-left' || burstKind === 'repulsor-both' ? env : 0;
      shaderMat.uniforms.uBurstRight.value =
        burstKind === 'repulsor-right' || burstKind === 'repulsor-both' ? env : 0;
      shaderMat.uniforms.uShockwave.value = shockwaveTimer;

      currentTiltX = dampValue(currentTiltX, targetTiltX, 6.5, dt);
      currentTiltY = dampValue(currentTiltY, targetTiltY, 6.5, dt);
      currentZoom = dampValue(currentZoom, targetZoom, 7.5, dt);

      if (stageWrapperRef.current) {
        stageWrapperRef.current.style.transform = `translate3d(-50%, -50%, 0) perspective(1200px) rotateX(${currentTiltX.toFixed(2)}deg) rotateY(${currentTiltY.toFixed(2)}deg) scale(${currentZoom.toFixed(3)})`;
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('wheel', onWheel);
      quadGeo.dispose();
      shaderMat.dispose();
      heroTexture.dispose();
      renderer.dispose();
    };
  }, []);

  const palette = PALETTES[suitState.palette];
  const isCharged =
    suitState.reactorCharge >= 95 || suitState.activeBurst === 'unibeam';

  return (
    <div
      data-testid="hero-shader-stage"
      data-charged={String(isCharged)}
      className="relative h-full w-full overflow-hidden bg-[#030305] select-none"
    >
      {/* Aspect-locked 16:9 tilted stage keeping WebGL GLSL shader & SVG overlays pixel-locked */}
      <div
        ref={stageWrapperRef}
        style={{
          width: `${stageBox.width}px`,
          height: `${stageBox.height}px`,
          left: '50%',
          top: '50%',
          transform: 'translate3d(-50%, -50%, 0)',
        }}
        className="absolute will-change-transform"
      >
        {/* WebGL GLSL Shader Canvas */}
        <div
          ref={webglHostRef}
          data-testid="mark3-webgl-canvas"
          className="absolute inset-0 h-full w-full"
        />

        {/* Locked Interactive Hotspots & Rotating Reactor SVG Turbine Overlay */}
        <div className="pointer-events-none absolute inset-0">
          {/* Arc Reactor Turbine Rings + Click Target */}
          <button
            type="button"
            aria-label="Arc Reactor Core (Click to Charge)"
            onClick={() => onHotspotActivate('reactor')}
            style={{
              left: `${SUIT_ANCHORS.reactor.x * 100}%`,
              top: `${SUIT_ANCHORS.reactor.y * 100}%`,
            }}
            className="pointer-events-auto group absolute -translate-x-1/2 -translate-y-1/2 rounded-full p-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300"
          >
            <svg
              width="124"
              height="124"
              viewBox="0 0 124 124"
              className="overflow-visible transition-transform duration-200 group-hover:scale-105"
              aria-hidden="true"
            >
              <circle
                cx="62"
                cy="62"
                r="52"
                fill="none"
                stroke={palette.uiAccent}
                strokeWidth="1.2"
                strokeDasharray="10 6 4 6"
                opacity="0.72"
                className="reactor-ring"
              />
              <circle
                cx="62"
                cy="62"
                r="40"
                fill="none"
                stroke={palette.uiAccent}
                strokeWidth="2"
                strokeDasharray="18 8"
                opacity="0.88"
                className="reactor-ring-inner"
              />
              <circle
                cx="62"
                cy="62"
                r="2.5"
                fill="#ffffff"
                opacity="0.9"
              />
            </svg>
          </button>

          {/* Helmet Optical Visor Toggle Hotspot */}
          <button
            type="button"
            aria-label="Helmet Optical Visor (Click to Toggle)"
            onClick={() => onHotspotActivate('helmet')}
            style={{
              left: `${SUIT_ANCHORS.helmet.x * 100}%`,
              top: `${SUIT_ANCHORS.helmet.y * 100}%`,
            }}
            className="pointer-events-auto absolute h-12 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300"
          >
            {suitState.eyesOn && (
              <span
                className="eye-glint pointer-events-none block h-full w-full rounded-full"
                style={{
                  background: `radial-gradient(ellipse at center, ${palette.uiAccent}44 0%, transparent 72%)`,
                }}
              />
            )}
          </button>

          {/* Right Palm (Viewer's Left Hand) */}
          <button
            type="button"
            aria-label="Right Palm Repulsor (Click to Fire)"
            onClick={() => onHotspotActivate('right-palm')}
            style={{
              left: `${SUIT_ANCHORS.rightPalm.x * 100}%`,
              top: `${SUIT_ANCHORS.rightPalm.y * 100}%`,
            }}
            className="pointer-events-auto group absolute flex h-20 w-20 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300"
          >
            <span
              className="palm-core h-9 w-9 rounded-full border transition-transform group-hover:scale-125"
              style={{
                borderColor: `${palette.uiAccent}aa`,
                background: `radial-gradient(circle, #ffffffcc 0%, ${palette.uiAccent}66 45%, transparent 75%)`,
              }}
            />
          </button>

          {/* Left Palm (Viewer's Right Hand) */}
          <button
            type="button"
            aria-label="Left Palm Repulsor (Click to Fire)"
            onClick={() => onHotspotActivate('left-palm')}
            style={{
              left: `${SUIT_ANCHORS.leftPalm.x * 100}%`,
              top: `${SUIT_ANCHORS.leftPalm.y * 100}%`,
            }}
            className="pointer-events-auto group absolute flex h-20 w-20 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300"
          >
            <span
              className="palm-core h-9 w-9 rounded-full border transition-transform group-hover:scale-125"
              style={{
                borderColor: `${palette.uiAccent}aa`,
                background: `radial-gradient(circle, #ffffffcc 0%, ${palette.uiAccent}66 45%, transparent 75%)`,
              }}
            />
          </button>
        </div>
      </div>
    </div>
  );
}
