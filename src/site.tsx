import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  A4_VALUES,
  readA4,
  readInstrument,
  writeA4,
  writeInstrument,
} from './prefs';
import type { Instrument } from './lib';

export type Lang = 'fa' | 'en';
export type Theme = 'light' | 'dark';

const fa = {
  version: 'نسخهٔ ۱۴۰۵',
  tagline: 'موسیقی دستگاهی ایران',
  title: 'کوک‌های تار و سه‌تار و کوک‌سنج',
  lede: 'کوک‌های هر دستگاه یا آواز را پیدا کنید، یا ببینید با هر کوک چه دستگاه‌ها یا آوازهایی را می‌توانید بنوازید. برای هر مُد گسترهٔ صوتی، شاهد و ایست‌ها آمده است. در هر برگهٔ کوک هم کوک‌سنج هست که صدای ساز شما را با سیم‌های همان کوک می‌سنجد.',
  statsDastgah: 'دستگاه',
  statsAvaz: 'آواز',
  statsMode: 'مُد',
  statsTuning: 'کوک',
  statsUse: 'کاربرد',
  tabDastgah: 'دستگاه‌ها',
  tabTuning: 'کوک‌ها',
  searchPlaceholder: 'جست‌وجوی دستگاه، مُد یا کوک…',
  searchLabel: 'جست‌وجو',
  clearSearch: 'پاک کردن جست‌وجو',
  commonOnly: 'فقط کوک‌های رایج',
  resultsDastgah: '{tunings} کوک · {modes} مُد',
  resultsTuning: '{unique} کوک یکتا · {uses} کاربرد',
  empty: 'کوکی با این جست‌وجو پیدا نشد.',
  clearFilters: 'پاک کردن صافی‌ها',
  railTitle: 'دستگاه‌ها و آوازها',
  railSub: 'Dastgahs & Avaz',
  railAll: 'همه',
  railNote: 'هفت دستگاه و پنج آواز. آوازها زیر دستگاه مادر خود آمده‌اند. کوک‌ها از داده‌های نسخهٔ پیشین سایت است.',
  avazWord: 'آواز',
  avazTag: 'آواز',
  partOf: 'زیرمجموعهٔ {parent} · درجهٔ {degree}',
  headMeta: '{modes} مُد · {tunings} کوک',
  footerNote: 'بازنگری نسخهٔ پیشین سایت کوک‌های تار و سه‌تار. داده‌ها و نُت‌ها همان‌اند؛ چیدمان و جست‌وجو تازه است.',
  madeBy: 'ساختهٔ احمدرضا بقایی',
  langLabel: 'زبان',
  themeToDark: 'تغییر به حالت شب',
  themeToLight: 'تغییر به حالت روز',
  modeAvaz: 'آواز {avaz} · درجهٔ {degree} از {parent}',
  keySignature: 'سرکلید',
  intervals: 'فاصله‌ها',
  start: 'آغاز',
  shahed: 'شاهد',
  tempStop: 'ایست موقت',
  finalStop: 'ایست نهایی',
  variable: 'متغیر',
  common: 'رایج',
  tuningsLabel: 'کوک‌ها',
  tuningAria: 'کوک {notes}',
  tcardTitle: 'همین کوک در این دستگاه‌ها و مُدها',
  uses: '{count} کاربرد',
  compare: 'مقایسه',
  compareAdd: 'افزودن به مقایسه',
  compareSelected: 'در مقایسه',
  compareTitle: 'مقایسهٔ کوک‌ها',
  compareClear: 'پاک کردن مقایسه',
  compareHint: 'دو کوک را انتخاب کنید تا سیم‌هایشان را کنار هم ببینید.',
  comparePickAnother: 'یک کوک دیگر را هم انتخاب کنید.',
  compareSame: 'سیم‌ها یکسان‌اند.',
  compareDiff: 'سیم‌های متفاوت: {count}',
  compareString: 'سیم',
  compareNote: 'کوک چهار سیمه برای سه‌تار است. در تار، دو سیم اول تکرار می‌شوند.',
  compareWith: 'مقایسه با این کوک',
  compareContext: 'این کوک کجا به کار می‌رود',
  copyLink: 'رونوشت پیوند',
  copyLinkDone: 'پیوند رونوشت شد',
  copyLinkFail: 'رونوشت پیوند انجام نشد',
  print: 'چاپ',
  a4Aria: 'فرکانس مرجع لا (A4)',
  sideR: 'راست',
  sideL: 'چپ',
  audioCompare: 'شنیدن {note}، سیم {n}',
  tarOnly: 'فقط تار',
  commonBadge: 'کوک رایج',
  setar: 'سه‌تار',
  tar: 'تار',
  fourStrings: '۴ سیم',
  sixStrings: '۶ سیم',
  stringCount: '{count} سیم',
  stringsTitle: 'سیم‌ها و فرکانس‌ها',
  stringsSub: 'Strings & Hz',
  audioAll: 'شنیدن همهٔ سیم‌ها',
  audioStop: 'قطع صدا',
  audioString: 'شنیدن سیم {n}',
  audioNote: 'صدای مرجع است، نه ضبط صدای تار.',
  tunerTitle: 'کوک‌سنج',
  tunerSub: 'Tuner',
  tunerStart: 'شروع کوک‌سنج',
  tunerStop: 'قطع کوک‌سنج',
  tunerHint:
    'میکروفون را روشن کنید و یک سیم را بنوازید. کوک‌سنج نزدیک‌ترین سیم و فاصله را نشان می‌دهد؛ اختلاف تا ۵ سنت «کوک است» به حساب می‌آید. در حالت گام‌به‌گام، سیم‌ها یکی‌یکی پیش می‌روند؛ می‌توانید سیم را خودتان انتخاب کنید، به حالت آزاد بروید یا کوک هدف را پایین‌تر بگذارید. صدا از دستگاه شما بیرون نمی‌رود.',
  tunerShiftLabel: 'کوک هدف',
  tunerShiftStandard: 'اصلی',
  tunerShiftHalf: 'نیم‌پرده پایین‌تر',
  tunerShiftWhole: 'یک پرده پایین‌تر',
  tunerModeLabel: 'حالت',
  tunerModeGuided: 'گام‌به‌گام',
  tunerModeFree: 'آزاد',
  tunerStep: 'سیم {n} از {total}',
  tunerPickString: 'انتخاب سیم {n}، {note}',
  tunerGuidePlay: 'سیم {n} را بنوازید: {note}…',
  tunerGuideWait: 'صبر کنید تا صدای سیم قطع شود، بعد سیم {n} را بنوازید: {note}…',
  tunerGuideDone: 'همهٔ سیم‌ها کوک‌اند.',
  tunerGuideAgain: 'برای کوک دوباره، سیمی را انتخاب کنید.',
  tunerStarting: 'در حال گرفتن اجازهٔ میکروفون…',
  tunerPlayString: 'سیم را بنوازید…',
  tunerNearest: 'نزدیک‌ترین سیم',
  tunerNearestPair: 'نزدیک‌ترین سیم‌ها',
  stringsPair: 'سیم‌های {list}',
  tunerInTune: 'کوک است',
  tunerFlatLabel: 'بمل',
  tunerSharpLabel: 'دیز',
  tunerCents: 'سنت',
  tunerHeard: 'شنیده‌شده',
  tunerTarget: 'هدف',
  tunerDenied:
    'اجازهٔ میکروفون داده نشد. آن را در تنظیمات مرورگر اجازه دهید و دوباره تلاش کنید.',
  tunerNoDevice: 'میکروفونی پیدا نشد.',
  tunerUnsupported:
    'میکروفون در این مرورگر در دسترس نیست. سایت را با نشانی امن (https) باز کنید.',
  tunerBusy: 'میکروفون در برنامهٔ دیگری استفاده می‌شود.',
  tunerFailed: 'روشن کردن میکروفون انجام نشد.',
  intervalFoot:
    'هر عدد فاصلهٔ یک نُت تا نُت بعد را بر حسب پرده (یک پرده = دو نیم‌پرده) نشان می‌دهد. مجموع: {total} پرده، یعنی یک اکتاو.',
  sameTuning: 'با همین کوک',
  sameTuningSub: 'Same tuning',
  modeSpecs: 'مشخصات مُد',
  modeSpecsSub: 'Mode',
  motherDastgah: 'دستگاه مادر',
  avazDegree: 'درجهٔ آواز در دستگاه',
  rawData: 'داده‌های اصلی',
  close: 'بستن',
  staffAlt: 'نُت خط حامل برای {mode} در {dastgah}',
  noteMapTitle: 'نام نُت‌ها',
  noteMapText: 'دو = C · ر = D · می = E · فا = F · سل = G · لا = A · سی = B',
  noteMapAlt:
    'در داده‌ها، حرف پیش از نام نُت نشانهٔ تغییر است: b بمل، k کرن، s سری، d دیز.',
  legendTitle: 'راهنمای نشانه‌ها',
  legendSub: 'Notes on the notation',
  legendFoot:
    'تصویرهای خط حامل و داده‌های هر مُد از نسخهٔ پیشین سایت گرفته شده‌اند. خط حامل از چپ به راست خوانده می‌شود.',
  offlineTitle: 'استفادهٔ آفلاین و دریافت کتاب‌ها',
  offlineSub: 'Offline use & downloads',
  booksTitle: 'دریافت کتاب‌ها',
  booksSub: 'Book downloads',
  bookMeta: '{pages} صفحه · {size} مگابایت',
  downloadAria: 'دریافت PDF — {lang}، {format}',
  topInstall: 'راهنمای نصب و استفادهٔ آفلاین',
  topDownload: 'دریافت کتاب‌ها (PDF)',
  refs: 'منابع',
  refsAlt: 'فهرست منابع نسخهٔ پیشین سایت',
  oldSiteLink: 'سایت اصلی',
  docDefault: 'کوکان | Persian Tunings',
  docDastgah: '{dastgah} | کوکان',
} as const;

