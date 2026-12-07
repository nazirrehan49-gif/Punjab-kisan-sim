import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { buildPakistaniTractorRig, type TractorRigHandle } from '../rig/buildTractorRig';
import { createSilencerSmokeSystem } from '../rig/exhaustSmoke';
import { LIVERY_PRESETS, type LiveryId } from '../rig/rigConfig';
import { buildFarmingImplements } from '../game/buildImplements';
import { buildPakistanWorld } from '../game/buildPakistanWorld';
import {
  applyImplementWork,
  CANE_PRICE_PER_KG,
  consumeDieselFuel,
  createInitialFarmingState,
  type CropKind,
  FARM_FIELDS,
  FARM_STATIONS,
  type FarmingSimState,
  type GearMode,
  getSuggestedFarmObjective,
  type ImplementId,
  INITIAL_IMPLEMENT_PARKS,
  stepCropGrowth,
  syncHarvestIntoTrolley,
  WHEAT_PRICE_PER_KG,
} from '../game/farmingEngine';
import { gameAudio } from '../game/gameAudio';
import { buildTownTraffic } from '../game/trafficAI';
import {
  createInitialPhysicsState,
  stepTractorPhysics,
  type TractorPhysicsState,
} from '../game/tractorPhysics';
import { type SurfaceType, WORLD_BUILDINGS } from '../game/worldData';

export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';
export type DriveCamMode = 'chase' | 'cab' | 'overhead';

export interface PedalControlsInput {
  steerOverride: number | null;
  accel: boolean;
  brake: boolean;
  clutch: boolean;
}

export interface TelemetryRefs {
  speedEl: HTMLSpanElement | null;
  surfaceEl: HTMLSpanElement | null;
  durabilityBarEl: HTMLDivElement | null;
  durabilityGhostEl: HTMLDivElement | null;
  durabilityTextEl: HTMLSpanElement | null;
  fuelBarEl: HTMLDivElement | null;
  fuelTextEl: HTMLSpanElement | null;
  seedBarEl: HTMLDivElement | null;
  seedTextEl: HTMLSpanElement | null;
  minimapPlayerEl: SVGGElement | null;
  minimapTargetEl: SVGCircleElement | null;
  steeringWheelEl: SVGGElement | null;
  clutchPedalEl: HTMLButtonElement | null;
  brakePedalEl: HTMLButtonElement | null;
  accelPedalEl: HTMLButtonElement | null;
}

export interface FarmHudSnapshot {
  objectiveText: string;
  attachedImplement: ImplementId;
  implementLowered: boolean;
  gearMode: GearMode;
  irrigated: boolean;
  walletPkr: number;
  trolleyLoadKg: number;
  trolleyCargoKind: CropKind | null;
  harvestedWheatKg: number;
  harvestedCaneKg: number;
  ripePlotCount: number;
  plowedPlotCount: number;
  seededPlotCount: number;
  nearbyStationId: keyof typeof FARM_STATIONS | null;
  nearbyStationName: string | null;
  nearbyStationHint: string | null;
  dumping: boolean;
  toastText: string | null;
  outcome: 'defeat' | null;
  distanceMeters: number;
  totalSoldKg: number;
}

export interface GameCanvasProps {
  phase: GamePhase;
  livery: LiveryId;
  lightsOn: boolean;
  camMode: DriveCamMode;
  runSeed: number;
  telemetryRefs: React.MutableRefObject<TelemetryRefs>;
  pedalsInputRef: React.MutableRefObject<PedalControlsInput>;
  actionTriggerRef: React.MutableRefObject<(() => void) | null>;
  equipTriggerRef: React.MutableRefObject<((id: ImplementId) => void) | null>;
  toggleLowerTriggerRef: React.MutableRefObject<(() => void) | null>;
  hitchNearestTriggerRef: React.MutableRefObject<(() => void) | null>;
  toggleGearTriggerRef: React.MutableRefObject<(() => void) | null>;
  setGearModeTriggerRef: React.MutableRefObject<((mode: GearMode) => void) | null>;
  onHudUpdate: (snap: FarmHudSnapshot) => void;
  onGameEnd: (snap: FarmHudSnapshot) => void;
}

const _camDesired = new THREE.Vector3();
const _lookDesired = new THREE.Vector3();
const _dummy = new THREE.Object3D();

interface DustParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

