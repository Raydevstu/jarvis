import { RotateCcw, X } from 'lucide-react';
import { motion } from 'motion/react';
import {
  PALETTES,
  type ShaderToneConfig,
  type SuitState,
} from '../logic/jarvisCommands';
import { leftTelemetryVariants } from '../logic/hudMotionVariants';

interface ShadeTunerPanelProps {
  suitState: SuitState;
  onUpdateTone: (patch: Partial<ShaderToneConfig>) => void;
  onResetTone: () => void;
  onClose: () => void;
}

function ToneSlider({
  id,
  label,
  valueText,
  value,
  min,
  max,
  step,
  accentHex,
  onChange,
}: {
  id: string;
  label: string;
  valueText: string;
  value: number;
  min: number;
  max: number;
  step: number;
  accentHex: string;
  onChange: (val: number) => void;
}) {
  return (
    <div className="space-y-1">
      <div className="font-mono-hud flex items-center justify-between text-[10px] tracking-[0.14em] uppercase">
        <label htmlFor={id} className="text-slate-300/85">
          {label}
        </label>
        <span className="font-semibold text-white">{valueText}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ accentColor: accentHex }}
        className="h-1.5 w-full cursor-pointer appearance-none rounded bg-white/12"
      />
    </div>
  );
}

export function ShadeTunerPanel({
  suitState,
  onUpdateTone,
  onResetTone,
  onClose,
}: ShadeTunerPanelProps) {
  const palette = PALETTES[suitState.palette];
  const { contrast, brightness, saturation, hueShift } = suitState.shaderTone;

  return (
    <motion.aside
      aria-label="Armor Shade Calibration"
      data-testid="shade-tuner-panel"
      variants={leftTelemetryVariants}
      exit="exit"
      className="pointer-events-auto fixed top-[248px] left-5 z-25 w-[268px] md:left-7"
    >
      <div className="hud-panel space-y-2.5 p-3.5">
        <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
          <h2
            className="font-mono-hud text-[11px] font-semibold tracking-[0.16em] uppercase truncate"
            style={{ color: palette.uiAccent }}
          >
            Shade &amp; Contrast
          </h2>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onResetTone}
              aria-label="Reset Shade Calibration"
              title="Reset to calibrated studio shade"
              className="flex h-6 w-6 items-center justify-center rounded border border-white/10 bg-white/5 text-slate-300 transition-colors hover:border-white/25 hover:text-white"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Shade Calibration"
              className="flex h-6 w-6 items-center justify-center rounded border border-white/10 bg-white/5 text-slate-300 transition-colors hover:border-white/25 hover:text-white"
            >
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          </div>
        </div>

        <ToneSlider
          id="shade-contrast-slider"
          label="Contrast"
          valueText={`${Math.round(contrast * 100)}%`}
          value={contrast}
          min={0.5}
          max={1.45}
          step={0.01}
          accentHex={palette.uiAccent}
          onChange={(v) => onUpdateTone({ contrast: v })}
        />

        <ToneSlider
          id="shade-hue-slider"
          label="Color Shade"
          valueText={`${hueShift > 0 ? '+' : ''}${hueShift}°`}
          value={hueShift}
          min={-180}
          max={180}
          step={1}
          accentHex={palette.uiPrimary}
          onChange={(v) => onUpdateTone({ hueShift: v })}
        />

        <ToneSlider
          id="shade-brightness-slider"
          label="Shadow Lift"
          valueText={`${Math.round(brightness * 100)}%`}
          value={brightness}
          min={0.75}
          max={1.45}
          step={0.01}
          accentHex={palette.uiAccent}
          onChange={(v) => onUpdateTone({ brightness: v })}
        />

        <ToneSlider
          id="shade-saturation-slider"
          label="Saturation"
          valueText={`${Math.round(saturation * 100)}%`}
          value={saturation}
          min={0.3}
          max={1.5}
          step={0.01}
          accentHex={palette.uiAccent}
          onChange={(v) => onUpdateTone({ saturation: v })}
        />
      </div>
    </motion.aside>
  );
}
