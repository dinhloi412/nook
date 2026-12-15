import { newId } from '../lib/id';
import { Icon } from '../components/ui/Icon';
import { Sidebar } from '../components/layout/Sidebar';
import { Topbar } from '../components/layout/Topbar';
import { usePortalNavigation } from './usePortalNavigation';
import { pageShells } from './navigation';
import { ApplicationsPage } from '../features/applications/ApplicationsPage';
import { InventoryPage } from '../features/inventory/InventoryPage';
import { SettingsPage } from '../features/settings/SettingsPage';
import { useInventoryFilters } from '../features/inventory/useInventoryFilters';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, RefreshCw, X } from 'lucide-react';
import { consume, isStore, STORAGE_KEY } from '../features/inventory/data';
import type { Activity, Spool, Store } from '../features/inventory/data';
import { Modal } from '../components/ui/Modal';
import { SpoolForm } from '../features/inventory/SpoolForm';
import { SpoolPhoto } from '../components/media/SpoolPhoto';

import { HomeOverview } from '../features/overview/HomeOverview';
import { SessionGate } from '../features/auth/SessionGate';
import { usePortalStore } from '../features/inventory/usePortalStore';
import type { PortalRepository, Snapshot } from '../lib/api';

const ProductsPage = lazy(() =>
  import('../features/products/ProductsPage').then((module) => ({ default: module.ProductsPage })),
);

