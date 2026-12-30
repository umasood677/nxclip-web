import {SharedAudioCatalog} from './components/SharedAudioCatalog';
import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, ArrowLeft, ArrowUpDown, CheckSquare, Clapperboard, Download, ExternalLink, FileEdit, Film, Folder, FolderOpen, FolderUp, Image as ImageIcon, Info, Layers, LayoutGrid, List, LoaderCircle, Megaphone, MoreHorizontal, PackageCheck, Pause, Play, RefreshCw, Search, Smile, Trash2, Upload, Volume2, X, type LucideIcon } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { JustifiedGallery, parseAspectRatio, type JustifiedLayoutOptions } from '../../components/JustifiedGallery';
import { AuthenticatedImage } from '../../components/AuthenticatedImage';
import { EmptyState } from '../../components/common/EmptyState';
import { PublishDraftModal } from '../../components/common/PublishDraftModal';
import { MediaTileSelectCheckbox } from '../../components/MediaTileSelectCheckbox';
import { Button } from '../../components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../../components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../../components/ui/dropdown-menu';
import { Skeleton } from '../../components/ui/skeleton';
import { buildGatewayProxyUrl } from '../../lib/authenticatedMediaUrl';
import { isReferenceAsset } from '../../lib/isReferenceAsset';
import { contentApi, extractValidImageUrl, type ContentDto } from '../../services/apiClient';
import { contentLibraryApi, libraryKey, type LibraryDependencies, type LibraryItem, type LibraryStudio, type LibraryThumbnailCapabilities } from '../../services/contentLibraryApi';
import { LibraryDetailsContent } from './components/LibraryDetailsContent';
import { useLibraryPreviews } from './lib/useLibraryPreviews';
import { useLibraryInfiniteScroll } from './lib/useLibraryInfiniteScroll';
import { LibraryAssetCard } from './components/LibraryAssetCard';
import { LibraryAudioRow, useLibraryAudio } from './components/LibraryAudio';
import { LibraryThumbnailAction } from './components/LibraryThumbnailAction';
import { LIBRARY_STUDIOS, libraryActions, libraryMediaLabel, libraryStatusLabel, previewRestoreCandidates, queryFromParams, safeWorkspacePath, statusLabel } from './lib/libraryModel';
import { useContentLibrary } from './lib/useContentLibrary';
import './library.css';

const LAYOUT: JustifiedLayoutOptions = { maxColumns: 6, minTileEdge: 190, minRowHeight: 360, maxRowHeight: 460 };
const ratio = (item: LibraryItem) => parseAspectRatio(item.aspectRatio);
const STATUSES = ['all', 'draft', 'processing', 'generated', 'failed', 'approved', 'review-required', 'superseded'] as const;
const STUDIO_ICONS: Record<LibraryStudio, LucideIcon> = { uploads:FolderUp,image:ImageIcon,meme:Smile,clip:Clapperboard,ad:Megaphone,story:Film,other:Folder,all:Search };
const CATEGORY_ICONS = { visuals:ImageIcon,animations:Clapperboard,audio:Volume2,exports:PackageCheck };
type DeleteReview = { item: LibraryItem; result?: LibraryDependencies; error?: string };

