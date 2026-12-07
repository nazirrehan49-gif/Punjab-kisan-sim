import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeDumpKinematics,
  computeExplodedOffset,
  computeSteeringAngles,
  computeWheelRotationStep,
  getRigFocusCenter,
  LIVERY_PRESETS,
} from './rigConfig';

test('computeDumpKinematics rests flat at 0% and elevates smoothly up to 100%', () => {
  const flat = computeDumpKinematics(0);
  assert.equal(flat.bedAngleRad, 0);
  assert.equal(flat.tailgateAngleRad, 0);
  assert.ok(flat.ramLength > 0);

  const lifted = computeDumpKinematics(100);
  assert.ok(lifted.bedAngleRad > 0.5 && lifted.bedAngleRad < 0.65);
  assert.ok(lifted.tailgateAngleRad > 0.7);
  assert.ok(lifted.ramLength > flat.ramLength + 1.0);
  assert.ok(lifted.ramPitchRad > flat.ramPitchRad);
});

test('computeDumpKinematics clamps out-of-range inputs', () => {
  const under = computeDumpKinematics(-25);
  const zero = computeDumpKinematics(0);
  assert.deepEqual(under, zero);

  const over = computeDumpKinematics(150);
  const full = computeDumpKinematics(100);
  assert.deepEqual(over, full);
});

test('computeSteeringAngles applies Ackermann inner-wheel bias', () => {
  const straight = computeSteeringAngles(0);
  assert.equal(straight.leftRad, 0);
  assert.equal(straight.rightRad, 0);

  const leftTurn = computeSteeringAngles(20);
  assert.ok(leftTurn.leftRad > leftTurn.rightRad);
  assert.ok(leftTurn.rightRad > 0);

  const rightTurn = computeSteeringAngles(-20);
  assert.ok(Math.abs(rightTurn.rightRad) > Math.abs(rightTurn.leftRad));
  assert.ok(rightTurn.leftRad < 0);
});

test('computeWheelRotationStep preserves linear distance across radii', () => {
  const dt = 0.5;
  const speed = 4.0;
  const rearAngle = computeWheelRotationStep(speed, dt, 0.82);
  const frontAngle = computeWheelRotationStep(speed, dt, 0.46);
  // Smaller front tire must rotate faster for the same ground speed
  assert.ok(frontAngle > rearAngle);
  assert.ok(Math.abs(rearAngle * 0.82 - speed * dt) < 1e-9);
  assert.ok(Math.abs(frontAngle * 0.46 - speed * dt) < 1e-9);
});

test('computeExplodedOffset scales linearly and isolates left/right symmetry', () => {
  const zero = computeExplodedOffset('canopy', 0);
  assert.deepEqual(zero, [0, 0, 0]);

  const halfCanopy = computeExplodedOffset('canopy', 50);
  const fullCanopy = computeExplodedOffset('canopy', 100);
  assert.ok(Math.abs(halfCanopy[1] * 2 - fullCanopy[1]) < 1e-9);

  const leftRear = computeExplodedOffset('rear-wheel-left', 100);
  const rightRear = computeExplodedOffset('rear-wheel-right', 100);
  assert.equal(leftRear[2], -rightRear[2]);
});

test('livery presets and rig focus center provide complete defaults', () => {
  assert.equal(Object.keys(LIVERY_PRESETS).length, 4);
  const rigCenter = getRigFocusCenter(true);
  const soloCenter = getRigFocusCenter(false);
  assert.ok(rigCenter[0] < soloCenter[0]);
});
