import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import {
  PALETTES,
  type HotspotId,
  type SuitState,
} from '../logic/jarvisCommands';
import {
  CAMERA_PRESETS,
  EXPLODE_OFFSETS,
  dampValue,
  stepParticleField,
} from '../logic/suitKinematics';
import { buildMarkIIISuit } from '../three/buildMarkIIISuit';
import { createParticleSpriteTexture } from '../three/proceduralTextures';
import { createHolographicFloorMaterial } from '../three/shaders';

export interface HotspotScreenMarker {
  id: HotspotId;
  label: string;
  x: number;
  y: number;
  visible: boolean;
}

interface MarkIIICanvasProps {
  suitState: SuitState;
  onHotspotActivate: (id: HotspotId) => void;
  showHotspotMarkers: boolean;
}

const PARTICLE_COUNT = 240;

// Pre-allocated scratch math objects (zero GC in render loop)
const _scratchVec = new THREE.Vector3();
const _scratchPointerNdc = new THREE.Vector2();
const _scratchRayOrigin = new THREE.Vector3();

export function MarkIIICanvas({
  suitState,
  onHotspotActivate,
  showHotspotMarkers,
}: MarkIIICanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const markerRefs = useRef<Record<HotspotId, HTMLButtonElement | null>>({
    reactor: null,
    helmet: null,
    'left-palm': null,
    'right-palm': null,
  });

  const suitStateRef = useRef<SuitState>(suitState);
  const onHotspotRef = useRef(onHotspotActivate);
  const showMarkersRef = useRef(showHotspotMarkers);

  const [contextLost, setContextLost] = useState(false);
  const [hoveredHotspot, setHoveredHotspot] = useState<HotspotId | null>(null);

  // Sync latest React props into refs without rebuilding WebGL context
  useEffect(() => {
    suitStateRef.current = suitState;
  }, [suitState]);

  useEffect(() => {
    onHotspotRef.current = onHotspotActivate;
  }, [onHotspotActivate]);

  useEffect(() => {
    showMarkersRef.current = showHotspotMarkers;
  }, [showHotspotMarkers]);

  useEffect(() => {
    const mountEl = containerRef.current;
    if (!mountEl) return;

    // 1. Software-WebGL probe (detects headless SwiftShader / llvmpipe / WARP)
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

    const width = mountEl.clientWidth || window.innerWidth;
    const height = mountEl.clientHeight || window.innerHeight;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    mountEl.innerHTML = '';
    mountEl.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#05070c');
    scene.fog = new THREE.FogExp2(0x05070c, 0.048);

    // Mandatory studio reflection environment on every device (balanced intensity)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.52;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const initialPreset = CAMERA_PRESETS[suitStateRef.current.cameraPreset];
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 80);
    camera.position.set(
      initialPreset.position.x,
      initialPreset.position.y,
      initialPreset.position.z,
    );

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 1.1;
    controls.maxDistance = 7.5;
    controls.minPolarAngle = 0.35;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.target.set(
      initialPreset.target.x,
      initialPreset.target.y,
      initialPreset.target.z,
    );
    controls.update();

    // 2. Balanced 3-Point Studio Lighting + Warm/Cool Contrast
    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x1e1824, 0.58);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4e0, 1.48);
    keyLight.position.set(4.4, 4.2, 2.7);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 16;
    const d = 3.2;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xbae6fd, 0.72);
    fillLight.position.set(-3.6, 2.4, 2.8);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(
      new THREE.Color(PALETTES[suitStateRef.current.palette].rimHex),
      2.3,
    );
    rimLight.position.set(-3.2, 3.4, -3.6);
    scene.add(rimLight);

    const reactorPointLight = new THREE.PointLight(
      new THREE.Color(PALETTES[suitStateRef.current.palette].energyHex),
      1.6,
      5.2,
      1.8,
    );
    reactorPointLight.position.set(0, 1.66, 0.48);
    scene.add(reactorPointLight);

    // Optional hardware-GPU RectAreaLight studio softboxes (skipped on software WebGL)
    let softboxLeft: THREE.RectAreaLight | null = null;
    let softboxRight: THREE.RectAreaLight | null = null;
    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      softboxLeft = new THREE.RectAreaLight(0xdbeafe, 2.4, 2.2, 3.6);
      softboxLeft.position.set(-3.2, 2.2, 2.0);
      softboxLeft.lookAt(0, 1.5, 0);
      scene.add(softboxLeft);

      softboxRight = new THREE.RectAreaLight(0xffedd5, 2.0, 2.2, 3.6);
      softboxRight.position.set(3.2, 2.2, 2.0);
      softboxRight.lookAt(0, 1.5, 0);
      scene.add(softboxRight);
    }

    // 3. Holographic Workshop Grid Shader Floor
    const floorMat = createHolographicFloorMaterial(
      PALETTES[suitStateRef.current.palette].energyHex,
    );
    const floorGeo = new THREE.PlaneGeometry(34, 34);
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = 0.002;
    scene.add(floorMesh);

    // 4. Composite 13-Part Procedural Mark III Armor Rig
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const suitRig = buildMarkIIISuit(suitStateRef.current.palette, maxAniso);
    scene.add(suitRig.root);

    // 5. GPU Particle Cloud (Float / Orbit / Repel)
    const particlePositions = new Float32Array(PARTICLE_COUNT * 3);
    const particleVelocities = new Float32Array(PARTICLE_COUNT * 3);
    const particlePhases = new Float32Array(PARTICLE_COUNT);
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const angle = (i / PARTICLE_COUNT) * Math.PI * 2 * 5;
      const radius = 0.95 + ((i * 37) % 100) / 65;
      particlePositions[i * 3] = Math.cos(angle) * radius;
      particlePositions[i * 3 + 1] = 0.35 + ((i * 53) % 100) / 42;
      particlePositions[i * 3 + 2] = Math.sin(angle) * radius;
      particlePhases[i] = (i * 0.6180339887) % 1;
    }

    const particleGeo = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(particlePositions, 3);
    particleGeo.setAttribute('position', posAttr);
    const particleSprite = createParticleSpriteTexture();
    const particleMat = new THREE.PointsMaterial({
      color: new THREE.Color(PALETTES[suitStateRef.current.palette].energyHex),
      size: 0.065,
      map: particleSprite,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const particlePoints = new THREE.Points(particleGeo, particleMat);
    particlePoints.frustumCulled = false;
    scene.add(particlePoints);

    // Pre-compile shaders on hardware GPUs
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // 6. Raycasting & Smooth State Tracking
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const hotspotProxies = suitRig.hotspots.map((h) => h.proxyMesh);

    let lastAppliedPalette = suitStateRef.current.palette;
    let lastCameraPreset = suitStateRef.current.cameraPreset;
    let cameraFlightActive = false;
    let explodeFactor = suitStateRef.current.exploded ? 1 : 0;
    let eyeIntensity = suitStateRef.current.eyesOn ? 3.2 : 0.05;
    let lastBurstNonce = suitStateRef.current.burstNonce;
    let burstTimer = 0;
    let currentBurstKind = suitStateRef.current.activeBurst;
    let pointerWorldX = 0;
    let pointerWorldY = 1.5;
    let lastHoverCheck = 0;
    let pointerDownPos = { x: 0, y: 0 };

    const handleControlsStart = () => {
      cameraFlightActive = false;
    };
    controls.addEventListener('start', handleControlsStart);

    const updatePointerNdc = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      _scratchPointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _scratchPointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      pointerWorldX = _scratchPointerNdc.x * 1.9;
      pointerWorldY = 1.45 + _scratchPointerNdc.y * 1.1;
    };

    const handlePointerMove = (e: PointerEvent) => {
      updatePointerNdc(e.clientX, e.clientY);
      const now = performance.now();
      if (now - lastHoverCheck < 55) return;
      lastHoverCheck = now;

      raycaster.setFromCamera(_scratchPointerNdc, camera);
      const hits = raycaster.intersectObjects(hotspotProxies, false);
      if (hits.length > 0) {
        const hitId = hits[0].object.userData.hotspotId as HotspotId;
        renderer.domElement.style.cursor = 'pointer';
        setHoveredHotspot((prev) => (prev === hitId ? prev : hitId));
      } else {
        renderer.domElement.style.cursor = 'grab';
        setHoveredHotspot((prev) => (prev === null ? prev : null));
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(
        e.clientX - pointerDownPos.x,
        e.clientY - pointerDownPos.y,
      );
      if (dist > 7) return; // Dragged orbit, not a click

      updatePointerNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(_scratchPointerNdc, camera);
      const hits = raycaster.intersectObjects(hotspotProxies, false);
      if (hits.length > 0) {
        const hitId = hits[0].object.userData.hotspotId as HotspotId;
        onHotspotRef.current(hitId);
      }
    };

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
    };

    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener(
      'webglcontextrestored',
      handleContextRestored,
    );

    const handleResize = () => {
      if (!mountEl) return;
      const w = mountEl.clientWidth || window.innerWidth;
      const h = mountEl.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderer.render(scene, camera);
      updateHotspotDomPositions(w, h);
    };
    window.addEventListener('resize', handleResize);

    // 7. Frame Loop with Software-WebGL afterDraw Pacing
    let lastTickMs = performance.now();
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
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function updateHotspotDomPositions(w: number, h: number) {
      const show = showMarkersRef.current;
      for (let i = 0; i < suitRig.hotspots.length; i++) {
        const hTarget = suitRig.hotspots[i];
        const el = markerRefs.current[hTarget.id];
        if (!el) continue;
        if (!show) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }
        hTarget.anchor.getWorldPosition(_scratchVec);
        _scratchVec.project(camera);
        const visible = _scratchVec.z < 1 && _scratchVec.z > -1;
        if (!visible) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }
        const sx = ((_scratchVec.x + 1) * 0.5) * w;
        const sy = ((-_scratchVec.y + 1) * 0.5) * h;
        el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
        el.style.opacity = '1';
        el.style.pointerEvents = 'auto';
      }
    }

    function tick() {
      if (disposed) return;
      const nowMs = performance.now();
      const rawDt = (nowMs - lastTickMs) / 1000;
      lastTickMs = nowMs;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
      elapsed += dt;
      const st = suitStateRef.current;

      // Palette swap check
      if (st.palette !== lastAppliedPalette) {
        lastAppliedPalette = st.palette;
        const nextPal = PALETTES[st.palette];
        suitRig.applyPalette(st.palette, maxAniso);
        floorMat.uniforms.uAccent.value.set(nextPal.energyHex);
        particleMat.color.set(nextPal.energyHex);
        rimLight.color.set(nextPal.rimHex);
        reactorPointLight.color.set(nextPal.energyHex);
      }

      // Camera preset trigger check
      if (st.cameraPreset !== lastCameraPreset) {
        lastCameraPreset = st.cameraPreset;
        cameraFlightActive = true;
      }

      if (cameraFlightActive) {
        const targetPreset = CAMERA_PRESETS[st.cameraPreset];
        camera.position.x = dampValue(
          camera.position.x,
          targetPreset.position.x,
          6.5,
          dt,
        );
        camera.position.y = dampValue(
          camera.position.y,
          targetPreset.position.y,
          6.5,
          dt,
        );
        camera.position.z = dampValue(
          camera.position.z,
          targetPreset.position.z,
          6.5,
          dt,
        );
        controls.target.x = dampValue(
          controls.target.x,
          targetPreset.target.x,
          7.0,
          dt,
        );
        controls.target.y = dampValue(
          controls.target.y,
          targetPreset.target.y,
          7.0,
          dt,
        );
        controls.target.z = dampValue(
          controls.target.z,
          targetPreset.target.z,
          7.0,
          dt,
        );

        _scratchRayOrigin.set(
          targetPreset.position.x,
          targetPreset.position.y,
          targetPreset.position.z,
        );
        if (camera.position.distanceTo(_scratchRayOrigin) < 0.015) {
          cameraFlightActive = false;
        }
      }

      // Weapon burst tracking
      if (st.burstNonce !== lastBurstNonce) {
        lastBurstNonce = st.burstNonce;
        currentBurstKind = st.activeBurst;
        burstTimer = currentBurstKind === 'unibeam' ? 1.4 : 0.9;
      }
      if (burstTimer > 0) {
        burstTimer = Math.max(0, burstTimer - dt);
      } else {
        currentBurstKind = 'none';
      }

      const burstEnvelope =
        currentBurstKind === 'unibeam'
          ? Math.sin(Math.min(1, burstTimer / 1.4) * Math.PI)
          : currentBurstKind !== 'none'
            ? Math.sin(Math.min(1, burstTimer / 0.9) * Math.PI)
            : 0;

      // Exploded armor kinematics
      explodeFactor = dampValue(explodeFactor, st.exploded ? 1 : 0, 5.5, dt);
      suitRig.explodableParts.forEach(({ group, basePos }, partId) => {
        const offset = EXPLODE_OFFSETS[partId];
        group.position.x = basePos.x + offset.x * explodeFactor;
        group.position.y = basePos.y + offset.y * explodeFactor;
        group.position.z = basePos.z + offset.z * explodeFactor;
      });

      // Subtle breathing & firing arm kinematics
      const idleBreath = Math.sin(elapsed * 1.4) * 0.014;
      suitRig.root.children[0].position.y = idleBreath;

      const leftAim =
        currentBurstKind === 'repulsor-left' ||
        currentBurstKind === 'repulsor-both'
          ? 1
          : 0;
      const rightAim =
        currentBurstKind === 'repulsor-right' ||
        currentBurstKind === 'repulsor-both'
          ? 1
          : 0;

      suitRig.armLeftPivot.rotation.x = dampValue(
        suitRig.armLeftPivot.rotation.x,
        -0.18 - leftAim * 0.85,
        10,
        dt,
      );
      suitRig.armLeftPivot.rotation.z = dampValue(
        suitRig.armLeftPivot.rotation.z,
        0.34 - leftAim * 0.14,
        10,
        dt,
      );

      suitRig.armRightPivot.rotation.x = dampValue(
        suitRig.armRightPivot.rotation.x,
        -0.18 - rightAim * 0.85,
        10,
        dt,
      );
      suitRig.armRightPivot.rotation.z = dampValue(
        suitRig.armRightPivot.rotation.z,
        -0.34 + rightAim * 0.14,
        10,
        dt,
      );

      // Dorsal flaps flare on explode or unibeam
      const flapAngle = (st.exploded || currentBurstKind === 'unibeam' ? 0.42 : 0.04);
      suitRig.dorsalLeftPivot.rotation.y = dampValue(
        suitRig.dorsalLeftPivot.rotation.y,
        -flapAngle,
        6,
        dt,
      );
      suitRig.dorsalRightPivot.rotation.y = dampValue(
        suitRig.dorsalRightPivot.rotation.y,
        flapAngle,
        6,
        dt,
      );

      // Eye optics & reactor shader uniforms
      eyeIntensity = dampValue(eyeIntensity, st.eyesOn ? 3.2 : 0.04, 12, dt);
      suitRig.eyeMaterial.emissiveIntensity = eyeIntensity;
      suitRig.palmGlowMaterial.emissiveIntensity =
        1.2 + (st.reactorCharge / 100) * 1.8 + burstEnvelope * 3.0;

      const chargeNorm = st.reactorCharge / 100;
      suitRig.reactorTurbineRing.rotation.z -= dt * (0.9 + chargeNorm * 2.2);
      suitRig.reactorShaderMat.uniforms.uTime.value = elapsed;
      suitRig.reactorShaderMat.uniforms.uCharge.value = chargeNorm;
      suitRig.reactorShaderMat.uniforms.uBurst.value =
        currentBurstKind === 'unibeam' ? burstEnvelope : burstEnvelope * 0.35;

      reactorPointLight.intensity = 1.6 + chargeNorm * 1.8 + burstEnvelope * 3.5;

      // Energy beam visibility & uniforms
      suitRig.unibeamMesh.visible = currentBurstKind === 'unibeam' && burstEnvelope > 0.02;
      suitRig.unibeamMat.uniforms.uTime.value = elapsed;
      suitRig.unibeamMat.uniforms.uIntensity.value =
        currentBurstKind === 'unibeam' ? burstEnvelope : 0;

      const leftBeamOn =
        (currentBurstKind === 'repulsor-left' ||
          currentBurstKind === 'repulsor-both') &&
        burstEnvelope > 0.02;
      suitRig.leftBeamMesh.visible = leftBeamOn;
      suitRig.leftBeamMat.uniforms.uTime.value = elapsed;
      suitRig.leftBeamMat.uniforms.uIntensity.value = leftBeamOn ? burstEnvelope : 0;

      const rightBeamOn =
        (currentBurstKind === 'repulsor-right' ||
          currentBurstKind === 'repulsor-both') &&
        burstEnvelope > 0.02;
      suitRig.rightBeamMesh.visible = rightBeamOn;
      suitRig.rightBeamMat.uniforms.uTime.value = elapsed;
      suitRig.rightBeamMat.uniforms.uIntensity.value = rightBeamOn ? burstEnvelope : 0;

      // Holographic Floor shader update
      floorMat.uniforms.uTime.value = elapsed;
      floorMat.uniforms.uPulseStrength.value =
        0.18 + chargeNorm * 0.35 + burstEnvelope * 0.9;

      // Particle field physics step
      stepParticleField({
        positions: particlePositions,
        velocities: particleVelocities,
        phases: particlePhases,
        count: PARTICLE_COUNT,
        mode: st.particles,
        dt,
        elapsed,
        repulsorCharge: st.reactorCharge + burstEnvelope * 35,
        pointerWorldX,
        pointerWorldY,
      });
      posAttr.needsUpdate = true;

      controls.update();
      renderer.render(scene, camera);

      const curW = mountEl?.clientWidth || window.innerWidth;
      const curH = mountEl?.clientHeight || window.innerHeight;
      updateHotspotDomPositions(curW, curH);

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
      window.removeEventListener('resize', handleResize);
      controls.removeEventListener('start', handleControlsStart);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener(
        'webglcontextlost',
        handleContextLost,
      );
      renderer.domElement.removeEventListener(
        'webglcontextrestored',
        handleContextRestored,
      );

      controls.dispose();
      suitRig.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      particleGeo.dispose();
      particleMat.dispose();
      particleSprite.dispose();
      envTarget.dispose();
      renderer.dispose();
    };
  }, []);

  if (contextLost) {
    return (
      <div className="absolute inset-0 flex items-center justify-center bg-[#05070c] text-slate-200">
        <div className="max-w-md border border-white/10 bg-[#0b1019] p-6 text-center rounded-xl">
          <h2 className="font-display text-lg font-semibold text-white">
            WebGL Graphics Context Interrupted
          </h2>
          <p className="mt-2 text-sm text-slate-400">
            Hardware graphics context was suspended. Reload to restore the Mark III
            3D chamber.
          </p>
        </div>
      </div>
    );
  }

  const accent = PALETTES[suitState.palette].uiAccent;

  return (
    <div className="relative h-full w-full overflow-hidden select-none">
      {/* Dedicated isolated WebGL mount container */}
      <div
        ref={containerRef}
        data-testid="mark3-webgl-canvas"
        className="absolute inset-0 h-full w-full"
      />

      {/* Projected 3D Hotspot Accessibility & Reticle Buttons */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {(
          [
            { id: 'reactor', label: 'Arc Reactor Core (Click to Charge)' },
            { id: 'helmet', label: 'Helmet Optical Visor (Click to Toggle)' },
            { id: 'left-palm', label: 'Left Palm Repulsor (Click to Fire)' },
            { id: 'right-palm', label: 'Right Palm Repulsor (Click to Fire)' },
          ] as Array<{ id: HotspotId; label: string }>
        ).map((item) => {
          const isActive =
            suitState.selectedHotspot === item.id || hoveredHotspot === item.id;
          return (
            <button
              key={item.id}
              ref={(el) => {
                markerRefs.current[item.id] = el;
              }}
              type="button"
              aria-label={item.label}
              onClick={() => onHotspotActivate(item.id)}
              style={{
                borderColor: isActive ? accent : 'rgba(255,255,255,0.22)',
                backgroundColor: isActive
                  ? 'rgba(7, 11, 20, 0.65)'
                  : 'transparent',
              }}
              className="pointer-events-auto absolute top-0 left-0 flex h-9 w-9 items-center justify-center rounded-full border border-dashed transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{
                  backgroundColor: isActive ? accent : 'rgba(226, 232, 240, 0.55)',
                }}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
