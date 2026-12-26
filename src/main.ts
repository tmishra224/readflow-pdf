import './style.css';
import mark from './readflow.svg';
import { emphasizedText, samplePages, sampleTitle, type ReadingPage } from './reading';
import type { PdfSource } from './pdf';

const icons = {
  upload: '<path d="M12 15V3m-4 4 4-4 4 4M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
  download: '<path d="M12 3v12m-4-4 4 4 4-4M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
  settings: '<path d="M4 7h4m4 0h8M4 17h9m4 0h3"/><circle cx="10" cy="7" r="2"/><circle cx="15" cy="17" r="2"/>',
  file: '<path d="M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10Zm0 0v7h7M8 14h8m-8 3h5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19"/>',
  moon: '<path d="M20.9 13.3A8.9 8.9 0 1 1 10.7 3.1a7 7 0 0 0 10.2 10.2Z"/>',
  coffee: '<path d="M4 8h13v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V8Zm13 1h2a2.5 2.5 0 0 1 0 5h-2M3 21h17M8 3v2m5-2v2"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',
  left: '<path d="m15 18-6-6 6-6"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  upRight: '<path d="M13 4h7v7m0-7-9 9m7 0v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h5"/>',
  minus: '<path d="M5 12h14"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="m6 6 12 12M6 18 18 6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8v.1"/>',
};

function icon(name: keyof typeof icons) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
}

