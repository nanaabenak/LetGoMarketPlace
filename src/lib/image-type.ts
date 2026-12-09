/**
 * Detects allowed image formats from file signatures (magic bytes).
 * Client-provided MIME types and file extensions are never trusted.
 */

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

export function detectImageMime(buffer: Uint8Array): string | null {
  if (buffer.length < 12) return null;

  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }

  if (PNG_SIGNATURE.every((byte, index) => buffer[index] === byte)) {
    return "image/png";
  }

  const ascii = (start: number, end: number) =>
    String.fromCharCode(...buffer.slice(start, end));

  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") {
    return "image/webp";
  }

  return null;
}

export const IMAGE_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export function extensionForMime(mime: string): string | null {
  return IMAGE_EXTENSIONS[mime] ?? null;
}
