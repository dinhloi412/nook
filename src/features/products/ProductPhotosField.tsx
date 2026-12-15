import { newId } from '../../lib/id';
import { useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, RotateCcw, Star, Trash2 } from 'lucide-react';
import { SpoolPhoto } from '../../components/media/SpoolPhoto';
import { PHOTO_ACCEPT, preparePhoto, validatePhotoFile } from '../../lib/photos';
import type { PhotoRef } from '../inventory/data';
import { MAX_PRODUCT_PHOTOS } from './products';
import type { GalleryItem } from './products';

function LocalPreview({ file, position }: { file: File; position: number }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  return url ? <img src={url} alt={`Ảnh ${position} vừa chọn`} /> : null;
}

export function ProductPhotosField({
  existing,
  value,
  onChange,
  changed,
  onReset,
  disabled,
}: {
  existing: PhotoRef[];
  value: GalleryItem[];
  onChange: (photos: GalleryItem[]) => void;
  changed: boolean;
  onReset: () => void;
  disabled: boolean;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const [keys] = useState(() => new WeakMap<File, string>());
  const [error, setError] = useState('');
  const [preparing, setPreparing] = useState(false);
  const latest = useRef(value);
  latest.current = value;
  const full = value.length >= MAX_PRODUCT_PHOTOS || preparing;
  function keyOf(item: GalleryItem) {
    if (typeof item === 'string') return item;
    if (!keys.has(item)) keys.set(item, newId());
    return keys.get(item)!;
  }
  async function add(input: HTMLInputElement) {
    const files = [...(input.files ?? [])];
    input.value = '';
    if (!files.length) return;
    setPreparing(true);
    const problems = new Set<string>();
    const valid: File[] = [];
    for (const original of files) {
      const file = await preparePhoto(original);
      const problem = validatePhotoFile(file);
      if (problem) problems.add(`${original.name}: ${problem}`);
      else valid.push(file);
    }
    setPreparing(false);
    const room = MAX_PRODUCT_PHOTOS - latest.current.length;
    if (valid.length > room)
      problems.add(`Mỗi sản phẩm tối đa ${MAX_PRODUCT_PHOTOS} ảnh, phần dư chưa được thêm.`);
    setError([...problems].join(' '));
    if (valid.length && room > 0) onChange([...latest.current, ...valid.slice(0, room)]);
  }
  function change(next: GalleryItem[]) {
    setError('');
    onChange(next);
  }
  return (
    <fieldset className="photo-picker" disabled={disabled}>
      <legend>
        Ảnh thực tế <span>Tùy chọn</span>
      </legend>
      {value.length > 0 && (
        <ul className="photo-tiles">
          {value.map((item, index) => {
            const saved =
              typeof item === 'string' && existing.find((photo) => photo.fileName === item);
            return (
              <li key={keyOf(item)}>
                <div className="photo-tile-image">
                  {typeof item !== 'string' ? (
                    <LocalPreview file={item} position={index + 1} />
                  ) : (
                    saved && (
                      <SpoolPhoto
                        photo={saved}
                        name={`thành phẩm ${index + 1}`}
                        collection="nook_products"
                      />
                    )
                  )}
                </div>
                <div className="photo-tile-actions">
                  {index === 0 ? (
                    <span className="photo-cover">Ảnh bìa</span>
                  ) : (
                    <button
                      type="button"
                      className="icon-button"
                      aria-label={`Đặt ảnh ${index + 1} làm ảnh bìa`}
                      title="Đặt làm ảnh bìa"
                      onClick={() => change([item, ...value.filter((other) => other !== item)])}
                    >
                      <Star size={16} aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    className="icon-button photo-remove"
                    aria-label={`Bỏ ảnh ${index + 1}`}
                    title="Bỏ ảnh"
                    onClick={() => change(value.filter((other) => other !== item))}
                  >
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <div className="photo-picker-actions">
        <button
          type="button"
          className="button secondary"
          disabled={full}
          onClick={() => picker.current?.click()}
        >
          <ImagePlus size={17} aria-hidden="true" />
          Chọn ảnh
        </button>
        <button
          type="button"
          className="button secondary"
          disabled={full}
          onClick={() => camera.current?.click()}
        >
          <Camera size={17} aria-hidden="true" />
          Chụp ảnh
        </button>
        {changed && existing.length > 0 && (
          <button
            type="button"
            className="text-button"
            onClick={() => {
              setError('');
              onReset();
            }}
          >
            <RotateCcw size={15} aria-hidden="true" />
            Hoàn tác thay đổi ảnh
          </button>
        )}
      </div>
      <p className="field-help">
        {value.length}/{MAX_PRODUCT_PHOTOS} ảnh · JPG, PNG, WebP · mỗi ảnh tối đa 10 MB.
        <br />
        Ảnh được thu nhỏ trước khi tải lên và chỉ gửi khi bạn bấm Lưu.
      </p>
      <input
        ref={picker}
        type="file"
        multiple
        accept={PHOTO_ACCEPT}
        aria-label="Chọn ảnh sản phẩm"
        hidden
        onChange={(e) => add(e.currentTarget)}
      />
      <input
        ref={camera}
        type="file"
        accept={PHOTO_ACCEPT}
        capture="environment"
        aria-label="Chụp ảnh sản phẩm"
        hidden
        onChange={(e) => add(e.currentTarget)}
      />
      {preparing && (
        <p className="field-help" role="status">
          Đang xử lý ảnh…
        </p>
      )}
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
    </fieldset>
  );
}
