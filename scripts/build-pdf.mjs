#!/usr/bin/env node
/**
 * Builds the Kokan book in Persian and English, as A4 print PDFs (pdf/persian-tunings-{fa,en}.pdf)
 * and as phone-sized PDFs (105 x 228 mm, single column, pdf/persian-tunings-{fa,en}-mobile.pdf).
 *
 *   node scripts/build-pdf.mjs                 build HTML, check for overflow, print all PDFs
 *   node scripts/build-pdf.mjs --no-print      build and check only
 *   node scripts/build-pdf.mjs --only=fa       limit to one language
 *   node scripts/build-pdf.mjs --format=mobile limit to one format (a4 | mobile)
 *   node scripts/build-pdf.mjs --post-outline  add bookmarks to existing PDFs only
 *
 * Every page is a fixed sheet, so page numbers are known before printing
 * and all cross-references (contents, mode pages, tuning pages, index) can
 * carry real page numbers and clickable links.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  noteView,
  startView,
  valueList,
  expandStrings,
  supportsSetar,
  stringFrequencies,
  intervalLabel,
} from '../src/lib.ts';
import { orderDastgahs } from '../src/data/taxonomy.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BUILD_DIR = path.join(ROOT, 'pdf-build');
const PDF_DIR = path.join(ROOT, 'pdf');
const A4_HZ = 440;
const OLD_SITE_URL =
  'https://ahmadrezabaghaie.github.io/PersianTunings/page.Page1.html';

const args = process.argv.slice(2);
const NO_PRINT = args.includes('--no-print');
const POST_OUTLINE = args.includes('--post-outline');
const ONLY = args.find((a) => a.startsWith('--only='))?.slice(7) ?? null;
const ONLY_FORMAT = args.find((a) => a.startsWith('--format='))?.slice(9) ?? null;
const FORMATS = ONLY_FORMAT ? [ONLY_FORMAT] : ['a4', 'mobile'];
const pdfFile = (lang, format) =>
  `persian-tunings-${lang}${format === 'mobile' ? '-mobile' : ''}.pdf`;
const htmlFile = (lang, format) => `${format === 'mobile' ? 'mobile-' : ''}${lang}.html`;

const dataset = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'src/data/tunings.json'), 'utf8'),
);
const ORDERED = orderDastgahs(dataset.dastgahs);

/* ---------- tiny HTML helpers ---------- */

const esc = (value) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const markSvg = (sizeMm = 4) =>
  `<svg class="mark" style="width:${sizeMm}mm;height:${sizeMm}mm" viewBox="0 0 40 40" fill="none" aria-hidden="true"><g stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"><path d="M20 18.4c3.5 0 4.8 2 4.4 4.4-.3 1.7-2 2.4-2 3.7s2.1 1.7 3.4 3.2c1.7 2 1 5.6-2.2 7-1.1.5-2.3.7-3.6.7s-2.5-.2-3.6-.7c-3.2-1.4-3.9-5-2.2-7 1.3-1.5 3.4-1.9 3.4-3.2s-1.7-2-2-3.7c-.4-2.4.9-4.4 4.4-4.4Z"/><path d="M20 18.4V5.6"/><path d="M16.6 8.4h6.8M16.6 11.6h6.8M16.6 14.8h6.8"/><path d="M20 5.6c0-1.8 1.3-2.8 2.8-2.8"/></g></svg>`;

const STAR =
  '<svg class="star" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.4l1.9 4 4.4.6-3.2 3 .8 4.4L8 11.3 4.1 13.4l.8-4.4-3.2-3 4.4-.6z" fill="currentColor"/></svg>';

const SYMBOLS = {
  koron: '<img class="sym" src="./assets/symbols/koron.png" alt="" width="40" height="40">',
  sori: '<img class="sym" src="./assets/symbols/sori.png" alt="" width="40" height="40">',
};

/* Persian illumination (tazhib) ornaments on each staff card: a rosette on the top rule and four corner pieces */
const TAZ_CREST = `<svg class="nc-crest" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19.5" fill="#f7f1e5"/><circle cx="20" cy="20" r="15.4" fill="#faf4e6" stroke="#a9854f" stroke-width="1.1"/><g fill="none" stroke="#9a3a22" stroke-width="1" stroke-linejoin="round"><rect x="14.6" y="14.6" width="10.8" height="10.8"/><rect x="14.6" y="14.6" width="10.8" height="10.8" transform="rotate(45 20 20)"/></g><circle cx="20" cy="20" r="2.3" fill="#a9854f"/><circle cx="20" cy="20" r=".9" fill="#9a3a22"/></svg>`;
const tazCorner = (cls) =>
  `<svg class="nc-corner ${cls}" viewBox="0 0 28 28" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"><path d="M2.5 26 V13 C2.5 7 7 2.5 13 2.5 H26"/><path d="M7 26 V15 C7 10.5 10.5 7 15 7 H26" opacity=".5"/></g><path d="M5 18 C5.5 12 9 7.5 14 5.5 C14.5 11 11 16.5 5 18 Z" fill="#b4593d" opacity=".85"/><circle cx="5" cy="5" r="1.8" fill="currentColor"/></svg>`;
const TAZ_HTML = TAZ_CREST + tazCorner('nc-tl') + tazCorner('nc-tr') + tazCorner('nc-bl') + tazCorner('nc-br');

/* ---------- fonts and styles ---------- */