type CopyKey = keyof typeof fa;

const en: Record<CopyKey, string> = {
  version: '2026 edition',
  tagline: 'Iranian dastgah music',
  title: 'Tar and Setar Tunings & Tuner',
  lede: 'Find the tuning for each dastgah or avaz, or see which dastgahs and avaz you can play with a tuning. Each mode shows its range, shahed, and stops. Each tuning sheet also has a tuner that compares your instrument with that tuning’s strings.',
  statsDastgah: 'Dastgah',
  statsAvaz: 'Avaz',
  statsMode: 'Mode',
  statsTuning: 'Tuning',
  statsUse: 'Uses',
  tabDastgah: 'Dastgahs',
  tabTuning: 'Tunings',
  searchPlaceholder: 'Search dastgah, mode, or tuning…',
  searchLabel: 'Search',
  clearSearch: 'Clear search',
  commonOnly: 'Common tunings only',
  resultsDastgah: '{tunings} tunings · {modes} modes',
  resultsTuning: '{unique} unique tunings · {uses} uses',
  empty: 'No tuning matches this search.',
  clearFilters: 'Clear filters',
  railTitle: 'Dastgahs & Avaz',
  railSub: 'دستگاه‌ها و آوازها',
  railAll: 'All',
  railNote: 'Seven dastgahs and five avaz. Each avaz sits under its parent dastgah. The tunings come from the earlier site.',
  avazWord: 'Avaz',
  avazTag: 'Avaz',
  partOf: 'Part of {parent} · degree {degree}',
  headMeta: '{modes} modes · {tunings} tunings',
  footerNote: 'A revision of the earlier Tar and Setar Tunings site. The data and notation are the same; the layout and search are new.',
  madeBy: 'Made by Ahmadreza Baghaie',
  langLabel: 'Language',
  themeToDark: 'Switch to dark mode',
  themeToLight: 'Switch to light mode',
  modeAvaz: 'Avaz {avaz} · degree {degree} of {parent}',
  keySignature: 'Key signature',
  intervals: 'Intervals',
  start: 'Start',
  shahed: 'Shahed',
  tempStop: 'Temporary stop',
  finalStop: 'Final stop',
  variable: 'Variable',
  common: 'Common',
  tuningsLabel: 'Tunings',
  tuningAria: 'Tuning {notes}',
  tcardTitle: 'This tuning in these dastgahs and modes',
  uses: '{count} uses',
  compare: 'Compare',
  compareAdd: 'Add to compare',
  compareSelected: 'In compare',
  compareTitle: 'Compare tunings',
  compareClear: 'Clear compare',
  compareHint: 'Pick two tunings to see their strings side by side.',
  comparePickAnother: 'Pick one more tuning.',
  compareSame: 'The strings are the same.',
  compareDiff: 'Strings that differ: {count}',
  compareString: 'String',
  compareNote: 'A four-string tuning is for the setar. On the tar, the first two strings repeat.',
  compareWith: 'Compare this tuning',
  compareContext: 'Where this tuning is used',
  copyLink: 'Copy link',
  copyLinkDone: 'Link copied',
  copyLinkFail: 'Could not copy the link',
  print: 'Print',
  a4Aria: 'Reference pitch for A4',
  sideR: 'Right',
  sideL: 'Left',
  audioCompare: 'Play {note}, string {n}',
  tarOnly: 'Tar only',
  commonBadge: 'Common tuning',
  setar: 'Setar',
  tar: 'Tar',
  fourStrings: '4 strings',
  sixStrings: '6 strings',
  stringCount: '{count} strings',
  stringsTitle: 'Strings & frequencies',
  stringsSub: 'سیم‌ها و فرکانس‌ها',
  audioAll: 'Play all strings',
  audioStop: 'Stop sound',
  audioString: 'Play string {n}',
  audioNote: 'This is a reference tone, not a tar recording.',
  tunerTitle: 'Tuner',
  tunerSub: 'کوک‌سنج',
  tunerStart: 'Start tuner',
  tunerStop: 'Stop tuner',
  tunerHint:
    'Turn on the microphone and play a string. The tuner shows the nearest string and how far it is; within 5 cents, it counts as in tune. Guided mode moves through the strings one by one when each is in tune; click any string to tune it first, switch to free mode, or lower the target pitch. Sound stays on your device.',
  tunerShiftLabel: 'Target pitch',
  tunerShiftStandard: 'Standard',
  tunerShiftHalf: 'Half step lower',
  tunerShiftWhole: 'Whole step lower',
  tunerModeLabel: 'Mode',
  tunerModeGuided: 'Guided',
  tunerModeFree: 'Free',
  tunerStep: 'String {n} of {total}',
  tunerPickString: 'Select string {n}, {note}',
  tunerGuidePlay: 'Play string {n}: {note}…',
  tunerGuideWait: 'Wait for the string to stop, then play string {n}: {note}…',
  tunerGuideDone: 'All strings are in tune.',
  tunerGuideAgain: 'Pick a string to tune it again.',
  tunerStarting: 'Waiting for microphone permission…',
  tunerPlayString: 'Play a string…',
  tunerNearest: 'Nearest string',
  tunerNearestPair: 'Nearest strings',
  stringsPair: 'Strings {list}',
  tunerInTune: 'In tune',
  tunerFlatLabel: 'Flat',
  tunerSharpLabel: 'Sharp',
  tunerCents: 'cents',
  tunerHeard: 'Heard',
  tunerTarget: 'Target',
  tunerDenied:
    'Microphone access was blocked. Allow it in the browser settings and try again.',
  tunerNoDevice: 'No microphone was found.',
  tunerUnsupported:
    'The microphone is not available in this browser. Open the site with a secure (https) address.',
  tunerBusy: 'Another app is using the microphone.',
  tunerFailed: 'Could not start the microphone.',
  intervalFoot:
    'Each number shows the distance from one note to the next as a fraction of a whole step (one whole step = two half steps). Total: {total} whole steps, or one octave.',
  sameTuning: 'Same tuning',
  sameTuningSub: 'با همین کوک',
  modeSpecs: 'Mode details',
  modeSpecsSub: 'مشخصات مُد',
  motherDastgah: 'Parent dastgah',
  avazDegree: 'Avaz degree in the dastgah',
  rawData: 'Raw data',
  close: 'Close',
  staffAlt: 'Staff notation for {mode} in {dastgah}',
  noteMapTitle: 'Note names',
  noteMapText: 'Do = C · Re = D · Mi = E · Fa = F · Sol = G · La = A · Si = B',
  noteMapAlt:
    'In the data, the letter before a note marks the accidental: b = flat, k = koron, s = sori, d = sharp.',
  legendTitle: 'Notes on the notation',
  legendSub: 'راهنمای نشانه‌ها',
  legendFoot: 'The staff images and mode data come from the earlier site. The staff is read from left to right.',
  offlineTitle: 'Offline use & downloads',
  offlineSub: 'استفادهٔ آفلاین و دریافت کتاب‌ها',
  booksTitle: 'Download the books',
  booksSub: 'دریافت کتاب‌ها',
  bookMeta: '{pages} pages · {size} MB',
  downloadAria: 'Download PDF — {lang}, {format}',
  topInstall: 'Offline install guide',
  topDownload: 'Download books (PDF)',
  refs: 'References',
  refsAlt: 'References from the earlier site',
  oldSiteLink: 'Original site',
  docDefault: 'Tar and Setar Tunings | Persian Tunings',
  docDastgah: '{dastgah} | Tar and Setar Tunings',
};

