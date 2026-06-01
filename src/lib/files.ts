import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

export const allowedImageTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const maxPixels = 4096 * 4096;

export function parseImageSize(size: string | undefined) {
  const [rawWidth, rawHeight] = (size || "1024x1024").split("x");
  const width = Number.parseInt(rawWidth, 10) || 1024;
  const height = Number.parseInt(rawHeight, 10) || width;

  return {
    width: Math.min(Math.max(width, 256), 2048),
    height: Math.min(Math.max(height, 256), 2048),
  };
}

function storageRoot() {
  return path.join(process.cwd(), "public", "storage");
}

export function publicStoragePath(kind: "assets" | "thumbs", id: string) {
  return `/storage/${kind}/${id}.webp`;
}

export function publicVideoPath(id: string, extension = "mp4") {
  return `/storage/videos/${id}.${extension}`;
}

export function absolutePublicPath(publicPath: string) {
  return path.join(process.cwd(), "public", publicPath.replace(/^\/+/, ""));
}

export async function readPublicAsset(publicPath: string) {
  return readFile(absolutePublicPath(publicPath));
}

export function sanitizeFileName(name: string) {
  return name
    .replace(/\.[^.]+$/, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export async function saveImageVariants(buffer: Buffer, id: string) {
  const assetDir = path.join(storageRoot(), "assets");
  const thumbDir = path.join(storageRoot(), "thumbs");
  await Promise.all([
    mkdir(assetDir, { recursive: true }),
    mkdir(thumbDir, { recursive: true }),
  ]);

  const normalized = await sharp(buffer, { limitInputPixels: maxPixels })
    .rotate()
    .resize({
      width: 2048,
      height: 2048,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: 92 })
    .toBuffer();

  const metadata = await sharp(normalized).metadata();
  const thumb = await sharp(normalized)
    .resize({ width: 360, height: 360, fit: "inside" })
    .webp({ quality: 82 })
    .toBuffer();

  const assetPath = path.join(assetDir, `${id}.webp`);
  const thumbPath = path.join(thumbDir, `${id}.webp`);
  await Promise.all([writeFile(assetPath, normalized), writeFile(thumbPath, thumb)]);

  return {
    path: publicStoragePath("assets", id),
    thumbPath: publicStoragePath("thumbs", id),
    mime: "image/webp",
    width: metadata.width ?? 1024,
    height: metadata.height ?? 1024,
    size: normalized.length,
  };
}

function extensionForMime(mime: string) {
  if (mime.includes("webm")) {
    return "webm";
  }
  if (mime.includes("quicktime")) {
    return "mov";
  }
  return "mp4";
}

export async function saveVideoFile(options: {
  buffer: Buffer;
  id: string;
  mime: string;
  prompt: string;
  model: string;
  size?: string;
}) {
  const videoDir = path.join(storageRoot(), "videos");
  const thumbDir = path.join(storageRoot(), "thumbs");
  await Promise.all([
    mkdir(videoDir, { recursive: true }),
    mkdir(thumbDir, { recursive: true }),
  ]);

  const extension = extensionForMime(options.mime);
  const videoPath = path.join(videoDir, `${options.id}.${extension}`);
  await writeFile(videoPath, options.buffer);

  const poster = await renderPlaceholderImage({
    prompt: `Video preview: ${options.prompt}`,
    model: options.model,
    size: options.size || "1024x576",
    index: 0,
  });
  const thumb = await sharp(poster)
    .resize({ width: 480, height: 270, fit: "inside" })
    .webp({ quality: 82 })
    .toBuffer();
  await writeFile(path.join(thumbDir, `${options.id}.webp`), thumb);

  return {
    path: publicVideoPath(options.id, extension),
    thumbPath: publicStoragePath("thumbs", options.id),
    mime: options.mime || "video/mp4",
    width: 1024,
    height: 576,
    size: options.buffer.length,
  };
}

export async function saveVideoPointer(options: {
  id: string;
  url: string;
  prompt: string;
  model: string;
  mime?: string;
  size?: string;
}) {
  const thumbDir = path.join(storageRoot(), "thumbs");
  await mkdir(thumbDir, { recursive: true });

  const poster = await renderPlaceholderImage({
    prompt: `Video preview: ${options.prompt}`,
    model: options.model,
    size: options.size || "1024x576",
    index: 0,
  });
  const thumb = await sharp(poster)
    .resize({ width: 480, height: 270, fit: "inside" })
    .webp({ quality: 82 })
    .toBuffer();
  await writeFile(path.join(thumbDir, `${options.id}.webp`), thumb);

  return {
    path: options.url,
    thumbPath: publicStoragePath("thumbs", options.id),
    mime: options.mime || "video/mp4",
    width: 1024,
    height: 576,
    size: 0,
  };
}

function escapeXml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function wrapText(text: string, maxChars: number, maxLines: number) {
  const normalized = text.replace(/\s+/g, " ").trim();
  const lines: string[] = [];
  let rest = normalized || "No prompt yet";

  while (rest && lines.length < maxLines) {
    lines.push(rest.slice(0, maxChars));
    rest = rest.slice(maxChars).trim();
  }

  return lines;
}

export async function renderPlaceholderImage(options: {
  prompt: string;
  model: string;
  size: string;
  index: number;
}) {
  const { width, height } = parseImageSize(options.size);
  const lines = wrapText(options.prompt, 34, 7);
  const lineSvg = lines
    .map(
      (line, index) =>
        `<text x="72" y="${220 + index * 46}" class="body">${escapeXml(line)}</text>`,
    )
    .join("");

  const svg = `
  <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#f8fafc"/>
        <stop offset="0.55" stop-color="#eef2ff"/>
        <stop offset="1" stop-color="#ecfdf5"/>
      </linearGradient>
      <filter id="grain">
        <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" stitchTiles="stitch"/>
        <feColorMatrix type="saturate" values="0"/>
        <feComponentTransfer>
          <feFuncA type="table" tableValues="0 0.08"/>
        </feComponentTransfer>
      </filter>
    </defs>
    <style>
      .eyebrow { fill: #0f766e; font: 700 24px Arial, sans-serif; letter-spacing: 0; }
      .title { fill: #111827; font: 700 54px Arial, sans-serif; letter-spacing: 0; }
      .body { fill: #334155; font: 500 31px Arial, sans-serif; letter-spacing: 0; }
      .meta { fill: #64748b; font: 600 23px Arial, sans-serif; letter-spacing: 0; }
    </style>
    <rect width="100%" height="100%" fill="url(#bg)"/>
    <rect width="100%" height="100%" filter="url(#grain)" opacity="0.38"/>
    <rect x="48" y="48" width="${width - 96}" height="${height - 96}" rx="28" fill="rgba(255,255,255,0.74)" stroke="#cbd5e1"/>
    <text x="72" y="118" class="eyebrow">LOCAL MOCK RESULT ${options.index + 1}</text>
    <text x="72" y="178" class="title">Image Flow Studio</text>
    ${lineSvg}
    <text x="72" y="${height - 108}" class="meta">model: ${escapeXml(options.model)}</text>
    <text x="72" y="${height - 68}" class="meta">size: ${escapeXml(options.size)} · generated without API key</text>
  </svg>`;

  return sharp(Buffer.from(svg)).png().toBuffer();
}
