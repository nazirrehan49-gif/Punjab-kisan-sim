import * as THREE from 'three';
import {
  createCanopyTrimTexture,
  createHoodStripeTexture,
  createRadialContactShadowTexture,
  createRadiatorGrilleTexture,
  createRibbedSteelBumpTexture,
  createRubberBumpTexture,
  createTrolleyArtTexture,
} from './proceduralTextures';
import {
  computeDumpKinematics,
  computeExplodedOffset,
  computeSteeringAngles,
  type CargoId,
  type LiveryPalette,
  RIG_DIMENSIONS,
} from './rigConfig';
import {
  createFrontSteerWheel,
  createRearTractorWheel,
  createTrolleyWheel,
} from './buildWheels';

export interface TractorRigHandle {
  root: THREE.Group;
  rearHitchSlot: THREE.Group;
  interactables: THREE.Object3D[];
  applyLivery: (palette: LiveryPalette, maxAnisotropy: number) => void;
  setCargo: (cargo: CargoId) => void;
  setLightsEnabled: (enabled: boolean) => void;
  setTrolleyAttached: (attached: boolean) => void;
  setCabDriverVisible: (visible: boolean) => void;
  setWorldPose: (
    x: number,
    z: number,
    tractorYaw: number,
    trolleyYaw: number,
    parkedTrolley?: { x: number; z: number; yaw: number } | null,
  ) => void;
  getExhaustTipWorldPos: (out: THREE.Vector3) => THREE.Vector3;
  updateArticulation: (params: {
    dumpPct: number;
    steerDeg: number;
    explodePct: number;
    wheelSpinRad: number;
    idleTime: number;
    engineRunning: boolean;
    clutchPct?: number;
    brakePct?: number;
    accelPct?: number;
    pitchRad?: number;
    rollRad?: number;
    heaveY?: number;
  }) => void;
  dispose: () => void;
}

