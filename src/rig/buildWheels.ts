import * as THREE from 'three';

export interface WheelMaterials {
  rubber: THREE.MeshStandardMaterial;
  rim: THREE.MeshStandardMaterial;
  ballast: THREE.MeshStandardMaterial;
  chrome: THREE.MeshStandardMaterial;
  darkSteel: THREE.MeshStandardMaterial;
}

/**
 * Builds an authentic Pakistani R1 heavy agricultural rear drive wheel
 * with toroidal carcass, 20 pairs of diagonal chevron lugs, deep-dished rim,
 * cast-iron ballast weights, and planetary hub bolts.
 */
export function createRearTractorWheel(
  radius: number,
  width: number,
  isLeft: boolean,
  mats: WheelMaterials,
): THREE.Group {
  const wheel = new THREE.Group();
  wheel.userData.partId = 'rear-wheel';

  const outerR = radius - 0.035; // leave room for proud R1 chevron lugs
  const rimR = radius * 0.54;
  const halfW = width * 0.5;

  // Sculpted tire carcass profile via LatheGeometry (lathe axis is Y, rotated to Z)
  const profile: THREE.Vector2[] = [
    new THREE.Vector2(rimR - 0.02, -halfW * 0.84),
    new THREE.Vector2(rimR + 0.08, -halfW * 0.98),
    new THREE.Vector2(outerR - 0.05, -halfW * 0.92),
    new THREE.Vector2(outerR, -halfW * 0.68),
    new THREE.Vector2(outerR, halfW * 0.68),
    new THREE.Vector2(outerR - 0.05, halfW * 0.92),
    new THREE.Vector2(rimR + 0.08, halfW * 0.98),
    new THREE.Vector2(rimR - 0.02, halfW * 0.84),
  ];
  const tireGeo = new THREE.LatheGeometry(profile, 32);
  tireGeo.rotateX(Math.PI / 2);
  const tireMesh = new THREE.Mesh(tireGeo, mats.rubber);
  tireMesh.castShadow = true;
  tireMesh.receiveShadow = true;
  tireMesh.userData.partId = 'rear-wheel';
  wheel.add(tireMesh);

  // R1 Chevron Tread Lugs (18 pairs = 36 angled lugs around circumference)
  const lugCount = 18;
  const lugGeo = new THREE.BoxGeometry(0.085, 0.055, width * 0.44);
  const lugInstanced = new THREE.InstancedMesh(lugGeo, mats.rubber, lugCount * 2);
  lugInstanced.castShadow = true;
  lugInstanced.receiveShadow = true;
  lugInstanced.userData.partId = 'rear-wheel';

  const dummy = new THREE.Object3D();
  const zSideOffset = width * 0.21;
  for (let i = 0; i < lugCount; i++) {
    const thetaA = (i / lugCount) * Math.PI * 2;
    const thetaB = thetaA + Math.PI / lugCount;

    // Left-half chevron
    dummy.position.set(
      Math.cos(thetaA) * (outerR + 0.012),
      Math.sin(thetaA) * (outerR + 0.012),
      -zSideOffset,
    );
    dummy.rotation.set(0, 0, thetaA + Math.PI / 2);
    dummy.rotateY(0.42);
    dummy.updateMatrix();
    lugInstanced.setMatrixAt(i * 2, dummy.matrix);

    // Right-half staggered chevron
    dummy.position.set(
      Math.cos(thetaB) * (outerR + 0.012),
      Math.sin(thetaB) * (outerR + 0.012),
      zSideOffset,
    );
    dummy.rotation.set(0, 0, thetaB + Math.PI / 2);
    dummy.rotateY(-0.42);
    dummy.updateMatrix();
    lugInstanced.setMatrixAt(i * 2 + 1, dummy.matrix);
  }
  lugInstanced.instanceMatrix.needsUpdate = true;
  lugInstanced.computeBoundingSphere();
  wheel.add(lugInstanced);

  // Deep-dished painted steel rim
  const rimProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.08, -halfW * 0.26),
    new THREE.Vector2(rimR * 0.64, -halfW * 0.26),
    new THREE.Vector2(rimR * 0.94, -halfW * 0.78),
    new THREE.Vector2(rimR, -halfW * 0.84),
    new THREE.Vector2(rimR, halfW * 0.84),
    new THREE.Vector2(rimR * 0.94, halfW * 0.78),
    new THREE.Vector2(rimR * 0.64, halfW * 0.26),
    new THREE.Vector2(0.08, halfW * 0.26),
  ];
  const rimGeo = new THREE.LatheGeometry(rimProfile, 28);
  rimGeo.rotateX(Math.PI / 2);
  const rimMesh = new THREE.Mesh(rimGeo, mats.rim);
  rimMesh.castShadow = true;
  rimMesh.receiveShadow = true;
  rimMesh.userData.partId = 'rear-wheel';
  wheel.add(rimMesh);

  // Outer side faces +Z on right wheel, -Z on left wheel
  const outerSign = isLeft ? -1 : 1;

  // Heavy Pakistani cast-iron wheel ballast weight ring
  const weightGeo = new THREE.CylinderGeometry(rimR * 0.66, rimR * 0.70, 0.11, 24);
  weightGeo.rotateX(Math.PI / 2);
  const weightMesh = new THREE.Mesh(weightGeo, mats.ballast);
  weightMesh.position.z = outerSign * (halfW * 0.42);
  weightMesh.castShadow = true;
  weightMesh.userData.partId = 'rear-wheel';
  wheel.add(weightMesh);

  // Central planetary hub & 8 wheel lug nuts
  const hubGeo = new THREE.CylinderGeometry(0.14, 0.16, 0.16, 18);
  hubGeo.rotateX(Math.PI / 2);
  const hubMesh = new THREE.Mesh(hubGeo, mats.darkSteel);
  hubMesh.position.z = outerSign * (halfW * 0.48);
  hubMesh.userData.partId = 'rear-wheel';
  wheel.add(hubMesh);

  const boltGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.06, 6);
  boltGeo.rotateX(Math.PI / 2);
  for (let b = 0; b < 8; b++) {
    const a = (b / 8) * Math.PI * 2;
    const bolt = new THREE.Mesh(boltGeo, mats.chrome);
    bolt.position.set(
      Math.cos(a) * (rimR * 0.45),
      Math.sin(a) * (rimR * 0.45),
      outerSign * (halfW * 0.50),
    );
    wheel.add(bolt);
  }

  return wheel;
}

