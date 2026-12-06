import * as THREE from 'three';
import { PALETTES, type ArmorPaletteId, type HotspotId } from '../logic/jarvisCommands';
import { EXPLODE_OFFSETS, type ExplodablePartId } from '../logic/suitKinematics';
import {
  createBrushedMetalTexture,
  createCalibrationDialTexture,
  createContactShadowTexture,
} from './proceduralTextures';
import {
  createArcReactorShaderMaterial,
  createEnergyBeamMaterial,
} from './shaders';

export interface SuitHotspotTarget {
  id: HotspotId;
  label: string;
  anchor: THREE.Object3D;
  proxyMesh: THREE.Mesh;
}

export interface MarkIIISuitRig {
  root: THREE.Group;
  pedestalGroup: THREE.Group;
  explodableParts: Map<ExplodablePartId, { group: THREE.Group; basePos: THREE.Vector3 }>;
  armLeftPivot: THREE.Group;
  armRightPivot: THREE.Group;
  dorsalLeftPivot: THREE.Group;
  dorsalRightPivot: THREE.Group;
  reactorTurbineRing: THREE.Group;
  reactorShaderMat: THREE.ShaderMaterial;
  unibeamMat: THREE.ShaderMaterial;
  leftBeamMat: THREE.ShaderMaterial;
  rightBeamMat: THREE.ShaderMaterial;
  unibeamMesh: THREE.Mesh;
  leftBeamMesh: THREE.Mesh;
  rightBeamMesh: THREE.Mesh;
  eyeMaterial: THREE.MeshStandardMaterial;
  palmGlowMaterial: THREE.MeshStandardMaterial;
  primaryArmorMat: THREE.MeshPhysicalMaterial;
  secondaryArmorMat: THREE.MeshPhysicalMaterial;
  frameMat: THREE.MeshStandardMaterial;
  dialMesh: THREE.Mesh;
  hotspots: SuitHotspotTarget[];
  applyPalette: (paletteId: ArmorPaletteId, maxAnisotropy: number) => void;
  dispose: () => void;
}

function createExtrudedPlate(
  points: Array<[number, number]>,
  depth: number,
  bevelSize = 0.016,
  bevelThickness = 0.016,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSize,
    bevelThickness,
    bevelSegments: 2,
    steps: 1,
  });
  geo.center();
  return geo;
}

