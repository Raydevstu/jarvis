import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { playJarvisCue, speakJarvis } from './audio/jarvisAudio';
import { BootSequenceOverlay } from './components/BootSequenceOverlay';
import { ConstellationParticles } from './components/ConstellationParticles';
import { ControlDock } from './components/ControlDock';
import { DiagnosticsOverlay } from './components/DiagnosticsOverlay';
import { HeroShaderStage } from './components/HeroShaderStage';
import { MarkIIICanvas } from './components/MarkIIICanvas';
import { SparkBurstOverlay } from './components/motion-blocks/MotionBlocks';
import { ReferenceBlueprintModal } from './components/ReferenceBlueprintModal';
import { ShadeTunerPanel } from './components/ShadeTunerPanel';
import { TelemetryPanel } from './components/TelemetryPanel';
import { TopHudBar } from './components/TopHudBar';
import { hudContainerVariants } from './logic/hudMotionVariants';
import {
  DEFAULT_SHADER_TONE,
  INITIAL_SUIT_STATE,
  PALETTES,
  clampShaderTone,
  executeJarvisCommand,
  type CameraPresetId,
  type HotspotId,
  type ShaderToneConfig,
  type SuitState,
  type ViewMode,
} from './logic/jarvisCommands';
import { startVoiceListener } from './utils/voiceCommands';

function shouldSkipBoot(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return params.get('autostart') === '1';
}

function getInitialSuitState(): SuitState {
  const width = typeof window !== 'undefined' ? window.innerWidth : 1440;
  return {
    ...INITIAL_SUIT_STATE,
    diagnosticsOpen: width >= 768,
    shadeTunerOpen: width >= 1024,
  };
}

