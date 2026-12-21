import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { contentLibraryApi, libraryKey, type LibraryPage, type LibraryQuery } from '../../../services/contentLibraryApi';
import { getAccessToken } from '../../../services/auth/authService';
import { mergeLibraryPages, windowLibraryPages, type WindowPage } from './libraryModel';
import { applyPreviewDetail, pendingUploadPreviews } from './libraryPreviewSync';
// Small, session-only first-page cache. It never contains playback URLs or full contracts.
const firstPages = new Map<string, LibraryPage>();
export function useContentLibrary(query: LibraryQuery, enabled = true) {
  const key = JSON.stringify(query);
  // Cache entries are isolated to the current authorization, never persisted.
  const authorization = getAccessToken();
  const cacheKey = authorization ? `${authorization}:${key}` : undefined;
  const [pages, setPages] = useState<WindowPage[]>([]);
  const [loading, setLoading] = useState(true);
  const [paging, setPaging] = useState(false);
  const [pagingDirection, setPagingDirection] = useState<'next' | 'previous'>();
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const epoch = useRef(0);
  const controller = useRef<AbortController | null>(null);
  const pagingLock = useRef(false);
  const readyKey = useRef<string | undefined>(undefined);
  const cursors = useRef<Array<string | undefined>>([undefined]);
  const currentQuery = useRef(query); currentQuery.current = query;
  useEffect(() => {
    const version = ++epoch.current;
    readyKey.current = undefined;
    if (!enabled) { controller.current?.abort(); setLoading(false); return; }
    controller.current?.abort(); const request = new AbortController(); controller.current = request;
    cursors.current = [undefined]; pagingLock.current = false; setError(''); setPaging(false); setPagingDirection(undefined);
    const cached = cacheKey ? firstPages.get(cacheKey) : undefined; setPages(cached ? [{ ...cached, pageIndex: 0 }] : []); setLoading(!cached);
    contentLibraryApi.list(currentQuery.current, undefined, request.signal).then(page => {
      if (epoch.current !== version || request.signal.aborted) return;
      if (cacheKey) { firstPages.delete(cacheKey); firstPages.set(cacheKey, page); if (firstPages.size > 8) firstPages.delete(firstPages.keys().next().value!); }
      readyKey.current = key; setPages([{ ...page, pageIndex: 0 }]); cursors.current[1] = page.nextCursor;
    }).catch(() => { if (!request.signal.aborted && epoch.current === version) setError('Your content could not be loaded. Check the Content Service and try again.'); })
      .finally(() => { if (!request.signal.aborted && epoch.current === version) setLoading(false); });
    return () => request.abort();
  }, [key, cacheKey, reload, enabled]);
  useEffect(() => () => { controller.current?.abort(); epoch.current++; }, []);
  const loadPage = useCallback(async (direction: 'next' | 'previous') => {
    if (!enabled || readyKey.current !== key || pagingLock.current || paging || !pages.length) return;
    const first = pages[0], last = pages[pages.length - 1];
    const index = direction === 'next' ? last.pageIndex + 1 : first.pageIndex - 1;
    const cursor = direction === 'next' ? last.nextCursor : cursors.current[index];
    if (index < 0 || (direction === 'next' && (!last.hasMore || !cursor))) return;
    pagingLock.current = true;
    const version = epoch.current; const request = new AbortController(); controller.current = request;
    setPaging(true); setPagingDirection(direction); setError('');
    try {
      const page = await contentLibraryApi.list(currentQuery.current, cursor, request.signal);
      if (request.signal.aborted || version !== epoch.current) return;
      cursors.current[index + 1] = page.nextCursor;
      setPages(previous => windowLibraryPages(previous, { ...page, cursor, pageIndex: index }, direction));
    } catch { if (!request.signal.aborted && version === epoch.current) setError('This page could not be loaded. Your current content is still available. Try again.'); }
    finally { if (!request.signal.aborted && version === epoch.current) { pagingLock.current = false; setPaging(false); setPagingDirection(undefined); } }
  }, [pages, paging, key, enabled]);
  const items = useMemo(() => mergeLibraryPages(pages), [pages]);
  // Recent uploads are visible before their durable thumbnail finishes. Patch metadata
  // in place instead of clearing pages, moving scroll or requiring another visit.
  const waitingKey = pendingUploadPreviews(items).map(libraryKey).join('|');
  useEffect(() => {
    if (!waitingKey || !enabled) return;
    const abort = new AbortController(), until = Date.now() + 180_000;
    const deadlineTimer = setTimeout(() => abort.abort(), 180_000);
    let timer: ReturnType<typeof setTimeout>;
    const pending = items.filter(item => waitingKey.split('|').includes(libraryKey(item)));
    const check = async () => {
      if (abort.signal.aborted || Date.now() > until) return;
      if (!document.hidden) {
        for (let i = pending.length - 1; i >= 0; i--) {
          try {
            const detail = await contentLibraryApi.detail(pending[i], abort.signal);
            if (abort.signal.aborted) return;
            if (detail.item.thumbnailPath || detail.item.status === 'failed') {
              setPages(previous => applyPreviewDetail(previous, detail.item));
              if (cacheKey) firstPages.delete(cacheKey);
              pending.splice(i,1);
            }
          } catch { if (abort.signal.aborted) return; }
        }
      }
      if (pending.length) timer = setTimeout(() => void check(), 3000);
    };
    timer = setTimeout(() => void check(), 1500);
    return () => { abort.abort(); clearTimeout(timer); clearTimeout(deadlineTimer); };
    // The key contains only waiting identities; normal metadata renders must not restart the deadline.
  }, [waitingKey, key, enabled, cacheKey]);
  return { items, referenceGroups: pages[0]?.referenceGroups ?? [], loading, paging, pagingDirection, error, windowKey: (readyKey.current === key ? 'ready:' : 'loading:') + pages.map(page => page.pageIndex).join(':'), hasMore: pages.at(-1)?.hasMore || false,
    hasPrevious: (pages[0]?.pageIndex || 0) > 0, loadPage,
    refresh: () => { if (cacheKey) firstPages.delete(cacheKey); setReload(value => value + 1); },
    remove: (ids: Set<string>) => { if (cacheKey) firstPages.delete(cacheKey); setPages(previous => previous.map(page => ({ ...page, items: page.items.filter(item => !ids.has(libraryKey(item))) }))); } };
}
