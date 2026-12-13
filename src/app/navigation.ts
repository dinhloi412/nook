import { Disc3, Box } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
export type Page = 'home' | 'apps' | 'filament' | 'products' | 'settings';
export const applications: {
  id: 'filament' | 'products';
  title: string;
  description: string;
  icon: LucideIcon;
}[] = [
  {
    id: 'filament',
    title: 'Kho nhựa 3D',
    description: 'Mọi cuộn nhựa, gọn trong một nơi.',
    icon: Disc3,
  },
  {
    id: 'products',
    title: 'Sản phẩm đã in',
    description: 'Lưu lại những điều bạn đã tạo nên.',
    icon: Box,
  },
];
export function getPage(): Page {
  const p = location.hash.slice(1);
  return Object.hasOwn(pageTitles, p) ? (p as Page) : 'home';
}

export const pageTitles: Record<Page, string> = {
  home: 'Tổng quan',
  apps: 'Ứng dụng',
  ...(Object.fromEntries(applications.map((app) => [app.id, app.title])) as Record<
    'filament' | 'products',
    string
  >),
  settings: 'Cài đặt',
};
export const pageShells: Partial<Record<Page, string>> = {
  home: 'overview-shell',
  products: 'products-shell',
  filament: 'filament-shell',
  apps: 'applications-shell',
};
