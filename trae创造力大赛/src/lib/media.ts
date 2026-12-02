/**
 * 媒体文件安全工具。所有来自用户的媒体输入都必须先过 validateMediaFile。
 *
 * 校验：
 * - MIME 必须是 image/jpeg | image/png | image/webp
 * - 文件扩展名与 MIME 一致
 * - 大小 ≤ 10MB
 * - 文件头魔数匹配（防伪装）
 *
 * processImage：Canvas 重编码（去 EXIF/GPS）→ 缩略图 → SHA-256。
 */

import { computeSha256Bytes } from "./hash";

const MAX_MEDIA_BYTES = 10 * 1024 * 1024;
const THUMB_MAX_WIDTH = 320;
const ENCODE_QUALITY = 0.85;

// 每个 MIME 的合法扩展名 + 魔数（前若干字节）
const MIME_SIGNATURES: Record<string, { exts: string[]; magic: number[][] }> = {
  "image/jpeg": {
    exts: ["jpg", "jpeg", "jpe"],
    magic: [
      [0xff, 0xd8, 0xff] // JPEG SOI marker
    ]
  },
  "image/png": {
    exts: ["png"],
    magic: [
      [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] // PNG signature
    ]
  },
  "image/webp": {
    exts: ["webp"],
    magic: [
      [0x52, 0x49, 0x46, 0x46] // "RIFF" (WEP 从第 8 字节开始)
    ]
  }
};

export class MediaValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MediaValidationError";
  }
}

/** 校验图片文件，通过后返回规范化信息。 */
export async function validateMediaFile(file: File): Promise<{
  mimeType: string;
  fileName: string;
  size: number;
  ext: string;
}> {
  const allowedMimes = Object.keys(MIME_SIGNATURES);
  if (!allowedMimes.includes(file.type)) {
    throw new MediaValidationError(
      `不支持的图片类型：${file.type || "(未知)"}。仅支持 ${allowedMimes.join(" / ")}`
    );
  }
  if (file.size > MAX_MEDIA_BYTES) {
    throw new MediaValidationError(
      `图片过大：${(file.size / 1024 / 1024).toFixed(1)} MB，上限 ${MAX_MEDIA_BYTES / 1024 / 1024} MB`
    );
  }

  // 扩展名一致性
  const ext = (file.name.split(".").pop() ?? "").toLowerCase();
  const expectedExts = MIME_SIGNATURES[file.type].exts;
  if (ext && !expectedExts.includes(ext)) {
    throw new MediaValidationError(
      `文件扩展名 ${ext} 与 MIME ${file.type} 不匹配（期望 ${expectedExts.join(" / ")}）`
    );
  }

  // 文件头魔数校验
  const header = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const signatures = MIME_SIGNATURES[file.type].magic;
  const ok = signatures.some((sig) => sig.every((byte, i) => header[i] === byte));
  if (!ok) {
    throw new MediaValidationError("文件头与声明的 MIME 不匹配，可能被伪装");
  }

  return {
    mimeType: file.type,
    fileName: file.name,
    size: file.size,
    ext
  };
}

// ---- 图片处理：Canvas 重编码（去 EXIF/GPS）+ 缩略图 --------------------------

export interface ProcessedImage {
  sha256: string;
  /** 重编码后的 Blob（已去除 EXIF/GPS 元数据） */
  blob: Blob;
  /** 320px 缩略图 data URI（用于列表展示） */
  thumbnailDataUri: string;
  width: number;
  height: number;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  fileName: string;
  size: number;
}

/** 读取文件为 HTMLImageElement。 */
function loadImage(file: File | Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new MediaValidationError("图片解码失败，文件可能已损坏"));
    };
    img.src = url;
  });
}

/** Canvas 重编码：绘制到画布再导出，剥离所有元数据（EXIF/GPS）。 */
function reencode(
  img: HTMLImageElement,
  mimeType: string
): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new MediaValidationError("浏览器不支持 Canvas 2D");
  ctx.drawImage(img, 0, 0);
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new MediaValidationError("图片重编码失败"))),
      mimeType,
      ENCODE_QUALITY
    );
  });
}

/** 生成缩略图 data URI（最大宽度 320px，等比缩放）。 */
function makeThumbnail(img: HTMLImageElement, mimeType: string): string {
  const scale = Math.min(1, THUMB_MAX_WIDTH / img.naturalWidth);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.naturalWidth * scale);
  canvas.height = Math.round(img.naturalHeight * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL(mimeType, ENCODE_QUALITY);
}

/**
 * 完整图片处理管道：校验 → 解码 → Canvas 重编码（去 EXIF/GPS）→ 缩略图 → SHA-256。
 * 原始文件不保留，只保留重编码后的安全版本。
 */
export async function processImage(file: File): Promise<ProcessedImage> {
  const meta = await validateMediaFile(file);
  const img = await loadImage(file);
  const blob = await reencode(img, meta.mimeType);
  const thumbnailDataUri = makeThumbnail(img, meta.mimeType);
  const buffer = await blob.arrayBuffer();
  const sha256 = await computeSha256Bytes(buffer);
  return {
    sha256,
    blob,
    thumbnailDataUri,
    width: img.naturalWidth,
    height: img.naturalHeight,
    mimeType: meta.mimeType as ProcessedImage["mimeType"],
    fileName: meta.fileName,
    size: blob.size
  };
}
