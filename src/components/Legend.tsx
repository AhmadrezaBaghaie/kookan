import { intervalLabel } from '../lib';
import { useSite, type Lang } from '../site';
import OldSiteLink from './OldSiteLink';

type Term = {
  term: string;
  sub: string;
  text: string;
  sym?: string;
  glyph?: string;
  keys?: boolean;
};

const TERMS: Record<Lang, Term[]> = {
  fa: [
    {
      term: 'شاهد',
      sub: 'Shahed',
      text: 'نتی که جمله‌های دستگاه بیشتر روی آن می‌گردند؛ نقطهٔ تکیهٔ شنونده.',
    },
    {
      term: 'ایست موقت',
      sub: 'Temporary stop',
      text: 'نتی که عبارت موقتاً روی آن می‌ایستد و سپس ادامه می‌یابد.',
    },
    {
      term: 'ایست نهایی',
      sub: 'Final stop',
      text: 'نتی که عبارت با آن بسته می‌شود؛ پایان طبیعیِ یک جمله.',
    },
    {
      term: 'بمل',
      sub: 'Flat',
      glyph: '♭',
      text: 'نُت را نیم‌پرده پایین می‌آورد.',
    },
    {
      term: 'دیز',
      sub: 'Sharp',
      glyph: '♯',
      text: 'نُت را نیم‌پرده بالا می‌برد.',
    },
    {
      term: 'کرن',
      sub: 'Koron',
      sym: 'symbols/koron.png',
      text: 'نُت را حدود یک ربع‌پرده پایین می‌آورد. در نُت خط حامل با علامت مخصوص خود نشان داده می‌شود.',
    },
    {
      term: 'سری',
      sub: 'Sori',
      sym: 'symbols/sori.png',
      text: 'نُت را حدود یک ربع‌پرده بالا می‌برد. در نُت خط حامل با علامت مخصوص خود نشان داده می‌شود.',
    },
    {
      term: 'فاصله‌ها',
      sub: 'Intervals',
      keys: true,
      text: 'هفت عدد پشت سر هم، از چپ به راست. هر عدد فاصلهٔ یک نُت تا نُت بعد را بر حسب پرده (یک پرده = دو نیم‌پرده) نشان می‌دهد. مجموع آن‌ها ۶ پرده است؛ یعنی یک اکتاو.',
    },
  ],
  en: [
    {
      term: 'Shahed',
      sub: 'شاهد',
      text: 'The note that phrases of the dastgah return to; the point of rest for the listener.',
    },
    {
      term: 'Temporary stop',
      sub: 'ایست موقت',
      text: 'A note where a phrase pauses briefly, then continues.',
    },
    {
      term: 'Final stop',
      sub: 'ایست نهایی',
      text: 'The note that closes a phrase; the natural end of a sentence.',
    },
    {
      term: 'Flat',
      sub: 'بمل',
      glyph: '♭',
      text: 'Lowers a note by one half step.',
    },
    {
      term: 'Sharp',
      sub: 'دیز',
      glyph: '♯',
      text: 'Raises a note by one half step.',
    },
    {
      term: 'Koron',
      sub: 'کرن',
      sym: 'symbols/koron.png',
      text: 'Lowers a note by about a quarter step. It has its own sign on the staff.',
    },
    {
      term: 'Sori',
      sub: 'سری',
      sym: 'symbols/sori.png',
      text: 'Raises a note by about a quarter step. It has its own sign on the staff.',
    },
    {
      term: 'Intervals',
      sub: 'فاصله‌ها',
      keys: true,
      text: 'Seven numbers in a row, read from left to right. Each number shows the distance from one note to the next, in whole steps (one whole step = two half steps). The total is 6 whole steps, or one octave.',
    },
  ],
};

const RULES: Record<Lang, { title: string; rules: string[]; extra: string }> = {
  fa: {
    title: 'قاعده‌های فرکانس',
    rules: [
      'هر سیم در نزدیک‌ترین اکتاو به کوک مرجع دو سل ر ر قرار می‌گیرد: سه‌تار دو۴، سل۳، ر۴، ر۳؛ تار دو۴، دو۴، سل۳، سل۳، ر۴، ر۳.',
      'هیچ سیم بالاتر از می۴ (۳۲۹٫۶ هرتز) کوک نمی‌شود.',
    ],
    extra:
      'در موسیقی ایرانی رایج است که همهٔ سیم‌ها را نیم‌پرده یا یک‌پرده پایین‌تر کوک کنند.',
  },
  en: {
    title: 'Frequency rules',
    rules: [
      'Each string sits in the octave nearest to the reference tuning, Do Sol Re Re: setar Do4, Sol3, Re4, Re3; tar Do4, Do4, Sol3, Sol3, Re4, Re3.',
      'No string is tuned above Mi4 (329.6 Hz).',
    ],
    extra: 'Players often tune all strings down by a half step or a whole step.',
  },
};

export default function Legend() {
  const { lang, t } = useSite();
  const rules = RULES[lang];

  return (
    <section className="legend" aria-labelledby="legend-title">
      <div className="legend-head">
        <h2 id="legend-title">{t('legendTitle')}</h2>
        <span>{t('legendSub')}</span>
      </div>

      <div className="note-map">
        <span className="note-map-title">{t('noteMapTitle')}</span>
        <p>{t('noteMapText')}</p>
        <p className="note-map-alt">{t('noteMapAlt')}</p>
      </div>

      <dl className="legend-grid">
        {TERMS[lang].map((item) => (
          <div key={item.term}>
            <dt>
              {item.sym && (
                <img
                  className="legend-sym"
                  src={item.sym}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  width={15}
                  height={15}
                />
              )}
              {item.glyph && <span className="legend-glyph">{item.glyph}</span>}
              {item.term} <span>{item.sub}</span>
            </dt>
            <dd>
              {item.text}
              {item.keys && (
                <span className="legend-keys">
                  {[2, 3, 4, 5].map((d) => (
                    <span key={d} className={`legend-key is-${d}`}>
                      {intervalLabel(String(d), lang)}
                    </span>
                  ))}
                </span>
              )}
            </dd>
          </div>
        ))}
      </dl>

      <div className="freq-note legend-freq">
        <p>
          <strong>{rules.title}</strong>
        </p>
        <ol>
          {rules.rules.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ol>
        <p>{rules.extra}</p>
      </div>

      <p className="legend-foot">
        {t('legendFoot')} <OldSiteLink />
      </p>
    </section>
  );
}
