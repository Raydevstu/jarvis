import { useEffect } from 'react';
import { motion } from 'motion/react';
import { DecryptedText } from './motion-blocks/MotionBlocks';

interface BootSequenceOverlayProps {
  onComplete: () => void;
  accentHex: string;
}

export function BootSequenceOverlay({
  onComplete,
  accentHex,
}: BootSequenceOverlayProps) {
  useEffect(() => {
    const timer = window.setTimeout(onComplete, 1650);
    return () => window.clearTimeout(timer);
  }, [onComplete]);

  return (
    <motion.div
      data-testid="boot-sequence-overlay"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#05070c]/95 px-6"
    >
      <div className="flex w-full max-w-md flex-col items-center border border-white/12 bg-[#080d18] p-8 text-center rounded-2xl">
        {/* Calibrating Arc Reactor Emblem */}
        <motion.svg
          viewBox="0 0 120 120"
          className="h-24 w-24"
          initial={{ rotate: -40, opacity: 0.4, scale: 0.9 }}
          animate={{ rotate: 180, opacity: 1, scale: 1 }}
          transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1] }}
        >
          <circle
            cx="60"
            cy="60"
            r="48"
            fill="none"
            stroke="rgba(148,163,184,0.22)"
            strokeWidth="2"
          />
          <circle
            cx="60"
            cy="60"
            r="38"
            fill="none"
            stroke={accentHex}
            strokeWidth="3"
            strokeDasharray="18 10"
          />
          <circle
            cx="60"
            cy="60"
            r="16"
            fill="none"
            stroke={accentHex}
            strokeWidth="2.5"
          />
        </motion.svg>

        <h1 className="font-display mt-5 text-2xl font-bold tracking-wide text-white">
          <DecryptedText text="J.A.R.V.I.S. Mark III" speedMs={24} />
        </h1>
        <p className="font-mono-hud mt-2 text-xs text-slate-400">
          Initializing gold-titanium alloy telemetry and palladium core shaders
        </p>

        <div className="mt-6 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 1.45, ease: [0.16, 1, 0.3, 1] }}
            style={{ backgroundColor: accentHex, transformOrigin: 'left center' }}
            className="h-full w-full"
          />
        </div>

        <button
          type="button"
          onClick={onComplete}
          className="mt-6 rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
        >
          Enter Workshop
        </button>
      </div>
    </motion.div>
  );
}