export default function ContentLibrary(){
 const [params,setParams]=useSearchParams(),catalog=params.get('catalog')==='audio';
 return <><nav className="library-audio-source" aria-label="Content Library source"><button aria-pressed={!catalog} onClick={()=>{const next=new URLSearchParams(params);next.delete('catalog');setParams(next);}}>My content</button><button aria-pressed={catalog} onClick={()=>{const next=new URLSearchParams(params);next.set('catalog','audio');setParams(next);}}>Audio Library</button></nav>{catalog?<SharedAudioCatalog/>:<OwnedContentLibrary/>}</>;
}
function OwnedContentLibrary() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const query = queryFromParams(params), queryKey = JSON.stringify(query);
  const library = useContentLibrary(query), audio = useLibraryAudio(queryKey);
  const libraryRoot = useRef<HTMLDivElement>(null);
  const studiosRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = studiosRef.current;
    if (!nav) return;
    const revealSelection = () => {
      const selected = nav.querySelector<HTMLElement>('[aria-current="page"]');
      if (!selected) return;
      const item = selected.getBoundingClientRect(), frame = nav.getBoundingClientRect();
      const left = item.left < frame.left ? item.left - frame.left : item.right > frame.right ? item.right - frame.right : 0;
      if (left) nav.scrollBy({ left, behavior:'instant' });
    };
    revealSelection();
    const observer = new ResizeObserver(revealSelection); observer.observe(nav);
    return () => observer.disconnect();
  }, [query.studio]);
  const [search, setSearch] = useState(query.q);
  const [grid, setGrid] = useState(params.get('layout') !== 'list');
  const [previews, setPreviews] = useState(true);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [detailItem, setDetailItem] = useState<LibraryItem>();
  const [detail, setDetail] = useState<{ item: LibraryItem; recordings: LibraryItem[] }>();
  const [fullDetail, setFullDetail] = useState<ContentDto>();
  const [detailError, setDetailError] = useState('');
  const [detailLoading, setDetailLoading] = useState(false);
  const [deleteReview, setDeleteReview] = useState<DeleteReview[]>();
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [previewCapability, setPreviewCapability] = useState<LibraryThumbnailCapabilities>();
  const [restoring, setRestoring] = useState(false), [restoreProgress, setRestoreProgress] = useState('');
  const restoreStop = useRef(false), restoreLock = useRef(false);
  useEffect(() => { const controller = new AbortController(); void contentLibraryApi.capabilities(controller.signal).then(value=>{if(!controller.signal.aborted)setPreviewCapability(value);}).catch(()=>{}); return()=>controller.abort(); }, []);
  useEffect(() => () => { restoreStop.current = true; }, [queryKey]);
  const restoreCandidates = previewRestoreCandidates(library.items);
  const restorePreviews = async () => {
    if(restoreLock.current || !previewCapability?.thumbnails.available) return;
    restoreLock.current=true;restoreStop.current=false;setRestoring(true);let completed=0,queued=0;
    try {
      for(const item of restoreCandidates){
        if(restoreStop.current)break;
        setRestoreProgress(`Restoring preview ${completed+queued+1} of ${restoreCandidates.length}…`);
        const job=await contentLibraryApi.prepareThumbnail(item);
        if(job.runPath){await contentLibraryApi.runThumbnail(job.runPath,item.id,job.jobId);const status=await contentLibraryApi.thumbnailStatus(item,job.jobId);if(status.phase!=='completed')throw new Error(`Preview preparation stopped for ${item.title}. Check its saved status before trying again.`);completed++;}
        else if(job.phase==='completed')completed++;else queued++;
      }
      setRestoreProgress(`${completed} previews restored${queued ? ` · ${queued} queued` : ''}${restoreStop.current ? ' · stopped' : ''}.`);
    }catch(reason){setRestoreProgress(reason instanceof Error ? reason.message : 'Preview restoration stopped. No automatic retry was made.');}
    finally{restoreLock.current=false;setRestoring(false);library.refresh();}
  };
  const [publish, setPublish] = useState<ContentDto | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const visibleKeys = library.items.map(libraryKey).join('\n');
  useEffect(() => { const visible = new Set(visibleKeys.split('\n')); setSelected(previous => { const next = new Set([...previous].filter(key => visible.has(key))); return next.size === previous.size ? previous : next; }); }, [visibleKeys]);
  const update = (patch: Record<string, string | undefined>, replace = false) => setParams(previous => {
    const next = new URLSearchParams(previous); for (const [key, value] of Object.entries(patch)) { if (value) next.set(key, value); else next.delete(key); } return next;
  }, { replace });
  useEffect(() => { setSearch(query.q); }, [query.q]);
  useEffect(() => {
    if (search === query.q) return;
    const timer = setTimeout(() => update({ q: search || undefined }, true), 300); return () => clearTimeout(timer);
  }, [search, query.q]);
  useEffect(() => { setSelected(new Set()); setSelecting(false); setDetailItem(undefined); setDeleteReview(undefined); }, [queryKey]);
  useEffect(() => {
    if (!detailItem || detailItem.kind === 'collection') { setDetail(undefined); return; }
    const controller = new AbortController(); setDetailLoading(true); setDetailError(''); setDetail(undefined); setFullDetail(undefined);
    if(detailItem.source?.kind === 'content') void contentApi.getOwnedContentById(detailItem.source.id, {cacheBust:true}).then(value=>{if(!controller.signal.aborted)setFullDetail(value);}).catch(()=>{if(!controller.signal.aborted)setDetailError('Some generation details could not be loaded. Close and reopen to try again.');});
    contentLibraryApi.detail(detailItem, controller.signal).then(value => { if (!controller.signal.aborted) setDetail(value); })
      .catch(() => { if (!controller.signal.aborted) setDetailError('Asset details could not be loaded. Close and open this asset to try again.'); })
      .finally(() => { if (!controller.signal.aborted) setDetailLoading(false); });
    return () => controller.abort();
  }, [detailItem]);
  const toggle = (item: LibraryItem) => setSelected(previous => { const next = new Set(previous), key = libraryKey(item); if (next.has(key)) next.delete(key); else next.add(key); return next; });
  const open = (item: LibraryItem) => {
    audio.stop();
    if (item.kind === 'collection') { update({ view: 'assets', projectId: item.project?.id || item.id, category: undefined }); return; }
    setDetailItem(item);
  };
  const openProject = (item: LibraryItem) => { const path = safeWorkspacePath(item); if (path) { audio.stop(); navigate(path); } };
  const download = async (item: LibraryItem) => {
    if (!item.mediaPath) return;
    try {
      const response = await fetch(buildGatewayProxyUrl(item.mediaPath)); if (!response.ok) throw new Error();
      const url = URL.createObjectURL(await response.blob()), link = document.createElement('a'); link.href = url; link.download = item.title.replace(/[<>:"/\\|?*]/g, '_'); link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { toast.error('This asset could not be downloaded. Try again.'); }
  };
  const edit = async (item: LibraryItem, publishOnly = false) => {
    if (item.source?.kind && item.source.kind !== 'content') { openProject(item); return; }
    try {
      const full = await contentApi.getOwnedContentById(item.source?.id || item.id, { cacheBust: true });
      if (publishOnly) { if(isReferenceAsset(full)){toast.info('Reference uploads can be edited in Studio before publishing.');return;} setPublish(full); return; } audio.stop();
      if (item.mediaType === 'video') { navigate(`/create/clip/${full.id}/edit?step=trim`); return; }
      navigate('/create/image', { state: { draftId: full.id, title: full.title, prompt: full.prompt || full.caption || full.description || full.title,
        imageUrl: extractValidImageUrl(full) || full.mediaUrl, mode: full.contentType === 'meme' || full.style === 'meme' || full.memeSpec ? 'meme' : 'image', description: full.description,
        style: full.style, aspectRatio: full.aspectRatio, status: full.status, caption: full.selectedCaption || full.caption,
        captions: full.captions, hashtagSets: full.hashtagSets, watermarked: full.watermarked, studioSessionKey: `${full.id}-${Date.now()}`, item: full } });
    } catch { toast.error('The editing workspace could not be opened. Try again.'); }
  };
  const openOriginal = (item: LibraryItem) => { const action = libraryActions(item); if(action.openPath){audio.stop();navigate(action.openPath);}else if(action.canEdit)void edit(item);else if(safeWorkspacePath(item))openProject(item);else open(item); };
  const primaryOpen = (item: LibraryItem) => libraryActions(item).canEdit ? openOriginal(item) : open(item);
  const reviewDelete = async (items: LibraryItem[]) => {
    setDeleteReview(items.map(item => ({ item }))); setDeleteLoading(true); const results: DeleteReview[] = [];
    for (const item of items) {
      try { results.push({ item, result: await contentLibraryApi.dependencies(item) }); }
      catch { results.push({ item, error: 'Usage could not be verified. Deletion is unavailable.' }); }
    }
    setDeleteReview(results); setDeleteLoading(false);
  };
  const confirmDelete = async () => {
    if (!deleteReview) return; setDeleting(true); const removed = new Set<string>(); let failed = 0;
    for (const review of deleteReview.filter(entry => entry.result?.canDelete)) {
      try { await contentLibraryApi.remove(review.item); removed.add(libraryKey(review.item)); } catch { failed++; }
    }
    library.remove(removed); setSelected(previous => new Set([...previous].filter(id => !removed.has(id))));
    if (detailItem && removed.has(libraryKey(detailItem))) setDetailItem(undefined);
    setDeleting(false); setDeleteReview(undefined);
    if (removed.size) toast.success(`${removed.size} ${removed.size === 1 ? 'asset' : 'assets'} deleted.`);
    if (failed) toast.error(`${failed} assets could not be deleted. Existing dependencies remain protected.`);
  };
  const actions = (item: LibraryItem) => <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" className="library-more" aria-label={`Actions for ${item.title}`}><MoreHorizontal size={17} /></Button></DropdownMenuTrigger><DropdownMenuContent align="end" className="w-48 text-xs">
    <DropdownMenuItem onClick={() => open(item)}><Info size={14} />{item.kind === 'collection' ? 'Browse assets' : 'Details & preview'}</DropdownMenuItem>
    {safeWorkspacePath(item) && <DropdownMenuItem onClick={() => openProject(item)}><ExternalLink size={14} />Open {item.studio === 'story' ? 'story' : item.studio === 'ad' ? 'campaign' : 'project'}</DropdownMenuItem>}
    {item.kind === 'asset' && item.mediaPath && <DropdownMenuItem onClick={() => void download(item)}><Download size={14} />Download</DropdownMenuItem>}
    {libraryActions(item).canPublish && <DropdownMenuItem onClick={() => void edit(item, true)}><Upload size={14} />Publish to Feed</DropdownMenuItem>}
    {libraryActions(item).canEdit && <DropdownMenuItem onClick={() => void edit(item)}><FileEdit size={14} />{libraryActions(item).draft ? 'Edit Draft' : 'Edit in Studio'}</DropdownMenuItem>}
    {libraryActions(item).canEdit && <DropdownMenuItem onClick={() => openOriginal(item)}><ExternalLink size={14} />Open</DropdownMenuItem>}
    {item.kind === 'asset' && <DropdownMenuItem className="text-rose-300" onClick={() => void reviewDelete([item])}><Trash2 size={14} />Review deletion</DropdownMenuItem>}
  </DropdownMenuContent></DropdownMenu>;
  const quickActions = (item: LibraryItem) => <>
    {libraryActions(item).canEdit && libraryActions(item).draft && <Button variant="ghost" size="icon-sm" className="library-more" aria-label="Edit Draft" onClick={() => void edit(item)}><FileEdit size={15}/></Button>}
    {item.mediaPath && <Button variant="ghost" size="icon-sm" className="library-more" aria-label="Download" onClick={() => void download(item)}><Download size={15}/></Button>}
    <Button variant="ghost" size="icon-sm" className="library-more" aria-label="Details" onClick={() => open(item)}><Info size={15}/></Button>
  </>;
  const selection = (item: LibraryItem) => selecting && <MediaTileSelectCheckbox checked={selected.has(libraryKey(item))} visible ariaLabel={`Select ${item.title}`} onClick={() => toggle(item)} />;
  const audioItems = library.items.filter(item => item.mediaType === 'audio' && item.kind === 'asset');
  const visualItems = library.items.filter(item => item.mediaType !== 'audio' || item.kind === 'collection');
  const collections = query.studio === 'story' || query.studio === 'ad', activeDetail = detail?.item || detailItem;
  const previewMotion = useLibraryPreviews(library.items, previews && grid && !selecting && !audio.playing && !detailItem);
  const scroll = useLibraryInfiniteScroll(libraryRoot, queryKey + ':' + grid, library, !detailItem && !deleteReview && !publish);
  const navigateStudio = (studio: LibraryStudio) => { setSearch(''); update({ studio, view:undefined, category:undefined, mediaType:undefined, status:undefined, projectId:undefined, q:undefined }); };
  const visibleStatuses = query.studio === 'uploads' ? STATUSES.filter(status => status !== 'superseded' || query.status === status) : STATUSES;
  const showPreviewControl = query.category !== 'audio' && query.mediaType !== 'audio' && (library.loading || visualItems.some(item => item.kind === 'asset' && ['image','video'].includes(item.mediaType)));
  return <div ref={libraryRoot} className="my-content-v2 space-y-4">
    {audio.element}
    <div className="library-navigation"><nav ref={studiosRef} aria-label="Content studios" className="library-studios">{LIBRARY_STUDIOS.filter(studio => studio.id !== 'all').map(studio => { const Icon=STUDIO_ICONS[studio.id]; return <button key={studio.id} title={studio.id === 'other' ? 'Legacy, imported or unsupported assets without a recorded producing studio' : undefined} aria-current={query.studio === studio.id ? 'page' : undefined} className={query.studio === studio.id ? 'is-active' : ''} onClick={() => navigateStudio(studio.id)}><Icon size={17} aria-hidden="true"/><span>{studio.label}</span></button>; })}</nav>
      <button className={`library-global-search ${query.studio === 'all' ? 'is-active' : ''}`} aria-label="Search all studios" aria-pressed={query.studio === 'all'} onClick={() => navigateStudio('all')}><Search size={16} aria-hidden="true"/><span>Search all studios</span></button>
      <Button size="sm" className="library-upload-primary shrink-0 gap-2" onClick={() => fileInput.current?.click()} disabled={uploading}>{uploading ? <LoaderCircle size={15} className="animate-spin" /> : <Upload size={15} />}Upload</Button>
      <input ref={fileInput} type="file" className="hidden" aria-label="Upload content" accept="image/*,video/*,audio/*" onChange={async event => {
        const file = event.currentTarget.files?.[0]; event.currentTarget.value = ''; if (!file) return; setUploading(true);
        try { await contentApi.uploadFile(file); toast.success('Upload saved.'); setSearch(''); update({ studio: 'uploads', view: undefined, category: undefined, projectId: undefined, mediaType: undefined, status: undefined, sort: 'newest', q: undefined }); library.refresh(); }
        catch { toast.error('Upload could not complete. Please try again.'); } finally { setUploading(false); }
      }} />
    </div>
    <div className="library-toolbar"><div className="relative flex-1 min-w-0"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" /><input className="library-search" aria-label="Search content" maxLength={160} value={search} onChange={event => setSearch(event.target.value)} placeholder={query.studio === 'all' ? 'Search across all studios…' : 'Search this library…'} /></div>
      <label className="library-select-label">Type<select aria-label="Media type" value={query.mediaType || 'all'} onChange={event => update({ mediaType: event.target.value === 'all' ? undefined : event.target.value })}><option value="all">All media</option><option value="image">Images</option><option value="video">Videos</option><option value="audio">Audio</option><option value="other">Other</option></select></label>
      <label className="library-select-label">Status<select aria-label="Content status" value={query.status} onChange={event => update({ status: event.target.value === 'all' ? undefined : event.target.value })}>{visibleStatuses.map(status => <option key={status} value={status}>{status === 'generated' && query.studio === 'uploads' ? 'Uploaded' : statusLabel(status)}</option>)}</select></label>
      {showPreviewControl && <button className="library-toolbar-button" title={previewMotion.reducedMotion ? 'Your device requests reduced motion. Use Play on a clip to view it.' : 'Subtle image motion and simultaneous three-second loops on visible clips'} onClick={() => setPreviews(value => !value)} aria-pressed={!previews}>{previews ? <Pause size={14} /> : <Play size={14} />}<span>{previewMotion.reducedMotion ? 'Reduced motion' : previews ? 'Pause previews' : 'Enable previews'}</span></button>}
      <label className="library-select-label"><ArrowUpDown size={13} /><span className="sr-only">Sort</span><select aria-label="Sort content" value={query.sort} onChange={event => update({ sort: event.target.value })}><option value="newest">Newest</option><option value="oldest">Oldest</option><option value="title">Title</option></select></label>
      <div className="library-view-switch" role="group" aria-label="Library view"><button className={`library-view-button ${grid ? 'is-active' : ''}`} aria-label="Grid view" aria-pressed={grid} onClick={() => { setGrid(true); update({ layout: undefined }, true); }}><LayoutGrid size={16} /></button><button className={`library-view-button ${!grid ? 'is-active' : ''}`} aria-label="List view" aria-pressed={!grid} onClick={() => { setGrid(false); update({ layout: 'list' }, true); }}><List size={16} /></button></div>
      <button className={`library-toolbar-button ${selecting ? 'is-active' : ''}`} aria-pressed={selecting} onClick={() => { setSelecting(value => !value); setSelected(new Set()); }}><CheckSquare size={14} />Select</button>
      {!!restoreCandidates.length && <button className="library-toolbar-button" disabled={!previewCapability?.thumbnails.available || restoring} title={previewCapability?.thumbnails.reason || 'Preparing lightweight previews uses existing saved media.'} onClick={()=>void restorePreviews()}>{restoring?<LoaderCircle size={14} className="animate-spin"/>:<RefreshCw size={14}/>}Restore previews ({restoreCandidates.length})</button>}
    </div>
    {restoreProgress && <div role="status" className="library-notice"><Info size={14}/><span>{restoreProgress}</span>{restoring&&<button className="ml-auto text-xs" onClick={()=>{restoreStop.current=true;}}>Stop after this preview</button>}</div>}
    {collections && <div className="library-secondary"><div className="flex flex-wrap gap-1"><button className={query.view === 'collections' ? 'is-active' : ''} onClick={() => update({ view: 'collections', projectId: undefined, category: undefined })}>{query.studio === 'story' ? <Film size={14} aria-hidden/> : <Megaphone size={14} aria-hidden/>}{query.studio === 'story' ? 'Stories' : 'Campaigns'}</button><button className={query.view === 'assets' && !query.projectId && query.category === 'all' ? 'is-active' : ''} onClick={() => update({ view: 'assets', projectId: undefined, category: undefined })}><Layers size={14} aria-hidden/>All assets</button>{(['visuals', 'animations', 'audio', 'exports'] as const).map(category => { const Icon=CATEGORY_ICONS[category]; return <button key={category} className={query.view === 'assets' && query.category === category ? 'is-active' : ''} onClick={() => update({ view: 'assets', category })}><Icon size={14} aria-hidden/>{category === 'audio' ? 'Voice & Audio' : statusLabel(category)}</button>; })}</div>{query.projectId && <button onClick={() => update({ projectId: undefined, view: undefined, category: undefined })} className="flex items-center gap-1 text-xs text-sky-400"><ArrowLeft size={13} />All {query.studio === 'story' ? 'stories' : 'campaigns'}</button>}</div>}
    {library.error && <div className="library-notice" role="alert"><AlertTriangle size={16} /><span>{library.error}</span><button onClick={library.refresh} className="ml-auto flex shrink-0 items-center gap-1 text-xs"><RefreshCw size={13} />Retry</button></div>}
    {library.loading ? <div aria-label="Loading content" className="grid grid-cols-2 lg:grid-cols-4 gap-4">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-72 rounded-2xl" />)}</div>
      : !library.items.length && !library.error ? <EmptyState compact variant="posts" title={query.q ? 'No matching content' : query.studio === 'uploads' ? 'Your uploads belong here' : 'No content in this view'} description={query.q ? 'Try another search or change the filters.' : query.studio === 'uploads' ? 'Upload images, videos or audio to reuse across your studios.' : query.studio === 'other' ? 'Only legacy, imported or unsupported assets without a recorded producing studio belong here. This category can be empty.' : 'Your projects and assets will appear here when available.'} actionLabel={query.studio === 'uploads' ? 'Upload content' : 'Reset filters'} onAction={() => query.studio === 'uploads' ? fileInput.current?.click() : update({ status: undefined, category: undefined, mediaType: undefined, q: undefined })} />
      : <><div ref={scroll.top} className="relative h-px" aria-live="polite">{library.pagingDirection === 'previous' && <span role="status" className="absolute bottom-1 left-1/2 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-md bg-background/95 px-3 py-1 text-xs text-muted-foreground"><LoaderCircle size={14} className="animate-spin"/>Loading earlier content…</span>}</div>
        {visualItems.length > 0 && (grid ? <JustifiedGallery items={visualItems} getRatio={ratio} getKey={libraryKey} getRatioKey={item => `${libraryKey(item)}:${item.updatedAt || item.createdAt}`} options={LAYOUT} gap={16} renderItem={({ item, reportRatio }) => <LibraryAssetCard key={libraryKey(item)} item={item} selected={selected.has(libraryKey(item))} selecting={selecting} toggle={() => toggle(item)} open={() => item.mediaType === 'video' ? open(item) : primaryOpen(item)} actions={actions(item)} quickActions={selecting ? undefined : quickActions(item)} reportRatio={reportRatio} artworkLoadingAllowed={previewMotion.visible.has(libraryKey(item))} motionEnabled={previewMotion.allowed && previewMotion.visible.has(libraryKey(item))} previewing={previewMotion.activeVideos.has(libraryKey(item))} />} />
          : <div className="space-y-2">{visualItems.map(item => <article key={libraryKey(item)} data-library-key={libraryKey(item)} className="library-list-row">{item.kind === 'asset' && selection(item)}<button onClick={() => primaryOpen(item)} className="library-list-thumb">{(item.thumbnailPath || item.previewPath) ? <AuthenticatedImage src={(item.thumbnailPath || item.previewPath)!} alt="" disableRemoteFallback loading="lazy" className="h-full w-full object-cover" wrapperClassName="h-full w-full" /> : <FolderOpen size={22} />}</button><button className="min-w-0 flex-1 text-left" onClick={() => primaryOpen(item)}><h3 className="truncate text-[13px] font-semibold">{item.title}</h3><p className="mt-1 text-[11px] text-zinc-400">{item.project?.title || libraryMediaLabel(item)} · {new Date(item.createdAt).toLocaleDateString()}</p></button><span className="library-status" data-status={item.status}>{libraryStatusLabel(item)}</span>{actions(item)}</article>)}</div>)}
        {audioItems.length > 0 && <section aria-label="Audio recordings" className="space-y-2">{visualItems.length > 0 && <h2 className="pt-2 text-xs font-semibold text-zinc-400">Voice & Audio</h2>}{audioItems.map(item => <div key={libraryKey(item)} data-library-key={libraryKey(item)}><LibraryAudioRow item={item} transport={audio} selection={selection(item)} actions={actions(item)} /></div>)}</section>}
        <div ref={scroll.bottom} className="flex min-h-10 items-center justify-center gap-2 py-3 text-xs text-muted-foreground" role="status" aria-live="polite">{library.pagingDirection === 'next' && <><LoaderCircle size={14} className="animate-spin"/>Loading more content…</>}{!library.hasMore && !library.paging && library.items.length > 0 && <span>You have reached the end</span>}</div>
      </>}
    {selecting && <div className="library-bulk"><span className="text-xs">{selected.size} selected</span><Button size="sm" variant="ghost" onClick={() => setSelected(new Set(library.items.filter(item => item.kind === 'asset').map(libraryKey)))}>Select visible</Button><Button size="sm" variant="ghost" disabled={!selected.size || downloading} onClick={async () => { setDownloading(true); try { for (const item of library.items.filter(item => selected.has(libraryKey(item)) && item.mediaPath)) await download(item); } finally { setDownloading(false); } }}>{downloading ? <LoaderCircle size={14} className="animate-spin" /> : <Download size={14} />}<span className="hidden sm:inline">Download</span></Button><Button size="sm" variant="ghost" disabled={!selected.size} onClick={() => void reviewDelete(library.items.filter(item => selected.has(libraryKey(item))))}><Trash2 size={14} /><span className="hidden sm:inline">Review deletion</span></Button><button aria-label="Close selection" onClick={() => { setSelected(new Set()); setSelecting(false); }}><X size={16} /></button></div>}
    <Dialog open={!!detailItem} onOpenChange={value => { if (!value) { setDetailItem(undefined); audio.stop(); } }}>
      <DialogContent className="library-details-dialog" data-aspect={parseAspectRatio(activeDetail?.aspectRatio) && parseAspectRatio(activeDetail?.aspectRatio)! < 1 ? 'portrait' : 'landscape'}>
        {activeDetail && <LibraryDetailsContent key={libraryKey(activeDetail)} item={activeDetail} fullDetail={fullDetail} loading={detailLoading} error={detailError} onPlay={() => audio.stop()} actions={<>
          {libraryActions(activeDetail).canPublish && <Button size="sm" onClick={() => void edit(activeDetail,true)}><Upload size={14}/>Publish to Feed</Button>}
          {libraryActions(activeDetail).canEdit && <><Button size="sm" variant="outline" onClick={() => void edit(activeDetail)}><FileEdit size={14}/>{libraryActions(activeDetail).draft ? 'Edit Draft' : 'Edit in Studio'}</Button><Button size="sm" variant="outline" onClick={() => openOriginal(activeDetail)}><ExternalLink size={14}/>Open content</Button></>}
          {safeWorkspacePath(activeDetail) && <Button size="sm" variant="outline" onClick={() => openProject(activeDetail)}><ExternalLink size={14}/>Open project</Button>}
          {activeDetail.mediaPath && <Button variant="outline" size="sm" onClick={() => void download(activeDetail)}><Download size={14}/>Download</Button>}
          <Button size="sm" variant="ghost" className="text-rose-300 sm:ml-auto" onClick={() => void reviewDelete([activeDetail])}><Trash2 size={14}/>Delete</Button>
        </>}>
          {activeDetail.mediaType === 'audio' && <LibraryAudioRow item={activeDetail} transport={audio} actions={actions(activeDetail)} />}
          {activeDetail.source?.kind === 'content' && ['image', 'video'].includes(activeDetail.mediaType) && !activeDetail.thumbnailPath && <LibraryThumbnailAction key={libraryKey(activeDetail)} item={activeDetail} onReady={() => { library.refresh(); setDetailItem({ ...activeDetail }); }} />}
          {!!detail?.recordings?.filter(item => item.id !== activeDetail.id).length && <details className="library-generation-details"><summary>Previous recordings</summary><div className="mt-3 space-y-2">{detail.recordings.filter(item => item.id !== activeDetail.id).map(item => <LibraryAudioRow key={libraryKey(item)} item={item} transport={audio} actions={actions(item)} />)}</div></details>}
        </LibraryDetailsContent>}
      </DialogContent>
    </Dialog>
    <Dialog open={!!deleteReview} onOpenChange={value => { if (!value && !deleting && !deleteLoading) setDeleteReview(undefined); }}><DialogContent className="sm:max-w-lg bg-[#14131f]"><DialogHeader><DialogTitle>Review asset deletion</DialogTitle><DialogDescription>Assets used by existing productions remain protected.</DialogDescription></DialogHeader>
      {deleteLoading ? <div className="flex items-center gap-2 text-sm text-zinc-400"><LoaderCircle size={16} className="animate-spin" />Checking usage…</div> : <div className="max-h-72 space-y-3 overflow-y-auto">{deleteReview?.map(review => <div key={libraryKey(review.item)}><p className="text-xs font-semibold">{review.item.title}</p><p className={`mt-1 text-xs ${review.result?.canDelete ? 'text-zinc-400' : 'text-amber-300'}`}>{review.error || (review.result?.canDelete ? 'No protected usage found. This asset will be deleted.' : review.result?.reason || 'This asset is used by an existing project.')}</p>{review.result?.dependencies.map(dependency => <p key={`${dependency.kind}:${dependency.label}`} className="mt-1 text-[11px] text-zinc-400">{dependency.label}{dependency.count > 1 ? ` (${dependency.count})` : ''}</p>)}</div>)}</div>}
      <div className="flex justify-end gap-2"><Button variant="ghost" size="sm" disabled={deleting || deleteLoading} onClick={() => setDeleteReview(undefined)}>Cancel</Button><Button variant="destructive" size="sm" disabled={deleting || deleteLoading || !deleteReview?.some(review => review.result?.canDelete)} onClick={() => void confirmDelete()}>{deleting && <LoaderCircle size={14} className="animate-spin" />}Delete eligible assets</Button></div>
    </DialogContent></Dialog>
    <PublishDraftModal isOpen={!!publish} onClose={() => setPublish(null)} item={publish} onPublishSuccess={() => { setPublish(null); library.refresh(); }} />
  </div>;
}
