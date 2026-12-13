import { Plus, ArrowUpRight } from 'lucide-react';
import { Icon } from '../../components/ui/Icon';
import { CollectionHeader } from '../../components/collection/CollectionHeader';
import { CollectionList, CollectionRow } from '../../components/collection/CollectionList';
import { applications } from '../../app/navigation';
import { totals } from '../inventory/data';
import type { Spool } from '../inventory/data';
export function ApplicationsPage({
  spools,
  saving,
  onAdd,
}: {
  spools: Spool[];
  saving: boolean;
  onAdd: () => void;
}) {
  const stats = totals(spools);
  return (
    <div className="applications-page">
      <CollectionHeader title="Ứng dụng" />
      <CollectionList label="Danh sách ứng dụng" className="application-collection">
        {applications.map((a) => (
          <CollectionRow
            key={a.id}
            thumbnail={<Icon icon={a.icon} size={24} />}
            identity={
              <>
                <h2>
                  <a className="app-title-link" href={`#${a.id}`}>
                    {a.title}
                  </a>
                </h2>
                <p>{a.description}</p>
              </>
            }
            information={
              a.id === 'filament' ? (
                <span className="application-summary">
                  {stats.count} cuộn ·{' '}
                  {(stats.remaining / 1000).toLocaleString('vi-VN', { maximumFractionDigits: 2 })}{' '}
                  kg còn lại
                </span>
              ) : null
            }
            actions={
              <>
                {a.id === 'filament' && (
                  <button
                    className="text-button app-quick-add"
                    disabled={saving}
                    onClick={() => onAdd()}
                  >
                    <Icon icon={Plus} size={16} />
                    Thêm cuộn
                  </button>
                )}
                <a className="app-open-link" href={`#${a.id}`} aria-label={`Mở ${a.title}`}>
                  <Icon icon={ArrowUpRight} size={19} />
                </a>
              </>
            }
          />
        ))}
      </CollectionList>
    </div>
  );
}
