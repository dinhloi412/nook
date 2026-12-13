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