const CSS = `
@font-face{font-family:'Vazirmatn';font-style:normal;font-weight:300 700;font-display:swap;src:url('./assets/fonts/vazirmatn-arabic.woff2') format('woff2');unicode-range:U+0600-06FF,U+0750-077F,U+0870-0891,U+0897-08E1,U+08E3-08FF,U+200C-200E,U+2010-2011,U+204F,U+2E41,U+FB50-FDFF,U+FE70-FE74,U+FE76-FEFC}
@font-face{font-family:'Vazirmatn';font-style:normal;font-weight:300 700;font-display:swap;src:url('./assets/fonts/vazirmatn-latin.woff2') format('woff2');unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}
@font-face{font-family:'EB Garamond';font-style:normal;font-weight:400 500;font-display:swap;src:url('./assets/fonts/ebgaramond-latin.woff2') format('woff2')}
@font-face{font-family:'EB Garamond';font-style:italic;font-weight:400 500;font-display:swap;src:url('./assets/fonts/ebgaramond-italic-latin.woff2') format('woff2')}

@page{size:A4;margin:0}
:root{
  --paper:#f7f1e5; --card:#fcf9f2; --ink:#241c15; --ink-2:#4a4036; --ink-3:#7d705f;
  --line:#d8cbb5; --line-2:#e7ddcc; --accent:#9a3a22; --accent-2:#b4593d; --gold:#a9854f;
  --accent-bg:#f0e2d6; --serif:'EB Garamond',Georgia,serif; --sans:'Vazirmatn',Tahoma,sans-serif;
}
html[lang="fa"]{--main:var(--sans);--fs:11.8pt;--lh:1.68;--title-weight:600}
html[lang="en"]{--main:'EB Garamond',var(--sans),Georgia,serif;--fs:13.4pt;--lh:1.38;--title-weight:500}
*,*::before,*::after{box-sizing:border-box}
html,body{margin:0;padding:0;background:#fff}
body{font-family:var(--main);font-size:var(--fs);line-height:var(--lh);color:var(--ink);font-feature-settings:'ss01';font-variant-numeric:lining-nums}
h1,h2,h3,h4,p,dl,dd,dt,figure,ol,ul{margin:0;padding:0}
ol,ul{list-style:none}
a{color:inherit;text-decoration:none}
.per{font-family:var(--sans)}
.lat{font-family:var(--serif)}
html[lang="fa"] .lat,html[lang="fa"] .sec{font-style:italic}
.sec{font-family:var(--serif);font-weight:400;color:var(--ink-3)}
html[lang="en"] .sec{font-family:var(--sans);font-style:normal}
.caps{font-family:var(--serif);letter-spacing:.2em;text-transform:uppercase;font-size:.76em}
.mark{display:block;color:inherit}
.star{width:1em;height:1em;display:inline-block;flex-shrink:0}
.sym{width:3.4mm;height:3.4mm;vertical-align:-.5mm;margin-inline-end:1mm}

/* ---------- sheet ---------- */
.sheet{width:210mm;height:297mm;position:relative;overflow:hidden;background:var(--paper);display:flex;flex-direction:column;padding:12mm 15mm 10mm;break-after:page;page-break-after:always}
.sheet:last-child{break-after:auto;page-break-after:auto}
.page-body{flex:1;min-height:0;overflow:hidden;display:flex;flex-direction:column}
.run-head{display:flex;align-items:center;justify-content:space-between;gap:4mm;height:5.6mm;padding-bottom:2mm;margin-bottom:3.6mm;border-bottom:.3mm solid var(--line);font-size:.68em;color:var(--ink-3);flex-shrink:0}
.rh-brand{display:inline-flex;align-items:center;gap:1.6mm;color:var(--ink-2);white-space:nowrap}
.rh-brand .mark{color:var(--accent)}
.rh-title{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
html[lang="en"] .rh-title{letter-spacing:.08em;text-transform:uppercase;font-size:.9em}
.run-foot{display:flex;align-items:center;justify-content:center;gap:3mm;height:5.4mm;margin-top:2.4mm;color:var(--ink-2);font-size:.76em;flex-shrink:0}
.run-foot::before,.run-foot::after{content:'';width:12mm;height:.25mm;background:var(--line)}
.pno{font-weight:600;min-width:7mm;text-align:center}

/* ---------- shared parts ---------- */
.eyebrow{display:flex;align-items:center;flex-wrap:wrap;gap:2mm;font-size:.74em;color:var(--accent);font-weight:500}
.eyebrow .rule{display:inline-block;width:7mm;height:.3mm;background:var(--accent);opacity:.6;flex-shrink:0}
.eyebrow .sep{color:var(--accent);opacity:.55}
.eyebrow .sec{font-weight:400;font-size:1em}
.page-title{font-size:2.05em;font-weight:var(--title-weight);line-height:1.24;color:var(--ink)}
.page-title .sec{display:block;font-size:.42em;margin-top:1.2mm}
.page-sub{margin-top:1.8mm;font-size:.93em;color:var(--ink-2);max-width:162mm}
.page-note{margin-top:3mm;font-size:.78em;color:var(--ink-3)}
.block-head{display:flex;align-items:baseline;gap:2.4mm}
.block-head h2{font-size:1.1em;font-weight:var(--title-weight);line-height:1.3}
.block-head small{font-size:.78em;color:var(--ink-3)}
.dots{flex:1;min-width:5mm;border-bottom:.3mm dotted var(--line);align-self:center;transform:translateY(.5mm)}
.ref-page{font-weight:600;color:var(--accent);white-space:nowrap;font-size:.88em}
.pills{display:inline-flex;flex-wrap:wrap;gap:1.3mm;align-items:center}
.pill{display:inline-flex;align-items:center;justify-content:center;min-width:8.6mm;padding:.35mm 2.4mm;border-radius:1.8mm;background:var(--paper);border:.25mm solid var(--line);font-size:.92em;line-height:1.5;color:var(--ink);white-space:nowrap}
.badge{display:inline-flex;align-items:center;gap:1.1mm;padding:.35mm 2.3mm;border:.25mm solid var(--line);border-radius:10mm;font-size:.72em;color:var(--ink-2);background:var(--card);line-height:1.5;white-space:nowrap}
.badge.accent{border-color:var(--accent-2);color:var(--accent);background:var(--accent-bg)}
.badge .star{width:.95em;height:.95em}
.tag{display:inline-flex;align-items:center;gap:.8mm;padding:0 1.8mm;border:.25mm solid var(--line);border-radius:5mm;font-size:.64em;color:var(--ink-2);line-height:1.5;white-space:nowrap;background:var(--paper)}
.tag.accent{color:var(--accent);border-color:var(--accent-2);background:var(--accent-bg)}
.tag .star{width:.9em;height:.9em}
.gold-rule{width:26mm;height:.3mm;background:var(--gold);opacity:.85}

/* ---------- cover / colophon ---------- */
.sheet.dark{background:radial-gradient(120% 90% at 50% 12%,#9c4128 0%,#85331e 52%,#6f2817 100%);color:#f7efe1;padding:0}
.frame{position:absolute;border-radius:1.2mm;pointer-events:none}
.frame-1{inset:8mm;border:.35mm solid rgba(240,220,190,.55)}
.frame-2{inset:10.4mm;border:.18mm solid rgba(240,220,190,.35)}
.cover-inner,.col-inner{position:relative;flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:34mm 26mm}
.cover-lockup{position:absolute;top:22mm;left:0;right:0;display:flex;flex-direction:column;align-items:center;gap:1.3mm}
.cover-brand{font-family:var(--sans);font-size:1.32em;font-weight:600;letter-spacing:.01em;color:#f7efe1;line-height:1.4}
.cover-brand-sub{color:#e4c79c;font-size:.7em}
.cover-mark{width:34mm;height:34mm;border:.3mm solid rgba(228,199,156,.7);border-radius:50%;display:flex;align-items:center;justify-content:center;margin-bottom:9mm;color:#f7efe1}
.cover-mark.small{width:22mm;height:22mm;margin-bottom:5mm}
.cover-title{font-size:2.85em;font-weight:var(--title-weight);line-height:1.3;max-width:152mm;letter-spacing:-.004em;color:#f7efe1}
html[lang="en"] .cover-title{font-size:3.05em;line-height:1.16}
.cover-sub{margin-top:3.6mm;font-size:1.08em;color:rgba(247,239,225,.86)}
.cover-inner .gold-rule{margin:6.5mm 0 5.5mm;background:#e4c79c}
.cover-author{font-size:1.24em;font-weight:600;color:#f7efe1;margin-bottom:3.4mm}
html[lang="en"] .cover-author{font-weight:var(--title-weight);letter-spacing:.01em}
.cover-stats{font-size:.86em;color:rgba(247,239,225,.84)}
.cover-foot{position:absolute;bottom:20mm;left:0;right:0;display:flex;align-items:center;justify-content:center;gap:2.8mm;font-size:.84em;color:rgba(247,239,225,.86)}
.sep-dot{width:.9mm;height:.9mm;border-radius:50%;background:#e4c79c;display:inline-block}
.col-inner{padding:32mm 30mm}
.col-lockup{display:flex;align-items:baseline;gap:3mm;justify-content:center}
.col-title{margin-top:4mm;font-size:1.7em;font-weight:var(--title-weight);line-height:1.3;color:#f7efe1}
.col-inner .gold-rule{margin:5mm 0 6mm;background:#e4c79c}
.col-text{max-width:126mm;font-size:.92em;color:rgba(247,239,225,.9)}
.col-stats{margin-top:6mm;font-size:.86em;color:#e4c79c}
.col-author{margin-top:4.5mm;font-size:1.02em;font-weight:600;color:#e4c79c}
.col-small{margin-top:3.2mm;font-size:.78em;color:rgba(247,239,225,.78)}
.col-edition{margin-top:3mm;font-size:.78em;color:rgba(247,239,225,.62)}

/* ---------- title page ---------- */
.title-page{display:flex;flex-direction:column;align-items:center;text-align:center;padding-top:10mm}
.tp-head{display:flex;flex-direction:column;align-items:center;gap:3mm}
.tp-mark{color:var(--accent)}
.tp-brand{display:flex;flex-direction:column;align-items:center;gap:1mm}
.tp-brand-main{font-size:1.12em;font-weight:600}
.tp-brand-sub{color:var(--ink-3)}
.tp-mid{margin-top:28mm;display:flex;flex-direction:column;align-items:center}
.tp-title{font-size:2.7em;font-weight:var(--title-weight);line-height:1.28;color:var(--ink)}
html[lang="en"] .tp-title{font-size:3em;line-height:1.18}
.tp-sub{margin-top:3mm;font-size:1.06em;color:var(--accent)}
.tp-mid .gold-rule{margin:6mm 0 4mm;width:22mm}
.tp-author{margin-bottom:2mm;font-size:1.2em;font-weight:600;color:var(--ink)}
html[lang="en"] .tp-author{font-weight:var(--title-weight)}
.tp-edition{font-size:.84em;color:var(--ink-3)}
.tp-foot{margin-top:auto;padding-bottom:4mm;display:flex;flex-direction:column;align-items:center;gap:5mm;max-width:152mm}
.tp-intro{font-size:.95em;color:var(--ink-2)}
.tp-stats{display:flex;align-items:stretch}
.tp-stats>div{padding:0 5.5mm;display:flex;flex-direction:column-reverse;align-items:center;gap:.5mm;border-inline-end:.25mm solid var(--line)}
.tp-stats>div:last-child{border-inline-end:none}
.tp-stats dd{font-size:1.85em;font-weight:600;color:var(--accent);line-height:1.1}
html[lang="en"] .tp-stats dd{font-weight:500}
.tp-stats dt{font-size:.74em;color:var(--ink-3)}
.tp-companion{font-size:.8em;color:var(--ink-3)}

/* ---------- guide pages ---------- */
.g-grid{margin-top:4mm;display:grid;grid-template-columns:1fr 1fr;gap:3mm 4.6mm;align-items:start}
.g-card{padding:2.6mm 3.4mm 2.8mm;background:var(--card);border:.25mm solid var(--line-2);border-radius:2.4mm}
.g-card.wide{grid-column:1/-1}
.g-card h3{font-size:1em;font-weight:var(--title-weight);color:var(--ink);margin-bottom:1mm}
html[lang="en"] .g-card h3{font-size:1.08em}
.g-card p{font-size:.9em;color:var(--ink-2);line-height:var(--lh)}
.g-card p+p{margin-top:1.4mm}
.g-card .lat{color:var(--ink-3)}
.g-card.plain{background:transparent;border:none;border-radius:0;padding:0 0 2mm;border-bottom:.25mm solid var(--line-2)}
.terms-grid{display:grid;grid-template-columns:1fr 1fr;column-gap:7mm;margin-top:3mm;flex:1;align-content:space-between}
.term{padding:2.2mm 0 2.4mm;border-bottom:.25mm solid var(--line-2)}
.term.wide{grid-column:1/-1}
.term-head{font-size:1.04em;font-weight:var(--title-weight);display:flex;align-items:baseline;gap:2mm;margin-bottom:.8mm;line-height:1.4}
html[lang="en"] .term-head{font-size:1.1em}
.term-head .sub{font-size:.76em;color:var(--ink-3);font-weight:400}
.term p{font-size:.9em;color:var(--ink-2)}
.term .intervals{margin:2mm 0 1.6mm;max-width:160mm}
.term .int-cap{font-size:.78em;color:var(--ink-3);margin-top:1mm}
.sample-card{margin-top:3.6mm}
.sample-grid{display:grid;grid-template-columns:1fr 1fr;gap:5mm;margin-top:2mm}
.sample-item .lab{font-size:.78em;color:var(--ink-3);margin-bottom:1.3mm}
.sample-note{margin-top:2.2mm;font-size:.76em;color:var(--ink-3)}

/* ---------- contents ---------- */
.toc-part{display:flex;align-items:baseline;gap:2.4mm;margin-top:2.8mm;padding-bottom:1.2mm;border-bottom:.35mm solid var(--ink-2);font-weight:var(--title-weight);font-size:1em}
.toc-part a{display:flex;align-items:baseline;gap:2.4mm;flex:1;min-width:0}
.toc-part .sec{font-size:.82em;font-weight:400}
.toc-chs{margin-top:.4mm}
.toc-ch{padding:.85mm 0 .7mm;border-bottom:.25mm solid var(--line-2)}
.toc-ch-row{display:flex;align-items:baseline;gap:2.4mm}
.toc-num{color:var(--accent);font-weight:600;min-width:5mm;font-size:.86em}
.toc-name{font-weight:var(--title-weight);font-size:1.06em}
.toc-tag{font-size:.6em;color:var(--ink-3);border:.25mm solid var(--line);border-radius:5mm;padding:0 1.7mm;line-height:1.55}
.toc-ch-row .sec{font-size:.84em;margin-inline-start:.2mm}
.toc-modes{margin-top:.35mm;padding-inline-start:6.8mm;display:flex;flex-wrap:wrap;align-items:baseline;gap:.25mm 1.9mm;font-size:.78em;color:var(--ink-3)}
.toc-mode{display:inline-flex;align-items:baseline;gap:1.1mm}
.toc-mode .toc-mp{color:var(--accent);font-weight:600}
.toc-mode .sep{color:var(--line)}
.toc-tail{margin-top:2.8mm;display:flex;flex-direction:column;gap:1.1mm}
.toc-tail-row{display:flex;align-items:baseline;gap:2.4mm;font-size:.88em}
.toc-tail-row .tt-name{font-weight:var(--title-weight)}
.toc-tail-row .sec{font-size:.85em}
.toc-tunings{margin-top:3.4mm;columns:3;column-gap:4mm}
.toc-t-row{display:flex;align-items:baseline;gap:1.2mm;padding:.95mm 0;border-bottom:.25mm dotted var(--line-2);font-size:.82em;break-inside:avoid}
.toc-tunings .toc-t-row{gap:.7mm;font-size:.76em}
.toc-tunings .dots{min-width:2mm}
.toc-t-notes{white-space:nowrap}
.toc-t-row .star{width:.82em;height:.82em;color:var(--gold);align-self:center}
.toc-t-row .ref-page{font-weight:500;font-size:.95em}

/* ---------- part and chapter openers ---------- */
.opener{position:relative;flex:1;min-height:0;display:flex;flex-direction:column;justify-content:center;padding-bottom:6mm}
.opener-top{display:flex;flex-direction:column;align-items:flex-start}
.opener-title{margin-top:3.2mm;font-size:3.05em;font-weight:var(--title-weight);line-height:1.22}
.opener-title .sec{display:inline-block;margin-inline-start:4.5mm;font-size:.38em}
.opener-text{margin-top:4.6mm;max-width:150mm;font-size:1em;color:var(--ink-2)}
.opener-tags{margin-top:3.4mm;display:flex;align-items:center;gap:2.6mm;flex-wrap:wrap}
.opener-parent{font-size:.92em;color:var(--ink-2)}
.opener-meta{margin-top:2.4mm;font-size:.86em;color:var(--ink-3)}
.mini-head{font-size:.82em;font-weight:500;color:var(--ink-3);margin-bottom:1.4mm}
html[lang="en"] .mini-head{text-transform:uppercase;letter-spacing:.14em;font-size:.68em}
.opener-list-wrap{margin-top:7mm}
.opener-row{display:flex;align-items:baseline;gap:2.6mm;padding:2.05mm 0;border-bottom:.25mm solid var(--line-2)}
.opener-num{color:var(--accent);font-weight:600;min-width:6.4mm;font-size:.88em}
.opener-name{font-size:1.14em;font-weight:var(--title-weight);display:inline-flex;align-items:baseline;gap:2.4mm}
.opener-name .sec{font-size:.72em;font-weight:400}
.opener-tag{font-size:.66em;color:var(--ink-3);border:.25mm solid var(--line);border-radius:5mm;padding:.1mm 1.8mm;line-height:1.7}
.opener-mark{position:absolute;bottom:0;left:0;right:0;display:flex;justify-content:center;color:var(--accent);opacity:.75}
.stat-row{margin-top:6mm;display:flex;gap:4mm;flex-wrap:wrap}
.stat{padding:2.8mm 5mm 2.5mm;background:var(--card);border:.25mm solid var(--line-2);border-radius:2.4mm;min-width:36mm}
.stat b{display:block;font-size:1.75em;font-weight:var(--title-weight);color:var(--accent);line-height:1.15}
.stat span{font-size:.78em;color:var(--ink-3)}
.part2-pop{margin-top:7mm}
.part2-pop .ref-list{margin-top:2mm}
.ref-list{display:flex;flex-direction:column;gap:.7mm}
.ref-row{display:flex;align-items:center;gap:2.2mm;padding:.6mm 2.4mm;border:.25mm solid var(--line-2);border-radius:2.2mm;background:var(--card)}
.ref-row .pills{flex-wrap:nowrap}
.row-badges{display:inline-flex;gap:1.2mm;align-items:center}
.ref-note{font-size:.76em;color:var(--ink-3);white-space:nowrap}

/* ---------- mode pages ---------- */
.m-group{display:flex;flex-direction:column;flex:1;min-height:0}
.m-entry{display:flex;flex-direction:column;flex-shrink:0}
.m-group .m-entry + .m-entry{margin-top:1.6mm;padding-top:2.2mm;border-top:.25mm solid var(--line)}
.m-head{display:flex;align-items:baseline;gap:1.6mm 3mm;flex-wrap:wrap}
.m-title{display:flex;align-items:baseline;gap:1.6mm;font-size:1.5em;font-weight:var(--title-weight);line-height:1.2}
.m-title .mode-word{font-size:.6em;font-weight:500;color:var(--accent)}
.m-title .sec{font-size:.62em;font-weight:400}
.notation-card{margin-top:2mm;width:74%;align-self:center;position:relative;background:#faf4e6;border:.32mm solid var(--gold);border-radius:1.8mm;padding:2.6mm 5.2mm 1.6mm}
.notation-card::before{content:'';position:absolute;inset:.85mm;border:.16mm solid rgba(154,58,34,.45);border-radius:1.05mm;pointer-events:none;z-index:0}
.notation-card img{display:block;width:100%;height:auto;mix-blend-mode:multiply;position:relative;z-index:1}
.nc-crest{position:absolute;z-index:3;top:-3.4mm;left:50%;width:6.8mm;height:6.8mm;transform:translateX(-50%)}
.nc-corner{position:absolute;z-index:2;width:3.8mm;height:3.8mm;color:var(--gold)}
.nc-tl{top:1.15mm;left:1.15mm}
.nc-tr{top:1.15mm;right:1.15mm;transform:scaleX(-1)}
.nc-bl{bottom:1.15mm;left:1.15mm;transform:scaleY(-1)}
.nc-br{bottom:1.15mm;right:1.15mm;transform:scale(-1)}
.facts-card{margin-top:1.4mm;display:flex;flex-wrap:wrap;align-items:baseline;gap:.5mm 3.8mm;padding:1.1mm 2.8mm;background:var(--card);border:.25mm solid var(--line-2);border-radius:2mm}
.facts-card>div{display:inline-flex;align-items:baseline;gap:1.2mm;min-width:0}
.facts-card dt{font-size:.68em;color:var(--ink-3);white-space:nowrap}
.facts-card dd{font-size:.82em;line-height:1.42;color:var(--ink)}
.acc-inline{display:inline-flex;flex-wrap:wrap;gap:.8mm}
.chip{display:inline-flex;padding:0 1.8mm;border-radius:1.4mm;border:.25mm solid var(--line);background:var(--paper);font-size:.92em;line-height:1.4}
.interval-row{margin-top:1.3mm;display:flex;align-items:center;gap:2.6mm}
.interval-row .lab{font-size:.7em;color:var(--ink-3);white-space:nowrap}
.intervals{flex:1;display:flex;gap:.7mm;direction:ltr}
.int-step{display:flex;align-items:center;justify-content:center;height:5mm;border-radius:1.4mm;background:var(--accent-bg);color:var(--accent);font-size:.66em;font-weight:500;border:.25mm solid #e6cdbf;overflow:hidden;line-height:1;padding:0 .6mm}
.int-step:nth-child(even){background:#f4ece1;color:var(--ink-2);border-color:var(--line-2)}
.tunings-block{margin-top:1.8mm;display:flex;align-items:center;flex-wrap:wrap;gap:1mm 1.8mm}
.tunings-block .tb-lab{font-size:.7em;color:var(--ink-3);white-space:nowrap}
.tunings-block .tb-lab small{font-size:.86em}
.ref-chip{display:inline-flex;align-items:center;gap:1mm;padding:.35mm 1.6mm;border:.25mm solid var(--line-2);border-radius:1.8mm;background:var(--card);white-space:nowrap}
.ref-chip .pills{gap:.9mm;flex-wrap:nowrap}
.ref-chip .pill{min-width:6.2mm;padding:.05mm 1.5mm;border-radius:1.3mm;font-size:.84em;line-height:1.42}
.ref-chip .star-inline .star{width:.8em;height:.8em}
.ref-chip .ref-page{font-size:.82em}

/* ---------- chapter head (shares the page with the first mode) ---------- */
.ch-head{display:flex;flex-direction:column;padding-bottom:2mm;margin-bottom:2.4mm;border-bottom:.3mm solid var(--line)}
.ch-top{display:flex;align-items:baseline;justify-content:space-between;gap:2mm 6mm;flex-wrap:wrap}
.ch-title{display:flex;align-items:baseline;gap:3mm;font-size:2.2em;font-weight:var(--title-weight);line-height:1.2;margin-top:.5mm}
.ch-title .sec{font-size:.4em}
.ch-side{display:flex;align-items:center;gap:2.2mm;flex-wrap:wrap;justify-content:flex-end;font-size:.82em;color:var(--ink-2);padding-bottom:.6mm}
.ch-meta{color:var(--ink-3);white-space:nowrap}
.ch-list{margin-top:1.6mm;display:flex;flex-direction:column}
.ch-row{display:flex;align-items:baseline;gap:2.4mm;padding:1.1mm 0;border-bottom:.25mm dotted var(--line-2)}
.ch-list li:last-child .ch-row{border-bottom:none}
.ch-num{color:var(--accent);font-weight:600;min-width:4.6mm;font-size:.84em}
.ch-name{font-size:1.02em;font-weight:var(--title-weight);display:inline-flex;align-items:baseline;gap:2mm}
.ch-name .sec{font-size:.72em;font-weight:400}
.ch-tag{font-size:.6em;color:var(--accent);border:.25mm solid var(--accent-2);border-radius:5mm;padding:0 1.7mm;line-height:1.5;background:var(--accent-bg);font-weight:500;font-style:normal;font-family:var(--sans)}

/* ---------- tuning page ---------- */
.t-entry{display:flex;flex-direction:column;flex-shrink:0}
.t-top{display:flex;align-items:baseline;justify-content:space-between;gap:1mm 4mm;flex-wrap:wrap}
.t-eyebrow{font-size:.7em;color:var(--accent);font-weight:500;white-space:nowrap}
.tuning-title{display:flex;flex-wrap:wrap;gap:1.6mm;font-size:1.3em;font-weight:500;line-height:1.25}
.tuning-title .pill{font-size:1em;padding:.35mm 2.7mm;border-radius:2mm;background:var(--card);border:.3mm solid var(--accent-2);color:var(--ink);font-weight:500}
.t-meta{margin-top:.7mm;display:flex;align-items:center;justify-content:space-between;gap:1.6mm 4mm;flex-wrap:wrap}
.tuning-secondary{font-size:.9em;color:var(--ink-3);font-family:var(--serif)}
html[lang="fa"] .tuning-secondary{font-style:italic}
html[lang="en"] .tuning-secondary{font-family:var(--sans);font-size:.78em}
.badge-row{display:flex;flex-wrap:wrap;gap:1.2mm;align-items:center}
.freq-block{margin-top:1.6mm}
.freq-head{justify-content:space-between;align-items:baseline;gap:4mm}
.a4{font-size:.74em;color:var(--ink-2);white-space:nowrap}
.freq-grid{margin-top:1.1mm;display:grid;grid-template-columns:1fr 1fr;gap:3.4mm;align-items:start}
.freq-grid.single{grid-template-columns:1fr}
.inst-card{background:var(--card);border:.25mm solid var(--line-2);border-radius:2.2mm;padding:1.2mm 3mm .6mm}
.inst-head{display:flex;align-items:baseline;justify-content:space-between;gap:3mm;padding-bottom:.5mm;border-bottom:.3mm solid var(--line)}
.inst-name{font-weight:var(--title-weight);font-size:1em}
html[lang="en"] .inst-name{font-size:1.04em}
.inst-name em{font-style:normal;font-weight:400;color:var(--ink-3);font-size:.84em;margin-inline-start:1.6mm}
.inst-count{font-size:.7em;color:var(--ink-3)}
table.freq{width:100%;border-collapse:collapse;margin-top:.4mm}
table.freq th{font-size:.62em;font-weight:400;color:var(--ink-3);text-align:start;padding:.3mm 0 .2mm;border-bottom:.25mm solid var(--line-2)}
table.freq td{padding:.3mm 0;border-bottom:.25mm solid var(--line-2);font-size:.88em;line-height:1.3;vertical-align:middle}
html[lang="fa"] table.freq td{line-height:1.38}
table.freq tr:last-child td{border-bottom:none}
table.freq .cnum{width:7.4mm;color:var(--ink-3);font-size:.82em}
table.freq .cnote{white-space:nowrap}
table.freq .cnote .sn{font-size:.84em;color:var(--ink-3);margin-inline-start:2.2mm}
table.freq .chz{text-align:end;white-space:nowrap;direction:ltr;font-variant-numeric:tabular-nums;width:23mm}
html[lang="fa"] table.freq .chz{text-align:left}
table.freq .chz small{font-family:var(--sans);font-size:.78em;color:var(--ink-3)}
.freq-note{margin-top:.7mm;font-size:.7em;color:var(--ink-3)}
.uses-block{margin-top:1.6mm}
.use-grid{margin-top:1mm;columns:2;column-gap:9mm}
.use-grid.cols3{columns:3;column-gap:6mm}
.use-grid li{break-inside:avoid}
.use-row{display:flex;align-items:baseline;gap:1.5mm;padding:.38mm 0;border-bottom:.25mm dotted var(--line-2);font-size:.82em;line-height:1.36}
.use-ch{color:var(--ink-2);white-space:nowrap}
.use-dot{color:var(--line)}
.use-m{font-weight:var(--title-weight)}
.star-inline{display:inline-flex;align-self:center;color:var(--gold)}
.star-inline .star{width:.82em;height:.82em}
.use-row .ref-page{font-size:.95em}
.t-pair{display:flex;flex-direction:column;flex:1;min-height:0}
.t-pair .t-entry + .t-entry{margin-top:1.8mm;padding-top:2.4mm;border-top:.25mm solid var(--line)}

/* ---------- index of modes ---------- */
.idx-list{margin-top:3mm}
.idx-row{display:grid;grid-template-columns:32mm 1fr;gap:3.2mm;align-items:baseline;padding:1.9mm 0;border-bottom:.25mm solid var(--line-2)}
.idx-note{display:flex;align-items:baseline;gap:2mm;flex-wrap:wrap}
.idx-note .pill{min-width:7mm;padding:.15mm 2.1mm;font-size:.84em}
.idx-note .sec{font-size:.74em}
.idx-refs{display:flex;flex-wrap:wrap;align-items:baseline;gap:.6mm 1.9mm;font-size:.9em}
.idx-ref{display:inline-flex;align-items:baseline;gap:1.3mm}
.idx-g{color:var(--ink-2)}
.idx-p{color:var(--accent);font-weight:600}
.idx-sep{color:var(--line)}

/* ---------- references ---------- */
.refs-figure{margin-top:6mm;display:flex;flex-direction:column;align-items:center;gap:3mm}
.refs-figure img{width:148mm;height:auto;display:block}
.refs-figure figcaption{font-size:.78em;color:var(--ink-3);text-align:center}
.refs-text{margin-top:5mm;display:flex;flex-direction:column;gap:2.2mm;font-size:.9em;color:var(--ink-2);max-width:166mm}
.refs-url{display:flex;flex-wrap:wrap;align-items:baseline;gap:1.6mm 2.4mm;font-size:.86em}
.refs-url .lab{color:var(--ink-3)}
.refs-url a{color:var(--accent);font-family:var(--serif);font-size:1.04em;word-break:break-all}

/* ---------- screen preview only ---------- */
@media screen{
  html,body{background:#d4cdc0}
  body{padding:8mm 0}
  .sheet{margin:0 auto 8mm;box-shadow:0 2mm 6mm rgba(0,0,0,.22)}
}
`;

