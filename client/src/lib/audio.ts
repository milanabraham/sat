let ctx: AudioContext | null = null;
let muted = false;

export const setMuted = (value: boolean) => {
  muted = value;
  localStorage.setItem('sat.muted', value ? '1' : '0');
};
export const isMuted = (): boolean => muted || localStorage.getItem('sat.muted') === '1';

export function unlockAudio(): void {
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AC) ctx = new AC();
  }
  void ctx?.resume();
}

type Tone = { f: number; d: number; type?: OscillatorType; g?: number; slide?: number };

const SFX: Record<string, Tone[]> = {
  join: [{ f: 520, d: 0.09 }, { f: 660, d: 0.1 }],
  start: [{ f: 392, d: 0.12 }, { f: 523, d: 0.12 }, { f: 659, d: 0.2 }],
  seek: [{ f: 660, d: 0.1 }, { f: 523, d: 0.1 }, { f: 392, d: 0.24 }],
  caught: [{ f: 330, d: 0.12, type: 'square', g: 0.05 }, { f: 196, d: 0.3, type: 'square', g: 0.05 }],
  catchSuccess: [{ f: 880, d: 0.08, type: 'triangle' }, { f: 1174, d: 0.16, type: 'triangle' }],
  win: [{ f: 523, d: 0.11 }, { f: 659, d: 0.11 }, { f: 784, d: 0.11 }, { f: 1046, d: 0.3 }],
  lose: [{ f: 392, d: 0.16 }, { f: 330, d: 0.16 }, { f: 262, d: 0.36 }],
  hide: [{ f: 740, d: 0.07, g: 0.035 }, { f: 880, d: 0.07, g: 0.035 }],
};

export function playSfx(name: keyof typeof SFX): void {
  if (isMuted() || !ctx) return;
  const audio = ctx;
  let t = audio.currentTime;
  for (const tone of SFX[name] ?? []) {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = tone.type ?? 'sine';
    osc.frequency.setValueAtTime(tone.f, t);
    if (tone.slide) osc.frequency.linearRampToValueAtTime(tone.f + tone.slide, t + tone.d);
    const peak = tone.g ?? 0.045;
    gain.gain.setValueAtTime(peak, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + tone.d);
    osc.connect(gain).connect(audio.destination);
    osc.start(t);
    osc.stop(t + tone.d + 0.02);
    t += tone.d * 0.9;
  }
}
