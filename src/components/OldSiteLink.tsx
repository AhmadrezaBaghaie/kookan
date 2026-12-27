import { useSite } from '../site';

export const OLD_SITE_URL =
  'https://ahmadrezabaghaie.github.io/PersianTunings/page.Page1.html';

export default function OldSiteLink() {
  const { t } = useSite();
  return (
    <a
      className="old-site-link"
      href={OLD_SITE_URL}
      target="_blank"
      rel="noopener noreferrer"
    >
      {t('oldSiteLink')}
      <svg viewBox="0 0 12 12" aria-hidden="true">
        <path
          d="M3.5 8.5 8.5 3.5M4.6 3.5h3.9v3.9"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </a>
  );
}
