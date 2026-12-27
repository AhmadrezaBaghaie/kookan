import type { Dastgah } from '../types';
import { useSite } from '../site';
import OldSiteLink from './OldSiteLink';

type Item = { d: Dastgah; parent?: Dastgah };

type Props = {
  items: Item[];
  selected: string;
  onSelect: (id: string) => void;
  total: number;
};

export default function Sidebar({ items, selected, onSelect, total }: Props) {
  const { lang, t, n } = useSite();
  const allSub = lang === 'fa' ? 'All' : 'همه';

  return (
    <aside className="rail">
      <div className="rail-head">
        <span className="rail-title">{t('railTitle')}</span>
        <span className="rail-sub">{t('railSub')}</span>
      </div>
      <nav className="rail-nav" aria-label={t('railTitle')}>
        <button
          type="button"
          className="rail-item rail-all"
          aria-current={selected === 'all'}
          onClick={() => onSelect('all')}
        >
          <span className="rail-fa">{t('railAll')}</span>
          <span className="rail-en">{allSub}</span>
          <span className="rail-count">{n(total)}</span>
        </button>
        {items.map(({ d, parent }) => {
          const count = d.modes.reduce((sum, m) => sum + m.tunings.length, 0);
          const aria = parent
            ? lang === 'fa'
              ? `آواز ${d.fa} از ${parent.fa}`
              : `Avaz ${d.name} of ${parent.name}`
            : lang === 'fa'
              ? d.fa
              : d.name;
          return (
            <button
              key={d.id}
              type="button"
              className={parent ? 'rail-item rail-avaz' : 'rail-item'}
              aria-current={selected === d.id}
              aria-label={aria}
              onClick={() => onSelect(d.id)}
            >
              <span className="rail-fa">
                {parent && <span className="rail-avaz-word">{t('avazWord')} </span>}
                {lang === 'fa' ? d.fa : d.name}
              </span>
              <span className="rail-en" lang={lang === 'fa' ? 'en' : 'fa'} dir={lang === 'fa' ? 'ltr' : 'rtl'}>
                {lang === 'fa' ? d.name : d.fa}
              </span>
              <span className="rail-count">{n(count)}</span>
            </button>
          );
        })}
      </nav>
      <p className="rail-note">
        {t('railNote')} <OldSiteLink />
      </p>
    </aside>
  );
}
