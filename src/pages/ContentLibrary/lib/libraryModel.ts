import type { LibraryItem, LibraryPage, LibraryQuery, LibraryStudio } from '../../../services/contentLibraryApi';
export const MAX_LIBRARY_PAGES = 4;
export type WindowPage = LibraryPage & { cursor?: string; pageIndex: number };
export function mergeLibraryPages(pages: LibraryPage[]): LibraryItem[] {
  const seen = new Set<string>();
  return pages.flatMap(page => page.items).filter(item => {
    const key = `${item.kind}:${item.source?.kind || 'content'}:${item.id}`;
    if (seen.has(key)) return false; seen.add(key); return true;
  });
}
export function windowLibraryPages(previous: WindowPage[], page: WindowPage, direction: 'next' | 'previous') {
  return direction === 'next' ? [...previous, page].slice(-MAX_LIBRARY_PAGES) : [page, ...previous].slice(0, MAX_LIBRARY_PAGES);
}
export const LIBRARY_STUDIOS: Array<{ id: LibraryStudio; label: string; collections?: boolean }> = [
  { id: 'uploads', label: 'My Uploads' }, { id: 'image', label: 'Image Studio' },
  { id: 'meme', label: 'Meme Studio' }, { id: 'clip', label: 'Clip Studio' },
  { id: 'ad', label: 'Ad Studio', collections: true }, { id: 'story', label: 'AI Story Engine', collections: true },
  { id: 'other', label: 'Other Content' }, { id: 'all', label: 'Search all studios' },
];
export function queryFromParams(params: URLSearchParams): LibraryQuery {
  const studio = LIBRARY_STUDIOS.find(s => s.id === params.get('studio'))?.id || 'uploads';
  const collections = studio === 'ad' || studio === 'story';
  const categories = ['all', 'visuals', 'animations', 'audio', 'exports'];
  const statuses = ['all', 'draft', 'processing', 'generated', 'failed', 'approved', 'review-required', 'superseded'];
  const media = params.get('mediaType');
  return { studio, view: collections && (params.get('view') === 'collections' || studio === 'story' && params.get('view') !== 'assets') ? 'collections' : 'assets',
    category: (categories.includes(params.get('category') || '') ? params.get('category') : 'all') as LibraryQuery['category'],
    status: (statuses.includes(params.get('status') || '') ? params.get('status') : 'all') as LibraryQuery['status'],
    mediaType: ['image', 'video', 'audio', 'other'].includes(media || '') ? media as LibraryQuery['mediaType'] : undefined,
    q: params.get('q') || '', sort: params.get('sort') === 'oldest' ? 'oldest' : params.get('sort') === 'title' ? 'title' : 'newest',
    projectId: collections ? params.get('projectId') || undefined : undefined };
}
export const recordingClock = (ms?: number) => ms == null || !Number.isFinite(ms) ? 'Duration unavailable' : `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
export const recordingDuration = (ms?: number) => ms == null || !Number.isFinite(ms) || ms < 0 ? 'Duration unavailable' : `${(ms / 1000).toFixed(2)}s`;
export const audioTimelineClock = (ms: number) => `${Math.floor(ms / 60000)}:${((ms / 1000) % 60).toFixed(2).padStart(5, '0')}`;
export const statusLabel = (value: string) => value.replace(/[-_]/g, ' ').replace(/^./, c => c.toUpperCase());
export const libraryStatusLabel = (item: LibraryItem) => item.origin === 'upload' && item.status === 'generated' ? 'Uploaded' : statusLabel(item.status);
export const libraryMediaLabel = (item: LibraryItem) => item.contentKind === 'meme' || item.studio === 'meme' ? 'Meme/Image'
  : item.mediaType === 'video' && item.studio === 'story' ? item.purpose === 'export' ? 'Story video' : 'Animation'
  : item.mediaType === 'video' && item.studio === 'ad' ? item.purpose === 'export' ? 'Ad export' : 'Ad animation'
  : item.contentKind === 'clip' ? 'Clip' : statusLabel(item.mediaType);
export function libraryActions(item: LibraryItem) {
  const visual = item.kind === 'asset' && item.source?.kind === 'content' && ['image', 'video'].includes(item.mediaType) && item.actions?.canEdit !== false;
  const draft = (item.publicationStatus || item.status) === 'draft' && !item.isReference;
  return { canEdit: visual, canPublish: visual && draft && item.actions?.canPublish !== false, draft,
    openPath: visual && item.mediaType === 'video' ? `/create/clip/${item.source!.id}/edit?step=trim` : visual && item.publicationStatus === 'published' ? `/feed/post/${item.source!.id}` : undefined };
}
export function previewRestoreCandidates(items: LibraryItem[]) {
  return items.filter(item => item.kind === 'asset' && item.source?.kind === 'content' && ['image', 'video'].includes(item.mediaType) && !!item.mediaPath && !item.thumbnailPath).slice(0,24);
}
export function safeWorkspacePath(item: LibraryItem) {
  return item.workspacePath?.startsWith('/') && !item.workspacePath.startsWith('//') ? item.workspacePath : undefined;
}
/** Only canonical owned ContentEntity IDs can enter existing reference adapters. */
export function canReuseLibraryContent(item: LibraryItem, mediaType: 'image' | 'audio' | 'video') {
  return item.kind === 'asset' && item.source?.kind === 'content' && item.mediaType === mediaType && !!item.mediaPath && !['failed', 'processing'].includes(item.status);
}
