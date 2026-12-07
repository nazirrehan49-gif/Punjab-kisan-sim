export type LiveryId = 'crimson-shaan' | 'emerald-ghazi' | 'cobalt-indus' | 'sona-gold';
export type CargoId = 'wheat' | 'sugarcane' | 'bricks' | 'empty';
export type CameraPresetId = 'hero' | 'front' | 'engine' | 'trolley' | 'top';

export interface LiveryPalette {
  id: LiveryId;
  name: string;
  subtitle: string;
  hoodHex: string;
  hoodAccentHex: string;
  chassisHex: string;
  rimHex: string;
  canopyTopHex: string;
  trolleyBaseHex: string;
  trolleyTrimHex: string;
  chamakGoldHex: string;
  swatchHex: string;
  emblemTitle: string;
}

export interface CameraPreset {
  id: CameraPresetId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export interface RigPartInfo {
  id: string;
  name: string;
  category: string;
  spec: string;
}

export const RIG_DIMENSIONS = {
  rearTireRadius: 0.82,
  rearTireWidth: 0.46,
  rearAxleX: -0.85,
  rearTrackHalf: 0.88,

  frontTireRadius: 0.46,
  frontTireWidth: 0.26,
  frontAxleX: 1.45,
  frontTrackHalf: 0.78,

  hitchX: -1.78,
  hitchY: 0.54,

  trolleyTireRadius: 0.50,
  trolleyTireWidth: 0.34,
  trolleyFrontAxleX: -5.05,
  trolleyRearAxleX: -6.15,
  trolleyTrackHalf: 0.96,

  trolleyHingeX: -7.22,
  trolleyHingeY: 0.96,
  trolleyRamChassisX: -5.00,
  trolleyRamChassisY: 0.54,
  trolleyRamBedLocalX: 2.75, // relative to hingeX (-7.22 + 2.75 = -4.47)
  trolleyRamBedLocalY: -0.04, // tucked cleanly beneath bedFloor (y=0.96 bottom) at 0% dump
} as const;

export const LIVERY_PRESETS: Record<LiveryId, LiveryPalette> = {
  'crimson-shaan': {
    id: 'crimson-shaan',
    name: 'Shaan-e-Punjab',
    subtitle: 'MF-385 Heavy Heritage Red',
    hoodHex: '#b91c1c',
    hoodAccentHex: '#f59e0b',
    chassisHex: '#27292e',
    rimHex: '#e7dfd1',
    canopyTopHex: '#991b1b',
    trolleyBaseHex: '#155e75',
    trolleyTrimHex: '#fbbf24',
    chamakGoldHex: '#facc15',
    swatchHex: '#b91c1c',
    emblemTitle: 'SHAAN-E-PUNJAB 385',
  },
  'emerald-ghazi': {
    id: 'emerald-ghazi',
    name: 'Ravi Ghazi',
    subtitle: 'Al-Ghazi 640 Emerald',
    hoodHex: '#0f766e',
    hoodAccentHex: '#fb923c',
    chassisHex: '#1f2428',
    rimHex: '#fef3c7',
    canopyTopHex: '#065f46',
    trolleyBaseHex: '#9f1239',
    trolleyTrimHex: '#fde047',
    chamakGoldHex: '#f59e0b',
    swatchHex: '#0f766e',
    emblemTitle: 'RAVI GHAZI 640',
  },
  'cobalt-indus': {
    id: 'cobalt-indus',
    name: 'Indus Royal',
    subtitle: 'Heavy 4WD Mastana Blue',
    hoodHex: '#1d4ed8',
    hoodAccentHex: '#facc15',
    chassisHex: '#1e2026',
    rimHex: '#f1f5f9',
    canopyTopHex: '#1e3a8a',
    trolleyBaseHex: '#047857',
    trolleyTrimHex: '#fb7185',
    chamakGoldHex: '#fbbf24',
    swatchHex: '#1d4ed8',
    emblemTitle: 'INDUS KING 4X4',
  },
  'sona-gold': {
    id: 'sona-gold',
    name: 'Sona Bahawalpur',
    subtitle: 'Harvest Ochre & Brass',
    hoodHex: '#d97706',
    hoodAccentHex: '#dc2626',
    chassisHex: '#252321',
    rimHex: '#fef9c3',
    canopyTopHex: '#92400e',
    trolleyBaseHex: '#1e3a8a',
    trolleyTrimHex: '#fcd34d',
    chamakGoldHex: '#fde047',
    swatchHex: '#d97706',
    emblemTitle: 'SONA CHOLISTAN 85',
  },
};

export const CARGO_LABELS: Record<CargoId, { name: string; weightTons: string }> = {
  wheat: { name: 'Wheat Harvest Sacks', weightTons: '14.2 t' },
  sugarcane: { name: 'Sugarcane Bundles', weightTons: '16.8 t' },
  bricks: { name: 'Bhatta Kiln Bricks', weightTons: '18.5 t' },
  empty: { name: 'Empty Steel Bed', weightTons: '0.0 t' },
};

export const CAMERA_PRESETS: Record<CameraPresetId, CameraPreset> = {
  hero: {
    id: 'hero',
    label: '3/4 Rig',
    position: [5.4, 3.3, 7.6],
    target: [-2.1, 1.35, 0],
  },
  front: {
    id: 'front',
    label: 'Front Crown',
    position: [5.9, 1.85, 2.2],
    target: [0.6, 1.35, 0],
  },
  engine: {
    id: 'engine',
    label: 'Engine & Cab',
    position: [1.6, 2.2, 3.6],
    target: [0.1, 1.35, 0],
  },
  trolley: {
    id: 'trolley',
    label: 'Trolley Art',
    position: [-3.8, 2.4, 5.4],
    target: [-5.1, 1.4, 0],
  },
  top: {
    id: 'top',
    label: 'Top Plan',
    position: [-2.2, 10.2, 2.6],
    target: [-2.2, 0.9, 0],
  },
};

export const RIG_PARTS: Record<string, RigPartInfo> = {
  hood: {
    id: 'hood',
    name: 'Sculpted Steel Bonnet & Grille',
    category: 'Bodywork',
    spec: '85 HP 4-Cyl Diesel Cowling · Hand-Painted Stripes',
  },
  engine: {
    id: 'engine',
    name: '4.4L Heavy Diesel Powertrain',
    category: 'Propulsion',
    spec: '340 Nm Torque · Cast-Iron Block & Radiator Core',
  },
  exhaust: {
    id: 'exhaust',
    name: 'Vertical Chrome Exhaust Stack',
    category: 'Exhaust',
    spec: 'Stainless Muffler · Articulated Rain Flapper Cap',
  },
  canopy: {
    id: 'canopy',
    name: 'Chhatri Sunshade & Taj Crown',
    category: 'Craftsmanship',
    spec: 'Tubular Chrome Frame · Chamak-Patti Foil & Tassels',
  },
  'rear-wheel': {
    id: 'rear-wheel',
    name: '18.4-34 R1 Chevron Drive Wheel',
    category: 'Drivetrain',
    spec: 'Deep Agricultural Lugs · Cast-Iron Ballast Weights',
  },
  'front-wheel': {
    id: 'front-wheel',
    name: '7.50-16 Tri-Rib Steer Assembly',
    category: 'Steering',
    spec: 'Ackermann Linkage · Heavy Drop-Forged Axle',
  },
  bullbar: {
    id: 'bullbar',
    name: 'Heavy Steel Bull-Bar & Paranda',
    category: 'Front Guard',
    spec: 'Reinforced Bumper · Tow Shackle & Tassel Trim',
  },
  trolley: {
    id: 'trolley',
    name: 'Tandem Bogie Truck-Art Trolley',
    category: 'Haulage Bed',
    spec: '18-Ton Rated · Chamak-Patti Steel Side Panels',
  },
  hydraulics: {
    id: 'hydraulics',
    name: '3-Stage Hydraulic Tipping Ram',
    category: 'Hydraulics',
    spec: '2,600 PSI Lift Cylinder · Rear Hinge Pivot',
  },
  cargo: {
    id: 'cargo',
    name: 'Agricultural Payload',
    category: 'Cargo',
    spec: 'Secured Harvest & Haulage Load',
  },
};

export interface DumpKinematics {
  bedAngleRad: number;
  tailgateAngleRad: number;
  ramLength: number;
  ramPitchRad: number;
}

/**
 * Computes exact 2D planar kinematics (X-Y plane) for the rear-hinged dump bed
 * and its telescopic hydraulic cylinder.
 * Note: Hinge is at the rear (-X), bed extends forward (+X) from hinge.
 * Tilting front up (+Y) corresponds to positive rotation around Z in right-handed coords
 * because (+X) rotated by +theta around +Z moves toward (+Y).
 */
export function computeDumpKinematics(dumpPct: number): DumpKinematics {
  const clamped = Math.max(0, Math.min(100, dumpPct));
  const t = clamped / 100;
  const maxAngleRad = (34 * Math.PI) / 180;
  const bedAngleRad = t * maxAngleRad;

  // Rear tailgate swings open proportionally as bed tilts beyond 8%
  const tailgateT = Math.max(0, (t - 0.08) / 0.92);
  const tailgateAngleRad = tailgateT * ((42 * Math.PI) / 180);

  // World position of upper ram pin attached to the rotating bed
  const cosA = Math.cos(bedAngleRad);
  const sinA = Math.sin(bedAngleRad);
  const lx = RIG_DIMENSIONS.trolleyRamBedLocalX;
  const ly = RIG_DIMENSIONS.trolleyRamBedLocalY;

  const upperX = RIG_DIMENSIONS.trolleyHingeX + lx * cosA - ly * sinA;
  const upperY = RIG_DIMENSIONS.trolleyHingeY + lx * sinA + ly * cosA;

  const dx = upperX - RIG_DIMENSIONS.trolleyRamChassisX;
  const dy = upperY - RIG_DIMENSIONS.trolleyRamChassisY;

  const ramLength = Math.hypot(dx, dy);
  const ramPitchRad = Math.atan2(dy, dx);

  return {
    bedAngleRad,
    tailgateAngleRad,
    ramLength,
    ramPitchRad,
  };
}

export interface SteeringAngles {
  leftRad: number;
  rightRad: number;
}

/**
 * Approximates Ackermann front wheel steering angles from a nominal steer input (-30..+30 deg).
 */
export function computeSteeringAngles(steerDeg: number): SteeringAngles {
  const clamped = Math.max(-30, Math.min(30, steerDeg));
  if (Math.abs(clamped) < 0.001) {
    return { leftRad: 0, rightRad: 0 };
  }
  const rad = (clamped * Math.PI) / 180;
  const wheelbase = RIG_DIMENSIONS.frontAxleX - RIG_DIMENSIONS.rearAxleX;
  const halfTrack = RIG_DIMENSIONS.frontTrackHalf;
  const turnRadius = wheelbase / Math.tan(Math.abs(rad));

  const innerRad = Math.atan2(wheelbase, Math.max(0.4, turnRadius - halfTrack));
  const outerRad = Math.atan2(wheelbase, turnRadius + halfTrack);

  // Positive steerDeg turns left (+Z axis rotation around Y is +angle)
  if (clamped > 0) {
    return { leftRad: innerRad, rightRad: outerRad };
  }
  return { leftRad: -outerRad, rightRad: -innerRad };
}

/**
 * Computes wheel angular rotation step for rolling speed.
 */
export function computeWheelRotationStep(
  speedMps: number,
  dt: number,
  tireRadius: number,
): number {
  if (tireRadius <= 0 || dt <= 0) return 0;
  return (speedMps * dt) / tireRadius;
}

const EXPLODED_VECTORS: Record<string, [number, number, number]> = {
  chassis: [0, 0, 0],
  engine: [0, 0.72, 0],
  hood: [0.35, 1.38, 0],
  exhaust: [0, 1.95, -0.35],
  canopy: [-0.25, 2.05, 0],
  bullbar: [1.15, 0, 0],
  'rear-wheel-left': [0, 0, -0.95],
  'rear-wheel-right': [0, 0, 0.95],
  'front-wheel-left': [0, 0, -0.82],
  'front-wheel-right': [0, 0, 0.82],
  'trolley-chassis': [-0.65, 0, 0],
  'trolley-bed': [-0.65, 1.35, 0],
  'trolley-wheels-left': [-0.65, 0, -0.85],
  'trolley-wheels-right': [-0.65, 0, 0.85],
};

export function computeExplodedOffset(
  partKey: string,
  explodePct: number,
): [number, number, number] {
  const t = Math.max(0, Math.min(100, explodePct)) / 100;
  if (t === 0) return [0, 0, 0];
  const vec = EXPLODED_VECTORS[partKey];
  if (!vec) return [0, 0, 0];
  return [vec[0] * t || 0, vec[1] * t || 0, vec[2] * t || 0];
}

export function getRigFocusCenter(includeTrolley: boolean): [number, number, number] {
  return includeTrolley ? [-2.1, 1.35, 0] : [0.35, 1.25, 0];
}
