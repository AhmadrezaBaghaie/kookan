import { useRef } from 'react';
import { useSite } from '../site';
import OldSiteLink from './OldSiteLink';

export default function References() {
  const ref = useRef<HTMLDialogElement>(null);
  const { t } = useSite();

  return (
    <>
      <button
        type="button"
        className="foot-ref"
        onClick={() => ref.current?.showModal()}
        aria-haspopup="dialog"
      >
        {t('refs')}
      </button>
      <dialog
        className="sheet refs"
        ref={ref}
        aria-label={t('refs')}
        onClick={(e) => {
          if (e.target === ref.current) ref.current?.close();
        }}
      >
        <div className="sheet-panel">
          <div className="refs-head">
            <button
              type="button"
              className="close"
              aria-label={t('close')}
              onClick={() => ref.current?.close()}
            >
              <svg viewBox="0 0 20 20" aria-hidden="true">
                <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="1.4" />
              </svg>
            </button>
          </div>
          <img
            className="refs-img"
            src="refs/original-references.png"
            alt={t('refsAlt')}
            loading="lazy"
            decoding="async"
            width={813}
            height={743}
          />
          <p className="refs-source">
            <OldSiteLink />
          </p>
        </div>
      </dialog>
    </>
  );
}