const COPY: Record<Lang, Record<CopyKey, string>> = { fa, en };
const FMT: Record<Lang, Intl.NumberFormat> = {
  fa: new Intl.NumberFormat('fa-IR'),
  en: new Intl.NumberFormat('en-US'),
};
const HZ: Record<Lang, Intl.NumberFormat> = {
  fa: new Intl.NumberFormat('fa-IR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }),
  en: new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }),
};

function readLang(): Lang {
  try {
    return localStorage.getItem('pt-lang') === 'en' ? 'en' : 'fa';
  } catch {
    return 'fa';
  }
}

function readTheme(): Theme {
  try {
    const saved = localStorage.getItem('pt-theme');
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    /* storage can be blocked */
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
}

/** A valid ?a4= or ?inst= in a shared link opens the sheet as it was shared. */
function readUrlA4(): number | null {
  const value = Number(new URLSearchParams(window.location.search).get('a4'));
  return (A4_VALUES as readonly number[]).includes(value) ? value : null;
}

function readUrlInstrument(): Instrument | null {
  const value = new URLSearchParams(window.location.search).get('inst');
  return value === 'tar' || value === 'setar' ? value : null;
}

function fill(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (whole, key: string) =>
    key in vars ? String(vars[key]) : whole,
  );
}

type SiteValue = {
  lang: Lang;
  setLang: (lang: Lang) => void;
  theme: Theme;
  setTheme: (theme: Theme) => void;
  a4: number;
  setA4: (a4: number) => void;
  inst: Instrument;
  setInst: (inst: Instrument) => void;
  dir: 'rtl' | 'ltr';
  t: (key: CopyKey, vars?: Record<string, string | number>) => string;
  n: (value: number) => string;
  hz: (value: number) => string;
};

