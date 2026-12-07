export type ImplementId = 'none' | 'plow' | 'seeder' | 'harvester' | 'trolley';
export type CropKind = 'wheat' | 'sugarcane';
export type PlotStage = 'unplowed' | 'plowed' | 'seeded' | 'growing' | 'ripe';
export type GearMode = 'reverse' | 'neutral' | 'low' | 'high';

export interface FarmFieldDef {
  id: string;
  name: string;
  crop: CropKind;
  originX: number; // min X corner
  originZ: number; // min Z corner
  cols: number;
  rows: number;
  cellW: number;
  cellD: number;
}

export interface SoilPlot {
  id: number;
  fieldId: string;
  crop: CropKind;
  x: number; // center X
  z: number; // center Z
  halfW: number;
  halfD: number;
  stage: PlotStage;
  growthProgress: number; // 0..1 while seeded/growing
}

export interface ServiceStation {
  id: 'yard' | 'diesel' | 'seeds' | 'tubewell' | 'mandi' | 'mill';
  name: string;
  x: number;
  z: number;
  radius: number;
  hint: string;
}

export interface ParkedImplementPose {
  id: Exclude<ImplementId, 'none'>;
  label: string;
  x: number;
  z: number;
  yaw: number;
}

export const FARM_FIELDS: FarmFieldDef[] = [
  {
    id: 'field_wheat_west',
    name: 'Kisan Wheat Field A',
    crop: 'wheat',
    originX: -66,
    originZ: 6,
    cols: 4,
    rows: 5,
    cellW: 4.0,
    cellD: 4.0,
  },
  {
    id: 'field_wheat_canal',
    name: 'Nehr Wheat Field B',
    crop: 'wheat',
    originX: -39.5,
    originZ: 6.0,
    cols: 4,
    rows: 3,
    cellW: 3.5,
    cellD: 3.8,
  },
  {
    id: 'field_sugarcane',
    name: 'Sugarcane Plot C',
    crop: 'sugarcane',
    originX: -39.5,
    originZ: 27.5,
    cols: 4,
    rows: 3,
    cellW: 3.5,
    cellD: 3.8,
  },
];

export const FARM_STATIONS: Record<ServiceStation['id'], ServiceStation> = {
  yard: {
    id: 'yard',
    name: 'Kisan Implement Yard',
    x: -29,
    z: -8.5,
    radius: 7.5,
    hint: 'Press [G] to hitch/detach nearest implement or [1-4] to swap',
  },
  diesel: {
    id: 'diesel',
    name: 'Kisan Diesel & Service Pump',
    x: -13,
    z: 10.5,
    radius: 5.5,
    hint: 'Press [E] to Refuel Diesel & Repair Tractor (PKR 300)',
  },
  seeds: {
    id: 'seeds',
    name: 'Beej & Khad Seed Depot',
    x: -38,
    z: -9.5,
    radius: 5.5,
    hint: 'Press [E] to Refill Seed & Fertilizer Hopper (PKR 250)',
  },
  tubewell: {
    id: 'tubewell',
    name: 'Nehr Canal Tubewell',
    x: -10,
    z: -12,
    radius: 5.5,
    hint: 'Press [E] to toggle Canal Irrigation Pump (2.8x Crop Growth)',
  },
  mandi: {
    id: 'mandi',
    name: 'Ghalla Grain Mandi',
    x: 48,
    z: -22,
    radius: 6.2,
    hint: 'Press [E] to Tip Trolley & Sell Wheat Harvest',
  },
  mill: {
    id: 'mill',
    name: 'Punjab Sugar Mill',
    x: 58,
    z: 0,
    radius: 6.2,
    hint: 'Press [E] to Tip Trolley & Sell Sugarcane Harvest',
  },
};

export const INITIAL_IMPLEMENT_PARKS: Record<Exclude<ImplementId, 'none'>, ParkedImplementPose> = {
  plow: { id: 'plow', label: '5-Disc Hal Plow', x: -27, z: -8.5, yaw: Math.PI },
  seeder: { id: 'seeder', label: 'Beej Seed Drill', x: -30.5, z: -8.5, yaw: Math.PI },
  harvester: { id: 'harvester', label: 'Reaper Cutter', x: -34, z: -8.5, yaw: Math.PI },
  trolley: { id: 'trolley', label: 'Truck-Art Trolley', x: -21.5, z: -8.5, yaw: 0 },
};

export interface FarmingSimState {
  plots: SoilPlot[];
  attachedImplement: ImplementId;
  implementLowered: boolean;
  gearMode: GearMode;
  fuelPct: number; // 0..100
  seedPct: number; // 0..100
  irrigated: boolean;
  harvestedWheatKg: number;
  harvestedCaneKg: number;
  trolleyCargoKind: CropKind | null;
  trolleyLoadKg: number; // max 18000 kg
  walletPkr: number;
  plotsPlowedCount: number;
  plotsSeededCount: number;
  plotsHarvestedCount: number;
  totalSoldKg: number;
  parked: Record<Exclude<ImplementId, 'none'>, ParkedImplementPose>;
}