document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <header class="app-bar">
    <div class="app-bar-inner">
      <div class="brand"><img src="${mark}" alt="" width="40" height="40" /><span>Readflow</span></div>
      <button class="button primary" id="open" type="button">${icon('upload')} Open PDF</button>
      <input id="file" type="file" accept="application/pdf,.pdf" hidden />
    </div>
  </header>
  <main class="workspace">
    <div class="workspace-intro">
      <h1>PDF reader</h1>
      <p>Read with bold word beginnings.</p>
    </div>
    <div id="notice" class="notice" hidden>
      ${icon('info')} <span id="notice-text" role="status"></span>
      <button id="dismiss" class="icon-button" type="button" aria-label="Dismiss message">${icon('x')}</button>
    </div>
    <div class="layout">
      <aside class="sidebar" aria-label="Reader controls">
        <section class="card settings" aria-labelledby="settings-heading">
          <div class="settings-header">
            <h2 id="settings-heading">${icon('settings')} Reading settings</h2>
            <button class="text-button" id="reset" type="button">Reset</button>
          </div>
          <div class="setting">
            <div class="setting-label"><label for="bold">Bold amount</label><output for="bold" id="bold-value">40%</output></div>
            <input id="bold" type="range" min="0" max="80" step="5" value="40" />
            <div class="range-captions"><span>None</span><span>Strong</span></div>
            <p class="type-preview" id="type-preview" dir="auto"></p>
          </div>
          <div class="setting">
            <div class="setting-label"><span id="text-size-label">Text size</span></div>
            <div class="stepper" role="group" aria-labelledby="text-size-label">
              <button class="icon-button" type="button" id="smaller" aria-label="Decrease text size">${icon('minus')}</button>
              <output id="font-value" aria-live="polite">23 px</output>
              <button class="icon-button" type="button" id="larger" aria-label="Increase text size">${icon('plus')}</button>
            </div>
          </div>
          <fieldset class="setting themes">
            <legend>Theme</legend>
            <div class="theme-options">
              <label><input type="radio" name="theme" value="light" />${icon('sun')}<span>Light</span></label>
              <label><input type="radio" name="theme" value="sepia" />${icon('coffee')}<span>Sepia</span></label>
              <label><input type="radio" name="theme" value="dark" />${icon('moon')}<span>Dark</span></label>
            </div>
          </fieldset>
        </section>
        <button class="drop-zone" id="drop-zone" type="button">
          <span class="drop-icon">${icon('upload')}</span>
          <span class="drop-title">Drop a PDF here</span>
          <span class="drop-subtitle">or click to browse</span>
        </button>
        <div>
          <p class="privacy-note">${icon('lock')} Your PDFs stay on this device.</p>
          <p class="privacy-note offline-note" id="offline-note" role="status" hidden></p>
        </div>
      </aside>
      <section class="card reader" id="reader" aria-label="Document reader">
        <div class="document-bar">
          <span class="document-icon">${icon('file')}</span>
          <div class="document-info">
            <h2 id="document-title"></h2>
            <p id="document-meta"></p>
          </div>
          <div class="document-actions">
            <a class="button original" id="original" target="_blank" rel="noopener" hidden>
              <span>Original PDF</span> ${icon('upRight')}
            </a>
            <button class="button download" id="download" type="button">
              ${icon('download')} Download PDF
            </button>
          </div>
        </div>
        <progress class="page-progress" id="page-progress" value="1" max="3" aria-label="Reading progress"></progress>
        <div class="export-status" id="export-status" hidden>
          <span id="export-message" role="status"></span>
          <button class="text-button" type="button" id="cancel-export" hidden>Cancel download</button>
        </div>
        <article class="reading-paper" id="paper" aria-label="Page text">
          <div id="page-text" class="page-text"></div>
          <p id="page-status" class="page-status" role="status" hidden></p>
        </article>
        <nav class="pagination" aria-label="Page navigation">
          <button class="button page-arrow" type="button" id="previous" aria-label="Previous page">
            ${icon('left')} <span>Previous</span>
          </button>
          <div class="page-counter">
            <label for="page-number">Page</label>
            <input id="page-number" type="number" inputmode="numeric" min="1" max="3" value="1" />
            <span id="page-total">of 3</span>
          </div>
          <button class="button page-arrow" type="button" id="next" aria-label="Next page">
            <span>Next</span> ${icon('right')}
          </button>
        </nav>
      </section>
    </div>
  </main>
  <dialog class="password-dialog" id="password-dialog" aria-labelledby="password-heading">
    <form method="dialog">
      <h2 id="password-heading">Unlock PDF</h2>
      <p id="password-hint"></p>
      <label for="password">PDF password</label>
      <input id="password" type="password" autocomplete="off" required autofocus />
      <div class="dialog-actions">
        <button type="submit" value="cancel" formnovalidate class="button dialog-cancel">Cancel</button>
        <button type="submit" value="unlock" class="button primary">Unlock</button>
      </div>
    </form>
  </dialog>`;

function byId<T extends HTMLElement = HTMLElement>(id: string) {
  return document.getElementById(id) as T;
}

const defaults = { bold: 40, size: 23, theme: 'light' };
const preferenceKey = 'readflow-settings';
const themes = ['light', 'sepia', 'dark'];

function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(preferenceKey) ?? '{}');
    return {
      bold: Number.isInteger(saved.bold) && saved.bold >= 0 && saved.bold <= 80 ? saved.bold as number : defaults.bold,
      size: Number.isInteger(saved.size) && saved.size >= 15 && saved.size <= 37 ? saved.size as number : defaults.size,
      theme: themes.includes(saved.theme) ? saved.theme as string : defaults.theme,
    };
  } catch {
    return { ...defaults };
  }
}

let settings = loadSettings();
let documentTitle = sampleTitle;
let currentPage = 1;
let pageCount = samplePages.length;
let page: ReadingPage | undefined = samplePages[0];
let pdf: PdfSource | undefined;
let originalUrl: string | undefined;
let openRequest: AbortController | undefined;
let pageRequest: AbortController | undefined;
let exportRequest: AbortController | undefined;
const cachedPages = new Map<number, ReadingPage>();

const fileInput = byId<HTMLInputElement>('file');
const boldInput = byId<HTMLInputElement>('bold');
const smaller = byId<HTMLButtonElement>('smaller');
const larger = byId<HTMLButtonElement>('larger');
const previous = byId<HTMLButtonElement>('previous');
const next = byId<HTMLButtonElement>('next');
const pageNumber = byId<HTMLInputElement>('page-number');
const original = byId<HTMLAnchorElement>('original');
const download = byId<HTMLButtonElement>('download');
const pageProgress = byId<HTMLProgressElement>('page-progress');
const pageText = byId('page-text');
const pageStatus = byId<HTMLParagraphElement>('page-status');
const themeInputs = document.querySelectorAll<HTMLInputElement>('input[name="theme"]');

function updateSettings(save = true) {
  document.documentElement.dataset.theme = settings.theme;
  document.documentElement.style.setProperty('--reading-size', `${settings.size}px`);
  boldInput.value = String(settings.bold);
  boldInput.style.setProperty('--range-fill', `${settings.bold / Number(boldInput.max) * 100}%`);
  byId('bold-value').textContent = `${settings.bold}%`;
  byId('type-preview').replaceChildren(emphasizedText('Every word has a beginning.', settings.bold));
  byId('font-value').textContent = `${settings.size} px`;
  smaller.disabled = settings.size <= 15;
  larger.disabled = settings.size >= 37;
  for (const input of themeInputs) input.checked = input.value === settings.theme;
  renderText();

  if (save) {
    try { localStorage.setItem(preferenceKey, JSON.stringify(settings)); } catch { /* optional storage */ }
  }
}

function renderText() {
  const elements: HTMLElement[] = [];
  if (page?.heading) {
    const heading = document.createElement('h3');
    heading.textContent = page.heading;
    elements.push(heading);
  }
  for (const text of page?.paragraphs ?? []) {
    const paragraph = document.createElement('p');
    paragraph.dir = 'auto';
    paragraph.append(emphasizedText(text, settings.bold));
    elements.push(paragraph);
  }
  pageText.replaceChildren(...elements);
}

function updatePageChrome() {
  byId('document-title').textContent = documentTitle;
  byId('document-title').title = documentTitle;
  const numberOfPages = `${pageCount} ${pageCount === 1 ? 'page' : 'pages'}`;
  byId('document-meta').textContent = pdf
    ? numberOfPages + (page?.scanned && page.paragraphs.length ? ' · English OCR on this page' : '')
    : 'Sample document · ' + numberOfPages;
  pageNumber.max = String(pageCount);
  pageNumber.value = String(currentPage);
  pageNumber.style.setProperty('--page-digits', String(pageNumber.max.length));
  byId('page-total').textContent = `of ${pageCount}`;
  pageProgress.max = pageCount;
  pageProgress.value = currentPage;
  previous.disabled = currentPage <= 1;
  next.disabled = currentPage >= pageCount;
  original.hidden = !originalUrl;
  if (originalUrl) original.href = `${originalUrl}#page=${currentPage}`;
}