/**
 * Builds a tri-rib agricultural front steer wheel.
 */
export function createFrontSteerWheel(
  radius: number,
  width: number,
  isLeft: boolean,
  mats: WheelMaterials,
): THREE.Group {
  const wheel = new THREE.Group();
  wheel.userData.partId = 'front-wheel';

  const rimR = radius * 0.55;
  const halfW = width * 0.5;

  const profile: THREE.Vector2[] = [
    new THREE.Vector2(rimR - 0.01, -halfW * 0.85),
    new THREE.Vector2(rimR + 0.05, -halfW),
    new THREE.Vector2(radius - 0.03, -halfW * 0.85),
    new THREE.Vector2(radius - 0.01, -halfW * 0.35),
    new THREE.Vector2(radius + 0.015, 0), // central steering rib
    new THREE.Vector2(radius - 0.01, halfW * 0.35),
    new THREE.Vector2(radius - 0.03, halfW * 0.85),
    new THREE.Vector2(rimR + 0.05, halfW),
    new THREE.Vector2(rimR - 0.01, halfW * 0.85),
  ];
  const tireGeo = new THREE.LatheGeometry(profile, 28);
  tireGeo.rotateX(Math.PI / 2);
  const tireMesh = new THREE.Mesh(tireGeo, mats.rubber);
  tireMesh.castShadow = true;
  tireMesh.receiveShadow = true;
  tireMesh.userData.partId = 'front-wheel';
  wheel.add(tireMesh);

  // Side steering ribs
  const ribGeo = new THREE.TorusGeometry(radius - 0.012, 0.018, 8, 28);
  const ribL = new THREE.Mesh(ribGeo, mats.rubber);
  ribL.position.z = -halfW * 0.48;
  const ribR = new THREE.Mesh(ribGeo, mats.rubber);
  ribR.position.z = halfW * 0.48;
  wheel.add(ribL, ribR);

  // Dished steel rim
  const rimGeo = new THREE.CylinderGeometry(rimR, rimR, width * 0.82, 24);
  rimGeo.rotateX(Math.PI / 2);
  const rimMesh = new THREE.Mesh(rimGeo, mats.rim);
  rimMesh.castShadow = true;
  rimMesh.userData.partId = 'front-wheel';
  wheel.add(rimMesh);

  const outerSign = isLeft ? -1 : 1;
  const hubGeo = new THREE.CylinderGeometry(0.11, 0.125, 0.14, 16);
  hubGeo.rotateX(Math.PI / 2);
  const hubMesh = new THREE.Mesh(hubGeo, mats.darkSteel);
  hubMesh.position.z = outerSign * (halfW * 0.72);
  wheel.add(hubMesh);

  const boltGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.05, 6);
  boltGeo.rotateX(Math.PI / 2);
  for (let b = 0; b < 6; b++) {
    const a = (b / 6) * Math.PI * 2;
    const bolt = new THREE.Mesh(boltGeo, mats.chrome);
    bolt.position.set(
      Math.cos(a) * (rimR * 0.62),
      Math.sin(a) * (rimR * 0.62),
      outerSign * (halfW * 0.84),
    );
    wheel.add(bolt);
  }

  return wheel;
}

