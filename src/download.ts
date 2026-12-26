import pdfMake from 'pdfmake/build/pdfmake';
import times from 'pdfmake/build/standard-fonts/Times';
import type { Content, TDocumentDefinitions } from 'pdfmake/interfaces';
import { emphasizedText, emphasisRuns, type ReadingPage } from './reading';

pdfMake.addFontContainer(times);

const margin = 42;
const pageWidth = 595.28;
const pageHeight = 841.89;
const contentWidth = pageWidth - margin * 2;
const contentHeight = pageHeight - margin * 2;
const bodyColor = '#292637';
const lineHeight = 1.5;

// The standard PDF Times fonts use WinAnsi. Use the browser's fonts for other characters.
const specialCharacters = /[^\n\r\t\x20-\x7e\u00a0-\u00ffŒœŠšŸŽžƒˆ˜‐‑–—‘’‚“”„†‡•…‰‹›\u202f€™]/u;

type DownloadOptions = {
  title: string;
  bold: number;
  size: number;
  count: number;
  signal: AbortSignal;
  read: (page: number) => Promise<ReadingPage>;
  image?: (page: number) => Promise<string>;
  progress: (message: string) => void;
};

export async function downloadPdf(options: DownloadOptions) {
  const { title, bold, size, count, signal, read, image, progress } = options;
  const content: Content[] = [];
  for (let number = 1; number <= count; number++) {
    signal.throwIfAborted();
    progress(`Preparing page ${number} of ${count}…`);
    const page = await read(number);
    signal.throwIfAborted();
    const newPage = content.length ? { pageBreak: 'before' as const } : {};
    const heading = page.heading?.normalize('NFC');
    const paragraphs = page.paragraphs.map((text) => text.normalize('NFC'));

    if (!paragraphs.length && !heading && image) {
      content.push({ ...newPage, image: await image(number), fit: [contentWidth, contentHeight - 2] });
    } else if ([heading ?? '', ...paragraphs].some((text) => specialCharacters.test(text))) {
      const sheets = await captureText({ heading, paragraphs }, bold, size, signal);
      sheets.forEach((sheet, index) => content.push({
        ...(index === 0 ? newPage : { pageBreak: 'before' }),
        image: sheet.image,
        width: contentWidth,
        height: sheet.height,
      }));
    } else {
      const stack: Content[] = paragraphs.map((text) => ({
        text: [...emphasisRuns(text, bold)],
        margin: [0, 0, 0, 9],
      }));
      if (heading) {
        stack.unshift({ text: heading, bold: true, fontSize: size * 1.25, margin: [0, 0, 0, 13] });
      }
      content.push({ ...newPage, stack });
    }
  }

  signal.throwIfAborted();
  progress('Creating your PDF…');
  // Let the browser announce progress before generating the document.
  await new Promise((resolve) => setTimeout(resolve, 0));
  signal.throwIfAborted();
  const filename = title.replace(/\.pdf$/i, '') + ' - Readflow.pdf';
  const definition: TDocumentDefinitions = {
    info: { title: filename.slice(0, -4), creator: 'Readflow' },
    pageSize: { width: pageWidth, height: pageHeight },
    pageMargins: [margin, margin, margin, margin],
    defaultStyle: {
      font: 'Times',
      fontSize: size * 0.75,
      color: bodyColor,
      lineHeight,
      lineHeightMode: 'css',
    },
    content,
    footer: (page, total) => ({
      text: `${page} / ${total}`,
      alignment: 'center',
      fontSize: 9,
      color: '#68657a',
      margin: [0, 13, 0, 0],
    }),
  };
  const blob = await pdfMake.createPdf(definition).getBlob();
  signal.throwIfAborted();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

async function captureText(page: ReadingPage, bold: number, size: number, signal: AbortSignal) {
  const pixelsPerPoint = 4 / 3;
  const width = contentWidth * pixelsPerPoint;
  const sheetHeight = (contentHeight - 2) * pixelsPerPoint;
  const stage = document.createElement('div');
  stage.setAttribute('aria-hidden', 'true');
  stage.style.cssText = 'position: fixed; inset: 0 auto auto -10000px; pointer-events: none;';
  const body = document.createElement('div');
  body.style.cssText = `display: flow-root; width: ${width}px; color: ${bodyColor}; overflow-wrap: anywhere;
    font: ${size}px/${lineHeight} Georgia, "Times New Roman", serif; font-synthesis: weight;`;

  if (page.heading) {
    const heading = document.createElement('h3');
    heading.style.cssText = `margin: 0 0 17px; font-size: ${size * 5 / 3}px;`;
    heading.textContent = page.heading;
    body.append(heading);
  }
  for (const text of page.paragraphs) {
    const paragraph = document.createElement('p');
    paragraph.dir = 'auto';
    paragraph.style.margin = '0 0 12px';
    paragraph.append(emphasizedText(text, bold));
    for (const strong of paragraph.querySelectorAll('strong')) strong.style.fontWeight = '700';
    body.append(paragraph);
  }

  stage.append(body);
  document.body.append(stage);
  try {
    const { top, height } = body.getBoundingClientRect();
    const range = document.createRange();
    const textNodes = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
    const rects: DOMRect[] = [];
    while (textNodes.nextNode()) {
      range.selectNodeContents(textNodes.currentNode);
      rects.push(...range.getClientRects());
    }
    const lines: { top: number; bottom: number }[] = [];
    // Rectangles from different fonts on the same line can have different heights.
    for (const rect of rects.sort((a, b) => a.top - b.top)) {
      const line = lines.at(-1);
      if (line && rect.top - top < line.bottom) {
        line.bottom = Math.max(rect.bottom - top, line.bottom);
      } else {
        lines.push({ top: rect.top - top, bottom: rect.bottom - top });
      }
    }
    const boundaries = lines.map((line, index) => {
      const next = lines[index + 1];
      return next ? (line.bottom + next.top) / 2 : height;
    });
    const breaks = [0];
    let from = 0;
    while (from + sheetHeight < height) {
      const limit = from + sheetHeight;
      const lastLine = boundaries.findLast((end) => end > from && end <= limit);
      from = lastLine ?? limit;
      breaks.push(from);
    }
    breaks.push(height);

    const sheets: { image: string; height: number }[] = [];
    for (let index = 1; index < breaks.length; index++) {
      signal.throwIfAborted();
      const start = breaks[index - 1];
      const height = breaks[index] - start;
      body.style.transform = `translateY(${-start}px)`;
      const markup = new XMLSerializer().serializeToString(body);
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"
        viewBox="0 0 ${width} ${height}"><foreignObject width="100%" height="100%">
        ${markup}</foreignObject></svg>`;
      const image = new Image();
      image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      await image.decode();
      signal.throwIfAborted();

      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(width * 2);
      canvas.height = Math.ceil(height * 2);
      try {
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Could not create the PDF page image.');
        context.fillStyle = '#fff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        sheets.push({ image: canvas.toDataURL('image/png'), height: height / pixelsPerPoint });
      } finally {
        canvas.width = canvas.height = 0;
      }
    }
    return sheets;
  } finally {
    stage.remove();
  }
}