function tagPart(obj: THREE.Object3D, partId: string) {
  obj.traverse((child) => {
    child.userData.partId = partId;
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

export function buildPakistaniTractorRig(
  initialPalette: LiveryPalette,
  maxAnisotropy: number,
  isSoftwareGl: boolean,
): TractorRigHandle {
  const root = new THREE.Group();
  const interactables: THREE.Object3D[] = [];
  const disposableTextures: THREE.Texture[] = [];
  const disposableGeometries: THREE.BufferGeometry[] = [];
  const disposableMaterials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposableMaterials.push(m);
    return m;
  };

  // Shared PBR Materials
  const rubberBump = createRubberBumpTexture(maxAnisotropy);
  const ribbedSteelBump = createRibbedSteelBumpTexture(maxAnisotropy);
  disposableTextures.push(rubberBump, ribbedSteelBump);

  const rubberMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x222428,
      roughness: 0.78,
      metalness: 0.05,
      bumpMap: rubberBump,
      bumpScale: 0.025,
    }),
  );

  const hoodPaintMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(initialPalette.hoodHex),
      roughness: 0.20,
      metalness: 0.44,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    }),
  );

  const hoodStripeMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.22,
      metalness: 0.34,
      clearcoat: 0.95,
      clearcoatRoughness: 0.1,
    }),
  );

  const chassisMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(initialPalette.chassisHex),
      roughness: 0.56,
      metalness: 0.60,
    }),
  );

  const darkSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x22262e,
      roughness: 0.46,
      metalness: 0.78,
    }),
  );

  const ballastMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2f343d,
      roughness: 0.72,
      metalness: 0.48,
    }),
  );

  const rimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(initialPalette.rimHex),
      roughness: 0.22,
      metalness: 0.85,
    }),
  );

  const chromeMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xf8fafc,
      roughness: 0.10,
      metalness: 0.96,
      clearcoat: 0.8,
    }),
  );

  const brassGoldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(initialPalette.chamakGoldHex),
      roughness: 0.18,
      metalness: 0.90,
    }),
  );

  const canopyTopMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(initialPalette.canopyTopHex),
      roughness: 0.26,
      metalness: 0.34,
      clearcoat: 0.75,
    }),
  );

  const canopyValanceMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.32,
      metalness: 0.50,
    }),
  );

  const trolleyPaintMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(initialPalette.trolleyBaseHex),
      roughness: 0.24,
      metalness: 0.44,
      clearcoat: 0.88,
      clearcoatRoughness: 0.12,
      bumpMap: ribbedSteelBump,
      bumpScale: 0.02,
    }),
  );

  const trolleyArtMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.26,
      metalness: 0.38,
      clearcoat: 0.82,
      clearcoatRoughness: 0.14,
      bumpMap: ribbedSteelBump,
      bumpScale: 0.018,
    }),
  );

  const grilleTex = createRadiatorGrilleTexture(maxAnisotropy);
  disposableTextures.push(grilleTex);
  const grilleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: grilleTex,
      roughness: 0.48,
      metalness: 0.65,
    }),
  );

  const headlightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: new THREE.Color(0xfef08a),
      emissiveIntensity: 1.8,
      roughness: 0.1,
      metalness: 0.1,
    }),
  );

  const taillightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: new THREE.Color(0xdc2626),
      emissiveIntensity: 1.2,
      roughness: 0.2,
      metalness: 0.1,
    }),
  );

  const seatMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1c1917,
      roughness: 0.82,
      metalness: 0.05,
    }),
  );

  // Texture swapping references
  let currentTrolleyTex: THREE.CanvasTexture | null = null;
  let currentCanopyTex: THREE.CanvasTexture | null = null;
  let currentHoodTex: THREE.CanvasTexture | null = null;

  const applyLivery = (palette: LiveryPalette, aniso: number) => {
    hoodPaintMat.color.set(palette.hoodHex);
    chassisMat.color.set(palette.chassisHex);
    rimMat.color.set(palette.rimHex);
    canopyTopMat.color.set(palette.canopyTopHex);
    trolleyPaintMat.color.set(palette.trolleyBaseHex);
    brassGoldMat.color.set(palette.chamakGoldHex);

    const nextTrolley = createTrolleyArtTexture(palette, aniso);
    const nextCanopy = createCanopyTrimTexture(palette, aniso);
    const nextHood = createHoodStripeTexture(palette, aniso);

    trolleyArtMat.map = nextTrolley;
    trolleyArtMat.needsUpdate = true;

    canopyValanceMat.map = nextCanopy;
    canopyValanceMat.needsUpdate = true;

    hoodStripeMat.map = nextHood;
    hoodStripeMat.needsUpdate = true;

    currentTrolleyTex?.dispose();
    currentCanopyTex?.dispose();
    currentHoodTex?.dispose();

    currentTrolleyTex = nextTrolley;
    currentCanopyTex = nextCanopy;
    currentHoodTex = nextHood;
  };

  applyLivery(initialPalette, maxAnisotropy);

  // Ground contact shadow discs (soft radial shadows beneath tractor & trolley)
  const contactTex = createRadialContactShadowTexture();
  disposableTextures.push(contactTex);
  const contactShadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: contactTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    }),
  );

  // =========================================================================
  // 1. TRACTOR ASSEMBLY (World-posable vehicle root + vibing chassis group)
  // =========================================================================
  const tractorWorldPivot = new THREE.Group();
  root.add(tractorWorldPivot);

  const tractorShadowDisc = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(4.8, 3.3)),
    contactShadowMat,
  );
  tractorShadowDisc.rotation.x = -Math.PI / 2;
  tractorShadowDisc.position.set(0.0, 0.015, 0.35);
  tractorWorldPivot.add(tractorShadowDisc);

  const tractorGroup = new THREE.Group();
  tractorWorldPivot.add(tractorGroup);

  // Suspension-sprung upper body group (pitches on brake/accel, rolls on cornering)
  const sprungBodyGroup = new THREE.Group();
  tractorGroup.add(sprungBodyGroup);

  // Rear 3-point hydraulic hitch slot for farming implements (plow, seeder, harvester)
  const rearHitchSlot = new THREE.Group();
  rearHitchSlot.position.set(-1.72, 0.24, 0);
  sprungBodyGroup.add(rearHitchSlot);

  // -- A. Chassis, Axles, Cockpit, Fenders & Hitch --
  const chassisGroup = new THREE.Group();
  sprungBodyGroup.add(chassisGroup);

  // Main backbone transmission & differential housing
  const transCase = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.35, 0.56, 0.56)),
    chassisMat,
  );
  transCase.position.set(0.22, 0.78, 0);
  chassisGroup.add(transCase);

  // Rear differential pumpkin & axle trumpets
  const diffPumpkin = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.68, 16)),
    chassisMat,
  );
  diffPumpkin.rotation.x = Math.PI / 2;
  diffPumpkin.position.set(RIG_DIMENSIONS.rearAxleX, RIG_DIMENSIONS.rearTireRadius, 0);
  chassisGroup.add(diffPumpkin);

  const rearAxleTube = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.14, 0.14, RIG_DIMENSIONS.rearTrackHalf * 2 + 0.1, 16)),
    chassisMat,
  );
  rearAxleTube.rotation.x = Math.PI / 2;
  rearAxleTube.position.set(RIG_DIMENSIONS.rearAxleX, RIG_DIMENSIONS.rearTireRadius, 0);
  chassisGroup.add(rearAxleTube);

  // Front drop-forged axle beam
  const frontAxleBeam = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.18, 0.16, RIG_DIMENSIONS.frontTrackHalf * 2 - 0.1)),
    chassisMat,
  );
  frontAxleBeam.position.set(RIG_DIMENSIONS.frontAxleX, RIG_DIMENSIONS.frontTireRadius + 0.08, 0);
  chassisGroup.add(frontAxleBeam);

  // Front bolster pivot block
  const frontBolster = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.45, 0.42, 0.48)),
    chassisMat,
  );
  frontBolster.position.set(RIG_DIMENSIONS.frontAxleX, 0.72, 0);
  chassisGroup.add(frontBolster);

  // Rear fenders (sculpted curved mudguards over rear tires)
  const fenderShape = new THREE.Shape();
  fenderShape.absarc(0, 0, 1.02, Math.PI * 0.08, Math.PI * 0.92, false);
  fenderShape.absarc(0, 0, 0.96, Math.PI * 0.92, Math.PI * 0.08, true);
  const fenderGeo = trackGeo(
    new THREE.ExtrudeGeometry(fenderShape, {
      depth: 0.48,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 2,
      curveSegments: 20,
    }),
  );
  [-1, 1].forEach((side) => {
    const fender = new THREE.Mesh(fenderGeo, hoodPaintMat);
    fender.position.set(
      RIG_DIMENSIONS.rearAxleX,
      RIG_DIMENSIONS.rearTireRadius + 0.04,
      side > 0 ? RIG_DIMENSIONS.rearTrackHalf - 0.24 : -RIG_DIMENSIONS.rearTrackHalf - 0.24,
    );
    chassisGroup.add(fender);

    // Fender auxiliary tail/marker lamp
    const marker = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.08, 0.10, 0.18)),
      taillightMat,
    );
    marker.position.set(
      RIG_DIMENSIONS.rearAxleX - 0.96,
      RIG_DIMENSIONS.rearTireRadius + 0.36,
      side * RIG_DIMENSIONS.rearTrackHalf,
    );
    chassisGroup.add(marker);

    // Diamond-plate footstep platform
    const step = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.68, 0.06, 0.34)),
      darkSteelMat,
    );
    step.position.set(-0.08, 0.66, side * 0.48);
    chassisGroup.add(step);
  });

  // Operator Cockpit: Steering pedestal, angled wheel, levers, cushioned seat
  const dashTower = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.42, 0.68, 0.56)),
    chassisMat,
  );
  dashTower.position.set(0.08, 1.24, 0);
  chassisGroup.add(dashTower);

  const steeringCol = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.038, 0.045, 0.56, 12)),
    darkSteelMat,
  );
  steeringCol.position.set(-0.18, 1.66, 0);
  steeringCol.rotation.z = 0.58;
  chassisGroup.add(steeringCol);

  const steeringWheelGroup = new THREE.Group();
  steeringWheelGroup.position.set(-0.34, 1.88, 0);
  steeringWheelGroup.rotation.z = 0.58;
  const steeringWheelSpinPivot = new THREE.Group();
  steeringWheelGroup.add(steeringWheelSpinPivot);

  const wheelRim = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.24, 0.022, 10, 24)),
    seatMat,
  );
  wheelRim.rotation.x = Math.PI / 2;
  steeringWheelSpinPivot.add(wheelRim);
  for (let s = 0; s < 3; s++) {
    const spoke = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.46, 0.018, 0.026)),
      darkSteelMat,
    );
    spoke.rotation.y = (s / 3) * Math.PI;
    steeringWheelSpinPivot.add(spoke);
  }
  const wheelHub = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.055, 0.06, 0.032, 14)),
    seatMat,
  );
  steeringWheelSpinPivot.add(wheelHub);
  const spinnerKnob = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.024, 0.018, 0.065, 10)),
    brassGoldMat,
  );
  spinnerKnob.position.set(0.21, 0.035, 0.09);
  steeringWheelSpinPivot.add(spinnerKnob);
  chassisGroup.add(steeringWheelGroup);

  // Operator Floor Pedals: Clutch (left), Brake (right-inner), Accelerator (right-outer)
  const createCabPedal = (x: number, y: number, z: number, padColorMat: THREE.Material) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);
    const arm = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.24, 8)),
      chromeMat,
    );
    arm.position.set(-0.08, -0.10, 0);
    arm.rotation.z = -0.65;
    const pad = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.09, 0.025, 0.11)),
      padColorMat,
    );
    pad.position.set(-0.15, -0.19, 0);
    pad.rotation.z = 0.45;
    pivot.add(arm, pad);
    chassisGroup.add(pivot);
    return pivot;
  };
  const clutchPedalPivot = createCabPedal(-0.04, 1.06, -0.24, darkSteelMat);
  const brakePedalPivot = createCabPedal(-0.04, 1.06, 0.16, hoodPaintMat);
  const accelPedalPivot = createCabPedal(-0.04, 1.04, 0.31, brassGoldMat);

  // High-back cushioned tractor seat
  const seatBase = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.46, 0.14, 0.50)),
    seatMat,
  );
  seatBase.position.set(-0.82, 1.38, 0);
  const seatBack = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.14, 0.52, 0.48)),
    seatMat,
  );
  seatBack.position.set(-1.02, 1.62, 0);
  seatBack.rotation.z = -0.14;
  chassisGroup.add(seatBase, seatBack);

  // Gear shift levers
  [-0.08, 0.08].forEach((zOff, idx) => {
    const lever = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.014, 0.016, 0.48, 8)),
      chromeMat,
    );
    lever.position.set(-0.22 + idx * 0.08, 1.24, zOff);
    lever.rotation.z = -0.22;
    const knob = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.036, 12, 12)),
      idx === 0 ? hoodPaintMat : brassGoldMat,
    );
    knob.position.set(-0.17 + idx * 0.08, 1.48, zOff);
    chassisGroup.add(lever, knob);
  });

  // Heavy rear 3-point hitch & swinging drawbar
  const drawbar = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.85, 0.08, 0.14)),
    darkSteelMat,
  );
  drawbar.position.set(RIG_DIMENSIONS.hitchX + 0.35, RIG_DIMENSIONS.hitchY, 0);
  const hitchPin = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.22, 12)),
    brassGoldMat,
  );
  hitchPin.position.set(RIG_DIMENSIONS.hitchX, RIG_DIMENSIONS.hitchY + 0.02, 0);
  chassisGroup.add(drawbar, hitchPin);

  [-0.36, 0.36].forEach((zOff) => {
    const liftArm = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.82, 0.07, 0.05)),
      chassisMat,
    );
    liftArm.position.set(-1.35, 0.72, zOff);
    liftArm.rotation.z = 0.18;
    chassisGroup.add(liftArm);
  });

  // Seated Operator Driver Figure (visible in external/showcase views, hidden in 1st-person cab)
  const driverGroup = new THREE.Group();
  const driverTorsoMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 }));
  const driverSkinMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xc6936c, roughness: 0.72 }));
  const driverTurbanMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.8 }));
  const driverTorso = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.44, 0.36)), driverTorsoMat);
  driverTorso.position.set(-0.78, 1.66, 0);
  driverTorso.rotation.z = -0.1;
  const driverHead = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.125, 12, 10)), driverSkinMat);
  driverHead.position.set(-0.74, 2.02, 0);
  const driverCap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.135, 0.138, 0.10, 12)), driverTurbanMat);
  driverCap.position.set(-0.75, 2.09, 0);
  [-0.17, 0.17].forEach((armZ) => {
    const arm = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.04, 0.036, 0.44, 8)), driverTorsoMat);
    arm.position.set(-0.56, 1.82, armZ);
    arm.rotation.z = 1.25;
    driverGroup.add(arm);
  });
  driverGroup.add(driverTorso, driverHead, driverCap);
  chassisGroup.add(driverGroup);

  // -- B. Exposed Heavy Diesel Engine Block (under/below hood) --
  const engineGroup = new THREE.Group();
  tagPart(engineGroup, 'engine');
  sprungBodyGroup.add(engineGroup);
  interactables.push(engineGroup);

  const engineBlock = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.18, 0.58, 0.50)),
    ballastMat,
  );
  engineBlock.position.set(0.88, 1.12, 0);
  const valveCover = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.06, 0.14, 0.34)),
    hoodPaintMat,
  );
  valveCover.position.set(0.88, 1.46, 0);
  const radiatorCore = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.14, 0.62, 0.54)),
    darkSteelMat,
  );
  radiatorCore.position.set(1.58, 1.18, 0);
  engineGroup.add(engineBlock, valveCover, radiatorCore);

  // Cylinder injectors & fuel filter canisters
  for (let c = 0; c < 4; c++) {
    const cylHead = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.12, 10)),
      chromeMat,
    );
    cylHead.position.set(0.54 + c * 0.22, 1.54, 0);
    engineGroup.add(cylHead);
  }
  const oilFilter = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 0.24, 14)),
    brassGoldMat,
  );
  oilFilter.position.set(0.95, 1.05, 0.30);
  engineGroup.add(oilFilter);
  tagPart(engineGroup, 'engine');

  // -- C. Sculpted Tractor Hood / Bonnet & Grille --
  const hoodGroup = new THREE.Group();
  sprungBodyGroup.add(hoodGroup);
  interactables.push(hoodGroup);

  // Beveled extruded tractor hood profile (side view in XY, extruded along Z)
  const hoodShape = new THREE.Shape();
  hoodShape.moveTo(0.15, 1.18);
  hoodShape.lineTo(1.76, 1.18);
  hoodShape.lineTo(1.86, 1.62);
  hoodShape.lineTo(1.70, 1.72);
  hoodShape.lineTo(0.22, 1.74);
  hoodShape.lineTo(0.15, 1.62);
  hoodShape.closePath();

  const hoodGeo = trackGeo(
    new THREE.ExtrudeGeometry(hoodShape, {
      depth: 0.68,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.035,
      bevelSegments: 3,
    }),
  );
  hoodGeo.translate(0, 0, -0.34);
  const hoodMesh = new THREE.Mesh(hoodGeo, hoodPaintMat);
  hoodGroup.add(hoodMesh);

  // Side heritage stripe plates
  [-1, 1].forEach((side) => {
    const stripePlate = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(1.48, 0.44)),
      hoodStripeMat,
    );
    stripePlate.position.set(0.98, 1.44, side * 0.382);
    if (side < 0) stripePlate.rotation.y = Math.PI;
    hoodGroup.add(stripePlate);
  });

  // Front radiator grille + chrome bezel + twin headlights
  const grilleBezel = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.08, 0.52, 0.62)),
    chromeMat,
  );
  grilleBezel.position.set(1.83, 1.44, 0);
  const grillePanel = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.05, 0.44, 0.54)),
    grilleMat,
  );
  grillePanel.position.set(1.86, 1.44, 0);
  hoodGroup.add(grilleBezel, grillePanel);

  // Nose emblem crest
  const noseEmblem = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.085, 0.085, 0.04, 16)),
    brassGoldMat,
  );
  noseEmblem.rotation.z = Math.PI / 2;
  noseEmblem.position.set(1.89, 1.64, 0);
  hoodGroup.add(noseEmblem);

  // Twin side-mounted chrome tractor headlights
  const headlightBulbs: THREE.Mesh[] = [];
  [-0.46, 0.46].forEach((zOff) => {
    const stalk = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.22, 8)),
      chromeMat,
    );
    stalk.rotation.x = Math.PI / 2;
    stalk.position.set(1.66, 1.40, zOff * 0.82);

    const bucket = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.105, 0.075, 0.16, 16)),
      chromeMat,
    );
    bucket.rotation.z = Math.PI / 2;
    bucket.position.set(1.68, 1.40, zOff);

    const lens = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.092, 0.092, 0.02, 16)),
      headlightMat,
    );
    lens.rotation.z = Math.PI / 2;
    lens.position.set(1.76, 1.40, zOff);
    headlightBulbs.push(lens);
    hoodGroup.add(stalk, bucket, lens);
  });
  tagPart(hoodGroup, 'hood');

  // -- D. Vertical Chrome Exhaust Stack & Air Pre-Cleaner Snorkel --
  const exhaustGroup = new THREE.Group();
  sprungBodyGroup.add(exhaustGroup);
  interactables.push(exhaustGroup);

  const exhaustCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.06, 1.45, -0.28),
    new THREE.Vector3(1.06, 1.68, -0.40),
    new THREE.Vector3(1.06, 1.92, -0.40),
  ]);
  const exhaustPipe = new THREE.Mesh(
    trackGeo(new THREE.TubeGeometry(exhaustCurve, 14, 0.038, 12, false)),
    chromeMat,
  );
  const mufflerBarrel = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.082, 0.082, 0.58, 16)),
    chromeMat,
  );
  mufflerBarrel.position.set(1.06, 2.20, -0.40);

  const upperStack = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.042, 0.042, 0.52, 14)),
    chromeMat,
  );
  upperStack.position.set(1.06, 2.72, -0.40);

  // Articulated exhaust rain flapper cap (pivots on hinge)
  const flapPivot = new THREE.Group();
  flapPivot.position.set(1.02, 2.98, -0.40);
  const flapCap = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.056, 0.056, 0.015, 14)),
    brassGoldMat,
  );
  flapCap.position.set(0.04, 0.01, 0);
  const flapWeight = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.04, 0.03, 0.03)),
    chromeMat,
  );
  flapWeight.position.set(-0.02, 0.02, 0);
  flapPivot.add(flapCap, flapWeight);

  // Opposite-side Air Intake Snorkel & Cyclonic Pre-Cleaner Bowl
  const snorkelPipe = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.78, 12)),
    darkSteelMat,
  );
  snorkelPipe.position.set(1.22, 1.92, 0.36);
  const preCleanerCap = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.11, 0.09, 0.14, 16)),
    brassGoldMat,
  );
  preCleanerCap.position.set(1.22, 2.34, 0.36);

  const exhaustTipAnchor = new THREE.Object3D();
  exhaustTipAnchor.position.set(1.06, 3.01, -0.40);

  exhaustGroup.add(
    exhaustPipe,
    mufflerBarrel,
    upperStack,
    flapPivot,
    exhaustTipAnchor,
    snorkelPipe,
    preCleanerCap,
  );
  tagPart(exhaustGroup, 'exhaust');

  // -- E. Heavy Front Steel Bull-Bar / Bumper & Paranda Tassels --
  const bullbarGroup = new THREE.Group();
  sprungBodyGroup.add(bullbarGroup);
  interactables.push(bullbarGroup);

  const mainBumper = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.24, 0.26, 1.48)),
    chassisMat,
  );
  mainBumper.position.set(2.08, 0.72, 0);
  const bumperTrim = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.04, 0.12, 1.42)),
    brassGoldMat,
  );
  bumperTrim.position.set(2.21, 0.72, 0);

  // Upper tubular bull-bar guard frame
  const guardBarCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(2.08, 0.84, -0.58),
    new THREE.Vector3(2.18, 1.24, -0.48),
    new THREE.Vector3(2.18, 1.24, 0.48),
    new THREE.Vector3(2.08, 0.84, 0.58),
  ]);
  const guardTube = new THREE.Mesh(
    trackGeo(new THREE.TubeGeometry(guardBarCurve, 24, 0.032, 10, false)),
    chromeMat,
  );
  const towClevis = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.075, 0.022, 8, 16)),
    brassGoldMat,
  );
  towClevis.position.set(2.24, 0.68, 0);
  towClevis.rotation.y = Math.PI / 2;

  // Decorative woven Paranda tassels hanging off front bumper corners
  const parandaMatRed = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.75 }),
  );
  const parandaMatGold = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.65 }),
  );
  const parandaGroup: THREE.Group[] = [];
  [-0.64, -0.48, 0.48, 0.64].forEach((zOff, idx) => {
    const pPivot = new THREE.Group();
    pPivot.position.set(2.15, 0.58, zOff);
    const cord = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(0.045, 0.24, 8)),
      idx % 2 === 0 ? parandaMatRed : parandaMatGold,
    );
    cord.position.y = -0.12;
    pPivot.add(cord);
    parandaGroup.push(pPivot);
    bullbarGroup.add(pPivot);
  });

  bullbarGroup.add(mainBumper, bumperTrim, guardTube, towClevis);
  tagPart(bullbarGroup, 'bullbar');

  // -- F. Iconic Pakistani Chhatri Canopy, Tinted Windscreen & Taj Crown --
  const canopyGroup = new THREE.Group();
  sprungBodyGroup.add(canopyGroup);
  interactables.push(canopyGroup);

  // 4 Chrome tubular support posts anchored to rear fenders & dash
  const postPositions: [number, number, number, number][] = [
    [-1.18, 1.48, -0.78, 2.74],
    [-1.18, 1.48, 0.78, 2.74],
    [-0.10, 1.45, -0.68, 2.74],
    [-0.10, 1.45, 0.68, 2.74],
  ];
  postPositions.forEach(([px, py0, pz, py1]) => {
    const h = py1 - py0;
    const post = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.028, 0.032, h, 10)),
      chromeMat,
    );
    post.position.set(px, py0 + h / 2, pz);
    canopyGroup.add(post);
  });

  // Roof Canopy Sunshade Box & Beveled Top Cap
  const canopyRoof = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.76, 0.10, 1.72)),
    canopyTopMat,
  );
  canopyRoof.position.set(-0.56, 2.84, 0);
  canopyGroup.add(canopyRoof);

  // Ornate Chamak-Patti Valance Trim wrapping 4 edges + clean dark steel headliner underneath
  const valanceBox = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.80, 0.16, 1.76)),
    [
      canopyValanceMat,
      canopyValanceMat,
      canopyTopMat,
      darkSteelMat,
      canopyValanceMat,
      canopyValanceMat,
    ],
  );
  valanceBox.position.set(-0.56, 2.73, 0);
  canopyGroup.add(valanceBox);

  // Decorative Taj Crown Crest on the front canopy brow
  const tajShape = new THREE.Shape();
  tajShape.moveTo(-0.58, 0);
  tajShape.lineTo(-0.46, 0.18);
  tajShape.lineTo(-0.26, 0.12);
  tajShape.lineTo(0, 0.30);
  tajShape.lineTo(0.26, 0.12);
  tajShape.lineTo(0.46, 0.18);
  tajShape.lineTo(0.58, 0);
  tajShape.closePath();

  const tajGeo = trackGeo(
    new THREE.ExtrudeGeometry(tajShape, {
      depth: 0.04,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.01,
      bevelSegments: 2,
    }),
  );
  tajGeo.rotateY(Math.PI / 2);
  const tajMesh = new THREE.Mesh(tajGeo, brassGoldMat);
  tajMesh.position.set(0.32, 2.86, 0);
  canopyGroup.add(tajMesh);

  // Roof-mounted 4 chrome auxiliary floodlights
  [-0.56, -0.22, 0.22, 0.56].forEach((zOff) => {
    const floodHousing = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.068, 0.055, 0.10, 12)),
      chromeMat,
    );
    floodHousing.rotation.z = Math.PI / 2;
    floodHousing.position.set(0.34, 2.82, zOff);
    const floodLens = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.058, 0.058, 0.015, 12)),
      headlightMat,
    );
    floodLens.rotation.z = Math.PI / 2;
    floodLens.position.set(0.39, 2.82, zOff);
    headlightBulbs.push(floodLens);
    canopyGroup.add(floodHousing, floodLens);
  });

  // Side wing mirrors on chrome stalks
  [-0.92, 0.92].forEach((zOff) => {
    const arm = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.32, 8)),
      chromeMat,
    );
    arm.rotation.x = Math.PI / 2;
    arm.position.set(0.02, 2.38, zOff * 0.85);
    const mirror = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.04, 0.22, 0.13)),
      chromeMat,
    );
    mirror.position.set(0.06, 2.38, zOff);
    canopyGroup.add(arm, mirror);
  });
  // Clear tinted safety cab windscreen + roof amber hazard strobe beacon
  const cabGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xdbeafe,
      roughness: 0.08,
      metalness: 0.1,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      clearcoat: 1.0,
    }),
  );
  const frontGlass = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.025, 0.96, 1.30)),
    cabGlassMat,
  );
  frontGlass.position.set(-0.08, 2.22, 0);
  frontGlass.renderOrder = 3;
  canopyGroup.add(frontGlass);

  const amberBeaconMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: new THREE.Color(0xf97316),
      emissiveIntensity: 1.6,
      roughness: 0.2,
    }),
  );
  const roofBeacon = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.075, 0.085, 0.14, 14)),
    amberBeaconMat,
  );
  roofBeacon.position.set(-1.15, 2.96, -0.58);
  canopyGroup.add(roofBeacon);

  tagPart(canopyGroup, 'canopy');

  // -- G. Tractor Wheels (Steer Pivots & Rolling Hubs) --
  const wheelMats = {
    rubber: rubberMat,
    rim: rimMat,
    ballast: ballastMat,
    chrome: chromeMat,
    darkSteel: darkSteelMat,
  };

  const rearWheelLeftPivot = new THREE.Group();
  rearWheelLeftPivot.position.set(
    RIG_DIMENSIONS.rearAxleX,
    RIG_DIMENSIONS.rearTireRadius,
    -RIG_DIMENSIONS.rearTrackHalf,
  );
  const rearWheelLeftMesh = createRearTractorWheel(
    RIG_DIMENSIONS.rearTireRadius,
    RIG_DIMENSIONS.rearTireWidth,
    true,
    wheelMats,
  );
  rearWheelLeftPivot.add(rearWheelLeftMesh);
  tractorGroup.add(rearWheelLeftPivot);
  interactables.push(rearWheelLeftPivot);

  const rearWheelRightPivot = new THREE.Group();
  rearWheelRightPivot.position.set(
    RIG_DIMENSIONS.rearAxleX,
    RIG_DIMENSIONS.rearTireRadius,
    RIG_DIMENSIONS.rearTrackHalf,
  );
  const rearWheelRightMesh = createRearTractorWheel(
    RIG_DIMENSIONS.rearTireRadius,
    RIG_DIMENSIONS.rearTireWidth,
    false,
    wheelMats,
  );
  rearWheelRightPivot.add(rearWheelRightMesh);
  tractorGroup.add(rearWheelRightPivot);
  interactables.push(rearWheelRightPivot);

  // Front wheels have outer steer knuckle group + inner spin group
  const frontLeftSteerGroup = new THREE.Group();
  frontLeftSteerGroup.position.set(
    RIG_DIMENSIONS.frontAxleX,
    RIG_DIMENSIONS.frontTireRadius,
    -RIG_DIMENSIONS.frontTrackHalf,
  );
  const frontLeftSpin = createFrontSteerWheel(
    RIG_DIMENSIONS.frontTireRadius,
    RIG_DIMENSIONS.frontTireWidth,
    true,
    wheelMats,
  );
  frontLeftSteerGroup.add(frontLeftSpin);
  tractorGroup.add(frontLeftSteerGroup);
  interactables.push(frontLeftSteerGroup);

  const frontRightSteerGroup = new THREE.Group();
  frontRightSteerGroup.position.set(
    RIG_DIMENSIONS.frontAxleX,
    RIG_DIMENSIONS.frontTireRadius,
    RIG_DIMENSIONS.frontTrackHalf,
  );
  const frontRightSpin = createFrontSteerWheel(
    RIG_DIMENSIONS.frontTireRadius,
    RIG_DIMENSIONS.frontTireWidth,
    false,
    wheelMats,
  );
  frontRightSteerGroup.add(frontRightSpin);
  tractorGroup.add(frontRightSteerGroup);
  interactables.push(frontRightSteerGroup);

  // Working headlight SpotLight (only active on GPU / when enabled, modest cost)
  const frontBeamLight = new THREE.SpotLight(0xfffbeb, isSoftwareGl ? 0 : 12, 16, 0.55, 0.65, 1.5);
  frontBeamLight.position.set(1.85, 1.45, 0);
  frontBeamLight.target.position.set(8.5, 0.1, 0);
  tractorGroup.add(frontBeamLight, frontBeamLight.target);

  // =========================================================================
  // 2. TANDEM HEAVY PAKISTANI TRUCK-ART TROLLEY RIG (Hitch-Pivoted)
  // =========================================================================
  const trolleyHitchPivot = new THREE.Group();
  trolleyHitchPivot.position.set(RIG_DIMENSIONS.hitchX, 0, 0);
  root.add(trolleyHitchPivot);

  const trolleyRoot = new THREE.Group();
  trolleyRoot.position.set(-RIG_DIMENSIONS.hitchX, 0, 0);
  trolleyHitchPivot.add(trolleyRoot);

  const trolleyShadowDisc = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(5.6, 3.0)),
    contactShadowMat,
  );
  trolleyShadowDisc.rotation.x = -Math.PI / 2;
  trolleyShadowDisc.position.set(-5.35, 0.015, 0);
  trolleyRoot.add(trolleyShadowDisc);

  const trolleyChassisGroup = new THREE.Group();
  trolleyRoot.add(trolleyChassisGroup);

  // Drawbar A-frame tongue connecting tractor hitch (-1.78) to trolley front (-3.25)
  [-1, 1].forEach((side) => {
    const tongueArm = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.62, 0.12, 0.10)),
      darkSteelMat,
    );
    tongueArm.position.set(-2.54, 0.68, side * 0.24);
    tongueArm.rotation.y = side * 0.28;
    tongueArm.rotation.z = -0.14;
    trolleyChassisGroup.add(tongueArm);
  });

  // Pintle tow eye loop meeting the hitch pin
  const pintleRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.08, 0.025, 8, 16)),
    brassGoldMat,
  );
  pintleRing.rotation.x = Math.PI / 2;
  pintleRing.position.set(RIG_DIMENSIONS.hitchX, RIG_DIMENSIONS.hitchY + 0.02, 0);
  trolleyChassisGroup.add(pintleRing);

  // Main twin I-beam longitudinal chassis rails
  [-0.56, 0.56].forEach((zOff) => {
    const rail = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(4.25, 0.18, 0.12)),
      darkSteelMat,
    );
    rail.position.set(-5.30, 0.84, zOff);
    trolleyChassisGroup.add(rail);
  });

  // Tandem axle beams & heavy leaf-spring bogies
  [RIG_DIMENSIONS.trolleyFrontAxleX, RIG_DIMENSIONS.trolleyRearAxleX].forEach((ax) => {
    const axleBeam = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.09, 0.09, RIG_DIMENSIONS.trolleyTrackHalf * 2, 14)),
      darkSteelMat,
    );
    axleBeam.rotation.x = Math.PI / 2;
    axleBeam.position.set(ax, RIG_DIMENSIONS.trolleyTireRadius, 0);
    trolleyChassisGroup.add(axleBeam);
  });

  // Rear bumper & dual truck-art mudflaps + tail lamps
  const trolleyRearBumper = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.16, 0.16, 2.26)),
    darkSteelMat,
  );
  trolleyRearBumper.position.set(-7.38, 0.66, 0);
  trolleyChassisGroup.add(trolleyRearBumper);

  [-0.88, 0.88].forEach((zOff) => {
    const tailLamp = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.05, 0.12, 0.24)),
      taillightMat,
    );
    tailLamp.position.set(-7.46, 0.68, zOff);
    const mudflap = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.03, 0.36, 0.38)),
      rubberMat,
    );
    mudflap.position.set(-7.22, 0.42, zOff);
    mudflap.rotation.z = 0.08;
    trolleyChassisGroup.add(tailLamp, mudflap);
  });

  // Trolley Tandem Wheels (4 wheels grouped left/right for exploded inspection)
  const trolleyWheelsLeftGroup = new THREE.Group();
  const trolleyWheelsRightGroup = new THREE.Group();
  trolleyRoot.add(trolleyWheelsLeftGroup, trolleyWheelsRightGroup);
  interactables.push(trolleyWheelsLeftGroup, trolleyWheelsRightGroup);

  const trolleySpinMeshes: THREE.Group[] = [];
  [RIG_DIMENSIONS.trolleyFrontAxleX, RIG_DIMENSIONS.trolleyRearAxleX].forEach((ax) => {
    const wL = createTrolleyWheel(
      RIG_DIMENSIONS.trolleyTireRadius,
      RIG_DIMENSIONS.trolleyTireWidth,
      true,
      wheelMats,
    );
    wL.position.set(ax, RIG_DIMENSIONS.trolleyTireRadius, -RIG_DIMENSIONS.trolleyTrackHalf);
    trolleyWheelsLeftGroup.add(wL);
    trolleySpinMeshes.push(wL);

    const wR = createTrolleyWheel(
      RIG_DIMENSIONS.trolleyTireRadius,
      RIG_DIMENSIONS.trolleyTireWidth,
      false,
      wheelMats,
    );
    wR.position.set(ax, RIG_DIMENSIONS.trolleyTireRadius, RIG_DIMENSIONS.trolleyTrackHalf);
    trolleyWheelsRightGroup.add(wR);
    trolleySpinMeshes.push(wR);
  });

  // -- Hydraulic Telescopic Dump Ram (anchored to trolley chassis, rotates smoothly) --
  const hydraulicRamPivot = new THREE.Group();
  hydraulicRamPivot.position.set(
    RIG_DIMENSIONS.trolleyRamChassisX,
    RIG_DIMENSIONS.trolleyRamChassisY,
    0,
  );
  trolleyChassisGroup.add(hydraulicRamPivot);
  interactables.push(hydraulicRamPivot);

  const ramOuterBarrel = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.078, 0.088, 0.44, 16)),
    hoodPaintMat,
  );
  ramOuterBarrel.rotation.z = -Math.PI / 2;
  ramOuterBarrel.position.x = 0.22;
  hydraulicRamPivot.add(ramOuterBarrel);

  // Inner chrome rod telescopes out from the barrel along +X toward the bed bracket
  const ramPistonRod = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.048, 0.052, 1.0, 14)),
    chromeMat,
  );
  ramPistonRod.rotation.z = -Math.PI / 2;
  hydraulicRamPivot.add(ramPistonRod);
  tagPart(hydraulicRamPivot, 'hydraulics');

  // -- Trolley Dump Bed Group (pivots at rear hinge x=-7.22, y=0.96) --
  const trolleyBedExplodeWrapper = new THREE.Group();
  trolleyRoot.add(trolleyBedExplodeWrapper);

  const trolleyBedPivot = new THREE.Group();
  trolleyBedPivot.position.set(
    RIG_DIMENSIONS.trolleyHingeX,
    RIG_DIMENSIONS.trolleyHingeY,
    0,
  );
  trolleyBedExplodeWrapper.add(trolleyBedPivot);
  interactables.push(trolleyBedPivot);

  // All coordinates below are relative to the rear hinge (-7.22, 0.96, 0)
  // Bed spans from x_local = -0.24 (rear edge) to x_local = +4.16 (front wall) -> total 4.40m
  const bedFloor = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(4.42, 0.12, 2.34)),
    darkSteelMat,
  );
  bedFloor.position.set(1.96, 0.06, 0);
  trolleyBedPivot.add(bedFloor);

  // Ornate Truck-Art Side Walls (left & right)
  [-1.14, 1.14].forEach((zOff) => {
    const sideWall = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(4.40, 1.02, 0.08)),
      trolleyArtMat,
    );
    sideWall.position.set(1.96, 0.63, zOff);
    trolleyBedPivot.add(sideWall);

    // Top chrome crown rail & chamak corner posts
    const topRail = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 4.42, 10)),
      chromeMat,
    );
    topRail.rotation.z = Math.PI / 2;
    topRail.position.set(1.96, 1.18, zOff);
    trolleyBedPivot.add(topRail);

    // Decorative vertical steel ribs outside the wall
    for (let r = 0; r <= 4; r++) {
      const rx = -0.18 + r * 1.07;
      const post = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.07, 1.10, 0.11)),
        trolleyPaintMat,
      );
      post.position.set(rx, 0.62, zOff);
      trolleyBedPivot.add(post);
    }
  });

  // Front Headboard Wall with properly oriented arched Taj crown across Z width
  const frontWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.10, 1.18, 2.34)),
    trolleyPaintMat,
  );
  frontWall.position.set(4.12, 0.71, 0);

  const archShape = new THREE.Shape();
  archShape.absarc(0, 0, 0.74, 0, Math.PI, false);
  archShape.absarc(0, 0, 0.56, Math.PI, 0, true);
  archShape.closePath();
  const frontArchGeo = trackGeo(
    new THREE.ExtrudeGeometry(archShape, {
      depth: 0.08,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 2,
      curveSegments: 18,
    }),
  );
  frontArchGeo.rotateY(Math.PI / 2);
  const frontArch = new THREE.Mesh(frontArchGeo, brassGoldMat);
  frontArch.position.set(4.08, 1.28, 0);

  const archCenterDisc = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.07, 16)),
    hoodPaintMat,
  );
  archCenterDisc.rotation.z = Math.PI / 2;
  archCenterDisc.position.set(4.12, 1.56, 0);
  trolleyBedPivot.add(frontWall, frontArch, archCenterDisc);

  // Hinged Rear Tailgate (pivots at top rear x=-0.22, y=1.14)
  const tailgatePivot = new THREE.Group();
  tailgatePivot.position.set(-0.22, 1.14, 0);
  const tailgateDoor = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.08, 1.02, 2.24)),
    trolleyArtMat,
  );
  tailgateDoor.position.set(0, -0.51, 0);
  tailgatePivot.add(tailgateDoor);
  trolleyBedPivot.add(tailgatePivot);

  tagPart(trolleyBedPivot, 'trolley');

  // -- Selectable Cargo Payloads inside the Trolley Bed --
  const cargoContainer = new THREE.Group();
  trolleyBedPivot.add(cargoContainer);
  interactables.push(cargoContainer);

  // 1. Wheat Harvest Sacks (jute burlap stacks)
  const wheatGroup = new THREE.Group();
  const burlapMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xc29b61, roughness: 0.92, metalness: 0.02 }),
  );
  const sackGeo = trackGeo(new THREE.BoxGeometry(0.82, 0.30, 0.50));
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      for (let layer = 0; layer < (row === 1 || row === 2 ? 3 : 2); layer++) {
        const sack = new THREE.Mesh(sackGeo, burlapMat);
        sack.position.set(
          0.45 + row * 0.96 + (layer % 2) * 0.08,
          0.27 + layer * 0.30,
          -0.78 + col * 0.52,
        );
        sack.rotation.y = ((row + col + layer) % 3 - 1) * 0.04;
        wheatGroup.add(sack);
      }
    }
  }
  cargoContainer.add(wheatGroup);

  // 2. Sugarcane Stalk Bundles
  const sugarcaneGroup = new THREE.Group();
  const caneMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.74, metalness: 0.04 }),
  );
  const caneGeo = trackGeo(new THREE.CylinderGeometry(0.09, 0.09, 4.05, 8));
  caneGeo.rotateZ(Math.PI / 2);
  for (let layer = 0; layer < 5; layer++) {
    const count = 9 - Math.floor(layer / 2);
    for (let i = 0; i < count; i++) {
      const stalk = new THREE.Mesh(caneGeo, caneMat);
      stalk.position.set(
        1.98,
        0.22 + layer * 0.19,
        -((count - 1) * 0.21) / 2 + i * 0.21,
      );
      sugarcaneGroup.add(stalk);
    }
  }
  cargoContainer.add(sugarcaneGroup);

  // 3. Bhatta Kiln Bricks
  const bricksGroup = new THREE.Group();
  const brickMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.88, metalness: 0.02 }),
  );
  const brickStackGeo = trackGeo(new THREE.BoxGeometry(0.62, 0.22, 0.42));
  const brickInst = new THREE.InstancedMesh(brickStackGeo, brickMat, 72);
  const bDummy = new THREE.Object3D();
  let bi = 0;
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 4; c++) {
      for (let l = 0; l < 3; l++) {
        bDummy.position.set(0.32 + r * 0.65, 0.23 + l * 0.22, -0.78 + c * 0.52);
        bDummy.rotation.set(0, ((r + c) % 2) * 0.02, 0);
        bDummy.updateMatrix();
        brickInst.setMatrixAt(bi++, bDummy.matrix);
      }
    }
  }
  brickInst.instanceMatrix.needsUpdate = true;
  brickInst.computeBoundingSphere();
  bricksGroup.add(brickInst);
  cargoContainer.add(bricksGroup);

  tagPart(cargoContainer, 'cargo');

  const setCargo = (cargo: CargoId) => {
    wheatGroup.visible = cargo === 'wheat';
    sugarcaneGroup.visible = cargo === 'sugarcane';
    bricksGroup.visible = cargo === 'bricks';
  };
  setCargo('wheat');

  const setLightsEnabled = (enabled: boolean) => {
    headlightMat.emissiveIntensity = enabled ? 2.2 : 0.12;
    taillightMat.emissiveIntensity = enabled ? 1.5 : 0.15;
    frontBeamLight.intensity = isSoftwareGl ? 0 : enabled ? 14 : 0;
  };
  setLightsEnabled(true);

  const setTrolleyAttached = (attached: boolean) => {
    trolleyHitchPivot.visible = attached;
    trolleyShadowDisc.visible = attached;
  };

  const setCabDriverVisible = (visible: boolean) => {
    driverGroup.visible = visible;
  };

  const setWorldPose = (
    x: number,
    z: number,
    tractorYaw: number,
    trolleyYaw: number,
    parkedTrolley?: { x: number; z: number; yaw: number } | null,
  ) => {
    tractorWorldPivot.position.set(x, 0, z);
    tractorWorldPivot.rotation.y = tractorYaw;

    if (parkedTrolley) {
      trolleyHitchPivot.visible = true;
      trolleyShadowDisc.visible = true;
      // Place trolley center relative to hitch pin offset (-1.78 local)
      const hx = parkedTrolley.x + RIG_DIMENSIONS.hitchX * Math.cos(parkedTrolley.yaw);
      const hz = parkedTrolley.z - RIG_DIMENSIONS.hitchX * Math.sin(parkedTrolley.yaw);
      trolleyHitchPivot.position.set(hx, 0, hz);
      trolleyHitchPivot.rotation.y = parkedTrolley.yaw;
    } else {
      const hx = x + RIG_DIMENSIONS.hitchX * Math.cos(tractorYaw);
      const hz = z - RIG_DIMENSIONS.hitchX * Math.sin(tractorYaw);
      trolleyHitchPivot.position.set(hx, 0, hz);
      trolleyHitchPivot.rotation.y = trolleyYaw;
    }
  };

  // Scratch offsets applied inside updateArticulation (zero GC allocations)
  const applyExplode = (obj: THREE.Object3D, baseX: number, baseY: number, baseZ: number, key: string, explodePct: number) => {
    const [dx, dy, dz] = computeExplodedOffset(key, explodePct);
    obj.position.set(baseX + dx, baseY + dy, baseZ + dz);
  };

  const updateArticulation = ({
    dumpPct,
    steerDeg,
    explodePct,
    wheelSpinRad,
    idleTime,
    engineRunning,
    clutchPct = 0,
    brakePct = 0,
    accelPct = 0,
    pitchRad = 0,
    rollRad = 0,
    heaveY = 0,
  }: {
    dumpPct: number;
    steerDeg: number;
    explodePct: number;
    wheelSpinRad: number;
    idleTime: number;
    engineRunning: boolean;
    clutchPct?: number;
    brakePct?: number;
    accelPct?: number;
    pitchRad?: number;
    rollRad?: number;
    heaveY?: number;
  }) => {
    // 1. Diesel vibration + suspension pitch/roll + exhaust flapper + amber beacon
    const idleJitter = engineRunning ? Math.sin(idleTime * 42) * 0.003 : 0;
    sprungBodyGroup.position.y = idleJitter + heaveY;
    sprungBodyGroup.rotation.z = pitchRad;
    sprungBodyGroup.rotation.x = rollRad;
    amberBeaconMat.emissiveIntensity = engineRunning
      ? 1.1 + Math.max(0, Math.sin(idleTime * 8.5)) * 1.8
      : 0.2;
    flapPivot.rotation.z = engineRunning
      ? 0.34 + accelPct * 0.62 + Math.abs(Math.sin(idleTime * (14 + accelPct * 16))) * 0.28
      : 0.02;

    const sway = engineRunning ? Math.sin(idleTime * 9) * 0.09 : Math.sin(idleTime * 1.4) * 0.02;
    for (let i = 0; i < parandaGroup.length; i++) {
      parandaGroup[i].rotation.z = sway + (i % 2 === 0 ? 0.02 : -0.02);
    }

    // 2. Steering wheel, cab pedals & front wheel Ackermann
    const { leftRad, rightRad } = computeSteeringAngles(steerDeg);
    frontLeftSteerGroup.rotation.y = leftRad;
    frontRightSteerGroup.rotation.y = rightRad;
    steeringWheelSpinPivot.rotation.y = ((steerDeg * Math.PI) / 180) * 4.5;

    clutchPedalPivot.rotation.z = -clutchPct * 0.42;
    brakePedalPivot.rotation.z = -brakePct * 0.42;
    accelPedalPivot.rotation.z = -accelPct * 0.42;

    // Spin wheels backward around Z for +X forward travel (-wheelSpinRad)
    const rearRatioSpin = -wheelSpinRad;
    const frontSpin = -wheelSpinRad * (RIG_DIMENSIONS.rearTireRadius / RIG_DIMENSIONS.frontTireRadius);
    const trolleySpin = -wheelSpinRad * (RIG_DIMENSIONS.rearTireRadius / RIG_DIMENSIONS.trolleyTireRadius);

    rearWheelLeftMesh.rotation.z = rearRatioSpin;
    rearWheelRightMesh.rotation.z = rearRatioSpin;
    frontLeftSpin.rotation.z = frontSpin;
    frontRightSpin.rotation.z = frontSpin;
    for (let i = 0; i < trolleySpinMeshes.length; i++) {
      trolleySpinMeshes[i].rotation.z = trolleySpin;
    }

    // 3. Hydraulic Dump Bed Kinematics (negate tailgate rotation so bottom swings OUTWARD -X)
    const dump = computeDumpKinematics(dumpPct);
    trolleyBedPivot.rotation.z = dump.bedAngleRad;
    tailgatePivot.rotation.z = -dump.tailgateAngleRad;

    hydraulicRamPivot.rotation.z = dump.ramPitchRad;
    const totalLen = Math.max(0.50, dump.ramLength);
    const barrelEnd = 0.44;
    const rodLen = Math.max(0.14, totalLen - barrelEnd * 0.45);
    ramPistonRod.scale.set(1, rodLen, 1);
    ramPistonRod.position.x = totalLen - rodLen * 0.5;

    // 4. Exploded Engineering View offsets
    applyExplode(engineGroup, 0, 0, 0, 'engine', explodePct);
    applyExplode(hoodGroup, 0, 0, 0, 'hood', explodePct);
    applyExplode(exhaustGroup, 0, 0, 0, 'exhaust', explodePct);
    applyExplode(canopyGroup, 0, 0, 0, 'canopy', explodePct);
    applyExplode(bullbarGroup, 0, 0, 0, 'bullbar', explodePct);

    applyExplode(
      rearWheelLeftPivot,
      RIG_DIMENSIONS.rearAxleX,
      RIG_DIMENSIONS.rearTireRadius,
      -RIG_DIMENSIONS.rearTrackHalf,
      'rear-wheel-left',
      explodePct,
    );
    applyExplode(
      rearWheelRightPivot,
      RIG_DIMENSIONS.rearAxleX,
      RIG_DIMENSIONS.rearTireRadius,
      RIG_DIMENSIONS.rearTrackHalf,
      'rear-wheel-right',
      explodePct,
    );
    applyExplode(
      frontLeftSteerGroup,
      RIG_DIMENSIONS.frontAxleX,
      RIG_DIMENSIONS.frontTireRadius,
      -RIG_DIMENSIONS.frontTrackHalf,
      'front-wheel-left',
      explodePct,
    );
    applyExplode(
      frontRightSteerGroup,
      RIG_DIMENSIONS.frontAxleX,
      RIG_DIMENSIONS.frontTireRadius,
      RIG_DIMENSIONS.frontTrackHalf,
      'front-wheel-right',
      explodePct,
    );

    applyExplode(trolleyChassisGroup, 0, 0, 0, 'trolley-chassis', explodePct);
    applyExplode(trolleyBedExplodeWrapper, 0, 0, 0, 'trolley-bed', explodePct);
    applyExplode(trolleyWheelsLeftGroup, 0, 0, 0, 'trolley-wheels-left', explodePct);
    applyExplode(trolleyWheelsRightGroup, 0, 0, 0, 'trolley-wheels-right', explodePct);
  };

  const getExhaustTipWorldPos = (out: THREE.Vector3) => {
    root.updateMatrixWorld(true);
    return exhaustTipAnchor.getWorldPosition(out);
  };

  const dispose = () => {
    currentTrolleyTex?.dispose();
    currentCanopyTex?.dispose();
    currentHoodTex?.dispose();
    disposableTextures.forEach((t) => t.dispose());
    disposableGeometries.forEach((g) => g.dispose());
    disposableMaterials.forEach((m) => m.dispose());
  };

  return {
    root,
    rearHitchSlot,
    interactables,
    applyLivery,
    setCargo,
    setLightsEnabled,
    setTrolleyAttached,
    setCabDriverVisible,
    setWorldPose,
    getExhaustTipWorldPos,
    updateArticulation,
    dispose,
  };
}
