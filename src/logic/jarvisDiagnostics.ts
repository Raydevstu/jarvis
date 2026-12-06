import { computeTelemetry, type SuitState } from './jarvisCommands';

export type SensorCategory = 'THERMAL' | 'POWER' | 'LATENCY' | 'ACTUATOR';
export type SensorStatus = 'NOMINAL' | 'ELEVATED' | 'PEAK';

export interface SensorReading {
  id: string;
  timestamp: string;
  category: SensorCategory;
  channel: string;
  value: string;
  delta: string;
  status: SensorStatus;
}

const SENSOR_ROTATION: Array<{
  category: SensorCategory;
  channel: string;
}> = [
  { category: 'THERMAL', channel: 'CORE-T1' },
  { category: 'POWER', channel: 'PALLADIUM-BUS' },
  { category: 'LATENCY', channel: 'NEURAL-SYNC' },
  { category: 'THERMAL', channel: 'CHEST-VENT' },
  { category: 'POWER', channel: 'CAP-BANK-A' },
  { category: 'LATENCY', channel: 'OPTIC-BUS' },
  { category: 'THERMAL', channel: 'PALM-COIL' },
  { category: 'ACTUATOR', channel: 'SERVO-TORQUE' },
  { category: 'LATENCY', channel: 'SHADER-PIPE' },
];

function formatTimeStamp(date: Date): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  const ms = String(Math.floor(date.getMilliseconds() / 10)).padStart(2, '0');
  return `${hh}:${mm}:${ss}.${ms}`;
}

/**
 * Deterministically computes a live hardware sensor reading derived from SuitState.
 */
export function generateSensorTick(
  state: SuitState,
  tickIndex: number,
  now: Date = new Date(),
): SensorReading {
  const slot = SENSOR_ROTATION[Math.abs(tickIndex) % SENSOR_ROTATION.length];
  const telemetry = computeTelemetry(state);
  const wave = Math.sin(tickIndex * 1.15);
  const subWave = Math.cos(tickIndex * 0.72);
  const isUnibeam = state.activeBurst === 'unibeam';
  const isRepulsor =
    state.activeBurst === 'repulsor-left' ||
    state.activeBurst === 'repulsor-right' ||
    state.activeBurst === 'repulsor-both';

  let value = '';
  let delta = '';
  let status: SensorStatus = 'NOMINAL';

  if (slot.category === 'THERMAL') {
    const baseTemp =
      slot.channel === 'CORE-T1'
        ? telemetry.coreTempK
        : slot.channel === 'CHEST-VENT'
          ? Math.round(telemetry.coreTempK * 0.74)
          : Math.round(320 + telemetry.thermalLoadPct * 2.4);
    const jitter = Math.round(wave * 6 + subWave * 3);
    const readingK = baseTemp + jitter;
    value = `${readingK} K`;
    delta = `${jitter >= 0 ? '+' : ''}${jitter} K`;
    status = isUnibeam || readingK >= 780 ? 'PEAK' : isRepulsor || readingK >= 640 ? 'ELEVATED' : 'NOMINAL';
  } else if (slot.category === 'POWER') {
    if (slot.channel === 'PALLADIUM-BUS') {
      const flux = Number((wave * 0.14 + (isUnibeam ? 0.35 : 0)).toFixed(2));
      const gw = Number((telemetry.outputGw + flux).toFixed(2));
      value = `${gw.toFixed(2)} GJ/s`;
      delta = `${flux >= 0 ? '+' : ''}${flux.toFixed(2)}`;
      status = isUnibeam ? 'PEAK' : isRepulsor ? 'ELEVATED' : 'NOMINAL';
    } else {
      const volt = Number((418 + state.reactorCharge * 0.62 + wave * 2.4).toFixed(1));
      const dVolt = Number((wave * 2.4).toFixed(1));
      value = `${volt.toFixed(1)} V`;
      delta = `${dVolt >= 0 ? '+' : ''}${dVolt.toFixed(1)}`;
      status = state.reactorCharge >= 96 ? 'ELEVATED' : 'NOMINAL';
    }
  } else if (slot.category === 'LATENCY') {
    const baseMs =
      slot.channel === 'NEURAL-SYNC'
        ? 0.38
        : slot.channel === 'OPTIC-BUS'
          ? 0.84
          : 1.42;
    const loadPenalty = (state.viewMode === '3d' ? 0.35 : 0.08) + (isUnibeam ? 0.42 : 0);
    const jitterMs = Math.abs(wave * 0.12);
    const totalMs = Number((baseMs + loadPenalty + jitterMs).toFixed(2));
    const dMs = Number((jitterMs * (subWave >= 0 ? 1 : -1)).toFixed(2));
    value = `${totalMs.toFixed(2)} ms`;
    delta = `${dMs >= 0 ? '+' : ''}${dMs.toFixed(2)}`;
    status = totalMs > 1.95 ? 'ELEVATED' : 'NOMINAL';
  } else {
    const nm = Math.round(145 + (state.exploded ? 65 : 0) + wave * 8);
    const dNm = Math.round(wave * 8);
    value = `${nm} N·m`;
    delta = `${dNm >= 0 ? '+' : ''}${dNm}`;
    status = state.exploded ? 'ELEVATED' : 'NOMINAL';
  }

  return {
    id: `sns-${tickIndex}-${slot.channel}`,
    timestamp: formatTimeStamp(now),
    category: slot.category,
    channel: slot.channel,
    value,
    delta,
    status,
  };
}

export function seedSensorStream(
  state: SuitState,
  count = 8,
  now: Date = new Date(),
): SensorReading[] {
  const readings: SensorReading[] = [];
  for (let i = 0; i < count; i++) {
    const sampleDate = new Date(now.getTime() - (count - 1 - i) * 420);
    readings.push(generateSensorTick(state, i, sampleDate));
  }
  return readings;
}

export function appendSensorReading(
  buffer: SensorReading[],
  next: SensorReading,
  maxItems = 24,
): SensorReading[] {
  const combined = [...buffer, next];
  if (combined.length <= maxItems) return combined;
  return combined.slice(combined.length - maxItems);
}
