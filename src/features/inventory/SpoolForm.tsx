import { newId } from '../../lib/id';
import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Check } from 'lucide-react';
import type { Spool } from './data';
import { Modal } from '../../components/ui/Modal';
import { PhotoPicker } from '../../components/media/PhotoPicker';

type Values = Record<
  | 'name'
  | 'brand'
  | 'material'
  | 'color'
  | 'colorName'
  | 'weight'
  | 'remaining'
  | 'price'
  | 'location'
  | 'notes',
  string
>;
type Errors = Partial<Record<keyof Values, string>>;
const labels: Partial<Record<keyof Values, string>> = {
  name: 'Tên cuộn nhựa',
  brand: 'Thương hiệu',
  colorName: 'Tên màu',
  weight: 'Khối lượng ban đầu (g)',
  remaining: 'Còn lại (g)',
  price: 'Giá mua cả cuộn (đ)',
};
function validate(v: Values): Errors {
  const errors: Errors = {};
  for (const key of ['name', 'brand', 'colorName'] as const)
    if (!v[key].trim()) errors[key] = `Vui lòng nhập ${labels[key]!.toLowerCase()}.`;
  if (!v.weight || !Number.isFinite(+v.weight) || +v.weight < 1)
    errors.weight = 'Khối lượng ban đầu phải từ 1 g trở lên.';
  if (!v.remaining || !Number.isFinite(+v.remaining) || +v.remaining < 0)
    errors.remaining = 'Nhập lượng còn lại từ 0 g trở lên.';
  else if (+v.remaining > +v.weight)
    errors.remaining = 'Lượng còn lại không được lớn hơn khối lượng ban đầu.';
  if (v.price && (!Number.isFinite(+v.price) || +v.price < 0))
    errors.price = 'Giá mua phải từ 0 đ trở lên.';
  return errors;
}
export function SpoolForm({
  spool,
  close,
  save,
}: {
  spool?: Spool;
  close: () => void;
  save: (s: Spool, photo?: File | null) => Promise<void>;
}) {
  const [initial] = useState<Values>(() => ({
    name: spool?.name ?? '',
    brand: spool?.brand ?? '',
    material: spool?.material ?? 'PLA',
    color: spool?.color ?? '#538c77',
    colorName: spool?.colorName ?? '',
    weight: String(spool?.weight ?? 1000),
    remaining: String(spool?.remaining ?? 1000),
    price: spool ? String(spool.price) : '',
    location: spool?.location ?? '',
    notes: spool?.notes ?? '',
  }));
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Errors>({});
  const [discard, setDiscard] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null | undefined>(undefined);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [moreOpen, setMoreOpen] = useState(
    Boolean(spool?.price || spool?.location || spool?.notes),
  );
  const summary = useRef<HTMLDivElement>(null);
  const dirty =
    photoFile !== undefined ||
    Object.keys(initial).some((k) => values[k as keyof Values] !== initial[k as keyof Values]);
  function update(key: keyof Values, value: string) {
    const next = { ...values, [key]: value };
    setValues(next);
    setErrors((previous) => {
      const current = validate(next);
      return Object.fromEntries(
        Object.keys(previous)
          .filter((k) => current[k as keyof Values])
          .map((k) => [k, current[k as keyof Values]]),
      );
    });
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    const nextErrors = validate(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      if (nextErrors.price) setMoreOpen(true);
      requestAnimationFrame(() => summary.current?.focus());
      return;
    }
    const strings = Object.fromEntries(
      Object.entries(values).map(([k, v]) => [k, v.trim()]),
    ) as Values;
    setSaving(true);
    setSaveError('');
    try {
      await save(
        {
          ...strings,
          id: spool?.id ?? newId(),
          weight: +values.weight,
          remaining: +values.remaining,
          price: +values.price,
          createdAt: spool?.createdAt ?? new Date().toISOString(),
          photo: spool?.photo ?? null,
        },
        photoFile,
      );
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Không lưu được. Vui lòng thử lại.');
    } finally {
      setSaving(false);
    }
  }
  const field = (key: keyof Values) => ({
    id: `spool-${key}`,
    name: key,
    value: values[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      update(key, e.target.value),
    'aria-invalid': !!errors[key],
    'aria-describedby': errors[key]
      ? `error-${key}`
      : key === 'remaining'
        ? 'remaining-help'
        : undefined,
  });
  const error = (key: keyof Values) =>
    errors[key] && (
      <span className="field-error" id={`error-${key}`}>
        {errors[key]}
      </span>
    );
  const requestClose = () => {
    if (!saving) {
      if (dirty) setDiscard(true);
      else close();
    }
  };
  const footer = discard ? (
    <>
      <button className="button secondary" autoFocus onClick={() => setDiscard(false)}>
        Tiếp tục chỉnh sửa
      </button>
      <button className="button danger-button" onClick={close}>
        Bỏ thay đổi
      </button>
    </>
  ) : (
    <>
      <button type="button" className="button secondary" disabled={saving} onClick={requestClose}>
        Hủy
      </button>
      <button className="button primary" type="submit" disabled={saving}>
        <Check size={18} aria-hidden="true" />
        {saving ? 'Đang lưu…' : 'Lưu cuộn nhựa'}
      </button>
    </>
  );
  return (
    <Modal
      title={spool ? 'Chỉnh sửa cuộn nhựa' : 'Thêm cuộn nhựa'}
      close={requestClose}
      busy={saving}
      footer={footer}
      onSubmit={discard ? undefined : submit}
      noValidate
    >
      {discard ? (
        <div className="discard-panel">
          <h3>Bỏ các thay đổi chưa lưu?</h3>
          <p>Thông tin vừa nhập chưa được lưu vào kho.</p>
        </div>
      ) : (
        <>
          {saveError && (
            <p className="error-text" role="alert">
              {saveError}
            </p>
          )}
          {Object.keys(errors).length > 0 && (
            <div className="error-summary" role="alert" ref={summary} tabIndex={-1}>
              <strong>Kiểm tra thông tin trước khi lưu</strong>
              <ul>
                {Object.entries(errors).map(([key, text]) => (
                  <li key={key}>
                    <a
                      href={`#spool-${key}`}
                      onClick={(e) => {
                        e.preventDefault();
                        document.getElementById(`spool-${key}`)?.focus();
                      }}
                    >
                      {text}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="form-hint">Các mục có dấu * là bắt buộc.</p>
          <fieldset disabled={saving}>
            <legend>Thông tin cuộn nhựa</legend>
            <div className="form-grid">
              <label className="span-2">
                Tên cuộn nhựa <span aria-hidden="true">*</span>
                <input
                  {...field('name')}
                  required
                  maxLength={80}
                  placeholder="Ví dụ: PLA trắng"
                  data-autofocus
                  autoFocus
                />
                {error('name')}
              </label>
              <label>
                Thương hiệu <span aria-hidden="true">*</span>
                <input {...field('brand')} required maxLength={60} placeholder="Bambu Lab, eSUN…" />
                {error('brand')}
              </label>
              <label>
                Loại nhựa
                <select {...field('material')}>
                  {[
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
                  ].map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </label>
              <label>
                Tên màu <span aria-hidden="true">*</span>
                <input {...field('colorName')} required maxLength={40} placeholder="Trắng ngà" />
                {error('colorName')}
              </label>
              <label>
                Màu hiển thị
                <input type="color" {...field('color')} />
              </label>
            </div>
          </fieldset>
          <PhotoPicker
            existing={spool?.photo}
            file={photoFile}
            onChange={setPhotoFile}
            disabled={saving}
          />
          <fieldset disabled={saving}>
            <legend>Khối lượng nhựa</legend>
            <div className="form-grid">
              <label>
                Khối lượng ban đầu (g) <span aria-hidden="true">*</span>
                <input
                  type="number"
                  {...field('weight')}
                  required
                  min="1"
                  step="0.01"
                  inputMode="decimal"
                />
                {error('weight')}
              </label>
              <label>
                Còn lại (g) <span aria-hidden="true">*</span>
                <input
                  type="number"
                  {...field('remaining')}
                  required
                  min="0"
                  max={+values.weight}
                  step="0.01"
                  inputMode="decimal"
                />
                {error('remaining')}
              </label>
              <p className="field-help span-2" id="remaining-help">
                Chỉ tính khối lượng nhựa, không gồm vỏ cuộn.
              </p>
            </div>
          </fieldset>
          <details
            className="optional-fields"
            open={moreOpen}
            onToggle={(event) => setMoreOpen(event.currentTarget.open)}
          >
            <summary>
              Giá mua, vị trí & ghi chú <span>Tùy chọn</span>
            </summary>
            <fieldset disabled={saving}>
              <label>
                Giá mua cả cuộn (đ)
                <input
                  type="number"
                  {...field('price')}
                  min="0"
                  step="1"
                  inputMode="numeric"
                  placeholder="Có thể bổ sung sau"
                />
                {error('price')}
              </label>
              <p className="field-help">
                Bỏ trống giá mua sẽ lưu 0 đ và không cộng vào giá trị tồn ước tính.
              </p>
              <label>
                Vị trí cất
                <input {...field('location')} maxLength={100} placeholder="Kệ A · Hộp 01" />
              </label>
              <label>
                Ghi chú
                <textarea
                  {...field('notes')}
                  maxLength={500}
                  rows={2}
                  placeholder="Thông tin bạn muốn ghi nhớ…"
                />
              </label>
            </fieldset>
          </details>
        </>
      )}
    </Modal>
  );
}
