/** Justified rows can remount cards as real image ratios arrive; observe the new nodes too. */
export function observeLibraryPreviewCards(root: Element, changed: (keys: Set<string>) => void, observers = {
  intersections: (callback: IntersectionObserverCallback) => new IntersectionObserver(callback, { threshold: 0.25 }),
  mutations: (callback: MutationCallback) => new MutationObserver(callback),
}) {
  const tracked = new Map<Element, string>(), visible = new Set<string>();
  const publish = () => changed(new Set(visible));
  const intersection = observers.intersections(entries => {
    for (const entry of entries) {
      const key = tracked.get(entry.target);
      if (!key) continue;
      if (entry.isIntersecting && entry.intersectionRatio >= 0.25) visible.add(key);
      else visible.delete(key);
    }
    publish();
  });
  const scan = () => {
    const cards = new Set(root.querySelectorAll('.library-asset-card[data-preview-key]'));
    for (const [element, key] of tracked) {
      if (cards.has(element)) continue;
      intersection.unobserve(element); tracked.delete(element); visible.delete(key);
    }
    for (const element of cards) {
      if (tracked.has(element)) continue;
      const key = element.getAttribute('data-preview-key');
      if (key) { tracked.set(element, key); intersection.observe(element); }
    }
    publish();
  };
  const mutation = observers.mutations(records => {
    if (records.some(record => [...record.addedNodes, ...record.removedNodes].some(node => node instanceof Element && (node.matches('.library-asset-card') || node.querySelector('.library-asset-card'))))) scan();
  });
  scan(); mutation.observe(root, { childList: true, subtree: true });
  return () => { intersection.disconnect(); mutation.disconnect(); };
}