function showPageStatus(message = '', loading = false) {
  pageStatus.textContent = message;
  pageStatus.hidden = !message;
  pageStatus.classList.toggle('loading', loading);
  pageText.setAttribute('aria-busy', String(loading));
}

function cachePage(number: number, extracted: ReadingPage) {
  cachedPages.set(number, extracted);
  if (cachedPages.size > 30) cachedPages.delete(cachedPages.keys().next().value!);
}

async function goToPage(number: number) {
  pageRequest?.abort();
  const request = new AbortController();
  pageRequest = request;
  currentPage = number;
  page = pdf ? cachedPages.get(number) : samplePages[number - 1];
  updatePageChrome();
  renderText();
  showPageStatus(page?.paragraphs.length ? '' : page ? 'No readable text was found on this page. You can view the original PDF.' : 'Reading page…', !page);
  if (page || !pdf) return;

  try {
    const extracted = await pdf.readPage(number, request.signal, (message) => {
      if (!request.signal.aborted) showPageStatus(message, true);
    });
    if (request.signal.aborted) return;
    page = extracted;
    cachePage(number, extracted);
    updatePageChrome();
    renderText();
    showPageStatus(page.paragraphs.length ? '' : 'No readable text was found on this page. You can view the original PDF.');
  } catch (error) {
    if (!request.signal.aborted) {
      console.warn('Readflow could not extract this page.', error);
      showPageStatus('This page couldn’t be read. You can view the original PDF or try another page.');
    }
  }
}

function requestPassword(incorrect: boolean, signal: AbortSignal) {
  const dialog = byId<HTMLDialogElement>('password-dialog');
  const password = byId<HTMLInputElement>('password');
  return new Promise<string | null>((resolve) => {
    if (signal.aborted) {
      resolve(null);
      return;
    }
    byId('password-hint').textContent = incorrect
      ? 'That password didn’t unlock the PDF. Try again.'
      : 'Enter the password for this PDF.';
    dialog.returnValue = '';
    password.value = '';
    const cancel = () => dialog.close('cancel');
    signal.addEventListener('abort', cancel, { once: true });
    dialog.addEventListener('close', () => {
      signal.removeEventListener('abort', cancel);
      const value = dialog.returnValue === 'unlock' ? password.value : null;
      password.value = '';
      resolve(value);
    }, { once: true });
    dialog.showModal();
    password.focus();
  });
}

function showNotice(message = '') {
  byId('notice').hidden = !message;
  byId('notice-text').textContent = message;
}

function showExportStatus(message = '', running = false) {
  byId('export-status').hidden = !message;
  byId('export-message').textContent = message;
  byId('cancel-export').hidden = !running;
}

async function startDownload() {
  const request = new AbortController();
  const source = pdf;
  const title = documentTitle;
  const count = pageCount;
  const { bold, size } = settings;
  exportRequest = request;
  download.disabled = true;
  const progress = (message: string) => {
    if (!request.signal.aborted) showExportStatus(message, true);
  };
  progress('Preparing your PDF…');

  try {
    const { downloadPdf } = await import('./download');
    await downloadPdf({
      title, count, bold, size, progress,
      signal: request.signal,
      read: async (number) => {
        if (!source) return samplePages[number - 1];
        const cached = cachedPages.get(number);
        if (cached) return cached;
        const result = await source.readPage(number, request.signal, (message) => {
          progress(`Page ${number} of ${count} · ${message}`);
        });
        request.signal.throwIfAborted();
        cachePage(number, result);
        return result;
      },
      image: source && ((number) => source.pageImage(number, request.signal)),
    });
    if (!request.signal.aborted) showExportStatus('Your PDF download has started.');
  } catch (error) {
    if (!request.signal.aborted) {
      console.warn('Readflow could not create a downloadable PDF.', error);
      showExportStatus('This PDF couldn’t be downloaded. Try again or open the original.');
    }
  } finally {
    if (exportRequest === request) {
      exportRequest = undefined;
      download.disabled = false;
    }
  }
}