const SiteContext = createContext<SiteValue | null>(null);

export function SiteProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(readLang);
  const [theme, setTheme] = useState<Theme>(readTheme);
  const [a4, setA4] = useState<number>(() => readUrlA4() ?? readA4());
  const [inst, setInst] = useState<Instrument>(
    () => readUrlInstrument() ?? readInstrument(),
  );

  useEffect(() => {
    writeA4(a4);
  }, [a4]);

  useEffect(() => {
    writeInstrument(inst);
  }, [inst]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'fa' ? 'rtl' : 'ltr';
    try {
      localStorage.setItem('pt-lang', lang);
    } catch {
      /* storage can be blocked */
    }
  }, [lang]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('pt-theme', theme);
    } catch {
      /* storage can be blocked */
    }
  }, [theme]);

  const value = useMemo<SiteValue>(() => {
    const t = (key: CopyKey, vars?: Record<string, string | number>) =>
      fill(COPY[lang][key], vars);
    return {
      lang,
      setLang,
      theme,
      setTheme,
      a4,
      setA4,
      inst,
      setInst,
      dir: lang === 'fa' ? 'rtl' : 'ltr',
      t,
      n: (v: number) => FMT[lang].format(v),
      hz: (v: number) => HZ[lang].format(v),
    };
  }, [lang, theme, a4, inst]);

  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>;
}

export function useSite(): SiteValue {
  const value = useContext(SiteContext);
  if (!value) throw new Error('useSite must be used inside SiteProvider');
  return value;
}
