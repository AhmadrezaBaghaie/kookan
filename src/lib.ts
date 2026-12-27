const NOTE_FA: Record<string, string> = {
  Do: 'دو',
  Re: 'ر',
  Mi: 'می',
  Fa: 'فا',
  Sol: 'سل',
  La: 'لا',
  Si: 'سی',
};

const ACC_FA: Record<string, string> = {
  b: 'بمل',
  k: 'کرن',
  s: 'سری',
  d: 'دیز',
};

const NOTE_RE = /^([bksd]*)(Do|Re|Mi|Fa|Sol|La|Si)([0-9]*)$/;

export type NoteView = { fa: string; latin: string };

/** Turns a source value such as "kRe" or "bMi" into a Persian label. */
export function noteView(raw: string): NoteView {
  const m = NOTE_RE.exec(raw.trim());
  if (!m) return { fa: raw, latin: raw };
  const [, acc, base] = m;
  const accFa = acc
    .split('')
    .map((a) => ACC_FA[a])
    .filter(Boolean)
    .join(' ');
  const baseFa = NOTE_FA[base];
  return {
    fa: [baseFa, accFa].filter(Boolean).join(' '),
    latin: `${acc}${base}`,
  };
}

export function tuningNotes(notes: string[]): NoteView[] {
  return notes.map(noteView);
}

type Lang = 'fa' | 'en';

const DEGREE_NUM: Record<Lang, Intl.NumberFormat> = {
  fa: new Intl.NumberFormat('fa-IR'),
  en: new Intl.NumberFormat('en-US'),
};

/** A list value from the source, e.g. "1 bSi, 5 Fa". */
export function valueList(
  raw: string,
  lang: Lang = 'fa',
): { fa: string; latin: string }[] {
  if (!raw || raw === '-') return [];
  const word = lang === 'fa' ? 'درجه' : 'degree';
  return raw
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const m = /^([0-9]+)\s+(.*)$/.exec(part);
      if (!m) return noteView(part);
      const view = noteView(m[2]);
      const note = lang === 'fa' ? view.fa : view.latin;
      return {
        fa: `${note} (${word} ${DEGREE_NUM[lang].format(parseInt(m[1], 10))})`,
        latin: part,
      };
    });
}

/** The start note is the first degree of the mode. */
export function startView(raw: string, lang: Lang = 'fa'): { fa: string; latin: string } {
  if (!raw || raw === '-') return { fa: '—', latin: raw };
  const word = lang === 'fa' ? 'درجه' : 'degree';
  const view = noteView(raw);
  return {
    fa: `${lang === 'fa' ? view.fa : view.latin} (${word} ${DEGREE_NUM[lang].format(1)})`,
    latin: raw,
  };
}

export type Instrument = 'setar' | 'tar';

/**
 * Tar has six strings. A four-pitch tuning doubles the first two
 * pitches on the tar and keeps the last two single. A six-pitch
 * tuning is tar only.
 */
export function expandStrings(notes: string[], instrument: Instrument): string[] {
  if (instrument === 'tar') {
    if (notes.length === 4) {
      return [notes[0], notes[0], notes[1], notes[1], notes[2], notes[3]];
    }
    return notes;
  }
  return notes.slice(0, 4);
}

/** Six-pitch tunings are tar only. */
export function supportsSetar(notes: string[]): boolean {
  return notes.length <= 4;
}

const NOTE_SEMITONES: Record<string, number> = {
  Do: 0,
  Re: 2,
  Mi: 4,
  Fa: 5,
  Sol: 7,
  La: 9,
  Si: 11,
};

/** Semitone position inside the octave. Koron and sori are quarter tones. */
function noteSemitones(raw: string): number {
  const m = NOTE_RE.exec(raw.trim());
  if (!m) return 0;
  const [, acc, base] = m;
  let value = NOTE_SEMITONES[base];
  for (const a of acc) {
    if (a === 'b') value -= 1;
    else if (a === 'd') value += 1;
    else if (a === 'k') value -= 0.5;
    else if (a === 's') value += 0.5;
  }
  return value;
}

/* The reference tuning Do Sol Re Re on setar, and its six-string tar form. */
const TUNING_REFERENCE: Record<Instrument, { pc: number; octave: number }[]> = {
  setar: [
    { pc: NOTE_SEMITONES.Do, octave: 4 },
    { pc: NOTE_SEMITONES.Sol, octave: 3 },
    { pc: NOTE_SEMITONES.Re, octave: 4 },
    { pc: NOTE_SEMITONES.Re, octave: 3 },
  ],
  tar: [
    { pc: NOTE_SEMITONES.Do, octave: 4 },
    { pc: NOTE_SEMITONES.Do, octave: 4 },
    { pc: NOTE_SEMITONES.Sol, octave: 3 },
    { pc: NOTE_SEMITONES.Sol, octave: 3 },
    { pc: NOTE_SEMITONES.Re, octave: 4 },
    { pc: NOTE_SEMITONES.Re, octave: 3 },
  ],
};

/* Highest open string allowed: Mi4, 329.6 Hz. */
const MAX_MIDI = 64;

function frequency(pc: number, octave: number, a4: number): number {
  const midi = (octave + 1) * 12 + pc;
  return a4 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Two rules: each string sits in the octave nearest to its reference
 * note, and no string is higher than Mi4 (329.6 Hz). A4 sets the
 * reference pitch for La4.
 */
export function stringFrequencies(
  strings: string[],
  instrument: Instrument,
  a4 = 440,
): number[] {
  const targets = TUNING_REFERENCE[instrument];
  return strings.map((note, i) => {
    const target = targets[i] ?? targets[targets.length - 1];
    const pc = noteSemitones(note);
    const targetMidi = (target.octave + 1) * 12 + target.pc;
    let octave = 0;
    let best = Infinity;
    for (let o = 0; o <= 7; o += 1) {
      const distance = Math.abs((o + 1) * 12 + pc - targetMidi);
      if (distance < best) {
        best = distance;
        octave = o;
      }
    }
    while ((octave + 1) * 12 + pc > MAX_MIDI + 1e-9) {
      octave -= 1;
    }
    return frequency(pc, octave, a4);
  });
}

/** Copies text to the clipboard. Returns false when the browser blocks it. */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall back below */
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '0';
    area.style.opacity = '0';
    document.body.appendChild(area);
    try {
      area.select();
      area.setSelectionRange(0, text.length);
      return document.execCommand('copy');
    } finally {
      area.remove();
    }
  } catch {
    return false;
  }
}

const INTERVAL_LABELS: Record<Lang, Record<string, string>> = {
  fa: {
    '1': '۱/۴',
    '2': '۱/۲',
    '3': '۳/۴',
    '4': '۱',
    '5': '۵/۴',
  },
  en: {
    '1': '1/4',
    '2': '1/2',
    '3': '3/4',
    '4': '1',
    '5': '5/4',
  },
};

/** A step in quarter tones, shown as a fraction of one whole step. */
export function intervalLabel(step: string, lang: Lang = 'fa'): string {
  return INTERVAL_LABELS[lang][step] ?? step;
}

export function parentView(parent: string, dastgahFa: Record<string, string>): string {
  if (!parent) return '';
  const names = Object.keys(dastgahFa).sort((a, b) => b.length - a.length);
  const name = names.find((n) => parent === n || parent.startsWith(`${n} `));
  if (!name) return parent;
  const note = parent.slice(name.length).trim();
  return note ? `${dastgahFa[name]} ${noteView(note).fa}` : dastgahFa[name];
}
