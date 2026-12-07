import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyImplementWork,
  consumeDieselFuel,
  createInitialFarmingState,
  getSuggestedFarmObjective,
  stepCropGrowth,
  syncHarvestIntoTrolley,
} from './farmingEngine';

test('plow -> seeder -> growth -> harvester -> trolley full farming cycle', () => {
  const state = createInitialFarmingState();
  // Pick an unplowed plot in Sugarcane Plot C
  const targetPlot = state.plots.find(
    (p) => p.fieldId === 'field_sugarcane' && p.stage === 'unplowed',
  )!;
  assert.ok(targetPlot);

  // 1. Plow unplowed soil
  state.attachedImplement = 'plow';
  state.implementLowered = true;
  const plowRes = applyImplementWork(state, targetPlot.x, targetPlot.z);
  assert.equal(plowRes.changedPlot, true);
  assert.equal(targetPlot.stage, 'plowed');

  // 2. Seed plowed soil (consumes seeds)
  const seedBefore = state.seedPct;
  state.attachedImplement = 'seeder';
  const seedRes = applyImplementWork(state, targetPlot.x, targetPlot.z);
  assert.equal(seedRes.changedPlot, true);
  assert.equal(targetPlot.stage, 'seeded');
  assert.ok(state.seedPct < seedBefore);

  // 3. Irrigated crop growth reaches ripe faster than unirrigated
  stepCropGrowth([targetPlot], 12, true);
  assert.equal(targetPlot.stage, 'ripe');

  // 4. Harvest ripe crop
  state.attachedImplement = 'harvester';
  const harvRes = applyImplementWork(state, targetPlot.x, targetPlot.z);
  assert.equal(harvRes.changedPlot, true);
  assert.ok(harvRes.harvestedKg > 0);
  assert.equal(targetPlot.stage, 'unplowed');
  assert.ok(state.harvestedCaneKg > 0);

  // 5. Hitch trolley loads harvested cane automatically
  state.attachedImplement = 'trolley';
  const loaded = syncHarvestIntoTrolley(state);
  assert.ok(loaded > 0);
  assert.equal(state.trolleyCargoKind, 'sugarcane');
  assert.equal(state.harvestedCaneKg, 0);
});

test('implement does no field work when raised or out of fuel', () => {
  const state = createInitialFarmingState();
  const plot = state.plots.find((p) => p.stage === 'unplowed')!;
  state.attachedImplement = 'plow';
  state.implementLowered = false;

  const raisedRes = applyImplementWork(state, plot.x, plot.z);
  assert.equal(raisedRes.changedPlot, false);
  assert.equal(plot.stage, 'unplowed');

  state.implementLowered = true;
  state.fuelPct = 0;
  const emptyFuelRes = applyImplementWork(state, plot.x, plot.z);
  assert.equal(emptyFuelRes.changedPlot, false);
});

test('diesel fuel burns faster when actively working ground with PTO', () => {
  const cruiseFuel = consumeDieselFuel(100, 10, false, 2);
  const workFuel = consumeDieselFuel(100, 10, true, 2);
  assert.ok(workFuel < cruiseFuel);
  assert.ok(cruiseFuel < 100);
});

test('guided objective updates smoothly from harvesting to hauling', () => {
  const state = createInitialFarmingState();
  const obj1 = getSuggestedFarmObjective(state);
  assert.match(obj1, /Reaper Cutter|Field A/i);

  state.trolleyCargoKind = 'wheat';
  state.trolleyLoadKg = 1900;
  const obj2 = getSuggestedFarmObjective(state);
  assert.match(obj2, /Ghalla Mandi/i);
});
