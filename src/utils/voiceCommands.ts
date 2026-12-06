interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

function getSpeechCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function isVoiceRecognitionSupported(): boolean {
  return getSpeechCtor() !== null;
}

export function normalizeSpokenCommand(transcript: string): string {
  const lower = transcript.trim().toLowerCase();
  if (lower.includes('unibeam') || lower.includes('uni beam')) return 'unibeam';
  if (lower.includes('charge')) return 'charge';
  if (lower.includes('fire left')) return 'fire left';
  if (lower.includes('fire right')) return 'fire right';
  if (lower.includes('fire') || lower.includes('repulsor')) return 'fire';
  if (lower.includes('eyes off')) return 'eyes off';
  if (lower.includes('eyes on')) return 'eyes on';
  if (lower.includes('gold')) return 'palette gold';
  if (lower.includes('stealth')) return 'palette stealth';
  if (lower.includes('crimson') || lower.includes('red')) return 'palette crimson';
  if (lower.includes('orbit')) return 'particles orbit';
  if (lower.includes('repel')) return 'particles repel';
  if (lower.includes('float')) return 'particles float';
  if (lower.includes('explode') || lower.includes('open armor')) return 'explode on';
  if (lower.includes('lock armor') || lower.includes('assemble')) return 'explode off';
  if (lower.includes('status')) return 'status';
  return lower;
}

export function startVoiceListener(
  onCommand: (cmd: string) => void,
  onStatusChange: (listening: boolean, note?: string) => void,
): () => void {
  const Ctor = getSpeechCtor();
  if (!Ctor) {
    onStatusChange(
      false,
      'Speech recognition unavailable in this browser. Use the command console below.',
    );
    return () => {};
  }

  const recognition = new Ctor();
  recognition.continuous = false;
  recognition.interimResults = false;
  recognition.lang = 'en-US';

  recognition.onresult = (event) => {
    const lastIdx = event.results.length - 1;
    if (lastIdx >= 0) {
      const raw = event.results[lastIdx][0]?.transcript || '';
      const mapped = normalizeSpokenCommand(raw);
      if (mapped) onCommand(mapped);
    }
  };

  recognition.onerror = (ev) => {
    onStatusChange(false, `Voice input stopped (${ev.error ?? 'idle'}).`);
  };

  recognition.onend = () => {
    onStatusChange(false);
  };

  try {
    recognition.start();
    onStatusChange(true, 'Listening for tactical voice command...');
  } catch {
    onStatusChange(false, 'Microphone permission blocked or unavailable.');
  }

  return () => {
    try {
      recognition.stop();
    } catch {
      // ignore
    }
  };
}
