import type { RefObject } from 'react';
import { Download, Upload, RefreshCw, LogOut } from 'lucide-react';
import { Icon } from '../../components/ui/Icon';
import type { Store } from '../inventory/data';
export function SettingsPage({
  store,
  email,
  saving,
  importError,
  inputRef,
  onRename,
  onExport,
  onImport,
  onReload,
  onLogout,
}: {
  store: Store;
  email: string;
  saving: boolean;
  importError: string;
  inputRef: RefObject<HTMLInputElement | null>;
  onRename: (name: string) => void;
  onExport: () => void;
  onImport: (file?: File) => Promise<void>;
  onReload: () => void;
  onLogout: () => void;
}) {
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">THEO CÁCH CỦA BẠN</p>
          <h1>Cài đặt không gian</h1>
          <p>Một vài điều nhỏ để nơi này mang dấu ấn của bạn.</p>
        </div>
      </div>
      <section className="settings-card">
        <h2>Thông tin cá nhân</h2>
        <p>Tên này được dùng trong lời chào trên trang chủ.</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const name = String(f.get('name')).trim();
            if (name) {
              onRename(name);
            }
          }}
        >
          <label>
            Tên hiển thị
            <input name="name" required maxLength={40} defaultValue={store.name} />
          </label>
          <button className="button primary" disabled={saving}>
            {saving ? 'Đang lưu…' : 'Lưu thay đổi'}
          </button>
        </form>
      </section>
      <section className="settings-card">
        <h2>Dữ liệu & sao lưu</h2>
        <p>
          Kho nhựa, lịch sử và tên hiển thị được lưu theo tài khoản của bạn. Đăng nhập cùng tài
          khoản trên thiết bị khác để tiếp tục sử dụng. Bạn có thể tải bản sao lưu thông tin về máy
          bất cứ lúc nào. Bản JSON chỉ sao lưu kho nhựa, lịch sử và tên hiển thị, chưa bao gồm bộ
          sưu tập thành phẩm hay tệp ảnh. Sao lưu toàn bộ PocketBase để giữ cả sản phẩm và ảnh.
        </p>
        <div className="settings-actions">
          <button className="button secondary" onClick={onExport}>
            <Icon icon={Download} />
            Xuất bản sao lưu
          </button>
          <button
            className="button secondary"
            disabled={saving}
            onClick={() => inputRef.current?.click()}
          >
            <Icon icon={Upload} />
            Nhập bản sao lưu
          </button>
        </div>
        {importError && (
          <p className="error-text import-error" role="alert">
            {importError}
          </p>
        )}
        <input
          type="file"
          aria-label="Chọn bản sao lưu Nook"
          accept=".json,application/json"
          hidden
          ref={inputRef}
          onChange={(e) => void onImport(e.target.files?.[0])}
        />
      </section>
      <section className="settings-card">
        <h2>Tài khoản & kết nối</h2>
        <p>Đã đăng nhập: {email}. Dữ liệu được bảo vệ theo tài khoản.</p>
        <div className="settings-actions">
          <button className="button secondary" disabled={saving} onClick={() => onReload()}>
            <Icon icon={RefreshCw} />
            Cập nhật dữ liệu
          </button>
          <button className="button secondary" disabled={saving} onClick={onLogout}>
            <Icon icon={LogOut} />
            Đăng xuất
          </button>
        </div>
      </section>
    </>
  );
}
