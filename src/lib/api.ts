import PocketBase, { ClientResponseError, LocalAuthStore } from 'pocketbase';
import { isStore } from '../features/inventory/data';
import type { Store, PhotoChange } from '../features/inventory/data';
export type Snapshot = { revision: number; store: Store };
export interface PortalRepository {
  load(): Promise<Snapshot>;
  save(store: Store, revision: number, photo?: PhotoChange): Promise<Snapshot>;
}
export const pb = new PocketBase(
  import.meta.env.VITE_POCKETBASE_URL ||
    (typeof window !== 'undefined' ? window.location.origin : 'http://127.0.0.1:8090'),
  new LocalAuthStore('nook.auth.v1'),
);
pb.autoCancellation(false);
export function errorMessage(error: unknown): string {
  if (error instanceof ClientResponseError) {
    if (error.status === 409)
      return 'Dữ liệu đã thay đổi trên tab hoặc thiết bị khác. Đóng form và chọn Cập nhật dữ liệu trước khi lưu tiếp.';
    if (error.status === 401 || error.status === 403)
      return 'Phiên đăng nhập hết hạn hoặc không có quyền truy cập. Vui lòng đăng nhập lại.';
    if (error.status === 0 || error.status >= 500)
      return 'Chưa kết nối được máy chủ. Kiểm tra mạng hoặc backend rồi thử lại. Thay đổi chưa được lưu.';
    if (error.response?.data?.photo)
      return 'Không lưu được ảnh. Chọn JPG, PNG hoặc WebP tối đa 10 MB rồi thử lại.';
    return error.response?.message || 'Không thể lưu dữ liệu. Kiểm tra thông tin rồi thử lại.';
  }
  return error instanceof Error ? error.message : 'Có lỗi xảy ra. Vui lòng thử lại.';
}
function snapshot(value: Snapshot): Snapshot {
  if (!Number.isSafeInteger(value.revision) || value.revision < 0 || !isStore(value.store))
    throw new Error('Dữ liệu trả về không hợp lệ. Không ghi đè dữ liệu; hãy kiểm tra bản sao lưu.');
  return value;
}
export function requireUser(userId: string): void {
  if (!pb.authStore.isValid || pb.authStore.record?.id !== userId)
    throw new Error('Phiên đăng nhập đã thay đổi. Vui lòng đăng nhập lại.');
}
export function repositoryFor(userId: string): PortalRepository {
  return {
    async load() {
      requireUser(userId);
      return snapshot(await pb.send<Snapshot>('/api/nook/store', { method: 'GET' }));
    },
    async save(store, revision, photo) {
      requireUser(userId);
      if (photo) {
        const form = new FormData();
        form.append('store', JSON.stringify(store));
        form.append('revision', String(revision));
        form.append('photoSpoolId', photo.spoolId);
        if (photo.file) form.append('photo', photo.file);
        else form.append('removePhoto', 'true');
        return snapshot(await pb.send<Snapshot>('/api/nook/store', { method: 'PUT', body: form }));
      }
      return snapshot(
        await pb.send<Snapshot>('/api/nook/store', { method: 'PUT', body: { store, revision } }),
      );
    },
  };
}
