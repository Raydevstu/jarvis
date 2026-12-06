import { useEffect, useRef, useState } from 'react';
import { Pause, Play, X } from 'lucide-react';
import { motion } from 'motion/react';
import {
  PALETTES,
  computeTelemetry,
  type SuitState,
} from '../logic/jarvisCommands';
import { diagnosticsOverlayVariants } from '../logic/hudMotionVariants';
import {
  appendSensorReading,
  generateSensorTick,
  seedSensorStream,
  type SensorReading,
} from '../logic/jarvisDiagnostics';

interface DiagnosticsOverlayProps {
  suitState: SuitState;
  onClose: () => void;
}

export function DiagnosticsOverlay({
  suitState,
  onClose,
}: DiagnosticsOverlayProps) {
  const [paused, setPaused] = useState(false);
  const [readings, setReadings] = useState<SensorReading[]>(() =>
    seedSensorStream(suitState, 8),
  );
  const [latencyMs, setLatencyMs] = useState<string>('0.44');

  const tickIndexRef = useRef<number>(8);
  const suitStateRef = useRef<SuitState>(suitState);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const lastBurstRef = useRef<number>(suitState.burstNonce);

  useEffect(() => {
    suitStateRef.current = suitState;
  }, [suitState]);

  // Inject immediate sensor telemetry spike whenever a weapon/reactor burst occurs
  useEffect(() => {
    if (suitState.burstNonce !== lastBurstRef.current) {
      lastBurstRef.current = suitState.burstNonce;
      const idx = tickIndexRef.current++;
      const burstReading = generateSensorTick(suitState, idx, new Date());
      setReadings((prev) => appendSensorReading(prev, burstReading, 28));
    }
  }, [suitState]);

  // Periodic hardware sensor polling stream
  useEffect(() => {
    if (paused) return;
    const interval = window.setInterval(() => {
      const idx = tickIndexRef.current++;
      const next = generateSensorTick(suitStateRef.current, idx, new Date());
      if (next.category === 'LATENCY') {
        setLatencyMs(next.value.replace(' ms', ''));
      }
      setReadings((prev) => appendSensorReading(prev, next, 28));
    }, 650);
    return () => window.clearInterval(interval);
  }, [paused]);

  // Keep stream scrolled to newest hardware sensor entry
  useEffect(() => {
    if (paused) return;
    const el = scrollContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [readings, paused]);

  const palette = PALETTES[suitState.palette];
  const telemetry = computeTelemetry(suitState);

  return (
    <motion.aside
      aria-label="Hardware Sensor Diagnostics"
      data-testid="diagnostics-overlay"
      variants={diagnosticsOverlayVariants}
      exit="exit"
      className="pointer-events-auto fixed top-14 right-3 left-3 z-25 md:top-16 md:right-7 md:left-auto md:w-[292px]"
    >
      <div className="hud-panel p-3.5">
        {/* Header Bar */}
        <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
          <div className="flex items-center gap-2 min-w-0">
            <h2
              className="font-mono-hud text-[11px] font-semibold tracking-[0.18em] uppercase truncate"
              style={{ color: palette.uiAccent }}
            >
              Diagnostics
            </h2>
            <span className="font-mono-hud text-[10px] text-slate-400 whitespace-nowrap">
              {paused ? 'PAUSED' : 'STREAM'}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              aria-pressed={paused}
              aria-label={paused ? 'Resume Sensor Stream' : 'Pause Sensor Stream'}
              className="flex h-6 w-6 items-center justify-center rounded border border-white/10 bg-white/5 text-slate-300 transition-colors hover:border-white/25 hover:text-white"
            >
              {paused ? (
                <Play className="h-3 w-3" aria-hidden="true" />
              ) : (
                <Pause className="h-3 w-3" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Diagnostics"
              className="flex h-6 w-6 items-center justify-center rounded border border-white/10 bg-white/5 text-slate-300 transition-colors hover:border-white/25 hover:text-white"
            >
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Compact Live Metrics Strip */}
        <div className="font-mono-hud mt-2.5 grid grid-cols-3 gap-2 border-b border-white/10 pb-2.5 text-[10px]">
          <div>
            <div className="text-slate-400 uppercase">Thermal</div>
            <div className="mt-0.5 text-xs font-semibold text-white">
              {telemetry.coreTempK} K
            </div>
          </div>
          <div>
            <div className="text-slate-400 uppercase">Output</div>
            <div className="mt-0.5 text-xs font-semibold text-white">
              {telemetry.outputGw.toFixed(2)} GW
            </div>
          </div>
          <div>
            <div className="text-slate-400 uppercase">Latency</div>
            <div
              className="mt-0.5 text-xs font-semibold"
              style={{ color: palette.uiAccent }}
            >
              {latencyMs} ms
            </div>
          </div>
        </div>

        {/* Scrolling Hardware Sensor Log */}
        <div
          ref={scrollContainerRef}
          data-testid="diagnostics-sensor-feed"
          className="hud-scroll font-mono-hud mt-2 h-[112px] space-y-1.5 overflow-y-auto pr-1 text-[10px] leading-tight"
        >
          {readings.map((item) => {
            const statusColor =
              item.status === 'PEAK'
                ? palette.uiPrimary
                : item.status === 'ELEVATED'
                  ? '#fbbf24'
                  : palette.uiAccent;

            return (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 border-b border-white/5 pb-1 last:border-b-0"
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-slate-500 shrink-0">
                    {item.timestamp.slice(3, 8)}
                  </span>
                  <span className="truncate font-medium text-slate-200">
                    {item.channel}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-semibold text-white">{item.value}</span>
                  <span
                    className="w-[46px] text-right text-[9px] font-semibold tracking-wider"
                    style={{ color: statusColor }}
                  >
                    {item.status}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </motion.aside>
  );
}
