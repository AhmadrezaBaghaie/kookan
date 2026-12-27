import { useSite } from '../site';

type BookLang = 'fa' | 'en';
type BookFormat = 'a4' | 'mobile';

type Book = {
  lang: BookLang;
  format: BookFormat;
  file: string;
  pages: number;
  size: number;
};

const BOOKS: Book[] = [
  { lang: 'fa', format: 'a4', file: 'pdf/persian-tunings-fa.pdf', pages: 72, size: 5.8 },
  {
    lang: 'fa',
    format: 'mobile',
    file: 'pdf/persian-tunings-fa-mobile.pdf',
    pages: 132,
    size: 5.8,
  },
  { lang: 'en', format: 'a4', file: 'pdf/persian-tunings-en.pdf', pages: 72, size: 6.0 },
  {
    lang: 'en',
    format: 'mobile',
    file: 'pdf/persian-tunings-en-mobile.pdf',
    pages: 132,
    size: 6.1,
  },
];

const LANG_ORDER: BookLang[] = ['fa', 'en'];

type Copy = {
  lead: string;
  steps: string[];
  booksNote: string;
  groups: Record<BookLang, { name: string; sub: string }>;
  formats: Record<BookFormat, { name: string; hint: string }>;
};

const COPY: Record<BookLang, Copy> = {
  fa: {
    lead:
      'این سایت پس از نخستین بازدید در مرورگر شما ذخیره می‌شود و بعد از آن بدون اینترنت هم کار می‌کند.',
    steps: [
      'صفحه را یک بار کامل باز کنید تا همهٔ کوک‌ها، نُت‌ها و بخش‌های سایت در مرورگر ذخیره شوند.',
      'برای نصب روی گوشی یا رایانه، از منوی مرورگر «افزودن به صفحهٔ اصلی» یا «نصب برنامه» را انتخاب کنید.',
      'از این پس سایت را بدون اینترنت باز کنید؛ جست‌وجو، مقایسه و کوک‌سنج هم در دسترس‌اند.',
    ],
    booksNote:
      'کتاب‌ها به صورت PDF هستند: فارسی و انگلیسی، هر کدام برای چاپ (A4) و برای خواندن روی گوشی. برای دریافت به اینترنت نیاز دارید؛ پس از دریافت، کتاب‌ها بدون اینترنت باز می‌شوند.',
    groups: {
      fa: { name: 'فارسی', sub: 'Persian' },
      en: { name: 'انگلیسی', sub: 'English' },
    },
    formats: {
      a4: { name: 'نسخهٔ چاپی — A4', hint: 'برای چاپ و صفحهٔ بزرگ' },
      mobile: { name: 'نسخهٔ گوشی', hint: 'برای خواندن روی گوشی' },
    },
  },
  en: {
    lead:
      'After your first visit, your browser saves this site. After that, it also works without internet.',
    steps: [
      'Open this page once while you are online, so your browser saves all the tunings, notation and sections.',
      'To install the site on your phone or computer, choose “Add to Home Screen” or “Install app” in the browser menu.',
      'After that, open the site without internet; search, compare and the tuner still work.',
    ],
    booksNote:
      'The books are PDF files in Persian and English, each for print (A4) and for reading on a phone. You need internet to download them; once downloaded, they open without internet.',
    groups: {
      fa: { name: 'Persian', sub: 'فارسی' },
      en: { name: 'English', sub: 'انگلیسی' },
    },
    formats: {
      a4: { name: 'Print edition — A4', hint: 'For print and large screens' },
      mobile: { name: 'Phone edition', hint: 'For reading on a phone' },
    },
  },
};

function DownloadIcon() {
  return (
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
  );
}

export default function Offline() {
  const { lang, t, n, hz } = useSite();
  const copy = COPY[lang];

  return (
    <section className="offline" id="offline-install" aria-labelledby="offline-title">
      <div className="offline-head">
        <h2 id="offline-title">{t('offlineTitle')}</h2>
        <span>{t('offlineSub')}</span>
      </div>
      <p className="offline-lead">{copy.lead}</p>
      <ol className="offline-steps">
        {copy.steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>

      <div className="books-head" id="offline-books">
        <h3>{t('booksTitle')}</h3>
        <span>{t('booksSub')}</span>
      </div>
      <p className="books-note">{copy.booksNote}</p>
      {LANG_ORDER.map((bookLang) => (
        <div className="book-group" key={bookLang}>
          <div className="book-group-head">
            <h4>{copy.groups[bookLang].name}</h4>
            <span>{copy.groups[bookLang].sub}</span>
          </div>
          <div className="books">
            {BOOKS.filter((book) => book.lang === bookLang).map((book) => {
              const format = copy.formats[book.format];
              return (
                <a
                  key={book.file}
                  className="book"
                  href={`./${book.file}`}
                  download
                  aria-label={t('downloadAria', {
                    lang: copy.groups[book.lang].name,
                    format: format.name,
                  })}
                >
                  <span className="book-icon" aria-hidden="true">
                    <DownloadIcon />
                  </span>
                  <span className="book-text">
                    <span className="book-name">{format.name}</span>
                    <span className="book-hint">{format.hint}</span>
                    <span className="book-meta">
                      {t('bookMeta', { pages: n(book.pages), size: hz(book.size) })}
                    </span>
                  </span>
                  <span className="book-format" aria-hidden="true">
                    PDF
                  </span>
                </a>
              );
            })}
          </div>
        </div>
      ))}
    </section>
  );
}