export function buildMarkIIISuit(
  initialPalette: ArmorPaletteId,
  maxAnisotropy: number,
): MarkIIISuitRig {
  const palette = PALETTES[initialPalette];
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const brushedMap = track(createBrushedMetalTexture());
  const shadowTex = track(createContactShadowTexture());
  let dialTex = track(createCalibrationDialTexture(palette.energyHex, maxAnisotropy));

  // Calibrated PBR Materials with >= 0.25 roughness delta between outer lacquer & inner frame
  const primaryArmorMat = track(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(palette.primaryHex),
      metalness: palette.metalnessPrimary,
      roughness: palette.roughnessPrimary,
      clearcoat: 0.9,
      clearcoatRoughness: 0.16,
      bumpMap: brushedMap,
      bumpScale: 0.004,
      roughnessMap: brushedMap,
    }),
  );

  const secondaryArmorMat = track(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(palette.secondaryHex),
      metalness: 0.82,
      roughness: 0.3,
      anisotropy: 0.5,
      clearcoat: 0.22,
      clearcoatRoughness: 0.22,
      bumpMap: brushedMap,
      bumpScale: 0.004,
    }),
  );

  const frameMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(palette.frameHex),
      metalness: 0.62,
      roughness: 0.56,
      bumpMap: brushedMap,
      bumpScale: 0.006,
    }),
  );

  const eyeMaterial = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#7dd3fc'),
      emissive: new THREE.Color(palette.energyHex),
      emissiveIntensity: 3.4,
      roughness: 0.12,
      metalness: 0.1,
      toneMapped: false,
    }),
  );

  const palmGlowMaterial = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#e0f2fe'),
      emissive: new THREE.Color(palette.energyHex),
      emissiveIntensity: 2.6,
      roughness: 0.1,
      metalness: 0.1,
    }),
  );

  const reactorShaderMat = track(createArcReactorShaderMaterial(palette.energyHex));
  const unibeamMat = track(createEnergyBeamMaterial(palette.energyHex));
  const leftBeamMat = track(createEnergyBeamMaterial(palette.energyHex));
  const rightBeamMat = track(createEnergyBeamMaterial(palette.energyHex));

  const root = new THREE.Group();
  const suitBody = new THREE.Group();
  root.add(suitBody);

  const explodableParts = new Map<
    ExplodablePartId,
    { group: THREE.Group; basePos: THREE.Vector3 }
  >();
  const registerExplodable = (id: ExplodablePartId, group: THREE.Group) => {
    explodableParts.set(id, { group, basePos: group.position.clone() });
  };

  // ---------------------------------------------------------------------------
  // 1. Workshop Pedestal & Grounded Contact Shadow (y = 0)
  // ---------------------------------------------------------------------------
  const pedestalGroup = new THREE.Group();
  root.add(pedestalGroup);

  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.52,
    }),
  );
  const shadowDisc = new THREE.Mesh(
    track(new THREE.CircleGeometry(1.55, 48)),
    shadowMat,
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.015;
  pedestalGroup.add(shadowDisc);

  const plinthProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(1.22, 0),
    new THREE.Vector2(1.18, 0.05),
    new THREE.Vector2(1.06, 0.08),
    new THREE.Vector2(0.95, 0.12),
    new THREE.Vector2(0, 0.12),
  ];
  const plinthGeo = track(new THREE.LatheGeometry(plinthProfile, 48));
  const plinthMesh = new THREE.Mesh(plinthGeo, frameMat);
  plinthMesh.receiveShadow = true;
  plinthMesh.castShadow = true;
  pedestalGroup.add(plinthMesh);

  const dialMat = track(
    new THREE.MeshStandardMaterial({
      map: dialTex,
      color: 0xffffff,
      roughness: 0.35,
      metalness: 0.55,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const dialMesh = new THREE.Mesh(track(new THREE.CircleGeometry(0.94, 64)), dialMat);
  dialMesh.rotation.x = -Math.PI / 2;
  dialMesh.position.y = 0.124;
  dialMesh.receiveShadow = true;
  pedestalGroup.add(dialMesh);

  // Outer brass/gold trim ring on pedestal
  const plinthTrim = new THREE.Mesh(
    track(new THREE.TorusGeometry(1.07, 0.016, 12, 64)),
    secondaryArmorMat,
  );
  plinthTrim.rotation.x = Math.PI / 2;
  plinthTrim.position.y = 0.095;
  pedestalGroup.add(plinthTrim);

  // ---------------------------------------------------------------------------
  // 2. Thighs, Pelvis & Central Titanium Spine Core (Sits flush at y = 0.12)
  // ---------------------------------------------------------------------------
  const thighsGroup = new THREE.Group();
  thighsGroup.position.set(0, 0.52, 0);
  suitBody.add(thighsGroup);
  registerExplodable('thighs', thighsGroup);

  const thighGeo = track(
    new THREE.CylinderGeometry(0.145, 0.122, 0.72, 16),
  );
  const thighArmorGeo = track(
    createExtrudedPlate(
      [
        [-0.12, -0.32],
        [0.12, -0.32],
        [0.145, 0.28],
        [0.0, 0.36],
        [-0.145, 0.28],
      ],
      0.16,
      0.018,
    ),
  );
  const kneeRingGeo = track(new THREE.TorusGeometry(0.125, 0.022, 10, 24));

  [-1, 1].forEach((side) => {
    const legRoot = new THREE.Group();
    legRoot.position.set(side * 0.21, -0.04, 0);
    legRoot.rotation.z = side * -0.055;

    const innerThigh = new THREE.Mesh(thighGeo, frameMat);
    innerThigh.castShadow = true;
    legRoot.add(innerThigh);

    const frontPlate = new THREE.Mesh(thighArmorGeo, primaryArmorMat);
    frontPlate.position.set(0, 0.03, 0.05);
    frontPlate.castShadow = true;
    legRoot.add(frontPlate);

    const goldAccent = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.1, 0.26, 0.04)),
      secondaryArmorMat,
    );
    goldAccent.position.set(side * 0.08, 0.06, 0.12);
    legRoot.add(goldAccent);

    const kneeCap = new THREE.Mesh(kneeRingGeo, secondaryArmorMat);
    kneeCap.rotation.x = Math.PI / 2;
    kneeCap.position.set(0, -0.36, 0.02);
    legRoot.add(kneeCap);

    // Pedestal boot/ankle stanchions connecting down cleanly to y = 0.12
    const anklePost = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.11, 0.14, 0.12, 16)),
      frameMat,
    );
    anklePost.position.set(0, -0.41, 0);
    legRoot.add(anklePost);

    thighsGroup.add(legRoot);
  });

  // Pelvis & Hip Guard
  const pelvisCore = new THREE.Mesh(
    track(
      createExtrudedPlate(
        [
          [-0.28, 0.12],
          [0.28, 0.12],
          [0.2, -0.14],
          [0.06, -0.22],
          [-0.06, -0.22],
          [-0.2, -0.14],
        ],
        0.24,
        0.02,
      ),
    ),
    primaryArmorMat,
  );
  pelvisCore.position.set(0, 0.36, 0.02);
  pelvisCore.castShadow = true;
  thighsGroup.add(pelvisCore);

  // Inner Structural Spine (visible when armor plates explode!)
  const spineCore = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.18, 0.16, 1.05, 18)),
    frameMat,
  );
  spineCore.position.set(0, 1.48, -0.02);
  spineCore.castShadow = true;
  suitBody.add(spineCore);

  // Inner glowing spine power conduit
  const innerConduit = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.055, 0.055, 0.72, 14)),
    eyeMaterial,
  );
  innerConduit.position.set(0, 1.56, 0.08);
  suitBody.add(innerConduit);

  // ---------------------------------------------------------------------------
  // 3. Segmented Abdominal Armor
  // ---------------------------------------------------------------------------
  const abdomenGroup = new THREE.Group();
  abdomenGroup.position.set(0, 1.18, 0.06);
  suitBody.add(abdomenGroup);
  registerExplodable('abdomen', abdomenGroup);

  const abBandGeo = track(
    createExtrudedPlate(
      [
        [-0.23, -0.055],
        [0.23, -0.055],
        [0.27, 0.055],
        [-0.27, 0.055],
      ],
      0.24,
      0.014,
    ),
  );
  for (let i = 0; i < 3; i++) {
    const band = new THREE.Mesh(
      abBandGeo,
      i === 1 ? secondaryArmorMat : primaryArmorMat,
    );
    band.position.set(0, (i - 1) * 0.125, i * 0.012);
    band.scale.set(1 + i * 0.06, 1, 1);
    band.castShadow = true;
    abdomenGroup.add(band);
  }

  // Side rib oblique plates
  [-1, 1].forEach((side) => {
    const flank = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.08, 0.34, 0.2)),
      frameMat,
    );
    flank.position.set(side * 0.25, 0, -0.03);
    flank.rotation.z = side * -0.14;
    abdomenGroup.add(flank);
  });

  // ---------------------------------------------------------------------------
  // 4. Chest Cuirass (Left & Right Beveled Pectoral Plates + Clavicle Collar)
  // ---------------------------------------------------------------------------
  const chestLeftGroup = new THREE.Group();
  chestLeftGroup.position.set(0.18, 1.66, 0.12);
  suitBody.add(chestLeftGroup);
  registerExplodable('chestLeft', chestLeftGroup);

  const chestRightGroup = new THREE.Group();
  chestRightGroup.position.set(-0.18, 1.66, 0.12);
  suitBody.add(chestRightGroup);
  registerExplodable('chestRight', chestRightGroup);

  const buildPectoral = (side: 1 | -1, targetGroup: THREE.Group) => {
    const plate = new THREE.Mesh(
      track(
        createExtrudedPlate(
          [
            [0.02 * side, -0.18],
            [0.24 * side, -0.12],
            [0.27 * side, 0.12],
            [0.14 * side, 0.24],
            [0.0 * side, 0.2],
          ],
          0.22,
          0.022,
        ),
      ),
      primaryArmorMat,
    );
    plate.rotation.y = side * -0.22;
    plate.castShadow = true;
    plate.receiveShadow = true;
    targetGroup.add(plate);

    // Gold/titanium clavicle rib stripe
    const collarTrim = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.22, 0.045, 0.09)),
      secondaryArmorMat,
    );
    collarTrim.position.set(side * 0.08, 0.21, 0.06);
    collarTrim.rotation.z = side * -0.24;
    collarTrim.rotation.y = side * -0.18;
    targetGroup.add(collarTrim);

    // Side intake vent
    const vent = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.06, 0.12, 0.12)),
      frameMat,
    );
    vent.position.set(side * 0.22, -0.04, 0.01);
    targetGroup.add(vent);
  };

  buildPectoral(1, chestLeftGroup);
  buildPectoral(-1, chestRightGroup);

  // Clavicle Neck Collar (static on core)
  const collarRing = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.16, 0.036, 12, 32)),
    secondaryArmorMat,
  );
  collarRing.rotation.x = Math.PI / 2 - 0.18;
  collarRing.position.set(0, 1.93, 0.02);
  suitBody.add(collarRing);

  const neckRibs = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.095, 0.115, 0.18, 20)),
    frameMat,
  );
  neckRibs.position.set(0, 2.0, 0.01);
  suitBody.add(neckRibs);

  // ---------------------------------------------------------------------------
  // 5. Central Arc Reactor Assembly + Unibeam Volumetric Cone
  // ---------------------------------------------------------------------------
  const reactorGroup = new THREE.Group();
  reactorGroup.position.set(0, 1.66, 0.255);
  suitBody.add(reactorGroup);
  registerExplodable('reactorBezel', reactorGroup);

  const bezelProfile = [
    new THREE.Vector2(0.095, -0.025),
    new THREE.Vector2(0.135, -0.025),
    new THREE.Vector2(0.138, 0.025),
    new THREE.Vector2(0.105, 0.038),
    new THREE.Vector2(0.092, 0.015),
  ];
  const bezelGeo = track(new THREE.LatheGeometry(bezelProfile, 36));
  bezelGeo.rotateX(Math.PI / 2);
  const bezelMesh = new THREE.Mesh(bezelGeo, secondaryArmorMat);
  bezelMesh.castShadow = true;
  reactorGroup.add(bezelMesh);

  // Plasma Core Shader Disc
  const coreDisc = new THREE.Mesh(
    track(new THREE.CircleGeometry(0.096, 36)),
    reactorShaderMat,
  );
  coreDisc.position.z = 0.018;
  reactorGroup.add(coreDisc);

  // Rotating 10-blade turbine containment ring
  const reactorTurbineRing = new THREE.Group();
  reactorTurbineRing.position.z = 0.024;
  reactorGroup.add(reactorTurbineRing);

  const bladeGeo = track(new THREE.BoxGeometry(0.012, 0.036, 0.014));
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const blade = new THREE.Mesh(bladeGeo, frameMat);
    blade.position.set(Math.cos(a) * 0.072, Math.sin(a) * 0.072, 0);
    blade.rotation.z = a + Math.PI / 2;
    reactorTurbineRing.add(blade);
  }

  // Unibeam volumetric cone pointing along +Z
  const unibeamGeo = track(new THREE.CylinderGeometry(0.32, 0.085, 3.6, 24, 1, true));
  unibeamGeo.translate(0, 1.8, 0);
  unibeamGeo.rotateX(Math.PI / 2);
  const unibeamMesh = new THREE.Mesh(unibeamGeo, unibeamMat);
  unibeamMesh.position.z = 0.03;
  unibeamMesh.visible = false;
  reactorGroup.add(unibeamMesh);

  // ---------------------------------------------------------------------------
  // 6. Helmet Cranium & Articulated Gold-Titanium Faceplate + Eye Slits
  // ---------------------------------------------------------------------------
  const helmetGroup = new THREE.Group();
  helmetGroup.position.set(0, 2.22, -0.01);
  suitBody.add(helmetGroup);
  registerExplodable('helmet', helmetGroup);

  const cranium = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.162, 28, 24)),
    primaryArmorMat,
  );
  cranium.scale.set(0.92, 1.14, 0.96);
  cranium.castShadow = true;
  helmetGroup.add(cranium);

  // Ear communication pods
  [-1, 1].forEach((side) => {
    const pod = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.048, 0.048, 0.04, 16)),
      secondaryArmorMat,
    );
    pod.rotation.z = Math.PI / 2;
    pod.position.set(side * 0.15, -0.01, -0.01);
    helmetGroup.add(pod);
  });

  // Inner dark endoskeleton face behind faceplate
  const innerFace = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.15, 0.19, 0.11)),
    frameMat,
  );
  innerFace.position.set(0, -0.02, 0.04);
  helmetGroup.add(innerFace);

  // Faceplate Group (proud in front of cranium so no clipping occurs)
  const faceplateGroup = new THREE.Group();
  faceplateGroup.position.set(0, 2.21, 0.155);
  suitBody.add(faceplateGroup);
  registerExplodable('faceplate', faceplateGroup);

  const faceplateMesh = new THREE.Mesh(
    track(
      createExtrudedPlate(
        [
          [-0.085, 0.11],
          [0.085, 0.11],
          [0.112, 0.02],
          [0.085, -0.11],
          [0.036, -0.155],
          [-0.036, -0.155],
          [-0.085, -0.11],
          [-0.112, 0.02],
        ],
        0.055,
        0.014,
      ),
    ),
    secondaryArmorMat,
  );
  faceplateMesh.castShadow = true;
  faceplateGroup.add(faceplateMesh);

  // Crimson forehead crest notch (framed cleanly into top of faceplate)
  const crestPlate = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.052, 0.07, 0.03)),
    primaryArmorMat,
  );
  crestPlate.position.set(0, 0.095, 0.035);
  faceplateGroup.add(crestPlate);

  // Brow ridge overhang for iconic Mark III glare
  const browRidge = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.175, 0.022, 0.026)),
    secondaryArmorMat,
  );
  browRidge.position.set(0, 0.046, 0.044);
  faceplateGroup.add(browRidge);

  // Dark titanium eye-socket channel behind glowing lenses
  const eyeSocket = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.162, 0.032, 0.016)),
    frameMat,
  );
  eyeSocket.position.set(0, 0.018, 0.041);
  faceplateGroup.add(eyeSocket);

  // Chin guard accent
  const chinGuard = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.082, 0.04, 0.032)),
    primaryArmorMat,
  );
  chinGuard.position.set(0, -0.122, 0.036);
  faceplateGroup.add(chinGuard);

  // Glowing Optical Eye Slits (framed inside dark eye-socket channel)
  const eyeGeo = track(new THREE.BoxGeometry(0.056, 0.016, 0.016));
  [-1, 1].forEach((side) => {
    const eye = new THREE.Mesh(eyeGeo, eyeMaterial);
    eye.position.set(side * 0.047, 0.018, 0.05);
    eye.rotation.z = side * 0.16;
    faceplateGroup.add(eye);
  });

  // ---------------------------------------------------------------------------
  // 7. Dorsal Flight Air-Brakes (Rear Wing Flaps)
  // ---------------------------------------------------------------------------
  const dorsalLeftGroup = new THREE.Group();
  dorsalLeftGroup.position.set(0.16, 1.78, -0.14);
  suitBody.add(dorsalLeftGroup);
  registerExplodable('dorsalLeft', dorsalLeftGroup);

  const dorsalRightGroup = new THREE.Group();
  dorsalRightGroup.position.set(-0.16, 1.78, -0.14);
  suitBody.add(dorsalRightGroup);
  registerExplodable('dorsalRight', dorsalRightGroup);

  const dorsalLeftPivot = new THREE.Group();
  dorsalLeftGroup.add(dorsalLeftPivot);
  const dorsalRightPivot = new THREE.Group();
  dorsalRightGroup.add(dorsalRightPivot);

  const flapGeo = track(
    createExtrudedPlate(
      [
        [0, 0],
        [0.16, -0.05],
        [0.2, -0.34],
        [0.02, -0.28],
      ],
      0.032,
      0.008,
    ),
  );
  const flapLeftMesh = new THREE.Mesh(flapGeo, primaryArmorMat);
  flapLeftMesh.position.set(0.06, -0.12, -0.02);
  flapLeftMesh.rotation.y = 0.22;
  dorsalLeftPivot.add(flapLeftMesh);

  const flapRightMesh = new THREE.Mesh(flapGeo, primaryArmorMat);
  flapRightMesh.scale.x = -1;
  flapRightMesh.position.set(-0.06, -0.12, -0.02);
  flapRightMesh.rotation.y = -0.22;
  dorsalRightPivot.add(flapRightMesh);

  // ---------------------------------------------------------------------------
  // 8. Shoulder Pauldrons & Articulated Arms + Repulsor Palms
  // ---------------------------------------------------------------------------
  const pauldronLeftGroup = new THREE.Group();
  pauldronLeftGroup.position.set(0.41, 1.84, 0.02);
  suitBody.add(pauldronLeftGroup);
  registerExplodable('pauldronLeft', pauldronLeftGroup);

  const pauldronRightGroup = new THREE.Group();
  pauldronRightGroup.position.set(-0.41, 1.84, 0.02);
  suitBody.add(pauldronRightGroup);
  registerExplodable('pauldronRight', pauldronRightGroup);

  const buildPauldron = (side: 1 | -1, target: THREE.Group) => {
    const shell = new THREE.Mesh(
      track(
        new THREE.SphereGeometry(0.165, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.62),
      ),
      primaryArmorMat,
    );
    shell.rotation.z = side * -0.58;
    shell.scale.set(1.15, 0.92, 1.05);
    shell.castShadow = true;
    target.add(shell);

    const trim = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.145, 0.018, 10, 24, Math.PI)),
      secondaryArmorMat,
    );
    trim.rotation.z = side * -0.58 + Math.PI * 0.5;
    trim.position.set(side * 0.04, -0.02, 0);
    target.add(trim);
  };
  buildPauldron(1, pauldronLeftGroup);
  buildPauldron(-1, pauldronRightGroup);

  const armLeftExplodeGroup = new THREE.Group();
  armLeftExplodeGroup.position.set(0.46, 1.76, 0.02);
  suitBody.add(armLeftExplodeGroup);
  registerExplodable('armLeft', armLeftExplodeGroup);

  const armRightExplodeGroup = new THREE.Group();
  armRightExplodeGroup.position.set(-0.46, 1.76, 0.02);
  suitBody.add(armRightExplodeGroup);
  registerExplodable('armRight', armRightExplodeGroup);

  const armLeftPivot = new THREE.Group();
  armLeftExplodeGroup.add(armLeftPivot);
  const armRightPivot = new THREE.Group();
  armRightExplodeGroup.add(armRightPivot);

  const buildArmAssembly = (
    side: 1 | -1,
    pivot: THREE.Group,
    beamMat: THREE.ShaderMaterial,
  ) => {
    // Outstretched hero stance (matching Mark III attachment)
    pivot.rotation.z = side * 0.34;
    pivot.rotation.x = -0.18;

    // Bicep mechanical cylinder + gold armor insert
    const bicepCore = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.088, 0.08, 0.34, 16)),
      frameMat,
    );
    bicepCore.position.set(0, -0.18, 0);
    bicepCore.castShadow = true;
    pivot.add(bicepCore);

    const bicepArmor = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.106, 0.095, 0.25, 16)),
      secondaryArmorMat,
    );
    bicepArmor.position.set(0, -0.18, 0);
    bicepArmor.castShadow = true;
    pivot.add(bicepArmor);

    // Elbow actuator joint
    const elbowJoint = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.085, 16, 14)),
      frameMat,
    );
    elbowJoint.position.set(0, -0.37, 0);
    pivot.add(elbowJoint);

    // Forearm Gauntlet (tilted slightly forward)
    const forearmGroup = new THREE.Group();
    forearmGroup.position.set(0, -0.38, 0);
    forearmGroup.rotation.x = -0.32;
    forearmGroup.rotation.z = side * 0.08;
    pivot.add(forearmGroup);

    const gauntlet = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.098, 0.078, 0.36, 16)),
      primaryArmorMat,
    );
    gauntlet.position.set(0, -0.19, 0);
    gauntlet.castShadow = true;
    forearmGroup.add(gauntlet);

    const gauntletFin = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.03, 0.22, 0.045)),
      secondaryArmorMat,
    );
    gauntletFin.position.set(side * 0.085, -0.17, 0.02);
    forearmGroup.add(gauntletFin);

    // Articulated Mechanical Palm + Fingers + Glowing Repulsor Node
    const handGroup = new THREE.Group();
    handGroup.position.set(0, -0.4, 0.03);
    handGroup.rotation.x = -0.52;
    handGroup.rotation.y = side * 0.28;
    forearmGroup.add(handGroup);

    const palmBox = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.11, 0.12, 0.055)),
      primaryArmorMat,
    );
    handGroup.add(palmBox);

    // 4 fingers + thumb silhouette
    const fingerGeo = track(new THREE.BoxGeometry(0.02, 0.068, 0.022));
    for (let f = 0; f < 4; f++) {
      const finger = new THREE.Mesh(fingerGeo, frameMat);
      finger.position.set(-0.036 + f * 0.024, -0.085, 0.012);
      finger.rotation.x = -0.35;
      handGroup.add(finger);
    }
    const thumb = new THREE.Mesh(fingerGeo, secondaryArmorMat);
    thumb.position.set(side * -0.068, -0.01, 0.024);
    thumb.rotation.z = side * -0.55;
    handGroup.add(thumb);

    // Palm Repulsor Emitter Ring & Core
    const repulsorRim = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.034, 0.008, 10, 24)),
      secondaryArmorMat,
    );
    repulsorRim.position.set(0, -0.005, 0.032);
    handGroup.add(repulsorRim);

    const repulsorDisc = new THREE.Mesh(
      track(new THREE.CircleGeometry(0.028, 24)),
      palmGlowMaterial,
    );
    repulsorDisc.position.set(0, -0.005, 0.034);
    handGroup.add(repulsorDisc);

    // Palm Repulsor Beam Mesh (along +Z local of hand)
    const beamGeo = track(new THREE.CylinderGeometry(0.16, 0.032, 3.2, 20, 1, true));
    beamGeo.translate(0, 1.6, 0);
    beamGeo.rotateX(Math.PI / 2);
    const beamMesh = new THREE.Mesh(beamGeo, beamMat);
    beamMesh.position.set(0, -0.005, 0.04);
    beamMesh.visible = false;
    handGroup.add(beamMesh);

    return { handGroup, beamMesh, repulsorDisc };
  };

  const leftArmBuilt = buildArmAssembly(1, armLeftPivot, leftBeamMat);
  const rightArmBuilt = buildArmAssembly(-1, armRightPivot, rightBeamMat);

  // ---------------------------------------------------------------------------
  // 9. Interactive Raycast Hotspot Proxies (Layer 1)
  // ---------------------------------------------------------------------------
  const proxyMat = track(
    new THREE.MeshBasicMaterial({
      visible: false,
    }),
  );

  const createHotspot = (
    id: HotspotId,
    label: string,
    parent: THREE.Object3D,
    localPos: [number, number, number],
    radius: number,
  ): SuitHotspotTarget => {
    const anchor = new THREE.Object3D();
    anchor.position.set(...localPos);
    parent.add(anchor);

    const proxyMesh = new THREE.Mesh(
      track(new THREE.SphereGeometry(radius, 12, 12)),
      proxyMat,
    );
    proxyMesh.position.set(...localPos);
    proxyMesh.layers.set(1);
    proxyMesh.userData.hotspotId = id;
    parent.add(proxyMesh);

    return { id, label, anchor, proxyMesh };
  };

  const hotspots: SuitHotspotTarget[] = [
    createHotspot('reactor', 'Arc Reactor Core', reactorGroup, [0, 0, 0.04], 0.22),
    createHotspot(
      'helmet',
      'Optical Visor Array',
      faceplateGroup,
      [0, 0.02, 0.05],
      0.2,
    ),
    createHotspot(
      'left-palm',
      'Left Palm Repulsor',
      leftArmBuilt.handGroup,
      [0, 0, 0.05],
      0.19,
    ),
    createHotspot(
      'right-palm',
      'Right Palm Repulsor',
      rightArmBuilt.handGroup,
      [0, 0, 0.05],
      0.19,
    ),
  ];

  const applyPalette = (paletteId: ArmorPaletteId, currentMaxAnisotropy: number) => {
    const next = PALETTES[paletteId];
    primaryArmorMat.color.set(next.primaryHex);
    primaryArmorMat.roughness = next.roughnessPrimary;
    primaryArmorMat.metalness = next.metalnessPrimary;

    secondaryArmorMat.color.set(next.secondaryHex);
    frameMat.color.set(next.frameHex);

    eyeMaterial.emissive.set(next.energyHex);
    palmGlowMaterial.emissive.set(next.energyHex);
    reactorShaderMat.uniforms.uEnergyColor.value.set(next.energyHex);
    unibeamMat.uniforms.uColor.value.set(next.energyHex);
    leftBeamMat.uniforms.uColor.value.set(next.energyHex);
    rightBeamMat.uniforms.uColor.value.set(next.energyHex);

    const nextDial = track(
      createCalibrationDialTexture(next.energyHex, currentMaxAnisotropy),
    );
    dialMat.map = nextDial;
    dialMat.needsUpdate = true;
    dialTex.dispose();
    dialTex = nextDial;
  };

  const dispose = () => {
    disposables.forEach((d) => d.dispose());
  };

  return {
    root,
    pedestalGroup,
    explodableParts,
    armLeftPivot,
    armRightPivot,
    dorsalLeftPivot,
    dorsalRightPivot,
    reactorTurbineRing,
    reactorShaderMat,
    unibeamMat,
    leftBeamMat,
    rightBeamMat,
    unibeamMesh,
    leftBeamMesh: leftArmBuilt.beamMesh,
    rightBeamMesh: rightArmBuilt.beamMesh,
    eyeMaterial,
    palmGlowMaterial,
    primaryArmorMat,
    secondaryArmorMat,
    frameMat,
    dialMesh,
    hotspots,
    applyPalette,
    dispose,
  };
}

export { EXPLODE_OFFSETS };
