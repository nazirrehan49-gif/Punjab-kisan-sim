import * as THREE from 'three';
import type { ImplementId, ParkedImplementPose } from './farmingEngine';

export interface ImplementsHandle {
  mountedGroup: THREE.Group; // attaches to tractor rear 3-point hitch
  parkedGroup: THREE.Group; // added to world scene for detached implements
  updateVisuals: (params: {
    attached: ImplementId;
    lowered: boolean;
    ptoSpeed: number;
    dt: number;
    parked: Record<Exclude<ImplementId, 'none'>, ParkedImplementPose>;
  }) => void;
  dispose: () => void;
}

/**
 * Builds 3 authentic Pakistani farming implements (5-Disc Hal Plow, Beej Seed Drill,
 * and Spinning Reaper-Harvester Cutter) with both tractor-mounted working meshes
 * and parked world meshes when unhitched.
 */
export function buildFarmingImplements(): ImplementsHandle {
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const tGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const tMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const redPaint = tMat(new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.42, metalness: 0.25 }));
  const emeraldPaint = tMat(new THREE.MeshStandardMaterial({ color: 0x047857, roughness: 0.44, metalness: 0.22 }));
  const goldPaint = tMat(new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.36, metalness: 0.45 }));
  const darkSteel = tMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.48, metalness: 0.72 }));
  const shinySteel = tMat(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.24, metalness: 0.88 }));
  const tireBlack = tMat(new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.88, metalness: 0.05 }));

  const createPlowMesh = () => {
    const g = new THREE.Group();
    // 3-point A-frame mast (facing +X toward tractor hitch)
    const mastL = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.08, 0.75, 0.08)), redPaint);
    mastL.position.set(0.05, 0.42, -0.32);
    mastL.rotation.x = 0.35;
    const mastR = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.08, 0.75, 0.08)), redPaint);
    mastR.position.set(0.05, 0.42, 0.32);
    mastR.rotation.x = -0.35;

    // Angled heavy toolbar beam
    const beam = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.18, 0.14, 2.35)), redPaint);
    beam.position.set(-0.62, 0.38, 0);
    beam.rotation.y = 0.26;
    beam.castShadow = true;

    // 5 concave disc blades
    const discGeo = tGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.04, 16));
    discGeo.rotateX(Math.PI / 2);
    for (let i = 0; i < 5; i++) {
      const z = -0.92 + i * 0.46;
      const x = -0.68 - (i - 2) * 0.12;
      const stalk = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.07, 0.34, 0.07)), darkSteel);
      stalk.position.set(x, 0.24, z);
      const disc = new THREE.Mesh(discGeo, shinySteel);
      disc.position.set(x - 0.04, 0.05, z);
      disc.rotation.y = 0.32;
      disc.castShadow = true;
      g.add(stalk, disc);
    }

    // Rear furrow depth wheel
    const wheel = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.12, 12)), tireBlack);
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(-1.18, 0.04, -0.95);
    g.add(mastL, mastR, beam, wheel);
    return g;
  };

  const createSeederMesh = () => {
    const g = new THREE.Group();
    // Hopper box
    const hopper = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.66, 0.56, 2.35)), emeraldPaint);
    hopper.position.set(-0.55, 0.62, 0);
    hopper.castShadow = true;

    const lid = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.70, 0.06, 2.40)), goldPaint);
    lid.position.set(-0.55, 0.92, 0);

    // Draw arms to hitch
    [-0.45, 0.45].forEach((z) => {
      const arm = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.65, 0.08, 0.08)), darkSteel);
      arm.position.set(-0.12, 0.36, z);
      g.add(arm);
    });

    // 6 coulter seed opener tines
    for (let i = 0; i < 6; i++) {
      const z = -0.95 + i * 0.38;
      const tine = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.10, 0.42, 0.05)), darkSteel);
      tine.position.set(-0.62, 0.18, z);
      tine.rotation.z = -0.22;
      g.add(tine);
    }

    // Ground drive wheels on both sides
    [-1.24, 1.24].forEach((z) => {
      const w = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.26, 0.26, 0.14, 12)), tireBlack);
      w.rotation.x = Math.PI / 2;
      w.position.set(-0.55, 0.12, z);
      g.add(w);
    });

    g.add(hopper, lid);
    return g;
  };

  const createHarvesterMesh = () => {
    const g = new THREE.Group();
    const reelPivot = new THREE.Group();
    reelPivot.position.set(-0.92, 0.38, 0);

    // Main reaper deck
    const deck = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.85, 0.36, 2.65)), goldPaint);
    deck.position.set(-0.58, 0.28, 0);
    deck.castShadow = true;

    // Side crop dividers
    [-1.34, 1.34].forEach((z) => {
      const div = new THREE.Mesh(tGeo(new THREE.BoxGeometry(1.15, 0.44, 0.08)), redPaint);
      div.position.set(-0.74, 0.28, z);
      g.add(div);
    });

    // PTO shaft & hitch frame
    const hitchBar = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.6, 0.12, 0.95)), darkSteel);
    hitchBar.position.set(-0.08, 0.36, 0);

    // 4-paddle spinning pickup reel
    const axle = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.05, 0.05, 2.55, 10)), shinySteel);
    axle.rotation.x = Math.PI / 2;
    reelPivot.add(axle);

    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const bar = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.04, 0.08, 2.50)), redPaint);
      bar.position.set(Math.cos(a) * 0.26, Math.sin(a) * 0.26, 0);
      reelPivot.add(bar);
    }

    g.add(deck, hitchBar, reelPivot);
    return { group: g, reelPivot };
  };

  // Mounted versions (attached to tractor rear 3-point hitch)
  const mountedGroup = new THREE.Group();
  const mountedPlow = createPlowMesh();
  const mountedSeeder = createSeederMesh();
  const mountedHarv = createHarvesterMesh();
  mountedGroup.add(mountedPlow, mountedSeeder, mountedHarv.group);

  // Parked versions (sitting on ground when unhitched)
  const parkedGroup = new THREE.Group();
  const parkedPlow = createPlowMesh();
  const parkedSeeder = createSeederMesh();
  const parkedHarv = createHarvesterMesh().group;
  parkedGroup.add(parkedPlow, parkedSeeder, parkedHarv);

  let currentLiftY = 0.34;
  let reelAngle = 0;

  const updateVisuals = ({
    attached,
    lowered,
    ptoSpeed,
    dt,
    parked,
  }: {
    attached: ImplementId;
    lowered: boolean;
    ptoSpeed: number;
    dt: number;
    parked: Record<Exclude<ImplementId, 'none'>, ParkedImplementPose>;
  }) => {
    mountedPlow.visible = attached === 'plow';
    mountedSeeder.visible = attached === 'seeder';
    mountedHarv.group.visible = attached === 'harvester';

    // Smooth hydraulic 3-point hitch raise/lower
    const targetLiftY = lowered ? 0.0 : 0.36;
    currentLiftY += (targetLiftY - currentLiftY) * Math.min(1, dt * 10);
    mountedGroup.position.y = currentLiftY;

    if (attached === 'harvester' && lowered) {
      reelAngle -= (4.5 + Math.abs(ptoSpeed) * 0.8) * dt;
      mountedHarv.reelPivot.rotation.z = reelAngle;
    }

    // Parked implements sit cleanly at their world coordinates
    parkedPlow.visible = attached !== 'plow';
    if (parkedPlow.visible) {
      parkedPlow.position.set(parked.plow.x, 0.14, parked.plow.z);
      parkedPlow.rotation.y = parked.plow.yaw;
    }

    parkedSeeder.visible = attached !== 'seeder';
    if (parkedSeeder.visible) {
      parkedSeeder.position.set(parked.seeder.x, 0.14, parked.seeder.z);
      parkedSeeder.rotation.y = parked.seeder.yaw;
    }

    parkedHarv.visible = attached !== 'harvester';
    if (parkedHarv.visible) {
      parkedHarv.position.set(parked.harvester.x, 0.08, parked.harvester.z);
      parkedHarv.rotation.y = parked.harvester.yaw;
    }
  };

  const dispose = () => {
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
  };

  return {
    mountedGroup,
    parkedGroup,
    updateVisuals,
    dispose,
  };
}
