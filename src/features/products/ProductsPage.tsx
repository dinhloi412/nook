import { useEffect, useRef, useState } from 'react';
import { Box, Check, Pencil, Plus, RefreshCw, Search, Share2 } from 'lucide-react';
import type { Spool } from '../inventory/data';
import { productsFor, productError, productMaterials } from './products';
import type { GalleryItem, Product, ProductDraft, ProductRepository } from './products';
import { ProductForm } from './ProductForm';
import { ProductGallery } from './ProductGallery';
import { Modal } from '../../components/ui/Modal';
import { ProductNotes } from './ProductNotes';
import { ProductList } from './ProductList';
import { CollectionHeader, CollectionToolbar } from '../../components/collection/CollectionHeader';
import { ProductShareDialog } from './ProductShareDialog';
import type { ProductShareRepository } from './productSharing';

export function ProductsPage({
  userId,
  spools,
  repository,
  shareRepository,
}: {
  userId: string;
  spools: Spool[];
  repository?: ProductRepository;
  shareRepository?: ProductShareRepository;
}) {
  const [sharing, setSharing] = useState<Product | null>(null);
  const [repo] = useState(() => repository ?? productsFor(userId));
  const [items, setItems] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editor, setEditor] = useState<Product | 'new' | null>(null);
  const [viewing, setViewing] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState<Product | null>(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [deleteError, setDeleteError] = useState('');
  const [notice, setNotice] = useState('');
  const [query, setQuery] = useState('');
  const [material, setMaterial] = useState('all');
  const generation = useRef(0);
  async function reload() {
    const id = ++generation.current;
    setLoading(true);
    setError('');
    try {
      const next = await repo.list();
      if (id === generation.current) setItems(next);
    } catch (e) {
      if (id === generation.current) setError(productError(e));
    } finally {
      if (id === generation.current) setLoading(false);
    }
  }
  useEffect(() => {
    void reload();
    return () => {
      generation.current++;
    };
  }, [repo]);
  useEffect(() => {
    if (!notice) return;
    const timeout = setTimeout(() => setNotice(''), 4000);
    return () => clearTimeout(timeout);
  }, [notice]);
  async function save(draft: ProductDraft, photos?: GalleryItem[]) {
    if (lock.current) throw new Error('Đang lưu thao tác trước. Vui lòng chờ.');
    lock.current = true;
    setBusy(true);
    try {
      const result = await repo.save(draft, editor === 'new' ? null : editor, photos);
      setItems((old) =>
        [result, ...old.filter((p) => p.id !== result.id)].sort((a, b) =>
          b.createdAt.localeCompare(a.createdAt),
        ),
      );
      setEditor(null);
      setNotice('Đã lưu sản phẩm.');
    } catch (e) {
      throw new Error(productError(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function remove() {
    if (!deleting || lock.current) return;
    lock.current = true;
    setBusy(true);
    setDeleteError('');
    try {
      await repo.remove(deleting);
      setItems((old) => old.filter((p) => p.id !== deleting.id));
      setDeleting(null);
      setNotice('Đã xóa sản phẩm.');
    } catch (e) {
      setDeleteError(productError(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const search = query
    .trim()
    .toLocaleLowerCase('vi')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
  const filtered = items.filter(
    (p) =>
      (material === 'all' || productMaterials(p).includes(material)) &&
      `${p.name} ${p.material} ${p.notes} ${p.filaments.map((f) => `${f.name} ${f.material} ${f.colorName}`).join(' ')}`
        .toLocaleLowerCase('vi')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .includes(search),
  );
  const date = (value: string) => new Date(`${value}T00:00:00`).toLocaleDateString('vi-VN');
  const usageSum = viewing?.filaments.reduce((sum, f) => sum + (f.grams ?? 0), 0) ?? 0;
  const unknownUsages = viewing?.filaments.filter((f) => f.grams === null).length ?? 0;
  const materials = [...new Set(items.flatMap(productMaterials))].sort();
  return (
    <>
      <CollectionHeader
        title="Sản phẩm đã in"
        actions={
          <>
            <button
              type="button"
              className="icon-button"
              aria-label="Cập nhật bộ sưu tập"
              title="Cập nhật bộ sưu tập"
              disabled={loading || busy}
              onClick={() => void reload()}
            >
              <RefreshCw size={18} aria-hidden="true" />
            </button>
            <button
              className="button primary"
              disabled={loading || busy || Boolean(error)}
              onClick={() => setEditor('new')}
            >
              <Plus size={19} aria-hidden="true" />
              Thêm sản phẩm
            </button>
          </>
        }
      />
      <section
        className="printed-collection"
        aria-label="Bộ sưu tập thành phẩm"
        aria-busy={loading || busy}
      >
        <h2 className="products-visually-hidden">Bộ sưu tập thành phẩm</h2>
        {error && (
          <div className="storage-warning" role="alert">
            <p>{error}</p>
            <button className="button secondary" onClick={() => void reload()}>
              Thử lại
            </button>
          </div>
        )}
        {loading ? (
          <div className="products-loading" role="status">
            <RefreshCw size={22} aria-hidden="true" />
            Đang tải bộ sưu tập…
          </div>
        ) : (
          !error && (
            <>
              {items.length > 0 && (
                <CollectionToolbar
                  filters={
                    <>
                      <label className="search-field">
                        <Search size={19} aria-hidden="true" />
                        <input
                          aria-label="Tìm sản phẩm"
                          value={query}
                          onChange={(e) => setQuery(e.target.value)}
                          placeholder="Tìm sản phẩm…"
                        />
                      </label>
                      {materials.length > 1 && (
                        <select
                          aria-label="Lọc chất liệu sản phẩm"
                          value={material}
                          onChange={(e) => setMaterial(e.target.value)}
                        >
                          <option value="all">Tất cả chất liệu</option>
                          {materials.map((m) => (
                            <option key={m}>{m}</option>
                          ))}
                        </select>
                      )}
                    </>
                  }
                  summary={
                    <>
                      {search || material !== 'all'
                        ? `${filtered.length} / ${items.length}`
                        : items.length}{' '}
                      sản phẩm
                    </>
                  }
                />
              )}
              {filtered.length > 0 ? (
                <ProductList
                  products={filtered}
                  saving={busy}
                  onView={setViewing}
                  onShare={setSharing}
                  onEdit={setEditor}
                  onDelete={(p) => {
                    setDeleting(p);
                    setDeleteError('');
                  }}
                />
              ) : (
                <div className="empty-state">
                  <Box size={42} strokeWidth={1.25} aria-hidden="true" />
                  <h3>
                    {items.length
                      ? 'Chưa tìm thấy sản phẩm phù hợp'
                      : 'Thành phẩm đầu tiên đang chờ bạn'}
                  </h3>
                  <p>
                    {items.length
                      ? 'Thử từ khóa hoặc chất liệu khác.'
                      : 'Thêm ảnh và lưu lại điều bạn đã tạo nên sau mỗi lần in.'}
                  </p>
                  <button
                    className="button primary"
                    onClick={() => {
                      if (items.length) {
                        setQuery('');
                        setMaterial('all');
                      } else setEditor('new');
                    }}
                  >
                    {items.length ? 'Xóa bộ lọc' : 'Thêm sản phẩm đầu tiên'}
                  </button>
                </div>
              )}
            </>
          )
        )}
      </section>
      {sharing && (
        <ProductShareDialog
          product={sharing}
          userId={userId}
          repository={shareRepository}
          close={() => setSharing(null)}
        />
      )}
      {editor && (
        <ProductForm
          product={editor === 'new' ? null : editor}
          spools={spools}
          save={save}
          close={() => setEditor(null)}
        />
      )}
      {viewing && (
        <Modal
          title={viewing.name}
          close={() => setViewing(null)}
          footer={
            <>
              <button className="button secondary" onClick={() => setViewing(null)}>
                Đóng
              </button>
              <button
                className="button secondary"
                onClick={() => {
                  setSharing(viewing);
                  setViewing(null);
                }}
              >
                <Share2 size={17} aria-hidden="true" />
                Chia sẻ
              </button>
              <button
                className="button primary"
                onClick={() => {
                  setEditor(viewing);
                  setViewing(null);
                }}
              >
                <Pencil size={17} aria-hidden="true" />
                Chỉnh sửa
              </button>
            </>
          }
        >
          {viewing.photos.length > 0 ? (
            <ProductGallery key={viewing.id} photos={viewing.photos} name={viewing.name} />
          ) : (
            <div className="product-detail-placeholder">
              <Box size={48} aria-hidden="true" />
              <p>Chưa có ảnh thành phẩm.</p>
            </div>
          )}
          <dl className="product-detail">
            <div>
              <dt>Chất liệu</dt>
              <dd>{productMaterials(viewing).join(' + ')}</dd>
            </div>
            <div>
              <dt>Khối lượng</dt>
              <dd>
                {viewing.weight > 0 ? `${viewing.weight.toLocaleString('vi-VN')} g` : 'Chưa cân'}
              </dd>
            </div>
            <div>
              <dt>Ngày in</dt>
              <dd>{date(viewing.printedAt)}</dd>
            </div>
          </dl>
          {viewing.filaments.length > 0 && (
            <section className="product-usage-detail" aria-label="Nhựa đã sử dụng">
              <h3>Nhựa đã sử dụng</h3>
              <ul>
                {viewing.filaments.map((f) => (
                  <li key={f.spoolId}>
                    <div>
                      <strong>
                        <i
                          className="spool-color-dot"
                          style={{ background: f.color }}
                          aria-hidden="true"
                        />
                        {f.name}
                      </strong>
                      <span>
                        {[f.colorName, f.material].filter(Boolean).join(' · ')}
                        {!spools.some((s) => s.id === f.spoolId) && ' · Đã xóa khỏi kho'}
                      </span>
                    </div>
                    <span>
                      {f.grams === null ? 'Chưa ghi lượng' : `${f.grams.toLocaleString('vi-VN')} g`}
                    </span>
                  </li>
                ))}
              </ul>
              {unknownUsages < viewing.filaments.length && (
                <p>
                  {unknownUsages ? 'Đã ghi lượng dùng' : 'Tổng lượng dùng'}:{' '}
                  <strong>
                    {usageSum.toLocaleString('vi-VN', { maximumFractionDigits: 2 })} g
                  </strong>
                  {unknownUsages > 0 && ` · ${unknownUsages} cuộn chưa nhập lượng`}
                </p>
              )}
            </section>
          )}
          {viewing.notes && (
            <div className="product-detail-notes">
              <h3>Ghi chú</h3>
              <ProductNotes notes={viewing.notes} />
            </div>
          )}
        </Modal>
      )}
      {deleting && (
        <Modal
          title="Xóa sản phẩm?"
          close={() => {
            if (!busy) setDeleting(null);
          }}
          busy={busy}
          footer={
            <>
              <button
                className="button secondary"
                disabled={busy}
                onClick={() => setDeleting(null)}
              >
                Giữ lại
              </button>
              <button
                className="button danger-button"
                disabled={busy}
                onClick={() => void remove()}
              >
                {busy ? 'Đang xóa…' : 'Xóa sản phẩm'}
              </button>
            </>
          }
        >
          <p>
            Bạn muốn xóa <strong>{deleting.name}</strong> khỏi bộ sưu tập? Ảnh của sản phẩm cũng sẽ
            bị xóa.
          </p>
          {deleteError && (
            <p className="error-text" role="alert">
              {deleteError}
            </p>
          )}
        </Modal>
      )}
      {notice && (
        <div className="toast" role="status">
          <Check size={18} aria-hidden="true" />
          {notice}
        </div>
      )}
    </>
  );
}