/* Phone edition: a tall 105 x 228 mm sheet with one readable column. The same markup as A4;
   these rules only change page size, layout, spacing and type scale. */
const MOBILE_CSS = `
@page{size:105mm 228mm;margin:0}
html[lang="fa"].mobile{--fs:12pt;--lh:1.62}
html.mobile .sheet{width:105mm;height:228mm;padding:7mm 6mm 6mm}
html.mobile .run-head{height:5mm;padding-bottom:1.2mm;margin-bottom:2.6mm;gap:2mm;font-size:.62em}
html.mobile .run-foot{height:5mm;margin-top:2mm;font-size:.72em}
html.mobile .rh-brand{gap:1.2mm}
html.mobile .pno{min-width:0;padding:0 2.4mm}

/* cover, title, colophon */
html.mobile .sheet.dark{padding:0}
html.mobile .frame-1{inset:5mm}
html.mobile .frame-2{inset:6.7mm}
html.mobile .cover-inner{padding:26mm 12mm 22mm}
html.mobile .cover-lockup{top:16mm;gap:1mm}
html.mobile .cover-brand{font-size:1.15em}
html.mobile .cover-brand-sub{font-size:.64em}
html.mobile .cover-mark{width:25mm;height:25mm;margin-bottom:7mm}
html.mobile .cover-mark.small{width:18mm;height:18mm;margin-bottom:4mm}
html.mobile .cover-title{font-size:2.08em;line-height:1.3;max-width:81mm}
html.mobile[lang="en"] .cover-title{font-size:2.28em;line-height:1.16}
html.mobile .cover-sub{margin-top:3.2mm;font-size:.98em}
html.mobile .cover-inner .gold-rule{margin:5mm 0 4.2mm}
html.mobile .cover-author{font-size:1em;margin-bottom:2.6mm}
html.mobile .cover-stats{font-size:.78em}
html.mobile .cover-foot{bottom:13mm;left:6mm;right:6mm;gap:2mm;font-size:.74em;flex-wrap:wrap}
html.mobile .title-page{padding-top:8mm}
html.mobile .tp-head{gap:2.4mm}
html.mobile .tp-brand-main{font-size:1em}
html.mobile .tp-mid{margin-top:18mm}
html.mobile .tp-title{font-size:2.15em}
html.mobile[lang="en"] .tp-title{font-size:2.35em}
html.mobile .tp-sub{margin-top:2.4mm;font-size:.96em}
html.mobile .tp-mid .gold-rule{margin:4.4mm 0 3.4mm}
html.mobile .tp-author{font-size:1.04em;margin-bottom:1.6mm}
html.mobile .tp-edition{font-size:.8em}
html.mobile .tp-foot{margin-top:auto;padding-bottom:1mm;gap:4mm;max-width:100%}
html.mobile .tp-intro{font-size:.88em}
html.mobile .tp-stats{width:100%;justify-content:center;flex-wrap:nowrap}
html.mobile .tp-stats>div{flex:1 1 0;min-width:0;padding:0 1.2mm}
html.mobile .tp-stats dd{font-size:1.42em}
html.mobile .tp-stats dt{font-size:.62em;line-height:1.3;text-align:center}
html.mobile .col-inner{padding:26mm 13mm}
html.mobile .col-title{margin-top:3mm;font-size:1.45em}
html.mobile .col-inner .gold-rule{margin:4mm 0 4.5mm}
html.mobile .col-text{max-width:100%;font-size:.9em}
html.mobile .col-author{margin-top:3.4mm;font-size:.92em}
html.mobile .col-small{margin-top:2.6mm;font-size:.76em}

/* shared parts */
html.mobile .cont-head{margin:0 0 2.6mm;padding-bottom:1.2mm;border-bottom:.3mm solid var(--line);font-size:1.12em;font-weight:var(--title-weight);line-height:1.3;color:var(--ink)}
html.mobile .cont-head .sec{font-size:.76em;font-weight:400;color:var(--ink-3)}
html.mobile .page-title{font-size:1.72em;line-height:1.24}
html.mobile .page-title .sec{font-size:.45em;margin-top:1mm}
html.mobile .page-sub{margin-top:1.6mm;max-width:none;font-size:.88em}
html.mobile .page-note{margin-top:2.4mm;font-size:.76em}
html.mobile .eyebrow{gap:1.5mm;font-size:.72em}
html.mobile .eyebrow .rule{width:5mm}
html.mobile .pill{min-width:7mm;padding:.25mm 1.9mm;border-radius:1.5mm;font-size:.88em}
html.mobile .badge{font-size:.68em;padding:.3mm 1.8mm;gap:.8mm}
html.mobile .tag{font-size:.62em;padding:0 1.5mm}

/* guide pages: one column */
html.mobile .g-grid{grid-template-columns:1fr;gap:2.4mm;margin-top:3mm}
html.mobile .g-card{padding:2.2mm 2.8mm 2.4mm;border-radius:2mm}
html.mobile .g-card h3{margin-bottom:.8mm;font-size:.98em}
html.mobile[lang="en"] .g-card h3{font-size:1.02em}
html.mobile .g-card p{font-size:.86em;text-wrap:pretty}
html.mobile .g-card p+p{margin-top:1.2mm}
html.mobile .terms-grid{grid-template-columns:1fr;column-gap:0;margin-top:2.4mm;flex:none;align-content:start}
html.mobile .term{padding:1.8mm 0 2mm}
html.mobile .term-head{font-size:1em;gap:1.6mm;margin-bottom:.6mm}
html.mobile[lang="en"] .term-head{font-size:1.04em}
html.mobile .term p{font-size:.86em}
html.mobile .term .intervals{margin:1.8mm 0 1.4mm;max-width:none}
html.mobile .term .int-cap{font-size:.76em}
html.mobile .sample-card{margin-top:3mm}
html.mobile .sample-grid{grid-template-columns:1fr;gap:2.8mm;margin-top:1.6mm}
html.mobile .sample-item .lab{margin-bottom:1mm;font-size:.76em}
html.mobile .sample-note{margin-top:1.6mm;font-size:.76em}
html.mobile .sample-card .ref-row{gap:1.4mm;padding:.5mm 1.6mm}

/* contents */
html.mobile .toc-part{gap:1.8mm;margin-top:2.6mm;padding-bottom:1.1mm;font-size:.92em}
html.mobile .toc-part a{flex:1 1 auto;flex-direction:column;align-items:flex-start;gap:.1mm;min-width:0}
html.mobile .toc-part .dots{display:none}
html.mobile .toc-part .sec{font-size:.78em}
html.mobile .toc-ch{padding:.8mm 0 .7mm}
html.mobile .toc-ch-row{gap:1.8mm}
html.mobile .toc-num{min-width:4.4mm;font-size:.82em}
html.mobile .toc-name{font-size:1em}
html.mobile .toc-tag{padding:0 1.4mm;font-size:.58em}
html.mobile .toc-ch-row .sec{font-size:.8em}
html.mobile .toc-modes{margin-top:.4mm;padding-inline-start:1mm;gap:.2mm 1.4mm;font-size:.74em}
html.mobile .toc-mode{gap:.9mm}
html.mobile .toc-tail{gap:1.2mm;margin-top:2.4mm}
html.mobile .toc-tail-row{font-size:.86em}
html.mobile .toc-tunings{columns:1;column-gap:0;margin-top:2.6mm}
html.mobile .toc-tunings .toc-t-row{gap:1.2mm;padding:1.05mm 0;font-size:.88em}
html.mobile .toc-tunings .dots{min-width:3mm}

/* part and chapter openers */
html.mobile .opener{justify-content:flex-start;padding:1.6mm 0 0}
html.mobile .opener-title{margin-top:2.4mm;font-size:2.08em;line-height:1.22}
html.mobile .opener-title .sec{display:block;margin-inline-start:0;margin-top:1.2mm;font-size:.42em}
html.mobile .opener-text{margin-top:3.2mm;max-width:none;font-size:.9em}
html.mobile .opener-parent{font-size:.86em}
html.mobile .mini-head{margin-bottom:1.2mm;font-size:.78em}
html.mobile[lang="en"] .mini-head{font-size:.64em}
html.mobile .opener-list-wrap{margin-top:4mm}
html.mobile .opener-row{gap:2mm;padding:1.75mm 0}
html.mobile .opener-num{min-width:5mm;font-size:.84em}
html.mobile .opener-name{flex-wrap:wrap;gap:1.8mm;font-size:1.02em}
html.mobile .opener-name .sec{font-size:.7em}
html.mobile .opener-tag{padding:.05mm 1.5mm;font-size:.6em}
html.mobile .opener-mark{position:static;margin-top:auto;padding-top:4mm}
html.mobile .stat-row{margin-top:4mm;gap:2mm;flex-wrap:nowrap}
html.mobile .stat{flex:1 1 0;min-width:0;padding:2.2mm 1.6mm 2mm;border-radius:2mm;text-align:center}
html.mobile .stat b{font-size:1.45em}
html.mobile .stat span{display:block;font-size:.64em;line-height:1.35}
html.mobile .part2-pop{margin-top:4.4mm}
html.mobile .part2-pop .ref-list{margin-top:1.8mm;gap:.9mm}
html.mobile .ref-row{gap:1.4mm;padding:.55mm 1.6mm;border-radius:1.8mm}
html.mobile .ref-row .pills{gap:.8mm}
html.mobile .ref-row .pill{min-width:6.8mm;padding:.1mm 1.4mm;font-size:.82em}
html.mobile .ref-note{font-size:.7em}

/* chapter head and mode pages */
html.mobile .ch-head{padding-bottom:1.8mm;margin-bottom:2.2mm}
html.mobile .ch-top{gap:1.2mm 3mm}
html.mobile .ch-title{gap:2mm;margin-top:.2mm;font-size:1.82em}
html.mobile .ch-title .sec{font-size:.42em}
html.mobile .ch-side{justify-content:flex-start;gap:1.2mm 2mm;padding-bottom:0;font-size:.74em}
html.mobile .ch-meta{white-space:normal}
html.mobile .ch-list{margin-top:1.4mm}
html.mobile .ch-row{gap:1.8mm;padding:.95mm 0}
html.mobile .ch-num{min-width:4mm;font-size:.82em}
html.mobile .ch-name{gap:1.4mm;font-size:.96em}
html.mobile .ch-tag{padding:0 1.4mm;font-size:.56em}
html.mobile .m-title{gap:1.2mm;font-size:1.3em}
html.mobile .notation-card{margin-top:3.4mm;width:100%;padding:2.4mm 4mm 1.5mm;border-radius:1.8mm}
html.mobile .notation-card::before{inset:.65mm;border-radius:1mm}
html.mobile .nc-crest{top:-2.8mm;width:5.6mm;height:5.6mm}
html.mobile .nc-corner{width:3mm;height:3mm}
html.mobile .nc-tl{top:.95mm;left:.95mm}
html.mobile .nc-tr{top:.95mm;right:.95mm;transform:scaleX(-1)}
html.mobile .nc-bl{bottom:.95mm;left:.95mm;transform:scaleY(-1)}
html.mobile .nc-br{bottom:.95mm;right:.95mm;transform:scale(-1)}
html.mobile .facts-card{margin-top:1.2mm;gap:.4mm 2.6mm;padding:1mm 2.2mm;border-radius:1.8mm}
html.mobile .facts-card>div{gap:1mm}
html.mobile .facts-card dt{font-size:.66em}
html.mobile .facts-card dd{font-size:.8em;line-height:1.38}
html.mobile .acc-inline{gap:.6mm}
html.mobile .chip{padding:0 1.5mm;font-size:.9em}
html.mobile .interval-row{gap:1.8mm;margin-top:1.2mm}
html.mobile .interval-row .lab{font-size:.66em}
html.mobile .intervals{gap:.5mm}
html.mobile .int-step{height:4.5mm;padding:0 .3mm;border-radius:1.2mm;font-size:.64em}
html.mobile .tunings-block{gap:.8mm 1.3mm;margin-top:1.7mm}
html.mobile .tunings-block .tb-lab{font-size:.68em}
html.mobile .ref-chip{gap:.5mm;padding:.28mm 1.3mm;border-radius:1.5mm}
html.mobile .ref-chip .pills{gap:.6mm}
html.mobile .ref-chip .pill{min-width:5.4mm;padding:.05mm 1.2mm;border-radius:1.2mm;font-size:.8em;line-height:1.4}
html.mobile .ref-chip .star-inline .star{width:.75em;height:.75em}
html.mobile .ref-chip .ref-page{font-size:.8em}
html.mobile .m-group .m-entry + .m-entry{margin-top:1.5mm;padding-top:2mm}

/* tuning pages */
html.mobile .t-top{gap:.8mm 2mm}
html.mobile .t-eyebrow{font-size:.68em}
html.mobile .tuning-title{gap:1mm;font-size:1.24em;line-height:1.25}
html.mobile .tuning-title .pill{min-width:0;padding:.28mm 1.9mm;border:.25mm solid var(--accent-2);border-radius:1.5mm;font-size:1em}
html.mobile .t-meta{gap:.8mm 2mm;margin-top:.8mm}
html.mobile .tuning-secondary{font-size:.84em}
html.mobile[lang="en"] .tuning-secondary{font-size:.76em}
html.mobile .badge-row{gap:.9mm}
html.mobile .freq-block{margin-top:2mm}
html.mobile .block-head{gap:1.8mm}
html.mobile .block-head h2{font-size:1.02em}
html.mobile .freq-head{gap:1.2mm}
html.mobile .a4{font-size:.66em}
html.mobile .freq-grid{grid-template-columns:1fr;gap:2mm;margin-top:1.2mm}
html.mobile .inst-card{padding:1mm 2.4mm .6mm;border-radius:2mm}
html.mobile .inst-head{gap:2mm;padding-bottom:.6mm}
html.mobile .inst-name{font-size:.96em}
html.mobile[lang="en"] .inst-name{font-size:1em}
html.mobile .inst-count{font-size:.68em}
html.mobile table.freq{margin-top:.2mm}
html.mobile table.freq th{padding:.35mm 0 .25mm;font-size:.6em}
html.mobile table.freq th:first-child{padding-inline-end:2mm}
html.mobile table.freq td{padding:.22mm 0;font-size:.82em;line-height:1.16}
html.mobile[lang="fa"] table.freq td{line-height:1.25}
html.mobile table.freq .cnum{width:10mm;padding-inline-end:2mm;font-size:.8em}
html.mobile table.freq .cnote{display:flex;align-items:baseline;gap:1.6mm;white-space:nowrap}
html.mobile table.freq .cnote .sn{margin-inline-start:0}
html.mobile table.freq .chz{width:22mm}
html.mobile .freq-note{margin-top:.6mm;font-size:.68em}
html.mobile .uses-block{margin-top:2mm}
html.mobile .use-grid{columns:1;column-gap:0;margin-top:1mm}
html.mobile .use-row{gap:1.2mm;padding:.5mm 0;font-size:.86em;line-height:1.38}
html.mobile .use-row .ref-page{font-size:.94em}
html.mobile .t-cont .t-head{padding-bottom:1.6mm;margin-bottom:1.8mm;border-bottom:.3mm solid var(--line)}

/* index and references */
html.mobile .idx-list{margin-top:2.4mm}
html.mobile .idx-row{grid-template-columns:24mm 1fr;gap:2mm;padding:1.3mm 0}
html.mobile .idx-note .pill{min-width:6mm;padding:.15mm 1.7mm;font-size:.8em}
html.mobile .idx-note .sec{font-size:.7em}
html.mobile .idx-refs{gap:.4mm 1.4mm;font-size:.84em}
html.mobile .idx-ref{gap:1mm}
html.mobile .refs-figure{gap:2mm;margin-top:3.2mm}
html.mobile .refs-figure img{width:100%}
html.mobile .refs-figure figcaption{font-size:.72em}
html.mobile .refs-text{gap:1.8mm;margin-top:3.4mm;max-width:none;font-size:.86em}
html.mobile .refs-url{gap:1.2mm 2mm;font-size:.8em}
`;