async function openFile(file?: File) {
  if (!file) return;
  openRequest?.abort();
  if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') {
    showNotice('Choose a PDF file to open.');
    return;
  }
  const request = new AbortController();
  openRequest = request;
  showNotice(`Opening ${file.name}…`);
  try {
    const { openPdf } = await import('./pdf');
    const source = await openPdf(file, request.signal, requestPassword);
    if (request.signal.aborted) { source.close(); return; }
    pageRequest?.abort();
    exportRequest?.abort();
    showExportStatus();
    pdf?.close();
    if (originalUrl) URL.revokeObjectURL(originalUrl);
    originalUrl = URL.createObjectURL(file);
    cachedPages.clear();
    pdf = source;
    documentTitle = file.name;
    pageCount = source.count;
    showNotice();
    void goToPage(1);
  } catch (error) {
    if (request.signal.aborted) return;
    showNotice(error instanceof Error && error.name === 'AbortError'
      ? ''
      : 'This PDF couldn’t be opened. It may be damaged or use an unsupported format.');
  } finally {
    if (openRequest === request) openRequest = undefined;
  }
}

function changePage(number: number) {
  if (number === currentPage && page) return;
  void goToPage(number);
  const reader = byId('reader');
  if (reader.getBoundingClientRect().top < 0) reader.scrollIntoView({ block: 'start' });
}

byId('open').addEventListener('click', () => fileInput.click());
download.addEventListener('click', () => { void startDownload(); });
byId('cancel-export').addEventListener('click', () => {
  exportRequest?.abort();
  showExportStatus('PDF download canceled.');
});
byId('drop-zone').addEventListener('click', () => fileInput.click());
byId('dismiss').addEventListener('click', () => showNotice());
fileInput.addEventListener('change', () => {
  const file = fileInput.files?.[0];
  fileInput.value = '';
  void openFile(file);
});

let dragDepth = 0;
window.addEventListener('dragenter', (event) => {
  if (!event.dataTransfer?.types.includes('Files')) return;
  event.preventDefault();
  dragDepth++;
  byId('drop-zone').classList.add('dragging');
});
window.addEventListener('dragover', (event) => {
  if (!event.dataTransfer?.types.includes('Files') && !dragDepth) return;
  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
});
window.addEventListener('dragleave', () => {
  dragDepth = Math.max(0, dragDepth - 1);
  if (!dragDepth) byId('drop-zone').classList.remove('dragging');
});
window.addEventListener('drop', (event) => {
  const file = event.dataTransfer?.files[0];
  if (!file && !dragDepth) return;
  event.preventDefault();
  dragDepth = 0;
  byId('drop-zone').classList.remove('dragging');
  void openFile(file);
});

boldInput.addEventListener('input', () => {
  settings.bold = boldInput.valueAsNumber;
  updateSettings();
});
smaller.addEventListener('click', () => { settings.size = Math.max(15, settings.size - 2); updateSettings(); });
larger.addEventListener('click', () => { settings.size = Math.min(37, settings.size + 2); updateSettings(); });
byId('reset').addEventListener('click', () => { settings = { ...defaults }; updateSettings(); });
for (const input of themeInputs) {
  input.addEventListener('change', () => { settings.theme = input.value; updateSettings(); });
}

previous.addEventListener('click', () => changePage(currentPage - 1));
next.addEventListener('click', () => changePage(currentPage + 1));
pageNumber.addEventListener('change', () => {
  const value = pageNumber.valueAsNumber;
  if (Number.isFinite(value)) changePage(Math.min(pageCount, Math.max(1, Math.trunc(value))));
  pageNumber.value = String(currentPage);
});
pageNumber.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') pageNumber.blur();
});

updateSettings(false);
updatePageChrome();

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const note = byId('offline-note');
  const show = (message: string) => {
    note.hidden = false;
    note.textContent = message;
  };
  show('Preparing offline access…');

  void navigator.serviceWorker.register(new URL('sw.js', document.baseURI)).then((registration) => {
    const installing = registration.installing;
    if (!registration.active && installing) {
      installing.addEventListener('statechange', () => {
        if (installing.state === 'redundant' && !registration.active) {
          show('Offline setup couldn’t finish. Reload while connected to retry.');
        }
      });
    }
    return navigator.serviceWorker.ready;
  }).then(() => show('Ready for offline use.')).catch(() => {
    show('Offline setup couldn’t finish. Reload while connected to retry.');
  });
}