function detectSoftwareGl(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function GameCanvas(props: GameCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  const propsRef = useRef(props);
  propsRef.current = props;

  const rigRef = useRef<TractorRigHandle | null>(null);
  const maxAnisoRef = useRef(1);
  const resetRunRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('WebGL is unavailable in this browser.');
      return;
    }

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const maxAniso = isSoftwareGl
      ? 1
      : Math.min(8, renderer.capabilities.getMaxAnisotropy());
    maxAnisoRef.current = maxAniso;

    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('3D graphics context was lost.');
    };
    const onContextRestored = () => {
      setWebglError(null);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    // Scene & Crisp Clear Midday Sky Dome + Matching Airy Horizon Fog
    const scene = new THREE.Scene();
    const horizonHex = 0xdbe8f4;
    scene.background = new THREE.Color(horizonHex);
    scene.fog = new THREE.FogExp2(horizonHex, 0.0036);

    const skyGeo = new THREE.SphereGeometry(165, 24, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x3a76c9) },
        midColor: { value: new THREE.Color(0x88b8ec) },
        bottomColor: { value: new THREE.Color(horizonHex) },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 bottomColor;
        varying vec3 vWorldPos;
        void main() {
          float h = clamp(normalize(vWorldPos).y, 0.0, 1.0);
          vec3 col = mix(bottomColor, midColor, smoothstep(0.0, 0.22, h));
          col = mix(col, topColor, smoothstep(0.20, 0.72, h));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    scene.add(new THREE.Mesh(skyGeo, skyMat));

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(46, w / h, 0.2, 240);
    camera.position.set(-28, 7, 12);
    camera.lookAt(-12, 1.5, 0);

    const hemiLight = new THREE.HemisphereLight(0xd2e9ff, 0x5c5b4e, 0.96);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff7e6, 2.45);
    sunLight.position.set(24, 38, 18);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 96;
    const sd = 34;
    sunLight.shadow.camera.left = -sd;
    sunLight.shadow.camera.right = sd;
    sunLight.shadow.camera.top = sd;
    sunLight.shadow.camera.bottom = -sd;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.02;
    scene.add(sunLight, sunLight.target);

    const rimLight = new THREE.DirectionalLight(0xdbeafe, 0.9);
    rimLight.position.set(-25, 18, -22);
    scene.add(rimLight);

    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
    }

    let dirtyNeedsRender = true;
    const world = buildPakistanWorld(maxAniso, () => {
      dirtyNeedsRender = true;
    });
    scene.add(world.group);

    const traffic = buildTownTraffic();
    scene.add(traffic.group);

    const rig = buildPakistaniTractorRig(
      LIVERY_PRESETS[propsRef.current.livery],
      maxAniso,
      isSoftwareGl,
    );
    rigRef.current = rig;
    rig.setCargo('empty');
    rig.setCabDriverVisible(propsRef.current.camMode !== 'cab');
    scene.add(rig.root);

    const implementsSet = buildFarmingImplements();
    rig.rearHitchSlot.add(implementsSet.mountedGroup);
    scene.add(implementsSet.parkedGroup);

    // Pooled Zero-GC Dust / Plow Soil Particle Ring Buffer
    const DUST_CAP = 72;
    const dustGeo = new THREE.DodecahedronGeometry(0.28, 0);
    const dustMat = new THREE.MeshBasicMaterial({
      color: 0xc2a27c,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    const dustInst = new THREE.InstancedMesh(dustGeo, dustMat, DUST_CAP);
    dustInst.frustumCulled = false;
    const dustPool: DustParticle[] = Array.from({ length: DUST_CAP }, () => ({
      x: 0,
      y: -10,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 0.8,
    }));
    let dustCursor = 0;
    let dustEmitAccum = 0;
    for (let i = 0; i < DUST_CAP; i++) {
      _dummy.position.set(0, -10, 0);
      _dummy.scale.setScalar(0.001);
      _dummy.updateMatrix();
      dustInst.setMatrixAt(i, _dummy.matrix);
    }
    dustInst.instanceMatrix.needsUpdate = true;
    scene.add(dustInst);

    const silencerSmoke = createSilencerSmokeSystem(scene);
    const _exhaustTip = new THREE.Vector3();

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Simulation State
    let phys: TractorPhysicsState = createInitialPhysicsState();
    let farm: FarmingSimState = createInitialFarmingState();
    let dumpTimer = 0;
    let dumpPct = 0;
    let pendingSalePkr = 0;
    let pendingSaleKg = 0;
    let distanceMeters = 0;
    let ghostDurability = 100;
    let lastReportedDur = 100;
    let lastReportedFuel = 100;
    let lastReportedSeed = 100;
    let outcome: 'defeat' | null = null;
    let endWaitTimer = 0;
    let toastText: string | null = null;
    let toastTimer = 0;
    let hudSyncAccum = 0;
    let lastStageSignature = '';
    let liveClutchActive = false;
    let liveBrakeActive = false;
    let liveAccelActive = false;

    const showToast = (msg: string, sec = 2.6) => {
      toastText = msg;
      toastTimer = sec;
    };

    const getBeaconTarget = (): { x: number; z: number; col: number } => {
      if (farm.fuelPct < 15) {
        return { x: FARM_STATIONS.diesel.x, z: FARM_STATIONS.diesel.z, col: 0xef4444 };
      }
      if (farm.trolleyLoadKg > 0) {
        const dest =
          farm.trolleyCargoKind === 'sugarcane' ? FARM_STATIONS.mill : FARM_STATIONS.mandi;
        return { x: dest.x, z: dest.z, col: 0xfbbf24 };
      }
      if (farm.harvestedWheatKg > 0 || farm.harvestedCaneKg > 0) {
        const t = farm.parked.trolley;
        return { x: t.x, z: t.z, col: 0xf59e0b };
      }
      const ripePlot = farm.plots.find((p) => p.stage === 'ripe');
      if (ripePlot) {
        if (farm.attachedImplement !== 'harvester') {
          const h = farm.parked.harvester;
          return { x: h.x, z: h.z, col: 0x34d399 };
        }
        return { x: ripePlot.x, z: ripePlot.z, col: 0xfacc15 };
      }
      const plowedPlot = farm.plots.find((p) => p.stage === 'plowed');
      if (plowedPlot) {
        if (farm.attachedImplement !== 'seeder') {
          const s = farm.parked.seeder;
          return { x: s.x, z: s.z, col: 0x34d399 };
        }
        return { x: plowedPlot.x, z: plowedPlot.z, col: 0x10b981 };
      }
      const unplowedPlot = farm.plots.find((p) => p.stage === 'unplowed');
      if (unplowedPlot) {
        if (farm.attachedImplement !== 'plow') {
          const p = farm.parked.plow;
          return { x: p.x, z: p.z, col: 0x34d399 };
        }
        return { x: unplowedPlot.x, z: unplowedPlot.z, col: 0xf97316 };
      }
      return { x: FARM_FIELDS[0].originX + 8, z: FARM_FIELDS[0].originZ + 8, col: 0x34d399 };
    };

    const getNearbyStation = () => {
      for (const key of Object.keys(FARM_STATIONS) as Array<keyof typeof FARM_STATIONS>) {
        const st = FARM_STATIONS[key];
        if (Math.hypot(phys.x - st.x, phys.z - st.z) <= st.radius) {
          return st;
        }
      }
      return null;
    };

    const syncTrolleyCargoVisual = () => {
      if (farm.trolleyLoadKg > 0 && farm.trolleyCargoKind) {
        rig.setCargo(farm.trolleyCargoKind);
      } else {
        rig.setCargo('empty');
      }
    };

    const equipImplement = (nextId: ImplementId) => {
      if (dumpTimer > 0) return;
      const prev = farm.attachedImplement;
      if (prev === nextId) return;

      // Park previously attached implement cleanly at its Kisan Yard bay
      if (prev !== 'none') {
        farm.parked[prev] = { ...INITIAL_IMPLEMENT_PARKS[prev] };
      }

      farm.attachedImplement = nextId;
      farm.implementLowered = false;

      if (nextId === 'trolley') {
        phys.trolleyYaw = phys.yaw;
        const loadedNow = syncHarvestIntoTrolley(farm);
        syncTrolleyCargoVisual();
        if (loadedNow > 0) {
          showToast(`Loaded ${loadedNow} kg ${farm.trolleyCargoKind} into Trolley!`);
        } else {
          showToast('Truck-Art Trolley Hitched');
        }
      } else if (nextId === 'none') {
        showToast('Implement Detached');
      } else {
        const labels: Record<'plow' | 'seeder' | 'harvester', string> = {
          plow: '5-Disc Hal Plow Hitched — Press [T] on soil',
          seeder: 'Beej Seed Drill Hitched — Press [T] on plowed soil',
          harvester: 'Reaper Cutter Hitched — Press [T] on ripe crop',
        };
        showToast(labels[nextId]);
      }

      gameAudio.playChime([392, 523.25]);
      syncFarmHud(true);
    };

    const hitchNearestOrDetach = () => {
      if (propsRef.current.phase !== 'playing' || dumpTimer > 0) return;
      if (farm.attachedImplement !== 'none') {
        // Drop current implement right behind tractor if trolley, or back to yard
        if (farm.attachedImplement === 'trolley') {
          const prev = farm.attachedImplement;
          equipImplement('none');
          // Keep trolley right behind tractor where dropped
          farm.parked[prev] = {
            id: 'trolley',
            label: 'Truck-Art Trolley',
            x: phys.x,
            z: phys.z,
            yaw: phys.trolleyYaw,
          };
          syncFarmHud(true);
          return;
        }
        // Check if another parked implement is very close -> swap directly!
        let bestId: Exclude<ImplementId, 'none'> | null = null;
        let bestDist = 7.5;
        for (const k of Object.keys(farm.parked) as Array<Exclude<ImplementId, 'none'>>) {
          if (k === farm.attachedImplement) continue;
          const d = Math.hypot(phys.x - farm.parked[k].x, phys.z - farm.parked[k].z);
          if (d < bestDist) {
            bestDist = d;
            bestId = k;
          }
        }
        equipImplement(bestId ?? 'none');
        return;
      }

      // Attach nearest parked implement within 8m
      let bestId: Exclude<ImplementId, 'none'> | null = null;
      let bestDist = 8.5;
      for (const k of Object.keys(farm.parked) as Array<Exclude<ImplementId, 'none'>>) {
        const d = Math.hypot(phys.x - farm.parked[k].x, phys.z - farm.parked[k].z);
        if (d < bestDist) {
          bestDist = d;
          bestId = k;
        }
      }
      if (bestId) {
        equipImplement(bestId);
      } else {
        showToast('Drive near an implement in Kisan Yard or press [1-4]');
        syncFarmHud(true);
      }
    };

    const toggleLowerImplement = () => {
      if (propsRef.current.phase !== 'playing') return;
      if (farm.attachedImplement === 'none' || farm.attachedImplement === 'trolley') {
        showToast('Hitch Plow [1], Seeder [2], or Cutter [3] to use PTO');
        syncFarmHud(true);
        return;
      }
      farm.implementLowered = !farm.implementLowered;
      gameAudio.playChime(farm.implementLowered ? [330, 440] : [440, 330]);
      syncFarmHud(true);
    };

    const setGearMode = (nextGear: GearMode) => {
      if (propsRef.current.phase !== 'playing') return;
      if (farm.gearMode === nextGear) return;
      farm.gearMode = nextGear;
      const labels: Record<GearMode, string> = {
        reverse: 'REVERSE Gear [R]',
        neutral: 'NEUTRAL [N] — Coast / Free Rev',
        low: 'LOW 4WD Field Torque Gear [L]',
        high: 'HIGH Road Cruise Gear [H]',
      };
      showToast(labels[nextGear]);
      gameAudio.playChime([330, 440]);
      syncFarmHud(true);
    };

    const toggleGearMode = () => {
      if (propsRef.current.phase !== 'playing') return;
      const order: GearMode[] = ['reverse', 'neutral', 'low', 'high'];
      const idx = order.indexOf(farm.gearMode);
      const next = farm.gearMode === 'high' ? 'low' : farm.gearMode === 'low' ? 'high' : order[(idx + 1) % order.length];
      setGearMode(next);
    };

    const triggerStationAction = () => {
      if (propsRef.current.phase !== 'playing' || outcome || dumpTimer > 0) return;
      const st = getNearbyStation();
      if (!st) return;

      if (st.id === 'diesel') {
        const cost = farm.walletPkr >= 300 ? 300 : 0;
        farm.walletPkr -= cost;
        farm.fuelPct = 100;
        phys.durability = 100;
        gameAudio.playChime([440, 554.37, 659.25]);
        showToast(cost > 0 ? 'Tank Full & Tractor Serviced (-PKR 300)' : 'Emergency Diesel Refill Complete!');
      } else if (st.id === 'seeds') {
        const cost = farm.walletPkr >= 250 ? 250 : 0;
        farm.walletPkr -= cost;
        farm.seedPct = 100;
        gameAudio.playChime([440, 587.33]);
        showToast(cost > 0 ? 'Seed & Khad Hopper Refilled (-PKR 250)' : 'Starter Seeds Refilled!');
      } else if (st.id === 'tubewell') {
        farm.irrigated = !farm.irrigated;
        gameAudio.playChime(farm.irrigated ? [392, 493.88, 587.33] : [440, 349.23]);
        showToast(
          farm.irrigated
            ? 'Nehr Tubewell ON — Crops growing 2.8x faster!'
            : 'Nehr Tubewell Pump Turned OFF',
        );
      } else if (st.id === 'mandi' || st.id === 'mill') {
        if (farm.attachedImplement !== 'trolley' || farm.trolleyLoadKg <= 0) {
          showToast('Hitch loaded Truck-Art Trolley first to sell harvest');
        } else if (st.id === 'mandi' && farm.trolleyCargoKind !== 'wheat') {
          showToast('Ghalla Mandi buys Wheat — take Sugarcane to Punjab Sugar Mill');
        } else if (st.id === 'mill' && farm.trolleyCargoKind !== 'sugarcane') {
          showToast('Sugar Mill buys Sugarcane — take Wheat to Ghalla Mandi');
        } else {
          const price =
            farm.trolleyCargoKind === 'sugarcane' ? CANE_PRICE_PER_KG : WHEAT_PRICE_PER_KG;
          pendingSaleKg = farm.trolleyLoadKg;
          pendingSalePkr = farm.trolleyLoadKg * price;
          dumpTimer = 1.65;
          gameAudio.playChime([523.25, 659.25, 783.99]);
          showToast(`Tipping ${pendingSaleKg} kg harvest...`);
        }
      } else if (st.id === 'yard') {
        hitchNearestOrDetach();
      }
      syncFarmHud(true);
    };

    propsRef.current.actionTriggerRef.current = triggerStationAction;
    propsRef.current.equipTriggerRef.current = equipImplement;
    propsRef.current.toggleLowerTriggerRef.current = toggleLowerImplement;
    propsRef.current.hitchNearestTriggerRef.current = hitchNearestOrDetach;
    propsRef.current.toggleGearTriggerRef.current = toggleGearMode;
    propsRef.current.setGearModeTriggerRef.current = setGearMode;

    const syncFarmHud = (force = false) => {
      const st = getNearbyStation();
      let ripe = 0;
      let plowed = 0;
      let seeded = 0;
      for (let i = 0; i < farm.plots.length; i++) {
        const s = farm.plots[i].stage;
        if (s === 'ripe') ripe++;
        else if (s === 'plowed') plowed++;
        else if (s === 'seeded' || s === 'growing') seeded++;
      }

      const sig = `${farm.attachedImplement}|${farm.implementLowered}|${farm.gearMode}|${farm.irrigated}|${farm.walletPkr}|${farm.trolleyLoadKg}|${farm.harvestedWheatKg}|${farm.harvestedCaneKg}|${ripe}|${plowed}|${seeded}|${st?.id ?? ''}|${dumpTimer > 0}|${toastText ?? ''}`;
      if (!force && sig === lastStageSignature) return;
      lastStageSignature = sig;

      const target = getBeaconTarget();
      world.setActivePoint(target.x, target.z, target.col);

      propsRef.current.onHudUpdate({
        objectiveText: getSuggestedFarmObjective(farm),
        attachedImplement: farm.attachedImplement,
        implementLowered: farm.implementLowered,
        gearMode: farm.gearMode,
        irrigated: farm.irrigated,
        walletPkr: farm.walletPkr,
        trolleyLoadKg: farm.trolleyLoadKg,
        trolleyCargoKind: farm.trolleyCargoKind,
        harvestedWheatKg: farm.harvestedWheatKg,
        harvestedCaneKg: farm.harvestedCaneKg,
        ripePlotCount: ripe,
        plowedPlotCount: plowed,
        seededPlotCount: seeded,
        nearbyStationId: st?.id ?? null,
        nearbyStationName: st?.name ?? null,
        nearbyStationHint: st?.hint ?? null,
        dumping: dumpTimer > 0,
        toastText,
        outcome,
        distanceMeters: Math.round(distanceMeters),
        totalSoldKg: farm.totalSoldKg,
      });
    };

    // Unified Keyboard Input Hub
    const keysDown = new Set<string>();
    const onKeyDown = (e: KeyboardEvent) => {
      keysDown.add(e.code);
      if (propsRef.current.phase !== 'playing') return;

      if (e.code === 'KeyE') {
        triggerStationAction();
      } else if (e.code === 'KeyT') {
        toggleLowerImplement();
      } else if (e.code === 'KeyG') {
        hitchNearestOrDetach();
      } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        toggleGearMode();
      } else if (e.code === 'Digit1') {
        equipImplement('plow');
      } else if (e.code === 'Digit2') {
        equipImplement('seeder');
      } else if (e.code === 'Digit3') {
        equipImplement('harvester');
      } else if (e.code === 'Digit4') {
        equipImplement('trolley');
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysDown.delete(e.code);
    };
    const clearKeys = () => keysDown.clear();
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearKeys);
    document.addEventListener('visibilitychange', clearKeys);

    const resetRun = () => {
      phys = createInitialPhysicsState();
      farm = createInitialFarmingState();
      dumpTimer = 0;
      dumpPct = 0;
      pendingSalePkr = 0;
      pendingSaleKg = 0;
      distanceMeters = 0;
      ghostDurability = 100;
      outcome = null;
      endWaitTimer = 0;
      toastText = null;
      toastTimer = 0;
      lastStageSignature = '';
      liveClutchActive = false;
      liveBrakeActive = false;
      liveAccelActive = false;
      silencerSmoke.reset();
      keysDown.clear();
      propsRef.current.pedalsInputRef.current = {
        steerOverride: null,
        accel: false,
        brake: false,
        clutch: false,
      };

      rig.setCargo('empty');
      rig.setWorldPose(phys.x, phys.z, phys.yaw, phys.trolleyYaw, null);
      world.syncSoilPlots(farm.plots, farm.irrigated);
      traffic.reset();

      camera.position.set(phys.x - 10.5, 4.8, phys.z + 3.0);
      camera.lookAt(phys.x + 3.5, 1.5, phys.z);
      syncFarmHud(true);
    };
    resetRunRef.current = resetRun;
    resetRun();

    const surfaceNames: Record<SurfaceType, string> = {
      asphalt: 'GT Asphalt',
      dirt: 'Kacha Dirt',
      field: 'Farm Soil',
      bridge: 'Canal Bridge',
      canal: 'Canal Water!',
    };

    const updateDomTelemetry = (dt: number) => {
      const refs = propsRef.current.telemetryRefs.current;
      if (refs.speedEl) {
        refs.speedEl.textContent = String(Math.round(Math.abs(phys.speed) * 3.6));
      }
      if (refs.surfaceEl) {
        refs.surfaceEl.textContent = surfaceNames[phys.surface];
      }
      ghostDurability = THREE.MathUtils.damp(ghostDurability, phys.durability, 3.2, dt);
      const durInt = Math.round(phys.durability);
      if (refs.durabilityBarEl) {
        refs.durabilityBarEl.style.width = `${Math.max(0, phys.durability)}%`;
      }
      if (refs.durabilityGhostEl) {
        refs.durabilityGhostEl.style.width = `${Math.max(0, ghostDurability)}%`;
      }
      if (refs.durabilityTextEl && durInt !== lastReportedDur) {
        lastReportedDur = durInt;
        refs.durabilityTextEl.textContent = `${durInt}%`;
      }
      const fuelInt = Math.round(farm.fuelPct);
      if (refs.fuelBarEl) refs.fuelBarEl.style.width = `${Math.max(0, farm.fuelPct)}%`;
      if (refs.fuelTextEl && fuelInt !== lastReportedFuel) {
        lastReportedFuel = fuelInt;
        refs.fuelTextEl.textContent = `${fuelInt}%`;
      }
      const seedInt = Math.round(farm.seedPct);
      if (refs.seedBarEl) refs.seedBarEl.style.width = `${Math.max(0, farm.seedPct)}%`;
      if (refs.seedTextEl && seedInt !== lastReportedSeed) {
        lastReportedSeed = seedInt;
        refs.seedTextEl.textContent = `${seedInt}%`;
      }

      if (refs.minimapPlayerEl) {
        const mx = 60 + (phys.x / 75) * 54;
        const mz = 60 + (phys.z / 75) * 54;
        const deg = (-phys.yaw * 180) / Math.PI;
        refs.minimapPlayerEl.setAttribute(
          'transform',
          `translate(${mx.toFixed(1)}, ${mz.toFixed(1)}) rotate(${deg.toFixed(1)})`,
        );
      }
      if (refs.minimapTargetEl) {
        const target = getBeaconTarget();
        const tx = 60 + (target.x / 75) * 54;
        const tz = 60 + (target.z / 75) * 54;
        refs.minimapTargetEl.setAttribute('cx', tx.toFixed(1));
        refs.minimapTargetEl.setAttribute('cy', tz.toFixed(1));
        refs.minimapTargetEl.setAttribute(
          'fill',
          `#${target.col.toString(16).padStart(6, '0')}`,
        );
      }

      if (refs.steeringWheelEl) {
        const wheelVisualDeg = -phys.steerDeg * 4.5;
        refs.steeringWheelEl.setAttribute(
          'transform',
          `rotate(${wheelVisualDeg.toFixed(1)} 56 56)`,
        );
      }

      const syncPedalEl = (el: HTMLButtonElement | null, active: boolean) => {
        if (!el) return;
        const next = active ? 'true' : 'false';
        if (el.dataset.pressed !== next) {
          el.dataset.pressed = next;
          el.style.transform = active ? 'translateY(5px) scale(0.95)' : 'translateY(0) scale(1)';
        }
      };
      syncPedalEl(refs.clutchPedalEl, liveClutchActive);
      syncPedalEl(refs.brakePedalEl, liveBrakeActive);
      syncPedalEl(refs.accelPedalEl, liveAccelActive);
    };

    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let totalElapsed = 0;
    const camCurrentPos = camera.position.clone();
    const camCurrentLook = new THREE.Vector3(phys.x + 3.5, 1.5, phys.z);

    function afterDraw(cb: () => void) {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const st = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function stepFrame() {
      if (disposed) return;
      const now = performance.now();
      const rawDt = Math.max(0.001, (now - lastTime) / 1000);
      lastTime = now;
      const dt = Math.min(0.16, rawDt);

      const phase = propsRef.current.phase;
      totalElapsed += dt;

      if (phase === 'title') {
        const angle = totalElapsed * 0.16;
        const tourX = -14 + Math.cos(angle) * 20;
        const tourZ = Math.sin(angle) * 16;
        camera.position.set(tourX, 7.2 + Math.sin(totalElapsed * 0.3) * 1.1, tourZ);
        camera.lookAt(-10, 1.5, 0);
        world.updateEnvironment(totalElapsed, farm.irrigated);
        traffic.update(dt, -999, -999);
        rig.setWorldPose(phys.x, phys.z, phys.yaw, phys.trolleyYaw, null);
        implementsSet.updateVisuals({
          attached: farm.attachedImplement,
          lowered: false,
          ptoSpeed: 0,
          dt,
          parked: farm.parked,
        });
        rig.updateArticulation({
          dumpPct: 0,
          steerDeg: 0,
          explodePct: 0,
          wheelSpinRad: 0,
          idleTime: totalElapsed,
          engineRunning: true,
        });
        rig.getExhaustTipWorldPos(_exhaustTip);
        silencerSmoke.update({
          dt,
          engineRunning: true,
          throttleLoad: 0.14,
          tipWorldPos: _exhaustTip,
          tractorFwdX: Math.cos(phys.yaw),
          tractorFwdZ: -Math.sin(phys.yaw),
          tractorSpeed: 0,
          cameraQuat: camera.quaternion,
        });
      } else if (phase === 'playing') {
        if (!outcome) {
          if (toastTimer > 0) {
            toastTimer -= dt;
            if (toastTimer <= 0) {
              toastText = null;
              syncFarmHud(true);
            }
          }

          const pedalIn = propsRef.current.pedalsInputRef.current;
          const clutch = keysDown.has('KeyQ') || pedalIn.clutch;
          const brake = keysDown.has('Space') || pedalIn.brake;
          const accelPressed = keysDown.has('KeyW') || keysDown.has('ArrowUp') || pedalIn.accel;
          const reversePressed = keysDown.has('KeyS') || keysDown.has('ArrowDown');

          let throttle = 0;
          if (accelPressed) throttle += 1;
          if (reversePressed) throttle -= 1;

          let steer = 0;
          if (pedalIn.steerOverride !== null) {
            steer = pedalIn.steerOverride;
          } else {
            if (keysDown.has('KeyA') || keysDown.has('ArrowLeft')) steer += 1;
            if (keysDown.has('KeyD') || keysDown.has('ArrowRight')) steer -= 1;
          }

          liveClutchActive = clutch;
          liveBrakeActive = brake;
          liveAccelActive = accelPressed;

          // Hydraulic dump animation when selling at Mandi / Sugar Mill
          if (dumpTimer > 0) {
            throttle = 0;
            liveAccelActive = false;
            dumpTimer -= dt;
            const progress = 1 - Math.max(0, dumpTimer) / 1.65;
            dumpPct = progress < 0.65 ? (progress / 0.65) * 95 : ((1 - progress) / 0.35) * 95;
            if (dumpTimer <= 0) {
              dumpTimer = 0;
              dumpPct = 0;
              farm.walletPkr += pendingSalePkr;
              farm.totalSoldKg += pendingSaleKg;
              farm.trolleyLoadKg = 0;
              farm.trolleyCargoKind = null;
              rig.setCargo('empty');
              gameAudio.playChime([523.25, 659.25, 783.99, 1046.5]);
              showToast(`Sold ${pendingSaleKg} kg for PKR ${pendingSalePkr.toLocaleString()}!`);
              syncFarmHud(true);
            }
          }

          const trolleyAttached = farm.attachedImplement === 'trolley';
          const implementWorking =
            farm.implementLowered &&
            (farm.attachedImplement === 'plow' ||
              farm.attachedImplement === 'seeder' ||
              farm.attachedImplement === 'harvester');

          const subSteps = Math.max(1, Math.ceil(dt / 0.04));
          const subDt = dt / subSteps;
          let maxStepImpact = 0;
          for (let s = 0; s < subSteps; s++) {
            phys = stepTractorPhysics(
              phys,
              {
                throttle,
                steerInput: steer,
                brake,
                clutch,
                trolleyAttached,
                cargoMassKg: farm.trolleyLoadKg,
                gearMode: farm.gearMode,
                implementWorking,
                outOfFuel: farm.fuelPct <= 0.1,
              },
              WORLD_BUILDINGS,
              subDt,
            );
            distanceMeters += Math.abs(phys.speed) * subDt;
            if (phys.lastImpactSeverity > maxStepImpact) {
              maxStepImpact = phys.lastImpactSeverity;
            }
          }

          if (maxStepImpact > 0.1) {
            gameAudio.playCrash(maxStepImpact);
          }

          // Diesel consumption & crop maturation
          farm.fuelPct = consumeDieselFuel(
            farm.fuelPct,
            Math.abs(phys.speed),
            implementWorking && Math.abs(phys.speed) > 0.4,
            dt,
          );
          const growthStageChanged = stepCropGrowth(farm.plots, dt, farm.irrigated);

          // Implement soil / crop interaction right behind tractor hitch
          const workX = phys.x - Math.cos(phys.yaw) * 2.35;
          const workZ = phys.z + Math.sin(phys.yaw) * 2.35;
          const workRes = applyImplementWork(farm, workX, workZ, 1.7);

          if (workRes.changedPlot || growthStageChanged) {
            world.syncSoilPlots(farm.plots, farm.irrigated);
            if (workRes.harvestedKg > 0) {
              gameAudio.playChime([493.88, 659.25]);
              showToast(`+${workRes.harvestedKg} kg ${workRes.harvestedCrop} harvested!`);
            }
            syncFarmHud(true);
          }

          // Traffic collision & patrol
          const trafHit = traffic.update(dt, phys.x, phys.z);
          if (trafHit.hitPlayer) {
            phys.x += trafHit.pushX;
            phys.z += trafHit.pushZ;
            phys.speed *= 0.4;
            phys.hitTrauma = Math.min(1, phys.hitTrauma + 0.4);
            phys.durability = Math.max(0, phys.durability - 5);
            gameAudio.playCrash(0.45);
          }

          if (phys.durability <= 0) {
            outcome = 'defeat';
            endWaitTimer = 0.55;
            gameAudio.playChime([330, 277.18, 220]);
          }

          hudSyncAccum += dt;
          if (hudSyncAccum >= 0.25) {
            hudSyncAccum = 0;
            syncFarmHud(false);
          }
        } else {
          endWaitTimer -= dt;
          if (endWaitTimer <= 0 && endWaitTimer > -10) {
            endWaitTimer = -99;
            propsRef.current.onGameEnd({
              objectiveText: 'Tractor Damaged',
              attachedImplement: farm.attachedImplement,
              implementLowered: false,
              gearMode: farm.gearMode,
              irrigated: farm.irrigated,
              walletPkr: farm.walletPkr,
              trolleyLoadKg: farm.trolleyLoadKg,
              trolleyCargoKind: farm.trolleyCargoKind,
              harvestedWheatKg: farm.harvestedWheatKg,
              harvestedCaneKg: farm.harvestedCaneKg,
              ripePlotCount: 0,
              plowedPlotCount: 0,
              seededPlotCount: 0,
              nearbyStationId: null,
              nearbyStationName: null,
              nearbyStationHint: null,
              dumping: false,
              toastText: null,
              outcome: 'defeat',
              distanceMeters: Math.round(distanceMeters),
              totalSoldKg: farm.totalSoldKg,
            });
          }
        }

        // Update 3D tractor, trolley (attached or parked), and mounted/parked implements
        const parkedTrolleyPose =
          farm.attachedImplement === 'trolley' ? null : farm.parked.trolley;
        rig.setWorldPose(phys.x, phys.z, phys.yaw, phys.trolleyYaw, parkedTrolleyPose);
        rig.updateArticulation({
          dumpPct,
          steerDeg: phys.steerDeg,
          explodePct: 0,
          wheelSpinRad: phys.wheelSpinRad,
          idleTime: totalElapsed,
          engineRunning: farm.fuelPct > 0.1,
          clutchPct: liveClutchActive ? 1 : 0,
          brakePct: liveBrakeActive ? 1 : 0,
          accelPct: liveAccelActive ? 1 : 0,
          pitchRad: phys.pitchRad,
          rollRad: phys.rollRad,
          heaveY: phys.heaveY,
        });
        implementsSet.updateVisuals({
          attached: farm.attachedImplement,
          lowered: farm.implementLowered,
          ptoSpeed: Math.abs(phys.speed),
          dt,
          parked: farm.parked,
        });
        const clutchRevBoost =
          (liveClutchActive || farm.gearMode === 'neutral') && liveAccelActive ? 10.5 : 0;
        gameAudio.updateEngineRpm(Math.max(Math.abs(phys.speed), clutchRevBoost));
        world.updateEnvironment(totalElapsed, farm.irrigated);

        // Diesel Silencer Stack Exhaust Smoke Plume
        const isWorkingSoil =
          farm.implementLowered &&
          farm.attachedImplement !== 'trolley' &&
          farm.attachedImplement !== 'none';
        const cargoLoadFactor = Math.min(0.25, (farm.trolleyLoadKg / 18000) * 0.25);
        const smokeLoad = liveAccelActive
          ? Math.min(1, 0.72 + cargoLoadFactor + (isWorkingSoil ? 0.28 : 0))
          : isWorkingSoil
            ? 0.35
            : 0.06;
        rig.getExhaustTipWorldPos(_exhaustTip);
        silencerSmoke.update({
          dt,
          engineRunning: farm.fuelPct > 0.1,
          throttleLoad: smokeLoad,
          tipWorldPos: _exhaustTip,
          tractorFwdX: Math.cos(phys.yaw),
          tractorFwdZ: -Math.sin(phys.yaw),
          tractorSpeed: Math.abs(phys.speed),
          cameraQuat: camera.quaternion,
        });

        // Tire & Plow Soil Dust Particle Pool
        if (
          (phys.surface === 'dirt' || phys.surface === 'field' || isWorkingSoil) &&
          Math.abs(phys.speed) > 1.2
        ) {
          dustEmitAccum += dt * (isWorkingSoil ? 26 : 16);
          while (dustEmitAccum >= 1) {
            dustEmitAccum -= 1;
            const p = dustPool[dustCursor];
            dustCursor = (dustCursor + 1) % DUST_CAP;
            const side = dustCursor % 2 === 0 ? 0.9 : -0.9;
            const cosY = Math.cos(phys.yaw);
            const sinY = Math.sin(phys.yaw);
            p.x = phys.x - cosY * (isWorkingSoil ? 2.1 : 1.1) - sinY * side;
            p.y = 0.25;
            p.z = phys.z + sinY * (isWorkingSoil ? 2.1 : 1.1) - cosY * side;
            p.vx = (Math.random() - 0.5) * 1.1;
            p.vy = 0.8 + Math.random() * 0.85;
            p.vz = (Math.random() - 0.5) * 1.1;
            p.life = 0.72;
            p.maxLife = 0.72;
          }
        }
        for (let i = 0; i < DUST_CAP; i++) {
          const p = dustPool[i];
          if (p.life > 0) {
            p.life -= dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.z += p.vz * dt;
            const frac = Math.max(0, p.life / p.maxLife);
            _dummy.position.set(p.x, p.y, p.z);
            _dummy.scale.setScalar((1 - frac) * 1.4 + 0.32);
          } else {
            _dummy.position.set(0, -10, 0);
            _dummy.scale.setScalar(0.001);
          }
          _dummy.updateMatrix();
          dustInst.setMatrixAt(i, _dummy.matrix);
        }
        dustInst.instanceMatrix.needsUpdate = true;

        sunLight.position.set(phys.x + 22, 34, phys.z + 18);
        sunLight.target.position.set(phys.x, 0, phys.z);
        sunLight.target.updateMatrixWorld();

        // Camera Rig with Exponential Damping + Speed FOV Kick + Trauma Shake
        const fwdX = Math.cos(phys.yaw);
        const fwdZ = -Math.sin(phys.yaw);
        const camMode = propsRef.current.camMode;

        if (camMode === 'cab') {
          _camDesired.set(phys.x - fwdX * 0.66, 2.18 + phys.heaveY * 0.65, phys.z - fwdZ * 0.66);
          _lookDesired.set(phys.x + fwdX * 8.0, 1.38, phys.z + fwdZ * 8.0);
        } else if (camMode === 'overhead') {
          _camDesired.set(phys.x - fwdX * 13.5, 14.5, phys.z - fwdZ * 13.5);
          _lookDesired.set(phys.x + fwdX * 3.0, 0.8, phys.z + fwdZ * 3.0);
        } else {
          const distBack = farm.attachedImplement === 'trolley' ? 11.4 : 8.4;
          _camDesired.set(phys.x - fwdX * distBack, 4.8, phys.z - fwdZ * distBack);
          _lookDesired.set(phys.x + fwdX * 4.5, 1.45, phys.z + fwdZ * 4.5);
        }

        const camK = camMode === 'cab' ? 18 : 6.8;
        const alpha = 1 - Math.exp(-camK * dt);
        camCurrentPos.lerp(_camDesired, alpha);
        camCurrentLook.lerp(_lookDesired, alpha);

        camera.position.copy(camCurrentPos);
        camera.lookAt(camCurrentLook);

        if (phys.hitTrauma > 0.01) {
          const shake = phys.hitTrauma * phys.hitTrauma * 0.08;
          camera.rotation.z += Math.sin(totalElapsed * 48) * shake;
          camera.rotation.x += Math.cos(totalElapsed * 41) * shake * 0.6;
        }

        const targetFov = 45 + Math.min(1, Math.abs(phys.speed) / 17.0) * 6;
        if (Math.abs(camera.fov - targetFov) > 0.05) {
          camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 5, dt);
          camera.updateProjectionMatrix();
        }

        updateDomTelemetry(dt);
      }

      if (phase === 'title' || phase === 'playing' || dirtyNeedsRender) {
        dirtyNeedsRender = false;
        renderer.render(scene, camera);
      }

      if (isSoftwareGl) {
        if (phase === 'title' || phase === 'playing') {
          afterDraw(stepFrame);
        }
      } else {
        frameId = requestAnimationFrame(stepFrame);
      }
    }

    if (isSoftwareGl) {
      renderer.render(scene, camera);
      afterDraw(stepFrame);
    } else {
      frameId = requestAnimationFrame(stepFrame);
    }

    const onResize = () => {
      const rw = container.clientWidth || window.innerWidth;
      const rh = container.clientHeight || window.innerHeight;
      camera.aspect = rw / rh;
      camera.updateProjectionMatrix();
      renderer.setSize(rw, rh);
      dirtyNeedsRender = true;
    };
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearKeys);
      document.removeEventListener('visibilitychange', clearKeys);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      implementsSet.dispose();
      silencerSmoke.dispose();
      rig.dispose();
      world.dispose();
      traffic.dispose();
      dustGeo.dispose();
      dustMat.dispose();
      skyGeo.dispose();
      skyMat.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  useEffect(() => {
    rigRef.current?.applyLivery(LIVERY_PRESETS[props.livery], maxAnisoRef.current);
  }, [props.livery]);

  useEffect(() => {
    rigRef.current?.setLightsEnabled(props.lightsOn);
  }, [props.lightsOn]);

  useEffect(() => {
    rigRef.current?.setCabDriverVisible(props.camMode !== 'cab');
  }, [props.camMode]);

  useEffect(() => {
    if (props.runSeed > 0) {
      resetRunRef.current?.();
    }
  }, [props.runSeed]);

  if (webglError) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#18181b] p-6">
        <div className="max-w-md border border-white/15 bg-[#202226] rounded-xl p-6 text-center">
          <h2 className="font-display text-2xl font-bold text-amber-400">3D Graphics Unavailable</h2>
          <p className="mt-2 text-sm text-stone-300">{webglError}</p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      data-testid="game-canvas-mount"
      className="w-full h-full"
    />
  );
}