export default function App() {
  const [suitState, setSuitState] = useState<SuitState>(getInitialSuitState);
  const [booted, setBooted] = useState<boolean>(shouldSkipBoot);
  const [consoleOutput, setConsoleOutput] = useState<string>(
    'J.A.R.V.I.S. online. Type help to see commands.',
  );
  const [bannerText, setBannerText] = useState<string>('REACTOR CHARGED');
  const [consoleOk, setConsoleOk] = useState<boolean>(true);
  const [hudHidden, setHudHidden] = useState<boolean>(false);
  const [referenceOpen, setReferenceOpen] = useState<boolean>(false);
  const [voiceListening, setVoiceListening] = useState<boolean>(false);

  const suitStateRef = useRef<SuitState>(suitState);
  const stopVoiceRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    suitStateRef.current = suitState;
  }, [suitState]);

  const runCommand = useCallback((raw: string) => {
    const res = executeJarvisCommand(raw, suitStateRef.current);
    setSuitState(res.nextState);
    suitStateRef.current = res.nextState;
    setConsoleOutput(res.output);
    setBannerText(res.bannerText);
    setConsoleOk(res.ok);
    if (res.soundCue) {
      playJarvisCue(res.soundCue, res.nextState.audioEnabled);
    }
    if (res.speechText) {
      speakJarvis(res.speechText, res.nextState.audioEnabled);
    }
  }, []);

  const handleHotspotActivate = useCallback(
    (id: HotspotId) => {
      if (id === 'reactor') runCommand('charge');
      else if (id === 'left-palm') runCommand('fire left');
      else if (id === 'right-palm') runCommand('fire right');
      else if (id === 'helmet') {
        runCommand(suitStateRef.current.eyesOn ? 'eyes off' : 'eyes on');
      }
    },
    [runCommand],
  );

  const handleToggleViewMode = useCallback(
    (mode: ViewMode) => {
      runCommand(`mode ${mode}`);
    },
    [runCommand],
  );

  const handleToggleDiagnostics = useCallback(() => {
    runCommand(
      suitStateRef.current.diagnosticsOpen ? 'diagnostics off' : 'diagnostics on',
    );
  }, [runCommand]);

  const handleToggleShadeTuner = useCallback(() => {
    runCommand(suitStateRef.current.shadeTunerOpen ? 'shade off' : 'shade on');
  }, [runCommand]);

  const handleUpdateShaderTone = useCallback(
    (patch: Partial<ShaderToneConfig>) => {
      setSuitState((prev) => ({
        ...prev,
        shaderTone: clampShaderTone(patch, prev.shaderTone),
      }));
    },
    [],
  );

  const handleResetShaderTone = useCallback(() => {
    setSuitState((prev) => ({
      ...prev,
      shaderTone: DEFAULT_SHADER_TONE,
    }));
    setConsoleOutput('Hero shader contrast and color shades reset to calibrated profile.');
    setBannerText('SHADE CALIBRATED');
  }, []);

  const handleCameraChange = useCallback(
    (id: CameraPresetId) => {
      runCommand(`camera ${id}`);
    },
    [runCommand],
  );

  const handleToggleAudio = useCallback(() => {
    setSuitState((prev) => {
      const next = { ...prev, audioEnabled: !prev.audioEnabled };
      if (next.audioEnabled) playJarvisCue('toggle', true);
      return next;
    });
  }, []);

  const handleToggleVoice = useCallback(() => {
    if (voiceListening) {
      stopVoiceRef.current?.();
      stopVoiceRef.current = null;
      setVoiceListening(false);
      return;
    }
    stopVoiceRef.current = startVoiceListener(
      (cmd) => runCommand(cmd),
      (listening, note) => {
        setVoiceListening(listening);
        if (note) {
          setConsoleOutput(note);
          setConsoleOk(true);
        }
      },
    );
  }, [voiceListening, runCommand]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'h' || e.key === 'H') {
        setHudHidden((c) => !c);
      } else if (e.key === 'Escape' && referenceOpen) {
        setReferenceOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [referenceOpen]);

  useEffect(() => {
    return () => {
      stopVoiceRef.current?.();
    };
  }, []);

  const palette = PALETTES[suitState.palette];
  const hudCssVars = {
    '--hud-primary': palette.uiPrimary,
    '--hud-accent': palette.uiAccent,
  } as CSSProperties;

  return (
    <main
      data-palette={suitState.palette}
      data-eyes={suitState.eyesOn ? 'on' : 'off'}
      data-exploded={String(suitState.exploded)}
      data-diagnostics={String(suitState.diagnosticsOpen)}
      data-booted={String(booted)}
      data-particles={suitState.particles}
      data-camera={suitState.cameraPreset}
      data-mode={suitState.viewMode}
      data-burst={suitState.activeBurst}
      data-charge={suitState.reactorCharge}
      style={hudCssVars}
      className="relative h-screen w-screen overflow-hidden bg-[#030305] text-[#f3e9ea]"
    >
      {/* Active Viewport: Hero GLSL Shader Stage (default) OR Full 3D Rotatable Mark III Chassis */}
      {suitState.viewMode === 'hero' ? (
        <HeroShaderStage
          suitState={suitState}
          onHotspotActivate={handleHotspotActivate}
        />
      ) : (
        <MarkIIICanvas
          suitState={suitState}
          onHotspotActivate={handleHotspotActivate}
          showHotspotMarkers={booted && !hudHidden}
        />
      )}

      {/* Constellation Particle Network Overlay */}
      <ConstellationParticles suitState={suitState} />

      {/* Radial Spark Burst FX on weapon / reactor activation */}
      <SparkBurstOverlay
        burstNonce={suitState.burstNonce}
        accentHex={palette.uiAccent}
      />

      {/* Orchestrated Staggered HUD Entrance Layer */}
      <motion.div
        data-testid="hud-stagger-container"
        variants={hudContainerVariants}
        initial="hidden"
        animate={booted ? 'visible' : 'hidden'}
        className="pointer-events-none fixed inset-0 z-25"
      >
        <TopHudBar
          suitState={suitState}
          bannerText={bannerText}
          voiceListening={voiceListening}
          hudHidden={hudHidden}
          onToggleViewMode={handleToggleViewMode}
          onToggleDiagnostics={handleToggleDiagnostics}
          onToggleShadeTuner={handleToggleShadeTuner}
          onToggleAudio={handleToggleAudio}
          onToggleVoice={handleToggleVoice}
          onToggleHudHidden={() => setHudHidden((v) => !v)}
          onOpenReference={() => setReferenceOpen(true)}
        />

        <TelemetryPanel
          suitState={suitState}
          hudHidden={hudHidden}
          onCameraChange={handleCameraChange}
        />

        <AnimatePresence>
          {suitState.shadeTunerOpen && !hudHidden && (
            <ShadeTunerPanel
              key="shade-tuner-panel"
              suitState={suitState}
              onUpdateTone={handleUpdateShaderTone}
              onResetTone={handleResetShaderTone}
              onClose={() => runCommand('shade off')}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {suitState.diagnosticsOpen && !hudHidden && (
            <DiagnosticsOverlay
              suitState={suitState}
              onClose={() => runCommand('diagnostics off')}
            />
          )}
        </AnimatePresence>

        <ControlDock
          suitState={suitState}
          consoleOutput={consoleOutput}
          consoleOk={consoleOk}
          collapsed={hudHidden}
          onRunCommand={runCommand}
        />
      </motion.div>

      {/* Suit Schematic & Live Core Diagnostics Modal */}
      <ReferenceBlueprintModal
        open={referenceOpen}
        onClose={() => setReferenceOpen(false)}
        suitState={suitState}
      />

      {/* Calibration Boot Sequence Overlay */}
      <AnimatePresence>
        {!booted && (
          <BootSequenceOverlay
            onComplete={() => setBooted(true)}
            accentHex={palette.uiAccent}
          />
        )}
      </AnimatePresence>
    </main>
  );
}
