import { useState, type CSSProperties, type ReactNode } from 'react';
import { Copy, ImageOff } from 'lucide-react';
import { toast } from 'sonner';
import { AuthenticatedImage } from '../../../components/AuthenticatedImage';
import { mediaAspectLabel } from '../../../components/MediaAspectRatio';
import { DialogDescription, DialogHeader, DialogTitle } from '../../../components/ui/dialog';
import { Skeleton } from '../../../components/ui/skeleton';
import { buildGatewayProxyUrl } from '../../../lib/authenticatedMediaUrl';
import { contentPreviewRatio } from '../../../lib/contentPreviewGeometry';
import type { ContentDto } from '../../../services/apiClient';
import type { LibraryItem } from '../../../services/contentLibraryApi';
import { libraryMediaLabel, libraryStatusLabel, statusLabel } from '../lib/libraryModel';

export function LibraryDetailsContent({ item, fullDetail, loading, error, actions, children, onPlay }: {
  item: LibraryItem; fullDetail?: ContentDto; loading: boolean; error?: string;
  actions: ReactNode; children?: ReactNode; onPlay: () => void;
}) {
  const [measuredRatio, setMeasuredRatio] = useState<number>();
  const ratio = measuredRatio || contentPreviewRatio(fullDetail?.aspectRatio || item.aspectRatio);
  const metadata = [
    ['Type', libraryMediaLabel(item)], ['Status', libraryStatusLabel(item)],
    ['Created', new Date(item.createdAt).toLocaleString()], ['Origin', statusLabel(item.origin)],
    ['Aspect ratio', mediaAspectLabel(fullDetail?.aspectRatio || item.aspectRatio)], ['Style', fullDetail?.style],
    ['Watermark', typeof fullDetail?.watermarked === 'boolean' ? fullDetail.watermarked ? 'On' : 'Off' : undefined],
    ['Publication', fullDetail?.status ? statusLabel(fullDetail.status) : undefined],
  ].filter(([, value]) => value);
  return <>
    <DialogHeader className="library-details-heading">
      <DialogDescription className="library-details-eyebrow">{libraryMediaLabel(item)} · {item.project?.title || statusLabel(item.studio)}</DialogDescription>
      <DialogTitle className="!text-lg !leading-snug pr-8">{item.title}</DialogTitle>
    </DialogHeader>
    <div className="library-details-scroll">
      {item.mediaType !== 'audio' && <div className="library-details-media" style={{ '--media-ratio': ratio } as CSSProperties}>
        {item.mediaPath && item.mediaType === 'image' ? <AuthenticatedImage src={item.mediaPath} alt={item.title} disableRemoteFallback
          className="!absolute !inset-0 !h-full !w-full !object-contain" wrapperClassName="!absolute !inset-0 !h-full !w-full !bg-transparent"
          onLoad={event => { const image = event.currentTarget; if (image.naturalHeight) setMeasuredRatio(image.naturalWidth / image.naturalHeight); }} />
          : item.mediaPath && item.mediaType === 'video' ? <video src={buildGatewayProxyUrl(item.mediaPath)} controls autoPlay muted playsInline preload="metadata" className="absolute inset-0 h-full w-full object-contain" onPlay={onPlay}
            onLoadedMetadata={event => { const video = event.currentTarget; if (video.videoHeight) setMeasuredRatio(video.videoWidth / video.videoHeight); }} />
            : <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-zinc-400"><ImageOff size={24}/><span className="text-xs">No visual preview available</span></div>}
      </div>}
      {error && <p role="alert" className="library-notice">{error}</p>}
      <dl className="library-details-metadata">{metadata.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      {item.direction && <div className="library-details-copy"><h3>Creative direction</h3><p>{item.direction.title}</p></div>}
      {item.description && <div className="library-details-copy"><h3>Description</h3><p>{item.description}</p></div>}
      {loading && <div className="space-y-2" aria-label="Loading generation details"><Skeleton className="h-3 w-24"/><Skeleton className="h-12 w-full"/></div>}
      {fullDetail && <details className="library-generation-details"><summary>Generation & publication details</summary><div className="space-y-4 pt-4">
        {fullDetail.prompt && <div className="library-details-copy"><h3>Prompt</h3><p>{fullDetail.prompt}</p></div>}
        {(fullDetail.selectedCaption || fullDetail.caption) && <div className="library-details-copy"><h3>Caption</h3><p>{fullDetail.selectedCaption || fullDetail.caption}</p></div>}
        {!!(fullDetail.selectedHashtags || fullDetail.hashtags)?.length && <div className="library-details-copy"><h3>Hashtags</h3><p>{(fullDetail.selectedHashtags || fullDetail.hashtags)?.join(' ')}</p></div>}
        <button className="library-details-id" onClick={async () => { try { await navigator.clipboard.writeText(fullDetail.id); toast.success('Content ID copied'); } catch { toast.error('Content ID could not be copied.'); } }}><Copy size={13}/>Copy content ID<span>{fullDetail.id}</span></button>
      </div></details>}
      {children}
    </div>
    <footer className="library-details-actions">{actions}</footer>
  </>;
}
