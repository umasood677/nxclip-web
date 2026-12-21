import { apiGatewayInstance } from './api/interceptors';

export type LibraryStudio = 'uploads' | 'image' | 'meme' | 'clip' | 'ad' | 'story' | 'other' | 'all';
export type LibraryMedia = 'image' | 'video' | 'audio' | 'other';
export type LibraryStatus = 'all' | 'draft' | 'processing' | 'generated' | 'failed' | 'approved' | 'review-required' | 'superseded';
export interface LibraryItem {
  referenceCompatibility?: {canAttach:boolean;reason?:string};
  originalFilename?: string;
  id: string; kind: 'asset' | 'collection'; title: string; description?: string;
  mediaType: LibraryMedia; studio: LibraryStudio;
  contentKind?: 'image' | 'meme' | 'clip' | 'audio' | 'other'; isReference?: boolean;
  actions?: { canEdit: boolean; canPublish: boolean };
  origin: 'upload' | 'generated' | 'edited' | 'imported' | 'unknown';
  purpose?: string; status: string; publicationStatus?: string; createdAt: string; updatedAt?: string;
  aspectRatio?: string; thumbnailPath?: string; previewPath?: string; mediaPath?: string; portraitPath?: string; workspacePath?: string;
  project?: { id: string; title: string }; direction?: { id: string; title: string }; assetCount?: number;
  source?: { kind: 'content' | 'ad-asset' | 'ad-creative' | 'brand-asset' | 'clip-audio' | 'ad-export' | 'ad-project' | 'story'; id: string };
  audio?: { speakerName?: string; excerpt?: string; durationMs?: number; assignedStartMs?: number; assignedEndMs?: number;
    sourceLineId?: string; recordingState?: 'current' | 'superseded' | 'unlinked';
    approval?: 'approved' | 'review-required' | 'unreviewed'; historyCount?: number; portraitPath?: string };
}
export interface LibraryQuery {
  studio: LibraryStudio; view: 'assets' | 'collections'; category: 'all' | 'visuals' | 'animations' | 'audio' | 'exports';
  mediaType?: LibraryMedia; status: LibraryStatus; q: string; sort: 'newest' | 'oldest' | 'title'; projectId?: string;
  referenceContext?: 'image-story'; referenceBrandKitId?: string; referenceDirectionId?: string;
  referencePurpose?: 'concept' | 'foundation' | 'storyboard' | 'animation';
}
export interface LibraryPage { items: LibraryItem[]; nextCursor?: string; hasMore: boolean; referenceGroups?: Array<{id:string;title:string}> }
export interface LibraryDependencies {
  id: string; canDelete: boolean; reason?: string;
  dependencies: Array<{ kind: string; label: string; count: number }>;
}
export interface LibraryThumbnailCapabilities { thumbnails: { available: boolean; migrationRequired: boolean; activationRequired: boolean; reason?: string } }
export interface LibraryThumbnailJob { jobId: string; phase: string; dispatchMode: 'inline' | 'cloud-tasks'; runPath?: string }
export const LIBRARY_REQUEST_TIMEOUT_MS = 25000;
export const libraryKey = (item: LibraryItem) => `${item.kind}:${item.source?.kind || 'content'}:${item.id}`;
const sourceParams = (item: LibraryItem) => ({ source: item.source?.kind || 'content' });
export const contentLibraryApi = {
  async list(query: LibraryQuery, cursor?: string, signal?: AbortSignal): Promise<LibraryPage> {
    const response = await apiGatewayInstance.get<LibraryPage>('/content/library', {
      params: { ...query, cursor, limit: 24 }, signal, timeout: LIBRARY_REQUEST_TIMEOUT_MS, headers: { 'Cache-Control': 'no-store' },
    });
    if (!Array.isArray(response.data?.items)) throw new Error('The library response could not be read.');
    return response.data;
  },
  async detail(item: LibraryItem, signal?: AbortSignal) {
    return (await apiGatewayInstance.get<{ item: LibraryItem; recordings: LibraryItem[] }>(`/content/library/assets/${encodeURIComponent(item.id)}`, { params: sourceParams(item), signal, timeout: LIBRARY_REQUEST_TIMEOUT_MS })).data;
  },
  async dependencies(item: LibraryItem, signal?: AbortSignal): Promise<LibraryDependencies> {
    return (await apiGatewayInstance.get<LibraryDependencies>(`/content/library/assets/${encodeURIComponent(item.id)}/dependencies`, { params: sourceParams(item), signal, timeout: LIBRARY_REQUEST_TIMEOUT_MS })).data;
  },
  async remove(item: LibraryItem) {
    await apiGatewayInstance.delete(`/content/library/assets/${encodeURIComponent(item.id)}`, { params: sourceParams(item) });
  },
  async capabilities(signal?: AbortSignal) { return (await apiGatewayInstance.get<LibraryThumbnailCapabilities>('/content/library/capabilities', { signal, timeout: LIBRARY_REQUEST_TIMEOUT_MS })).data; },
  async prepareThumbnail(item: LibraryItem) { return (await apiGatewayInstance.post<LibraryThumbnailJob>(`/content/library/assets/${encodeURIComponent(item.id)}/thumbnail/prepare`, undefined, { params: sourceParams(item), timeout: LIBRARY_REQUEST_TIMEOUT_MS })).data; },
  async retryThumbnail(item: LibraryItem, jobId: string) { return (await apiGatewayInstance.post<LibraryThumbnailJob>(`/content/library/assets/${encodeURIComponent(item.id)}/thumbnail/retry`, undefined, { params: { ...sourceParams(item), jobId }, timeout: LIBRARY_REQUEST_TIMEOUT_MS })).data; },
  async thumbnailStatus(item: LibraryItem, jobId: string, signal?: AbortSignal) { return (await apiGatewayInstance.get<{ jobId?: string; phase: string; message?: string }>(`/content/library/assets/${encodeURIComponent(item.id)}/thumbnail/status`, { params: { ...sourceParams(item), jobId }, signal, timeout: LIBRARY_REQUEST_TIMEOUT_MS })).data; },
  async runThumbnail(path: string, assetId: string, jobId: string) {
    if (!/^\/content\/library\/assets\/[0-9a-f-]+\/thumbnail\/run\?jobId=[0-9a-f-]+$/i.test(path) || path !== `/content/library/assets/${assetId}/thumbnail/run?jobId=${jobId}`) throw new Error('The thumbnail worker path is not supported.');
    return (await apiGatewayInstance.post(path, undefined, { timeout: 120000 })).data;
  },
};
