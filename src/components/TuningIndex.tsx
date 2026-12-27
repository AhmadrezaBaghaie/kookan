import { useEffect, useMemo, useRef } from 'react';
import { expandStrings, noteView, stringFrequencies } from '../lib';
import { playTone } from '../audio';
import SpeakerIcon from './SpeakerIcon';
import { useSite } from '../site';
import type { Dastgah, Mode, Tuning } from '../types';

export type TuningUse = { dastgah: Dastgah; mode: Mode; tuning: Tuning };
export type TuningGroup = { key: string; notes: string[]; uses: TuningUse[] };

type Props = {
  groups: TuningGroup[];
  allGroups: TuningGroup[];
  compare: string[];
  onCompareChange: (keys: string[]) => void;
  onOpen: (use: TuningUse) => void;
};

type UseByDastgah = { dastgah: Dastgah; uses: TuningUse[] };

function byDastgah(uses: TuningUse[]): UseByDastgah[] {
  const map = new Map<string, UseByDastgah>();
  for (const use of uses) {
    const entry = map.get(use.dastgah.id) ?? { dastgah: use.dastgah, uses: [] };
    entry.uses.push(use);
    map.set(use.dastgah.id, entry);
  }
  return [...map.values()];
}

export default function TuningIndex({
  groups,
  allGroups,
  compare,
  onCompareChange,
  onOpen,
}: Props) {
  const { t, n, lang, a4 } = useSite();
  const showNote = (note: string) =>
    lang === 'fa' ? noteView(note).fa : noteView(note).latin;
  const panelRef = useRef<HTMLElement>(null);

  const pickedGroups = useMemo(
    () =>
      compare
        .map((key) => allGroups.find((group) => group.key === key))
        .filter((group): group is TuningGroup => Boolean(group)),
    [compare, allGroups],
  );

  const toggle = (key: string) => {
    if (compare.includes(key)) {
      onCompareChange(compare.filter((item) => item !== key));
    } else if (compare.length < 2) {
      onCompareChange([...compare, key]);
    } else {
      onCompareChange([compare[1], key]);
    }
  };

  useEffect(() => {
    if (pickedGroups.length !== 2) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    panelRef.current?.scrollIntoView({
      behavior: reduce ? 'auto' : 'smooth',
      block: 'nearest',
    });
  }, [pickedGroups.length]);

  const pair = pickedGroups.length === 2 ? pickedGroups : null;
  const frequenciesFor = (group: TuningGroup) => {
    const instrument = group.notes.length > 4 ? 'tar' : 'setar';
    return stringFrequencies(expandStrings(group.notes, instrument), instrument, a4);
  };
  const pairFrequencies = pair ? pair.map(frequenciesFor) : [];
  const rows = pair
    ? Array.from(
        { length: Math.max(pair[0].notes.length, pair[1].notes.length) },
        (_, i) => ({
          a: pair[0].notes[i],
          b: pair[1].notes[i],
          index: i,
        }),
      )
    : [];
  const diffCount = rows.filter((row) => row.a !== row.b).length;

  return (
    <>
      {pair && (
        <section
          className="compare-panel"
          ref={panelRef}
          aria-labelledby="compare-title"
        >
          <div className="compare-head">
            <h2 id="compare-title">{t('compareTitle')}</h2>
            <button
              type="button"
              className="compare-clear"
              onClick={() => onCompareChange([])}
            >
              {t('compareClear')}
            </button>
          </div>

          <div className="cmp-scroll">
            <table className="cmp-table">
              <colgroup>
                <col className="cmp-col-num" />
                <col />
                <col />
              </colgroup>
              <thead>
                <tr>
                  <th scope="col">
                    <span className="cmp-th">{t('compareString')}</span>
                  </th>
                  {pair.map((group) => (
                    <th scope="col" key={group.key}>
                      <span className="cmp-tuning" title={group.key}>
                        {group.notes.map(showNote).join(' · ')}
                      </span>
                      <button
                        type="button"
                        className="cmp-remove"
                        onClick={() => toggle(group.key)}
                        aria-label={`${t('compareClear')}: ${group.notes
                          .map(showNote)
                          .join(lang === 'fa' ? '، ' : ', ')}`}
                      >
                        ×
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const same = row.a === row.b;
                  return (
                    <tr key={row.index} className={same ? undefined : 'is-diff'}>
                      <th scope="row">{n(row.index + 1)}</th>
                      <td>
                        {row.a ? (
                          <span className="cmp-note">
                            <span
                              className="pill"
                              title={
                                lang === 'fa'
                                  ? noteView(row.a).latin
                                  : noteView(row.a).fa
                              }
                            >
                              {showNote(row.a)}
                            </span>
                            <button
                              type="button"
                              className="cmp-play"
                              onClick={() => playTone(pairFrequencies[0][row.index])}
                              aria-label={t('audioCompare', {
                                note: showNote(row.a),
                                n: n(row.index + 1),
                              })}
                              title={t('audioCompare', {
                                note: showNote(row.a),
                                n: n(row.index + 1),
                              })}
                            >
                              <SpeakerIcon />
                            </button>
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        {row.b ? (
                          <span className="cmp-note">
                            <span
                              className="pill"
                              title={
                                lang === 'fa'
                                  ? noteView(row.b).latin
                                  : noteView(row.b).fa
                              }
                            >
                              {showNote(row.b)}
                            </span>
                            <button
                              type="button"
                              className="cmp-play"
                              onClick={() => playTone(pairFrequencies[1][row.index])}
                              aria-label={t('audioCompare', {
                                note: showNote(row.b),
                                n: n(row.index + 1),
                              })}
                              title={t('audioCompare', {
                                note: showNote(row.b),
                                n: n(row.index + 1),
                              })}
                            >
                              <SpeakerIcon />
                            </button>
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <p className={diffCount ? 'compare-result is-diff' : 'compare-result'}>
            {diffCount
              ? t('compareDiff', { count: n(diffCount) })
              : t('compareSame')}
          </p>
          <p className="compare-note">{t('compareNote')}</p>

          <h3 className="cmp-context-title">{t('compareContext')}</h3>
          <div className="cmp-context">
            {pair.map((group) => {
              const common = group.uses.some((use) => use.tuning.common);
              const sides = [
                ...new Set(group.uses.map((use) => use.tuning.rl)),
              ].filter((side) => side === 'R' || side === 'L');
              return (
                <section className="cmp-context-col" key={group.key}>
                  <header className="cmp-context-head">
                    <span className="cmp-context-notes">
                      {group.notes.map(showNote).join(' · ')}
                    </span>
                    <span className="cmp-context-count">
                      {t('uses', { count: n(group.uses.length) })}
                    </span>
                  </header>
                  <div className="cmp-tags">
                    {common && (
                      <span className="badge badge-accent">{t('commonBadge')}</span>
                    )}
                    {group.notes.length > 4 && (
                      <span className="badge">{t('tarOnly')}</span>
                    )}
                    {sides.map((side) => (
                      <span className="badge" key={side}>
                        {side === 'R' ? t('sideR') : t('sideL')}
                      </span>
                    ))}
                  </div>
                  <ul className="cmp-uses">
                    {byDastgah(group.uses).map(({ dastgah, uses }) => (
                      <li key={dastgah.id}>
                        <span className="cmp-dastgah">
                          {lang === 'fa' ? dastgah.fa : dastgah.name}
                        </span>
                        <span className="cmp-use-modes">
                          {uses.map((use) => (
                            <button
                              key={`${use.dastgah.id}-${use.mode.id}`}
                              type="button"
                              className="cmp-mode"
                              onClick={() => onOpen(use)}
                              title={`${use.dastgah.name} · ${use.mode.mode} · ${use.tuning.tuning}`}
                            >
                              {lang === 'fa'
                                ? noteView(use.mode.mode).fa
                                : noteView(use.mode.mode).latin}
                            </button>
                          ))}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        </section>
      )}

      {!pair && compare.length === 1 && (
        <p className="compare-hint">
          <span>{t('comparePickAnother')}</span>
          <button
            type="button"
            className="compare-clear"
            onClick={() => onCompareChange([])}
          >
            {t('compareClear')}
          </button>
        </p>
      )}

      <div className="tgrid">
        {groups.map((group) => {
          const isPicked = compare.includes(group.key);
          return (
            <article
              className={isPicked ? 'tcard is-picked' : 'tcard'}
              key={group.key}
            >
              <header className="tcard-head">
                <div className="strings">
                  {group.notes.map((note, i) => {
                    const view = noteView(note);
                    return (
                      <span
                        className="pill"
                        key={`${note}-${i}`}
                        title={lang === 'fa' ? view.latin : view.fa}
                      >
                        {lang === 'fa' ? view.fa : view.latin}
                      </span>
                    );
                  })}
                </div>
                <div className="tcard-tools">
                  <span className="tcount">
                    {t('uses', { count: n(group.uses.length) })}
                  </span>
                  <button
                    type="button"
                    className="compare-toggle"
                    aria-pressed={isPicked}
                    onClick={() => toggle(group.key)}
                  >
                    <svg viewBox="0 0 16 16" aria-hidden="true">
                      <path
                        d="M2 4.5h5M2 11.5h5M9 2v12M9 4.5h5M9 11.5h5"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.3"
                      />
                    </svg>
                    <span>
                      {isPicked ? t('compareSelected') : t('compareAdd')}
                    </span>
                  </button>
                </div>
              </header>
              <p className="tcard-title">{t('tcardTitle')}</p>
              <div className="uses">
                {group.uses.map((use) => (
                  <button
                    key={`${use.dastgah.id}-${use.mode.id}`}
                    type="button"
                    className="use-chip"
                    onClick={() => onOpen(use)}
                    title={`${use.dastgah.name} · ${use.mode.mode} · ${use.tuning.tuning}`}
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
            </article>
          );
        })}
      </div>
    </>
  );
}
