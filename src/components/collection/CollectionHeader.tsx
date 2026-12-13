import type { ReactNode } from 'react';

export function CollectionHeader({ title, actions }: { title: string; actions?: ReactNode }) {
  return (
    <div className="page-heading collection-page-heading">
      <div>
        <h1>{title}</h1>
      </div>
      {actions && <div className="collection-heading-actions">{actions}</div>}
    </div>
  );
}

export function CollectionToolbar({
  filters,
  summary,
  actions,
}: {
  filters: ReactNode;
  summary: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="collection-toolbar">
      <div className="filter-row collection-filters">{filters}</div>
      <div className="inventory-display-bar collection-display-bar">
        <p className="filter-result" role="status">
          {summary}
        </p>
        {actions}
      </div>
    </div>
  );
}
