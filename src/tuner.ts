export type Microphone = {
  /** The pitch in Hz, or null when the input is too quiet or unclear. */
  read: () => number | null;
  close: () => void;
};

const MIN_FREQ = 55;
const MAX_FREQ = 1500;
const VOLUME_GATE = 0.004;
const YIN_THRESHOLD = 0.12;
const FALLBACK_THRESHOLD = 0.3;
const FFT_SIZE = 4096;

/**
 * YIN pitch detector. It returns the fundamental frequency in Hz, or null
 * when the buffer is silent or has no clear period.
 */
function detectPitch(buffer: Float32Array, sampleRate: number): number | null {
  const size = buffer.length;
  let energy = 0;
  for (let i = 0; i < size; i += 1) energy += buffer[i] * buffer[i];
  if (Math.sqrt(energy / size) < VOLUME_GATE) return null;

  const minLag = Math.max(2, Math.floor(sampleRate / MAX_FREQ));
  const maxLag = Math.min(
    Math.floor(sampleRate / MIN_FREQ),
    Math.floor(size / 2),
  );
  const window = size - maxLag;
  if (window <= 0 || minLag >= maxLag) return null;

  // Difference function, then its cumulative mean normalized form.
  const diff = new Float32Array(maxLag + 1);
  for (let tau = 1; tau <= maxLag; tau += 1) {
    let sum = 0;
    for (let i = 0; i < window; i += 1) {
      const delta = buffer[i] - buffer[i + tau];
      sum += delta * delta;
    }
    diff[tau] = sum;
  }

  const norm = new Float32Array(maxLag + 1);
  norm[0] = 1;
  let running = 0;
  for (let tau = 1; tau <= maxLag; tau += 1) {
    running += diff[tau];
    norm[tau] = running > 0 ? (diff[tau] * tau) / running : 1;
  }

  // The first dip below the threshold is the period. If there is none,
  // use the deepest dip below a looser threshold.
  let tau = -1;
  for (let t = minLag; t < maxLag; t += 1) {
    if (norm[t] < YIN_THRESHOLD) {
      while (t + 1 < maxLag && norm[t + 1] < norm[t]) t += 1;
      tau = t;
      break;
    }
  }
  if (tau === -1) {
    let best = FALLBACK_THRESHOLD;
    for (let t = minLag; t < maxLag; t += 1) {
      if (norm[t] < best) {
        best = norm[t];
        tau = t;
      }
    }
    if (tau === -1) return null;
  }

  // Parabolic interpolation around the dip gives a finer period.
  const left = norm[tau - 1] ?? norm[tau];
  const center = norm[tau];
  const right = norm[tau + 1] ?? norm[tau];
  const denominator = left - 2 * center + right;
  const shift =
    denominator !== 0
      ? Math.max(-1, Math.min(1, (0.5 * (left - right)) / denominator))
      : 0;
  const period = tau + shift;
  const freq = sampleRate / period;
  if (!Number.isFinite(freq) || freq < MIN_FREQ || freq > MAX_FREQ) return null;
  return freq;
}

/** Opens the microphone and returns a reader for the current pitch. */
export async function openMicrophone(): Promise<Microphone> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    throw new DOMException('Microphone is not available.', 'NotSupportedError');
  }

  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
      channelCount: 1,
    },
    video: false,
  });

  try {
    if (typeof window === 'undefined' || !window.AudioContext) {
      throw new DOMException('Audio is not available.', 'NotSupportedError');
    }
    const context = new AudioContext();
    if (context.state === 'suspended') {
      try {
        await context.resume();
      } catch {
        /* the start click should let it run */
      }
    }

    const source = context.createMediaStreamSource(stream);
    const analyser = context.createAnalyser();
    analyser.fftSize = FFT_SIZE;
    analyser.smoothingTimeConstant = 0;
    source.connect(analyser);

    // Some browsers only process nodes that reach the output; a muted gain
    // keeps the graph alive without making sound.
    const mute = context.createGain();
    mute.gain.value = 0;
    analyser.connect(mute);
    mute.connect(context.destination);

    const buffer = new Float32Array(analyser.fftSize);
    let closed = false;

    return {
      read: () => {
        if (closed) return null;
        analyser.getFloatTimeDomainData(buffer);
        return detectPitch(buffer, context.sampleRate);
      },
      close: () => {
        if (closed) return;
        closed = true;
        try {
          source.disconnect();
          analyser.disconnect();
          mute.disconnect();
        } catch {
          /* already disconnected */
        }
        stream.getTracks().forEach((track) => track.stop());
        void context.close().catch(() => {});
      },
    };
  } catch (err) {
    stream.getTracks().forEach((track) => track.stop());
    throw err;
  }
}
