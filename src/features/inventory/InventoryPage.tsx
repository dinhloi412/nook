import {
  ArrowDownToLine,
  Check,
  ChevronDown,
  Disc3,
  Download,
  Grid2X2,
  List,
  Package,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  Wallet,
} from 'lucide-react';
import { Icon } from '../../components/ui/Icon';
import { SpoolArt } from './SpoolArt';
import { SpoolPhoto } from '../../components/media/SpoolPhoto';
import { SpoolList } from './SpoolList';
import { CollectionHeader, CollectionToolbar } from '../../components/collection/CollectionHeader';
import { currency, isLow, totals } from './data';
import type { Store, Spool } from './data';
import type { InventoryFilters } from './useInventoryFilters';
export function InventoryPage({
  store,
  saving,
  mobile,
  filters,
  onExport,
  onAdd,
  onPhoto,
  onEdit,
  onUsage,
  onDelete,
}: {
  store: Store;
  saving: boolean;
  mobile: boolean;
  filters: InventoryFilters;
  onExport: () => void;
  onAdd: () => void;
  onPhoto: (spool: Spool) => void;
  onEdit: (spool: Spool) => void;
  onUsage: (spool: Spool) => void;
  onDelete: (spool: Spool) => void;
}) {
  const stats = totals(store.spools);
  const {
    query,
    setQuery,
    material,
    setMaterial,
    lowOnly,
    setLowOnly,
    sort,
    setSort,
    inventoryView,
    changeInventoryView,
    metricsExpanded,
    setMetricsExpanded,
    filtered,
  } = filters;
  return (
    <>
      <CollectionHeader
        title="Kho nhựa 3D"
        actions={
          <>
            <button className="text-button" onClick={onExport}>
              <Icon icon={Download} size={16} />
              Xuất dữ liệu
            </button>
            <button className="button primary" disabled={saving} onClick={() => onAdd()}>
              <Icon icon={Plus} />
              Thêm cuộn nhựa
            </button>
          </>
        }
      />
      <div className="inventory-glance">
        <div>
          <strong>{stats.count} cuộn</strong>
          <span>
            {' '}
            · {(stats.remaining / 1000).toLocaleString('vi-VN', { maximumFractionDigits: 2 })} kg
            còn lại
          </span>
        </div>
        <button
          className="text-button"
          aria-expanded={metricsExpanded}
          aria-controls="inventory-statistics"
          onClick={() => setMetricsExpanded(!metricsExpanded)}
        >
          {metricsExpanded ? 'Thu gọn' : 'Thống kê'}
          <Icon icon={ChevronDown} size={16} />
        </button>
      </div>
      <div className="stat-grid" id="inventory-statistics" hidden={mobile && !metricsExpanded}>
        {[
          { label: 'Tổng số cuộn', value: stats.count, unit: 'cuộn', icon: Disc3 },
          {
            label: 'Khối lượng còn lại',
            value: (stats.remaining / 1000).toLocaleString('vi-VN', { maximumFractionDigits: 2 }),
            unit: 'kg',
            icon: Package,
          },
          { label: 'Cần bổ sung', value: stats.low, unit: 'cuộn ≤ 20%', icon: ArrowDownToLine },
          {
            label: 'Giá trị tồn ước tính',
            value: currency(stats.value),
            unit: '',
            hint: 'theo khối lượng còn lại',
            icon: Wallet,
          },
        ].map((s) => (
          <div className="stat-card" key={s.label}>
            <span className="stat-label">
              {s.label}
              <Icon icon={s.icon} />
            </span>
            <div className="stat-value">
              <strong>{s.value}</strong>
              {s.unit && <small>{s.unit}</small>}
            </div>
            {s.hint && <small className="stat-hint">{s.hint}</small>}
          </div>
        ))}
      </div>
      <section className="collection" aria-labelledby="inventory-collection-title">
        <h2 id="inventory-collection-title" className="inventory-visually-hidden">
          Danh sách cuộn nhựa
        </h2>
        <CollectionToolbar
          filters={
            <>
              <label className="search-field">
                <Icon icon={Search} />
                <input
                  aria-label="Tìm cuộn nhựa"
                  placeholder="Tìm tên, hãng, màu, vị trí…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
              <select
                aria-label="Lọc loại nhựa"
                value={material}
                onChange={(e) => setMaterial(e.target.value)}
              >
                <option value="all">Tất cả loại nhựa</option>
                {[...new Set(store.spools.map((s) => s.material))].sort().map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
              <select
                aria-label="Sắp xếp cuộn nhựa"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
              >
                <option value="newest">Mới thêm trước</option>
                <option value="oldest">Cũ nhất trước</option>
                <option value="remaining">Còn ít nhất trước</option>
                <option value="name">Tên A–Z</option>
              </select>
              <button
                className={`button filter-button ${lowOnly ? 'selected' : ''}`}
                aria-pressed={lowOnly}
                onClick={() => setLowOnly(!lowOnly)}
              >
                <Icon icon={SlidersHorizontal} size={16} />
                Sắp hết{lowOnly && <Icon icon={Check} size={14} />}
              </button>
            </>
          }
          summary={
            <>
              {filtered.length} / {store.spools.length} cuộn nhựa
              {(query || material !== 'all' || lowOnly) && (
                <button
                  className="text-button"
                  onClick={() => {
                    setQuery('');
                    setMaterial('all');
                    setLowOnly(false);
                  }}
                >
                  Xóa bộ lọc
                </button>
              )}
            </>
          }
          actions={
            <div className="inventory-view-switch" role="group" aria-label="Cách hiển thị kho nhựa">
              <button
                type="button"
                aria-pressed={inventoryView === 'list'}
                onClick={() => changeInventoryView('list')}
              >
                <Icon icon={List} size={17} />
                Danh sách
              </button>
              <button
                type="button"
                aria-pressed={inventoryView === 'cards'}
                onClick={() => changeInventoryView('cards')}
              >
                <Icon icon={Grid2X2} size={17} />
                Thẻ
              </button>
            </div>
          }
        />
        {inventoryView === 'list' ? (
          <SpoolList
            spools={filtered}
            saving={saving}
            onPhoto={onPhoto}
            onEdit={onEdit}
            onUsage={onUsage}
            onDelete={onDelete}
          />
        ) : (
          <div className="spool-grid">
            {filtered.map((s) => (
              <article className="spool-card" key={s.id}>
                <div
                  className="spool-visual"
                  style={{ '--spool-color': s.color } as React.CSSProperties}
                >
                  {s.material !== 'Chưa xác định' && (
                    <span className="material-tag">{s.material}</span>
                  )}
                  <>
                    {s.photo ? (
                      <SpoolPhoto photo={s.photo} name={s.name} onOpen={() => onPhoto(s)} />
                    ) : (
                      <SpoolArt color={s.color} />
                    )}
                  </>
                  <button
                    className="icon-button edit-spool"
                    disabled={saving}
                    aria-label={`Chỉnh sửa ${s.name}`}
                    onClick={() => onEdit(s)}
                  >
                    <Icon icon={Pencil} size={16} />
                  </button>
                </div>
                <div className="spool-details">
                  {s.brand !== 'Chưa xác định' &&
                    !s.name.toLocaleLowerCase().includes(s.brand.toLocaleLowerCase()) && (
                      <div className="spool-brand">{s.brand}</div>
                    )}
                  <h3>
                    <i
                      className="spool-color-dot"
                      style={{ background: s.color }}
                      aria-hidden="true"
                    />
                    {s.name}
                  </h3>
                  {!s.name.toLocaleLowerCase().includes(s.colorName.toLocaleLowerCase()) && (
                    <p className="spool-color-name">{s.colorName}</p>
                  )}
                  <div className="weight-label">
                    <strong>
                      {s.remaining.toLocaleString('vi-VN')}
                      <small> / {s.weight.toLocaleString('vi-VN')} g</small>
                    </strong>
                    <span className={isLow(s) ? 'low-text' : ''}>
                      {Math.round((s.remaining / s.weight) * 100)}%
                      {isLow(s) && (s.remaining === 0 ? ' · Đã hết' : ' · Sắp hết')}
                    </span>
                  </div>
                  <div
                    className={`progress ${isLow(s) ? 'low' : ''}`}
                    role="meter"
                    aria-label={`Lượng còn lại ${s.name}`}
                    aria-valuenow={s.remaining}
                    aria-valuemin={0}
                    aria-valuemax={s.weight}
                  >
                    <span style={{ width: `${(s.remaining / s.weight) * 100}%` }} />
                  </div>
                  <div className="spool-actions">
                    <button onClick={() => onUsage(s)} disabled={saving || s.remaining === 0}>
                      <Icon icon={Plus} size={15} />
                      {s.remaining === 0 ? 'Đã dùng hết' : 'Ghi nhận sử dụng'}
                    </button>
                    <button
                      aria-label={`Xóa ${s.name}`}
                      className="delete-button"
                      disabled={saving}
                      onClick={() => onDelete(s)}
                    >
                      <Icon icon={Trash2} size={16} />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
        {!filtered.length && (
          <div className="empty-state">
            <Icon icon={Disc3} size={40} />
            <h3>
              {store.spools.length
                ? 'Chưa tìm thấy cuộn phù hợp'
                : 'Kho nhựa đang chờ sắc màu đầu tiên'}
            </h3>
            <p>
              {store.spools.length
                ? 'Thử từ khóa khác hoặc bỏ bộ lọc.'
                : 'Thêm cuộn nhựa để bắt đầu quản lý bộ sưu tập của bạn.'}
            </p>
            <button
              className="button primary"
              onClick={() => {
                if (store.spools.length) {
                  setQuery('');
                  setMaterial('all');
                  setLowOnly(false);
                } else onAdd();
              }}
            >
              {store.spools.length ? 'Xóa bộ lọc' : 'Thêm cuộn đầu tiên'}
            </button>
          </div>
        )}
      </section>
    </>
  );
}
