# Readflow

Read PDF text with an adjustable number of bold letters at the beginning of each word. Open a file or drop it into the reader, then use the reading settings to change the bolding, text size, or theme.

Choose **Download PDF** to save the entire document as a reflowed, white-page PDF with your current bold amount and text size. Pages without readable text retain an image of the original. Pages that need fonts outside the export font’s character set are rendered as images using your browser’s fonts.

Open the [hosted reader](https://tmishra224.github.io/readflow-pdf/) while connected and wait for **Ready for offline use**. After that, the same browser profile can open Readflow, read local PDFs, scan English pages, and export PDFs offline.

## Start the app

On Windows, double-click **Start Readflow.cmd**. The launcher requires Node.js 22.12 or later and opens Readflow in your browser.

To start it from a terminal, run these commands in this folder.

```sh
npm install
npm run dev
```

## PDF support

- Readflow reflows the text one page at a time. Use **Original PDF** for the original layout, tables, or figures.
- Pages without selectable text are scanned with English OCR. Its accuracy depends on scan quality.
- If the PDF requires a password, enter it when prompted.
- The app processes each PDF in your browser. It keeps your reading settings on this device.
