import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { NoteView } from '../lib';
import { stopTones } from '../audio';
import { openMicrophone, type Microphone } from '../tuner';
import {
  readTunerMode,
  readTunerShift,
  writeTunerMode,
  writeTunerShift,
  type TunerMode as Mode,
  type TunerShift as Shift,
} from '../prefs';
import { useSite } from '../site';
import { StopIcon } from './SpeakerIcon';

type Props = {
  frequencies: number[];
  strings: NoteView[];
};

type Status = 'idle' | 'starting' | 'listening' | 'error';
type ErrorKind = 'denied' | 'nodevice' | 'busy' | 'unsupported' | 'failed';
type Reading = { freq: number; index: number; cents: number };

const IN_TUNE_CENTS = 5;
const SILENCE_MS = 650;
const READ_EVERY_MS = 85;
const HISTORY = 3;
const HOLD_MS = 700;
const SAME_PITCH_CENTS = 10;
const SHIFTS: Shift[] = [0, 1, 2];
const MODES: Mode[] = ['guided', 'free'];
const SHIFT_KEYS = {
  0: 'tunerShiftStandard',
  1: 'tunerShiftHalf',
  2: 'tunerShiftWhole',
} as const;
const MODE_KEYS = {
  guided: 'tunerModeGuided',
  free: 'tunerModeFree',
} as const;
const ERROR_KEYS = {
  denied: 'tunerDenied',
  nodevice: 'tunerNoDevice',
  busy: 'tunerBusy',
  unsupported: 'tunerUnsupported',
  failed: 'tunerFailed',
} as const;

/** Target frequencies lowered by 0, 1 or 2 semitones. */
function shifted(frequencies: number[], shift: Shift): number[] {
  const ratio = Math.pow(2, -shift / 12);
  return frequencies.map((freq) => freq * ratio);
}

/**
 * Nearest string in cents. Two strings can share a pitch, so on a tie
 * the preferred string (the guided step) wins.
 */
function nearest(
  freq: number,
  frequencies: number[],
  prefer = -1,
): { index: number; cents: number } {
  let index = 0;
  let cents = 0;
  let best = Infinity;
  frequencies.forEach((target, i) => {
    const value = 1200 * Math.log2(freq / target);
    const distance = Math.abs(value);
    if (distance < best || (distance === best && i === prefer)) {
      best = distance;
      index = i;
      cents = value;
    }
  });
  return { index, cents };
}

/** All strings whose target pitch matches the given string. */
function samePitchGroup(frequencies: number[], index: number): number[] {
  const base = frequencies[index];
  if (base == null) return [index];
  const group: number[] = [];
  frequencies.forEach((freq, i) => {
    if (Math.abs(1200 * Math.log2(freq / base)) < 1) group.push(i);
  });
  return group.length > 1 ? group : [index];
}

