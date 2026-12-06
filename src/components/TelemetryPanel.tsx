import { motion } from 'motion/react';
import {
  PALETTES,
  computeTelemetry,
  type CameraPresetId,
  type SuitState,
} from '../logic/jarvisCommands';
import {
  heroLockupVariants,
  leftTelemetryVariants,
} from '../logic/hudMotionVariants';
import { CAMERA_PRESETS } from '../logic/suitKinematics';

interface TelemetryPanelProps {
  suitState: SuitState;
  hudHidden: boolean;
  onCameraChange: (id: CameraPresetId) => void;
}

const SEGMENTS = 16;

function SegmentedBar({
  label,
  valuePct,
  accentHex,
}: {
  label: string;
  valuePct: number;
  accentHex: string;
}) {
  const filledCount = Math.round((valuePct / 100) * SEGMENTS);

  return (
    <div className="space-y-1.5">
      <div className="font-mono-hud flex items-center justify-between text-[11px] tracking-[0.14em] uppercase">
        <span className="text-slate-300/85">{label}</span>
        <span className="font-semibold text-white">{valuePct}%</span>
      </div>
      <div
        className="grid grid-cols-16 gap-1"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={valuePct}
      >
        {Array.from({ length: SEGMENTS }, (_, idx) => {
          const active = idx < filledCount;
          return (
            <span
              key={idx}
              className="h-2.5 rounded-[1px] transition-colors duration-200"
              style={{
                backgroundColor: active ? accentHex : 'rgba(255, 255, 255, 0.1)',
                boxShadow: active ? `0 0 6px ${accentHex}55` : 'none',
              }}
            />
          );
        })}
      </div>
    </div>
  );
}

export function TelemetryPanel({
  suitState,
  hudHidden,
  onCameraChange,
}: TelemetryPanelProps) {
  if (hudHidden) return null;

  const palette = PALETTES[suitState.palette];
  const telemetry = computeTelemetry(suitState);

  return (
    <>
      {/* Upper-Left Beveled Telemetry Card */}
      <motion.section
        aria-label="Suit Reactor Telemetry"
        variants={leftTelemetryVariants}
        className="pointer-events-auto fixed top-16 left-5 z-20 hidden w-[268px] md:block md:left-7"
      >
        <div className="hud-panel space-y-3.5 p-4">
          <SegmentedBar
            label="Reactor Output"
            valuePct={telemetry.reactorOutputPct}
            accentHex={palette.uiAccent}
          />
          <SegmentedBar
            label="Repulsor Capacity"
            valuePct={telemetry.repulsorCapacityPct}
            accentHex={palette.uiAccent}
          />
          <SegmentedBar
            label="Thermal Load"
            valuePct={telemetry.thermalLoadPct}
            accentHex={palette.uiAccent}
          />
        </div>

        {/* Camera angle quick presets when inspecting the 3D Chassis */}
        {suitState.viewMode === '3d' && (
          <div
            role="group"
            aria-label="3D Camera Angles"
            className="hud-panel mt-2.5 flex flex-wrap gap-1 p-2"
          >
            {(['full', 'reactor', 'head', 'left', 'right'] as CameraPresetId[]).map(
              (cid) => {
                const active = suitState.cameraPreset === cid;
                return (
                  <button
                    key={cid}
                    type="button"
                    onClick={() => onCameraChange(cid)}
                    aria-pressed={active}
                    className={`rounded px-2 py-1 text-[11px] font-semibold uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-white/15 text-white'
                        : 'text-slate-400 hover:bg-white/8 hover:text-slate-100'
                    }`}
                  >
                    {CAMERA_PRESETS[cid].label.split(' ')[0]}
                  </button>
                );
              },
            )}
          </div>
        )}
      </motion.section>

      {/* Lower-Left Editorial Hero Lockup */}
      <motion.section
        aria-label="Suit Status Overview"
        variants={heroLockupVariants}
        className="pointer-events-none fixed bottom-24 left-5 z-20 hidden max-w-[336px] rounded-lg bg-[#030305]/55 px-3 py-2.5 lg:block lg:left-7"
      >
        <p
          className="font-mono-hud text-xs font-medium tracking-[0.26em] uppercase"
          style={{ color: palette.uiAccent }}
        >
          ARMOR ONLINE
        </p>
        <h1
          className="font-display mt-1 text-5xl font-extrabold tracking-tight text-white xl:text-[54px]"
          style={{
            textShadow: `0 0 24px rgba(255, 255, 255, 0.35), 0 0 42px ${palette.uiPrimary}33`,
          }}
        >
          Suit up.
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-200/90">
          {suitState.viewMode === 'hero'
            ? 'Move to tilt the armor and scroll to zoom. Click the chest reactor to charge it, tap a palm to fire a repulsor, or talk to J.A.R.V.I.S. below.'
            : 'Drag to orbit the 3D Mark III chassis and scroll to zoom. Click hotspots, explode armor plates, or issue commands below.'}
        </p>
      </motion.section>
    </>
  );
}
