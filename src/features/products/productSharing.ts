import { pb, requireUser } from '../../lib/api';

export type ProductShareState = { path: string | null };
export interface ProductShareRepository {
  status(productId: string): Promise<ProductShareState>;
  enable(productId: string): Promise<ProductShareState>;
  disable(productId: string): Promise<ProductShareState>;
}
export function sharingFor(userId: string): ProductShareRepository {
  const request = async (id: string, method: 'GET' | 'POST' | 'DELETE') => {
    requireUser(userId);
    const result = await pb.send<ProductShareState>(
      '/api/nook/products/' + encodeURIComponent(id) + '/share',
      { method },
    );
    if (result.path !== null && !/^\/s\/[a-zA-Z0-9]{40}$/.test(result.path))
      throw new Error('Liên kết trả về không hợp lệ. Vui lòng thử lại.');
    return result;
  };
  return {
    status: (id) => request(id, 'GET'),
    enable: (id) => request(id, 'POST'),
    disable: (id) => request(id, 'DELETE'),
  };
}