function classify(err: unknown): ErrorKind {
  const name =
    typeof err === 'object' && err !== null && 'name' in err
      ? String((err as { name: unknown }).name)
      : '';
  if (
    name === 'NotAllowedError' ||
    name === 'SecurityError' ||
    name === 'PermissionDeniedError'
  ) {
    return 'denied';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'nodevice';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') return 'busy';
  if (name === 'NotSupportedError') return 'unsupported';
  return 'failed';
}

function MicIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <rect
        x="7.1"
        y="2.6"
        width="5.8"
        height="9.4"
        rx="2.9"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.3"
      />
      <path
        d="M4.4 9.4a5.6 5.6 0 0 0 11.2 0M10 15v2.6M7.2 17.6h5.6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M2.5 6.3 5 8.7 9.5 3.6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Listens to the microphone and compares the pitch with the sheet's strings. */
export default function Tuner({ frequencies, strings }: Props) {
  const { lang, t, n, hz } = useSite();
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState<ErrorKind>('failed');
  const [reading, setReading] = useState<Reading | null>(null);
  const [shift, setShift] = useState<Shift>(readTunerShift);
  const [mode, setMode] = useState<Mode>(readTunerMode);
  const [current, setCurrent] = useState(0);
  const [done, setDone] = useState<Set<number>>(() => new Set());
  const [waitingForSilence, setWaitingForSilence] = useState(false);

  const freqsRef = useRef(frequencies);
  const micRef = useRef<Microphone | null>(null);
  const rafRef = useRef<number | null>(null);
  const runRef = useRef(0);
  const lastTickRef = useRef(0);
  const lastHeardRef = useRef(0);
  const historyRef = useRef<{ freq: number; index: number }[]>([]);
  const modeRef = useRef(mode);
  const stepRef = useRef(0);
  const gateRef = useRef(false);

  const clearReading = () => {
    historyRef.current = [];
    lastHeardRef.current = 0;
    setReading(null);
  };

  // After a string with the same pitch as the next one, ignore sound until
  // the old tone stops so the next string gets its own pluck.
  const setGate = (on: boolean) => {
    if (gateRef.current === on) return;
    gateRef.current = on;
    setWaitingForSilence(on);
  };

  const targets = shifted(frequencies, shift);
  const targetKey = targets.join(',');

  // A new instrument or shift means new string targets: drop old readings
  // and start the guide again.
  useEffect(() => {
    freqsRef.current = targets;
    setGate(false);
    clearReading();
    setCurrent(0);
    setDone(new Set());
  }, [targetKey]);

  const changeShift = (value: Shift) => {
    if (value === shift) return;
    writeTunerShift(value);
    setShift(value);
    freqsRef.current = shifted(frequencies, value);
    clearReading();
  };

  const changeMode = (value: Mode) => {
    if (value === mode) return;
    writeTunerMode(value);
    setMode(value);
    modeRef.current = value;
    // Switching to guided while listening needs a fresh pluck after silence.
    setGate(value === 'guided' && status === 'listening');
    clearReading();
  };

  const pickString = (index: number) => {
    setCurrent(index);
    setDone((prev) => {
      if (!prev.has(index)) return prev;
      const next = new Set(prev);
      next.delete(index);
      return next;
    });
    clearReading();
  };

  const stop = () => {
    runRef.current += 1;
    if (rafRef.current != null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    micRef.current?.close();
    micRef.current = null;
    setGate(false);
    clearReading();
    setStatus('idle');
  };

  useEffect(
    () => () => {
      runRef.current += 1;
      if (rafRef.current != null) window.cancelAnimationFrame(rafRef.current);
      micRef.current?.close();
      micRef.current = null;
    },
    [],
  );

  const start = async () => {
    stopTones();
    setStatus('starting');
    clearReading();
    setGate(false);
    const run = runRef.current + 1;
    runRef.current = run;

    try {
      const mic = await openMicrophone();
      if (run !== runRef.current) {
        mic.close();
        return;
      }
      micRef.current = mic;
      lastTickRef.current = 0;
      setStatus('listening');

      const step = (now: number) => {
        if (run !== runRef.current) return;
        const activeMic = micRef.current;
        if (!activeMic) return;

        if (now - lastTickRef.current >= READ_EVERY_MS) {
          lastTickRef.current = now;
          const raw = activeMic.read();
          const freqs = freqsRef.current;

          if (raw == null || freqs.length === 0) {
            setGate(false);
            if (lastHeardRef.current && now - lastHeardRef.current > SILENCE_MS) {
              clearReading();
            }
          } else if (gateRef.current) {
            // Wait for the old tone to stop.
          } else {
            lastHeardRef.current = now;
            const prefer = modeRef.current === 'guided' ? stepRef.current : -1;
            const hit = nearest(raw, freqs, prefer);
            const history = historyRef.current;
            if (
              history.length > 0 &&
              history[history.length - 1].index !== hit.index
            ) {
              historyRef.current = [];
            }
            historyRef.current.push({ freq: raw, index: hit.index });
            if (historyRef.current.length > HISTORY) historyRef.current.shift();

            // The median of the last few reads keeps the needle steady.
            const sorted = [...historyRef.current].sort(
              (a, b) => a.freq - b.freq,
            );
            const smoothed = sorted[Math.floor(sorted.length / 2)].freq;
            const finalHit = nearest(smoothed, freqs, prefer);
            setReading({
              freq: smoothed,
              index: finalHit.index,
              cents: finalHit.cents,
            });
          }
        }
        rafRef.current = window.requestAnimationFrame(step);
      };

      rafRef.current = window.requestAnimationFrame(step);
    } catch (err) {
      if (run !== runRef.current) return;
      setError(classify(err));
      setStatus('error');
    }
  };

  const live = status === 'listening';
  const active =
    live && reading && frequencies[reading.index] != null ? reading : null;
  // On the tar, strings 1–2 and 3–4 share a pitch. In free mode, name the pair.
  const activeIndices = active
    ? mode === 'free'
      ? samePitchGroup(targets, active.index)
      : [active.index]
    : [];
  const paired = activeIndices.length > 1;
  const pairedText = activeIndices
    .map((i) => n(i + 1))
    .join(lang === 'fa' ? ' و ' : ' & ');
  const string = active ? strings[active.index] : undefined;
  const target = active ? targets[active.index] : 0;
  const rounded = active ? Math.round(active.cents) : 0;
  const inTune = active !== null && Math.abs(rounded) <= IN_TUNE_CENTS;
  const sign = rounded > 0 ? '+' : rounded < 0 ? '−' : '';
  const centsText = `${sign}${n(Math.abs(rounded))}`;
  const stateText = inTune
    ? t('tunerInTune')
    : t(rounded > 0 ? 'tunerSharpLabel' : 'tunerFlatLabel');
  const needle = active ? 50 + Math.max(-50, Math.min(50, active.cents)) : 50;
  const errorText = t(ERROR_KEYS[error]);

  const total = strings.length;
  const lastIndex = Math.max(0, total - 1);
  const step = Math.min(current, lastIndex);
  const completed =
    mode === 'guided' && total > 0 && done.size >= total;
  const stepInTune =
    live &&
    mode === 'guided' &&
    !completed &&
    active !== null &&
    active.index === step &&
    Math.abs(rounded) <= IN_TUNE_CENTS;
  const willComplete = done.size + (done.has(step) ? 0 : 1) >= total;
  const nextSame =
    step < total - 1 &&
    Math.abs(
      1200 * Math.log2(targets[step + 1] / targets[step]),
    ) < SAME_PITCH_CENTS;

  useLayoutEffect(() => {
    modeRef.current = mode;
    stepRef.current = step;
  }, [mode, step]);

  // Guided mode: when the current string holds in tune, mark it and move on.
  useEffect(() => {
    if (!stepInTune) return;
    const timer = window.setTimeout(() => {
      setDone((prev) => new Set(prev).add(step));
      clearReading();
      if (!willComplete && step < total - 1) {
        if (nextSame) setGate(true);
        setCurrent(step + 1);
      }
    }, HOLD_MS);
    return () => window.clearTimeout(timer);
  }, [stepInTune, step, willComplete, nextSame, total]);

  const noteText = (index: number) => {
    const view = strings[index];
    if (!view) return '';
    return lang === 'fa' ? view.fa : view.latin;
  };

  const meterClass = !active
    ? 'tuner-meter is-waiting'
    : inTune
      ? 'tuner-meter is-ok'
      : 'tuner-meter';

  return (
    <section className="block tuner" aria-labelledby="tuner-title">
      <div className="block-head tuner-head">
        <div className="tuner-title-wrap">
          <span className="tuner-mark" aria-hidden="true">
            <MicIcon />
          </span>
          <h3 className="block-title" id="tuner-title">
            {t('tunerTitle')} <span>{t('tunerSub')}</span>
          </h3>
        </div>
        <button
          type="button"
          className={live ? 'tuner-toggle is-live' : 'tuner-toggle'}
          onClick={live ? stop : start}
          disabled={status === 'starting'}
        >
          {live ? <StopIcon /> : <MicIcon />}
          <span>{live ? t('tunerStop') : t('tunerStart')}</span>
        </button>
      </div>

      <div className="tuner-controls">
        <div className="tuner-shift">
          <span className="tuner-shift-label">{t('tunerShiftLabel')}</span>
          <div
            className="tuner-shift-options"
            role="group"
            aria-label={t('tunerShiftLabel')}
          >
            {SHIFTS.map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={shift === value}
                onClick={() => changeShift(value)}
              >
                {t(SHIFT_KEYS[value])}
              </button>
            ))}
          </div>
        </div>
        <div className="tuner-shift">
          <span className="tuner-shift-label">{t('tunerModeLabel')}</span>
          <div
            className="tuner-shift-options"
            role="group"
            aria-label={t('tunerModeLabel')}
          >
            {MODES.map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={mode === value}
                onClick={() => changeMode(value)}
              >
                {t(MODE_KEYS[value])}
              </button>
            ))}
          </div>
        </div>
      </div>

      {mode === 'guided' && (
        <p
          className={completed ? 'tuner-step is-done' : 'tuner-step'}
          aria-live="polite"
        >
          {completed
            ? t('tunerGuideDone')
            : t('tunerStep', { n: n(step + 1), total: n(total) })}
        </p>
      )}
      <div className="tuner-strip">
        {strings.map((view, i) => {
          const label = lang === 'fa' ? view.fa : view.latin;
          const sub = lang === 'fa' ? view.latin : view.fa;
          const isNearest = active !== null && activeIndices.includes(i);
          const isOk = isNearest && inTune;
          const isCurrent = mode === 'guided' && i === step;
          const isDone = mode === 'guided' && done.has(i);
          const className = [
            'tuner-str',
            isCurrent && 'is-current',
            isNearest && 'is-nearest',
            isOk && 'is-ok',
            isDone && 'is-done',
          ]
            .filter(Boolean)
            .join(' ');
          const body = (
            <>
              <span className="tuner-str-num">{n(i + 1)}</span>
              <span className="tuner-str-note">{label}</span>
              {isDone && (
                <span className="tuner-str-check" aria-hidden="true">
                  <CheckIcon />
                </span>
              )}
            </>
          );
          return mode === 'guided' ? (
            <button
              key={i}
              type="button"
              className={className}
              aria-pressed={isCurrent}
              aria-label={
                t('tunerPickString', { n: n(i + 1), note: label }) +
                (isDone ? ` · ${t('tunerInTune')}` : '')
              }
              title={sub}
              onClick={() => pickString(i)}
            >
              {body}
            </button>
          ) : (
            <span key={i} className={className} title={sub}>
              {body}
            </span>
          );
        })}
      </div>

      {status === 'idle' && <p className="tuner-hint">{t('tunerHint')}</p>}

      {status !== 'idle' && (
        <div className="tuner-panel">
          {status === 'error' ? (
            <p className="tuner-error" role="alert">
              {errorText}
            </p>
          ) : (
            <>
              {active && string ? (
                <div className="tuner-readout">
                  <div>
                    <p className="tuner-label">
                      {t(paired ? 'tunerNearestPair' : 'tunerNearest')}
                    </p>
                    <p className="tuner-string">
                      <span>
                        {paired
                          ? t('stringsPair', { list: pairedText })
                          : `${t('compareString')} ${n(active.index + 1)}`}
                      </span>
                      <span>{lang === 'fa' ? string.fa : string.latin}</span>
                      <span
                        className="tuner-latin"
                        dir={lang === 'fa' ? 'ltr' : 'rtl'}
                      >
                        {lang === 'fa' ? string.latin : string.fa}
                      </span>
                    </p>
                  </div>
                  <div className={inTune ? 'tuner-offset is-ok' : 'tuner-offset'}>
                    <p className="tuner-cents" dir="ltr">
                      {centsText} <small>{t('tunerCents')}</small>
                    </p>
                    <p className="tuner-state">{stateText}</p>
                  </div>
                </div>
              ) : mode === 'guided' && live && completed ? (
                <p className="tuner-wait is-done">
                  <span className="tuner-done" aria-hidden="true">
                    <CheckIcon />
                  </span>
                  <span>
                    <strong>{t('tunerGuideDone')}</strong>{' '}
                    {t('tunerGuideAgain')}
                  </span>
                </p>
              ) : (
                <p className="tuner-wait">
                  <span className="tuner-dot" aria-hidden="true" />
                  {status === 'starting'
                    ? t('tunerStarting')
                    : mode === 'guided'
                      ? t(waitingForSilence ? 'tunerGuideWait' : 'tunerGuidePlay', {
                          n: n(step + 1),
                          note: noteText(step),
                        })
                      : t('tunerPlayString')}
                </p>
              )}

              <div className={meterClass} dir="ltr" aria-hidden="true">
                <div className="tuner-rail">
                  <span className="tuner-zone" />
                  <span
                    className="tuner-needle"
                    style={{ left: `${needle}%` }}
                  />
                </div>
                <div className="tuner-scale">
                  <span>
                    −{n(50)} {t('tunerFlatLabel')}
                  </span>
                  <span>{n(0)}</span>
                  <span>
                    +{n(50)} {t('tunerSharpLabel')}
                  </span>
                </div>
              </div>

              {active && (
                <p className="tuner-freqs">
                  <span>
                    {t('tunerHeard')}{' '}
                    <strong dir="ltr">{hz(active.freq)} Hz</strong>
                  </span>
                  <span className="sep" aria-hidden="true">
                    ·
                  </span>
                  <span>
                    {t('tunerTarget')}{' '}
                    <strong dir="ltr">{hz(target)} Hz</strong>
                  </span>
                </p>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