export const TROLLEY_MAX_KG = 18000;
export const WHEAT_PRICE_PER_KG = 12; // PKR 12/kg (e.g., 1500 kg per plot -> PKR 18,000!)
export const CANE_PRICE_PER_KG = 14;

export function createInitialSoilPlots(): SoilPlot[] {
  const plots: SoilPlot[] = [];
  let nextId = 0;

  FARM_FIELDS.forEach((field) => {
    for (let r = 0; r < field.rows; r++) {
      for (let c = 0; c < field.cols; c++) {
        const x = field.originX + (c + 0.5) * field.cellW;
        const z = field.originZ + (r + 0.5) * field.cellD;

        let stage: PlotStage = 'unplowed';
        let growthProgress = 0;

        // Pre-populate Field A with ready-to-harvest wheat + unplowed strips,
        // and Field B with plowed soil ready to seed so every mechanic is immediately playable!
        if (field.id === 'field_wheat_west') {
          if (c < 2) {
            stage = 'ripe';
            growthProgress = 1;
          } else if (c === 2 && r < 2) {
            stage = 'growing';
            growthProgress = 0.65;
          }
        } else if (field.id === 'field_wheat_canal') {
          stage = r < 2 ? 'plowed' : 'unplowed';
        }

        plots.push({
          id: nextId++,
          fieldId: field.id,
          crop: field.crop,
          x,
          z,
          halfW: field.cellW * 0.48,
          halfD: field.cellD * 0.48,
          stage,
          growthProgress,
        });
      }
    }
  });

  return plots;
}

export function createInitialFarmingState(): FarmingSimState {
  return {
    plots: createInitialSoilPlots(),
    attachedImplement: 'trolley',
    implementLowered: false,
    gearMode: 'high',
    fuelPct: 100,
    seedPct: 100,
    irrigated: false,
    harvestedWheatKg: 0,
    harvestedCaneKg: 0,
    trolleyCargoKind: null,
    trolleyLoadKg: 0,
    walletPkr: 2500,
    plotsPlowedCount: 0,
    plotsSeededCount: 0,
    plotsHarvestedCount: 0,
    totalSoldKg: 0,
    parked: {
      plow: { ...INITIAL_IMPLEMENT_PARKS.plow },
      seeder: { ...INITIAL_IMPLEMENT_PARKS.seeder },
      harvester: { ...INITIAL_IMPLEMENT_PARKS.harvester },
      trolley: { ...INITIAL_IMPLEMENT_PARKS.trolley },
    },
  };
}

/**
 * Advances planted crops from seeded -> growing -> ripe over time.
 * Irrigation from the canal tubewell boosts growth by 2.8x.
 */
export function stepCropGrowth(
  plots: SoilPlot[],
  dt: number,
  irrigated: boolean,
): boolean {
  let stageChanged = false;
  // Base full maturation ~28s unirrigated, ~10s irrigated so gameplay stays rewarding
  const rate = (irrigated ? 2.8 : 1.0) * (1 / 28);

  for (let i = 0; i < plots.length; i++) {
    const p = plots[i];
    if (p.stage === 'seeded' || p.stage === 'growing') {
      p.growthProgress = Math.min(1, p.growthProgress + rate * dt);
      const prev = p.stage;
      if (p.growthProgress >= 1) {
        p.stage = 'ripe';
      } else if (p.growthProgress >= 0.35) {
        p.stage = 'growing';
      }
      if (p.stage !== prev) stageChanged = true;
    }
  }
  return stageChanged;
}

export interface ImplementWorkResult {
  changedPlot: boolean;
  harvestedKg: number;
  harvestedCrop: CropKind | null;
  seedUsedPct: number;
}

/**
 * Applies active lowered implement (plow / seeder / harvester) to any plot
 * intersecting the rear hitch working footprint around (workX, workZ).
 */
