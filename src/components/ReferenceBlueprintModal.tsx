import { X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import {
  COMMAND_HELP_TEXT,
  PALETTES,
  computeTelemetry,
  type SuitState,
} from '../logic/jarvisCommands';

interface ReferenceBlueprintModalProps {
  open: boolean;
  onClose: () => void;
  suitState: SuitState;
}

export function ReferenceBlueprintModal({
  open,
  onClose,
  suitState,
}: ReferenceBlueprintModalProps) {
  const palette = PALETTES[suitState.palette];
  const telemetry = computeTelemetry(suitState);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="schematic-dialog-title"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-2xl overflow-hidden rounded-2xl border border-white/15 bg-[#080d18] text-slate-100 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
              <div>
                <h2
                  id="schematic-dialog-title"
                  className="font-display text-base font-bold text-white"
                >
                  Mark III Reference Schematic & Telemetry
                </h2>
                <p className="text-xs text-slate-400">
                  {palette.label} · Drag 3D viewport to orbit, scroll to zoom, click
                  hotspots to fire or charge
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Schematic"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-300 transition-colors hover:bg-white/12 hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid gap-5 p-5 md:grid-cols-2">
              <div className="relative overflow-hidden rounded-xl border border-white/10 bg-black">
                <img
                  src="/assets/aistudio/2631782_5ba17509.jpg"
                  alt="Mark III Suit Reference Plate"
                  referrerPolicy="no-referrer"
                  className="h-56 w-full object-cover object-top"
                />
                <div className="border-t border-white/10 bg-[#060911] px-3 py-2 text-xs text-slate-400">
                  Reference Armor Stance · Gold-Titanium Chassis
                </div>
              </div>

              <div className="flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <h3 className="font-display text-sm font-semibold text-white">
                    Live Core Diagnostics
                  </h3>
                  <div className="font-mono-hud grid grid-cols-2 gap-2.5 text-xs">
                    <div className="rounded-lg border border-white/10 bg-white/4 p-2.5">
                      <div className="text-slate-400">Capacitor</div>
                      <div className="mt-1 text-sm font-semibold text-white">
                        {telemetry.capacitorPct}%
                      </div>
                    </div>
                    <div className="rounded-lg border border-white/10 bg-white/4 p-2.5">
                      <div className="text-slate-400">Output</div>
                      <div className="mt-1 text-sm font-semibold text-white">
                        {telemetry.outputGw.toFixed(2)} GJ/s
                      </div>
                    </div>
                    <div className="rounded-lg border border-white/10 bg-white/4 p-2.5">
                      <div className="text-slate-400">Core Temp</div>
                      <div className="mt-1 text-sm font-semibold text-white">
                        {telemetry.coreTempK} K
                      </div>
                    </div>
                    <div className="rounded-lg border border-white/10 bg-white/4 p-2.5">
                      <div className="text-slate-400">Integrity</div>
                      <div className="mt-1 text-sm font-semibold text-white">
                        {telemetry.armorIntegrityPct}%
                      </div>
                    </div>
                  </div>
                </div>

                <div className="rounded-lg border border-white/10 bg-black/40 p-3">
                  <div className="text-xs font-medium text-slate-300">
                    Console Directives
                  </div>
                  <p className="font-mono-hud mt-1.5 text-[11px] leading-relaxed text-slate-400">
                    {COMMAND_HELP_TEXT}
                  </p>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