/* ---------- book text ---------- */

const TEXT = {
  fa: {
    lang: 'fa',
    dir: 'rtl',
    locale: 'fa-IR',
    headerBrand: 'کوکان',
    brandLock: 'کوکان',
    brandLockSub: 'Persian Tunings',
    coverTitle: 'کوک‌های تار و سه‌تار',
    coverSub: 'دستگاه‌ها، آوازها، مُدها و کوک‌ها',
    coverFoot: 'موسیقی دستگاهی ایران',
    author: 'احمدرضا بقایی',
    authorAlt: 'Ahmadreza Baghaie',
    madeBy: 'ساختهٔ احمدرضا بقایی',
    edition: 'نسخهٔ ۱۴۰۵',
    titleIntro:
      'مرجعی از مُدها و کوک‌های تار و سه‌تار، با خط حامل، فاصله‌ها و فرکانس‌ها (لا = ۴۴۰ هرتز).',
    statDastgah: 'دستگاه',
    statAvaz: 'آواز',
    statMode: 'مُد',
    statTuning: 'کوک یکتا',
    statUse: 'کاربرد',
    guide1Title: 'راهنمای خواندن کتاب',
    guide1Sub: 'How to read this book',
    guide2Title: 'واژه‌نامه',
    guide2Sub: 'Terms and signs',
    toc: 'فهرست',
    tocSub: 'Contents',
    tocTuningsEyebrow: 'بخش دوم · کوک‌ها',
    tocTuningsTitle: 'فهرست کوک‌ها',
    tocTuningsSub: 'Index of tunings',
    continued: 'ادامه',
    sampleTitle: 'پیوندهای نمونه',
    sampleMode: 'در صفحهٔ مُد:',
    sampleTuning: 'در صفحهٔ کوک:',
    sampleNote: 'شماره‌های سرخ صفحهٔ مقصد را نشان می‌دهند؛ روی آن‌ها کلیک کنید.',
    tocTuningsDesc: (n) =>
      `${n} کوک یکتا، پرکاربردها نخست · شماره‌ها صفحهٔ هر کوک است`,
    indexModesTitle: 'فهرست مُدها',
    indexModesSub: 'Index of modes',
    indexModesDesc: (n) => `همهٔ ${n} مُد، گروه‌بندی‌شده بر پایهٔ نُت نام مُد.`,
    indexNote: 'شماره‌ها صفحهٔ هر مُد است.',
    refsTitle: 'منابع',
    refsSub: 'Sources',
    refsCaption: 'فهرست منابع (متن فارسی در تصویر)',
    refsProvenance:
      'تصویرهای خط حامل، سرکلیدها و داده‌های مُدها از سایت پیشین کوک‌های تار و سه‌تار گرفته شده‌اند.',
    oldSite: 'سایت پیشین',
    partOne: 'بخش یکم',
    partOneTitle: 'دستگاه‌ها و آوازها',
    partOneSub: 'Dastgahs and Avaz',
    partOneText:
      'هفت دستگاه و پنج آواز، هر یک با پنج مُد. هر مُد با نُت خط حامل، سرکلید، فاصله‌ها، آغاز، شاهد، ایست‌ها و پیوند به کوک‌ها آمده است.',
    chaptersList: 'فصل‌ها',
    partTwo: 'بخش دوم',
    partTwoTitle: 'کوک‌ها',
    partTwoSub: 'Tunings',
    partTwoText:
      'کوک‌های یکتا، پرکاربردها نخست. برای هر کوک: نُت‌های کوک، سیم‌های سه‌تار و تار با فرکانس، و همهٔ مُدهایی که با آن کوک نواخته می‌شوند.',
    popular: 'پرتکرارترین کوک‌ها',
    chapter: 'فصل',
    avazTag: 'آواز',
    dastgahTag: 'دستگاه',
    fromParent: (degree, parent) => `درجهٔ ${degree} از ${parent}`,
    modesOfChapter: 'مُدهای این فصل',
    partOf: (avaz, degree, parent) => `آواز ${avaz} · درجهٔ ${degree} از ${parent}`,
    headMeta: (modes, uses) => `${modes} مُد · ${uses} کاربرد کوک`,
    modeWord: 'مُد',
    here: 'همین صفحه',
    staffAlt: (mode, dastgah) => `نُت خط حامل برای ${mode} در ${dastgah}`,
    start: 'آغاز',
    shahed: 'شاهد',
    tempStop: 'ایست موقت',
    finalStop: 'ایست نهایی',
    variable: 'متغیر',
    keySignature: 'سرکلید',
    intervals: 'فاصله‌ها',
    tuningsOfMode: 'کوک‌های این مُد',
    tuningsLabel: 'کوک‌ها',
    tuningWord: 'کوک',
    tuningAt: (i, total) => `کوک ${i} از ${total}`,
    common: 'رایج',
    commonFull: 'کوک رایج',
    tarOnly: 'فقط تار',
    pageRef: (n) => `صفحهٔ ${n}`,
    useCount: (n) => `${n} کاربرد`,
    stringsTitle: 'سیم‌ها و فرکانس‌ها',
    setar: 'سه‌تار',
    tar: 'تار',
    setarSub: 'Setar',
    tarSub: 'Tar',
    stringCount: (n) => `${n} سیم`,
    stringCol: 'سیم',
    noteCol: 'نُت',
    hzCol: 'فرکانس',
    tarOnlyNote: 'کوک شش‌نُتی فقط برای تار است.',
    fourNoteNote: 'در تار، دو نُت اول تکرار می‌شوند.',
    a4Line: 'لا (A4) = ۴۴۰ هرتز',
    usesTitle: 'این کوک در این مُدها به کار می‌رود',
    colophonText: 'مرجعی از مُدها و کوک‌های تار و سه‌تار در موسیقی دستگاهی ایران.',
    intervalCaption: 'نمونه: فاصله‌های مُد دو در دستگاه شور (۳ ۳ ۴ ۴ ۲ ۴ ۴).',
  },
  en: {
    lang: 'en',
    dir: 'ltr',
    locale: 'en-US',
    headerBrand: 'Persian Tunings',
    brandLock: 'کوکان',
    brandLockSub: 'Persian Tunings',
    coverTitle: 'Tar and Setar Tunings',
    coverSub: 'Dastgahs, avaz, modes and tunings',
    coverFoot: 'Iranian dastgah music',
    author: 'Ahmadreza Baghaie',
    authorAlt: 'احمدرضا بقایی',
    madeBy: 'Made by Ahmadreza Baghaie',
    edition: '2026 edition',
    titleIntro:
      'A reference of the modes and tunings of the tar and setar, with staff notation, intervals and frequencies (A4 = 440 Hz).',
    statDastgah: 'Dastgahs',
    statAvaz: 'Avaz',
    statMode: 'Modes',
    statTuning: 'Unique tunings',
    statUse: 'Uses',
    guide1Title: 'How to read this book',
    guide1Sub: '',
    guide1Desc: 'The pages, the links, the notes and the numbers.',
    guide2Title: 'Terms and signs',
    guide2Sub: '',
    guide2Desc: 'The words used on mode pages.',
    toc: 'Contents',
    tocSub: '',
    tocTuningsEyebrow: 'Part Two · Tunings',
    tocTuningsTitle: 'Index of tunings',
    tocTuningsSub: '',
    continued: 'continued',
    sampleTitle: 'Sample links',
    sampleMode: 'On a mode page:',
    sampleTuning: 'On a tuning page:',
    sampleNote: 'The red numbers are page numbers; click one to jump to that page.',
    tocTuningsDesc: (n) =>
      `${n} unique tunings, most used first · the numbers are page numbers`,
    indexModesTitle: 'Index of modes',
    indexModesSub: '',
    indexModesDesc: (n) => `All ${n} modes, grouped by the note in the mode name.`,
    indexNote: 'The numbers are page numbers.',
    refsTitle: 'Sources',
    refsSub: '',
    refsCaption: 'The source list (Persian text in the image).',
    refsProvenance:
      'Staff images, key signatures and mode data come from the earlier Tar and Setar Tunings site.',
    oldSite: 'Earlier site',
    partOne: 'Part One',
    partOneTitle: 'Dastgahs and Avaz',
    partOneSub: 'دستگاه‌ها و آوازها',
    partOneText:
      'Seven dastgahs and five avaz, each with five modes. Each mode shows staff notation, key signature, intervals, start, shahed, stops, and links to its tunings.',
    chaptersList: 'Chapters',
    partTwo: 'Part Two',
    partTwoTitle: 'Tunings',
    partTwoSub: 'کوک‌ها',
    partTwoText:
      'The unique tunings, most used first. Each tuning shows its notes, the setar and tar strings with frequencies, and every mode that uses it.',
    popular: 'Most used tunings',
    chapter: 'Chapter',
    avazTag: 'Avaz',
    dastgahTag: 'Dastgah',
    fromParent: (degree, parent) => `Degree ${degree} of ${parent}`,
    modesOfChapter: 'Modes in this chapter',
    partOf: (avaz, degree, parent) => `Avaz ${avaz} · degree ${degree} of ${parent}`,
    headMeta: (modes, uses) => `${modes} modes · ${uses} tuning uses`,
    modeWord: 'Mode',
    here: 'this page',
    staffAlt: (mode, dastgah) => `Staff notation for ${mode} in ${dastgah}`,
    start: 'Start',
    shahed: 'Shahed',
    tempStop: 'Temporary stop',
    finalStop: 'Final stop',
    variable: 'Variable',
    keySignature: 'Key signature',
    intervals: 'Intervals',
    tuningsOfMode: 'Tunings for this mode',
    tuningsLabel: 'Tunings',
    tuningWord: 'Tuning',
    tuningAt: (i, total) => `Tuning ${i} of ${total}`,
    common: 'Common',
    commonFull: 'Common tuning',
    tarOnly: 'Tar only',
    pageRef: (n) => `p. ${n}`,
    useCount: (n) => (n === '1' ? '1 use' : `${n} uses`),
    stringsTitle: 'Strings & frequencies',
    setar: 'Setar',
    tar: 'Tar',
    setarSub: 'سه‌تار',
    tarSub: 'تار',
    stringCount: (n) => `${n} strings`,
    stringCol: 'String',
    noteCol: 'Note',
    hzCol: 'Frequency',
    tarOnlyNote: 'A six-note tuning is for the tar only.',
    fourNoteNote: 'On the tar, the first two notes repeat.',
    a4Line: 'A4 = 440 Hz',
    usesTitle: 'Modes that use this tuning',
    colophonText: 'A reference of the modes and tunings of Iranian dastgah music.',
    intervalCaption: 'Example: the intervals of mode Do in Shoor (3 3 4 4 2 4 4).',
  },
};

