import { pb, requireUser } from '../../lib/api';
import { ClientResponseError } from 'pocketbase';
import { errorMessage } from '../../lib/api';
import type { PhotoRef } from '../inventory/data';

export type FilamentUsage = { spoolId: string; grams: number | null };
export type ProductFilament = FilamentUsage & {
  name: string;
  material: string;
  color: string;
  colorName: string;
};
export const MAX_PRODUCT_PHOTOS = 8;
/** A stored file name to keep, or a new file to upload. The first item is the cover. */
export type GalleryItem = string | File;
export type ProductDraft = {
  name: string;
  material: string;
  filaments: FilamentUsage[];
  weight: number;
  printedAt: string;
  notes: string;
};
export type Product = Omit<ProductDraft, 'filaments'> & {
  filaments: ProductFilament[];
  id: string;
  revision: number;
  createdAt: string;
  photos: PhotoRef[];
};
export function productMaterials(product: Pick<Product, 'filaments' | 'material'>) {
  return [
    ...new Set(
      product.filaments.length ? product.filaments.map((f) => f.material) : [product.material],
    ),
  ];
}
export interface ProductRepository {
  list(): Promise<Product[]>;
  save(draft: ProductDraft, current: Product | null, photos?: GalleryItem[]): Promise<Product>;
  remove(current: Product): Promise<void>;
}
export function productError(error: unknown) {
  if (error instanceof ClientResponseError && error.status === 409)
    return (
      error.response?.message ||
      'Sản phẩm đã thay đổi. Đóng form và cập nhật bộ sưu tập trước khi sửa tiếp.'
    );
  return errorMessage(error);
}
export function productsFor(userId: string): ProductRepository {
  return {
    async list() {
      requireUser(userId);
      return (await pb.send<{ items: Product[] }>('/api/nook/products', { method: 'GET' })).items;
    },
    async save(product, current, photos) {
      requireUser(userId);
      const path = '/api/nook/products' + (current ? '/' + encodeURIComponent(current.id) : '');
      const method = current ? 'PUT' : 'POST';
      if (photos) {
        const body = new FormData();
        body.set('product', JSON.stringify(product));
        if (current) body.set('revision', String(current.revision));
        let uploads = 0;
        const order = photos.map((item) => {
          if (typeof item === 'string') return item;
          body.append('photos', item);
          return uploads++;
        });
        body.set('photoOrder', JSON.stringify(order));
        return pb.send<Product>(path, { method, body });
      }
      return pb.send<Product>(path, {
        method,
        body: { product, ...(current ? { revision: current.revision } : {}) },
      });
    },
    async remove(current) {
      requireUser(userId);
      await pb.send('/api/nook/products/' + encodeURIComponent(current.id), {
        method: 'DELETE',
        body: { revision: current.revision },
      });
    },
  };
}
