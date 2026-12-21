import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { canLoadLibraryPage, captureLibraryAnchor, restoreLibraryAnchor, type PageDirection } from './libraryScroll';

export function useLibraryInfiniteScroll(root: RefObject<HTMLDivElement | null>, context: string, library: {
  loading: boolean; paging: boolean; error: string; hasMore: boolean; hasPrevious: boolean;
  windowKey: string; loadPage: (direction: PageDirection) => Promise<void>;
}, enabled = true) {
  const top = useRef<HTMLDivElement>(null), bottom = useRef<HTMLDivElement>(null);
  const current = useRef(library); current.current = library;
  const anchor = useRef<ReturnType<typeof captureLibraryAnchor>>(undefined);
  const previousContext = useRef(context);
  const locked = useRef(false);
  useLayoutEffect(() => {
    if (previousContext.current !== context) { previousContext.current = context; anchor.current = undefined; locked.current = false; return; }
    if (root.current && anchor.current) restoreLibraryAnchor(root.current, anchor.current);
    anchor.current = undefined;
  }, [library.windowKey, context, root]);
  // Hold the admission lock through React's commit, not only the HTTP promise.
  useLayoutEffect(() => { if (!library.paging) locked.current = false; }, [library.windowKey, library.paging, library.error, context]);
  useEffect(() => {
    if (!enabled || !library.windowKey.startsWith('ready:') || library.loading || library.paging || library.error) return;
    let active = true;
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!active || !entry.isIntersecting || locked.current) continue;
        const direction = entry.target === bottom.current ? 'next' : 'previous';
        if (!canLoadLibraryPage(current.current, direction)) continue;
        locked.current = true;
        anchor.current = root.current ? captureLibraryAnchor(root.current) : undefined;
        void current.current.loadPage(direction).catch(() => { locked.current = false; anchor.current = undefined; });
        break;
      }
    }, { rootMargin: '180px 0px', threshold: 0 });
    if (bottom.current && library.hasMore) observer.observe(bottom.current);
    if (top.current && library.hasPrevious) observer.observe(top.current);
    return () => { active = false; observer.disconnect(); };
  }, [context, library.windowKey, library.loading, library.paging, library.error, library.hasMore, library.hasPrevious, root, enabled]);
  return { top, bottom };
}