function makeNumFmt(locale) {
  const fmt = new Intl.NumberFormat(locale);
  return (value) => fmt.format(value);
}

function makeHzFmt(locale) {
  const fmt = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  return (value) => fmt.format(value);
}

/* ---------- layout estimates (used only to decide which entries share a page) ---------- */

const IMG_ASPECT = new Map();
const imageAspect = (img) => {
  if (!IMG_ASPECT.has(img)) {
    const b = fs.readFileSync(path.join(ROOT, 'public', img));
    IMG_ASPECT.set(img, b.readUInt32BE(20) / b.readUInt32BE(16));
  }
  return IMG_ASPECT.get(img);
};
const BODY_H = 258;
const PAIR_BUDGET = BODY_H - 2;
const CH_HEAD_SEP = 3; /* gap between the chapter head and the first mode */
const CH_HEAD_H = { fa: 70, en: 69 };
const TUNING_SEP = 5;
/* a tuning chip in a mode entry: pills by note text, a star for a common tuning, and a page number */
const chipWidth = (tuning, lang) => {
  const pills = tuning.notes.reduce(
    (s, raw) => s + (lang === 'fa' ? 5.3 + 1.55 * noteView(raw).fa.length : 6.2 + 0.9 * raw.length),
    0,
  );
  return pills + 0.9 * (tuning.notes.length - 1) + (tuning.common ? 5 : 0) + 8.6;
};
const chipLines = (m, lang, maxW = 180, labelW = lang === 'fa' ? 12 : 14, gap = 1.8) => {
  const ws = m.tunings.map((t) => chipWidth(t, lang)).sort((a, b) => b - a);
  let lines = 1;
  let used = labelW; /* the short label at the start of the first line */
  for (const w of ws) {
    if (used > 0 && used + gap + w > maxW) {
      lines += 1;
      used = 0;
    }
    used += w + gap;
  }
  return lines;
};
/* mode entry height, in mm: base + staff image height + tuning chip rows. The base counts the heading,
   gaps, card padding and border, two rows of facts (the most the current entries use), the interval
   strip and one row of chips. MODE_SEP is the padding and gap that the second and third entries add.
   Measured on the built pages, so a five-mode chapter still packs as two modes under the chapter head
   and three on the next page; the print step also measures every built page in the browser and stops
   on overflow. */
const STAFF_W = 122.2; /* staff image width inside the card: 74% of the 180 mm column, less padding and border */
const CHIP_ROW_H = 8;
const MODE_SEP = 3.8; /* 2.2 mm padding + 1.6 mm gap between two entries on a page */
const MODE_BASE = { fa: 35.9, en: 37.8 };
const modeEstimate = (m, lang, format = 'a4') => {
  if (format === 'mobile') {
    return (
      M_MODE_BASE[lang] +
      M_STAFF_W * imageAspect(m.img) +
      M_CHIP_ROW_H[lang] * chipLines(m, lang, 93, lang === 'fa' ? 10 : 13, 1.3)
    );
  }
  return MODE_BASE[lang] + STAFF_W * imageAspect(m.img) + CHIP_ROW_H * chipLines(m, lang);
};
/* tuning entry: base + one row for each row of uses (three columns for 5 to 15 uses) */
const tuningEstimate = (uses) => {
  const cols = uses >= 5 && uses <= 15 ? 3 : 2;
  const rows = Math.max(1, Math.ceil(uses / cols));
  return 97 + rows * 6.15;
};
/* phone edition: one column. Heights are measured on the built phone pages; the base includes the
   tallest facts card (four rows), so the estimate does not go under the real card. */
const M_BODY_H = 200.4; /* 228 mm sheet minus padding, running head and foot */
const M_BUDGET = M_BODY_H - 2;
const M_CH_HEAD_SEP = 3;
const M_CH_HEAD_H = { fa: 68, en: 67 };
const M_MODE_SEP = 3.5;
const M_STAFF_W = 84.36; /* staff image width inside the full-width card */
const M_CHIP_ROW_H = { fa: 7.15, en: 7.3 };
const M_MODE_BASE = { fa: 48, en: 51 };
const M_TUNING_FIXED = 123; /* tuning title, frequency cards and heading, without the uses list */
const M_USE_ROW = 6.9;
const M_CONT_FIXED = 28; /* continuation title and uses heading */
const M_TUNING_FIRST_CAP = Math.max(5, Math.floor((M_BUDGET - M_TUNING_FIXED) / M_USE_ROW));
const M_TUNING_CONT_CAP = Math.max(10, Math.floor((M_BUDGET - M_CONT_FIXED) / M_USE_ROW));
/* split a list into the fewest pages, with rows spread evenly between them */
const balancedSpans = (count, maxPerPage) => {
  const pages = Math.max(1, Math.ceil(count / maxPerPage));
  const base = Math.floor(count / pages);
  const extra = count % pages;
  const out = [];
  let at = 0;
  for (let i = 0; i < pages; i += 1) {
    const n = base + (i < extra ? 1 : 0);
    out.push({ from: at, to: at + n });
    at += n;
  }
  return out;
};
const splitUses = (uses, firstCap, contCap) => {
  if (uses.length <= firstCap) return [uses];
  const out = [];
  for (let i = 0; i < uses.length; ) {
    let take = out.length === 0 ? firstCap : contCap;
    if (out.length === 0 && uses.length <= firstCap + contCap) {
      /* two pages: balance them, but never exceed the first-page cap */
      take = Math.min(firstCap, Math.max(Math.ceil(uses.length / 2), uses.length - contCap));
    }
    take = Math.min(take, uses.length - i);
    out.push(uses.slice(i, i + take));
    i += take;
  }
  return out;
};

/* group items, in order, into pages: fewest pages, then fewest one-item pages, then fuller groups */
function packItems(ests, maxK, budget, sep, firstCap = budget, firstFree = false) {
  const n = ests.length;
  const best = Array.from({ length: n + 1 }, () => null);
  best[n] = [0, 0, 0, []];
  for (let i = n - 1; i >= 0; i -= 1) {
    const cap = i === 0 ? firstCap : budget;
    let pick = null;
    for (let k = Math.min(maxK, n - i); k >= 1; k -= 1) {
      let sum = sep * (k - 1);
      for (let j = 0; j < k; j += 1) sum += ests[i + j];
      if (sum > cap) continue;
      const tail = best[i + k];
      const single = k === 1 && !(i === 0 && firstFree) ? 1 : 0;
      const cand = [tail[0] + 1, tail[1] + single, tail[2] + k * k, [[i, k], ...tail[3]]];
      const better =
        !pick ||
        cand[0] < pick[0] ||
        (cand[0] === pick[0] &&
          (cand[1] < pick[1] || (cand[1] === pick[1] && cand[2] > pick[2])));
      if (better) pick = cand;
    }
    if (!pick) {
      const tail = best[i + 1];
      pick = [tail[0] + 1, tail[1] + 1, tail[2] + 1, [[i, 1], ...tail[3]]];
    }
    best[i] = pick;
  }
  return best[0][3];
}

/* ---------- one book (one language) ---------- */