function loadLegacy(userId: string): { store: Store | null; error: string } {
  try {
    if (localStorage.getItem(`nook.migrated.${userId}`)) return { store: null, error: '' };
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { store: null, error: '' };
    const value: unknown = JSON.parse(raw);
    // Ignore historical browser-only samples; keep their original backup untouched.
    if (value && typeof value === 'object' && 'demo' in value && value.demo === true)
      return { store: null, error: '' };
    if (!isStore(value)) throw new Error();
    return { store: value, error: '' };
  } catch {
    return {
      store: null,
      error:
        'Kho cũ trong trình duyệt không đọc được. Bản gốc vẫn được giữ lại; hãy kiểm tra bản sao lưu trước khi chuyển.',
    };
  }
}
export default function App() {
  return <SessionGate>{(ready) => <Portal key={ready.userId} {...ready} />}</SessionGate>;
}
export function Portal({
  initial,
  repository,
  email,
  userId,
  onLogout,
}: {
  initial: Snapshot;
  repository: PortalRepository;
  email: string;
  userId: string;
  onLogout: () => void;
}) {
  const {
    store,
    commit,
    reload,
    saving,
    error: storageError,
  } = usePortalStore(initial, repository);
  const { page, menu, setMenu, mobile, sidebarRef, menuButtonRef, go } = usePortalNavigation();
  const [legacy, setLegacy] = useState(() => loadLegacy(userId));
  const [importedFromLegacy, setImportedFromLegacy] = useState(false);
  const filters = useInventoryFilters(userId, store.spools);

  const [importError, setImportError] = useState('');
  const [viewingPhoto, setViewingPhoto] = useState<Spool | null>(null);
  const [editor, setEditor] = useState<Spool | 'new' | null>(null);
  const [usage, setUsage] = useState<Spool | null>(null);
  const [deleting, setDeleting] = useState<Spool | null>(null);
  const [imported, setImported] = useState<Store | null>(null);
  const [help, setHelp] = useState(false);
  const [message, setMessage] = useState('');
  const [usageError, setUsageError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(''), 4000);
    return () => clearTimeout(t);
  }, [message]);

  const activity = (text: string): Activity => ({
    id: newId(),
    text,
    at: new Date().toISOString(),
  });
  async function saveSpool(s: Spool, photo?: File | null) {
    await commit(
      (old) => ({
        ...old,
        spools: old.spools.some((x) => x.id === s.id)
          ? old.spools.map((x) => (x.id === s.id ? s : x))
          : [...old.spools, s],
        activities: [
          activity(`${editor === 'new' ? 'Đã thêm' : 'Đã cập nhật'} ${s.name}`),
          ...old.activities,
        ].slice(0, 30),
      }),
      photo !== undefined ? { spoolId: s.id, file: photo } : undefined,
    );
    setEditor(null);
    setMessage('Đã lưu cuộn nhựa.');
  }
  function exportData() {
    const url = URL.createObjectURL(
      new Blob(
        [
          JSON.stringify(
            { ...store, spools: store.spools.map(({ photo, ...data }) => data) },
            null,
            2,
          ),
        ],
        { type: 'application/json' },
      ),
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = `nook-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMessage('Đã xuất bản sao lưu.');
  }
  async function readImport(file?: File) {
    if (!file) return;
    setImportError('');
    try {
      if (file.size > 5_000_000) throw new Error();
      const value: unknown = JSON.parse(await file.text());
      if (!isStore(value)) throw new Error();
      setImportedFromLegacy(false);
      setImported({ ...value, spools: value.spools.map(({ photo, ...data }) => data) });
    } catch {
      setImportError('Tệp không hợp lệ. Hãy chọn bản sao lưu JSON của Nook (tối đa 5 MB).');
    }
    if (inputRef.current) inputRef.current.value = '';
  }
  return (
    <div className={`shell ${pageShells[page] ?? ''}`}>
      <a
        className="skip-link"
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById('main')?.focus();
        }}
      >
        Đến nội dung chính
      </a>
      {menu && (
        <button
          tabIndex={-1}
          aria-hidden="true"
          className="sidebar-scrim"
          aria-label="Đóng điều hướng"
          onClick={() => setMenu(false)}
        />
      )}
      <Sidebar
        sidebarRef={sidebarRef}
        mobile={mobile}
        menu={menu}
        page={page}
        name={store.name}
        email={email}
        close={() => setMenu(false)}
        onHelp={() => setHelp(true)}
      />
      <div className="main-shell" inert={mobile && menu}>
        <Topbar
          menuButtonRef={menuButtonRef}
          menu={menu}
          page={page}
          name={store.name}
          storageError={storageError}
          saving={saving}
          toggleMenu={() => setMenu(!menu)}
          openSettings={() => go('settings')}
        />
        <main id="main" tabIndex={-1} aria-busy={saving}>
          {storageError && (
            <div className="storage-warning" role="alert">
              <p>{storageError}</p>
              <button
                className="text-button"
                disabled={saving}
                onClick={() => void reload().catch(() => {})}
              >
                <Icon icon={RefreshCw} size={16} />
                Cập nhật dữ liệu
              </button>
            </div>
          )}
          {legacy.error && page === 'settings' && (
            <p className="storage-warning" role="alert">
              {legacy.error}
            </p>
          )}
          {legacy.store && page === 'settings' && (
            <div className="legacy-banner">
              <span>
                <strong>Có kho cũ trên trình duyệt này ({legacy.store.spools.length} cuộn).</strong>{' '}
                Chuyển vào tài khoản để dùng trên các thiết bị khác.
              </span>
              <button
                disabled={saving}
                onClick={() => {
                  setImportedFromLegacy(true);
                  setImported(legacy.store);
                }}
              >
                Chuyển kho cũ
                <Icon icon={ArrowRight} size={16} />
              </button>
            </div>
          )}
          {page === 'home' && (
            <HomeOverview
              name={store.name}
              spools={store.spools}
              activities={store.activities}
              busy={saving}
              onAddSpool={() => setEditor('new')}
              onLowStock={() => {
                filters.setLowOnly(true);
                filters.setQuery('');
                filters.setMaterial('all');
                go('filament');
              }}
            />
          )}
          {page === 'apps' && (
            <ApplicationsPage
              spools={store.spools}
              saving={saving}
              onAdd={() => setEditor('new')}
            />
          )}
          {page === 'filament' && (
            <InventoryPage
              store={store}
              saving={saving}
              mobile={mobile}
              filters={filters}
              onExport={exportData}
              onAdd={() => setEditor('new')}
              onPhoto={setViewingPhoto}
              onEdit={setEditor}
              onUsage={(s) => {
                setUsage(s);
                setUsageError('');
              }}
              onDelete={setDeleting}
            />
          )}
          {page === 'products' && (
            <Suspense fallback={<p role="status">Đang tải bộ sưu tập…</p>}>
              <ProductsPage userId={userId} spools={store.spools} />
            </Suspense>
          )}
          {page === 'settings' && (
            <SettingsPage
              store={store}
              email={email}
              saving={saving}
              importError={importError}
              inputRef={inputRef}
              onRename={(name) =>
                void commit((s) => ({ ...s, name }))
                  .then(() => setMessage('Đã lưu tên hiển thị.'))
                  .catch(() => {})
              }
              onExport={exportData}
              onImport={readImport}
              onReload={() =>
                void reload()
                  .then(() => setMessage('Đã cập nhật dữ liệu mới nhất.'))
                  .catch(() => {})
              }
              onLogout={onLogout}
            />
          )}
          {page !== 'home' && (
            <footer>
              <span>
                <span className="footer-brand">nook.</span> Một nơi dành riêng cho bạn.
              </span>
              <span>Ít bộn bề hơn. Nhiều cảm hứng hơn.</span>
            </footer>
          )}
        </main>
      </div>
      {viewingPhoto?.photo && (
        <Modal title={`Ảnh thực tế · ${viewingPhoto.name}`} close={() => setViewingPhoto(null)}>
          <SpoolPhoto photo={viewingPhoto.photo} name={viewingPhoto.name} full />
        </Modal>
      )}
      {editor && (
        <SpoolForm
          spool={editor === 'new' ? undefined : editor}
          close={() => setEditor(null)}
          save={saveSpool}
        />
      )}
      {usage && (
        <Modal
          title="Ghi nhận sử dụng"
          busy={saving}
          close={() => setUsage(null)}
          onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            try {
              const grams = Number(f.get('grams'));
              const updated = consume(usage, grams);
              await commit((s) => ({
                ...s,
                spools: s.spools.map((x) => (x.id === updated.id ? updated : x)),
                activities: [
                  activity(
                    `Đã dùng ${grams} g · ${usage.name}${f.get('project') ? ` · ${f.get('project')}` : ''}`,
                  ),
                  ...s.activities,
                ].slice(0, 30),
              }));
              setUsage(null);
              setMessage('Đã cập nhật lượng nhựa còn lại.');
            } catch (error) {
              setUsageError((error as Error).message);
            }
          }}
          footer={
            <>
              <button
                type="button"
                className="button secondary"
                disabled={saving}
                onClick={() => setUsage(null)}
              >
                Hủy
              </button>
              <button type="submit" className="button primary" disabled={saving}>
                {saving ? 'Đang lưu…' : 'Ghi nhận'}
              </button>
            </>
          }
        >
          <p className="modal-description">
            {usage.name} · Còn {usage.remaining.toLocaleString('vi-VN')} g
          </p>
          <label>
            Khối lượng đã dùng (g)
            <input
              name="grams"
              type="number"
              required
              min="0.01"
              max={usage.remaining}
              step="0.01"
              data-autofocus
              autoFocus
              disabled={saving}
            />
          </label>
          <label>
            Dự án / ghi chú (tùy chọn)
            <input
              name="project"
              maxLength={100}
              placeholder="Ví dụ: Giá đỡ tai nghe"
              disabled={saving}
            />
          </label>
          {usageError && (
            <p role="alert" className="error-text">
              {usageError}
            </p>
          )}
        </Modal>
      )}
      {deleting && (
        <Modal
          title="Xóa cuộn nhựa?"
          close={() => setDeleting(null)}
          busy={saving}
          footer={
            <>
              <button
                className="button secondary"
                disabled={saving}
                onClick={() => setDeleting(null)}
              >
                Giữ lại
              </button>
              <button
                className="button danger-button"
                disabled={saving}
                onClick={() =>
                  void commit((s) => ({
                    ...s,
                    spools: s.spools.filter((x) => x.id !== deleting.id),
                    activities: [activity(`Đã xóa ${deleting.name}`), ...s.activities].slice(0, 30),
                  }))
                    .then(() => {
                      setDeleting(null);
                      setMessage('Đã xóa cuộn nhựa.');
                    })
                    .catch(() => {})
                }
              >
                {saving ? 'Đang xóa…' : 'Xóa cuộn nhựa'}
              </button>
            </>
          }
        >
          {storageError && (
            <p className="error-text" role="alert">
              {storageError}
            </p>
          )}
          <p className="modal-description">
            Cuộn “{deleting.name}” sẽ được xóa khỏi kho. Bạn có thể xuất bản sao lưu trước khi xóa.
          </p>
        </Modal>
      )}
      {imported && (
        <Modal
          title="Khôi phục bản sao lưu?"
          close={() => setImported(null)}
          busy={saving}
          footer={
            <>
              <button className="button secondary" onClick={exportData}>
                Sao lưu hiện tại
              </button>
              <button
                className="button danger-button"
                disabled={saving}
                onClick={() =>
                  void commit(imported)
                    .then(() => {
                      if (importedFromLegacy) {
                        try {
                          localStorage.setItem(`nook.migrated.${userId}`, '1');
                        } catch {
                          /* Keep original local backup. */
                        }
                        setLegacy({ store: null, error: '' });
                      }
                      setImported(null);
                      setMessage('Đã khôi phục dữ liệu.');
                    })
                    .catch(() => {})
                }
              >
                {saving ? 'Đang khôi phục…' : 'Thay thế dữ liệu'}
              </button>
            </>
          }
        >
          {storageError && (
            <p className="error-text" role="alert">
              {storageError}
            </p>
          )}
          <p className="modal-description">
            Bản sao lưu có {imported.spools.length} cuộn nhựa. Kho hiện tại có {store.spools.length}{' '}
            cuộn và sẽ được thay thế hoàn toàn. Bản cũ trong trình duyệt vẫn được giữ lại.
          </p>
        </Modal>
      )}
      {help && (
        <Modal title="Chào mừng đến với Nook" close={() => setHelp(false)}>
          <div className="help-content">
            <p>Nook là portal cá nhân, tập hợp các ứng dụng phục vụ những nhu cầu khác nhau.</p>
            <h3>Bắt đầu với kho nhựa</h3>
            <p>
              Thêm cuộn filament, ghi nhận số gram đã dùng và xem lượng còn lại. Cuộn còn từ 20% trở
              xuống được đánh dấu sắp hết.
            </p>
            <h3>Sản phẩm đã in</h3>
            <p>
              Lưu ảnh thành phẩm, chất liệu, khối lượng, ngày in và ghi chú. Có thể kết hợp nhiều
              cuộn, ghi lượng dùng riêng cho từng cuộn; lượng nhựa trong kho không tự thay đổi.
            </p>
            <h3>Dữ liệu ở đâu?</h3>
            <p>
              Dữ liệu được lưu theo tài khoản của bạn. Đăng nhập trên thiết bị khác để truy cập;
              chọn Cập nhật dữ liệu để lấy thay đổi mới nhất. Vào Cài đặt để xuất hoặc nhập bản sao
              lưu.
            </p>
            <h3>Các ứng dụng khác</h3>
            <p>Ghi chú và Tài chính hiện là ý tưởng cho các phiên bản tiếp theo.</p>
          </div>
        </Modal>
      )}
      {message && (
        <div className="toast" role="status">
          <Icon icon={Check} size={18} />
          {message}
          <button aria-label="Đóng thông báo" onClick={() => setMessage('')}>
            <Icon icon={X} size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
