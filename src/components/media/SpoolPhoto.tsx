import { useEffect, useRef, useState } from 'react';
import { Camera, RefreshCw, ZoomIn } from 'lucide-react';
import type { PhotoRef } from '../../features/inventory/data';
import { protectedPhotoUrl } from '../../lib/photos';
import type { PhotoCollection } from '../../lib/photos';
export function SpoolPhoto({
  photo,
  name,
  full = false,
  onOpen,
  collection = 'nook_spools',
}: {
  photo: PhotoRef;
  name: string;
  full?: boolean;
  onOpen?: () => void;
  collection?: PhotoCollection;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    let started = false;
    setUrl('');
    setError('');
    const load = async () => {
      if (started) return;
      started = true;
      try {
        const next = await protectedPhotoUrl(photo, full, attempt > 0, collection);
        if (!cancelled) setUrl(next);
      } catch {
        if (!cancelled) setError('Chưa tải được ảnh.');
      }
    };
    if (full || typeof IntersectionObserver === 'undefined') void load();
    else {
      const observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            observer.disconnect();
            void load();
          }
        },
        { rootMargin: '200px' },
      );
      if (host.current) observer.observe(host.current);
      return () => {
        cancelled = true;
        observer.disconnect();
      };
    }
    return () => {
      cancelled = true;
    };
  }, [photo.recordId, photo.fileName, full, attempt, collection]);
  const image = (
    <img
      src={url}
      alt={`Ảnh thực tế ${name}`}
      decoding="async"
      onError={() => {
        if (attempt === 0) setAttempt(1);
        else setError('Chưa tải được ảnh.');
      }}
    />
  );
  return (
    <div className={`spool-photo ${full ? 'full' : ''}`} ref={host}>
      {error ? (
        <div className="photo-state">
          <Camera size={24} aria-hidden="true" />
          <p>{error}</p>
          <button type="button" className="text-button" onClick={() => setAttempt((n) => n + 1)}>
            <RefreshCw size={15} aria-hidden="true" />
            Tải lại ảnh
          </button>
        </div>
      ) : url ? (
        onOpen ? (
          <button
            type="button"
            className="photo-view-button"
            aria-label={`Xem ảnh ${name}`}
            onClick={onOpen}
          >
            {image}
            <span aria-hidden="true">
              <ZoomIn size={18} />
            </span>
          </button>
        ) : (
          image
        )
      ) : (
        <div className="photo-state" role="status">
          <Camera size={24} aria-hidden="true" />
          <span>Đang tải ảnh…</span>
        </div>
      )}
    </div>
  );
}
