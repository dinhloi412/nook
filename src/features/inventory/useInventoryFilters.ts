import { useMemo, useState } from 'react';
import type { Spool } from './data';
import { isLow } from './data';
export function useInventoryFilters(userId: string, spools: Spool[]) {
  const [query, setQuery] = useState('');
  const [material, setMaterial] = useState('all');
  const [lowOnly, setLowOnly] = useState(false);
  const [sort, setSort] = useState('newest');
  const viewKey = `nook.inventory-view.${userId}`;
  const [inventoryView, setInventoryView] = useState<'list' | 'cards'>(() => {
    try {
      return localStorage.getItem(viewKey) === 'cards' ? 'cards' : 'list';
    } catch {
      return 'list';
    }
  });
  function changeInventoryView(view: 'list' | 'cards') {
    setInventoryView(view);
    try {
      localStorage.setItem(viewKey, view);
    } catch {
      /* The view still works when storage is unavailable. */
    }
  }
  const [metricsExpanded, setMetricsExpanded] = useState(false);
  const filtered = useMemo(() => {
    const search = query.toLocaleLowerCase('vi');
    return spools
      .filter(
        (s) =>
          `${s.name} ${s.brand} ${s.material} ${s.colorName} ${s.location}`
            .toLocaleLowerCase('vi')
            .includes(search) &&
          (material === 'all' || s.material === material) &&
          (!lowOnly || isLow(s)),
      )
      .sort((a, b) => {
        if (sort === 'remaining') return a.remaining - b.remaining;
        if (sort === 'name') return a.name.localeCompare(b.name, 'vi');
        const dateA = Date.parse(a.createdAt) || 0,
          dateB = Date.parse(b.createdAt) || 0;
        return sort === 'oldest' ? dateA - dateB : dateB - dateA;
      });
  }, [spools, query, material, lowOnly, sort]);
  return {
    query,
    setQuery,
    material,
    setMaterial,
    lowOnly,
    setLowOnly,
    sort,
    setSort,
    inventoryView,
    changeInventoryView,
    metricsExpanded,
    setMetricsExpanded,
    filtered,
  };
}
export type InventoryFilters = ReturnType<typeof useInventoryFilters>;
