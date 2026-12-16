import { useEffect, useState } from 'react';
import {
  Activity,
  Box,
  Eye,
  EyeOff,
  Layers,
  Mic,
  MicOff,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { motion } from 'motion/react';
import { PALETTES, type SuitState, type ViewMode } from '../logic/jarvisCommands';
import { topHudVariants } from '../logic/hudMotionVariants';

interface TopHudBarProps {
  suitState: SuitState;
  bannerText: string;
  voiceListening: boolean;
  hudHidden: boolean;
  onToggleViewMode: (mode: ViewMode) => void;
  onToggleDiagnostics: () => void;
  onToggleShadeTuner: () => void;
  onToggleAudio: () => void;
  onToggleVoice: () => void;
  onToggleHudHidden: () => void;
  onOpenReference: () => void;
}

function formatClock(date: Date): string {
  return date.toLocaleTimeString('en-GB', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function TopHudBar({
  suitState,
  bannerText,
  voiceListening,
  hudHidden,
  onToggleViewMode,
  onToggleDiagnostics,
  onToggleShadeTuner,
  onToggleAudio,
  onToggleVoice,
  onToggleHudHidden,
  onOpenReference,
}: TopHudBarProps) {
  const [clockText, setClockText] = useState<string>(() => formatClock(new Date()));
  const palette = PALETTES[suitState.palette];

  useEffect(() => {
    const id = window.setInterval(() => {
      setClockText(formatClock(new Date()));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <motion.header
      variants={topHudVariants}
      className="pointer-events-none fixed top-0 right-0 left-0 z-30 flex items-center justify-between gap-4 px-5 py-4 md:px-7"
    >
      {/* Zone 1: MARK III Wordmark */}
      <div className="pointer-events-auto flex items-center gap-3 shrink-0">
        <span
          className="font-display text-sm font-bold tracking-[0.26em] uppercase whitespace-nowrap shrink-0 md:text-base"
          style={{
            color: palette.uiPrimary,
            textShadow: `0 0 14px ${palette.uiPrimary}88`,
          }}
        >
          MARK III
        </span>
      </div>

      {/* Zone 2: Subtle Center System Readout */}
      <div className="pointer-events-none hidden items-center justify-center md:flex">
        <span className="font-mono-hud text-xs tracking-[0.28em] text-slate-300/75 uppercase whitespace-nowrap">
          {bannerText}
        </span>
      </div>

      {/* Zone 3: Live Clock + Minimal Mode / Diagnostics / Audio Controls */}
      <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() =>
            onToggleViewMode(suitState.viewMode === 'hero' ? '3d' : 'hero')
          }
          aria-pressed={suitState.viewMode === '3d'}
          aria-label={
            suitState.viewMode === '3d'
              ? 'Switch to Hero Shader'
              : 'Switch to 3D Chassis'
          }
          className="hud-row flex h-7 items-center gap-1.5 px-2.5 text-[11px] font-semibold tracking-wider text-slate-200 uppercase transition-colors hover:text-white whitespace-nowrap shrink-0"
        >
          <Box
            className="h-3.5 w-3.5"
            style={{
              color:
                suitState.viewMode === '3d' ? palette.uiAccent : palette.uiPrimary,
            }}
            aria-hidden="true"
          />
          <span>{suitState.viewMode === '3d' ? 'Hero' : '3D'}</span>
        </button>

        <button
          type="button"
          onClick={onToggleDiagnostics}
          aria-pressed={suitState.diagnosticsOpen}
          aria-label={
            suitState.diagnosticsOpen ? 'Hide Diagnostics' : 'Show Diagnostics'
          }
          title="Toggle Hardware Diagnostics"
          style={
            suitState.diagnosticsOpen
              ? { borderColor: `${palette.uiAccent}66`, color: palette.uiAccent }
              : undefined
          }
          className="flex h-7 w-7 items-center justify-center rounded border border-white/10 bg-black/50 text-slate-300 transition-colors hover:border-white/25 hover:text-white shrink-0"
        >
          <Activity className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onToggleShadeTuner}
          aria-pressed={suitState.shadeTunerOpen}
          aria-label={
            suitState.shadeTunerOpen
              ? 'Hide Shade Calibration'
              : 'Show Shade Calibration'
          }
          title="Tune Color Shade & Contrast"
          style={
            suitState.shadeTunerOpen
              ? { borderColor: `${palette.uiAccent}66`, color: palette.uiAccent }
              : undefined
          }
          className="flex h-7 w-7 items-center justify-center rounded border border-white/10 bg-black/50 text-slate-300 transition-colors hover:border-white/25 hover:text-white shrink-0"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onOpenReference}
          aria-label="Open Suit Reference Plate"
          title="Suit Reference Plate"
          className="flex h-7 w-7 items-center justify-center rounded border border-white/10 bg-black/50 text-slate-300 transition-colors hover:border-white/25 hover:text-white shrink-0"
        >
          <Layers className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onToggleVoice}
          aria-pressed={voiceListening}
          aria-label={voiceListening ? 'Stop Voice Input' : 'Start Voice Command'}
          title="Voice Commands"
          style={
            voiceListening
              ? { borderColor: palette.uiAccent, color: palette.uiAccent }
              : undefined
          }
          className="flex h-7 w-7 items-center justify-center rounded border border-white/10 bg-black/50 text-slate-300 transition-colors hover:border-white/25 hover:text-white shrink-0"
        >
          {voiceListening ? (
            <Mic className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <MicOff className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          onClick={onToggleAudio}
          aria-pressed={suitState.audioEnabled}
          aria-label={suitState.audioEnabled ? 'Mute Audio' : 'Enable Audio'}
          title="Toggle Audio"
          className="flex h-7 w-7 items-center justify-center rounded border border-white/10 bg-black/50 text-slate-300 transition-colors hover:border-white/25 hover:text-white shrink-0"
        >
          {suitState.audioEnabled ? (
            <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <VolumeX className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          onClick={onToggleHudHidden}
          aria-pressed={hudHidden}
          aria-label={hudHidden ? 'Show Controls' : 'Hide Controls'}
          title="Toggle Cinema Mode (H)"
          className="flex h-7 w-7 items-center justify-center rounded border border-white/10 bg-black/50 text-slate-300 transition-colors hover:border-white/25 hover:text-white shrink-0"
        >
          {hudHidden ? (
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>

        <span
          className="font-mono-hud hidden pl-1.5 text-xs tracking-widest text-slate-300 sm:inline-block whitespace-nowrap shrink-0"
          aria-label="System Clock"
        >
          {clockText}
        </span>
      </div>
    </motion.header>
  );
}
