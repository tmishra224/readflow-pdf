declare module 'tesseract.js/dist/tesseract.esm.min.js' {
  import Tesseract from 'tesseract.js';
  export default Tesseract;
}

declare module 'pdfmake/build/standard-fonts/Times' {
  import type { TFontContainer } from 'pdfmake/interfaces';
  const times: TFontContainer;
  export default times;
}
