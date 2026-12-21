import { useEffect, useState } from 'react';
import { libraryKey, type LibraryItem } from '../../../services/contentLibraryApi';
import { parallelLibraryPreviews } from './libraryClipPlayback';
import { observeLibraryPreviewCards } from './libraryPreviewVisibility';

/** All visible clips loop independently; offscreen originals are never preloaded. */
export function useLibraryPreviews(items: LibraryItem[], enabled: boolean) {
  const [visible, setVisible] = useState<Set<string>>(new Set());
  const [allowed, setAllowed] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => { setReducedMotion(motion.matches); setAllowed(enabled && !motion.matches && !document.hidden); };
    update(); motion.addEventListener('change', update); document.addEventListener('visibilitychange', update);
    return () => { motion.removeEventListener('change', update); document.removeEventListener('visibilitychange', update); };
  }, [enabled]);
  useEffect(() => {
    const root = document.getElementById('main-content');
    if (!root) return;
    return observeLibraryPreviewCards(root, keys => {
      setVisible(previous => previous.size === keys.size && [...keys].every(key => previous.has(key)) ? previous : keys);
    });
  }, [items, enabled]);
  const videoKeys = items.filter(item => item.kind === 'asset' && item.mediaType === 'video' && item.mediaPath).map(libraryKey);
  const activeVideos = parallelLibraryPreviews(videoKeys, visible, allowed);
  return { activeVideos, visible, allowed, reducedMotion };
}