/**
 * Builds a heavy tandem trolley flotation wheel.
 */
export function createTrolleyWheel(
  radius: number,
  width: number,
  isLeft: boolean,
  mats: WheelMaterials,
): THREE.Group {
  const wheel = new THREE.Group();
  wheel.userData.partId = 'trolley';

  const rimR = radius * 0.52;
  const halfW = width * 0.5;

  const profile: THREE.Vector2[] = [
    new THREE.Vector2(rimR, -halfW * 0.88),
    new THREE.Vector2(rimR + 0.06, -halfW),
    new THREE.Vector2(radius - 0.01, -halfW * 0.88),
    new THREE.Vector2(radius, 0),
    new THREE.Vector2(radius - 0.01, halfW * 0.88),
    new THREE.Vector2(rimR + 0.06, halfW),
    new THREE.Vector2(rimR, halfW * 0.88),
  ];
  const tireGeo = new THREE.LatheGeometry(profile, 28);
  tireGeo.rotateX(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, mats.rubber);
  tire.castShadow = true;
  tire.receiveShadow = true;
  tire.userData.partId = 'trolley';
  wheel.add(tire);

  // Heavy cross-rib blocks for visual rotation clarity
  const treadCount = 16;
  const blockGeo = new THREE.BoxGeometry(0.05, 0.026, width * 0.78);
  const blockInst = new THREE.InstancedMesh(blockGeo, mats.rubber, treadCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < treadCount; i++) {
    const a = (i / treadCount) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * (radius - 0.005), Math.sin(a) * (radius - 0.005), 0);
    dummy.rotation.set(0, 0, a + Math.PI / 2);
    dummy.updateMatrix();
    blockInst.setMatrixAt(i, dummy.matrix);
  }
  blockInst.instanceMatrix.needsUpdate = true;
  blockInst.computeBoundingSphere();
  wheel.add(blockInst);

  const rimGeo = new THREE.CylinderGeometry(rimR, rimR, width * 0.84, 22);
  rimGeo.rotateX(Math.PI / 2);
  const rim = new THREE.Mesh(rimGeo, mats.rim);
  rim.castShadow = true;
  rim.userData.partId = 'trolley';
  wheel.add(rim);

  const outerSign = isLeft ? -1 : 1;
  const hubGeo = new THREE.CylinderGeometry(0.11, 0.13, 0.14, 16);
  hubGeo.rotateX(Math.PI / 2);
  const hub = new THREE.Mesh(hubGeo, mats.darkSteel);
  hub.position.z = outerSign * (halfW * 0.76);
  wheel.add(hub);

  return wheel;
}
