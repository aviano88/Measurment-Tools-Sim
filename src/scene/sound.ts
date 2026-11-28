/** Sounds synthesized with WebAudio; no audio files (SPEC §6.12). */
export type SoundName =
  | 'ratchet'
  | 'detent'
  | 'contact'
  | 'lock'
  | 'leadAlert'
  | 'fusePop'
  | 'pumpClick'
  | 'success'
  | 'error';

/** Continuous sounds that play until stopped. */
export type ToneName = 'continuity' | 'meggerWhine';

export interface SoundSettings {
  enabled: boolean;
  /** 0..1 */
  volume: number;
}

export function createSound(initial: SoundSettings) {
  let settings = { ...initial };
  let context: AudioContext | null = null;
  let master: GainNode | null = null;
  let noise: AudioBuffer | null = null;

  /** Created lazily inside a user gesture, as browsers require. */
  function audio(): { ctx: AudioContext; out: GainNode; noise: AudioBuffer } | null {
    if (!settings.enabled) return null;
    if (!context) {
      try {
        context = new AudioContext();
      } catch {
        return null;
      }
      master = context.createGain();
      master.connect(context.destination);
      noise = context.createBuffer(1, context.sampleRate * 0.25, context.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (context.state === 'suspended') void context.resume();
    if (!master || !noise) return null;
    master.gain.value = settings.volume * 0.6;
    return { ctx: context, out: master, noise };
  }

  type Audio = NonNullable<ReturnType<typeof audio>>;

  function click(a: Audio, frequency: number, duration: number, level: number, at = 0): void {
    const t = a.ctx.currentTime + at;
    const source = a.ctx.createBufferSource();
    source.buffer = a.noise;
    const filter = a.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = 4;
    const gain = a.ctx.createGain();
    gain.gain.setValueAtTime(level, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    source.connect(filter).connect(gain).connect(a.out);
    source.start(t);
    source.stop(t + duration + 0.01);
  }

  function tone(
    a: Audio,
    frequency: number,
    duration: number,
    level: number,
    at = 0,
    type: OscillatorType = 'sine',
  ): void {
    const t = a.ctx.currentTime + at;
    const osc = a.ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = frequency;
    const gain = a.ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(level, t + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(gain).connect(a.out);
    osc.start(t);
    osc.stop(t + duration + 0.01);
  }

  const recipes: Record<SoundName, (a: Audio) => void> = {
    ratchet: (a) => click(a, 3200, 0.03, 0.5),
    detent: (a) => click(a, 1500, 0.05, 0.6),
    contact: (a) => click(a, 4200, 0.02, 0.4),
    lock: (a) => {
      click(a, 1000, 0.06, 0.8);
      click(a, 2200, 0.03, 0.4, 0.03);
    },
    leadAlert: (a) => {
      tone(a, 2400, 0.12, 0.3, 0, 'square');
      tone(a, 2400, 0.12, 0.3, 0.2, 'square');
    },
    fusePop: (a) => {
      click(a, 800, 0.15, 1);
      tone(a, 80, 0.25, 0.8);
    },
    pumpClick: (a) => click(a, 600, 0.08, 0.7),
    success: (a) => {
      tone(a, 660, 0.15, 0.25);
      tone(a, 880, 0.25, 0.25, 0.12);
    },
    error: (a) => {
      tone(a, 440, 0.15, 0.25);
      tone(a, 330, 0.3, 0.25, 0.12);
    },
  };

  return {
    play(name: SoundName): void {
      const a = audio();
      if (a) recipes[name](a);
    },
    /** Starts a continuous tone; call the returned function to stop it. */
    start(name: ToneName): () => void {
      const a = audio();
      if (!a) return () => {};
      const osc = a.ctx.createOscillator();
      const gain = a.ctx.createGain();
      if (name === 'continuity') {
        osc.type = 'square';
        osc.frequency.value = 2700;
        gain.gain.value = 0.12;
      } else {
        osc.frequency.value = 3200;
        const vibrato = a.ctx.createOscillator();
        const depth = a.ctx.createGain();
        vibrato.frequency.value = 6;
        depth.gain.value = 25;
        vibrato.connect(depth).connect(osc.frequency);
        vibrato.start();
        osc.addEventListener('ended', () => vibrato.stop());
        gain.gain.value = 0.04;
      }
      osc.connect(gain).connect(a.out);
      osc.start();
      return () => {
        gain.gain.setTargetAtTime(0, a.ctx.currentTime, 0.02);
        osc.stop(a.ctx.currentTime + 0.1);
      };
    },
    update(next: SoundSettings): void {
      settings = { ...next };
      if (master) master.gain.value = settings.volume * 0.6;
    },
    dispose(): void {
      void context?.close();
      context = null;
    },
  };
}

export type SoundSystem = ReturnType<typeof createSound>;
