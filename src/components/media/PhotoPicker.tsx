import { useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, Trash2 } from 'lucide-react';
import type { PhotoRef } from '../../features/inventory/data';
import { PHOTO_ACCEPT, validatePhotoFile } from '../../lib/photos';
import type { PhotoCollection } from '../../lib/photos';
import { SpoolPhoto } from './SpoolPhoto';
export function PhotoPicker({
  existing,
  file,
  onChange,
  disabled,
  collection = 'nook_spools',
}: {
  existing?: PhotoRef | null;
  file: File | null | undefined;
  onChange: (file: File | null | undefined) => void;
  disabled: boolean;
  collection?: PhotoCollection;
}) {
  const gallery = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    if (!file) {
      setPreview('');
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const hasPhoto = Boolean(file || (file === undefined && existing));
  function select(input: HTMLInputElement) {
    const next = input.files?.[0];
    input.value = '';
    if (!next) return;
    const error = validatePhotoFile(next);
    setError(error);
    if (!error) onChange(next);
  }
  return (
    <fieldset className="photo-picker" disabled={disabled}>
      <legend>
        Ảnh thực tế <span>Tùy chọn</span>
      </legend>
      <div className="photo-picker-row">
        <div className="photo-preview">
          {preview ? (
            <img
              src={preview}
              alt={
                collection === 'nook_products'
                  ? 'Ảnh thành phẩm vừa chọn'
                  : 'Ảnh cuộn nhựa vừa chọn'
              }
            />
          ) : file === undefined && existing ? (
            <SpoolPhoto
              photo={existing}
              name={
                collection === 'nook_products'
                  ? 'thành phẩm đang chỉnh sửa'
                  : 'cuộn nhựa đang chỉnh sửa'
              }
              collection={collection}
            />
          ) : (
            <Camera size={28} aria-hidden="true" />
          )}
        </div>
        <div className="photo-picker-controls">
          <div className="photo-picker-actions">
            <button
              type="button"
              className="button secondary"
              onClick={() => gallery.current?.click()}
            >
              <ImagePlus size={17} aria-hidden="true" />
              {hasPhoto ? 'Đổi ảnh' : 'Chọn ảnh'}
            </button>
            <button
              type="button"
              className="button secondary"
              onClick={() => camera.current?.click()}
            >
              <Camera size={17} aria-hidden="true" />
              Chụp ảnh
            </button>
            {hasPhoto && (
              <button
                type="button"
                className="text-button photo-remove"
                onClick={() => {
                  setError('');
                  onChange(existing ? null : undefined);
                }}
              >
                <Trash2 size={15} aria-hidden="true" />
                Bỏ ảnh
              </button>
            )}
            {file !== undefined && existing && (
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  setError('');
                  onChange(undefined);
                }}
              >
                Giữ ảnh cũ
              </button>
            )}
          </div>
          <p className="field-help">
            JPG, PNG, WebP · tối đa 10 MB.
            <br />
            Ảnh chỉ được tải lên khi bạn bấm Lưu.
          </p>
          {file && <p className="photo-file-name">{file.name}</p>}
          {file === null && existing && (
            <p className="field-help">Ảnh hiện tại sẽ được xóa khi lưu.</p>
          )}
        </div>
      </div>
      <input
        ref={gallery}
        type="file"
        accept={PHOTO_ACCEPT}
        aria-label="Chọn ảnh thực tế"
        hidden
        onChange={(e) => select(e.currentTarget)}
      />
      <input
        ref={camera}
        type="file"
        accept={PHOTO_ACCEPT}
        capture="environment"
        aria-label="Chụp ảnh thực tế"
        hidden
        onChange={(e) => select(e.currentTarget)}
      />
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
    </fieldset>
  );
}
