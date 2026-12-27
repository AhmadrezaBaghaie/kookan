import { useEffect, useRef, useState } from 'react';
import {
  noteView,
  startView,
  valueList,
  expandStrings,
  supportsSetar,
  stringFrequencies,
  copyText,
} from '../lib';
import { A4_VALUES } from '../prefs';
import { playSequence, playTone, stopTones } from '../audio';
import IntervalStrip from './IntervalStrip';
import Notation from './Notation';
import SpeakerIcon, { PrintIcon, StopIcon } from './SpeakerIcon';
import Tuner from './Tuner';
import { useSite } from '../site';
import type { Instrument } from '../lib';
import type { Dastgah, Mode, Tuning } from '../types';
import type { TuningUse } from './TuningIndex';

type Props = {
  dastgah: Dastgah;
  mode: Mode;
  tuning: Tuning;
  avaz?: {
    fa: string;
    name: string;
    parentFa: string;
    parentName: string;
    degree: number;
  };
  uses: TuningUse[];
  onPickUse: (use: TuningUse) => void;
  onCompare: () => void;
  onClose: () => void;
};

export default function TuningDialog({
  dastgah,
  mode,
  tuning,
  avaz,
  uses,
  onPickUse,
  onCompare,
  onClose,
}: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { lang, t, n, hz, a4, setA4, inst: savedInst, setInst } = useSite();
  const tarOnly = !supportsSetar(tuning.notes);
  const inst: Instrument = tarOnly ? 'tar' : savedInst;
  const [copied, setCopied] = useState<'idle' | 'done' | 'fail'>('idle');
  const notes = tuning.notes.map(noteView);
  const modeLabel = noteView(mode.mode).fa;
  const rawStrings = expandStrings(tuning.notes, inst);
  const strings = rawStrings.map(noteView);
  const frequencies = stringFrequencies(rawStrings, inst, a4);
  const intervalTotal = mode.intervals
    ? mode.intervals.split('').reduce((sum, d) => sum + Number(d), 0)
    : 0;
  const separator = lang === 'fa' ? '، ' : ', ';
  const variable = valueList(mode.variable, lang);

  const gName = lang === 'fa' ? dastgah.fa : dastgah.name;
  const gSub = lang === 'fa' ? dastgah.name : dastgah.fa;
  const mName = lang === 'fa' ? modeLabel : mode.mode;
  const mSub = lang === 'fa' ? mode.mode : modeLabel;
  const noteTitle = notes
    .map((note) => (lang === 'fa' ? note.fa : note.latin))
    .join(separator);
  const staffAlt = t('staffAlt', {
    mode: lang === 'fa' ? modeLabel : mode.mode,
    dastgah: lang === 'fa' ? dastgah.fa : dastgah.name,
  });

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    document.documentElement.dataset.sheet = 'open';
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
      delete document.documentElement.dataset.sheet;
    };
  }, []);

  useEffect(() => {
    stopTones();
  }, [inst]);

  const shareLink = async () => {
    const url = new URL(window.location.href);
    url.searchParams.set('mode', mode.id);
    url.searchParams.set('tuning', tuning.notes.join(' '));
    if (!tarOnly) url.searchParams.set('inst', inst);
    url.searchParams.set('a4', String(a4));
    const ok = await copyText(url.toString());
    setCopied(ok ? 'done' : 'fail');
  };

  useEffect(() => () => stopTones(), []);

  return (
    <dialog
      className="sheet"
      ref={dialogRef}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) dialogRef.current?.close();
      }}
      aria-labelledby="sheet-title"
    >
      <div className="sheet-panel">
        <header className="sheet-head">
          <div>
            <p className="sheet-eyebrow">
              {avaz ? `${t('avazWord')} ` : ''}
              {gName} <span className="mode-latin">{gSub}</span>{' '}
              <span className="sep">·</span> {mName}{' '}
              <span className="mode-latin">{mSub}</span>
            </p>
            <h2 id="sheet-title">{noteTitle}</h2>
            <p className="sheet-latin" dir={lang === 'fa' ? 'ltr' : 'rtl'}>
              {lang === 'fa'
                ? tuning.tuning
                : notes.map((note) => note.fa).join('، ')}
            </p>
          </div>
          <button
            type="button"
            className="close no-print"
            onClick={() => dialogRef.current?.close()}
            aria-label={t('close')}
          >
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="1.4" />
            </svg>
          </button>
        </header>

        <Notation big src={mode.img} alt={staffAlt} />

        <div className="sheet-badges">
          <span className="badge">{inst === 'tar' ? t('tar') : t('setar')}</span>
          <span className="badge">
            {t('stringCount', { count: n(strings.length) })}
          </span>
          {tarOnly && <span className="badge">{t('tarOnly')}</span>}
          {tuning.common && (
            <span className="badge badge-accent">{t('commonBadge')}</span>
          )}
          <button
            type="button"
            className="compare-from-sheet no-print"
            onClick={onCompare}
          >
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path
                d="M2 4.5h5M2 11.5h5M9 2v12M9 4.5h5M9 11.5h5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.3"
              />
            </svg>
            {t('compareWith')}
          </button>
          <button
            type="button"
            className="compare-from-sheet no-print"
            onClick={shareLink}
            aria-live="polite"
          >
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path
                d="M6.6 9.4a2.4 2.4 0 0 1 0-3.4l2-2a2.4 2.4 0 0 1 3.4 3.4l-1 1M9.4 6.6a2.4 2.4 0 0 1 0 3.4l-2 2a2.4 2.4 0 0 1-3.4-3.4l1-1"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.3"
                strokeLinecap="round"
              />
            </svg>
            {copied === 'done'
              ? t('copyLinkDone')
              : copied === 'fail'
                ? t('copyLinkFail')
                : t('copyLink')}
          </button>
          <button
            type="button"
            className="compare-from-sheet no-print"
            onClick={() => window.print()}
          >
            <PrintIcon />
            {t('print')}
          </button>
        </div>

        {!tarOnly && (
          <div className="inst-toggle no-print" role="tablist" aria-label={t('tar') + ' / ' + t('setar')}>
            <button
              type="button"
              role="tab"
              aria-selected={inst === 'setar'}
              onClick={() => setInst('setar')}
            >
              {t('setar')} <span>{t('fourStrings')}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={inst === 'tar'}
              onClick={() => setInst('tar')}
            >
              {t('tar')} <span>{t('sixStrings')}</span>
            </button>
          </div>
        )}

        <section className="block">
          <div className="block-head">
            <h3 className="block-title">
              {t('stringsTitle')} <span>{t('stringsSub')}</span>
            </h3>
            <div className="block-actions no-print">
              <label className="a4-select" title={t('a4Aria')}>
                <span>A4</span>
                <select
                  value={a4}
                  aria-label={t('a4Aria')}
                  onChange={(e) => setA4(Number(e.target.value))}
                >
                  {A4_VALUES.map((value) => (
                    <option key={value} value={value}>
                      {n(value)} Hz
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                className="sound-btn"
                onClick={() => playSequence(frequencies)}
                aria-label={t('audioAll')}
                title={t('audioAll')}
              >
                <SpeakerIcon />
              </button>
              <button
                type="button"
                className="sound-btn"
                onClick={stopTones}
                aria-label={t('audioStop')}
                title={t('audioStop')}
              >
                <StopIcon />
              </button>
            </div>
          </div>
          <ul className="string-list">
            {strings.map((string, i) => (
              <li key={i}>
                <span className="str-num">{n(i + 1)}</span>
                <span className="str-note">
                  {lang === 'fa' ? string.fa : string.latin}
                </span>
                <span className="str-line" aria-hidden="true" />
                <span
                  className="str-latin"
                  dir={lang === 'fa' ? 'ltr' : 'rtl'}
                  title={lang === 'fa' ? string.latin : string.fa}
                >
                  {lang === 'fa' ? string.latin : string.fa}
                </span>
                <span className="str-hz" dir="ltr" title="Hz">
                  {hz(frequencies[i])} <small>Hz</small>
                </span>
                <button
                  type="button"
                  className="str-play no-print"
                  onClick={() => playTone(frequencies[i])}
                  aria-label={t('audioString', { n: n(i + 1) })}
                  title={t('audioString', { n: n(i + 1) })}
                >
                  <SpeakerIcon />
                </button>
              </li>
            ))}
          </ul>
          <p className="audio-note">{t('audioNote')}</p>
        </section>

        <Tuner frequencies={frequencies} strings={strings} />

        {mode.intervals && (
          <section className="block">
            <h3 className="block-title">
              {t('intervals')}
            </h3>
            <IntervalStrip intervals={mode.intervals} />
            <p className="intervals-foot">
              {t('intervalFoot', { total: n(intervalTotal / 4) })}
            </p>
          </section>
        )}

        {uses.length > 0 && (
          <section className="block">
            <h3 className="block-title">
              {t('sameTuning')} <span>{t('sameTuningSub')}</span>
            </h3>
            <div className="uses">
              {uses.map((use) => (
                <button
                  key={`${use.dastgah.id}-${use.mode.id}`}
                  type="button"
                  className="use-chip"
                  onClick={() => onPickUse(use)}
                >
                  <span>{lang === 'fa' ? use.dastgah.fa : use.dastgah.name}</span>
                  <span className="use-mode">
                    {lang === 'fa'
                      ? noteView(use.mode.mode).fa
                      : noteView(use.mode.mode).latin}
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        <section className="block">
          <h3 className="block-title">
            {t('modeSpecs')} <span>{t('modeSpecsSub')}</span>
          </h3>
          <dl className="detail-grid">
            <div>
              <dt>{t('start')}</dt>
              <dd>{startView(mode.start, lang).fa}</dd>
            </div>
            <div>
              <dt>{t('shahed')}</dt>
              <dd>
                {valueList(mode.shahed, lang)
                  .map((value) => value.fa)
                  .join(separator) || '—'}
              </dd>
            </div>
            <div>
              <dt>{t('tempStop')}</dt>
              <dd>
                {valueList(mode.temp, lang)
                  .map((value) => value.fa)
                  .join(separator) || '—'}
              </dd>
            </div>
            <div>
              <dt>{t('finalStop')}</dt>
              <dd>
                {valueList(mode.final, lang)
                  .map((value) => value.fa)
                  .join(separator) || '—'}
              </dd>
            </div>
            {variable.length > 0 && (
              <div>
                <dt>{t('variable')}</dt>
                <dd>{variable.map((value) => value.fa).join(separator)}</dd>
              </div>
            )}
            <div>
              <dt>{t('keySignature')}</dt>
              <dd className="acc-inline">
                {mode.staff === '-'
                  ? '—'
                  : mode.staff.split(' ').map((s) => {
                      const view = noteView(s);
                      return (
                        <span
                          className="chip"
                          key={s}
                          title={lang === 'fa' ? view.latin : view.fa}
                        >
                          {lang === 'fa' ? view.fa : view.latin}
                        </span>
                      );
                    })}
              </dd>
            </div>
            {avaz && (
              <>
                <div>
                  <dt>{t('motherDastgah')}</dt>
                  <dd>{lang === 'fa' ? avaz.parentFa : avaz.parentName}</dd>
                </div>
                <div>
                  <dt>{t('avazDegree')}</dt>
                  <dd>{n(avaz.degree)}</dd>
                </div>
              </>
            )}
          </dl>
        </section>

        <details className="raw">
          <summary>{t('rawData')}</summary>
          <dl className="raw-grid" dir="ltr">
            <div>
              <dt>DastgahAvaz</dt>
              <dd>{dastgah.name}</dd>
            </div>
            <div>
              <dt>Mode</dt>
              <dd>{mode.mode}</dd>
            </div>
            <div>
              <dt>ModeOrder</dt>
              <dd>{mode.order}</dd>
            </div>
            <div>
              <dt>Staff</dt>
              <dd>{mode.staff}</dd>
            </div>
            {avaz && (
              <>
                <div>
                  <dt>Parent</dt>
                  <dd>{mode.parent}</dd>
                </div>
                <div>
                  <dt>DegreeToParent</dt>
                  <dd>{mode.degree}</dd>
                </div>
              </>
            )}
            <div>
              <dt>Start</dt>
              <dd>{mode.start}</dd>
            </div>
            <div>
              <dt>IntervalsSignature</dt>
              <dd>{mode.intervals}</dd>
            </div>
            <div>
              <dt>Shahed</dt>
              <dd>{mode.shahed}</dd>
            </div>
            <div>
              <dt>TemporaryStop</dt>
              <dd>{mode.temp}</dd>
            </div>
            <div>
              <dt>FinalStop</dt>
              <dd>{mode.final}</dd>
            </div>
            <div>
              <dt>Variable</dt>
              <dd>{mode.variable}</dd>
            </div>
            <div>
              <dt>Tuning</dt>
              <dd>{tuning.tuning}</dd>
            </div>
            <div>
              <dt>RightOrLeftTuning</dt>
              <dd>{tuning.rl}</dd>
            </div>
            <div>
              <dt>TuningPopularity</dt>
              <dd>{tuning.pop}</dd>
            </div>
            <div>
              <dt>Common</dt>
              <dd>{tuning.common ? '1' : '0'}</dd>
            </div>
          </dl>
        </details>
      </div>
    </dialog>
  );
}
