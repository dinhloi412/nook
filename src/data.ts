export type PhotoRef = { recordId: string; fileName: string };
export type PhotoChange = { spoolId: string; file: File | null };
export type Spool = { photo?: PhotoRef | null; id: string; name: string; brand: string; material: string; color: string; colorName: string; weight: number; remaining: number; price: number; location: string; notes: string; createdAt: string };
export type Activity = { id: string; text: string; at: string };
export type Store = { version: 1; name: string; spools: Spool[]; activities: Activity[]; demo: boolean };
export const STORAGE_KEY = 'nook.portal.v1';
export const currency = (value: number) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(value);
export const seed: Store = { version: 1, name: 'bạn', demo: true, activities: [], spools: [
  { id: 'sample-1', name: 'Matte Ivory', brand: 'Bambu Lab', material: 'PLA', color: '#ddd9ca', colorName: 'Trắng ngà', weight: 1000, remaining: 820, price: 420000, location: 'Kệ A · Hộp 01', notes: 'Giữ kín cùng gói hút ẩm.', createdAt: '2026-12-01' },
  { id: 'sample-2', name: 'Forest Green', brand: 'eSUN', material: 'PLA+', color: '#447563', colorName: 'Xanh rừng', weight: 1000, remaining: 640, price: 310000, location: 'Kệ A · Hộp 02', notes: '', createdAt: '2026-12-01' },
  { id: 'sample-3', name: 'Burnt Orange', brand: 'Polymaker', material: 'PETG', color: '#ca7049', colorName: 'Cam đất', weight: 1000, remaining: 160, price: 380000, location: 'Kệ B · Hộp 01', notes: '', createdAt: '2026-12-01' },
  { id: 'sample-4', name: 'Space Black', brand: 'SUNLU', material: 'ABS', color: '#303839', colorName: 'Đen', weight: 1000, remaining: 950, price: 260000, location: 'Kệ B · Hộp 02', notes: '', createdAt: '2026-12-01' },
] };
export function isStore(value: unknown): value is Store {
  if (!value || typeof value !== 'object') return false;
  const v = value as Store;
  return v.version === 1 && typeof v.name === 'string' && typeof v.demo === 'boolean' && Array.isArray(v.activities) && v.activities.every(a => a && typeof a === 'object' && typeof a.id === 'string' && typeof a.text === 'string' && typeof a.at === 'string') && Array.isArray(v.spools) && v.spools.every(s => s && typeof s === 'object' && typeof s.id === 'string' && ['name','brand','material','colorName','location','notes','createdAt'].every(k => typeof s[k as keyof Spool] === 'string') && /^#[0-9a-f]{6}$/i.test(s.color) && Number.isFinite(s.weight) && s.weight > 0 && Number.isFinite(s.remaining) && s.remaining >= 0 && s.remaining <= s.weight && Number.isFinite(s.price) && s.price >= 0 && (s.photo == null || (typeof s.photo === 'object' && typeof s.photo.recordId === 'string' && /^[a-z0-9]{15}$/.test(s.photo.recordId) && typeof s.photo.fileName === 'string' && s.photo.fileName.length>0 && s.photo.fileName.length<=255 && !/[\\/]/.test(s.photo.fileName))));
}
export function consume(spool: Spool, grams: number): Spool {
  if (!Number.isFinite(grams) || grams <= 0 || grams > spool.remaining) throw new Error('Lượng sử dụng phải lớn hơn 0 và không vượt quá lượng còn lại.');
  return { ...spool, remaining: Math.round((spool.remaining - grams) * 100) / 100 };
}
export const isLow = (s: Spool) => s.remaining / s.weight <= 0.2;
export function totals(spools: Spool[]) { return { count: spools.length, remaining: spools.reduce((n,s) => n+s.remaining,0), low: spools.filter(isLow).length, value: spools.reduce((n,s) => n+s.price*s.remaining/s.weight,0) }; }
