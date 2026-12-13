import type { Ref } from 'react';
import { Menu, ChevronRight } from 'lucide-react';
import { Icon } from '../ui/Icon';
import { pageTitles } from '../../app/navigation';
import type { Page } from '../../app/navigation';
export function Topbar({
  menuButtonRef,
  menu,
  page,
  name,
  storageError,
  saving,
  toggleMenu,
  openSettings,
}: {
  menuButtonRef: Ref<HTMLButtonElement>;
  menu: boolean;
  page: Page;
  name: string;
  storageError: string;
  saving: boolean;
  toggleMenu: () => void;
  openSettings: () => void;
}) {
  return (
    <header className="topbar">
      <div className="breadcrumb">
        <button
          ref={menuButtonRef}
          aria-controls="portal-navigation"
          className="icon-button mobile-menu"
          aria-label="Mở điều hướng"
          aria-expanded={menu}
          onClick={() => toggleMenu()}
        >
          <Icon icon={Menu} />
        </button>
        {page !== 'home' && (
          <>
            <span>Không gian cá nhân</span>
            <Icon icon={ChevronRight} size={14} />
          </>
        )}
        <strong>{pageTitles[page]}</strong>
      </div>
      <div className="topbar-right">
        <span className={`local-status ${storageError ? 'save-error' : ''}`}>
          <i />
          {page === 'products'
            ? 'Bộ sưu tập riêng tư'
            : storageError
              ? 'Chưa lưu được dữ liệu'
              : saving
                ? 'Đang lưu…'
                : 'Đã cập nhật'}
        </span>
        <button
          className="avatar-button"
          aria-label="Mở cài đặt cá nhân"
          onClick={() => openSettings()}
        >
          {name === 'bạn' ? 'N' : name.charAt(0).toUpperCase()}
        </button>
      </div>
    </header>
  );
}
