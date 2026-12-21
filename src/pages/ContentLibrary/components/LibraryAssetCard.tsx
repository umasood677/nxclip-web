import { useEffect, useState } from 'react';
import { File, Film, FolderOpen, Image, Play } from 'lucide-react';
import { AuthenticatedImage } from '../../../components/AuthenticatedImage';
import { mediaAspectLabel } from '../../../components/MediaAspectRatio';
import { LibraryClipPreview } from './LibraryClipPreview';
import { MediaTileSelectCheckbox } from '../../../components/MediaTileSelectCheckbox';
import { libraryKey, type LibraryItem } from '../../../services/contentLibraryApi';
import { libraryMediaLabel, libraryStatusLabel } from '../lib/libraryModel';

export function LibraryAssetCard({ item, selected, selecting, toggle, open, actions, quickActions, reportRatio, previewing, motionEnabled, artworkLoadingAllowed = true }: {
  item: LibraryItem; selected: boolean; selecting: boolean; toggle: () => void; open: () => void; actions: React.ReactNode;
  reportRatio?: (width: number, height: number) => void;
  previewing?: boolean;
  motionEnabled?: boolean;
  artworkLoadingAllowed?: boolean;
  quickActions?: React.ReactNode;
}) {
  const [failed, setFailed] = useState(false);
  const [videoPlaying, setVideoPlaying] = useState(false);
  const artwork = item.thumbnailPath || (artworkLoadingAllowed ? item.previewPath : undefined);
  useEffect(() => { setFailed(false); }, [item.id, artwork]);
  const Icon = item.kind === 'collection' ? FolderOpen : item.mediaType === 'video' ? Film : item.mediaType === 'image' ? Image : File;
  return <article data-library-key={libraryKey(item)} data-preview-key={libraryKey(item)} className={`library-asset-card group ${selected ? 'is-selected' : ''} ${motionEnabled && item.mediaType === 'image' ? 'has-camera-motion' : ''}`}>
    <button className="absolute inset-0 z-0 w-full h-full overflow-hidden" onClick={selecting ? toggle : open} aria-label={`Open ${item.title}`}>
      {artwork && !failed ? <AuthenticatedImage src={artwork} alt={item.title} disableRemoteFallback loading="lazy"
        className="library-tile-image absolute inset-0 h-full w-full object-cover transition-[filter] duration-200 group-hover:brightness-90"
        wrapperClassName="library-tile-art !absolute !inset-0 !h-full !w-full !bg-transparent" onError={() => setFailed(true)}
        onLoad={event => reportRatio?.(event.currentTarget.naturalWidth, event.currentTarget.naturalHeight)} />
        : <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-gradient-to-br from-violet-950/25 to-zinc-950 text-violet-200/40"><Icon size={34} strokeWidth={1.25} /><span className="text-[11px]">{item.kind === 'collection' ? 'Project collection' : item.status === 'failed' ? 'Generation failed' : item.mediaType === 'video' ? 'Video preview' : 'Preview unavailable'}</span></div>}
      {previewing && item.mediaType === 'video' && item.mediaPath && <LibraryClipPreview src={item.mediaPath} active={!!previewing} onPlaying={setVideoPlaying} />}
      {item.mediaType === 'video' && (!previewing || !videoPlaying) && <span className="library-tile-play absolute inset-0 m-auto flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-black/50 text-white backdrop-blur-sm" aria-hidden="true"><Play size={20} /></span>}
    </button>
    {(selecting || selected) && item.kind === 'asset' && <div className="absolute top-3 left-3 z-20"><MediaTileSelectCheckbox checked={selected} visible onClick={event => { event.stopPropagation(); toggle(); }} /></div>}
    <div className="absolute right-2.5 top-2.5 z-20 flex items-center gap-1"><div className="library-quick-actions flex items-center gap-1">{quickActions}</div>{actions}</div>
    <div className="library-tile-metadata pointer-events-none absolute z-10 inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/65 to-transparent px-3 pb-3 pt-12">
      <div className="mb-1.5 flex flex-wrap items-center gap-2 text-[10px] text-zinc-300"><span className="library-status" data-status={item.status}>{libraryStatusLabel(item)}</span><span>{item.kind === 'collection' ? 'Collection' : libraryMediaLabel(item)}</span></div>
      <h3 className="line-clamp-2 text-[13px] font-semibold leading-snug text-white">{item.title}</h3>
      <div className="library-tile-date mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-zinc-300"><time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</time>{mediaAspectLabel(item.aspectRatio) && <span>{mediaAspectLabel(item.aspectRatio)}</span>}<span>{item.origin}</span></div>
      {item.kind === 'collection' && item.assetCount != null && <p className="mt-1 text-[11px] text-zinc-400">{item.assetCount} assets</p>}
      {item.kind !== 'collection' && item.project && <p className="mt-1 truncate text-[11px] text-zinc-400">{item.project.title}</p>}
    </div>
  </article>;
}
