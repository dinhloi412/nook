export type PhotoRef = { recordId: string; fileName: string };
export type PhotoChange = { spoolId: string; file: File | null };
export type Spool = {
  photo?: PhotoRef | null;
  id: string;
  name: string;
  brand: string;
  material: string;
  color: string;
  colorName: string;
  weight: number;
  remaining: number;
  price: number;
  location: string;
  notes: string;
  createdAt: string;
};
export type Activity = { id: string; text: string; at: string };
export type Store = {
  version: 1;
  name: string;
  spools: Spool[];
  activities: Activity[];
};
export const STORAGE_KEY = 'nook.portal.v1';
const currencyFormatter = new Intl.NumberFormat('vi-VN', {
  style: 'currency',
  currency: 'VND',
  maximumFractionDigits: 0,
});
export const currency = (value: number) => currencyFormatter.format(value);
export function isStore(value: unknown): value is Store {
  if (!value || typeof value !== 'object') return false;
  const v = value as Store;
  return (
    v.version === 1 &&
    typeof v.name === 'string' &&
    Array.isArray(v.activities) &&
    v.activities.every(
      (a) =>
        a &&
        typeof a === 'object' &&
        typeof a.id === 'string' &&
        typeof a.text === 'string' &&
        typeof a.at === 'string',
    ) &&
    Array.isArray(v.spools) &&
    v.spools.every(
      (s) =>
        s &&
        typeof s === 'object' &&
        typeof s.id === 'string' &&
        ['name', 'brand', 'material', 'colorName', 'location', 'notes', 'createdAt'].every(
          (k) => typeof s[k as keyof Spool] === 'string',
        ) &&
        /^#[0-9a-f]{6}$/i.test(s.color) &&
        Number.isFinite(s.weight) &&
        s.weight > 0 &&
        Number.isFinite(s.remaining) &&
        s.remaining >= 0 &&
        s.remaining <= s.weight &&
        Number.isFinite(s.price) &&
        s.price >= 0 &&
        (s.photo == null ||
          (typeof s.photo === 'object' &&
            typeof s.photo.recordId === 'string' &&
            /^[a-z0-9]{15}$/.test(s.photo.recordId) &&
            typeof s.photo.fileName === 'string' &&
            s.photo.fileName.length > 0 &&
            s.photo.fileName.length <= 255 &&
            !/[\\/]/.test(s.photo.fileName))),
    )
  );
}
export function consume(spool: Spool, grams: number): Spool {
  if (!Number.isFinite(grams) || grams <= 0 || grams > spool.remaining)
    throw new Error('Lượng sử dụng phải lớn hơn 0 và không vượt quá lượng còn lại.');
  return { ...spool, remaining: Math.round((spool.remaining - grams) * 100) / 100 };
}
export const isLow = (s: Spool) => s.remaining / s.weight <= 0.2;
export function totals(spools: Spool[]) {
  return {
    count: spools.length,
    remaining: spools.reduce((n, s) => n + s.remaining, 0),
    low: spools.filter(isLow).length,
    value: spools.reduce((n, s) => n + (s.price * s.remaining) / s.weight, 0),
  };
}
