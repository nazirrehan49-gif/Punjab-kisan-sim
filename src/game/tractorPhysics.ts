import {
  BRIDGE_HALF_WIDTH,
  BRIDGE_Z,
  type BuildingObstacle,
  CANAL_HALF_WIDTH,
  CANAL_X,
  getSurfaceAt,
  type SurfaceType,
  WORLD_HALF_EXTENT,
} from './worldData';

export interface TractorPhysicsState {
  x: number;
  z: number;
  yaw: number; // radians, 0 = facing +X (East toward town)
  speed: number; // m/s signed (positive = forward)
  steerDeg: number; // -30..+30
  trolleyYaw: number; // world heading of articulated trolley
  wheelSpinRad: number;
  durability: number; // 0..100
  surface: SurfaceType;
  hitTrauma: number; // 0..1 decaying impact camera shake
  lastImpactSeverity: number; // 0..1 set on step when collision occurs
  pitchRad: number; // suspension nose squat/dive
  rollRad: number; // suspension cornering body roll
  heaveY: number; // surface bump vertical suspension bounce
}

export interface DriveInput {
  throttle: number; // -1..1 (W=+1, S=-1)
  steerInput: number; // -1..1 (A=+1 left, D=-1 right)
  brake: boolean;
  clutch?: boolean;
  trolleyAttached: boolean;
  cargoMassKg?: number;
  gearMode?: 'reverse' | 'neutral' | 'low' | 'high';
  implementWorking?: boolean;
  outOfFuel?: boolean;
}

export function createInitialPhysicsState(): TractorPhysicsState {
  return {
    x: -18,
    z: 0,
    yaw: 0, // facing East (+X) directly toward the Canal Bridge & Town Chowk!
    speed: 0,
    steerDeg: 0,
    trolleyYaw: 0,
    wheelSpinRad: 0,
    durability: 100,
    surface: 'asphalt',
    hitTrauma: 0,
    lastImpactSeverity: 0,
    pitchRad: 0,
    rollRad: 0,
    heaveY: 0,
  };
}

function normalizeAngle(a: number): number {
  let out = a;
  while (out > Math.PI) out -= Math.PI * 2;
  while (out < -Math.PI) out += Math.PI * 2;
  return out;
}

/**
 * Steps articulated tractor + tandem trolley driving physics in pure TypeScript.
 * Right-handed convention matching Three.js Y-up:
 * For vector (1, 0, 0), rotationY(theta) produces (cos(theta), 0, -sin(theta)).
 */
