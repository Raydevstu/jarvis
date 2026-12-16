export type ArmorPaletteId = 'crimson' | 'gold' | 'stealth';
export type ParticleMode = 'float' | 'orbit' | 'repel';
export type CameraPresetId = 'full' | 'reactor' | 'head' | 'left' | 'right';
export type HotspotId = 'reactor' | 'left-palm' | 'right-palm' | 'helmet';
export type ViewMode = 'hero' | '3d';
export type WeaponBurstKind =
  | 'none'
  | 'repulsor-left'
  | 'repulsor-right'
  | 'repulsor-both'
  | 'unibeam';

export interface ArmorPaletteSpec {
  id: ArmorPaletteId;
  label: string;
  primaryHex: string;
  secondaryHex: string;
  frameHex: string;
  energyHex: string;
  rimHex: string;
  uiPrimary: string;
  uiAccent: string;
  uiSecondary: string;
  roughnessPrimary: number;
  metalnessPrimary: number;
}

export const PALETTES: Record<ArmorPaletteId, ArmorPaletteSpec> = {
  crimson: {
    id: 'crimson',
    label: 'Crimson',
    primaryHex: '#9c141c',
    secondaryHex: '#b8861e',
    frameHex: '#1d2430',
    energyHex: '#6dffd0',
    rimHex: '#ff2a3a',
    uiPrimary: '#ff2a3a',
    uiAccent: '#6dffd0',
    uiSecondary: '#ff2a3a',
    roughnessPrimary: 0.24,
    metalnessPrimary: 0.86,
  },
  gold: {
    id: 'gold',
    label: 'Gold',
    primaryHex: '#b5831c',
    secondaryHex: '#c8d1de',
    frameHex: '#212630',
    energyHex: '#fde68a',
    rimHex: '#fbbf24',
    uiPrimary: '#fbbf24',
    uiAccent: '#fde68a',
    uiSecondary: '#f59e0b',
    roughnessPrimary: 0.24,
    metalnessPrimary: 0.88,
  },
  stealth: {
    id: 'stealth',
    label: 'Stealth',
    primaryHex: '#1b2230',
    secondaryHex: '#475569',
    frameHex: '#0f141d',
    energyHex: '#38bdf8',
    rimHex: '#60a5fa',
    uiPrimary: '#60a5fa',
    uiAccent: '#38bdf8',
    uiSecondary: '#94a3b8',
    roughnessPrimary: 0.42,
    metalnessPrimary: 0.72,
  },
};

export interface ShaderToneConfig {
  contrast: number;
  brightness: number;
  saturation: number;
  hueShift: number;
}

export const DEFAULT_SHADER_TONE: ShaderToneConfig = {
  contrast: 0.84,
  brightness: 1.08,
  saturation: 1.0,
  hueShift: 0,
};

export function clampShaderTone(
  partial: Partial<ShaderToneConfig>,
  base: ShaderToneConfig = DEFAULT_SHADER_TONE,
): ShaderToneConfig {
  const clamp = (v: number, min: number, max: number) =>
    Math.min(max, Math.max(min, v));
  return {
    contrast: Number(
      clamp(partial.contrast ?? base.contrast, 0.5, 1.45).toFixed(2),
    ),
    brightness: Number(
      clamp(partial.brightness ?? base.brightness, 0.75, 1.45).toFixed(2),
    ),
    saturation: Number(
      clamp(partial.saturation ?? base.saturation, 0.3, 1.5).toFixed(2),
    ),
    hueShift: Math.round(clamp(partial.hueShift ?? base.hueShift, -180, 180)),
  };
}

export interface SuitState {
  palette: ArmorPaletteId;
  reactorCharge: number;
  eyesOn: boolean;
  exploded: boolean;
  diagnosticsOpen: boolean;
  shadeTunerOpen: boolean;
  shaderTone: ShaderToneConfig;
  particles: ParticleMode;
  cameraPreset: CameraPresetId;
  viewMode: ViewMode;
  audioEnabled: boolean;
  selectedHotspot: HotspotId | null;
  activeBurst: WeaponBurstKind;
  burstNonce: number;
}

