import { applications } from '../../app/navigation';
import { ArrowUpRight, ChevronDown, Clock3, Plus } from 'lucide-react';
import { totals } from '../inventory/data';
import type { Activity, Spool } from '../inventory/data';

export function HomeOverview({
  name,
  spools,
  activities,
  busy,
  onAddSpool,
  onLowStock,
}: {
  name: string;
  spools: Spool[];
  activities: Activity[];
  busy: boolean;
  onAddSpool: () => void;
  onLowStock: () => void;
}) {
  const stats = totals(spools);
  const now = new Date();
  const date = new Intl.DateTimeFormat('vi-VN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(now);
  return (
    <div className="overview-content">
      <div className="overview-heading">
        <div>
          <p className="overview-date">{date}</p>
          <h1>Chào {name}.</h1>
          <p>Tiếp tục với những điều bạn đang làm.</p>
        </div>
        <button type="button" className="button primary" disabled={busy} onClick={onAddSpool}>
          <Plus size={18} aria-hidden="true" />
          Thêm cuộn nhựa
        </button>
      </div>
      <section className="overview-launchers" aria-labelledby="overview-apps-title">
        <div className="overview-section-heading">
          <h2 id="overview-apps-title">Ứng dụng</h2>
          <a href="#apps">
            Xem tất cả
            <ArrowUpRight size={15} aria-hidden="true" />
          </a>
        </div>
        <div className="overview-apps">
          {applications.map((app) => (
            <a
              key={app.id}
              className="overview-app"
              href={`#${app.id}`}
              aria-label={`Mở ${app.title}`}
            >
              <span className={`overview-app-icon${app.id === 'products' ? ' products' : ''}`}>
                <app.icon size={25} strokeWidth={1.5} aria-hidden="true" />
              </span>
              <div>
                <h3>{app.title}</h3>
                {app.id === 'filament' ? (
                  <p>
                    {stats.count} cuộn <span aria-hidden="true">·</span>{' '}
                    {(stats.remaining / 1000).toLocaleString('vi-VN', { maximumFractionDigits: 2 })}{' '}
                    kg còn lại
                  </p>
                ) : (
                  <p>Bộ sưu tập những điều bạn tạo nên.</p>
                )}
              </div>
              <ArrowUpRight size={19} aria-hidden="true" />
            </a>
          ))}
        </div>
      </section>
      {stats.low > 0 && (
        <div className="overview-attention">
          <div>
            <span className="overview-attention-dot" aria-hidden="true" />
            <p>
              <strong>{stats.low} cuộn nhựa sắp hết</strong>
              <span>Còn từ 20% trở xuống.</span>
            </p>
          </div>
          <button type="button" onClick={onLowStock}>
            Kiểm tra
            <ArrowUpRight size={16} aria-hidden="true" />
          </button>
        </div>
      )}
      {activities.length > 0 && (
        <details className="overview-recent">
          <summary>
            <span>
              <Clock3 size={17} aria-hidden="true" />
              Hoạt động gần đây
            </span>
            <ChevronDown size={17} aria-hidden="true" />
          </summary>
          <ul>
            {activities.slice(0, 3).map((a) => (
              <li key={a.id}>
                <p>{a.text}</p>
                <time dateTime={a.at}>
                  {new Date(a.at).toLocaleString('vi-VN', {
                    day: '2-digit',
                    month: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </time>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
