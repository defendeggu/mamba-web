import type { GameEvent } from '../engine';

export interface Audio {
  handle(events: readonly GameEvent[]): void;
  setMuted(muted: boolean): void;
  isMuted(): boolean;
  destroy(): void;
}

interface ToneSpec {
  type: OscillatorType;
  from: number;
  to: number;
  duration: number;
  gain: number;
}

/** Synthesised on the fly - no audio assets to ship or decode. */
const TONES = {
  trailStart: { type: 'triangle', from: 320, to: 460, duration: 0.09, gain: 0.05 },
  capture: { type: 'square', from: 440, to: 880, duration: 0.18, gain: 0.07 },
  bigCapture: { type: 'square', from: 520, to: 1320, duration: 0.32, gain: 0.09 },
  death: { type: 'sawtooth', from: 340, to: 60, duration: 0.55, gain: 0.11 },
  levelComplete: { type: 'triangle', from: 520, to: 1040, duration: 0.5, gain: 0.09 },
  gameOver: { type: 'sawtooth', from: 220, to: 40, duration: 1.1, gain: 0.12 },
  warning: { type: 'sine', from: 880, to: 660, duration: 0.14, gain: 0.08 },
} as const satisfies Record<string, ToneSpec>;

export function createAudio(): Audio {
  let context: AudioContext | null = null;
  let master: GainNode | null = null;
  let muted = false;

  function ensureContext(): AudioContext | null {
    if (muted) return null;

    if (context === null) {
      const Ctor = window.AudioContext ?? (window as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;

      context = new Ctor();
      master = context.createGain();
      master.gain.value = 0.9;
      master.connect(context.destination);
    }

    // Browsers start the context suspended until a user gesture.
    if (context.state === 'suspended') void context.resume();
    return context;
  }

  function play(spec: ToneSpec, delay = 0): void {
    const ctx = ensureContext();
    if (!ctx || !master) return;

    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = spec.type;
    osc.frequency.setValueAtTime(spec.from, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, spec.to), start + spec.duration);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(spec.gain, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + spec.duration);

    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(start + spec.duration + 0.02);
  }

  return {
    handle(events: readonly GameEvent[]): void {
      for (const event of events) {
        switch (event.type) {
          case 'trailStart':
            play(TONES.trailStart);
            break;
          case 'capture':
            play(event.regions >= 2 ? TONES.bigCapture : TONES.capture);
            break;
          case 'death':
            play(TONES.death);
            break;
          case 'levelComplete':
            play(TONES.levelComplete);
            play(TONES.levelComplete, 0.16);
            break;
          case 'gameOver':
            play(TONES.gameOver);
            break;
          case 'timerWarning':
            play(TONES.warning);
            break;
          case 'stateChange':
            break;
        }
      }
    },

    setMuted(next: boolean): void {
      muted = next;
      if (master) master.gain.value = next ? 0 : 0.9;
    },

    isMuted(): boolean {
      return muted;
    },

    destroy(): void {
      void context?.close();
      context = null;
      master = null;
    },
  };
}
