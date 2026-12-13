import { useEffect, useRef, useState } from 'react';
import { Copy, ExternalLink, Link2, Share2 } from 'lucide-react';
import { Modal } from '../../components/ui/Modal';
import { errorMessage } from '../../lib/api';
import { sharingFor } from './productSharing';
import type { ProductShareRepository, ProductShareState } from './productSharing';
import type { Product } from './products';

export function ProductShareDialog({
  product,
  userId,
  repository,
  close,
}: {
  product: Product;
  userId: string;
  repository?: ProductShareRepository;
  close: () => void;
}) {
  const [repo] = useState(() => repository ?? sharingFor(userId));
  const [state, setState] = useState<ProductShareState>({ path: null });
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const linkRef = useRef<HTMLInputElement>(null);
  const lock = useRef(false);
  const generation = useRef(0);
  async function load() {
    const id = ++generation.current;
    setLoading(true);
    setError('');
    try {
      const result = await repo.status(product.id);
      if (id === generation.current) {
        setState(result);
        setLoaded(true);
      }
    } catch (e) {
      if (id === generation.current) setError(errorMessage(e));
    } finally {
      if (id === generation.current) setLoading(false);
    }
  }
  useEffect(() => {
    void load();
    return () => {
      generation.current++;
    };
  }, [repo, product.id]);
  async function change(enabled: boolean) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      setState(await (enabled ? repo.enable(product.id) : repo.disable(product.id)));
      setMessage(
        enabled
          ? 'Đã tạo liên kết chia sẻ.'
          : 'Đã tắt liên kết. Người nhận không còn xem được trang này.',
      );
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const url = state.path ? new URL(state.path + '?preview=2', window.location.origin).href : '';
  async function copy() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(url);
      setMessage('Đã sao chép liên kết.');
    } catch {
      linkRef.current?.focus();
      linkRef.current?.select();
      setMessage('Liên kết đã được chọn. Bạn có thể sao chép thủ công.');
    }
  }
  return (
    <Modal
      title="Chia sẻ sản phẩm"
      close={close}
      busy={busy}
      footer={
        <>
          <button type="button" className="button secondary" disabled={busy} onClick={close}>
            Đóng
          </button>
          {loaded && !state.path && (
            <button
              type="button"
              className="button primary"
              disabled={busy || loading}
              onClick={() => void change(true)}
            >
              <Share2 size={17} aria-hidden="true" />
              {busy ? 'Đang tạo…' : 'Tạo liên kết'}
            </button>
          )}
          {state.path && (
            <button
              type="button"
              className="button primary"
              disabled={busy}
              onClick={() => void copy()}
            >
              <Copy size={17} aria-hidden="true" />
              Sao chép liên kết
            </button>
          )}
        </>
      }
    >
      <div className="product-share-body">
        <h3>{product.name}</h3>
        <p>
          Người có liên kết có thể xem ảnh, chất liệu, màu, thông tin thành phẩm, không cần đăng
          nhập.
        </p>
        <p className="share-privacy">
          Trang xem có giao diện riêng, không có logo hay menu Nook. Ghi chú riêng, tài khoản và kho
          nhựa không được chia sẻ.
        </p>
        {loading ? (
          <p role="status">Đang kiểm tra liên kết…</p>
        ) : state.path ? (
          <>
            <label className="share-url-label">
              Liên kết chia sẻ
              <input
                ref={linkRef}
                aria-label="Liên kết chia sẻ"
                value={url}
                readOnly
                spellCheck={false}
                autoComplete="off"
                onFocus={(e) => e.currentTarget.select()}
              />
            </label>
            <div className="share-link-actions">
              <a className="button secondary" href={url} target="_blank" rel="noopener noreferrer">
                <ExternalLink size={17} aria-hidden="true" />
                Xem trước trang chia sẻ
              </a>
              <button
                type="button"
                className="text-button danger"
                disabled={busy}
                onClick={() => void change(false)}
              >
                {busy ? 'Đang tắt…' : 'Tắt liên kết'}
              </button>
            </div>
          </>
        ) : loaded ? (
          <div className="share-inactive">
            <Link2 size={22} aria-hidden="true" />
            <span>Chưa có liên kết công khai cho sản phẩm này.</span>
          </div>
        ) : null}
        {error && (
          <div role="alert" className="error-text">
            <p>{error}</p>
            {!loaded && !loading && (
              <button type="button" className="text-button" onClick={() => void load()}>
                Thử lại
              </button>
            )}
          </div>
        )}
        {message && (
          <p className="share-message" role="status">
            {message}
          </p>
        )}
      </div>
    </Modal>
  );
}
