import { Box, Eye, Pencil, Share2, Trash2 } from 'lucide-react';
import { CollectionList, CollectionRow } from '../../components/collection/CollectionList';
import { SpoolPhoto } from '../../components/media/SpoolPhoto';
import { ProductNotes } from './ProductNotes';
import { productMaterials } from './products';
import type { Product } from './products';

export function ProductList({
  products,
  saving,
  onView,
  onShare,
  onEdit,
  onDelete,
}: {
  products: Product[];
  saving: boolean;
  onView: (product: Product) => void;
  onShare: (product: Product) => void;
  onEdit: (product: Product) => void;
  onDelete: (product: Product) => void;
}) {
  return (
    <CollectionList label="Danh sách sản phẩm đã in" className="product-collection-list">
      {products.map((p) => {
        const materials = productMaterials(p).filter((m) => m !== 'Chưa xác định');
        const metadata = [
          materials.join(' + '),
          p.filaments.length ? `${p.filaments.length} cuộn nhựa` : '',
          p.photos.length > 1 ? `${p.photos.length} ảnh` : '',
        ]
          .filter(Boolean)
          .join(' · ');
        return (
          <CollectionRow
            key={p.id}
            className="product-list-row"
            thumbnail={
              p.photos.length > 0 ? (
                <SpoolPhoto
                  photo={p.photos[0]}
                  name={p.name}
                  collection="nook_products"
                  onOpen={() => onView(p)}
                />
              ) : (
                <Box size={30} strokeWidth={1.4} aria-hidden="true" />
              )
            }
            identity={
              <>
                <h3>
                  <button
                    type="button"
                    className="product-list-title"
                    title="Xem chi tiết"
                    onClick={() => onView(p)}
                  >
                    {p.name}
                  </button>
                </h3>
                {metadata && <p>{metadata}</p>}
                {p.notes && <ProductNotes notes={p.notes} compact />}
              </>
            }
            information={
              <div className="product-list-information">
                <span>
                  {p.weight > 0 ? (
                    <>
                      <strong>{p.weight.toLocaleString('vi-VN')}</strong> g thành phẩm
                    </>
                  ) : (
                    'Chưa cân'
                  )}
                </span>
                <time dateTime={p.printedAt}>
                  In ngày {new Date(`${p.printedAt}T00:00:00`).toLocaleDateString('vi-VN')}
                </time>
              </div>
            }
            actions={
              <>
                <button
                  type="button"
                  className="icon-button"
                  disabled={saving}
                  aria-label={`Chia sẻ sản phẩm ${p.name}`}
                  title="Chia sẻ"
                  onClick={() => onShare(p)}
                >
                  <Share2 size={17} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`Xem chi tiết ${p.name}`}
                  title="Xem chi tiết"
                  onClick={() => onView(p)}
                >
                  <Eye size={18} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="icon-button"
                  disabled={saving}
                  aria-label={`Chỉnh sửa sản phẩm ${p.name}`}
                  title="Chỉnh sửa"
                  onClick={() => onEdit(p)}
                >
                  <Pencil size={17} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="icon-button delete-button"
                  disabled={saving}
                  aria-label={`Xóa sản phẩm ${p.name}`}
                  title="Xóa sản phẩm"
                  onClick={() => onDelete(p)}
                >
                  <Trash2 size={17} aria-hidden="true" />
                </button>
              </>
            }
          />
        );
      })}
    </CollectionList>
  );
}
