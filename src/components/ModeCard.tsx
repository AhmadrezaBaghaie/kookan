import { noteView, startView, tuningNotes, valueList } from '../lib';
import IntervalStrip from './IntervalStrip';
import Notation from './Notation';
import { useSite } from '../site';
import type { Dastgah, Mode, Tuning } from '../types';

type Avaz = {
  fa: string;
  name: string;
  parentFa: string;
  parentName: string;
  degree: number;
};

type Props = {
  dastgah: Dastgah;
  mode: Mode;
  avaz?: Avaz;
  onOpen: (mode: Mode, tuning: Tuning) => void;
};

export default function ModeCard({ dastgah, mode, avaz, onOpen }: Props) {
  const { lang, t, n } = useSite();
  const start = startView(mode.start, lang).fa;
  const shahed = valueList(mode.shahed, lang);
  const temp = valueList(mode.temp, lang);
  const final = valueList(mode.final, lang);
  const variable = valueList(mode.variable, lang);
  const accidentals = mode.staff && mode.staff !== '-' ? mode.staff.split(' ') : [];
  const modeLabel = noteView(mode.mode).fa;
  const tunings = [...mode.tunings].sort(
    (a, b) => Number(b.common) - Number(a.common),
  );

  return (
    <article className="card" id={mode.id}>
      <header className="card-head">
        <div className="card-title">
          <div>
            <h3 className="mode-name">
              <span>{lang === 'fa' ? modeLabel : mode.mode}</span>
              <span
                className="mode-latin"
                dir={lang === 'fa' ? 'ltr' : 'rtl'}
              >
                {lang === 'fa' ? mode.mode : modeLabel}
              </span>
            </h3>
            {avaz && (
              <p className="mode-parent">
                {t('modeAvaz', {
                  avaz: lang === 'fa' ? avaz.fa : avaz.name,
                  degree: n(avaz.degree),
                  parent: lang === 'fa' ? avaz.parentFa : avaz.parentName,
                })}
              </p>
            )}
          </div>
        </div>
      </header>

      <Notation
        src={mode.img}
        alt={t('staffAlt', { mode: modeLabel, dastgah: dastgah.fa })}
        loading="lazy"
      />

      {accidentals.length > 0 && (
        <div className="acc-row" aria-label={t('keySignature')}>
          <span className="acc-label">{t('keySignature')}</span>
          {accidentals.map((a) => {
            const v = noteView(a);
            return (
              <span
                className="chip"
                key={a}
                title={lang === 'fa' ? v.latin : v.fa}
              >
                {lang === 'fa' ? v.fa : v.latin}
              </span>
            );
          })}
        </div>
      )}

      {mode.intervals && (
        <div className="interval-inline">
          <span className="interval-label">{t('intervals')}</span>
          <IntervalStrip intervals={mode.intervals} />
        </div>
      )}

      <dl className="facts">
        <div>
          <dt>{t('start')}</dt>
          <dd>{start}</dd>
        </div>
        <div>
          <dt>{t('shahed')}</dt>
          <dd>{shahed.length ? shahed[0].fa : '—'}</dd>
        </div>
        <div>
          <dt>{t('tempStop')}</dt>
          <dd>
            {temp.length
              ? temp.map((item) => item.fa).join(lang === 'fa' ? '، ' : ', ')
              : '—'}
          </dd>
        </div>
        <div>
          <dt>{t('finalStop')}</dt>
          <dd>
            {final.length
              ? final.map((item) => item.fa).join(lang === 'fa' ? '، ' : ', ')
              : '—'}
          </dd>
        </div>
        {variable.length > 0 && (
          <div className="fact-wide">
            <dt>{t('variable')}</dt>
            <dd>
              {variable.map((item) => item.fa).join(lang === 'fa' ? '، ' : ', ')}
            </dd>
          </div>
        )}
      </dl>

      <ul className="tunings" aria-label={t('tuningsLabel')}>
        {tunings.map((tuning, i) => {
          const notes = tuningNotes(tuning.notes);
          return (
            <li key={`${mode.id}-${i}`}>
              <button
                type="button"
                className="tuning"
                onClick={() => onOpen(mode, tuning)}
                aria-label={t('tuningAria', {
                  notes: notes
                    .map((item) => (lang === 'fa' ? item.fa : item.latin))
                    .join(lang === 'fa' ? '، ' : ', '),
                })}
                aria-haspopup="dialog"
              >
                <span className="strings">
                  {notes.map((item, j) => (
                    <span
                      className="pill"
                      key={j}
                      title={lang === 'fa' ? item.latin : item.fa}
                    >
                      {lang === 'fa' ? item.fa : item.latin}
                    </span>
                  ))}
                </span>
                <span className="tuning-meta">
                  {tuning.common && (
                    <span className="common" title={t('commonBadge')}>
                      {t('common')}
                    </span>
                  )}
                  <svg viewBox="0 0 16 16" aria-hidden="true" className="chev">
                    <path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" strokeWidth="1.4" />
                  </svg>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </article>
  );
}
