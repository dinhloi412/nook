import type { ReactNode } from 'react';

export function CollectionList({
  label,
  children,
  className = '',
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`collection-list spool-list ${className}`} role="list" aria-label={label}>
      {children}
    </div>
  );
}

export function CollectionRow({
  thumbnail,
  identity,
  information,
  actions,
  className = '',
}: {
  thumbnail: ReactNode;
  identity: ReactNode;
  information: ReactNode;
  actions: ReactNode;
  className?: string;
}) {
  return (
    <article className={`collection-row spool-row ${className}`} role="listitem">
      <div className="spool-row-photo">{thumbnail}</div>
      <div className="spool-row-identity">{identity}</div>
      <div className="spool-row-stock">{information}</div>
      <div className="spool-row-actions">{actions}</div>
    </article>
  );
}
