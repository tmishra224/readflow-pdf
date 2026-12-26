import { getDocument, GlobalWorkerOptions, PasswordResponses } from 'pdfjs-dist';
import type { PDFDocumentProxy, PDFPageProxy, TextItem } from 'pdfjs-dist/types/src/display/api';
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { ReadingPage } from './reading';

GlobalWorkerOptions.workerSrc = pdfWorker;

const pdfAssets = new URL(import.meta.env.BASE_URL + 'pdf-support/', document.baseURI);
const ocrAssets = new URL(import.meta.env.BASE_URL + 'ocr-support/', document.baseURI);
const closed = Symbol('closed');
type Progress = (message: string) => void;
type PasswordPrompt = (incorrect: boolean, signal: AbortSignal) => Promise<string | null>;

export interface PdfSource {
  count: number;
  readPage(number: number, signal: AbortSignal, progress: Progress): Promise<ReadingPage>;
  pageImage(number: number, signal: AbortSignal): Promise<string>;
  close(): void;
}

export async function openPdf(file: File, signal: AbortSignal, prompt: PasswordPrompt): Promise<PdfSource> {
  const data = await file.arrayBuffer();
  signal.throwIfAborted();
  const task = getDocument({
    data,
    cMapUrl: new URL('cmaps/', pdfAssets).href,
    iccUrl: new URL('iccs/', pdfAssets).href,
    standardFontDataUrl: new URL('standard_fonts/', pdfAssets).href,
    wasmUrl: new URL('wasm/', pdfAssets).href,
    enableXfa: true,
  });
  const destroy = () => { void task.destroy().catch(() => {}); };
  const abort = () => destroy();
  signal.addEventListener('abort', abort, { once: true });

  let canceled = false;
  task.onPassword = (update: (password: string | Error) => void, reason: number) => {
    void prompt(reason === PasswordResponses.INCORRECT_PASSWORD, signal).then((password) => {
      if (signal.aborted) return;
      if (password === null) {
        canceled = true;
        update(new Error('Password entry canceled.'));
      } else {
        update(password);
      }
    });
  };

  try {
    const pdf = await task.promise;
    signal.throwIfAborted();
    return {
      count: pdf.numPages,
      readPage: (number, pageSignal, progress) => readPage(pdf, number, pageSignal, progress),
      pageImage: async (number, pageSignal) => {
        const page = await pdf.getPage(number);
        const canvas = document.createElement('canvas');
        try {
          await renderToCanvas(page, canvas, 2, 1800, pageSignal);
          return canvas.toDataURL('image/jpeg', 0.9);
        } finally {
          canvas.width = canvas.height = 0;
          page.cleanup();
        }
      },
      close: destroy,
    };
  } catch (error) {
    destroy();
    if (canceled) throw new DOMException('Password entry canceled.', 'AbortError');
    throw error;
  } finally {
    signal.removeEventListener('abort', abort);
  }
}

type Line = { text: string; x: number; y: number; size: number };
const cjk = '\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}';
const endsWithCjk = new RegExp(`[${cjk}]$`, 'u');
const startsWithCjk = new RegExp(`^[${cjk}]`, 'u');

function joinLines(first: string, second: string): string {
  if (first.endsWith('\u00ad')) return first.slice(0, -1) + second;
  if (/\p{Letter}-$/u.test(first) && /^\p{Lowercase_Letter}/u.test(second)) return first + second;
  if (endsWithCjk.test(first) && startsWithCjk.test(second)) return first + second;
  return first + ' ' + second;
}

