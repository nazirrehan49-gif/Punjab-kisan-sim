import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialPhysicsState, stepTractorPhysics } from './tractorPhysics';
import { getSurfaceAt, WORLD_BUILDINGS } from './worldData';

test('getSurfaceAt classifies asphalt GT road, canal bridge, water, and village dirt', () => {
  assert.equal(getSurfaceAt(-18, 0), 'asphalt');
  assert.equal(getSurfaceAt(0, 0), 'bridge');
  assert.equal(getSurfaceAt(0, 18), 'canal');
  assert.equal(getSurfaceAt(-44, 22), 'dirt');
  assert.equal(getSurfaceAt(-60, 50), 'field');
});

test('tractor accelerates forward along +X from initial spawn without hitting walls', () => {
  let state = createInitialPhysicsState();
  for (let i = 0; i < 60; i++) {
    state = stepTractorPhysics(
      state,
      { throttle: 1, steerInput: 0, brake: false, trolleyAttached: true },
      WORLD_BUILDINGS,
      1 / 60,
    );
  }
  assert.ok(state.x > -15, 'tractor should move east toward canal bridge');
  assert.ok(state.speed > 4.0, 'tractor should gain forward speed');
  assert.equal(state.durability, 100, 'open road spawn should stay collision-free');
});

test('articulated trolley trails behind turning tractor and clamps jackknife angle', () => {
  let state = createInitialPhysicsState();
  for (let i = 0; i < 90; i++) {
    state = stepTractorPhysics(
      state,
      { throttle: 1, steerInput: 1, brake: false, trolleyAttached: true },
      WORLD_BUILDINGS,
      1 / 60,
    );
  }
  const diff = Math.abs(state.yaw - state.trolleyYaw);
  assert.ok(diff > 0.05, 'trolley should trail at an articulation angle while turning');
  assert.ok(diff <= (68.5 * Math.PI) / 180, 'trolley should respect jackknife clamp');
});

test('building collision pushes tractor out and reduces durability on hard impact', () => {
  const b = WORLD_BUILDINGS[0];
  let state = {
    ...createInitialPhysicsState(),
    x: b.x - b.halfW - 0.2,
    z: b.z,
    yaw: 0,
    speed: 10,
  };
  state = stepTractorPhysics(
    state,
    { throttle: 1, steerInput: 0, brake: false, trolleyAttached: true },
    WORLD_BUILDINGS,
    0.03,
  );
  assert.ok(state.x <= b.x - b.halfW - 1.4, 'tractor pushed outside building footprint');
  assert.ok(state.durability < 100, 'hard crash should reduce durability');
  assert.ok(state.lastImpactSeverity > 0, 'impact severity reported');
});

test('clutch disengages throttle traction and reverse gear drives backward', () => {
  let state = createInitialPhysicsState();
  for (let i = 0; i < 30; i++) {
    state = stepTractorPhysics(
      state,
      { throttle: 1, steerInput: 0, brake: false, clutch: true, trolleyAttached: false },
      WORLD_BUILDINGS,
      1 / 60,
    );
  }
  assert.equal(state.speed, 0, 'clutch depressed prevents forward acceleration from standstill');

  for (let i = 0; i < 30; i++) {
    state = stepTractorPhysics(
      state,
      { throttle: 1, steerInput: 0, brake: false, clutch: false, gearMode: 'reverse', trolleyAttached: false },
      WORLD_BUILDINGS,
      1 / 60,
    );
  }
  assert.ok(state.speed < -2.0, 'reverse gear accelerates backward on positive accelerator');
});

test('suspension pitches under braking/acceleration, rolls in turns, and scales with cargo mass', () => {
  let light = createInitialPhysicsState();
  let heavy = createInitialPhysicsState();
  for (let i = 0; i < 40; i++) {
    light = stepTractorPhysics(
      light,
      { throttle: 1, steerInput: 1, brake: false, trolleyAttached: true, cargoMassKg: 0 },
      WORLD_BUILDINGS,
      1 / 60,
    );
    heavy = stepTractorPhysics(
      heavy,
      { throttle: 1, steerInput: 1, brake: false, trolleyAttached: true, cargoMassKg: 18000 },
      WORLD_BUILDINGS,
      1 / 60,
    );
  }
  assert.ok(light.speed > heavy.speed, 'empty trolley accelerates faster than 18t loaded trolley');
  assert.ok(light.pitchRad > 0, 'forward acceleration squats rear / lifts nose');
  assert.ok(Math.abs(light.rollRad) > 0.005, 'turning induces lateral suspension body roll');

  const braked = stepTractorPhysics(
    light,
    { throttle: 0, steerInput: 0, brake: true, trolleyAttached: true, cargoMassKg: 0 },
    WORLD_BUILDINGS,
    0.04,
  );
  assert.ok(braked.pitchRad < light.pitchRad, 'hard braking pitches tractor nose downward');
});

