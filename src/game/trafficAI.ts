import * as THREE from 'three';

export interface TrafficAgent {
  mesh: THREE.Group;
  kind: 'rickshaw' | 'truck';
  waypoints: [number, number][];
  wpIndex: number;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  radius: number;
}

export interface TrafficSystemHandle {
  group: THREE.Group;
  update: (
    dt: number,
    playerX: number,
    playerZ: number,
  ) => { hitPlayer: boolean; pushX: number; pushZ: number };
  reset: () => void;
  dispose: () => void;
}

function buildRickshawMesh(
  bodyColor: number,
  disposableGeos: THREE.BufferGeometry[],
  disposableMats: THREE.Material[],
): THREE.Group {
  const g = new THREE.Group();
  const trackG = <T extends THREE.BufferGeometry>(geo: T): T => {
    disposableGeos.push(geo);
    return geo;
  };
  const trackM = <T extends THREE.Material>(m: T): T => {
    disposableMats.push(m);
    return m;
  };

  const bodyMat = trackM(
    new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.38, metalness: 0.25 }),
  );
  const canopyMat = trackM(
    new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.72 }),
  );
  const tireMat = trackM(new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 }));

  const chassis = new THREE.Mesh(trackG(new THREE.BoxGeometry(2.1, 0.72, 1.18)), bodyMat);
  chassis.position.y = 0.62;
  chassis.castShadow = true;

  const canopy = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.75, 0.85, 1.15)), canopyMat);
  canopy.position.set(-0.15, 1.38, 0);
  canopy.castShadow = true;

  const wheelGeo = trackG(new THREE.CylinderGeometry(0.26, 0.26, 0.16, 12));
  wheelGeo.rotateX(Math.PI / 2);
  [
    [0.85, 0.26, 0],
    [-0.72, 0.26, -0.54],
    [-0.72, 0.26, 0.54],
  ].forEach(([wx, wy, wz]) => {
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.position.set(wx, wy, wz);
    g.add(w);
  });

  g.add(chassis, canopy);
  return g;
}

function buildBedfordTruckMesh(
  cabColor: number,
  disposableGeos: THREE.BufferGeometry[],
  disposableMats: THREE.Material[],
): THREE.Group {
  const g = new THREE.Group();
  const trackG = <T extends THREE.BufferGeometry>(geo: T): T => {
    disposableGeos.push(geo);
    return geo;
  };
  const trackM = <T extends THREE.Material>(m: T): T => {
    disposableMats.push(m);
    return m;
  };

  const cabMat = trackM(
    new THREE.MeshPhysicalMaterial({
      color: cabColor,
      roughness: 0.28,
      metalness: 0.3,
      clearcoat: 0.7,
    }),
  );
  const cargoMat = trackM(
    new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.55, metalness: 0.2 }),
  );
  const crownMat = trackM(
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3, metalness: 0.75 }),
  );
  const tireMat = trackM(new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 }));

  const nose = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.2, 1.1, 1.85)), cabMat);
  nose.position.set(2.1, 1.0, 0);
  nose.castShadow = true;

  const cab = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.3, 1.75, 2.0)), cabMat);
  cab.position.set(1.1, 1.35, 0);
  cab.castShadow = true;

  const taj = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.45, 0.55, 2.05)), crownMat);
  taj.position.set(1.15, 2.48, 0);

  const cargo = new THREE.Mesh(trackG(new THREE.BoxGeometry(3.8, 1.8, 2.1)), cargoMat);
  cargo.position.set(-1.55, 1.48, 0);
  cargo.castShadow = true;

  const wheelGeo = trackG(new THREE.CylinderGeometry(0.45, 0.45, 0.28, 14));
  wheelGeo.rotateX(Math.PI / 2);
  [
    [1.6, 0.45, -0.95],
    [1.6, 0.45, 0.95],
    [-2.0, 0.45, -0.95],
    [-2.0, 0.45, 0.95],
  ].forEach(([wx, wy, wz]) => {
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.position.set(wx, wy, wz);
    g.add(w);
  });

  g.add(nose, cab, taj, cargo);
  return g;
}

export function buildTownTraffic(): TrafficSystemHandle {
  const group = new THREE.Group();
  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];

  const agents: TrafficAgent[] = [
    {
      kind: 'rickshaw',
      mesh: buildRickshawMesh(0x059669, disposableGeos, disposableMats),
      waypoints: [
        [24, -22],
        [46, -22],
        [46, 22],
        [24, 22],
      ],
      wpIndex: 1,
      x: 24,
      z: -22,
      yaw: 0,
      speed: 5.2,
      radius: 1.25,
    },
    {
      kind: 'rickshaw',
      mesh: buildRickshawMesh(0x0284c7, disposableGeos, disposableMats),
      waypoints: [
        [46, 22],
        [24, 22],
        [24, -22],
        [46, -22],
      ],
      wpIndex: 1,
      x: 46,
      z: 22,
      yaw: Math.PI,
      speed: 5.5,
      radius: 1.25,
    },
    {
      kind: 'truck',
      mesh: buildBedfordTruckMesh(0x1d4ed8, disposableGeos, disposableMats),
      waypoints: [
        [-44, -18],
        [-20, -18],
        [-20, 22],
        [-44, 22],
      ],
      wpIndex: 1,
      x: -44,
      z: -18,
      yaw: 0,
      speed: 4.4,
      radius: 1.9,
    },
  ];

  agents.forEach((a) => {
    a.mesh.position.set(a.x, 0, a.z);
    group.add(a.mesh);
  });

  const reset = () => {
    agents.forEach((a) => {
      a.x = a.waypoints[0][0];
      a.z = a.waypoints[0][1];
      a.wpIndex = 1;
      a.mesh.position.set(a.x, 0, a.z);
    });
  };

  const update = (dt: number, playerX: number, playerZ: number) => {
    let hitPlayer = false;
    let pushX = 0;
    let pushZ = 0;

    for (let i = 0; i < agents.length; i++) {
      const a = agents[i];
      const target = a.waypoints[a.wpIndex];
      const dx = target[0] - a.x;
      const dz = target[1] - a.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 1.2) {
        a.wpIndex = (a.wpIndex + 1) % a.waypoints.length;
      } else {
        const desiredYaw = Math.atan2(-dz, dx);
        a.yaw = desiredYaw;

        // Pause politely if player tractor is directly in front
        const toPlayerX = playerX - a.x;
        const toPlayerZ = playerZ - a.z;
        const playerDist = Math.hypot(toPlayerX, toPlayerZ);
        const speedFactor = playerDist < a.radius + 3.2 ? 0.15 : 1.0;

        a.x += (dx / dist) * a.speed * speedFactor * dt;
        a.z += (dz / dist) * a.speed * speedFactor * dt;

        if (playerDist < a.radius + 1.45 && playerDist > 0.001) {
          hitPlayer = true;
          const overlap = a.radius + 1.45 - playerDist;
          pushX += (toPlayerX / playerDist) * overlap;
          pushZ += (toPlayerZ / playerDist) * overlap;
        }
      }

      a.mesh.position.set(a.x, 0, a.z);
      a.mesh.rotation.y = a.yaw;
    }

    return { hitPlayer, pushX, pushZ };
  };

  const dispose = () => {
    disposableGeos.forEach((g) => g.dispose());
    disposableMats.forEach((m) => m.dispose());
  };

  return { group, update, reset, dispose };
}
