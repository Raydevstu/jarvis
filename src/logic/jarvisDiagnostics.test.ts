import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_SUIT_STATE } from './jarvisCommands';
import {
  appendSensorReading,
  generateSensorTick,
  seedSensorStream,
} from './jarvisDiagnostics';

test('generateSensorTick produces valid thermal, power, and latency readings reactive to SuitState', () => {
  const thermal = generateSensorTick(INITIAL_SUIT_STATE, 0, new Date('2026-12-06T12:00:00Z'));
  assert.equal(thermal.category, 'THERMAL');
  assert.equal(thermal.channel, 'CORE-T1');
  assert.ok(thermal.value.endsWith(' K'));

  const power = generateSensorTick(INITIAL_SUIT_STATE, 1, new Date('2026-12-06T12:00:01Z'));
  assert.equal(power.category, 'POWER');
  assert.ok(power.value.endsWith(' GJ/s'));

  const latency = generateSensorTick(INITIAL_SUIT_STATE, 2, new Date('2026-12-06T12:00:02Z'));
  assert.equal(latency.category, 'LATENCY');
  assert.ok(latency.value.endsWith(' ms'));

  const unibeamPeak = generateSensorTick(
    { ...INITIAL_SUIT_STATE, activeBurst: 'unibeam' },
    0,
    new Date('2026-12-06T12:00:03Z'),
  );
  assert.equal(unibeamPeak.status, 'PEAK');
});

test('seedSensorStream and appendSensorReading enforce bounded ring buffer size', () => {
  const initial = seedSensorStream(INITIAL_SUIT_STATE, 6);
  assert.equal(initial.length, 6);

  let buf = initial;
  for (let i = 6; i < 30; i++) {
    buf = appendSensorReading(buf, generateSensorTick(INITIAL_SUIT_STATE, i), 12);
  }
  assert.equal(buf.length, 12);
  assert.ok(buf[buf.length - 1].id.startsWith('sns-29-'));
});
