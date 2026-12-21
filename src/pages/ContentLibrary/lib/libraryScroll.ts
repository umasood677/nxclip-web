export type PageDirection = 'next' | 'previous';

/** A failed page stays stopped until the owner explicitly retries. */
export function canLoadLibraryPage(state: { loading: boolean; paging: boolean; error: string; hasMore: boolean; hasPrevious: boolean }, direction: PageDirection): boolean {
  return !state.loading && !state.paging && !state.error && (direction === 'next' ? state.hasMore : state.hasPrevious);
}

export function captureLibraryAnchor(root: HTMLElement) {
  let parent = root.parentElement;
  while (parent && parent !== document.body) {
    if (/(auto|scroll)/.test(getComputedStyle(parent).overflowY) && parent.scrollHeight > parent.clientHeight) break;
    parent = parent.parentElement;
  }
  const scroller = parent && parent !== document.body ? parent : window;
  const host = scroller === window ? { top: 0, bottom: window.innerHeight } : (scroller as HTMLElement).getBoundingClientRect();
  const bounds = { top: Math.max(0, host.top), bottom: Math.min(window.innerHeight, host.bottom) };
  const nodes = root.querySelectorAll<HTMLElement>('[data-library-key]');
  for (const node of nodes) {
    const rect = node.getBoundingClientRect();
    if (rect.bottom > bounds.top && rect.top < bounds.bottom) {
      return { key: node.dataset.libraryKey!, top: rect.top, scroller };
    }
  }
}

export function restoreLibraryAnchor(root: HTMLElement, anchor: NonNullable<ReturnType<typeof captureLibraryAnchor>>) {
  // Compare data values rather than embedding source identities into CSS selectors.
  const node = [...root.querySelectorAll<HTMLElement>('[data-library-key]')].find(item => item.dataset.libraryKey === anchor.key);
  if (!node) return;
  const delta = node.getBoundingClientRect().top - anchor.top;
  if (Math.abs(delta) > 1) anchor.scroller.scrollBy({ top: delta, behavior: 'instant' });
}
