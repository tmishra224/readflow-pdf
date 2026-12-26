import { createHash } from 'node:crypto';
import { copyFileSync, cpSync, mkdirSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { resolve, sep } from 'node:path';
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

const offlineAssets = {
  name: 'readflow-offline-assets',
  apply: 'build',
  enforce: 'post',
  generateBundle(_options, bundle) {
    const worker = readFileSync(resolve(root, 'offline-worker.js'), 'utf8');
    const version = createHash('sha256').update(worker);
    const buildFiles = Object.keys(bundle).sort();
    for (const name of buildFiles) {
      const output = bundle[name];
      version.update(name).update(output.type === 'chunk' ? output.code : output.source);
    }

    const publicFiles = readdirSync(assets, { recursive: true })
      .filter((file) => statSync(resolve(assets, file)).isFile()).sort();
    for (const file of publicFiles) {
      const urlPath = file.split(sep).join('/');
      buildFiles.push(urlPath);
      version.update(urlPath).update(readFileSync(resolve(assets, file)));
    }

    this.emitFile({
      type: 'asset',
      fileName: 'sw.js',
      source: `const buildVersion = ${JSON.stringify(version.digest('hex'))};\n` +
        `const buildFiles = ${JSON.stringify(buildFiles)};\n` + worker,
    });
  },
};

export default defineConfig({ base: './', publicDir: assets, plugins: [offlineAssets] });
