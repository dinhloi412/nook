import { ExternalLink } from 'lucide-react';

const urlPattern = /(https?:\/\/[^\s<>"']+)/g;
function sourceLink(value: string, key: number) {
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol)) return value;
    const host = url.hostname.replace(/^www\./, '');
    const label = host === 'makerworld.com' ? 'Xem mẫu MakerWorld' : `Mở ${host}`;
    return (
      <a
        key={key}
        className="product-source-link"
        href={url.href}
        target="_blank"
        rel="noopener noreferrer"
      >
        {label}
        <ExternalLink size={14} aria-hidden="true" />
      </a>
    );
  } catch {
    return value;
  }
}
export function ProductNotes({ notes, compact = false }: { notes: string; compact?: boolean }) {
  if (!compact)
    return (
      <p className="product-note-full">
        {notes.split(urlPattern).map((part, index) => (index % 2 ? sourceLink(part, index) : part))}
      </p>
    );
  const links = [...new Set(notes.match(urlPattern) ?? [])];
  const text = notes.replace(urlPattern, '').trim();
  return (
    <div className="product-note-preview">
      {text && <p>{text.length > 140 ? text.slice(0, 140) + '…' : text}</p>}
      {links.length > 0 && sourceLink(links[0], 0)}
      {links.length > 1 && (
        <span className="product-extra-links">+{links.length - 1} liên kết trong chi tiết</span>
      )}
    </div>
  );
}
