import { copyFileSync, cpSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const root = fileURLToPath(new URL('.', import.meta.url));
const installed = resolve(root, 'node_modules');
const assets = resolve(installed, '.readflow-assets');
const pdf = resolve(assets, 'pdf-support');
const ocr = resolve(assets, 'ocr-support');

mkdirSync(pdf, { recursive: true });
mkdirSync(ocr, { recursive: true });

for (const file of ['readflow.webmanifest', 'readflow-app-192.png', 'readflow-app-512.png']) {
  copyFileSync(resolve(root, file), resolve(assets, file));
}

for (const folder of ['cmaps', 'iccs', 'standard_fonts', 'wasm']) {
  cpSync(resolve(installed, 'pdfjs-dist', folder), resolve(pdf, folder), { recursive: true });
}
for (const [source, name] of [
  ['tesseract.js/dist/worker.min.js', 'worker.min.js'],
  ['tesseract.js-core/tesseract-core-lstm.wasm.js', 'tesseract-core-lstm.wasm.js'],
  ['@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', 'eng.traineddata.gz'],
]) {
  copyFileSync(resolve(installed, source), resolve(ocr, name));
}
copyFileSync(resolve(installed, 'pdfjs-dist/LICENSE'), resolve(pdf, 'LICENSE'));
copyFileSync(resolve(installed, 'tesseract.js-core/LICENSE'), resolve(ocr, 'LICENSE'));
copyFileSync(
  resolve(installed, 'tesseract.js/dist/worker.min.js.LICENSE.txt'),
  resolve(ocr, 'worker.min.js.LICENSE.txt'),
);

export default defineConfig({ base: './', publicDir: assets });
