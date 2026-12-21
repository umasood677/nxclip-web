import { useEffect, useRef, useState } from 'react';
import { useGatewayMediaUrl } from '../../../components/AuthenticatedMediaPreview';
import { attachLibraryClipPlayback } from '../lib/libraryClipPlayback';

/** Transparent until a decoded frame plays: the saved thumbnail always stays underneath. */
export function LibraryClipPreview({ src, active, onPlaying, onUnavailable }: {
  src: string; active: boolean;
  onPlaying: (playing: boolean) => void;
  onUnavailable?: () => void;
}) {
  const { url } = useGatewayMediaUrl(src, true);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [revealed, setRevealed] = useState(false);
  const callbacks = useRef({ onPlaying, onUnavailable });
  callbacks.current = { onPlaying, onUnavailable };
  useEffect(() => {
    setRevealed(false); callbacks.current.onPlaying(false);
    const video = videoRef.current;
    if (!active || !url || !video) return;
    return attachLibraryClipPlayback(video, {
      ready: () => { setRevealed(true); callbacks.current.onPlaying(true); },
      complete: () => {},
      unavailable: () => { setRevealed(false); callbacks.current.onPlaying(false); callbacks.current.onUnavailable?.(); },
    });
  }, [active, url]);
  useEffect(() => {
    const video=videoRef.current;
    return()=>{if(video&&!video.isConnected){video.pause();video.removeAttribute('src');video.load();}};
  }, []);
  return <div className={`library-tile-video pointer-events-none absolute inset-0 transition-opacity duration-200 ${active && revealed ? 'opacity-100' : 'opacity-0'}`} aria-hidden="true">
    <video ref={videoRef} src={url} muted playsInline preload="auto" className="absolute inset-0 h-full w-full object-cover" />
  </div>;
}
