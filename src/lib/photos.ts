import { pb } from './api';
import type { PhotoRef } from '../features/inventory/data';
export const PHOTO_MAX_BYTES = 10 * 1024 * 1024;
export const PHOTO_ACCEPT = 'image/jpeg,image/png,image/webp';
export type PhotoCollection = 'nook_spools' | 'nook_products';
export function validatePhotoFile(file: File): string {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
    return 'Chọn ảnh JPG, PNG hoặc WebP. Nếu ảnh là HEIC, hãy xuất sang JPG trước.';
  if (file.size > PHOTO_MAX_BYTES) return 'Ảnh vượt quá 10 MB. Vui lòng chọn ảnh nhỏ hơn.';
  if (!file.size) return 'Tệp ảnh trống. Vui lòng chọn ảnh khác.';
  return '';
}
let cached: { owner: string; token: string; until: number } | null = null;
let pending: { owner: string; promise: Promise<string> } | null = null;
async function fileToken(force: boolean): Promise<string> {
  const owner = pb.authStore.record?.id;
  if (!owner || !pb.authStore.isValid) throw new Error('Đăng nhập lại để xem ảnh.');
  if (!force && cached?.owner === owner && cached.until > Date.now()) return cached.token;
  if (!force && pending?.owner === owner) return pending.promise;
  const promise = pb.files.getToken().then((token) => {
    if (pb.authStore.record?.id !== owner) throw new Error('Phiên đăng nhập đã thay đổi.');
    cached = { owner, token, until: Date.now() + 60000 };
    return token;
  });
  pending = { owner, promise };
  try {
    return await promise;
  } finally {
    if (pending?.promise === promise) pending = null;
  }
}
export async function protectedPhotoUrl(
  photo: PhotoRef,
  full = false,
  refresh = false,
  collection: PhotoCollection = 'nook_spools',
): Promise<string> {
  const token = await fileToken(refresh);
  return pb.files.getURL({ id: photo.recordId, collectionName: collection }, photo.fileName, {
    token,
    ...(!full ? { thumb: '800x600f' } : {}),
  });
}
export const PHOTO_MAX_EDGE = 2048;
const PHOTO_RESIZE_ABOVE = 1.5 * 1024 * 1024;
export function fitWithin(width: number, height: number, max: number) {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}
/**
 * Phone photos are 3–12 MB, which is slow to upload over a tunnel. Shrink them
 * in the browser to a web-friendly JPEG; on any failure the original is kept.
 */
export async function preparePhoto(file: File): Promise<File> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || !file.size) return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const { width, height } = fitWithin(bitmap.width, bitmap.height, PHOTO_MAX_EDGE);
    if (width === bitmap.width && file.size <= PHOTO_RESIZE_ABOVE) {
      bitmap.close();
      return file;
    }
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) {
      bitmap.close();
      return file;
    }
    context.fillStyle = '#fff';
    context.fillRect(0, 0, width, height);
    context.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.85));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', {
      type: 'image/jpeg',
      lastModified: file.lastModified,
    });
  } catch {
    return file;
  }
}