function buildBook(lang, format = 'a4') {
  const MOBILE = format === 'mobile';
  const T = TEXT[lang];
  const n = makeNumFmt(T.locale);
  const hz = makeHzFmt(T.locale);
  const sep = lang === 'fa' ? '، ' : ', ';

  const chapters = ORDERED.map(({ d, parent }, i) => ({
    no: i + 1,
    id: d.id,
    d,
    parent,
    isAvaz: Boolean(parent),
    degree: d.modes[0]?.degree ?? 1,
    modes: d.modes,
  }));

  /* tuning groups, in the same order as the website: uses, then name */
  const groupsMap = new Map();
  for (const ch of chapters) {
    for (const m of ch.modes) {
      for (const tn of m.tunings) {
        const key = tn.notes.join(' ');
        let grp = groupsMap.get(key);
        if (!grp) {
          grp = { key, slug: `t-${tn.notes.join('-')}`, notes: tn.notes, uses: [] };
          groupsMap.set(key, grp);
        }
        grp.uses.push({ ch, m, tn });
      }
    }
  }
  const tunings = [...groupsMap.values()];
  for (const grp of tunings) {
    grp.uses.sort((a, b) => a.ch.no - b.ch.no || a.m.order - b.m.order);
    grp.tarOnly = !supportsSetar(grp.notes);
    grp.common = grp.uses.some((u) => u.tn.common);
  }
  tunings.sort((a, b) => b.uses.length - a.uses.length || a.key.localeCompare(b.key));
  tunings.forEach((grp, i) => {
    grp.no = i + 1;
  });

  const stats = {
    dastgahs: chapters.filter((c) => !c.isAvaz).length,
    avaz: chapters.filter((c) => c.isAvaz).length,
    modes: chapters.reduce((s, c) => s + c.modes.length, 0),
    tunings: tunings.length,
    uses: tunings.reduce((s, g) => s + g.uses.length, 0),
    single: tunings.filter((g) => g.uses.length === 1).length,
  };

  /* index of modes, grouped by the note in the mode name */
  const indexGroups = (() => {
    const baseOrder = ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si'];
    const accRank = { '': 0, b: 1, k: 2, s: 3, d: 4 };
    const sortKey = (raw) => {
      const match = /^([bksd]*)(Do|Re|Mi|Fa|Sol|La|Si)/.exec(raw);
      if (!match) return [99, 0];
      return [baseOrder.indexOf(match[2]), accRank[match[1]] ?? 9];
    };
    const map = new Map();
    for (const ch of chapters) {
      for (const m of ch.modes) {
        if (!map.has(m.mode)) map.set(m.mode, []);
        map.get(m.mode).push({ ch, m });
      }
    }
    return [...map.keys()]
      .sort((a, b) => {
        const [ba, aa] = sortKey(a);
        const [bb, ab] = sortKey(b);
        return ba - bb || aa - ab || a.localeCompare(b);
      })
      .map((key) => ({ key, list: map.get(key) }));
  })();

  /* page plan: every page is known before anything is drawn */
  const plan = [];
  const modePage = new Map();
  const chapterPage = new Map();
  const tuningPage = new Map();
  const add = (kind, extra = {}) => {
    const page = { kind, no: plan.length + 1, ...extra };
    plan.push(page);
    return page;
  };
  add('cover', { anchor: 'cover' });
  add('title', { anchor: 'title' });
  if (MOBILE) {
    /* phone pages hold one column, so the guide, contents and index spread over more pages:
       7 guide cards -> 4 + 3, 7 terms -> 4 + 3. */
    balancedSpans(7, 4).forEach((span, i) =>
      add('guide1', {
        anchor: i === 0 ? 'guide-1' : `guide-1-${i + 1}`,
        ...span,
        part: i,
      }),
    );
    add('guide2', { anchor: 'guide-2', from: 0, to: 4, part: 0, tail: 'interval' });
    add('guide2', { anchor: 'guide-2b', from: 4, to: 7, part: 1, tail: 'sample' });
  } else {
    add('guide1', { anchor: 'guide-1' });
    add('guide2', { anchor: 'guide-2' });
  }
  if (MOBILE) {
    const cut = Math.min(chapters.length, 7);
    const spans = [
      { from: 0, to: cut },
      { from: cut, to: chapters.length },
    ].filter((s) => s.from < s.to);
    spans.forEach((span, i) => {
      add('tocChapters', {
        anchor: i === 0 ? 'toc' : `toc-${i + 1}`,
        ...span,
        part: i,
        last: i === spans.length - 1,
      });
    });
  } else {
    add('tocChapters', { anchor: 'toc' });
  }
  const tocTuningSpans = MOBILE
    ? balancedSpans(tunings.length, 21)
    : [{ from: 0, to: tunings.length }];
  let pTocTunings;
  tocTuningSpans.forEach((span, i) => {
    const p = add('tocTunings', {
      anchor: i === 0 ? 'toc-tunings' : `toc-tunings-${i + 1}`,
      chunk: i,
      ...span,
    });
    if (i === 0) pTocTunings = p;
  });
  const pPart1 = add('part1', { anchor: 'part1' });
  for (const ch of chapters) {
    /* the chapter head shares its page with the first modes; the rest follow, up to three to a page
       (two on phone pages) */
    const ests = ch.modes.map((m) => modeEstimate(m, lang, format));
    const firstCap = MOBILE
      ? M_BUDGET - M_CH_HEAD_H[lang] - M_CH_HEAD_SEP
      : BODY_H - 2 - CH_HEAD_H[lang] - CH_HEAD_SEP;
    const groups = packItems(
      ests,
      MOBILE ? 2 : 3,
      MOBILE ? M_BUDGET : PAIR_BUDGET,
      MOBILE ? M_MODE_SEP : MODE_SEP,
      firstCap,
      true,
    );
    for (const [start, k] of groups) {
      const ms = ch.modes.slice(start, start + k);
      const p =
        start === 0
          ? add('chapterGroup', { anchor: `ch-${ch.id}`, ch, ms })
          : add('modeGroup', { anchor: `pg-m-${ms[0].id}`, ch, ms });
      if (start === 0) chapterPage.set(ch.id, p);
      for (const m of ms) modePage.set(m.id, p);
    }
  }
  const pPart2 = add('part2', { anchor: 'part2' });
  /* tunings stay in order of popularity. A4 pairs neighbours when both fit; the phone edition gives
     each tuning its own page and continues the uses list on a second page when it is too long. */
  if (MOBILE) {
    for (const grp of tunings) {
      const chunks = splitUses(grp.uses, M_TUNING_FIRST_CAP, M_TUNING_CONT_CAP);
      chunks.forEach((uses, i) => {
        const p =
          i === 0
            ? add('tuning', { anchor: grp.slug, grp, uses })
            : add('tuningUses', { anchor: `${grp.slug}-uses-${i + 1}`, grp, uses });
        if (i === 0) tuningPage.set(grp.key, p);
      });
    }
  } else {
    const tGroups = packItems(
      tunings.map((g) => tuningEstimate(g.uses.length)),
      2,
      PAIR_BUDGET,
      TUNING_SEP,
    );
    for (const [start, k] of tGroups) {
      const grps = tunings.slice(start, start + k);
      const p =
        k === 1
          ? add('tuning', { anchor: grps[0].slug, grp: grps[0] })
          : add('tuningPair', { anchor: grps[0].slug, grps });
      for (const g of grps) tuningPage.set(g.key, p);
    }
  }
  const tuningsInBook = tunings;
  let pIndex;
  if (MOBILE) {
    const spans = balancedSpans(indexGroups.length, 7);
    spans.forEach((span, i) => {
      const p = add('indexModes', {
        anchor: i === 0 ? 'index-modes' : `index-modes-${i + 1}`,
        ...span,
        part: i,
        last: i === spans.length - 1,
      });
      if (i === 0) pIndex = p;
    });
  } else {
    pIndex = add('indexModes', { anchor: 'index-modes' });
  }
  const pRefs = add('references', { anchor: 'references' });
  add('colophon', { anchor: 'colophon' });

  /* helpers bound to this language */
  const notePri = (raw) => (lang === 'fa' ? noteView(raw).fa : noteView(raw).latin);
  const noteSec = (raw) => (lang === 'fa' ? noteView(raw).latin : noteView(raw).fa);
  const secDir = lang === 'fa' ? 'ltr' : 'rtl';
  const secLang = lang === 'fa' ? 'en' : 'fa';
  const secSpan = (text) =>
    `<span class="sec" dir="${secDir}" lang="${secLang}">${esc(text)}</span>`;
  const gName = (d) => (lang === 'fa' ? d.fa : d.name);
  const dSub = (d) => (lang === 'fa' ? d.name : d.fa);
  const modePri = (m) => notePri(m.mode);
  const modeSec = (m) => noteSec(m.mode);
  const listVal = (raw) => {
    const items = valueList(raw, lang);
    return items.length ? items.map((v) => v.fa).join(sep) : '—';
  };

  const pills = (notes) =>
    `<span class="pills">${notes
      .map((raw) => `<span class="pill">${esc(notePri(raw))}</span>`)
      .join(' ')}</span>`;

  const intervalStrip = (intervals) =>
    `<div class="intervals" dir="ltr" role="img" aria-label="${esc(T.intervals)}: ${esc(
      intervals
        .split('')
        .map((d) => intervalLabel(d, lang))
        .join(', '),
    )}">${intervals
      .split('')
      .map(
        (d) =>
          `<span class="int-step" style="flex:${Number(d)} 1 0">${esc(
            intervalLabel(d, lang),
          )}</span>`,
      )
      .join('')}</div>`;

  /* a tuning link inside a mode entry: pills, a star for a common tuning, and its page number */
  const tuningRefChip = (tuning) => {
    const grp = groupsMap.get(tuning.notes.join(' '));
    const page = tuningPage.get(grp.key);
    return `<a class="ref-chip" href="#${grp.slug}">${pills(tuning.notes)}${
      tuning.common ? `<span class="star-inline">${STAR}</span>` : ''
    }<span class="ref-page">${esc(n(page.no))}</span></a>`;
  };

  /* ---------- chrome ---------- */
  const runHead = (running) =>
    `<header class="run-head"><span class="rh-title">${esc(running)}</span><span class="rh-brand">${markSvg(
      3.6,
    )}<span>${esc(T.headerBrand)}</span></span></header>`;
  const runFoot = (page) =>
    `<footer class="run-foot"><span class="pno">${esc(n(page.no))}</span></footer>`;

  const chromePage = (page, running, body, sheetId = page.anchor, extraClass = '') =>
    `<section class="sheet${extraClass ? ` ${extraClass}` : ''}" id="${sheetId}" data-kind="${page.kind}" data-page="${page.no}">${runHead(
      running,
    )}<div class="page-body">${body}</div>${runFoot(page)}</section>`;

  /* ---------- cover, title, colophon ---------- */
  const statsLine = `${n(stats.dastgahs)} ${T.statDastgah} · ${n(stats.avaz)} ${T.statAvaz} · ${n(
    stats.modes,
  )} ${T.statMode} · ${n(stats.tunings)} ${T.statTuning}`;

  const renderCover = () => `
<section class="sheet dark" id="cover" data-kind="cover" data-page="1">
  <div class="frame frame-1"></div><div class="frame frame-2"></div>
  <div class="page-body cover-inner">
    <div class="cover-lockup"><span class="cover-brand">${esc(T.brandLock)}</span><span class="caps cover-brand-sub">${esc(
      T.brandLockSub,
    )}</span></div>
    <div class="cover-mark">${markSvg(18)}</div>
    <h1 class="cover-title">${esc(T.coverTitle)}</h1>
    <p class="cover-sub">${esc(T.coverSub)}</p>
    <div class="gold-rule"></div>
    <p class="cover-author">${esc(T.author)}</p>
    <p class="cover-stats">${esc(statsLine)}</p>
    <div class="cover-foot"><span>${esc(T.edition)}</span><span class="sep-dot"></span><span>${esc(
      T.coverFoot,
    )}</span></div>
  </div>
</section>`;

  const renderTitle = () => `
<section class="sheet" id="title" data-kind="title" data-page="2">
  <div class="page-body title-page">
    <div class="tp-head"><div class="tp-mark">${markSvg(15)}</div><p class="tp-brand"><span class="tp-brand-main">${esc(
      T.brandLock,
    )}</span><span class="caps tp-brand-sub">${esc(T.brandLockSub)}</span></p></div>
    <div class="tp-mid"><h1 class="tp-title">${esc(T.coverTitle)}</h1><p class="tp-sub">${esc(
      T.coverSub,
    )}</p><div class="gold-rule"></div><p class="tp-author">${esc(
      T.author,
    )}</p><p class="tp-edition">${esc(T.edition)}</p></div>
    <div class="tp-foot">
      <p class="tp-intro">${esc(T.titleIntro)}</p>
      <dl class="tp-stats">
        <div><dt>${esc(T.statDastgah)}</dt><dd>${esc(n(stats.dastgahs))}</dd></div>
        <div><dt>${esc(T.statAvaz)}</dt><dd>${esc(n(stats.avaz))}</dd></div>
        <div><dt>${esc(T.statMode)}</dt><dd>${esc(n(stats.modes))}</dd></div>
        <div><dt>${esc(T.statTuning)}</dt><dd>${esc(n(stats.tunings))}</dd></div>
        <div><dt>${esc(T.statUse)}</dt><dd>${esc(n(stats.uses))}</dd></div>
      </dl>
    </div>
  </div>
</section>`;

  const renderColophon = () => `
<section class="sheet dark" id="colophon" data-kind="colophon">
  <div class="frame frame-1"></div><div class="frame frame-2"></div>
  <div class="page-body col-inner">
    <div class="cover-mark small">${markSvg(11)}</div>
    <p class="col-lockup"><span class="cover-brand">${esc(T.brandLock)}</span><span class="caps cover-brand-sub">${esc(
      T.brandLockSub,
    )}</span></p>
    <h2 class="col-title">${esc(T.coverTitle)}</h2>
    <div class="gold-rule"></div>
    <p class="col-text">${esc(T.colophonText)}</p>
    <p class="col-author">${esc(T.madeBy)}</p>
    <p class="col-small">${esc(T.a4Line)} · ${esc(T.coverFoot)} · ${esc(T.edition)}</p>
  </div>
</section>`;

  /* ---------- guide pages ---------- */
  const guide1Cards =
    lang === 'fa'
      ? [
          {
            title: 'ساختار کتاب',
            body: `<p>بخش یکم ${n(chapters.length)} فصل دارد: ${n(stats.dastgahs)} دستگاه و ${n(
              stats.avaz,
            )} آواز، هر فصل با پنج مُد. بخش دوم ${n(stats.tunings)} کوک یکتا را نشان می‌دهد و بر پایهٔ شمار کاربرد مرتب شده است. در پایان کتاب فهرست مُدها و منابع آمده است.</p>`,
          },
          {
            title: 'پیوندهای صفحه',
            body: '<p>در صفحهٔ هر مُد، کوک‌های آن با شمارهٔ صفحه آمده است. در صفحهٔ هر کوک، همهٔ مُدهایی که با آن نواخته می‌شوند با شمارهٔ صفحه آمده است.</p>',
          },
          {
            title: 'نام نُت‌ها',
            wide: true,
            body: '<p>دو = C · ر = D · می = E · فا = F · سل = G · لا = A · سی = B</p><p>حرف پیش از نام نُت در داده‌ها نشانهٔ تغییر است: <b>b</b> بمل، <b>k</b> کرن، <b>s</b> سری، <b>d</b> دیز. برای نمونه، «می کرن» در داده‌ها kMi نوشته می‌شود.</p>',
          },
          {
            title: 'خط حامل',
            body: '<p>هر مُد یک تصویر خط حامل دارد که از چپ به راست خوانده می‌شود.</p>',
          },
          {
            title: 'سیم‌ها و سازها',
            body: '<p>سه‌تار چهار سیم دارد. تار شش سیم دارد: در کوک چهارنُتی، دو نُت اول تکرار می‌شوند (مثلاً «دو فا دو دو» در تار می‌شود «دو دو فا فا دو دو») و دو نُت آخر تنها می‌مانند. کوک شش‌نُتی فقط برای تار است.</p>',
          },
          {
            title: 'فرکانس‌ها',
            wide: true,
            body: '<p>فرکانس‌ها با لا (A4) = ۴۴۰ هرتز حساب شده‌اند. هر سیم در نزدیک‌ترین اکتاو به کوک مرجع «دو سل ر ر» می‌نشیند و هیچ سیم بالاتر از می۴ (۳۲۹٫۶ هرتز) نیست.</p>',
          },
          {
            title: 'نشانه‌ها',
            wide: true,
            body: '<p>نشان «رایج» کوک رایج آن مُد را نشان می‌دهد. نشان «فقط تار» یعنی کوک شش‌نُتی است و روی سه‌تار نواخته نمی‌شود.</p>',
          },
        ]
      : [
          {
            title: 'Structure of the book',
            body: `<p>Part One has ${n(chapters.length)} chapters: ${n(stats.dastgahs)} dastgahs and ${n(
              stats.avaz,
            )} avaz, each with five modes. Part Two shows the ${n(stats.tunings)} unique tunings, ordered by how many modes use them. An index of modes and the sources are at the back.</p>`,
          },
          {
            title: 'Page links',
            body: '<p>Each mode page lists its tunings with page numbers. Each tuning page lists every mode that uses it, with page numbers.</p>',
          },
          {
            title: 'Note names',
            wide: true,
            body: '<p>Do = C · Re = D · Mi = E · Fa = F · Sol = G · La = A · Si = B</p><p>In the data, a letter before a note marks the accidental: <b>b</b> = flat, <b>k</b> = koron, <b>s</b> = sori, <b>d</b> = sharp. For example, Mi koron is written kMi.</p>',
          },
          {
            title: 'Staff notation',
            body: '<p>Each mode has a staff image, read from left to right.</p>',
          },
          {
            title: 'Strings and instruments',
            body: '<p>The setar has four strings. The tar has six: in a four-note tuning, the first two pitches repeat (for example, Do Fa Do Do becomes Do Do Fa Fa Do Do on the tar) and the last two stay single. A six-note tuning is for the tar only.</p>',
          },
          {
            title: 'Frequencies',
            wide: true,
            body: '<p>Frequencies use A4 = 440 Hz. Each string sits in the octave nearest the reference tuning Do Sol Re Re, and no string is higher than Mi4 (329.6 Hz).</p>',
          },
          {
            title: 'Badges',
            wide: true,
            body: '<p>“Common” marks the common tuning for that mode. “Tar only” marks a six-note tuning that the setar cannot play.</p>',
          },
        ];

  const card = (c) =>
    `<section class="g-card${c.wide ? ' wide' : ''}"><h3>${esc(c.title)}</h3>${c.body}</section>`;

  const contHead = (text) =>
    `<h1 class="cont-head">${esc(text)} <span class="sec">(${esc(T.continued)})</span></h1>`;

  const renderGuide = (page, index) => {
    const title = index === 1 ? T.guide1Title : T.guide2Title;
    const sub = index === 1 ? T.guide1Sub : T.guide2Sub;
    const desc = index === 1 ? T.guide1Desc : T.guide2Desc;
    const continued = page.part > 0;
    if (index === 1) {
      const list = page.from === undefined ? guide1Cards : guide1Cards.slice(page.from, page.to);
      const head = continued
        ? contHead(title)
        : `<h1 class="page-title">${esc(title)}${sub ? secSpan(sub) : ''}</h1>`;
      const body = `${head}${
        desc && !continued ? `<p class="page-sub">${esc(desc)}</p>` : ''
      }<div class="g-grid">${list.map(card).join('')}</div>`;
      return chromePage(page, title, body);
    }

    const terms =
      lang === 'fa'
        ? [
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
              sym: '♭',
              text: 'نُت را نیم‌پرده پایین می‌آورد.',
            },
            {
              term: 'دیز',
              sub: 'Sharp',
              sym: '♯',
              text: 'نُت را نیم‌پرده بالا می‌برد.',
            },
            {
              term: 'کرن',
              sub: 'Koron',
              img: SYMBOLS.koron,
              text: 'نُت را حدود یک ربع‌پرده پایین می‌آورد. در نُت خط حامل با علامت مخصوص خود نشان داده می‌شود.',
            },
            {
              term: 'سری',
              sub: 'Sori',
              img: SYMBOLS.sori,
              text: 'نُت را حدود یک ربع‌پرده بالا می‌برد. در نُت خط حامل با علامت مخصوص خود نشان داده می‌شود.',
            },
          ]
        : [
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
              sym: '♭',
              text: 'Lowers a note by one half step.',
            },
            {
              term: 'Sharp',
              sub: 'دیز',
              sym: '♯',
              text: 'Raises a note by one half step.',
            },
            {
              term: 'Koron',
              sub: 'کرن',
              img: SYMBOLS.koron,
              text: 'Lowers a note by about a quarter step. It has its own sign on the staff.',
            },
            {
              term: 'Sori',
              sub: 'سری',
              img: SYMBOLS.sori,
              text: 'Raises a note by about a quarter step. It has its own sign on the staff.',
            },
          ];

    const termList = page.from === undefined ? terms : terms.slice(page.from, page.to);
    const tail = page.tail ?? 'all';
    const withInterval = tail === 'all' || tail === 'interval';
    const withSample = tail === 'all' || tail === 'sample';
    const termHtml = termList
      .map(
        (item) =>
          `<div class="term"><div class="term-head">${item.sym ? `<span>${item.sym}</span>` : ''}${
            item.img ?? ''
          }<span>${esc(item.term)}</span><span class="sub">${esc(item.sub)}</span></div><p>${esc(
            item.text,
          )}</p></div>`,
      )
      .join('');

    const intervalTerm =
      lang === 'fa'
        ? {
            title: 'فاصله‌ها <span class="sub">Intervals</span>',
            text: 'هفت خانه از چپ به راست. هر خانه فاصلهٔ یک نُت تا نُت بعد را بر حسب پرده نشان می‌دهد (یک پرده = دو نیم‌پرده). مجموع آن‌ها یک اکتاو است.',
          }
        : {
            title: 'Intervals <span class="sub">فاصله‌ها</span>',
            text: 'Seven cells, left to right. Each cell shows the distance from one note to the next, in whole steps (one whole step = two half steps). The total is one octave.',
          };

    const sampleCard = `<section class="g-card wide sample-card"><h3>${esc(T.sampleTitle)}</h3><div class="sample-grid"><div class="sample-item"><p class="lab">${esc(
      T.sampleMode,
    )}</p><div class="ref-row">${pills(['Do', 'Fa', 'Do', 'Do'])}<span class="tag accent">${STAR}${esc(
      T.common,
    )}</span><span class="dots"></span><span class="ref-page">${esc(
      T.pageRef(n(tuningPage.get('Do Fa Do Do').no)),
    )}</span></div></div><div class="sample-item"><p class="lab">${esc(
      T.sampleTuning,
    )}</p><div class="use-row"><span class="use-ch">${esc(
      gName(chapters[0].d),
    )}</span><span class="use-dot">·</span><span class="use-m">${esc(
      modePri(chapters[0].modes[0]),
    )}</span><span class="dots"></span><span class="ref-page">${esc(
      n(modePage.get(chapters[0].modes[0].id).no),
    )}</span></div></div></div><p class="sample-note">${esc(T.sampleNote)}</p></section>`;

    const head = continued
      ? contHead(title)
      : `<h1 class="page-title">${esc(title)}${sub ? secSpan(sub) : ''}</h1>`;
    const intervalHtml = `<div class="term wide"><div class="term-head">${
      intervalTerm.title
    }</div>${intervalStrip(
      '3344244',
    )}<p>${esc(intervalTerm.text)}</p><p class="int-cap">${esc(T.intervalCaption)}</p></div>`;
    const body = `${head}${
      desc && !continued ? `<p class="page-sub">${esc(desc)}</p>` : ''
    }<div class="terms-grid">${termHtml}${withInterval ? intervalHtml : ''}${
      withSample ? sampleCard : ''
    }</div>`;
    return chromePage(page, title, body);
  };

  /* ---------- contents ---------- */
  const renderTocChapters = (page) => {
    const chapterRow = (ch) => {
      const cp = chapterPage.get(ch.id);
      const modes = ch.modes
        .map((m) => {
          const mp = modePage.get(m.id);
          return `<a class="toc-mode" href="#m-${m.id}"><span>${esc(modePri(m))}</span><span class="toc-mp">${esc(
            n(mp.no),
          )}</span></a>`;
        })
        .join('<span class="sep">·</span>');
      return `<div class="toc-ch"><a class="toc-ch-row" href="#ch-${ch.id}"><span class="toc-num">${esc(
        n(ch.no),
      )}</span><span class="toc-name">${esc(gName(ch.d))}</span>${
        ch.isAvaz ? `<span class="toc-tag">${esc(T.avazTag)}</span>` : ''
      }${secSpan(dSub(ch.d))}<span class="dots"></span><span class="ref-page">${esc(
        n(cp.no),
      )}</span></a><p class="toc-modes">${modes}</p></div>`;
    };

    const list = page.from === undefined ? chapters : chapters.slice(page.from, page.to);
    const first = !(page.part > 0);
    const showTail = !MOBILE || page.last;
    const part1 = `<div class="toc-part"><a href="#part1"><span>${esc(T.partOne)} · ${esc(
      T.partOneTitle,
    )}</span>${secSpan(T.partOneSub)}</a><span class="dots"></span><span class="ref-page">${esc(
      n(pPart1.no),
    )}</span></div>`;
    const part2 = `<div class="toc-part"><a href="#part2"><span>${esc(T.partTwo)} · ${esc(
      T.partTwoTitle,
    )}</span>${secSpan(T.partTwoSub)}</a><span class="dots"></span><span class="ref-page">${esc(
      n(pPart2.no),
    )}</span></div>`;
    const tail = `<div class="toc-tail">
  <div class="toc-tail-row"><a href="#toc-tunings" style="display:flex;flex:1;gap:2.4mm;align-items:baseline"><span class="tt-name">${esc(
    T.tocTuningsTitle,
  )}</span>${secSpan(T.tocTuningsSub)}<span class="dots"></span><span class="ref-page">${esc(
    n(pTocTunings.no),
  )}</span></a></div>
  <div class="toc-tail-row"><a href="#index-modes" style="display:flex;flex:1;gap:2.4mm;align-items:baseline"><span class="tt-name">${esc(
    T.indexModesTitle,
  )}</span>${secSpan(T.indexModesSub)}<span class="dots"></span><span class="ref-page">${esc(
    n(pIndex.no),
  )}</span></a></div>
  <div class="toc-tail-row"><a href="#references" style="display:flex;flex:1;gap:2.4mm;align-items:baseline"><span class="tt-name">${esc(
    T.refsTitle,
  )}</span>${secSpan(T.refsSub)}<span class="dots"></span><span class="ref-page">${esc(
    n(pRefs.no),
  )}</span></a></div>
</div>`;
    const head = first
      ? `<h1 class="page-title">${esc(T.toc)}${T.tocSub ? secSpan(T.tocSub) : ''}</h1>`
      : contHead(T.toc);
    const body = `${head}
${first ? part1 : ''}
<div class="toc-chs">${list.map(chapterRow).join('')}</div>
${showTail ? `${part2}${tail}` : ''}`;
    return chromePage(page, T.toc, body);
  };

  const renderTocTunings = (page) => {
    const chunk = page.chunk ?? 0;
    const list = tuningsInBook.slice(page.from ?? 0, page.to ?? tuningsInBook.length);
    const rows = list
      .map((grp) => {
        const p = tuningPage.get(grp.key);
        return `<a class="toc-t-row" href="#${grp.slug}"><span class="toc-t-notes">${esc(
          grp.notes.map(notePri).join(' · '),
        )}</span>${grp.common ? STAR : ''}<span class="dots"></span><span class="ref-page">${esc(
          n(p.no),
        )}</span></a>`;
      })
      .join('');
    const heading = chunk === 0 ? T.tocTuningsTitle : `${T.tocTuningsTitle} (${T.continued})`;
    const sub = chunk === 0 && T.tocTuningsSub ? secSpan(T.tocTuningsSub) : '';
    const body = `<p class="eyebrow"><span class="rule"></span>${esc(
      T.tocTuningsEyebrow,
    )}</p><h1 class="page-title" style="margin-top:1.8mm">${esc(heading)}${sub}</h1>${
      chunk === 0 ? `<p class="page-sub">${esc(T.tocTuningsDesc(n(tunings.length)))}</p>` : ''
    }<div class="toc-tunings">${rows}</div>`;
    return chromePage(page, `${T.toc} · ${T.tocTuningsTitle}`, body);
  };

  /* ---------- openers ---------- */
  const renderPart1 = (page) => {
    const rows = chapters
      .map((ch) => {
        const cp = chapterPage.get(ch.id);
        return `<li><a class="opener-row" href="#ch-${ch.id}"><span class="opener-num">${esc(
          n(ch.no),
        )}</span><span class="opener-name">${esc(gName(ch.d))}${
          ch.isAvaz ? `<span class="opener-tag">${esc(T.avazTag)}</span>` : ''
        }${secSpan(dSub(ch.d))}</span><span class="dots"></span><span class="ref-page">${esc(
          n(cp.no),
        )}</span></a></li>`;
      })
      .join('');
    const body = `<div class="opener"><div class="opener-top"><p class="eyebrow"><span class="rule"></span>${esc(
      T.partOne,
    )}</p><h1 class="opener-title">${esc(T.partOneTitle)}${secSpan(
      T.partOneSub,
    )}</h1><p class="opener-text">${esc(T.partOneText)}</p></div><div class="opener-list-wrap"><h2 class="mini-head">${esc(
      T.chaptersList,
    )}</h2><ol class="opener-list">${rows}</ol></div><div class="opener-mark">${markSvg(8)}</div></div>`;
    return chromePage(page, `${T.partOne} · ${T.partOneTitle}`, body);
  };

  const renderPart2 = (page) => {
    const top = tunings.slice(0, 5);
    const rows = top
      .map((grp) => {
        const p = tuningPage.get(grp.key);
        return `<a class="ref-row" href="#${grp.slug}">${pills(grp.notes)}<span class="ref-note">${esc(
          T.useCount(n(grp.uses.length)),
        )}</span><span class="dots"></span><span class="ref-page">${esc(n(p.no))}</span></a>`;
      })
      .join('');
    const body = `<div class="opener"><div class="opener-top"><p class="eyebrow"><span class="rule"></span>${esc(
      T.partTwo,
    )}</p><h1 class="opener-title">${esc(T.partTwoTitle)}${secSpan(
      T.partTwoSub,
    )}</h1><p class="opener-text">${esc(T.partTwoText)}</p><div class="stat-row"><div class="stat"><b>${esc(
      n(stats.tunings),
    )}</b><span>${esc(T.statTuning)}</span></div><div class="stat"><b>${esc(
      n(stats.uses),
    )}</b><span>${esc(T.statUse)}</span></div><div class="stat"><b>${esc(
      n(stats.single),
    )}</b><span>${esc(lang === 'fa' ? 'کوک تک‌کاربرد' : 'Single-use tunings')}</span></div></div></div><div class="part2-pop"><h2 class="mini-head">${esc(
      T.popular,
    )}</h2><div class="ref-list">${rows}</div></div><div class="opener-mark">${markSvg(8)}</div></div>`;
    return chromePage(page, `${T.partTwo} · ${T.partTwoTitle}`, body);
  };

  /* ---------- mode pages ---------- */
  const chapterLine = (ch) => `${T.chapter} ${n(ch.no)} · ${gName(ch.d)}`;

  const modeEntry = (ch, m) => {
    const sorted = [...m.tunings].sort((a, b) => Number(b.common) - Number(a.common));
    const acc = m.staff && m.staff !== '-' ? m.staff.split(' ') : [];
    const accHtml = acc.length
      ? `<span class="acc-inline">${acc
          .map((a) => `<span class="chip">${esc(notePri(a))}</span>`)
          .join('')}</span>`
      : '—';
    const variable = m.variable && m.variable !== '-' ? listVal(m.variable) : null;
    const facts = [
      `<div><dt>${esc(T.start)}</dt><dd>${esc(startView(m.start, lang).fa)}</dd></div>`,
      `<div><dt>${esc(T.shahed)}</dt><dd>${esc(listVal(m.shahed))}</dd></div>`,
      `<div><dt>${esc(T.tempStop)}</dt><dd>${esc(listVal(m.temp))}</dd></div>`,
      `<div><dt>${esc(T.finalStop)}</dt><dd>${esc(listVal(m.final))}</dd></div>`,
      variable ? `<div><dt>${esc(T.variable)}</dt><dd>${esc(variable)}</dd></div>` : '',
      `<div><dt>${esc(T.keySignature)}</dt><dd>${accHtml}</dd></div>`,
    ].join('');

    const entryHtml = `<div class="m-entry" id="m-${m.id}">
<div class="m-head"><h2 class="m-title"><span class="mode-word">${esc(
      T.modeWord,
    )}</span><span>${esc(modePri(m))}</span>${secSpan(modeSec(m))}</h2></div>
<figure class="notation-card">${TAZ_HTML}<img src="./assets/${esc(m.img)}" alt="${esc(
      T.staffAlt(modePri(m), gName(ch.d)),
    )}"></figure>
<dl class="facts-card">${facts}</dl>
${m.intervals ? `<div class="interval-row"><span class="lab">${esc(T.intervals)}</span>${intervalStrip(m.intervals)}</div>` : ''}
<section class="tunings-block"><span class="tb-lab">${esc(T.tuningsLabel)} <small>${esc(
      n(m.tunings.length),
    )}</small></span>${sorted.map(tuningRefChip).join('')}</section>
</div>`;
    return entryHtml;
  };

  const renderModeGroup = (page) => {
    const { ch, ms } = page;
    const body = `<div class="m-group">${ms.map((m) => modeEntry(ch, m)).join('')}</div>`;
    return chromePage(page, chapterLine(ch), body, page.anchor, 'mode-sheet');
  };

  const renderChapterGroup = (page) => {
    const { ch, ms } = page;
    const uses = ch.modes.reduce((s, x) => s + x.tunings.length, 0);
    const rows = ch.modes
      .map((x, i) => {
        const mp = modePage.get(x.id);
        return `<li><a class="ch-row" href="#m-${x.id}"><span class="ch-num">${esc(
          n(i + 1),
        )}</span><span class="ch-name">${esc(modePri(x))}${secSpan(modeSec(x))}${
          mp === page ? `<span class="ch-tag">${esc(T.here)}</span>` : ''
        }</span><span class="dots"></span><span class="ref-page">${esc(n(mp.no))}</span></a></li>`;
      })
      .join('');
    const side = `<div class="ch-side"><span class="badge${ch.isAvaz ? ' accent' : ''}">${esc(
      ch.isAvaz ? T.avazTag : T.dastgahTag,
    )}</span>${
      ch.isAvaz
        ? `<span class="opener-parent">${esc(T.fromParent(n(ch.degree), gName(ch.parent)))}</span>`
        : ''
    }<span class="ch-meta">${esc(T.headMeta(n(ch.modes.length), n(uses)))}</span></div>`;
    const body = `<header class="ch-head"><p class="eyebrow"><span class="rule"></span>${esc(
      T.chapter,
    )} ${esc(n(ch.no))}</p><div class="ch-top"><h1 class="ch-title">${esc(gName(ch.d))}${secSpan(
      dSub(ch.d),
    )}</h1>${side}</div><ol class="ch-list">${rows}</ol></header><div class="m-group">${ms
      .map((m) => modeEntry(ch, m))
      .join('')}</div>`;
    return chromePage(page, chapterLine(ch), body, page.anchor, 'mode-sheet chapter-sheet');
  };

  /* ---------- tuning page ---------- */
  const freqCard = (grp, inst) => {
    const raw = expandStrings(grp.notes, inst);
    const freqs = stringFrequencies(raw, inst, A4_HZ);
    const rows = raw
      .map(
        (note, i) =>
          `<tr><td class="cnum">${esc(n(i + 1))}</td><td class="cnote"><span class="pn">${esc(
            notePri(note),
          )}</span><span class="sn ${lang === 'fa' ? 'lat' : 'per'}" dir="${secDir}" lang="${secLang}">${esc(
            noteSec(note),
          )}</span></td><td class="chz">${esc(hz(freqs[i]))} <small>Hz</small></td></tr>`,
      )
      .join('');
    const instName = inst === 'tar' ? T.tar : T.setar;
    const instSub = inst === 'tar' ? T.tarSub : T.setarSub;
    return `<div class="inst-card"><header class="inst-head"><span class="inst-name">${esc(
      instName,
    )}<em>${esc(instSub)}</em></span><span class="inst-count">${esc(
      T.stringCount(n(raw.length)),
    )}</span></header><table class="freq"><thead><tr><th>${esc(T.stringCol)}</th><th>${esc(
      T.noteCol,
    )}</th><th class="chz">${esc(T.hzCol)}</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  };

  const useRows = (grp, list) =>
    list
      .map((use) => {
        const mp = modePage.get(use.m.id);
        return `<li><a class="use-row" href="#m-${use.m.id}"><span class="use-ch">${esc(
          gName(use.ch.d),
        )}</span><span class="use-dot">·</span><span class="use-m">${esc(modePri(use.m))}</span>${
          use.tn.common ? `<span class="star-inline">${STAR}</span>` : ''
        }<span class="dots"></span><span class="ref-page">${esc(n(mp.no))}</span></a></li>`;
      })
      .join('');

  const usesSection = (grp, list) =>
    `<section class="uses-block"><div class="block-head"><h2>${esc(
      T.usesTitle,
    )}</h2><small>${esc(T.useCount(n(grp.uses.length)))}</small></div><ol class="use-grid${
      grp.uses.length >= 5 && grp.uses.length <= 15 ? ' cols3' : ''
    }">${useRows(grp, list)}</ol></section>`;

  const tuningEntry = (grp, entryId, list = grp.uses) => {
    const badges = [];
    if (grp.common) badges.push(`<span class="badge accent">${STAR}${esc(T.commonFull)}</span>`);
    if (grp.tarOnly) badges.push(`<span class="badge">${esc(T.tarOnly)}</span>`);
    badges.push(`<span class="badge">${esc(T.useCount(n(grp.uses.length)))}</span>`);

    const cards = grp.tarOnly
      ? freqCard(grp, 'tar')
      : freqCard(grp, 'setar') + freqCard(grp, 'tar');

    return `<section class="t-entry"${entryId ? ` id="${entryId}"` : ''}>
<header class="t-head"><div class="t-top"><h1 class="tuning-title">${grp.notes
      .map((raw) => `<span class="pill">${esc(notePri(raw))}</span>`)
      .join(' ')}</h1><span class="t-eyebrow">${esc(T.tuningAt(n(grp.no), n(tunings.length)))}</span></div>
<div class="t-meta"><p class="tuning-secondary">${esc(
      grp.notes.map(noteSec).join(' · '),
    )}</p><div class="badge-row">${badges.join('')}</div></div></header>
<section class="freq-block"><div class="block-head freq-head"><h2>${esc(
      T.stringsTitle,
    )}</h2><span class="a4">${esc(T.a4Line)}</span></div><div class="freq-grid${
      grp.tarOnly ? ' single' : ''
    }">${cards}</div><p class="freq-note">${esc(grp.tarOnly ? T.tarOnlyNote : T.fourNoteNote)}</p></section>
${usesSection(grp, list)}
</section>`;
  };

  /* ---------- tuning pages ---------- */
  const renderTuning = (page) => {
    const body = tuningEntry(page.grp, undefined, page.uses);
    return chromePage(page, `${T.partTwo} · ${T.partTwoTitle}`, body);
  };

  const renderTuningUses = (page) => {
    const { grp } = page;
    const body = `<section class="t-entry t-cont"><header class="t-head"><div class="t-top"><h1 class="tuning-title">${grp.notes
      .map((raw) => `<span class="pill">${esc(notePri(raw))}</span>`)
      .join(' ')}</h1><span class="t-eyebrow">${esc(T.tuningAt(n(grp.no), n(tunings.length)))} · ${esc(
      T.continued,
    )}</span></div><div class="t-meta"><p class="tuning-secondary">${esc(
      grp.notes.map(noteSec).join(' · '),
    )}</p></div></header>${usesSection(grp, page.uses)}</section>`;
    return chromePage(page, `${T.partTwo} · ${T.partTwoTitle}`, body);
  };

  const renderTuningPair = (page) => {
    const [a, b] = page.grps;
    const body = `<div class="t-pair">${tuningEntry(a, a.slug)}${tuningEntry(b, b.slug)}</div>`;
    return chromePage(page, `${T.partTwo} · ${T.partTwoTitle}`, body, `pg-${a.slug}`);
  };

  /* ---------- index of modes ---------- */
  const renderIndexModes = (page) => {
    const list = page.from === undefined ? indexGroups : indexGroups.slice(page.from, page.to);
    const rows = list
      .map(({ key, list: refsList }) => {
        const refs = refsList
          .map(({ ch, m }) => {
            const mp = modePage.get(m.id);
            return `<a class="idx-ref" href="#m-${m.id}"><span class="idx-g">${esc(
              gName(ch.d),
            )}</span><span class="idx-p">${esc(n(mp.no))}</span></a>`;
          })
          .join('<span class="idx-sep">·</span>');
        return `<div class="idx-row"><div class="idx-note"><span class="pill">${esc(
          notePri(key),
        )}</span>${secSpan(noteSec(key))}</div><div class="idx-refs">${refs}</div></div>`;
      })
      .join('');
    const head =
      page.part > 0
        ? contHead(T.indexModesTitle)
        : `<h1 class="page-title">${esc(T.indexModesTitle)}${
            T.indexModesSub ? secSpan(T.indexModesSub) : ''
          }</h1><p class="page-sub">${esc(T.indexModesDesc(n(stats.modes)))}</p>`;
    const note = !MOBILE || page.last ? `<p class="page-note">${esc(T.indexNote)}</p>` : '';
    const body = `${head}<div class="idx-list">${rows}</div>${note}`;
    return chromePage(page, T.indexModesTitle, body);
  };

  /* ---------- references ---------- */
  const renderReferences = (page) => {
    const body = `<h1 class="page-title">${esc(T.refsTitle)}</h1>
<figure class="refs-figure"><img src="./assets/refs/original-references.png" alt="${esc(
      T.refsCaption,
    )}"><figcaption>${esc(T.refsCaption)}</figcaption></figure>
<div class="refs-text"><p>${esc(T.refsProvenance)}</p><p class="refs-url"><span class="lab">${esc(
      T.oldSite,
    )}:</span><a href="${OLD_SITE_URL}" dir="ltr">${esc(OLD_SITE_URL)}</a></p></div>`;
    return chromePage(page, T.refsTitle, body);
  };

  /* ---------- assemble ---------- */
  const pagesHtml = plan.map((page) => {
    switch (page.kind) {
      case 'cover':
        return renderCover();
      case 'title':
        return renderTitle();
      case 'guide1':
        return renderGuide(page, 1);
      case 'guide2':
        return renderGuide(page, 2);
      case 'tocChapters':
        return renderTocChapters(page);
      case 'tocTunings':
        return renderTocTunings(page);
      case 'part1':
        return renderPart1(page);
      case 'chapterGroup':
        return renderChapterGroup(page);
      case 'modeGroup':
        return renderModeGroup(page);
      case 'part2':
        return renderPart2(page);
      case 'tuning':
        return renderTuning(page);
      case 'tuningPair':
        return renderTuningPair(page);
      case 'tuningUses':
        return renderTuningUses(page);
      case 'indexModes':
        return renderIndexModes(page);
      case 'references':
        return renderReferences(page);
      case 'colophon':
        return renderColophon();
      default:
        throw new Error(`Unknown page kind: ${page.kind}`);
    }
  });

  const pageOfAnchor = new Map(plan.map((p) => [p.anchor, p.no - 1]));
  const outline = [
    { title: T.guide1Title, page: pageOfAnchor.get('guide-1') },
    { title: T.guide2Title, page: pageOfAnchor.get('guide-2') },
    { title: T.toc, page: pageOfAnchor.get('toc') },
    { title: T.tocTuningsTitle, page: pageOfAnchor.get('toc-tunings') },
    {
      title: `${T.partOne} · ${T.partOneTitle}`,
      page: pageOfAnchor.get('part1'),
      children: chapters.map((ch) => ({
        title: `${T.chapter} ${n(ch.no)} · ${gName(ch.d)}`,
        page: chapterPage.get(ch.id).no - 1,
        children: ch.modes.map((m) => ({
          title: `${T.modeWord} ${modePri(m)}`,
          page: modePage.get(m.id).no - 1,
        })),
      })),
    },
    {
      title: `${T.partTwo} · ${T.partTwoTitle}`,
      page: pageOfAnchor.get('part2'),
      children: tuningsInBook.map((grp) => ({
        title: `${grp.notes.map(notePri).join(' · ')} — ${T.useCount(n(grp.uses.length))}`,
        page: tuningPage.get(grp.key).no - 1,
      })),
    },
    { title: T.indexModesTitle, page: pageOfAnchor.get('index-modes') },
    { title: T.refsTitle, page: pageOfAnchor.get('references') },
  ];

  const title = `${T.headerBrand} · ${T.coverTitle}`;
  const meta = {
    title,
    author: `${T.author} · ${T.authorAlt}`,
    subject: T.colophonText,
  };
  const html = `<!doctype html>
<html lang="${T.lang}" dir="${T.dir}"${MOBILE ? ' class="mobile"' : ''}>
<head>
<meta charset="utf-8">
<title>${esc(title)}</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>${CSS}${MOBILE ? MOBILE_CSS : ''}</style>
</head>
<body>
${pagesHtml.join('\n')}
</body>
</html>`;

  return {
    html,
    plan,
    stats,
    outline,
    meta,
  };
}

