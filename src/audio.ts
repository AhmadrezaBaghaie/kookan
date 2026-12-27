type Voice = { oscs: OscillatorNode[]; gain: GainNode };

let ctx: AudioContext | null = null;
let voices: Voice[] = [];

function context(): AudioContext | null {
  if (typeof window === 'undefined' || !window.AudioContext) return null;
  if (!ctx) ctx = new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** One soft plucked tone. `offset` is in seconds from now. */
export function playTone(hz: number, offset = 0, duration = 1.7): void {
  const audio = context();
  if (!audio || !Number.isFinite(hz)) return;
  const start = audio.currentTime + offset;

  const gain = audio.createGain();
  const filter = audio.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(Math.min(9000, Math.max(2600, hz * 8)), start);
  filter.Q.setValueAtTime(0.4, start);

  // A triangle for the string plus a quiet sine body and octave, so the
  // note sounds fuller than a single thin oscillator.
  const body = audio.createOscillator();
  body.type = 'triangle';
  body.frequency.setValueAtTime(hz, start);
  body.connect(filter);

  const warm = audio.createOscillator();
  warm.type = 'sine';
  warm.frequency.setValueAtTime(hz, start);
  warm.detune.setValueAtTime(2, start);
  const warmGain = audio.createGain();
  warmGain.gain.setValueAtTime(0.45, start);
  warm.connect(warmGain);
  warmGain.connect(filter);

  const octave = audio.createOscillator();
  octave.type = 'sine';
  octave.frequency.setValueAtTime(hz * 2, start);
  const octaveGain = audio.createGain();
  octaveGain.gain.setValueAtTime(0.16, start);
  octave.connect(octaveGain);
  octaveGain.connect(filter);

  filter.connect(gain);
  gain.connect(audio.destination);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(0.22, start + 0.014);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  const oscs = [body, warm, octave];
  for (const osc of oscs) {
    osc.start(start);
    osc.stop(start + duration + 0.05);
  }

  const voice = { oscs, gain };
  voices.push(voice);
  body.onended = () => {
    voices = voices.filter((v) => v !== voice);
  };
}

/** Play the strings in order, one after another. */
export function playSequence(hz: number[]): void {
  stopTones();
  hz.forEach((value, i) => playTone(value, i * 0.62, 1.5));
}

export function stopTones(): void {
  if (!ctx) return;
  const now = ctx.currentTime;
  for (const { oscs, gain } of voices) {
    try {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(Math.max(gain.gain.value, 0.0001), now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);
      for (const osc of oscs) osc.stop(now + 0.06);
    } catch {
      /* the tone may have ended already */
    }
  }
  voices = [];
}
