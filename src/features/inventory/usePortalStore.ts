import { useRef, useState } from 'react';
import type { Store, PhotoChange } from './data';
import type { PortalRepository, Snapshot } from '../../lib/api';
import { errorMessage } from '../../lib/api';
export function usePortalStore(initial: Snapshot, repository: PortalRepository) {
  const [store, setStore] = useState(initial.store);
  const current = useRef(initial);
  const busy = useRef(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  async function transact(run: () => Promise<Snapshot>) {
    if (busy.current) throw new Error('Đang lưu thao tác trước. Vui lòng chờ một chút.');
    busy.current = true;
    setSaving(true);
    setError('');
    try {
      const next = await run();
      current.current = next;
      setStore(next.store);
      return next;
    } catch (error) {
      const message = errorMessage(error);
      setError(message);
      throw new Error(message);
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }
  const commit = (change: Store | ((old: Store) => Store), photo?: PhotoChange) =>
    transact(() =>
      repository.save(
        typeof change === 'function' ? change(current.current.store) : change,
        current.current.revision,
        photo,
      ),
    );
  const reload = () => transact(() => repository.load());
  return { store, commit, reload, saving, error };
}