/* ---------- sanity checks on the generated HTML ---------- */

function checkHtml(html, pageCount, lang) {
  const problems = [];
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  const idSet = new Set();
  for (const id of ids) {
    if (idSet.has(id)) problems.push(`duplicate id: ${id}`);
    idSet.add(id);
  }
  const hrefs = [...html.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]);
  const missing = [...new Set(hrefs.filter((h) => !idSet.has(h)))];
  for (const h of missing) problems.push(`missing link target: #${h}`);
  const sheets = (html.match(/class="sheet/g) ?? []).length;
  if (sheets !== pageCount) problems.push(`sheet count ${sheets} != plan ${pageCount}`);
  if (problems.length) {
    throw new Error(`[${lang}] ${problems.slice(0, 12).join('; ')}`);
  }
  return { sheets, links: hrefs.length };
}

/* ---------- build + print ---------- */

function copyAssets() {
  const assets = path.join(BUILD_DIR, 'assets');
  fs.rmSync(assets, { recursive: true, force: true });
  fs.mkdirSync(path.join(assets, 'fonts'), { recursive: true });
  for (const f of [
    'vazirmatn-arabic.woff2',
    'vazirmatn-latin.woff2',
    'ebgaramond-latin.woff2',
    'ebgaramond-italic-latin.woff2',
  ]) {
    fs.copyFileSync(path.join(ROOT, 'public/fonts', f), path.join(assets, 'fonts', f));
  }
  for (const dir of ['notation', 'symbols', 'refs']) {
    fs.cpSync(path.join(ROOT, 'public', dir), path.join(assets, dir), { recursive: true });
  }
}

const OVERFLOW_CHECK = () => {
  const out = [];
  for (const sheet of document.querySelectorAll('.sheet')) {
    const body = sheet.querySelector('.page-body');
    if (!body) continue;
    const over = body.scrollHeight - body.clientHeight;
    const box = body.getBoundingClientRect();
    let childOver = 0;
    for (const el of body.querySelectorAll('*')) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue;
      if (el.closest('.frame')) continue;
      childOver = Math.max(
        childOver,
        r.bottom - box.bottom,
        box.left - r.left,
        r.right - box.right,
      );
    }
    if (over > 1 || childOver > 1) {
      out.push({
        page: sheet.dataset.page,
        id: sheet.id,
        kind: sheet.dataset.kind,
        over: Math.round(over),
        childOver: Math.round(childOver),
      });
    }
  }
  return out;
};

