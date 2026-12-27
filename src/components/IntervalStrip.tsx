import { intervalLabel } from '../lib';
import { useSite } from '../site';

type Props = { intervals: string };

/** Seven quarter-tone steps, read from left to right. */
export default function IntervalStrip({ intervals }: Props) {
  const { lang, t } = useSite();
  const steps = intervals.split('');
  return (
    <div
      className="intervals"
      dir="ltr"
      role="img"
      aria-label={`${t('intervals')}: ${steps
        .map((d) => intervalLabel(d, lang))
        .join(lang === 'fa' ? '، ' : ', ')}`}
    >
      {steps.map((d, i) => (
        <span
          key={i}
          className={`interval-step is-${d}`}
          style={{ flexGrow: Number(d) }}
        >
          {intervalLabel(d, lang)}
        </span>
      ))}
    </div>
  );
}
