import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_SUIT_STATE,
  computeTelemetry,
  executeJarvisCommand,
} from './jarvisCommands';

test('charge command brings reactor capacitor to 100% and computes full telemetry', () => {
  const result = executeJarvisCommand('charge', INITIAL_SUIT_STATE);
  assert.equal(result.ok, true);
  assert.equal(result.nextState.reactorCharge, 100);
  assert.equal(result.nextState.selectedHotspot, 'reactor');
  assert.equal(result.bannerText, 'REACTOR CHARGED');

  const telemetry = computeTelemetry(result.nextState);
  assert.equal(telemetry.capacitorPct, 100);
  assert.equal(telemetry.reactorOutputPct, 98);
  assert.equal(telemetry.repulsorCapacityPct, 100);
  assert.equal(telemetry.outputGw, 4.0);
  assert.equal(telemetry.coreTempK, 800);
});

test('fire and unibeam commands trigger bursts and increment burstNonce', () => {
  const fireLeft = executeJarvisCommand('fire left', INITIAL_SUIT_STATE);
  assert.equal(fireLeft.ok, true);
  assert.equal(fireLeft.nextState.activeBurst, 'repulsor-left');
  assert.equal(fireLeft.nextState.burstNonce, 1);
  assert.equal(fireLeft.nextState.selectedHotspot, 'left-palm');

  const unibeam = executeJarvisCommand('unibeam', fireLeft.nextState);
  assert.equal(unibeam.ok, true);
  assert.equal(unibeam.nextState.activeBurst, 'unibeam');
  assert.equal(unibeam.nextState.burstNonce, 2);
  assert.ok(unibeam.nextState.reactorCharge < fireLeft.nextState.reactorCharge);
  assert.ok(computeTelemetry(unibeam.nextState).thermalLoadPct > 50);
});

test('eyes, palette, particles, mode, explode, and camera commands validate and update state', () => {
  const eyesOff = executeJarvisCommand('eyes off', INITIAL_SUIT_STATE);
  assert.equal(eyesOff.ok, true);
  assert.equal(eyesOff.nextState.eyesOn, false);

  const gold = executeJarvisCommand('palette gold', eyesOff.nextState);
  assert.equal(gold.ok, true);
  assert.equal(gold.nextState.palette, 'gold');

  const repel = executeJarvisCommand('particles repel', gold.nextState);
  assert.equal(repel.ok, true);
  assert.equal(repel.nextState.particles, 'repel');

  const explode = executeJarvisCommand('explode on', repel.nextState);
  assert.equal(explode.ok, true);
  assert.equal(explode.nextState.exploded, true);
  assert.equal(explode.nextState.viewMode, '3d');

  const heroMode = executeJarvisCommand('mode hero', explode.nextState);
  assert.equal(heroMode.ok, true);
  assert.equal(heroMode.nextState.viewMode, 'hero');

  const cam = executeJarvisCommand('camera reactor', heroMode.nextState);
  assert.equal(cam.ok, true);
  assert.equal(cam.nextState.cameraPreset, 'reactor');
  assert.equal(cam.nextState.viewMode, '3d');

  const diagOff = executeJarvisCommand('diagnostics off', cam.nextState);
  assert.equal(diagOff.ok, true);
  assert.equal(diagOff.nextState.diagnosticsOpen, false);

  const lowContrast = executeJarvisCommand('contrast 0.65', diagOff.nextState);
  assert.equal(lowContrast.ok, true);
  assert.equal(lowContrast.nextState.shaderTone.contrast, 0.65);

  const hueRot = executeJarvisCommand('hue 42', lowContrast.nextState);
  assert.equal(hueRot.ok, true);
  assert.equal(hueRot.nextState.shaderTone.hueShift, 42);

  const resetShade = executeJarvisCommand('shade reset', hueRot.nextState);
  assert.equal(resetShade.ok, true);
  assert.equal(resetShade.nextState.shaderTone.hueShift, 0);
});

test('invalid arguments and unknown commands return ok=false without mutating state', () => {
  const badPalette = executeJarvisCommand('palette neonpink', INITIAL_SUIT_STATE);
  assert.equal(badPalette.ok, false);
  assert.deepEqual(badPalette.nextState, INITIAL_SUIT_STATE);

  const unknown = executeJarvisCommand('selfdestruct', INITIAL_SUIT_STATE);
  assert.equal(unknown.ok, false);
  assert.deepEqual(unknown.nextState, INITIAL_SUIT_STATE);
});