function extractParagraphs(items: (TextItem | object)[]): string[] {
  const lines: Line[] = [];
  let line: Line | undefined;
  let last: TextItem | undefined;

  function finishLine() {
    if (line?.text.trim()) lines.push({ ...line, text: line.text.trim() });
    line = undefined;
    last = undefined;
  }

  for (const item of items) {
    if (!('str' in item)) continue;
    const text = item as TextItem;
    const [a, b, , , x, y] = text.transform;
    const size = Math.max(1, text.height, Math.hypot(a, b));
    if (line && Math.abs(y - line.y) > Math.max(size, line.size) * 0.55) finishLine();

    if (!line && text.str.trim()) line = { text: '', x, y, size };
    if (line) {
      if (text.str && last && last.dir === 'ltr' && text.dir === 'ltr') {
        const gap = x - last.transform[4] - last.width;
        if (gap > size * 0.18 && !/\s$/.test(line.text) && !/^\s/.test(text.str)) line.text += ' ';
      }
      line.text += text.str;
      line.size = Math.max(size, line.size);
      last = text;
    }
    if (text.hasEOL) finishLine();
  }
  finishLine();

  const paragraphs: string[] = [];
  let paragraph = '';
  let previous: Line | undefined;
  for (const current of lines) {
    const isNewBlock = previous && (
      Math.abs(previous.y - current.y) > 1.6 * Math.max(previous.size, current.size) ||
      Math.abs(current.x - previous.x) > 4 * current.size ||
      Math.abs(current.size - previous.size) > 0.28 * previous.size ||
      /^\s*(?:[•▪◦]|\d{1,3}[.)])\s/.test(current.text)
    );
    if (isNewBlock && paragraph) {
      paragraphs.push(paragraph);
      paragraph = '';
    }
    paragraph = paragraph ? joinLines(paragraph, current.text) : current.text;
    previous = current;
  }
  if (paragraph) paragraphs.push(paragraph);
  return paragraphs;
}

async function readPage(pdf: PDFDocumentProxy, number: number, signal: AbortSignal, progress: Progress) {
  const page = await pdf.getPage(number);
  signal.throwIfAborted();
  try {
    const content = await page.getTextContent();
    signal.throwIfAborted();
    const paragraphs = extractParagraphs(content.items);
    if (paragraphs.some((paragraph) => /[\p{Letter}\p{Number}]/u.test(paragraph))) return { paragraphs };

    progress('Scanning page for English text…');
    const scanned = await recognizePage(page, signal, progress);
    return { paragraphs: scanned.length ? scanned : paragraphs, scanned: true };
  } finally {
    page.cleanup();
  }
}

async function renderToCanvas(
  page: PDFPageProxy, canvas: HTMLCanvasElement, maxScale: number, maxSide: number, signal: AbortSignal,
) {
  signal.throwIfAborted();
  const original = page.getViewport({ scale: 1 });
  const scale = Math.min(maxScale, maxSide / Math.max(original.width, original.height));
  const viewport = page.getViewport({ scale });
  canvas.width = Math.max(1, Math.ceil(viewport.width));
  canvas.height = Math.max(1, Math.ceil(viewport.height));

  const render = page.render({ canvas, viewport, background: '#ffffff', annotationMode: 0 });
  const cancelRender = () => render.cancel();
  signal.addEventListener('abort', cancelRender, { once: true });
  try {
    await render.promise;
    signal.throwIfAborted();
  } finally {
    signal.removeEventListener('abort', cancelRender);
  }
}

async function recognizePage(page: PDFPageProxy, signal: AbortSignal, progress: Progress): Promise<string[]> {
  const canvas = document.createElement('canvas');
  try {
    await renderToCanvas(page, canvas, 3, 2800, signal);
    signal.throwIfAborted();
    const { default: { createWorker } } = await import('tesseract.js/dist/tesseract.esm.min.js');
    const worker = await createWorker('eng', 1, {
      workerPath: new URL('worker.min.js', ocrAssets).href,
      corePath: new URL('tesseract-core-lstm.wasm.js', ocrAssets).href,
      langPath: ocrAssets.href,
      workerBlobURL: false,
      logger: ({ status, progress: amount }) => {
        if (!signal.aborted && status === 'recognizing text') {
          progress(`Recognizing text… ${Math.round(amount * 100)}%`);
        }
      },
    });

    let cancelRecognition: () => void = () => {};
    try {
      signal.throwIfAborted();
      const cancellation = new Promise<typeof closed>((resolve) => {
        cancelRecognition = () => resolve(closed);
        signal.addEventListener('abort', cancelRecognition, { once: true });
      });
      const result = await Promise.race([worker.recognize(canvas), cancellation]);
      signal.throwIfAborted();
      if (result === closed) return [];
      return result.data.text.split(/\n\s*\n/).map((block) => {
        return block.split('\n').map((line) => line.trim()).filter(Boolean).reduce((joined, line) => {
          return joined ? joinLines(joined, line) : line;
        }, '');
      }).filter(Boolean);
    } finally {
      signal.removeEventListener('abort', cancelRecognition);
      await worker.terminate();
    }
  } finally {
    canvas.width = canvas.height = 0;
  }
}