async function waitForAssets(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      [...document.images].map((img) =>
        img.complete
          ? null
          : new Promise((resolve) => {
              img.onload = resolve;
              img.onerror = resolve;
            }),
      ),
    );
  });
}

/** Adds a clean bookmark tree with correct right-to-left text. */
async function addOutline(pdfPath, outline, meta = {}) {
  let PDFDocument;
  let PDFName;
  let PDFHexString;
  let PDFNumber;
  try {
    ({ PDFDocument, PDFName, PDFHexString, PDFNumber } = await import('pdf-lib'));
  } catch {
    console.warn('pdf-lib is not installed; bookmarks were skipped.');
    return 0;
  }
  if (!outline?.length) return 0;
  const doc = await PDFDocument.load(fs.readFileSync(pdfPath));
  if (meta.title) doc.setTitle(meta.title);
  if (meta.author) doc.setAuthor(meta.author);
  if (meta.subject) doc.setSubject(meta.subject);
  const ctx = doc.context;
  const pages = doc.getPages();
  let total = 0;
  const countItems = (items) =>
    items.reduce((sum, item) => sum + 1 + (item.children ? countItems(item.children) : 0), 0);
  const makeItems = (items, parentRef) => {
    const refs = items.map(() => ctx.nextRef());
    const dicts = items.map((item, i) => {
      total += 1;
      const dict = ctx.obj({
        Title: PDFHexString.fromText(item.title),
        Parent: parentRef,
        Dest: [pages[item.page].ref, PDFName.of('Fit')],
      });
      if (i > 0) dict.set(PDFName.of('Prev'), refs[i - 1]);
      if (i < items.length - 1) dict.set(PDFName.of('Next'), refs[i + 1]);
      return dict;
    });
    items.forEach((item, i) => {
      if (item.children?.length) {
        const child = makeItems(item.children, refs[i]);
        dicts[i].set(PDFName.of('First'), child.first);
        dicts[i].set(PDFName.of('Last'), child.last);
        dicts[i].set(PDFName.of('Count'), PDFNumber.of(countItems(item.children)));
      }
    });
    items.forEach((_, i) => ctx.assign(refs[i], dicts[i]));
    return { first: refs[0], last: refs[refs.length - 1] };
  };
  const rootRef = ctx.nextRef();
  const top = makeItems(outline, rootRef);
  ctx.assign(
    rootRef,
    ctx.obj({
      Type: 'Outlines',
      First: top.first,
      Last: top.last,
      Count: PDFNumber.of(countItems(outline)),
    }),
  );
  doc.catalog.set(PDFName.of('Outlines'), rootRef);
  const out = await doc.save({ useObjectStreams: false });
  fs.writeFileSync(pdfPath, out);
  return total;
}

async function printWithPlaywright(targets) {
  let chromium;
  try {
    ({ chromium } = await import('playwright-core'));
  } catch {
    console.error(
      'playwright-core is not installed. Run: npm install && npx playwright-core install chromium-headless-shell',
    );
    process.exitCode = 1;
    return;
  }
  let browser;
  try {
    browser = await chromium.launch();
  } catch (err) {
    console.error(
      `Could not start the browser (${String(err).split('\n')[0]}).\nRun: npx playwright-core install chromium-headless-shell`,
    );
    process.exitCode = 1;
    return;
  }
  try {
    for (const { lang, htmlPath, pdfPath, pageCount, outline, meta } of targets) {
      const page = await browser.newPage();
      await page.goto(pathToFileURL(htmlPath).href, { waitUntil: 'load' });
      await waitForAssets(page);
      const overflow = await page.evaluate(OVERFLOW_CHECK);
      if (overflow.length) {
        console.error(`[${lang}] pages overflow:`, JSON.stringify(overflow.slice(0, 20)));
        process.exitCode = 1;
        await page.close();
        continue;
      }
      fs.mkdirSync(path.dirname(pdfPath), { recursive: true });
      const buffer = await page.pdf({
        preferCSSPageSize: true,
        printBackground: true,
        margin: { top: '0', right: '0', bottom: '0', left: '0' },
        tagged: true,
      });
      fs.writeFileSync(pdfPath, buffer);
      const marks = await addOutline(pdfPath, outline, meta);
      const size = fs.statSync(pdfPath).size;
      console.log(
        `[${lang}] ${path.relative(ROOT, pdfPath)}: ${(size / 1048576).toFixed(2)} MB, ${pageCount} sheets, ${marks} bookmarks`,
      );
      await page.close();
    }
  } finally {
    await browser.close();
  }
}

async function main() {
  const langs = ONLY ? [ONLY] : ['fa', 'en'];
  for (const lang of langs) {
    if (lang !== 'fa' && lang !== 'en') throw new Error(`Unknown language: ${lang}`);
  }
  for (const format of FORMATS) {
    if (format !== 'a4' && format !== 'mobile') throw new Error(`Unknown format: ${format}`);
  }
  if (POST_OUTLINE) {
    for (const format of FORMATS) {
      for (const lang of langs) {
        const book = buildBook(lang, format);
        const pdfPath = path.join(PDF_DIR, pdfFile(lang, format));
        const marks = await addOutline(pdfPath, book.outline, book.meta);
        const tag = format === 'mobile' ? `${lang} mobile` : lang;
        console.log(`[${tag}] ${marks} bookmarks -> ${path.relative(ROOT, pdfPath)}`);
      }
    }
    return;
  }
  fs.mkdirSync(BUILD_DIR, { recursive: true });
  copyAssets();
  const targets = [];
  for (const format of FORMATS) {
    for (const lang of langs) {
      const book = buildBook(lang, format);
      const check = checkHtml(book.html, book.plan.length, lang);
      const htmlPath = path.join(BUILD_DIR, htmlFile(lang, format));
      fs.writeFileSync(htmlPath, book.html);
      const pdfPath = path.join(PDF_DIR, pdfFile(lang, format));
      const tag = format === 'mobile' ? `${lang} mobile` : lang;
      console.log(
        `[${tag}] ${book.plan.length} pages, ${check.links} internal links -> ${path.relative(ROOT, htmlPath)}`,
      );
      targets.push({
        lang: tag,
        htmlPath,
        pdfPath,
        pageCount: book.plan.length,
        outline: book.outline,
        meta: book.meta,
      });
    }
  }
  if (!NO_PRINT) await printWithPlaywright(targets);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
