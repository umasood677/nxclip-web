import { libraryKey, type LibraryItem } from '../../../services/contentLibraryApi';
import type { WindowPage } from './libraryModel';
export function pendingUploadPreviews(items: LibraryItem[], now = Date.now()): LibraryItem[] {
  return items.filter(item => item.kind === 'asset' && item.source?.kind === 'content' && item.origin === 'upload'
    && ['image','video'].includes(item.mediaType) && !item.thumbnailPath && !!item.mediaPath && item.status !== 'failed'
    && now - Date.parse(item.createdAt) < 15 * 60_000).slice(0,6);
}
export function applyPreviewDetail(pages: WindowPage[], updated: LibraryItem): WindowPage[] {
  const key = libraryKey(updated);
  return pages.map(page => ({ ...page, items: page.items.map(item => libraryKey(item) === key ? updated : item) }));
}
