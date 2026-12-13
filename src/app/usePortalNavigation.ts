import { useEffect, useRef, useState } from 'react';
import { getPage, pageTitles } from './navigation';
import type { Page } from './navigation';
export function usePortalNavigation() {
  const [page, setPage] = useState<Page>(getPage);
  const [menu, setMenu] = useState(false);
  const [mobile, setMobile] = useState(
    () => window.matchMedia?.('(max-width: 640px)').matches ?? false,
  );
  const sidebarRef = useRef<HTMLElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const fn = () => {
      setPage(getPage());
      setMenu(false);
      requestAnimationFrame(() => document.getElementById('main')?.focus({ preventScroll: true }));
    };
    window.addEventListener('hashchange', fn);
    return () => window.removeEventListener('hashchange', fn);
  }, []);
  useEffect(() => {
    const media = window.matchMedia?.('(max-width: 640px)');
    if (!media) return;
    const changed = () => {
      setMobile(media.matches);
      if (!media.matches) setMenu(false);
    };
    media.addEventListener('change', changed);
    return () => media.removeEventListener('change', changed);
  }, []);
  useEffect(() => {
    document.title = `${pageTitles[page]} · Nook`;
  }, [page]);
  useEffect(() => {
    if (!menu || !mobile) return;
    const sidebar = sidebarRef.current!;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    sidebar.querySelector<HTMLElement>('button,a')?.focus();
    const handle = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setMenu(false);
      }
      if (event.key !== 'Tab') return;
      const targets = [...sidebar.querySelectorAll<HTMLElement>('a[href],button:not([disabled])')];
      const first = targets[0],
        last = targets.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    sidebar.addEventListener('keydown', handle);
    return () => {
      sidebar.removeEventListener('keydown', handle);
      document.body.style.overflow = previousOverflow;
      menuButtonRef.current?.focus({ preventScroll: true });
    };
  }, [menu, mobile]);
  const go = (p: Page) => {
    location.hash = p;
    setMenu(false);
  };
  return { page, menu, setMenu, mobile, sidebarRef, menuButtonRef, go };
}
