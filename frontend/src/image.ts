/**
 * Turns a phone photo or a LESCO web-bill PDF into a JPEG for upload: max 2000 px on the long side, 85% quality.
 * Keeps uploads fast on mobile data and well under Bedrock's 3.75 MB image limit.
 */
export async function preparePhoto(file: Blob, maxSide = 2000): Promise<Blob> {
  const source = file.type === "application/pdf" ? await renderPdfFirstPage(file) : await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(source.width, source.height));
  const width = Math.round(source.width * scale);
  const height = Math.round(source.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not read the file.");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(source, 0, 0, width, height);
  if ("close" in source) source.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
  if (!blob) throw new Error("Could not prepare the file.");
  return blob;
}

/** Renders page 1 of a PDF (LESCO web bills are one page) at about 2000 px tall. */
async function renderPdfFirstPage(file: Blob): Promise<HTMLCanvasElement> {
  const [pdfjs, worker] = await Promise.all([import("pdfjs-dist"), import("pdfjs-dist/build/pdf.worker.min.mjs?url")]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  try {
    const page = await doc.getPage(1);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: 2000 / Math.max(base.width, base.height) });
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    await page.render({ canvas, viewport }).promise;
    return canvas;
  } finally {
    await doc.destroy();
  }
}
