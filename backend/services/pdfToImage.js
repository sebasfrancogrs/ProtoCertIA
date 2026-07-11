// Convierte un PDF (buffer) a imágenes PNG en base64, una por página.
// Usa pdf-to-img (pdf.js + @napi-rs/canvas), sin dependencias del sistema.

async function pdfToImages(pdfBuffer, { maxPages = 3, scale = 2.0 } = {}) {
  const { pdf } = await import('pdf-to-img');
  const document = await pdf(pdfBuffer, { scale });

  const images = [];
  let count = 0;
  for await (const pageImage of document) {
    images.push(pageImage.toString('base64'));
    count++;
    if (count >= maxPages) break;
  }
  return images; // array de PNG base64
}

module.exports = { pdfToImages };
