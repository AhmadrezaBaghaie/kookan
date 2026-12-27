import { useEffect, useMemo, useRef, useState } from 'react';
import raw from './data/tunings.json';
import type { Dataset, Mode, Tuning } from './types';
import { noteView, parentView, supportsSetar } from './lib';
import { AVAZ_OF, MAIN_ORDER, isAvaz, orderDastgahs } from './data/taxonomy';
import { useSite } from './site';
import Sidebar from './components/Sidebar';
import ModeCard from './components/ModeCard';
import TuningDialog from './components/TuningDialog';
import TuningIndex, { type TuningGroup, type TuningUse } from './components/TuningIndex';
import Legend from './components/Legend';
import References from './components/References';
import Offline from './components/Offline';
import Mark from './components/Mark';
import { PrintIcon } from './components/SpeakerIcon';
import OldSiteLink from './components/OldSiteLink';

const dataset = raw as unknown as Dataset;
const DASTGAH_FA: Record<string, string> = Object.fromEntries(
  dataset.dastgahs.map((d) => [d.name, d.fa]),
);
const ORDERED = orderDastgahs(dataset.dastgahs);
const ORDER_INDEX = new Map(ORDERED.map((x, i) => [x.d.id, i]));
const ALL_KEYS = new Set(
  dataset.dastgahs.flatMap((d) =>
    d.modes.flatMap((m) => m.tunings.map((t) => t.notes.join(' '))),
  ),
);

/** Reads up to two valid tuning keys from the compare list in the URL. */
function readCompare(params: URLSearchParams): string[] {
  const keys = params
    .getAll('compare')
    .map((key) => key.trim())
    .filter((key) => ALL_KEYS.has(key));
  return [...new Set(keys)].slice(0, 2);
}

function norm(value: string): string {
  return value
    .toLowerCase()
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/\u200c/g, ' ')
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/\s+/g, ' ')
    .trim();
}

type Detail = { dastgahId: string; mode: Mode; tuning: Tuning } | null;
type View = 'dastgah' | 'tuning';

function findDetail(modeId: string | null, tuningKey: string | null): Detail {
  if (!modeId || !tuningKey) return null;
  for (const d of dataset.dastgahs) {
    const mode = d.modes.find((m) => m.id === modeId);
    if (!mode) continue;
    const tuning = mode.tunings.find((t) => t.notes.join(' ') === tuningKey);
    if (tuning) return { dastgahId: d.id, mode, tuning };
  }
  return null;
}

/** Reads the view, filters, compare pair, and open sheet from the URL. */
function readUrlState(): {
  compare: string[];
  view: View;
  query: string;
  commonOnly: boolean;
  detail: Detail;
} {
  const params = new URLSearchParams(window.location.search);
  const compare = readCompare(params);
  return {
    compare,
    view:
      params.get('view') === 'tuning' || compare.length > 0
        ? 'tuning'
        : 'dastgah',
    query: params.get('q') ?? '',
    commonOnly: params.get('common') === '1',
    detail: findDetail(params.get('mode'), params.get('tuning')),
  };
}

const INITIAL_URL = readUrlState();

