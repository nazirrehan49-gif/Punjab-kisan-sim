import * as THREE from 'three';
import {
  createConcreteFormworkTextureSet,
  createGrassMeadowTextureSet,
  createGravelTextureSet,
  createRibbedSteelBumpTexture,
  createTreeTextures,
} from '../rig/proceduralTextures';
import { FARM_STATIONS, type SoilPlot } from './farmingEngine';
import {
  BRIDGE_HALF_WIDTH,
  BRIDGE_Z,
  type BuildingObstacle,
  CANAL_HALF_WIDTH,
  CANAL_X,
  WORLD_BUILDINGS,
  WORLD_HALF_EXTENT,
  WORLD_ZONES,
} from './worldData';

const BRICK_TEX_URL = '/src/assets/images/tex_pakistani_brick_wall_1796635128673.jpg';
const ASPHALT_TEX_URL = '/src/assets/images/tex_punjab_asphalt_road_1796635129601.jpg';
const EARTH_TEX_URL = '/src/assets/images/tex_village_earth_field_1796635129624.jpg';

export interface PakistanWorldHandle {
  group: THREE.Group;
  setActiveZone: (zoneId: string | null) => void;
  setActivePoint: (x: number, z: number, colorHex: number) => void;
  syncSoilPlots: (plots: SoilPlot[], irrigated: boolean) => void;
  updateEnvironment: (elapsedTime: number, irrigated?: boolean) => void;
  dispose: () => void;
}

