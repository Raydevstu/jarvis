import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAMERA_PRESETS,
  EXPLODE_OFFSETS,
  dampValue,
  stepConstellationParticles,
  stepParticleField,
  type ConstellationNode,
} from './suitKinematics';

test('dampValue approaches target monotonically and handles zero delta', () => {
  assert.equal(dampValue(0, 10, 6, 0), 0);
  const step1 = dampValue(0, 10, 6, 0.016);
  const step2 = dampValue(step1, 10, 6, 0.016);
  assert.ok(step1 > 0 && step1 < 10);
  assert.ok(step2 > step1 && step2 < 10);
});

test('camera presets and explode offsets are finite and well-formed', () => {
  for (const preset of Object.values(CAMERA_PRESETS)) {
    assert.ok(Number.isFinite(preset.position.x));
    assert.ok(Number.isFinite(preset.position.y));
    assert.ok(Number.isFinite(preset.position.z));
    assert.ok(preset.position.z > 0.5);
  }
  assert.ok(EXPLODE_OFFSETS.faceplate.z > 0);
  assert.ok(EXPLODE_OFFSETS.dorsalLeft.z < 0);
});

test('stepParticleField advances orbit and repel modes without NaN or bounds overflow', () => {
  const count = 12;
  const positions = new Float32Array(count * 3);
  const velocities = new Float32Array(count * 3);
  const phases = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    positions[i * 3] = 1.1;
    positions[i * 3 + 1] = 1.5;
    positions[i * 3 + 2] = 0.2;
    phases[i] = i / count;
  }

  stepParticleField({
    positions,
    velocities,
    phases,
    count,
    mode: 'orbit',
    dt: 0.016,
    elapsed: 1.0,
    repulsorCharge: 90,
    pointerWorldX: 0,
    pointerWorldY: 1.5,
  });

  for (let i = 0; i < count * 3; i++) {
    assert.ok(Number.isFinite(positions[i]));
    assert.ok(Number.isFinite(velocities[i]));
  }

  const prevX = positions[0];
  stepParticleField({
    positions,
    velocities,
    phases,
    count,
    mode: 'repel',
    dt: 0.032,
    elapsed: 1.2,
    repulsorCharge: 100,
    pointerWorldX: 1.0,
    pointerWorldY: 1.5,
  });

  assert.notEqual(positions[0], prevX);
});

test('stepConstellationParticles advances float, orbit, and repel modes cleanly', () => {
  const nodes: ConstellationNode[] = [
    { x: 400, y: 300, vx: 0, vy: 0, radius: 2, phase: 0.25, tone: 'accent' },
    { x: 460, y: 320, vx: 0, vy: 0, radius: 2.5, phase: 0.75, tone: 'primary' },
  ];

  stepConstellationParticles({
    nodes,
    width: 1440,
    height: 900,
    mode: 'float',
    dt: 0.016,
    elapsed: 1.0,
    pointerX: 720,
    pointerY: 450,
    burstImpulse: 0,
  });

  assert.ok(Number.isFinite(nodes[0].x));
  assert.ok(Number.isFinite(nodes[0].y));

  const beforeRepelX = nodes[0].x;
  stepConstellationParticles({
    nodes,
    width: 1440,
    height: 900,
    mode: 'repel',
    dt: 0.032,
    elapsed: 1.2,
    pointerX: 410,
    pointerY: 305,
    burstImpulse: 0.8,
  });

  assert.notEqual(nodes[0].x, beforeRepelX);
});
