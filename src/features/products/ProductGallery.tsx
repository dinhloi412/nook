import { useState } from 'react';
import type { KeyboardEvent } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { SpoolPhoto } from '../../components/media/SpoolPhoto';
import type { PhotoRef } from '../inventory/data';

export function ProductGallery({ photos, name }: { photos: PhotoRef[]; name: string }) {
  const [index, setIndex] = useState(0);
  const count = photos.length;
  const photo = photos[index];
  const step = (offset: number) => setIndex((current) => (current + offset + count) % count);
  function onKeyDown(event: KeyboardEvent) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    step(event.key === 'ArrowLeft' ? -1 : 1);
  }
  return (
    <div
      className="product-gallery"
      role="group"
      aria-label={`Ảnh của ${name}`}
      onKeyDown={count > 1 ? onKeyDown : undefined}
    >
      <div className="product-gallery-stage">
        <SpoolPhoto
          key={photo.fileName}
          photo={photo}
          name={count > 1 ? `${name}, ảnh ${index + 1}/${count}` : name}
          collection="nook_products"
          full
        />
        {count > 1 && (
          <>
            <button
              type="button"
              className="icon-button product-gallery-arrow previous"
              aria-label="Ảnh trước"
              onClick={() => step(-1)}
            >
              <ChevronLeft size={20} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="icon-button product-gallery-arrow next"
              aria-label="Ảnh sau"
              onClick={() => step(1)}
            >
              <ChevronRight size={20} aria-hidden="true" />
            </button>
            <span className="product-gallery-count" aria-live="polite">
              {index + 1} / {count}
            </span>
          </>
        )}
      </div>
      {count > 1 && (
        <ul className="product-gallery-thumbs">
          {photos.map((thumbnail, position) => (
            <li key={thumbnail.fileName}>
              <SpoolPhoto
                photo={thumbnail}
                name={`thu nhỏ ${position + 1}`}
                collection="nook_products"
              />
              {/* Laid over the photo so its retry button is never nested inside this one. */}
              <button
                type="button"
                aria-label={`Xem ảnh ${position + 1}`}
                aria-current={position === index ? 'true' : undefined}
                onClick={() => setIndex(position)}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
