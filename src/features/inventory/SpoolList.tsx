import { Disc3, Pencil, Plus, Trash2 } from 'lucide-react';
import { isLow } from './data';
import type { Spool } from './data';
import { SpoolPhoto } from '../../components/media/SpoolPhoto';
import { CollectionList, CollectionRow } from '../../components/collection/CollectionList';

type Props = {
  spools: Spool[];
  saving: boolean;
  onPhoto: (spool: Spool) => void;
  onEdit: (spool: Spool) => void;
  onUsage: (spool: Spool) => void;
  onDelete: (spool: Spool) => void;
};

export function SpoolList({ spools, saving, onPhoto, onEdit, onUsage, onDelete }: Props) {
  return (
    <CollectionList label="Danh sách cuộn nhựa">
      {spools.map((spool) => {
        const percent = Math.round((spool.remaining / spool.weight) * 100);
        const metadata = [spool.brand, spool.material, spool.colorName].filter(
          (value) =>
            value &&
            value !== 'Chưa xác định' &&
            !spool.name.toLocaleLowerCase().includes(value.toLocaleLowerCase()),
        );
        const amount = spool.remaining.toLocaleString('vi-VN');
        const weight = spool.weight.toLocaleString('vi-VN');
        return (
          <CollectionRow
            key={spool.id}
            thumbnail={
              spool.photo ? (
                <SpoolPhoto photo={spool.photo} name={spool.name} onOpen={() => onPhoto(spool)} />
              ) : (
                <Disc3 size={34} color={spool.color} aria-hidden="true" />
              )
            }
            identity={
              <>
                <h3>
                  <i
                    className="spool-color-dot"
                    style={{ background: spool.color }}
                    aria-hidden="true"
                  />
                  {spool.name}
                </h3>
                {metadata.length > 0 && <p>{metadata.join(' · ')}</p>}
              </>
            }
            information={
              <>
                <div className="spool-row-amount">
                  <span>
                    <strong>{amount}</strong>
                    <small> / {weight} g</small>
                  </span>
                  <span className={isLow(spool) ? 'low-text' : ''}>
                    {isLow(spool) ? (spool.remaining === 0 ? 'Đã hết' : 'Sắp hết') : `${percent}%`}
                  </span>
                </div>
                <div
                  className={`progress ${isLow(spool) ? 'low' : ''}`}
                  role="meter"
                  aria-label={`Lượng còn lại ${spool.name}`}
                  aria-valuemin={0}
                  aria-valuemax={spool.weight}
                  aria-valuenow={spool.remaining}
                  aria-valuetext={`${amount} trên ${weight} g, ${percent}%`}
                >
                  <span style={{ width: `${percent}%` }} />
                </div>
              </>
            }
            actions={
              <>
                <button
                  type="button"
                  className="spool-row-use"
                  aria-label={`Ghi nhận sử dụng ${spool.name}`}
                  title="Ghi nhận sử dụng"
                  disabled={saving || spool.remaining === 0}
                  onClick={() => onUsage(spool)}
                >
                  <Plus size={18} aria-hidden="true" />
                  <span>Ghi nhận</span>
                </button>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`Chỉnh sửa ${spool.name}`}
                  title="Chỉnh sửa"
                  disabled={saving}
                  onClick={() => onEdit(spool)}
                >
                  <Pencil size={17} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="icon-button delete-button"
                  aria-label={`Xóa ${spool.name}`}
                  title="Xóa cuộn nhựa"
                  disabled={saving}
                  onClick={() => onDelete(spool)}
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