export default function App() {
  const { lang, t, n, theme, setTheme, setLang, a4, inst } = useSite();
  const [selected, setSelected] = useState<string>(() => {
    const hash = decodeURIComponent(window.location.hash.replace(/^#\/?/, ''));
    return dataset.dastgahs.some((d) => d.id === hash) ? hash : 'all';
  });
  const [view, setView] = useState<View>(INITIAL_URL.view);
  const [compare, setCompare] = useState<string[]>(INITIAL_URL.compare);
  const [query, setQuery] = useState(INITIAL_URL.query);
  const [commonOnly, setCommonOnly] = useState(INITIAL_URL.commonOnly);
  const [detail, setDetail] = useState<Detail>(INITIAL_URL.detail);
  const contentRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const onHash = () => {
      const hash = decodeURIComponent(window.location.hash.replace(/^#\/?/, ''));
      setSelected(dataset.dastgahs.some((d) => d.id === hash) ? hash : 'all');
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const active = dataset.dastgahs.find((d) => d.id === selected);
  useEffect(() => {
    document.title = active
      ? t('docDastgah', { dastgah: lang === 'fa' ? active.fa : active.name })
      : t('docDefault');
  }, [active, lang, t]);

  useEffect(() => {
    const params = new URLSearchParams();
    if (view === 'tuning') params.set('view', 'tuning');
    if (query) params.set('q', query);
    if (commonOnly) params.set('common', '1');
    for (const key of compare) params.append('compare', key);
    if (detail) {
      params.set('mode', detail.mode.id);
      params.set('tuning', detail.tuning.notes.join(' '));
      if (supportsSetar(detail.tuning.notes)) params.set('inst', inst);
      params.set('a4', String(a4));
    }
    const search = params.toString();
    window.history.replaceState(
      null,
      '',
      window.location.pathname +
        (search ? `?${search}` : '') +
        window.location.hash,
    );
  }, [view, query, commonOnly, compare, detail, inst, a4]);

  const select = (id: string) => {
    setSelected(id);
    window.history.replaceState(
      null,
      '',
      window.location.pathname +
        window.location.search +
        (id === 'all' ? '' : `#${id}`),
    );
    contentRef.current?.scrollIntoView({ block: 'start' });
  };

  const switchView = (next: View) => {
    setView(next);
    contentRef.current?.scrollIntoView({ block: 'start' });
  };

  const q = norm(query);

  const sections = useMemo(() => {
    return ORDERED.filter(({ d }) => selected === 'all' || d.id === selected)
      .map(({ d, parent }) => {
        const modes = d.modes
          .map((m) => {
            let tunings = m.tunings.filter((t) => !commonOnly || t.common);
            if (tunings.length === 0) return null;
            if (q) {
              const modeHay = norm(
                [
                  d.fa,
                  d.name,
                  parent?.fa ?? '',
                  parent?.name ?? '',
                  isAvaz(d.name) ? 'آواز avaz' : 'دستگاه dastgah',
                  'mode',
                  m.mode,
                  noteView(m.mode).fa,
                  m.shahed,
                  m.temp,
                  m.final,
                  m.staff,
                  parentView(m.parent, DASTGAH_FA),
                ].join(' '),
              );
              if (!modeHay.includes(q)) {
                tunings = tunings.filter((t) =>
                  norm(
                    [
                      t.tuning,
                      t.notes.join(' '),
                      t.notes.map((n) => noteView(n).fa).join(' '),
                      'تار سه‌تار tar setar dastgah mode',
                      t.common ? 'رایج common' : '',
                    ].join(' '),
                  ).includes(q),
                );
                if (tunings.length === 0) return null;
              }
            }
            return { ...m, tunings };
          })
          .filter((m): m is Mode => m !== null);
        return { ...d, modes, avazParent: parent };
      })
      .filter((d) => d.modes.length > 0);
  }, [q, commonOnly, selected]);

  const tuningCount = sections.reduce(
    (sum, d) => sum + d.modes.reduce((s, m) => s + m.tunings.length, 0),
    0,
  );
  const modeCount = sections.reduce((sum, d) => sum + d.modes.length, 0);

  /* all rows, for the "same tuning elsewhere" list */
  const useIndex = useMemo(() => {
    const map = new Map<string, TuningGroup>();
    for (const d of dataset.dastgahs) {
      for (const m of d.modes) {
        for (const t of m.tunings) {
          const key = t.notes.join(' ');
          const group = map.get(key) ?? { key, notes: t.notes, uses: [] };
          group.uses.push({ dastgah: d, mode: m, tuning: t });
          map.set(key, group);
        }
      }
    }
    return map;
  }, []);

  const allGroups = useMemo(
    () =>
      [...useIndex.values()].map((group) => ({
        ...group,
        uses: [...group.uses].sort(
          (a, b) =>
            (ORDER_INDEX.get(a.dastgah.id) ?? 99) -
              (ORDER_INDEX.get(b.dastgah.id) ?? 99) ||
            a.mode.order - b.mode.order,
        ),
      })),
    [useIndex],
  );

  const tuningGroups = useMemo(() => {
    const list: TuningGroup[] = [];
    for (const g of useIndex.values()) {
      let uses = g.uses.filter(
        (u) =>
          (selected === 'all' || u.dastgah.id === selected) &&
          (!commonOnly || u.tuning.common),
      );
      if (uses.length === 0) continue;
      if (q) {
        const hay = norm(
          [
            g.notes.join(' '),
            g.notes.map((n) => noteView(n).fa).join(' '),
            'تار سه‌تار tar setar dastgah mode tuning',
            ...uses.flatMap((u) => [
              u.dastgah.fa,
              u.dastgah.name,
              u.mode.mode,
              noteView(u.mode.mode).fa,
              u.tuning.common ? 'رایج common' : '',
            ]),
          ].join(' '),
        );
        if (!hay.includes(q)) continue;
      }
      uses = [...uses].sort(
        (a, b) =>
          (ORDER_INDEX.get(a.dastgah.id) ?? 99) - (ORDER_INDEX.get(b.dastgah.id) ?? 99) ||
          a.mode.order - b.mode.order,
      );
      list.push({ key: g.key, notes: g.notes, uses });
    }
    return list.sort((a, b) => b.uses.length - a.uses.length || a.key.localeCompare(b.key));
  }, [useIndex, q, commonOnly, selected]);

  const tuningUses = tuningGroups.reduce((sum, g) => sum + g.uses.length, 0);

  const detailItem = detail
    ? ORDERED.find((x) => x.d.id === detail.dastgahId)
    : undefined;
  const detailAvaz =
    detailItem?.parent && detail
      ? {
          fa: detailItem.d.fa,
          name: detailItem.d.name,
          parentFa: detailItem.parent.fa,
          parentName: detailItem.parent.name,
          degree: detail.mode.degree,
        }
      : undefined;

  const otherUses = useMemo(() => {
    if (!detail) return [];
    const key = detail.tuning.notes.join(' ');
    return (useIndex.get(key)?.uses ?? [])
      .filter(
        (u) =>
          !(u.dastgah.id === detail.dastgahId && u.mode.id === detail.mode.id),
      )
      .sort(
        (a, b) =>
          (ORDER_INDEX.get(a.dastgah.id) ?? 99) - (ORDER_INDEX.get(b.dastgah.id) ?? 99) ||
          a.mode.order - b.mode.order,
      );
  }, [detail, useIndex]);

  const pickUse = (u: TuningUse) =>
    setDetail({ dastgahId: u.dastgah.id, mode: u.mode, tuning: u.tuning });

  const compareFromSheet = (tuning: Tuning) => {
    const key = tuning.notes.join(' ');
    setCompare((old) =>
      old.includes(key)
        ? old
        : old.length < 2
          ? [...old, key]
          : [old[1], key],
    );
    setDetail(null);
    setView('tuning');
    window.requestAnimationFrame(() =>
      contentRef.current?.scrollIntoView({ block: 'start' }),
    );
  };

  const avazCount = Object.keys(AVAZ_OF).length;
  const themeLabel = theme === 'dark' ? t('themeToLight') : t('themeToDark');
  /* The hash holds the selected dastgah, so these links scroll instead. */
  const jump = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ block: 'start' });
  };

  return (
    <div className="page">
      <header className="masthead">
        <div className="topline">
          <div className="brand">
            <Mark size={34} />
            <span className="brand-text">
              <span className="brand-fa">کوکان</span>
              <span className="brand-en">Persian Tunings</span>
            </span>
          </div>
          <div className="topline-tools">
            <span className="topline-meta">{t('version')}</span>
            <div className="lang-switch" role="group" aria-label={t('langLabel')}>
              <button
                type="button"
                lang="fa"
                aria-pressed={lang === 'fa'}
                onClick={() => setLang('fa')}
              >
                فا
              </button>
              <button
                type="button"
                lang="en"
                aria-pressed={lang === 'en'}
                onClick={() => setLang('en')}
              >
                EN
              </button>
            </div>
            <button
              type="button"
              className="theme-btn"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              aria-label={themeLabel}
              title={themeLabel}
            >
              {theme === 'dark' ? (
                <svg viewBox="0 0 20 20" aria-hidden="true">
                  <circle cx="10" cy="10" r="3.4" fill="none" stroke="currentColor" strokeWidth="1.25" />
                  <path
                    d="M10 2v2M10 16v2M2 10h2M16 10h2M4.5 4.5l1.4 1.4M14.1 14.1l1.4 1.4M15.5 4.5l-1.4 1.4M5.9 14.1l-1.4 1.4"
                    stroke="currentColor"
                    strokeWidth="1.25"
                    strokeLinecap="round"
                  />
                </svg>
              ) : (
                <svg viewBox="0 0 20 20" aria-hidden="true">
                  <path
                    d="M15.6 12.3A6.4 6.4 0 0 1 7.7 4.4a6.5 6.5 0 1 0 7.9 7.9Z"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.25"
                    strokeLinejoin="round"
                  />
                </svg>
              )}
            </button>
          </div>
        </div>

        <div className="hero">
          <p className="eyebrow">
            <span className="eyebrow-rule" aria-hidden="true" />
            {t('tagline')}
          </p>
          <h1>{t('title')}</h1>
          <p className="lede">{t('lede')}</p>
          <div className="hero-links">
            <a
              className="hero-link"
              href="#offline-install"
              onClick={(e) => {
                e.preventDefault();
                jump('offline-install');
              }}
            >
              <svg viewBox="0 0 20 20" aria-hidden="true">
                <path
                  d="M10 4v11M5.8 10.8 10 15l4.2-4.2"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              {t('topInstall')}
            </a>
            <a
              className="hero-link"
              href="#offline-books"
              onClick={(e) => {
                e.preventDefault();
                jump('offline-books');
              }}
            >
              <svg viewBox="0 0 20 20" aria-hidden="true">
                <path
                  d="M10 3v9M6.4 8.6 10 12.2l3.6-3.6M4 15.8h12"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              {t('topDownload')}
            </a>
          </div>
          <dl className="stats">
            <div>
              <dt>{t('statsDastgah')}</dt>
              <dd>{n(MAIN_ORDER.length)}</dd>
            </div>
            <div>
              <dt>{t('statsAvaz')}</dt>
              <dd>{n(avazCount)}</dd>
            </div>
            <div>
              <dt>{t('statsMode')}</dt>
              <dd>{n(dataset.meta.modes)}</dd>
            </div>
            <div>
              <dt>{t('statsTuning')}</dt>
              <dd>{n(useIndex.size)}</dd>
            </div>
            <div>
              <dt>{t('statsUse')}</dt>
              <dd>{n(dataset.meta.tunings)}</dd>
            </div>
          </dl>
        </div>
        <div className="staff-rule" aria-hidden="true" />
      </header>

      <div className="layout">
        <Sidebar
          items={ORDERED}
          selected={selected}
          onSelect={select}
          total={dataset.meta.tunings}
        />

        <main className="content" ref={contentRef}>
          <div className="print-head" aria-hidden="true">
            <strong>کوکان · Persian Tunings</strong>
            <span>
              {view === 'dastgah'
                ? `${t('tabDastgah')} · ${
                    active ? (lang === 'fa' ? active.fa : active.name) : t('railAll')
                  }`
                : t('tabTuning')}
              {query ? ` · “${query}”` : ''}
              {commonOnly ? ` · ${t('commonOnly')}` : ''}
            </span>
          </div>
          <div className="toolbar">
            <div
              className="views"
              role="tablist"
              aria-label={lang === 'fa' ? 'نوع نمایش' : 'View'}
            >
              <button
                type="button"
                role="tab"
                aria-selected={view === 'dastgah'}
                onClick={() => switchView('dastgah')}
              >
                {t('tabDastgah')}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={view === 'tuning'}
                onClick={() => switchView('tuning')}
              >
                {t('tabTuning')}
              </button>
            </div>
            <label className="search">
              <svg viewBox="0 0 20 20" aria-hidden="true">
                <circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
                <path d="M12.7 12.7 17 17" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
              </svg>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('searchPlaceholder')}
                aria-label={t('searchLabel')}
              />
              {query && (
                <button
                  type="button"
                  className="search-clear"
                  onClick={() => setQuery('')}
                  aria-label={t('clearSearch')}
                >
                  ×
                </button>
              )}
            </label>
            <button
              type="button"
              className="switch"
              aria-pressed={commonOnly}
              onClick={() => setCommonOnly((v) => !v)}
            >
              <span className="switch-track" aria-hidden="true" />
              <span>{t('commonOnly')}</span>
            </button>
            <button
              type="button"
              className="switch print-btn"
              onClick={() => window.print()}
            >
              <PrintIcon />
              <span>{t('print')}</span>
            </button>
          </div>

          <p className="results-line" aria-live="polite">
            {view === 'dastgah'
              ? t('resultsDastgah', {
                  tunings: n(tuningCount),
                  modes: n(modeCount),
                })
              : t('resultsTuning', {
                  unique: n(tuningGroups.length),
                  uses: n(tuningUses),
                })}
          </p>

          {view === 'dastgah' ? (
            sections.length === 0 ? (
              <div className="empty">
                <p>{t('empty')}</p>
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setCommonOnly(false);
                  }}
                >
                  {t('clearFilters')}
                </button>
              </div>
            ) : (
              sections.map((d) => {
                const avazParent = d.avazParent;
                const avazDegree = d.modes[0]?.degree ?? 1;
                const total = d.modes.reduce((s, m) => s + m.tunings.length, 0);
                return (
                  <section
                    className={avazParent ? 'dastgah is-avaz' : 'dastgah'}
                    key={d.id}
                    aria-labelledby={`dastgah-${d.id}`}
                  >
                    <div className="dastgah-head">
                      <h2 id={`dastgah-${d.id}`}>
                        {avazParent && <span className="avaz-tag">{t('avazTag')}</span>}
                        {lang === 'fa' ? d.fa : d.name}
                        <span
                          className="dastgah-latin"
                          dir={lang === 'fa' ? 'ltr' : 'rtl'}
                        >
                          {lang === 'fa' ? d.name : d.fa}
                        </span>
                      </h2>
                      <p>
                        {avazParent && (
                          <>
                            {t('partOf', {
                              parent: lang === 'fa' ? avazParent.fa : avazParent.name,
                              degree: n(avazDegree),
                            })}{' '}
                            <span className="sep">·</span>{' '}
                          </>
                        )}
                        {t('headMeta', {
                          modes: n(d.modes.length),
                          tunings: n(total),
                        })}
                      </p>
                    </div>
                    <div className="cards">
                      {d.modes.map((m) => (
                        <ModeCard
                          key={m.id}
                          dastgah={d}
                          mode={m}
                          avaz={
                            avazParent
                              ? {
                                  fa: d.fa,
                                  name: d.name,
                                  parentFa: avazParent.fa,
                                  parentName: avazParent.name,
                                  degree: m.degree,
                                }
                              : undefined
                          }
                          onOpen={(mode, tuning) =>
                            setDetail({ dastgahId: d.id, mode, tuning })
                          }
                        />
                      ))}
                    </div>
                  </section>
                );
              })
            )
          ) : tuningGroups.length === 0 ? (
            <div className="empty">
              <p>{t('empty')}</p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setCommonOnly(false);
                }}
              >
                {t('clearFilters')}
              </button>
            </div>
          ) : (
            <TuningIndex
              groups={tuningGroups}
              allGroups={allGroups}
              compare={compare}
              onCompareChange={setCompare}
              onOpen={pickUse}
            />
          )}

          <Legend />
          <Offline />
        </main>
      </div>

      <footer className="site-foot">
        <div className="foot-brand">
          <Mark size={24} />
          <p>
            {t('footerNote')} <OldSiteLink />
          </p>
        </div>
        <div className="foot-side">
          <References />
          <span className="foot-credit">{t('madeBy')}</span>
          <span className="foot-meta">Tar &amp; Setar · Persian Tunings</span>
        </div>
      </footer>

      {detail && detailItem && (
        <TuningDialog
          key={`${detail.mode.id}-${detail.tuning.tuning}-${detail.dastgahId}`}
          dastgah={detailItem.d}
          mode={detail.mode}
          tuning={detail.tuning}
          avaz={detailAvaz}
          uses={otherUses}
          onPickUse={pickUse}
          onCompare={() => compareFromSheet(detail.tuning)}
          onClose={() => setDetail(null)}
        />
      )}
    </div>
  );
}
