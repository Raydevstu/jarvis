import { useState, type FormEvent } from 'react';
import { motion } from 'motion/react';
import {
  PALETTES,
  type ArmorPaletteId,
  type ParticleMode,
  type SuitState,
} from '../logic/jarvisCommands';
import {
  bottomTerminalVariants,
  rightActionsVariants,
} from '../logic/hudMotionVariants';
import { DecryptedText } from './motion-blocks/MotionBlocks';

interface ControlDockProps {
  suitState: SuitState;
  consoleOutput: string;
  consoleOk: boolean;
  collapsed: boolean;
  onRunCommand: (command: string) => void;
}

const PALETTE_ORDER: ArmorPaletteId[] = ['crimson', 'gold', 'stealth'];
const PARTICLE_ORDER: ParticleMode[] = ['float', 'orbit', 'repel'];

export function ControlDock({
  suitState,
  consoleOutput,
  consoleOk,
  collapsed,
  onRunCommand,
}: ControlDockProps) {
  const [inputValue, setInputValue] = useState('');
  const palette = PALETTES[suitState.palette];

  if (collapsed) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim()) return;
    onRunCommand(inputValue);
    setInputValue('');
  };

  const nextPalette =
    PALETTE_ORDER[
      (PALETTE_ORDER.indexOf(suitState.palette) + 1) % PALETTE_ORDER.length
    ];
  const nextParticle =
    PARTICLE_ORDER[
      (PARTICLE_ORDER.indexOf(suitState.particles) + 1) % PARTICLE_ORDER.length
    ];

  return (
    <>
      {/* Right-Side Tactical Action Stack (spaced cleanly below DiagnosticsOverlay) */}
      <motion.aside
        aria-label="Armor Quick Actions"
        variants={rightActionsVariants}
        className="pointer-events-auto fixed top-[58%] right-5 z-20 hidden w-[186px] -translate-y-1/2 flex-col gap-1.5 md:flex md:right-7"
      >
        <button
          type="button"
          onClick={() => onRunCommand('fire')}
          className="hud-row flex h-9 items-center justify-between px-3.5 text-left text-sm font-medium text-slate-200 transition-colors hover:text-white whitespace-nowrap shrink-0"
        >
          <span>Fire repulsors</span>
        </button>

        <button
          type="button"
          onClick={() => onRunCommand('unibeam')}
          className="hud-row flex h-9 items-center justify-between px-3.5 text-left text-sm font-medium text-slate-200 transition-colors hover:text-white whitespace-nowrap shrink-0"
        >
          <span>Unibeam</span>
        </button>

        <button
          type="button"
          onClick={() => onRunCommand(suitState.eyesOn ? 'eyes off' : 'eyes on')}
          aria-pressed={suitState.eyesOn}
          style={{
            color: suitState.eyesOn ? palette.uiAccent : undefined,
            borderColor: suitState.eyesOn ? `${palette.uiAccent}55` : undefined,
          }}
          className="hud-row flex h-9 items-center justify-between px-3.5 text-left text-sm font-medium text-slate-200 transition-colors hover:text-white whitespace-nowrap shrink-0"
        >
          <span>{suitState.eyesOn ? 'Eyes on' : 'Eyes off'}</span>
        </button>

        <button
          type="button"
          onClick={() => onRunCommand(`palette ${nextPalette}`)}
          className="hud-row flex h-9 items-center justify-between px-3.5 text-left text-sm font-medium text-slate-200 transition-colors hover:text-white whitespace-nowrap shrink-0"
        >
          <span>Palette: {palette.label}</span>
        </button>

        <button
          type="button"
          onClick={() => onRunCommand(`particles ${nextParticle}`)}
          className="hud-row flex h-9 items-center justify-between px-3.5 text-left text-sm font-medium text-slate-200 transition-colors hover:text-white whitespace-nowrap shrink-0"
        >
          <span>Particles: {suitState.particles}</span>
        </button>

        <button
          type="button"
          onClick={() =>
            onRunCommand(suitState.viewMode === 'hero' ? 'mode 3d' : 'mode hero')
          }
          aria-pressed={suitState.viewMode === '3d'}
          style={{
            color: suitState.viewMode === '3d' ? palette.uiAccent : undefined,
          }}
          className="hud-row flex h-9 items-center justify-between px-3.5 text-left text-sm font-medium text-slate-200 transition-colors hover:text-white whitespace-nowrap shrink-0"
        >
          <span>
            {suitState.viewMode === '3d' ? 'Mode: 3D Suit' : 'Mode: Hero'}
          </span>
        </button>

        <button
          type="button"
          onClick={() =>
            onRunCommand(suitState.exploded ? 'explode off' : 'explode on')
          }
          aria-pressed={suitState.exploded}
          style={{
            color: suitState.exploded ? palette.uiPrimary : undefined,
          }}
          className="hud-row flex h-9 items-center justify-between px-3.5 text-left text-sm font-medium text-slate-200 transition-colors hover:text-white whitespace-nowrap shrink-0"
        >
          <span>{suitState.exploded ? 'Explode: on' : 'Explode: off'}</span>
        </button>
      </motion.aside>

      {/* Bottom-Center J.A.R.V.I.S. Command Terminal + Mobile Action Strip */}
      <motion.aside
        aria-label="Suit Command Dock"
        variants={bottomTerminalVariants}
        className="pointer-events-none fixed right-0 bottom-3 left-0 z-30 flex flex-col items-center px-3 md:bottom-5 md:px-6"
      >
        {/* Mobile-only compact action buttons */}
        <div className="pointer-events-auto mb-2 flex w-full max-w-[560px] flex-wrap items-center justify-center gap-1.5 md:hidden">
          <button
            type="button"
            onClick={() => onRunCommand('charge')}
            className="hud-row px-2.5 py-1.5 text-xs font-medium text-white whitespace-nowrap shrink-0"
          >
            Charge
          </button>
          <button
            type="button"
            onClick={() => onRunCommand('fire')}
            className="hud-row px-2.5 py-1.5 text-xs font-medium text-white whitespace-nowrap shrink-0"
          >
            Fire
          </button>
          <button
            type="button"
            onClick={() => onRunCommand('unibeam')}
            className="hud-row px-2.5 py-1.5 text-xs font-medium text-white whitespace-nowrap shrink-0"
          >
            Unibeam
          </button>
          <button
            type="button"
            onClick={() => onRunCommand(`palette ${nextPalette}`)}
            className="hud-row px-2.5 py-1.5 text-xs font-medium text-white whitespace-nowrap shrink-0"
          >
            {palette.label}
          </button>
          <button
            type="button"
            onClick={() =>
              onRunCommand(suitState.exploded ? 'explode off' : 'explode on')
            }
            className="hud-row px-2.5 py-1.5 text-xs font-medium text-white whitespace-nowrap shrink-0"
          >
            {suitState.exploded ? 'Lock' : 'Explode'}
          </button>
        </div>

        {/* Sleek Beveled J.A.R.V.I.S. Terminal Box */}
        <div className="pointer-events-auto hud-panel w-full max-w-[540px] px-4 py-3">
          <div
            aria-live="polite"
            data-testid="jarvis-console-output"
            className="font-mono-hud flex items-center gap-2.5 truncate text-xs"
          >
            <span className="tracking-widest text-slate-400 shrink-0">
              J.A.R.V.I.S.
            </span>
            <DecryptedText
              text={consoleOutput}
              className="truncate"
              speedMs={14}
            />
            <span
              className="sr-only"
              style={{ color: consoleOk ? palette.uiAccent : '#f87171' }}
            >
              {consoleOutput}
            </span>
          </div>

          <form
            onSubmit={handleSubmit}
            className="mt-1.5 flex items-center gap-2 border-t border-white/10 pt-2"
          >
            <label
              htmlFor="jarvis-command-input"
              className="font-mono-hud text-xs font-semibold tracking-wider whitespace-nowrap shrink-0"
              style={{ color: consoleOk ? palette.uiAccent : '#f87171' }}
            >
              J.A.R.V.I.S. &gt;
            </label>
            <input
              id="jarvis-command-input"
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="charge · fire · unibeam · palette gold · mode 3d · help"
              className="font-mono-hud w-full bg-transparent text-xs text-white placeholder:text-slate-500 focus:outline-none"
            />
            <button
              type="submit"
              className="font-mono-hud rounded border border-white/15 px-2.5 py-0.5 text-[11px] font-medium text-slate-200 transition-colors hover:border-white/35 hover:text-white whitespace-nowrap shrink-0"
            >
              Execute
            </button>
          </form>
        </div>
      </motion.aside>
    </>
  );
}