function createProceduralBumpMap(
  size: number,
  pattern: 'brick' | 'asphalt' | 'earth',
  anisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  if (pattern === 'brick') {
    const rows = 8;
    const cols = 4;
    const rh = size / rows;
    const cw = size / cols;
    ctx.fillStyle = '#b0b0b0';
    for (let r = 0; r < rows; r++) {
      const xOff = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c++) {
        ctx.fillRect(c * cw + xOff + 3, r * rh + 3, cw - 6, rh - 6);
      }
    }
  } else {
    const count = pattern === 'asphalt' ? 4200 : 3000;
    for (let i = 0; i < count; i++) {
      const x = (i * 173 + (i % 19) * 11) % size;
      const y = (i * 293 + (i % 23) * 7) % size;
      const v = 90 + ((i * 37) % 80);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, pattern === 'asphalt' ? 2 : 3, pattern === 'asphalt' ? 2 : 3);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createShopSignTexture(
  text: string,
  accentHex: string,
  anisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#111827';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 112);

  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 34px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createClockFaceTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#fefce8';
  ctx.beginPath();
  ctx.arc(128, 128, 120, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 10;
  ctx.stroke();

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.save();
    ctx.translate(128, 128);
    ctx.rotate(a);
    ctx.fillStyle = '#1c1917';
    ctx.fillRect(-3, -104, 6, 18);
    ctx.restore();
  }

  // Clock hands
  ctx.strokeStyle = '#1c1917';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(128, 54);
  ctx.moveTo(128, 128);
  ctx.lineTo(178, 146);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function buildPakistanWorld(
  maxAnisotropy: number,
  onTextureLoaded: () => void,
): PakistanWorldHandle {
  const group = new THREE.Group();
  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];
  const disposableTexs: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposableMats.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    disposableTexs.push(t);
    return t;
  };

  // Load the 3 PC-level seamless 1:1 PBR albedo textures via TextureLoader
  const loader = new THREE.TextureLoader();
  const loadTiledTex = (url: string, repX: number, repY: number) => {
    const t = loader.load(url, () => onTextureLoaded());
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repX, repY);
    t.anisotropy = maxAnisotropy;
    return trackTex(t);
  };

  const brickColorTex = loadTiledTex(BRICK_TEX_URL, 3, 2);
  const brickBumpTex = trackTex(createProceduralBumpMap(256, 'brick', maxAnisotropy));
  brickBumpTex.repeat.set(3, 2);

  const asphaltColorTex = loadTiledTex(ASPHALT_TEX_URL, 14, 2);
  const asphaltBumpTex = trackTex(createProceduralBumpMap(256, 'asphalt', maxAnisotropy));
  asphaltBumpTex.repeat.set(14, 2);

  const earthColorTex = loadTiledTex(EARTH_TEX_URL, 16, 16);
  const earthBumpTex = trackTex(createProceduralBumpMap(256, 'earth', maxAnisotropy));
  earthBumpTex.repeat.set(16, 16);

  const grassSet = createGrassMeadowTextureSet(maxAnisotropy, 72, 72);
  trackTex(grassSet.map);
  trackTex(grassSet.bumpMap);

  const gravelSet = createGravelTextureSet(maxAnisotropy, 1, 1);
  trackTex(gravelSet.map);
  trackTex(gravelSet.bumpMap);

  const yardGravelSet = createGravelTextureSet(maxAnisotropy, 5, 2.2);
  trackTex(yardGravelSet.map);
  trackTex(yardGravelSet.bumpMap);

  const concreteSet = createConcreteFormworkTextureSet(maxAnisotropy, 2, 2);
  trackTex(concreteSet.map);
  trackTex(concreteSet.bumpMap);

  const ribbedFenceBump = trackTex(createRibbedSteelBumpTexture(maxAnisotropy));
  const treeTexSet = createTreeTextures(maxAnisotropy);
  trackTex(treeTexSet.leafMap);
  trackTex(treeTexSet.leafBump);
  trackTex(treeTexSet.barkMap);

  // Calibrated PBR Materials (color 0xffffff when map is bound)
  const meadowGroundMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: grassSet.map,
      bumpMap: grassSet.bumpMap,
      bumpScale: 0.05,
      roughness: 0.90,
      metalness: 0.02,
    }),
  );

  const earthGroundMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: earthColorTex,
      bumpMap: earthBumpTex,
      bumpScale: 0.045,
      roughness: 0.92,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );

  const asphaltRoadMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: asphaltColorTex,
      bumpMap: asphaltBumpTex,
      bumpScale: 0.03,
      roughness: 0.78,
      metalness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );

  const dirtTrackMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe2dfd8,
      map: gravelSet.map,
      bumpMap: gravelSet.bumpMap,
      bumpScale: 0.055,
      roughness: 0.88,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );

  const yardGravelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf4f2ed,
      map: yardGravelSet.map,
      bumpMap: yardGravelSet.bumpMap,
      bumpScale: 0.06,
      roughness: 0.86,
      metalness: 0.04,
    }),
  );

  const brickMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: brickColorTex,
      bumpMap: brickBumpTex,
      bumpScale: 0.065,
      roughness: 0.82,
      metalness: 0.05,
    }),
  );

  const stuccoWhiteMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf3efe8, roughness: 0.76, metalness: 0.04 }),
  );
  const stuccoSandMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xdccab0, roughness: 0.82, metalness: 0.03 }),
  );
  const domeEmeraldMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x059669,
      roughness: 0.22,
      metalness: 0.24,
      clearcoat: 0.85,
    }),
  );
  const brassMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.20, metalness: 0.88 }),
  );
  const darkMetalMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.42, metalness: 0.78 }),
  );
  const concreteMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: concreteSet.map,
      bumpMap: concreteSet.bumpMap,
      bumpScale: 0.045,
      roughness: 0.82,
      metalness: 0.06,
    }),
  );
  const fenceMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8ea07b,
      bumpMap: ribbedFenceBump,
      bumpScale: 0.035,
      roughness: 0.56,
      metalness: 0.35,
    }),
  );
  const stripeYellowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.65,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );

  // =========================================================================
  // 1. EXTENDED TERRAIN, RECESSED CANAL (NEHR) & SEAMLESS BRIDGE NETWORK
  // =========================================================================
  const worldSize = WORLD_HALF_EXTENT * 2 + 40;
  const bankEdge = CANAL_HALF_WIDTH + 0.1;
  const sideGroundW = worldSize * 0.5 - bankEdge;

  // Split West Village & East Town meadow countryside around the canal (zero z-fighting!)
  [-1, 1].forEach((side) => {
    const gGeo = trackGeo(new THREE.PlaneGeometry(sideGroundW, worldSize));
    gGeo.rotateX(-Math.PI / 2);
    // Tile UV proportionally so meadow grass texture density stays crisp
    const uv = gGeo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setX(i, uv.getX(i) * 0.48);
    }
    const gMesh = new THREE.Mesh(gGeo, meadowGroundMat);
    gMesh.position.set(CANAL_X + side * (bankEdge + sideGroundW * 0.5), 0, 0);
    gMesh.receiveShadow = true;
    group.add(gMesh);
  });

  // Farm earth soil pad underneath the 3 agricultural field blocks
  const farmEarthPadGeo = trackGeo(new THREE.PlaneGeometry(54, 46));
  farmEarthPadGeo.rotateX(-Math.PI / 2);
  const farmEarthPad = new THREE.Mesh(farmEarthPadGeo, earthGroundMat);
  farmEarthPad.position.set(-45, 0.01, 20);
  farmEarthPad.receiveShadow = true;
  group.add(farmEarthPad);

  // Compact crushed-gravel Mandi & Sugar Mill unloading aprons (keeping lush meadow verges around bazaar!)
  [
    { x: 48, z: -22, w: 16, d: 12 },
    { x: 58, z: 0, w: 16, d: 14 },
  ].forEach((apron) => {
    const aGeo = trackGeo(new THREE.PlaneGeometry(apron.w, apron.d));
    aGeo.rotateX(-Math.PI / 2);
    const uv = aGeo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * (apron.w / 4), uv.getY(i) * (apron.d / 4));
    }
    const aMesh = new THREE.Mesh(aGeo, dirtTrackMat);
    aMesh.position.set(apron.x, 0.015, apron.z);
    aMesh.receiveShadow = true;
    group.add(aMesh);
  });

  // Recessed silt canal bed well beneath water
  const canalBedMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x3b3126, roughness: 0.96, metalness: 0.02 }),
  );
  const canalBedGeo = trackGeo(new THREE.PlaneGeometry(CANAL_HALF_WIDTH * 2 + 0.4, worldSize));
  canalBedGeo.rotateX(-Math.PI / 2);
  const canalBed = new THREE.Mesh(canalBedGeo, canalBedMat);
  canalBed.position.set(CANAL_X, -0.72, 0);
  group.add(canalBed);

  // Irrigation Canal (Nehr) Water Channel at y = -0.22 with animated wave ripples
  const waterUniforms = { uTime: { value: 0 } };
  const canalWaterMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0d7a70,
      roughness: 0.14,
      metalness: 0.45,
      transparent: true,
      opacity: 0.92,
    }),
  );
  canalWaterMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = waterUniforms.uTime;
    shader.vertexShader =
      'uniform float uTime;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         transformed.y += sin(position.x * 1.9 + uTime * 2.4) * 0.028 + cos(position.z * 0.75 + uTime * 1.9) * 0.024;`,
      );
  };

  const canalWaterGeo = trackGeo(
    new THREE.PlaneGeometry(CANAL_HALF_WIDTH * 2, worldSize, 8, 48),
  );
  canalWaterGeo.rotateX(-Math.PI / 2);
  const canalWater = new THREE.Mesh(canalWaterGeo, canalWaterMat);
  canalWater.position.set(CANAL_X, -0.22, 0);
  canalWater.receiveShadow = true;
  group.add(canalWater);

  // Brick retaining walls & low kerbs along canal banks (slotted cleanly beside bridge)
  [-1, 1].forEach((side) => {
    [
      { zCenter: -(BRIDGE_HALF_WIDTH + worldSize * 0.25), len: worldSize * 0.5 - BRIDGE_HALF_WIDTH },
      { zCenter: BRIDGE_HALF_WIDTH + worldSize * 0.25, len: worldSize * 0.5 - BRIDGE_HALF_WIDTH },
    ].forEach((seg) => {
      const wall = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.65, 0.92, seg.len)),
        brickMat,
      );
      wall.position.set(CANAL_X + side * (CANAL_HALF_WIDTH + 0.18), -0.32, seg.zCenter);
      wall.receiveShadow = true;
      wall.castShadow = true;
      group.add(wall);
    });
  });

  // Concrete Canal Bridge at z = 0 with flush Asphalt Deck & Painted Parapet Rails
  const bridgeApron = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(CANAL_HALF_WIDTH * 2 + 1.4, 0.42, BRIDGE_HALF_WIDTH * 2 - 0.1)),
    concreteMat,
  );
  bridgeApron.position.set(CANAL_X, -0.19, BRIDGE_Z);
  bridgeApron.receiveShadow = true;
  bridgeApron.castShadow = true;
  group.add(bridgeApron);

  const bridgeRoadGeo = trackGeo(
    new THREE.PlaneGeometry(CANAL_HALF_WIDTH * 2 + 1.6, 8.8),
  );
  bridgeRoadGeo.rotateX(-Math.PI / 2);
  const bridgeRoad = new THREE.Mesh(bridgeRoadGeo, asphaltRoadMat);
  bridgeRoad.position.set(CANAL_X, 0.038, BRIDGE_Z);
  bridgeRoad.receiveShadow = true;
  group.add(bridgeRoad);

  [-1, 1].forEach((side) => {
    const rail = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(CANAL_HALF_WIDTH * 2 + 1.6, 0.68, 0.34)),
      stuccoWhiteMat,
    );
    rail.position.set(CANAL_X, 0.36, side * (BRIDGE_HALF_WIDTH - 0.22));
    rail.castShadow = true;
    group.add(rail);

    const railCap = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(CANAL_HALF_WIDTH * 2 + 1.64, 0.11, 0.40)),
      stripeYellowMat,
    );
    railCap.position.set(CANAL_X, 0.72, side * (BRIDGE_HALF_WIDTH - 0.22));
    group.add(railCap);
  });

  // Asphalt GT Road & Town Bazaar Loop (proportional UVs so vertical & horizontal roads match)
  const addRoadSegment = (x: number, z: number, lenX: number, lenZ: number, isAsphalt: boolean) => {
    const isNS = lenZ > lenX;
    const major = isNS ? lenZ : lenX;
    const minor = isNS ? lenX : lenZ;
    const geo = trackGeo(new THREE.PlaneGeometry(major, minor));
    geo.rotateX(-Math.PI / 2);
    if (isNS) {
      geo.rotateY(Math.PI / 2);
    }
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      if (isAsphalt) {
        uv.setXY(i, uv.getX(i) * (major / 130), uv.getY(i) * (minor / 8.8));
      } else {
        uv.setXY(i, uv.getX(i) * (major / 3.8), uv.getY(i) * (minor / 3.8));
      }
    }
    const mesh = new THREE.Mesh(geo, isAsphalt ? asphaltRoadMat : dirtTrackMat);
    mesh.position.set(x, isAsphalt ? 0.035 : 0.02, z);
    mesh.receiveShadow = true;
    group.add(mesh);
  };

  // Main GT Road East-West
  addRoadSegment(0, 0, 130, 8.8, true);
  // Town Bazaar Asphalt Loop
  addRoadSegment(24, 0, 8.0, 52, true);
  addRoadSegment(46, 0, 8.0, 52, true);
  addRoadSegment(35, 22, 32, 7.6, true);
  addRoadSegment(35, -22, 32, 7.6, true);

  // Yellow highway centerline dashes along GT Road
  for (let rx = -58; rx <= 58; rx += 6) {
    if (Math.abs(rx - 34) < 5.5) continue; // skip clock tower chowk
    const dash = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(2.8, 0.22)),
      stripeYellowMat,
    );
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(rx, 0.052, 0);
    group.add(dash);
  }

  // Village Kacha Dirt Tracks (West of Canal)
  addRoadSegment(-20, 4, 6.8, 72, false);
  addRoadSegment(-44, 2, 7.2, 64, false);
  addRoadSegment(-34, 22, 34, 6.8, false);
  addRoadSegment(-34, -18, 34, 6.8, false);

  // =========================================================================
  // 2. PAKISTANI VILLAGE & TOWN LANDMARK ARCHITECTURE
  // =========================================================================
  const buildLandmark = (b: BuildingObstacle) => {
    const bGroup = new THREE.Group();
    bGroup.position.set(b.x, 0, b.z);

    if (b.style === 'masjid') {
      // Jamia Masjid: whitewashed hall, emerald onion dome, tall minaret, veranda arches
      const base = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(b.halfW * 2, 0.4, b.halfD * 2)),
        concreteMat,
      );
      base.position.y = 0.2;
      const hall = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(b.halfW * 1.7, 4.0, b.halfD * 1.6)),
        stuccoWhiteMat,
      );
      hall.position.y = 2.4;
      hall.castShadow = true;
      hall.receiveShadow = true;

      // Onion Dome via LatheGeometry
      const domePts = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(2.3, 0),
        new THREE.Vector2(2.5, 0.9),
        new THREE.Vector2(1.9, 2.0),
        new THREE.Vector2(0.8, 2.8),
        new THREE.Vector2(0, 3.2),
      ];
      const dome = new THREE.Mesh(
        trackGeo(new THREE.LatheGeometry(domePts, 24)),
        domeEmeraldMat,
      );
      dome.position.y = 4.4;
      dome.castShadow = true;

      const crescent = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 0.85, 8)),
        brassMat,
      );
      crescent.position.y = 7.9;

      // Minaret tower on corner
      const minaret = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.55, 0.72, 9.6, 14)),
        stuccoWhiteMat,
      );
      minaret.position.set(b.halfW * 0.72, 4.8, b.halfD * 0.68);
      minaret.castShadow = true;

      const minDome = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.66, 14, 12)),
        domeEmeraldMat,
      );
      minDome.position.set(b.halfW * 0.72, 9.8, b.halfD * 0.68);

      bGroup.add(base, hall, dome, crescent, minaret, minDome);
    } else if (b.style === 'clocktower') {
      // Town Chowk Ghanta Ghar Clock Tower (roundabout curb + 13.5m brick & sandstone tower)
      const island = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(4.2, 4.5, 0.28, 24)),
        concreteMat,
      );
      island.position.y = 0.14;
      island.receiveShadow = true;

      const lowerShaft = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(3.4, 6.2, 3.4)),
        brickMat,
      );
      lowerShaft.position.y = 3.2;
      lowerShaft.castShadow = true;

      const upperShaft = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(2.6, 4.5, 2.6)),
        stuccoSandMat,
      );
      upperShaft.position.y = 8.4;
      upperShaft.castShadow = true;

      const clockTex = trackTex(createClockFaceTexture(maxAnisotropy));
      const clockMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: clockTex,
          emissive: 0xfef3c7,
          emissiveIntensity: 0.25,
          roughness: 0.4,
        }),
      );
      // 4 Clock dials facing N/S/E/W
      [
        [1.33, 9.1, 0, Math.PI / 2],
        [-1.33, 9.1, 0, -Math.PI / 2],
        [0, 9.1, 1.33, 0],
        [0, 9.1, -1.33, Math.PI],
      ].forEach(([cx, cy, cz, ry]) => {
        const dial = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.85, 20)), clockMat);
        dial.position.set(cx, cy, cz);
        dial.rotation.y = ry;
        bGroup.add(dial);
      });

      const spireDome = new THREE.Mesh(
        trackGeo(new THREE.ConeGeometry(1.75, 2.8, 8)),
        domeEmeraldMat,
      );
      spireDome.position.y = 12.0;
      spireDome.castShadow = true;

      const finial = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.06, 0.08, 1.0, 8)),
        brassMat,
      );
      finial.position.y = 13.6;

      bGroup.add(island, lowerShaft, upperShaft, spireDome, finial);
    } else if (b.style === 'kiln') {
      // Bhatta Brick Kiln mound + tall 15m tapered terracotta chimney
      const mound = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(5.2, 6.2, 2.6, 18)),
        brickMat,
      );
      mound.position.y = 1.3;
      mound.castShadow = true;
      mound.receiveShadow = true;

      const chimney = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.65, 1.45, 15.0, 16)),
        brickMat,
      );
      chimney.position.set(0, 7.5, 0);
      chimney.castShadow = true;

      const band = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.72, 0.72, 0.35, 16)),
        darkMetalMat,
      );
      band.position.y = 14.6;

      bGroup.add(mound, chimney, band);
    } else if (b.style === 'haveli') {
      // Chaudhary Brick Haveli with compound walls, gatehouse arch & veranda
      const mainBlock = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(b.halfW * 1.85, 4.2, b.halfD * 1.7)),
        brickMat,
      );
      mainBlock.position.y = 2.1;
      mainBlock.castShadow = true;
      mainBlock.receiveShadow = true;

      const parapet = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(b.halfW * 1.92, 0.65, b.halfD * 1.76)),
        stuccoSandMat,
      );
      parapet.position.y = 4.52;

      const gateArch = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.6, 3.2, 3.4)),
        darkMetalMat,
      );
      gateArch.position.set(b.halfW * 0.92, 1.6, 0);
      bGroup.add(mainBlock, parapet, gateArch);
    } else if (b.style === 'shop' || b.style === 'mandi') {
      // Pakistani Bazaar Shopfront or Ghalla Mandi Shed with brick plinth, rolling shutter, awning & sign
      const plinth = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(b.halfW * 2.02, 0.28, b.halfD * 1.94)),
        brickMat,
      );
      plinth.position.y = 0.14;
      plinth.receiveShadow = true;

      const body = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(b.halfW * 1.9, b.height, b.halfD * 1.8)),
        b.style === 'mandi' ? brickMat : stuccoSandMat,
      );
      body.position.y = b.height * 0.5 + 0.2;
      body.castShadow = true;
      body.receiveShadow = true;

      const cornice = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(b.halfW * 1.98, 0.32, b.halfD * 1.88)),
        brickMat,
      );
      cornice.position.y = b.height + 0.24;

      const frontZ = b.z < 0 ? b.halfD * 0.91 : -b.halfD * 0.91;
      const shutter = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(b.halfW * 1.15, 2.35, 0.10)),
        darkMetalMat,
      );
      shutter.position.set(0, 1.45, frontZ);

      const awningMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: new THREE.Color(b.accentHex ?? '#b45309'),
          roughness: 0.6,
          metalness: 0.25,
        }),
      );
      const awningZ = b.z < 0 ? b.halfD * 1.12 : -b.halfD * 1.12;
      const awning = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(b.halfW * 1.95, 0.14, 1.85)),
        awningMat,
      );
      awning.position.set(0, 2.95, awningZ);
      awning.rotation.x = b.z < 0 ? 0.22 : -0.22;
      awning.castShadow = true;

      // Two veranda support pillars under awning
      [-b.halfW * 0.78, b.halfW * 0.78].forEach((px) => {
        const post = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.08, 0.09, 2.75, 8)),
          darkMetalMat,
        );
        post.position.set(px, 1.4, awningZ + (b.z < 0 ? 0.55 : -0.55));
        bGroup.add(post);
      });

      bGroup.add(plinth, body, cornice, shutter, awning);

      if (b.signText) {
        const signTex = trackTex(
          createShopSignTexture(b.signText, b.accentHex ?? '#f59e0b', maxAnisotropy),
        );
        const signMat = trackMat(
          new THREE.MeshStandardMaterial({ color: 0xffffff, map: signTex, roughness: 0.4 }),
        );
        const sign = new THREE.Mesh(
          trackGeo(new THREE.PlaneGeometry(b.halfW * 1.65, 1.1)),
          signMat,
        );
        sign.position.set(0, b.height - 0.55, b.z < 0 ? b.halfD * 0.92 : -b.halfD * 0.92);
        if (b.z > 0) sign.rotation.y = Math.PI;
        bGroup.add(sign);
      }
    } else {
      // Rural mud/brick shed
      const shed = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(b.halfW * 1.9, b.height, b.halfD * 1.9)),
        stuccoSandMat,
      );
      shed.position.y = b.height * 0.5;
      shed.castShadow = true;
      shed.receiveShadow = true;
      const roof = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(b.halfW * 2.05, 0.24, b.halfD * 2.05)),
        brickMat,
      );
      roof.position.y = b.height + 0.12;
      bGroup.add(shed, roof);
    }

    group.add(bGroup);
  };

  WORLD_BUILDINGS.forEach(buildLandmark);

  // =========================================================================
  // 3. INTERACTIVE FARMING FIELDS (SOIL PLOTS, FURROWS & CROPS) + STATIONS
  // =========================================================================
  const MAX_PLOTS = 64;
  const soilPlotGeo = trackGeo(new THREE.BoxGeometry(1, 0.05, 1));
  const soilPlotMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xffffff, bumpMap: earthBumpTex, bumpScale: 0.03, roughness: 0.94 }),
  );
  const soilPlotInst = new THREE.InstancedMesh(soilPlotGeo, soilPlotMat, MAX_PLOTS);
  soilPlotInst.receiveShadow = true;

  // Furrow ridges (3 ridges per plowed plot)
  const furrowGeo = trackGeo(new THREE.BoxGeometry(0.92, 0.08, 0.18));
  const furrowMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x3b2514, roughness: 0.96 }),
  );
  const furrowInst = new THREE.InstancedMesh(furrowGeo, furrowMat, MAX_PLOTS * 3);

  // Crop clusters (4 dense clusters per plot)
  const cropClusterGeo = trackGeo(new THREE.BoxGeometry(0.65, 1.0, 0.65));
  const cropClusterMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, metalness: 0.02 }),
  );
  const cropInst = new THREE.InstancedMesh(cropClusterGeo, cropClusterMat, MAX_PLOTS * 4);
  cropInst.castShadow = true;

  group.add(soilPlotInst, furrowInst, cropInst);

  const fDummy = new THREE.Object3D();
  const stageColors = {
    unplowed: new THREE.Color(0xb8976f),
    plowed: new THREE.Color(0x4f321c),
    seeded: new THREE.Color(0x432b18),
    growing: new THREE.Color(0x46301b),
    ripe: new THREE.Color(0x634828),
    irrigatedTint: new THREE.Color(0x372213),
  };
  const cropColors = {
    sprout: new THREE.Color(0x65a30d),
    growing: new THREE.Color(0x16a34a),
    wheatRipe: new THREE.Color(0xeab308),
    caneRipe: new THREE.Color(0x4d7c0f),
  };

  const syncSoilPlots = (plots: SoilPlot[], irrigated: boolean) => {
    const count = Math.min(MAX_PLOTS, plots.length);
    soilPlotInst.count = count;
    furrowInst.count = count * 3;
    cropInst.count = count * 4;

    for (let i = 0; i < count; i++) {
      const p = plots[i];
      // Soil base tile
      fDummy.position.set(p.x, 0.018, p.z);
      fDummy.rotation.set(0, 0, 0);
      fDummy.scale.set(p.halfW * 2, 1, p.halfD * 2);
      fDummy.updateMatrix();
      soilPlotInst.setMatrixAt(i, fDummy.matrix);
      const soilCol =
        irrigated && (p.stage === 'seeded' || p.stage === 'growing')
          ? stageColors.irrigatedTint
          : stageColors[p.stage];
      soilPlotInst.setColorAt(i, soilCol);

      // Furrows (visible when plowed, seeded, or growing)
      const showFurrows = p.stage === 'plowed' || p.stage === 'seeded' || p.stage === 'growing';
      for (let f = 0; f < 3; f++) {
        const idx = i * 3 + f;
        if (showFurrows) {
          const zOff = (f - 1) * (p.halfD * 0.56);
          fDummy.position.set(p.x, 0.055, p.z + zOff);
          fDummy.scale.set(p.halfW * 1.9, 1, 1);
        } else {
          fDummy.position.set(0, -10, 0);
          fDummy.scale.setScalar(0.001);
        }
        fDummy.updateMatrix();
        furrowInst.setMatrixAt(idx, fDummy.matrix);
      }

      // Crops (4 clusters per plot)
      const showCrop = p.stage === 'seeded' || p.stage === 'growing' || p.stage === 'ripe';
      let cropH = 0.001;
      let cropCol = cropColors.sprout;
      if (p.stage === 'seeded') {
        cropH = 0.22;
        cropCol = cropColors.sprout;
      } else if (p.stage === 'growing') {
        cropH = 0.45 + p.growthProgress * 0.45;
        cropCol = cropColors.growing;
      } else if (p.stage === 'ripe') {
        cropH = p.crop === 'sugarcane' ? 1.55 : 0.95;
        cropCol = p.crop === 'sugarcane' ? cropColors.caneRipe : cropColors.wheatRipe;
      }

      const offsets: [number, number][] = [
        [-0.45, -0.45],
        [0.45, -0.45],
        [-0.45, 0.45],
        [0.45, 0.45],
      ];
      for (let c = 0; c < 4; c++) {
        const idx = i * 4 + c;
        if (showCrop) {
          const [ox, oz] = offsets[c];
          fDummy.position.set(
            p.x + ox * p.halfW,
            cropH * 0.5 + 0.03,
            p.z + oz * p.halfD,
          );
          fDummy.scale.set(p.halfW * 1.05, cropH, p.halfD * 1.05);
          cropInst.setColorAt(idx, cropCol);
        } else {
          fDummy.position.set(0, -10, 0);
          fDummy.scale.setScalar(0.001);
        }
        fDummy.updateMatrix();
        cropInst.setMatrixAt(idx, fDummy.matrix);
      }
    }

    soilPlotInst.instanceMatrix.needsUpdate = true;
    if (soilPlotInst.instanceColor) soilPlotInst.instanceColor.needsUpdate = true;
    furrowInst.instanceMatrix.needsUpdate = true;
    cropInst.instanceMatrix.needsUpdate = true;
    if (cropInst.instanceColor) cropInst.instanceColor.needsUpdate = true;
  };

  // --- Physical Farm Service Stations (Diesel Pump, Seed Depot, Tubewell, Implement Yard) ---
  // 1. Kisan Implement Crushed-Gravel Yard, Concrete Silo, Corrugated Fence & Safety Cones
  const yard = FARM_STATIONS.yard;
  const yardPad = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(19.5, 0.06, 7.2)),
    yardGravelMat,
  );
  yardPad.position.set(yard.x + 0.2, 0.02, yard.z);
  yardPad.receiveShadow = true;

  // Corrugated sage-green farmyard perimeter fence behind implement bays (clear of Seed Depot at x=-38)
  const yardFence = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(16.0, 1.55, 0.14)),
    fenceMetalMat,
  );
  yardFence.position.set(yard.x + 1.5, 0.78, yard.z - 2.75);
  yardFence.castShadow = true;
  yardFence.receiveShadow = true;

  // Tall Concrete Farm Grain Silo Tower + plinth beside the yard (clear of roads & Seed Depot)
  const siloX = yard.x + 3.4; // -25.6
  const siloZ = yard.z - 4.4; // -12.9
  const siloBasePad = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(3.9, 0.08, 3.6)),
    concreteMat,
  );
  siloBasePad.position.set(siloX, 0.04, siloZ);
  siloBasePad.receiveShadow = true;

  const siloTower = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(1.5, 1.58, 10.5, 22)),
    concreteMat,
  );
  siloTower.position.set(siloX, 5.25, siloZ);
  siloTower.castShadow = true;
  siloTower.receiveShadow = true;
  const siloCap = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(1.65, 1.35, 22)),
    darkMetalMat,
  );
  siloCap.position.set(siloX, 11.15, siloZ);

  // Steel drainage grate & safety cones on yard apron edge
  const drainGrate = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.9, 0.9)),
    darkMetalMat,
  );
  drainGrate.rotation.x = -Math.PI / 2;
  drainGrate.position.set(yard.x + 4.5, 0.056, yard.z + 2.4);

  const coneMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 }));
  const coneWhiteMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 }));
  [
    [yard.x - 7.2, yard.z + 2.9],
    [yard.x + 8.2, yard.z + 2.9],
    [siloX - 1.65, siloZ + 1.5],
  ].forEach(([cx, cz]) => {
    const cBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.05, 0.36)), coneMat);
    cBase.position.set(cx, 0.075, cz);
    const cCone = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.13, 0.48, 12)), coneMat);
    cCone.position.set(cx, 0.32, cz);
    const cStripe = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.075, 0.098, 0.14, 12)), coneWhiteMat);
    cStripe.position.set(cx, 0.34, cz);
    group.add(cBase, cCone, cStripe);
  });

  const yardSignTex = trackTex(createShopSignTexture('KISAN IMPLEMENT YARD', '#f59e0b', maxAnisotropy));
  const yardSign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(4.8, 1.1)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, map: yardSignTex, roughness: 0.45 })),
  );
  yardSign.position.set(yard.x - 1.8, 2.35, yard.z - 2.65);
  const yardPostL = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 2.8, 8)), darkMetalMat);
  yardPostL.position.set(yard.x - 4.0, 1.4, yard.z - 2.65);
  const yardPostR = yardPostL.clone();
  yardPostR.position.set(yard.x + 0.4, 1.4, yard.z - 2.65);
  group.add(yardPad, yardFence, siloBasePad, siloTower, siloCap, drainGrate, yardSign, yardPostL, yardPostR);

  // 2. Kisan Diesel & Service Pump Station
  const diesel = FARM_STATIONS.diesel;
  const dieselPad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.6, 0.08, 4.4)), concreteMat);
  dieselPad.position.set(diesel.x, 0.03, diesel.z);
  const dieselRoof = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(5.8, 0.25, 4.6)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.45 })),
  );
  dieselRoof.position.set(diesel.x, 3.3, diesel.z);
  dieselRoof.castShadow = true;
  [-2.2, 2.2].forEach((ox) => {
    const p = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.12, 3.2, 10)), stuccoWhiteMat);
    p.position.set(diesel.x + ox, 1.65, diesel.z + 1.8);
    group.add(p);
  });
  const pumpUnit = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.1, 1.65, 0.65)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.4 })),
  );
  pumpUnit.position.set(diesel.x, 0.88, diesel.z + 1.3);
  const dieselSignTex = trackTex(createShopSignTexture('KISAN DIESEL PUMP', '#dc2626', maxAnisotropy));
  const dieselSign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(4.4, 0.95)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, map: dieselSignTex })),
  );
  dieselSign.position.set(diesel.x, 3.3, diesel.z - 2.32);
  dieselSign.rotation.y = Math.PI;
  group.add(dieselPad, dieselRoof, pumpUnit, dieselSign);

  // 3. Beej & Khad Seed Depot
  const seeds = FARM_STATIONS.seeds;
  const seedBooth = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(4.4, 2.8, 3.2)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.7 })),
  );
  seedBooth.position.set(seeds.x, 1.4, seeds.z - 1.2);
  seedBooth.castShadow = true;
  const seedSignTex = trackTex(createShopSignTexture('BEEJ & KHAD DEPOT', '#10b981', maxAnisotropy));
  const seedSign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(4.0, 0.95)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, map: seedSignTex })),
  );
  seedSign.position.set(seeds.x, 2.35, seeds.z + 0.42);
  group.add(seedBooth, seedSign);

  // 4. Nehr Canal Tubewell Pump House + Irrigation Channel Indicator
  const tw = FARM_STATIONS.tubewell;
  const twHouse = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.8, 2.2, 2.8)), brickMat);
  twHouse.position.set(tw.x, 1.1, tw.z);
  twHouse.castShadow = true;
  const twWheel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.62, 0.62, 0.14, 14)), brassMat);
  twWheel.rotation.x = Math.PI / 2;
  twWheel.position.set(tw.x - 1.45, 1.0, tw.z);
  const twPipe = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.16, 4.2, 10)), darkMetalMat);
  twPipe.rotation.z = Math.PI / 2;
  twPipe.position.set(tw.x + 2.2, 0.55, tw.z);
  const irrigationStreamMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.2, metalness: 0.35 }),
  );
  const irrigationStream = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(18, 0.9)),
    irrigationStreamMat,
  );
  irrigationStream.rotation.x = -Math.PI / 2;
  irrigationStream.position.set(tw.x - 10, 0.04, tw.z + 1.5);
  irrigationStream.visible = false;
  group.add(twHouse, twWheel, twPipe, irrigationStream);

  // Canal-side & perimeter textured oak/sheesham & autumn foliage trees + rolling horizon hills
  const treeCoords: [number, number][] = [];
  for (let z = -64; z <= 64; z += 11.5) {
    if (Math.abs(z) > 9.5) {
      treeCoords.push([-7.8, z]);
      treeCoords.push([7.8, z]);
    }
  }
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    treeCoords.push([Math.cos(a) * 69, Math.sin(a) * 69]);
  }
  // Additional farmyard grove trees behind the yard & fields
  [
    [-25, -17], [-34, -17], [-46, -16], [-56, -12], [-68, -2], [-68, 22],
    [16, -34], [28, -36], [56, -30], [64, 24],
  ].forEach(([x, z]) => treeCoords.push([x, z]));

  const tCount = treeCoords.length;
  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.36, 3.4, 9));
  const trunkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: treeTexSet.barkMap,
      roughness: 0.92,
    }),
  );
  const leafGeo = trackGeo(new THREE.IcosahedronGeometry(1.06, 2));
  const leafMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: treeTexSet.leafMap,
      bumpMap: treeTexSet.leafBump,
      bumpScale: 0.12,
      roughness: 0.86,
      metalness: 0.02,
    }),
  );

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, tCount);
  const canopies = new THREE.InstancedMesh(leafGeo, leafMat, tCount * 8);
  trunks.castShadow = true;
  canopies.castShadow = true;
  canopies.receiveShadow = true;
  const tDummy = new THREE.Object3D();
  const greenPalette = [
    new THREE.Color(0x375f21),
    new THREE.Color(0x4a762b),
    new THREE.Color(0x2b4b1b),
    new THREE.Color(0x5c8935),
  ];
  const autumnPalette = [
    new THREE.Color(0xc2421c),
    new THREE.Color(0xd86b20),
    new THREE.Color(0xa62b1c),
    new THREE.Color(0xe18a28),
  ];

  treeCoords.forEach(([tx, tz], i) => {
    const sc = 0.9 + (i % 5) * 0.16;
    const isAutumn = i % 5 === 2;
    tDummy.position.set(tx, 1.7 * sc, tz);
    tDummy.scale.set(sc, sc, sc);
    tDummy.rotation.set(0, i * 0.7, 0);
    tDummy.updateMatrix();
    trunks.setMatrixAt(i, tDummy.matrix);

    const clusters: [number, number, number, number, number][] = [
      [0, 4.1 * sc, 0, 1.32 * sc, 0.92 * sc],
      [0.98 * sc, 3.45 * sc, 0.42 * sc, 1.06 * sc, 0.78 * sc],
      [-0.95 * sc, 3.55 * sc, -0.44 * sc, 1.04 * sc, 0.78 * sc],
      [0.24 * sc, 3.60 * sc, -0.92 * sc, 0.98 * sc, 0.75 * sc],
      [-0.32 * sc, 3.50 * sc, 0.88 * sc, 1.02 * sc, 0.76 * sc],
      [0.14 * sc, 4.78 * sc, 0.08 * sc, 0.90 * sc, 0.70 * sc],
      [0.72 * sc, 4.18 * sc, -0.58 * sc, 0.84 * sc, 0.68 * sc],
      [-0.70 * sc, 4.12 * sc, 0.56 * sc, 0.84 * sc, 0.68 * sc],
    ];
    clusters.forEach(([ox, oy, oz, sx, sy], cIdx) => {
      tDummy.position.set(tx + ox, oy, tz + oz);
      tDummy.scale.set(sx, sy, sx);
      tDummy.rotation.set((i % 3) * 0.18, i * 1.1 + cIdx, (cIdx % 2) * 0.15);
      tDummy.updateMatrix();
      const idx = i * 8 + cIdx;
      canopies.setMatrixAt(idx, tDummy.matrix);
      const pal = isAutumn ? autumnPalette : greenPalette;
      canopies.setColorAt(idx, pal[(i + cIdx) % pal.length]);
    });
  });
  trunks.instanceMatrix.needsUpdate = true;
  canopies.instanceMatrix.needsUpdate = true;
  if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
  trunks.computeBoundingSphere();
  canopies.computeBoundingSphere();
  group.add(trunks, canopies);

  // Rolling lush countryside hills framing the far horizon strictly outside gameplay perimeter (r >= 90m)
  const hillMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8ea466,
      map: grassSet.map,
      roughness: 0.94,
      metalness: 0.02,
    }),
  );
  const hillGeo = trackGeo(new THREE.SphereGeometry(22, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5));
  for (let h = 0; h < 16; h++) {
    const a = (h / 16) * Math.PI * 2;
    const dist = 114 + (h % 3) * 14;
    const hill = new THREE.Mesh(hillGeo, hillMat);
    hill.position.set(Math.cos(a) * dist, -0.8, Math.sin(a) * dist);
    hill.rotation.y = -a;
    hill.scale.set(1.05, 0.40 + (h % 2) * 0.16, 1.85 + (h % 3) * 0.3);
    hill.receiveShadow = true;
    group.add(hill);
  }

  // =========================================================================
  // 4. ACTIVE CONTRACT CHECKPOINT BEACON RING
  // =========================================================================
  const beaconGroup = new THREE.Group();
  const beaconRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
    }),
  );
  const beaconRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(4.2, 4.9, 36)),
    beaconRingMat,
  );
  beaconRing.rotation.x = -Math.PI / 2;
  beaconRing.position.y = 0.08;

  const beaconColumnMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const beaconColumn = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(4.3, 4.3, 9.0, 28, 1, true)),
    beaconColumnMat,
  );
  beaconColumn.position.y = 4.5;
  beaconGroup.add(beaconRing, beaconColumn);
  beaconGroup.visible = false;
  group.add(beaconGroup);

  const setActivePoint = (x: number, z: number, colorHex: number) => {
    beaconGroup.position.set(x, 0, z);
    beaconRingMat.color.setHex(colorHex);
    beaconColumnMat.color.setHex(colorHex);
    beaconGroup.visible = true;
  };

  const setActiveZone = (zoneId: string | null) => {
    if (!zoneId || !WORLD_ZONES[zoneId]) {
      beaconGroup.visible = false;
      return;
    }
    const z = WORLD_ZONES[zoneId];
    setActivePoint(z.x, z.z, z.kind === 'pickup' ? 0x34d399 : 0xfbbf24);
  };

  const updateEnvironment = (elapsedTime: number, irrigated = false) => {
    waterUniforms.uTime.value = elapsedTime;
    irrigationStream.visible = irrigated;
    if (irrigated) {
      twWheel.rotation.z = -elapsedTime * 5.2;
    }
    if (beaconGroup.visible) {
      beaconGroup.rotation.y = elapsedTime * 0.8;
      beaconColumnMat.opacity = 0.14 + Math.sin(elapsedTime * 3.2) * 0.06;
    }
  };

  const dispose = () => {
    disposableGeos.forEach((g) => g.dispose());
    disposableMats.forEach((m) => m.dispose());
    disposableTexs.forEach((t) => t.dispose());
  };

  return {
    group,
    setActiveZone,
    setActivePoint,
    syncSoilPlots,
    updateEnvironment,
    dispose,
  };
}
