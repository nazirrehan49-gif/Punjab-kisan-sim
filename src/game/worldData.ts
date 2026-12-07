import type { CargoId } from '../rig/rigConfig';

export interface WorldZone {
  id: string;
  name: string;
  x: number;
  z: number;
  radius: number;
  kind: 'pickup' | 'dropoff';
  cargo: CargoId;
}

export interface BuildingObstacle {
  id: string;
  label: string;
  x: number;
  z: number;
  halfW: number; // X half-extent
  halfD: number; // Z half-extent
  height: number;
  style: 'haveli' | 'masjid' | 'kiln' | 'shop' | 'mandi' | 'clocktower' | 'shed';
  signText?: string;
  accentHex?: string;
}

export interface HaulContract {
  id: number;
  title: string;
  cargo: CargoId;
  pickupZoneId: string;
  dropoffZoneId: string;
  rewardPkr: number;
}

export const WORLD_HALF_EXTENT = 74;

export const CANAL_X = 0;
export const CANAL_HALF_WIDTH = 4.5;
export const BRIDGE_Z = 0;
export const BRIDGE_HALF_WIDTH = 5.2;

export const WORLD_ZONES: Record<string, WorldZone> = {
  village_fields: {
    id: 'village_fields',
    name: 'Kisan Wheat Fields',
    x: -44,
    z: 22,
    radius: 5.5,
    kind: 'pickup',
    cargo: 'wheat',
  },
  bhatta_kiln: {
    id: 'bhatta_kiln',
    name: 'Bhatta Brick Kiln',
    x: -20,
    z: 36,
    radius: 5.5,
    kind: 'pickup',
    cargo: 'bricks',
  },
  haveli_yard: {
    id: 'haveli_yard',
    name: 'Chaudhary Haveli',
    x: -44,
    z: -16,
    radius: 5.5,
    kind: 'pickup',
    cargo: 'sugarcane',
  },
  ghalla_mandi: {
    id: 'ghalla_mandi',
    name: 'Ghalla Grain Mandi',
    x: 48,
    z: -22,
    radius: 6.0,
    kind: 'dropoff',
    cargo: 'wheat',
  },
  town_depot: {
    id: 'town_depot',
    name: 'Chowk Hardware Depot',
    x: 46,
    z: 24,
    radius: 6.0,
    kind: 'dropoff',
    cargo: 'bricks',
  },
  sugar_mill: {
    id: 'sugar_mill',
    name: 'Punjab Sugar Mill',
    x: 58,
    z: 0,
    radius: 6.0,
    kind: 'dropoff',
    cargo: 'sugarcane',
  },
};

export const HAUL_CONTRACTS: HaulContract[] = [
  {
    id: 1,
    title: 'Golden Wheat Harvest',
    cargo: 'wheat',
    pickupZoneId: 'village_fields',
    dropoffZoneId: 'ghalla_mandi',
    rewardPkr: 15000,
  },
  {
    id: 2,
    title: 'Bhatta Kiln Bricks',
    cargo: 'bricks',
    pickupZoneId: 'bhatta_kiln',
    dropoffZoneId: 'town_depot',
    rewardPkr: 18500,
  },
  {
    id: 3,
    title: 'Chaudhary Sugarcane',
    cargo: 'sugarcane',
    pickupZoneId: 'haveli_yard',
    dropoffZoneId: 'sugar_mill',
    rewardPkr: 22000,
  },
];