export function stepTractorPhysics(
  state: TractorPhysicsState,
  input: DriveInput,
  obstacles: BuildingObstacle[],
  dt: number,
): TractorPhysicsState {
  const clampedDt = Math.min(0.05, Math.max(0.001, dt));
  let {
    x,
    z,
    yaw,
    speed,
    steerDeg,
    trolleyYaw,
    wheelSpinRad,
    durability,
    hitTrauma,
    pitchRad,
    rollRad,
  } = state;
  const prevSpeed = speed;

  hitTrauma = Math.max(0, hitTrauma - clampedDt * 2.4);
  let lastImpactSeverity = 0;

  const surface = getSurfaceAt(x, z);
  const gearMode = input.gearMode ?? 'high';
  const isLowGear = gearMode === 'low';
  const cargoMassKg = input.trolleyAttached ? Math.max(0, Math.min(18000, input.cargoMassKg ?? 0)) : 0;
  const massRatio = cargoMassKg / 18000;

  // Surface-specific max speed & drag (Low 4WD gives higher off-road grip & field torque)
  let maxFwdSpeed = isLowGear ? 8.2 : 18.0;
  let rollingDrag = 1.6;
  if (surface === 'dirt') {
    maxFwdSpeed = isLowGear ? 8.0 : 13.8;
    rollingDrag = 2.2;
  } else if (surface === 'field') {
    maxFwdSpeed = isLowGear ? 7.6 : 10.2;
    rollingDrag = isLowGear ? 2.4 : 3.2;
  } else if (surface === 'canal') {
    maxFwdSpeed = 4.2;
    rollingDrag = 7.5;
    durability = Math.max(0, durability - clampedDt * 14);
  }

  if (input.implementWorking) {
    maxFwdSpeed = Math.min(maxFwdSpeed, 6.8);
    rollingDrag += 1.4;
  }

  const maxRevSpeed = -7.0;

  // Steering smoothing
  const targetSteerDeg = input.steerInput * 28;
  const steerAlpha = 1 - Math.exp(-9.5 * clampedDt);
  steerDeg = steerDeg + (targetSteerDeg - steerDeg) * steerAlpha;

  // Acceleration / braking / clutch disengagement + cargo load inertia
  const basePower = input.trolleyAttached ? 12.8 * (1 - massRatio * 0.34) : 16.0;
  const accelPower = isLowGear ? basePower * 1.25 : basePower;
  const reversePower = 8.2 * (1 - massRatio * 0.25);

  const clutchDisengaged = Boolean(input.clutch) || gearMode === 'neutral';
  let activeThrottle = input.outOfFuel || clutchDisengaged ? 0 : input.throttle;
  if (gearMode === 'reverse' && activeThrottle > 0.05) {
    activeThrottle = -activeThrottle;
  }

  if (input.brake) {
    const brakeDecel = 18.0 * (1 - massRatio * 0.28) * clampedDt;
    if (Math.abs(speed) <= brakeDecel) speed = 0;
    else speed -= Math.sign(speed) * brakeDecel;
  } else if (activeThrottle > 0.05) {
    speed += activeThrottle * accelPower * clampedDt;
  } else if (activeThrottle < -0.05) {
    if (speed > 0.5) {
      speed -= 15.0 * (1 - massRatio * 0.25) * clampedDt; // service brake before reversing
    } else {
      speed += activeThrottle * reversePower * clampedDt;
    }
  } else {
    const drag = rollingDrag * clampedDt;
    if (Math.abs(speed) <= drag) speed = 0;
    else speed -= Math.sign(speed) * drag;
  }

  speed = Math.max(maxRevSpeed, Math.min(maxFwdSpeed, speed));

  // Bicycle-model turning rate (wheelbase = 2.30m)
  const steerRad = (steerDeg * Math.PI) / 180;
  const wheelbase = 2.3;
  if (Math.abs(speed) > 0.05) {
    const turnRate = (speed / wheelbase) * Math.tan(steerRad);
    yaw = normalizeAngle(yaw + turnRate * clampedDt);
  }

  // Forward step (+X at yaw=0; forward = (cos(yaw), -sin(yaw)))
  const vx = Math.cos(yaw) * speed;
  const vz = -Math.sin(yaw) * speed;
  x += vx * clampedDt;
  z += vz * clampedDt;

  // World perimeter clamp
  const bound = WORLD_HALF_EXTENT - 2.5;
  if (x > bound) {
    x = bound;
    speed *= -0.25;
  } else if (x < -bound) {
    x = -bound;
    speed *= -0.25;
  }
  if (z > bound) {
    z = bound;
    speed *= -0.25;
  } else if (z < -bound) {
    z = -bound;
    speed *= -0.25;
  }

  // Bridge parapet rails (prevent accidentally sliding off bridge sides if aligned on bridge)
  if (Math.abs(x - CANAL_X) < CANAL_HALF_WIDTH && Math.abs(z - BRIDGE_Z) <= BRIDGE_HALF_WIDTH) {
    const railLimit = BRIDGE_HALF_WIDTH - 1.15;
    if (z > railLimit) {
      z = railLimit;
      speed *= 0.85;
    } else if (z < -railLimit) {
      z = -railLimit;
      speed *= 0.85;
    }
  }

  // Building AABB collision vs tractor bounding circle (radius 1.45m)
  const tractorRadius = 1.45;
  for (let i = 0; i < obstacles.length; i++) {
    const b = obstacles[i];
    const minX = b.x - b.halfW;
    const maxX = b.x + b.halfW;
    const minZ = b.z - b.halfD;
    const maxZ = b.z + b.halfD;

    const closestX = Math.max(minX, Math.min(x, maxX));
    const closestZ = Math.max(minZ, Math.min(z, maxZ));
    const dx = x - closestX;
    const dz = z - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < tractorRadius * tractorRadius) {
      const dist = Math.sqrt(distSq);
      let nx = 0;
      let nz = 0;
      let overlap = 0;
      if (dist > 0.0001) {
        nx = dx / dist;
        nz = dz / dist;
        overlap = tractorRadius - dist;
      } else {
        const penLeft = x - minX;
        const penRight = maxX - x;
        const penTop = z - minZ;
        const penBot = maxZ - z;
        const minPen = Math.min(penLeft, penRight, penTop, penBot);
        if (minPen === penLeft) {
          nx = -1;
          nz = 0;
        } else if (minPen === penRight) {
          nx = 1;
          nz = 0;
        } else if (minPen === penTop) {
          nx = 0;
          nz = -1;
        } else {
          nx = 0;
          nz = 1;
        }
        overlap = tractorRadius + minPen;
      }
      x += nx * overlap;
      z += nz * overlap;

      const impactSpeed = Math.abs(speed);
      if (impactSpeed > 2.2) {
        const sev = Math.min(1, (impactSpeed - 2.0) / 12.0);
        lastImpactSeverity = Math.max(lastImpactSeverity, sev);
        hitTrauma = Math.min(1, hitTrauma + sev * 0.85);
        durability = Math.max(0, durability - sev * 14);
      }
      speed *= 0.25;
    }
  }

  // Articulated trailer following kinematics
  if (input.trolleyAttached) {
    const tongueLen = 3.55;
    const angleDiff = normalizeAngle(yaw - trolleyYaw);
    const trolleyTurnRate = (speed / tongueLen) * Math.sin(angleDiff);
    trolleyYaw = normalizeAngle(trolleyYaw + trolleyTurnRate * clampedDt);

    // Clamp articulation angle to +/- 68 deg to prevent jackknife clipping
    const maxArticulation = (68 * Math.PI) / 180;
    const clampedDiff = Math.max(
      -maxArticulation,
      Math.min(maxArticulation, normalizeAngle(yaw - trolleyYaw)),
    );
    trolleyYaw = normalizeAngle(yaw - clampedDiff);
  } else {
    trolleyYaw = yaw;
  }

  // Wheel rotation integrated by rear tire radius (0.82m)
  wheelSpinRad += (speed * clampedDt) / 0.82;

  // Suspension weight transfer pitch (nose lifts on accel, dives on brake), cornering roll, and surface heave
  const longAccel = (speed - prevSpeed) / clampedDt;
  const targetPitch = Math.max(-0.075, Math.min(0.055, longAccel * 0.0045));
  const targetRoll = Math.max(
    -0.068,
    Math.min(0.068, speed * Math.sin(steerRad) * 0.009),
  );
  const suspAlpha = 1 - Math.exp(-10.5 * clampedDt);
  pitchRad += (targetPitch - pitchRad) * suspAlpha;
  rollRad += (targetRoll - rollRad) * suspAlpha;

  const bumpAmp = surface === 'field' ? 0.018 : surface === 'dirt' ? 0.009 : 0.002;
  const heaveY =
    Math.abs(speed) > 0.3
      ? Math.sin(wheelSpinRad * 2.4) * bumpAmp * Math.min(1, Math.abs(speed) / 4.5)
      : 0;

  return {
    x,
    z,
    yaw,
    speed,
    steerDeg,
    trolleyYaw,
    wheelSpinRad,
    durability,
    surface,
    hitTrauma,
    lastImpactSeverity,
    pitchRad,
    rollRad,
    heaveY,
  };
}
