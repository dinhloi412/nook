import { newId } from '../../lib/id';
import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import type { Spool } from '../inventory/data';
import type { GalleryItem, Product, ProductDraft } from './products';
import { Modal } from '../../components/ui/Modal';
import { ProductPhotosField } from './ProductPhotosField';

function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function ProductForm({
  product,
  spools,
  save,
  close,
}: {
  product: Product | null;
  spools: Spool[];
  save: (draft: ProductDraft, photos?: GalleryItem[]) => Promise<void>;
  close: () => void;
}) {
  const [initial] = useState(() => ({
    name: product?.name ?? '',
    material: product?.material ?? 'Chưa xác định',
    weight: product?.weight ? String(product.weight) : '',
    printedAt: product?.printedAt ?? today(),
    notes: product?.notes ?? '',
  }));
  const [initialFilaments] = useState(() =>
    (product?.filaments ?? []).map((f) => ({
      key: newId(),
      spoolId: f.spoolId,
      grams: f.grams === null ? '' : String(f.grams),
    })),
  );
  const [filaments, setFilaments] = useState(initialFilaments);
  const [values, setValues] = useState(initial);
  const [initialPhotos] = useState<GalleryItem[]>(() =>
    (product?.photos ?? []).map((photo) => photo.fileName),
  );
  const [photos, setPhotos] = useState(initialPhotos);
  const photosChanged =
    photos.length !== initialPhotos.length || photos.some((item, i) => item !== initialPhotos[i]);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [discard, setDiscard] = useState(false);
  const summary = useRef<HTMLDivElement>(null);
  const lock = useRef(false);
  const dirty =
    photosChanged ||
    JSON.stringify(values) !== JSON.stringify(initial) ||
    JSON.stringify(filaments) !== JSON.stringify(initialFilaments);
  const closeDraft = () => {
    if (!lock.current) {
      if (dirty) setDiscard(true);
      else close();
    }
  };
  function update(key: keyof typeof values, value: string) {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  }
  function updateFilament(key: string, field: 'spoolId' | 'grams', value: string) {
    setFilaments((rows) => rows.map((row) => (row.key === key ? { ...row, [field]: value } : row)));
    setErrors((e) => ({ ...e, [`filament-${key}`]: undefined, [`usage-${key}`]: undefined }));
  }
  function addFilament() {
    const key = newId();
    setFilaments((rows) => [...rows, { key, spoolId: '', grams: '' }]);
    requestAnimationFrame(() => document.getElementById(`product-filament-${key}`)?.focus());
  }
  function removeFilament(key: string) {
    const index = filaments.findIndex((row) => row.key === key);
    const remaining = filaments.filter((row) => row.key !== key);
    setFilaments(remaining);
    setErrors((e) => {
      const next = { ...e };
      delete next[`filament-${key}`];
      delete next[`usage-${key}`];
      return next;
    });
    const target = remaining[Math.min(index, remaining.length - 1)];
    requestAnimationFrame(() =>
      document
        .getElementById(target ? `product-filament-${target.key}` : 'product-add-filament')
        ?.focus(),
    );
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (lock.current) return;
    const next: typeof errors = {};
    if (!values.name.trim()) next.name = 'Vui lòng nhập tên sản phẩm.';
    if (
      !values.printedAt ||
      !/^\d{4}-\d{2}-\d{2}$/.test(values.printedAt) ||
      !Number.isFinite(Date.parse(values.printedAt)) ||
      new Date(values.printedAt).toISOString().slice(0, 10) !== values.printedAt
    )
      next.printedAt = 'Vui lòng chọn ngày in hợp lệ.';
    if (
      values.weight &&
      (!Number.isFinite(+values.weight) || +values.weight < 0 || +values.weight > 1e7)
    )
      next.weight = 'Khối lượng phải từ 0 đến 10.000.000 g.';
    const seen = new Set<string>();
    for (const f of filaments) {
      if (!f.spoolId) next[`filament-${f.key}`] = 'Vui lòng chọn cuộn nhựa hoặc bỏ dòng này.';
      else if (seen.has(f.spoolId))
        next[`filament-${f.key}`] = 'Cuộn nhựa này đã được chọn. Gộp lượng dùng vào một dòng.';
      seen.add(f.spoolId);
      if (f.grams && (!Number.isFinite(+f.grams) || +f.grams <= 0 || +f.grams > 1e7))
        next[`usage-${f.key}`] = 'Nhập lượng dùng lớn hơn 0 hoặc để trống.';
    }
    setErrors(next);
    if (Object.keys(next).length) {
      requestAnimationFrame(() => summary.current?.focus());
      return;
    }
    lock.current = true;
    setSaving(true);
    setError('');
    try {
      await save(
        {
          ...values,
          name: values.name.trim(),
          notes: values.notes.trim(),
          weight: Number(values.weight),
          filaments: filaments.map((f) => ({
            spoolId: f.spoolId,
            grams: f.grams === '' ? null : Number(f.grams),
          })),
        },
        photosChanged ? photos : undefined,
      );
    } catch (error) {
      setError(
        error instanceof Error ? error.message : 'Không lưu được sản phẩm. Vui lòng thử lại.',
      );
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }
  const field = (key: keyof typeof values) => ({
    id: `product-${key}`,
    value: values[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      update(key, e.target.value),
    'aria-invalid': Boolean(errors[key]),
    'aria-describedby': errors[key] ? `product-error-${key}` : undefined,
  });
  const materials = [
    ...new Set([
      'Chưa xác định',
      'PLA',
      'PLA+',
      'PETG',
      'ABS',
      'ASA',
      'TPU',
      'PA',
      'PC',
      'Khác',
      values.material,
      ...spools.map((s) => s.material),
    ]),
  ];
  const errorField = (key: string) =>
    errors[key] && (
      <span className="field-error" id={`product-error-${key}`}>
        {errors[key]}
      </span>
    );
  const knownGrams = filaments.reduce(
    (sum, f) => sum + (Number.isFinite(+f.grams) && +f.grams > 0 ? +f.grams : 0),
    0,
  );
  const unknownGrams = filaments.filter((f) => f.grams === '').length;
  const footer = discard ? (
    <>
      <button
        type="button"
        className="button secondary"
        autoFocus
        onClick={() => setDiscard(false)}
      >
        Tiếp tục chỉnh sửa
      </button>
      <button type="button" className="button danger-button" onClick={close}>
        Bỏ thay đổi
      </button>
    </>
  ) : (
    <>
      <button type="button" className="button secondary" disabled={saving} onClick={closeDraft}>
        Hủy
      </button>
      <button type="submit" className="button primary" disabled={saving}>
        <Check size={18} aria-hidden="true" />
        {saving ? 'Đang lưu…' : 'Lưu sản phẩm'}
      </button>
    </>
  );
  return (
    <Modal
      title={product ? 'Chỉnh sửa sản phẩm' : 'Thêm sản phẩm đã in'}
      close={closeDraft}
      busy={saving}
      onSubmit={discard ? undefined : submit}
      noValidate
      footer={footer}
    >
      {discard ? (
        <div className="discard-panel">
          <h3>Bỏ các thay đổi chưa lưu?</h3>
          <p>Ảnh và thông tin vừa nhập chưa được lưu.</p>
        </div>
      ) : (
        <>
          {error && (
            <p className="error-text" role="alert">
              {error}
            </p>
          )}
          {Object.values(errors).some(Boolean) && (
            <div className="error-summary" ref={summary} role="alert" tabIndex={-1}>
              <strong>Kiểm tra thông tin sản phẩm</strong>
              <ul>
                {Object.entries(errors)
                  .filter(([, text]) => text)
                  .map(([key, text]) => (
                    <li key={key}>
                      <a
                        href={`#product-${key}`}
                        onClick={(e) => {
                          e.preventDefault();
                          document.getElementById(`product-${key}`)?.focus();
                        }}
                      >
                        {text}
                      </a>
                    </li>
                  ))}
              </ul>
            </div>
          )}
          <p className="form-hint">
            Lưu lại những điều bạn đã tạo nên. Các mục có dấu * là bắt buộc.
          </p>
          <fieldset disabled={saving}>
            <legend>Thông tin thành phẩm</legend>
            <div className="form-grid">
              <label className="span-2">
                Tên sản phẩm <span aria-hidden="true">*</span>
                <input
                  {...field('name')}
                  required
                  maxLength={80}
                  placeholder="Ví dụ: Chậu cây mini"
                  autoFocus
                  data-autofocus
                />
                {errorField('name')}
              </label>
              {filaments.length === 0 && (
                <label>
                  Chất liệu
                  <select {...field('material')}>
                    {materials.map((m) => (
                      <option key={m}>{m}</option>
                    ))}
                  </select>
                </label>
              )}
              <label className={filaments.length ? 'span-2' : undefined}>
                Ngày in <span aria-hidden="true">*</span>
                <input {...field('printedAt')} type="date" required />
                {errorField('printedAt')}
              </label>
              <label className="span-2">
                Khối lượng thành phẩm (g) <span className="optional-label">Tùy chọn</span>
                <input
                  {...field('weight')}
                  type="number"
                  min="0"
                  max="10000000"
                  step="0.01"
                  inputMode="decimal"
                  placeholder="Bổ sung sau khi cân"
                  aria-describedby={errors.weight ? 'product-error-weight' : 'product-weight-help'}
                />
                {errorField('weight')}
              </label>
              <p className="field-help span-2" id="product-weight-help">
                Lưu khối lượng thành phẩm, không tự trừ lượng nhựa trong kho.
              </p>
            </div>
          </fieldset>
          <fieldset disabled={saving} className="product-filaments">
            <legend>
              Nhựa đã sử dụng <span className="optional-label">Tùy chọn</span>
            </legend>
            <p className="field-help">
              Thêm từng cuộn để ghi lại các màu và chất liệu kết hợp trong sản phẩm.
            </p>
            {filaments.map((f, index) => {
              const selected =
                spools.find((s) => s.id === f.spoolId) ??
                product?.filaments.find((s) => s.spoolId === f.spoolId);
              return (
                <div className="product-filament-row" key={f.key}>
                  <label className="filament-select">
                    <span id={`product-filament-label-${f.key}`}>
                      Cuộn nhựa {index + 1} <span aria-hidden="true">*</span>
                    </span>
                    <select
                      aria-labelledby={`product-filament-label-${f.key}`}
                      id={`product-filament-${f.key}`}
                      required
                      value={f.spoolId}
                      aria-invalid={Boolean(errors[`filament-${f.key}`])}
                      aria-describedby={
                        errors[`filament-${f.key}`] ? `product-error-filament-${f.key}` : undefined
                      }
                      onChange={(e) => updateFilament(f.key, 'spoolId', e.target.value)}
                    >
                      <option value="">Chọn cuộn nhựa</option>
                      {f.spoolId && !spools.some((s) => s.id === f.spoolId) && (
                        <option value={f.spoolId}>
                          {selected?.name ?? 'Cuộn nhựa đã xóa khỏi kho'} · đã xóa khỏi kho
                        </option>
                      )}
                      {spools.map((s) => (
                        <option
                          key={s.id}
                          value={s.id}
                          disabled={filaments.some(
                            (other) => other.key !== f.key && other.spoolId === s.id,
                          )}
                        >
                          {s.name} · {s.material} · {s.brand}
                        </option>
                      ))}
                    </select>
                    {selected && (
                      <span className="filament-description">
                        <i
                          className="spool-color-dot"
                          style={{ background: selected.color }}
                          aria-hidden="true"
                        />
                        {selected.colorName} · {selected.material}
                      </span>
                    )}
                    {errorField(`filament-${f.key}`)}
                  </label>
                  <label className="filament-grams">
                    <span id={`product-usage-label-${f.key}`}>Lượng dùng cuộn {index + 1} (g)</span>
                    <input
                      aria-labelledby={`product-usage-label-${f.key}`}
                      id={`product-usage-${f.key}`}
                      type="number"
                      min="0.01"
                      max="10000000"
                      step="0.01"
                      inputMode="decimal"
                      placeholder="Chưa rõ"
                      value={f.grams}
                      aria-invalid={Boolean(errors[`usage-${f.key}`])}
                      aria-describedby={
                        errors[`usage-${f.key}`] ? `product-error-usage-${f.key}` : undefined
                      }
                      onChange={(e) => updateFilament(f.key, 'grams', e.target.value)}
                    />
                    {errorField(`usage-${f.key}`)}
                  </label>
                  <button
                    type="button"
                    className="icon-button filament-remove"
                    aria-label={`Bỏ cuộn nhựa ${index + 1}`}
                    onClick={() => removeFilament(f.key)}
                  >
                    <Trash2 size={17} aria-hidden="true" />
                  </button>
                </div>
              );
            })}
            <button
              id="product-add-filament"
              type="button"
              className="button secondary"
              disabled={filaments.length >= 100}
              onClick={addFilament}
            >
              <Plus size={17} aria-hidden="true" />
              Thêm cuộn nhựa
            </button>
            {filaments.length > 0 && (
              <p className="filament-total">
                {filaments.length} cuộn ·{' '}
                {unknownGrams === filaments.length ? (
                  'Chưa ghi lượng dùng'
                ) : (
                  <>
                    {unknownGrams === 0 ? 'Tổng lượng dùng' : 'Đã ghi lượng dùng'}:{' '}
                    <strong>
                      {knownGrams.toLocaleString('vi-VN', { maximumFractionDigits: 2 })} g
                    </strong>
                    {unknownGrams > 0 && ` · ${unknownGrams} cuộn chưa nhập lượng`}
                  </>
                )}
              </p>
            )}
          </fieldset>
          <ProductPhotosField
            existing={product?.photos ?? []}
            value={photos}
            onChange={setPhotos}
            changed={photosChanged}
            onReset={() => setPhotos(initialPhotos)}
            disabled={saving}
          />
          <fieldset disabled={saving}>
            <label>
              Ghi chú
              <textarea
                {...field('notes')}
                maxLength={1000}
                rows={3}
                placeholder="Thông số in, điều đã học được, ý tưởng lần sau…"
              />
            </label>
          </fieldset>
        </>
      )}
    </Modal>
  );
}