export const INITIAL_SUIT_STATE: SuitState = {
  palette: 'crimson',
  reactorCharge: 98,
  eyesOn: true,
  exploded: false,
  diagnosticsOpen: true,
  shadeTunerOpen: true,
  shaderTone: DEFAULT_SHADER_TONE,
  particles: 'float',
  cameraPreset: 'full',
  viewMode: 'hero',
  audioEnabled: true,
  selectedHotspot: null,
  activeBurst: 'none',
  burstNonce: 0,
};

export interface TelemetrySnapshot {
  reactorOutputPct: number;
  repulsorCapacityPct: number;
  thermalLoadPct: number;
  outputGw: number;
  coreTempK: number;
  capacitorPct: number;
  armorIntegrityPct: number;
}

export function computeTelemetry(state: SuitState): TelemetrySnapshot {
  const chargeFactor = Math.max(0, Math.min(100, state.reactorCharge)) / 100;
  const burstBonus =
    state.activeBurst === 'unibeam'
      ? 2.4
      : state.activeBurst !== 'none'
        ? 0.9
        : 0;
  const outputGw = Number((0.8 + chargeFactor * 3.2 + burstBonus).toFixed(2));
  const coreTempK = Math.round(310 + chargeFactor * 490 + burstBonus * 140);
  const capacitorPct = Math.round(state.reactorCharge);
  const armorIntegrityPct = state.exploded ? 98 : 100;

  const reactorOutputPct = Math.min(
    100,
    Math.round(state.reactorCharge * 0.98 + (state.activeBurst === 'unibeam' ? 2 : 0)),
  );
  const repulsorCapacityPct = Math.min(
    100,
    Math.max(
      18,
      Math.round(
        state.activeBurst === 'unibeam'
          ? state.reactorCharge - 12
          : state.activeBurst !== 'none'
            ? state.reactorCharge - 4
            : Math.min(100, state.reactorCharge + 2),
      ),
    ),
  );
  const thermalLoadPct = Math.min(
    99,
    Math.round(
      24 +
        chargeFactor * 10 +
        (state.activeBurst === 'unibeam'
          ? 44
          : state.activeBurst !== 'none'
            ? 22
            : 0),
    ),
  );

  return {
    reactorOutputPct,
    repulsorCapacityPct,
    thermalLoadPct,
    outputGw,
    coreTempK,
    capacitorPct,
    armorIntegrityPct,
  };
}

export interface CommandExecutionResult {
  nextState: SuitState;
  output: string;
  bannerText: string;
  ok: boolean;
  soundCue?:
    | 'charge'
    | 'repulsor'
    | 'unibeam'
    | 'explode'
    | 'toggle'
    | 'palette'
    | 'error';
  speechText?: string;
}

export const COMMAND_HELP_TEXT =
  'charge · fire · unibeam · eyes on|off · palette crimson|gold|stealth · contrast 0.5-1.45 · hue -180..180 · diagnostics on|off · mode hero|3d';