export function applyImplementWork(
  state: FarmingSimState,
  workX: number,
  workZ: number,
  workRadius = 1.65,
): ImplementWorkResult {
  const res: ImplementWorkResult = {
    changedPlot: false,
    harvestedKg: 0,
    harvestedCrop: null,
    seedUsedPct: 0,
  };

  if (!state.implementLowered || state.fuelPct <= 0.1) return res;
  if (state.attachedImplement === 'none' || state.attachedImplement === 'trolley') {
    return res;
  }

  for (let i = 0; i < state.plots.length; i++) {
    const p = state.plots[i];
    const withinX = Math.abs(workX - p.x) <= p.halfW + workRadius * 0.45;
    const withinZ = Math.abs(workZ - p.z) <= p.halfD + workRadius * 0.45;
    if (!withinX || !withinZ) continue;

    if (state.attachedImplement === 'plow' && p.stage === 'unplowed') {
      p.stage = 'plowed';
      p.growthProgress = 0;
      state.plotsPlowedCount += 1;
      res.changedPlot = true;
    } else if (
      state.attachedImplement === 'seeder' &&
      p.stage === 'plowed' &&
      state.seedPct >= 2
    ) {
      p.stage = 'seeded';
      p.growthProgress = 0.05;
      state.seedPct = Math.max(0, state.seedPct - 4.5);
      state.plotsSeededCount += 1;
      res.changedPlot = true;
      res.seedUsedPct += 4.5;
    } else if (state.attachedImplement === 'harvester' && p.stage === 'ripe') {
      p.stage = 'unplowed';
      p.growthProgress = 0;
      const yieldKg = p.crop === 'wheat' ? 950 : 1250;
      if (p.crop === 'wheat') state.harvestedWheatKg += yieldKg;
      else state.harvestedCaneKg += yieldKg;
      state.plotsHarvestedCount += 1;
      res.changedPlot = true;
      res.harvestedKg += yieldKg;
      res.harvestedCrop = p.crop;
    }
  }

  return res;
}

/**
 * Transfers any harvested grain/cane into the trolley when the trolley is hitched,
 * respecting TROLLEY_MAX_KG capacity and crop type.
 */
export function syncHarvestIntoTrolley(state: FarmingSimState): number {
  if (state.attachedImplement !== 'trolley') return 0;
  const availSpace = Math.max(0, TROLLEY_MAX_KG - state.trolleyLoadKg);
  if (availSpace <= 0) return 0;

  let loadedNow = 0;
  if (
    state.harvestedWheatKg > 0 &&
    (state.trolleyCargoKind === null || state.trolleyCargoKind === 'wheat')
  ) {
    const take = Math.min(availSpace, state.harvestedWheatKg);
    state.harvestedWheatKg -= take;
    state.trolleyLoadKg += take;
    state.trolleyCargoKind = 'wheat';
    loadedNow = take;
  } else if (
    state.harvestedCaneKg > 0 &&
    (state.trolleyCargoKind === null || state.trolleyCargoKind === 'sugarcane')
  ) {
    const take = Math.min(availSpace, state.harvestedCaneKg);
    state.harvestedCaneKg -= take;
    state.trolleyLoadKg += take;
    state.trolleyCargoKind = 'sugarcane';
    loadedNow = take;
  }

  return loadedNow;
}

export function consumeDieselFuel(
  fuelPct: number,
  speedAbs: number,
  implementWorking: boolean,
  dt: number,
): number {
  const moveBurn = speedAbs > 0.4 ? 0.14 + (speedAbs / 18) * 0.22 : 0.025;
  const ptoBurn = implementWorking ? 0.28 : 0;
  return Math.max(0, fuelPct - (moveBurn + ptoBurn) * dt);
}

export function getSuggestedFarmObjective(state: FarmingSimState): string {
  if (state.fuelPct < 15) {
    return 'Low Diesel! Drive to Kisan Diesel Pump (-13, 10) & press [E]';
  }
  if (state.trolleyLoadKg > 0) {
    return state.trolleyCargoKind === 'sugarcane'
      ? `Haul ${state.trolleyLoadKg} kg Sugarcane across Bridge to Punjab Sugar Mill`
      : `Haul ${state.trolleyLoadKg} kg Wheat across Bridge to Ghalla Mandi`;
  }
  if (state.harvestedWheatKg > 0 || state.harvestedCaneKg > 0) {
    return 'Harvest Ready! Hitch Truck-Art Trolley [4 / G] to load & sell in Town';
  }
  const hasRipe = state.plots.some((p) => p.stage === 'ripe');
  if (hasRipe) {
    if (state.attachedImplement !== 'harvester') {
      return 'Ripe Crops in Field A! Hitch Reaper Cutter [3 / G] at Yard';
    }
    return state.implementLowered
      ? 'Drive over golden Wheat plots in Field A to harvest'
      : 'Drive to Field A (-60, 14) & press [T] to lower Cutter';
  }
  const hasPlowed = state.plots.some((p) => p.stage === 'plowed');
  if (hasPlowed) {
    if (state.attachedImplement !== 'seeder') {
      return 'Plowed Soil Ready! Hitch Seed Drill [2 / G] at Yard';
    }
    return state.implementLowered
      ? 'Drive over dark plowed plots to sow seeds'
      : 'Drive to plowed Field B (-32, 11) & press [T] to lower Seeder';
  }
  if (state.attachedImplement !== 'plow') {
    return 'Hitch 5-Disc Plow [1 / G] at Yard to till open fields';
  }
  return state.implementLowered
    ? 'Drive over dry earth plots to plow furrows'
    : 'Drive to any Field & press [T] to lower Plow';
}
