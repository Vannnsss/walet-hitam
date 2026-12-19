const MAX_RAW_BYTES = 2 * 1024 * 1024; // 2 MB
const TARGET_IMAGE_BYTES = 500 * 1024; // 500 KB
const MAX_DIMENSION = 1600;

export const ALLOWED_DOC_MIMES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
] as const;

/**
 * Validasi & kompresi gambar di sisi klien menggunakan native <canvas> (tanpa library eksternal).
 * File PDF dibiarkan utuh selama <= 2 MB.
 */
export async function prepareUploadFile(
  file: File,
  options: { allowPdf?: boolean } = { allowPdf: true },
): Promise<File> {
  const allowed: readonly string[] = options.allowPdf
    ? ALLOWED_DOC_MIMES
    : ["image/jpeg", "image/png", "image/webp"];

  if (!allowed.includes(file.type)) {
    throw new Error(
      options.allowPdf
        ? "Format file harus JPG, PNG, WebP, atau PDF."
        : "Format gambar harus JPG, PNG, atau WebP.",
    );
  }

  if (file.size > MAX_RAW_BYTES) {
    throw new Error("Ukuran file maksimal 2 MB sebelum kompresi.");
  }

  if (file.type === "application/pdf" || file.size <= TARGET_IMAGE_BYTES) {
    return file;
  }

  const img = await loadImage(file);
  const scale = Math.min(1, MAX_DIMENSION / Math.max(img.width, img.height));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return file;

  ctx.drawImage(img, 0, 0, width, height);

  let quality = 0.82;
  let blob = await canvasToBlob(canvas, "image/webp", quality);

  while (blob && blob.size > TARGET_IMAGE_BYTES && quality > 0.35) {
    quality -= 0.12;
    blob = await canvasToBlob(canvas, "image/webp", quality);
  }

  if (!blob || blob.size >= file.size) {
    return file;
  }

  const baseName = file.name.replace(/\.[^.]+$/, "");
  return new File([blob], `${baseName}.webp`, { type: "image/webp" });
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Gagal membaca file gambar."));
    };
    img.src = url;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}