export function executeJarvisCommand(
  rawInput: string,
  currentState: SuitState,
): CommandExecutionResult {
  const normalized = rawInput.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!normalized) {
    return {
      nextState: currentState,
      output: 'Awaiting directive. Type "help" for available commands.',
      bannerText: 'AWAITING DIRECTIVE',
      ok: false,
    };
  }

  const tokens = normalized.split(' ');
  const cmd = tokens[0];
  const arg = tokens[1];

  if (cmd === 'help' || cmd === '?') {
    return {
      nextState: currentState,
      output: COMMAND_HELP_TEXT,
      bannerText: 'COMMAND INDEX READY',
      ok: true,
      soundCue: 'toggle',
    };
  }

  if (cmd === 'status') {
    const telemetry = computeTelemetry(currentState);
    return {
      nextState: currentState,
      output: `${PALETTES[currentState.palette].label} · Output ${telemetry.reactorOutputPct}% · Capacity ${telemetry.repulsorCapacityPct}% · Thermal ${telemetry.thermalLoadPct}% · Mode ${currentState.viewMode.toUpperCase()}.`,
      bannerText: 'DIAGNOSTICS NOMINAL',
      ok: true,
      soundCue: 'toggle',
    };
  }

  if (cmd === 'charge' || normalized === 'charge reactor') {
    return {
      nextState: {
        ...currentState,
        reactorCharge: 100,
        activeBurst: 'none',
        burstNonce: currentState.burstNonce + 1,
        selectedHotspot: 'reactor',
      },
      output: 'Arc Reactor capacitor charged to 100%. Output stabilized at 4.00 GJ/s.',
      bannerText: 'REACTOR CHARGED',
      ok: true,
      soundCue: 'charge',
      speechText: 'Arc reactor at full capacity.',
    };
  }

  if (cmd === 'fire' || cmd === 'repulsor' || cmd === 'repulsors') {
    let burst: WeaponBurstKind = 'repulsor-both';
    let hotspot: HotspotId = 'right-palm';
    let label = 'Bilateral palm repulsors';

    if (arg === 'left') {
      burst = 'repulsor-left';
      hotspot = 'left-palm';
      label = 'Left palm repulsor';
    } else if (arg === 'right') {
      burst = 'repulsor-right';
      hotspot = 'right-palm';
      label = 'Right palm repulsor';
    }

    const nextCharge = Math.max(32, currentState.reactorCharge - 6);
    return {
      nextState: {
        ...currentState,
        reactorCharge: nextCharge,
        activeBurst: burst,
        burstNonce: currentState.burstNonce + 1,
        selectedHotspot: hotspot,
      },
      output: `${label} fired. Plasma pulse nominal.`,
      bannerText: 'REPULSORS FIRED',
      ok: true,
      soundCue: 'repulsor',
      speechText: `${label} fired.`,
    };
  }

  if (cmd === 'unibeam' || normalized === 'chest beam') {
    const nextCharge = Math.max(40, currentState.reactorCharge - 16);
    return {
      nextState: {
        ...currentState,
        reactorCharge: nextCharge,
        activeBurst: 'unibeam',
        burstNonce: currentState.burstNonce + 1,
        selectedHotspot: 'reactor',
      },
      output: 'Chest RT Unibeam discharged at peak aperture. Thermal venting active.',
      bannerText: 'UNIBEAM DISCHARGED',
      ok: true,
      soundCue: 'unibeam',
      speechText: 'Unibeam engaged.',
    };
  }

  if (cmd === 'eyes' || cmd === 'optics') {
    let nextEyes = !currentState.eyesOn;
    if (arg === 'on') nextEyes = true;
    else if (arg === 'off') nextEyes = false;
    else if (arg !== undefined) {
      return {
        nextState: currentState,
        output: 'Usage: eyes on | eyes off',
        bannerText: 'INVALID PARAMETER',
        ok: false,
        soundCue: 'error',
      };
    }

    return {
      nextState: {
        ...currentState,
        eyesOn: nextEyes,
        selectedHotspot: 'helmet',
      },
      output: `Helmet optical array ${nextEyes ? 'activated' : 'powered down'}.`,
      bannerText: nextEyes ? 'OPTICS ONLINE' : 'OPTICS STANDBY',
      ok: true,
      soundCue: 'toggle',
    };
  }

  if (cmd === 'palette' || cmd === 'finish' || cmd === 'suit') {
    const aliasMap: Record<string, ArmorPaletteId> = {
      crimson: 'crimson',
      red: 'crimson',
      mark3: 'crimson',
      gold: 'gold',
      midas: 'gold',
      titanium: 'gold',
      stealth: 'stealth',
      obsidian: 'stealth',
      dark: 'stealth',
    };

    const resolved = arg ? aliasMap[arg] : undefined;
    if (!resolved) {
      return {
        nextState: currentState,
        output: 'Usage: palette crimson | gold | stealth',
        bannerText: 'INVALID PALETTE',
        ok: false,
        soundCue: 'error',
      };
    }

    return {
      nextState: {
        ...currentState,
        palette: resolved,
      },
      output: `Armor alloy profile switched to ${PALETTES[resolved].label}.`,
      bannerText: `ALLOY: ${PALETTES[resolved].label.toUpperCase()}`,
      ok: true,
      soundCue: 'palette',
      speechText: `Switching to ${PALETTES[resolved].label}.`,
    };
  }

  if (cmd === 'particles' || cmd === 'field') {
    if (arg !== 'float' && arg !== 'orbit' && arg !== 'repel') {
      return {
        nextState: currentState,
        output: 'Usage: particles float | orbit | repel',
        bannerText: 'INVALID PHYSICS',
        ok: false,
        soundCue: 'error',
      };
    }

    return {
      nextState: {
        ...currentState,
        particles: arg,
      },
      output: `Quantum particle field set to ${arg.toUpperCase()} physics.`,
      bannerText: `PARTICLES: ${arg.toUpperCase()}`,
      ok: true,
      soundCue: 'toggle',
    };
  }

  if (cmd === 'mode' || cmd === 'viewmode' || cmd === '3d' || cmd === 'hero') {
    const modeArg = cmd === '3d' || cmd === 'hero' ? cmd : arg;
    const resolved: ViewMode | undefined =
      modeArg === '3d' || modeArg === 'chassis'
        ? '3d'
        : modeArg === 'hero' || modeArg === 'shader'
          ? 'hero'
          : undefined;

    if (!resolved) {
      return {
        nextState: currentState,
        output: 'Usage: mode hero | 3d',
        bannerText: 'INVALID MODE',
        ok: false,
        soundCue: 'error',
      };
    }

    return {
      nextState: {
        ...currentState,
        viewMode: resolved,
      },
      output:
        resolved === '3d'
          ? '3D Mark III Chassis viewport active. Drag to orbit or trigger Explode.'
          : 'Hero Shader stage active. Move pointer to tilt and scroll to zoom.',
      bannerText: resolved === '3d' ? '3D CHASSIS ACTIVE' : 'HERO SHADER ACTIVE',
      ok: true,
      soundCue: 'toggle',
    };
  }

  if (cmd === 'explode' || cmd === 'disassemble' || cmd === 'diagnostic') {
    let nextExploded = !currentState.exploded;
    if (arg === 'on' || arg === 'open') nextExploded = true;
    else if (arg === 'off' || arg === 'close') nextExploded = false;
    else if (arg !== undefined) {
      return {
        nextState: currentState,
        output: 'Usage: explode on | off',
        bannerText: 'INVALID PARAMETER',
        ok: false,
        soundCue: 'error',
      };
    }

    return {
      nextState: {
        ...currentState,
        exploded: nextExploded,
        viewMode: nextExploded ? '3d' : currentState.viewMode,
      },
      output: nextExploded
        ? 'Armor plate actuators disengaged in 3D schematic mode.'
        : 'Armor chassis locked and sealed.',
      bannerText: nextExploded ? 'CHASSIS SEPARATED' : 'CHASSIS LOCKED',
      ok: true,
      soundCue: 'explode',
    };
  }

  if (cmd === 'camera' || cmd === 'cam' || cmd === 'view') {
    const camMap: Record<string, CameraPresetId> = {
      full: 'full',
      reset: 'full',
      body: 'full',
      reactor: 'reactor',
      chest: 'reactor',
      core: 'reactor',
      head: 'head',
      helmet: 'head',
      visor: 'head',
      left: 'left',
      right: 'right',
    };
    const resolved = arg ? camMap[arg] : undefined;
    if (!resolved) {
      return {
        nextState: currentState,
        output: 'Usage: camera full | reactor | head | left | right',
        bannerText: 'INVALID CAMERA',
        ok: false,
        soundCue: 'error',
      };
    }

    return {
      nextState: {
        ...currentState,
        cameraPreset: resolved,
        viewMode: '3d',
      },
      output: `3D optical camera locked onto ${resolved.toUpperCase()} view.`,
      bannerText: `CAMERA: ${resolved.toUpperCase()}`,
      ok: true,
      soundCue: 'toggle',
    };
  }

  if (cmd === 'diagnostics' || cmd === 'sensors' || cmd === 'telemetry') {
    let nextOpen = !currentState.diagnosticsOpen;
    if (arg === 'on' || arg === 'open' || arg === 'show') nextOpen = true;
    else if (arg === 'off' || arg === 'close' || arg === 'hide') nextOpen = false;
    else if (arg !== undefined) {
      return {
        nextState: currentState,
        output: 'Usage: diagnostics on | off',
        bannerText: 'INVALID PARAMETER',
        ok: false,
        soundCue: 'error',
      };
    }

    return {
      nextState: {
        ...currentState,
        diagnosticsOpen: nextOpen,
      },
      output: nextOpen
        ? 'Hardware sensor diagnostics stream opened.'
        : 'Hardware sensor diagnostics stream minimized.',
      bannerText: nextOpen ? 'SENSORS STREAMING' : 'SENSORS MINIMIZED',
      ok: true,
      soundCue: 'toggle',
    };
  }

  if (cmd === 'shade' || cmd === 'tuner') {
    if (arg === 'reset') {
      return {
        nextState: {
          ...currentState,
          shaderTone: DEFAULT_SHADER_TONE,
        },
        output: 'Hero shader contrast and color shades reset to calibrated studio profile.',
        bannerText: 'SHADE CALIBRATED',
        ok: true,
        soundCue: 'toggle',
      };
    }
    const nextOpen =
      arg === 'on' || arg === 'open'
        ? true
        : arg === 'off' || arg === 'close'
          ? false
          : !currentState.shadeTunerOpen;
    return {
      nextState: {
        ...currentState,
        shadeTunerOpen: nextOpen,
      },
      output: nextOpen
        ? 'Color shade & contrast calibration tuner opened.'
        : 'Color shade & contrast tuner minimized.',
      bannerText: nextOpen ? 'SHADE TUNER OPEN' : 'SHADE TUNER CLOSED',
      ok: true,
      soundCue: 'toggle',
    };
  }

  if (cmd === 'contrast' || cmd === 'hue' || cmd === 'brightness' || cmd === 'saturation') {
    const val = Number(arg);
    if (!Number.isFinite(val)) {
      return {
        nextState: currentState,
        output: `Usage: ${cmd} <number>`,
        bannerText: 'INVALID VALUE',
        ok: false,
        soundCue: 'error',
      };
    }
    const patch =
      cmd === 'contrast'
        ? { contrast: val }
        : cmd === 'hue'
          ? { hueShift: val }
          : cmd === 'brightness'
            ? { brightness: val }
            : { saturation: val };
    const nextTone = clampShaderTone(patch, currentState.shaderTone);
    return {
      nextState: {
        ...currentState,
        shaderTone: nextTone,
      },
      output: `Shader ${cmd} calibrated (Contrast ${nextTone.contrast}, Hue ${nextTone.hueShift}°).`,
      bannerText: `${cmd.toUpperCase()} UPDATED`,
      ok: true,
      soundCue: 'toggle',
    };
  }

  return {
    nextState: currentState,
    output: `Unrecognized directive "${rawInput.trim()}". Type "help" for commands.`,
    bannerText: 'UNKNOWN DIRECTIVE',
    ok: false,
    soundCue: 'error',
  };
}
