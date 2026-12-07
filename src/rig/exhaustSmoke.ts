import * as THREE from 'three';

export interface SmokePuff {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotZ: number;
  spinSpeed: number;
  baseScale: number;
  darkness: number; // 0 = light idle wisp, 1 = dense dark diesel load soot
  life: number;
  maxLife: number;
}

export interface SilencerSmokeSystem {
  update: (params: {
    dt: number;
    engineRunning: boolean;
    throttleLoad: number; // 0..1
    tipWorldPos: THREE.Vector3;
    tractorFwdX: number;
    tractorFwdZ: number;
    tractorSpeed: number;
    cameraQuat: THREE.Quaternion;
  }) => void;
  reset: () => void;
  dispose: () => void;
}

const SMOKE_CAP = 88;

function createSoftSmokePuffTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);

  // Overlapping soft multi-lobe radial gradients so each billboard reads as organic curling smoke
  const lobes: [number, number, number, number][] = [
    [64, 64, 52, 0.72],
    [48, 56, 36, 0.55],
    [78, 58, 34, 0.52],
    [60, 78, 36, 0.50],
    [68, 46, 32, 0.46],
  ];
  for (const [cx, cy, r, alpha] of lobes) {
    const grad = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
    grad.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
    grad.addColorStop(0.45, `rgba(245, 248, 252, ${alpha * 0.62})`);
    grad.addColorStop(0.8, `rgba(230, 236, 242, ${alpha * 0.18})`);
    grad.addColorStop(1, 'rgba(220, 228, 236, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createSilencerSmokeSystem(scene: THREE.Scene): SilencerSmokeSystem {
  const puffTex = createSoftSmokePuffTexture();
  const geo = new THREE.PlaneGeometry(0.76, 0.76);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    map: puffTex,
    transparent: true,
    opacity: 0.76,
    depthWrite: false,
  });

  const inst = new THREE.InstancedMesh(geo, mat, SMOKE_CAP);
  inst.frustumCulled = false;
  inst.renderOrder = 4;

  const pool: SmokePuff[] = Array.from({ length: SMOKE_CAP }, () => ({
    x: 0,
    y: -20,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    rotZ: 0,
    spinSpeed: 0.8,
    baseScale: 0.5,
    darkness: 0.3,
    life: 0,
    maxLife: 1.0,
  }));

  let cursor = 0;
  let emitAccum = 0;
  let seq = 0;

  const dummy = new THREE.Object3D();
  const spinQuat = new THREE.Quaternion();
  const zAxis = new THREE.Vector3(0, 0, 1);
  const sootColor = new THREE.Color(0x14171c);
  const idleColor = new THREE.Color(0x5b636e);
  const fadeColor = new THREE.Color(0xb8c2ce);
  const workColor = new THREE.Color();

  const clearInstances = () => {
    for (let i = 0; i < SMOKE_CAP; i++) {
      pool[i].life = 0;
      dummy.position.set(0, -20, 0);
      dummy.scale.setScalar(0.001);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
      inst.setColorAt(i, idleColor);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  };

  clearInstances();
  scene.add(inst);

  const update: SilencerSmokeSystem['update'] = ({
    dt,
    engineRunning,
    throttleLoad,
    tipWorldPos,
    tractorFwdX,
    tractorFwdZ,
    tractorSpeed,
    cameraQuat,
  }) => {
    const load = Math.max(0, Math.min(1, throttleLoad));

    if (engineRunning) {
      if (emitAccum === 0) emitAccum = 1.0;
      const rate = 13.0 + load * 30.0;
      emitAccum += dt * rate;
      while (emitAccum >= 1) {
        emitAccum -= 1;
        const p = pool[cursor];
        cursor = (cursor + 1) % SMOKE_CAP;
        seq += 1;

        const j1 = Math.sin(seq * 12.9898) * 0.5;
        const j2 = Math.cos(seq * 78.233) * 0.5;

        p.x = tipWorldPos.x + j1 * 0.05;
        p.y = tipWorldPos.y + 0.06;
        p.z = tipWorldPos.z + j2 * 0.05;

        // Upward exhaust blast + natural slipstream trail opposite tractor forward vector
        const trail = tractorSpeed * 0.36;
        p.vx = -tractorFwdX * (0.45 + trail) + j1 * 0.42;
        p.vy = 1.85 + load * 2.2 + Math.abs(j2) * 0.5;
        p.vz = -tractorFwdZ * (0.45 + trail) + j2 * 0.42;
        p.rotZ = seq * 0.9;
        p.spinSpeed = (seq % 2 === 0 ? 1 : -1) * (0.8 + Math.abs(j1) * 1.4);
        p.baseScale = 0.54 + load * 0.50;
        p.darkness = Math.min(1, 0.30 + load * 0.70);
        p.maxLife = 1.15 + load * 0.65;
        p.life = p.maxLife;
      }
    }

    for (let i = 0; i < SMOKE_CAP; i++) {
      const p = pool[i];
      if (p.life > 0) {
        p.life -= dt;
        const ageFrac = 1 - Math.max(0, p.life / p.maxLife);

        p.vx *= Math.exp(-1.55 * dt);
        p.vz *= Math.exp(-1.55 * dt);
        p.vy = Math.max(0.55, p.vy * Math.exp(-1.05 * dt));

        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.rotZ += p.spinSpeed * dt;

        // Billowing expansion followed by smooth taper out near end of life
        const expand = 0.62 + ageFrac * 2.05;
        const endTaper = ageFrac > 0.68 ? Math.max(0.01, (1 - ageFrac) / 0.32) : 1;
        const sc = p.baseScale * expand * endTaper;

        dummy.position.set(p.x, p.y, p.z);
        spinQuat.setFromAxisAngle(zAxis, p.rotZ);
        dummy.quaternion.copy(cameraQuat).multiply(spinQuat);
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);

        workColor.copy(idleColor).lerp(sootColor, p.darkness);
        workColor.lerp(fadeColor, Math.pow(ageFrac, 1.35) * 0.82);
        inst.setColorAt(i, workColor);
      } else {
        dummy.position.set(0, -20, 0);
        dummy.scale.setScalar(0.001);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
    }

    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  };

  const reset = () => {
    emitAccum = 0;
    clearInstances();
  };

  const dispose = () => {
    scene.remove(inst);
    geo.dispose();
    mat.dispose();
    puffTex.dispose();
  };

  return { update, reset, dispose };
}
