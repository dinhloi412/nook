import type { Ref } from 'react';
import { X, Grid2X2, SlidersHorizontal, Home, Settings, CircleHelp } from 'lucide-react';
import { Icon } from '../ui/Icon';
import { applications } from '../../app/navigation';
import type { Page } from '../../app/navigation';
export function Sidebar({
  sidebarRef,
  mobile,
  menu,
  page,
  name,
  email,
  close,
  onHelp,
}: {
  sidebarRef: Ref<HTMLElement>;
  mobile: boolean;
  menu: boolean;
  page: Page;
  name: string;
  email: string;
  close: () => void;
  onHelp: () => void;
}) {
  return (
    <aside
      ref={sidebarRef}
      id="portal-navigation"
      inert={mobile && !menu}
      role={mobile && menu ? 'dialog' : undefined}
      aria-modal={mobile && menu ? true : undefined}
      aria-label="Điều hướng không gian"
      className={`sidebar ${menu ? 'open' : ''}`}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest('a[href]')) close();
      }}
    >
      <button
        className="icon-button sidebar-close"
        aria-label="Đóng điều hướng"
        onClick={() => close()}
      >
        <Icon icon={X} />
      </button>
      <a className="brand" href="#home">
        <span className="brand-mark">
          <Grid2X2 size={23} />
        </span>
        nook<span className="brand-dot">.</span>
      </a>
      <div className="workspace">
        <span className="workspace-avatar">N</span>
        <div>
          <strong>Không gian cá nhân</strong>
          <span>Chỉ dành cho bạn</span>
        </div>
        <Icon icon={SlidersHorizontal} size={15} />
      </div>
      <p className="nav-label">KHÔNG GIAN</p>
      <nav>
        {[
          { id: 'home', text: 'Tổng quan', icon: Home },
          { id: 'apps', text: 'Ứng dụng', icon: Grid2X2 },
        ].map((n) => (
          <a
            key={n.id}
            href={`#${n.id}`}
            className={`nav-item ${page === n.id ? 'active' : ''}`}
            aria-current={page === n.id ? 'page' : undefined}
          >
            <Icon icon={n.icon} />
            {n.text}
            {n.id === 'apps' && (
              <span className="nav-count" aria-hidden="true">
                {applications.length}
              </span>
            )}
          </a>
        ))}
        <p className="nav-label app-label">ỨNG DỤNG CỦA BẠN</p>
        {applications.map((app) => (
          <a
            key={app.id}
            className={`nav-item ${page === app.id ? 'active' : ''}`}
            aria-current={page === app.id ? 'page' : undefined}
            href={`#${app.id}`}
          >
            <Icon icon={app.icon} />
            {app.title}
            <span className="nav-dot" />
          </a>
        ))}
      </nav>
      <div className="sidebar-bottom">
        <a
          className={`nav-item ${page === 'settings' ? 'active' : ''}`}
          aria-current={page === 'settings' ? 'page' : undefined}
          href="#settings"
        >
          <Icon icon={Settings} />
          Cài đặt
        </a>
        <button
          className="nav-item"
          onClick={() => {
            close();
            onHelp();
          }}
        >
          <Icon icon={CircleHelp} />
          Trợ giúp
        </button>
        <div className="profile">
          <span className="profile-avatar">
            {name === 'bạn' ? 'N' : name.charAt(0).toUpperCase()}
          </span>
          <div>
            <strong>{name === 'bạn' ? 'Không gian của tôi' : name}</strong>
            <span>{email}</span>
          </div>
        </div>
      </div>
    </aside>
  );
}