export const WORLD_BUILDINGS: BuildingObstacle[] = [
  // --- Village West of Canal (x < -8) ---
  {
    id: 'village_masjid',
    label: 'Jamia Masjid',
    x: -24,
    z: -24,
    halfW: 5.5,
    halfD: 5.0,
    height: 5.2,
    style: 'masjid',
  },
  {
    id: 'chaudhary_haveli',
    label: 'Chaudhary Haveli',
    x: -56,
    z: -28,
    halfW: 7.5,
    halfD: 6.5,
    height: 4.8,
    style: 'haveli',
  },
  {
    id: 'bhatta_kiln_mound',
    label: 'Brick Kiln',
    x: -20,
    z: 50,
    halfW: 6.5,
    halfD: 5.0,
    height: 3.6,
    style: 'kiln',
  },
  {
    id: 'village_hut_1',
    label: 'Kisan Mud House',
    x: -36,
    z: -42,
    halfW: 4.2,
    halfD: 3.6,
    height: 3.4,
    style: 'shed',
  },
  {
    id: 'village_hut_2',
    label: 'Tubewell Pump House',
    x: -58,
    z: 36,
    halfW: 3.2,
    halfD: 3.2,
    height: 3.2,
    style: 'shed',
  },

  // --- Market Town / Qasba East of Canal (x > 10) ---
  {
    id: 'ghanta_ghar',
    label: 'Chowk Clock Tower',
    x: 34,
    z: 0,
    halfW: 2.3,
    halfD: 2.3,
    height: 13.5,
    style: 'clocktower',
  },
  {
    id: 'bazaar_dhaba',
    label: 'Bismillah Chai Dhaba',
    x: 24,
    z: -16,
    halfW: 5.0,
    halfD: 3.8,
    height: 4.4,
    style: 'shop',
    signText: 'BISMILLAH CHAI DHABA',
    accentHex: '#b45309',
  },
  {
    id: 'bazaar_auto',
    label: 'Mughal Tractor Workshop',
    x: 24,
    z: 16,
    halfW: 5.2,
    halfD: 3.8,
    height: 4.6,
    style: 'shop',
    signText: 'MUGHAL TRACTOR PARTS',
    accentHex: '#0f766e',
  },
  {
    id: 'bazaar_general',
    label: 'Madina Kisan Store',
    x: 46,
    z: 14,
    halfW: 4.8,
    halfD: 3.6,
    height: 4.5,
    style: 'shop',
    signText: 'MADINA KISAN STORE',
    accentHex: '#1d4ed8',
  },
  {
    id: 'mandi_shed',
    label: 'Ghalla Mandi Shed',
    x: 52,
    z: -34,
    halfW: 8.0,
    halfD: 4.6,
    height: 5.0,
    style: 'mandi',
    signText: 'GHALLA MANDI PUNJAB',
    accentHex: '#991b1b',
  },
  {
    id: 'mill_gate',
    label: 'Sugar Mill Silos',
    x: 68,
    z: -14,
    halfW: 5.0,
    halfD: 5.5,
    height: 8.2,
    style: 'mandi',
    signText: 'PUNJAB SUGAR MILL',
    accentHex: '#047857',
  },
];

export type SurfaceType = 'asphalt' | 'dirt' | 'field' | 'bridge' | 'canal';

/**
 * Classifies ground surface under world position (x, z) for physics grip and dust effects.
 */
export function getSurfaceAt(x: number, z: number): SurfaceType {
  // Canal crossing check
  if (Math.abs(x - CANAL_X) < CANAL_HALF_WIDTH) {
    if (Math.abs(z - BRIDGE_Z) <= BRIDGE_HALF_WIDTH) {
      return 'bridge';
    }
    return 'canal';
  }

  // Main East-West GT Road
  if (Math.abs(z) <= 4.6 && x >= -62 && x <= 64) {
    return 'asphalt';
  }

  // Town Bazaar Asphalt Loop (x = 16..56, z = -26..+26)
  if (x >= 16 && x <= 58 && Math.abs(z) <= 28) {
    // Paved cross avenues around Chowk Clock Tower & Mandi
    if (Math.abs(x - 24) <= 4.2 || Math.abs(x - 46) <= 4.2 || Math.abs(z - 22) <= 4.0 || Math.abs(z + 22) <= 4.0) {
      return 'asphalt';
    }
  }

  // Village Kacha Dirt Loop (x = -56..-16, z = -34..+40)
  if (x <= -14 && x >= -58) {
    if (
      Math.abs(x + 20) <= 3.6 ||
      Math.abs(x + 44) <= 3.8 ||
      Math.abs(z - 22) <= 3.6 ||
      Math.abs(z + 18) <= 3.6
    ) {
      return 'dirt';
    }
  }

  return 'field';
}
